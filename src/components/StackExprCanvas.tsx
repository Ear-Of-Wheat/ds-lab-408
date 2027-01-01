import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Layers,
  Sparkles,
} from 'lucide-react';
import type { Snapshot } from '../engine';

interface StackExprCanvasProps {
  snapshot: Snapshot;
  isNumericExpression: boolean;
  onSwitchToEval: () => void;
}

export function StackExprCanvas({
  snapshot,
  isNumericExpression,
  onSwitchToEval,
}: StackExprCanvasProps) {
  const state = snapshot.stackExprState;
  if (!state) return null;

  const isEval = state.mode === 'eval-postfix';

  return (
    <div className="canvas-textured-bg relative flex flex-1 flex-col overflow-y-auto px-4 pt-4 pb-36 select-none">
      {/* Top Row: Stage Badge + Complexity HUD */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="floating-glass flex items-center gap-2 rounded-xl px-3.5 py-2">
          <Layers size={16} style={{ color: 'var(--accent-pointer)' }} />
          <div>
            <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              {isEval ? '后缀表达式（逆波兰式）求值' : '中缀表达式 → 后缀表达式（逆波兰式）'}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {isEval
                ? '408 考点：遇运算符先弹出右操作数，再弹出左操作数'
                : '408 考点：栈顶运算符优先级 ≥ 当前运算符则循环弹栈输出'}
            </div>
          </div>
        </div>

        <aside
          id="complexity-hud"
          className="floating-glass rounded-xl px-3 py-2"
          aria-label="实时复杂度计数器"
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
              <span style={{ color: 'var(--text-muted)' }}>扫描/弹栈</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-pointer)' }}>
                {snapshot.metrics.pointerHops}
              </span>
            </div>
            <div className="flex flex-col">
              <span style={{ color: 'var(--text-muted)' }}>优先级/运算</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-code-line)' }}>
                {snapshot.metrics.comparisons}
              </span>
            </div>
          </div>
        </aside>
      </div>

      {/* Input Token Ribbon with Scanning Cursor */}
      <div
        className="floating-glass mb-4 rounded-2xl p-4"
        aria-label="表达式 Token 扫描带"
      >
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
            {isEval ? '后缀 Token 扫描序列' : '中缀 Token 扫描序列'}
          </span>
          <span className="font-mono-code text-[11px]" style={{ color: 'var(--text-muted)' }}>
            扫描指针 i = {state.scanIndex >= 0 ? state.scanIndex : '初始化'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state.tokens.map((tok, idx) => {
            const isCurrent = idx === state.scanIndex;
            const isDone = idx < state.scanIndex;
            return (
              <div key={`${idx}-${tok}`} className="flex flex-col items-center gap-1">
                <div className="h-4 text-[10px] font-bold">
                  {isCurrent && (
                    <motion.span
                      layoutId="expr-scan-ptr"
                      className="font-mono-code rounded px-1.5 py-0.5"
                      style={{
                        backgroundColor: 'var(--accent-pointer)',
                        color: 'var(--text-on-accent)',
                      }}
                    >
                      i
                    </motion.span>
                  )}
                </div>
                <div
                  className="font-mono-code flex h-11 min-w-[44px] items-center justify-center rounded-xl border px-2.5 text-sm font-bold transition-all"
                  style={{
                    backgroundColor: isCurrent
                      ? 'var(--accent-pointer-soft)'
                      : isDone
                        ? 'var(--accent-completed-bg)'
                        : 'var(--bg-input)',
                    borderColor: isCurrent
                      ? 'var(--accent-pointer)'
                      : isDone
                        ? 'var(--accent-completed-border)'
                        : 'var(--border-subtle)',
                    color: isCurrent
                      ? 'var(--accent-pointer)'
                      : isDone
                        ? 'var(--accent-completed)'
                        : 'var(--text-primary)',
                    boxShadow: isCurrent ? '0 0 14px var(--accent-pointer-glow)' : 'none',
                  }}
                >
                  {tok}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Split: Explicit Stack S (Left) + Output / Calculation Stage (Right) */}
      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Explicit Operator / Operand Stack S */}
        <div className="floating-glass flex flex-col rounded-2xl p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              {isEval ? '操作数栈 S (栈顶在上)' : '运算符栈 S (栈顶在上)'}
            </span>
            <span
              className="font-mono-code rounded px-2 py-0.5 text-[11px] font-bold"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--accent-pointer)',
              }}
            >
              top = {state.stack.length - 1}
            </span>
          </div>

          <div
            className="flex min-h-[190px] flex-1 flex-col justify-end rounded-xl border-x-2 border-b-2 p-3"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-strong)',
            }}
          >
            {state.stack.length === 0 ? (
              <div
                className="font-mono-code my-auto text-center text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                空栈 (top == -1)
              </div>
            ) : (
              <div className="flex flex-col-reverse gap-2">
                <AnimatePresence mode="popLayout" initial={false}>
                  {state.stack.map((item, idx) => {
                    const isTop = idx === state.stack.length - 1;
                    return (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, y: -12, scale: 0.94 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{ duration: 0.14 }}
                        className="font-mono-code flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-extrabold"
                        style={{
                          backgroundColor: isTop
                            ? 'var(--accent-pointer-soft)'
                            : 'var(--bg-surface)',
                          borderColor: isTop ? 'var(--accent-pointer)' : 'var(--border-subtle)',
                          color: isTop ? 'var(--accent-pointer)' : 'var(--text-primary)',
                        }}
                      >
                        <span>{item.label}</span>
                        {isTop && (
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px]"
                            style={{
                              backgroundColor: 'var(--accent-pointer)',
                              color: 'var(--text-on-accent)',
                            }}
                          >
                            TOP
                          </span>
                        )}
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {/* Right: Postfix Output Area / Active Arithmetic Stage */}
        <div className="floating-glass flex flex-col justify-between gap-4 rounded-2xl p-4 lg:col-span-7">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                {isEval ? '二元运算执行台' : '后缀表达式输出区（逆波兰式）'}
              </span>
              {state.compareNote && (
                <span
                  className="font-mono-code rounded-lg px-2 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-code-line-bg)',
                    color: 'var(--accent-code-line)',
                  }}
                >
                  {state.compareNote}
                </span>
              )}
            </div>

            {!isEval ? (
              <div
                id="postfix-output-area"
                className="flex min-h-[120px] flex-wrap content-start gap-2 rounded-xl border p-3.5"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {state.outputTokens.length === 0 ? (
                  <span className="font-mono-code text-xs" style={{ color: 'var(--text-muted)' }}>
                    等待操作数与弹出运算符写入...
                  </span>
                ) : (
                  <AnimatePresence initial={false}>
                    {state.outputTokens.map((tok, i) => (
                      <motion.span
                        key={`out-${i}-${tok}`}
                        initial={{ opacity: 0, scale: 0.7, x: -8 }}
                        animate={{ opacity: 1, scale: 1, x: 0 }}
                        className="font-mono-code flex h-11 min-w-[44px] items-center justify-center rounded-xl border px-3 text-sm font-extrabold"
                        style={{
                          backgroundColor:
                            i === state.outputTokens.length - 1
                              ? 'var(--accent-completed-bg)'
                              : 'var(--bg-surface)',
                          borderColor:
                            i === state.outputTokens.length - 1
                              ? 'var(--accent-completed-border)'
                              : 'var(--border-subtle)',
                          color:
                            i === state.outputTokens.length - 1
                              ? 'var(--accent-completed)'
                              : 'var(--text-primary)',
                        }}
                      >
                        {tok}
                      </motion.span>
                    ))}
                  </AnimatePresence>
                )}
              </div>
            ) : (
              <div
                className="flex min-h-[140px] flex-col items-center justify-center rounded-xl border p-4"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {state.activeCalc ? (
                  <motion.div
                    key={`${state.activeCalc.left}-${state.activeCalc.op}-${state.activeCalc.right}-${snapshot.index}`}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex flex-col items-center gap-2"
                  >
                    <div
                      className="flex items-center gap-1.5 text-xs font-semibold"
                      style={{ color: 'var(--accent-code-line)' }}
                    >
                      <Calculator size={15} />
                      <span>左操作数 (后出栈) {state.activeCalc.op} 右操作数 (先出栈)</span>
                    </div>
                    <div className="font-mono-code flex items-center gap-2.5 text-xl font-extrabold">
                      <span
                        className="rounded-xl border px-3 py-1.5"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-strong)',
                        }}
                      >
                        {state.activeCalc.left}
                      </span>
                      <span style={{ color: 'var(--accent-pointer)' }}>{state.activeCalc.op}</span>
                      <span
                        className="rounded-xl border px-3 py-1.5"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-strong)',
                        }}
                      >
                        {state.activeCalc.right}
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>=</span>
                      <span
                        className="rounded-xl border px-3.5 py-1.5"
                        style={{
                          backgroundColor: 'var(--accent-completed-bg)',
                          borderColor: 'var(--accent-completed-border)',
                          color: 'var(--accent-completed)',
                        }}
                      >
                        {state.activeCalc.result}
                      </span>
                    </div>
                  </motion.div>
                ) : (
                  <span className="font-mono-code text-xs" style={{ color: 'var(--text-muted)' }}>
                    {state.finalResult
                      ? `最终求值结果 = ${state.finalResult}`
                      : '遇到运算符时，将在此演示出栈二元计算过程'}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Completion Banner / Quick Jump to Postfix Evaluation */}
          {snapshot.alert && (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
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
              <div className="flex items-start gap-2">
                {snapshot.alert.type === 'success' ? (
                  <CheckCircle2 size={18} style={{ color: 'var(--accent-completed)' }} />
                ) : (
                  <Sparkles size={18} style={{ color: 'var(--accent-danger)' }} />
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

              {!isEval && isNumericExpression && snapshot.alert.type === 'success' && (
                <button
                  id="btn-jump-to-eval"
                  type="button"
                  onClick={onSwitchToEval}
                  className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-pointer)',
                    color: 'var(--text-on-accent)',
                  }}
                >
                  <span>切入后缀求值</span>
                  <ArrowRight size={14} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
