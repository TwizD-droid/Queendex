import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { useTheme } from '../context/ThemeContext';
import { QueenPiece, QueenVisualState } from './QueenPiece';

interface ChessBoardProps {
  queens: QueenPos[];
  highlights?: CellHighlight[];
  selectedQueen?: QueenPos | null;
  onSquareClick?: (col: number, row: number) => void;
  onQueenSelect?: (queen: QueenPos | null) => void;
  onQueenMove?: (from: QueenPos, to: QueenPos) => void;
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

interface GlideAnimation {
  id: number;
  stableKey: string;
  destKey: string;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
  started: boolean;
  state: QueenVisualState;
}

interface DragState {
  stableKey: string;
  from: QueenPos;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  active: boolean;
}

const WOOD_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const WOOD_GLIDE_MS = 220;

export const ChessBoard: React.FC<ChessBoardProps> = ({
  queens,
  highlights = [],
  selectedQueen = null,
  onSquareClick,
  onQueenSelect,
  onQueenMove,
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
  const { isWood } = useTheme();
  const [hoveredCell, setHoveredCell] = useState<{ col: number; row: number } | null>(null);
  const [glides, setGlides] = useState<GlideAnimation[]>([]);
  const [popInKeys, setPopInKeys] = useState<Set<string>>(new Set());
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const prevPositionsRef = useRef<Map<string, QueenPos>>(new Map());
  const glideIdRef = useRef(0);
  const glideTimersRef = useRef<number[]>([]);
  const suppressClickRef = useRef(false);
  const dragStateRef = useRef<DragState | null>(null);
  const onQueenMoveRef = useRef(onQueenMove);
  onQueenMoveRef.current = onQueenMove;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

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

  const getQueenVisualState = useCallback(
    (q: QueenPos): QueenVisualState => {
      const key = `${q.col},${q.row}`;
      const hType = highlightMap.get(key);
      const isConflicting = showConflictHighlights && conflictingKeys.has(key);
      const isSelected =
        selectedQueen !== null &&
        selectedQueen.col === q.col &&
        selectedQueen.row === q.row;

      if (isConflicting || hType === 'conflict') {
        return 'conflict';
      }
      if (isSelected) {
        return 'selected';
      }
      if (hType === 'exploring') {
        return 'exploring';
      }
      if (hType === 'safe' || (queens.length === 8 && conflictingKeys.size === 0)) {
        return 'safe';
      }
      return 'default';
    },
    [conflictingKeys, highlightMap, queens.length, selectedQueen, showConflictHighlights]
  );

  // Detect queen moves & placements in Classic Wood theme and trigger double-rAF glides / pop-ins
  useEffect(() => {
    const prev = prevPositionsRef.current;
    const nextMap = new Map<string, QueenPos>();
    for (const q of keyedQueens) {
      nextMap.set(q.stableKey, { col: q.col, row: q.row });
    }

    if (!isWood || reducedMotion) {
      prevPositionsRef.current = nextMap;
      if (glides.length > 0) setGlides([]);
      if (popInKeys.size > 0) setPopInKeys(new Set());
      return;
    }

    const newGlides: GlideAnimation[] = [];
    const newPopIns: string[] = [];

    for (const q of keyedQueens) {
      const oldPos = prev.get(q.stableKey);
      const destKey = `${q.col},${q.row}`;
      if (!oldPos) {
        newPopIns.push(q.stableKey);
      } else if (oldPos.col !== q.col || oldPos.row !== q.row) {
        // Skip glide if this queen was just dragged by the user
        const wasDragged =
          dragStateRef.current &&
          dragStateRef.current.from.col === oldPos.col &&
          dragStateRef.current.from.row === oldPos.row;
        if (!wasDragged) {
          newGlides.push({
            id: ++glideIdRef.current,
            stableKey: q.stableKey,
            destKey,
            fromCol: oldPos.col,
            fromRow: oldPos.row,
            toCol: q.col,
            toRow: q.row,
            started: false,
            state: getQueenVisualState(q),
          });
        }
      }
    }

    prevPositionsRef.current = nextMap;

    if (newPopIns.length > 0) {
      setPopInKeys((curr) => {
        const merged = new Set(curr);
        for (const k of newPopIns) merged.add(k);
        return merged;
      });
      const t = window.setTimeout(() => {
        setPopInKeys((curr) => {
          const updated = new Set(curr);
          for (const k of newPopIns) updated.delete(k);
          return updated;
        });
      }, WOOD_GLIDE_MS + 40);
      glideTimersRef.current.push(t);
    }

    if (newGlides.length > 0) {
      const ids = new Set(newGlides.map((g) => g.id));
      setGlides((curr) => [...curr, ...newGlides]);

      // Trigger GPU transform transition inside a double requestAnimationFrame
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setGlides((curr) =>
            curr.map((g) => (ids.has(g.id) ? { ...g, started: true } : g))
          );
        });
      });

      const cleanupTimer = window.setTimeout(() => {
        setGlides((curr) => curr.filter((g) => !ids.has(g.id)));
      }, WOOD_GLIDE_MS + 50);
      glideTimersRef.current.push(cleanupTimer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyedQueens, isWood, reducedMotion]);

  // Clear timers & body drag class on unmount
  useEffect(() => {
    return () => {
      for (const t of glideTimersRef.current) window.clearTimeout(t);
      document.body.classList.remove('is-dragging-piece');
    };
  }, []);

  // Global pointer tracking for smooth drag-and-drop with persistent grabbing cursor
  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const curr = dragStateRef.current;
      if (!curr) return;
      const dist = Math.hypot(e.clientX - curr.startX, e.clientY - curr.startY);
      const becameActive = curr.active || dist > 5;
      if (becameActive && !curr.active) {
        document.body.classList.add('is-dragging-piece');
      }
      const next: DragState = {
        ...curr,
        currentX: e.clientX,
        currentY: e.clientY,
        active: becameActive,
      };
      dragStateRef.current = next;
      setDragState(next);
    };

    const handlePointerUp = (e: PointerEvent) => {
      const curr = dragStateRef.current;
      document.body.classList.remove('is-dragging-piece');
      dragStateRef.current = null;
      setDragState(null);

      if (!curr || !curr.active) return;

      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);

      const boardEl = boardRef.current;
      if (!boardEl || !onQueenMoveRef.current) return;
      const rect = boardEl.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;
      if (relX < 0 || relY < 0 || relX > rect.width || relY > rect.height) return;

      const dropCol = Math.max(0, Math.min(7, Math.floor((relX / rect.width) * 8)));
      const dropRowTop = Math.max(0, Math.min(7, Math.floor((relY / rect.height) * 8)));
      const dropRow = 7 - dropRowTop;

      if (dropCol !== curr.from.col || dropRow !== curr.from.row) {
        onQueenMoveRef.current(curr.from, { col: dropCol, row: dropRow });
      }
    };

    const handlePointerCancel = () => {
      document.body.classList.remove('is-dragging-piece');
      dragStateRef.current = null;
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, [Boolean(dragState)]);

  const hiddenDestKeys = useMemo(() => {
    const s = new Set<string>();
    for (const g of glides) {
      s.add(g.destKey);
    }
    return s;
  }, [glides]);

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

  const handleSquarePointerDown = (
    e: React.PointerEvent,
    queen: QueenPos | undefined,
    col: number,
    row: number
  ) => {
    if (!interactive || !queen || !onQueenMove || e.button !== 0) return;
    const stableKey =
      keyedQueens.find((kq) => kq.col === col && kq.row === row)?.stableKey ??
      `drag-${col}-${row}`;
    const ds: DragState = {
      stableKey,
      from: { col, row },
      startX: e.clientX,
      startY: e.clientY,
      currentX: e.clientX,
      currentY: e.clientY,
      active: false,
    };
    dragStateRef.current = ds;
    setDragState(ds);
  };

  // Compute drag overlay coordinates relative to board box
  const dragOverlayPos = useMemo(() => {
    if (!dragState || !dragState.active || !boardRef.current) return null;
    const rect = boardRef.current.getBoundingClientRect();
    const sqW = rect.width / 8;
    const sqH = rect.height / 8;
    return {
      left: dragState.currentX - rect.left - sqW / 2,
      top: dragState.currentY - rect.top - sqH / 2,
    };
  }, [dragState]);

  // Top-to-bottom: rank 8 (row=7) down to rank 1 (row=0)
  const rowsTopToBottom = [7, 6, 5, 4, 3, 2, 1, 0];
  const colsLeftToRight = [0, 1, 2, 3, 4, 5, 6, 7];

  return (
    <div className="w-full select-none" role="region" aria-label={label}>
      {/* Flush borderless board (#EEEED2 & #769656 default, or /assets/board_wood.png in Classic Wood) */}
      <div
        ref={boardRef}
        className={`relative w-full aspect-square overflow-hidden rounded-md ${
          isWood
            ? 'shadow-[0_10px_30px_rgba(0,0,0,0.45)]'
            : 'shadow-[0_6px_24px_rgba(38,36,33,0.16)]'
        }`}
        style={
          isWood
            ? {
                backgroundImage: "url('/assets/board_wood.png')",
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
                containerType: 'inline-size',
              }
            : undefined
        }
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
                overlayClass = isWood
                  ? 'bg-[#d8bb8a]/40 ring-2 ring-inset ring-[#d8bb8a]'
                  : 'bg-[#F6F669]/55 ring-2 ring-inset ring-[#BACA2B]';
              } else if (hType === 'safe' && !queen) {
                overlayClass = isWood ? 'bg-[#d8bb8a]/28' : 'bg-[#BACA2B]/40';
              } else if (hType === 'safe' && queen) {
                overlayClass = isWood ? 'bg-[#d8bb8a]/22' : 'bg-[#BACA2B]/32';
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
                    ? isWood
                      ? 'bg-[#5D823D]/42 ring-2 ring-inset ring-[#d8bb8a]'
                      : 'bg-[#5D823D]/42 ring-2 ring-inset ring-[#98C36E]'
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
                heatmapOverlayClass = isWood
                  ? 'ring-2 ring-inset ring-[#d8bb8a] bg-[#d8bb8a]/20'
                  : 'ring-2 ring-inset ring-[#98C36E] bg-[#5D823D]/20';
              }

              const coordColor = isWood
                ? isDark
                  ? 'text-[#d2b483]'
                  : 'text-[#7e5834]'
                : isDark
                ? 'text-[#EEEED2]'
                : 'text-[#769656]';

              const ariaSafety =
                showSafetyHeatmap && safetyInfo && !queen
                  ? safetyInfo.conflictCount === 0
                    ? ', safe square, 0 attackers'
                    : `, ${safetyInfo.conflictCount} attacker${safetyInfo.conflictCount === 1 ? '' : 's'}`
                  : '';

              const squareCursor = !interactive
                ? 'cursor-default'
                : queen
                ? dragState?.active
                  ? 'cursor-grabbing'
                  : 'cursor-grab active:cursor-grabbing'
                : 'cursor-pointer';

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!interactive}
                  onPointerDown={(e) => handleSquarePointerDown(e, queen, col, row)}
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
                    if (!interactive || suppressClickRef.current) return;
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
                    isWood ? 'bg-transparent' : isDark ? 'bg-[#769656]' : 'bg-[#EEEED2]'
                  } ${squareCursor} ${
                    interactive
                      ? 'hover:brightness-[0.96] focus-visible:z-20'
                      : ''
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

                  {/* Selected Queen Attack Indicator (centered dot on empty square, ring on occupied) */}
                  {isAttackedBySelected && !queen && (
                    <span
                      className="absolute inset-0 pointer-events-none flex items-center justify-center transition-opacity duration-200"
                      aria-hidden="true"
                    >
                      <span
                        className={`rounded-full ${isWood ? 'w-[30%] h-[30%]' : 'w-[26%] h-[26%] bg-[#262421]/25'}`}
                        style={isWood ? { backgroundColor: 'rgba(18, 12, 8, 0.34)' } : undefined}
                      />
                    </span>
                  )}

                  {isAttackedBySelected && queen && isWood && (
                    <span
                      className="absolute inset-0 pointer-events-none flex items-center justify-center"
                      aria-hidden="true"
                    >
                      <span
                        className="w-[88%] h-[88%] rounded-full"
                        style={{
                          boxShadow: 'inset 0 0 0 6px rgba(18, 12, 8, 0.38)',
                        }}
                      />
                    </span>
                  )}

                  {/* Inside-square Rank Coordinates (8-1 on A-file top-left) */}
                  {!compact && col === 0 && (
                    <span
                      className={`absolute top-[4%] left-[6%] leading-none pointer-events-none ${
                        isWood
                          ? 'wood-coord-text font-semibold'
                          : 'text-[10px] sm:text-[11px] font-bold top-0.5 left-1'
                      } ${coordColor}`}
                      aria-hidden="true"
                    >
                      {RANKS[row]}
                    </span>
                  )}

                  {/* Inside-square File Coordinates (a-h on Rank 1 bottom-right) */}
                  {!compact && row === 0 && (
                    <span
                      className={`absolute bottom-[4%] right-[6%] leading-none pointer-events-none ${
                        isWood
                          ? 'wood-coord-text font-semibold'
                          : 'text-[10px] sm:text-[11px] font-bold bottom-0.5 right-1'
                      } ${coordColor}`}
                      aria-hidden="true"
                    >
                      {isWood ? FILES[col].toLowerCase() : FILES[col]}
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
                                : isWood
                                ? 'text-[#ece8e1]/85'
                                : 'text-[#EEEED2]/80'
                              : isHovered
                              ? 'text-[#243814]'
                              : isWood
                              ? 'text-[#3b2e1a]/80'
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
                      className={`rounded-full pointer-events-none transition-transform duration-200 ${
                        isWood
                          ? 'w-[30%] h-[30%]'
                          : `w-[26%] h-[26%] ${isDark ? 'bg-[#EEEED2]/75' : 'bg-[#5D823D]/70'}`
                      }`}
                      style={isWood ? { backgroundColor: 'rgba(18, 12, 8, 0.34)' } : undefined}
                      aria-hidden="true"
                    />
                  )}

                  {showDomainDots && !queen && hType === 'pruned' && (
                    <span
                      className={`text-xs font-mono font-semibold leading-none pointer-events-none transition-opacity duration-200 ${
                        isDark
                          ? isWood
                            ? 'text-[#ece8e1]/55'
                            : 'text-[#EEEED2]/45'
                          : isWood
                          ? 'text-[#5b3f25]/70'
                          : 'text-[#6B6963]/65'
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

        {/* Piece Layer */}
        <div className="absolute inset-0 pointer-events-none z-20" aria-hidden="true">
          {isWood ? (
            <>
              {/* Static wood pieces (hidden while destination glide or active drag covers them) */}
              {keyedQueens.map((q) => {
                const destKey = `${q.col},${q.row}`;
                const isDraggedOrigin =
                  dragState?.active &&
                  dragState.from.col === q.col &&
                  dragState.from.row === q.row;
                const isHidden = hiddenDestKeys.has(destKey) || isDraggedOrigin;
                const shouldPopIn = popInKeys.has(q.stableKey) && !reducedMotion;
                const queenVisualState = getQueenVisualState(q);

                return (
                  <div
                    key={q.stableKey}
                    className={`absolute top-0 left-0 w-[12.5%] h-[12.5%] flex items-center justify-center ${
                      isHidden ? 'opacity-0' : ''
                    } ${shouldPopIn && !isHidden ? 'wood-queen-pop-in' : ''}`}
                    style={{
                      transform: `translate3d(${q.col * 100}%, ${(7 - q.row) * 100}%, 0)`,
                    }}
                  >
                    <QueenPiece state={queenVisualState} sizeClass="w-[88%] h-[88%]" />
                  </div>
                );
              })}

              {/* Double-rAF Gliding Overlay Pieces */}
              {glides.map((g) => {
                const col = g.started ? g.toCol : g.fromCol;
                const row = g.started ? g.toRow : g.fromRow;
                return (
                  <div
                    key={`glide-${g.id}`}
                    className="absolute top-0 left-0 w-[12.5%] h-[12.5%] flex items-center justify-center will-change-transform"
                    style={{
                      transform: `translate3d(${col * 100}%, ${(7 - row) * 100}%, 0)`,
                      transition: `transform ${WOOD_GLIDE_MS}ms ${WOOD_EASE}`,
                    }}
                  >
                    <QueenPiece state={g.state} sizeClass="w-[88%] h-[88%]" />
                  </div>
                );
              })}
            </>
          ) : (
            <AnimatePresence initial={false}>
              {keyedQueens.map((q) => {
                const isDraggedOrigin =
                  dragState?.active &&
                  dragState.from.col === q.col &&
                  dragState.from.row === q.row;
                const queenVisualState = getQueenVisualState(q);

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
                      opacity: isDraggedOrigin ? 0 : 1,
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
                    <QueenPiece state={queenVisualState} sizeClass="w-[88%] h-[88%]" />
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}

          {/* Active Drag Piece Overlay (elevated drop shadow) */}
          {dragState?.active && dragOverlayPos && (
            <div
              className="absolute w-[12.5%] h-[12.5%] flex items-center justify-center z-30 pointer-events-none"
              style={{
                left: 0,
                top: 0,
                transform: `translate3d(${dragOverlayPos.left}px, ${dragOverlayPos.top}px, 0) scale(1.06)`,
              }}
            >
              <QueenPiece
                state="selected"
                dragging={true}
                sizeClass={isWood ? 'w-[88%] h-[88%]' : 'w-[88%] h-[88%]'}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
