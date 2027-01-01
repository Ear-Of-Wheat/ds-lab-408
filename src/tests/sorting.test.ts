import { describe, expect, it } from 'vitest';
import {
  generateSortingSnapshots,
  getSortingTemplate,
  isMaxHeapArray,
  SORTING_ALGORITHMS,
} from '../algorithms/sorting';
import { SnapshotEngine, type SortingAlgorithm } from '../engine';

const ALL_ALGS: SortingAlgorithm[] = SORTING_ALGORITHMS.map((a) => a.id);

describe('Classic Sorting — 快排 / 堆排 / 归并 / 希尔正确性校验', () => {
  const testCases = [
    { name: '408 经典含重复元素', input: [49, 38, 65, 97, 76, 13, 27, 49] },
    { name: '严格逆序(最坏情况)', input: [84, 72, 60, 48, 36, 24, 12] },
    { name: '严格正序', input: [10, 20, 30, 40, 50, 60] },
    { name: '全相等与负数混合', input: [5, -3, 5, 0, -3, 9, 2] },
  ];

  it.each(ALL_ALGS)(
    'sorts all test arrays into strictly non-decreasing order for algorithm "%s"',
    (algorithm) => {
      const tpl = getSortingTemplate(algorithm);
      for (const tc of testCases) {
        const expected = [...tc.input].sort((a, b) => a - b);
        const frames = generateSortingSnapshots({ algorithm, values: tc.input });
        const engine = new SnapshotEngine(frames);
        const final = engine.getAt(engine.getTotal() - 1)!;
        const result = final.sortingState!.items.map((it) => it.value);

        expect(result).toEqual(expected);
        expect(final.alert?.type).toBe('success');

        for (const frame of engine.getAll()) {
          expect(frame.activeLine).toBeGreaterThanOrEqual(1);
          expect(frame.activeLine).toBeLessThanOrEqual(tpl.lines.length);
        }
      }
    },
  );

  it('satisfies Max-Heap property after BuildMaxHeap in HeapSort', () => {
    const input = [49, 38, 65, 97, 76, 13, 27, 49];
    const frames = generateSortingSnapshots({ algorithm: 'heap', values: input });
    const engine = new SnapshotEngine(frames);

    const builtFrame = engine
      .getAll()
      .find((f) => f.narration.includes('初建大根堆完成'));
    expect(builtFrame).toBeDefined();

    const heapArr = builtFrame!.sortingState!.items.map((it) => it.value);
    expect(isMaxHeapArray(heapArr)).toBe(true);
    expect(heapArr[0]).toBe(97);
  });

  it('tracks QuickSort pivot slot and MergeSort auxiliary array B[]', () => {
    const quickFrames = generateSortingSnapshots({
      algorithm: 'quick',
      values: [49, 38, 65, 97, 76, 13],
    });
    expect(quickFrames.some((f) => f.sortingState?.pivotSlot !== undefined)).toBe(true);

    const mergeFrames = generateSortingSnapshots({
      algorithm: 'merge',
      values: [49, 38, 65, 97, 76, 13],
    });
    expect(
      mergeFrames.some((f) =>
        (f.sortingState?.auxArray ?? []).some((v) => v !== null),
      ),
    ).toBe(true);
  });
});
