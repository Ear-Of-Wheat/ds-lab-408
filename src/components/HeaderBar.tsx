import { useEffect, useRef } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Compass,
  Cpu,
  GitBranch,
  Hash,
  Layers,
  Link2,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  SearchCode,
  Split,
  WifiOff,
} from 'lucide-react';
import { THEMES, type ThemeId } from '../themes/themes';

export type LabModule =
  | 'linked-list'
  | 'binary-tree'
  | 'avl-tree'
  | 'stack-expr'
  | 'kmp'
  | 'graph'
  | 'sorting'
  | 'b-tree'
  | 'hash-table';

interface HeaderBarProps {
  activeModule: LabModule;
  onSelectModule: (mod: LabModule) => void;
  theme: ThemeId;
  onToggleTheme: () => void;
  codePanelOpen: boolean;
  onToggleCodePanel: () => void;
  offlineReady: boolean;
  isOffline: boolean;
}

const MODULES: readonly {
  id: LabModule;
  label: string;
  icon: typeof Link2;
}[] = [
  { id: 'linked-list', label: '单链表', icon: Link2 },
  { id: 'binary-tree', label: '二叉树', icon: GitBranch },
  { id: 'avl-tree', label: 'AVL 树', icon: Scale },
  { id: 'stack-expr', label: '栈与表达式', icon: Layers },
  { id: 'kmp', label: 'KMP 匹配', icon: SearchCode },
  { id: 'graph', label: '图论算法', icon: Network },
  { id: 'sorting', label: '经典排序', icon: BarChart3 },
  { id: 'b-tree', label: 'B 树', icon: Split },
  { id: 'hash-table', label: '哈希表', icon: Hash },
];

export function HeaderBar({
  activeModule,
  onSelectModule,
  theme,
  onToggleTheme,
  codePanelOpen,
  onToggleCodePanel,
  offlineReady,
  isOffline,
}: HeaderBarProps) {
  const nextThemeMeta = THEMES[theme === 'dark-lab' ? 'warm-blueprint' : 'dark-lab'];
  const activeTabRef = useRef<HTMLButtonElement | null>(null);

  // Smoothly auto-center active module button inside scrollable nav rail
  useEffect(() => {
    if (activeTabRef.current && typeof activeTabRef.current.scrollIntoView === 'function') {
      activeTabRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [activeModule]);

  return (
    <header
      className="shrink-0 border-b px-2.5 py-1.5 lg:px-3.5"
      style={{
        backgroundColor: 'var(--bg-panel)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        {/* Left: Code Panel Collapse Toggle + Brand */}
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
              <Cpu size={17} />
            </div>
            <h1 className="hidden text-sm font-bold tracking-tight whitespace-nowrap sm:block">
              <span className="font-mono-code">DS-Lab 408</span>
            </h1>
          </div>
        </div>

        {/* Center: Smooth Horizontally Scrollable 9-Module Global Navigation Rail */}
        <nav
          aria-label="408 数据结构九大核心模块全大纲导航"
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto scroll-smooth rounded-xl border p-1"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {MODULES.map((mod) => {
            const active = mod.id === activeModule;
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                ref={active ? activeTabRef : null}
                id={`nav-module-${mod.id}`}
                type="button"
                onClick={() => onSelectModule(mod.id)}
                className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-all cursor-pointer xl:px-3"
                style={{
                  backgroundColor: active ? 'var(--accent-pointer)' : 'transparent',
                  color: active ? 'var(--text-on-accent)' : 'var(--text-secondary)',
                  boxShadow: active ? '0 0 12px var(--accent-pointer-glow)' : 'none',
                }}
              >
                <Icon size={14} className="shrink-0" />
                <span className="whitespace-nowrap">{mod.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Minimal PWA Offline Status Pill + Dual Theme Switcher */}
        <div className="flex shrink-0 items-center gap-1.5">
          {(offlineReady || isOffline) && (
            <span
              id="pwa-offline-indicator"
              title={isOffline ? '当前已断网，PWA 离线缓存运行中' : 'PWA 离线资源已缓存，支持断网刷题'}
              className="hidden items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold lg:inline-flex"
              style={{
                backgroundColor: isOffline
                  ? 'var(--accent-code-line-bg)'
                  : 'var(--accent-completed-bg)',
                borderColor: isOffline
                  ? 'var(--accent-code-line-border)'
                  : 'var(--accent-completed-border)',
                color: isOffline ? 'var(--accent-code-line)' : 'var(--accent-completed)',
              }}
            >
              {isOffline ? <WifiOff size={12} /> : <CheckCircle2 size={12} />}
              <span>{isOffline ? '离线中' : '可离线'}</span>
            </span>
          )}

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
            <span className="hidden 2xl:inline">{THEMES[theme].shortName}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
