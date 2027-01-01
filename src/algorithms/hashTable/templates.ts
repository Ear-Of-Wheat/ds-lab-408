import type { HashCollisionMode } from '../../engine';
import type { HashTableAction, HashTableCodeTemplate } from './types';

export function getHashStructDefinition(mode: HashCollisionMode): readonly string[] {
  if (mode === 'chaining') {
    return [
      'typedef struct HNode {',
      '  int key;',
      '  struct HNode *next;   // 同义词链表指针',
      '} HNode;',
      'HNode *HT[M];           // 散列表指针数组',
    ];
  }
  return [
    '#define EMPTY -1',
    'int HT[M];              // 开放定址散列表',
    '// H(key) = key % p, 线性探测 d_i = 0,1,2,...',
  ];
}

export function getHashTemplate(
  mode: HashCollisionMode,
  action: HashTableAction,
): HashTableCodeTemplate {
  if (mode === 'linear-probing') {
    if (action === 'search') {
      return {
        title: '开放定址法 · 线性探测查找 (H(k) = k % p)',
        signature: 'int HashSearch(int HT[], int m, int p, int key)',
        pointerVars: ['idx', 'i'],
        lines: [
          'int HashSearch(int HT[], int m, int p, int key) {',
          '  int h0 = key % p;           // ① 计算初始散列地址',
          '  for (int i = 0; i < m; i++) {',
          '    int idx = (h0 + i) % m;   // ② 线性探测下一槽位',
          '    if (HT[idx] == key) return idx; // 查找成功!',
          '    if (HT[idx] == EMPTY) return -1;// 遇空槽失败!',
          '  }',
          '  return -1;                  // 表满未找到',
          '}',
        ],
      };
    }

    return {
      title: '开放定址法 · 线性探测插入 (H(k) = k % p)',
      signature: 'bool HashInsert(int HT[], int m, int p, int key)',
      pointerVars: ['idx', 'i'],
      lines: [
        'bool HashInsert(int HT[], int m, int p, int key) {',
        '  int h0 = key % p;           // ① 除留余数法求基址',
        '  for (int i = 0; i < m; i++) {',
        '    int idx = (h0 + i) % m;   // ② 发生冲突则线性后移',
        '    if (HT[idx] == EMPTY) {',
        '      HT[idx] = key; return true; // 找到空槽存入!',
        '    }',
        '    // 冲突! HT[idx] 已被占用，继续向后探测',
        '  }',
        '  return false;               // 散列表已满',
        '}',
      ],
    };
  }

  // Chaining mode
  if (action === 'search') {
    return {
      title: '拉链法（链地址法）· 查找',
      signature: 'HNode* ChainSearch(HNode *HT[], int p, int key)',
      pointerVars: ['h0', 'q'],
      lines: [
        'HNode* ChainSearch(HNode *HT[], int p, int key) {',
        '  int h0 = key % p;           // ① 计算同义词链地址',
        '  HNode *q = HT[h0];          // ② 指向对应链表首元',
        '  while (q != NULL) {',
        '    if (q->key == key) return q; // 命中目标关键字!',
        '    q = q->next;              // 沿同义词链后移',
        '  }',
        '  return NULL;                // 遇 NULL 查找失败',
        '}',
      ],
    };
  }

  return {
    title: '拉链法（链地址法）· 插入建表',
    signature: 'void ChainInsert(HNode *HT[], int p, int key)',
    pointerVars: ['h0', 's'],
    lines: [
      'void ChainInsert(HNode *HT[], int p, int key) {',
      '  int h0 = key % p;           // ① 除留余数法定位桶',
      '  HNode *s = (HNode *)malloc(sizeof(HNode));',
      '  s->key = key; s->next = NULL;',
      '  AppendToChain(HT[h0], s);   // ② 挂载到 h0 同义词链',
      '}',
    ],
  };
}
