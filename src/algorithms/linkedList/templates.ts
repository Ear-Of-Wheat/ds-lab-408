import type { CodeTemplate, LinkedListOperation, OperationMeta } from './types';

export const LINKED_LIST_OPERATIONS: readonly OperationMeta[] = [
  {
    id: 'headInsert',
    label: '头插法建表',
    shortLabel: '头插建表',
    cName: 'List_HeadInsert',
    complexity: '时间 O(n) · 空间 O(1)',
    description: '每次将新结点插入链表头部，生成序列与输入数组逆序（常考逆置思想）。',
  },
  {
    id: 'tailInsert',
    label: '尾插法建表',
    shortLabel: '尾插建表',
    cName: 'List_TailInsert',
    complexity: '时间 O(n) · 空间 O(1)',
    description: '维护表尾指针 r，顺序挂接新结点，生成序列与输入数组一致。',
  },
  {
    id: 'insertByPos',
    label: '按位序插入',
    shortLabel: '按位插入',
    cName: 'ListInsert',
    complexity: '时间 O(n) · 空间 O(1)',
    description: '定位第 i-1 个前驱结点 p，严格先连后继再连前驱；支持切换 408 断链翻车演示。',
  },
  {
    id: 'deleteByPos',
    label: '按位序删除',
    shortLabel: '按位删除',
    cName: 'ListDelete',
    complexity: '时间 O(n) · 空间 O(1)',
    description: '定位第 i-1 个结点 p，用 q 暂存待删结点、带回 e 值并 free(q)。',
  },
  {
    id: 'reverse',
    label: '原地逆置',
    shortLabel: '原地逆置',
    cName: 'ListReverse',
    complexity: '时间 O(n) · 空间 O(1)',
    description: '不额外申请结点，带头结点采用头插摘链法，不带头结点采用三指针原地翻转。',
  },
];

export const C_STRUCT_DEFINITION = [
  'typedef struct LNode {',
  '    ElemType data;      // 数据域',
  '    struct LNode *next; // 指针域',
  '} LNode, *LinkList;',
] as const;

export function getLinkedListTemplate(
  operation: LinkedListOperation,
  withHeadNode: boolean,
  wrongOrder = false,
): CodeTemplate {
  switch (operation) {
    case 'headInsert':
      if (withHeadNode) {
        return {
          title: '头插法建立单链表（带头结点）',
          signature: 'LinkList List_HeadInsert(LinkList &L, int a[], int n)',
          pointerVars: ['L', 's'],
          lines: [
            'LinkList List_HeadInsert(LinkList &L, int a[], int n) {',
            '  L = (LNode *)malloc(sizeof(LNode)); // 头结点',
            '  L->next = NULL;                     // 置空表',
            '  for (int i = 0; i < n; i++) {',
            '    LNode *s = (LNode *)malloc(sizeof(LNode));',
            '    s->data = a[i];',
            '    s->next = L->next;  // ① 新结点连原首元',
            '    L->next = s;        // ② 头结点连新结点',
            '  }',
            '  return L;',
            '}',
          ],
        };
      }
      return {
        title: '头插法建立单链表（不带头结点）',
        signature: 'LinkList List_HeadInsert(LinkList &L, int a[], int n)',
        pointerVars: ['L', 's'],
        lines: [
          'LinkList List_HeadInsert(LinkList &L, int a[], int n) {',
          '  L = NULL;             // 空表置 NULL',
          '  for (int i = 0; i < n; i++) {',
          '    LNode *s = (LNode *)malloc(sizeof(LNode));',
          '    s->data = a[i];',
          '    s->next = L;        // ① 新结点指原表头',
          '    L = s;              // ② 更新头指针 L',
          '  }',
          '  return L;',
          '}',
        ],
      };

    case 'tailInsert':
      if (withHeadNode) {
        return {
          title: '尾插法建立单链表（带头结点）',
          signature: 'LinkList List_TailInsert(LinkList &L, int a[], int n)',
          pointerVars: ['L', 's', 'r'],
          lines: [
            'LinkList List_TailInsert(LinkList &L, int a[], int n) {',
            '  L = (LNode *)malloc(sizeof(LNode)); // 头结点',
            '  LNode *s, *r = L;     // r 指向表尾结点',
            '  for (int i = 0; i < n; i++) {',
            '    s = (LNode *)malloc(sizeof(LNode));',
            '    s->data = a[i];',
            '    r->next = s;        // 挂接到表尾',
            '    r = s;              // r 移向新表尾',
            '  }',
            '  r->next = NULL;       // 尾指针置空',
            '  return L;',
            '}',
          ],
        };
      }
      return {
        title: '尾插法建立单链表（不带头结点）',
        signature: 'LinkList List_TailInsert(LinkList &L, int a[], int n)',
        pointerVars: ['L', 's', 'r'],
        lines: [
          'LinkList List_TailInsert(LinkList &L, int a[], int n) {',
          '  L = NULL;',
          '  LNode *s, *r = NULL;  // r 为表尾指针',
          '  for (int i = 0; i < n; i++) {',
          '    s = (LNode *)malloc(sizeof(LNode));',
          '    s->data = a[i];',
          '    s->next = NULL;',
          '    if (L == NULL) { L = s; r = s; } // 首结点',
          '    else { r->next = s; r = s; }     // 接表尾',
          '  }',
          '  return L;',
          '}',
        ],
      };

    case 'insertByPos':
      if (withHeadNode) {
        if (wrongOrder) {
          return {
            title: '按位序插入 · 408 错误写法（带头结点）',
            signature: 'bool ListInsert_WRONG(LinkList &L, int i, ElemType e)',
            pointerVars: ['L', 'p', 's'],
            lines: [
              'bool ListInsert_WRONG(LinkList &L, int i, ElemType e) {',
              '  if (i < 1) return false;',
              '  LNode *p = L;         // p 指向第 0 个结点',
              '  int j = 0;',
              '  while (p != NULL && j < i - 1) { // 找前驱',
              '    p = p->next;',
              '    j++;',
              '  }',
              '  if (p == NULL) return false; // i 越界',
              '  LNode *s = (LNode *)malloc(sizeof(LNode));',
              '  s->data = e;',
              '  p->next = s;        // ❌ 错！先覆盖导致断链',
              '  s->next = p->next;  // ❌ 灾！s->next=s 自环',
              '  return true;        // ⚠ 死循环 + 内存泄漏',
              '}',
            ],
          };
        }
        return {
          title: '按位序插入（带头结点）',
          signature: 'bool ListInsert(LinkList &L, int i, ElemType e)',
          pointerVars: ['L', 'p', 's'],
          lines: [
            'bool ListInsert(LinkList &L, int i, ElemType e) {',
            '  if (i < 1) return false;',
            '  LNode *p = L;         // p 指向第 0 个结点',
            '  int j = 0;',
            '  while (p != NULL && j < i - 1) { // 找前驱',
            '    p = p->next;',
            '    j++;',
            '  }',
            '  if (p == NULL) return false; // i 越界',
            '  LNode *s = (LNode *)malloc(sizeof(LNode));',
            '  s->data = e;',
            '  s->next = p->next;    // ① 先连后继(防断链)',
            '  p->next = s;          // ② 再连前驱',
            '  return true;',
            '}',
          ],
        };
      }
      if (wrongOrder) {
        return {
          title: '按位序插入 · 408 错误写法（不带头结点）',
          signature: 'bool ListInsert_WRONG(LinkList &L, int i, ElemType e)',
          pointerVars: ['L', 'p', 's'],
          lines: [
            'bool ListInsert_WRONG(LinkList &L, int i, ElemType e) {',
            '  if (i < 1) return false;',
            '  if (i == 1) {         // 表头插入特殊分支',
            '    LNode *s = (LNode *)malloc(sizeof(LNode));',
            '    s->data = e;',
            '    L = s;              // ❌ 错！覆盖 L 断链',
            '    s->next = L;        // ❌ 灾！s->next=s 自环',
            '    return true;',
            '  }',
            '  LNode *p = L;',
            '  int j = 1;',
            '  while (p != NULL && j < i - 1) {',
            '    p = p->next;',
            '    j++;',
            '  }',
            '  if (p == NULL) return false;',
            '  LNode *s = (LNode *)malloc(sizeof(LNode));',
            '  s->data = e;',
            '  p->next = s;          // ❌ 错！先覆盖断链',
            '  s->next = p->next;    // ❌ 灾！s->next=s 自环',
            '  return true;',
            '}',
          ],
        };
      }
      return {
        title: '按位序插入（不带头结点）',
        signature: 'bool ListInsert(LinkList &L, int i, ElemType e)',
        pointerVars: ['L', 'p', 's'],
        lines: [
          'bool ListInsert(LinkList &L, int i, ElemType e) {',
          '  if (i < 1) return false;',
          '  if (i == 1) {         // 第 1 位需修改 L',
          '    LNode *s = (LNode *)malloc(sizeof(LNode));',
          '    s->data = e;',
          '    s->next = L;',
          '    L = s;',
          '    return true;',
          '  }',
          '  LNode *p = L;         // p 指向第 1 个结点',
          '  int j = 1;',
          '  while (p != NULL && j < i - 1) { // 找前驱',
          '    p = p->next;',
          '    j++;',
          '  }',
          '  if (p == NULL) return false; // i 越界',
          '  LNode *s = (LNode *)malloc(sizeof(LNode));',
          '  s->data = e;',
          '  s->next = p->next;    // ① 先连后继(防断链)',
          '  p->next = s;          // ② 再连前驱',
          '  return true;',
          '}',
        ],
      };

    case 'deleteByPos':
      if (withHeadNode) {
        return {
          title: '按位序删除（带头结点）',
          signature: 'bool ListDelete(LinkList &L, int i, ElemType &e)',
          pointerVars: ['L', 'p', 'q'],
          lines: [
            'bool ListDelete(LinkList &L, int i, ElemType &e) {',
            '  if (i < 1) return false;',
            '  LNode *p = L;         // p 指向头结点',
            '  int j = 0;',
            '  while (p != NULL && j < i - 1) { // 找前驱',
            '    p = p->next;',
            '    j++;',
            '  }',
            '  if (p == NULL || p->next == NULL)',
            '    return false;       // 越界或无后继',
            '  LNode *q = p->next;   // q 指向待删结点',
            '  e = q->data;          // 带回被删元素',
            '  p->next = q->next;    // 从链表摘除 q',
            '  free(q);              // 释放堆内存',
            '  return true;',
            '}',
          ],
        };
      }
      return {
        title: '按位序删除（不带头结点）',
        signature: 'bool ListDelete(LinkList &L, int i, ElemType &e)',
        pointerVars: ['L', 'p', 'q'],
        lines: [
          'bool ListDelete(LinkList &L, int i, ElemType &e) {',
          '  if (i < 1 || L == NULL) return false;',
          '  if (i == 1) {         // 删除第 1 个结点',
          '    LNode *q = L;',
          '    e = q->data;',
          '    L = q->next;        // 头指针 L 后移',
          '    free(q);',
          '    return true;',
          '  }',
          '  LNode *p = L;         // p 指向第 1 个结点',
          '  int j = 1;',
          '  while (p != NULL && j < i - 1) { // 找前驱',
          '    p = p->next;',
          '    j++;',
          '  }',
          '  if (p == NULL || p->next == NULL)',
          '    return false;',
          '  LNode *q = p->next;   // q 指向待删结点',
          '  e = q->data;',
          '  p->next = q->next;    // 跳过 q 重新链接',
          '  free(q);              // 释放被删结点',
          '  return true;',
          '}',
        ],
      };

    case 'reverse':
      if (withHeadNode) {
        return {
          title: '原地逆置 · 头插法（带头结点）',
          signature: 'void ListReverse(LinkList &L)',
          pointerVars: ['L', 'p', 'r'],
          lines: [
            'void ListReverse(LinkList &L) {',
            '  LNode *p = L->next, *r; // p 扫描，r 存后继',
            '  L->next = NULL;         // 断开原链表',
            '  while (p != NULL) {',
            '    r = p->next;          // ① 暂存后继防断链',
            '    p->next = L->next;    // ② 头插接入新表',
            '    L->next = p;          // ③ 更新 L->next',
            '    p = r;                // ④ p 移向下一结点',
            '  }',
            '}',
          ],
        };
      }
      return {
        title: '原地逆置 · 三指针法（不带头结点）',
        signature: 'void ListReverse(LinkList &L)',
        pointerVars: ['L', 'pre', 'cur', 'next'],
        lines: [
          'void ListReverse(LinkList &L) {',
          '  LNode *pre = NULL, *cur = L, *next;',
          '  while (cur != NULL) {',
          '    next = cur->next;     // ① 暂存后继结点',
          '    cur->next = pre;      // ② 翻转指针方向',
          '    pre = cur;            // ③ pre 前移',
          '    cur = next;           // ④ cur 前移',
          '  }',
          '  L = pre;                // L 指向新表头',
          '}',
        ],
      };
  }
}
