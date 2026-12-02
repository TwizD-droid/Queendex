import React from 'react';
import { Pause, Play, RotateCcw, SkipBack, SkipForward, Shuffle, Sparkles } from 'lucide-react';

interface PlaybackControlsProps {
  onSolve: () => void;
  onReset: () => void;
  onRandom?: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onTogglePlay: () => void;
  onSeekStep?: (stepIdx: number) => void;
  isPlaying: boolean;
  canStepBack: boolean;
  canStepForward: boolean;
  hasTrace: boolean;
  speedMs: number;
  onSpeedChange: (ms: number) => void;
  solveLabel?: string;
  currentStepIndex: number;
  totalSteps: number;
}

export const PlaybackControls: React.FC<PlaybackControlsProps> = ({
  onSolve,
  onReset,
  onRandom,
  onStepBack,
  onStepForward,
  onTogglePlay,
  onSeekStep,
  isPlaying,
  canStepBack,
  canStepForward,
  hasTrace,
  speedMs,
  onSpeedChange,
  solveLabel = 'Solve',
  currentStepIndex,
  totalSteps,
}) => {
  // Map slider 30..800ms
  const speedLevel = Math.round(((800 - speedMs) / 770) * 9) + 1;
  const progressPct = totalSteps > 1 ? (currentStepIndex / (totalSteps - 1)) * 100 : 0;

  return (
    <div className="space-y-4">
      {/* Primary Action Row */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onSolve}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-md bg-[#5D823D] text-[#F5F5F0] hover:bg-[#4A6B2F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>{solveLabel}</span>
        </button>

        {onRandom && (
          <button
            type="button"
            onClick={onRandom}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium rounded-md border border-[#4E4B45] bg-[#302E2B] text-[#F5F5F0] hover:bg-[#3C3A35] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shuffle className="w-4 h-4 text-[#A8A59E]" />
            <span>Random Arrangement</span>
          </button>
        )}

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium rounded-md border border-[#4E4B45] bg-[#302E2B] text-[#F5F5F0] hover:bg-[#3C3A35] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-[#A8A59E]" />
          <span>Reset Board</span>
        </button>
      </div>

      {/* Step & Animation Transport */}
      <div className="space-y-3 pt-3 border-t border-[#45433E]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onStepBack}
              disabled={!canStepBack}
              title="Step Backward"
              aria-label="Step Backward"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#4E4B45] bg-[#302E2B] text-[#F5F5F0] hover:bg-[#3C3A35] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SkipBack className="w-3.5 h-3.5" />
              <span>Step Back</span>
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause Animation' : 'Play Animation'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#1C1B19] text-[#F5F5F0] hover:bg-[#353A37] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={onStepForward}
              disabled={hasTrace && !canStepForward}
              title="Step Forward"
              aria-label="Step Forward"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#4E4B45] bg-[#302E2B] text-[#F5F5F0] hover:bg-[#3C3A35] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Step Forward</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-3 min-w-[200px]">
            <label
              htmlFor="speed-slider"
              className="text-xs text-[#A8A59E] whitespace-nowrap font-medium"
            >
              Speed: <span className="tabular-nums text-[#F5F5F0]">{speedMs}ms</span>
            </label>
            <input
              id="speed-slider"
              type="range"
              min={30}
              max={800}
              step={10}
              value={830 - speedMs}
              onChange={(e) => onSpeedChange(830 - Number(e.target.value))}
              aria-label={`Animation speed level ${speedLevel} of 10 (${speedMs} milliseconds per step)`}
              className="w-24 accent-[#769656] cursor-pointer"
            />
            {totalSteps > 0 && (
              <span className="text-xs tabular-nums text-[#A8A59E] whitespace-nowrap">
                {currentStepIndex + 1}/{totalSteps}
              </span>
            )}
          </div>
        </div>

        {totalSteps > 1 && onSeekStep && (
          <div className="space-y-1.5 pt-1">
            <div className="relative h-1.5 w-full rounded-full bg-[#21201D] overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-[#769656] transition-[width] duration-150 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={totalSteps - 1}
              step={1}
              value={currentStepIndex}
              onChange={(e) => onSeekStep(Number(e.target.value))}
              aria-label={`Trace timeline step ${currentStepIndex + 1} of ${totalSteps}`}
              className="w-full h-1.5 accent-[#769656] cursor-pointer block"
            />
          </div>
        )}
      </div>
    </div>
  );
};
