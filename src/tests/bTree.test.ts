import { describe, expect, it } from 'vitest';
import {
  BTREE_PRESETS,
  generateBTreeSnapshots,
  getBTreeTemplate,
  validateBTreeSnapshot,
} from '../algorithms/bTree';
import { SnapshotEngine } from '../engine';

describe('B-Tree — 3 阶与 5 阶连续插入、溢出分裂与严格结构不变量', () => {
  it.each(BTREE_PRESETS)(
    'satisfies all B-Tree invariants after building preset "$label" (order=$order)',
    (preset) => {
      const frames = generateBTreeSnapshots({
        order: preset.order,
        mode: 'build',
        sequence: preset.sequence,
        targetKey: 0,
      });
      const tpl = getBTreeTemplate(preset.order);
      const engine = new SnapshotEngine(frames);
      const finalSnap = engine.getAt(engine.getTotal() - 1)!;
      const check = validateBTreeSnapshot(finalSnap);

      expect(check.isValidOrder).toBe(true);
      expect(check.keyCountsValid).toBe(true);
      expect(check.childCountsValid).toBe(true);
      expect(check.allLeavesSameDepth).toBe(true);
      expect(check.inorderKeys).toEqual([...preset.sequence].sort((a, b) => a - b));

      // Verify cascading splits grew height > 1 and emitted quiz checkpoints on overflow
      expect(finalSnap.bTreeState!.height).toBeGreaterThanOrEqual(2);
      expect(finalSnap.bTreeState!.splitCount).toBeGreaterThan(0);
      expect(engine.getAll().some((f) => f.quiz?.kind === 'btree-split-promote')).toBe(true);

      // Verify all frames stay within template line bounds & no overlapping nodes at same depth
      for (const frame of engine.getAll()) {
        expect(frame.activeLine).toBeGreaterThanOrEqual(1);
        expect(frame.activeLine).toBeLessThanOrEqual(tpl.lines.length);
      }

      const nodesByDepth = new Map<number, NonNullable<typeof finalSnap.bTreeState>['nodes'][number][]>();
      for (const node of finalSnap.bTreeState!.nodes) {
        const list = nodesByDepth.get(node.depth) ?? [];
        list.push(node);
        nodesByDepth.set(node.depth, list);
      }
      for (const row of nodesByDepth.values()) {
        const sorted = [...row].sort((a, b) => a.x - b.x);
        for (let i = 1; i < sorted.length; i++) {
          const prevRight = sorted[i - 1].x + sorted[i - 1].width / 2;
          const curLeft = sorted[i].x - sorted[i].width / 2;
          expect(curLeft).toBeGreaterThan(prevRight);
        }
      }
    },
  );

  it('grows root height from 1 -> 2 -> 3 on 3-order cascading sequence and handles single insert', () => {
    const seq = [10, 20, 30, 40, 50, 60, 70];
    const frames = generateBTreeSnapshots({
      order: 3,
      mode: 'build',
      sequence: seq,
      targetKey: 0,
    });
    const engine = new SnapshotEngine(frames);
    const finalSnap = engine.getAt(engine.getTotal() - 1)!;
    const check = validateBTreeSnapshot(finalSnap);

    expect(finalSnap.bTreeState!.height).toBe(3);
    expect(check.isValidOrder).toBe(true);
    expect(check.keyCountsValid).toBe(true);
    expect(check.childCountsValid).toBe(true);
    expect(check.allLeavesSameDepth).toBe(true);
    expect(check.inorderKeys).toEqual(seq);

    // Single insert into existing 5-order B-Tree
    const singleFrames = generateBTreeSnapshots({
      order: 5,
      mode: 'insert',
      sequence: [10, 20, 30, 40],
      targetKey: 25,
    });
    const singleFinal = new SnapshotEngine(singleFrames).getAt(singleFrames.length - 1)!;
    const singleCheck = validateBTreeSnapshot(singleFinal);
    expect(singleFinal.bTreeState!.height).toBe(2);
    expect(singleFinal.bTreeState!.splitCount).toBe(1);
    expect(singleCheck.isValidOrder).toBe(true);
    expect(singleCheck.keyCountsValid).toBe(true);
    expect(singleCheck.allLeavesSameDepth).toBe(true);
    expect(singleCheck.inorderKeys).toEqual([10, 20, 25, 30, 40]);
  });
});
