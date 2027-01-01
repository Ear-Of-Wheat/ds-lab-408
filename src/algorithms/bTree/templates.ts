import type { BTreeOrder } from '../../engine';
import type { BTreeCodeTemplate } from './types';

export function getBTreeStructDefinition(order: BTreeOrder): readonly string[] {
  return [
    `#define M ${order}             // ${order} 阶 B 树 (最多 ${order - 1} 关键字)`,
    'typedef struct BTNode {',
    '  int n;                    // 当前关键字个数',
    '  int key[M + 1];           // 关键字数组 (key[0..n-1])',
    '  struct BTNode *ptr[M + 1];// 子树指针数组 (最多 M 棵子树)',
    '  struct BTNode *parent;    // 父节点指针',
    '} BTNode, *BTree;',
  ];
}

export function getBTreeTemplate(order: BTreeOrder): BTreeCodeTemplate {
  const mid1Based = Math.ceil(order / 2);
  return {
    title: `${order} 阶 B 树插入与溢出分裂（⌈m/2⌉ = ${mid1Based}）`,
    signature: 'void BTree_Insert(BTree &T, int k)',
    pointerVars: ['T', 'p', 'q'],
    lines: [
      'void BTree_Split(BTree &T, BTNode *p) {',
      `  int mid = (M + 1) / 2 - 1;  // 第 ⌈m/2⌉=${mid1Based} 个关键字上移`,
      '  int upKey = p->key[mid];    // 取出待上移中间关键字',
      '  BTNode *q = NewBTNode();    // 裂出右半新节点 q',
      '  MoveRightHalf(p, q, mid);   // 迁移右半关键字与子树指针',
      '  if (p->parent == NULL) {    // 根节点分裂 → 树高 +1!',
      '    T = NewRoot(upKey, p, q); // 创建新根连接 p 与 q',
      '  } else {',
      '    InsertKey(p->parent, upKey, q); // 中间关键字并入父节点',
      '    if (p->parent->n == M) BTree_Split(T, p->parent); // 级联',
      '  }',
      '}',
      'void BTree_Insert(BTree &T, int k) {',
      '  if (T == NULL) { T = NewRoot(k); return; }',
      '  BTNode *p = FindLeaf(T, k); // ① 从根向下定位叶子节点',
      '  InsertInOrder(p, k);        // ② 叶子节点内有序插入 k',
      '  if (p->n == M)              // ③ 关键字数达 m → 溢出分裂!',
      '    BTree_Split(T, p);',
      '}',
    ],
  };
}
