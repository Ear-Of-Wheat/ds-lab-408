import type { SortingAlgorithm } from '../../engine';
import type { SortingCodeTemplate } from './types';

export const SORT_ARRAY_STRUCT_DEFINITION = [
  'typedef int ElemType;',
  '// 408 约定：堆排序通常 1-indexed (A[1..n])',
  '// 快排/归并/希尔使用连续顺序表数组 A[]',
] as const;

export function getSortingTemplate(algorithm: SortingAlgorithm): SortingCodeTemplate {
  switch (algorithm) {
    case 'quick':
      return {
        title: '快速排序 · 408 双指针挖坑填数法',
        signature: 'int Partition(int A[], int low, int high)',
        pointerVars: ['low', 'high', 'pivot'],
        lines: [
          'int Partition(int A[], int low, int high) {',
          '  int pivot = A[low];       // ① 枢轴暂存，low 处留坑',
          '  while (low < high) {',
          '    while (low < high && A[high] >= pivot) --high;',
          '    A[low] = A[high];       // ② 比枢轴小的移到左坑',
          '    while (low < high && A[low] <= pivot) ++low;',
          '    A[high] = A[low];       // ③ 比枢轴大的移到右坑',
          '  }',
          '  A[low] = pivot;           // ④ 枢轴归位最终位置!',
          '  return low;',
          '}',
          'void QuickSort(int A[], int low, int high) {',
          '  if (low < high) {',
          '    int pos = Partition(A, low, high);',
          '    QuickSort(A, low, pos - 1);',
          '    QuickSort(A, pos + 1, high);',
          '  }',
          '}',
        ],
      };

    case 'heap':
      return {
        title: '堆排序 · 大根堆建堆与下坠调整 (1-indexed)',
        signature: 'void HeapSort(int A[], int len)',
        pointerVars: ['i', 'k'],
        lines: [
          'void HeadAdjust(int A[], int k, int len) {',
          '  A[0] = A[k];              // 暂存待下坠结点',
          '  for (int i = 2*k; i <= len; i *= 2) {',
          '    if (i < len && A[i] < A[i+1]) i++; // 取大孩子',
          '    if (A[0] >= A[i]) break;           // 已满足堆',
          '    A[k] = A[i]; k = i;     // 大孩子上浮，继续下坠',
          '  }',
          '  A[k] = A[0];              // 放入最终位置',
          '}',
          'void BuildMaxHeap(int A[], int len) {',
          '  for (int i = len/2; i > 0; i--) HeadAdjust(A,i,len);',
          '}',
          'void HeapSort(int A[], int len) {',
          '  BuildMaxHeap(A, len);     // ① 初建大根堆 O(n)',
          '  for (int i = len; i > 1; i--) {',
          '    Swap(A[i], A[1]);       // ② 堆顶与堆尾交换定位',
          '    HeadAdjust(A, 1, i-1);  // ③ 剩余元素重新下坠',
          '  }',
          '}',
        ],
      };

    case 'merge':
      return {
        title: '二路归并排序（辅助数组 B[]）',
        signature: 'void Merge(int A[], int low, int mid, int high)',
        pointerVars: ['i', 'j', 'k'],
        lines: [
          'void Merge(int A[], int low, int mid, int high) {',
          '  for (int k = low; k <= high; k++) B[k] = A[k];',
          '  int i = low, j = mid + 1, k = low;',
          '  while (i <= mid && j <= high) {',
          '    if (B[i] <= B[j]) A[k++] = B[i++]; // 稳定: <=',
          '    else              A[k++] = B[j++];',
          '  }',
          '  while (i <= mid)  A[k++] = B[i++]; // 左半剩余',
          '  while (j <= high) A[k++] = B[j++]; // 右半剩余',
          '}',
          'void MergeSort(int A[], int low, int high) {',
          '  if (low < high) {',
          '    int mid = (low + high) / 2;',
          '    MergeSort(A, low, mid);',
          '    MergeSort(A, mid + 1, high);',
          '    Merge(A, low, mid, high);',
          '  }',
          '}',
        ],
      };

    case 'shell':
      return {
        title: '希尔排序（增量 d 缩小分组插排）',
        signature: 'void ShellSort(int A[], int n)',
        pointerVars: ['d', 'i', 'j'],
        lines: [
          'void ShellSort(int A[], int n) {',
          '  for (int d = n/2; d >= 1; d /= 2) { // 增量折半',
          '    for (int i = d; i < n; i++) {',
          '      if (A[i] < A[i - d]) {          // 需组内插入',
          '        int tmp = A[i], j;',
          '        for (j = i - d; j >= 0 && tmp < A[j]; j -= d)',
          '          A[j + d] = A[j];            // 组内记录后移',
          '        A[j + d] = tmp;               // 插入正确位置',
          '      }',
          '    }',
          '  }',
          '}',
        ],
      };
  }
}
