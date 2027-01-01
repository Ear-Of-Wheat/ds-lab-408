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
  generateGraphSnapshots,
  getGraphPreset,
  getGraphTemplate,
  GRAPH_PRESETS,
  MGRAPH_STRUCT_DEFINITION,
} from './algorithms/graph';
import {
  generateKmpSnapshots,
  getKmpTemplate,
  KMP_PRESETS,
  SSTRING_STRUCT_DEFINITION,
  type KmpPreset,
} from './algorithms/kmp';
import {
  C_STRUCT_DEFINITION,
  generateLinkedListSnapshots,
  getLinkedListTemplate,
  type LinkedListOperation,
} from './algorithms/linkedList';
import {
  generateSortingSnapshots,
  getSortingTemplate,
  SORT_ARRAY_STRUCT_DEFINITION,
  SORTING_PRESETS,
} from './algorithms/sorting';
import {
  generateStackExprSnapshots,
  getStackExprTemplate,
  SQSTACK_STRUCT_DEFINITION,
  STACK_EXPR_PRESETS,
  tokenizeInfixExpression,
  type StackExprPreset,
} from './algorithms/stackExpr';
import {
  AvlTreeControls,
  BinaryTreeControls,
  CodePanel,
  ControlStrip,
  GraphCanvas,
  GraphControls,
  HeaderBar,
  KmpCanvas,
  KmpControls,
  LinkedListCanvas,
  SortingCanvas,
  SortingControls,
  StackExprCanvas,
  StackExprControls,
  TimelineBar,
  TreeCanvas,
  type LabModule,
} from './components';
import {
  SnapshotEngine,
  type GraphAlgorithm,
  type KmpPhase,
  type SortingAlgorithm,
  type StackExprMode,
} from './engine';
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

  // --- Module 1: Linked List ---
  const [llOperation, setLlOperation] = useState<LinkedListOperation>('insertByPos');
  const [withHeadNode, setWithHeadNode] = useState<boolean>(true);
  const [llInitialValues, setLlInitialValues] = useState<number[]>([10, 20, 30, 40]);
  const [llPosition, setLlPosition] = useState<number>(2);
  const [llValue, setLlValue] = useState<number>(25);
  const [llWrongOrder, setLlWrongOrder] = useState<boolean>(false);

  // --- Module 2: Binary Tree Traversal ---
  const [btTraversal, setBtTraversal] = useState<BinaryTreeTraversal>('inorder');
  const [btImpl, setBtImpl] = useState<TraversalImpl>('iterative');
  const [btLevelOrderInput, setBtLevelOrderInput] = useState<(number | null)[]>(
    () => [...BINARY_TREE_PRESETS[0].values],
  );

  // --- Module 3: AVL Balanced Tree ---
  const [avlMode, setAvlMode] = useState<AvlOperationMode>('build');
  const [avlSequence, setAvlSequence] = useState<number[]>(() => [...AVL_PRESETS[2].sequence]);
  const [avlBaseSequence, setAvlBaseSequence] = useState<number[]>(() => [...AVL_PRESETS[2].sequence]);
  const [avlTargetValue, setAvlTargetValue] = useState<number>(35);
  const [activeAvlPreset, setActiveAvlPreset] = useState<string | null>(AVL_PRESETS[2].id);
  const [avlRunCounter, setAvlRunCounter] = useState<number>(0);

  // --- Module 4: Stack & Expression Evaluation ---
  const [exprMode, setExprMode] = useState<StackExprMode>('infix-to-postfix');
  const [exprText, setExprText] = useState<string>(STACK_EXPR_PRESETS[1].expression);

  // --- Module 5: KMP Pattern Matching ---
  const [kmpPhase, setKmpPhase] = useState<KmpPhase>('next');
  const [kmpText, setKmpText] = useState<string>(KMP_PRESETS[0].text);
  const [kmpPattern, setKmpPattern] = useState<string>(KMP_PRESETS[0].pattern);
  const [kmpUseNextVal, setKmpUseNextVal] = useState<boolean>(true);

  // --- Module 6: Graph Algorithms (Dijkstra & Prim) ---
  const [graphAlg, setGraphAlg] = useState<GraphAlgorithm>('dijkstra');
  const [graphPresetId, setGraphPresetId] = useState<string>(GRAPH_PRESETS[0].id);
  const [graphStartId, setGraphStartId] = useState<string>('V0');

  // --- Module 7: Classic Sorting ---
  const [sortAlg, setSortAlg] = useState<SortingAlgorithm>('quick');
  const [sortValues, setSortValues] = useState<number[]>(() => [...SORTING_PRESETS[0].values]);

  // --- Shared 408 "先猜后看" Quiz Mode (Binary Tree, AVL, Graph) ---
  const [quizMode, setQuizMode] = useState<boolean>(true);
  const [answeredQuizzes, setAnsweredQuizzes] = useState<Record<string, string>>({});
  const [dismissedQuizzes, setDismissedQuizzes] = useState<Record<string, boolean>>({});
  const resumeAfterQuizRef = useRef<boolean>(false);
  const autoContinueTimerRef = useRef<number | null>(null);

  // --- Unified Playback & Code <-> Canvas Linkage ---
  const [frameIndex, setFrameIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [hoveredPointer, setHoveredPointer] = useState<string | null>(null);
  const [pinnedPointer, setPinnedPointer] = useState<string | null>(null);
  const autoPlayNextEngineRef = useRef<boolean>(false);

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Master SnapshotEngine & C Template switch across all 7 modules
  const { engine, template, structLabel, structLines } = useMemo(() => {
    switch (activeModule) {
      case 'linked-list': {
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

      case 'binary-tree': {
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

      case 'avl-tree': {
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
      }

      case 'stack-expr': {
        const frames = generateStackExprSnapshots({
          mode: exprMode,
          expression: exprText,
        });
        return {
          engine: new SnapshotEngine(frames),
          template: getStackExprTemplate(exprMode),
          structLabel: 'SqStack 定义',
          structLines: SQSTACK_STRUCT_DEFINITION,
        };
      }

      case 'kmp': {
        const frames = generateKmpSnapshots({
          phase: kmpPhase,
          text: kmpText,
          pattern: kmpPattern,
          useNextVal: kmpUseNextVal,
        });
        return {
          engine: new SnapshotEngine(frames),
          template: getKmpTemplate(kmpPhase, kmpUseNextVal),
          structLabel: 'SString 定义',
          structLines: SSTRING_STRUCT_DEFINITION,
        };
      }

      case 'graph': {
        const frames = generateGraphSnapshots({
          algorithm: graphAlg,
          presetId: graphPresetId,
          startId: graphStartId,
        });
        return {
          engine: new SnapshotEngine(frames),
          template: getGraphTemplate(graphAlg),
          structLabel: 'MGraph 定义',
          structLines: MGRAPH_STRUCT_DEFINITION,
        };
      }

      case 'sorting': {
        const frames = generateSortingSnapshots({
          algorithm: sortAlg,
          values: sortValues,
        });
        return {
          engine: new SnapshotEngine(frames),
          template: getSortingTemplate(sortAlg),
          structLabel: '数组约定',
          structLines: SORT_ARRAY_STRUCT_DEFINITION,
        };
      }
    }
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
    exprMode,
    exprText,
    kmpPhase,
    kmpText,
    kmpPattern,
    kmpUseNextVal,
    graphAlg,
    graphPresetId,
    graphStartId,
    sortAlg,
    sortValues,
  ]);

  useEffect(() => {
    return () => {
      if (autoContinueTimerRef.current !== null) {
        window.clearTimeout(autoContinueTimerRef.current);
      }
    };
  }, []);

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

  useEffect(() => {
    return engine.subscribe((_snap, idx) => {
      setFrameIndex(idx);
    });
  }, [engine]);

  const totalFrames = engine.getTotal();
  const safeIndex = Math.min(frameIndex, totalFrames - 1);
  const currentSnapshot = engine.getAt(safeIndex) ?? engine.getCurrent();

  // Quiz Checkpoint controller (active for Binary Tree, AVL Tree, Graph)
  const moduleSupportsQuiz =
    activeModule === 'binary-tree' ||
    activeModule === 'avl-tree' ||
    activeModule === 'graph';
  const currentQuiz = moduleSupportsQuiz ? currentSnapshot.quiz : undefined;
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

  // Unified transport actions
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
    if (isWaitingForQuizAnswer) return;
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

  useEffect(() => {
    if (!isPlaying || isWaitingForQuizAnswer) return;
    if (engine.isAtEnd()) {
      setIsPlaying(false);
      return;
    }
    const intervalMs = Math.round(1000 / speed);
    const timer = window.setInterval(() => {
      if (engine.canStepForward()) {
        engine.stepForward();
      } else {
        setIsPlaying(false);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, isWaitingForQuizAnswer, speed, engine]);

  // Unified desktop keyboard shortcuts across ALL 7 modules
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

  // Module-specific handlers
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

  const handleSelectExprPreset = useCallback((preset: StackExprPreset) => {
    setExprText(preset.expression);
    if (!preset.isNumeric && exprMode === 'eval-postfix') {
      setExprMode('infix-to-postfix');
    }
  }, [exprMode]);

  const handleSelectKmpPreset = useCallback((preset: KmpPreset) => {
    setKmpText(preset.text);
    setKmpPattern(preset.pattern);
  }, []);

  const handleChangeGraphPreset = useCallback((pid: string) => {
    setGraphPresetId(pid);
    const preset = getGraphPreset(pid);
    if (!preset.vertices.some((v) => v.id === graphStartId)) {
      setGraphStartId(preset.vertices[0].id);
    }
  }, [graphStartId]);

  const exprTokenCheck = useMemo(() => tokenizeInfixExpression(exprText), [exprText]);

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
      {/* 7-Module Global Navigation Bar */}
      <HeaderBar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        codePanelOpen={codePanelOpen}
        onToggleCodePanel={() => setCodePanelOpen((v) => !v)}
      />

      {/* Module-Specific Control Strips */}
      {activeModule === 'linked-list' && (
        <ControlStrip
          operation={llOperation}
          onSelectOperation={setLlOperation}
          withHeadNode={withHeadNode}
          onToggleHeadNode={setWithHeadNode}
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

      {activeModule === 'stack-expr' && (
        <StackExprControls
          mode={exprMode}
          expression={exprText}
          onChangeMode={setExprMode}
          onChangeExpression={setExprText}
          onSelectPreset={handleSelectExprPreset}
          onRunFromStart={handleRunFromStart}
        />
      )}

      {activeModule === 'kmp' && (
        <KmpControls
          phase={kmpPhase}
          text={kmpText}
          pattern={kmpPattern}
          useNextVal={kmpUseNextVal}
          onChangePhase={setKmpPhase}
          onChangeText={setKmpText}
          onChangePattern={setKmpPattern}
          onToggleNextVal={setKmpUseNextVal}
          onSelectPreset={handleSelectKmpPreset}
          onRunFromStart={handleRunFromStart}
        />
      )}

      {activeModule === 'graph' && (
        <GraphControls
          algorithm={graphAlg}
          presetId={graphPresetId}
          startId={graphStartId}
          quizMode={quizMode}
          onChangeAlgorithm={setGraphAlg}
          onChangePreset={handleChangeGraphPreset}
          onChangeStartId={setGraphStartId}
          onToggleQuizMode={setQuizMode}
          onRunFromStart={handleRunFromStart}
        />
      )}

      {activeModule === 'sorting' && (
        <SortingControls
          algorithm={sortAlg}
          values={sortValues}
          onChangeAlgorithm={setSortAlg}
          onChangeValues={setSortValues}
          onRunFromStart={handleRunFromStart}
        />
      )}

      {/* Main Split Laboratory Workspace */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Collapsible Left C Code & Variable Watch Panel */}
        <div
          className={
            codePanelOpen
              ? 'h-full w-[350px] shrink-0 overflow-hidden md:w-[390px] xl:w-[440px]'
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

        {/* Right Interactive Visualization Canvas + Unified Floating Timeline */}
        <section
          aria-label="数据结构与算法交互式可视化画布"
          className="relative flex min-w-0 flex-1 flex-col overflow-hidden"
        >
          {activeModule === 'linked-list' && (
            <LinkedListCanvas
              snapshot={currentSnapshot}
              highlightedPointer={effectiveHighlightedPointer}
              onSelectPointer={setPinnedPointer}
            />
          )}

          {(activeModule === 'binary-tree' || activeModule === 'avl-tree') && (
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

          {activeModule === 'stack-expr' && (
            <StackExprCanvas
              snapshot={currentSnapshot}
              isNumericExpression={exprTokenCheck.isNumeric && !exprTokenCheck.error}
              onSwitchToEval={() => {
                setExprMode('eval-postfix');
                autoPlayNextEngineRef.current = true;
              }}
            />
          )}

          {activeModule === 'kmp' && <KmpCanvas snapshot={currentSnapshot} />}

          {activeModule === 'graph' && (
            <GraphCanvas
              snapshot={currentSnapshot}
              presetId={graphPresetId}
              quizMode={quizMode}
              activeQuizSelected={activeQuizSelected}
              showQuizCard={showQuizCard}
              onSelectQuizOption={handleSelectQuizOption}
              onContinueAfterQuiz={handleContinueAfterQuiz}
            />
          )}

          {activeModule === 'sorting' && <SortingCanvas snapshot={currentSnapshot} />}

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
