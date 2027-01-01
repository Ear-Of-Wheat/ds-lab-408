import type { BTreeOrder } from '../../engine';
import type { CodeTemplate } from '../linkedList/types';

export type BTreeOperationMode = 'build' | 'insert';

export interface BTreeParams {
  order: BTreeOrder;
  mode: BTreeOperationMode;
  sequence: number[];
  targetKey: number;
}

export interface BTreePreset {
  id: string;
  label: string;
  shortLabel: string;
  order: BTreeOrder;
  sequence: number[];
  description: string;
}

export const BTREE_PRESETS: readonly BTreePreset[] = [
  {
    id: 'order3-cascade',
    label: '3 阶连续分裂长高',
    shortLabel: '3阶长高',
    order: 3,
    sequence: [10, 20, 30, 40, 50, 25, 35],
    description: '2-3 树完整演练：叶子分裂 + 连续向上级联分裂导致树高 1→2→3',
  },
  {
    id: 'order5-wangdao',
    label: '5 阶王道高频真题',
    shortLabel: '5阶真题',
    order: 5,
    sequence: [20, 40, 60, 80, 10, 30, 50, 70, 90, 25, 35, 45, 55],
    description: '408 必考 5 阶 B 树（每节点 2~4 关键字），展示多次第 3 关键字上移',
  },
  {
    id: 'order5-root-grow',
    label: '5 阶根节点长高',
    shortLabel: '5阶长高',
    order: 5,
    sequence: [5, 15, 25, 35, 45, 55, 65, 75, 85, 95, 105, 115, 125],
    description: '顺序插入触发多次叶子分裂及内部节点溢出，根节点最终长高至 3 层',
  },
];

export function parseBTreeSequence(raw: string): { values: number[]; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { values: [], error: null };
  }
  const tokens = trimmed
    .split(/[\s,，;；]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length > 18) {
    return { values: [], error: 'B 树序列最多支持 18 个关键字以保持多叉布局清晰' };
  }

  const parsed: number[] = [];
  for (const tok of tokens) {
    if (!/^-?\d{1,4}$/.test(tok)) {
      return { values: [], error: `无效整数 “${tok}”，请输入 -999~9999` };
    }
    parsed.push(Number.parseInt(tok, 10));
  }
  return { values: parsed, error: null };
}

export type BTreeCodeTemplate = CodeTemplate;
