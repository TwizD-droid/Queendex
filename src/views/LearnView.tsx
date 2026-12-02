import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, GitBranch, Grid, Layers } from 'lucide-react';
import { formatSquare, getAttackedSquaresByQueen } from '../algorithms/chessUtils';
import { QueenPos } from '../algorithms/types';
import { NavPage } from '../components/Navbar';
import { QueenPiece } from '../components/QueenPiece';

interface LearnViewProps {
  onNavigate: (page: NavPage) => void;
}

export const LearnView: React.FC<LearnViewProps> = ({ onNavigate }) => {
  // Interactive mini-diagram 1: Queen attack geometry on 5x5 grid
  const [ruleQueen, setRuleQueen] = useState<QueenPos>({ col: 2, row: 2 });
  const attacked = getAttackedSquaresByQueen(ruleQueen);

  // Interactive mini-diagram 2: CSP Domain propagation
  const [cspCol1Row, setCspCol1Row] = useState<number>(0);

  // Interactive mini-diagram 3: Backtracking 4-Queens tree steps
  const [treeStep, setTreeStep] = useState<number>(0);
  const treeStages = [
    {
      title: 'Step 1: Place Q1 at Row 1',
      desc: 'Column 1 starts at Row 1. Depth = 1.',
      nodes: [{ label: 'Q1=1', state: 'safe' }],
    },
    {
      title: 'Step 2: Try Q2 = Row 3',
      desc: 'Rows 1 and 2 conflict; Row 3 is safe. Depth = 2.',
      nodes: [
        { label: 'Q1=1', state: 'safe' },
        { label: 'Q2=3', state: 'safe' },
      ],
    },
    {
      title: 'Step 3: Dead End at Column 3',
      desc: 'All 4 rows in Column 3 are attacked by Q1 or Q2. Backtrack!',
      nodes: [
        { label: 'Q1=1', state: 'safe' },
        { label: 'Q2=3', state: 'conflict' },
        { label: 'Q3=∅', state: 'conflict' },
      ],
    },
    {
      title: 'Step 4: Retrace & Try Q2 = Row 4',
      desc: 'Removed Q2=3 and advanced to Q2=4, opening Q3=2.',
      nodes: [
        { label: 'Q1=1', state: 'safe' },
        { label: 'Q2=4', state: 'safe' },
        { label: 'Q3=2', state: 'safe' },
      ],
    },
  ];

  // Interactive mini-diagram 4: Local Search landscape
  const [landscapePoint, setLandscapePoint] = useState<'start' | 'local-min' | 'restart' | 'global'>(
    'start'
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E0DFD5] dark:border-[#45433E] pb-6">
        <div className="space-y-2">
          <p className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E] uppercase tracking-wider">
            Concept Reference
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
            Learning Center
          </h1>
          <p className="text-sm sm:text-base text-[#6B6963] dark:text-[#A8A59E] max-w-2xl">
            Visual, interactive foundations behind Constraint Satisfaction, Backtracking Search,
            and Local Search.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('challenge')}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-md bg-[#5D823D] text-[#F5F5F0] hover:bg-[#4A6B2F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Test Yourself in Challenge Mode</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Section 1: What is the 8 Queens Problem? */}
      <section className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[#5D823D] dark:text-[#98C36E]">
              <Grid className="w-4 h-4" />
              <span>01 · Problem Rules</span>
            </div>
            <h2 className="font-editorial text-2xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
              What is the 8 Queens Problem?
            </h2>
            <p className="text-sm text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
              Place 8 queens on an 8×8 chessboard so that no pair shares a row, column, or
              diagonal. Mathematically, for any two queens <code className="font-mono text-[#262421] dark:text-[#F5F5F0]">(c₁, r₁)</code> and{' '}
              <code className="font-mono text-[#262421] dark:text-[#F5F5F0]">(c₂, r₂)</code>:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs">
              <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                <div className="text-[#6B6963] dark:text-[#A8A59E]">Column Constraint</div>
                <div className="mt-1 font-semibold text-[#262421] dark:text-[#F5F5F0]">c₁ ≠ c₂</div>
              </div>
              <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                <div className="text-[#6B6963] dark:text-[#A8A59E]">Row Constraint</div>
                <div className="mt-1 font-semibold text-[#262421] dark:text-[#F5F5F0]">r₁ ≠ r₂</div>
              </div>
              <div className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                <div className="text-[#6B6963] dark:text-[#A8A59E]">Diagonal Constraint</div>
                <div className="mt-1 font-semibold text-[#262421] dark:text-[#F5F5F0]">|c₁ − c₂| ≠ |r₁ − r₂|</div>
              </div>
            </div>
          </div>

          {/* Interactive 5x5 attack ray visualizer */}
          <div className="lg:col-span-5 flex flex-col items-center space-y-2.5">
            <div className="grid grid-cols-5 gap-1 p-1.5 rounded bg-[#EEEED2] dark:bg-[#21201D] border border-[#DCDCD0] dark:border-[#4E4B45] w-52">
              {[4, 3, 2, 1, 0].map((r) =>
                [0, 1, 2, 3, 4].map((c) => {
                  const isQ = ruleQueen.col === c && ruleQueen.row === r;
                  const isAtk = attacked.has(`${c},${r}`);
                  const isDark = (c + r) % 2 === 0;
                  return (
                    <button
                      key={`${c}-${r}`}
                      type="button"
                      data-board-square="true"
                      onClick={() => setRuleQueen({ col: c, row: r })}
                      className={`aspect-square rounded-[2px] flex items-center justify-center cursor-pointer transition-colors ${
                        isDark ? 'bg-[#769656]' : 'bg-[#EEEED2]'
                      } ${isAtk ? 'ring-1 ring-inset ring-[#CA4B43] bg-[#CA4B43]/30' : ''}`}
                      aria-label={`Move sample queen to ${formatSquare(c, r)}`}
                    >
                      {isQ ? (
                        <QueenPiece state="selected" sizeClass="w-7 h-7" />
                      ) : isAtk ? (
                        <span className="w-2 h-2 rounded-full bg-[#CA4B43]" />
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>
            <p className="text-xs text-[#6B6963] dark:text-[#A8A59E] text-center">
              Click any square to inspect row, column, and diagonal threat rays.
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: What is a CSP? */}
      <section className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[#5D823D] dark:text-[#98C36E]">
              <Layers className="w-4 h-4" />
              <span>02 · Constraint Satisfaction</span>
            </div>
            <h2 className="font-editorial text-2xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
              What is a CSP?
            </h2>
            <p className="text-sm text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
              A Constraint Satisfaction Problem defines a state via explicit{' '}
              <strong className="text-[#262421] dark:text-[#F5F5F0]">Variables</strong>,{' '}
              <strong className="text-[#262421] dark:text-[#F5F5F0]">Domains</strong>, and{' '}
              <strong className="text-[#262421] dark:text-[#F5F5F0]">Constraints</strong>. Instead of blindly testing
              every square, Forward Checking eliminates inconsistent values from future variables as
              soon as an assignment is made.
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#6B6963] dark:text-[#A8A59E]">
              <li className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                <strong className="text-[#262421] dark:text-[#F5F5F0] block mb-0.5">Variables (X)</strong>
                Q1 through Q8, each representing one column.
              </li>
              <li className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                <strong className="text-[#262421] dark:text-[#F5F5F0] block mb-0.5">Domains (D)</strong>
                Valid candidate rows &#123;1…8&#125; remaining for each queen.
              </li>
              <li className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                <strong className="text-[#262421] dark:text-[#F5F5F0] block mb-0.5">Constraints (C)</strong>
                Pairwise rules forbidding row and diagonal collisions.
              </li>
              <li className="p-3 rounded bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E]">
                <strong className="text-[#262421] dark:text-[#F5F5F0] block mb-0.5">MRV Heuristic</strong>
                Always pick the unassigned queen with the fewest legal rows left.
              </li>
            </ul>
          </div>

          <div className="lg:col-span-5 space-y-3 rounded-lg bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E] p-5">
            <div className="text-xs font-medium text-[#262421] dark:text-[#F5F5F0]">
              Interactive Domain Filter (Assign Q1 Row)
            </div>
            <div className="flex gap-1.5">
              {[0, 1, 2, 3].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setCspCol1Row(r)}
                  className={`flex-1 py-1.5 text-xs font-mono rounded border cursor-pointer ${
                    cspCol1Row === r
                      ? 'bg-[#5D823D] text-[#F5F5F0] border-[#5D823D]'
                      : 'bg-white dark:bg-[#302E2B] text-[#262421] dark:text-[#F5F5F0] border-[#DCDCD0] dark:border-[#4E4B45]'
                  }`}
                >
                  Q1={r + 1}
                </button>
              ))}
            </div>
            <div className="space-y-1.5 font-mono text-xs pt-2">
              {[1, 2, 3].map((col) => {
                const validRows = [0, 1, 2, 3].filter(
                  (r) => r !== cspCol1Row && Math.abs(col - 0) !== Math.abs(r - cspCol1Row)
                );
                return (
                  <div
                    key={col}
                    className="flex items-center justify-between px-3 py-2 rounded bg-white dark:bg-[#302E2B] border border-[#E0DFD5] dark:border-[#45433E]"
                  >
                    <span className="font-semibold text-[#262421] dark:text-[#F5F5F0]">Q{col + 1} Domain</span>
                    <span className="text-[#5D823D] dark:text-[#98C36E]">
                      &#123;{validRows.map((v) => v + 1).join(', ')}&#125;
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: What is Backtracking? */}
      <section className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[#5D823D] dark:text-[#98C36E]">
              <GitBranch className="w-4 h-4" />
              <span>03 · Depth-First Search</span>
            </div>
            <h2 className="font-editorial text-2xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
              What is Backtracking?
            </h2>
            <p className="text-sm text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
              Backtracking builds a partial solution incrementally one column at a time. Whenever a
              partial assignment leads to a column with no conflict-free row, it immediately prunes
              that branch, undoes the previous placement, and tries the next row.
            </p>
            <div className="flex flex-wrap gap-2">
              {treeStages.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setTreeStep(idx)}
                  className={`px-3 py-1.5 text-xs font-medium rounded border cursor-pointer ${
                    treeStep === idx
                      ? 'bg-[#5D823D] text-[#F5F5F0] border-[#5D823D]'
                      : 'bg-[#F5F5F0] dark:bg-[#262522] text-[#262421] dark:text-[#F5F5F0] border-[#DCDCD0] dark:border-[#4E4B45]'
                  }`}
                >
                  Stage {idx + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-lg bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E] p-5 space-y-3">
            <div className="text-xs font-semibold text-[#262421] dark:text-[#F5F5F0]">
              {treeStages[treeStep].title}
            </div>
            <p className="text-xs text-[#6B6963] dark:text-[#A8A59E]">{treeStages[treeStep].desc}</p>
            <div className="flex items-center gap-2 pt-2">
              {treeStages[treeStep].nodes.map((node, i) => (
                <React.Fragment key={i}>
                  <div
                    className={`px-3 py-2 rounded font-mono text-xs font-medium border ${
                      node.state === 'safe'
                        ? 'bg-[#5D823D]/15 border-[#5D823D] text-[#3B5723] dark:text-[#C5E3A5]'
                        : 'bg-[#CA4B43]/15 border-[#CA4B43] text-[#9E372F] dark:text-[#F28B82]'
                    }`}
                  >
                    {node.label}
                  </div>
                  {i < treeStages[treeStep].nodes.length - 1 && (
                    <ArrowRight className="w-3.5 h-3.5 text-[#6B6963] dark:text-[#A8A59E]" />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: What is Local Search? */}
      <section className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[#5D823D] dark:text-[#98C36E]">
              <Compass className="w-4 h-4" />
              <span>04 · Heuristic Optimization</span>
            </div>
            <h2 className="font-editorial text-2xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
              What is Local Search?
            </h2>
            <p className="text-sm text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
              Rather than constructing a board from empty squares, Local Search begins with a
              complete (random) 8-queen configuration and iteratively moves queens within their
              columns to minimize the heuristic <code className="font-mono text-[#262421] dark:text-[#F5F5F0]">h(n)</code>{' '}
              — the number of attacking pairs.
            </p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'start', label: '1. Initial State' },
                  { id: 'local-min', label: '2. Local Minimum Trap' },
                  { id: 'restart', label: '3. Random Restart' },
                  { id: 'global', label: '4. Global Minimum (h=0)' },
                ] as const
              ).map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => setLandscapePoint(pt.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded border cursor-pointer ${
                    landscapePoint === pt.id
                      ? 'bg-[#5D823D] text-[#F5F5F0] border-[#5D823D]'
                      : 'bg-[#F5F5F0] dark:bg-[#262522] text-[#262421] dark:text-[#F5F5F0] border-[#DCDCD0] dark:border-[#4E4B45]'
                  }`}
                >
                  {pt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive SVG Conflict Landscape */}
          <div className="lg:col-span-5 rounded-lg bg-[#F5F5F0] dark:bg-[#262522] border border-[#E0DFD5] dark:border-[#45433E] p-5 space-y-2">
            <svg viewBox="0 0 320 130" className="w-full h-32" aria-label="Conflict heuristic landscape">
              <path
                d="M15,25 Q55,95 95,75 T165,45 Q205,115 245,112 T305,30"
                fill="none"
                stroke="#769656"
                strokeWidth="2.5"
              />
              {/* Local min dot */}
              <circle
                cx="95"
                cy="75"
                r={landscapePoint === 'local-min' ? 7 : 4.5}
                fill={landscapePoint === 'local-min' ? '#CA4B43' : '#6B6963'}
              />
              {/* Start dot */}
              <circle
                cx="30"
                cy="45"
                r={landscapePoint === 'start' ? 7 : 4.5}
                fill={landscapePoint === 'start' ? '#C5A028' : '#6B6963'}
              />
              {/* Restart jump arc */}
              {landscapePoint === 'restart' && (
                <path
                  d="M95,75 Q150,5 190,55"
                  fill="none"
                  stroke="#C5A028"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                />
              )}
              {/* Global min dot */}
              <circle
                cx="235"
                cy="112"
                r={landscapePoint === 'global' ? 7 : 4.5}
                fill={landscapePoint === 'global' ? '#5D823D' : '#6B6963'}
              />
            </svg>
            <p className="text-xs text-[#262421] dark:text-[#F5F5F0] font-medium">
              {landscapePoint === 'start' &&
                'Initial State: High conflict count h(n). Neighboring single-queen moves improve the board.'}
              {landscapePoint === 'local-min' &&
                'Local Minimum: h(n) > 0, yet every single-queen move increases conflicts.'}
              {landscapePoint === 'restart' &&
                'Random Restart: Discards the trapped state and samples a new region of the landscape.'}
              {landscapePoint === 'global' &&
                'Global Minimum: h(n) = 0. All 8 queens coexist without attacking each other.'}
            </p>
          </div>
        </div>
      </section>

      {/* Section 5: Complexity & Strategy Comparison */}
      <section className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-6 sm:p-8 space-y-5">
        <div className="space-y-1">
          <h2 className="font-editorial text-2xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
            Complexity &amp; Search Strategy Summary
          </h2>
          <p className="text-sm text-[#6B6963] dark:text-[#A8A59E]">
            For general N-Queens, these three paradigms exhibit fundamentally different computational
            profiles.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E0DFD5] dark:border-[#45433E] text-xs font-mono">
                <th className="py-3 pr-4 font-bold text-[#262421] dark:text-[#F5F5F0]">Property</th>
                <th className="py-3 px-4 font-bold text-[#262421] dark:text-[#F5F5F0]">CSP (FC + MRV)</th>
                <th className="py-3 px-4 font-bold text-[#262421] dark:text-[#F5F5F0]">Backtracking</th>
                <th className="py-3 pl-4 font-bold text-[#262421] dark:text-[#F5F5F0]">Local Search</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E0DFD5] dark:divide-[#45433E]">
              <tr>
                <td className="py-3 pr-4 font-medium text-[#262421] dark:text-[#F5F5F0]">State Representation</td>
                <td className="py-3 px-4 text-[#6B6963] dark:text-[#A8A59E]">Partial assignment + variable domains</td>
                <td className="py-3 px-4 text-[#6B6963] dark:text-[#A8A59E]">Partial column-by-column board</td>
                <td className="py-3 pl-4 text-[#6B6963] dark:text-[#A8A59E]">Complete 8-queen configuration</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium text-[#262421] dark:text-[#F5F5F0]">Completeness</td>
                <td className="py-3 px-4 text-[#5D823D] dark:text-[#98C36E]">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#5D823D] dark:text-[#98C36E]" /> Complete
                  </span>
                </td>
                <td className="py-3 px-4 text-[#5D823D] dark:text-[#98C36E]">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#5D823D] dark:text-[#98C36E]" /> Complete
                  </span>
                </td>
                <td className="py-3 pl-4 text-[#6B6963] dark:text-[#A8A59E]">Incomplete without Random Restart</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium text-[#262421] dark:text-[#F5F5F0]">Worst-Case Time</td>
                <td className="py-3 px-4 font-mono text-xs text-[#262421] dark:text-[#F5F5F0]">O(N!) heavily pruned</td>
                <td className="py-3 px-4 font-mono text-xs text-[#262421] dark:text-[#F5F5F0]">O(N!)</td>
                <td className="py-3 pl-4 font-mono text-xs text-[#262421] dark:text-[#F5F5F0]">
                  O(steps × N²) per restart
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium text-[#262421] dark:text-[#F5F5F0]">Scaling to N = 1,000</td>
                <td className="py-3 px-4 text-[#6B6963] dark:text-[#A8A59E]">Fast with AC-3 + MRV</td>
                <td className="py-3 px-4 text-[#6B6963] dark:text-[#A8A59E]">Exponential blowup</td>
                <td className="py-3 pl-4 text-[#5D823D] dark:text-[#98C36E]">Near-constant expected steps (~50)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
