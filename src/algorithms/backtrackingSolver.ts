import { countAttackingPairs, formatColRow, formatSquare, isPositionSafe } from './chessUtils';
import {
  AlgorithmStep,
  CallStackFrame,
  CellHighlight,
  QueenPos,
  SearchTreeNode,
  SolverResult,
} from './types';

export const BACKTRACKING_PSEUDOCODE = [
  'function solve(col):',
  '  if col == 8: return true  // All queens placed',
  '  for row in 0..7:',
  '    if isSafe(board, col, row):',
  '      placeQueen(col, row)',
  '      if solve(col + 1): return true',
  '      removeQueen(col, row)  // Backtrack',
  '  return false',
];

export function runBacktrackingSolver(): SolverResult {
  const startTime = performance.now();
  const steps: AlgorithmStep[] = [];
  const heuristicHistory: { iteration: number; h: number }[] = [];

  const board: (number | null)[] = Array(8).fill(null);
  const exploredSquares = new Set<string>();

  const rootNode: SearchTreeNode = {
    id: 'bt-root',
    parentId: null,
    col: -1,
    row: -1,
    depth: 0,
    label: 'Start',
    firstStepIndex: 0,
    lastStepIndex: 0,
    outcome: 'active',
  };
  const searchTree: SearchTreeNode[] = [rootNode];
  const frameStack: CallStackFrame[] = [
    {
      nodeId: rootNode.id,
      col: -1,
      row: null,
      depth: 0,
      label: 'solve(C1)',
      stepIndex: 0,
    },
  ];
  let nodeSeq = 0;

  let recursiveCalls = 0;
  let positionsExplored = 0;
  let backtracks = 0;
  let assignments = 0;
  let solved = false;

  const getCurrentQueens = (): QueenPos[] => {
    const res: QueenPos[] = [];
    for (let c = 0; c < 8; c++) {
      if (board[c] !== null) {
        res.push({ col: c, row: board[c]! });
      }
    }
    return res;
  };

  const buildHighlights = (extra: CellHighlight[] = []): CellHighlight[] => {
    const highlights: CellHighlight[] = [];
    for (const key of exploredSquares) {
      const [c, r] = key.split(',').map(Number);
      if (board[c] !== r) {
        highlights.push({ col: c, row: r, type: 'explored' });
      }
    }
    for (let c = 0; c < 8; c++) {
      if (board[c] !== null) {
        highlights.push({ col: c, row: board[c]!, type: 'safe' });
      }
    }
    for (const h of extra) {
      highlights.push(h);
    }
    return highlights;
  };

  const pushStep = (
    logMessage: string,
    status: AlgorithmStep['status'],
    searchDepth: number,
    pseudocodeLine: number,
    extraHighlights: CellHighlight[] = [],
    activeNodeId: string = frameStack[frameStack.length - 1].nodeId,
    transientFrame?: CallStackFrame
  ) => {
    const queens = getCurrentQueens();
    const stepNum = steps.length + 1;
    const prefix = `[STEP ${String(stepNum).padStart(2, '0')}]`;
    const snapshotStack = transientFrame
      ? [...frameStack.map((f) => ({ ...f })), { ...transientFrame }]
      : frameStack.map((f) => ({ ...f }));
    steps.push({
      stepNumber: stepNum,
      queens,
      highlights: buildHighlights(extraHighlights),
      logMessage: `${prefix} ${logMessage}`,
      assignments,
      backtracks,
      iterations: positionsExplored,
      conflicts: countAttackingPairs(queens),
      searchDepth,
      recursiveCalls,
      positionsExplored,
      pseudocodeLine,
      activeNodeId,
      callStack: snapshotStack,
      status,
    });
    heuristicHistory.push({ iteration: stepNum, h: 8 - queens.length });
  };

  pushStep('Starting recursive backtracking search.', 'running', 0, 0, [], rootNode.id);

  function solve(col: number, parentNodeId: string): boolean {
    recursiveCalls++;

    if (col === 8) {
      solved = true;
      for (const frame of frameStack) {
        const node = searchTree.find((n) => n.id === frame.nodeId);
        if (node) {
          node.outcome = 'solved';
          node.lastStepIndex = steps.length;
        }
      }
      pushStep('All 8 queens safely placed. Solution found!', 'solved', 8, 1, [], parentNodeId);
      return true;
    }

    for (let row = 0; row < 8; row++) {
      positionsExplored++;
      const candidate: QueenPos = { col, row };
      const currentQueens = getCurrentQueens();
      const sq = formatSquare(col, row);
      const exploreStepIdx = steps.length;
      const candNode: SearchTreeNode = {
        id: `bt-n-${++nodeSeq}`,
        parentId: parentNodeId,
        col,
        row,
        depth: col + 1,
        label: sq,
        firstStepIndex: exploreStepIdx,
        lastStepIndex: exploreStepIdx,
        outcome: 'active',
      };
      searchTree.push(candNode);

      const candFrame: CallStackFrame = {
        nodeId: candNode.id,
        col,
        row,
        depth: col + 1,
        label: `solve(C${col + 1}) · ${sq}`,
        stepIndex: exploreStepIdx,
      };

      pushStep(
        `Exploring ${formatColRow(col, row)} (${sq}).`,
        'running',
        col + 1,
        2,
        [{ col, row, type: 'exploring' }],
        candNode.id,
        candFrame
      );

      if (isPositionSafe(currentQueens, candidate)) {
        board[col] = row;
        assignments++;
        candNode.lastStepIndex = steps.length;
        frameStack.push(candFrame);
        pushStep(
          `Position ${sq} is safe. Moving to Column ${col + 2 <= 8 ? col + 2 : 'Goal'}.`,
          'running',
          col + 1,
          4,
          [{ col, row, type: 'safe' }],
          candNode.id
        );

        if (solve(col + 1, candNode.id)) {
          return true;
        }

        // Backtrack
        board[col] = null;
        exploredSquares.add(`${col},${row}`);
        backtracks++;
        candNode.outcome = 'backtracked';
        candNode.lastStepIndex = steps.length;
        pushStep(
          `Backtracking to Column ${col + 1}; removing queen from ${sq} and trying alternative position.`,
          'backtracking',
          col + 1,
          6,
          [{ col, row, type: 'explored' }],
          candNode.id
        );
        frameStack.pop();
      } else {
        exploredSquares.add(`${col},${row}`);
        candNode.outcome = 'conflict';
        candNode.lastStepIndex = steps.length;
        // Highlight conflicting queens too
        const conflictHighlights: CellHighlight[] = [{ col, row, type: 'conflict' }];
        for (const q of currentQueens) {
          if (!isPositionSafe([q], candidate)) {
            conflictHighlights.push({ col: q.col, row: q.row, type: 'conflict' });
          }
        }
        pushStep(
          `Conflict detected at ${sq}.`,
          'running',
          col + 1,
          3,
          conflictHighlights,
          candNode.id,
          candFrame
        );
      }
    }

    return false;
  }

  solve(0, rootNode.id);

  const finalQueens = getCurrentQueens();
  const executionTimeMs = Math.max(0.01, Number((performance.now() - startTime).toFixed(3)));

  return {
    algorithm: 'backtracking',
    steps,
    solved,
    finalQueens,
    searchTree,
    metrics: {
      assignments,
      backtracks,
      iterations: positionsExplored,
      conflicts: countAttackingPairs(finalQueens),
      executionTimeMs,
      solutionStatus: solved ? 'Solved' : 'Unfinished',
    },
    heuristicHistory,
  };
}
