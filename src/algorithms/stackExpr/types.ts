import type { StackExprMode } from '../../engine';
import type { CodeTemplate } from '../linkedList/types';

export interface StackExprParams {
  mode: StackExprMode;
  expression: string;
}

export interface StackExprPreset {
  id: string;
  label: string;
  shortLabel: string;
  expression: string;
  isNumeric: boolean;
  description: string;
}

export const STACK_EXPR_PRESETS: readonly StackExprPreset[] = [
  {
    id: 'symbolic-408',
    label: '408 符号经典',
    shortLabel: '符号经典',
    expression: 'A+B*(C-D)-E/F',
    isNumeric: false,
    description: '王道 408 标准中缀转后缀例题：A B C D - * + E F / -',
  },
  {
    id: 'numeric-basic',
    label: '四则数值综合',
    shortLabel: '四则数值',
    expression: '3+4*(2-1)-6/2',
    isNumeric: true,
    description: '支持中缀转后缀与后缀求值联动（结果 = 4）',
  },
  {
    id: 'nested-parens',
    label: '多层括号嵌套',
    shortLabel: '多层括号',
    expression: '((8+4)/3-1)*2',
    isNumeric: true,
    description: '双层括号优先级嵌套求值（结果 = 6）',
  },
];

export interface TokenizeResult {
  tokens: string[];
  isNumeric: boolean;
  error: string | null;
}

export function isOperator(tok: string): boolean {
  return tok === '+' || tok === '-' || tok === '*' || tok === '/';
}

export function precedence(op: string): number {
  if (op === '+' || op === '-') return 1;
  if (op === '*' || op === '/') return 2;
  return 0;
}

export function tokenizeInfixExpression(raw: string): TokenizeResult {
  const cleaned = raw.replace(/\s+/g, '');
  if (!cleaned) {
    return { tokens: [], isNumeric: false, error: '请输入中缀表达式' };
  }

  const tokens: string[] = [];
  let i = 0;
  let allNumericOperands = true;
  let operandCount = 0;

  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (/[0-9]/.test(ch)) {
      let num = ch;
      while (i + 1 < cleaned.length && /[0-9]/.test(cleaned[i + 1])) {
        num += cleaned[++i];
      }
      tokens.push(num);
      operandCount += 1;
    } else if (/[A-Za-z]/.test(ch)) {
      tokens.push(ch);
      allNumericOperands = false;
      operandCount += 1;
    } else if ('+-*/()'.includes(ch)) {
      tokens.push(ch);
    } else {
      return {
        tokens: [],
        isNumeric: false,
        error: `包含不支持的字符 “${ch}”，仅支持字母、整数与 + - * / ( )`,
      };
    }
    i += 1;
  }

  if (tokens.length > 40) {
    return { tokens: [], isNumeric: false, error: '表达式 Token 最多支持 40 项' };
  }

  // Validate parentheses balance and basic syntax
  let depth = 0;
  let expectOperand = true;
  for (const tok of tokens) {
    if (tok === '(') {
      if (!expectOperand) {
        return { tokens: [], isNumeric: false, error: '左括号前缺少运算符' };
      }
      depth += 1;
    } else if (tok === ')') {
      if (expectOperand) {
        return { tokens: [], isNumeric: false, error: '括号内不能为空或以运算符结尾' };
      }
      depth -= 1;
      if (depth < 0) {
        return { tokens: [], isNumeric: false, error: '括号不匹配：存在多余右括号' };
      }
    } else if (isOperator(tok)) {
      if (expectOperand) {
        return { tokens: [], isNumeric: false, error: `运算符 “${tok}” 位置不合法` };
      }
      expectOperand = true;
    } else {
      if (!expectOperand) {
        return { tokens: [], isNumeric: false, error: `操作数 “${tok}” 前缺少运算符` };
      }
      expectOperand = false;
    }
  }

  if (depth !== 0) {
    return { tokens: [], isNumeric: false, error: '括号不匹配：缺少右括号' };
  }
  if (expectOperand || operandCount === 0) {
    return { tokens: [], isNumeric: false, error: '表达式不能以运算符结尾' };
  }

  return { tokens, isNumeric: allNumericOperands, error: null };
}

export type StackExprCodeTemplate = CodeTemplate;
