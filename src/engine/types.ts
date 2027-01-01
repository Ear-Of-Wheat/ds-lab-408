export type DataStructureType =
  | 'linked-list'
  | 'binary-tree'
  | 'avl-tree'
  | 'stack-expr'
  | 'kmp'
  | 'graph'
  | 'sorting'
  | 'b-tree'
  | 'hash-table';

export type NodeVisualStatus =
  | 'normal'
  | 'active'
  | 'visiting'
  | 'leaked'
  | 'new'
  | 'completed'
  | 'deleting'
  | 'unbalanced'
  | 'rotating';

export interface SnapshotNode {
  readonly id: string;
  readonly address: string;
  readonly data: string | number;
  readonly nextId: string | null;
  readonly status: NodeVisualStatus;
  readonly isHead?: boolean;
  /** Layout column slot for stable geometry across frames (Linked List) */
  readonly slot?: number;
  /** Layout row lane: 0 = main chain, -1 = staging above, 1 = staging below */
  readonly row?: number;
  /** Binary Tree / AVL child & parent links */
  readonly leftId?: string | null;
  readonly rightId?: string | null;
  readonly parentId?: string | null;
  /** Computed 2D layout coordinates (for Binary Tree / AVL / Graph) */
  readonly x?: number;
  readonly y?: number;
  /** AVL node height and balance factor BF = h(L) - h(R) */
  readonly height?: number;
  readonly bf?: number;
  /** Optional short badge shown on the node (e.g., HEAD, NEW, FREE, LEAK) */
  readonly tag?: string;
  /** Extensible metadata bag for future algorithms */
  readonly meta?: Readonly<Record<string, unknown>>;
}

export type PointerRole = 'head' | 'cursor' | 'new' | 'target' | 'aux';

export interface PointerTag {
  readonly name: string;
  readonly targetId: string | null;
  readonly role?: PointerRole;
}

export interface BrokenEdge {
  readonly id: string;
  readonly fromId: string;
  readonly toId: string;
  readonly label?: string;
}

export interface ComplexityMetrics {
  readonly pointerHops: number;
  readonly comparisons: number;
  readonly allocCount: number;
  readonly freeCount: number;
}

export type AlertType = 'memory_leak' | 'error' | 'warning' | 'success';

export interface SnapshotAlert {
  readonly type: AlertType;
  readonly title: string;
  readonly message: string;
}

export interface HighlightedEdge {
  readonly fromId: string;
  readonly toId: string;
  readonly isSelfLoop?: boolean;
}

export interface AuxStructureItem {
  readonly id: string;
  readonly label: string;
  readonly subLabel?: string;
  readonly nodeId?: string;
  readonly highlight?: boolean;
}

export interface AuxStructureState {
  readonly kind: 'call-stack' | 'stack' | 'queue';
  readonly title: string;
  readonly items: readonly AuxStructureItem[];
}

export type ImbalanceKind = 'LL' | 'RR' | 'LR' | 'RL';

export interface UnbalancedSubtreeHighlight {
  readonly rootId: string;
  readonly nodeIds: readonly string[];
  readonly kind: ImbalanceKind;
  readonly label: string;
}

export interface SnapshotQuiz {
  readonly id: string;
  readonly kind:
    | 'avl-rotation'
    | 'bt-next-output'
    | 'graph-next-vertex'
    | 'btree-split-promote';
  readonly prompt: string;
  readonly options: readonly string[];
  readonly correctAnswer: string;
  readonly explanation: string;
}

/* ========================= Stage 3 & 4 Domain States ========================= */

export type GraphAlgorithm = 'dijkstra' | 'prim';

export interface GraphVertexSnapshot {
  readonly id: string;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly status: 'unvisited' | 'candidate' | 'current' | 'settled';
}

export interface GraphEdgeSnapshot {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly weight: number;
  readonly status: 'normal' | 'checking' | 'relaxed' | 'tree';
}

export interface GraphTableEntry {
  readonly vertexId: string;
  readonly label: string;
  readonly settled: boolean;
  readonly distOrCost: number | null; // null represents ∞
  readonly prevDistOrCost?: number | null; // non-undefined when updated this step
  readonly parentOrPath: string | null; // null represents -1 / none
  readonly prevParentOrPath?: string | null;
  readonly isCurrent?: boolean;
  readonly justUpdated?: boolean;
}

export interface GraphSnapshotState {
  readonly algorithm: GraphAlgorithm;
  readonly directed: boolean;
  readonly startId: string;
  readonly vertices: readonly GraphVertexSnapshot[];
  readonly edges: readonly GraphEdgeSnapshot[];
  readonly table: readonly GraphTableEntry[];
  readonly mstTotalWeight?: number;
  readonly mstEdgeCount?: number;
  readonly round: number;
}

export type KmpPhase = 'next' | 'match';

export interface KmpSnapshotState {
  readonly phase: KmpPhase;
  readonly useNextVal: boolean;
  readonly text: string;
  readonly pattern: string;
  /** 1-indexed arrays: index 0 unused (null), indices 1..m hold values */
  readonly next: readonly (number | null)[];
  readonly nextval: readonly (number | null)[];
  /** 1-indexed positions j where T[j] == T[next[j]] triggered nextval optimization */
  readonly optimizedIndices: readonly number[];
  /** 1-indexed pointers */
  readonly i: number;
  readonly j: number;
  /** Visual horizontal shift of pattern (0-based char offset under S) */
  readonly patternShift: number;
  readonly compareResult: 'match' | 'mismatch' | 'none';
  readonly jumpArc?: Readonly<{ fromJ: number; toJ: number; label: string }>;
  readonly matchedStartIndices: readonly number[];
  readonly activeNextIndex?: number;
  readonly alternativeComparisons?: number;
}

export type SortingAlgorithm = 'quick' | 'heap' | 'merge' | 'shell';

export interface SortingItem {
  readonly id: string;
  readonly value: number;
  readonly status:
    | 'normal'
    | 'comparing'
    | 'swapping'
    | 'pivot'
    | 'sorted'
    | 'group'
    | 'heap-active';
}

export interface SortingSnapshotState {
  readonly algorithm: SortingAlgorithm;
  readonly items: readonly SortingItem[];
  readonly pointers: Readonly<Record<string, number>>;
  readonly pivotSlot?: Readonly<{ value: number; holeIndex: number }>;
  readonly auxArray?: readonly (number | null)[];
  readonly auxActiveIndex?: number;
  readonly gap?: number;
  readonly groupIndices?: readonly number[];
  readonly heapSize?: number;
  readonly activeRange?: readonly [number, number];
  readonly sortedIndices: readonly number[];
  readonly movesCount: number;
  readonly complexity: Readonly<{
    timeAvg: string;
    timeWorst: string;
    space: string;
    stable: boolean;
  }>;
}

export type StackExprMode = 'infix-to-postfix' | 'eval-postfix';

export interface StackExprItem {
  readonly id: string;
  readonly label: string;
  readonly role?: 'operator' | 'paren' | 'operand';
  readonly highlight?: boolean;
}

export interface StackExprSnapshotState {
  readonly mode: StackExprMode;
  readonly tokens: readonly string[];
  readonly scanIndex: number;
  readonly stack: readonly StackExprItem[];
  readonly outputTokens: readonly string[];
  readonly compareNote?: string;
  readonly activeCalc?: Readonly<{
    left: string;
    op: string;
    right: string;
    result: string;
  }>;
  readonly finalResult?: string;
}

/* ========================= Stage 5 Domain States ========================= */

export type BTreeOrder = 3 | 5;

export interface BTreeNodeSnapshot {
  readonly id: string;
  readonly address: string;
  readonly keys: readonly number[];
  readonly childIds: readonly string[];
  readonly parentId: string | null;
  readonly isLeaf: boolean;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly depth: number;
  readonly status: 'normal' | 'visiting' | 'active' | 'overflow' | 'new' | 'completed';
  /** 0-based index of key currently highlighted inside this node (e.g. newly inserted or split middle key) */
  readonly highlightKeyIndex?: number;
  /** 0-based index of middle key about to promote during overflow split */
  readonly promoteKeyIndex?: number;
}

export interface BTreeSnapshotState {
  readonly order: BTreeOrder;
  readonly rootId: string | null;
  readonly nodes: readonly BTreeNodeSnapshot[];
  readonly height: number;
  readonly totalKeys: number;
  readonly splitCount: number;
  readonly activeKey?: number;
  readonly promotingKey?: number;
}

export type HashCollisionMode = 'linear-probing' | 'chaining';

export interface HashChainNode {
  readonly id: string;
  readonly address: string;
  readonly key: number;
  readonly status: 'normal' | 'active' | 'new' | 'found' | 'visiting';
}

export interface HashSlotSnapshot {
  readonly index: number;
  /** Value for linear probing (null if empty) */
  readonly value: number | null;
  readonly status: 'empty' | 'occupied' | 'probing' | 'collision' | 'inserted' | 'found' | 'not-found';
  /** Linked chain nodes for chaining mode */
  readonly chain: readonly HashChainNode[];
}

export interface AslSuccessTerm {
  readonly key: number;
  readonly homeAddr: number;
  readonly probes: number;
  readonly pathIndices: readonly number[];
}

export interface AslFailTerm {
  readonly addr: number;
  readonly probes: number;
  readonly pathIndices: readonly number[];
}

export interface HashAslBreakdown {
  readonly successTerms: readonly AslSuccessTerm[];
  readonly successNumerator: number;
  readonly successDenominator: number;
  readonly successValue: number;
  readonly failTerms: readonly AslFailTerm[];
  readonly failNumerator: number;
  readonly failDenominator: number; // Strictly p!
  readonly failValue: number;
  readonly loadFactor: number;
}

export interface HashTableSnapshotState {
  readonly mode: HashCollisionMode;
  readonly action: 'build' | 'search';
  readonly tableSize: number; // m
  readonly divisor: number; // p (H(key) = key % p)
  readonly slots: readonly HashSlotSnapshot[];
  readonly currentKey?: number;
  readonly homeAddr?: number;
  readonly probePath: readonly number[];
  readonly searchResult?: 'found' | 'not-found';
  readonly searchComparisons?: number;
  readonly asl: Readonly<HashAslBreakdown>;
}

export interface Snapshot {
  readonly index: number;
  readonly structureType: DataStructureType;
  readonly nodes: readonly SnapshotNode[];
  readonly pointers: readonly PointerTag[];
  readonly brokenEdges: readonly BrokenEdge[];
  readonly activeLine: number;
  readonly variables: Readonly<Record<string, string>>;
  readonly narration: string;
  readonly metrics: Readonly<ComplexityMetrics>;
  readonly alert?: Readonly<SnapshotAlert>;
  readonly highlightedEdge?: Readonly<HighlightedEdge>;
  /** Real-time auxiliary structure (Call Stack / Explicit Stack S / Queue Q) */
  readonly auxStructure?: Readonly<AuxStructureState>;
  /** Real-time traversal output sequence */
  readonly outputSequence?: readonly (string | number)[];
  /** Highlight minimal unbalanced subtree in AVL tree */
  readonly unbalancedSubtree?: Readonly<UnbalancedSubtreeHighlight>;
  /** 408 "先猜后看" interactive quiz checkpoint */
  readonly quiz?: Readonly<SnapshotQuiz>;
  /** Stage 3 & 4 domain-specific immutable states */
  readonly graphState?: Readonly<GraphSnapshotState>;
  readonly kmpState?: Readonly<KmpSnapshotState>;
  readonly sortingState?: Readonly<SortingSnapshotState>;
  readonly stackExprState?: Readonly<StackExprSnapshotState>;
  /** Stage 5 domain-specific immutable states */
  readonly bTreeState?: Readonly<BTreeSnapshotState>;
  readonly hashTableState?: Readonly<HashTableSnapshotState>;
}

export type SnapshotInput = Omit<Snapshot, 'index'>;
