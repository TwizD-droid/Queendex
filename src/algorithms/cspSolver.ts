import { formatSquare, isPositionSafe, countAttackingPairs } from './chessUtils';
import {
  AlgorithmStep,
  CallStackFrame,
  CellHighlight,
  QueenPos,
  SearchTreeNode,
  SolverResult,
} from './types';

export interface CspOptions {
  useForwardChecking: boolean;
  useMRV: boolean;
  initialQueens?: QueenPos[];
}

export const CSP_PSEUDOCODE = [
  'function solveCSP(domains):',
  '  if all 8 columns assigned: return true',
  '  col = selectUnassignedVar(domains)  // MRV',
  '  for row in domains[col]:',
  '    if isConsistent(col, row):',
  '      assign(col, row)',
  '      nextDomains = forwardCheck(domains, col, row)',
  '      if no domain empty and solveCSP(nextDomains): return true',
  '      unassign(col, row)  // Backtrack',
  '  return false',
];

function cloneDomains(domains: number[][]): number[][] {
  return domains.map((d) => [...d]);
}

function countRemaining(domains: number[][], assigned: Set<number>): number {
  let total = 0;
  for (let col = 0; col < 8; col++) {
    if (!assigned.has(col)) {
      total += domains[col].length;
    }
  }
  return total;
}

function buildDomainHighlights(
  queens: QueenPos[],
  domains: number[][],
  assignedCols: Set<number>,
  currentVariable: number | null,
  extra: CellHighlight[] = []
): CellHighlight[] {
  const highlights: CellHighlight[] = [];
  for (const q of queens) {
    highlights.push({ col: q.col, row: q.row, type: 'safe' });
  }
  for (let col = 0; col < 8; col++) {
    if (assignedCols.has(col)) continue;
    const validRows = new Set(domains[col]);
    for (let row = 0; row < 8; row++) {
      if (validRows.has(row)) {
        if (currentVariable === col) {
          highlights.push({ col, row, type: 'domain-valid' });
        }
      } else {
        highlights.push({ col, row, type: 'pruned' });
      }
    }
  }
  for (const h of extra) {
    highlights.push(h);
  }
  return highlights;
}

export function runCspSolver(options: CspOptions): SolverResult {
  const startTime = performance.now();
  const { useForwardChecking, useMRV, initialQueens } = options;

  const steps: AlgorithmStep[] = [];
  const heuristicHistory: { iteration: number; h: number }[] = [];

  const domains: number[][] = Array.from({ length: 8 }, () => [0, 1, 2, 3, 4, 5, 6, 7]);
  const assignment: (number | null)[] = Array(8).fill(null);
  const assignedCols = new Set<number>();

  // Respect valid pre-placed partial board if all queens are in distinct columns and mutually safe
  if (initialQueens && initialQueens.length > 0 && initialQueens.length < 8) {
    const colSet = new Set(initialQueens.map((q) => q.col));
    if (colSet.size === initialQueens.length && countAttackingPairs(initialQueens) === 0) {
      for (const q of initialQueens) {
        assignment[q.col] = q.row;
        assignedCols.add(q.col);
        domains[q.col] = [q.row];
      }
      if (useForwardChecking) {
        for (const q of initialQueens) {
          for (let other = 0; other < 8; other++) {
            if (!assignedCols.has(other)) {
              domains[other] = domains[other].filter(
                (r) => r !== q.row && Math.abs(other - q.col) !== Math.abs(r - q.row)
              );
            }
          }
        }
      }
    }
  }

  const rootNode: SearchTreeNode = {
    id: 'csp-root',
    parentId: null,
    col: -1,
    row: -1,
    depth: 0,
    label: 'Start',
    firstStepIndex: 0,
    lastStepIndex: 0,
    domainCount: countRemaining(domains, assignedCols),
    outcome: 'active',
  };
  const searchTree: SearchTreeNode[] = [rootNode];
  const nodeLookup = new Map<string, SearchTreeNode>([[rootNode.id, rootNode]]);
  const frameStack: CallStackFrame[] = [
    {
      nodeId: rootNode.id,
      col: -1,
      row: null,
      depth: 0,
      label: 'solveCSP()',
      domainCount: rootNode.domainCount,
      stepIndex: 0,
    },
  ];
  let nodeSeq = 0;

  let assignmentsCount = 0;
  let backtracksCount = 0;
  let constraintsChecked = 0;
  let iterations = 0;
  let solved = false;

  const getCurrentQueens = (): QueenPos[] => {
    const res: QueenPos[] = [];
    for (let c = 0; c < 8; c++) {
      if (assignment[c] !== null) {
        res.push({ col: c, row: assignment[c]! });
      }
    }
    return res;
  };

  const recordStep = (
    logMessage: string,
    status: AlgorithmStep['status'],
    currentVariable: number | null,
    currentDomains: number[][],
    selectedAssignment: QueenPos | null = null,
    extraHighlights: CellHighlight[] = [],
    pseudocodeLine?: number,
    activeNodeId: string = frameStack[frameStack.length - 1].nodeId,
    transientFrame?: CallStackFrame
  ) => {
    const queens = getCurrentQueens();
    const conflicts = countAttackingPairs(queens);
    const remaining = countRemaining(currentDomains, assignedCols);
    const snapshotStack = transientFrame
      ? [...frameStack.map((f) => ({ ...f })), { ...transientFrame }]
      : frameStack.map((f) => ({ ...f }));
    steps.push({
      stepNumber: steps.length + 1,
      queens,
      highlights: buildDomainHighlights(
        queens,
        currentDomains,
        assignedCols,
        currentVariable,
        extraHighlights
      ),
      logMessage,
      assignments: assignmentsCount,
      backtracks: backtracksCount,
      iterations,
      conflicts,
      currentVariable,
      domains: cloneDomains(currentDomains),
      selectedAssignment,
      constraintsChecked,
      remainingPossibilities: remaining,
      pseudocodeLine,
      activeNodeId,
      callStack: snapshotStack,
      status,
    });
    heuristicHistory.push({ iteration: steps.length, h: 8 - queens.length });
  };

  recordStep(
    `Initialized CSP (${useForwardChecking ? 'Forward Checking ON' : 'Forward Checking OFF'}, ${useMRV ? 'MRV ON' : 'Sequential Order'}).`,
    'running',
    null,
    domains,
    null,
    [],
    0,
    rootNode.id
  );

  function selectUnassignedVariable(currDomains: number[][]): number | null {
    const unassigned: number[] = [];
    for (let c = 0; c < 8; c++) {
      if (!assignedCols.has(c)) unassigned.push(c);
    }
    if (unassigned.length === 0) return null;
    if (!useMRV) return unassigned[0];

    let bestCol = unassigned[0];
    let minLen = currDomains[bestCol].length;
    for (let i = 1; i < unassigned.length; i++) {
      const c = unassigned[i];
      if (currDomains[c].length < minLen) {
        minLen = currDomains[c].length;
        bestCol = c;
      }
    }
    return bestCol;
  }

  function backtrack(currDomains: number[][], parentNodeId: string): boolean {
    if (assignedCols.size === 8) {
      solved = true;
      return true;
    }

    const varCol = selectUnassignedVariable(currDomains);
    if (varCol === null) return true;

    const varDomain = [...currDomains[varCol]];
    if (varDomain.length === 0) {
      backtracksCount++;
      const wipeoutStepIdx = steps.length;
      const parentNode = nodeLookup.get(parentNodeId);
      if (parentNode) {
        parentNode.outcome = 'pruned';
        parentNode.lastStepIndex = wipeoutStepIdx;
      }
      recordStep(
        `Domain wipeout on Q${varCol + 1}: 0 valid rows remain. Backtracking.`,
        'backtracking',
        varCol,
        currDomains,
        null,
        [],
        2,
        parentNodeId
      );
      return false;
    }

    recordStep(
      `Evaluating Q${varCol + 1}${useMRV ? ' (MRV)' : ''}: ${varDomain.length} valid ${
        varDomain.length === 1 ? 'row' : 'rows'
      } remaining.`,
      'running',
      varCol,
      currDomains,
      null,
      [],
      2,
      parentNodeId
    );

    for (const row of varDomain) {
      iterations++;
      const candidate: QueenPos = { col: varCol, row };
      const placedQueens = getCurrentQueens();
      const sq = formatSquare(varCol, row);
      const stepIdx = steps.length;

      const candNode: SearchTreeNode = {
        id: `csp-n-${++nodeSeq}`,
        parentId: parentNodeId,
        col: varCol,
        row,
        depth: frameStack.length,
        label: `Q${varCol + 1} ${sq}`,
        firstStepIndex: stepIdx,
        lastStepIndex: stepIdx,
        domainCount: varDomain.length,
        outcome: 'active',
      };
      searchTree.push(candNode);
      nodeLookup.set(candNode.id, candNode);

      const candFrame: CallStackFrame = {
        nodeId: candNode.id,
        col: varCol,
        row,
        depth: candNode.depth,
        label: `Q${varCol + 1} = ${sq}`,
        domainCount: varDomain.length,
        stepIndex: stepIdx,
      };

      // Check constraints against assigned queens
      let consistent = true;
      for (const q of placedQueens) {
        constraintsChecked++;
        if (!isPositionSafe([q], candidate)) {
          consistent = false;
          break;
        }
      }

      if (!consistent) {
        candNode.outcome = 'conflict';
        candNode.lastStepIndex = steps.length;
        recordStep(
          `Constraint violation: Q${varCol + 1} = ${sq} attacks an assigned queen.`,
          'running',
          varCol,
          currDomains,
          candidate,
          [{ col: varCol, row, type: 'conflict' }],
          4,
          candNode.id,
          candFrame
        );
        continue;
      }

      // Tentatively assign
      assignment[varCol] = row;
      assignedCols.add(varCol);
      assignmentsCount++;

      const nextDomains = cloneDomains(currDomains);
      nextDomains[varCol] = [row];

      let domainWipeout = false;
      const newlyPruned: CellHighlight[] = [];

      if (useForwardChecking) {
        for (let otherCol = 0; otherCol < 8; otherCol++) {
          if (assignedCols.has(otherCol)) continue;
          const filtered: number[] = [];
          for (const r of nextDomains[otherCol]) {
            constraintsChecked++;
            if (r !== row && Math.abs(otherCol - varCol) !== Math.abs(r - row)) {
              filtered.push(r);
            } else {
              newlyPruned.push({ col: otherCol, row: r, type: 'pruned' });
            }
          }
          nextDomains[otherCol] = filtered;
          if (filtered.length === 0) {
            domainWipeout = true;
          }
        }
      }

      frameStack.push(candFrame);
      candNode.lastStepIndex = steps.length;
      recordStep(
        `Assigned Q${varCol + 1} -> ${sq}.${
          useForwardChecking
            ? ` Pruned ${newlyPruned.length} conflicting squares from unassigned domains.`
            : ''
        }`,
        'running',
        varCol,
        nextDomains,
        candidate,
        [{ col: varCol, row, type: 'exploring' }, ...newlyPruned],
        useForwardChecking ? 6 : 5,
        candNode.id
      );

      if (domainWipeout) {
        backtracksCount++;
        assignment[varCol] = null;
        assignedCols.delete(varCol);
        candNode.outcome = 'pruned';
        candNode.lastStepIndex = steps.length;
        recordStep(
          `Forward checking detected an empty domain after Q${varCol + 1} = ${sq}. Backtracking immediately.`,
          'backtracking',
          varCol,
          currDomains,
          null,
          [{ col: varCol, row, type: 'conflict' }],
          7,
          candNode.id
        );
        frameStack.pop();
        continue;
      }

      if (backtrack(nextDomains, candNode.id)) {
        return true;
      }

      // Undo assignment
      assignment[varCol] = null;
      assignedCols.delete(varCol);
      backtracksCount++;
      candNode.outcome = 'backtracked';
      candNode.lastStepIndex = steps.length;
      recordStep(
        `Unassigned Q${varCol + 1} from ${sq}; trying next value in domain.`,
        'backtracking',
        varCol,
        currDomains,
        null,
        [{ col: varCol, row, type: 'explored' }],
        8,
        candNode.id
      );
      frameStack.pop();
    }

    return false;
  }

  backtrack(domains, rootNode.id);

  const finalQueens = getCurrentQueens();
  if (solved) {
    for (const frame of frameStack) {
      const node = nodeLookup.get(frame.nodeId);
      if (node) {
        node.outcome = 'solved';
        node.lastStepIndex = steps.length;
      }
    }
    const leafNodeId = frameStack[frameStack.length - 1].nodeId;
    recordStep(
      `CSP solution found in ${assignmentsCount} assignments and ${backtracksCount} backtracks.`,
      'solved',
      null,
      domains,
      null,
      [],
      1,
      leafNodeId
    );
  } else {
    recordStep(
      `No solution found from the given partial state.`,
      'stopped',
      null,
      domains,
      null,
      [],
      9,
      rootNode.id
    );
  }

  const executionTimeMs = Math.max(0.01, Number((performance.now() - startTime).toFixed(3)));

  return {
    algorithm: 'csp',
    steps,
    solved,
    finalQueens,
    searchTree,
    metrics: {
      assignments: assignmentsCount,
      backtracks: backtracksCount,
      iterations,
      conflicts: countAttackingPairs(finalQueens),
      executionTimeMs,
      solutionStatus: solved ? 'Solved' : 'Unfinished',
    },
    heuristicHistory,
  };
}
