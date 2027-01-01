import { useEffect, useState } from 'react';
import { HelpCircle, Minus, Play, Plus } from 'lucide-react';
import {
  AVL_PRESETS,
  parseAvlSequence,
  type AvlPreset,
} from '../algorithms/avlTree';

interface AvlTreeControlsProps {
  sequence: number[];
  targetValue: number;
  quizMode: boolean;
  activePresetId: string | null;
  onSelectPreset: (preset: AvlPreset) => void;
  onChangeSequence: (values: number[]) => void;
  onChangeTargetValue: (val: number) => void;
  onInsertSingle: () => void;
  onDeleteSingle: () => void;
  onToggleQuizMode: (enabled: boolean) => void;
  onRunFromStart: () => void;
}

export function AvlTreeControls({
  sequence,
  targetValue,
  quizMode,
  activePresetId,
  onSelectPreset,
  onChangeSequence,
  onChangeTargetValue,
  onInsertSingle,
  onDeleteSingle,
  onToggleQuizMode,
  onRunFromStart,
}: AvlTreeControlsProps) {
  const [seqText, setSeqText] = useState(sequence.join(', '));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSeqText(sequence.join(', '));
    setError(null);
  }, [sequence]);

  const handleSeqChange = (raw: string) => {
    setSeqText(raw);
    const parsed = parseAvlSequence(raw);
    setError(parsed.error);
    if (!parsed.error) {
      onChangeSequence(parsed.values);
    }
  };

  return (
    <section
      aria-label="AVL 平衡树操作与旋转预设栏"
      className="shrink-0 border-b px-3 py-1.5 lg:px-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        {/* 4 Classic 408 Rotation Presets (LL / RR / LR / RL) */}
        <div
          role="group"
          aria-label="四种经典失衡旋转考题预设"
          className="flex items-center gap-1 rounded-xl border p-0.5"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {AVL_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                id={`btn-avl-preset-${preset.id}`}
                type="button"
                onClick={() => onSelectPreset(preset)}
                title={preset.description}
                className="font-mono-code min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-bold transition-all cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent-pointer)' : 'transparent',
                  color: active ? 'var(--text-on-accent)' : 'var(--text-secondary)',
                }}
              >
                {preset.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Batch Sequence Input */}
        <div className="flex items-center gap-1.5">
          <label
            htmlFor="input-avl-seq"
            className="hidden text-xs font-medium whitespace-nowrap 2xl:inline"
            style={{ color: 'var(--text-secondary)' }}
          >
            建树序列
          </label>
          <input
            id="input-avl-seq"
            type="text"
            value={seqText}
            onChange={(e) => handleSeqChange(e.target.value)}
            placeholder="40, 20, 50, 10, 30, 5"
            className="font-mono-code h-11 w-40 rounded-lg border px-2.5 text-xs outline-none xl:w-48"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: error ? 'var(--accent-danger)' : 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        {/* Single Value Insert / Delete */}
        <div className="flex items-center gap-1">
          <input
            id="input-avl-target"
            type="number"
            aria-label="单值插入或删除关键字"
            value={targetValue}
            onChange={(e) => {
              const n = Number.parseInt(e.target.value, 10);
              onChangeTargetValue(Number.isNaN(n) ? 0 : n);
            }}
            className="font-mono-code h-11 w-16 rounded-lg border px-2 text-center text-xs outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            id="btn-avl-insert"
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
          <button
            id="btn-avl-delete"
            type="button"
            onClick={onDeleteSingle}
            className="flex min-h-[44px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-danger-bg)',
              borderColor: 'var(--accent-danger-border)',
              color: 'var(--accent-danger)',
            }}
          >
            <Minus size={14} />
            <span>删除</span>
          </button>
        </div>

        {/* Quiz Mode Toggle & Run */}
        <div className="ml-auto flex items-center gap-2">
          {error && (
            <span className="text-xs font-medium" style={{ color: 'var(--accent-danger)' }}>
              {error}
            </span>
          )}
          <button
            id="btn-avl-quiz-mode"
            type="button"
            role="switch"
            aria-checked={quizMode}
            onClick={() => onToggleQuizMode(!quizMode)}
            className="flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-all cursor-pointer"
            style={{
              backgroundColor: quizMode ? 'var(--accent-code-line-bg)' : 'var(--bg-elevated)',
              borderColor: quizMode ? 'var(--accent-code-line-border)' : 'var(--border-subtle)',
              color: quizMode ? 'var(--accent-code-line)' : 'var(--text-secondary)',
            }}
          >
            <HelpCircle size={15} />
            <span>{quizMode ? '刷题自测：已开启' : '刷题自测模式'}</span>
          </button>

          <button
            id="btn-avl-run"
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
