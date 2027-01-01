import { useEffect, useState } from 'react';
import { Play, Search } from 'lucide-react';
import {
  HASH_TABLE_PRESETS,
  parseHashKeys,
  type HashTablePreset,
} from '../algorithms/hashTable';
import type { HashCollisionMode } from '../engine';

interface HashTableControlsProps {
  mode: HashCollisionMode;
  tableSize: number;
  divisor: number;
  keys: number[];
  searchKey: number;
  activePresetId: string | null;
  onChangeMode: (mode: HashCollisionMode) => void;
  onChangeTableSize: (m: number) => void;
  onChangeDivisor: (p: number) => void;
  onChangeKeys: (keys: number[]) => void;
  onChangeSearchKey: (k: number) => void;
  onSelectPreset: (preset: HashTablePreset) => void;
  onRunBuild: () => void;
  onRunSearch: () => void;
}

export function HashTableControls({
  mode,
  tableSize,
  divisor,
  keys,
  searchKey,
  activePresetId,
  onChangeMode,
  onChangeTableSize,
  onChangeDivisor,
  onChangeKeys,
  onChangeSearchKey,
  onSelectPreset,
  onRunBuild,
  onRunSearch,
}: HashTableControlsProps) {
  const [keysText, setKeysText] = useState(keys.join(', '));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setKeysText(keys.join(', '));
    setError(null);
  }, [keys]);

  const handleKeysChange = (raw: string) => {
    setKeysText(raw);
    const parsed = parseHashKeys(raw);
    setError(parsed.error);
    if (!parsed.error) {
      onChangeKeys(parsed.values);
    }
  };

  return (
    <section
      aria-label="哈希表参数与冲突解决模式配置栏"
      className="shrink-0 border-b px-3 py-1.5 lg:px-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        {/* Linear Probing vs Chaining Switch */}
        <div
          role="group"
          aria-label="冲突处理方式切换"
          className="flex items-center rounded-xl border p-0.5"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            id="btn-hash-linear"
            type="button"
            onClick={() => onChangeMode('linear-probing')}
            className="min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: mode === 'linear-probing' ? 'var(--accent-pointer)' : 'transparent',
              color: mode === 'linear-probing' ? 'var(--text-on-accent)' : 'var(--text-secondary)',
            }}
          >
            线性探测
          </button>
          <button
            id="btn-hash-chaining"
            type="button"
            onClick={() => onChangeMode('chaining')}
            className="min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: mode === 'chaining' ? 'var(--accent-pointer)' : 'transparent',
              color: mode === 'chaining' ? 'var(--text-on-accent)' : 'var(--text-secondary)',
            }}
          >
            拉链法
          </button>
        </div>

        {/* m & p Inputs */}
        <div className="flex items-center gap-1.5">
          <label htmlFor="input-hash-m" className="font-mono-code text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            m
          </label>
          <input
            id="input-hash-m"
            type="number"
            min={5}
            max={17}
            value={tableSize}
            onChange={(e) => {
              const v = Math.max(5, Math.min(17, Number.parseInt(e.target.value, 10) || 10));
              onChangeTableSize(v);
              if (divisor > v) onChangeDivisor(v);
            }}
            className="font-mono-code h-11 w-14 rounded-lg border px-1.5 text-center text-xs outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <label htmlFor="input-hash-p" className="font-mono-code text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            p
          </label>
          <input
            id="input-hash-p"
            type="number"
            min={2}
            max={tableSize}
            value={divisor}
            onChange={(e) => {
              const v = Math.max(2, Math.min(tableSize, Number.parseInt(e.target.value, 10) || 7));
              onChangeDivisor(v);
            }}
            className="font-mono-code h-11 w-14 rounded-lg border px-1.5 text-center text-xs outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        {/* Key Sequence Input */}
        <input
          id="input-hash-keys"
          type="text"
          aria-label="哈希插入关键字序列"
          value={keysText}
          onChange={(e) => handleKeysChange(e.target.value)}
          placeholder="7, 8, 30, 11, 18, 9, 14"
          className="font-mono-code h-11 w-36 rounded-lg border px-2 text-xs outline-none xl:w-44"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: error ? 'var(--accent-danger)' : 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />

        {/* 3 Classic 408 Presets */}
        <div className="flex items-center gap-1">
          {HASH_TABLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              id={`btn-hash-preset-${preset.id}`}
              type="button"
              onClick={() => onSelectPreset(preset)}
              title={preset.description}
              className="min-h-[44px] whitespace-nowrap rounded-lg border px-2 text-xs font-medium cursor-pointer"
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

        {/* Interactive Search Target + Search CTA */}
        <div className="flex items-center gap-1">
          <input
            id="input-hash-search"
            type="number"
            aria-label="查找目标关键字"
            value={searchKey}
            onChange={(e) => {
              const n = Number.parseInt(e.target.value, 10);
              onChangeSearchKey(Number.isNaN(n) ? 0 : n);
            }}
            className="font-mono-code h-11 w-14 rounded-lg border px-1.5 text-center text-xs outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            id="btn-hash-search"
            type="button"
            onClick={onRunSearch}
            className="flex min-h-[44px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-code-line-bg)',
              borderColor: 'var(--accent-code-line-border)',
              color: 'var(--accent-code-line)',
            }}
          >
            <Search size={14} />
            <span>查找</span>
          </button>
        </div>

        {/* Right: Build Run Button */}
        <div className="ml-auto flex items-center gap-2">
          {error && (
            <span className="text-xs font-medium" style={{ color: 'var(--accent-danger)' }}>
              {error}
            </span>
          )}
          <button
            id="btn-hash-run"
            type="button"
            onClick={onRunBuild}
            className="flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-pointer)',
              color: 'var(--text-on-accent)',
            }}
          >
            <Play size={14} fill="currentColor" />
            <span>建表演练</span>
          </button>
        </div>
      </div>
    </section>
  );
}
