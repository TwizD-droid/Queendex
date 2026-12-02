import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Crosshair,
  GitBranch,
  Layers,
  RotateCcw,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatSquare } from '../algorithms/chessUtils';
import { AlgorithmId, SearchTreeNode, SolverResult } from '../algorithms/types';

interface SearchTreeVisualizerProps {
  algorithm: AlgorithmId;
  trace: SolverResult | null;
  currentStepIndex: number;
  onSelectStep: (stepIdx: number) => void;
}

type NodeVisualStatus =
  | 'exploring'
  | 'active'
  | 'solved'
  | 'backtracked'
  | 'pruned'
  | 'conflict'
  | 'upcoming';

interface LayoutNode {
  node: SearchTreeNode;
  x: number;
  y: number;
  visualStatus: NodeVisualStatus;
}

const NODE_W = 68;
const NODE_H = 42;
const COL_GAP = 82;
const ROW_GAP = 74;
const PAD_X = 36;
const PAD_Y = 28;

export const SearchTreeVisualizer: React.FC<SearchTreeVisualizerProps> = ({
  algorithm,
  trace,
  currentStepIndex,
  onSelectStep,
}) => {
  const [scope, setScope] = useState<'branch' | 'window'>('branch');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 24, y: 12 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const treeViewportRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    panX: 0,
    panY: 0,
    moved: false,
  });

  const searchTree = trace?.searchTree ?? [];
  const currentStep = trace?.steps[currentStepIndex] ?? null;
  const activeNodeId = currentStep?.activeNodeId ?? null;
  const callStack = currentStep?.callStack ?? [];

  const stackNodeIds = useMemo(
    () => new Set(callStack.map((frame) => frame.nodeId)),
    [callStack]
  );

  // Build parent-child lookup
  const { nodeById, childrenByParent } = useMemo(() => {
    const byId = new Map<string, SearchTreeNode>();
    const children = new Map<string | null, SearchTreeNode[]>();
    for (const node of searchTree) {
      byId.set(node.id, node);
      const list = children.get(node.parentId) ?? [];
      list.push(node);
      children.set(node.parentId, list);
    }
    return { nodeById: byId, childrenByParent: children };
  }, [searchTree]);

  // Determine which nodes are visible so even 1,800+ Backtracking nodes stay crisp and readable
  const visibleNodes = useMemo(() => {
    if (searchTree.length === 0) return [];

    // For CSP with small trees in Expanded Window mode, show entire tree (including upcoming branches)
    const showAllFuture = algorithm === 'csp' && scope === 'window' && searchTree.length <= 160;
    const discovered = showAllFuture
      ? searchTree
      : searchTree.filter((n) => n.firstStepIndex <= currentStepIndex);

    if (discovered.length === 0) return [];

    const selectedIds = new Set<string>();
    const includeWithAncestors = (nodeId: string | null) => {
      let curr: string | null = nodeId;
      while (curr) {
        if (selectedIds.has(curr)) break;
        selectedIds.add(curr);
        const n = nodeById.get(curr);
        curr = n ? n.parentId : null;
      }
    };

    // Always include active call stack & active node
    for (const frame of callStack) {
      includeWithAncestors(frame.nodeId);
    }
    if (activeNodeId) {
      includeWithAncestors(activeNodeId);
    }

    if (scope === 'branch') {
      // Include direct children (explored siblings) of nodes on the active call stack
      for (const frame of callStack) {
        const kids = childrenByParent.get(frame.nodeId) ?? [];
        for (const kid of kids) {
          if (kid.firstStepIndex <= currentStepIndex) {
            selectedIds.add(kid.id);
          }
        }
      }
      // Also include the most recent 12 discovered nodes for immediate local context
      const recent = discovered.slice(-12);
      for (const r of recent) {
        includeWithAncestors(r.id);
      }
    } else {
      // Expanded window: up to 90 most recent discovered nodes + full ancestors (or full CSP tree)
      const slice = showAllFuture ? discovered : discovered.slice(-90);
      for (const item of slice) {
        includeWithAncestors(item.id);
      }
    }

    return searchTree.filter((n) => selectedIds.has(n.id));
  }, [
    searchTree,
    algorithm,
    scope,
    currentStepIndex,
    callStack,
    activeNodeId,
    nodeById,
    childrenByParent,
  ]);

  // Compute temporally accurate visual status & overlap-free Reingold-style coordinates
  const { layoutNodes, layoutMap, svgWidth, svgHeight } = useMemo(() => {
    if (visibleNodes.length === 0) {
      return {
        layoutNodes: [] as LayoutNode[],
        layoutMap: new Map<string, LayoutNode>(),
        svgWidth: 520,
        svgHeight: 240,
      };
    }

    const visibleSet = new Set(visibleNodes.map((n) => n.id));
    const visChildren = new Map<string, SearchTreeNode[]>();
    let root: SearchTreeNode | null = null;

    for (const n of visibleNodes) {
      if (n.parentId === null || !visibleSet.has(n.parentId)) {
        if (!root) root = n;
      } else {
        const list = visChildren.get(n.parentId) ?? [];
        list.push(n);
        visChildren.set(n.parentId, list);
      }
    }

    if (!root) root = visibleNodes[0];

    let leafCursor = 0;
    let maxDepth = 0;
    const xPos = new Map<string, number>();

    const assignX = (node: SearchTreeNode) => {
      if (node.depth > maxDepth) maxDepth = node.depth;
      const kids = visChildren.get(node.id) ?? [];
      if (kids.length === 0) {
        xPos.set(node.id, PAD_X + leafCursor * COL_GAP + NODE_W / 2);
        leafCursor++;
        return;
      }
      for (const k of kids) assignX(k);
      const firstX = xPos.get(kids[0].id) ?? PAD_X;
      const lastX = xPos.get(kids[kids.length - 1].id) ?? PAD_X;
      xPos.set(node.id, (firstX + lastX) / 2);
    };

    assignX(root);

    const resolveStatus = (node: SearchTreeNode): NodeVisualStatus => {
      if (node.firstStepIndex > currentStepIndex) {
        return 'upcoming';
      }
      if (node.id === activeNodeId) {
        if (currentStep?.status === 'solved') return 'solved';
        if (currentStep?.status === 'backtracking') {
          return node.outcome === 'pruned' ? 'pruned' : 'backtracked';
        }
        if (node.outcome === 'conflict' && currentStepIndex >= node.lastStepIndex) {
          return 'conflict';
        }
        return 'exploring';
      }
      if (stackNodeIds.has(node.id)) {
        return currentStep?.status === 'solved' ? 'solved' : 'active';
      }
      if (currentStepIndex >= node.lastStepIndex) {
        if (node.outcome === 'solved' && currentStep?.status === 'solved') return 'solved';
        if (node.outcome === 'conflict') return 'conflict';
        if (node.outcome === 'pruned') return 'pruned';
        if (node.outcome === 'backtracked') return 'backtracked';
      }
      return 'backtracked';
    };

    const nodesOut: LayoutNode[] = [];
    const mapOut = new Map<string, LayoutNode>();

    for (const node of visibleNodes) {
      const x = xPos.get(node.id) ?? PAD_X + NODE_W / 2;
      const y = PAD_Y + node.depth * ROW_GAP + NODE_H / 2;
      const item: LayoutNode = {
        node,
        x,
        y,
        visualStatus: resolveStatus(node),
      };
      nodesOut.push(item);
      mapOut.set(node.id, item);
    }

    const totalWidth = Math.max(520, leafCursor * COL_GAP + PAD_X * 2);
    const totalHeight = Math.max(230, (maxDepth + 1) * ROW_GAP + PAD_Y * 2);

    return {
      layoutNodes: nodesOut,
      layoutMap: mapOut,
      svgWidth: totalWidth,
      svgHeight: totalHeight,
    };
  }, [visibleNodes, currentStepIndex, activeNodeId, currentStep?.status, stackNodeIds]);

  const clampPan = (nx: number, ny: number, currentZoom = zoom) => {
    const container = treeViewportRef.current;
    const vw = container?.clientWidth ?? 640;
    const vh = container?.clientHeight ?? 380;
    const tw = svgWidth * currentZoom;
    const th = svgHeight * currentZoom;
    const minX = Math.min(-80, vw - tw - 120);
    const maxX = Math.max(120, vw - 120);
    const minY = Math.min(-60, vh - th - 100);
    const maxY = Math.max(100, vh - 100);
    return {
      x: Math.min(maxX, Math.max(minX, nx)),
      y: Math.min(maxY, Math.max(minY, ny)),
    };
  };

  const centerOnActive = () => {
    const container = treeViewportRef.current;
    if (!container || !activeNodeId) return;
    const target = layoutMap.get(activeNodeId);
    if (!target) return;
    const vw = container.clientWidth;
    const vh = container.clientHeight;
    setPan({
      x: vw / 2 - target.x * zoom,
      y: vh / 2 - target.y * zoom,
    });
  };

  useEffect(() => {
    centerOnActive();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNodeId, currentStepIndex, zoom, scope]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const state = dragStateRef.current;
      if (!state.active) return;

      const dx = e.clientX - state.startX;
      const dy = e.clientY - state.startY;
      if (!state.moved && Math.hypot(dx, dy) > 4) {
        state.moved = true;
        setIsDragging(true);
      }

      if (state.moved) {
        setPan(clampPan(state.panX + dx, state.panY + dy));
      }
    };

    const handlePointerUp = () => {
      const state = dragStateRef.current;
      if (!state.active) return;
      state.active = false;
      setIsDragging(false);
      if (state.moved) {
        window.setTimeout(() => {
          dragStateRef.current.moved = false;
        }, 0);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svgWidth, svgHeight, zoom]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
  };

  if (algorithm === 'local-search' || !trace || searchTree.length === 0) {
    return null;
  }

  const discoveredCount = searchTree.filter((n) => n.firstStepIndex <= currentStepIndex).length;
  const currentDepth = callStack.length > 0 ? callStack[callStack.length - 1].depth : 0;

  return (
    <div className="rounded-xl border border-[#45433E] bg-[#302E2B] p-5 sm:p-6 space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#45433E] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[#98C36E] shrink-0" />
            <h3 className="font-editorial text-lg sm:text-xl font-semibold text-[#F5F5F0]">
              Interactive Search Tree &amp; Recursion Call Stack
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#A8A59E] tabular-nums">
            <span>Depth {currentDepth}</span>
            <span aria-hidden="true">·</span>
            <span>
              {discoveredCount} of {searchTree.length} nodes explored
            </span>
            <span aria-hidden="true">·</span>
            <span>Drag tree to pan · Click any node or stack frame to jump</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1 p-1 rounded-md bg-[#21201D] border border-[#45433E]"
            role="group"
            aria-label="Search tree scope"
          >
            <button
              type="button"
              onClick={() => setScope('branch')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                scope === 'branch'
                  ? 'bg-[#5D823D] text-[#F5F5F0]'
                  : 'text-[#A8A59E] hover:text-[#F5F5F0]'
              }`}
            >
              Active Branch
            </button>
            <button
              type="button"
              onClick={() => setScope('window')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                scope === 'window'
                  ? 'bg-[#5D823D] text-[#F5F5F0]'
                  : 'text-[#A8A59E] hover:text-[#F5F5F0]'
              }`}
            >
              {algorithm === 'csp' && searchTree.length <= 160
                ? 'Complete CSP Tree'
                : 'Expanded Window'}
            </button>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-md bg-[#21201D] border border-[#45433E]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out search tree"
              title="Zoom Out"
              className="p-1.5 rounded text-[#A8A59E] hover:text-[#F5F5F0] hover:bg-[#302E2B] cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-[11px] font-medium text-[#F5F5F0] tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in search tree"
              title="Zoom In"
              className="p-1.5 rounded text-[#A8A59E] hover:text-[#F5F5F0] hover:bg-[#302E2B] cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => centerOnActive()}
              aria-label="Center on active node"
              title="Center Active Node"
              className="p-1.5 rounded text-[#A8A59E] hover:text-[#98C36E] hover:bg-[#302E2B] cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Dual-Zone Stage: Call Stack (Left) + Interactive Search Tree (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Call Stack Panel */}
        <div className="lg:col-span-4 rounded-lg bg-[#262522] border border-[#45433E] p-4 flex flex-col justify-between space-y-3">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F5F5F0]">
                <Layers className="w-3.5 h-3.5 text-[#98C36E]" />
                <span>Recursion Call Stack</span>
              </div>
              <span className="text-[11px] text-[#A8A59E] tabular-nums">
                {callStack.length} {callStack.length === 1 ? 'frame' : 'frames'}
              </span>
            </div>

            <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
              {callStack.map((frame, idx) => {
                const isTop = idx === callStack.length - 1;
                const isSolved = currentStep?.status === 'solved' && isTop;
                const isBacktrack = currentStep?.status === 'backtracking' && isTop;
                const isConflict =
                  isTop &&
                  !isBacktrack &&
                  !isSolved &&
                  nodeById.get(frame.nodeId)?.outcome === 'conflict' &&
                  currentStepIndex >= (nodeById.get(frame.nodeId)?.lastStepIndex ?? 0);

                return (
                  <button
                    key={`${frame.nodeId}-${idx}`}
                    type="button"
                    onClick={() => onSelectStep(frame.stepIndex)}
                    className={`w-full text-left px-3 py-2 rounded-md border flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                      isSolved
                        ? 'border-[#5D823D] bg-[#5D823D]/20 text-[#C5E3A5]'
                        : isBacktrack || isConflict
                        ? 'border-[#CA4B43]/70 bg-[#CA4B43]/15 text-[#F28B82]'
                        : isTop
                        ? 'border-[#C5A028] bg-[#C5A028]/15 text-[#F5D58E]'
                        : 'border-[#45433E] bg-[#302E2B] text-[#F5F5F0] hover:border-[#769656]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[11px] text-[#A8A59E] tabular-nums shrink-0">
                        D{frame.depth}
                      </span>
                      <span className="font-medium truncate">{frame.label}</span>
                    </div>

                    <span className="text-[11px] tabular-nums shrink-0 opacity-90">
                      {isSolved
                        ? 'Solved'
                        : isBacktrack
                        ? 'Unwind'
                        : isConflict
                        ? 'Conflict'
                        : frame.domainCount !== undefined && frame.depth > 0
                        ? `|D|=${frame.domainCount}`
                        : isTop
                        ? 'Current'
                        : `Step ${frame.stepIndex + 1}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-[#45433E] text-[11px] text-[#A8A59E] leading-relaxed">
            {currentStep?.status === 'backtracking'
              ? 'Dead end reached — popping top frame and restoring parent state.'
              : currentStep?.status === 'solved'
              ? 'Goal depth reached — full call stack forms a valid 8-queen placement.'
              : 'Each active frame holds a tentative queen placement waiting on deeper columns.'}
          </div>
        </div>

        {/* Interactive Node-Link Search Tree Canvas */}
        <div className="lg:col-span-8 rounded-lg bg-[#21201D] border border-[#45433E] flex flex-col overflow-hidden">
          <div
            ref={treeViewportRef}
            onPointerDown={handleCanvasPointerDown}
            className={`relative w-full h-[380px] overflow-hidden select-none touch-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            role="region"
            aria-label="Interactive draggable search tree diagram"
          >
            <div
              className={`relative origin-top-left ${
                isDragging ? '' : 'transition-transform duration-200 ease-out'
              }`}
              style={{
                width: `${svgWidth}px`,
                height: `${svgHeight}px`,
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              }}
            >
                {/* SVG Edges */}
                <svg
                  width={svgWidth}
                  height={svgHeight}
                  className="absolute inset-0 pointer-events-none"
                  aria-hidden="true"
                >
                  {layoutNodes.map((item) => {
                    if (!item.node.parentId) return null;
                    const parent = layoutMap.get(item.node.parentId);
                    if (!parent) return null;

                    const x1 = parent.x;
                    const y1 = parent.y + NODE_H / 2;
                    const x2 = item.x;
                    const y2 = item.y - NODE_H / 2;
                    const midY = (y1 + y2) / 2;

                    const isOnStack =
                      item.visualStatus === 'active' ||
                      item.visualStatus === 'exploring' ||
                      item.visualStatus === 'solved';
                    const isFail =
                      item.visualStatus === 'conflict' || item.visualStatus === 'pruned';

                    const stroke =
                      item.visualStatus === 'solved'
                        ? '#98C36E'
                        : item.visualStatus === 'exploring'
                        ? '#C5A028'
                        : isOnStack
                        ? '#769656'
                        : isFail
                        ? '#CA4B43'
                        : '#57544E';

                    return (
                      <path
                        key={`edge-${parent.node.id}-${item.node.id}`}
                        d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={isOnStack ? 2.4 : 1.5}
                        strokeDasharray={
                          item.visualStatus === 'upcoming'
                            ? '4 4'
                            : item.visualStatus === 'backtracked'
                            ? '5 3'
                            : undefined
                        }
                        opacity={item.visualStatus === 'upcoming' ? 0.35 : isOnStack ? 0.95 : 0.65}
                      />
                    );
                  })}
                </svg>

                {/* Interactive Tree Nodes */}
                {layoutNodes.map(({ node, x, y, visualStatus }) => {
                  const isCurrent = node.id === activeNodeId;
                  let nodeClass =
                    'bg-[#302E2B] border-[#57544E] text-[#D6D4CC] hover:border-[#98C36E]';
                  if (visualStatus === 'solved') {
                    nodeClass =
                      'bg-[#5D823D] border-[#98C36E] text-[#F5F5F0] shadow-md';
                  } else if (visualStatus === 'exploring') {
                    nodeClass =
                      'bg-[#3D3522] border-[#C5A028] text-[#F5D58E] ring-2 ring-[#C5A028]/40';
                  } else if (visualStatus === 'active') {
                    nodeClass =
                      'bg-[#354626] border-[#769656] text-[#EEEED2]';
                  } else if (visualStatus === 'conflict' || visualStatus === 'pruned') {
                    nodeClass =
                      'bg-[#3B2322] border-[#CA4B43]/80 text-[#F28B82]';
                  } else if (visualStatus === 'backtracked') {
                    nodeClass =
                      'bg-[#2B2926] border-[#6B675E] text-[#A8A59E]';
                  } else if (visualStatus === 'upcoming') {
                    nodeClass =
                      'bg-[#262522] border-dashed border-[#45433E] text-[#8A877F] opacity-65 hover:opacity-100';
                  }

                  const squareDesc =
                    node.col >= 0 && node.row >= 0
                      ? formatSquare(node.col, node.row)
                      : 'Root';

                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => {
                        if (dragStateRef.current.moved) return;
                        onSelectStep(node.firstStepIndex);
                      }}
                      style={{
                        width: `${NODE_W}px`,
                        height: `${NODE_H}px`,
                        left: `${x - NODE_W / 2}px`,
                        top: `${y - NODE_H / 2}px`,
                      }}
                      aria-label={`Tree node ${squareDesc}, depth ${node.depth}, status ${visualStatus}, jump to step ${node.firstStepIndex + 1}`}
                      title={`Jump to Step ${node.firstStepIndex + 1} (${squareDesc})`}
                      className={`absolute rounded-md border px-1.5 flex flex-col items-center justify-center leading-tight transition-colors ${
                        isDragging ? 'cursor-grabbing' : 'cursor-pointer'
                      } ${nodeClass} ${
                        isCurrent ? 'z-20' : 'z-10'
                      }`}
                    >
                      <div className="flex items-center gap-1 text-[11px] font-semibold tabular-nums whitespace-nowrap">
                        {visualStatus === 'solved' && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                        {(visualStatus === 'conflict' || visualStatus === 'pruned') && (
                          <XCircle className="w-3 h-3 shrink-0" />
                        )}
                        {visualStatus === 'backtracked' && (
                          <RotateCcw className="w-2.5 h-2.5 shrink-0" />
                        )}
                        <span>{node.label}</span>
                      </div>

                      <span className="text-[10px] opacity-80 tabular-nums whitespace-nowrap">
                        {node.depth === 0
                          ? `Step 1`
                          : algorithm === 'csp' && node.domainCount !== undefined
                          ? `|D|=${node.domainCount}`
                          : `D${node.depth} · #${node.firstStepIndex + 1}`}
                      </span>
                    </button>
                  );
                })}
              </div>
          </div>

          {/* Dual-coded Legend Footer */}
          <div className="px-4 py-2.5 border-t border-[#45433E] bg-[#262522] flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-[11px] text-[#A8A59E]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5 text-[#F5D58E]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#C5A028] inline-block" />
                <span>Current Step</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#EEEED2]">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#769656] inline-block" />
                <span>Active Path</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#A8A59E]">
                <RotateCcw className="w-3 h-3" />
                <span>Backtracked</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#F28B82]">
                <XCircle className="w-3 h-3" />
                <span>{algorithm === 'csp' ? 'Conflict / Wipeout' : 'Conflict'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#98C36E]">
                <CheckCircle2 className="w-3 h-3" />
                <span>Solution</span>
              </span>
            </div>

            {visibleNodes.length < discoveredCount && (
              <span className="tabular-nums text-[#A8A59E]">
                Showing {visibleNodes.length} focused nodes
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
