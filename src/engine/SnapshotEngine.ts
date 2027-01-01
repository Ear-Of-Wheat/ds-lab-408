import type {
  BrokenEdge,
  ComplexityMetrics,
  PointerTag,
  Snapshot,
  SnapshotInput,
  SnapshotNode,
} from './types';

function freezeNode(node: SnapshotNode): SnapshotNode {
  return Object.freeze({
    ...node,
    meta: node.meta ? Object.freeze({ ...node.meta }) : undefined,
  });
}

function freezePointer(ptr: PointerTag): PointerTag {
  return Object.freeze({ ...ptr });
}

function freezeBrokenEdge(edge: BrokenEdge): BrokenEdge {
  return Object.freeze({ ...edge });
}

function freezeMetrics(metrics: ComplexityMetrics): ComplexityMetrics {
  return Object.freeze({
    pointerHops: metrics.pointerHops,
    comparisons: metrics.comparisons,
    allocCount: metrics.allocCount,
    freeCount: metrics.freeCount,
  });
}

export function freezeSnapshot(input: SnapshotInput, index: number): Snapshot {
  const snapshot: Snapshot = {
    index,
    structureType: input.structureType,
    nodes: Object.freeze(input.nodes.map(freezeNode)),
    pointers: Object.freeze(input.pointers.map(freezePointer)),
    brokenEdges: Object.freeze(input.brokenEdges.map(freezeBrokenEdge)),
    activeLine: input.activeLine,
    variables: Object.freeze({ ...input.variables }),
    narration: input.narration,
    metrics: freezeMetrics(input.metrics),
    alert: input.alert ? Object.freeze({ ...input.alert }) : undefined,
    highlightedEdge: input.highlightedEdge
      ? Object.freeze({ ...input.highlightedEdge })
      : undefined,
    auxStructure: input.auxStructure
      ? Object.freeze({
          ...input.auxStructure,
          items: Object.freeze(input.auxStructure.items.map((item) => Object.freeze({ ...item }))),
        })
      : undefined,
    outputSequence: input.outputSequence
      ? Object.freeze([...input.outputSequence])
      : undefined,
    unbalancedSubtree: input.unbalancedSubtree
      ? Object.freeze({
          ...input.unbalancedSubtree,
          nodeIds: Object.freeze([...input.unbalancedSubtree.nodeIds]),
        })
      : undefined,
    quiz: input.quiz
      ? Object.freeze({
          ...input.quiz,
          options: Object.freeze([...input.quiz.options]),
        })
      : undefined,
  };
  return Object.freeze(snapshot);
}

export type SnapshotListener = (snapshot: Snapshot, index: number, total: number) => void;

/**
 * Decoupled universal SnapshotEngine.
 * Stores an immutable timeline of algorithm frames and supports arbitrary seek,
 * step forward/backward, reset, and subscription without coupling to any UI library.
 */
export class SnapshotEngine {
  private readonly frames: readonly Snapshot[];
  private cursor: number;
  private readonly listeners = new Set<SnapshotListener>();

  constructor(inputs: readonly SnapshotInput[]) {
    if (inputs.length === 0) {
      throw new Error('SnapshotEngine requires at least one snapshot frame.');
    }
    this.frames = Object.freeze(inputs.map((item, idx) => freezeSnapshot(item, idx)));
    this.cursor = 0;
  }

  getTotal(): number {
    return this.frames.length;
  }

  getCurrentIndex(): number {
    return this.cursor;
  }

  getCurrent(): Snapshot {
    return this.frames[this.cursor];
  }

  getAll(): readonly Snapshot[] {
    return this.frames;
  }

  getAt(index: number): Snapshot | undefined {
    return this.frames[index];
  }

  canStepForward(): boolean {
    return this.cursor < this.frames.length - 1;
  }

  canStepBackward(): boolean {
    return this.cursor > 0;
  }

  isAtEnd(): boolean {
    return this.cursor === this.frames.length - 1;
  }

  stepForward(): Snapshot {
    if (this.canStepForward()) {
      this.cursor += 1;
      this.notify();
    }
    return this.getCurrent();
  }

  stepBackward(): Snapshot {
    if (this.canStepBackward()) {
      this.cursor -= 1;
      this.notify();
    }
    return this.getCurrent();
  }

  seek(targetIndex: number): Snapshot {
    const clamped = Math.max(0, Math.min(this.frames.length - 1, Math.trunc(targetIndex)));
    if (clamped !== this.cursor) {
      this.cursor = clamped;
      this.notify();
    }
    return this.getCurrent();
  }

  reset(): Snapshot {
    return this.seek(0);
  }

  subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const current = this.getCurrent();
    const total = this.frames.length;
    for (const listener of this.listeners) {
      listener(current, this.cursor, total);
    }
  }
}
