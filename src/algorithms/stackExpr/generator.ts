import type {
  SnapshotInput,
  StackExprItem,
  StackExprSnapshotState,
} from '../../engine';
import {
  isOperator,
  precedence,
  tokenizeInfixExpression,
  type StackExprParams,
} from './types';

function formatNumber(val: number): string {
  if (Number.isInteger(val)) return String(val);
  return Number(val.toFixed(2)).toString();
}

export function convertInfixToPostfix(tokens: readonly string[]): string[] {
  const stack: string[] = [];
  const out: string[] = [];
  for (const tok of tokens) {
    if (tok === '(') {
      stack.push(tok);
    } else if (tok === ')') {
      while (stack.length > 0 && stack[stack.length - 1] !== '(') {
        out.push(stack.pop()!);
      }
      if (stack.length > 0 && stack[stack.length - 1] === '(') {
        stack.pop();
      }
    } else if (isOperator(tok)) {
      while (
        stack.length > 0 &&
        stack[stack.length - 1] !== '(' &&
        precedence(stack[stack.length - 1]) >= precedence(tok)
      ) {
        out.push(stack.pop()!);
      }
      stack.push(tok);
    } else {
      out.push(tok);
    }
  }
  while (stack.length > 0) {
    out.push(stack.pop()!);
  }
  return out;
}

export function evaluatePostfix(postfix: readonly string[]): {
  result: number;
  error: string | null;
} {
  const stack: number[] = [];
  for (const tok of postfix) {
    if (isOperator(tok)) {
      if (stack.length < 2) {
        return { result: NaN, error: '后缀表达式操作数不足' };
      }
      const right = stack.pop()!;
      const left = stack.pop()!;
      if (tok === '/' && right === 0) {
        return { result: NaN, error: '除数为 0，无法求值' };
      }
      const res =
        tok === '+'
          ? left + right
          : tok === '-'
            ? left - right
            : tok === '*'
              ? left * right
              : left / right;
      stack.push(res);
    } else {
      const n = Number(tok);
      if (Number.isNaN(n)) {
        return { result: NaN, error: `符号操作数 “${tok}” 无法直接数值求值` };
      }
      stack.push(n);
    }
  }
  if (stack.length !== 1) {
    return { result: NaN, error: '后缀表达式不合法' };
  }
  return { result: stack[0], error: null };
}

export function generateStackExprSnapshots(params: StackExprParams): SnapshotInput[] {
  const tokenized = tokenizeInfixExpression(params.expression);
  const frames: SnapshotInput[] = [];
  const metrics = { pointerHops: 0, comparisons: 0, allocCount: 0, freeCount: 0 };

  if (tokenized.error || tokenized.tokens.length === 0) {
    frames.push({
      structureType: 'stack-expr',
      nodes: [],
      pointers: [],
      brokenEdges: [],
      activeLine: 1,
      variables: { 状态: '输入待修正' },
      narration: tokenized.error ?? '请输入合法的中缀表达式。',
      metrics: { ...metrics },
      alert: {
        type: 'error',
        title: '表达式语法错误',
        message: tokenized.error ?? '请检查括号匹配或运算符位置。',
      },
      stackExprState: {
        mode: params.mode,
        tokens: [],
        scanIndex: -1,
        stack: [],
        outputTokens: [],
      },
    });
    return frames;
  }

  let uid = 0;

  if (params.mode === 'infix-to-postfix') {
    const tokens = tokenized.tokens;
    const opStack: StackExprItem[] = [];
    const output: string[] = [];

    const pushFrame = (opts: {
      activeLine: number;
      scanIndex: number;
      narration: string;
      compareNote?: string;
      variables?: Record<string, string>;
      alert?: SnapshotInput['alert'];
    }) => {
      const state: StackExprSnapshotState = {
        mode: 'infix-to-postfix',
        tokens: [...tokens],
        scanIndex: opts.scanIndex,
        stack: opStack.map((item, idx) => ({
          ...item,
          highlight: idx === opStack.length - 1,
        })),
        outputTokens: [...output],
        compareNote: opts.compareNote,
        finalResult: opts.alert?.type === 'success' ? output.join(' ') : undefined,
      };
      frames.push({
        structureType: 'stack-expr',
        nodes: [],
        pointers: [],
        brokenEdges: [],
        activeLine: opts.activeLine,
        variables: {
          i: opts.scanIndex >= 0 ? String(opts.scanIndex) : '-',
          当前Token: opts.scanIndex >= 0 && opts.scanIndex < tokens.length ? tokens[opts.scanIndex] : 'END',
          栈顶Top: opStack.length > 0 ? opStack[opStack.length - 1].label : '空',
          栈深: String(opStack.length),
          ...opts.variables,
        },
        narration: opts.narration,
        metrics: { ...metrics },
        alert: opts.alert,
        stackExprState: state,
      });
    };

    pushFrame({
      activeLine: 2,
      scanIndex: -1,
      narration: `初始化空运算符栈 S，准备从左到右扫描中缀表达式「${params.expression}」。`,
    });

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      metrics.pointerHops += 1;

      if (!isOperator(tok) && tok !== '(' && tok !== ')') {
        output.push(tok);
        pushFrame({
          activeLine: 5,
          scanIndex: i,
          narration: `扫描到操作数「${tok}」，直接追加到后缀表达式末尾。`,
        });
      } else if (tok === '(') {
        opStack.push({ id: `op-${++uid}`, label: '(', role: 'paren' });
        pushFrame({
          activeLine: 7,
          scanIndex: i,
          narration: '扫描到左括号 “(”，界定子表达式边界，无条件压入运算符栈 S。',
        });
      } else if (tok === ')') {
        pushFrame({
          activeLine: 8,
          scanIndex: i,
          narration: '扫描到右括号 “)”，开始依次弹出栈顶运算符加入后缀，直到遇见 “(”。',
        });
        while (opStack.length > 0 && opStack[opStack.length - 1].label !== '(') {
          metrics.comparisons += 1;
          const popped = opStack.pop()!;
          output.push(popped.label);
          metrics.pointerHops += 1;
          pushFrame({
            activeLine: 9,
            scanIndex: i,
            compareNote: `遇到 ')' → 弹出栈顶 '${popped.label}' 加入后缀`,
            narration: `栈顶 '${popped.label}' 不是 '('，弹出并写入后缀表达式。`,
          });
        }
        metrics.comparisons += 1;
        if (opStack.length > 0 && opStack[opStack.length - 1].label === '(') {
          opStack.pop();
          pushFrame({
            activeLine: 10,
            scanIndex: i,
            compareNote: "匹配到 '(' → 弹出并丢弃左右括号",
            narration: '遇见匹配的左括号 “(”，将其弹出并丢弃（后缀表达式无需括号！）。',
          });
        }
      } else {
        // Operator (+, -, *, /)
        const curPrec = precedence(tok);
        while (
          opStack.length > 0 &&
          opStack[opStack.length - 1].label !== '(' &&
          precedence(opStack[opStack.length - 1].label) >= curPrec
        ) {
          metrics.comparisons += 1;
          const topTok = opStack[opStack.length - 1].label;
          const topPrec = precedence(topTok);
          opStack.pop();
          output.push(topTok);
          metrics.pointerHops += 1;
          pushFrame({
            activeLine: 13,
            scanIndex: i,
            compareNote: `栈顶 '${topTok}' (优先级 ${topPrec}) >= 当前 '${tok}' (优先级 ${curPrec}) → 弹出 '${topTok}'`,
            narration: `栈顶 '${topTok}' 优先级 ≥ 当前 '${tok}'（408 必考左结合规则），先弹出 '${topTok}' 输出！`,
          });
        }
        metrics.comparisons += 1;
        const topBefore = opStack.length > 0 ? opStack[opStack.length - 1].label : '空';
        opStack.push({ id: `op-${++uid}`, label: tok, role: 'operator' });
        pushFrame({
          activeLine: 14,
          scanIndex: i,
          compareNote:
            topBefore === '空' || topBefore === '('
              ? `栈顶为 ${topBefore} → 直接压入 '${tok}'`
              : `栈顶 '${topBefore}' 优先级 < '${tok}' → 压入 '${tok}'`,
          narration: `将当前运算符 '${tok}' 压入运算符栈 S。`,
        });
      }
    }

    while (opStack.length > 0) {
      const popped = opStack.pop()!;
      output.push(popped.label);
      metrics.pointerHops += 1;
      pushFrame({
        activeLine: 17,
        scanIndex: tokens.length,
        compareNote: `扫描结束 → 依次清空栈顶 '${popped.label}'`,
        narration: `表达式扫描完毕，弹出栈中剩余运算符 '${popped.label}' 追加至后缀末尾。`,
      });
    }

    pushFrame({
      activeLine: 17,
      scanIndex: tokens.length,
      alert: {
        type: 'success',
        title: '中缀转后缀（逆波兰式）完成',
        message: `最终后缀表达式：${output.join(' ')}${tokenized.isNumeric ? '（可一键切换至「后缀求值」继续演示！）' : ''}`,
      },
      narration: `转换完成！后缀表达式为「${output.join(' ')}」。`,
    });

    return frames;
  }

  // Mode: 'eval-postfix'
  if (!tokenized.isNumeric) {
    frames.push({
      structureType: 'stack-expr',
      nodes: [],
      pointers: [],
      brokenEdges: [],
      activeLine: 1,
      variables: { 状态: '需数值表达式' },
      narration: '当前表达式包含字母符号，无法直接数值求值；请选择数值预设或输入纯数字四则表达式。',
      metrics: { ...metrics },
      alert: {
        type: 'warning',
        title: '仅数值表达式支持后缀求值',
        message: '请点击上方「四则数值」或「多层括号」预设，或输入如 3+4*(2-1)-6/2 的数值表达式。',
      },
      stackExprState: {
        mode: 'eval-postfix',
        tokens: convertInfixToPostfix(tokenized.tokens),
        scanIndex: -1,
        stack: [],
        outputTokens: [],
      },
    });
    return frames;
  }

  const postfix = convertInfixToPostfix(tokenized.tokens);
  const valStack: { id: string; value: number; label: string }[] = [];

  const pushEvalFrame = (opts: {
    activeLine: number;
    scanIndex: number;
    narration: string;
    activeCalc?: StackExprSnapshotState['activeCalc'];
    finalResult?: string;
    alert?: SnapshotInput['alert'];
  }) => {
    const state: StackExprSnapshotState = {
      mode: 'eval-postfix',
      tokens: [...postfix],
      scanIndex: opts.scanIndex,
      stack: valStack.map((item, idx) => ({
        id: item.id,
        label: item.label,
        role: 'operand',
        highlight: idx === valStack.length - 1,
      })),
      outputTokens: [...postfix],
      activeCalc: opts.activeCalc,
      finalResult: opts.finalResult,
    };
    frames.push({
      structureType: 'stack-expr',
      nodes: [],
      pointers: [],
      brokenEdges: [],
      activeLine: opts.activeLine,
      variables: {
        i: opts.scanIndex >= 0 ? String(opts.scanIndex) : '-',
        当前Token: opts.scanIndex >= 0 && opts.scanIndex < postfix.length ? postfix[opts.scanIndex] : 'END',
        栈顶Top: valStack.length > 0 ? valStack[valStack.length - 1].label : '空',
        栈深: String(valStack.length),
      },
      narration: opts.narration,
      metrics: { ...metrics },
      alert: opts.alert,
      stackExprState: state,
    });
  };

  pushEvalFrame({
    activeLine: 2,
    scanIndex: -1,
    narration: `已自动生成后缀式「${postfix.join(' ')}」，初始化操作数栈 S 开始求值。`,
  });

  for (let i = 0; i < postfix.length; i++) {
    const tok = postfix[i];
    metrics.pointerHops += 1;

    if (!isOperator(tok)) {
      const num = Number(tok);
      valStack.push({ id: `val-${++uid}`, value: num, label: formatNumber(num) });
      pushEvalFrame({
        activeLine: 5,
        scanIndex: i,
        narration: `扫描到操作数 ${tok}，直接压入操作数栈 S。`,
      });
    } else {
      metrics.comparisons += 1;
      const rightItem = valStack.pop()!;
      const leftItem = valStack.pop()!;

      if (tok === '/' && rightItem.value === 0) {
        pushEvalFrame({
          activeLine: 9,
          scanIndex: i,
          alert: {
            type: 'error',
            title: '除零错误',
            message: `运算 ${leftItem.label} / 0 除数为零，求值终止。`,
          },
          narration: `检测到除数为 0（${leftItem.label} / 0），终止计算。`,
        });
        return frames;
      }

      const res =
        tok === '+'
          ? leftItem.value + rightItem.value
          : tok === '-'
            ? leftItem.value - rightItem.value
            : tok === '*'
              ? leftItem.value * rightItem.value
              : leftItem.value / rightItem.value;
      const resLabel = formatNumber(res);

      pushEvalFrame({
        activeLine: 9,
        scanIndex: i,
        activeCalc: {
          left: leftItem.label,
          op: tok,
          right: rightItem.label,
          result: resLabel,
        },
        narration: `遇到 '${tok}'：先弹出右操作数 ${rightItem.label}，再弹出左操作数 ${leftItem.label}，计算 ${leftItem.label} ${tok} ${rightItem.label} = ${resLabel}！`,
      });

      valStack.push({ id: `val-${++uid}`, value: res, label: resLabel });
      pushEvalFrame({
        activeLine: 10,
        scanIndex: i,
        activeCalc: {
          left: leftItem.label,
          op: tok,
          right: rightItem.label,
          result: resLabel,
        },
        narration: `将中间结果 ${resLabel} 重新压入操作数栈 S。`,
      });
    }
  }

  const finalAns = valStack.length > 0 ? valStack[valStack.length - 1].label : '0';
  pushEvalFrame({
    activeLine: 13,
    scanIndex: postfix.length,
    finalResult: finalAns,
    alert: {
      type: 'success',
      title: `后缀表达式求值完成：结果 = ${finalAns}`,
      message: `中缀「${params.expression}」→ 后缀「${postfix.join(' ')}」= ${finalAns}。`,
    },
    narration: `扫描结束，弹出栈顶唯一元素 ${finalAns} 作为最终计算结果！`,
  });

  return frames;
}
