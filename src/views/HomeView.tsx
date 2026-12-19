import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, Layers, RefreshCw } from 'lucide-react';
import { AlgorithmId, QueenPos } from '../algorithms/types';
import { countAttackingPairs } from '../algorithms/chessUtils';
import { ChessBoard } from '../components/ChessBoard';
import { NavPage } from '../components/Navbar';

interface HomeViewProps {
  onNavigate: (page: NavPage) => void;
  onSelectAlgorithm: (alg: AlgorithmId) => void;
}

const HERO_ARRANGEMENTS: { label: string; queens: QueenPos[] }[] = [
  {
    label: 'Conflicted State · h(n) = 3',
    queens: [
      { col: 0, row: 1 },
      { col: 1, row: 4 },
      { col: 2, row: 6 },
      { col: 3, row: 3 },
      { col: 4, row: 0 },
      { col: 5, row: 7 },
      { col: 6, row: 5 },
      { col: 7, row: 2 },
    ],
  },
  {
    label: 'Converging State · h(n) = 1',
    queens: [
      { col: 0, row: 3 },
      { col: 1, row: 6 },
      { col: 2, row: 2 },
      { col: 3, row: 7 },
      { col: 4, row: 1 },
      { col: 5, row: 4 },
      { col: 6, row: 0 },
      { col: 7, row: 6 },
    ],
  },
  {
    label: 'Valid Solution · h(n) = 0',
    queens: [
      { col: 0, row: 3 },
      { col: 1, row: 6 },
      { col: 2, row: 2 },
      { col: 3, row: 7 },
      { col: 4, row: 1 },
      { col: 5, row: 4 },
      { col: 6, row: 0 },
      { col: 7, row: 5 },
    ],
  },
];

// Mini 4x4 interactive preview for CSP domain pruning
const CspMiniPreview: React.FC = () => {
  const [selectedRow, setSelectedRow] = useState<number>(1);
  const rows = [3, 2, 1, 0];
  const cols = [0, 1, 2, 3];

  const isPruned = (c: number, r: number) => {
    if (c === 0) return false;
    return r === selectedRow || Math.abs(c - 0) === Math.abs(r - selectedRow);
  };

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-4 gap-1 p-1.5 rounded bg-[#EEEED2] dark:bg-[#21201D] border border-[#DCDCD0] dark:border-[#4E4B45] w-36 mx-auto">
        {rows.map((r) =>
          cols.map((c) => {
            const isQueen = c === 0 && r === selectedRow;
            const pruned = isPruned(c, r);
            const isDark = (c + r) % 2 === 0;
            return (
              <button
                key={`${c}-${r}`}
                type="button"
                data-board-square="true"
                onClick={() => c === 0 && setSelectedRow(r)}
                title={c === 0 ? `Assign Q1 to row ${r + 1}` : undefined}
                className={`aspect-square rounded-[2px] flex items-center justify-center text-[10px] font-mono transition-colors ${
                  c === 0 ? 'cursor-pointer hover:ring-1 hover:ring-[#5D823D]' : 'cursor-default'
                } ${isDark ? 'bg-[#769656]' : 'bg-[#EEEED2]'}`}
              >
                {isQueen ? (
                  <span className="w-4 h-4 rounded-full bg-[#5D823D] text-[#F5F5F0] flex items-center justify-center text-[9px] font-bold">
                    Q
                  </span>
                ) : pruned ? (
                  <span className={isDark ? 'text-[#F5F5F0]/40' : 'text-[#6B6963] dark:text-[#A8A59E]/70'}>×</span>
                ) : (
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isDark ? 'bg-[#EEEED2]/85' : 'bg-[#5D823D]/75'
                    }`}
                  />
                )}
              </button>
            );
          })
        )}
      </div>
      <p className="text-[11px] text-center text-[#6B6963] dark:text-[#A8A59E]">
        Click Col 1 squares to prune domains
      </p>
    </div>
  );
};

// Mini 4x4 interactive preview for Backtracking states
const BacktrackMiniPreview: React.FC = () => {
  const states = [
    { label: 'Explore (1,2)', placed: [{ c: 0, r: 1 }], focus: { c: 1, r: 3, type: 'safe' } },
    { label: 'Conflict at (2,2)', placed: [{ c: 0, r: 1 }, { c: 1, r: 3 }], focus: { c: 2, r: 2, type: 'conflict' } },
    { label: 'Backtrack Col 2', placed: [{ c: 0, r: 1 }], focus: { c: 1, r: 3, type: 'explored' } },
  ];
  const [idx, setIdx] = useState(0);
  const current = states[idx];

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-4 gap-1 p-1.5 rounded bg-[#EEEED2] dark:bg-[#21201D] border border-[#DCDCD0] dark:border-[#4E4B45] w-36 mx-auto">
        {[3, 2, 1, 0].map((r) =>
          [0, 1, 2, 3].map((c) => {
            const isPlaced = current.placed.some((p) => p.c === c && p.r === r);
            const isFocus = current.focus.c === c && current.focus.r === r;
            const isDark = (c + r) % 2 === 0;
            let ring = '';
            if (isFocus && current.focus.type === 'safe') ring = 'ring-2 ring-[#5D823D]';
            if (isFocus && current.focus.type === 'conflict') ring = 'ring-2 ring-[#CA4B43] bg-[#CA4B43]/40';
            if (isFocus && current.focus.type === 'explored') ring = 'ring-2 ring-[#6B6963]';
            return (
              <div
                key={`${c}-${r}`}
                className={`aspect-square rounded-[2px] flex items-center justify-center text-[10px] font-mono ${
                  isDark ? 'bg-[#769656]' : 'bg-[#EEEED2]'
                } ${ring}`}
              >
                {isPlaced && (
                  <span className="w-4 h-4 rounded-full bg-[#262421] dark:bg-[#1C1B19] text-[#F5F5F0] flex items-center justify-center text-[9px] font-bold">
                    Q
                  </span>
                )}
                {isFocus && current.focus.type === 'conflict' && (
                  <span className="text-[#9E372F] dark:text-[#F28B82] font-bold">×</span>
                )}
              </div>
            );
          })
        )}
      </div>
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setIdx((i) => (i + 1) % states.length)}
          className="text-[11px] font-medium text-[#5D823D] dark:text-[#98C36E] hover:underline cursor-pointer"
        >
          Step: {current.label}
        </button>
      </div>
    </div>
  );
};

// Mini 4x4 interactive preview for Local Search heuristic reduction
const LocalSearchMiniPreview: React.FC = () => {
  const frames = [
    { h: 3, rows: [1, 1, 2, 0] },
    { h: 1, rows: [1, 3, 2, 0] },
    { h: 0, rows: [1, 3, 0, 2] },
  ];
  const [step, setStep] = useState(0);
  const frame = frames[step];

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-4 gap-1 p-1.5 rounded bg-[#EEEED2] dark:bg-[#21201D] border border-[#DCDCD0] dark:border-[#4E4B45] w-36 mx-auto">
        {[3, 2, 1, 0].map((r) =>
          [0, 1, 2, 3].map((c) => {
            const hasQ = frame.rows[c] === r;
            const isDark = (c + r) % 2 === 0;
            return (
              <div
                key={`${c}-${r}`}
                className={`aspect-square rounded-[2px] flex items-center justify-center ${
                  isDark ? 'bg-[#769656]' : 'bg-[#EEEED2]'
                }`}
              >
                {hasQ && (
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold text-[#F5F5F0] ${
                      frame.h === 0 ? 'bg-[#5D823D]' : 'bg-[#CA4B43]'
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
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setStep((s) => (s + 1) % frames.length)}
          className="text-[11px] font-medium text-[#5D823D] dark:text-[#98C36E] hover:underline cursor-pointer tabular-nums"
        >
          Improve State · h(n) = {frame.h}
        </button>
      </div>
    </div>
  );
};

export const HomeView: React.FC<HomeViewProps> = ({ onNavigate, onSelectAlgorithm }) => {
  const [heroIndex, setHeroIndex] = useState(0);
  const [autoCycle, setAutoCycle] = useState(true);
  const [selectedQueen, setSelectedQueen] = useState<QueenPos | null>(null);

  useEffect(() => {
    if (!autoCycle) return;
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % HERO_ARRANGEMENTS.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [autoCycle]);

  const activeHero = HERO_ARRANGEMENTS[heroIndex];
  const heroConflicts = countAttackingPairs(activeHero.queens);

  const scrollToProblem = () => {
    const el = document.getElementById('mathematical-problem');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-20 pb-20">
      {/* Hero Section */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 lg:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Editorial Copy */}
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-mono tracking-wider uppercase text-[#6B6963] dark:text-[#A8A59E]">
              Interactive N-Queens Problem
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.08] tracking-tight text-[#262421] dark:text-[#F5F5F0] text-balance">
              Eight Queens. Three Minds. One Solution.
            </h1>
            <p className="text-base sm:text-lg text-[#6B6963] dark:text-[#A8A59E] leading-relaxed max-w-xl">
              Explore how artificial intelligence solves one of chess&apos;s most fascinating
              constraint problems.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('algorithms')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-md bg-[#5D823D] text-[#F5F5F0] hover:bg-[#4A6B2F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explore the Algorithms</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={scrollToProblem}
                className="book-flip-trigger inline-flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-md border border-[#DCDCD0] dark:border-[#4E4B45] bg-white dark:bg-[#302E2B] text-[#262421] dark:text-[#F5F5F0] hover:bg-[#EEEED2] dark:hover:bg-[#3C3A35]/60 dark:hover:bg-[#3C3A35] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span
                  className="book-flip-stage relative inline-block w-4 h-4 text-[#6B6963] dark:text-[#A8A59E] shrink-0"
                  aria-hidden="true"
                >
                  {/* Base open book */}
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-4 h-4"
                  >
                    <path d="M12 7v14" />
                    <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
                  </svg>
                  {/* Staggered 3D flipping pages anchored at center spine */}
                  {[1, 2, 3].map((n) => (
                    <svg
                      key={n}
                      viewBox="0 0 24 24"
                      fill="var(--bg-surface, #302E2B)"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={`book-flip-page book-flip-page-${n} absolute inset-0 w-4 h-4 pointer-events-none`}
                    >
                      <path d="M12 7a4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3Z" />
                    </svg>
                  ))}
                </span>
                <span>Understand the Problem</span>
              </button>
            </div>

            <div className="pt-4 border-t border-[#E0DFD5] dark:border-[#45433E] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#6B6963] dark:text-[#A8A59E] font-mono tabular-nums">
              <span>64 Squares</span>
              <span aria-hidden="true">·</span>
              <span>8 Queens</span>
              <span aria-hidden="true">·</span>
              <span>92 Valid Solutions</span>
              <span aria-hidden="true">·</span>
              <span>3 AI Paradigms</span>
            </div>
          </div>

          {/* Animated Hero Chessboard */}
          <div className="lg:col-span-6 flex flex-col items-center">
            <div className="w-full max-w-[490px] space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono tabular-nums text-[#262421] dark:text-[#F5F5F0] font-medium flex items-center gap-1.5">
                  {heroConflicts === 0 ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#5D823D] dark:text-[#98C36E]" />
                  ) : (
                    <Compass className="w-3.5 h-3.5 text-[#CA4B43]" />
                  )}
                  {activeHero.label}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAutoCycle(false);
                    setHeroIndex((prev) => (prev + 1) % HERO_ARRANGEMENTS.length);
                  }}
                  className="inline-flex items-center gap-1.5 text-[#5D823D] dark:text-[#98C36E] font-medium hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Next State</span>
                </button>
              </div>

              <ChessBoard
                queens={activeHero.queens}
                selectedQueen={selectedQueen}
                onQueenSelect={(q) => {
                  setAutoCycle(false);
                  setSelectedQueen(q);
                }}
                showAttackLines={true}
                showSelectedAttacks={true}
                label="Animated hero 8 queens demonstration board"
              />

              <p className="text-xs text-[#6B6963] dark:text-[#A8A59E] text-center">
                Click any queen on the board to inspect its row, column, and diagonal attack paths.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Three Approaches Section */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E0DFD5] dark:border-[#45433E] pb-5">
          <div className="space-y-1.5">
            <p className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E] uppercase tracking-wider">
              Three Algorithmic Paradigms
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
              How Artificial Intelligence Reasons About Constraints
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('solver')}
            className="text-sm font-medium text-[#5D823D] dark:text-[#98C36E] hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span>Open Interactive Solver</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: CSP */}
          <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-mono text-[#6B6963] dark:text-[#A8A59E]">
                <span>01 · Constraint Satisfaction</span>
                <span>CSP</span>
              </div>
              <h3 className="font-editorial text-xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
                Constraint Satisfaction
              </h3>
              <p className="text-sm text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
                Define the rules. Eliminate invalid possibilities.
              </p>
            </div>

            <div className="py-2">
              <CspMiniPreview />
            </div>

            <button
              type="button"
              onClick={() => onSelectAlgorithm('csp')}
              className="w-full py-2.5 px-4 text-xs font-medium rounded-md border border-[#DCDCD0] dark:border-[#4E4B45] bg-[#F5F5F0] dark:bg-[#262522] text-[#262421] dark:text-[#F5F5F0] hover:bg-[#EEEED2] dark:hover:bg-[#3C3A35] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Inspect CSP Solver</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Card 2: Backtracking */}
          <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-mono text-[#6B6963] dark:text-[#A8A59E]">
                <span>02 · Depth-First Search</span>
                <span>DFS</span>
              </div>
              <h3 className="font-editorial text-xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
                Backtracking Search
              </h3>
              <p className="text-sm text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
                Explore. Detect conflicts. Retrace.
              </p>
            </div>

            <div className="py-2">
              <BacktrackMiniPreview />
            </div>

            <button
              type="button"
              onClick={() => onSelectAlgorithm('backtracking')}
              className="w-full py-2.5 px-4 text-xs font-medium rounded-md border border-[#DCDCD0] dark:border-[#4E4B45] bg-[#F5F5F0] dark:bg-[#262522] text-[#262421] dark:text-[#F5F5F0] hover:bg-[#EEEED2] dark:hover:bg-[#3C3A35] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Inspect Backtracking</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Card 3: Local Search */}
          <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-mono text-[#6B6963] dark:text-[#A8A59E]">
                <span>03 · Heuristic Optimization</span>
                <span>Hill Climbing</span>
              </div>
              <h3 className="font-editorial text-xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
                Local Search
              </h3>
              <p className="text-sm text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
                Improve. Minimize conflicts. Converge.
              </p>
            </div>

            <div className="py-2">
              <LocalSearchMiniPreview />
            </div>

            <button
              type="button"
              onClick={() => onSelectAlgorithm('local-search')}
              className="w-full py-2.5 px-4 text-xs font-medium rounded-md border border-[#DCDCD0] dark:border-[#4E4B45] bg-[#F5F5F0] dark:bg-[#262522] text-[#262421] dark:text-[#F5F5F0] hover:bg-[#EEEED2] dark:hover:bg-[#3C3A35] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Inspect Local Search</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Brief Mathematical Problem Section */}
      <section
        id="mathematical-problem"
        className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24"
      >
        <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-8 sm:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-[#5D823D] dark:text-[#98C36E]">
                <Layers className="w-4 h-4" />
                <span>Combinatorial Formulation</span>
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
                The Mathematics of Eight Non-Attacking Queens
              </h2>
              <p className="text-sm sm:text-base text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
                Proposed by chess composer Max Bezzel in 1848, the puzzle asks how to place eight
                chess queens on a standard 8×8 board so that no two queens threaten each other along
                any rank, file, or diagonal.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('learn')}
                  className="px-4 py-2 text-xs font-medium rounded-md bg-[#5D823D] text-[#F5F5F0] hover:bg-[#4A6B2F] transition-colors cursor-pointer"
                >
                  Open Learning Center
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('comparison')}
                  className="px-4 py-2 text-xs font-medium rounded-md border border-[#DCDCD0] dark:border-[#4E4B45] text-[#262421] dark:text-[#F5F5F0] hover:bg-[#EEEED2] dark:hover:bg-[#3C3A35]/60 dark:hover:bg-[#3C3A35] transition-colors cursor-pointer"
                >
                  Compare Benchmarks
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-md bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E] space-y-1.5">
                <div className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E]">Naive State Space</div>
                <div className="text-2xl font-mono font-semibold text-[#262421] dark:text-[#F5F5F0] tabular-nums">
                  4,426,165,368
                </div>
                <p className="text-xs text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
                  Unrestricted ways to choose 8 squares out of 64: C(64, 8). Brute force is
                  wasteful.
                </p>
              </div>

              <div className="p-5 rounded-md bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E] space-y-1.5">
                <div className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E]">Column-Restricted Model</div>
                <div className="text-2xl font-mono font-semibold text-[#262421] dark:text-[#F5F5F0] tabular-nums">
                  16,777,216
                </div>
                <p className="text-xs text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
                  Assigning one queen per column reduces the space to 8⁸ states and eliminates
                  column attacks.
                </p>
              </div>

              <div className="p-5 rounded-md bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E] space-y-1.5">
                <div className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E]">Distinct Solutions</div>
                <div className="text-2xl font-mono font-semibold text-[#5D823D] dark:text-[#98C36E] tabular-nums">
                  92
                </div>
                <p className="text-xs text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
                  Out of millions of arrangements, only 92 valid configurations have zero attacking
                  pairs.
                </p>
              </div>

              <div className="p-5 rounded-md bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E] space-y-1.5">
                <div className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E]">Fundamental Solutions</div>
                <div className="text-2xl font-mono font-semibold text-[#C5A028] tabular-nums">
                  12
                </div>
                <p className="text-xs text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
                  Unique solutions remain after factoring out 90° rotations and horizontal/vertical
                  reflections.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
