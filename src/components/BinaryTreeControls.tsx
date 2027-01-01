import { useEffect, useState } from 'react';
import { HelpCircle, Play } from 'lucide-react';
import {
  BINARY_TREE_PRESETS,
  BINARY_TREE_TRAVERSALS,
  formatLevelOrderInput,
  parseLevelOrderInput,
  type BinaryTreeTraversal,
  type TraversalImpl,
} from '../algorithms/binaryTree';

interface BinaryTreeControlsProps {
  traversal: BinaryTreeTraversal;
  impl: TraversalImpl;
  levelOrderInput: (number | null)[];
  quizMode: boolean;
  onChangeTraversal: (t: BinaryTreeTraversal) => void;
  onChangeImpl: (impl: TraversalImpl) => void;
  onChangeInput: (vals: (number | null)[]) => void;
  onToggleQuizMode: (enabled: boolean) => void;
  onRunFromStart: () => void;
}

export function BinaryTreeControls({
  traversal,
  impl,
  levelOrderInput,
  quizMode,
  onChangeTraversal,
  onChangeImpl,
  onChangeInput,
  onToggleQuizMode,
  onRunFromStart,
}: BinaryTreeControlsProps) {
  const [text, setText] = useState(formatLevelOrderInput(levelOrderInput));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setText(formatLevelOrderInput(levelOrderInput));
    setError(null);
  }, [levelOrderInput]);

  const handleTextChange = (raw: string) => {
    setText(raw);
    const parsed = parseLevelOrderInput(raw);
    setError(parsed.error);
    if (!parsed.error) {
      onChangeInput(parsed.values);
    }
  };

  const supportsImpl = traversal !== 'levelorder';

  return (
    <section
      aria-label="二叉树遍历配置栏"
      className="shrink-0 border-b px-3 py-1.5 lg:px-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        {/* Traversal Selector */}
        <div
          role="group"
          aria-label="遍历方式选择"
          className="flex items-center rounded-xl border p-0.5"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {BINARY_TREE_TRAVERSALS.map((item) => {
            const active = item.id === traversal;
            return (
              <button
                key={item.id}
                id={`btn-bt-${item.id}`}
                type="button"
                onClick={() => onChangeTraversal(item.id)}
                className="min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors cursor-pointer"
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

        {/* Recursive vs Iterative Toggle */}
        {supportsImpl && (
          <div
            role="group"
            aria-label="递归与非递归切换"
            className="flex items-center rounded-xl border p-0.5"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              id="btn-bt-recursive"
              type="button"
              onClick={() => onChangeImpl('recursive')}
              className="min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors cursor-pointer"
              style={{
                backgroundColor: impl === 'recursive' ? 'var(--accent-pointer-soft)' : 'transparent',
                color: impl === 'recursive' ? 'var(--accent-pointer)' : 'var(--text-secondary)',
                border:
                  impl === 'recursive'
                    ? '1px solid var(--accent-pointer)'
                    : '1px solid transparent',
              }}
            >
              递归
            </button>
            <button
              id="btn-bt-iterative"
              type="button"
              onClick={() => onChangeImpl('iterative')}
              className="min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors cursor-pointer"
              style={{
                backgroundColor: impl === 'iterative' ? 'var(--accent-pointer-soft)' : 'transparent',
                color: impl === 'iterative' ? 'var(--accent-pointer)' : 'var(--text-secondary)',
                border:
                  impl === 'iterative'
                    ? '1px solid var(--accent-pointer)'
                    : '1px solid transparent',
              }}
            >
              非递归(栈)
            </button>
          </div>
        )}

        {/* Custom Level-Order Array Input */}
        <div className="flex items-center gap-1.5">
          <label
            htmlFor="input-bt-array"
            className="hidden text-xs font-medium whitespace-nowrap xl:inline"
            style={{ color: 'var(--text-secondary)' }}
          >
            层序建树
          </label>
          <input
            id="input-bt-array"
            type="text"
            value={text}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder="1, 2, 3, null, 4, 5, 6"
            className="font-mono-code h-11 w-44 rounded-lg border px-2.5 text-xs outline-none xl:w-52"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: error ? 'var(--accent-danger)' : 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </div>

        {/* 3 Classic 408 Presets */}
        <div className="flex items-center gap-1">
          {BINARY_TREE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              id={`btn-bt-preset-${preset.id}`}
              type="button"
              onClick={() => onChangeInput(preset.values)}
              title={preset.description}
              className="min-h-[44px] whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {preset.shortLabel}
            </button>
          ))}
        </div>

        {/* 408 "先猜后看" Quiz Mode Toggle + Run */}
        <div className="ml-auto flex items-center gap-2">
          {error && (
            <span className="text-xs font-medium" style={{ color: 'var(--accent-danger)' }}>
              {error}
            </span>
          )}
          <button
            id="btn-bt-quiz-mode"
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
            id="btn-bt-run"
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
