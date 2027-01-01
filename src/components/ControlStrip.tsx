import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Play } from 'lucide-react';
import {
  LINKED_LIST_OPERATIONS,
  type LinkedListOperation,
} from '../algorithms/linkedList';

interface ControlStripProps {
  operation: LinkedListOperation;
  onSelectOperation: (op: LinkedListOperation) => void;
  withHeadNode: boolean;
  onToggleHeadNode: (withHead: boolean) => void;
  initialValues: number[];
  position: number;
  value: number;
  wrongOrder: boolean;
  onUpdateValues: (values: number[]) => void;
  onUpdatePosition: (pos: number) => void;
  onUpdateValue: (val: number) => void;
  onToggleWrongOrder: (wrong: boolean) => void;
  onRunFromStart: () => void;
}

const PRESETS = [
  { label: '4 结点', values: [10, 20, 30, 40] },
  { label: '单结点', values: [42] },
  { label: '空表', values: [] },
];

export function parseNumberArray(raw: string): { values: number[]; error: string | null } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { values: [], error: null };
  }
  const tokens = trimmed
    .split(/[\s,，;；]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length > 8) {
    return { values: [], error: '最多支持 8 个结点以保持最佳可视清晰度' };
  }

  const parsed: number[] = [];
  for (const token of tokens) {
    if (!/^-?\d{1,4}$/.test(token)) {
      return { values: [], error: `无效整数 “${token}”，请输入 -9999~9999 的整数` };
    }
    parsed.push(Number.parseInt(token, 10));
  }
  return { values: parsed, error: null };
}

export function ControlStrip({
  operation,
  onSelectOperation,
  withHeadNode,
  onToggleHeadNode,
  initialValues,
  position,
  value,
  wrongOrder,
  onUpdateValues,
  onUpdatePosition,
  onUpdateValue,
  onToggleWrongOrder,
  onRunFromStart,
}: ControlStripProps) {
  const [arrayText, setArrayText] = useState(initialValues.join(', '));
  const [inputError, setInputError] = useState<string | null>(null);

  useEffect(() => {
    setArrayText(initialValues.join(', '));
    setInputError(null);
  }, [initialValues]);

  const handleArrayChange = (raw: string) => {
    setArrayText(raw);
    const { values, error } = parseNumberArray(raw);
    setInputError(error);
    if (!error) {
      onUpdateValues(values);
    }
  };

  const isBuildOp = operation === 'headInsert' || operation === 'tailInsert';
  const showPosition = operation === 'insertByPos' || operation === 'deleteByPos';
  const showValue = operation === 'insertByPos';

  return (
    <section
      aria-label="单链表操作与参数配置"
      className="shrink-0 border-b px-3 py-1.5 lg:px-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        {/* Linked List Operation Switcher */}
        <div
          role="group"
          aria-label="单链表算法操作选择"
          className="flex items-center rounded-xl border p-0.5"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {LINKED_LIST_OPERATIONS.map((item) => {
            const active = item.id === operation;
            return (
              <button
                key={item.id}
                id={`tab-op-${item.id}`}
                type="button"
                onClick={() => onSelectOperation(item.id)}
                className="min-h-[44px] whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer xl:px-2.5"
                style={{
                  backgroundColor: active ? 'var(--accent-pointer)' : 'transparent',
                  color: active ? 'var(--text-on-accent)' : 'var(--text-secondary)',
                }}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </div>

        {/* With / Without Head Node Toggle */}
        <div
          role="group"
          aria-label="头结点模式切换"
          className="flex items-center rounded-xl border p-0.5"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            id="btn-mode-with-head"
            type="button"
            onClick={() => onToggleHeadNode(true)}
            className="min-h-[44px] whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer"
            style={{
              backgroundColor: withHeadNode ? 'var(--accent-pointer-soft)' : 'transparent',
              color: withHeadNode ? 'var(--accent-pointer)' : 'var(--text-secondary)',
              border: withHeadNode
                ? '1px solid var(--accent-pointer)'
                : '1px solid transparent',
            }}
          >
            带头结点
          </button>
          <button
            id="btn-mode-without-head"
            type="button"
            onClick={() => onToggleHeadNode(false)}
            className="min-h-[44px] whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer"
            style={{
              backgroundColor: !withHeadNode ? 'var(--accent-pointer-soft)' : 'transparent',
              color: !withHeadNode ? 'var(--accent-pointer)' : 'var(--text-secondary)',
              border: !withHeadNode
                ? '1px solid var(--accent-pointer)'
                : '1px solid transparent',
            }}
          >
            无头结点
          </button>
        </div>

        {/* Initial Array Input */}
        <div className="flex flex-wrap items-center gap-1.5">
          <label
            htmlFor="input-initial-array"
            className="hidden text-xs font-medium whitespace-nowrap 2xl:inline"
            style={{ color: 'var(--text-secondary)' }}
          >
            {isBuildOp ? '数组 arr[]' : '初始链表'}
          </label>
          <div className="relative">
            <input
              id="input-initial-array"
              type="text"
              value={arrayText}
              onChange={(e) => handleArrayChange(e.target.value)}
              placeholder="留空表示空表，如 10, 20, 30"
              className="font-mono-code h-11 w-36 rounded-lg border px-2.5 text-xs outline-none transition-colors xl:w-44"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: inputError ? 'var(--accent-danger)' : 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          {/* Presets */}
          <div className="flex items-center gap-1">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onUpdateValues(preset.values)}
                className="min-h-[44px] rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Position & Value Controls */}
        {showPosition && (
          <div className="flex items-center gap-2">
            <label
              htmlFor="input-pos-i"
              className="font-mono-code text-xs font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              位序 i
            </label>
            <input
              id="input-pos-i"
              type="number"
              value={position}
              min={0}
              max={12}
              onChange={(e) => {
                const n = Number.parseInt(e.target.value, 10);
                onUpdatePosition(Number.isNaN(n) ? 1 : n);
              }}
              className="font-mono-code h-11 w-16 rounded-lg border px-2.5 text-center text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
        )}

        {showValue && (
          <div className="flex items-center gap-2">
            <label
              htmlFor="input-val-e"
              className="font-mono-code text-xs font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              元素 e
            </label>
            <input
              id="input-val-e"
              type="number"
              value={value}
              min={-999}
              max={9999}
              onChange={(e) => {
                const n = Number.parseInt(e.target.value, 10);
                onUpdateValue(Number.isNaN(n) ? 99 : n);
              }}
              className="font-mono-code h-11 w-20 rounded-lg border px-2.5 text-center text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
        )}

        {/* 408 Classic Mistake Toggle (Only for insertByPos) */}
        {operation === 'insertByPos' && (
          <button
            id="btn-toggle-wrong-order"
            type="button"
            role="switch"
            aria-checked={wrongOrder}
            onClick={() => onToggleWrongOrder(!wrongOrder)}
            className="flex min-h-[44px] items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-all cursor-pointer"
            style={{
              backgroundColor: wrongOrder ? 'var(--accent-danger-bg)' : 'var(--bg-elevated)',
              borderColor: wrongOrder ? 'var(--accent-danger-border)' : 'var(--border-subtle)',
              color: wrongOrder ? 'var(--accent-danger)' : 'var(--text-secondary)',
            }}
          >
            {wrongOrder ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
            <span>{wrongOrder ? '408 翻车现场：错误写法已开启' : '查看错误写法（断链翻车）'}</span>
          </button>
        )}

        {/* Right Quick Auto-Play Action */}
        <div className="ml-auto flex items-center gap-2">
          {inputError && (
            <span className="text-xs font-medium" style={{ color: 'var(--accent-danger)' }}>
              {inputError}
            </span>
          )}
          <button
            id="btn-run-animation"
            type="button"
            onClick={onRunFromStart}
            className="flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer"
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
