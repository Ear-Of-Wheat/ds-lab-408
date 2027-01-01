import type { KmpPhase } from '../../engine';
import type { KmpCodeTemplate } from './types';

export const SSTRING_STRUCT_DEFINITION = [
  'typedef struct {',
  '  char ch[MAXLEN];  // 1-indexed: ch[1..length]',
  '  int length;       // 串的实际长度',
  '} SString;',
] as const;

export function getKmpTemplate(phase: KmpPhase, useNextVal: boolean): KmpCodeTemplate {
  if (phase === 'next') {
    if (useNextVal) {
      return {
        title: 'KMP · next[] 与 nextval[] 推导（1-indexed）',
        signature: 'void get_nextval(SString T, int next[], int nextval[])',
        pointerVars: ['i', 'j'],
        lines: [
          'void get_next(SString T, int next[]) {',
          '  int i = 1, j = 0; next[1] = 0;',
          '  while (i < T.length) {',
          '    if (j == 0 || T.ch[i] == T.ch[j]) {',
          '      ++i; ++j; next[i] = j;  // 最长前后缀+1',
          '    } else j = next[j];       // 失配按 next 回退',
          '  }',
          '}',
          'void get_nextval(SString T, int next[], int nextval[]) {',
          '  nextval[1] = 0;',
          '  for (int j = 2; j <= T.length; j++) {',
          '    if (T.ch[j] == T.ch[next[j]]) // 字符相同触发优化!',
          '      nextval[j] = nextval[next[j]];',
          '    else nextval[j] = next[j];    // 保留原 next[j]',
          '  }',
          '}',
        ],
      };
    }

    return {
      title: 'KMP · 求 next[] 数组（王道 1-indexed）',
      signature: 'void get_next(SString T, int next[])',
      pointerVars: ['i', 'j'],
      lines: [
        'void get_next(SString T, int next[]) {',
        '  int i = 1, j = 0;',
        '  next[1] = 0;                // 1 号位固定为 0',
        '  while (i < T.length) {',
        '    if (j == 0 || T.ch[i] == T.ch[j]) {',
        '      ++i; ++j;',
        '      next[i] = j;            // 匹配成功递推下一位',
        '    } else {',
        '      j = next[j];            // 失配时 j 回退至 next[j]',
        '    }',
        '  }',
        '}',
      ],
    };
  }

  const arrName = useNextVal ? 'nextval' : 'next';
  return {
    title: `KMP · 主串匹配（使用 ${arrName}[]，i 永不回溯）`,
    signature: `int Index_KMP(SString S, SString T, int ${arrName}[])`,
    pointerVars: ['i', 'j'],
    lines: [
      `int Index_KMP(SString S, SString T, int ${arrName}[]) {`,
      '  int i = 1, j = 1;           // 1-indexed 双指针',
      '  while (i <= S.length && j <= T.length) {',
      '    if (j == 0 || S.ch[i] == T.ch[j]) {',
      '      ++i; ++j;               // 匹配成功或 j=0，双指针右移',
      '    } else {',
      `      j = ${arrName}[j];          // 失配：i 不动，模式串滑动!`,
      '    }',
      '  }',
      '  if (j > T.length) return i - T.length; // 匹配成功!',
      '  else return 0;                         // 匹配失败',
      '}',
    ],
  };
}
