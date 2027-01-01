import { HelpCircle, Play } from 'lucide-react';
import { getGraphPreset, GRAPH_PRESETS } from '../algorithms/graph';
import type { GraphAlgorithm } from '../engine';

interface GraphControlsProps {
  algorithm: GraphAlgorithm;
  presetId: string;
  startId: string;
  quizMode: boolean;
  onChangeAlgorithm: (alg: GraphAlgorithm) => void;
  onChangePreset: (presetId: string) => void;
  onChangeStartId: (startId: string) => void;
  onToggleQuizMode: (enabled: boolean) => void;
  onRunFromStart: () => void;
}

export function GraphControls({
  algorithm,
  presetId,
  startId,
  quizMode,
  onChangeAlgorithm,
  onChangePreset,
  onChangeStartId,
  onToggleQuizMode,
  onRunFromStart,
}: GraphControlsProps) {
  const preset = getGraphPreset(presetId);

  return (
    <section
      aria-label="图论算法配置栏"
      className="shrink-0 border-b px-3 py-1.5 lg:px-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        {/* Dijkstra vs Prim Switch */}
        <div
          role="group"
          aria-label="图论算法选择"
          className="flex items-center rounded-xl border p-0.5"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            id="btn-graph-dijkstra"
            type="button"
            onClick={() => onChangeAlgorithm('dijkstra')}
            className="min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: algorithm === 'dijkstra' ? 'var(--accent-pointer)' : 'transparent',
              color: algorithm === 'dijkstra' ? 'var(--text-on-accent)' : 'var(--text-secondary)',
            }}
          >
            Dijkstra 最短路
          </button>
          <button
            id="btn-graph-prim"
            type="button"
            onClick={() => onChangeAlgorithm('prim')}
            className="min-h-[44px] whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: algorithm === 'prim' ? 'var(--accent-pointer)' : 'transparent',
              color: algorithm === 'prim' ? 'var(--text-on-accent)' : 'var(--text-secondary)',
            }}
          >
            Prim 最小生成树
          </button>
        </div>

        {/* 3 Classic 408 Graph Presets */}
        <div className="flex items-center gap-1">
          {GRAPH_PRESETS.map((p) => (
            <button
              key={p.id}
              id={`btn-graph-preset-${p.id}`}
              type="button"
              onClick={() => onChangePreset(p.id)}
              title={p.description}
              className="min-h-[44px] whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium cursor-pointer"
              style={{
                backgroundColor:
                  presetId === p.id ? 'var(--accent-pointer-soft)' : 'var(--bg-elevated)',
                borderColor:
                  presetId === p.id ? 'var(--accent-pointer)' : 'var(--border-subtle)',
                color: presetId === p.id ? 'var(--accent-pointer)' : 'var(--text-secondary)',
              }}
            >
              {p.shortLabel}
            </button>
          ))}
        </div>

        {/* Start Vertex Selector */}
        <div className="flex items-center gap-1.5">
          <label
            htmlFor="select-graph-start"
            className="text-xs font-medium whitespace-nowrap"
            style={{ color: 'var(--text-secondary)' }}
          >
            起点
          </label>
          <select
            id="select-graph-start"
            value={startId}
            onChange={(e) => onChangeStartId(e.target.value)}
            className="font-mono-code h-11 rounded-lg border px-2.5 text-xs font-bold outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {preset.vertices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        {/* Self-Quiz Toggle + Run */}
        <div className="ml-auto flex items-center gap-2">
          <button
            id="btn-graph-quiz-mode"
            type="button"
            role="switch"
            aria-checked={quizMode}
            onClick={() => onToggleQuizMode(!quizMode)}
            className="flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer"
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
            id="btn-graph-run"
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
