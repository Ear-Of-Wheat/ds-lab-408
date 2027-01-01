export type DataStructureType = 'linked-list' | 'binary-tree' | 'avl-tree' | 'graph';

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
  readonly kind: 'avl-rotation' | 'bt-next-output';
  readonly prompt: string;
  readonly options: readonly string[];
  readonly correctAnswer: string;
  readonly explanation: string;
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
}

export type SnapshotInput = Omit<Snapshot, 'index'>;
