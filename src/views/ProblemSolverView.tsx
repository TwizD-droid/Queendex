import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Flame,
  MousePointerClick,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  computeBoardHeatmap,
  countAttackingPairs,
  formatSquare,
  generateRandomColumnArrangement,
  getAttackedSquaresByQueen,
  isValidSolution,
} from '../algorithms/chessUtils';
import { runBacktrackingSolver } from '../algorithms/backtrackingSolver';
import { runCspSolver } from '../algorithms/cspSolver';
import { runLocalSearchSolver } from '../algorithms/localSearchSolver';
import { AlgorithmId, QueenPos, SolverResult } from '../algorithms/types';
import { ChessBoard } from '../components/ChessBoard';
import { PlaybackControls } from '../components/PlaybackControls';
import { SearchTreeVisualizer } from '../components/SearchTreeVisualizer';

interface ProblemSolverViewProps {
  initialAlgorithm?: AlgorithmId;
}

export const ProblemSolverView: React.FC<ProblemSolverViewProps> = ({
  initialAlgorithm = 'backtracking',
}) => {
  const [algorithm, setAlgorithm] = useState<AlgorithmId>(initialAlgorithm);
  const [manualQueens, setManualQueens] = useState<QueenPos[]>([]);
  const [selectedQueen, setSelectedQueen] = useState<QueenPos | null>(null);
  const [interactionMode, setInteractionMode] = useState<'toggle' | 'inspect'>('toggle');
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [hoveredCoords, setHoveredCoords] = useState<{ col: number; row: number } | null>(null);
  const [trace, setTrace] = useState<SolverResult | null>(null);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(180);
  const [boardNotice, setBoardNotice] = useState<string | null>(null);
  const logContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setAlgorithm(initialAlgorithm);
  }, [initialAlgorithm]);

  const currentStep = trace ? trace.steps[stepIndex] : null;
  const activeQueens = currentStep ? currentStep.queens : manualQueens;
  const activeHighlights = currentStep ? currentStep.highlights : [];

  const effectiveHeatmap = showHeatmap && !isPlaying && (trace === null || algorithm !== 'csp');

  const hoveredSafetyInfo = useMemo(() => {
    if (!effectiveHeatmap || !hoveredCoords) return null;
    const map = computeBoardHeatmap(activeQueens);
    return map.get(`${hoveredCoords.col},${hoveredCoords.row}`) ?? null;
  }, [effectiveHeatmap, hoveredCoords, activeQueens]);

  const attackingPairsCount = useMemo(
    () => countAttackingPairs(activeQueens),
    [activeQueens]
  );
  const solved = useMemo(() => isValidSolution(activeQueens), [activeQueens]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying || !trace) return;
    if (stepIndex >= trace.steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const id = window.setTimeout(() => {
      setStepIndex((prev) => Math.min(prev + 1, trace.steps.length - 1));
    }, speedMs);
    return () => window.clearTimeout(id);
  }, [isPlaying, trace, stepIndex, speedMs]);

  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTo({
        top: logContainerRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [stepIndex]);

  const handleSquareClick = (col: number, row: number) => {
    // Exit trace mode into manual editing if user edits the board directly
    if (trace) {
      setIsPlaying(false);
      setManualQueens(activeQueens);
      setTrace(null);
      setStepIndex(0);
    }

    const existingIdx = (trace ? activeQueens : manualQueens).findIndex(
      (q) => q.col === col && q.row === row
    );

    if (interactionMode === 'inspect') {
      if (existingIdx >= 0) {
        const clicked = (trace ? activeQueens : manualQueens)[existingIdx];
        setSelectedQueen((prev) =>
          prev && prev.col === col && prev.row === row ? null : clicked
        );
      } else {
        setSelectedQueen(null);
      }
      return;
    }

    const baseList = trace ? activeQueens : manualQueens;
    if (existingIdx >= 0) {
      const next = baseList.filter((_, i) => i !== existingIdx);
      setManualQueens(next);
      if (selectedQueen && selectedQueen.col === col && selectedQueen.row === row) {
        setSelectedQueen(null);
      }
      setBoardNotice(null);
    } else {
      if (baseList.length >= 8) {
        setBoardNotice('Maximum of 8 queens reached. Click an existing queen to remove it.');
        return;
      }
      const added: QueenPos = { col, row };
      setManualQueens([...baseList, added]);
      setSelectedQueen(added);
      setBoardNotice(null);
    }
  };

  const handleQueenMove = (from: QueenPos, to: QueenPos) => {
    const baseList = trace ? activeQueens : manualQueens;
    if (trace) {
      setIsPlaying(false);
      setTrace(null);
      setStepIndex(0);
    }
    const occupiedTarget = baseList.some((q) => q.col === to.col && q.row === to.row);
    if (occupiedTarget) {
      setBoardNotice('Target square already contains a queen.');
      return;
    }
    const next = baseList.map((q) =>
      q.col === from.col && q.row === from.row ? { col: to.col, row: to.row } : q
    );
    setManualQueens(next);
    setSelectedQueen({ col: to.col, row: to.row });
    setBoardNotice(null);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setTrace(null);
    setStepIndex(0);
    setManualQueens([]);
    setSelectedQueen(null);
    setBoardNotice(null);
  };

  const handleRandom = () => {
    setIsPlaying(false);
    setTrace(null);
    setStepIndex(0);
    const randomQueens = generateRandomColumnArrangement();
    setManualQueens(randomQueens);
    setSelectedQueen(null);
    setBoardNotice(null);
  };

  const computeTrace = (): SolverResult => {
    setSelectedQueen(null);
    setBoardNotice(null);

    if (algorithm === 'csp') {
      const colsUnique = new Set(manualQueens.map((q) => q.col)).size === manualQueens.length;
      const canSeed =
        manualQueens.length > 0 &&
        manualQueens.length < 8 &&
        colsUnique &&
        countAttackingPairs(manualQueens) === 0;
      if (manualQueens.length > 0 && !canSeed) {
        setBoardNotice('Existing board had conflicts or 8 queens; CSP started from an empty board.');
      }
      return runCspSolver({
        useForwardChecking: true,
        useMRV: true,
        initialQueens: canSeed ? manualQueens : undefined,
      });
    } else if (algorithm === 'backtracking') {
      if (manualQueens.length > 0) {
        setBoardNotice('Recursive Backtracking starts from an empty board at Column 1.');
      }
      return runBacktrackingSolver();
    } else {
      const colsUnique = new Set(manualQueens.map((q) => q.col)).size === manualQueens.length;
      const seed = manualQueens.length === 8 && colsUnique ? manualQueens : undefined;
      return runLocalSearchSolver({
        allowRandomRestart: true,
        initialQueens: seed,
      });
    }
  };

  const handleSolve = () => {
    setIsPlaying(false);
    const result = computeTrace();
    setTrace(result);
    setStepIndex(0);
    setIsPlaying(true);
  };

  const handleTogglePlay = () => {
    if (!trace) {
      handleSolve();
      return;
    }
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (stepIndex >= trace.steps.length - 1) {
      setStepIndex(0);
    }
    setIsPlaying(true);
  };

  const handleStepForward = () => {
    setIsPlaying(false);
    if (!trace) {
      const result = computeTrace();
      setTrace(result);
      setStepIndex(result.steps.length > 1 ? 1 : 0);
      return;
    }
    setStepIndex((i) => Math.min(trace.steps.length - 1, i + 1));
  };

  const attackedCount = useMemo(() => {
    if (!selectedQueen) return 0;
    return getAttackedSquaresByQueen(selectedQueen).size;
  }, [selectedQueen]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-10">
      <div>
        <div className="mb-8 space-y-2">
          <p className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E] uppercase tracking-wider">
            Interactive Workbench
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
            8 Queens Problem Solver
          </h1>
          <p className="text-sm sm:text-base text-[#6B6963] dark:text-[#A8A59E] max-w-2xl">
            Place queens manually on the board to inspect conflict heatmaps, or select an AI
            solver to watch the search tree unfold step by step.
          </p>
        </div>

        {/* Two-Column Desktop Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Chessboard */}
          <div className="lg:col-span-6 space-y-3.5">
            {/* Mode Toggle & Heatmap Control */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div
                className="inline-flex items-center gap-1 p-1 rounded-md bg-[#EEEED2] dark:bg-[#21201D] border border-[#DCDCD0] dark:border-[#4E4B45]"
                role="group"
                aria-label="Board interaction mode"
              >
                <button
                  type="button"
                  onClick={() => setInteractionMode('toggle')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    interactionMode === 'toggle'
                      ? 'bg-white dark:bg-[#302E2B] text-[#262421] dark:text-[#F5F5F0] shadow-sm'
                      : 'text-[#6B6963] dark:text-[#A8A59E] hover:text-[#262421] dark:hover:text-[#F5F5F0]'
                  }`}
                >
                  <MousePointerClick className="w-3.5 h-3.5" />
                  <span>Place / Remove</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInteractionMode('inspect')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    interactionMode === 'inspect'
                      ? 'bg-white dark:bg-[#302E2B] text-[#262421] dark:text-[#F5F5F0] shadow-sm'
                      : 'text-[#6B6963] dark:text-[#A8A59E] hover:text-[#262421] dark:hover:text-[#F5F5F0]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Inspect Attacks</span>
                </button>
              </div>

              <button
                type="button"
                aria-pressed={showHeatmap}
                onClick={() => {
                  if (trace !== null && isPlaying) {
                    setIsPlaying(false);
                  }
                  setShowHeatmap((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  showHeatmap
                    ? 'border-[#769656] bg-[#5D823D]/15 text-[#98C36E]'
                    : 'border-[#4E4B45] bg-[#302E2B] text-[#A8A59E] hover:text-[#F5F5F0]'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Safety Heatmap</span>
              </button>
            </div>

            {selectedQueen && (
              <div className="flex items-center justify-between gap-2 text-xs text-[#F5F5F0] px-3 py-2 rounded-md bg-[#302E2B] border border-[#45433E]">
                <span className="tabular-nums">
                  Selected Queen: <strong>{formatSquare(selectedQueen.col, selectedQueen.row)}</strong>{' '}
                  · {attackedCount} attacked squares
                </span>
                {!trace && (
                  <button
                    type="button"
                    onClick={() => {
                      setManualQueens((prev) =>
                        prev.filter(
                          (q) => !(q.col === selectedQueen.col && q.row === selectedQueen.row)
                        )
                      );
                      setSelectedQueen(null);
                    }}
                    className="inline-flex items-center gap-1 text-[#F28B82] hover:underline cursor-pointer"
                    title="Remove selected queen"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            )}

            <ChessBoard
              queens={activeQueens}
              highlights={activeHighlights}
              selectedQueen={selectedQueen}
              onSquareClick={handleSquareClick}
              onQueenSelect={interactionMode === 'inspect' ? setSelectedQueen : undefined}
              onQueenMove={handleQueenMove}
              onSquareHover={(info) =>
                setHoveredCoords(info ? { col: info.col, row: info.row } : null)
              }
              showAttackLines={true}
              showSelectedAttacks={true}
              showSafetyHeatmap={effectiveHeatmap}
              showDomainDots={algorithm === 'csp' && trace !== null}
              stepDurationMs={isPlaying ? speedMs : 220}
            />

            {/* Live Hover Square Inspector */}
            <div
              aria-live="polite"
              className="rounded-lg border border-[#45433E] bg-[#302E2B] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              {!showHeatmap ? (
                <span className="text-[#A8A59E]">
                  Safety Heatmap is off. Enable it to preview per-square conflict counts on hover.
                </span>
              ) : isPlaying ? (
                <span className="text-[#A8A59E]">
                  Safety Heatmap paused during solver animation. Pause playback to inspect squares.
                </span>
              ) : trace !== null && algorithm === 'csp' ? (
                <span className="text-[#A8A59E]">
                  Showing CSP domain pruning. Edit the board or switch solver to inspect conflict heat.
                </span>
              ) : hoveredSafetyInfo ? (
                hoveredSafetyInfo.occupied ? (
                  <div className="flex items-center gap-2 text-[#F5F5F0]">
                    <span className="font-semibold tabular-nums">
                      Square {formatSquare(hoveredSafetyInfo.col, hoveredSafetyInfo.row)}
                    </span>
                    <span aria-hidden="true" className="text-[#A8A59E]">·</span>
                    <span className="text-[#A8A59E]">
                      Occupied by Queen{' '}
                      {hoveredSafetyInfo.conflictCount > 0
                        ? `(${hoveredSafetyInfo.conflictCount} attacking queen${
                            hoveredSafetyInfo.conflictCount === 1 ? '' : 's'
                          })`
                        : '(0 conflicts)'}
                    </span>
                  </div>
                ) : hoveredSafetyInfo.conflictCount === 0 ? (
                  <div className="flex items-center gap-2 text-[#98C36E]">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span className="font-semibold tabular-nums">
                      Square {formatSquare(hoveredSafetyInfo.col, hoveredSafetyInfo.row)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Safe placement (0 attackers)</span>
                  </div>
                ) : (
                  <div
                    className={`flex flex-wrap items-center gap-2 ${
                      hoveredSafetyInfo.conflictCount === 1 ? 'text-[#F5D58E]' : 'text-[#F28B82]'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span className="font-semibold tabular-nums">
                      Square {formatSquare(hoveredSafetyInfo.col, hoveredSafetyInfo.row)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {hoveredSafetyInfo.conflictCount} conflict
                      {hoveredSafetyInfo.conflictCount === 1 ? '' : 's'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#D6D4CC]">
                      Attacked by{' '}
                      {hoveredSafetyInfo.attackers
                        .map((a) => formatSquare(a.col, a.row))
                        .join(', ')}
                    </span>
                  </div>
                )
              ) : (
                <div className="flex flex-wrap items-center justify-between w-full gap-2 text-[#A8A59E]">
                  <span>Hover or focus any square to preview queen attacks and safety.</span>
                  {activeQueens.length > 0 && (
                    <span className="tabular-nums text-[11px]">
                      0 = Safe · 1 = Caution · 2+ = High conflict
                    </span>
                  )}
                </div>
              )}
            </div>

            {boardNotice && (
              <p className="text-xs text-[#6B6963] dark:text-[#A8A59E] font-mono">{boardNotice}</p>
            )}
          </div>

          {/* Right: Controls, Status & Execution Trace */}
          <div className="lg:col-span-6 space-y-6">
            {/* Status Metrics Bar */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-4">
                <div className="text-xs text-[#6B6963] dark:text-[#A8A59E]">Queens Placed</div>
                <div className="mt-1 text-2xl font-mono font-semibold text-[#262421] dark:text-[#F5F5F0] tabular-nums">
                  {activeQueens.length}{' '}
                  <span className="text-sm font-normal text-[#6B6963] dark:text-[#A8A59E]">/ 8</span>
                </div>
              </div>

              <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-4">
                <div className="text-xs text-[#6B6963] dark:text-[#A8A59E]">Attacking Pairs</div>
                <div
                  className={`mt-1 text-2xl font-mono font-semibold tabular-nums ${
                    attackingPairsCount > 0 ? 'text-[#CA4B43]' : 'text-[#5D823D] dark:text-[#98C36E]'
                  }`}
                >
                  {attackingPairsCount}
                </div>
              </div>

              <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-4">
                <div className="text-xs text-[#6B6963] dark:text-[#A8A59E]">Board State</div>
                <div className="mt-1.5 flex items-center gap-1.5 text-sm font-medium">
                  {solved ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#5D823D] dark:text-[#98C36E] shrink-0" />
                      <span className="text-[#5D823D] dark:text-[#98C36E]">Valid Solution</span>
                    </>
                  ) : attackingPairsCount > 0 ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-[#CA4B43] shrink-0" />
                      <span className="text-[#9E372F] dark:text-[#F28B82]">Conflict</span>
                    </>
                  ) : (
                    <span className="text-[#6B6963] dark:text-[#A8A59E]">In Progress</span>
                  )}
                </div>
              </div>
            </div>

            {/* Completion Banner */}
            {solved && (
              <div
                role="status"
                className="rounded-lg border border-[#5D823D]/40 bg-[#5D823D]/10 px-4 py-3 flex items-center gap-3 text-sm text-[#3B5723] dark:text-[#C5E3A5]"
              >
                <CheckCircle2 className="w-5 h-5 text-[#5D823D] dark:text-[#98C36E] shrink-0" />
                <div>
                  <strong>Valid 8-Queen Solution Found.</strong> All 8 queens are placed with zero
                  row, column, or diagonal conflicts.
                </div>
              </div>
            )}

            {/* Algorithm Selector & Playback */}
            <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-5 space-y-5">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#6B6963] dark:text-[#A8A59E]">
                  Select AI Algorithm
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-md bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                  {(
                    [
                      { id: 'csp', label: 'CSP' },
                      { id: 'backtracking', label: 'Backtracking' },
                      { id: 'local-search', label: 'Local Search' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setAlgorithm(item.id);
                        setIsPlaying(false);
                        setTrace(null);
                        setStepIndex(0);
                      }}
                      className={`py-2 px-3 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                        algorithm === item.id
                          ? 'bg-[#5D823D] text-[#F5F5F0]'
                          : 'text-[#6B6963] dark:text-[#A8A59E] hover:text-[#262421] dark:hover:text-[#F5F5F0]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <PlaybackControls
                onSolve={handleSolve}
                onReset={handleReset}
                onRandom={handleRandom}
                onStepBack={() => {
                  setIsPlaying(false);
                  setStepIndex((i) => Math.max(0, i - 1));
                }}
                onStepForward={handleStepForward}
                onTogglePlay={handleTogglePlay}
                onSeekStep={(idx) => {
                  setIsPlaying(false);
                  setStepIndex(idx);
                }}
                isPlaying={isPlaying}
                canStepBack={trace !== null && stepIndex > 0}
                canStepForward={trace !== null && stepIndex < trace.steps.length - 1}
                hasTrace={trace !== null}
                speedMs={speedMs}
                onSpeedChange={setSpeedMs}
                currentStepIndex={stepIndex}
                totalSteps={trace ? trace.steps.length : 0}
              />
            </div>

            {/* Live Step Observation Log */}
            <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#262421] dark:text-[#F5F5F0]">
                  Execution Trace
                </h2>
                {trace && (
                  <span className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E] tabular-nums">
                    {trace.metrics.executionTimeMs} ms compute · {trace.steps.length} steps
                  </span>
                )}
              </div>

              {trace ? (
                <div className="space-y-3">
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E] text-xs font-mono text-[#262421] dark:text-[#F5F5F0]">
                    {currentStep?.logMessage}
                  </div>

                  <div
                    ref={logContainerRef}
                    className="max-h-48 overflow-y-auto space-y-1 pr-1 font-mono text-[11px] scroll-smooth"
                  >
                    {trace.steps.slice(Math.max(0, stepIndex - 14), stepIndex + 1).map((s) => {
                      const isCurr = s.stepNumber === currentStep?.stepNumber;
                      return (
                        <div
                          key={s.stepNumber}
                          className={`px-2 py-1 rounded ${
                            isCurr
                              ? 'bg-[#5D823D]/10 text-[#5D823D] dark:text-[#98C36E] font-medium'
                              : 'text-[#6B6963] dark:text-[#A8A59E]'
                          }`}
                        >
                          <span className="tabular-nums mr-2">
                            #{String(s.stepNumber).padStart(2, '0')}
                          </span>
                          <span>{s.logMessage}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
                  Click <strong>Solve</strong> to run the selected algorithm and observe every
                  decision, conflict check, backtrack, or heuristic move on the board.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Synchronized Search Tree & Call Stack Explorer when running Backtracking or CSP */}
      {trace && (algorithm === 'backtracking' || algorithm === 'csp') && (
        <SearchTreeVisualizer
          algorithm={algorithm}
          trace={trace}
          currentStepIndex={stepIndex}
          onSelectStep={(idx) => {
            setIsPlaying(false);
            setStepIndex(idx);
          }}
        />
      )}
    </div>
  );
};
