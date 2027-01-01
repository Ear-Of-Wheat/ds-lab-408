import { motion } from 'framer-motion';
import { Activity, CheckCircle2, ShieldCheck, ShieldOff } from 'lucide-react';
import type { Snapshot, SortingItem } from '../engine';

interface SortingCanvasProps {
  snapshot: Snapshot;
}

function getBarColors(status: SortingItem['status']) {
  switch (status) {
    case 'sorted':
      return {
        bg: 'var(--accent-completed-bg)',
        border: 'var(--accent-completed)',
        text: 'var(--accent-completed)',
      };
    case 'swapping':
      return {
        bg: 'var(--accent-danger-bg)',
        border: 'var(--accent-danger)',
        text: 'var(--accent-danger)',
      };
    case 'comparing':
      return {
        bg: 'var(--accent-code-line-bg)',
        border: 'var(--accent-code-line)',
        text: 'var(--accent-code-line)',
      };
    case 'pivot':
    case 'heap-active':
      return {
        bg: 'var(--accent-pointer-soft)',
        border: 'var(--accent-pointer)',
        text: 'var(--accent-pointer)',
      };
    case 'group':
      return {
        bg: 'var(--accent-addr-bg)',
        border: 'var(--accent-addr)',
        text: 'var(--accent-addr)',
      };
    default:
      return {
        bg: 'var(--bg-surface)',
        border: 'var(--node-stroke)',
        text: 'var(--text-primary)',
      };
  }
}

/** Compute clean complete binary tree SVG coordinates for 1-indexed HeapSort view */
function getHeapTreeNodePos(index0: number): { x: number; y: number } {
  const idx1 = index0 + 1;
  const level = Math.floor(Math.log2(idx1));
  const posInLevel = idx1 - Math.pow(2, level);
  const levelCount = Math.pow(2, level);
  const svgW = 460;
  const x = ((posInLevel + 0.5) / levelCount) * svgW;
  const y = 38 + level * 64;
  return { x, y };
}

export function SortingCanvas({ snapshot }: SortingCanvasProps) {
  const state = snapshot.sortingState;
  if (!state) return null;

  const maxAbs = Math.max(10, ...state.items.map((it) => Math.abs(it.value)));
  const pointerEntries = Object.entries(state.pointers);
  const isHeap = state.algorithm === 'heap';
  const isQuick = state.algorithm === 'quick';
  const isMerge = state.algorithm === 'merge';
  const isShell = state.algorithm === 'shell';

  return (
    <div className="canvas-textured-bg relative flex flex-1 flex-col overflow-y-auto px-4 pt-3 pb-36 select-none">
      {/* Top Row: Complexity & Stability Badge + Live Counters */}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div
          id="sorting-complexity-badge"
          className="floating-glass flex flex-wrap items-center gap-3 rounded-xl px-3.5 py-2 text-xs"
        >
          <div className="font-mono-code flex items-center gap-1.5">
            <span style={{ color: 'var(--text-muted)' }}>平均时间</span>
            <span className="font-bold" style={{ color: 'var(--accent-pointer)' }}>
              {state.complexity.timeAvg}
            </span>
          </div>
          <div className="font-mono-code flex items-center gap-1.5">
            <span style={{ color: 'var(--text-muted)' }}>最坏</span>
            <span className="font-bold" style={{ color: 'var(--accent-code-line)' }}>
              {state.complexity.timeWorst}
            </span>
          </div>
          <div className="font-mono-code flex items-center gap-1.5">
            <span style={{ color: 'var(--text-muted)' }}>空间</span>
            <span className="font-bold" style={{ color: 'var(--accent-addr)' }}>
              {state.complexity.space}
            </span>
          </div>
          <span
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold"
            style={{
              backgroundColor: state.complexity.stable
                ? 'var(--accent-completed-bg)'
                : 'var(--accent-danger-bg)',
              color: state.complexity.stable
                ? 'var(--accent-completed)'
                : 'var(--accent-danger)',
            }}
          >
            {state.complexity.stable ? <ShieldCheck size={13} /> : <ShieldOff size={13} />}
            <span>{state.complexity.stable ? '稳定排序' : '不稳定排序'}</span>
          </span>
        </div>

        <aside
          id="complexity-hud"
          className="floating-glass rounded-xl px-3 py-2"
          aria-label="排序比较与移动计数器"
        >
          <div
            className="mb-1 flex items-center gap-1.5 text-[11px] font-bold"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Activity size={13} style={{ color: 'var(--accent-pointer)' }} />
            <span>排序计数器</span>
          </div>
          <div className="font-mono-code flex items-center gap-4 text-[11px]">
            <div className="flex flex-col">
              <span style={{ color: 'var(--text-muted)' }}>比较次数</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-code-line)' }}>
                {snapshot.metrics.comparisons}
              </span>
            </div>
            <div className="flex flex-col">
              <span style={{ color: 'var(--text-muted)' }}>移动/交换</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-pointer)' }}>
                {state.movesCount}
              </span>
            </div>
          </div>
        </aside>
      </div>

      {/* Completion Alert */}
      {snapshot.alert && (
        <div
          id="sorting-alert-banner"
          className="mb-3 flex items-center gap-2 rounded-xl border px-3.5 py-2"
          style={{
            backgroundColor: 'var(--accent-completed-bg)',
            borderColor: 'var(--accent-completed-border)',
          }}
        >
          <CheckCircle2 size={17} style={{ color: 'var(--accent-completed)' }} />
          <span className="font-mono-code text-xs font-bold" style={{ color: 'var(--accent-completed)' }}>
            {snapshot.alert.title}：
          </span>
          <span className="font-mono-code text-xs" style={{ color: 'var(--text-primary)' }}>
            {snapshot.alert.message}
          </span>
        </div>
      )}

      {/* Algorithm-Specific Top Context Strip (Pivot Slot / Gap d / Active Range) */}
      {(state.pivotSlot || isShell) && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {isQuick && state.pivotSlot && (
            <div
              id="quicksort-pivot-slot"
              className="floating-glass font-mono-code flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs"
              style={{ borderColor: 'var(--accent-pointer)' }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>枢轴暂存槽 pivot =</span>
              <span
                className="rounded-lg px-2.5 py-1 text-sm font-extrabold"
                style={{
                  backgroundColor: 'var(--accent-pointer)',
                  color: 'var(--text-on-accent)',
                }}
              >
                {state.pivotSlot.value}
              </span>
              <span style={{ color: 'var(--text-muted)' }}>
                当前坑位：A[{state.pivotSlot.holeIndex}]
              </span>
            </div>
          )}

          {isShell && typeof state.gap === 'number' && (
            <div
              className="floating-glass font-mono-code flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs"
              style={{ borderColor: 'var(--accent-addr-border)' }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>当前希尔增量步长：</span>
              <span className="text-sm font-extrabold" style={{ color: 'var(--accent-addr)' }}>
                d = {state.gap}
              </span>
              {state.groupIndices && (
                <span style={{ color: 'var(--text-muted)' }}>
                  高亮同组下标：[{state.groupIndices.join(', ')}]
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main Content Grid: Dual View for HeapSort (side-by-side at >= lg), Full-Width Bar Stage for others */}
      <div
        className={`grid flex-1 gap-3 ${
          isHeap ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'
        }`}
      >
        {/* Array Bar Chart View */}
        <div
          className={`floating-glass flex flex-col justify-end rounded-2xl p-3.5 ${
            isHeap ? 'lg:col-span-6' : ''
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              {isHeap ? '顺序表数组 A[1..n] (1-indexed)' : '顺序表数组柱状图 A[0..n-1]'}
            </span>
            {state.activeRange && (
              <span className="font-mono-code text-[11px]" style={{ color: 'var(--text-muted)' }}>
                当前区间 [{state.activeRange[0]}..{state.activeRange[1]}]
              </span>
            )}
          </div>

          {/* Bars Container */}
          <div
            className={`flex items-end justify-center gap-1.5 pt-6 pb-1 ${
              isHeap ? 'min-h-[156px]' : 'min-h-[188px] gap-2'
            }`}
          >
            {state.items.map((item, idx) => {
              const colors = getBarColors(item.status);
              const maxBarPx = isHeap ? 116 : 145;
              const pct = Math.max(24, Math.round((Math.abs(item.value) / maxAbs) * maxBarPx));
              const isHole = isQuick && state.pivotSlot?.holeIndex === idx;
              const ptrsHere = pointerEntries
                .filter(([, pIdx]) => pIdx === idx)
                .map(([name]) => name);
              const displayIndex = isHeap ? idx + 1 : idx;

              return (
                <div
                  key={`bar-${idx}`}
                  className="flex flex-1 max-w-[68px] flex-col items-center gap-1"
                >
                  {/* Pointer Chips above bar */}
                  <div className="flex min-h-[22px] flex-wrap justify-center gap-0.5">
                    {ptrsHere.map((pName) => (
                      <span
                        key={pName}
                        className="font-mono-code rounded px-1.5 py-0.5 text-[10px] font-extrabold"
                        style={{
                          backgroundColor: 'var(--accent-pointer)',
                          color: 'var(--text-on-accent)',
                        }}
                      >
                        {pName}
                      </span>
                    ))}
                  </div>

                  {/* Animated Bar */}
                  <motion.div
                    layout
                    transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                    className="font-mono-code flex w-full items-start justify-center rounded-t-xl border-2 pt-1.5 text-xs font-extrabold"
                    style={{
                      height: `${pct}px`,
                      backgroundColor: isHole ? 'transparent' : colors.bg,
                      borderColor: colors.border,
                      borderStyle: isHole ? 'dashed' : 'solid',
                      color: colors.text,
                    }}
                  >
                    {isHole ? '坑' : item.value}
                  </motion.div>

                  {/* Index label */}
                  <span
                    className="font-mono-code text-[10.5px] font-semibold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    [{displayIndex}]
                  </span>
                </div>
              );
            })}
          </div>

          {/* Auxiliary Array B[] (MergeSort) */}
          {isMerge && state.auxArray && (
            <div
              id="mergesort-aux-array"
              className="mt-4 rounded-xl border p-3"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="mb-2 text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
                辅助归并数组 B[0..{state.auxArray.length - 1}]
              </div>
              <div className="flex justify-center gap-2">
                {state.auxArray.map((val, idx) => {
                  const isActive = state.auxActiveIndex === idx;
                  return (
                    <div
                      key={`aux-${idx}`}
                      className="flex flex-1 max-w-[68px] flex-col items-center gap-0.5"
                    >
                      <div
                        className="font-mono-code flex h-10 w-full items-center justify-center rounded-lg border text-xs font-extrabold"
                        style={{
                          backgroundColor: isActive
                            ? 'var(--accent-code-line-bg)'
                            : val !== null
                              ? 'var(--bg-surface)'
                              : 'transparent',
                          borderColor: isActive
                            ? 'var(--accent-code-line)'
                            : val !== null
                              ? 'var(--border-strong)'
                              : 'var(--border-subtle)',
                          color: isActive
                            ? 'var(--accent-code-line)'
                            : val !== null
                              ? 'var(--text-primary)'
                              : 'var(--text-muted)',
                        }}
                      >
                        {val === null ? '—' : val}
                      </div>
                      <span className="font-mono-code text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                        B[{idx}]
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* HeapSort Synchronized Complete Binary Tree View */}
        {isHeap && (
          <div
            id="heapsort-tree-view"
            className="floating-glass flex flex-col rounded-2xl p-3.5 lg:col-span-6"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                完全二叉树同步视图（左子 2i · 右子 2i+1）
              </span>
              <span className="font-mono-code text-[11px]" style={{ color: 'var(--accent-pointer)' }}>
                当前堆规模 len = {state.heapSize ?? 0}
              </span>
            </div>

            <svg viewBox="0 0 460 250" className="min-h-[210px] w-full flex-1">
              {/* Edges from parent i to children 2i, 2i+1 */}
              {state.items.map((_, idx0) => {
                const idx1 = idx0 + 1;
                const parentIdx0 = Math.floor(idx1 / 2) - 1;
                if (parentIdx0 < 0) return null;
                const pPos = getHeapTreeNodePos(parentIdx0);
                const cPos = getHeapTreeNodePos(idx0);
                const inHeap = idx1 <= (state.heapSize ?? 0);
                return (
                  <line
                    key={`heap-edge-${idx1}`}
                    x1={pPos.x}
                    y1={pPos.y}
                    x2={cPos.x}
                    y2={cPos.y}
                    stroke={inHeap ? 'var(--edge-default)' : 'var(--border-subtle)'}
                    strokeWidth={inHeap ? 2 : 1.3}
                    strokeDasharray={inHeap ? undefined : '4 4'}
                  />
                );
              })}

              {/* Nodes */}
              {state.items.map((item, idx0) => {
                const idx1 = idx0 + 1;
                const pos = getHeapTreeNodePos(idx0);
                const colors = getBarColors(item.status);
                const inHeap = idx1 <= (state.heapSize ?? 0);
                return (
                  <g key={`heap-node-${idx1}`} transform={`translate(${pos.x}, ${pos.y})`}>
                    <circle
                      cx="0"
                      cy="0"
                      r="20"
                      fill={colors.bg}
                      stroke={colors.border}
                      strokeWidth="2.2"
                      opacity={inHeap || item.status === 'sorted' ? 1 : 0.65}
                    />
                    <text
                      x="0"
                      y="5"
                      textAnchor="middle"
                      className="font-mono-code"
                      fill={colors.text}
                      fontSize="13"
                      fontWeight="800"
                    >
                      {item.value}
                    </text>
                    <text
                      x="0"
                      y="-24"
                      textAnchor="middle"
                      className="font-mono-code"
                      fill="var(--text-muted)"
                      fontSize="9.5"
                      fontWeight="700"
                    >
                      [{idx1}]
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}
