import type { CodeTemplate } from '../linkedList/types';

export type BinaryTreeTraversal =
  | 'preorder'
  | 'inorder'
  | 'postorder'
  | 'levelorder';

export type TraversalImpl = 'recursive' | 'iterative';

export interface BinaryTreeParams {
  traversal: BinaryTreeTraversal;
  impl: TraversalImpl;
  levelOrderInput: (number | null)[];
}

export interface BinaryTreePreset {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  values: (number | null)[];
}

export const BINARY_TREE_PRESETS: readonly BinaryTreePreset[] = [
  {
    id: 'asymmetric-408',
    label: '408 经典不对称树',
    shortLabel: '不对称树',
    description: '先/中/后/层序差异明显，考研高频真题结构',
    values: [1, 2, 3, null, 4, 5, 6],
  },
  {
    id: 'full-binary',
    label: '满二叉树 (7 结点)',
    shortLabel: '满二叉树',
    description: '三层满二叉树，对比栈深与队列最大宽度',
    values: [1, 2, 3, 4, 5, 6, 7],
  },
  {
    id: 'skewed-408',
    label: '408 易错深斜树',
    shortLabel: '深斜树',
    description: '带单分支拐折，检验非递归后序 r 指针回溯',
    values: [10, 20, 30, 40, null, null, 50, null, 60],
  },
];

export interface TraversalMeta {
  id: BinaryTreeTraversal;
  label: string;
  shortLabel: string;
  orderHint: string;
  supportsRecursiveToggle: boolean;
}

export const BINARY_TREE_TRAVERSALS: readonly TraversalMeta[] = [
  {
    id: 'preorder',
    label: '先序遍历',
    shortLabel: '先序',
    orderHint: '根 → 左 → 右',
    supportsRecursiveToggle: true,
  },
  {
    id: 'inorder',
    label: '中序遍历',
    shortLabel: '中序',
    orderHint: '左 → 根 → 右',
    supportsRecursiveToggle: true,
  },
  {
    id: 'postorder',
    label: '后序遍历',
    shortLabel: '后序',
    orderHint: '左 → 右 → 根',
    supportsRecursiveToggle: true,
  },
  {
    id: 'levelorder',
    label: '层序遍历',
    shortLabel: '层序 (队列)',
    orderHint: '逐层从左到右',
    supportsRecursiveToggle: false,
  },
];

export function formatLevelOrderInput(values: readonly (number | null)[]): string {
  return values.map((v) => (v === null ? 'null' : String(v))).join(', ');
}

export function parseLevelOrderInput(raw: string): {
  values: (number | null)[];
  error: string | null;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { values: [], error: null };
  }

  const tokens = trimmed
    .split(/[\s,，;；]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length > 23) {
    return { values: [], error: '层序序列最多支持 23 项以保持树形清晰' };
  }

  const result: (number | null)[] = [];
  let nonNullCount = 0;

  for (const token of tokens) {
    if (/^(null|NULL|#|none|None|-)$/.test(token)) {
      result.push(null);
    } else if (/^-?\d{1,4}$/.test(token)) {
      nonNullCount += 1;
      if (nonNullCount > 15) {
        return { values: [], error: '树结点总数最多支持 15 个' };
      }
      result.push(Number.parseInt(token, 10));
    } else {
      return { values: [], error: `无效项 “${token}”，请输入整数或 null` };
    }
  }

  if (result.length > 0 && result[0] === null) {
    return { values: [], error: '根结点不能为 null（清空输入框表示空树）' };
  }

  return { values: result, error: null };
}

export type BinaryTreeCodeTemplate = CodeTemplate;
