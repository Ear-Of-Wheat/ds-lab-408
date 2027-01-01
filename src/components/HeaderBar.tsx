import {
  Compass,
  Cpu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import {
  LINKED_LIST_OPERATIONS,
  type LinkedListOperation,
} from '../algorithms/linkedList';
import { THEMES, type ThemeId } from '../themes/themes';

interface HeaderBarProps {
  operation: LinkedListOperation;
  onSelectOperation: (op: LinkedListOperation) => void;
  withHeadNode: boolean;
  onToggleHeadNode: (withHead: boolean) => void;
  theme: ThemeId;
  onToggleTheme: () => void;
  codePanelOpen: boolean;
  onToggleCodePanel: () => void;
}

export function HeaderBar({
  operation,
  onSelectOperation,
  withHeadNode,
  onToggleHeadNode,
  theme,
  onToggleTheme,
  codePanelOpen,
  onToggleCodePanel,
}: HeaderBarProps) {
  const nextThemeMeta = THEMES[theme === 'dark-lab' ? 'warm-blueprint' : 'dark-lab'];

  return (
    <header
      className="shrink-0 border-b px-3 py-1.5 lg:px-4"
      style={{
        backgroundColor: 'var(--bg-panel)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 lg:flex-nowrap">
        {/* Left: Code Panel Toggle + Brand */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            id="btn-toggle-code-panel"
            type="button"
            onClick={onToggleCodePanel}
            title={codePanelOpen ? '折叠 C 代码面板（全屏画布）' : '展开 C 代码面板'}
            aria-label={codePanelOpen ? '折叠 C 代码面板' : '展开 C 代码面板'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {codePanelOpen ? <PanelLeftClose size={19} /> : <PanelLeftOpen size={19} />}
          </button>

          <div className="flex items-center gap-2">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
              style={{
                backgroundColor: 'var(--accent-pointer-soft)',
                borderColor: 'var(--accent-addr-border)',
                color: 'var(--accent-pointer)',
              }}
            >
              <Cpu size={18} />
            </div>
            <div className="leading-tight">
              <h1 className="flex items-center gap-1.5 text-sm font-bold tracking-tight whitespace-nowrap sm:text-[15px]">
                <span className="font-mono-code">DS-Lab 408</span>
                <span
                  className="hidden rounded px-1.5 py-0.5 text-[11px] font-medium xl:inline-block"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--text-secondary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  单链表 · LNode
                </span>
              </h1>
              <p
                className="hidden text-[11px] 2xl:block"
                style={{ color: 'var(--text-muted)' }}
              >
                考研 408 C 语言数据结构交互式可视化实验室
              </p>
            </div>
          </div>
        </div>

        {/* Center: Operation Tabs */}
        <nav
          aria-label="单链表算法操作选择"
          className="order-3 flex w-full items-center gap-1 overflow-x-auto rounded-xl border p-1 lg:order-2 lg:w-auto"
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
                className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-all cursor-pointer xl:px-3 xl:text-[13px]"
                style={{
                  backgroundColor: active ? 'var(--accent-pointer)' : 'transparent',
                  color: active ? 'var(--text-on-accent)' : 'var(--text-secondary)',
                  boxShadow: active ? '0 0 14px var(--accent-pointer-glow)' : 'none',
                }}
              >
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Head Node Switch + Dual Theme Switch */}
        <div className="order-2 flex shrink-0 items-center gap-1.5 lg:order-3">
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
              className="min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors cursor-pointer"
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
              className="min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors cursor-pointer"
              style={{
                backgroundColor: !withHeadNode ? 'var(--accent-pointer-soft)' : 'transparent',
                color: !withHeadNode ? 'var(--accent-pointer)' : 'var(--text-secondary)',
                border: !withHeadNode
                  ? '1px solid var(--accent-pointer)'
                  : '1px solid transparent',
              }}
            >
              不带头结点
            </button>
          </div>

          {/* Theme A / B Switcher */}
          <button
            id="btn-toggle-theme"
            type="button"
            onClick={onToggleTheme}
            title={`切换至「${nextThemeMeta.name}」`}
            aria-label={`切换主题，当前：${THEMES[theme].name}`}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors cursor-pointer xl:px-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {theme === 'dark-lab' ? (
              <Moon size={16} style={{ color: 'var(--accent-pointer)' }} />
            ) : (
              <Compass size={16} style={{ color: 'var(--accent-pointer)' }} />
            )}
            <span className="hidden xl:inline">{THEMES[theme].shortName}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
