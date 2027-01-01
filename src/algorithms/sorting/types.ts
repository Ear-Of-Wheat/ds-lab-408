import type { SortingAlgorithm } from '../../engine';
import type { CodeTemplate } from '../linkedList/types';

export interface SortingParams {
  algorithm: SortingAlgorithm;
  values: number[];
}

export interface SortingMeta {
  id: SortingAlgorithm;
  label: string;
  shortLabel: string;
  timeAvg: string;
  timeWorst: string;
  space: string;
  stable: boolean;
  description: string;
}

export const SORTING_ALGORITHMS: readonly SortingMeta[] = [
  {
    id: 'quick',
    label: '快速排序',
    shortLabel: '快速排序',
    timeAvg: 'O(n log n)',
    timeWorst: 'O(n²)',
    space: 'O(log n)',
    stable: false,
    description: '408 标准双指针挖坑填数法，展示 low/high 与 pivot 枢轴槽',
  },
  {
    id: 'heap',
    label: '堆排序',
    shortLabel: '堆排序',
    timeAvg: 'O(n log n)',
    timeWorst: 'O(n log n)',
    space: 'O(1)',
    stable: false,
    description: '数组柱状图 + 完全二叉树双视图同步联动，直观呈现 i 与 2i/2i+1',
  },
  {
    id: 'merge',
    label: '归并排序',
    shortLabel: '归并排序',
    timeAvg: 'O(n log n)',
    timeWorst: 'O(n log n)',
    space: 'O(n)',
    stable: true,
    description: '呈现辅助数组 B[] 二路归并过程，408 必考稳定 O(n log n) 排序',
  },
  {
    id: 'shell',
    label: '希尔排序',
    shortLabel: '希尔排序',
    timeAvg: 'O(n^1.3)',
    timeWorst: 'O(n²)',
    space: 'O(1)',
    stable: false,
    description: '按增量 d = n/2, n/4, ..., 1 分组执行直接插入排序',
  },
];

export const SORTING_PRESETS = [
  { id: 'classic', label: '408 经典', values: [49, 38, 65, 97, 76, 13, 27, 49] },
  { id: 'sorted', label: '正序(最坏)', values: [12, 24, 36, 48, 60, 72, 84] },
  { id: 'reversed', label: '逆序(最坏)', values: [84, 72, 60, 48, 36, 24, 12] },
] as const;

export function parseSortArray(raw: string): { values: number[]; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { values: [], error: '请输入至少 2 个整数' };
  }
  const tokens = trimmed
    .split(/[\s,，;；]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length < 2) {
    return { values: [], error: '排序数组至少需要 2 个元素' };
  }
  if (tokens.length > 10) {
    return { values: [], error: '最多支持 10 个元素以保持双视图清晰' };
  }
  const parsed: number[] = [];
  for (const tok of tokens) {
    if (!/^-?\d{1,3}$/.test(tok)) {
      return { values: [], error: `无效整数 “${tok}”，范围 -999~999` };
    }
    parsed.push(Number.parseInt(tok, 10));
  }
  return { values: parsed, error: null };
}

export type SortingCodeTemplate = CodeTemplate;
