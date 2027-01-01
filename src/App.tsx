import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  generateLinkedListSnapshots,
  getLinkedListTemplate,
  type LinkedListOperation,
  type LinkedListParams,
} from './algorithms/linkedList';
import {
  CodePanel,
  ControlStrip,
  HeaderBar,
  LinkedListCanvas,
  TimelineBar,
} from './components';
import { SnapshotEngine } from './engine';
import {
  applyThemeToDocument,
  DEFAULT_THEME,
  type ThemeId,
} from './themes/themes';

const THEME_STORAGE_KEY = 'ds-lab-408-theme';

function loadInitialTheme(): ThemeId {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  return saved === 'warm-blueprint' || saved === 'dark-lab' ? saved : DEFAULT_THEME;
}

export function App() {
  const [theme, setTheme] = useState<ThemeId>(loadInitialTheme);
  const [codePanelOpen, setCodePanelOpen] = useState<boolean>(true);

  // Linked List Stage 1 parameters
  const [operation, setOperation] = useState<LinkedListOperation>('insertByPos');
  const [withHeadNode, setWithHeadNode] = useState<boolean>(true);
  const [initialValues, setInitialValues] = useState<number[]>([10, 20, 30, 40]);
  const [position, setPosition] = useState<number>(2);
  const [value, setValue] = useState<number>(25);
  const [wrongOrder, setWrongOrder] = useState<boolean>(false);

  // Playback state
  const [frameIndex, setFrameIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);

  // Bidirectional code <-> canvas pointer highlight
  const [hoveredPointer, setHoveredPointer] = useState<string | null>(null);
  const [pinnedPointer, setPinnedPointer] = useState<string | null>(null);

  // Sync theme to <html data-theme="...">
  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [theme]);

  const params: LinkedListParams = useMemo(
    () => ({
      operation,
      withHeadNode,
      initialValues,
      position,
      value,
      wrongOrder: operation === 'insertByPos' ? wrongOrder : false,
    }),
    [operation, withHeadNode, initialValues, position, value, wrongOrder],
  );

  // Universal SnapshotEngine built purely from algorithm params
  const engine = useMemo(() => {
    const frames = generateLinkedListSnapshots(params);
    return new SnapshotEngine(frames);
  }, [params]);

  const template = useMemo(
    () => getLinkedListTemplate(params.operation, params.withHeadNode, params.wrongOrder),
    [params.operation, params.withHeadNode, params.wrongOrder],
  );

  // Reset playback cursor whenever engine regenerates
  useEffect(() => {
    engine.reset();
    setFrameIndex(0);
    setIsPlaying(false);
    setPinnedPointer(null);
  }, [engine]);

  // Subscribe to SnapshotEngine updates
  useEffect(() => {
    return engine.subscribe((_snapshot, idx) => {
      setFrameIndex(idx);
    });
  }, [engine]);

  const totalFrames = engine.getTotal();
  const safeIndex = Math.min(frameIndex, totalFrames - 1);
  const currentSnapshot = engine.getAt(safeIndex) ?? engine.getCurrent();

  const handleStepForward = useCallback(() => {
    setIsPlaying(false);
    engine.stepForward();
  }, [engine]);

  const handleStepBack = useCallback(() => {
    setIsPlaying(false);
    engine.stepBackward();
  }, [engine]);

  const handleSeek = useCallback(
    (index: number) => {
      setIsPlaying(false);
      engine.seek(index);
    },
    [engine],
  );

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    engine.reset();
  }, [engine]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (!prev && engine.isAtEnd()) {
        engine.reset();
      }
      return !prev;
    });
  }, [engine]);

  const handleRunFromStart = useCallback(() => {
    engine.reset();
    setFrameIndex(0);
    setIsPlaying(true);
  }, [engine]);

  // Auto-advance timer when playing
  useEffect(() => {
    if (!isPlaying) return;
    if (engine.isAtEnd()) {
      setIsPlaying(false);
      return;
    }
    const intervalMs = Math.round(1050 / speed);
    const timer = window.setInterval(() => {
      if (engine.canStepForward()) {
        engine.stepForward();
      } else {
        setIsPlaying(false);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, engine]);

  // Desktop keyboard shortcuts: Space (play/pause), ArrowLeft/Right (step), R (reset)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepForward();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepBack();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleStepForward, handleStepBack, handleReset]);

  const activePointersSet = useMemo(
    () => new Set(currentSnapshot.pointers.map((p) => p.name)),
    [currentSnapshot.pointers],
  );

  const effectiveHighlightedPointer = hoveredPointer ?? pinnedPointer;

  const handleTogglePinPointer = useCallback((name: string) => {
    setPinnedPointer((prev) => (prev === name ? null : name));
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark-lab' ? 'warm-blueprint' : 'dark-lab'));
  }, []);

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Top Navigation & Mode Controls */}
      <HeaderBar
        operation={operation}
        onSelectOperation={setOperation}
        withHeadNode={withHeadNode}
        onToggleHeadNode={setWithHeadNode}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        codePanelOpen={codePanelOpen}
        onToggleCodePanel={() => setCodePanelOpen((v) => !v)}
      />

      {/* Operation Input Parameters & 408 Bug Toggle */}
      <ControlStrip
        operation={operation}
        initialValues={initialValues}
        position={position}
        value={value}
        wrongOrder={wrongOrder}
        onUpdateValues={setInitialValues}
        onUpdatePosition={setPosition}
        onUpdateValue={setValue}
        onToggleWrongOrder={setWrongOrder}
        onRunFromStart={handleRunFromStart}
      />

      {/* Main Split Laboratory Workspace */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Collapsible Left C Code & Variable Watch Panel */}
        <div
          className={
            codePanelOpen
              ? 'h-full w-[360px] shrink-0 overflow-hidden md:w-[400px] xl:w-[445px]'
              : 'hidden'
          }
        >
          <CodePanel
            template={template}
            activeLine={currentSnapshot.activeLine}
            variables={currentSnapshot.variables}
            activePointers={activePointersSet}
            highlightedPointer={effectiveHighlightedPointer}
            pinnedPointer={pinnedPointer}
            onHoverPointer={setHoveredPointer}
            onTogglePinPointer={handleTogglePinPointer}
          />
        </div>

        {/* Right Interactive SVG Visualization Stage + Floating Timeline */}
        <section
          aria-label="单链表交互式可视化画布"
          className="relative flex min-w-0 flex-1 flex-col overflow-hidden"
        >
          <LinkedListCanvas
            snapshot={currentSnapshot}
            highlightedPointer={effectiveHighlightedPointer}
            onSelectPointer={setPinnedPointer}
          />

          <TimelineBar
            currentIndex={safeIndex}
            total={totalFrames}
            isPlaying={isPlaying}
            speed={speed}
            narration={currentSnapshot.narration}
            alertType={currentSnapshot.alert?.type}
            onStepBack={handleStepBack}
            onStepForward={handleStepForward}
            onTogglePlay={handleTogglePlay}
            onSeek={handleSeek}
            onReset={handleReset}
            onChangeSpeed={setSpeed}
          />
        </section>
      </main>
    </div>
  );
}

export default App;
