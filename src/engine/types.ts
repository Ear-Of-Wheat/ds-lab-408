export type DataStructureType = 'linked-list' | 'binary-tree' | 'graph';

export type NodeVisualStatus =
  | 'normal'
  | 'active'
  | 'visiting'
  | 'leaked'
  | 'new'
  | 'completed'
  | 'deleting';

export interface SnapshotNode {
  readonly id: string;
  readonly address: string;
  readonly data: string | number;
  readonly nextId: string | null;
  readonly status: NodeVisualStatus;
  readonly isHead?: boolean;
  /** Layout column slot for stable geometry across frames */
  readonly slot?: number;
  /** Layout row lane: 0 = main chain, -1 = staging above, 1 = staging below */
  readonly row?: number;
  /** Optional short badge shown on the node (e.g., HEAD, NEW, FREE, LEAK) */
  readonly tag?: string;
  /** Extensible metadata bag for Stage 2 binary trees & graphs */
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
}

export type SnapshotInput = Omit<Snapshot, 'index'>;
