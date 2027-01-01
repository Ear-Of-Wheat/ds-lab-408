import { describe, expect, it, vi } from 'vitest';
import {
  AddressAllocator,
  SnapshotEngine,
  type SnapshotInput,
} from '../engine';

function makeFrame(line: number, hops: number): SnapshotInput {
  return {
    structureType: 'linked-list',
    nodes: [
      {
        id: 'n_1',
        address: '0x1040',
        data: 10,
        nextId: null,
        status: 'normal',
      },
    ],
    pointers: [{ name: 'L', targetId: 'n_1', role: 'head' }],
    brokenEdges: [],
    activeLine: line,
    variables: { L: '0x1040' },
    narration: `Frame at line ${line}`,
    metrics: {
      pointerHops: hops,
      comparisons: 1,
      allocCount: 0,
      freeCount: 0,
    },
  };
}

describe('SnapshotEngine', () => {
  it('throws if initialized with an empty frame array', () => {
    expect(() => new SnapshotEngine([])).toThrowError(/at least one snapshot/i);
  });

  it('deeply freezes all snapshot frames for immutability', () => {
    const engine = new SnapshotEngine([makeFrame(1, 0), makeFrame(2, 1)]);
    const snap = engine.getCurrent();

    expect(Object.isFrozen(snap)).toBe(true);
    expect(Object.isFrozen(snap.nodes)).toBe(true);
    expect(Object.isFrozen(snap.nodes[0])).toBe(true);
    expect(Object.isFrozen(snap.pointers)).toBe(true);
    expect(Object.isFrozen(snap.brokenEdges)).toBe(true);
    expect(Object.isFrozen(snap.variables)).toBe(true);
    expect(Object.isFrozen(snap.metrics)).toBe(true);
  });

  it('supports stepForward, stepBackward, arbitrary seek, and reset with bounds clamping', () => {
    const engine = new SnapshotEngine([
      makeFrame(1, 0),
      makeFrame(2, 1),
      makeFrame(3, 2),
    ]);

    expect(engine.getTotal()).toBe(3);
    expect(engine.getCurrentIndex()).toBe(0);
    expect(engine.canStepBackward()).toBe(false);
    expect(engine.canStepForward()).toBe(true);

    engine.stepForward();
    expect(engine.getCurrentIndex()).toBe(1);
    expect(engine.getCurrent().activeLine).toBe(2);

    engine.stepForward();
    expect(engine.getCurrentIndex()).toBe(2);
    expect(engine.isAtEnd()).toBe(true);

    // Stepping past end stays clamped
    engine.stepForward();
    expect(engine.getCurrentIndex()).toBe(2);

    engine.stepBackward();
    expect(engine.getCurrentIndex()).toBe(1);

    // Clamped seek
    engine.seek(999);
    expect(engine.getCurrentIndex()).toBe(2);
    engine.seek(-50);
    expect(engine.getCurrentIndex()).toBe(0);

    engine.seek(2);
    engine.reset();
    expect(engine.getCurrentIndex()).toBe(0);
  });

  it('notifies subscribers on state transitions and supports unsubscribe', () => {
    const engine = new SnapshotEngine([makeFrame(1, 0), makeFrame(2, 1)]);
    const listener = vi.fn();
    const unsub = engine.subscribe(listener);

    engine.stepForward();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenLastCalledWith(engine.getAt(1), 1, 2);

    // No-op seek to current index does not fire duplicate notification
    engine.seek(1);
    expect(listener).toHaveBeenCalledTimes(1);

    unsub();
    engine.reset();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('AddressAllocator', () => {
  it('generates deterministic 408-style hex addresses and supports reset', () => {
    const alloc = new AddressAllocator(0x1040);
    const a1 = alloc.next();
    const a2 = alloc.next();
    const a3 = alloc.next();

    expect(a1).toBe('0x1040');
    expect(a2).toMatch(/^0x[0-9A-F]{4}$/);
    expect(a3).not.toBe(a2);

    alloc.reset(0x1040);
    expect(alloc.next()).toBe('0x1040');
  });
});
