import { describe, expect, it } from 'vitest';
import {
  analyzeLinkedListSnapshot,
  generateLinkedListSnapshots,
  getLinkedListTemplate,
  type LinkedListOperation,
  type LinkedListParams,
} from '../algorithms/linkedList';
import { SnapshotEngine } from '../engine';

function runOperation(params: LinkedListParams) {
  const frames = generateLinkedListSnapshots(params);
  const engine = new SnapshotEngine(frames);
  const template = getLinkedListTemplate(
    params.operation,
    params.withHeadNode,
    params.wrongOrder,
  );
  const finalSnapshot = engine.getAt(engine.getTotal() - 1)!;
  const analysis = analyzeLinkedListSnapshot(finalSnapshot, params.withHeadNode);
  return { engine, template, finalSnapshot, analysis };
}

describe('Linked List — 头插法建表 (headInsert)', () => {
  it.each([true, false])(
    'builds reversed list correctly (withHeadNode=%s)',
    (withHeadNode) => {
      const { engine, finalSnapshot, analysis } = runOperation({
        operation: 'headInsert',
        withHeadNode,
        initialValues: [10, 20, 30],
        position: 1,
        value: 0,
        wrongOrder: false,
      });

      expect(analysis.values).toEqual([30, 20, 10]);
      expect(analysis.hasCycle).toBe(false);
      expect(finalSnapshot.metrics.allocCount).toBe(withHeadNode ? 4 : 3);
      expect(finalSnapshot.metrics.freeCount).toBe(0);
      expect(finalSnapshot.alert?.type).toBe('success');

      if (withHeadNode) {
        const hasGhostTrail = engine.getAll().some((f) => f.brokenEdges.length > 0);
        expect(hasGhostTrail).toBe(true);
      }
    },
  );

  it.each([true, false])(
    'handles empty input array cleanly (withHeadNode=%s)',
    (withHeadNode) => {
      const { finalSnapshot, analysis } = runOperation({
        operation: 'headInsert',
        withHeadNode,
        initialValues: [],
        position: 1,
        value: 0,
        wrongOrder: false,
      });

      expect(analysis.values).toEqual([]);
      expect(finalSnapshot.nodes.length).toBe(withHeadNode ? 1 : 0);
    },
  );
});

describe('Linked List — 尾插法建表 (tailInsert)', () => {
  it.each([true, false])(
    'preserves input order (withHeadNode=%s)',
    (withHeadNode) => {
      const { finalSnapshot, analysis } = runOperation({
        operation: 'tailInsert',
        withHeadNode,
        initialValues: [10, 20, 30, 40],
        position: 1,
        value: 0,
        wrongOrder: false,
      });

      expect(analysis.values).toEqual([10, 20, 30, 40]);
      expect(analysis.hasCycle).toBe(false);
      expect(finalSnapshot.metrics.allocCount).toBe(withHeadNode ? 5 : 4);
      expect(finalSnapshot.alert?.type).toBe('success');
    },
  );

  it.each([true, false])(
    'handles empty input array cleanly (withHeadNode=%s)',
    (withHeadNode) => {
      const { finalSnapshot, analysis } = runOperation({
        operation: 'tailInsert',
        withHeadNode,
        initialValues: [],
        position: 1,
        value: 0,
        wrongOrder: false,
      });

      expect(analysis.values).toEqual([]);
      expect(finalSnapshot.nodes.length).toBe(withHeadNode ? 1 : 0);
    },
  );
});

describe('Linked List — 按位序插入 (insertByPos)', () => {
  it.each([true, false])(
    'inserts at head (i=1), middle (i=2), and tail (i=n+1) (withHeadNode=%s)',
    (withHeadNode) => {
      const headRes = runOperation({
        operation: 'insertByPos',
        withHeadNode,
        initialValues: [10, 20, 30],
        position: 1,
        value: 5,
        wrongOrder: false,
      });
      expect(headRes.analysis.values).toEqual([5, 10, 20, 30]);
      expect(headRes.finalSnapshot.metrics.allocCount).toBe(1);

      const midRes = runOperation({
        operation: 'insertByPos',
        withHeadNode,
        initialValues: [10, 20, 30],
        position: 2,
        value: 15,
        wrongOrder: false,
      });
      expect(midRes.analysis.values).toEqual([10, 15, 20, 30]);
      expect(midRes.engine.getAll().some((f) => f.brokenEdges.length > 0)).toBe(true);

      const tailRes = runOperation({
        operation: 'insertByPos',
        withHeadNode,
        initialValues: [10, 20, 30],
        position: 4,
        value: 40,
        wrongOrder: false,
      });
      expect(tailRes.analysis.values).toEqual([10, 20, 30, 40]);
    },
  );

  it.each([true, false])(
    'inserts into empty list at i=1 (withHeadNode=%s)',
    (withHeadNode) => {
      const { finalSnapshot, analysis } = runOperation({
        operation: 'insertByPos',
        withHeadNode,
        initialValues: [],
        position: 1,
        value: 99,
        wrongOrder: false,
      });

      expect(analysis.values).toEqual([99]);
      expect(finalSnapshot.metrics.allocCount).toBe(1);
      expect(finalSnapshot.alert?.type).toBe('success');
    },
  );

  it.each([true, false])(
    'rejects out-of-bounds positions (i<1 and i>n+1) without allocating memory (withHeadNode=%s)',
    (withHeadNode) => {
      const low = runOperation({
        operation: 'insertByPos',
        withHeadNode,
        initialValues: [10, 20],
        position: 0,
        value: 99,
        wrongOrder: false,
      });
      expect(low.finalSnapshot.alert?.type).toBe('error');
      expect(low.finalSnapshot.metrics.allocCount).toBe(0);
      expect(low.analysis.values).toEqual([10, 20]);

      const high = runOperation({
        operation: 'insertByPos',
        withHeadNode,
        initialValues: [10, 20],
        position: 5,
        value: 99,
        wrongOrder: false,
      });
      expect(high.finalSnapshot.alert?.type).toBe('error');
      expect(high.finalSnapshot.metrics.allocCount).toBe(0);
      expect(high.analysis.values).toEqual([10, 20]);

      const emptyHigh = runOperation({
        operation: 'insertByPos',
        withHeadNode,
        initialValues: [],
        position: 2,
        value: 99,
        wrongOrder: false,
      });
      expect(emptyHigh.finalSnapshot.alert?.type).toBe('error');
      expect(emptyHigh.analysis.values).toEqual([]);
    },
  );

  it.each([true, false])(
    'detects self-loop dead cycle and leaked nodes in 408 wrong-order mode (withHeadNode=%s)',
    (withHeadNode) => {
      const { engine, finalSnapshot, analysis } = runOperation({
        operation: 'insertByPos',
        withHeadNode,
        initialValues: [10, 20, 30],
        position: 2,
        value: 25,
        wrongOrder: true,
      });

      // Must detect s->next = s self-loop
      expect(analysis.hasCycle).toBe(true);
      expect(analysis.selfLoopNodeIds.length).toBe(1);

      // Subsequent nodes (20, 30) must be marked leaked
      expect(analysis.leakedNodeIds.length).toBe(2);

      // Must record broken-link ghost trail when p->next = s overwrites old link
      expect(engine.getAll().some((f) => f.brokenEdges.length > 0)).toBe(true);

      // Must emit Memory Leak alert banner
      expect(finalSnapshot.alert?.type).toBe('memory_leak');
      expect(finalSnapshot.alert?.title).toContain('Memory Leak');
    },
  );

  it('detects self-loop and leaked nodes in wrong-order i=1 without head node', () => {
    const { finalSnapshot, analysis } = runOperation({
      operation: 'insertByPos',
      withHeadNode: false,
      initialValues: [10, 20],
      position: 1,
      value: 99,
      wrongOrder: true,
    });

    expect(analysis.hasCycle).toBe(true);
    expect(analysis.selfLoopNodeIds.length).toBe(1);
    expect(analysis.leakedNodeIds.length).toBe(2);
    expect(finalSnapshot.alert?.type).toBe('memory_leak');
  });
});

describe('Linked List — 按位序删除 (deleteByPos)', () => {
  it.each([true, false])(
    'deletes head, middle, and tail nodes and increments freeCount (withHeadNode=%s)',
    (withHeadNode) => {
      const delHead = runOperation({
        operation: 'deleteByPos',
        withHeadNode,
        initialValues: [10, 20, 30],
        position: 1,
        value: 0,
        wrongOrder: false,
      });
      expect(delHead.analysis.values).toEqual([20, 30]);
      expect(delHead.finalSnapshot.metrics.freeCount).toBe(1);
      expect(delHead.finalSnapshot.variables.e).toBe('10');

      const delMid = runOperation({
        operation: 'deleteByPos',
        withHeadNode,
        initialValues: [10, 20, 30],
        position: 2,
        value: 0,
        wrongOrder: false,
      });
      expect(delMid.analysis.values).toEqual([10, 30]);
      expect(delMid.finalSnapshot.metrics.freeCount).toBe(1);
      expect(delMid.finalSnapshot.variables.e).toBe('20');
      expect(delMid.engine.getAll().some((f) => f.brokenEdges.length > 0)).toBe(true);

      const delTail = runOperation({
        operation: 'deleteByPos',
        withHeadNode,
        initialValues: [10, 20, 30],
        position: 3,
        value: 0,
        wrongOrder: false,
      });
      expect(delTail.analysis.values).toEqual([10, 20]);
      expect(delTail.finalSnapshot.metrics.freeCount).toBe(1);
    },
  );

  it.each([true, false])(
    'handles deletion on empty list and out-of-bounds positions safely (withHeadNode=%s)',
    (withHeadNode) => {
      const emptyDel = runOperation({
        operation: 'deleteByPos',
        withHeadNode,
        initialValues: [],
        position: 1,
        value: 0,
        wrongOrder: false,
      });
      expect(emptyDel.finalSnapshot.alert?.type).toBe('error');
      expect(emptyDel.finalSnapshot.metrics.freeCount).toBe(0);

      const oobLow = runOperation({
        operation: 'deleteByPos',
        withHeadNode,
        initialValues: [10, 20],
        position: 0,
        value: 0,
        wrongOrder: false,
      });
      expect(oobLow.finalSnapshot.alert?.type).toBe('error');
      expect(oobLow.analysis.values).toEqual([10, 20]);

      const oobHigh = runOperation({
        operation: 'deleteByPos',
        withHeadNode,
        initialValues: [10, 20],
        position: 3,
        value: 0,
        wrongOrder: false,
      });
      expect(oobHigh.finalSnapshot.alert?.type).toBe('error');
      expect(oobHigh.analysis.values).toEqual([10, 20]);
    },
  );
});

describe('Linked List — 原地逆置 (reverse)', () => {
  it.each([true, false])(
    'reverses multi-node list in-place with O(1) space (withHeadNode=%s)',
    (withHeadNode) => {
      const { finalSnapshot, analysis } = runOperation({
        operation: 'reverse',
        withHeadNode,
        initialValues: [10, 20, 30, 40],
        position: 1,
        value: 0,
        wrongOrder: false,
      });

      expect(analysis.values).toEqual([40, 30, 20, 10]);
      expect(analysis.hasCycle).toBe(false);
      expect(finalSnapshot.metrics.allocCount).toBe(0);
      expect(finalSnapshot.metrics.freeCount).toBe(0);
      expect(finalSnapshot.alert?.type).toBe('success');
    },
  );

  it.each([true, false])(
    'reverses single-node list without creating cycles or extra allocations (withHeadNode=%s)',
    (withHeadNode) => {
      const { finalSnapshot, analysis } = runOperation({
        operation: 'reverse',
        withHeadNode,
        initialValues: [42],
        position: 1,
        value: 0,
        wrongOrder: false,
      });

      expect(analysis.values).toEqual([42]);
      expect(analysis.hasCycle).toBe(false);
      expect(finalSnapshot.metrics.allocCount).toBe(0);
      expect(finalSnapshot.metrics.freeCount).toBe(0);
    },
  );

  it.each([true, false])(
    'handles empty list reverse cleanly (withHeadNode=%s)',
    (withHeadNode) => {
      const { finalSnapshot, analysis } = runOperation({
        operation: 'reverse',
        withHeadNode,
        initialValues: [],
        position: 1,
        value: 0,
        wrongOrder: false,
      });

      expect(analysis.values).toEqual([]);
      expect(finalSnapshot.metrics.allocCount).toBe(0);
    },
  );
});

describe('Template Line & Hex Address Invariants', () => {
  const operations: LinkedListOperation[] = [
    'headInsert',
    'tailInsert',
    'insertByPos',
    'deleteByPos',
    'reverse',
  ];

  it('keeps activeLine within template bounds and formats all node addresses as hex across all operations', () => {
    for (const op of operations) {
      for (const withHeadNode of [true, false]) {
        const wrongModes = op === 'insertByPos' ? [false, true] : [false];
        for (const wrongOrder of wrongModes) {
          const { engine, template } = runOperation({
            operation: op,
            withHeadNode,
            initialValues: [10, 20, 30],
            position: 2,
            value: 25,
            wrongOrder,
          });

          for (const frame of engine.getAll()) {
            expect(frame.activeLine).toBeGreaterThanOrEqual(1);
            expect(frame.activeLine).toBeLessThanOrEqual(template.lines.length);
            expect(frame.narration.length).toBeGreaterThan(0);

            for (const node of frame.nodes) {
              expect(node.address).toMatch(/^0x[0-9A-F]{4,}$/);
            }
          }
        }
      }
    }
  });
});
