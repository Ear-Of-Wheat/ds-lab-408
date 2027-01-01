import { motion } from 'framer-motion';
import { Activity, CheckCircle2, XCircle, Zap } from 'lucide-react';
import type { Snapshot } from '../engine';

interface KmpCanvasProps {
  snapshot: Snapshot;
}

const CELL_W = 44;

export function KmpCanvas({ snapshot }: KmpCanvasProps) {
  const state = snapshot.kmpState;
  if (!state) return null;

  const m = state.pattern.length;
  const n = state.text.length;
  const optimizedSet = new Set(state.optimizedIndices);

  return (
    <div className="canvas-textured-bg relative flex flex-1 flex-col overflow-y-auto px-4 pt-4 pb-36 select-none">
      {/* Header Row: Mode Summary + Efficiency Comparison HUD */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="floating-glass rounded-xl px-3.5 py-2">
          <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
            <span>
              {state.phase === 'next'
                ? '阶段 A：1-indexed next[] / nextval[] 推导'
                : `阶段 B：KMP 主串匹配（当前采用 ${state.useNextVal ? 'nextval[]' : 'next[]'}）`}
            </span>
          </div>
          <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            王道 408 标准 1-indexed 下标约定：next[1] = 0，失配时主串指针 i 永不回溯
          </p>
        </div>

        <aside
          id="complexity-hud"
          className="floating-glass rounded-xl px-3 py-2"
          aria-label="KMP 效率对比仪表盘"
        >
          <div
            className="mb-1 flex items-center gap-1.5 text-[11px] font-bold"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Activity size={13} style={{ color: 'var(--accent-pointer)' }} />
            <span>KMP 比较统计</span>
          </div>
          <div className="font-mono-code flex items-center gap-4 text-[11px]">
            <div className="flex flex-col">
              <span style={{ color: 'var(--text-muted)' }}>字符比较</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-code-line)' }}>
                {snapshot.metrics.comparisons}
              </span>
            </div>
            <div className="flex flex-col">
              <span style={{ color: 'var(--text-muted)' }}>指针步进</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-pointer)' }}>
                {snapshot.metrics.pointerHops}
              </span>
            </div>
            {state.phase === 'match' && typeof state.alternativeComparisons === 'number' && (
              <div className="flex flex-col">
                <span style={{ color: 'var(--text-muted)' }}>
                  {state.useNextVal ? '普通 next 需' : 'nextval 仅需'}
                </span>
                <span
                  className="text-sm font-bold tabular-nums"
                  style={{ color: 'var(--accent-completed)' }}
                >
                  {state.alternativeComparisons} 次
                </span>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Alert Banner */}
      {snapshot.alert && (
        <div
          id="kmp-alert-banner"
          className="mb-4 flex items-start gap-2.5 rounded-2xl border px-4 py-2.5"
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
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" style={{ color: 'var(--accent-completed)' }} />
          ) : (
            <XCircle size={18} className="mt-0.5 shrink-0" style={{ color: 'var(--accent-danger)' }} />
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
            <p className="text-xs" style={{ color: 'var(--text-primary)' }}>
              {snapshot.alert.message}
            </p>
          </div>
        </div>
      )}

      {/* PHASE B: Main String S + Sliding Pattern T + Jump-Back Arc */}
      {state.phase === 'match' && (
        <div className="floating-glass mb-4 overflow-x-auto rounded-2xl p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              主串 S[1..{n}] 与 模式串 T[1..{m}] 对齐滑动视图
            </span>
            <span className="font-mono-code text-[11px]" style={{ color: 'var(--text-muted)' }}>
              i = {state.i}（不回溯） · j = {state.j}
            </span>
          </div>

          <div
            className={`relative pt-1 ${state.jumpArc ? 'pb-16' : 'pb-2'}`}
            style={{ minWidth: `${Math.max(n, m + state.patternShift) * CELL_W + 64}px` }}
          >
            {/* Row 1 & 2: Main String S[1..n] with locked pointer i directly above each cell */}
            <div className="mb-2 flex items-end">
              <span
                className="font-mono-code mb-5 w-12 shrink-0 text-xs font-bold"
                style={{ color: 'var(--text-secondary)' }}
              >
                S[i]
              </span>
              {state.text.split('').map((ch, idx0) => {
                const pos1 = idx0 + 1;
                const isActive = state.i === pos1;
                const inMatched = state.matchedStartIndices.some(
                  (start) => pos1 >= start && pos1 < start + m,
                );
                let border = 'var(--border-subtle)';
                let bg = 'var(--bg-input)';
                let color = 'var(--text-primary)';
                if (inMatched) {
                  bg = 'var(--accent-completed-bg)';
                  border = 'var(--accent-completed-border)';
                  color = 'var(--accent-completed)';
                } else if (isActive && state.compareResult === 'match') {
                  bg = 'var(--accent-completed-bg)';
                  border = 'var(--accent-completed)';
                  color = 'var(--accent-completed)';
                } else if (isActive && state.compareResult === 'mismatch') {
                  bg = 'var(--accent-danger-bg)';
                  border = 'var(--accent-danger)';
                  color = 'var(--accent-danger)';
                } else if (isActive) {
                  bg = 'var(--accent-pointer-soft)';
                  border = 'var(--accent-pointer)';
                }

                return (
                  <div
                    key={`s-${pos1}`}
                    style={{ width: CELL_W }}
                    className="flex shrink-0 flex-col items-center px-0.5"
                  >
                    <div className="mb-1 flex h-6 items-end justify-center">
                      {isActive && (
                        <span
                          className="font-mono-code rounded px-1.5 py-0.5 text-[10px] font-extrabold"
                          style={{
                            backgroundColor: 'var(--accent-pointer)',
                            color: 'var(--text-on-accent)',
                          }}
                        >
                          i={pos1}
                        </span>
                      )}
                    </div>
                    <div
                      className="font-mono-code flex h-10 w-full items-center justify-center rounded-lg border text-sm font-extrabold"
                      style={{ backgroundColor: bg, borderColor: border, color }}
                    >
                      {ch}
                    </div>
                    <span className="font-mono-code mt-0.5 text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                      {pos1}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Row 3: Sliding Pattern T[1..m] */}
            <div className="flex items-center">
              <span
                className="font-mono-code w-12 shrink-0 text-xs font-bold"
                style={{ color: 'var(--accent-pointer)' }}
              >
                T[j]
              </span>
              <motion.div
                className="relative flex items-center"
                animate={{ x: state.patternShift * CELL_W }}
                transition={{ type: 'spring', stiffness: 260, damping: 26 }}
              >
                {state.pattern.split('').map((ch, idx0) => {
                  const pos1 = idx0 + 1;
                  const isActive = state.j === pos1;
                  const isPrefixMatched = pos1 < state.j && state.j <= m;
                  let border = 'var(--border-strong)';
                  let bg = 'var(--bg-surface)';
                  let color = 'var(--text-primary)';
                  if (isActive && state.compareResult === 'match') {
                    bg = 'var(--accent-completed-bg)';
                    border = 'var(--accent-completed)';
                    color = 'var(--accent-completed)';
                  } else if (isActive && state.compareResult === 'mismatch') {
                    bg = 'var(--accent-danger-bg)';
                    border = 'var(--accent-danger)';
                    color = 'var(--accent-danger)';
                  } else if (isPrefixMatched) {
                    bg = 'var(--accent-completed-bg)';
                    border = 'var(--accent-completed-border)';
                  } else if (isActive) {
                    bg = 'var(--accent-pointer-soft)';
                    border = 'var(--accent-pointer)';
                  }

                  return (
                    <div
                      key={`t-${pos1}`}
                      style={{ width: CELL_W }}
                      className="flex shrink-0 flex-col items-center px-0.5"
                    >
                      <div
                        className="font-mono-code flex h-10 w-full items-center justify-center rounded-lg border text-sm font-extrabold"
                        style={{ backgroundColor: bg, borderColor: border, color }}
                      >
                        {ch}
                      </div>
                      <span
                        className="font-mono-code mt-0.5 text-[9.5px] font-bold"
                        style={{
                          color: isActive ? 'var(--accent-code-line)' : 'var(--text-muted)',
                        }}
                      >
                        {isActive ? `j=${pos1}` : pos1}
                      </span>
                    </div>
                  );
                })}

                {/* Smooth Mismatch Jump-Back Arc underneath Pattern T */}
                {state.jumpArc && (
                  <svg
                    className="pointer-events-none absolute top-[54px] left-0 overflow-visible"
                    width={m * CELL_W}
                    height={56}
                  >
                    <defs>
                      <marker
                        id="kmp-jump-arrow"
                        viewBox="0 0 10 10"
                        refX="8"
                        refY="5"
                        markerWidth="7"
                        markerHeight="7"
                        orient="auto-start-reverse"
                      >
                        <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="var(--accent-danger)" />
                      </marker>
                    </defs>
                    {(() => {
                      const fromX = (state.jumpArc.fromJ - 0.5) * CELL_W;
                      const toX = Math.max(8, (state.jumpArc.toJ - 0.5) * CELL_W);
                      const midX = (fromX + toX) / 2;
                      const d = `M ${fromX} 4 Q ${midX} 44 ${toX} 6`;
                      return (
                        <g>
                          <motion.path
                            d={d}
                            fill="none"
                            stroke="var(--accent-danger)"
                            strokeWidth="2.4"
                            strokeDasharray="6 4"
                            markerEnd="url(#kmp-jump-arrow)"
                            initial={{ pathLength: 0 }}
                            animate={{ pathLength: 1 }}
                            transition={{ duration: 0.3 }}
                          />
                          <rect
                            x={midX - 54}
                            y={28}
                            width={108}
                            height={20}
                            rx={10}
                            fill="var(--accent-danger)"
                          />
                          <text
                            x={midX}
                            y={41.5}
                            textAnchor="middle"
                            className="font-mono-code"
                            fill="#FFFFFF"
                            fontSize="10"
                            fontWeight="700"
                          >
                            {state.jumpArc.label}
                          </text>
                        </g>
                      );
                    })()}
                  </svg>
                )}
              </motion.div>
            </div>
            {state.jumpArc && <div className="h-14" />}
          </div>
        </div>
      )}

      {/* 1-indexed next[] & nextval[] Grid (Always visible in both Phase A & Phase B!) */}
      <div className="floating-glass overflow-x-auto rounded-2xl p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
            1-indexed 模式串 T[1..{m}] 与 next[] / nextval[] 对照表
          </span>
          {state.optimizedIndices.length > 0 && (
            <span
              className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold"
              style={{
                backgroundColor: 'var(--accent-code-line-bg)',
                color: 'var(--accent-code-line)',
              }}
            >
              <Zap size={12} />
              <span>金色标记处 T[j] == T[next[j]] 触发 nextval 优化</span>
            </span>
          )}
        </div>

        <table className="font-mono-code w-full border-collapse text-center text-xs">
          <tbody>
            {/* Index row 1..m */}
            <tr>
              <th
                className="w-24 border px-2 py-2 text-left text-[11px] font-bold"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--text-secondary)',
                }}
              >
                位序 j
              </th>
              {Array.from({ length: m }).map((_, idx0) => {
                const pos1 = idx0 + 1;
                const isActive =
                  state.phase === 'next'
                    ? state.activeNextIndex === pos1 || state.i === pos1 || state.j === pos1
                    : state.j === pos1;
                return (
                  <td
                    key={`idx-${pos1}`}
                    className="min-w-[40px] border px-2 py-1.5 font-bold"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: isActive ? 'var(--accent-pointer-soft)' : 'var(--bg-input)',
                      color: isActive ? 'var(--accent-pointer)' : 'var(--text-muted)',
                    }}
                  >
                    {pos1}
                  </td>
                );
              })}
            </tr>

            {/* Pattern T[j] row */}
            <tr>
              <th
                className="border px-2 py-2 text-left text-[11px] font-bold"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--text-secondary)',
                }}
              >
                模式 T[j]
              </th>
              {state.pattern.split('').map((ch, idx0) => {
                const pos1 = idx0 + 1;
                const isI = state.phase === 'next' && state.i === pos1;
                const isJ = state.phase === 'next' && state.j === pos1;
                return (
                  <td
                    key={`ch-${pos1}`}
                    className="border px-2 py-2 text-sm font-extrabold"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: isI
                        ? 'var(--accent-pointer-soft)'
                        : isJ
                          ? 'var(--accent-code-line-bg)'
                          : 'var(--bg-surface)',
                      color: isI
                        ? 'var(--accent-pointer)'
                        : isJ
                          ? 'var(--accent-code-line)'
                          : 'var(--text-primary)',
                    }}
                  >
                    {ch}
                  </td>
                );
              })}
            </tr>

            {/* next[j] row */}
            <tr>
              <th
                className="border px-2 py-2 text-left text-[11px] font-bold"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--accent-pointer)',
                }}
              >
                next[j]
              </th>
              {Array.from({ length: m }).map((_, idx0) => {
                const pos1 = idx0 + 1;
                const val = state.next[pos1];
                const isJustSet = state.phase === 'next' && !state.useNextVal && state.activeNextIndex === pos1;
                return (
                  <td
                    key={`next-${pos1}`}
                    className="border px-2 py-2 font-bold"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: isJustSet ? 'var(--accent-pointer-soft)' : 'var(--bg-input)',
                      color: val === null ? 'var(--text-muted)' : 'var(--accent-pointer)',
                    }}
                  >
                    {val === null ? '-' : val}
                  </td>
                );
              })}
            </tr>

            {/* nextval[j] row */}
            {(state.useNextVal || state.phase === 'match') && (
              <tr>
                <th
                  className="border px-2 py-2 text-left text-[11px] font-bold"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--accent-code-line)',
                  }}
                >
                  nextval[j]
                </th>
                {Array.from({ length: m }).map((_, idx0) => {
                  const pos1 = idx0 + 1;
                  const val = state.nextval[pos1];
                  const isOpt = optimizedSet.has(pos1);
                  return (
                    <td
                      key={`nv-${pos1}`}
                      className="border px-2 py-2 font-extrabold"
                      style={{
                        borderColor: isOpt ? 'var(--accent-code-line-border)' : 'var(--border-subtle)',
                        backgroundColor: isOpt ? 'var(--accent-code-line-bg)' : 'var(--bg-input)',
                        color:
                          val === null
                            ? 'var(--text-muted)'
                            : isOpt
                              ? 'var(--accent-code-line)'
                              : 'var(--text-primary)',
                      }}
                    >
                      {val === null ? '-' : val}
                      {isOpt && val !== null && <span className="ml-0.5 text-[9px]">⚡</span>}
                    </td>
                  );
                })}
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
