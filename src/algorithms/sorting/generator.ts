import type {
  SnapshotInput,
  SortingItem,
  SortingSnapshotState,
} from '../../engine';
import { SORTING_ALGORITHMS, type SortingParams } from './types';

export function isMaxHeapArray(arr: readonly number[], heapLen = arr.length): boolean {
  // 0-based view of 1-indexed binary heap: parent i has children 2i+1 and 2i+2
  for (let i = 0; i < Math.floor(heapLen / 2); i++) {
    const l = 2 * i + 1;
    const r = 2 * i + 2;
    if (l < heapLen && arr[i] < arr[l]) return false;
    if (r < heapLen && arr[i] < arr[r]) return false;
  }
  return true;
}

export function generateSortingSnapshots(params: SortingParams): SnapshotInput[] {
  const meta = SORTING_ALGORITHMS.find((m) => m.id === params.algorithm) ?? SORTING_ALGORITHMS[0];
  const complexity = {
    timeAvg: meta.timeAvg,
    timeWorst: meta.timeWorst,
    space: meta.space,
    stable: meta.stable,
  };

  const arr = [...params.values];
  const ids = arr.map((_, idx) => `el_${idx}`);
  const n = arr.length;
  const frames: SnapshotInput[] = [];
  const metrics = { pointerHops: 0, comparisons: 0, allocCount: 0, freeCount: 0 };
  let movesCount = 0;
  const sortedSet = new Set<number>();

  const pushFrame = (opts: {
    activeLine: number;
    statusMap?: Record<number, SortingItem['status']>;
    pointers?: Record<string, number>;
    pivotSlot?: SortingSnapshotState['pivotSlot'];
    auxArray?: (number | null)[];
    auxActiveIndex?: number;
    gap?: number;
    groupIndices?: number[];
    heapSize?: number;
    activeRange?: [number, number];
    variables?: Record<string, string>;
    narration: string;
    alert?: SnapshotInput['alert'];
  }) => {
    const items: SortingItem[] = arr.map((val, idx) => ({
      id: ids[idx],
      value: val,
      status:
        opts.statusMap?.[idx] ?? (sortedSet.has(idx) ? 'sorted' : 'normal'),
    }));

    const state: SortingSnapshotState = {
      algorithm: params.algorithm,
      items,
      pointers: opts.pointers ?? {},
      pivotSlot: opts.pivotSlot,
      auxArray: opts.auxArray ? [...opts.auxArray] : undefined,
      auxActiveIndex: opts.auxActiveIndex,
      gap: opts.gap,
      groupIndices: opts.groupIndices ? [...opts.groupIndices] : undefined,
      heapSize: opts.heapSize,
      activeRange: opts.activeRange,
      sortedIndices: Array.from(sortedSet),
      movesCount,
      complexity,
    };

    frames.push({
      structureType: 'sorting',
      nodes: [],
      pointers: [],
      brokenEdges: [],
      activeLine: opts.activeLine,
      variables: {
        比较次数: String(metrics.comparisons),
        移动次数: String(movesCount),
        ...opts.variables,
      },
      narration: opts.narration,
      metrics: { ...metrics, pointerHops: movesCount },
      alert: opts.alert,
      sortingState: state,
    });
  };

  if (n === 0) {
    pushFrame({
      activeLine: 1,
      narration: '数组为空，请输入待排序整数序列。',
    });
    return frames;
  }

  // =========================================================================
  // 1. QUICK SORT (408 Dual-Pointer Hole Filling)
  // =========================================================================
  if (params.algorithm === 'quick') {
    pushFrame({
      activeLine: 12,
      narration: `准备执行快速排序（408 双指针挖坑填数法），初始序列 [${arr.join(', ')}]。`,
    });

    const quickSort = (lo: number, hi: number) => {
      if (lo > hi) return;
      if (lo === hi) {
        sortedSet.add(lo);
        pushFrame({
          activeLine: 13,
          activeRange: [lo, hi],
          variables: { low: String(lo), high: String(hi) },
          narration: `子区间 [${lo}..${hi}] 仅有单个元素 ${arr[lo]}，直接确定最终位置。`,
        });
        return;
      }

      let low = lo;
      let high = hi;
      const pivotVal = arr[low];
      const pivotId = ids[low];
      movesCount += 1;

      pushFrame({
        activeLine: 2,
        activeRange: [lo, hi],
        statusMap: { [low]: 'pivot' },
        pointers: { low, high },
        pivotSlot: { value: pivotVal, holeIndex: low },
        variables: { low: String(low), high: String(high), pivot: String(pivotVal) },
        narration: `区间 [${lo}..${hi}]：选首元素 pivot = ${pivotVal} 暂存入枢轴槽，A[${low}] 形成第一个“坑”！`,
      });

      while (low < high) {
        while (low < high) {
          metrics.comparisons += 1;
          if (arr[high] >= pivotVal) {
            pushFrame({
              activeLine: 4,
              activeRange: [lo, hi],
              statusMap: { [low]: 'pivot', [high]: 'comparing' },
              pointers: { low, high },
              pivotSlot: { value: pivotVal, holeIndex: low },
              variables: { low: String(low), high: String(high), pivot: String(pivotVal) },
              narration: `A[${high}] (${arr[high]}) >= pivot (${pivotVal})，high 指针左移继续扫描。`,
            });
            high -= 1;
          } else {
            break;
          }
        }
        if (low < high) {
          arr[low] = arr[high];
          ids[low] = ids[high];
          movesCount += 1;
          pushFrame({
            activeLine: 5,
            activeRange: [lo, hi],
            statusMap: { [low]: 'swapping', [high]: 'pivot' },
            pointers: { low, high },
            pivotSlot: { value: pivotVal, holeIndex: high },
            variables: { low: String(low), high: String(high), pivot: String(pivotVal) },
            narration: `发现 A[${high}] (${arr[low]}) < pivot，填入左坑 A[${low}]，新坑转移至 high=${high}！`,
          });
        }

        while (low < high) {
          metrics.comparisons += 1;
          if (arr[low] <= pivotVal) {
            pushFrame({
              activeLine: 6,
              activeRange: [lo, hi],
              statusMap: { [low]: 'comparing', [high]: 'pivot' },
              pointers: { low, high },
              pivotSlot: { value: pivotVal, holeIndex: high },
              variables: { low: String(low), high: String(high), pivot: String(pivotVal) },
              narration: `A[${low}] (${arr[low]}) <= pivot (${pivotVal})，low 指针右移继续扫描。`,
            });
            low += 1;
          } else {
            break;
          }
        }
        if (low < high) {
          arr[high] = arr[low];
          ids[high] = ids[low];
          movesCount += 1;
          pushFrame({
            activeLine: 7,
            activeRange: [lo, hi],
            statusMap: { [low]: 'pivot', [high]: 'swapping' },
            pointers: { low, high },
            pivotSlot: { value: pivotVal, holeIndex: low },
            variables: { low: String(low), high: String(high), pivot: String(pivotVal) },
            narration: `发现 A[${low}] (${arr[high]}) > pivot，填入右坑 A[${high}]，新坑转移至 low=${low}！`,
          });
        }
      }

      arr[low] = pivotVal;
      ids[low] = pivotId;
      movesCount += 1;
      sortedSet.add(low);

      pushFrame({
        activeLine: 9,
        activeRange: [lo, hi],
        statusMap: { [low]: 'sorted' },
        pointers: { pivot: low },
        variables: { 定位下标: String(low), pivot: String(pivotVal) },
        narration: `low == high == ${low}！枢轴 ${pivotVal} 正式归位，本趟划分后其最终位置永久确定！`,
      });

      quickSort(lo, low - 1);
      quickSort(low + 1, hi);
    };

    quickSort(0, n - 1);
    for (let i = 0; i < n; i++) sortedSet.add(i);
    pushFrame({
      activeLine: 18,
      alert: {
        type: 'success',
        title: '快速排序完成',
        message: `最终有序序列：[${arr.join(', ')}]，累计比较 ${metrics.comparisons} 次、移动 ${movesCount} 次。`,
      },
      narration: `快速排序完成！最终结果：[${arr.join(', ')}]。`,
    });
    return frames;
  }

  // =========================================================================
  // 2. HEAP SORT (1-indexed BuildMaxHeap + HeapAdjust Dual View)
  // =========================================================================
  if (params.algorithm === 'heap') {
    let currentHeapSize = n;

    pushFrame({
      activeLine: 14,
      heapSize: currentHeapSize,
      narration: `准备执行堆排序：右侧完全二叉树与左侧数组严格按 1-indexed 映射（结点 i 左子 2i，右子 2i+1）。`,
    });

    const heapAdjust = (k1: number, len: number) => {
      // k1 is 1-based index
      let k = k1;
      while (2 * k <= len) {
        let child = 2 * k; // 1-based left child
        if (child < len) {
          metrics.comparisons += 1;
          if (arr[child - 1] < arr[child]) {
            child += 1; // right child is larger
          }
        }
        metrics.comparisons += 1;
        pushFrame({
          activeLine: 4,
          heapSize: len,
          statusMap: { [k - 1]: 'heap-active', [child - 1]: 'comparing' },
          pointers: { k: k - 1, i: child - 1 },
          variables: { 'k(1-idx)': String(k), '最大孩子i': String(child), 堆规模: String(len) },
          narration: `检查父结点 A[${k}](${arr[k - 1]}) 与较大孩子 A[${child}](${arr[child - 1]})。`,
        });

        if (arr[k - 1] >= arr[child - 1]) {
          pushFrame({
            activeLine: 5,
            heapSize: len,
            statusMap: { [k - 1]: 'heap-active' },
            pointers: { k: k - 1 },
            variables: { 'k(1-idx)': String(k), 堆规模: String(len) },
            narration: `A[${k}](${arr[k - 1]}) >= A[${child}](${arr[child - 1]})，已满足大根堆性质，停止下坠！`,
          });
          break;
        }

        // Swap parent k and child
        const tmpV = arr[k - 1];
        arr[k - 1] = arr[child - 1];
        arr[child - 1] = tmpV;
        const tmpId = ids[k - 1];
        ids[k - 1] = ids[child - 1];
        ids[child - 1] = tmpId;
        movesCount += 3;

        pushFrame({
          activeLine: 6,
          heapSize: len,
          statusMap: { [k - 1]: 'swapping', [child - 1]: 'swapping' },
          pointers: { k: child - 1 },
          variables: { 交换: `A[${k}] ↔ A[${child}]`, 堆规模: String(len) },
          narration: `较大孩子 ${arr[k - 1]} 上浮至 A[${k}]，原父结点 ${arr[child - 1]} 下坠至 A[${child}]！`,
        });

        k = child;
      }
    };

    // BuildMaxHeap: from floor(n/2) down to 1
    for (let i = Math.floor(n / 2); i >= 1; i--) {
      pushFrame({
        activeLine: 11,
        heapSize: n,
        statusMap: { [i - 1]: 'pivot' },
        pointers: { i: i - 1 },
        variables: { 建堆结点: `i=${i}`, 堆规模: String(n) },
        narration: `BuildMaxHeap：从最后一个分支结点倒推，对 A[${i}](${arr[i - 1]}) 执行下坠调整。`,
      });
      heapAdjust(i, n);
    }

    pushFrame({
      activeLine: 14,
      heapSize: n,
      statusMap: { 0: 'pivot' },
      variables: { 大根堆顶: String(arr[0]), 堆规模: String(n) },
      narration: `初建大根堆完成！堆顶 A[1] = ${arr[0]} 为全局最大值，开始逐趟交换定位。`,
    });

    for (let i = n; i > 1; i--) {
      // Swap root A[1] with A[i]
      const tmpV = arr[0];
      arr[0] = arr[i - 1];
      arr[i - 1] = tmpV;
      const tmpId = ids[0];
      ids[0] = ids[i - 1];
      ids[i - 1] = tmpId;
      movesCount += 3;
      sortedSet.add(i - 1);
      currentHeapSize = i - 1;

      pushFrame({
        activeLine: 16,
        heapSize: currentHeapSize,
        statusMap: { 0: 'swapping', [i - 1]: 'sorted' },
        pointers: { i: i - 1 },
        variables: { 定位最大值: String(arr[i - 1]), 剩余堆规模: String(currentHeapSize) },
        narration: `交换堆顶与堆尾：最大值 ${arr[i - 1]} 落位至 A[${i}] 永久有序，剩余堆规模缩减为 ${currentHeapSize}。`,
      });

      heapAdjust(1, currentHeapSize);
    }

    sortedSet.add(0);
    pushFrame({
      activeLine: 19,
      heapSize: 0,
      alert: {
        type: 'success',
        title: '堆排序完成',
        message: `最终有序序列：[${arr.join(', ')}]，最坏时间复杂度严格 O(n log n)，空间 O(1)。`,
      },
      narration: `堆排序完成！最终结果：[${arr.join(', ')}]。`,
    });
    return frames;
  }

  // =========================================================================
  // 3. MERGE SORT (Two-Way Merge with Auxiliary Array B[])
  // =========================================================================
  if (params.algorithm === 'merge') {
    const aux: (number | null)[] = new Array(n).fill(null);
    metrics.allocCount = n;

    pushFrame({
      activeLine: 11,
      auxArray: aux,
      narration: `准备执行二路归并排序：已申请辅助数组 B[0..${n - 1}]（空间复杂度 O(n)，稳定排序）。`,
    });

    const mergeSort = (low: number, high: number) => {
      if (low >= high) return;
      const mid = Math.floor((low + high) / 2);
      mergeSort(low, mid);
      mergeSort(mid + 1, high);

      // Copy A[low..high] into B[low..high]
      for (let k = low; k <= high; k++) {
        aux[k] = arr[k];
        movesCount += 1;
      }

      pushFrame({
        activeLine: 2,
        activeRange: [low, high],
        auxArray: aux,
        pointers: { i: low, j: mid + 1 },
        variables: { low: String(low), mid: String(mid), high: String(high) },
        narration: `合并区间 [${low}..${mid}] 与 [${mid + 1}..${high}]：先将元素复制到辅助数组 B[]。`,
      });

      let i = low;
      let j = mid + 1;
      let k = low;

      while (i <= mid && j <= high) {
        metrics.comparisons += 1;
        const takeLeft = aux[i]! <= aux[j]!;
        if (takeLeft) {
          arr[k] = aux[i]!;
          movesCount += 1;
          pushFrame({
            activeLine: 5,
            activeRange: [low, high],
            auxArray: aux,
            auxActiveIndex: i,
            statusMap: { [k]: 'swapping' },
            pointers: { i, j, k },
            variables: { i: String(i), j: String(j), k: String(k) },
            narration: `B[${i}](${aux[i]}) <= B[${j}](${aux[j]})，取左半元素写入 A[${k}]（<= 保证稳定性！）。`,
          });
          i += 1;
        } else {
          arr[k] = aux[j]!;
          movesCount += 1;
          pushFrame({
            activeLine: 6,
            activeRange: [low, high],
            auxArray: aux,
            auxActiveIndex: j,
            statusMap: { [k]: 'swapping' },
            pointers: { i, j, k },
            variables: { i: String(i), j: String(j), k: String(k) },
            narration: `B[${j}](${aux[j]}) < B[${i}](${aux[i]})，取右半较小元素写入 A[${k}]。`,
          });
          j += 1;
        }
        k += 1;
      }

      while (i <= mid) {
        arr[k] = aux[i]!;
        movesCount += 1;
        pushFrame({
          activeLine: 8,
          activeRange: [low, high],
          auxArray: aux,
          auxActiveIndex: i,
          statusMap: { [k]: 'swapping' },
          pointers: { i, k },
          variables: { i: String(i), k: String(k) },
          narration: `将左半剩余元素 B[${i}](${aux[i]}) 直接拷回 A[${k}]。`,
        });
        i += 1;
        k += 1;
      }

      while (j <= high) {
        arr[k] = aux[j]!;
        movesCount += 1;
        pushFrame({
          activeLine: 9,
          activeRange: [low, high],
          auxArray: aux,
          auxActiveIndex: j,
          statusMap: { [k]: 'swapping' },
          pointers: { j, k },
          variables: { j: String(j), k: String(k) },
          narration: `将右半剩余元素 B[${j}](${aux[j]}) 直接拷回 A[${k}]。`,
        });
        j += 1;
        k += 1;
      }

      // Clear auxiliary slice visually
      for (let t = low; t <= high; t++) {
        aux[t] = null;
        if (low === 0 && high === n - 1) {
          sortedSet.add(t);
        }
      }
    };

    mergeSort(0, n - 1);
    for (let i = 0; i < n; i++) sortedSet.add(i);
    pushFrame({
      activeLine: 18,
      auxArray: aux,
      alert: {
        type: 'success',
        title: '二路归并排序完成',
        message: `最终有序序列：[${arr.join(', ')}]，稳定排序，累计比较 ${metrics.comparisons} 次。`,
      },
      narration: `二路归并排序完成！最终结果：[${arr.join(', ')}]。`,
    });
    return frames;
  }

  // =========================================================================
  // 4. SHELL SORT (Diminishing Gap d = floor(n/2) ... 1)
  // =========================================================================
  pushFrame({
    activeLine: 1,
    narration: `准备执行希尔排序：按步长 d = ⌊n/2⌋ 逐趟折半分组执行直接插入排序。`,
  });

  for (let d = Math.floor(n / 2); d >= 1; d = Math.floor(d / 2)) {
    pushFrame({
      activeLine: 2,
      gap: d,
      variables: { 增量d: String(d) },
      narration: `新一趟希尔排序：当前增量步长 d = ${d}，每隔 ${d} 个位置划分为同一子表。`,
    });

    for (let i = d; i < n; i++) {
      const groupIndices: number[] = [];
      for (let g = i % d; g < n; g += d) groupIndices.push(g);

      metrics.comparisons += 1;
      const statusMap: Record<number, SortingItem['status']> = {};
      for (const gi of groupIndices) statusMap[gi] = 'group';
      statusMap[i] = 'comparing';
      statusMap[i - d] = 'comparing';

      if (arr[i] < arr[i - d]) {
        const tmp = arr[i];
        const tmpId = ids[i];
        movesCount += 1;

        pushFrame({
          activeLine: 5,
          gap: d,
          groupIndices,
          statusMap,
          pointers: { i, j: i - d },
          variables: { 增量d: String(d), i: String(i), tmp: String(tmp) },
          narration: `步长 d=${d} 组内发现逆序 A[${i}](${tmp}) < A[${i - d}](${arr[i - d]})，暂存 tmp=${tmp} 准备插入！`,
        });

        let j = i - d;
        while (j >= 0 && tmp < arr[j]) {
          metrics.comparisons += 1;
          arr[j + d] = arr[j];
          ids[j + d] = ids[j];
          movesCount += 1;
          const shiftMap: Record<number, SortingItem['status']> = {};
          for (const gi of groupIndices) shiftMap[gi] = 'group';
          shiftMap[j] = 'swapping';
          shiftMap[j + d] = 'swapping';
          pushFrame({
            activeLine: 7,
            gap: d,
            groupIndices,
            statusMap: shiftMap,
            pointers: { i, j },
            variables: { 增量d: String(d), j: String(j), tmp: String(tmp) },
            narration: `组内记录后移：A[${j + d}] = A[${j}](${arr[j + d]})，j -= ${d} 继续前探。`,
          });
          j -= d;
        }

        arr[j + d] = tmp;
        ids[j + d] = tmpId;
        movesCount += 1;
        const doneMap: Record<number, SortingItem['status']> = {};
        for (const gi of groupIndices) doneMap[gi] = 'group';
        doneMap[j + d] = 'pivot';
        pushFrame({
          activeLine: 8,
          gap: d,
          groupIndices,
          statusMap: doneMap,
          pointers: { i, 'j+d': j + d },
          variables: { 增量d: String(d), 插入位: String(j + d), tmp: String(tmp) },
          narration: `将 tmp=${tmp} 插入同组正确位置 A[${j + d}]。`,
        });
      }
    }
  }

  for (let i = 0; i < n; i++) sortedSet.add(i);
  pushFrame({
    activeLine: 12,
    gap: 1,
    alert: {
      type: 'success',
      title: '希尔排序完成',
      message: `最终有序序列：[${arr.join(', ')}]，累计比较 ${metrics.comparisons} 次、移动 ${movesCount} 次。`,
    },
    narration: `最后一趟 d = 1 直接插入排序完成！全序列已严格有序。`,
  });

  return frames;
}
