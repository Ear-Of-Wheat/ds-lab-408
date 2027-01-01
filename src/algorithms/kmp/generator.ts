import type { KmpSnapshotState, SnapshotInput } from '../../engine';
import type { KmpParams } from './types';

/**
 * Pure Wangdao 408 1-indexed next[] computation.
 * Index 0 is unused (null); indices 1..m hold next[1..m].
 */
export function computeNext1Indexed(pattern: string): (number | null)[] {
  const m = pattern.length;
  const next: (number | null)[] = new Array(m + 1).fill(null);
  if (m === 0) return next;

  next[1] = 0;
  let i = 1;
  let j = 0;
  while (i < m) {
    if (j === 0 || pattern[i - 1] === pattern[j - 1]) {
      i += 1;
      j += 1;
      next[i] = j;
    } else {
      j = next[j]!;
    }
  }
  return next;
}

/**
 * Pure Wangdao 408 1-indexed nextval[] computation.
 */
export function computeNextVal1Indexed(
  pattern: string,
  nextArr?: (number | null)[],
): { nextval: (number | null)[]; optimizedIndices: number[] } {
  const next = nextArr ?? computeNext1Indexed(pattern);
  const m = pattern.length;
  const nextval: (number | null)[] = new Array(m + 1).fill(null);
  const optimizedIndices: number[] = [];
  if (m === 0) return { nextval, optimizedIndices };

  nextval[1] = 0;
  for (let j = 2; j <= m; j++) {
    const nj = next[j]!;
    if (nj > 0 && pattern[j - 1] === pattern[nj - 1]) {
      nextval[j] = nextval[nj];
      optimizedIndices.push(j);
    } else {
      nextval[j] = nj;
    }
  }
  return { nextval, optimizedIndices };
}

/** Silent comparison counter for side-by-side next vs nextval efficiency metric */
export function runKmpSilent(
  text: string,
  pattern: string,
  useNextVal: boolean,
): { matchPos1Based: number; comparisons: number } {
  if (!pattern || !text) return { matchPos1Based: 0, comparisons: 0 };
  const next = computeNext1Indexed(pattern);
  const table = useNextVal ? computeNextVal1Indexed(pattern, next).nextval : next;
  let i = 1;
  let j = 1;
  let comparisons = 0;
  while (i <= text.length && j <= pattern.length) {
    if (j === 0) {
      i += 1;
      j += 1;
    } else {
      comparisons += 1;
      if (text[i - 1] === pattern[j - 1]) {
        i += 1;
        j += 1;
      } else {
        j = table[j]!;
      }
    }
  }
  return {
    matchPos1Based: j > pattern.length ? i - pattern.length : 0,
    comparisons,
  };
}

export function generateKmpSnapshots(params: KmpParams): SnapshotInput[] {
  const text = params.text.trim();
  const pattern = params.pattern.trim();
  const frames: SnapshotInput[] = [];
  const metrics = { pointerHops: 0, comparisons: 0, allocCount: 0, freeCount: 0 };

  if (!pattern) {
    frames.push({
      structureType: 'kmp',
      nodes: [],
      pointers: [],
      brokenEdges: [],
      activeLine: 1,
      variables: { 模式串T: '空' },
      narration: '模式串 T 不能为空，请输入模式串或点击 408 经典考题预设。',
      metrics: { ...metrics },
      alert: {
        type: 'warning',
        title: '请输入模式串 T',
        message: 'KMP 需要非空模式串 T 以推导 1-indexed next[] 与 nextval[]。',
      },
      kmpState: {
        phase: params.phase,
        useNextVal: params.useNextVal,
        text,
        pattern,
        next: [null],
        nextval: [null],
        optimizedIndices: [],
        i: 1,
        j: 1,
        patternShift: 0,
        compareResult: 'none',
        matchedStartIndices: [],
      },
    });
    return frames;
  }

  const m = pattern.length;
  const n = text.length;

  // =========================================================================
  // PHASE A: next[] & nextval[] 1-indexed Derivation
  // =========================================================================
  if (params.phase === 'next') {
    const next: (number | null)[] = new Array(m + 1).fill(null);
    const nextval: (number | null)[] = new Array(m + 1).fill(null);
    const optimizedIndices: number[] = [];

    const pushNextFrame = (opts: {
      activeLine: number;
      i: number;
      j: number;
      compareResult: KmpSnapshotState['compareResult'];
      narration: string;
      activeNextIndex?: number;
      jumpArc?: KmpSnapshotState['jumpArc'];
      alert?: SnapshotInput['alert'];
    }) => {
      frames.push({
        structureType: 'kmp',
        nodes: [],
        pointers: [],
        brokenEdges: [],
        activeLine: opts.activeLine,
        variables: {
          i: String(opts.i),
          j: String(opts.j),
          'T[i]': opts.i >= 1 && opts.i <= m ? `'${pattern[opts.i - 1]}'` : '-',
          'T[j]': opts.j >= 1 && opts.j <= m ? `'${pattern[opts.j - 1]}'` : '0(通配)',
        },
        narration: opts.narration,
        metrics: { ...metrics },
        alert: opts.alert,
        kmpState: {
          phase: 'next',
          useNextVal: params.useNextVal,
          text,
          pattern,
          next: [...next],
          nextval: [...nextval],
          optimizedIndices: [...optimizedIndices],
          i: opts.i,
          j: opts.j,
          patternShift: 0,
          compareResult: opts.compareResult,
          jumpArc: opts.jumpArc,
          matchedStartIndices: [],
          activeNextIndex: opts.activeNextIndex,
        },
      });
    };

    next[1] = 0;
    let i = 1;
    let j = 0;

    pushNextFrame({
      activeLine: params.useNextVal ? 2 : 3,
      i,
      j,
      compareResult: 'none',
      activeNextIndex: 1,
      narration: `王道 408 1-indexed 约定：初始化 i = 1, j = 0，直接令 next[1] = 0。`,
    });

    while (i < m) {
      if (j === 0) {
        i += 1;
        j += 1;
        next[i] = j;
        metrics.pointerHops += 1;
        pushNextFrame({
          activeLine: params.useNextVal ? 5 : 7,
          i,
          j,
          compareResult: 'match',
          activeNextIndex: i,
          narration: `j == 0，双指针自增至 i = ${i}, j = ${j}，得出 next[${i}] = ${j}。`,
        });
      } else {
        metrics.comparisons += 1;
        if (pattern[i - 1] === pattern[j - 1]) {
          const matchedCh = pattern[i - 1];
          i += 1;
          j += 1;
          next[i] = j;
          metrics.pointerHops += 1;
          pushNextFrame({
            activeLine: params.useNextVal ? 5 : 7,
            i,
            j,
            compareResult: 'match',
            activeNextIndex: i,
            narration: `前后缀字符相等 T[${i - 1}] == T[${j - 1}] == '${matchedCh}' → 递推得出 next[${i}] = ${j}。`,
          });
        } else {
          const oldJ = j;
          const fallbackJ = next[j]!;
          j = fallbackJ;
          metrics.pointerHops += 1;
          pushNextFrame({
            activeLine: params.useNextVal ? 6 : 9,
            i,
            j,
            compareResult: 'mismatch',
            jumpArc: { fromJ: oldJ, toJ: fallbackJ, label: `j = next[${oldJ}] = ${fallbackJ}` },
            narration: `T[${i}]('${pattern[i - 1]}') != T[${oldJ}]('${pattern[oldJ - 1]}')，j 按 next[${oldJ}] 回退至 ${fallbackJ}。`,
          });
        }
      }
    }

    if (params.useNextVal) {
      nextval[1] = 0;
      pushNextFrame({
        activeLine: 10,
        i: 1,
        j: 1,
        compareResult: 'none',
        activeNextIndex: 1,
        narration: 'next[] 推导完成！开始由 next[] 一趟优化生成 nextval[]：先令 nextval[1] = 0。',
      });

      for (let k = 2; k <= m; k++) {
        const nk = next[k]!;
        metrics.comparisons += 1;
        if (nk > 0 && pattern[k - 1] === pattern[nk - 1]) {
          nextval[k] = nextval[nk];
          optimizedIndices.push(k);
          pushNextFrame({
            activeLine: 13,
            i: k,
            j: nk,
            compareResult: 'match',
            activeNextIndex: k,
            narration: `⚡ 触发优化！T[${k}] == T[next[${k}]] == T[${nk}] == '${pattern[k - 1]}'，故 nextval[${k}] = nextval[${nk}] = ${nextval[k]}！`,
          });
        } else {
          nextval[k] = nk;
          pushNextFrame({
            activeLine: 14,
            i: k,
            j: nk,
            compareResult: 'mismatch',
            activeNextIndex: k,
            narration: `T[${k}]('${pattern[k - 1]}') != T[${nk}]('${pattern[nk - 1]}')，无需优化，nextval[${k}] = next[${k}] = ${nk}。`,
          });
        }
      }
    }

    const nextStr = next.slice(1).join(', ');
    const nextvalStr = nextval.slice(1).join(', ');

    pushNextFrame({
      activeLine: params.useNextVal ? 16 : 12,
      i: m,
      j: 0,
      compareResult: 'none',
      alert: {
        type: 'success',
        title: params.useNextVal ? 'next[] 与 nextval[] 推导完成' : 'next[] 数组推导完成',
        message: params.useNextVal
          ? `next = [${nextStr}] ｜ nextval = [${nextvalStr}]（共优化 ${optimizedIndices.length} 处）`
          : `1-indexed next[1..${m}] = [${nextStr}]（可开启 nextval 对比或切换至「主串匹配」）`,
      },
      narration: params.useNextVal
        ? `推导完成！共发现 ${optimizedIndices.length} 处 T[j] == T[next[j]] 冗余回退已被 nextval 优化。`
        : `next[1..${m}] = [${nextStr}] 推导完成！`,
    });

    return frames;
  }

  // =========================================================================
  // PHASE B: Main String S vs Pattern T Matching (i never backtracks!)
  // =========================================================================
  const next = computeNext1Indexed(pattern);
  const { nextval, optimizedIndices } = computeNextVal1Indexed(pattern, next);
  const table = params.useNextVal ? nextval : next;
  const tableName = params.useNextVal ? 'nextval' : 'next';
  const altRun = runKmpSilent(text, pattern, !params.useNextVal);

  let i = 1;
  let j = 1;
  const matchedStartIndices: number[] = [];

  const pushMatchFrame = (opts: {
    activeLine: number;
    i: number;
    j: number;
    compareResult: KmpSnapshotState['compareResult'];
    narration: string;
    jumpArc?: KmpSnapshotState['jumpArc'];
    alert?: SnapshotInput['alert'];
  }) => {
    const shift = Math.max(0, opts.i - opts.j);
    frames.push({
      structureType: 'kmp',
      nodes: [],
      pointers: [],
      brokenEdges: [],
      activeLine: opts.activeLine,
      variables: {
        i: String(opts.i),
        j: String(opts.j),
        'S[i]': opts.i >= 1 && opts.i <= n ? `'${text[opts.i - 1]}'` : 'END',
        'T[j]': opts.j >= 1 && opts.j <= m ? `'${pattern[opts.j - 1]}'` : opts.j === 0 ? '0' : 'DONE',
      },
      narration: opts.narration,
      metrics: { ...metrics },
      alert: opts.alert,
      kmpState: {
        phase: 'match',
        useNextVal: params.useNextVal,
        text,
        pattern,
        next,
        nextval,
        optimizedIndices,
        i: opts.i,
        j: opts.j,
        patternShift: shift,
        compareResult: opts.compareResult,
        jumpArc: opts.jumpArc,
        matchedStartIndices: [...matchedStartIndices],
        alternativeComparisons: altRun.comparisons,
      },
    });
  };

  pushMatchFrame({
    activeLine: 2,
    i,
    j,
    compareResult: 'none',
    narration: `初始化 i = 1, j = 1（使用 ${tableName}[]），开始 KMP 匹配（主串指针 i 全程不回溯）。`,
  });

  while (i <= n && j <= m) {
    if (j === 0) {
      i += 1;
      j += 1;
      metrics.pointerHops += 1;
      pushMatchFrame({
        activeLine: 5,
        i,
        j,
        compareResult: 'none',
        narration: `j == 0，模式串向右整体滑动一格对齐新位置：++i (${i}), ++j (${j})。`,
      });
    } else {
      metrics.comparisons += 1;
      const sCh = text[i - 1];
      const tCh = pattern[j - 1];
      if (sCh === tCh) {
        pushMatchFrame({
          activeLine: 4,
          i,
          j,
          compareResult: 'match',
          narration: `字符匹配成功！S[${i}] == T[${j}] == '${sCh}'，继续推进双指针。`,
        });
        i += 1;
        j += 1;
        metrics.pointerHops += 1;
      } else {
        const oldJ = j;
        const newJ = table[j]!;
        pushMatchFrame({
          activeLine: 7,
          i,
          j: oldJ,
          compareResult: 'mismatch',
          jumpArc: {
            fromJ: oldJ,
            toJ: newJ,
            label: `${tableName}[${oldJ}] = ${newJ}`,
          },
          narration: `失配！S[${i}]('${sCh}') != T[${oldJ}]('${tCh}') → 主串 i = ${i} 不动，j 跳回 ${tableName}[${oldJ}] = ${newJ}！`,
        });
        j = newJ;
        metrics.pointerHops += 1;
      }
    }
  }

  if (j > m) {
    const startPos = i - m; // 1-indexed
    matchedStartIndices.push(startPos);
    const diff = altRun.comparisons - metrics.comparisons;
    const compareSummary = params.useNextVal
      ? diff > 0
        ? `（nextval 比普通 next 节省了 ${diff} 次字符比较！）`
        : '（本例与普通 next 比较次数持平）'
      : diff < 0
        ? `（切换为 nextval 可节省 ${-diff} 次比较！）`
        : '';

    pushMatchFrame({
      activeLine: 10,
      i: startPos + m - 1,
      j: m,
      compareResult: 'match',
      alert: {
        type: 'success',
        title: `匹配成功！起始位序 = ${startPos}（1-indexed）`,
        message: `共执行 ${metrics.comparisons} 次字符比较，另一模式（${params.useNextVal ? 'next' : 'nextval'}）需 ${altRun.comparisons} 次${compareSummary}`,
      },
      narration: `j > T.length，匹配成功！返回 1-indexed 起始下标 ${startPos}，累计比较 ${metrics.comparisons} 次。`,
    });
  } else {
    pushMatchFrame({
      activeLine: 11,
      i: n,
      j,
      compareResult: 'mismatch',
      alert: {
        type: 'error',
        title: '匹配失败（返回 0）',
        message: `主串扫描完毕未找到模式串 T，累计比较 ${metrics.comparisons} 次（${params.useNextVal ? 'next' : 'nextval'} 需 ${altRun.comparisons} 次）。`,
      },
      narration: `i 超出主串长度，未匹配到模式串，返回 0。`,
    });
  }

  return frames;
}
