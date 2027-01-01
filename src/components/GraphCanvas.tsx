import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, CheckCircle2, Move, RotateCcw, Sigma } from 'lucide-react';
import type { Snapshot } from '../engine';
import { QuizCheckpointCard } from './QuizCheckpointCard';

interface GraphCanvasProps {
  snapshot: Snapshot;
  presetId: string;
  quizMode: boolean;
  activeQuizSelected: string | null;
  showQuizCard: boolean;
  onSelectQuizOption: (option: string) => void;
  onContinueAfterQuiz: () => void;
}

const VERTEX_R = 24;

function fmtVal(val: number | null): string {
  return val === null ? '∞' : String(val);
}

export function GraphCanvas({
  snapshot,
  presetId,
  quizMode,
  activeQuizSelected,
  showQuizCard,
  onSelectQuizOption,
  onContinueAfterQuiz,
}: GraphCanvasProps) {
  const state = snapshot.graphState;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [customPositions, setCustomPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);

  // Reset dragged vertex positions whenever preset changes
  useEffect(() => {
    setCustomPositions({});
  }, [presetId]);

  const vertexPosMap = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    if (!state) return map;
    for (const v of state.vertices) {
      map.set(v.id, customPositions[v.id] ?? { x: v.x, y: v.y });
    }
    return map;
  }, [state, customPositions]);

  // Detect bidirectional directed pairs (e.g., V1->V4 and V4->V1) so arrows curve apart cleanly
  const bidirectionalPairs = useMemo(() => {
    const set = new Set<string>();
    if (!state || !state.directed) return set;
    for (const e1 of state.edges) {
      if (state.edges.some((e2) => e2.from === e1.to && e2.to === e1.from)) {
        set.add(`${e1.from}->${e1.to}`);
      }
    }
    return set;
  }, [state]);

  if (!state) return null;

  const isDijkstra = state.algorithm === 'dijkstra';

  const toSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 200, y: 200 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 200, y: 200 };
    const svgPt = pt.matrixTransform(ctm.inverse());
    return {
      x: Math.max(40, Math.min(600, Math.round(svgPt.x))),
      y: Math.max(40, Math.min(365, Math.round(svgPt.y))),
    };
  };

  const handleVertexPointerDown = (e: React.PointerEvent<SVGGElement>, id: string) => {
    e.stopPropagation();
    setDraggingId(id);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId) return;
    const pt = toSvgCoords(e.clientX, e.clientY);
    setCustomPositions((prev) => ({ ...prev, [draggingId]: pt }));
  };

  const handleSvgPointerUp = () => {
    if (draggingId) setDraggingId(null);
  };

  return (
    <div className="canvas-textured-bg relative flex flex-1 flex-col overflow-hidden px-3 pt-3 pb-36 select-none">
      {/* Top Bar: MST Total Weight / Drag Hint (Left) + Complexity HUD (Right) */}
      <div className="z-20 mb-2 flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {!isDijkstra && (
            <div
              id="prim-mst-weight-badge"
              className="floating-glass flex items-center gap-2 rounded-xl px-3 py-2"
            >
              <Sigma size={16} style={{ color: 'var(--accent-completed)' }} />
              <div className="font-mono-code text-xs">
                <span style={{ color: 'var(--text-secondary)' }}>MST 总权值：</span>
                <span className="text-sm font-extrabold" style={{ color: 'var(--accent-completed)' }}>
                  {state.mstTotalWeight ?? 0}
                </span>
                <span className="ml-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  ({state.mstEdgeCount ?? 0}/{state.vertices.length - 1} 边)
                </span>
              </div>
            </div>
          )}

          <div className="floating-glass flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <Move size={13} style={{ color: 'var(--accent-pointer)' }} />
            <span>可自由拖拽顶点调整图布局</span>
            {Object.keys(customPositions).length > 0 && (
              <button
                type="button"
                onClick={() => setCustomPositions({})}
                title="恢复默认顶点布局"
                className="ml-1 flex h-8 w-8 items-center justify-center rounded-md border cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <RotateCcw size={13} />
              </button>
            )}
          </div>
        </div>

        <aside
          id="complexity-hud"
          className="floating-glass rounded-xl px-3 py-2"
          aria-label="图论算法复杂度统计"
        >
          <div
            className="mb-1 flex items-center gap-1.5 text-[11px] font-bold"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Activity size={13} style={{ color: 'var(--accent-pointer)' }} />
            <span>复杂度仪表盘</span>
          </div>
          <div className="font-mono-code flex items-center gap-4 text-[11px]">
            <div className="flex flex-col">
              <span style={{ color: 'var(--text-muted)' }}>轮次</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-pointer)' }}>
                {state.round}
              </span>
            </div>
            <div className="flex flex-col">
              <span style={{ color: 'var(--text-muted)' }}>比较次数</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-code-line)' }}>
                {snapshot.metrics.comparisons}
              </span>
            </div>
            <div className="flex flex-col">
              <span style={{ color: 'var(--text-muted)' }}>松弛/更新</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-completed)' }}>
                {snapshot.metrics.pointerHops}
              </span>
            </div>
          </div>
        </aside>
      </div>

      {/* Top-Center: 408 Quiz Checkpoint Card OR Completion Banner */}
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
            key={snapshot.alert.title}
            id="graph-alert-banner"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="pointer-events-auto absolute top-[84px] left-1/2 z-20 flex w-[90%] max-w-lg -translate-x-1/2 items-start gap-2 rounded-2xl border px-4 py-2.5 shadow-lg"
            style={{
              backgroundColor: 'var(--accent-completed-bg)',
              borderColor: 'var(--accent-completed-border)',
              backdropFilter: 'blur(12px)',
            }}
          >
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" style={{ color: 'var(--accent-completed)' }} />
            <div>
              <div className="font-mono-code text-xs font-bold" style={{ color: 'var(--accent-completed)' }}>
                {snapshot.alert.title}
              </div>
              <p className="font-mono-code text-xs" style={{ color: 'var(--text-primary)' }}>
                {snapshot.alert.message}
              </p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Interactive SVG Graph Stage */}
      <div className="relative min-h-0 flex-1">
        <svg
          ref={svgRef}
          id="graph-svg-canvas"
          viewBox="0 0 640 400"
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full touch-none"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
        >
          <defs>
            <marker
              id="graph-arrow-default"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--edge-default)" />
            </marker>
            <marker
              id="graph-arrow-relaxed"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="7.5"
              markerHeight="7.5"
              orient="auto"
            >
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--accent-code-line)" />
            </marker>
            <marker
              id="graph-arrow-tree"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="7.5"
              markerHeight="7.5"
              orient="auto"
            >
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--accent-completed)" />
            </marker>
          </defs>

          {/* Edges Layer */}
          {state.edges.map((edge) => {
            const p1 = vertexPosMap.get(edge.from);
            const p2 = vertexPosMap.get(edge.to);
            if (!p1 || !p2) return null;

            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const dist = Math.hypot(dx, dy) || 1;
            const ux = dx / dist;
            const uy = dy / dist;
            const nx = -uy;
            const ny = ux;

            const isBidir = bidirectionalPairs.has(`${edge.from}->${edge.to}`);
            const curveAmp = isBidir ? 22 : 0;

            const sx = p1.x + ux * (VERTEX_R + 2) + nx * (curveAmp * 0.28);
            const sy = p1.y + uy * (VERTEX_R + 2) + ny * (curveAmp * 0.28);
            const ex = p2.x - ux * (VERTEX_R + (state.directed ? 9 : 2)) + nx * (curveAmp * 0.28);
            const ey = p2.y - uy * (VERTEX_R + (state.directed ? 9 : 2)) + ny * (curveAmp * 0.28);

            const cx = (sx + ex) / 2 + nx * curveAmp;
            const cy = (sy + ey) / 2 + ny * curveAmp;
            const d = `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`;
            const labelX = 0.25 * sx + 0.5 * cx + 0.25 * ex;
            const labelY = 0.25 * sy + 0.5 * cy + 0.25 * ey;

            const isTree = edge.status === 'tree';
            const isRelaxed = edge.status === 'relaxed' || edge.status === 'checking';
            const stroke = isRelaxed
              ? 'var(--accent-code-line)'
              : isTree
                ? 'var(--accent-completed)'
                : 'var(--edge-default)';
            const marker = state.directed
              ? isRelaxed
                ? 'url(#graph-arrow-relaxed)'
                : isTree
                  ? 'url(#graph-arrow-tree)'
                  : 'url(#graph-arrow-default)'
              : undefined;

            return (
              <g key={edge.id}>
                <path
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isRelaxed ? 3.4 : isTree ? 3 : 1.9}
                  strokeOpacity={isTree || isRelaxed ? 1 : 0.75}
                  markerEnd={marker}
                />
                <g transform={`translate(${labelX}, ${labelY})`}>
                  <rect
                    x="-13"
                    y="-10"
                    width="26"
                    height="20"
                    rx="10"
                    fill={
                      isRelaxed
                        ? 'var(--accent-code-line)'
                        : isTree
                          ? 'var(--accent-completed)'
                          : 'var(--bg-panel)'
                    }
                    stroke={stroke}
                    strokeWidth="1.2"
                  />
                  <text
                    x="0"
                    y="3.5"
                    textAnchor="middle"
                    className="font-mono-code"
                    fill={isRelaxed || isTree ? '#FFFFFF' : 'var(--text-primary)'}
                    fontSize="11"
                    fontWeight="800"
                  >
                    {edge.weight}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Vertices Layer (Draggable!) */}
          {state.vertices.map((v) => {
            const pos = vertexPosMap.get(v.id) ?? { x: v.x, y: v.y };
            const isCurrent = v.status === 'current';
            const isSettled = v.status === 'settled';
            const isCandidate = v.status === 'candidate';
            const tableRow = state.table.find((t) => t.vertexId === v.id);

            const stroke = isCurrent
              ? 'var(--accent-pointer)'
              : isSettled
                ? 'var(--accent-completed)'
                : isCandidate
                  ? 'var(--accent-code-line)'
                  : 'var(--node-stroke)';
            const fill = isCurrent
              ? 'var(--accent-pointer-soft)'
              : isSettled
                ? 'var(--accent-completed-bg)'
                : 'var(--node-fill)';

            return (
              <g
                key={v.id}
                data-graph-vertex={v.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                onPointerDown={(e) => handleVertexPointerDown(e, v.id)}
                className="cursor-grab active:cursor-grabbing"
              >
                {isCurrent && (
                  <circle
                    cx="0"
                    cy="0"
                    r={VERTEX_R + 6}
                    fill="none"
                    stroke="var(--accent-pointer)"
                    strokeWidth="2.2"
                    strokeDasharray="5 3"
                  />
                )}
                <circle cx="0" cy="0" r={VERTEX_R} fill={fill} stroke={stroke} strokeWidth="2.4" />
                <text
                  x="0"
                  y="5"
                  textAnchor="middle"
                  className="font-mono-code"
                  fill="var(--text-primary)"
                  fontSize="14"
                  fontWeight="800"
                >
                  {v.label}
                </text>
                {/* Live dist / lowCost tag below vertex */}
                {tableRow && (
                  <g transform="translate(0, 34)">
                    <rect
                      x="-22"
                      y="-9"
                      width="44"
                      height="18"
                      rx="9"
                      fill="var(--bg-panel)"
                      stroke={tableRow.justUpdated ? 'var(--accent-code-line)' : 'var(--border-subtle)'}
                      strokeWidth="1.2"
                    />
                    <text
                      x="0"
                      y="3.5"
                      textAnchor="middle"
                      className="font-mono-code"
                      fill={
                        tableRow.justUpdated
                          ? 'var(--accent-code-line)'
                          : tableRow.distOrCost === null
                            ? 'var(--text-muted)'
                            : 'var(--accent-pointer)'
                      }
                      fontSize="10"
                      fontWeight="800"
                    >
                      {fmtVal(tableRow.distOrCost)}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* 408 Exam Standard 3-Row Status Table (final[]/dist[]/path[] OR isJoin[]/lowCost[]/parent[]) */}
      <div
        id="graph-status-table"
        className="floating-glass z-20 mt-2 overflow-x-auto rounded-2xl p-2.5"
      >
        <table className="font-mono-code w-full border-collapse text-center text-xs">
          <thead>
            <tr>
              <th
                className="w-28 border px-2 py-1.5 text-left text-[11px] font-bold"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--text-secondary)',
                }}
              >
                顶点 V
              </th>
              {state.table.map((row) => (
                <th
                  key={row.vertexId}
                  className="border px-2 py-1.5 font-extrabold"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: row.isCurrent
                      ? 'var(--accent-pointer-soft)'
                      : 'var(--bg-elevated)',
                    color: row.isCurrent ? 'var(--accent-pointer)' : 'var(--text-primary)',
                  }}
                >
                  {row.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {/* Row 1: final[] / isJoin[] */}
            <tr>
              <th
                className="border px-2 py-1.5 text-left text-[11px] font-bold"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--accent-completed)',
                }}
              >
                {isDijkstra ? 'final[]' : 'isJoin[]'}
              </th>
              {state.table.map((row) => (
                <td
                  key={`s-${row.vertexId}`}
                  className="border px-2 py-1.5 font-bold"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: row.settled ? 'var(--accent-completed-bg)' : 'var(--bg-input)',
                    color: row.settled ? 'var(--accent-completed)' : 'var(--text-muted)',
                  }}
                >
                  {row.settled ? 'true' : 'false'}
                </td>
              ))}
            </tr>

            {/* Row 2: dist[] / lowCost[] with old -> new highlight! */}
            <tr>
              <th
                className="border px-2 py-1.5 text-left text-[11px] font-bold"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--accent-pointer)',
                }}
              >
                {isDijkstra ? 'dist[]' : 'lowCost[]'}
              </th>
              {state.table.map((row) => (
                <td
                  key={`d-${row.vertexId}`}
                  className="border px-2 py-1.5 font-extrabold"
                  style={{
                    borderColor: row.justUpdated
                      ? 'var(--accent-code-line-border)'
                      : 'var(--border-subtle)',
                    backgroundColor: row.justUpdated
                      ? 'var(--accent-code-line-bg)'
                      : 'var(--bg-input)',
                    color: row.justUpdated
                      ? 'var(--accent-code-line)'
                      : row.distOrCost === null
                        ? 'var(--text-muted)'
                        : 'var(--text-primary)',
                  }}
                >
                  {row.justUpdated && row.prevDistOrCost !== undefined ? (
                    <span>
                      <span className="line-through opacity-60">{fmtVal(row.prevDistOrCost)}</span>
                      <span className="mx-1">→</span>
                      <span>{fmtVal(row.distOrCost)}</span>
                    </span>
                  ) : (
                    fmtVal(row.distOrCost)
                  )}
                </td>
              ))}
            </tr>

            {/* Row 3: path[] / parent[] */}
            <tr>
              <th
                className="border px-2 py-1.5 text-left text-[11px] font-bold"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--accent-addr)',
                }}
              >
                {isDijkstra ? 'path[]' : 'parent[]'}
              </th>
              {state.table.map((row) => (
                <td
                  key={`p-${row.vertexId}`}
                  className="border px-2 py-1.5 font-semibold"
                  style={{
                    borderColor: row.justUpdated
                      ? 'var(--accent-code-line-border)'
                      : 'var(--border-subtle)',
                    backgroundColor: row.justUpdated
                      ? 'var(--accent-code-line-bg)'
                      : 'var(--bg-input)',
                    color: row.parentOrPath ? 'var(--accent-addr)' : 'var(--text-muted)',
                  }}
                >
                  {row.parentOrPath ?? '-1'}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
