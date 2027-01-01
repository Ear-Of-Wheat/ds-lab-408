import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BTREE_KEY_W,
  BTREE_NODE_H,
  BTREE_PTR_W,
} from '../algorithms/bTree';
import type { BTreeNodeSnapshot, Snapshot } from '../engine';
import { QuizCheckpointCard } from './QuizCheckpointCard';

interface BTreeCanvasProps {
  snapshot: Snapshot;
  quizMode: boolean;
  activeQuizSelected: string | null;
  showQuizCard: boolean;
  onSelectQuizOption: (option: string) => void;
  onContinueAfterQuiz: () => void;
}

interface Point {
  x: number;
  y: number;
}

function getBTreeStroke(status: BTreeNodeSnapshot['status']): string {
  switch (status) {
    case 'overflow':
      return 'var(--accent-danger)';
    case 'active':
    case 'new':
      return 'var(--accent-pointer)';
    case 'visiting':
      return 'var(--accent-code-line)';
    case 'completed':
      return 'var(--accent-completed)';
    default:
      return 'var(--node-stroke)';
  }
}

export function BTreeCanvas({
  snapshot,
  quizMode,
  activeQuizSelected,
  showQuizCard,
  onSelectQuizOption,
  onContinueAfterQuiz,
}: BTreeCanvasProps) {
  const state = snapshot.bTreeState;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState<number>(1);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragOrigin = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const nodeMap = useMemo(
    () => new Map((state?.nodes ?? []).map((n) => [n.id, n])),
    [state?.nodes],
  );

  const contentBounds = useMemo(() => {
    if (!state || state.nodes.length === 0) {
      return { minX: 200, maxX: 720, minY: 40, maxY: 320 };
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of state.nodes) {
      minX = Math.min(minX, n.x - n.width / 2 - 28);
      maxX = Math.max(maxX, n.x + n.width / 2 + 28);
      minY = Math.min(minY, n.y - 44);
      maxY = Math.max(maxY, n.y + BTREE_NODE_H + 34);
    }
    return { minX, maxX, minY, maxY };
  }, [state]);

  const handleFitView = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 50 || rect.height < 50) return;

    const availW = Math.max(240, rect.width - 56);
    const availH = Math.max(180, rect.height - 295); // clear HUD, alert/quiz, and bottom timeline
    const contentW = Math.max(260, contentBounds.maxX - contentBounds.minX);
    const contentH = Math.max(160, contentBounds.maxY - contentBounds.minY);

    const targetZoom = Math.min(1.06, Math.max(0.42, Math.min(availW / contentW, availH / contentH)));
    const cx = (contentBounds.minX + contentBounds.maxX) / 2;
    const cy = (contentBounds.minY + contentBounds.maxY) / 2;
    const viewCenterY = 166 + availH / 2;

    setZoom(Number(targetZoom.toFixed(2)));
    setPan({
      x: rect.width / 2 - cx * targetZoom,
      y: viewCenterY - cy * targetZoom,
    });
  }, [contentBounds]);

  const fitRef = useRef(handleFitView);
  fitRef.current = handleFitView;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let rafId = 0;
    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => fitRef.current());
    });
    observer.observe(el);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  // Re-fit smoothly whenever node count or order changes
  const prevKeyRef = useRef<string>('');
  useEffect(() => {
    const sig = `${state?.order ?? 0}-${state?.nodes.length ?? 0}-${state?.height ?? 0}`;
    if (prevKeyRef.current !== sig) {
      prevKeyRef.current = sig;
      const t = window.setTimeout(() => handleFitView(), 30);
      return () => window.clearTimeout(t);
    }
  }, [state?.order, state?.nodes.length, state?.height, handleFitView]);

  if (!state) return null;

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    setIsDragging(true);
    dragOrigin.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging || !dragOrigin.current) return;
    setPan({
      x: dragOrigin.current.panX + (e.clientX - dragOrigin.current.x),
      y: dragOrigin.current.panY + (e.clientY - dragOrigin.current.y),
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
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = Math.min(2.0, Math.max(0.38, zoom * factor));
    const ratio = nextZoom / zoom;
    setZoom(nextZoom);
    setPan({
      x: mx - (mx - pan.x) * ratio,
      y: my - (my - pan.y) * ratio,
    });
  };

  return (
    <div
      ref={containerRef}
      className="canvas-textured-bg relative flex-1 overflow-hidden select-none"
    >
      {/* Top-Left Zoom & Fit Controls + Order Spec Pill */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5">
        <div className="floating-glass flex items-center gap-1 rounded-xl p-1">
          <button
            id="btn-btree-zoom-in"
            type="button"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
            aria-label="放大画布"
            className="flex h-11 w-11 items-center justify-center rounded-lg cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <ZoomIn size={17} />
          </button>
          <button
            id="btn-btree-zoom-out"
            type="button"
            onClick={() => setZoom((z) => Math.max(0.38, Number((z - 0.15).toFixed(2))))}
            aria-label="缩小画布"
            className="flex h-11 w-11 items-center justify-center rounded-lg cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <ZoomOut size={17} />
          </button>
          <button
            id="btn-btree-fit-view"
            type="button"
            onClick={handleFitView}
            aria-label="一键居中适配"
            className="flex h-11 w-11 items-center justify-center rounded-lg cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <Maximize2 size={16} />
          </button>
        </div>

        <span
          className="floating-glass font-mono-code hidden rounded-xl px-2.5 py-2 text-[11px] font-semibold xl:inline-block"
          style={{ color: 'var(--text-secondary)' }}
        >
          m={state.order} · 关键字范围 [{Math.ceil(state.order / 2) - 1}, {state.order - 1}] · 溢出上移第 ⌈m/2⌉={Math.ceil(state.order / 2)} 个
        </span>
      </div>

      {/* Top-Right Complexity HUD */}
      <aside
        id="complexity-hud"
        aria-label="B 树状态与复杂度计数器"
        className="floating-glass absolute top-3 right-3 z-20 rounded-xl px-3 py-2"
      >
        <div
          className="mb-1 flex items-center gap-1.5 text-[11px] font-bold"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Activity size={13} style={{ color: 'var(--accent-pointer)' }} />
          <span>B 树仪表盘</span>
        </div>
        <div className="font-mono-code grid grid-cols-4 gap-x-3 text-[11px]">
          <div className="flex flex-col">
            <span style={{ color: 'var(--text-muted)' }}>树高</span>
            <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-pointer)' }}>
              {state.height}
            </span>
          </div>
          <div className="flex flex-col">
            <span style={{ color: 'var(--text-muted)' }}>分裂</span>
            <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-danger)' }}>
              {state.splitCount}
            </span>
          </div>
          <div className="flex flex-col">
            <span style={{ color: 'var(--text-muted)' }}>比较</span>
            <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-code-line)' }}>
              {snapshot.metrics.comparisons}
            </span>
          </div>
          <div className="flex flex-col">
            <span style={{ color: 'var(--text-muted)' }}>节点</span>
            <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-completed)' }}>
              {state.nodes.length}
            </span>
          </div>
        </div>
      </aside>

      {/* Top-Center: 408 Quiz Checkpoint Card OR Alert Banner */}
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
            id="btree-alert-banner"
            role="alert"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="pointer-events-auto absolute top-[88px] left-1/2 z-20 flex w-[90%] max-w-lg -translate-x-1/2 items-start gap-2.5 rounded-2xl border px-4 py-2.5 shadow-lg"
            style={{
              backgroundColor:
                snapshot.alert.type === 'warning'
                  ? 'var(--accent-danger-bg)'
                  : 'var(--accent-completed-bg)',
              borderColor:
                snapshot.alert.type === 'warning'
                  ? 'var(--accent-danger-border)'
                  : 'var(--accent-completed-border)',
              backdropFilter: 'blur(12px)',
            }}
          >
            {snapshot.alert.type === 'warning' ? (
              <AlertTriangle size={18} className="mt-0.5 shrink-0 animate-pulse" style={{ color: 'var(--accent-danger)' }} />
            ) : (
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" style={{ color: 'var(--accent-completed)' }} />
            )}
            <div>
              <div
                className="font-mono-code text-xs font-bold"
                style={{
                  color:
                    snapshot.alert.type === 'warning'
                      ? 'var(--accent-danger)'
                      : 'var(--accent-completed)',
                }}
              >
                {snapshot.alert.title}
              </div>
              <p className="text-xs" style={{ color: 'var(--text-primary)' }}>
                {snapshot.alert.message}
              </p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Interactive SVG Stage */}
      <svg
        id="btree-svg-canvas"
        className={`h-full w-full touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
      >
        <defs>
          <marker
            id="btree-arrow"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto"
          >
            <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--edge-default)" />
          </marker>
        </defs>

        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {state.nodes.length === 0 && (
            <g transform="translate(335, 160)">
              <rect
                x="0"
                y="0"
                width="250"
                height="80"
                rx="14"
                fill="var(--bg-surface)"
                stroke="var(--border-strong)"
                strokeDasharray="6 5"
                strokeWidth="1.5"
              />
              <text
                x="125"
                y="36"
                textAnchor="middle"
                className="font-mono-code"
                fill="var(--accent-pointer)"
                fontSize="14"
                fontWeight="700"
              >
                T == NULL（空 B 树）
              </text>
              <text x="125" y="58" textAnchor="middle" fill="var(--text-muted)" fontSize="12">
                选择 3 阶 / 5 阶预设或点击「从头演练」
              </text>
            </g>
          )}

          {/* Layer 1: Multi-Way Subtree Pointer Edges (from exact ptr[i] socket to child top center) */}
          {state.nodes.map((node) => {
            if (node.childIds.length === 0) return null;
            const leftEdgeX = node.x - node.width / 2;

            return node.childIds.map((cid, ptrIdx) => {
              const child = nodeMap.get(cid);
              if (!child) return null;
              const startX = leftEdgeX + ptrIdx * (BTREE_KEY_W + BTREE_PTR_W) + BTREE_PTR_W / 2;
              const startY = node.y + BTREE_NODE_H - 4;
              const endX = child.x;
              const endY = child.y - 6;
              const midY = (startY + endY) / 2;
              const d = `M ${startX} ${startY} C ${startX} ${midY}, ${endX} ${midY}, ${endX} ${endY}`;

              return (
                <motion.path
                  key={`btedge-${node.id}-${cid}`}
                  d={d}
                  fill="none"
                  stroke="var(--edge-default)"
                  strokeWidth="1.8"
                  markerEnd="url(#btree-arrow)"
                  initial={{ d }}
                  animate={{ d }}
                  transition={{ type: 'spring', stiffness: 220, damping: 26 }}
                />
              );
            });
          })}

          {/* Layer 2: Multi-Key B-Tree Struct Nodes */}
          <AnimatePresence>
            {state.nodes.map((node) => {
              const slotCount = Math.max(state.order - 1, node.keys.length);
              const isOverflow = node.status === 'overflow';
              const stroke = getBTreeStroke(node.status);
              const halfW = node.width / 2;

              return (
                <motion.g
                  key={node.id}
                  data-btree-node={node.id}
                  data-status={node.status}
                  initial={{ opacity: 0, x: node.x, y: node.y - 24, scale: 0.9 }}
                  animate={{ opacity: 1, x: node.x, y: node.y, scale: isOverflow ? 1.04 : 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ type: 'spring', stiffness: 210, damping: 24 }}
                >
                  {/* Top Address Badge */}
                  <g transform="translate(0, -12)">
                    <rect
                      x="-28"
                      y="-9"
                      width="56"
                      height="18"
                      rx="9"
                      fill="var(--bg-panel)"
                      stroke={isOverflow ? 'var(--accent-danger)' : 'var(--accent-addr-border)'}
                      strokeWidth="1.1"
                    />
                    <text
                      x="0"
                      y="3.5"
                      textAnchor="middle"
                      className="font-mono-code"
                      fill={isOverflow ? 'var(--accent-danger)' : 'var(--accent-addr)'}
                      fontSize="9.5"
                      fontWeight="700"
                    >
                      {node.address}
                    </text>
                  </g>

                  {/* Outer Struct Container */}
                  <rect
                    x={-halfW}
                    y="0"
                    width={node.width}
                    height={BTREE_NODE_H}
                    rx="10"
                    fill={isOverflow ? 'var(--accent-danger-bg)' : 'var(--node-fill)'}
                    stroke={stroke}
                    strokeWidth={isOverflow ? 2.5 : 1.8}
                    strokeDasharray={isOverflow ? '6 4' : undefined}
                  />

                  {/* Interleaved Pointer Slots (m) and Key Slots (m-1 or m when overflowing) */}
                  {Array.from({ length: slotCount + 1 }).map((_, ptrIdx) => {
                    const px = -halfW + ptrIdx * (BTREE_KEY_W + BTREE_PTR_W);
                    const hasChild = ptrIdx < node.childIds.length;
                    return (
                      <g key={`ptr-${ptrIdx}`}>
                        {/* Pointer slot divider */}
                        {ptrIdx > 0 && (
                          <line
                            x1={px}
                            y1="1"
                            x2={px}
                            y2={BTREE_NODE_H - 1}
                            stroke="var(--node-divider)"
                            strokeWidth="1"
                          />
                        )}
                        <rect
                          x={px + 0.5}
                          y="1"
                          width={BTREE_PTR_W - 1}
                          height={BTREE_NODE_H - 2}
                          rx={ptrIdx === 0 || ptrIdx === slotCount ? 6 : 0}
                          fill="var(--node-next-fill)"
                          fillOpacity="0.85"
                        />
                        {/* Pointer socket dot */}
                        <circle
                          cx={px + BTREE_PTR_W / 2}
                          cy={BTREE_NODE_H - 12}
                          r="2.8"
                          fill={hasChild ? 'var(--accent-pointer)' : 'var(--text-muted)'}
                          opacity={hasChild ? 1 : 0.35}
                        />
                      </g>
                    );
                  })}

                  {/* Key Cells */}
                  {Array.from({ length: slotCount }).map((_, keyIdx) => {
                    const kx = -halfW + BTREE_PTR_W + keyIdx * (BTREE_KEY_W + BTREE_PTR_W);
                    const hasKey = keyIdx < node.keys.length;
                    const keyVal = hasKey ? node.keys[keyIdx] : null;
                    const isPromote = node.promoteKeyIndex === keyIdx;
                    const isHighlight = node.highlightKeyIndex === keyIdx;

                    return (
                      <g key={`key-${keyIdx}`}>
                        <line
                          x1={kx}
                          y1="1"
                          x2={kx}
                          y2={BTREE_NODE_H - 1}
                          stroke="var(--node-divider)"
                          strokeWidth="1"
                        />
                        {(isPromote || isHighlight) && (
                          <rect
                            x={kx + 2}
                            y="3"
                            width={BTREE_KEY_W - 4}
                            height={BTREE_NODE_H - 6}
                            rx="6"
                            fill={isPromote ? 'var(--accent-danger)' : 'var(--accent-pointer-soft)'}
                            stroke={isPromote ? 'var(--accent-code-line)' : 'var(--accent-pointer)'}
                            strokeWidth={isPromote ? 2 : 1.5}
                          />
                        )}
                        <text
                          x={kx + BTREE_KEY_W / 2}
                          y="27"
                          textAnchor="middle"
                          className="font-mono-code"
                          fill={
                            isPromote
                              ? '#FFFFFF'
                              : isHighlight
                                ? 'var(--accent-pointer)'
                                : hasKey
                                  ? 'var(--text-primary)'
                                  : 'var(--text-muted)'
                          }
                          fontSize={hasKey ? '13.5' : '11'}
                          fontWeight="800"
                        >
                          {hasKey ? String(keyVal) : '·'}
                        </text>

                        {/* Promote Up-Arrow Pill above middle key during overflow */}
                        {isPromote && (
                          <g transform={`translate(${kx + BTREE_KEY_W / 2}, ${BTREE_NODE_H + 14})`}>
                            <rect
                              x="-25"
                              y="-9"
                              width="50"
                              height="18"
                              rx="9"
                              fill="var(--accent-danger)"
                            />
                            <text
                              x="0"
                              y="3"
                              textAnchor="middle"
                              className="font-mono-code"
                              fill="#FFFFFF"
                              fontSize="9.5"
                              fontWeight="800"
                            >
                              ↑ 上移
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </motion.g>
              );
            })}
          </AnimatePresence>
        </g>
      </svg>
    </div>
  );
}
