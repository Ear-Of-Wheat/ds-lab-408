import { useEffect, useState } from 'react';
import { HelpCircle, Play, Plus } from 'lucide-react';
import {
  BTREE_PRESETS,
  parseBTreeSequence,
  type BTreePreset,
} from '../algorithms/bTree';
import type { BTreeOrder } from '../engine';

interface BTreeControlsProps {
  order: BTreeOrder;
  sequence: number[];
  targetKey: number;
  quizMode: boolean;
  activePresetId: string | null;
  onChangeOrder: (order: BTreeOrder) => void;
  onSelectPreset: (preset: BTreePreset) => void;
  onChangeSequence: (values: number[]) => void;
  onChangeTargetKey: (val: number) => void;
  onInsertSingle: () => void;
  onToggleQuizMode: (enabled: boolean) => void;
  onRunFromStart: () => void;
}

export function BTreeControls({
  order,
  sequence,
  targetKey,
  quizMode,
  activePresetId,
  onChangeOrder,
  onSelectPreset,
  onChangeSequence,
  onChangeTargetKey,
  onInsertSingle,
  onToggleQuizMode,
  onRunFromStart,
}: BTreeControlsProps) {
  const [seqText, setSeqText] = useState(sequence.join(', '));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSeqText(sequence.join(', '));
    setError(null);
  }, [sequence]);

  const handleSeqChange = (raw: string) => {
    setSeqText(raw);
    const parsed = parseBTreeSequence(raw);
    setError(parsed.error);
    if (!parsed.error) {
      onChangeSequence(parsed.values);
    }
  };

  return (
    <section
      aria-label="B 树阶数与插入分裂配置栏"
      className="shrink-0 border-b px-3 py-1.5 lg:px-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        {/* 3-Order vs 5-Order Switch */}
        <div
          role="group"
          aria-label="B 树阶数切换"
          className="flex items-center rounded-xl border p-0.5"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {([3, 5] as const).map((ord) => {
            const active = order === ord;
            return (
              <button
                key={ord}
                id={`btn-btree-order-${ord}`}
                type="button"
                onClick={() => onChangeOrder(ord)}
                className="font-mono-code min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent-pointer)' : 'transparent',
                  color: active ? 'var(--text-on-accent)' : 'var(--text-secondary)',
                }}
              >
                {ord} 阶{ord === 3 ? '(2-3树)' : '(408)'}
              </button>
            );
          })}
        </div>

        {/* 3 Classic 408 Presets */}
        <div className="flex items-center gap-1">
          {BTREE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              id={`btn-btree-preset-${preset.id}`}
              type="button"
              onClick={() => onSelectPreset(preset)}
              title={preset.description}
              className="min-h-[44px] whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor:
                  activePresetId === preset.id ? 'var(--accent-pointer-soft)' : 'var(--bg-elevated)',
                borderColor:
                  activePresetId === preset.id ? 'var(--accent-pointer)' : 'var(--border-subtle)',
                color:
                  activePresetId === preset.id ? 'var(--accent-pointer)' : 'var(--text-secondary)',
              }}
            >
              {preset.shortLabel}
            </button>
          ))}
        </div>

        {/* Sequence Input */}
        <input
          id="input-btree-seq"
          type="text"
          aria-label="B 树批量插入序列"
          value={seqText}
          onChange={(e) => handleSeqChange(e.target.value)}
          placeholder="10, 20, 30, 40, 50"
          className="font-mono-code h-11 w-36 rounded-lg border px-2.5 text-xs outline-none xl:w-48"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: error ? 'var(--accent-danger)' : 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />

        {/* Single Key Insert */}
        <div className="flex items-center gap-1">
          <input
            id="input-btree-target"
            type="number"
            aria-label="B 树单个插入关键字"
            value={targetKey}
            onChange={(e) => {
              const n = Number.parseInt(e.target.value, 10);
              onChangeTargetKey(Number.isNaN(n) ? 0 : n);
            }}
            className="font-mono-code h-11 w-16 rounded-lg border px-2 text-center text-xs outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            id="btn-btree-insert"
            type="button"
            onClick={onInsertSingle}
            className="flex min-h-[44px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-completed-bg)',
              borderColor: 'var(--accent-completed-border)',
              color: 'var(--accent-completed)',
            }}
          >
            <Plus size={14} />
            <span>插入</span>
          </button>
        </div>

        {/* Right: Quiz Mode Toggle + Run */}
        <div className="ml-auto flex items-center gap-2">
          {error && (
            <span className="text-xs font-medium" style={{ color: 'var(--accent-danger)' }}>
              {error}
            </span>
          )}
          <button
            id="btn-btree-quiz-mode"
            type="button"
            role="switch"
            aria-checked={quizMode}
            onClick={() => onToggleQuizMode(!quizMode)}
            className="flex min-h-[44px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: quizMode ? 'var(--accent-code-line-bg)' : 'var(--bg-elevated)',
              borderColor: quizMode ? 'var(--accent-code-line-border)' : 'var(--border-subtle)',
              color: quizMode ? 'var(--accent-code-line)' : 'var(--text-secondary)',
            }}
          >
            <HelpCircle size={15} />
            <span>{quizMode ? '刷题自测：开' : '刷题自测'}</span>
          </button>

          <button
            id="btn-btree-run"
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
