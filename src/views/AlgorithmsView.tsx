import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  Code2,
  Compass,
  Cpu,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BACKTRACKING_PSEUDOCODE, runBacktrackingSolver } from '../algorithms/backtrackingSolver';
import { formatSquare, generateRandomColumnArrangement } from '../algorithms/chessUtils';
import { CSP_PSEUDOCODE, runCspSolver } from '../algorithms/cspSolver';
import { LOCAL_SEARCH_PSEUDOCODE, runLocalSearchSolver } from '../algorithms/localSearchSolver';
import { AlgorithmId, QueenPos, SolverResult } from '../algorithms/types';
import { ChessBoard } from '../components/ChessBoard';
import { SearchTreeVisualizer } from '../components/SearchTreeVisualizer';

interface AlgorithmsViewProps {
  selectedAlgorithm: AlgorithmId;
  onSelectAlgorithm: (alg: AlgorithmId) => void;
  onOpenSolver?: () => void;
}

const PARADIGM_META: Record<
  AlgorithmId,
  {
    index: string;
    tag: string;
    title: string;
    shortDesc: string;
    kicker: string;
    headline: string;
    summary: string;
    steps: string[];
    howItWorks: {
      phase: string;
      detail: string;
    }[];
    aiImplementation: {
      stateRepresentation: string;
      decisionRule: string;
      pruningOrEscape: string;
      complexityAndGuarantee: string;
      realWorldUses: string;
    };
  }
> = {
  csp: {
    index: '01',
    tag: 'CSP',
    title: 'Constraint Satisfaction',
    shortDesc: 'Define the rules. Eliminate invalid possibilities.',
    kicker: 'CONSTRAINT PROPAGATION',
    headline: 'Define the rules. Eliminate dead ends before you even step.',
    summary:
      'CSP treats each column as a variable with a domain of legal rows. After every assignment, Forward Checking prunes attacked rows and diagonals across remaining columns, shrinking the search tree dramatically.',
    steps: [
      'Select the unassigned column with the fewest remaining legal rows (MRV)',
      'Assign a consistent row and propagate row and diagonal exclusions',
      'Backtrack immediately if any unassigned column drops to zero options',
    ],
    howItWorks: [
      {
        phase: '1. Formulate Variables & Domains',
        detail:
          'Rather than searching all 64 squares for 8 queens (~4.4 billion placements), CSP models each column Q1–Q8 as a variable whose initial domain is D = {1, 2, …, 8}. Placing one variable per column enforces column uniqueness automatically.',
      },
      {
        phase: '2. Fail-First Selection (MRV)',
        detail:
          'Before guessing a square, the Minimum Remaining Values heuristic scans all unassigned columns and picks the one with the fewest legal rows left. Tackling the tightest bottleneck first exposes dead ends early instead of several levels deeper.',
      },
      {
        phase: '3. Forward Checking Propagation',
        detail:
          'Once a queen is placed at (col, row), the solver immediately sweeps every unassigned column and deletes any row equal to row or lying on either diagonal (|c′ − col| = |r′ − row|). Invalid squares are crossed out before they are ever visited.',
      },
      {
        phase: '4. Domain Wipeout & Instant Backtrack',
        detail:
          'If Forward Checking shrinks any unassigned column’s domain to 0 legal rows, the AI proves that no valid completion can exist down this branch, immediately undoes the assignment, restores the saved domain snapshot, and tries the next candidate row.',
      },
    ],
    aiImplementation: {
      stateRepresentation:
        'An array of 8 integer domain lists (number[][]) paired with an assigned-column set and partial board vector. Each recursion frame clones current domains so undoing an assignment cleanly restores pruned candidates.',
      decisionRule:
        'selectUnassignedVariable() chooses argmin |domain[col]| (MRV), then tests each remaining row against binary no-attack constraints (r_i ≠ r_j and |c_i − c_j| ≠ |r_i − r_j|).',
      pruningOrEscape:
        '1-step arc/domain pruning via Forward Checking detects domain wipeouts immediately after assignment—typically reducing 8-Queens from ~1,800+ explorations down to ~15–20 steps with near-zero backtracking.',
      complexityAndGuarantee:
        'Worst-case O(N!) time and O(N²) cloned domain space per path, though practically near-linear for 8-Queens. Complete and exact: guaranteed to find a valid solution if one exists.',
      realWorldUses:
        'SAT/SMT solvers, airline crew and university exam timetabling, compiler register allocation, automated planning, and industrial configuration engines.',
    },
  },
  backtracking: {
    index: '02',
    tag: 'DFS',
    title: 'Backtracking Search',
    shortDesc: 'Explore. Detect conflicts. Retrace.',
    kicker: 'DEPTH-FIRST EXPLORATION',
    headline: 'Place a queen, go deeper, and step back the moment it fails.',
    summary:
      'Backtracking walks the search tree one column at a time. When no safe row remains, it undoes the most recent decision and tries the next branch, guaranteeing that every solution can be found.',
    steps: [
      'Place a queen in the first safe row of the current column',
      'Recurse into the next column',
      'On a dead end, retrace and try the next row',
    ],
    howItWorks: [
      {
        phase: '1. Column-by-Column Tree Expansion',
        detail:
          'The solver treats Column 1 (col = 0) as the root of a depth-first search tree and systematically tests candidate rows from Row 1 up to Row 8, never considering two queens in the same column.',
      },
      {
        phase: '2. Pairwise Safety Verification',
        detail:
          'For each candidate square (col, row), the solver calls isPositionSafe() against already-placed queens in columns 0 through col − 1, checking for shared rows or diagonals (|q.col − col| = |q.row − row|).',
      },
      {
        phase: '3. Recursive Descent',
        detail:
          'As soon as a safe row is found, the queen is placed on the board and solve(col + 1) pushes a new recursive frame onto the call stack, deepening the partial solution until col reaches 8.',
      },
      {
        phase: '4. Dead End & Chronological Retrace',
        detail:
          'If all 8 rows in the current column conflict with earlier queens, solve(col) returns false. Execution unwinds to col − 1, removes the previous queen, marks that square explored, and advances the loop to row + 1.',
      },
    ],
    aiImplementation: {
      stateRepresentation:
        'A single 1D column vector board[0..7] storing row | null. Because each index represents one file, column collisions are impossible by construction and memory stays O(N).',
      decisionRule:
        'Deterministic depth-first recursion (solve(col)) evaluating rows in fixed 0..7 order without lookahead—conflicts are only discovered when execution actually reaches a blocked column.',
      pruningOrEscape:
        'Prunes invalid partial prefixes as soon as a row check fails, avoiding full 8-queen permutations. However, without Forward Checking, early mistakes in Col 1–2 can trigger chronological thrashing (~1,859 explored squares on 8-Queens).',
      complexityAndGuarantee:
        'O(N!) worst-case time complexity with O(N) call-stack space. Complete and deterministic: always finds the lexicographically first solution (or all 92 distinct solutions if search continues).',
      realWorldUses:
        'Prolog logic inference and unification, automated theorem provers, recursive-descent parsing, maze and graph cycle solvers, and exact combinatorial search baselines.',
    },
  },
  'local-search': {
    index: '03',
    tag: 'HILL CLIMBING',
    title: 'Local Search',
    shortDesc: 'Improve. Minimize conflicts. Converge.',
    kicker: 'MIN-CONFLICTS HEURISTIC',
    headline: 'Start with chaos. Repair the board until no queen is under attack.',
    summary:
      'Local search places all eight queens at once, then repeatedly moves a conflicted queen to the row with the fewest attacks. It is remarkably fast, but it can stall on a plateau and needs restarts.',
    steps: [
      'Generate a complete random arrangement',
      'Measure h(n), the number of attacking pairs',
      'Move a conflicted queen to its lowest-conflict row',
    ],
    howItWorks: [
      {
        phase: '1. Complete Random Initialization',
        detail:
          'Unlike constructive solvers that build from an empty board, Local Search begins with all 8 queens already on the board—one queen placed at a random row in each column—creating an initially conflicted state.',
      },
      {
        phase: '2. Heuristic Objective Function h(n)',
        detail:
          'Board quality is scored by the heuristic h(n): the exact count of attacking queen pairs (shared rows or diagonals). Every move seeks to drive h(n) downhill toward the global minimum h(n) = 0.',
      },
      {
        phase: '3. Steepest-Descent Neighbor Repair',
        detail:
          'At each iteration, the solver examines every conflicted queen and simulates sliding it to each of the 7 alternative rows in its column, selecting the single move that yields the lowest resulting h(n).',
      },
      {
        phase: '4. Local Minima & Random Restart',
        detail:
          'Steepest-descent hill climbing stalls whenever every single-queen move keeps h(n) the same or makes it worse—a local minimum (~86% of random starts). Random Restart shuffles a fresh board so the search escapes and converges.',
      },
    ],
    aiImplementation: {
      stateRepresentation:
        'A complete 8-queen state array queens[col] = row representing one point in an elevation landscape defined by the conflict heuristic h(n). No recursion tree or domain snapshots are stored.',
      decisionRule:
        'Greedy neighborhood evaluation across 8 × 7 = 56 single-column candidate moves per step (Min-Conflicts steepest descent), updating the board in place whenever Δh < 0.',
      pruningOrEscape:
        'Pure hill climbing cannot take uphill moves, making it incomplete on plateaus. Wrapping it with Random Restarts turns a memoryless greedy repair loop into a probabilistically complete anytime solver.',
      complexityAndGuarantee:
        'O(N) space and near-constant expected repair steps (~10–40 moves on 8-Queens with restarts; scales to N = 1,000,000+ queens in O(N) expected time). Incomplete without restarts; probabilistically complete with restarts.',
      realWorldUses:
        'VLSI silicon placement and routing, large-scale vehicle routing and logistics scheduling, neural hyperparameter search, simulated annealing, and anytime robotics planning.',
    },
  },
};

const CspStrategyMiniBoard: React.FC = () => {
  const [selectedRow, setSelectedRow] = useState(1);
  return (
    <div className="space-y-2.5 flex flex-col items-center">
      <div className="grid grid-cols-4 gap-0.5 p-1 rounded-md bg-[#EEEED2] dark:bg-[#21201D] border border-[#DCDCD0] dark:border-[#4E4B45] w-40">
        {[3, 2, 1, 0].map((r) =>
          [0, 1, 2, 3].map((c) => {
            const isQ = c === 0 && r === selectedRow;
            const pruned = c > 0 && (r === selectedRow || c === Math.abs(r - selectedRow));
            const isDark = (c + r) % 2 === 0;
            return (
              <button
                key={`${c}-${r}`}
                type="button"
                data-board-square="true"
                onClick={() => c === 0 && setSelectedRow(r)}
                className={`aspect-square rounded-[2px] flex items-center justify-center text-[11px] font-bold transition-colors ${
                  c === 0 ? 'cursor-pointer hover:ring-1 hover:ring-[#5D823D]' : 'cursor-default'
                } ${isDark ? 'bg-[#769656]' : 'bg-[#EEEED2]'}`}
              >
                {isQ ? (
                  <span className="text-[#161514] underline decoration-2">Q</span>
                ) : pruned ? (
                  <span className={isDark ? 'text-[#EEEED2]/55' : 'text-[#6B6963]/70'}>×</span>
                ) : (
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isDark ? 'bg-[#EEEED2]/85' : 'bg-[#5D823D]/80'
                    }`}
                  />
                )}
              </button>
            );
          })
        )}
      </div>
      <span className="text-[11px] text-[#6B6963] dark:text-[#A8A59E] text-center">
        Click Col 1 squares to prune domains
      </span>
    </div>
  );
};

const BacktrackStrategyMiniBoard: React.FC = () => {
  const states = [
    { label: 'Step: explore (1, 2) and solve', placed: [{ c: 0, r: 2 }, { c: 1, r: 0 }, { c: 2, r: 3 }, { c: 3, r: 1 }], conflict: null },
    { label: 'Step: conflict at Col 3, Row 2', placed: [{ c: 0, r: 1 }, { c: 1, r: 3 }], conflict: { c: 2, r: 2 } },
    { label: 'Step: backtrack to Col 2', placed: [{ c: 0, r: 1 }, { c: 1, r: 0 }], conflict: null },
  ];
  const [idx, setIdx] = useState(0);
  const curr = states[idx];

  return (
    <div className="space-y-2.5 flex flex-col items-center">
      <div className="grid grid-cols-4 gap-0.5 p-1 rounded-md bg-[#EEEED2] dark:bg-[#21201D] border border-[#DCDCD0] dark:border-[#4E4B45] w-40">
        {[3, 2, 1, 0].map((r) =>
          [0, 1, 2, 3].map((c) => {
            const hasQ = curr.placed.some((p) => p.c === c && p.r === r);
            const isConf = curr.conflict && curr.conflict.c === c && curr.conflict.r === r;
            const isDark = (c + r) % 2 === 0;
            return (
              <div
                key={`${c}-${r}`}
                className={`aspect-square rounded-[2px] flex items-center justify-center text-[11px] font-bold ${
                  isDark ? 'bg-[#769656]' : 'bg-[#EEEED2]'
                } ${isConf ? 'ring-2 ring-inset ring-[#CA4B43] bg-[#CA4B43]/35' : ''}`}
              >
                {hasQ && <span className="text-[#161514] underline decoration-2">Q</span>}
                {isConf && <span className="text-[#CA4B43]">×</span>}
              </div>
            );
          })
        )}
      </div>
      <button
        type="button"
        onClick={() => setIdx((i) => (i + 1) % states.length)}
        className="text-[11px] font-medium text-[#6B6963] dark:text-[#A8A59E] hover:text-[#262421] dark:hover:text-[#F5F5F0] px-2 py-0.5 rounded cursor-pointer"
      >
        {curr.label}
      </button>
    </div>
  );
};

const LocalSearchStrategyMiniBoard: React.FC = () => {
  const frames = [
    { h: 3, rows: [1, 1, 2, 0] },
    { h: 1, rows: [1, 3, 2, 0] },
    { h: 0, rows: [1, 3, 0, 2] },
  ];
  const [step, setStep] = useState(0);
  const frame = frames[step];

  return (
    <div className="space-y-2.5 flex flex-col items-center">
      <div className="grid grid-cols-4 gap-0.5 p-1 rounded-md bg-[#EEEED2] dark:bg-[#21201D] border border-[#DCDCD0] dark:border-[#4E4B45] w-40">
        {[3, 2, 1, 0].map((r) =>
          [0, 1, 2, 3].map((c) => {
            const hasQ = frame.rows[c] === r;
            const isDark = (c + r) % 2 === 0;
            return (
              <div
                key={`${c}-${r}`}
                className={`aspect-square rounded-[2px] flex items-center justify-center text-[11px] font-bold ${
                  isDark ? 'bg-[#769656]' : 'bg-[#EEEED2]'
                }`}
              >
                {hasQ && (
                  <span
                    className={`underline decoration-2 ${
                      frame.h === 0 ? 'text-[#161514]' : 'text-[#CA4B43]'
                    }`}
                  >
                    Q
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>
      <button
        type="button"
        onClick={() => setStep((s) => (s + 1) % frames.length)}
        className={`text-[11px] font-medium px-2 py-0.5 rounded cursor-pointer tabular-nums ${
          frame.h === 0
            ? 'text-[#5D823D] dark:text-[#98C36E]'
            : 'text-[#C5A028]'
        }`}
      >
        Improve state: h(n) = {frame.h}
      </button>
    </div>
  );
};

export const AlgorithmsView: React.FC<AlgorithmsViewProps> = ({
  selectedAlgorithm,
  onSelectAlgorithm,
  onOpenSolver,
}) => {
  // CSP Options
  const [useForwardChecking, setUseForwardChecking] = useState(true);
  const [useMRV, setUseMRV] = useState(true);

  // Local Search Options
  const [allowRandomRestart, setAllowRandomRestart] = useState(true);
  const [localSeed, setLocalSeed] = useState<QueenPos[]>(() => generateRandomColumnArrangement());

  // Execution Trace & Playback
  const [trace, setTrace] = useState<SolverResult | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(180);

  const logContainerRef = useRef<HTMLDivElement | null>(null);

  // Initialize solver trace when algorithm or options change
  const executeAlgorithm = (
    alg: AlgorithmId,
    autoPlay: boolean,
    customSeed?: QueenPos[]
  ) => {
    setIsPlaying(false);
    let result: SolverResult;
    if (alg === 'csp') {
      result = runCspSolver({ useForwardChecking, useMRV });
    } else if (alg === 'backtracking') {
      result = runBacktrackingSolver();
    } else {
      result = runLocalSearchSolver({
        allowRandomRestart,
        initialQueens: customSeed ?? localSeed,
      });
    }
    setTrace(result);
    setStepIndex(0);
    if (autoPlay) setIsPlaying(true);
  };

  useEffect(() => {
    executeAlgorithm(selectedAlgorithm, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAlgorithm, useForwardChecking, useMRV, allowRandomRestart]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying || !trace) return;
    if (stepIndex >= trace.steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIndex((prev) => Math.min(prev + 1, trace.steps.length - 1));
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, trace, stepIndex, speedMs]);

  // Keep execution log scrolled smoothly
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTo({
        top: logContainerRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [stepIndex]);

  const currentStep = trace ? trace.steps[stepIndex] : null;

  const liveHeuristicSeries = useMemo(() => {
    if (!trace || selectedAlgorithm !== 'local-search') return [];
    return trace.heuristicHistory.slice(0, stepIndex + 1);
  }, [trace, stepIndex, selectedAlgorithm]);

  const handleReset = () => {
    setIsPlaying(false);
    setStepIndex(0);
  };

  const handleNewRandomSeed = () => {
    const fresh = generateRandomColumnArrangement();
    setLocalSeed(fresh);
    executeAlgorithm('local-search', false, fresh);
  };

  const scrollToWorkbench = () => {
    const el = document.getElementById('interactive-workbench');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const activeMeta = PARADIGM_META[selectedAlgorithm];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-12">
      {/* Top Section: Combined Paradigm Selector Rail + Editorial Strategy Breakdown */}
      <section className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E0DFD5] dark:border-[#45433E] pb-6">
          <div className="space-y-2">
            <p className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E] uppercase tracking-wider">
              Three Algorithmic Paradigms
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#262421] dark:text-[#F5F5F0] text-balance max-w-xl">
              How Artificial Intelligence Reasons About Constraints
            </h1>
          </div>

          {onOpenSolver && (
            <button
              type="button"
              onClick={onOpenSolver}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md text-[#5D823D] dark:text-[#98C36E] hover:bg-[#5D823D]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              <span>Open Interactive Solver</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 2-Column Editorial Paradigm Selector + Interactive Breakdown Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Rail: 3 Stacked Paradigm Cards */}
          <div className="lg:col-span-4 space-y-3" role="tablist" aria-label="Select AI Paradigm">
            {(['csp', 'backtracking', 'local-search'] as const).map((algId) => {
              const item = PARADIGM_META[algId];
              const isSelected = selectedAlgorithm === algId;
              return (
                <button
                  key={algId}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectAlgorithm(algId)}
                  className={`w-full text-left p-5 rounded-xl border cursor-pointer ${
                    isSelected
                      ? 'border-[#769656] bg-[#5D823D]/10 dark:bg-[#5D823D]/15 shadow-sm'
                      : 'border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] hover:border-[#769656]/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#6B6963] dark:text-[#A8A59E] mb-2">
                    <span>{item.index}</span>
                    <span>{item.tag}</span>
                  </div>
                  <div className="font-editorial text-lg font-semibold text-[#262421] dark:text-[#F5F5F0]">
                    {item.title}
                  </div>
                  <p className="mt-1 text-sm text-[#6B6963] dark:text-[#A8A59E]">
                    {item.shortDesc}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Editorial Strategy Card */}
          <div className="lg:col-span-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedAlgorithm}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-xl border border-[#45433E] bg-[#302E2B] p-6 sm:p-8"
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                  <div className="md:col-span-8 space-y-4">
                    <div className="text-xs tracking-wider uppercase text-[#98C36E] font-semibold">
                      {activeMeta.kicker}
                    </div>
                    <h2 className="font-editorial text-2xl sm:text-[1.8rem] font-semibold leading-tight text-[#F5F5F0] text-balance">
                      {activeMeta.headline}
                    </h2>
                    <p className="text-[15px] text-[#D6D4CC] leading-relaxed">
                      {activeMeta.summary}
                    </p>

                    <ol className="space-y-2.5 pt-2">
                      {activeMeta.steps.map((stepText, idx) => (
                        <li key={idx} className="flex items-start gap-3 text-sm">
                          <span className="text-xs text-[#A8A59E] pt-0.5 tabular-nums font-semibold">
                            0{idx + 1}
                          </span>
                          <span className="text-[#F5F5F0]">{stepText}</span>
                        </li>
                      ))}
                    </ol>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={scrollToWorkbench}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-md bg-[#5D823D] text-[#F5F5F0] hover:bg-[#4A6B2F] cursor-pointer"
                      >
                        <span>Inspect Live 8×8 Execution Below</span>
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="md:col-span-4 flex justify-center">
                    {selectedAlgorithm === 'csp' && <CspStrategyMiniBoard />}
                    {selectedAlgorithm === 'backtracking' && <BacktrackStrategyMiniBoard />}
                    {selectedAlgorithm === 'local-search' && <LocalSearchStrategyMiniBoard />}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Full-Width Detailed Breakdown: How It Works & How AI Implements It */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${selectedAlgorithm}-deepdive`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 lg:grid-cols-2 gap-6"
          >
            {/* Left: Step-by-Step Algorithmic Mechanics */}
            <div className="rounded-xl border border-[#45433E] bg-[#302E2B] p-6 sm:p-7 space-y-5">
              <div className="flex items-center gap-2.5 border-b border-[#45433E] pb-3.5">
                <Layers className="w-5 h-5 text-[#98C36E] shrink-0" />
                <h3 className="font-editorial text-xl font-semibold text-[#F5F5F0]">
                  How {activeMeta.title} Works
                </h3>
              </div>

              <div className="space-y-4">
                {activeMeta.howItWorks.map((item) => (
                  <div
                    key={item.phase}
                    className="p-4 rounded-lg bg-[#262522] border border-[#45433E]/80 space-y-1.5"
                  >
                    <div className="text-sm font-semibold text-[#98C36E]">
                      {item.phase}
                    </div>
                    <p className="text-sm sm:text-[15px] text-[#D6D4CC] leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: How AI Implements It */}
            <div className="rounded-xl border border-[#45433E] bg-[#302E2B] p-6 sm:p-7 space-y-5">
              <div className="flex items-center gap-2.5 border-b border-[#45433E] pb-3.5">
                <Cpu className="w-5 h-5 text-[#98C36E] shrink-0" />
                <h3 className="font-editorial text-xl font-semibold text-[#F5F5F0]">
                  How AI Implements It
                </h3>
              </div>

              <dl className="space-y-3.5">
                <div className="p-4 rounded-lg bg-[#262522] border border-[#45433E]/80 space-y-1.5">
                  <dt className="text-sm font-semibold text-[#F5F5F0]">State Representation</dt>
                  <dd className="text-sm sm:text-[15px] text-[#D6D4CC] leading-relaxed">
                    {activeMeta.aiImplementation.stateRepresentation}
                  </dd>
                </div>

                <div className="p-4 rounded-lg bg-[#262522] border border-[#45433E]/80 space-y-1.5">
                  <dt className="text-sm font-semibold text-[#F5F5F0]">Core Decision Rule</dt>
                  <dd className="text-sm sm:text-[15px] text-[#D6D4CC] leading-relaxed">
                    {activeMeta.aiImplementation.decisionRule}
                  </dd>
                </div>

                <div className="p-4 rounded-lg bg-[#262522] border border-[#45433E]/80 space-y-1.5">
                  <dt className="text-sm font-semibold text-[#F5F5F0]">Pruning &amp; Dead-End Handling</dt>
                  <dd className="text-sm sm:text-[15px] text-[#D6D4CC] leading-relaxed">
                    {activeMeta.aiImplementation.pruningOrEscape}
                  </dd>
                </div>

                <div className="p-4 rounded-lg bg-[#262522] border border-[#45433E]/80 space-y-1.5">
                  <dt className="text-sm font-semibold text-[#F5F5F0]">Complexity &amp; Guarantee</dt>
                  <dd className="text-sm sm:text-[15px] text-[#D6D4CC] leading-relaxed">
                    {activeMeta.aiImplementation.complexityAndGuarantee}
                  </dd>
                </div>

                <div className="p-4 rounded-lg bg-[#262522] border border-[#45433E]/80 space-y-1.5">
                  <dt className="text-sm font-semibold text-[#98C36E]">Real-World AI Applications</dt>
                  <dd className="text-sm sm:text-[15px] text-[#D6D4CC] leading-relaxed">
                    {activeMeta.aiImplementation.realWorldUses}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Full-Width Basic Pseudocode Card */}
            <div className="lg:col-span-2 rounded-xl border border-[#45433E] bg-[#302E2B] p-6 sm:p-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#45433E] pb-3.5">
                <div className="flex items-center gap-2.5">
                  <Code2 className="w-5 h-5 text-[#98C36E] shrink-0" />
                  <h3 className="font-editorial text-xl font-semibold text-[#F5F5F0]">
                    Basic Pseudocode — {activeMeta.title}
                  </h3>
                </div>
                <span className="text-xs text-[#A8A59E]">
                  Core algorithmic loop implemented in the live workbench below
                </span>
              </div>

              <div className="rounded-lg bg-[#21201D] border border-[#45433E] p-4 sm:p-5 text-sm leading-relaxed overflow-x-auto">
                {(selectedAlgorithm === 'csp'
                  ? CSP_PSEUDOCODE
                  : selectedAlgorithm === 'backtracking'
                  ? BACKTRACKING_PSEUDOCODE
                  : LOCAL_SEARCH_PSEUDOCODE
                ).map((line, idx) => (
                  <div key={idx} className="px-2.5 py-1 rounded text-[#EEEED2]/90">
                    <span className="inline-block w-7 text-[#A8A59E] tabular-nums select-none">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="whitespace-pre">{line}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </section>

      {/* Bottom Section: Existing Full 8x8 Interactive Solver Workbench */}
      <section id="interactive-workbench" className="space-y-6 pt-4 border-t border-[#E0DFD5] dark:border-[#45433E] scroll-mt-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E] uppercase tracking-wider">
              Live 8×8 Execution Workbench
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
              {activeMeta.title} in Action
            </h2>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-md bg-[#EEEED2] dark:bg-[#21201D] border border-[#DCDCD0] dark:border-[#4E4B45] self-start sm:self-auto"
            role="tablist"
            aria-label="Switch 8x8 Solver"
          >
            {(
              [
                { id: 'csp', label: '1. CSP' },
                { id: 'backtracking', label: '2. Backtracking' },
                { id: 'local-search', label: '3. Local Search' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selectedAlgorithm === tab.id}
                onClick={() => onSelectAlgorithm(tab.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedAlgorithm === tab.id
                    ? 'bg-[#5D823D] text-[#F5F5F0]'
                    : 'text-[#262421] dark:text-[#F5F5F0] hover:bg-white/60 dark:hover:bg-[#3C3A35]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main Two-Column Lab Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Board + Visual Legend + Playback */}
          <div className="lg:col-span-6 space-y-4">
            <ChessBoard
              queens={currentStep ? currentStep.queens : []}
              highlights={currentStep ? currentStep.highlights : []}
              interactive={false}
              showAttackLines={selectedAlgorithm === 'local-search'}
              showSelectedAttacks={false}
              showDomainDots={selectedAlgorithm === 'csp'}
              stepDurationMs={isPlaying ? speedMs : 220}
              label={`${selectedAlgorithm} visualization chessboard`}
            />

          {/* Visual State Legend (Dual-coded: swatch/icon + explicit text) */}
          <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#262421] dark:text-[#F5F5F0]">
            {selectedAlgorithm === 'csp' && (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[#5D823D] inline-block" />
                  <span>Assigned Queen</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#5D823D] inline-block" />
                  <span>Active Column Domain</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="font-mono text-[#6B6963] dark:text-[#A8A59E] font-bold">×</span>
                  <span>Pruned / Eliminated</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#CA4B43]/50 border border-[#CA4B43] inline-block" />
                  <span>Constraint Violation</span>
                </span>
              </>
            )}

            {selectedAlgorithm === 'backtracking' && (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#5D823D] inline-block" />
                  <span>Safe Placement</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#CA4B43] inline-block" />
                  <span>Conflict Detected</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#C5A028] inline-block" />
                  <span>Current Exploration</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#6B6963]/60 inline-block" />
                  <span>Previously Explored</span>
                </span>
              </>
            )}

            {selectedAlgorithm === 'local-search' && (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#5D823D] inline-block" />
                  <span>Zero Conflicts</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#CA4B43] inline-block" />
                  <span>Conflicted Queen</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#C5A028] inline-block" />
                  <span>Recent Move Target</span>
                </span>
              </>
            )}
          </div>

          {/* Transport Bar */}
          <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => executeAlgorithm(selectedAlgorithm, true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#5D823D] text-[#F5F5F0] hover:bg-[#4A6B2F] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{selectedAlgorithm === 'local-search' ? 'Start Search' : 'Run Solver'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!trace) return;
                    if (isPlaying) {
                      setIsPlaying(false);
                    } else {
                      if (stepIndex >= trace.steps.length - 1) {
                        setStepIndex(0);
                      }
                      setIsPlaying(true);
                    }
                  }}
                  disabled={!trace}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#262421] dark:bg-[#1C1B19] text-[#F5F5F0] hover:bg-[#353A37] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#DCDCD0] dark:border-[#4E4B45] bg-white dark:bg-[#302E2B] text-[#262421] dark:text-[#F5F5F0] hover:bg-[#EEEED2] dark:hover:bg-[#3C3A35]/60 dark:hover:bg-[#3C3A35] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#6B6963] dark:text-[#A8A59E]" />
                  <span>Reset</span>
                </button>

                {selectedAlgorithm === 'local-search' && (
                  <button
                    type="button"
                    onClick={handleNewRandomSeed}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#DCDCD0] dark:border-[#4E4B45] bg-white dark:bg-[#302E2B] text-[#262421] dark:text-[#F5F5F0] hover:bg-[#EEEED2] dark:hover:bg-[#3C3A35]/60 dark:hover:bg-[#3C3A35] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-[#6B6963] dark:text-[#A8A59E]" />
                    <span>New Seed</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setStepIndex((i) => Math.max(0, i - 1));
                  }}
                  disabled={!trace || stepIndex === 0}
                  aria-label="Step Backward"
                  className="p-2 rounded-md border border-[#DCDCD0] dark:border-[#4E4B45] bg-white dark:bg-[#302E2B] text-[#262421] dark:text-[#F5F5F0] hover:bg-[#EEEED2] dark:hover:bg-[#3C3A35]/60 dark:hover:bg-[#3C3A35] disabled:opacity-40 cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    if (trace) setStepIndex((i) => Math.min(trace.steps.length - 1, i + 1));
                  }}
                  disabled={!trace || stepIndex >= trace.steps.length - 1}
                  aria-label="Step Forward"
                  className="p-2 rounded-md border border-[#DCDCD0] dark:border-[#4E4B45] bg-white dark:bg-[#302E2B] text-[#262421] dark:text-[#F5F5F0] hover:bg-[#EEEED2] dark:hover:bg-[#3C3A35]/60 dark:hover:bg-[#3C3A35] disabled:opacity-40 cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#E0DFD5] dark:border-[#45433E]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <label htmlFor="alg-speed" className="text-xs text-[#6B6963] dark:text-[#A8A59E]">
                    Animation Speed:{' '}
                    <span className="tabular-nums text-[#262421] dark:text-[#F5F5F0]">{speedMs}ms</span>
                  </label>
                  <input
                    id="alg-speed"
                    type="range"
                    min={30}
                    max={800}
                    step={10}
                    value={830 - speedMs}
                    onChange={(e) => setSpeedMs(830 - Number(e.target.value))}
                    className="w-28 accent-[#769656] cursor-pointer"
                  />
                </div>

                {trace && (
                  <div className="text-xs tabular-nums text-[#6B6963] dark:text-[#A8A59E]">
                    Step {stepIndex + 1} of {trace.steps.length}
                  </div>
                )}
              </div>

              {trace && trace.steps.length > 1 && (
                <div className="space-y-1.5">
                  <div className="relative h-1.5 w-full rounded-full bg-[#21201D] overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 rounded-full bg-[#769656] transition-[width] duration-150 ease-out"
                      style={{ width: `${(stepIndex / (trace.steps.length - 1)) * 100}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={trace.steps.length - 1}
                    step={1}
                    value={stepIndex}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setStepIndex(Number(e.target.value));
                    }}
                    aria-label={`Trace timeline step ${stepIndex + 1} of ${trace.steps.length}`}
                    className="w-full h-1.5 accent-[#769656] cursor-pointer block"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Algorithm-Specific Telemetry, Explanations & Visuals */}
        <div className="lg:col-span-6 space-y-6">
          {/* ================= CSP PANEL ================= */}
          {selectedAlgorithm === 'csp' && (
            <>
              {/* CSP Formal Model */}
              <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-editorial text-xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
                    Constraint Satisfaction Formulation
                  </h2>
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#262421] dark:text-[#F5F5F0] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useForwardChecking}
                        onChange={(e) => setUseForwardChecking(e.target.checked)}
                        className="accent-[#5D823D] w-4 h-4 rounded cursor-pointer"
                      />
                      <span>Forward Checking</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#262421] dark:text-[#F5F5F0] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useMRV}
                        onChange={(e) => setUseMRV(e.target.checked)}
                        className="accent-[#5D823D] w-4 h-4 rounded cursor-pointer"
                      />
                      <span>MRV Selection</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="font-semibold text-[#262421] dark:text-[#F5F5F0] mb-1">Variables</div>
                    <div className="font-mono text-[#6B6963] dark:text-[#A8A59E]">
                      Q1, Q2, Q3, Q4, Q5, Q6, Q7, Q8
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="font-semibold text-[#262421] dark:text-[#F5F5F0] mb-1">Domains</div>
                    <div className="font-mono text-[#6B6963] dark:text-[#A8A59E]">Row ∈ &#123;1, 2, …, 8&#125;</div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="font-semibold text-[#262421] dark:text-[#F5F5F0] mb-1">Constraints</div>
                    <div className="text-[#6B6963] dark:text-[#A8A59E]">
                      No shared row or diagonal (columns distinct by model).
                    </div>
                  </div>
                </div>
              </div>

              {/* CSP Live Execution Panel */}
              <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#262421] dark:text-[#F5F5F0]">Live Execution State</h3>
                  {currentStep?.status === 'solved' && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5D823D] dark:text-[#98C36E]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#5D823D] dark:text-[#98C36E]" />
                      Solution Found
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Current Variable</div>
                    <div className="mt-0.5 text-base font-mono font-semibold text-[#262421] dark:text-[#F5F5F0]">
                      {currentStep?.currentVariable !== null &&
                      currentStep?.currentVariable !== undefined
                        ? `Q${currentStep.currentVariable + 1}`
                        : '—'}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Selected Assignment</div>
                    <div className="mt-0.5 text-base font-mono font-semibold text-[#5D823D] dark:text-[#98C36E]">
                      {currentStep?.selectedAssignment
                        ? formatSquare(
                            currentStep.selectedAssignment.col,
                            currentStep.selectedAssignment.row
                          )
                        : '—'}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Current Domain</div>
                    <div className="mt-0.5 text-xs font-mono font-semibold text-[#262421] dark:text-[#F5F5F0] truncate">
                      {currentStep?.currentVariable !== null &&
                      currentStep?.currentVariable !== undefined &&
                      currentStep.domains
                        ? `{${currentStep.domains[currentStep.currentVariable]
                            .map((r) => r + 1)
                            .join(', ')}}`
                        : '—'}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Constraints Checked</div>
                    <div className="mt-0.5 text-base font-mono font-semibold tabular-nums text-[#262421] dark:text-[#F5F5F0]">
                      {currentStep?.constraintsChecked ?? 0}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Remaining Possibilities</div>
                    <div className="mt-0.5 text-base font-mono font-semibold tabular-nums text-[#262421] dark:text-[#F5F5F0]">
                      {currentStep?.remainingPossibilities ?? 64}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Assignments / Backtracks</div>
                    <div className="mt-0.5 text-base font-mono font-semibold tabular-nums text-[#262421] dark:text-[#F5F5F0]">
                      {currentStep?.assignments ?? 0} / {currentStep?.backtracks ?? 0}
                    </div>
                  </div>
                </div>

                {/* Variable Domain Table */}
                {currentStep?.domains && (
                  <div className="space-y-2 pt-2 border-t border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-xs font-medium text-[#6B6963] dark:text-[#A8A59E]">
                      Remaining Domains by Variable
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                      {currentStep.domains.map((dom, colIdx) => {
                        const isAssigned = currentStep.queens.some((q) => q.col === colIdx);
                        const isActiveVar = currentStep.currentVariable === colIdx;
                        return (
                          <div
                            key={colIdx}
                            className={`p-2 rounded border text-center font-mono text-[11px] ${
                              isActiveVar
                                ? 'border-[#C5A028] bg-[#C5A028]/15'
                                : isAssigned
                                ? 'border-[#5D823D]/50 bg-[#5D823D]/10'
                                : 'border-[#E0DFD5] dark:border-[#45433E] bg-[#F5F5F0] dark:bg-[#262522]'
                            }`}
                          >
                            <div className="font-semibold text-[#262421] dark:text-[#F5F5F0]">Q{colIdx + 1}</div>
                            <div className="text-[#6B6963] dark:text-[#A8A59E] mt-0.5 tabular-nums">
                              {isAssigned
                                ? `[${currentStep.queens.find((q) => q.col === colIdx)!.row + 1}]`
                                : `${dom.length} rows`}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E] font-mono text-xs text-[#262421] dark:text-[#F5F5F0]">
                  {currentStep?.logMessage}
                </div>
              </div>

              {/* Synchronized CSP Pseudocode Panel */}
              <div className="rounded-lg border border-[#45433E] bg-[#302E2B] p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#F5F5F0]">
                  Synchronized Algorithm Pseudocode
                </h3>
                <div className="rounded-md bg-[#21201D] text-[#EEEED2] p-3.5 text-xs leading-relaxed overflow-x-auto">
                  {CSP_PSEUDOCODE.map((line, idx) => {
                    const isActive = currentStep?.pseudocodeLine === idx;
                    return (
                      <div
                        key={idx}
                        className={`px-2 py-0.5 rounded transition-colors ${
                          isActive
                            ? 'bg-[#C5A028]/25 text-[#F5D58E] font-medium'
                            : 'text-[#EEEED2]/80'
                        }`}
                      >
                        <span className="inline-block w-5 text-[#A8A59E] tabular-nums select-none">
                          {idx + 1}
                        </span>
                        <span className="whitespace-pre">{line}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* ================= BACKTRACKING PANEL ================= */}
          {selectedAlgorithm === 'backtracking' && (
            <>
              {/* Metrics Grid */}
              <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-editorial text-xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
                    Recursive Backtracking Telemetry
                  </h2>
                  <span className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E] tabular-nums">
                    Compute: {trace?.metrics.executionTimeMs ?? 0} ms
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Recursive Calls</div>
                    <div className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-[#262421] dark:text-[#F5F5F0]">
                      {currentStep?.recursiveCalls ?? 0}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Positions Explored</div>
                    <div className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-[#262421] dark:text-[#F5F5F0]">
                      {currentStep?.positionsExplored ?? 0}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Backtracks</div>
                    <div className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-[#CA4B43]">
                      {currentStep?.backtracks ?? 0}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Search Depth</div>
                    <div className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-[#262421] dark:text-[#F5F5F0]">
                      {currentStep?.searchDepth ?? 0} / 8
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Solution Found</div>
                    <div className="mt-1 text-sm font-medium">
                      {currentStep?.status === 'solved' ? (
                        <span className="inline-flex items-center gap-1 text-[#5D823D] dark:text-[#98C36E]">
                          <CheckCircle2 className="w-4 h-4 text-[#5D823D] dark:text-[#98C36E]" />
                          Yes
                        </span>
                      ) : (
                        <span className="text-[#6B6963] dark:text-[#A8A59E]">Searching</span>
                      )}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Execution Time</div>
                    <div className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-[#262421] dark:text-[#F5F5F0]">
                      {trace?.metrics.executionTimeMs ?? 0}ms
                    </div>
                  </div>
                </div>
              </div>

              {/* Synchronized Pseudocode Panel */}
              <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#262421] dark:text-[#F5F5F0]">
                  Synchronized Algorithm Pseudocode
                </h3>
                <div className="rounded-md bg-[#262421] text-[#EEEED2] p-3.5 font-mono text-xs leading-relaxed overflow-x-auto">
                  {BACKTRACKING_PSEUDOCODE.map((line, idx) => {
                    const isActive = currentStep?.pseudocodeLine === idx;
                    return (
                      <div
                        key={idx}
                        className={`px-2 py-0.5 rounded transition-colors ${
                          isActive
                            ? 'bg-[#C5A028]/25 text-[#F5D58E] font-medium'
                            : 'text-[#EEEED2]/80'
                        }`}
                      >
                        <span className="inline-block w-5 text-[#6B6963] dark:text-[#A8A59E] select-none">
                          {idx + 1}
                        </span>
                        <span className="whitespace-pre">{line}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic Execution Log */}
              <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#262421] dark:text-[#F5F5F0]">Live Execution Log</h3>
                <div
                  ref={logContainerRef}
                  className="h-44 overflow-y-auto rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E] p-3 font-mono text-[11px] space-y-1"
                >
                  {trace?.steps.slice(0, stepIndex + 1).map((s, idx) => {
                    const isLast = idx === stepIndex;
                    return (
                      <div
                        key={s.stepNumber}
                        className={`px-2 py-1 rounded ${
                          isLast
                            ? 'bg-[#5D823D]/12 text-[#5D823D] dark:text-[#98C36E] font-medium'
                            : s.status === 'backtracking'
                            ? 'text-[#9E372F] dark:text-[#F28B82]'
                            : 'text-[#6B6963] dark:text-[#A8A59E]'
                        }`}
                      >
                        {s.logMessage}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* ================= LOCAL SEARCH PANEL ================= */}
          {selectedAlgorithm === 'local-search' && (
            <>
              {/* Controls & Explanation */}
              <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-editorial text-xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
                    Hill Climbing &amp; Min-Conflicts
                  </h2>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#262421] dark:text-[#F5F5F0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowRandomRestart}
                      onChange={(e) => setAllowRandomRestart(e.target.checked)}
                      className="accent-[#5D823D] w-4 h-4 rounded cursor-pointer"
                    />
                    <span>Enable Random Restart</span>
                  </label>
                </div>

                <p className="text-xs sm:text-sm text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
                  Heuristic <code className="font-mono text-[#262421] dark:text-[#F5F5F0]">h(n)</code> counts the
                  number of attacking queen pairs. At each step, the algorithm moves a conflicted
                  queen within its column to reduce <code className="font-mono">h(n)</code>.
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Current Iteration</div>
                    <div className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-[#262421] dark:text-[#F5F5F0]">
                      {currentStep?.iterations ?? 0}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Current Heuristic h(n)</div>
                    <div
                      className={`mt-0.5 text-lg font-mono font-semibold tabular-nums ${
                        (currentStep?.heuristicH ?? 0) === 0 ? 'text-[#5D823D] dark:text-[#98C36E]' : 'text-[#CA4B43]'
                      }`}
                    >
                      {currentStep?.heuristicH ?? 0}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Initial Conflicts</div>
                    <div className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-[#262421] dark:text-[#F5F5F0]">
                      {trace?.steps[0]?.conflicts ?? 0}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Queen Moves</div>
                    <div className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-[#262421] dark:text-[#F5F5F0]">
                      {currentStep?.queenMoves ?? 0}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Random Restarts</div>
                    <div className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-[#C5A028]">
                      {currentStep?.randomRestarts ?? 0}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                    <div className="text-[11px] text-[#6B6963] dark:text-[#A8A59E]">Execution Time</div>
                    <div className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-[#262421] dark:text-[#F5F5F0]">
                      {trace?.metrics.executionTimeMs ?? 0}ms
                    </div>
                  </div>
                </div>

                {/* Local Minimum / Solved Notice */}
                {currentStep?.status === 'local-minimum' && (
                  <div className="p-3.5 rounded-md border border-[#CA4B43]/50 bg-[#CA4B43]/10 flex items-start gap-2.5 text-xs text-[#9E372F] dark:text-[#F28B82]">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <strong>Local Minimum Reached (h = {currentStep.heuristicH}):</strong> No
                      single-queen move lowers the conflict count. Enable{' '}
                      <strong>Random Restart</strong> to escape this plateau.
                    </div>
                  </div>
                )}

                {currentStep?.status === 'solved' && (
                  <div className="p-3.5 rounded-md border border-[#5D823D]/50 bg-[#5D823D]/10 flex items-center gap-2.5 text-xs text-[#3B5723] dark:text-[#C5E3A5]">
                    <CheckCircle2 className="w-4 h-4 text-[#5D823D] dark:text-[#98C36E] shrink-0" />
                    <span>
                      <strong>Global Minimum Reached:</strong> h(n) = 0 with{' '}
                      {currentStep.randomRestarts ?? 0} random restarts.
                    </span>
                  </div>
                )}

                <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E] font-mono text-xs text-[#262421] dark:text-[#F5F5F0]">
                  {currentStep?.logMessage}
                </div>
              </div>

              {/* Live Heuristic Graph */}
              <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#262421] dark:text-[#F5F5F0]">
                    Heuristic Conflict Trajectory h(n)
                  </h3>
                  <span className="text-xs text-[#6B6963] dark:text-[#A8A59E] font-mono">
                    Gold dots = Random Restart
                  </span>
                </div>

                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={liveHeuristicSeries.map((pt) => ({ iteration: pt.iteration, h: pt.h }))}
                      margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="hFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#5D823D" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#5D823D" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis
                        dataKey="iteration"
                        tick={{ fontSize: 11, fill: 'var(--chart-tick)' }}
                        stroke="var(--chart-grid)"
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: 'var(--chart-tick)' }}
                        stroke="var(--chart-grid)"
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--bg-surface)',
                          border: '1px solid var(--border-hairline)', color: 'var(--text-primary)',
                          borderRadius: '6px',
                          fontSize: '12px',
                        }}
                        formatter={(value: unknown) => [`${value} pairs`, 'h(n)']}
                        labelFormatter={(label) => `Step ${label}`}
                      />
                      <Area
                        type="monotone"
                        dataKey="h"
                        stroke="#5D823D"
                        strokeWidth={2}
                        fill="url(#hFill)"
                        isAnimationActive={false}
                      />
                      {liveHeuristicSeries
                        .filter((pt) => pt.restart)
                        .map((pt, i) => (
                          <ReferenceDot
                            key={i}
                            x={pt.iteration}
                            y={pt.h}
                            r={4}
                            fill="#C5A028"
                            stroke="#262421"
                          />
                        ))}
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="flex items-start gap-2 text-xs text-[#6B6963] dark:text-[#A8A59E] pt-1">
                  <Compass className="w-4 h-4 text-[#5D823D] dark:text-[#98C36E] shrink-0 mt-0.5" />
                  <p>
                    Steepest-descent Hill Climbing solves ~14% of random boards directly; ~86% get
                    trapped in local minima. Random restarts turn an incomplete search into a
                    near-certain solver.
                  </p>
                </div>
              </div>

              {/* Synchronized Local Search Pseudocode Panel */}
              <div className="rounded-lg border border-[#45433E] bg-[#302E2B] p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#F5F5F0]">
                  Synchronized Algorithm Pseudocode
                </h3>
                <div className="rounded-md bg-[#21201D] text-[#EEEED2] p-3.5 text-xs leading-relaxed overflow-x-auto">
                  {LOCAL_SEARCH_PSEUDOCODE.map((line, idx) => {
                    const isActive = currentStep?.pseudocodeLine === idx;
                    return (
                      <div
                        key={idx}
                        className={`px-2 py-0.5 rounded transition-colors ${
                          isActive
                            ? 'bg-[#C5A028]/25 text-[#F5D58E] font-medium'
                            : 'text-[#EEEED2]/80'
                        }`}
                      >
                        <span className="inline-block w-5 text-[#A8A59E] tabular-nums select-none">
                          {idx + 1}
                        </span>
                        <span className="whitespace-pre">{line}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Interactive Search Tree & Recursion Call Visualizer for Tree-Search Paradigms */}
      {(selectedAlgorithm === 'backtracking' || selectedAlgorithm === 'csp') && (
        <SearchTreeVisualizer
          algorithm={selectedAlgorithm}
          trace={trace}
          currentStepIndex={stepIndex}
          onSelectStep={(idx) => {
            setIsPlaying(false);
            setStepIndex(idx);
          }}
        />
      )}
      </section>
    </div>
  );
};
