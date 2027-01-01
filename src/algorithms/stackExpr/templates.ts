import type { StackExprMode } from '../../engine';
import type { StackExprCodeTemplate } from './types';

export const SQSTACK_STRUCT_DEFINITION = [
  'typedef struct {',
  '  ElemType data[MaxSize]; // 静态栈数组',
  '  int top;                // 栈顶指针 (-1为空)',
  '} SqStack;',
] as const;

export function getStackExprTemplate(mode: StackExprMode): StackExprCodeTemplate {
  if (mode === 'eval-postfix') {
    return {
      title: '后缀表达式求值（操作数栈 S）',
      signature: 'double EvalPostfix(Token post[], int n)',
      pointerVars: ['S', 'i'],
      lines: [
        'double EvalPostfix(Token post[], int n) {',
        '  InitStack(S);               // 初始化操作数栈',
        '  for (int i = 0; i < n; i++) {',
        '    if (IsOperand(post[i]))   // 遇到操作数直接压栈',
        '      Push(S, post[i]);',
        '    else {                    // 遇到运算符弹出两操作数',
        '      Pop(S, right);          // ① 先弹出的是右操作数!',
        '      Pop(S, left);           // ② 后弹出的是左操作数',
        '      res = Calc(left, post[i], right);',
        '      Push(S, res);           // ③ 计算结果重新入栈',
        '    }',
        '  }',
        '  Pop(S, ans); return ans;    // 栈顶即为最终结果',
        '}',
      ],
    };
  }

  return {
    title: '中缀表达式转后缀（逆波兰式 · 栈 S）',
    signature: 'void InfixToPostfix(Token in[], int n)',
    pointerVars: ['S', 'i'],
    lines: [
      'void InfixToPostfix(Token in[], int n) {',
      '  InitStack(S);               // 初始化运算符栈',
      '  for (int i = 0; i < n; i++) {',
      '    if (IsOperand(in[i]))     // ① 操作数直接加入后缀',
      '      Append(out, in[i]);',
      '    else if (in[i] == \'(\')    // ② 左括号直接入栈',
      '      Push(S, \'(\');',
      '    else if (in[i] == \')\') {  // ③ 右括号弹栈至左括号',
      '      while (Top(S) != \'(\') Append(out, Pop(S));',
      '      Pop(S);                 // 弹出并丢弃 \'(\'',
      '    } else {                  // ④ 运算符比较优先级',
      '      while (!Empty(S) && Prec(Top(S)) >= Prec(in[i]))',
      '        Append(out, Pop(S));  // 栈顶优先级 >= 当前则弹出',
      '      Push(S, in[i]);         // 当前运算符入栈',
      '    }',
      '  }',
      '  while (!Empty(S)) Append(out, Pop(S)); // 清空剩余栈',
      '}',
    ],
  };
}
