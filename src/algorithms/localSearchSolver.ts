import {
  countAttackingPairs,
  formatSquare,
  generateRandomColumnArrangement,
  getConflictingKeys,
} from './chessUtils';
import { AlgorithmStep, CellHighlight, QueenPos, SolverResult } from './types';

export interface LocalSearchOptions {
  allowRandomRestart: boolean;
  initialQueens?: QueenPos[];
  maxRestarts?: number;
  maxStepsPerRun?: number;
}

export const LOCAL_SEARCH_PSEUDOCODE = [
  'function minConflictsHillClimb():',
  '  board = randomQueenPerColumn()',
  '  while conflicts(board) > 0:',
  '    bestMove = minConflictRowMove(board)',
  '    if bestMove lowers h(n):',
  '      applyMove(board, bestMove)',
  '    else if allowRandomRestart:',
  '      board = randomQueenPerColumn()  // Escape local min',
  '    else: return LocalMinimum',
  '  return board  // h(n) = 0',
];

export function runLocalSearchSolver(options: LocalSearchOptions): SolverResult {
  const startTime = performance.now();
  const { allowRandomRestart, initialQueens, maxRestarts = 40, maxStepsPerRun = 60 } = options;

  const steps: AlgorithmStep[] = [];
  const heuristicHistory: { iteration: number; h: number; restart?: boolean }[] = [];

  // Initialize 8 queens (one per column)
  let current: QueenPos[];
  if (
    initialQueens &&
    initialQueens.length === 8 &&
    new Set(initialQueens.map((q) => q.col)).size === 8
  ) {
    current = [...initialQueens].sort((a, b) => a.col - b.col);
  } else {
    current = generateRandomColumnArrangement();
  }

  let iteration = 0;
  let queenMoves = 0;
  let randomRestarts = 0;
  let assignments = 8;
  let currentH = countAttackingPairs(current);

  const buildHighlights = (
    queens: QueenPos[],
    extra: CellHighlight[] = []
  ): CellHighlight[] => {
    const conflictKeys = getConflictingKeys(queens);
    const highlights: CellHighlight[] = queens.map((q) => ({
      col: q.col,
      row: q.row,
      type: conflictKeys.has(`${q.col},${q.row}`) ? 'conflict' : 'safe',
    }));
    return [...highlights, ...extra];
  };

  const pushStep = (
    logMessage: string,
    status: AlgorithmStep['status'],
    localMinimumDetected = false,
    isRestartStep = false,
    movedFrom: QueenPos | null = null,
    movedTo: QueenPos | null = null,
    extraHighlights: CellHighlight[] = [],
    pseudocodeLine?: number
  ) => {
    const h = countAttackingPairs(current);
    steps.push({
      stepNumber: steps.length + 1,
      queens: current.map((q) => ({ ...q })),
      highlights: buildHighlights(current, extraHighlights),
      logMessage,
      assignments,
      backtracks: 0,
      iterations: iteration,
      conflicts: h,
      heuristicH: h,
      queenMoves,
      randomRestarts,
      localMinimumDetected,
      isRestartStep,
      movedFrom,
      movedTo,
      pseudocodeLine,
      status,
    });
    heuristicHistory.push({ iteration: steps.length - 1, h, restart: isRestartStep });
  };

  pushStep(
    `Initial arrangement generated with h(n) = ${currentH} attacking pair${currentH === 1 ? '' : 's'}.`,
    currentH === 0 ? 'solved' : 'running',
    false,
    false,
    null,
    null,
    [],
    currentH === 0 ? 9 : 1
  );

  let runSteps = 0;
  let solved = currentH === 0;

  while (!solved) {
    if (runSteps >= maxStepsPerRun) {
      if (allowRandomRestart && randomRestarts < maxRestarts) {
        randomRestarts++;
        assignments += 8;
        current = generateRandomColumnArrangement();
        currentH = countAttackingPairs(current);
        runSteps = 0;
        pushStep(
          `Step budget reached without convergence. Performing Random Restart #${randomRestarts} (new h(n) = ${currentH}).`,
          'restarted',
          true,
          true,
          null,
          null,
          [],
          7
        );
        if (currentH === 0) {
          solved = true;
          break;
        }
        continue;
      } else {
        pushStep(
          `Search halted at h(n) = ${currentH}.`,
          'local-minimum',
          true,
          false,
          null,
          null,
          [],
          8
        );
        break;
      }
    }

    // Evaluate all single-queen column moves for conflicted queens (steepest descent Hill Climbing)
    const conflictKeys = getConflictingKeys(current);
    const conflictedCols = current
      .filter((q) => conflictKeys.has(`${q.col},${q.row}`))
      .map((q) => q.col);

    if (conflictedCols.length === 0) {
      solved = true;
      break;
    }

    let bestMoves: Array<{ col: number; row: number; h: number }> = [];
    let bestH = currentH;

    for (const col of conflictedCols) {
      const originalRow = current[col].row;
      for (let r = 0; r < 8; r++) {
        if (r === originalRow) continue;
        current[col].row = r;
        const nextH = countAttackingPairs(current);
        if (nextH < bestH) {
          bestH = nextH;
          bestMoves = [{ col, row: r, h: nextH }];
        } else if (nextH === bestH && nextH < currentH) {
          bestMoves.push({ col, row: r, h: nextH });
        }
      }
      current[col].row = originalRow;
    }

    iteration++;
    runSteps++;

    if (bestMoves.length > 0 && bestH < currentH) {
      const chosen = bestMoves[Math.floor(Math.random() * bestMoves.length)];
      const prevPos: QueenPos = { col: chosen.col, row: current[chosen.col].row };
      const nextPos: QueenPos = { col: chosen.col, row: chosen.row };
      current[chosen.col].row = chosen.row;
      currentH = bestH;
      queenMoves++;
      assignments++;

      if (currentH === 0) {
        solved = true;
        pushStep(
          `Moved Q${chosen.col + 1} from ${formatSquare(prevPos.col, prevPos.row)} to ${formatSquare(nextPos.col, nextPos.row)}. Conflicts reduced to h(n) = 0 — Global Solution Found!`,
          'solved',
          false,
          false,
          prevPos,
          nextPos,
          [{ col: prevPos.col, row: prevPos.row, type: 'explored' }],
          9
        );
      } else {
        pushStep(
          `Moved Q${chosen.col + 1}: ${formatSquare(prevPos.col, prevPos.row)} -> ${formatSquare(nextPos.col, nextPos.row)}. Heuristic reduced to h(n) = ${currentH}.`,
          'running',
          false,
          false,
          prevPos,
          nextPos,
          [
            { col: prevPos.col, row: prevPos.row, type: 'explored' },
            { col: nextPos.col, row: nextPos.row, type: 'exploring' },
          ],
          5
        );
      }
    } else {
      // No single-column move strictly reduces h(n) -> genuine Local Minimum!
      pushStep(
        `Local Minimum detected at h(n) = ${currentH}: every single-queen move increases or maintains conflicts.`,
        'local-minimum',
        true,
        false,
        null,
        null,
        [],
        allowRandomRestart ? 6 : 8
      );

      if (allowRandomRestart && randomRestarts < maxRestarts) {
        randomRestarts++;
        assignments += 8;
        current = generateRandomColumnArrangement();
        currentH = countAttackingPairs(current);
        runSteps = 0;
        pushStep(
          `Random Restart #${randomRestarts}: generated fresh board with h(n) = ${currentH}.`,
          currentH === 0 ? 'solved' : 'restarted',
          false,
          true,
          null,
          null,
          [],
          currentH === 0 ? 9 : 7
        );
        if (currentH === 0) {
          solved = true;
        }
      } else {
        break;
      }
    }
  }

  const executionTimeMs = Math.max(0.01, Number((performance.now() - startTime).toFixed(3)));

  return {
    algorithm: 'local-search',
    steps,
    solved,
    finalQueens: current.map((q) => ({ ...q })),
    metrics: {
      assignments,
      backtracks: null,
      iterations: iteration,
      conflicts: currentH,
      executionTimeMs,
      solutionStatus: solved ? 'Solved' : 'Local Minimum',
    },
    heuristicHistory,
  };
}
