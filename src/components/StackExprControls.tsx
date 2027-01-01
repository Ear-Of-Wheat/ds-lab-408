import { Play } from 'lucide-react';
import {
  STACK_EXPR_PRESETS,
  tokenizeInfixExpression,
  type StackExprPreset,
} from '../algorithms/stackExpr';
import type { StackExprMode } from '../engine';

interface StackExprControlsProps {
  mode: StackExprMode;
  expression: string;
  onChangeMode: (mode: StackExprMode) => void;
  onChangeExpression: (expr: string) => void;
  onSelectPreset: (preset: StackExprPreset) => void;
  onRunFromStart: () => void;
}

export function StackExprControls({
  mode,
  expression,
  onChangeMode,
  onChangeExpression,
  onSelectPreset,
  onRunFromStart,
}: StackExprControlsProps) {
  const check = tokenizeInfixExpression(expression);

  return (
    <section
      aria-label="栈与表达式求值配置栏"
      className="shrink-0 border-b px-3 py-1.5 lg:px-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        {/* Mode Switch: Infix->Postfix vs Eval Postfix */}
        <div
          role="group"
          aria-label="表达式演示阶段切换"
          className="flex items-center rounded-xl border p-0.5"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            id="btn-expr-infix"
            type="button"
            onClick={() => onChangeMode('infix-to-postfix')}
            className="min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: mode === 'infix-to-postfix' ? 'var(--accent-pointer)' : 'transparent',
              color: mode === 'infix-to-postfix' ? 'var(--text-on-accent)' : 'var(--text-secondary)',
            }}
          >
            中缀转后缀
          </button>
          <button
            id="btn-expr-eval"
            type="button"
            onClick={() => onChangeMode('eval-postfix')}
            className="min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: mode === 'eval-postfix' ? 'var(--accent-pointer)' : 'transparent',
              color: mode === 'eval-postfix' ? 'var(--text-on-accent)' : 'var(--text-secondary)',
            }}
          >
            后缀求值
          </button>
        </div>

        {/* Custom Expression Input */}
        <div className="flex items-center gap-1.5">
          <label
            htmlFor="input-infix-expr"
            className="hidden text-xs font-medium whitespace-nowrap xl:inline"
            style={{ color: 'var(--text-secondary)' }}
          >
            中缀式
          </label>
          <input
            id="input-infix-expr"
            type="text"
            value={expression}
            onChange={(e) => onChangeExpression(e.target.value)}
            placeholder="A+B*(C-D)-E/F 或 3+4*(2-1)-6/2"
            className="font-mono-code h-11 w-48 rounded-lg border px-2.5 text-xs outline-none xl:w-56"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: check.error ? 'var(--accent-danger)' : 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        {/* 3 Classic 408 Presets */}
        <div className="flex items-center gap-1">
          {STACK_EXPR_PRESETS.map((preset) => (
            <button
              key={preset.id}
              id={`btn-expr-preset-${preset.id}`}
              type="button"
              onClick={() => onSelectPreset(preset)}
              title={preset.description}
              className="min-h-[44px] whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor:
                  expression === preset.expression ? 'var(--accent-pointer-soft)' : 'var(--bg-elevated)',
                borderColor:
                  expression === preset.expression ? 'var(--accent-pointer)' : 'var(--border-subtle)',
                color:
                  expression === preset.expression ? 'var(--accent-pointer)' : 'var(--text-secondary)',
              }}
            >
              {preset.shortLabel}
            </button>
          ))}
        </div>

        {/* Right Run Button */}
        <div className="ml-auto flex items-center gap-2">
          {check.error && (
            <span className="text-xs font-medium" style={{ color: 'var(--accent-danger)' }}>
              {check.error}
            </span>
          )}
          <button
            id="btn-expr-run"
            type="button"
            onClick={onRunFromStart}
            className="flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-pointer)',
              color: 'var(--text-on-accent)',
            }}
          >
            <Play size={14} fill="currentColor" />
            <span>从头演练</span>
          </button>
        </div>
      </div>
    </section>
  );
}
