import { describe, expect, it } from 'vitest';
import {
  convertInfixToPostfix,
  evaluatePostfix,
  generateStackExprSnapshots,
  getStackExprTemplate,
  tokenizeInfixExpression,
} from '../algorithms/stackExpr';
import { SnapshotEngine } from '../engine';

describe('Stack & Expression — 中缀转后缀与后缀求值', () => {
  it('converts classic 408 symbolic infix "A+B*(C-D)-E/F" to exact postfix', () => {
    const tok = tokenizeInfixExpression('A+B*(C-D)-E/F');
    expect(tok.error).toBeNull();
    expect(tok.isNumeric).toBe(false);
    expect(convertInfixToPostfix(tok.tokens)).toEqual([
      'A',
      'B',
      'C',
      'D',
      '-',
      '*',
      '+',
      'E',
      'F',
      '/',
      '-',
    ]);

    const frames = generateStackExprSnapshots({
      mode: 'infix-to-postfix',
      expression: 'A+B*(C-D)-E/F',
    });
    const engine = new SnapshotEngine(frames);
    const final = engine.getAt(engine.getTotal() - 1)!;
    expect(final.stackExprState!.outputTokens.join(' ')).toBe('A B C D - * + E F / -');
    expect(final.stackExprState!.stack.length).toBe(0);
  });

  it('converts and evaluates numeric expressions with nested parentheses & precedence accurately', () => {
    const cases = [
      { expr: '3+4*(2-1)-6/2', postfix: '3 4 2 1 - * + 6 2 / -', expected: 4 },
      { expr: '((8+4)/3-1)*2', postfix: '8 4 + 3 / 1 - 2 *', expected: 6 },
      { expr: '((15/(7-(1+1)))*3)-(2+(1+1))', postfix: '15 7 1 1 + - / 3 * 2 1 1 + + -', expected: 5 },
    ];

    for (const c of cases) {
      const tok = tokenizeInfixExpression(c.expr);
      expect(tok.error).toBeNull();
      expect(tok.isNumeric).toBe(true);

      const postfix = convertInfixToPostfix(tok.tokens);
      expect(postfix.join(' ')).toBe(c.postfix);

      const evalRes = evaluatePostfix(postfix);
      expect(evalRes.error).toBeNull();
      expect(evalRes.result).toBe(c.expected);

      // Verify full snapshot playback reaches exact numeric finalResult
      const frames = generateStackExprSnapshots({
        mode: 'eval-postfix',
        expression: c.expr,
      });
      const tpl = getStackExprTemplate('eval-postfix');
      const engine = new SnapshotEngine(frames);
      const final = engine.getAt(engine.getTotal() - 1)!;
      expect(final.stackExprState!.finalResult).toBe(String(c.expected));
      for (const frame of engine.getAll()) {
        expect(frame.activeLine).toBeGreaterThanOrEqual(1);
        expect(frame.activeLine).toBeLessThanOrEqual(tpl.lines.length);
      }
    }
  });

  it('rejects mismatched parentheses and invalid operator syntax cleanly', () => {
    expect(tokenizeInfixExpression('(A+B').error).toBeTruthy();
    expect(tokenizeInfixExpression('A+B)').error).toBeTruthy();
    expect(tokenizeInfixExpression('A+*B').error).toBeTruthy();
    expect(tokenizeInfixExpression('').error).toBeTruthy();
  });
});
