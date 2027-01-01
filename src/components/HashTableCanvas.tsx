import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  Calculator,
  CheckCircle2,
  MousePointerClick,
  XCircle,
} from 'lucide-react';
import type { Snapshot } from '../engine';

interface HashTableCanvasProps {
  snapshot: Snapshot;
}

interface HighlightedAslSelection {
  kind: 'success' | 'fail';
  label: string;
  pathIndices: readonly number[];
  targetKey?: number;
}

export function HashTableCanvas({ snapshot }: HashTableCanvasProps) {
  const state = snapshot.hashTableState;
  const [aslHighlight, setAslHighlight] = useState<HighlightedAslSelection | null>(null);

  // Clear custom ASL highlight when mode, table size, or divisor changes
  useEffect(() => {
    setAslHighlight(null);
  }, [state?.mode, state?.tableSize, state?.divisor, state?.action]);

  if (!state) return null;

  const isLinear = state.mode === 'linear-probing';
  const activeProbePath = aslHighlight ? aslHighlight.pathIndices : state.probePath;
  const highlightedSlotSet = new Set(activeProbePath);

  const slotWidth = 60;
  const totalSlotsWidth = state.tableSize * slotWidth;

  return (
    <div className="canvas-textured-bg relative flex flex-1 flex-col overflow-y-auto px-4 pt-3 pb-36 select-none">
      {/* Top Row: Hash Function Summary + Complexity HUD */}
      <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="floating-glass flex flex-wrap items-center gap-2.5 rounded-xl px-3 py-2 text-xs">
          <span className="font-mono-code font-extrabold" style={{ color: 'var(--accent-pointer)' }}>
            H(key) = key % {state.divisor}
          </span>
          <span className="font-mono-code" style={{ color: 'var(--text-secondary)' }}>
            m={state.tableSize}
          </span>
          <span className="font-mono-code" style={{ color: 'var(--text-secondary)' }}>
            α={state.asl.loadFactor.toFixed(2)}
          </span>
          <span
            className="rounded px-2 py-0.5 text-[11px] font-bold"
            style={{
              backgroundColor: isLinear ? 'var(--accent-code-line-bg)' : 'var(--accent-completed-bg)',
              color: isLinear ? 'var(--accent-code-line)' : 'var(--accent-completed)',
            }}
          >
            {isLinear ? '线性探测' : '拉链法'}
          </span>
        </div>

        <aside
          id="complexity-hud"
          aria-label="哈希表比较计数器"
          className="floating-glass shrink-0 rounded-xl px-3 py-1.5"
        >
          <div className="font-mono-code flex items-center gap-3.5 text-[11px]">
            <Activity size={13} style={{ color: 'var(--accent-pointer)' }} />
            <div className="flex items-center gap-1">
              <span style={{ color: 'var(--text-muted)' }}>比较</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-code-line)' }}>
                {snapshot.metrics.comparisons}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <span style={{ color: 'var(--text-muted)' }}>探测</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-pointer)' }}>
                {snapshot.metrics.pointerHops}
              </span>
            </div>
            {!isLinear && (
              <div className="flex items-center gap-1">
                <span style={{ color: 'var(--text-muted)' }}>malloc</span>
                <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-completed)' }}>
                  {snapshot.metrics.allocCount}
                </span>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Alert Banner */}
      {snapshot.alert && (
        <div
          id="hash-alert-banner"
          className="mb-3 flex shrink-0 items-start gap-2 rounded-xl border px-3.5 py-2"
          style={{
            backgroundColor:
              snapshot.alert.type === 'success'
                ? 'var(--accent-completed-bg)'
                : 'var(--accent-danger-bg)',
            borderColor:
              snapshot.alert.type === 'success'
                ? 'var(--accent-completed-border)'
                : 'var(--accent-danger-border)',
          }}
        >
          {snapshot.alert.type === 'success' ? (
            <CheckCircle2 size={17} className="mt-0.5 shrink-0" style={{ color: 'var(--accent-completed)' }} />
          ) : (
            <XCircle size={17} className="mt-0.5 shrink-0" style={{ color: 'var(--accent-danger)' }} />
          )}
          <div>
            <div
              className="font-mono-code text-xs font-bold"
              style={{
                color:
                  snapshot.alert.type === 'success'
                    ? 'var(--accent-completed)'
                    : 'var(--accent-danger)',
              }}
            >
              {snapshot.alert.title}
            </div>
            <p className="font-mono-code text-xs" style={{ color: 'var(--text-primary)' }}>
              {snapshot.alert.message}
            </p>
          </div>
        </div>
      )}

      {/* Main Hash Table Stage */}
      <div className="floating-glass mb-3 shrink-0 overflow-x-auto rounded-2xl p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
            {isLinear
              ? `散列表槽位 HT[0..${state.tableSize - 1}]（模数范围 0..${state.divisor - 1}）`
              : `散列表指针数组与同义词链表 HT[0..${state.tableSize - 1}]`}
          </span>
          {aslHighlight ? (
            <button
              type="button"
              onClick={() => setAslHighlight(null)}
              className="font-mono-code min-h-[36px] rounded-lg border px-2.5 text-[11px] font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-code-line-bg)',
                borderColor: 'var(--accent-code-line-border)',
                color: 'var(--accent-code-line)',
              }}
            >
              正在高亮：{aslHighlight.label}（点击清除）
            </button>
          ) : (
            activeProbePath.length > 0 && (
              <span className="font-mono-code text-[11px]" style={{ color: 'var(--accent-pointer)' }}>
                探测路径：{activeProbePath.join(' → ')}
              </span>
            )
          )}
        </div>

        {/* LINEAR PROBING VIEW */}
        {isLinear ? (
          <div className="relative pt-12 pb-2" style={{ minWidth: `${totalSlotsWidth + 16}px` }}>
            {/* Dashed Probe Jump Arrows SVG Overlay above the slots */}
            {activeProbePath.length > 1 && (
              <svg
                className="pointer-events-none absolute top-0 left-0 overflow-visible"
                width={totalSlotsWidth}
                height={48}
              >
                <defs>
                  <marker
                    id="hash-probe-arrow"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6.5"
                    markerHeight="6.5"
                    orient="auto"
                  >
                    <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--accent-code-line)" />
                  </marker>
                </defs>
                {activeProbePath.slice(0, -1).map((fromIdx, step) => {
                  const toIdx = activeProbePath[step + 1];
                  const x1 = fromIdx * slotWidth + slotWidth / 2;
                  const x2 = toIdx * slotWidth + slotWidth / 2;
                  const isWrap = toIdx < fromIdx;
                  const ctrlY = isWrap ? 4 : 14;
                  const d = `M ${x1} 44 Q ${(x1 + x2) / 2} ${ctrlY} ${x2} 42`;
                  return (
                    <motion.path
                      key={`probe-${step}-${fromIdx}-${toIdx}`}
                      d={d}
                      fill="none"
                      stroke="var(--accent-code-line)"
                      strokeWidth="2.2"
                      strokeDasharray="5 4"
                      markerEnd="url(#hash-probe-arrow)"
                      initial={{ d, pathLength: 0 }}
                      animate={{ d, pathLength: 1 }}
                      transition={{ duration: 0.25 }}
                    />
                  );
                })}
              </svg>
            )}

            {/* Slot Cards Row */}
            <div className="flex items-stretch">
              {state.slots.map((slot) => {
                const inAslPath = aslHighlight && highlightedSlotSet.has(slot.index);
                const isAslEnd =
                  aslHighlight &&
                  aslHighlight.pathIndices[aslHighlight.pathIndices.length - 1] === slot.index;
                const inModRange = slot.index < state.divisor;

                let bg = 'var(--bg-input)';
                let border = 'var(--border-subtle)';
                let textColor = slot.value === null ? 'var(--text-muted)' : 'var(--text-primary)';

                if (inAslPath) {
                  bg = isAslEnd
                    ? aslHighlight.kind === 'success'
                      ? 'var(--accent-completed-bg)'
                      : 'var(--accent-danger-bg)'
                    : 'var(--accent-code-line-bg)';
                  border = isAslEnd
                    ? aslHighlight.kind === 'success'
                      ? 'var(--accent-completed)'
                      : 'var(--accent-danger)'
                    : 'var(--accent-code-line)';
                  textColor = border;
                } else if (slot.status === 'inserted' || slot.status === 'found') {
                  bg = 'var(--accent-completed-bg)';
                  border = 'var(--accent-completed)';
                  textColor = 'var(--accent-completed)';
                } else if (slot.status === 'collision' || slot.status === 'not-found') {
                  bg = 'var(--accent-danger-bg)';
                  border = 'var(--accent-danger)';
                  textColor = 'var(--accent-danger)';
                } else if (slot.status === 'probing') {
                  bg = 'var(--accent-pointer-soft)';
                  border = 'var(--accent-pointer)';
                  textColor = 'var(--accent-pointer)';
                } else if (slot.value !== null) {
                  bg = 'var(--bg-surface)';
                  border = 'var(--border-strong)';
                }

                return (
                  <div
                    key={slot.index}
                    style={{ width: slotWidth }}
                    className="flex shrink-0 flex-col items-center px-1"
                  >
                    <div
                      className="font-mono-code flex h-12 w-full items-center justify-center rounded-xl border-2 text-sm font-extrabold transition-all"
                      style={{ backgroundColor: bg, borderColor: border, color: textColor }}
                    >
                      {slot.value === null ? '∅' : slot.value}
                    </div>
                    <span
                      className="font-mono-code mt-1 text-[10.5px] font-bold"
                      style={{
                        color: inModRange ? 'var(--accent-addr)' : 'var(--text-muted)',
                      }}
                    >
                      [{slot.index}]
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* CHAINING VIEW: Buckets + Horizontal Linked Chains (2-col on wide viewports) */
          <div className="grid grid-cols-1 gap-1.5 xl:grid-cols-2">
            {state.slots.map((slot) => {
              const isHighlightedBucket = highlightedSlotSet.has(slot.index);
              const inModRange = slot.index < state.divisor;
              return (
                <div
                  key={slot.index}
                  className="flex items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-colors"
                  style={{
                    backgroundColor: isHighlightedBucket
                      ? 'var(--accent-pointer-soft)'
                      : 'var(--bg-input)',
                    borderColor: isHighlightedBucket
                      ? 'var(--accent-pointer)'
                      : 'var(--border-subtle)',
                  }}
                >
                  {/* Bucket Index */}
                  <div
                    className="font-mono-code flex h-9 w-11 shrink-0 items-center justify-center rounded-lg border text-xs font-extrabold"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: inModRange ? 'var(--accent-addr-border)' : 'var(--border-subtle)',
                      color: inModRange ? 'var(--accent-addr)' : 'var(--text-muted)',
                    }}
                  >
                    [{slot.index}]
                  </div>

                  {/* Horizontal Chain */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {slot.chain.length === 0 ? (
                      <span className="font-mono-code text-xs" style={{ color: 'var(--text-muted)' }}>
                        → NULL
                      </span>
                    ) : (
                      <>
                        {slot.chain.map((node) => {
                          const isAslKey =
                            aslHighlight?.kind === 'success' &&
                            aslHighlight.targetKey === node.key;
                          const isNodeActive =
                            isAslKey ||
                            node.status === 'new' ||
                            node.status === 'found' ||
                            node.status === 'visiting';
                          return (
                            <div key={node.id} className="flex items-center gap-1.5">
                              <span
                                className="font-mono-code text-xs font-bold"
                                style={{ color: 'var(--edge-default)' }}
                              >
                                →
                              </span>
                              <div
                                className="font-mono-code flex items-center overflow-hidden rounded-lg border text-xs font-bold"
                                style={{
                                  backgroundColor:
                                    isAslKey || node.status === 'found' || node.status === 'new'
                                      ? 'var(--accent-completed-bg)'
                                      : node.status === 'visiting'
                                        ? 'var(--accent-code-line-bg)'
                                        : 'var(--bg-surface)',
                                  borderColor:
                                    isAslKey || node.status === 'found' || node.status === 'new'
                                      ? 'var(--accent-completed)'
                                      : node.status === 'visiting'
                                        ? 'var(--accent-code-line)'
                                        : isNodeActive
                                          ? 'var(--accent-pointer)'
                                          : 'var(--border-strong)',
                                }}
                              >
                                <span className="px-2.5 py-1" style={{ color: 'var(--text-primary)' }}>
                                  {node.key}
                                </span>
                                <span
                                  className="border-l px-1.5 py-1 text-[10px]"
                                  style={{
                                    borderColor: 'var(--border-subtle)',
                                    color: 'var(--accent-addr)',
                                    backgroundColor: 'var(--bg-panel)',
                                  }}
                                >
                                  {node.address}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                        <span
                          className="font-mono-code text-xs font-semibold"
                          style={{
                            color:
                              aslHighlight?.kind === 'fail' && isHighlightedBucket
                                ? 'var(--accent-danger)'
                                : 'var(--text-muted)',
                          }}
                        >
                          → NULL
                        </span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 408 Killer Feature: Interactive ASL Transparent Formula Breakdown Panel */}
      <div
        id="asl-breakdown-panel"
        className="grid shrink-0 grid-cols-1 gap-3 lg:grid-cols-2"
        aria-label="408 ASL 成功与失败透明公式拆解面板"
      >
        {/* ASL Success Card */}
        <div className="floating-glass rounded-2xl p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold whitespace-nowrap" style={{ color: 'var(--accent-completed)' }}>
              <Calculator size={14} />
              <span>ASL 成功</span>
            </div>
            <span className="font-mono-code text-xs font-extrabold whitespace-nowrap" style={{ color: 'var(--accent-completed)' }}>
              {state.asl.successDenominator > 0
                ? `${state.asl.successNumerator}/${state.asl.successDenominator} ≈ ${state.asl.successValue.toFixed(2)}`
                : '0'}
            </span>
          </div>

          <div className="mb-2 flex items-center gap-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <MousePointerClick size={12} />
            <span>点击任意关键字项，在画布高亮其完整查找路径：</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {state.asl.successTerms.length === 0 ? (
              <span className="font-mono-code text-xs" style={{ color: 'var(--text-muted)' }}>
                暂无已插入关键字
              </span>
            ) : (
              state.asl.successTerms.map((term) => {
                const selected =
                  aslHighlight?.kind === 'success' && aslHighlight.targetKey === term.key;
                return (
                  <button
                    key={`asls-${term.key}`}
                    type="button"
                    onClick={() =>
                      setAslHighlight(
                        selected
                          ? null
                          : {
                              kind: 'success',
                              label: `成功查找 k=${term.key}（${term.probes} 次比较）`,
                              pathIndices: term.pathIndices,
                              targetKey: term.key,
                            },
                      )
                    }
                    className="font-mono-code min-h-[36px] rounded-lg border px-2 py-1 text-[11px] font-bold transition-all cursor-pointer"
                    style={{
                      backgroundColor: selected
                        ? 'var(--accent-completed)'
                        : 'var(--bg-input)',
                      borderColor: selected
                        ? 'var(--accent-completed)'
                        : 'var(--border-subtle)',
                      color: selected ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    k={term.key}: <span className="underline">{term.probes}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* ASL Failure Card (Denominator strictly = p!) */}
        <div className="floating-glass rounded-2xl p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold whitespace-nowrap" style={{ color: 'var(--accent-danger)' }}>
              <Calculator size={14} />
              <span>ASL 失败 (分母 p={state.divisor})</span>
            </div>
            <span className="font-mono-code text-xs font-extrabold whitespace-nowrap" style={{ color: 'var(--accent-danger)' }}>
              {state.asl.failNumerator}/{state.asl.failDenominator} ≈ {state.asl.failValue.toFixed(2)}
            </span>
          </div>

          <p className="mb-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {isLinear
              ? `统计地址 0~${state.divisor - 1} 各自探测至首个空槽(含空槽)的比较次数，点击高亮探测路径：`
              : `按王道/严蔚敏约定统计 0~${state.divisor - 1} 链长+1(含空指针比较)；若不计空指针则为 α=${state.asl.loadFactor.toFixed(2)}：`}
          </p>

          <div className="flex flex-wrap gap-1.5">
            {state.asl.failTerms.map((term) => {
              const label = `失败地址 [${term.addr}]（${term.probes} 次比较）`;
              const selected =
                aslHighlight?.kind === 'fail' && aslHighlight.label === label;
              return (
                <button
                  key={`aslf-${term.addr}`}
                  type="button"
                  onClick={() =>
                    setAslHighlight(
                      selected
                        ? null
                        : {
                            kind: 'fail',
                            label,
                            pathIndices: term.pathIndices,
                          },
                    )
                  }
                  className="font-mono-code min-h-[36px] rounded-lg border px-2 py-1 text-[11px] font-bold transition-all cursor-pointer"
                  style={{
                    backgroundColor: selected
                      ? 'var(--accent-danger)'
                      : 'var(--bg-input)',
                    borderColor: selected
                      ? 'var(--accent-danger)'
                      : 'var(--border-subtle)',
                    color: selected ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  [{term.addr}]: <span className="underline">{term.probes}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
