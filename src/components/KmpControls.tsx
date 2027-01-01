import { Play, Zap } from 'lucide-react';
import { KMP_PRESETS, type KmpPreset } from '../algorithms/kmp';
import type { KmpPhase } from '../engine';

interface KmpControlsProps {
  phase: KmpPhase;
  text: string;
  pattern: string;
  useNextVal: boolean;
  onChangePhase: (phase: KmpPhase) => void;
  onChangeText: (s: string) => void;
  onChangePattern: (t: string) => void;
  onToggleNextVal: (useVal: boolean) => void;
  onSelectPreset: (preset: KmpPreset) => void;
  onRunFromStart: () => void;
}

export function KmpControls({
  phase,
  text,
  pattern,
  useNextVal,
  onChangePhase,
  onChangeText,
  onChangePattern,
  onToggleNextVal,
  onSelectPreset,
  onRunFromStart,
}: KmpControlsProps) {
  return (
    <section
      aria-label="KMP 字符串匹配配置栏"
      className="shrink-0 border-b px-3 py-1.5 lg:px-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        {/* Phase A / Phase B Switch */}
        <div
          role="group"
          aria-label="KMP 演示阶段"
          className="flex items-center rounded-xl border p-0.5"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            id="btn-kmp-phase-next"
            type="button"
            onClick={() => onChangePhase('next')}
            className="min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: phase === 'next' ? 'var(--accent-pointer)' : 'transparent',
              color: phase === 'next' ? 'var(--text-on-accent)' : 'var(--text-secondary)',
            }}
          >
            推导 next
          </button>
          <button
            id="btn-kmp-phase-match"
            type="button"
            onClick={() => onChangePhase('match')}
            className="min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: phase === 'match' ? 'var(--accent-pointer)' : 'transparent',
              color: phase === 'match' ? 'var(--text-on-accent)' : 'var(--text-secondary)',
            }}
          >
            主串匹配
          </button>
        </div>

        {/* next vs nextval Toggle */}
        <button
          id="btn-kmp-toggle-nextval"
          type="button"
          role="switch"
          aria-checked={useNextVal}
          onClick={() => onToggleNextVal(!useNextVal)}
          className="font-mono-code flex min-h-[44px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold cursor-pointer"
          style={{
            backgroundColor: useNextVal ? 'var(--accent-code-line-bg)' : 'var(--bg-elevated)',
            borderColor: useNextVal ? 'var(--accent-code-line-border)' : 'var(--border-subtle)',
            color: useNextVal ? 'var(--accent-code-line)' : 'var(--text-secondary)',
          }}
        >
          <Zap size={14} />
          <span>{useNextVal ? 'nextval 优化' : '标准 next'}</span>
        </button>

        {/* Main String S & Pattern T Inputs */}
        <div className="flex items-center gap-1.5">
          <label
            htmlFor="input-kmp-text"
            className="font-mono-code text-xs font-semibold"
            style={{ color: 'var(--text-secondary)' }}
          >
            S
          </label>
          <input
            id="input-kmp-text"
            type="text"
            maxLength={24}
            value={text}
            onChange={(e) => onChangeText(e.target.value)}
            className="font-mono-code h-11 w-36 rounded-lg border px-2 text-xs outline-none xl:w-44"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <label
            htmlFor="input-kmp-pattern"
            className="font-mono-code text-xs font-semibold"
            style={{ color: 'var(--text-secondary)' }}
          >
            T
          </label>
          <input
            id="input-kmp-pattern"
            type="text"
            maxLength={14}
            value={pattern}
            onChange={(e) => onChangePattern(e.target.value)}
            className="font-mono-code h-11 w-28 rounded-lg border px-2 text-xs outline-none xl:w-36"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        {/* 3 Classic 408 Presets */}
        <div className="flex items-center gap-1">
          {KMP_PRESETS.map((preset) => (
            <button
              key={preset.id}
              id={`btn-kmp-preset-${preset.id}`}
              type="button"
              onClick={() => onSelectPreset(preset)}
              title={preset.description}
              className="font-mono-code min-h-[44px] whitespace-nowrap rounded-lg border px-2 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor:
                  pattern === preset.pattern && text === preset.text
                    ? 'var(--accent-pointer-soft)'
                    : 'var(--bg-elevated)',
                borderColor:
                  pattern === preset.pattern && text === preset.text
                    ? 'var(--accent-pointer)'
                    : 'var(--border-subtle)',
                color:
                  pattern === preset.pattern && text === preset.text
                    ? 'var(--accent-pointer)'
                    : 'var(--text-secondary)',
              }}
            >
              {preset.shortLabel}
            </button>
          ))}
        </div>

        {/* Run Button */}
        <button
          id="btn-kmp-run"
          type="button"
          onClick={onRunFromStart}
          className="ml-auto flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold cursor-pointer"
          style={{
            backgroundColor: 'var(--accent-pointer)',
            color: 'var(--text-on-accent)',
          }}
        >
          <Play size={14} fill="currentColor" />
          <span>从头演练</span>
        </button>
      </div>
    </section>
  );
}
