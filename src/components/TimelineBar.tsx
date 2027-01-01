import {
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import type { AlertType } from '../engine';

interface TimelineBarProps {
  currentIndex: number;
  total: number;
  isPlaying: boolean;
  speed: number;
  narration: string;
  alertType?: AlertType;
  onStepBack: () => void;
  onStepForward: () => void;
  onTogglePlay: () => void;
  onSeek: (index: number) => void;
  onReset: () => void;
  onChangeSpeed: (speed: number) => void;
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2] as const;

export function TimelineBar({
  currentIndex,
  total,
  isPlaying,
  speed,
  narration,
  alertType,
  onStepBack,
  onStepForward,
  onTogglePlay,
  onSeek,
  onReset,
  onChangeSpeed,
}: TimelineBarProps) {
  const canBack = currentIndex > 0;
  const canForward = currentIndex < total - 1;

  const dotColor =
    alertType === 'memory_leak' || alertType === 'error'
      ? 'var(--accent-danger)'
      : alertType === 'success'
        ? 'var(--accent-completed)'
        : 'var(--accent-pointer)';

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center gap-2 px-3 sm:bottom-4 sm:px-5">
      {/* Single-line Plain-Chinese Narration Bar (人话解说条) */}
      <div
        id="narration-bar"
        className="floating-glass pointer-events-auto flex w-full max-w-4xl items-center gap-2.5 rounded-xl px-3.5 py-2"
        role="status"
        aria-live="polite"
      >
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{
            backgroundColor: dotColor,
            boxShadow: `0 0 10px ${dotColor}`,
          }}
        />
        <span
          className="font-mono-code shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            color: 'var(--text-secondary)',
          }}
        >
          解说
        </span>
        <p
          className="truncate text-xs font-medium sm:text-[13px]"
          title={narration}
          style={{ color: 'var(--text-primary)' }}
        >
          {narration}
        </p>
      </div>

      {/* Floating Timeline Control Dock */}
      <div
        id="timeline-controls"
        className="floating-glass pointer-events-auto flex w-full max-w-4xl flex-wrap items-center gap-1.5 rounded-2xl px-2.5 py-2 sm:flex-nowrap sm:gap-2"
      >
        {/* Transport buttons (all >= 44x44px for tablet touch) */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            id="btn-reset"
            type="button"
            onClick={onReset}
            title="重置到初始帧 (R)"
            aria-label="重置"
            className="flex h-11 w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <RotateCcw size={17} />
          </button>

          <button
            id="btn-step-back"
            type="button"
            onClick={onStepBack}
            disabled={!canBack}
            title="上一步 (←)"
            aria-label="上一步"
            className="flex h-11 w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <SkipBack size={18} />
          </button>

          <button
            id="btn-play-pause"
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? '暂停 (Space)' : '播放 (Space)'}
            aria-label={isPlaying ? '暂停' : '播放'}
            className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform active:scale-95 cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-pointer)',
              color: 'var(--text-on-accent)',
              boxShadow: '0 0 16px var(--accent-pointer-glow)',
            }}
          >
            {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </button>

          <button
            id="btn-step-forward"
            type="button"
            onClick={onStepForward}
            disabled={!canForward}
            title="下一步 (→)"
            aria-label="下一步"
            className="flex h-11 w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <SkipForward size={18} />
          </button>
        </div>

        {/* Draggable Scrubber */}
        <div className="flex min-w-[72px] flex-1 items-center gap-2 px-1">
          <input
            id="timeline-scrubber"
            type="range"
            aria-label="算法执行进度条"
            min={0}
            max={Math.max(0, total - 1)}
            value={currentIndex}
            onChange={(e) => onSeek(Number.parseInt(e.target.value, 10))}
            className="lab-scrubber w-full"
          />
          <span
            className="font-mono-code shrink-0 text-xs font-semibold tabular-nums"
            style={{ color: 'var(--text-secondary)' }}
          >
            {currentIndex + 1}/{total}
          </span>
        </div>

        {/* Speed Selector */}
        <div
          role="group"
          aria-label="播放倍速选择"
          className="flex shrink-0 items-center rounded-xl border p-0.5"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {SPEED_OPTIONS.map((opt) => {
            const active = speed === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => onChangeSpeed(opt)}
                className="font-mono-code flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg px-1 text-xs font-semibold transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                  color: active ? 'var(--accent-pointer)' : 'var(--text-muted)',
                }}
              >
                {opt}x
              </button>
            );
          })}
        </div>

        {/* Desktop Shortcut Hint */}
        <div
          className="font-mono-code hidden items-center gap-1.5 text-[10.5px] xl:flex"
          style={{ color: 'var(--text-muted)' }}
        >
          <kbd className="rounded border px-1.5 py-0.5" style={{ borderColor: 'var(--border-subtle)' }}>
            Space
          </kbd>
          <kbd className="rounded border px-1.5 py-0.5" style={{ borderColor: 'var(--border-subtle)' }}>
            ←/→
          </kbd>
          <kbd className="rounded border px-1.5 py-0.5" style={{ borderColor: 'var(--border-subtle)' }}>
            R
          </kbd>
        </div>
      </div>
    </div>
  );
}
