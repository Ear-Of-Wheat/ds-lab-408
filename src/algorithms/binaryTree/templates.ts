import type {
  BinaryTreeCodeTemplate,
  BinaryTreeTraversal,
  TraversalImpl,
} from './types';

export const BITNODE_STRUCT_DEFINITION = [
  'typedef struct BiTNode {',
  '  ElemType data;                  // 数据域',
  '  struct BiTNode *lchild, *rchild;// 左右孩子指针',
  '} BiTNode, *BiTree;',
] as const;

export function getBinaryTreeTemplate(
  traversal: BinaryTreeTraversal,
  impl: TraversalImpl,
): BinaryTreeCodeTemplate {
  if (traversal === 'levelorder') {
    return {
      title: '二叉树层序遍历（辅助队列 Q）',
      signature: 'void LevelOrder(BiTree T)',
      pointerVars: ['T', 'p'],
      lines: [
        'void LevelOrder(BiTree T) {',
        '  InitQueue(Q); BiTree p;',
        '  if (T != NULL) EnQueue(Q, T); // 根结点入队',
        '  while (!IsEmpty(Q)) {',
        '    DeQueue(Q, p);              // 队头结点出队',
        '    visit(p);                   // 访问当前结点',
        '    if (p->lchild != NULL)',
        '      EnQueue(Q, p->lchild);    // 左孩子入队',
        '    if (p->rchild != NULL)',
        '      EnQueue(Q, p->rchild);    // 右孩子入队',
        '  }',
        '}',
      ],
    };
  }

  if (traversal === 'preorder') {
    if (impl === 'recursive') {
      return {
        title: '先序遍历 · 递归（根-左-右）',
        signature: 'void PreOrder(BiTree T)',
        pointerVars: ['T'],
        lines: [
          'void PreOrder(BiTree T) {',
          '  if (T != NULL) {',
          '    visit(T);            // ① 访问根结点',
          '    PreOrder(T->lchild); // ② 递归左子树',
          '    PreOrder(T->rchild); // ③ 递归右子树',
          '  }',
          '}',
        ],
      };
    }
    return {
      title: '先序遍历 · 非递归（显式工作栈 S）',
      signature: 'void PreOrder2(BiTree T)',
      pointerVars: ['T', 'p'],
      lines: [
        'void PreOrder2(BiTree T) {',
        '  InitStack(S); BiTree p = T;',
        '  while (p != NULL || !IsEmpty(S)) {',
        '    if (p != NULL) {',
        '      visit(p);          // ① 入栈前先访问根',
        '      Push(S, p);        // ② 根结点压栈备用',
        '      p = p->lchild;     // ③ 一路向左走到底',
        '    } else {',
        '      Pop(S, p);         // ④ 栈顶出栈',
        '      p = p->rchild;     // ⑤ 转向右子树',
        '    }',
        '  }',
        '}',
      ],
    };
  }

  if (traversal === 'inorder') {
    if (impl === 'recursive') {
      return {
        title: '中序遍历 · 递归（左-根-右）',
        signature: 'void InOrder(BiTree T)',
        pointerVars: ['T'],
        lines: [
          'void InOrder(BiTree T) {',
          '  if (T != NULL) {',
          '    InOrder(T->lchild);  // ① 递归左子树',
          '    visit(T);            // ② 访问根结点',
          '    InOrder(T->rchild);  // ③ 递归右子树',
          '  }',
          '}',
        ],
      };
    }
    return {
      title: '中序遍历 · 非递归（显式工作栈 S）',
      signature: 'void InOrder2(BiTree T)',
      pointerVars: ['T', 'p'],
      lines: [
        'void InOrder2(BiTree T) {',
        '  InitStack(S); BiTree p = T;',
        '  while (p != NULL || !IsEmpty(S)) {',
        '    if (p != NULL) {',
        '      Push(S, p);        // ① 当前结点入栈',
        '      p = p->lchild;     // ② 一路向左走到底',
        '    } else {',
        '      Pop(S, p);         // ③ 出栈回溯到根',
        '      visit(p);          // ④ 访问栈顶结点',
        '      p = p->rchild;     // ⑤ 转向右子树',
        '    }',
        '  }',
        '}',
      ],
    };
  }

  // Postorder
  if (impl === 'recursive') {
    return {
      title: '后序遍历 · 递归（左-右-根）',
      signature: 'void PostOrder(BiTree T)',
      pointerVars: ['T'],
      lines: [
        'void PostOrder(BiTree T) {',
        '  if (T != NULL) {',
        '    PostOrder(T->lchild); // ① 递归左子树',
        '    PostOrder(T->rchild); // ② 递归右子树',
        '    visit(T);             // ③ 访问根结点',
        '  }',
        '}',
      ],
    };
  }
  return {
    title: '后序遍历 · 非递归（栈 S + 最近访问 r）',
    signature: 'void PostOrder2(BiTree T)',
    pointerVars: ['T', 'p', 'r'],
    lines: [
      'void PostOrder2(BiTree T) {',
      '  InitStack(S); BiTree p = T, r = NULL;',
      '  while (p != NULL || !IsEmpty(S)) {',
      '    if (p != NULL) {',
      '      Push(S, p); p = p->lchild; // 一路向左入栈',
      '    } else {',
      '      GetTop(S, p);              // 读取栈顶结点',
      '      if (p->rchild && p->rchild != r)',
      '        p = p->rchild;           // 右子树未访问则转向',
      '      else {',
      '        Pop(S, p); visit(p);     // 弹出并访问根',
      '        r = p; p = NULL;         // 记录最近访问结点 r',
      '      }',
      '    }',
      '  }',
      '}',
    ],
  };
}
