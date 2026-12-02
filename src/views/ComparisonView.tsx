import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FastForward, Pause, Play, RefreshCw, RotateCcw, AlertTriangle } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { runBacktrackingSolver } from '../algorithms/backtrackingSolver';
import { runCspSolver } from '../algorithms/cspSolver';
import { runLocalSearchSolver } from '../algorithms/localSearchSolver';
import { SolverResult } from '../algorithms/types';
import { ChessBoard } from '../components/ChessBoard';

interface BenchmarkBundle {
  csp: SolverResult;
  backtracking: SolverResult;
  localSearch: SolverResult;
  runCount: number;
}

export const ComparisonView: React.FC = () => {
  const [cspForwardChecking, setCspForwardChecking] = useState(true);
  const [cspMRV, setCspMRV] = useState(true);
  const [localRandomRestart, setLocalRandomRestart] = useState(true);
  const [bundle, setBundle] = useState<BenchmarkBundle | null>(null);
  const [tableBundle, setTableBundle] = useState<BenchmarkBundle | null>(null);

  // Live side-by-side race state for the three compact boards
  const [cspStep, setCspStep] = useState(0);
  const [btStep, setBtStep] = useState(0);
  const [lsStep, setLsStep] = useState(0);
  const [isRacing, setIsRacing] = useState(false);
  const [speedMs, setSpeedMs] = useState(150);

  const executeAll = useCallback(() => {
    const csp = runCspSolver({
      useForwardChecking: cspForwardChecking,
      useMRV: cspMRV,
    });
    const backtracking = runBacktrackingSolver();
    const localSearch = runLocalSearchSolver({
      allowRandomRestart: localRandomRestart,
    });
    setBundle((prev) => ({
      csp,
      backtracking,
      localSearch,
      runCount: (prev?.runCount ?? 0) + 1,
    }));
    setCspStep(0);
    setBtStep(0);
    setLsStep(0);
    setIsRacing(true);
  }, [cspForwardChecking, cspMRV, localRandomRestart]);

  useEffect(() => {
    executeAll();
  }, [executeAll]);

  // Synchronized side-by-side playback loop
  useEffect(() => {
    if (!isRacing || !bundle) return;

    const cspMax = bundle.csp.steps.length - 1;
    const btMax = bundle.backtracking.steps.length - 1;
    const lsMax = bundle.localSearch.steps.length - 1;

    const cspDone = cspStep >= cspMax;
    const btDone = btStep >= btMax;
    const lsDone = lsStep >= lsMax;

    if (cspDone && btDone && lsDone) {
      setIsRacing(false);
      setTableBundle(bundle);
      return;
    }

    const fastForwardBt = cspDone && lsDone;
    const delay = fastForwardBt ? Math.min(speedMs, 45) : speedMs;

    const timer = window.setTimeout(() => {
      if (!cspDone) setCspStep((s) => Math.min(cspMax, s + 1));
      if (!lsDone) setLsStep((s) => Math.min(lsMax, s + 1));
      if (!btDone) {
        const stride = fastForwardBt ? Math.max(1, Math.ceil(bundle.backtracking.steps.length / 85)) : 1;
        setBtStep((s) => Math.min(btMax, s + stride));
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [isRacing, bundle, cspStep, btStep, lsStep, speedMs]);

  const handleToggleRace = () => {
    if (!bundle) return;
    if (isRacing) {
      setIsRacing(false);
      return;
    }
    const allDone =
      cspStep >= bundle.csp.steps.length - 1 &&
      btStep >= bundle.backtracking.steps.length - 1 &&
      lsStep >= bundle.localSearch.steps.length - 1;
    if (allDone) {
      setCspStep(0);
      setBtStep(0);
      setLsStep(0);
    }
    setIsRacing(true);
  };

  const handleReplayRace = () => {
    if (!bundle) return;
    setCspStep(0);
    setBtStep(0);
    setLsStep(0);
    setIsRacing(true);
  };

  const handleSkipToEnd = () => {
    if (!bundle) return;
    setIsRacing(false);
    setCspStep(bundle.csp.steps.length - 1);
    setBtStep(bundle.backtracking.steps.length - 1);
    setLsStep(bundle.localSearch.steps.length - 1);
    setTableBundle(bundle);
  };

  const isTablePending = bundle !== null && tableBundle?.runCount !== bundle.runCount;

  const stepsComparisonData = useMemo(() => {
    if (!tableBundle) return [];
    return [
      {
        name: 'CSP',
        Assignments: tableBundle.csp.metrics.assignments,
        Iterations: tableBundle.csp.metrics.iterations,
        Backtracks: tableBundle.csp.metrics.backtracks ?? 0,
      },
      {
        name: 'Backtracking',
        Assignments: tableBundle.backtracking.metrics.assignments,
        Iterations: tableBundle.backtracking.metrics.iterations,
        Backtracks: tableBundle.backtracking.metrics.backtracks ?? 0,
      },
      {
        name: 'Local Search',
        Assignments: tableBundle.localSearch.metrics.assignments,
        Iterations: tableBundle.localSearch.metrics.iterations,
        Backtracks: 0,
      },
    ];
  }, [tableBundle]);

  const timeComparisonData = useMemo(() => {
    if (!tableBundle) return [];
    return [
      { name: 'CSP', timeMs: tableBundle.csp.metrics.executionTimeMs },
      { name: 'Backtracking', timeMs: tableBundle.backtracking.metrics.executionTimeMs },
      { name: 'Local Search', timeMs: tableBundle.localSearch.metrics.executionTimeMs },
    ];
  }, [tableBundle]);

  const efficiencyData = useMemo(() => {
    if (!tableBundle) return [];
    const calcEff = (r: SolverResult) => {
      const ops = Math.max(1, r.metrics.iterations + (r.metrics.backtracks ?? 0));
      return Number(((8 / ops) * 100).toFixed(1));
    };
    return [
      { name: 'CSP', efficiencyPct: calcEff(tableBundle.csp), totalSteps: tableBundle.csp.steps.length },
      {
        name: 'Backtracking',
        efficiencyPct: calcEff(tableBundle.backtracking),
        totalSteps: tableBundle.backtracking.steps.length,
      },
      {
        name: 'Local Search',
        efficiencyPct: calcEff(tableBundle.localSearch),
        totalSteps: tableBundle.localSearch.steps.length,
      },
    ];
  }, [tableBundle]);

  // Conflict / remaining gap trajectory normalized across progress 0..100%
  const trajectoryData = useMemo(() => {
    if (!tableBundle) return [];
    const points: { progress: string; CSP: number; Backtracking: number; LocalSearch: number }[] =
      [];
    const sampleAt = (arr: { h: number }[], pct: number) => {
      if (arr.length === 0) return 0;
      const idx = Math.min(arr.length - 1, Math.floor((pct / 100) * (arr.length - 1)));
      return arr[idx].h;
    };

    for (let pct = 0; pct <= 100; pct += 10) {
      points.push({
        progress: `${pct}%`,
        CSP: sampleAt(tableBundle.csp.heuristicHistory, pct),
        Backtracking: sampleAt(tableBundle.backtracking.heuristicHistory, pct),
        LocalSearch: sampleAt(tableBundle.localSearch.heuristicHistory, pct),
      });
    }
    return points;
  }, [tableBundle]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-10">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E0DFD5] dark:border-[#45433E] pb-6">
        <div className="space-y-2">
          <p className="text-xs font-mono text-[#6B6963] dark:text-[#A8A59E] uppercase tracking-wider">
            Live Empirical Benchmark
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
            Algorithm Performance Comparison
          </h1>
          <p className="text-sm sm:text-base text-[#6B6963] dark:text-[#A8A59E] max-w-2xl">
            Execute all three solvers directly in your browser and inspect real measured
            assignments, backtracks, iterations, and execution timings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#262421] dark:text-[#F5F5F0]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={cspForwardChecking}
                onChange={(e) => setCspForwardChecking(e.target.checked)}
                className="accent-[#5D823D] w-4 h-4 cursor-pointer"
              />
              <span>CSP Forward Checking</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={cspMRV}
                onChange={(e) => setCspMRV(e.target.checked)}
                className="accent-[#5D823D] w-4 h-4 cursor-pointer"
              />
              <span>CSP MRV</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={localRandomRestart}
                onChange={(e) => setLocalRandomRestart(e.target.checked)}
                className="accent-[#5D823D] w-4 h-4 cursor-pointer"
              />
              <span>Local Random Restart</span>
            </label>
          </div>

          <button
            type="button"
            onClick={executeAll}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-md bg-[#5D823D] text-[#F5F5F0] hover:bg-[#4A6B2F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {bundle ? <RefreshCw className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>Run All Three Algorithms</span>
          </button>
        </div>
      </div>

      {/* Live Side-by-Side Compact Chessboards */}
      {bundle && (
        <section aria-label="Live side-by-side algorithm boards" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F5F5F0]">
                Live Side-by-Side Execution
              </h2>
              <p className="text-xs text-[#A8A59E]">
                Watch how each strategy places and repairs queens in real time.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleRace}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#1C1B19] text-[#F5F5F0] border border-[#4E4B45] hover:bg-[#353A37] transition-colors cursor-pointer"
              >
                {isRacing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isRacing ? 'Pause' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={handleReplayRace}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#4E4B45] bg-[#302E2B] text-[#F5F5F0] hover:bg-[#3C3A35] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#A8A59E]" />
                <span>Replay</span>
              </button>

              <button
                type="button"
                onClick={handleSkipToEnd}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#4E4B45] bg-[#302E2B] text-[#F5F5F0] hover:bg-[#3C3A35] transition-colors cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5 text-[#A8A59E]" />
                <span>Final State</span>
              </button>

              <div className="flex items-center gap-2 pl-2">
                <label htmlFor="cmp-speed" className="text-xs text-[#A8A59E] whitespace-nowrap">
                  Speed: <span className="tabular-nums text-[#F5F5F0]">{speedMs}ms</span>
                </label>
                <input
                  id="cmp-speed"
                  type="range"
                  min={40}
                  max={450}
                  step={10}
                  value={490 - speedMs}
                  onChange={(e) => setSpeedMs(490 - Number(e.target.value))}
                  className="w-20 accent-[#769656] cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(
              [
                {
                  id: 'csp' as const,
                  title: 'CSP (MRV + Forward Checking)',
                  result: bundle.csp,
                  idx: cspStep,
                },
                {
                  id: 'backtracking' as const,
                  title: 'Recursive Backtracking',
                  result: bundle.backtracking,
                  idx: btStep,
                },
                {
                  id: 'local-search' as const,
                  title: 'Local Search (Min-Conflicts)',
                  result: bundle.localSearch,
                  idx: lsStep,
                },
              ] as const
            ).map((item) => {
              const total = item.result.steps.length;
              const safeIdx = Math.min(item.idx, Math.max(0, total - 1));
              const step = item.result.steps[safeIdx];
              const pct = total > 1 ? (safeIdx / (total - 1)) * 100 : 100;
              const isSolvedNow = step?.status === 'solved';
              const isFinished = safeIdx >= total - 1;
              const isFastBt =
                item.id === 'backtracking' &&
                cspStep >= bundle.csp.steps.length - 1 &&
                lsStep >= bundle.localSearch.steps.length - 1;

              return (
                <div
                  key={item.id}
                  className="rounded-lg border border-[#45433E] bg-[#302E2B] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#F5F5F0] truncate">{item.title}</span>
                    {isSolvedNow ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#98C36E] shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Solved
                      </span>
                    ) : isFinished && !item.result.solved ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F28B82] shrink-0">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Local Min
                      </span>
                    ) : (
                      <span className="text-[11px] tabular-nums text-[#A8A59E] shrink-0">
                        {safeIdx + 1} / {total}
                      </span>
                    )}
                  </div>

                  <div className="max-w-[240px] mx-auto">
                    <ChessBoard
                      queens={step ? step.queens : item.result.finalQueens}
                      highlights={step ? step.highlights : []}
                      interactive={false}
                      compact={true}
                      showAttackLines={true}
                      showSelectedAttacks={false}
                      showDomainDots={item.id === 'csp'}
                      stepDurationMs={isRacing ? (isFastBt ? 50 : speedMs) : 200}
                      label={`${item.title} compact chessboard`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="h-1.5 w-full rounded-full bg-[#21201D] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-[width] duration-150 ease-out ${
                          isSolvedNow ? 'bg-[#769656]' : isFinished ? 'bg-[#CA4B43]' : 'bg-[#C5A028]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[#A8A59E] truncate" title={step?.logMessage}>
                      {step?.logMessage ?? item.result.metrics.solutionStatus}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Comparison Table */}
      {bundle && (
        <section aria-label="Algorithm metrics comparison table" className="space-y-3">
          {isTablePending && (
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-[#45433E] bg-[#302E2B] text-xs text-[#A8A59E]">
              <span>
                {tableBundle
                  ? 'Benchmark running — table and charts will update once all three algorithms finish or Final State is clicked.'
                  : 'Running all three algorithms — metrics will appear once all three finish or Final State is clicked.'}
              </span>
              <button
                type="button"
                onClick={handleSkipToEnd}
                className="text-xs font-medium text-[#98C36E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Jump to Final State
              </button>
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-[#45433E] bg-[#302E2B]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#45433E] bg-[#262522] text-xs">
                  <th className="py-3.5 px-5 font-bold text-[#F5F5F0]">Metric</th>
                  <th className="py-3.5 px-5 font-bold text-[#F5F5F0]">CSP</th>
                  <th className="py-3.5 px-5 font-bold text-[#F5F5F0]">Backtracking</th>
                  <th className="py-3.5 px-5 font-bold text-[#F5F5F0]">Local Search</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#45433E] text-sm">
                <tr>
                  <td className="py-3.5 px-5 font-medium text-[#F5F5F0]">Assignments</td>
                  <td className="py-3.5 px-5 tabular-nums text-[#F5F5F0]">
                    {tableBundle ? tableBundle.csp.metrics.assignments : 'Running…'}
                  </td>
                  <td className="py-3.5 px-5 tabular-nums text-[#F5F5F0]">
                    {tableBundle ? tableBundle.backtracking.metrics.assignments : 'Running…'}
                  </td>
                  <td className="py-3.5 px-5 tabular-nums text-[#F5F5F0]">
                    {tableBundle ? tableBundle.localSearch.metrics.assignments : 'Running…'}
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-5 font-medium text-[#F5F5F0]">Backtracks</td>
                  <td className="py-3.5 px-5 tabular-nums text-[#F5F5F0]">
                    {tableBundle ? tableBundle.csp.metrics.backtracks : 'Running…'}
                  </td>
                  <td className="py-3.5 px-5 tabular-nums text-[#F5F5F0]">
                    {tableBundle ? tableBundle.backtracking.metrics.backtracks : 'Running…'}
                  </td>
                  <td className="py-3.5 px-5 text-[#A8A59E]">
                    {tableBundle ? 'N/A' : 'Running…'}
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-5 font-medium text-[#F5F5F0]">Iterations</td>
                  <td className="py-3.5 px-5 tabular-nums text-[#F5F5F0]">
                    {tableBundle ? tableBundle.csp.metrics.iterations : 'Running…'}
                  </td>
                  <td className="py-3.5 px-5 tabular-nums text-[#F5F5F0]">
                    {tableBundle ? tableBundle.backtracking.metrics.iterations : 'Running…'}
                  </td>
                  <td className="py-3.5 px-5 tabular-nums text-[#F5F5F0]">
                    {tableBundle ? tableBundle.localSearch.metrics.iterations : 'Running…'}
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-5 font-medium text-[#F5F5F0]">Conflicts</td>
                  <td className="py-3.5 px-5 tabular-nums text-[#F5F5F0]">
                    {tableBundle ? tableBundle.csp.metrics.conflicts : 'Running…'}
                  </td>
                  <td className="py-3.5 px-5 tabular-nums text-[#F5F5F0]">
                    {tableBundle ? tableBundle.backtracking.metrics.conflicts : 'Running…'}
                  </td>
                  <td className="py-3.5 px-5 tabular-nums text-[#F5F5F0]">
                    {tableBundle ? tableBundle.localSearch.metrics.conflicts : 'Running…'}
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-5 font-medium text-[#F5F5F0]">Execution Time</td>
                  <td className="py-3.5 px-5 tabular-nums text-[#F5F5F0]">
                    {tableBundle ? `${tableBundle.csp.metrics.executionTimeMs} ms` : 'Running…'}
                  </td>
                  <td className="py-3.5 px-5 tabular-nums text-[#F5F5F0]">
                    {tableBundle ? `${tableBundle.backtracking.metrics.executionTimeMs} ms` : 'Running…'}
                  </td>
                  <td className="py-3.5 px-5 tabular-nums text-[#F5F5F0]">
                    {tableBundle ? `${tableBundle.localSearch.metrics.executionTimeMs} ms` : 'Running…'}
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-5 font-medium text-[#F5F5F0]">Solution Status</td>
                  <td className="py-3.5 px-5">
                    {tableBundle ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#98C36E]">
                        <CheckCircle2 className="w-4 h-4 text-[#98C36E]" />
                        {tableBundle.csp.metrics.solutionStatus}
                      </span>
                    ) : (
                      <span className="text-xs text-[#A8A59E]">Running…</span>
                    )}
                  </td>
                  <td className="py-3.5 px-5">
                    {tableBundle ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#98C36E]">
                        <CheckCircle2 className="w-4 h-4 text-[#98C36E]" />
                        {tableBundle.backtracking.metrics.solutionStatus}
                      </span>
                    ) : (
                      <span className="text-xs text-[#A8A59E]">Running…</span>
                    )}
                  </td>
                  <td className="py-3.5 px-5">
                    {!tableBundle ? (
                      <span className="text-xs text-[#A8A59E]">Running…</span>
                    ) : tableBundle.localSearch.solved ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#98C36E]">
                        <CheckCircle2 className="w-4 h-4 text-[#98C36E]" />
                        {tableBundle.localSearch.metrics.solutionStatus}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F28B82]">
                        <AlertTriangle className="w-4 h-4 text-[#CA4B43]" />
                        {tableBundle.localSearch.metrics.solutionStatus}
                      </span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Interactive Recharts Analytics */}
      {tableBundle && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Chart 1: Search Steps Comparison */}
          <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#262421] dark:text-[#F5F5F0]">
              Search Operations Comparison
            </h2>
            <p className="text-xs text-[#6B6963] dark:text-[#A8A59E]">
              Measured iterations, queen assignments, and backtracks required to converge.
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stepsComparisonData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-primary)' }} stroke="var(--chart-grid)" />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--chart-tick)' }} stroke="var(--chart-grid)" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-hairline)', color: 'var(--text-primary)',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Iterations" fill="#769656" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Assignments" fill="#5D823D" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Backtracks" fill="#CA4B43" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Execution Time Comparison */}
          <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#262421] dark:text-[#F5F5F0]">
              Execution Time Comparison (ms)
            </h2>
            <p className="text-xs text-[#6B6963] dark:text-[#A8A59E]">
              Actual wall-clock browser execution duration measured with performance.now().
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={timeComparisonData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-primary)' }} stroke="var(--chart-grid)" />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--chart-tick)' }} stroke="var(--chart-grid)" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-hairline)', color: 'var(--text-primary)',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                    formatter={(v: unknown) => [`${v} ms`, 'Execution Time']}
                  />
                  <Bar dataKey="timeMs" name="Time (ms)" fill="#C5A028" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 3: Conflict / Gap Reduction Over Time */}
          <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#262421] dark:text-[#F5F5F0]">
              Conflict &amp; Remaining Gap Over Search Progress
            </h2>
            <p className="text-xs text-[#6B6963] dark:text-[#A8A59E]">
              Local Search tracks attacking pairs h(n); CSP &amp; Backtracking track unplaced queens
              (8 - placed).
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trajectoryData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="progress" tick={{ fontSize: 11, fill: 'var(--chart-tick)' }} stroke="var(--chart-grid)" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--chart-tick)' }} stroke="var(--chart-grid)" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-hairline)', color: 'var(--text-primary)',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="CSP" stroke="#5D823D" strokeWidth={2} dot={false} />
                  <Line
                    type="monotone"
                    dataKey="Backtracking"
                    stroke="#CA4B43"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="LocalSearch"
                    name="Local Search h(n)"
                    stroke="#C5A028"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 4: Search Efficiency */}
          <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#262421] dark:text-[#F5F5F0]">
              Search Efficiency (% Useful Assignments per Operation)
            </h2>
            <p className="text-xs text-[#6B6963] dark:text-[#A8A59E]">
              Ratio of the 8 final placements to total operations (iterations + backtracks).
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={efficiencyData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-primary)' }} stroke="var(--chart-grid)" />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--chart-tick)' }} stroke="var(--chart-grid)" unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-hairline)', color: 'var(--text-primary)',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                    formatter={(v: unknown) => [`${v}%`, 'Efficiency']}
                  />
                  <Bar
                    dataKey="efficiencyPct"
                    name="Efficiency (%)"
                    fill="#5D823D"
                    radius={[3, 3, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {/* Why They Differ */}
      {bundle && (
        <section className="space-y-8">
          <div className="rounded-lg border border-[#E0DFD5] dark:border-[#45433E] bg-white dark:bg-[#302E2B] p-6 sm:p-8 space-y-4">
            <h2 className="font-editorial text-2xl font-semibold text-[#262421] dark:text-[#F5F5F0]">
              Why These Three Algorithms Behave Differently
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-[#6B6963] dark:text-[#A8A59E] leading-relaxed">
              <div className="space-y-1.5">
                <h3 className="font-semibold text-[#262421] dark:text-[#F5F5F0]">CSP (Proactive Pruning)</h3>
                <p>
                  By propagating constraints after each assignment, Forward Checking detects dead
                  ends early before wasting search steps on doomed subtrees, while MRV tackles the
                  most constrained column first.
                </p>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-semibold text-[#262421] dark:text-[#F5F5F0]">Backtracking (Systematic DFS)</h3>
                <p>
                  Constructs a partial solution column by column. It is guaranteed to find a valid
                  solution if one exists, but without lookahead it only discovers conflicts when it
                  reaches an empty column deeper in the tree.
                </p>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-semibold text-[#262421] dark:text-[#F5F5F0]">Local Search (Iterative Repair)</h3>
                <p>
                  Works on a complete 8-queen board from step zero, trading completeness for speed.
                  It climbs toward fewer conflicts and relies on random restarts whenever it hits a
                  local minimum.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
