import { useEffect, useState } from 'react';
import { Dices, Play } from 'lucide-react';
import {
  parseSortArray,
  SORTING_ALGORITHMS,
  SORTING_PRESETS,
} from '../algorithms/sorting';
import type { SortingAlgorithm } from '../engine';

interface SortingControlsProps {
  algorithm: SortingAlgorithm;
  values: number[];
  onChangeAlgorithm: (alg: SortingAlgorithm) => void;
  onChangeValues: (vals: number[]) => void;
  onRunFromStart: () => void;
}

export function SortingControls({
  algorithm,
  values,
  onChangeAlgorithm,
  onChangeValues,
  onRunFromStart,
}: SortingControlsProps) {
  const [text, setText] = useState(values.join(', '));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setText(values.join(', '));
    setError(null);
  }, [values]);

  const handleTextChange = (raw: string) => {
    setText(raw);
    const parsed = parseSortArray(raw);
    setError(parsed.error);
    if (!parsed.error) {
      onChangeValues(parsed.values);
    }
  };

  const handleRandomize = () => {
    const len = 8;
    const rand = Array.from({ length: len }, () => Math.floor(Math.random() * 88) + 10);
    onChangeValues(rand);
  };

  return (
    <section
      aria-label="经典排序算法配置栏"
      className="shrink-0 border-b px-3 py-1.5 lg:px-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        {/* 4 Sorting Algorithms */}
        <div
          role="group"
          aria-label="排序算法切换"
          className="flex items-center rounded-xl border p-0.5"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {SORTING_ALGORITHMS.map((alg) => {
            const active = alg.id === algorithm;
            return (
              <button
                key={alg.id}
                id={`btn-sort-${alg.id}`}
                type="button"
                onClick={() => onChangeAlgorithm(alg.id)}
                className="min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent-pointer)' : 'transparent',
                  color: active ? 'var(--text-on-accent)' : 'var(--text-secondary)',
                }}
              >
                {alg.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Custom Array Input */}
        <input
          id="input-sort-array"
          type="text"
          aria-label="待排序数组"
          value={text}
          onChange={(e) => handleTextChange(e.target.value)}
          className="font-mono-code h-11 w-40 rounded-lg border px-2.5 text-xs outline-none xl:w-48"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: error ? 'var(--accent-danger)' : 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />

        {/* Presets + Randomize */}
        <div className="flex items-center gap-1">
          {SORTING_PRESETS.map((p) => (
            <button
              key={p.id}
              id={`btn-sort-preset-${p.id}`}
              type="button"
              onClick={() => onChangeValues([...p.values])}
              className="min-h-[44px] whitespace-nowrap rounded-lg border px-2 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {p.label}
            </button>
          ))}
          <button
            id="btn-sort-random"
            type="button"
            onClick={handleRandomize}
            title="随机生成数组"
            className="flex min-h-[44px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Dices size={14} />
            <span>随机</span>
          </button>
        </div>

        {/* Right Run Button */}
        <div className="ml-auto flex items-center gap-2">
          {error && (
            <span className="text-xs font-medium" style={{ color: 'var(--accent-danger)' }}>
              {error}
            </span>
          )}
          <button
            id="btn-sort-run"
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
