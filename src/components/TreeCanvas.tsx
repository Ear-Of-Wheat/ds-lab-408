import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  ListOrdered,
  Maximize2,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PointerTag, Snapshot, SnapshotNode } from '../engine';
import { QuizCheckpointCard } from './QuizCheckpointCard';
import { TreeNodeInspectorPopover } from './TreeNodeInspectorPopover';

interface TreeCanvasProps {
  snapshot: Snapshot;
  highlightedPointer: string | null;
  quizMode: boolean;
  activeQuizSelected: string | null;
  showQuizCard: boolean;
  onSelectQuizOption: (option: string) => void;
  onContinueAfterQuiz: () => void;
}

const NODE_R = 27;

interface Point {
  x: number;
  y: number;
}

function getPointerColor(name: string): string {
  switch (name) {
    case 'T':
      return 'var(--ptr-L)';
    case 'p':
      return 'var(--ptr-p)';
    case 'r':
    case 's':
      return 'var(--ptr-s)';
    default:
      return 'var(--ptr-aux)';
  }
}

function getNodeVisualStroke(
  node: SnapshotNode,
  isHighlighted: boolean,
  inUnbalanced: boolean,
): string {
  if (isHighlighted) return 'var(--accent-pointer)';
  if (node.status === 'unbalanced' || inUnbalanced) return 'var(--accent-danger)';
  switch (node.status) {
    case 'active':
    case 'new':
    case 'rotating':
      return 'var(--accent-pointer)';
    case 'visiting':
      return 'var(--accent-visiting)';
    case 'completed':
      return 'var(--accent-completed)';
    case 'deleting':
      return 'var(--accent-danger)';
    default:
      return 'var(--node-stroke)';
  }
}

/**
 * Computes clean straight/slightly curved rim-to-rim edge between parent & child circles.
 */
function buildTreeEdgePath(parent: Point, child: Point): string {
  const dx = child.x - parent.x;
  const dy = child.y - parent.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;

  const startX = parent.x + ux * (NODE_R + 1);
  const startY = parent.y + uy * (NODE_R + 1);
  const endX = child.x - ux * (NODE_R + 7);
  const endY = child.y - uy * (NODE_R + 7);

  const midX = (startX + endX) / 2;
  const midY = (startY + endY) / 2;
  // Gentle curve outward to enhance left/right branch visual clarity
  const curveOffset = Math.min(14, Math.abs(dx) * 0.08);
  const ctrlX = midX + (dx < 0 ? -curveOffset : curveOffset);
  const ctrlY = midY - curveOffset * 0.3;

  return `M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`;
}

export function TreeCanvas({
  snapshot,
  highlightedPointer,
  quizMode,
  activeQuizSelected,
  showQuizCard,
  onSelectQuizOption,
  onContinueAfterQuiz,
}: TreeCanvasProps) {
  const isAvl = snapshot.structureType === 'avl-tree';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredAuxNodeId, setHoveredAuxNodeId] = useState<string | null>(null);
  const [auxOpen, setAuxOpen] = useState<boolean>(true);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState<number>(1);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const dragOrigin = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const activeTouches = useRef<Map<number, Point>>(new Map());
  const pinchStartDist = useRef<number | null>(null);
  const pinchStartZoom = useRef<number>(1);

  useEffect(() => {
    if (selectedNodeId && !snapshot.nodes.some((n) => n.id === selectedNodeId)) {
      setSelectedNodeId(null);
    }
  }, [snapshot.nodes, selectedNodeId]);

  const nodeMap = useMemo(
    () => new Map(snapshot.nodes.map((n) => [n.id, n])),
    [snapshot.nodes],
  );

  const unbalancedSet = useMemo(
    () => new Set(snapshot.unbalancedSubtree?.nodeIds ?? []),
    [snapshot.unbalancedSubtree],
  );

  const { pointersByNode, highlightedTargetNodeId } = useMemo(() => {
    const byNode = new Map<string, PointerTag[]>();
    let hlTarget: string | null = null;
    for (const ptr of snapshot.pointers) {
      if (ptr.name === highlightedPointer) {
        hlTarget = ptr.targetId;
      }
      if (ptr.targetId && nodeMap.has(ptr.targetId)) {
        const list = byNode.get(ptr.targetId) ?? [];
        list.push(ptr);
        byNode.set(ptr.targetId, list);
      }
    }
    return { pointersByNode: byNode, highlightedTargetNodeId: hlTarget };
  }, [snapshot.pointers, highlightedPointer, nodeMap]);

  const contentBounds = useMemo(() => {
    if (snapshot.nodes.length === 0) {
      return { minX: 160, maxX: 680, minY: 60, maxY: 380 };
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of snapshot.nodes) {
      const nx = n.x ?? 420;
      const ny = n.y ?? 100;
      minX = Math.min(minX, nx - 72);
      maxX = Math.max(maxX, nx + 106);
      minY = Math.min(minY, ny - 76);
      maxY = Math.max(maxY, ny + 68);
    }
    return { minX, maxX, minY, maxY };
  }, [snapshot.nodes]);

  const handleFitView = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 50 || rect.height < 50) return;

    const hasAuxPanel = Boolean(snapshot.auxStructure) && auxOpen;
    const leftReserve = hasAuxPanel ? 222 : 36;
    const rightReserve = 42;
    const topReserve = 166;
    const bottomReserve = snapshot.outputSequence ? 186 : 148;

    const availW = Math.max(220, rect.width - leftReserve - rightReserve);
    const availH = Math.max(180, rect.height - topReserve - bottomReserve);
    const contentW = Math.max(260, contentBounds.maxX - contentBounds.minX);
    const contentH = Math.max(200, contentBounds.maxY - contentBounds.minY);

    const targetZoom = Math.min(1.06, Math.max(0.48, Math.min(availW / contentW, availH / contentH)));
    const centerX = (contentBounds.minX + contentBounds.maxX) / 2;
    const centerY = (contentBounds.minY + contentBounds.maxY) / 2;
    const viewportCenterX = leftReserve + availW / 2;
    const viewportCenterY = topReserve + availH / 2;

    setZoom(Number(targetZoom.toFixed(2)));
    setPan({
      x: viewportCenterX - centerX * targetZoom,
      y: viewportCenterY - centerY * targetZoom,
    });
  }, [contentBounds, snapshot.auxStructure, snapshot.outputSequence, auxOpen]);

  const handleFitViewRef = useRef(handleFitView);
  handleFitViewRef.current = handleFitView;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let rafId = 0;
    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => handleFitViewRef.current());
    });
    observer.observe(el);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  // Auto-refit whenever tree node count changes significantly or aux panel toggles
  const prevCountRef = useRef<number>(-1);
  useEffect(() => {
    if (
      prevCountRef.current === -1 ||
      Math.abs(prevCountRef.current - snapshot.nodes.length) >= 1
    ) {
      prevCountRef.current = snapshot.nodes.length;
      const t = window.setTimeout(() => handleFitView(), 30);
      return () => window.clearTimeout(t);
    }
  }, [snapshot.nodes.length, auxOpen, snapshot.structureType, handleFitView]);

  // Unified mouse/touch pan + two-finger pinch zoom
  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const target = e.target as HTMLElement | SVGElement;
    if (target.closest('[data-tree-node="true"]')) return;

    activeTouches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);

    if (activeTouches.current.size === 2) {
      const pts = Array.from(activeTouches.current.values());
      pinchStartDist.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartZoom.current = zoom;
      setIsDragging(false);
      dragOrigin.current = null;
      return;
    }

    setIsDragging(true);
    dragOrigin.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (activeTouches.current.has(e.pointerId)) {
      activeTouches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (activeTouches.current.size === 2 && pinchStartDist.current) {
      const pts = Array.from(activeTouches.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const scale = dist / pinchStartDist.current;
      setZoom(Math.min(2.0, Math.max(0.45, Number((pinchStartZoom.current * scale).toFixed(2)))));
      return;
    }

    if (!isDragging || !dragOrigin.current) return;
    setPan({
      x: dragOrigin.current.panX + (e.clientX - dragOrigin.current.x),
      y: dragOrigin.current.panY + (e.clientY - dragOrigin.current.y),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    activeTouches.current.delete(e.pointerId);
    if (activeTouches.current.size < 2) {
      pinchStartDist.current = null;
    }
    if (isDragging) {
      setIsDragging(false);
      dragOrigin.current = null;
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = Math.min(2.0, Math.max(0.45, zoom * factor));
    const ratio = nextZoom / zoom;
    setZoom(nextZoom);
    setPan({
      x: mx - (mx - pan.x) * ratio,
      y: my - (my - pan.y) * ratio,
    });
  };

  // Compute minimal unbalanced subtree bounding box (AVL)
  const unbalancedBox = useMemo(() => {
    const ub = snapshot.unbalancedSubtree;
    if (!ub || ub.nodeIds.length === 0) return null;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let found = 0;
    for (const nid of ub.nodeIds) {
      const n = nodeMap.get(nid);
      if (!n) continue;
      found += 1;
      const nx = n.x ?? 0;
      const ny = n.y ?? 0;
      minX = Math.min(minX, nx - 44);
      maxX = Math.max(maxX, nx + 102);
      minY = Math.min(minY, ny - 46);
      maxY = Math.max(maxY, ny + 52);
    }
    if (found === 0) return null;
    return {
      x: minX,
      y: minY,
      w: maxX - minX,
      h: maxY - minY,
      label: ub.label,
    };
  }, [snapshot.unbalancedSubtree, nodeMap]);

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) : undefined;
  const selectedLeft = selectedNode?.leftId ? nodeMap.get(selectedNode.leftId) : undefined;
  const selectedRight = selectedNode?.rightId ? nodeMap.get(selectedNode.rightId) : undefined;
  const selectedPointers = selectedNode
    ? (pointersByNode.get(selectedNode.id) ?? []).map((p) => p.name)
    : [];

  return (
    <div
      ref={containerRef}
      className="canvas-textured-bg relative flex-1 overflow-hidden select-none"
    >
      {/* Top-Left Zoom, Fit & Optional Aux Panel Toggle */}
      <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5">
        <div
          className="floating-glass flex items-center gap-1 rounded-xl p-1"
          role="group"
          aria-label="树画布缩放与居中控制"
        >
          <button
            id="btn-tree-zoom-in"
            type="button"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
            title="放大画布"
            aria-label="放大画布"
            className="flex h-11 w-11 items-center justify-center rounded-lg cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <ZoomIn size={17} />
          </button>
          <button
            id="btn-tree-zoom-out"
            type="button"
            onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.15).toFixed(2))))}
            title="缩小画布"
            aria-label="缩小画布"
            className="flex h-11 w-11 items-center justify-center rounded-lg cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <ZoomOut size={17} />
          </button>
          <button
            id="btn-tree-fit-view"
            type="button"
            onClick={handleFitView}
            title="一键居中适配"
            aria-label="一键居中适配"
            className="flex h-11 w-11 items-center justify-center rounded-lg cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <Maximize2 size={16} />
          </button>
        </div>

        {snapshot.auxStructure && (
          <button
            id="btn-toggle-aux-panel"
            type="button"
            onClick={() => setAuxOpen((v) => !v)}
            className="floating-glass flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <Layers size={15} style={{ color: 'var(--accent-pointer)' }} />
            <span className="hidden sm:inline">
              {snapshot.auxStructure.kind === 'queue' ? '队列透视' : '栈透视'}
            </span>
            {auxOpen ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
          </button>
        )}
      </div>

      {/* Top-Right Complexity HUD */}
      <aside
        id="complexity-hud"
        aria-label="实时复杂度计数器"
        className="floating-glass absolute top-3 right-3 z-20 rounded-xl px-3 py-2"
      >
        <div
          className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Activity size={13} style={{ color: 'var(--accent-pointer)' }} />
          <span>复杂度仪表盘</span>
        </div>
        <div className="font-mono-code grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] sm:grid-cols-4">
          <div className="flex flex-col">
            <span style={{ color: 'var(--text-muted)' }}>指针跳转</span>
            <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-pointer)' }}>
              {snapshot.metrics.pointerHops}
            </span>
          </div>
          <div className="flex flex-col">
            <span style={{ color: 'var(--text-muted)' }}>比较次数</span>
            <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-code-line)' }}>
              {snapshot.metrics.comparisons}
            </span>
          </div>
          <div className="flex flex-col">
            <span style={{ color: 'var(--text-muted)' }}>malloc</span>
            <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-completed)' }}>
              {snapshot.metrics.allocCount}
            </span>
          </div>
          <div className="flex flex-col">
            <span style={{ color: 'var(--text-muted)' }}>free</span>
            <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-danger)' }}>
              {snapshot.metrics.freeCount}
            </span>
          </div>
        </div>
      </aside>

      {/* Left Real-Time Aux Structure Panel (Call Stack / Explicit Stack S / Queue Q) */}
      <AnimatePresence>
        {snapshot.auxStructure && auxOpen && (
          <motion.aside
            id="aux-structure-panel"
            aria-label={snapshot.auxStructure.title}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.18 }}
            className="floating-glass absolute top-[72px] left-3 z-20 flex max-h-[calc(100%-226px)] w-52 flex-col rounded-2xl p-2.5"
          >
            <div className="mb-2 flex items-center justify-between gap-1 px-1">
              <span className="text-[11px] font-bold" style={{ color: 'var(--text-primary)' }}>
                {snapshot.auxStructure.title}
              </span>
              <span
                className="font-mono-code rounded px-1.5 py-0.5 text-[10px] font-bold"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--accent-pointer)',
                }}
              >
                {snapshot.auxStructure.items.length}
              </span>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto pr-0.5">
              {snapshot.auxStructure.items.length === 0 ? (
                <div
                  className="font-mono-code rounded-xl border border-dashed py-5 text-center text-[11px]"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-muted)',
                  }}
                >
                  {snapshot.auxStructure.kind === 'queue' ? '队列为空 (Empty)' : '栈为空 (Empty)'}
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {(snapshot.auxStructure.kind === 'queue'
                    ? snapshot.auxStructure.items
                    : [...snapshot.auxStructure.items].reverse()
                  ).map((item, idx) => (
                    <motion.div
                      key={item.id}
                      layout
                      initial={{ opacity: 0, y: -8, scale: 0.94 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, x: -14, scale: 0.92 }}
                      transition={{ duration: 0.18 }}
                      onMouseEnter={() => setHoveredAuxNodeId(item.nodeId ?? null)}
                      onMouseLeave={() => setHoveredAuxNodeId(null)}
                      onClick={() => item.nodeId && setSelectedNodeId(item.nodeId)}
                      className="font-mono-code cursor-pointer rounded-xl border px-2.5 py-1.5 transition-colors"
                      style={{
                        backgroundColor: item.highlight
                          ? 'var(--accent-pointer-soft)'
                          : 'var(--bg-input)',
                        borderColor: item.highlight
                          ? 'var(--accent-pointer)'
                          : 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-1 text-xs font-bold">
                        <span
                          className="truncate"
                          style={{
                            color: item.highlight ? 'var(--accent-pointer)' : 'var(--text-primary)',
                          }}
                        >
                          {item.label}
                        </span>
                        {idx === 0 && (
                          <span
                            className="shrink-0 rounded px-1 text-[9.5px] font-bold"
                            style={{
                              backgroundColor: 'var(--accent-pointer)',
                              color: 'var(--text-on-accent)',
                            }}
                          >
                            {snapshot.auxStructure?.kind === 'queue' ? '队头' : '栈顶'}
                          </span>
                        )}
                      </div>
                      {item.subLabel && (
                        <div
                          className="mt-0.5 truncate text-[10px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {item.subLabel}
                        </div>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Top-Center: Either 408 Quiz Checkpoint Card OR Alert Banner (never collide!) */}
      <AnimatePresence mode="wait">
        {quizMode && showQuizCard && snapshot.quiz ? (
          <QuizCheckpointCard
            key={snapshot.quiz.id}
            quiz={snapshot.quiz}
            selectedOption={activeQuizSelected}
            onSelectOption={onSelectQuizOption}
            onContinue={onContinueAfterQuiz}
          />
        ) : snapshot.alert ? (
          <motion.div
            key={`${snapshot.alert.type}-${snapshot.alert.title}`}
            id="canvas-alert-banner"
            role="alert"
            initial={{ opacity: 0, y: -14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-auto absolute top-[92px] left-1/2 z-20 flex w-[90%] max-w-lg -translate-x-1/2 items-start gap-2.5 rounded-2xl border px-4 py-2.5 shadow-lg"
            style={{
              backgroundColor:
                snapshot.alert.type === 'error'
                  ? 'var(--accent-danger-bg)'
                  : snapshot.alert.type === 'warning'
                    ? 'var(--accent-danger-bg)'
                    : 'var(--accent-completed-bg)',
              borderColor:
                snapshot.alert.type === 'error' || snapshot.alert.type === 'warning'
                  ? 'var(--accent-danger-border)'
                  : 'var(--accent-completed-border)',
              backdropFilter: 'blur(12px)',
            }}
          >
            {snapshot.alert.type === 'warning' ? (
              <AlertTriangle
                size={19}
                className="mt-0.5 shrink-0 animate-pulse"
                style={{ color: 'var(--accent-danger)' }}
              />
            ) : snapshot.alert.type === 'error' ? (
              <XCircle size={19} className="mt-0.5 shrink-0" style={{ color: 'var(--accent-danger)' }} />
            ) : (
              <CheckCircle2
                size={19}
                className="mt-0.5 shrink-0"
                style={{ color: 'var(--accent-completed)' }}
              />
            )}
            <div className="min-w-0">
              <div
                className="font-mono-code text-xs font-extrabold sm:text-[13px]"
                style={{
                  color:
                    snapshot.alert.type === 'error' || snapshot.alert.type === 'warning'
                      ? 'var(--accent-danger)'
                      : 'var(--accent-completed)',
                }}
              >
                {snapshot.alert.title}
              </div>
              <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                {snapshot.alert.message}
              </p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Bottom Traversal Output Sequence Strip (Binary Tree) */}
      {snapshot.outputSequence && (
        <div
          id="traversal-output-strip"
          className="floating-glass absolute bottom-[136px] left-1/2 z-20 flex max-w-[92%] -translate-x-1/2 items-center gap-2 overflow-x-auto rounded-xl px-3.5 py-2"
        >
          <div
            className="flex shrink-0 items-center gap-1.5 text-xs font-bold"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ListOrdered size={14} style={{ color: 'var(--accent-completed)' }} />
            <span>遍历输出序列</span>
          </div>
          <div className="font-mono-code flex items-center gap-1.5 text-xs font-bold">
            {snapshot.outputSequence.length === 0 ? (
              <span style={{ color: 'var(--text-muted)' }}>[ 待访问输出... ]</span>
            ) : (
              snapshot.outputSequence.map((val, i) => (
                <motion.span
                  key={`${i}-${val}`}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="inline-flex items-center gap-1"
                >
                  <span
                    className="rounded-md border px-2 py-0.5"
                    style={{
                      backgroundColor:
                        i === snapshot.outputSequence!.length - 1
                          ? 'var(--accent-completed-bg)'
                          : 'var(--bg-input)',
                      borderColor:
                        i === snapshot.outputSequence!.length - 1
                          ? 'var(--accent-completed-border)'
                          : 'var(--border-subtle)',
                      color:
                        i === snapshot.outputSequence!.length - 1
                          ? 'var(--accent-completed)'
                          : 'var(--text-primary)',
                    }}
                  >
                    {val}
                  </span>
                  {i < snapshot.outputSequence!.length - 1 && (
                    <span style={{ color: 'var(--text-muted)' }}>→</span>
                  )}
                </motion.span>
              ))
            )}
          </div>
        </div>
      )}

      {/* Node Struct Inspector Popover */}
      <AnimatePresence>
        {selectedNode && (
          <TreeNodeInspectorPopover
            node={selectedNode}
            leftNode={selectedLeft}
            rightNode={selectedRight}
            pointingPointers={selectedPointers}
            isAvl={isAvl}
            onClose={() => setSelectedNodeId(null)}
          />
        )}
      </AnimatePresence>

      {/* Main Interactive SVG Stage */}
      <svg
        id="tree-svg-canvas"
        className={`h-full w-full touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onClick={(e) => {
          if (!(e.target as SVGElement).closest('[data-tree-node="true"]')) {
            setSelectedNodeId(null);
          }
        }}
      >
        <defs>
          <marker
            id="tree-arrow-default"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--edge-default)" />
          </marker>
          <marker
            id="tree-arrow-active"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--edge-active)" />
          </marker>
          <marker
            id="tree-arrow-danger"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--accent-danger)" />
          </marker>
          <filter id="tree-node-glow" x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Empty Tree State */}
          {snapshot.nodes.length === 0 && (
            <g transform="translate(300, 175)">
              <rect
                x="0"
                y="0"
                width="250"
                height="84"
                rx="14"
                fill="var(--bg-surface)"
                stroke="var(--border-strong)"
                strokeDasharray="6 5"
                strokeWidth="1.5"
              />
              <text
                x="125"
                y="37"
                textAnchor="middle"
                className="font-mono-code"
                fill="var(--accent-pointer)"
                fontSize="14"
                fontWeight="700"
              >
                T == NULL（空树）
              </text>
              <text x="125" y="61" textAnchor="middle" fill="var(--text-muted)" fontSize="12">
                {isAvl ? '点击上方 LL/RR/LR/RL 预设或插入关键字' : '选择预设或输入层序数组建树'}
              </text>
            </g>
          )}

          {/* Layer 1: Minimal Unbalanced Subtree Highlight Frame (AVL |BF| >= 2) */}
          <AnimatePresence>
            {unbalancedBox && (
              <motion.g
                key={`unbalanced-${snapshot.unbalancedSubtree?.rootId}-${snapshot.unbalancedSubtree?.kind}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                <rect
                  x={unbalancedBox.x}
                  y={unbalancedBox.y}
                  width={unbalancedBox.w}
                  height={unbalancedBox.h}
                  rx="18"
                  fill="var(--accent-danger-bg)"
                  stroke="var(--accent-danger)"
                  strokeWidth="2.2"
                  strokeDasharray="7 5"
                />
                <g transform={`translate(${unbalancedBox.x + 12}, ${unbalancedBox.y - 12})`}>
                  <rect
                    x="0"
                    y="0"
                    width="174"
                    height="22"
                    rx="11"
                    fill="var(--accent-danger)"
                  />
                  <text
                    x="87"
                    y="14.5"
                    textAnchor="middle"
                    className="font-mono-code"
                    fill="#FFFFFF"
                    fontSize="10.5"
                    fontWeight="700"
                  >
                    {unbalancedBox.label}
                  </text>
                </g>
              </motion.g>
            )}
          </AnimatePresence>

          {/* Layer 2: Parent -> Child Edges */}
          {snapshot.nodes.map((node) => {
            const pPos = { x: node.x ?? 420, y: node.y ?? 100 };
            const children = [
              node.leftId ? { id: node.leftId, side: 'L' } : null,
              node.rightId ? { id: node.rightId, side: 'R' } : null,
            ].filter(Boolean) as { id: string; side: 'L' | 'R' }[];

            return children.map(({ id: childId }) => {
              const child = nodeMap.get(childId);
              if (!child) return null;
              const cPos = { x: child.x ?? 420, y: child.y ?? 200 };
              const d = buildTreeEdgePath(pPos, cPos);
              const isHighlighted =
                snapshot.highlightedEdge?.fromId === node.id &&
                snapshot.highlightedEdge?.toId === childId;
              const isUnbalancedEdge = unbalancedSet.has(node.id) && unbalancedSet.has(childId);

              const stroke = isHighlighted
                ? 'var(--edge-active)'
                : isUnbalancedEdge
                  ? 'var(--accent-danger)'
                  : 'var(--edge-default)';
              const marker = isHighlighted
                ? 'url(#tree-arrow-active)'
                : isUnbalancedEdge
                  ? 'url(#tree-arrow-danger)'
                  : 'url(#tree-arrow-default)';

              return (
                <motion.path
                  key={`edge-${node.id}-${childId}`}
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isHighlighted ? 2.8 : isUnbalancedEdge ? 2.3 : 1.9}
                  markerEnd={marker}
                  initial={{ d }}
                  animate={{ d }}
                  transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                />
              );
            });
          })}

          {/* Layer 3: Tree Nodes with Smooth Spring Coordinate Tweening */}
          <AnimatePresence>
            {snapshot.nodes.map((node) => {
              const nx = node.x ?? 420;
              const ny = node.y ?? 100;
              const isSelected = selectedNodeId === node.id;
              const isCodeLinked =
                highlightedTargetNodeId === node.id || hoveredAuxNodeId === node.id;
              const inUnbalanced = unbalancedSet.has(node.id);
              const isCriticalUnbalanced = typeof node.bf === 'number' && Math.abs(node.bf) >= 2;
              const strokeColor = getNodeVisualStroke(
                node,
                isSelected || isCodeLinked,
                inUnbalanced,
              );
              const nodePointers = pointersByNode.get(node.id) ?? [];

              return (
                <motion.g
                  key={node.id}
                  data-tree-node="true"
                  data-node-id={node.id}
                  data-status={node.status}
                  initial={{ opacity: 0, x: nx, y: ny - 22, scale: 0.78 }}
                  animate={{
                    opacity: 1,
                    x: nx,
                    y: ny,
                    scale: isSelected || isCodeLinked || isCriticalUnbalanced ? 1.07 : 1,
                  }}
                  exit={{ opacity: 0, scale: 0.65 }}
                  transition={{ type: 'spring', stiffness: 210, damping: 24 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedNodeId((prev) => (prev === node.id ? null : node.id));
                  }}
                  className="cursor-pointer"
                >
                  {/* Active / Code-Linked Outer Halo */}
                  {(isSelected ||
                    isCodeLinked ||
                    node.status === 'active' ||
                    node.status === 'rotating' ||
                    isCriticalUnbalanced) && (
                    <circle
                      cx="0"
                      cy="0"
                      r={NODE_R + 5}
                      fill="none"
                      stroke={isCriticalUnbalanced ? 'var(--accent-danger)' : 'var(--accent-pointer)'}
                      strokeWidth="2.2"
                      strokeOpacity="0.82"
                      filter="url(#tree-node-glow)"
                    />
                  )}

                  {/* Main Circular Node Body */}
                  <circle
                    cx="0"
                    cy="0"
                    r={NODE_R}
                    fill={
                      isCriticalUnbalanced
                        ? 'var(--accent-danger-bg)'
                        : node.status === 'completed'
                          ? 'var(--accent-completed-bg)'
                          : node.status === 'active' || node.status === 'rotating'
                            ? 'var(--accent-pointer-soft)'
                            : node.status === 'visiting'
                              ? 'var(--accent-visiting-bg)'
                              : 'var(--node-fill)'
                    }
                    stroke={strokeColor}
                    strokeWidth={isSelected || isCodeLinked || isCriticalUnbalanced ? 2.5 : 1.9}
                  />

                  {/* Node Value (Monospace Bold) */}
                  <text
                    x="0"
                    y="6"
                    textAnchor="middle"
                    className="font-mono-code"
                    fill={isCriticalUnbalanced ? 'var(--accent-danger)' : 'var(--text-primary)'}
                    fontSize="16"
                    fontWeight="800"
                  >
                    {String(node.data)}
                  </text>

                  {/* Bottom Hex Address Pill (cleanly positioned inside child V-gap) */}
                  <g transform="translate(0, 35)">
                    <rect
                      x="-26"
                      y="-8"
                      width="52"
                      height="16"
                      rx="8"
                      fill="var(--bg-panel)"
                      stroke="var(--accent-addr-border)"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="3"
                      textAnchor="middle"
                      className="font-mono-code"
                      fill="var(--accent-addr)"
                      fontSize="9"
                      fontWeight="700"
                    >
                      {node.address}
                    </text>
                  </g>

                  {/* AVL Top-Right Height & Balance Factor Pill (h & BF) */}
                  {isAvl && typeof node.height === 'number' && typeof node.bf === 'number' && (
                    <g transform="translate(30, -18)">
                      <rect
                        x="-2"
                        y="-10"
                        width="66"
                        height="20"
                        rx="10"
                        fill={isCriticalUnbalanced ? 'var(--accent-danger)' : 'var(--bg-panel)'}
                        stroke={
                          isCriticalUnbalanced
                            ? 'var(--accent-danger)'
                            : Math.abs(node.bf) === 1
                              ? 'var(--accent-code-line-border)'
                              : 'var(--border-strong)'
                        }
                        strokeWidth="1.3"
                      />
                      <text
                        x="31"
                        y="3.5"
                        textAnchor="middle"
                        className="font-mono-code"
                        fill={
                          isCriticalUnbalanced
                            ? '#FFFFFF'
                            : Math.abs(node.bf) === 1
                              ? 'var(--accent-code-line)'
                              : 'var(--text-secondary)'
                        }
                        fontSize="9.5"
                        fontWeight="800"
                      >
                        h:{node.height} BF:{node.bf > 0 ? `+${node.bf}` : node.bf}
                      </text>
                    </g>
                  )}

                  {/* Pointer Badges on Top-Left (T, p, r, s) */}
                  {nodePointers.length > 0 && (
                    <g transform="translate(-26, -34)">
                      {nodePointers.map((ptr, pIdx) => {
                        const ptrColor = getPointerColor(ptr.name);
                        const isPtrHl = highlightedPointer === ptr.name;
                        const ox = -pIdx * 32;
                        return (
                          <g key={ptr.name} transform={`translate(${ox}, 0)`}>
                            <rect
                              x="-14"
                              y="-11"
                              width="28"
                              height="20"
                              rx="7"
                              fill={isPtrHl ? ptrColor : 'var(--bg-panel)'}
                              stroke={ptrColor}
                              strokeWidth={isPtrHl ? 2.2 : 1.6}
                            />
                            <text
                              x="0"
                              y="2.5"
                              textAnchor="middle"
                              className="font-mono-code"
                              fill={isPtrHl ? 'var(--text-on-accent)' : ptrColor}
                              fontSize="11"
                              fontWeight="800"
                            >
                              {ptr.name}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  )}
                </motion.g>
              );
            })}
          </AnimatePresence>
        </g>
      </svg>
    </div>
  );
}
