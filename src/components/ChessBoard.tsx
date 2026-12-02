import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  FILES,
  RANKS,
  SquareSafetyInfo,
  computeBoardHeatmap,
  formatSquare,
  getAttackedSquaresByQueen,
  getAttackingPairs,
  getConflictingKeys,
} from '../algorithms/chessUtils';
import { CellHighlight, QueenPos } from '../algorithms/types';
import { QueenPiece, QueenVisualState } from './QueenPiece';

interface ChessBoardProps {
  queens: QueenPos[];
  highlights?: CellHighlight[];
  selectedQueen?: QueenPos | null;
  onSquareClick?: (col: number, row: number) => void;
  onQueenSelect?: (queen: QueenPos | null) => void;
  onSquareHover?: (info: SquareSafetyInfo | null) => void;
  showAttackLines?: boolean;
  showSelectedAttacks?: boolean;
  showConflictHighlights?: boolean;
  showSafetyHeatmap?: boolean;
  interactive?: boolean;
  compact?: boolean;
  showDomainDots?: boolean;
  stepDurationMs?: number;
  label?: string;
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  queens,
  highlights = [],
  selectedQueen = null,
  onSquareClick,
  onQueenSelect,
  onSquareHover,
  showAttackLines = true,
  showSelectedAttacks = true,
  showConflictHighlights = true,
  showSafetyHeatmap = false,
  interactive = true,
  compact = false,
  showDomainDots = false,
  stepDurationMs = 200,
  label = 'Interactive 8 by 8 chessboard',
}) => {
  const [hoveredCell, setHoveredCell] = useState<{ col: number; row: number } | null>(null);

  const queenMap = useMemo(() => {
    const map = new Map<string, QueenPos>();
    for (const q of queens) {
      map.set(`${q.col},${q.row}`, q);
    }
    return map;
  }, [queens]);

  // Assign stable column-indexed keys so queens glide smoothly when moving within a column
  const keyedQueens = useMemo(() => {
    const colCounts = new Map<number, number>();
    const sorted = [...queens].sort((a, b) => a.col - b.col || a.row - b.row);
    return sorted.map((q) => {
      const idx = colCounts.get(q.col) ?? 0;
      colCounts.set(q.col, idx + 1);
      return {
        ...q,
        stableKey: `queen-c${q.col}-i${idx}`,
      };
    });
  }, [queens]);

  const highlightMap = useMemo(() => {
    const map = new Map<string, CellHighlight['type']>();
    const priority: Record<CellHighlight['type'], number> = {
      explored: 1,
      'domain-valid': 2,
      pruned: 3,
      attacked: 4,
      safe: 5,
      exploring: 6,
      conflict: 7,
    };
    for (const h of highlights) {
      const key = `${h.col},${h.row}`;
      const prev = map.get(key);
      if (!prev || priority[h.type] >= priority[prev]) {
        map.set(key, h.type);
      }
    }
    return map;
  }, [highlights]);

  const conflictingKeys = useMemo(() => getConflictingKeys(queens), [queens]);
  const attackingPairs = useMemo(() => getAttackingPairs(queens), [queens]);

  const selectedAttackedSquares = useMemo(() => {
    if (!showSelectedAttacks || !selectedQueen) return new Set<string>();
    return getAttackedSquaresByQueen(selectedQueen);
  }, [selectedQueen, showSelectedAttacks]);

  const heatmapMap = useMemo(() => {
    if (!showSafetyHeatmap) return null;
    return computeBoardHeatmap(queens);
  }, [showSafetyHeatmap, queens]);

  const hoveredSafetyInfo = useMemo(() => {
    if (!showSafetyHeatmap || !hoveredCell || !heatmapMap) return null;
    return heatmapMap.get(`${hoveredCell.col},${hoveredCell.row}`) ?? null;
  }, [showSafetyHeatmap, hoveredCell, heatmapMap]);

  const handleHoverSquare = (col: number, row: number) => {
    const next = { col, row };
    setHoveredCell(next);
    if (onSquareHover && heatmapMap) {
      onSquareHover(heatmapMap.get(`${col},${row}`) ?? null);
    }
  };

  const handleClearHover = () => {
    setHoveredCell(null);
    if (onSquareHover) {
      onSquareHover(null);
    }
  };

  // Top-to-bottom: rank 8 (row=7) down to rank 1 (row=0)
  const rowsTopToBottom = [7, 6, 5, 4, 3, 2, 1, 0];
  const colsLeftToRight = [0, 1, 2, 3, 4, 5, 6, 7];

  return (
    <div className="w-full select-none" role="region" aria-label={label}>
      {/* Flush borderless tournament board (#EEEED2 & #769656) */}
      <div
        className="relative w-full aspect-square overflow-hidden rounded-md shadow-[0_6px_24px_rgba(38,36,33,0.16)]"
        onMouseLeave={handleClearHover}
      >
        {/* 8x8 Square Grid */}
        <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
          {rowsTopToBottom.map((row) =>
            colsLeftToRight.map((col) => {
              const key = `${col},${row}`;
              const isDark = (col + row) % 2 === 0;
              const queen = queenMap.get(key);
              const hType = highlightMap.get(key);
              const isConflicting = showConflictHighlights && conflictingKeys.has(key);
              const isSelected =
                selectedQueen !== null &&
                selectedQueen.col === col &&
                selectedQueen.row === row;
              const isAttackedBySelected = selectedAttackedSquares.has(key);
              const safetyInfo = heatmapMap?.get(key) ?? null;
              const isHovered =
                showSafetyHeatmap &&
                hoveredCell !== null &&
                hoveredCell.col === col &&
                hoveredCell.row === row;
              const isAttackerOfHovered =
                hoveredSafetyInfo !== null &&
                !hoveredSafetyInfo.occupied &&
                hoveredSafetyInfo.attackers.some((a) => a.col === col && a.row === row);

              let overlayClass = '';
              if (hType === 'conflict' || (queen && isConflicting)) {
                overlayClass = 'bg-[#E1584F]/45 ring-2 ring-inset ring-[#CA4B43]';
              } else if (hType === 'exploring') {
                overlayClass = 'bg-[#F6F669]/55 ring-2 ring-inset ring-[#BACA2B]';
              } else if (hType === 'safe' && !queen) {
                overlayClass = 'bg-[#BACA2B]/40';
              } else if (hType === 'safe' && queen) {
                overlayClass = 'bg-[#BACA2B]/32';
              } else if (hType === 'explored') {
                overlayClass = 'bg-[#262421]/18';
              } else if (hType === 'pruned') {
                overlayClass = isDark ? 'bg-[#262421]/28' : 'bg-[#262421]/14';
              }

              // Safety Heatmap tint on unoccupied squares when queens are present
              let heatmapOverlayClass = '';
              if (showSafetyHeatmap && queens.length > 0 && !queen && safetyInfo && !hType) {
                if (safetyInfo.conflictCount === 0) {
                  heatmapOverlayClass = isHovered
                    ? 'bg-[#5D823D]/42 ring-2 ring-inset ring-[#98C36E]'
                    : 'bg-[#5D823D]/18';
                } else if (safetyInfo.conflictCount === 1) {
                  heatmapOverlayClass = isHovered
                    ? 'bg-[#C5A028]/48 ring-2 ring-inset ring-[#F5D58E]'
                    : 'bg-[#C5A028]/24';
                } else if (safetyInfo.conflictCount === 2) {
                  heatmapOverlayClass = isHovered
                    ? 'bg-[#CA4B43]/52 ring-2 ring-inset ring-[#F28B82]'
                    : 'bg-[#CA4B43]/30';
                } else {
                  heatmapOverlayClass = isHovered
                    ? 'bg-[#CA4B43]/64 ring-2 ring-inset ring-[#F28B82]'
                    : 'bg-[#CA4B43]/44';
                }
              } else if (isHovered && !queen) {
                heatmapOverlayClass = 'ring-2 ring-inset ring-[#98C36E] bg-[#5D823D]/20';
              }

              const coordColor = isDark ? 'text-[#EEEED2]' : 'text-[#769656]';

              const ariaSafety =
                showSafetyHeatmap && safetyInfo && !queen
                  ? safetyInfo.conflictCount === 0
                    ? ', safe square, 0 attackers'
                    : `, ${safetyInfo.conflictCount} attacker${safetyInfo.conflictCount === 1 ? '' : 's'}`
                  : '';

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!interactive}
                  onMouseEnter={() => {
                    if (showSafetyHeatmap) handleHoverSquare(col, row);
                  }}
                  onFocus={() => {
                    if (showSafetyHeatmap) handleHoverSquare(col, row);
                  }}
                  onBlur={() => {
                    if (showSafetyHeatmap && hoveredCell?.col === col && hoveredCell?.row === row) {
                      handleClearHover();
                    }
                  }}
                  onClick={() => {
                    if (!interactive) return;
                    if (onSquareClick) onSquareClick(col, row);
                    if (onQueenSelect) {
                      if (queen) {
                        if (isSelected) onQueenSelect(null);
                        else onQueenSelect(queen);
                      } else {
                        onQueenSelect(null);
                      }
                    }
                  }}
                  aria-label={`Square ${formatSquare(col, row)}${
                    queen ? ', contains queen' : ''
                  }${isConflicting ? ', in conflict' : ''}${ariaSafety}`}
                  data-board-square="true"
                  className={`relative flex items-center justify-center w-full h-full transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isDark ? 'bg-[#769656]' : 'bg-[#EEEED2]'
                  } ${
                    interactive
                      ? 'cursor-pointer hover:brightness-[0.95] active:scale-[0.97] focus-visible:z-20'
                      : 'cursor-default'
                  }`}
                >
                  {/* Algorithm / State Overlay */}
                  <span
                    className={`absolute inset-0 pointer-events-none transition-all duration-150 ease-out ${
                      overlayClass || 'opacity-0'
                    }`}
                  />

                  {/* Safety Heatmap Overlay */}
                  {heatmapOverlayClass && (
                    <span
                      className={`absolute inset-0 pointer-events-none transition-all duration-150 ease-out ${heatmapOverlayClass}`}
                    />
                  )}

                  {/* Highlight queens currently attacking the hovered square */}
                  {isAttackerOfHovered && (
                    <span
                      className="absolute inset-0 pointer-events-none ring-2 ring-inset ring-[#F5D58E] bg-[#C5A028]/25 transition-opacity duration-150"
                      aria-hidden="true"
                    />
                  )}

                  {/* Selected Queen Attack Highlight */}
                  {isAttackedBySelected && (
                    <span
                      className="absolute inset-0 pointer-events-none flex items-center justify-center bg-[#F6F669]/28 transition-opacity duration-200"
                      aria-hidden="true"
                    >
                      {!queen && (
                        <span className="w-[26%] h-[26%] rounded-full bg-[#262421]/22" />
                      )}
                    </span>
                  )}

                  {/* Selected Queen Highlight */}
                  {isSelected && (
                    <span
                      className="absolute inset-0 pointer-events-none bg-[#F6F669]/55 transition-opacity duration-200"
                      aria-hidden="true"
                    />
                  )}

                  {/* Inside-square Rank Coordinates (1-8 on A-file top-left) */}
                  {!compact && col === 0 && (
                    <span
                      className={`absolute top-0.5 left-1 text-[10px] sm:text-[11px] font-bold leading-none pointer-events-none ${coordColor}`}
                      aria-hidden="true"
                    >
                      {RANKS[row]}
                    </span>
                  )}

                  {/* Inside-square File Coordinates (A-H on Rank 1 bottom-right) */}
                  {!compact && row === 0 && (
                    <span
                      className={`absolute bottom-0.5 right-1 text-[10px] sm:text-[11px] font-bold leading-none pointer-events-none ${coordColor}`}
                      aria-hidden="true"
                    >
                      {FILES[col]}
                    </span>
                  )}

                  {/* Dual-coded Heatmap Conflict Count Badge on Empty Squares */}
                  {showSafetyHeatmap &&
                    queens.length > 0 &&
                    !queen &&
                    safetyInfo &&
                    !isAttackedBySelected &&
                    !hType && (
                      <span
                        className={`relative z-10 pointer-events-none tabular-nums leading-none transition-all duration-150 ${
                          isHovered ? 'text-xs sm:text-sm font-bold scale-110' : 'text-[10px] sm:text-[11px] font-semibold'
                        } ${
                          safetyInfo.conflictCount === 0
                            ? isDark
                              ? isHovered
                                ? 'text-[#F5F5F0]'
                                : 'text-[#EEEED2]/80'
                              : isHovered
                              ? 'text-[#243814]'
                              : 'text-[#3B5723]/75'
                            : safetyInfo.conflictCount === 1
                            ? isDark
                              ? 'text-[#FEF3C7]'
                              : 'text-[#6B4A06]'
                            : isDark
                            ? 'text-[#FEE2E2]'
                            : 'text-[#6F1612]'
                        }`}
                        aria-hidden="true"
                      >
                        {safetyInfo.conflictCount}
                      </span>
                    )}

                  {/* CSP Domain Indicators */}
                  {showDomainDots && !queen && hType === 'domain-valid' && (
                    <span
                      className={`w-[26%] h-[26%] rounded-full pointer-events-none transition-transform duration-200 ${
                        isDark ? 'bg-[#EEEED2]/75' : 'bg-[#5D823D]/70'
                      }`}
                      aria-hidden="true"
                    />
                  )}

                  {showDomainDots && !queen && hType === 'pruned' && (
                    <span
                      className={`text-xs font-mono font-semibold leading-none pointer-events-none transition-opacity duration-200 ${
                        isDark ? 'text-[#EEEED2]/45' : 'text-[#6B6963]/65'
                      }`}
                      aria-hidden="true"
                    >
                      ×
                    </span>
                  )}

                  {/* Backtracking Explored Marker */}
                  {!showDomainDots && !queen && hType === 'explored' && (
                    <span
                      className={`w-2 h-2 rounded-full pointer-events-none transition-opacity duration-200 ${
                        isDark ? 'bg-[#EEEED2]/45' : 'bg-[#262421]/30'
                      }`}
                      aria-hidden="true"
                    />
                  )}

                  {/* Conflict Marker on empty candidate square */}
                  {!queen && hType === 'conflict' && (
                    <span
                      className="text-sm font-mono font-bold text-[#7A1E19] pointer-events-none"
                      aria-hidden="true"
                    >
                      ×
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Attack Vectors & Hover Preview Rays SVG Overlay */}
        {(showAttackLines || (showSafetyHeatmap && hoveredSafetyInfo)) && (
          <svg
            viewBox="0 0 800 800"
            className="absolute inset-0 w-full h-full pointer-events-none z-10"
            aria-hidden="true"
          >
            {showAttackLines && (
              <AnimatePresence initial={false}>
                {attackingPairs.map(([a, b], idx) => {
                  const x1 = a.col * 100 + 50;
                  const y1 = (7 - a.row) * 100 + 50;
                  const x2 = b.col * 100 + 50;
                  const y2 = (7 - b.row) * 100 + 50;
                  const fadeDuration = stepDurationMs < 110 ? 0.1 : 0.18;
                  return (
                    <motion.line
                      key={`${a.col}-${a.row}-${b.col}-${b.row}-${idx}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 0.88 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: fadeDuration, ease: 'easeOut' }}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#CA4B43"
                      strokeWidth="4.5"
                      strokeDasharray="10 8"
                      strokeLinecap="round"
                    />
                  );
                })}
              </AnimatePresence>
            )}

            {/* Hover Preview Attack Rays */}
            {showSafetyHeatmap && hoveredSafetyInfo && !hoveredSafetyInfo.occupied && (
              <>
                {hoveredSafetyInfo.attackers.map((attacker) => {
                  const x1 = attacker.col * 100 + 50;
                  const y1 = (7 - attacker.row) * 100 + 50;
                  const x2 = hoveredSafetyInfo.col * 100 + 50;
                  const y2 = (7 - hoveredSafetyInfo.row) * 100 + 50;
                  const rayColor = hoveredSafetyInfo.conflictCount === 1 ? '#D99B1C' : '#E1584F';
                  return (
                    <line
                      key={`hover-ray-${attacker.col}-${attacker.row}`}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={rayColor}
                      strokeWidth="4"
                      strokeDasharray="7 6"
                      strokeLinecap="round"
                      opacity={0.92}
                    />
                  );
                })}
              </>
            )}
          </svg>
        )}

        {/* GPU-Composited Gliding Queen Layer */}
        <div className="absolute inset-0 pointer-events-none z-20" aria-hidden="true">
          <AnimatePresence initial={false}>
            {keyedQueens.map((q) => {
              const key = `${q.col},${q.row}`;
              const hType = highlightMap.get(key);
              const isConflicting = showConflictHighlights && conflictingKeys.has(key);
              const isSelected =
                selectedQueen !== null &&
                selectedQueen.col === q.col &&
                selectedQueen.row === q.row;

              let queenVisualState: QueenVisualState = 'default';
              if (isConflicting || hType === 'conflict') {
                queenVisualState = 'conflict';
              } else if (isSelected) {
                queenVisualState = 'selected';
              } else if (hType === 'exploring') {
                queenVisualState = 'exploring';
              } else if (
                hType === 'safe' ||
                (queens.length === 8 && conflictingKeys.size === 0)
              ) {
                queenVisualState = 'safe';
              }

              const isFast = stepDurationMs < 110;
              const moveSpring = isFast
                ? { type: 'spring' as const, stiffness: 460, damping: 32, mass: 0.5 }
                : { type: 'spring' as const, stiffness: 300, damping: 27, mass: 0.65 };
              const fadeDuration = isFast ? 0.1 : 0.18;

              return (
                <motion.div
                  key={q.stableKey}
                  initial={{
                    x: `${q.col * 100}%`,
                    y: `${(7 - q.row) * 100}%`,
                    scale: 0.62,
                    opacity: 0,
                  }}
                  animate={{
                    x: `${q.col * 100}%`,
                    y: `${(7 - q.row) * 100}%`,
                    scale: queenVisualState === 'exploring' ? 1.07 : 1,
                    opacity: 1,
                  }}
                  exit={{
                    scale: 0.62,
                    opacity: 0,
                    transition: { duration: fadeDuration, ease: [0.22, 1, 0.36, 1] },
                  }}
                  transition={{
                    x: moveSpring,
                    y: moveSpring,
                    scale: { type: 'spring', stiffness: 400, damping: 26 },
                    opacity: { duration: fadeDuration },
                  }}
                  className="absolute top-0 left-0 w-[12.5%] h-[12.5%] flex items-center justify-center will-change-transform"
                >
                  <QueenPiece state={queenVisualState} sizeClass="w-[82%] h-[82%]" />
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
