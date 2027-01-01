import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertOctagon,
  CheckCircle2,
  Maximize2,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PointerTag, Snapshot, SnapshotNode } from '../engine';
import { NodeInspectorPopover } from './NodeInspectorPopover';

interface LinkedListCanvasProps {
  snapshot: Snapshot;
  highlightedPointer: string | null;
  onSelectPointer?: (name: string | null) => void;
}

// Geometry constants for C LNode dual-box structs
const NODE_W = 152;
const NODE_H = 64;
const DATA_W = 90;
const NEXT_W = NODE_W - DATA_W; // 62
const COL_STEP = 236;
const ROW_STEP = 136;
const BASE_X = 96;
const BASE_Y = 235;

interface Point {
  x: number;
  y: number;
}

function getNodePosition(node: SnapshotNode, fallbackIndex: number): Point {
  const slot = node.slot ?? fallbackIndex;
  const row = node.row ?? 0;
  return {
    x: BASE_X + slot * COL_STEP,
    y: BASE_Y + row * ROW_STEP,
  };
}

function getPointerColor(name: string): string {
  switch (name) {
    case 'L':
      return 'var(--ptr-L)';
    case 'p':
    case 'cur':
    case 'r':
      return 'var(--ptr-p)';
    case 's':
    case 'next':
      return 'var(--ptr-s)';
    case 'q':
      return 'var(--ptr-q)';
    default:
      return 'var(--ptr-aux)';
  }
}

/**
 * Computes smooth cubic Bézier path between two LNode boxes (or self-loop arc)
 * with anchor offsets that never collide with text or address badges.
 */
function buildEdgePath(
  fromPos: Point,
  toPos: Point,
  isSelfLoop: boolean,
): { d: string; labelPos: Point } {
  const startX = fromPos.x + DATA_W + NEXT_W / 2;
  const startY = fromPos.y + 40; // center of lower next compartment

  if (isSelfLoop) {
    // Classic 408 self-loop arc: exits right from next cell, loops cleanly below node,
    // and bends sharply back into the node's left border!
    const endX = fromPos.x - 6;
    const endY = fromPos.y + 40;
    const rightBulgeX = fromPos.x + NODE_W + 58;
    const bottomY = fromPos.y + NODE_H + 58;
    const leftBulgeX = fromPos.x - 54;
    const d = [
      `M ${startX} ${startY}`,
      `C ${rightBulgeX} ${startY}, ${rightBulgeX} ${bottomY}, ${fromPos.x + NODE_W / 2} ${bottomY}`,
      `C ${leftBulgeX} ${bottomY}, ${leftBulgeX} ${endY}, ${endX} ${endY}`,
    ].join(' ');
    return {
      d,
      labelPos: { x: fromPos.x + NODE_W / 2, y: bottomY + 18 },
    };
  }

  const dx = toPos.x - fromPos.x;
  const dy = toPos.y - fromPos.y;

  // Backward pointer on same row (e.g., 3-pointer in-place reverse cur->next = pre)
  if (Math.abs(dy) < 10 && dx < -10) {
    const exitX = fromPos.x + DATA_W + NEXT_W / 2;
    const exitY = fromPos.y + NODE_H;
    const enterX = toPos.x + NODE_W / 2;
    const enterY = toPos.y + NODE_H + 6;
    const span = Math.abs(dx);
    const arcDrop = Math.min(82, 42 + span * 0.08);
    const ctrlY = Math.max(exitY, enterY) + arcDrop;
    const d = `M ${exitX} ${exitY} C ${exitX} ${ctrlY}, ${enterX} ${ctrlY}, ${enterX} ${enterY}`;
    return {
      d,
      labelPos: { x: (exitX + enterX) / 2, y: ctrlY - 12 },
    };
  }

  // Forward skip on same row (e.g., bypassing a deleted node or jumping > 1 slot)
  if (Math.abs(dy) < 10 && dx > COL_STEP * 1.25) {
    const endX = toPos.x - 6;
    const endY = toPos.y + 40;
    const midX = (startX + endX) / 2;
    const liftY = startY - 34;
    const d = `M ${startX} ${startY} C ${startX + 40} ${liftY}, ${endX - 40} ${liftY}, ${endX} ${endY}`;
    return {
      d,
      labelPos: { x: midX, y: liftY - 8 },
    };
  }

  // Standard forward adjacent or cross-row link
  const endX = toPos.x - 6;
  const endY = toPos.y + 40;

  if (Math.abs(dy) < 10 && dx > 0) {
    const ctrlOffset = Math.max(32, (endX - startX) * 0.42);
    const d = `M ${startX} ${startY} C ${startX + ctrlOffset} ${startY}, ${endX - ctrlOffset} ${endY}, ${endX} ${endY}`;
    return {
      d,
      labelPos: { x: (startX + endX) / 2, y: startY - 12 },
    };
  }

  // Cross-row link (floating node s at row -1 <-> chain at row 0)
  const horizontalPull = Math.max(46, Math.abs(endX - startX) * 0.45);
  const c1x = dx >= 0 ? startX + horizontalPull : startX + 48;
  const c2x = dx >= 0 ? endX - horizontalPull : endX - 48;
  const d = `M ${startX} ${startY} C ${c1x} ${startY}, ${c2x} ${endY}, ${endX} ${endY}`;
  return {
    d,
    labelPos: { x: (startX + endX) / 2, y: (startY + endY) / 2 - 10 },
  };
}

function getNodeBorderColor(status: SnapshotNode['status'], isHighlighted: boolean): string {
  if (isHighlighted) return 'var(--accent-pointer)';
  switch (status) {
    case 'active':
    case 'new':
      return 'var(--accent-pointer)';
    case 'visiting':
      return 'var(--accent-visiting)';
    case 'completed':
      return 'var(--accent-completed)';
    case 'deleting':
    case 'leaked':
      return 'var(--accent-danger)';
    default:
      return 'var(--node-stroke)';
  }
}

export function LinkedListCanvas({
  snapshot,
  highlightedPointer,
}: LinkedListCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const dragOrigin = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  // Close inspector if selected node was freed
  useEffect(() => {
    if (selectedNodeId && !snapshot.nodes.some((n) => n.id === selectedNodeId)) {
      setSelectedNodeId(null);
    }
  }, [snapshot.nodes, selectedNodeId]);

  const nodePositions = useMemo(() => {
    const map = new Map<string, Point>();
    snapshot.nodes.forEach((node, idx) => {
      map.set(node.id, getNodePosition(node, idx));
    });
    return map;
  }, [snapshot.nodes]);

  const nodeMap = useMemo(
    () => new Map(snapshot.nodes.map((n) => [n.id, n])),
    [snapshot.nodes],
  );

  // Group pointers by target node id (and collect NULL pointers)
  const { pointersByNode, nullPointers, highlightedTargetNodeId } = useMemo(() => {
    const byNode = new Map<string, PointerTag[]>();
    const nulls: PointerTag[] = [];
    let hlTarget: string | null = null;

    for (const ptr of snapshot.pointers) {
      if (ptr.name === highlightedPointer) {
        hlTarget = ptr.targetId;
      }
      if (ptr.targetId && nodeMap.has(ptr.targetId)) {
        const list = byNode.get(ptr.targetId) ?? [];
        list.push(ptr);
        byNode.set(ptr.targetId, list);
      } else {
        nulls.push(ptr);
      }
    }
    return {
      pointersByNode: byNode,
      nullPointers: nulls,
      highlightedTargetNodeId: hlTarget,
    };
  }, [snapshot.pointers, highlightedPointer, nodeMap]);

  // Compute SVG bounding box for auto-fit (with generous headroom for pointers & self-loop arc)
  const contentBounds = useMemo(() => {
    if (snapshot.nodes.length === 0) {
      return { minX: 0, maxX: 600, minY: 80, maxY: 420 };
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const pos of nodePositions.values()) {
      minX = Math.min(minX, pos.x - 95);
      maxX = Math.max(maxX, pos.x + NODE_W + 95);
      minY = Math.min(minY, pos.y - 105);
      maxY = Math.max(maxY, pos.y + NODE_H + 125);
    }
    return { minX, maxX, minY, maxY };
  }, [snapshot.nodes.length, nodePositions]);

  const handleFitView = useCallback(() => {
    const el = containerRef.current;
    if (!el) {
      setPan({ x: 0, y: 0 });
      setZoom(1);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width < 50 || rect.height < 50) return;
    const contentW = Math.max(420, contentBounds.maxX - contentBounds.minX);
    const contentH = Math.max(300, contentBounds.maxY - contentBounds.minY);
    const availW = Math.max(260, rect.width - 56);
    const availH = Math.max(220, rect.height - 220); // reserve room for HUD, alert & bottom timeline
    const targetZoom = Math.min(1.06, Math.max(0.5, Math.min(availW / contentW, availH / contentH)));
    const centerX = (contentBounds.minX + contentBounds.maxX) / 2;
    const centerY = (contentBounds.minY + contentBounds.maxY) / 2;
    setZoom(Number(targetZoom.toFixed(2)));
    setPan({
      x: rect.width / 2 - centerX * targetZoom,
      y: (rect.height + 28) / 2 - centerY * targetZoom,
    });
  }, [contentBounds]);

  // Auto-fit on mount, node count change, or container resize (e.g., viewport resize / code panel collapse)
  const handleFitViewRef = useRef(handleFitView);
  handleFitViewRef.current = handleFitView;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let rafId = 0;
    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        handleFitViewRef.current();
      });
    });
    observer.observe(el);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  const prevNodeCountRef = useRef<number>(-1);
  useEffect(() => {
    if (
      prevNodeCountRef.current === -1 ||
      Math.abs(prevNodeCountRef.current - snapshot.nodes.length) >= 2
    ) {
      prevNodeCountRef.current = snapshot.nodes.length;
      const timer = window.setTimeout(() => handleFitView(), 30);
      return () => window.clearTimeout(timer);
    }
    prevNodeCountRef.current = snapshot.nodes.length;
  }, [snapshot.nodes.length, handleFitView]);

  // Pointer pan handlers (mouse + touch unified via Pointer Events)
  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const target = e.target as HTMLElement | SVGElement;
    if (target.closest('[data-node-card="true"]')) {
      return;
    }
    setIsDragging(true);
    dragOrigin.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging || !dragOrigin.current) return;
    const dx = e.clientX - dragOrigin.current.x;
    const dy = e.clientY - dragOrigin.current.y;
    setPan({
      x: dragOrigin.current.panX + dx,
      y: dragOrigin.current.panY + dy,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isDragging) {
      setIsDragging(false);
      dragOrigin.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = Math.min(2.0, Math.max(0.45, zoom * factor));
    const ratio = nextZoom / zoom;
    setZoom(nextZoom);
    setPan({
      x: mouseX - (mouseX - pan.x) * ratio,
      y: mouseY - (mouseY - pan.y) * ratio,
    });
  };

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) : undefined;
  const selectedNextNode =
    selectedNode?.nextId ? nodeMap.get(selectedNode.nextId) : undefined;
  const selectedPointingPointers = selectedNode
    ? (pointersByNode.get(selectedNode.id) ?? []).map((p) => p.name)
    : [];

  return (
    <div
      ref={containerRef}
      className="canvas-textured-bg relative flex-1 overflow-hidden select-none"
    >
      {/* Top-Left Zoom & Fit Controls (44x44px hit targets) */}
      <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5">
        <div
          className="floating-glass flex items-center gap-1 rounded-xl p-1"
          role="group"
          aria-label="画布缩放与居中控制"
        >
          <button
            id="btn-zoom-in"
            type="button"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
            title="放大画布"
            aria-label="放大画布"
            className="flex h-11 w-11 items-center justify-center rounded-lg transition-colors cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <ZoomIn size={17} />
          </button>
          <button
            id="btn-zoom-out"
            type="button"
            onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.15).toFixed(2))))}
            title="缩小画布"
            aria-label="缩小画布"
            className="flex h-11 w-11 items-center justify-center rounded-lg transition-colors cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <ZoomOut size={17} />
          </button>
          <button
            id="btn-fit-view"
            type="button"
            onClick={handleFitView}
            title="自适应居中视图"
            aria-label="自适应居中视图"
            className="flex h-11 w-11 items-center justify-center rounded-lg transition-colors cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <Maximize2 size={16} />
          </button>
        </div>

        <span
          className="floating-glass hidden rounded-lg px-2.5 py-1.5 text-[11px] xl:inline-block"
          style={{ color: 'var(--text-muted)' }}
        >
          拖拽平移 · 滚轮缩放 · 点击结点查看内存切片
        </span>
      </div>

      {/* Top-Right Complexity HUD (实时复杂度仪表盘) */}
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

      {/* Top-Center Floating Alert Banner (Memory Leak / Error / Success) */}
      <AnimatePresence>
        {snapshot.alert && (
          <motion.div
            key={`${snapshot.alert.type}-${snapshot.alert.title}`}
            id="canvas-alert-banner"
            role="alert"
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.22 }}
            className="pointer-events-auto absolute top-[92px] left-1/2 z-20 flex w-[92%] max-w-lg -translate-x-1/2 items-start gap-2.5 rounded-2xl border px-4 py-2.5 shadow-lg"
            style={{
              backgroundColor:
                snapshot.alert.type === 'memory_leak' || snapshot.alert.type === 'error'
                  ? 'var(--accent-danger-bg)'
                  : snapshot.alert.type === 'success'
                    ? 'var(--accent-completed-bg)'
                    : 'var(--accent-visiting-bg)',
              borderColor:
                snapshot.alert.type === 'memory_leak' || snapshot.alert.type === 'error'
                  ? 'var(--accent-danger-border)'
                  : snapshot.alert.type === 'success'
                    ? 'var(--accent-completed-border)'
                    : 'var(--accent-code-line-border)',
              backdropFilter: 'blur(12px)',
            }}
          >
            {snapshot.alert.type === 'memory_leak' ? (
              <AlertOctagon
                size={20}
                className="mt-0.5 shrink-0 animate-pulse"
                style={{ color: 'var(--accent-danger)' }}
              />
            ) : snapshot.alert.type === 'error' ? (
              <XCircle
                size={20}
                className="mt-0.5 shrink-0"
                style={{ color: 'var(--accent-danger)' }}
              />
            ) : (
              <CheckCircle2
                size={20}
                className="mt-0.5 shrink-0"
                style={{ color: 'var(--accent-completed)' }}
              />
            )}
            <div className="min-w-0">
              <div
                className="font-mono-code text-xs font-extrabold tracking-wide sm:text-sm"
                style={{
                  color:
                    snapshot.alert.type === 'memory_leak' || snapshot.alert.type === 'error'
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
        )}
      </AnimatePresence>

      {/* NULL Pointer Dock (shows all pointers currently pointing to NULL) */}
      {nullPointers.length > 0 && (
        <div
          id="null-pointers-dock"
          className="floating-glass absolute bottom-32 left-3 z-10 flex flex-wrap items-center gap-1.5 rounded-xl px-3 py-2 sm:bottom-30"
        >
          <span className="font-mono-code text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
            NULL 指针：
          </span>
          {nullPointers.map((ptr) => {
            const isHl = highlightedPointer === ptr.name;
            const ptrColor = getPointerColor(ptr.name);
            return (
              <span
                key={ptr.name}
                className="font-mono-code inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold transition-all"
                style={{
                  borderColor: isHl ? 'var(--accent-pointer)' : ptrColor,
                  backgroundColor: isHl ? 'var(--accent-pointer-soft)' : 'var(--bg-input)',
                  color: ptrColor,
                  boxShadow: isHl ? '0 0 12px var(--accent-pointer-glow)' : 'none',
                }}
              >
                <span>{ptr.name}</span>
                <span style={{ color: 'var(--text-muted)' }}>→ NULL</span>
              </span>
            );
          })}
        </div>
      )}

      {/* Node Struct Inspector Popover */}
      <AnimatePresence>
        {selectedNode && (
          <NodeInspectorPopover
            node={selectedNode}
            nextNode={selectedNextNode}
            pointingPointers={selectedPointingPointers}
            onClose={() => setSelectedNodeId(null)}
          />
        )}
      </AnimatePresence>

      {/* Main Interactive SVG Stage */}
      <svg
        id="linked-list-svg"
        className={`h-full w-full touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onClick={(e) => {
          if (!(e.target as SVGElement).closest('[data-node-card="true"]')) {
            setSelectedNodeId(null);
          }
        }}
      >
        <defs>
          {/* Standard Arrowhead */}
          <marker
            id="arrow-default"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--edge-default)" />
          </marker>

          {/* Active / Pointer Accent Arrowhead */}
          <marker
            id="arrow-active"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="7.5"
            markerHeight="7.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--edge-active)" />
          </marker>

          {/* Ghost Broken-Link Arrowhead */}
          <marker
            id="arrow-ghost"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--edge-ghost)" fillOpacity="0.7" />
          </marker>

          {/* Self-Loop Danger Arrowhead */}
          <marker
            id="arrow-danger"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 9.5 5 L 0 9 z" fill="var(--edge-selfloop)" />
          </marker>

          {/* Glow Filter for Active Pointer / Node in Dark Lab */}
          <filter id="pointer-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Empty State Visual when no nodes exist yet */}
          {snapshot.nodes.length === 0 && (
            <g transform="translate(220, 210)">
              <rect
                x="0"
                y="0"
                width="240"
                height="86"
                rx="14"
                fill="var(--bg-surface)"
                stroke="var(--border-strong)"
                strokeDasharray="6 5"
                strokeWidth="1.5"
              />
              <text
                x="120"
                y="38"
                textAnchor="middle"
                className="font-mono-code"
                fill="var(--accent-pointer)"
                fontSize="14"
                fontWeight="700"
              >
                L == NULL（空链表）
              </text>
              <text
                x="120"
                y="62"
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="12"
              >
                点击播放或单步执行观察结点动态分配
              </text>
            </g>
          )}

          {/* Layer 1: Broken-Link Ghost Trails (半透明红色虚线残影) */}
          <AnimatePresence>
            {snapshot.brokenEdges.map((edge) => {
              const fromPos = nodePositions.get(edge.fromId);
              const toPos = nodePositions.get(edge.toId);
              if (!fromPos || !toPos) return null;
              const { d, labelPos } = buildEdgePath(fromPos, toPos, edge.fromId === edge.toId);

              return (
                <motion.g
                  key={`ghost-${edge.id}-${snapshot.index}`}
                  initial={{ opacity: 0.88 }}
                  animate={{ opacity: 0.62 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35 }}
                >
                  <path
                    d={d}
                    fill="none"
                    stroke="var(--edge-ghost)"
                    strokeWidth="2.4"
                    strokeDasharray="7 5"
                    markerEnd="url(#arrow-ghost)"
                  />
                  <g transform={`translate(${labelPos.x}, ${labelPos.y})`}>
                    <rect
                      x="-34"
                      y="-10"
                      width="68"
                      height="20"
                      rx="6"
                      fill="var(--bg-panel)"
                      stroke="var(--edge-ghost)"
                      strokeWidth="1"
                      strokeOpacity="0.7"
                    />
                    <text
                      x="0"
                      y="3.5"
                      textAnchor="middle"
                      fill="var(--edge-ghost)"
                      fontSize="10"
                      fontWeight="700"
                    >
                      ✕ {edge.label ?? '断链残影'}
                    </text>
                  </g>
                </motion.g>
              );
            })}
          </AnimatePresence>

          {/* Layer 2: Active Pointer Edges (Smooth Bézier + Self-Loop Dead-Loop Arc) */}
          {snapshot.nodes.map((node) => {
            if (!node.nextId) return null;
            const fromPos = nodePositions.get(node.id);
            const toPos = nodePositions.get(node.nextId);
            if (!fromPos || !toPos) return null;

            const isSelfLoop = node.nextId === node.id;
            const isHighlighted =
              snapshot.highlightedEdge?.fromId === node.id &&
              snapshot.highlightedEdge?.toId === node.nextId;
            const isLeakedEdge = node.status === 'leaked';

            const { d, labelPos } = buildEdgePath(fromPos, toPos, isSelfLoop);

            const strokeColor = isSelfLoop
              ? 'var(--edge-selfloop)'
              : isHighlighted
                ? 'var(--edge-active)'
                : isLeakedEdge
                  ? 'var(--edge-ghost)'
                  : 'var(--edge-default)';

            const markerEnd = isSelfLoop
              ? 'url(#arrow-danger)'
              : isHighlighted
                ? 'url(#arrow-active)'
                : isLeakedEdge
                  ? 'url(#arrow-ghost)'
                  : 'url(#arrow-default)';

            return (
              <g key={`edge-${node.id}-${node.nextId}`}>
                <motion.path
                  key={`path-${node.id}-${node.nextId}-${isHighlighted ? 'hl' : 'std'}`}
                  d={d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={isSelfLoop ? 3 : isHighlighted ? 2.8 : 2}
                  strokeDasharray={isLeakedEdge ? '5 4' : undefined}
                  strokeOpacity={isLeakedEdge ? 0.52 : 1}
                  markerEnd={markerEnd}
                  filter={isHighlighted || isSelfLoop ? 'url(#pointer-glow)' : undefined}
                  initial={isHighlighted || isSelfLoop ? { pathLength: 0.12, opacity: 0.5 } : false}
                  animate={{ pathLength: 1, opacity: isLeakedEdge ? 0.52 : 1 }}
                  transition={{ duration: 0.36, ease: 'easeOut' }}
                />

                {/* Self-Loop Dead-Loop Warning Pill */}
                {isSelfLoop && (
                  <g transform={`translate(${labelPos.x}, ${labelPos.y})`}>
                    <motion.g
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                    >
                      <rect
                        x="-78"
                        y="-13"
                        width="156"
                        height="24"
                        rx="12"
                        fill="var(--accent-danger)"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        className="font-mono-code"
                        fill="#FFFFFF"
                        fontSize="10.5"
                        fontWeight="700"
                      >
                        s-&gt;next = s (自环死循环!)
                      </text>
                    </motion.g>
                  </g>
                )}
              </g>
            );
          })}

          {/* Layer 3: C LNode Dual-Box Struct Cards */}
          <AnimatePresence>
            {snapshot.nodes.map((node, idx) => {
              const pos = nodePositions.get(node.id) ?? getNodePosition(node, idx);
              const isSelected = selectedNodeId === node.id;
              const isCodeLinked = highlightedTargetNodeId === node.id;
              const isLeaked = node.status === 'leaked';
              const isSelfLoop = node.nextId === node.id;
              const borderColor = getNodeBorderColor(node.status, isCodeLinked || isSelected);
              const nextNode = node.nextId ? nodeMap.get(node.nextId) : undefined;
              const nodePointers = pointersByNode.get(node.id) ?? [];

              return (
                <motion.g
                  key={node.id}
                  data-node-card="true"
                  data-node-id={node.id}
                  data-status={node.status}
                  initial={{ opacity: 0, x: pos.x, y: pos.y - 24, scale: 0.92 }}
                  animate={{
                    opacity: isLeaked ? 0.56 : 1,
                    x: pos.x,
                    y: pos.y,
                    scale: isCodeLinked || isSelected ? 1.03 : 1,
                  }}
                  exit={{ opacity: 0, y: pos.y + 30, scale: 0.85 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedNodeId((prev) => (prev === node.id ? null : node.id));
                  }}
                  className="cursor-pointer"
                >
                  {/* Pointer Badges pointing to this node (neatly arranged above the address pill) */}
                  {nodePointers.length > 0 && (
                    <g>
                      {nodePointers.map((ptr, pIdx) => {
                        const spacing = 54;
                        const totalWidth = (nodePointers.length - 1) * spacing;
                        const px = NODE_W / 2 - totalWidth / 2 + pIdx * spacing;
                        const py = -54;
                        const ptrColor = getPointerColor(ptr.name);
                        const isPtrHl = highlightedPointer === ptr.name;

                        return (
                          <g key={ptr.name} transform={`translate(${px}, ${py})`}>
                            {/* Stem line down to address badge */}
                            <line
                              x1="0"
                              y1="14"
                              x2="0"
                              y2="37"
                              stroke={ptrColor}
                              strokeWidth={isPtrHl ? 2.6 : 1.8}
                            />
                            <polygon
                              points="-4,34 4,34 0,41"
                              fill={ptrColor}
                            />
                            {/* Pointer Tag Pill */}
                            <rect
                              x="-22"
                              y="-10"
                              width="44"
                              height="24"
                              rx="8"
                              fill={isPtrHl ? ptrColor : 'var(--bg-panel)'}
                              stroke={ptrColor}
                              strokeWidth={isPtrHl ? 2.4 : 1.8}
                              filter={isPtrHl ? 'url(#pointer-glow)' : undefined}
                            />
                            <text
                              x="0"
                              y="6"
                              textAnchor="middle"
                              className="font-mono-code"
                              fill={isPtrHl ? 'var(--text-on-accent)' : ptrColor}
                              fontSize="12"
                              fontWeight="800"
                            >
                              {ptr.name}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  )}

                  {/* Luminous outer ring when code-linked or selected */}
                  {(isCodeLinked || isSelected || node.status === 'active') && (
                    <rect
                      x="-4"
                      y="-4"
                      width={NODE_W + 8}
                      height={NODE_H + 8}
                      rx="14"
                      fill="none"
                      stroke="var(--accent-pointer)"
                      strokeWidth={isCodeLinked || isSelected ? 2.2 : 1.4}
                      strokeOpacity={isCodeLinked || isSelected ? 0.85 : 0.45}
                      filter="url(#pointer-glow)"
                    />
                  )}

                  {/* Dual-Box Main Container */}
                  <rect
                    x="0"
                    y="0"
                    width={NODE_W}
                    height={NODE_H}
                    rx="10"
                    fill={
                      isLeaked
                        ? 'var(--node-leaked-fill)'
                        : node.isHead
                          ? 'var(--node-head-fill)'
                          : 'var(--node-data-fill)'
                    }
                    stroke={borderColor}
                    strokeWidth={isLeaked || isSelected || isCodeLinked ? 2.2 : 1.6}
                    strokeDasharray={isLeaked ? '6 4' : undefined}
                  />

                  {/* Right Compartment (next field subtle background) */}
                  <path
                    d={`M ${DATA_W} 1 H ${NODE_W - 10} Q ${NODE_W - 1} 1 ${NODE_W - 1} 10 V ${NODE_H - 10} Q ${NODE_W - 1} ${NODE_H - 1} ${NODE_W - 10} ${NODE_H - 1} H ${DATA_W} Z`}
                    fill={isLeaked ? 'var(--node-leaked-fill)' : 'var(--node-next-fill)'}
                  />

                  {/* Vertical Divider between data and next */}
                  <line
                    x1={DATA_W}
                    y1="1"
                    x2={DATA_W}
                    y2={NODE_H - 1}
                    stroke={isLeaked ? 'var(--node-leaked-stroke)' : 'var(--node-divider)'}
                    strokeWidth="1.4"
                    strokeDasharray={isLeaked ? '4 3' : undefined}
                  />

                  {/* Top Address Nameplate Pill (e.g., 0x104A) */}
                  <g transform={`translate(${NODE_W / 2}, -11)`}>
                    <rect
                      x="-33"
                      y="-10"
                      width="66"
                      height="20"
                      rx="10"
                      fill="var(--bg-panel)"
                      stroke={isLeaked ? 'var(--accent-danger)' : 'var(--accent-addr-border)'}
                      strokeWidth="1.2"
                    />
                    <text
                      x="0"
                      y="3.5"
                      textAnchor="middle"
                      className="font-mono-code"
                      fill={isLeaked ? 'var(--accent-danger)' : 'var(--accent-addr)'}
                      fontSize="10.5"
                      fontWeight="700"
                    >
                      {node.address}
                    </text>
                  </g>

                  {/* Left Field: data */}
                  <text
                    x="10"
                    y="15"
                    className="font-mono-code"
                    fill="var(--text-muted)"
                    fontSize="9.5"
                    fontWeight="600"
                  >
                    data
                  </text>
                  <text
                    x={DATA_W / 2}
                    y="45"
                    textAnchor="middle"
                    className="font-mono-code"
                    fill={
                      isLeaked
                        ? 'var(--accent-danger)'
                        : node.isHead
                          ? 'var(--text-secondary)'
                          : 'var(--text-primary)'
                    }
                    fontSize={node.isHead ? '13.5' : '18'}
                    fontWeight="700"
                  >
                    {node.isHead ? 'HEAD' : String(node.data)}
                  </text>

                  {/* Right Field: next */}
                  <text
                    x={DATA_W + 9}
                    y="15"
                    className="font-mono-code"
                    fill="var(--text-muted)"
                    fontSize="9.5"
                    fontWeight="600"
                  >
                    next
                  </text>

                  {node.nextId === null ? (
                    /* Explicit NULL diagonal slash + NULL micro-label */
                    <g>
                      <line
                        x1={DATA_W + 12}
                        y1={NODE_H - 12}
                        x2={NODE_W - 12}
                        y2={24}
                        stroke="var(--text-muted)"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                      <text
                        x={DATA_W + NEXT_W / 2}
                        y={NODE_H - 4}
                        textAnchor="middle"
                        className="font-mono-code"
                        fill="var(--text-muted)"
                        fontSize="8.5"
                        fontWeight="700"
                      >
                        NULL
                      </text>
                    </g>
                  ) : (
                    /* Pointer origin socket dot + short target address hint */
                    <g>
                      <circle
                        cx={DATA_W + NEXT_W / 2}
                        cy="40"
                        r="5.5"
                        fill={
                          isSelfLoop
                            ? 'var(--accent-danger)'
                            : isLeaked
                              ? 'var(--accent-danger)'
                              : 'var(--accent-pointer)'
                        }
                        fillOpacity="0.22"
                        stroke={
                          isSelfLoop
                            ? 'var(--accent-danger)'
                            : isLeaked
                              ? 'var(--accent-danger)'
                              : 'var(--accent-pointer)'
                        }
                        strokeWidth="2"
                      />
                      <circle
                        cx={DATA_W + NEXT_W / 2}
                        cy="40"
                        r="2.2"
                        fill={
                          isSelfLoop
                            ? 'var(--accent-danger)'
                            : isLeaked
                              ? 'var(--accent-danger)'
                              : 'var(--accent-pointer)'
                        }
                      />
                      {nextNode && (
                        <text
                          x={DATA_W + NEXT_W / 2}
                          y={NODE_H - 4}
                          textAnchor="middle"
                          className="font-mono-code"
                          fill="var(--text-muted)"
                          fontSize="8"
                        >
                          {nextNode.address}
                        </text>
                      )}
                    </g>
                  )}

                  {/* Status Micro-Tag on Bottom-Left (LEAK / NEW / DEL / SELF-LOOP) */}
                  {node.tag && node.tag !== 'HEAD' && (
                    <g transform={`translate(0, ${NODE_H + 4})`}>
                      <rect
                        x="0"
                        y="0"
                        width={node.tag.length > 5 ? 74 : 48}
                        height="16"
                        rx="5"
                        fill={
                          node.status === 'leaked' || node.status === 'deleting'
                            ? 'var(--accent-danger)'
                            : 'var(--accent-pointer)'
                        }
                      />
                      <text
                        x={node.tag.length > 5 ? 37 : 24}
                        y="11"
                        textAnchor="middle"
                        className="font-mono-code"
                        fill="#FFFFFF"
                        fontSize="9"
                        fontWeight="700"
                      >
                        {node.tag}
                      </text>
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
