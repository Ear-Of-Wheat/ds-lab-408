import type { ImbalanceKind } from '../../engine';
import type { CodeTemplate } from '../linkedList/types';

export type AvlOperationMode = 'build' | 'insert' | 'delete';

export interface AvlParams {
  mode: AvlOperationMode;
  /** Initial / batch sequence for build, or existing tree sequence before single insert/delete */
  sequence: number[];
  /** Target value for single insert or single delete */
  targetValue: number;
}

export interface AvlPreset {
  id: ImbalanceKind;
  label: string;
  shortLabel: string;
  rotationName: string;
  sequence: number[];
  description: string;
}

export const AVL_PRESETS: readonly AvlPreset[] = [
  {
    id: 'LL',
    label: 'LL 型 · 右单旋',
    shortLabel: 'LL 右单旋',
    rotationName: '右单旋 (RotateRight)',
    sequence: [40, 20, 50, 10, 30, 5],
    description: '插入 5 后根 40 失衡 (BF=+2)，右单旋且 30 过继为 40 的左孩子',
  },
  {
    id: 'RR',
    label: 'RR 型 · 左单旋',
    shortLabel: 'RR 左单旋',
    rotationName: '左单旋 (RotateLeft)',
    sequence: [20, 10, 40, 30, 50, 60],
    description: '插入 60 后根 20 失衡 (BF=-2)，左单旋且 30 过继为 20 的右孩子',
  },
  {
    id: 'LR',
    label: 'LR 型 · 先左后右双旋',
    shortLabel: 'LR 双旋',
    rotationName: '先左后右双旋 (LR)',
    sequence: [50, 20, 60, 10, 30, 25],
    description: '插入 25 后根 50 失衡 (BF=+2, 左子 BF=-1)，先左旋 20 再右旋 50',
  },
  {
    id: 'RL',
    label: 'RL 型 · 先右后左双旋',
    shortLabel: 'RL 双旋',
    rotationName: '先右后左双旋 (RL)',
    sequence: [20, 10, 50, 40, 60, 45],
    description: '插入 45 后根 20 失衡 (BF=-2, 右子 BF=+1)，先右旋 50 再左旋 20',
  },
];

export const AVL_QUIZ_OPTIONS: readonly string[] = [
  'LL（右单旋）',
  'RR（左单旋）',
  'LR（先左后右双旋）',
  'RL（先右后左双旋）',
];

export function imbalanceKindToQuizOption(kind: ImbalanceKind): string {
  switch (kind) {
    case 'LL':
      return 'LL（右单旋）';
    case 'RR':
      return 'RR（左单旋）';
    case 'LR':
      return 'LR（先左后右双旋）';
    case 'RL':
      return 'RL（先右后左双旋）';
  }
}

export function parseAvlSequence(raw: string): { values: number[]; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { values: [], error: null };
  }
  const tokens = trimmed
    .split(/[\s,，;；]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length > 12) {
    return { values: [], error: 'AVL 批量序列最多支持 12 个关键字' };
  }

  const result: number[] = [];
  for (const tok of tokens) {
    if (!/^-?\d{1,4}$/.test(tok)) {
      return { values: [], error: `无效整数 “${tok}”，请输入 -999~9999` };
    }
    result.push(Number.parseInt(tok, 10));
  }
  return { values: result, error: null };
}

export type AvlCodeTemplate = CodeTemplate;
