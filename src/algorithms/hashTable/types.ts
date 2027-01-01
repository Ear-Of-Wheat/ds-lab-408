import type { HashCollisionMode } from '../../engine';
import type { CodeTemplate } from '../linkedList/types';

export type HashTableAction = 'build' | 'search';

export interface HashTableParams {
  mode: HashCollisionMode;
  action: HashTableAction;
  tableSize: number; // m
  divisor: number; // p (p <= m)
  keys: number[];
  searchKey: number;
}

export interface HashTablePreset {
  id: string;
  label: string;
  shortLabel: string;
  tableSize: number;
  divisor: number;
  keys: number[];
  defaultSearchKey: number;
  description: string;
}

export const HASH_TABLE_PRESETS: readonly HashTablePreset[] = [
  {
    id: 'wangdao-408',
    label: '408 经典真题 (m=10, p=7)',
    shortLabel: '408 真题',
    tableSize: 10,
    divisor: 7,
    keys: [7, 8, 30, 11, 18, 9, 14],
    defaultSearchKey: 14,
    description: '考研 408 殿堂级真题：线性探测 ASL成功=15/7，ASL失败=35/7=5.0',
  },
  {
    id: 'textbook-11',
    label: '王道例题 (m=11, p=11)',
    shortLabel: '质数模11',
    tableSize: 11,
    divisor: 11,
    keys: [19, 14, 23, 1, 68, 20, 84, 27],
    defaultSearchKey: 27,
    description: '素数模数 p=m=11，装填因子 α=8/11，对比探测与拉链效率',
  },
  {
    id: 'cluster-demo',
    label: '严重聚集对比 (m=11, p=7)',
    shortLabel: '聚集对比',
    tableSize: 11,
    divisor: 7,
    keys: [14, 21, 28, 35, 7, 15, 22],
    defaultSearchKey: 22,
    description: '5 个同义词全部映射到 0 号槽，直观对比线性探测堆积与拉链法',
  },
];

export function parseHashKeys(raw: string): { values: number[]; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { values: [], error: null };
  }
  const tokens = trimmed
    .split(/[\s,，;；]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length > 14) {
    return { values: [], error: '关键字序列最多支持 14 个整数' };
  }
  const parsed: number[] = [];
  for (const tok of tokens) {
    if (!/^\d{1,3}$/.test(tok)) {
      return { values: [], error: `无效非负整数 “${tok}”，范围 0~999` };
    }
    parsed.push(Number.parseInt(tok, 10));
  }
  return { values: parsed, error: null };
}

export type HashTableCodeTemplate = CodeTemplate;
