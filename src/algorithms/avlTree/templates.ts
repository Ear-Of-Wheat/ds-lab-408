import type { AvlCodeTemplate, AvlOperationMode } from './types';

export const AVLNODE_STRUCT_DEFINITION = [
  'typedef struct AVLNode {',
  '  int key, height;          // 关键字与高度',
  '  struct AVLNode *lchild, *rchild;',
  '} AVLNode, *AVLTree;',
] as const;

export function getAvlTemplate(mode: AvlOperationMode): AvlCodeTemplate {
  if (mode === 'delete') {
    return {
      title: 'AVL 平衡树删除与回溯再平衡',
      signature: 'AVLTree AVL_Delete(AVLTree T, int x)',
      pointerVars: ['T', 'p', 's'],
      lines: [
        'AVLTree RotateRight(AVLTree T) { // LL 右旋',
        '  AVLNode *p = T->lchild;',
        '  T->lchild = p->rchild; p->rchild = T;',
        '  UpdateH(T); UpdateH(p); return p;',
        '}',
        'AVLTree RotateLeft(AVLTree T) {  // RR 左旋',
        '  AVLNode *p = T->rchild;',
        '  T->rchild = p->lchild; p->lchild = T;',
        '  UpdateH(T); UpdateH(p); return p;',
        '}',
        'AVLTree AVL_Delete(AVLTree T, int x) {',
        '  if (!T) return NULL;',
        '  if (x < T->key) T->lchild = Del(T->lchild,x);',
        '  else if (x > T->key) T->rchild = Del(T->rchild,x);',
        '  else {',
        '    if (!T->lchild || !T->rchild) { free(T); return c; }',
        '    AVLNode *s = MinNode(T->rchild); // 后继',
        '    T->key = s->key; T->rchild = Del(T->rchild,s->key);',
        '  }',
        '  UpdateH(T); int bf = BF(T); // 更新高度与BF',
        '  if (bf>1 && BF(T->lchild)>=0) return RotateRight(T);',
        '  if (bf>1 && BF(T->lchild)<0) { // LR 双旋',
        '    T->lchild = RotateLeft(T->lchild); return RotateRight(T); }',
        '  if (bf<-1 && BF(T->rchild)<=0) return RotateLeft(T);',
        '  if (bf<-1 && BF(T->rchild)>0) { // RL 双旋',
        '    T->rchild = RotateRight(T->rchild); return RotateLeft(T); }',
        '  return T;',
        '}',
      ],
    };
  }

  return {
    title: mode === 'build' ? 'AVL 平衡树建树与四种旋转' : 'AVL 平衡树插入与四种旋转',
    signature: 'AVLTree AVL_Insert(AVLTree T, int x)',
    pointerVars: ['T', 'p'],
    lines: [
      'AVLTree RotateRight(AVLTree T) { // LL 右旋',
      '  AVLNode *p = T->lchild;',
      '  T->lchild = p->rchild; p->rchild = T;',
      '  UpdateH(T); UpdateH(p); return p;',
      '}',
      'AVLTree RotateLeft(AVLTree T) {  // RR 左旋',
      '  AVLNode *p = T->rchild;',
      '  T->rchild = p->lchild; p->lchild = T;',
      '  UpdateH(T); UpdateH(p); return p;',
      '}',
      'AVLTree AVL_Insert(AVLTree T, int x) {',
      '  if (!T) return NewNode(x);  // malloc 叶子',
      '  if (x < T->key) T->lchild = Ins(T->lchild,x);',
      '  else if (x > T->key) T->rchild = Ins(T->rchild,x);',
      '  else return T;              // 重复值忽略',
      '  UpdateH(T); int bf = BF(T); // 更新 h 与 BF',
      '  if (bf>1 && BF(T->lchild)>=0) return RotateRight(T);',
      '  if (bf>1 && BF(T->lchild)<0) { // LR 双旋',
      '    T->lchild=RotateLeft(T->lchild); return RotateRight(T); }',
      '  if (bf<-1 && BF(T->rchild)<=0) return RotateLeft(T);',
      '  if (bf<-1 && BF(T->rchild)>0) { // RL 双旋',
      '    T->rchild=RotateRight(T->rchild); return RotateLeft(T); }',
      '  return T;',
      '}',
    ],
  };
}
