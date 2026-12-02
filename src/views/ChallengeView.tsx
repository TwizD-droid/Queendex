import React, { useMemo, useState } from 'react';
import { CheckCircle2, HelpCircle, RefreshCw, XCircle } from 'lucide-react';
import {
  countAttackingPairs,
  formatSquare,
  getAttackingPairs,
  isPositionSafe,
} from '../algorithms/chessUtils';
import { QueenPos } from '../algorithms/types';
import { ChessBoard } from '../components/ChessBoard';

interface ChallengeBoardPair {
  queens: QueenPos[];
  expectedH: number;
}

function generateConflictChallenge(seed: number): ChallengeBoardPair {
  // Deterministic pool of 8-queen arrangements with varied conflict counts
  const pool: QueenPos[][] = [
    [
      { col: 0, row: 3 },
      { col: 1, row: 6 },
      { col: 2, row: 2 },
      { col: 3, row: 7 },
      { col: 4, row: 1 },
      { col: 5, row: 4 },
      { col: 6, row: 0 },
      { col: 7, row: 6 },
    ],
    [
      { col: 0, row: 0 },
      { col: 1, row: 4 },
      { col: 2, row: 7 },
      { col: 3, row: 5 },
      { col: 4, row: 2 },
      { col: 5, row: 6 },
      { col: 6, row: 1 },
      { col: 7, row: 4 },
    ],
    [
      { col: 0, row: 2 },
      { col: 1, row: 5 },
      { col: 2, row: 3 },
      { col: 3, row: 0 },
      { col: 4, row: 7 },
      { col: 5, row: 4 },
      { col: 6, row: 6 },
      { col: 7, row: 1 },
    ],
    [
      { col: 0, row: 1 },
      { col: 1, row: 3 },
      { col: 2, row: 5 },
      { col: 3, row: 7 },
      { col: 4, row: 2 },
      { col: 5, row: 0 },
      { col: 6, row: 6 },
      { col: 7, row: 4 },
    ],
    [
      { col: 0, row: 4 },
      { col: 1, row: 1 },
      { col: 2, row: 5 },
      { col: 3, row: 0 },
      { col: 4, row: 6 },
      { col: 5, row: 3 },
      { col: 6, row: 7 },
      { col: 7, row: 2 },
    ],
    [
      { col: 0, row: 6 },
      { col: 1, row: 2 },
      { col: 2, row: 7 },
      { col: 3, row: 1 },
      { col: 4, row: 4 },
      { col: 5, row: 0 },
      { col: 6, row: 5 },
      { col: 7, row: 3 },
    ],
  ];
  const chosen = pool[seed % pool.length];
  return { queens: chosen, expectedH: countAttackingPairs(chosen) };
}

interface BacktrackChallengeScenario {
  queens: QueenPos[];
  prompt: string;
  options: { id: string; label: string }[];
  correctId: string;
  explanation: string;
}

const BACKTRACK_SCENARIOS: BacktrackChallengeScenario[] = [
  {
    queens: [
      { col: 0, row: 0 },
      { col: 1, row: 2 },
    ],
    prompt:
      'Queens are placed at A1 and B3. Searching Column C from Row 1 upward, where does Backtracking place the next safe queen?',
    options: [
      { id: 'C2', label: 'Place at C2' },
      { id: 'C4', label: 'Place at C4' },
      { id: 'C5', label: 'Place at C5' },
      { id: 'backtrack', label: 'Backtrack to B' },
    ],
    correctId: 'C5',
    explanation:
      'Correct: C1 (row of A1), C2 (diag of B3), C3 (row of B3), and C4 (diag of B3) are all attacked. C5 is the first safe row.',
  },
  {
    queens: [
      { col: 0, row: 1 },
      { col: 1, row: 3 },
    ],
    prompt:
      'Queens are placed at A2 and B4. Searching Column C from Row 1 upward, where does Backtracking place the next safe queen?',
    options: [
      { id: 'C1', label: 'Place at C1' },
      { id: 'C3', label: 'Place at C3' },
      { id: 'C5', label: 'Place at C5' },
      { id: 'C6', label: 'Place at C6' },
    ],
    correctId: 'C1',
    explanation:
      'Correct: C1 shares neither a row nor a diagonal with A2 or B4, so Backtracking places the queen immediately at C1.',
  },
  {
    queens: [
      { col: 0, row: 3 },
      { col: 1, row: 0 },
    ],
    prompt:
      'Queens are placed at A4 and B1. Searching Column C from Row 1 upward, where does Backtracking place the next safe queen?',
    options: [
      { id: 'C2', label: 'Place at C2' },
      { id: 'C3', label: 'Place at C3' },
      { id: 'C4', label: 'Place at C4' },
      { id: 'C5', label: 'Place at C5' },
    ],
    correctId: 'C3',
    explanation:
      'Correct: C1 (row of B1) and C2 (diag of both A4 and B1) are attacked, making C3 the first safe row in Column C.',
  },
  {
    queens: [
      { col: 0, row: 0 },
      { col: 1, row: 4 },
      { col: 2, row: 7 },
    ],
    prompt:
      'Queens are placed at A1, B5, and C8. Searching Column D from Row 1 upward, where does Backtracking place the next safe queen?',
    options: [
      { id: 'D2', label: 'Place at D2' },
      { id: 'D3', label: 'Place at D3' },
      { id: 'D6', label: 'Place at D6' },
      { id: 'backtrack', label: 'Backtrack to C' },
    ],
    correctId: 'D2',
    explanation:
      'Correct: D1 shares a row with A1, whereas D2 avoids A1, B5, and C8 completely, so Backtracking places at D2.',
  },
  {
    queens: [
      { col: 0, row: 0 },
      { col: 1, row: 2 },
      { col: 2, row: 5 },
      { col: 3, row: 1 },
    ],
    prompt:
      'Queens are placed at A1, B3, C6, and D2. Searching Column E from Row 1 upward, where does Backtracking place the next safe queen?',
    options: [
      { id: 'E4', label: 'Place at E4' },
      { id: 'E7', label: 'Place at E7' },
      { id: 'E8', label: 'Place at E8' },
      { id: 'backtrack', label: 'Backtrack to D' },
    ],
    correctId: 'E7',
    explanation:
      'Correct: E1–E6 and E8 are all attacked by A1, B3, C6, or D2, leaving E7 as the only safe row in Column E.',
  },
];

interface CspChallengeScenario {
  queens: QueenPos[];
  targetCol: number;
  prompt: string;
  options: number[];
  hint: string;
  correctExplanation: (validCount: number) => string;
}

const CSP_SCENARIOS: CspChallengeScenario[] = [
  {
    queens: [{ col: 0, row: 3 }],
    targetCol: 1,
    prompt:
      'Variable Q1 is assigned to A4. After Forward Checking propagates row and diagonal constraints, how many valid rows remain in Q2’s domain (Column B)?',
    options: [3, 4, 5, 6],
    hint: 'Hint: A queen in Column A attacks 1 horizontal square and 2 diagonal squares in adjacent Column B.',
    correctExplanation: () =>
      'Correct: A4 eliminates B4 (same row), B5 (upper diagonal), and B3 (lower diagonal), leaving 8 − 3 = 5 valid rows.',
  },
  {
    queens: [{ col: 0, row: 0 }],
    targetCol: 1,
    prompt:
      'Variable Q1 is assigned to A1 (bottom-left corner). After Forward Checking prunes Column B, how many valid rows remain in Q2’s domain?',
    options: [4, 5, 6, 7],
    hint: 'Hint: From the corner A1, only 1 row (B1) and 1 upward diagonal (B2) intersect Column B.',
    correctExplanation: () =>
      'Correct: A1 only eliminates B1 (same row) and B2 (diagonal), leaving 8 − 2 = 6 valid rows in Column B.',
  },
  {
    queens: [
      { col: 0, row: 0 },
      { col: 1, row: 2 },
    ],
    targetCol: 2,
    prompt:
      'Q1 = A1 and Q2 = B3 are assigned. After Forward Checking propagates constraints from both queens, how many valid rows remain in Q3’s domain (Column C)?',
    options: [2, 3, 4, 5],
    hint: 'Hint: Check which rows in Column C are safe from both A1 and B3.',
    correctExplanation: () =>
      'Correct: A1 eliminates C1 and C3 (diagonal), while B3 eliminates C2, C3, and C4, leaving C5, C6, C7, and C8 (4 valid rows).',
  },
  {
    queens: [
      { col: 0, row: 1 },
      { col: 1, row: 3 },
    ],
    targetCol: 2,
    prompt:
      'Q1 = A2 and Q2 = B4 are assigned. After Forward Checking propagates constraints, how many valid rows remain in Q3’s domain (Column C)?',
    options: [3, 4, 5, 6],
    hint: 'Hint: A2 attacks C2 and C4; B4 attacks C3, C4, and C5.',
    correctExplanation: () =>
      'Correct: A2 eliminates C2 & C4 while B4 eliminates C3, C4, & C5, leaving C1, C6, C7, and C8 (4 valid rows).',
  },
];

export const ChallengeView: React.FC = () => {
  const [roundSeed, setRoundSeed] = useState(0);

  // Challenge 1: Identify conflicting queens (each setup has exactly 1 attacking pair)
  const q1Board = useMemo<QueenPos[]>(() => {
    const setups: number[][] = [
      [1, 5, 7, 2, 6, 3, 0, 4], // B6 <-> G1 (diagonal)
      [0, 4, 7, 5, 2, 6, 1, 6], // F7 <-> H7 (row)
      [5, 3, 1, 7, 2, 0, 6, 4], // A6 <-> F1 (diagonal)
      [7, 5, 2, 0, 3, 6, 4, 1], // A8 <-> E4 (diagonal)
      [3, 6, 0, 7, 1, 4, 2, 5], // C1 <-> H6 (diagonal)
      [1, 3, 5, 7, 2, 4, 6, 0], // C6 <-> H1 (diagonal)
    ];
    const rows = setups[roundSeed % setups.length];
    return rows.map((row, col) => ({ col, row }));
  }, [roundSeed]);

  const q1TargetPair = useMemo(() => getAttackingPairs(q1Board)[0], [q1Board]);
  const [q1Picked, setQ1Picked] = useState<QueenPos[]>([]);
  const [q1Result, setQ1Result] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Challenge 2: Count attacking pairs h(n)
  const q2Data = useMemo(() => generateConflictChallenge(roundSeed), [roundSeed]);
  const [q2Answer, setQ2Answer] = useState<string>('');
  const [q2Result, setQ2Result] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Challenge 3: Predict next Backtracking step
  const q3Scenario = BACKTRACK_SCENARIOS[roundSeed % BACKTRACK_SCENARIOS.length];
  const [q3Choice, setQ3Choice] = useState<string | null>(null);
  const [q3Result, setQ3Result] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Challenge 4: CSP Constraint check
  const q4Scenario = CSP_SCENARIOS[roundSeed % CSP_SCENARIOS.length];
  const q4ValidRowsCount = useMemo(() => {
    let count = 0;
    for (let r = 0; r < 8; r++) {
      if (isPositionSafe(q4Scenario.queens, { col: q4Scenario.targetCol, row: r })) count++;
    }
    return count;
  }, [q4Scenario]);
  const [q4Choice, setQ4Choice] = useState<number | null>(null);
  const [q4Result, setQ4Result] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Challenge 5: Local Search stuck reason
  const [q5Choice, setQ5Choice] = useState<string | null>(null);
  const [q5Result, setQ5Result] = useState<'idle' | 'correct' | 'wrong'>('idle');

  const score =
    (q1Result === 'correct' ? 1 : 0) +
    (q2Result === 'correct' ? 1 : 0) +
    (q3Result === 'correct' ? 1 : 0) +
    (q4Result === 'correct' ? 1 : 0) +
    (q5Result === 'correct' ? 1 : 0);

  const resetChallenges = () => {
    setRoundSeed((s) => s + 1);
    setQ1Picked([]);
    setQ1Result('idle');
    setQ2Answer('');
    setQ2Result('idle');
    setQ3Choice(null);
    setQ3Result('idle');
    setQ4Choice(null);
    setQ4Result('idle');
    setQ5Choice(null);
    setQ5Result('idle');
  };

  const handleQ1Click = (col: number, row: number) => {
    if (q1Result === 'correct') return;
    const isQueen = q1Board.some((q) => q.col === col && q.row === row);
    if (!isQueen) return;

    const already = q1Picked.some((q) => q.col === col && q.row === row);
    let next: QueenPos[];
    if (already) {
      next = q1Picked.filter((q) => !(q.col === col && q.row === row));
    } else if (q1Picked.length >= 2) {
      next = [q1Picked[1], { col, row }];
    } else {
      next = [...q1Picked, { col, row }];
    }
    setQ1Picked(next);

    if (next.length === 2 && q1TargetPair) {
      const [a, b] = q1TargetPair;
      const match =
        (next[0].col === a.col &&
          next[0].row === a.row &&
          next[1].col === b.col &&
          next[1].row === b.row) ||
        (next[0].col === b.col &&
          next[0].row === b.row &&
          next[1].col === a.col &&
          next[1].row === a.row);
      setQ1Result(match ? 'correct' : 'wrong');
    } else {
      setQ1Result('idle');
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-8">
      {/* Header & Score */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E0DFD5] dark:border-[#45433E] pb-6">
        <div className="space-y-2">
          <p className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E] uppercase tracking-wider">
            Interactive Assessment
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
            Challenge Mode
          </h1>
          <p className="text-sm sm:text-base text-[#6B6963] dark:text-[#A8A59E] max-w-2xl">
            Test your intuition on conflict geometry, CSP domain pruning, backtracking decisions,
            and hill-climbing local minima.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="px-4 py-2 rounded-md border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] font-mono text-sm tabular-nums">
            Score: <strong className="text-[#5D823D] dark:text-[#98C36E]">{score}</strong> / 5
          </div>
          <button
            type="button"
            onClick={resetChallenges}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-[#DCDCD0] dark:border-[#4E4B45] bg-white dark:bg-[#302E2B] text-[#262421] dark:text-[#F5F5F0] hover:bg-[#EEEED2] dark:hover:bg-[#3C3A35]/60 dark:hover:bg-[#3C3A35] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#6B6963] dark:text-[#A8A59E]" />
            <span>New Challenge Set</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Challenge 1 */}
        <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E]">Challenge 01 · Conflict Detection</span>
            {q1Result === 'correct' && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5D823D] dark:text-[#98C36E]">
                <CheckCircle2 className="w-4 h-4 text-[#5D823D] dark:text-[#98C36E]" /> Correct
              </span>
            )}
            {q1Result === 'wrong' && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9E372F] dark:text-[#F28B82]">
                <XCircle className="w-4 h-4 text-[#CA4B43]" /> Try Again
              </span>
            )}
          </div>
          <h2 className="font-editorial text-xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
            Click the Two Attacking Queens
          </h2>
          <p className="text-xs text-[#6B6963] dark:text-[#A8A59E]">
            Exactly one pair of queens threatens each other on this board. Click both conflicting
            queens.
          </p>

          <div className="max-w-[340px] mx-auto">
            <ChessBoard
              queens={q1Board}
              highlights={q1Picked.map((p) => ({ col: p.col, row: p.row, type: 'exploring' }))}
              onSquareClick={handleQ1Click}
              showAttackLines={q1Result === 'correct'}
              showConflictHighlights={q1Result === 'correct'}
              showSelectedAttacks={false}
              compact={true}
            />
          </div>

          <div className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E] text-center">
            Selected:{' '}
            {q1Picked.length === 0
              ? 'None'
              : q1Picked.map((q) => formatSquare(q.col, q.row)).join(' & ')}
          </div>
        </div>

        {/* Challenge 2 */}
        <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E]">Challenge 02 · Heuristic h(n)</span>
            {q2Result === 'correct' && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5D823D] dark:text-[#98C36E]">
                <CheckCircle2 className="w-4 h-4 text-[#5D823D] dark:text-[#98C36E]" /> Correct
              </span>
            )}
            {q2Result === 'wrong' && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9E372F] dark:text-[#F28B82]">
                <XCircle className="w-4 h-4 text-[#CA4B43]" /> Incorrect
              </span>
            )}
          </div>
          <h2 className="font-editorial text-xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
            Count the Attacking Pairs h(n)
          </h2>
          <p className="text-xs text-[#6B6963] dark:text-[#A8A59E]">
            Inspect rows and diagonals carefully. How many total pairs of queens attack each other?
          </p>

          <div className="max-w-[340px] mx-auto">
            <ChessBoard
              queens={q2Data.queens}
              interactive={false}
              showAttackLines={q2Result === 'correct'}
              showConflictHighlights={q2Result === 'correct'}
              showSelectedAttacks={false}
              compact={true}
            />
          </div>

          <div className="flex items-center justify-center gap-2">
            <input
              type="number"
              min={0}
              max={28}
              value={q2Answer}
              onChange={(e) => {
                setQ2Answer(e.target.value);
                setQ2Result('idle');
              }}
              placeholder="h(n)"
              aria-label="Enter number of attacking pairs"
              className="w-24 px-3 py-2 text-sm font-mono rounded-md border border-[#DCDCD0] dark:border-[#4E4B45] bg-[#F5F5F0] dark:bg-[#262522] text-[#262421] dark:text-[#F5F5F0]"
            />
            <button
              type="button"
              onClick={() =>
                setQ2Result(Number(q2Answer) === q2Data.expectedH ? 'correct' : 'wrong')
              }
              className="px-4 py-2 text-xs font-medium rounded-md bg-[#5D823D] text-[#F5F5F0] hover:bg-[#4A6B2F] cursor-pointer"
            >
              Check h(n)
            </button>
          </div>
          {q2Result !== 'idle' && (
            <p className="text-xs text-center text-[#6B6963] dark:text-[#A8A59E]">
              {q2Result === 'correct'
                ? `Exact match: h(n) = ${q2Data.expectedH} attacking pairs.`
                : 'Recheck both diagonal directions and shared rows.'}
            </p>
          )}
        </div>

        {/* Challenge 3 */}
        <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E]">
              Challenge 03 · Backtracking Prediction
            </span>
            {q3Result === 'correct' && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5D823D] dark:text-[#98C36E]">
                <CheckCircle2 className="w-4 h-4 text-[#5D823D] dark:text-[#98C36E]" /> Correct
              </span>
            )}
            {q3Result === 'wrong' && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9E372F] dark:text-[#F28B82]">
                <XCircle className="w-4 h-4 text-[#CA4B43]" /> Try Again
              </span>
            )}
          </div>
          <h2 className="font-editorial text-xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
            Predict the Next Backtracking Placement
          </h2>
          <p className="text-xs text-[#6B6963] dark:text-[#A8A59E]">
            {q3Scenario.prompt}
          </p>

          <div className="max-w-[260px] mx-auto">
            <ChessBoard
              queens={q3Scenario.queens}
              interactive={false}
              showAttackLines={false}
              showSelectedAttacks={false}
              compact={true}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {q3Scenario.options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setQ3Choice(opt.id);
                  setQ3Result(opt.id === q3Scenario.correctId ? 'correct' : 'wrong');
                }}
                className={`py-2 px-3 text-xs font-medium rounded border cursor-pointer transition-colors ${
                  q3Choice === opt.id
                    ? opt.id === q3Scenario.correctId
                      ? 'bg-[#5D823D]/15 border-[#5D823D] text-[#3B5723] dark:text-[#C5E3A5]'
                      : 'bg-[#CA4B43]/15 border-[#CA4B43] text-[#9E372F] dark:text-[#F28B82]'
                    : 'bg-[#F5F5F0] dark:bg-[#262522] border-[#DCDCD0] dark:border-[#4E4B45] text-[#262421] dark:text-[#F5F5F0] hover:bg-[#EEEED2] dark:hover:bg-[#3C3A35]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {q3Result === 'correct' && (
            <p className="text-xs text-[#5D823D] dark:text-[#98C36E]">
              {q3Scenario.explanation}
            </p>
          )}
        </div>

        {/* Challenge 4 */}
        <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E]">
              Challenge 04 · CSP Forward Checking
            </span>
            {q4Result === 'correct' && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5D823D] dark:text-[#98C36E]">
                <CheckCircle2 className="w-4 h-4 text-[#5D823D] dark:text-[#98C36E]" /> Correct
              </span>
            )}
            {q4Result === 'wrong' && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9E372F] dark:text-[#F28B82]">
                <XCircle className="w-4 h-4 text-[#CA4B43]" /> Try Again
              </span>
            )}
          </div>
          <h2 className="font-editorial text-xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
            Remaining Domain After Pruning
          </h2>
          <p className="text-xs text-[#6B6963] dark:text-[#A8A59E]">
            {q4Scenario.prompt}
          </p>

          <div className="grid grid-cols-4 gap-2 pt-2">
            {q4Scenario.options.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  setQ4Choice(n);
                  setQ4Result(n === q4ValidRowsCount ? 'correct' : 'wrong');
                }}
                className={`py-3 text-sm font-mono font-semibold rounded border cursor-pointer ${
                  q4Choice === n
                    ? n === q4ValidRowsCount
                      ? 'bg-[#5D823D]/15 border-[#5D823D] text-[#3B5723] dark:text-[#C5E3A5]'
                      : 'bg-[#CA4B43]/15 border-[#CA4B43] text-[#9E372F] dark:text-[#F28B82]'
                    : 'bg-[#F5F5F0] dark:bg-[#262522] border-[#DCDCD0] dark:border-[#4E4B45] text-[#262421] dark:text-[#F5F5F0] hover:bg-[#EEEED2] dark:hover:bg-[#3C3A35]'
                }`}
              >
                {n} rows
              </button>
            ))}
          </div>

          {q4Result !== 'idle' && (
            <p className="text-xs text-[#6B6963] dark:text-[#A8A59E]">
              {q4Result === 'correct'
                ? q4Scenario.correctExplanation(q4ValidRowsCount)
                : q4Scenario.hint}
            </p>
          )}
        </div>
      </div>

      {/* Challenge 5: Full-Width Local Search Concept Check */}
      <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E]">
            Challenge 05 · Local Search Diagnosis
          </span>
          {q5Result === 'correct' && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5D823D] dark:text-[#98C36E]">
              <CheckCircle2 className="w-4 h-4 text-[#5D823D] dark:text-[#98C36E]" /> Correct
            </span>
          )}
          {q5Result === 'wrong' && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9E372F] dark:text-[#F28B82]">
              <XCircle className="w-4 h-4 text-[#CA4B43]" /> Try Again
            </span>
          )}
        </div>
        <div className="flex items-start gap-2.5">
          <HelpCircle className="w-5 h-5 text-[#5D823D] dark:text-[#98C36E] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-editorial text-xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
              Why Does Steepest-Descent Hill Climbing Stall at h(n) = 1?
            </h2>
            <p className="text-xs text-[#6B6963] dark:text-[#A8A59E]">
              Suppose Hill Climbing reaches a board with h(n) = 1, and stops without finding a
              solution. What happened, and how is it resolved?
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              id: 'a',
              text: 'The algorithm reached a Local Minimum where every single-queen move yields h(n) ≥ 1; a Random Restart escapes it.',
            },
            {
              id: 'b',
              text: 'The 8 Queens problem has no solution from that column permutation; Forward Checking is required.',
            },
            {
              id: 'c',
              text: 'Hill Climbing ran out of recursive stack depth and must backtrack to Column 1.',
            },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setQ5Choice(opt.id);
                setQ5Result(opt.id === 'a' ? 'correct' : 'wrong');
              }}
              className={`p-4 text-left text-xs leading-relaxed rounded border cursor-pointer transition-colors ${
                q5Choice === opt.id
                  ? opt.id === 'a'
                    ? 'bg-[#5D823D]/15 border-[#5D823D] text-[#3B5723] dark:text-[#C5E3A5]'
                    : 'bg-[#CA4B43]/15 border-[#CA4B43] text-[#9E372F] dark:text-[#F28B82]'
                  : 'bg-[#F5F5F0] dark:bg-[#262522] border-[#DCDCD0] dark:border-[#4E4B45] text-[#262421] dark:text-[#F5F5F0] hover:bg-[#EEEED2] dark:hover:bg-[#3C3A35]'
              }`}
            >
              {opt.text}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
