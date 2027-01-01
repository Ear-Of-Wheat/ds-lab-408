import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AVL_PRESETS,
  AVLNODE_STRUCT_DEFINITION,
  generateAvlSnapshots,
  getAvlTemplate,
  type AvlOperationMode,
  type AvlPreset,
} from './algorithms/avlTree';
import {
  BINARY_TREE_PRESETS,
  BITNODE_STRUCT_DEFINITION,
  generateBinaryTreeSnapshots,
  getBinaryTreeTemplate,
  type BinaryTreeTraversal,
  type TraversalImpl,
} from './algorithms/binaryTree';
import {
  C_STRUCT_DEFINITION,
  generateLinkedListSnapshots,
  getLinkedListTemplate,
  type LinkedListOperation,
} from './algorithms/linkedList';
import {
  AvlTreeControls,
  BinaryTreeControls,
  CodePanel,
  ControlStrip,
  HeaderBar,
  LinkedListCanvas,
  TimelineBar,
  TreeCanvas,
  type LabModule,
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
  const [activeModule, setActiveModule] = useState<LabModule>('linked-list');

  // --- Module 0 (Stage 1): Linked List state ---
  const [llOperation, setLlOperation] = useState<LinkedListOperation>('insertByPos');
  const [withHeadNode, setWithHeadNode] = useState<boolean>(true);
  const [llInitialValues, setLlInitialValues] = useState<number[]>([10, 20, 30, 40]);
  const [llPosition, setLlPosition] = useState<number>(2);
  const [llValue, setLlValue] = useState<number>(25);
  const [llWrongOrder, setLlWrongOrder] = useState<boolean>(false);

  // --- Module 1 (Stage 2): Binary Tree Traversal state ---
  const [btTraversal, setBtTraversal] = useState<BinaryTreeTraversal>('inorder');
  const [btImpl, setBtImpl] = useState<TraversalImpl>('iterative');
  const [btLevelOrderInput, setBtLevelOrderInput] = useState<(number | null)[]>(
    () => [...BINARY_TREE_PRESETS[0].values],
  );

  // --- Module 2 (Stage 2): AVL Balanced Tree state ---
  const [avlMode, setAvlMode] = useState<AvlOperationMode>('build');
  const [avlSequence, setAvlSequence] = useState<number[]>(() => [...AVL_PRESETS[2].sequence]);
  const [avlBaseSequence, setAvlBaseSequence] = useState<number[]>(() => [...AVL_PRESETS[2].sequence]);
  const [avlTargetValue, setAvlTargetValue] = useState<number>(35);
  const [activeAvlPreset, setActiveAvlPreset] = useState<string | null>(AVL_PRESETS[2].id);
  const [avlRunCounter, setAvlRunCounter] = useState<number>(0);

  // --- Shared 408 "先猜后看" Quiz Mode state (Binary Tree & AVL) ---
  const [quizMode, setQuizMode] = useState<boolean>(true);
  const [answeredQuizzes, setAnsweredQuizzes] = useState<Record<string, string>>({});
  const [dismissedQuizzes, setDismissedQuizzes] = useState<Record<string, boolean>>({});
  const resumeAfterQuizRef = useRef<boolean>(false);
  const autoContinueTimerRef = useRef<number | null>(null);

  // --- Unified Playback & Code<->Canvas Linkage state ---
  const [frameIndex, setFrameIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [hoveredPointer, setHoveredPointer] = useState<string | null>(null);
  const [pinnedPointer, setPinnedPointer] = useState<string | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage restrictions
    }
  }, [theme]);

  // Build universal SnapshotEngine + C template for whichever module is active
  const { engine, template, structLabel, structLines } = useMemo(() => {
    if (activeModule === 'linked-list') {
      const effectiveWrong = llOperation === 'insertByPos' ? llWrongOrder : false;
      const frames = generateLinkedListSnapshots({
        operation: llOperation,
        withHeadNode,
        initialValues: llInitialValues,
        position: llPosition,
        value: llValue,
        wrongOrder: effectiveWrong,
      });
      return {
        engine: new SnapshotEngine(frames),
        template: getLinkedListTemplate(llOperation, withHeadNode, effectiveWrong),
        structLabel: 'LNode 定义',
        structLines: C_STRUCT_DEFINITION,
      };
    }

    if (activeModule === 'binary-tree') {
      const frames = generateBinaryTreeSnapshots({
        traversal: btTraversal,
        impl: btImpl,
        levelOrderInput: btLevelOrderInput,
      });
      return {
        engine: new SnapshotEngine(frames),
        template: getBinaryTreeTemplate(btTraversal, btImpl),
        structLabel: 'BiTNode 定义',
        structLines: BITNODE_STRUCT_DEFINITION,
      };
    }

    // AVL Tree
    const frames = generateAvlSnapshots({
      mode: avlMode,
      sequence: avlMode === 'build' ? avlSequence : avlBaseSequence,
      targetValue: avlTargetValue,
    });
    return {
      engine: new SnapshotEngine(frames),
      template: getAvlTemplate(avlMode),
      structLabel: 'AVLNode 定义',
      structLines: AVLNODE_STRUCT_DEFINITION,
    };
  }, [
    activeModule,
    llOperation,
    withHeadNode,
    llInitialValues,
    llPosition,
    llValue,
    llWrongOrder,
    btTraversal,
    btImpl,
    btLevelOrderInput,
    avlMode,
    avlSequence,
    avlBaseSequence,
    avlTargetValue,
    avlRunCounter,
  ]);

  // Clear pending quiz timers on unmount
  useEffect(() => {
    return () => {
      if (autoContinueTimerRef.current !== null) {
        window.clearTimeout(autoContinueTimerRef.current);
      }
    };
  }, []);

  const autoPlayNextEngineRef = useRef<boolean>(false);

  // Reset playback and quiz progress whenever engine regenerates
  useEffect(() => {
    engine.reset();
    setFrameIndex(0);
    setPinnedPointer(null);
    setAnsweredQuizzes({});
    setDismissedQuizzes({});
    resumeAfterQuizRef.current = false;
    if (autoContinueTimerRef.current !== null) {
      window.clearTimeout(autoContinueTimerRef.current);
      autoContinueTimerRef.current = null;
    }
    if (autoPlayNextEngineRef.current) {
      autoPlayNextEngineRef.current = false;
      setIsPlaying(true);
    } else {
      setIsPlaying(false);
    }
  }, [engine]);

  // Subscribe to engine index changes
  useEffect(() => {
    return engine.subscribe((_snap, idx) => {
      setFrameIndex(idx);
    });
  }, [engine]);

  const totalFrames = engine.getTotal();
  const safeIndex = Math.min(frameIndex, totalFrames - 1);
  const currentSnapshot = engine.getAt(safeIndex) ?? engine.getCurrent();

  // Quiz checkpoint logic: pause automatically when hitting an unanswered quiz frame
  const currentQuiz = activeModule !== 'linked-list' ? currentSnapshot.quiz : undefined;
  const activeQuizSelected = currentQuiz ? (answeredQuizzes[currentQuiz.id] ?? null) : null;
  const isQuizDismissed = currentQuiz ? Boolean(dismissedQuizzes[currentQuiz.id]) : false;
  const showQuizCard = Boolean(quizMode && currentQuiz && !isQuizDismissed);
  const isWaitingForQuizAnswer = Boolean(quizMode && currentQuiz && activeQuizSelected === null);

  useEffect(() => {
    if (isWaitingForQuizAnswer && isPlaying) {
      resumeAfterQuizRef.current = true;
      setIsPlaying(false);
    }
  }, [isWaitingForQuizAnswer, isPlaying]);

  const handleContinueAfterQuiz = useCallback(() => {
    if (autoContinueTimerRef.current !== null) {
      window.clearTimeout(autoContinueTimerRef.current);
      autoContinueTimerRef.current = null;
    }
    if (currentQuiz) {
      setDismissedQuizzes((prev) => ({ ...prev, [currentQuiz.id]: true }));
    }
    if (engine.canStepForward()) {
      engine.stepForward();
    }
    if (resumeAfterQuizRef.current) {
      resumeAfterQuizRef.current = false;
      setIsPlaying(true);
    }
  }, [currentQuiz, engine]);

  const handleSelectQuizOption = useCallback(
    (option: string) => {
      if (!currentQuiz) return;
      setAnsweredQuizzes((prev) => ({ ...prev, [currentQuiz.id]: option }));
      if (autoContinueTimerRef.current !== null) {
        window.clearTimeout(autoContinueTimerRef.current);
      }
      // Give learner a crisp 1.8s window to read the 408 explanation, then smoothly continue
      autoContinueTimerRef.current = window.setTimeout(() => {
        setDismissedQuizzes((prev) => ({ ...prev, [currentQuiz.id]: true }));
        if (engine.canStepForward()) {
          engine.stepForward();
        }
        if (resumeAfterQuizRef.current) {
          resumeAfterQuizRef.current = false;
          setIsPlaying(true);
        }
      }, 1800);
    },
    [currentQuiz, engine],
  );

  // Unified playback actions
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
    setAnsweredQuizzes({});
    setDismissedQuizzes({});
    resumeAfterQuizRef.current = false;
    engine.reset();
  }, [engine]);

  const handleTogglePlay = useCallback(() => {
    if (isWaitingForQuizAnswer) {
      return;
    }
    setIsPlaying((prev) => {
      if (!prev && engine.isAtEnd()) {
        setAnsweredQuizzes({});
        setDismissedQuizzes({});
        engine.reset();
      }
      return !prev;
    });
  }, [engine, isWaitingForQuizAnswer]);

  const handleRunFromStart = useCallback(() => {
    setAnsweredQuizzes({});
    setDismissedQuizzes({});
    resumeAfterQuizRef.current = false;
    engine.reset();
    setFrameIndex(0);
    setIsPlaying(true);
  }, [engine]);

  // Auto-advance timer
  useEffect(() => {
    if (!isPlaying || isWaitingForQuizAnswer) return;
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
  }, [isPlaying, isWaitingForQuizAnswer, speed, engine]);

  // Desktop keyboard shortcuts across ALL modules: Space, ArrowLeft, ArrowRight, R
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

  // AVL interactive handlers
  const handleSelectAvlPreset = useCallback((preset: AvlPreset) => {
    setActiveAvlPreset(preset.id);
    setAvlMode('build');
    setAvlSequence([...preset.sequence]);
    setAvlBaseSequence([...preset.sequence]);
    setAvlRunCounter((c) => c + 1);
    autoPlayNextEngineRef.current = true;
  }, []);

  const handleChangeAvlSequence = useCallback((values: number[]) => {
    setActiveAvlPreset(null);
    setAvlMode('build');
    setAvlSequence(values);
    setAvlBaseSequence(values);
  }, []);

  const handleAvlInsertSingle = useCallback(() => {
    setActiveAvlPreset(null);
    const currentTreeSeq = [...avlSequence];
    setAvlBaseSequence(currentTreeSeq);
    if (!currentTreeSeq.includes(avlTargetValue)) {
      setAvlSequence([...currentTreeSeq, avlTargetValue]);
    }
    setAvlMode('insert');
    setAvlRunCounter((c) => c + 1);
    autoPlayNextEngineRef.current = true;
  }, [avlSequence, avlTargetValue]);

  const handleAvlDeleteSingle = useCallback(() => {
    setActiveAvlPreset(null);
    const currentTreeSeq = [...avlSequence];
    setAvlBaseSequence(currentTreeSeq);
    setAvlSequence(currentTreeSeq.filter((v) => v !== avlTargetValue));
    setAvlMode('delete');
    setAvlRunCounter((c) => c + 1);
    autoPlayNextEngineRef.current = true;
  }, [avlSequence, avlTargetValue]);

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
      {/* Top Module Navigation, Head-Node Toggle & Dual Theme Switcher */}
      <HeaderBar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        withHeadNode={withHeadNode}
        onToggleHeadNode={setWithHeadNode}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        codePanelOpen={codePanelOpen}
        onToggleCodePanel={() => setCodePanelOpen((v) => !v)}
      />

      {/* Module-Specific Parameter & Operation Control Strip */}
      {activeModule === 'linked-list' && (
        <ControlStrip
          operation={llOperation}
          onSelectOperation={setLlOperation}
          initialValues={llInitialValues}
          position={llPosition}
          value={llValue}
          wrongOrder={llWrongOrder}
          onUpdateValues={setLlInitialValues}
          onUpdatePosition={setLlPosition}
          onUpdateValue={setLlValue}
          onToggleWrongOrder={setLlWrongOrder}
          onRunFromStart={handleRunFromStart}
        />
      )}

      {activeModule === 'binary-tree' && (
        <BinaryTreeControls
          traversal={btTraversal}
          impl={btImpl}
          levelOrderInput={btLevelOrderInput}
          quizMode={quizMode}
          onChangeTraversal={setBtTraversal}
          onChangeImpl={setBtImpl}
          onChangeInput={setBtLevelOrderInput}
          onToggleQuizMode={setQuizMode}
          onRunFromStart={handleRunFromStart}
        />
      )}

      {activeModule === 'avl-tree' && (
        <AvlTreeControls
          sequence={avlSequence}
          targetValue={avlTargetValue}
          quizMode={quizMode}
          activePresetId={activeAvlPreset}
          onSelectPreset={handleSelectAvlPreset}
          onChangeSequence={handleChangeAvlSequence}
          onChangeTargetValue={setAvlTargetValue}
          onInsertSingle={handleAvlInsertSingle}
          onDeleteSingle={handleAvlDeleteSingle}
          onToggleQuizMode={setQuizMode}
          onRunFromStart={handleRunFromStart}
        />
      )}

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
            structLabel={structLabel}
            structLines={structLines}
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
          aria-label="数据结构交互式可视化画布"
          className="relative flex min-w-0 flex-1 flex-col overflow-hidden"
        >
          {activeModule === 'linked-list' ? (
            <LinkedListCanvas
              snapshot={currentSnapshot}
              highlightedPointer={effectiveHighlightedPointer}
              onSelectPointer={setPinnedPointer}
            />
          ) : (
            <TreeCanvas
              snapshot={currentSnapshot}
              highlightedPointer={effectiveHighlightedPointer}
              quizMode={quizMode}
              activeQuizSelected={activeQuizSelected}
              showQuizCard={showQuizCard}
              onSelectQuizOption={handleSelectQuizOption}
              onContinueAfterQuiz={handleContinueAfterQuiz}
            />
          )}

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
