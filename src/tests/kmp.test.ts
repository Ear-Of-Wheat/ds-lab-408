import { describe, expect, it } from 'vitest';
import {
  computeNext1Indexed,
  computeNextVal1Indexed,
  generateKmpSnapshots,
  getKmpTemplate,
  KMP_PRESETS,
  runKmpSilent,
} from '../algorithms/kmp';
import { SnapshotEngine } from '../engine';

describe('KMP — 1-indexed next[] & nextval[] 精确验证', () => {
  it('computes exact Wangdao 408 1-indexed next[] and nextval[] for "ababaaababaa"', () => {
    const pattern = 'ababaaababaa';
    const next = computeNext1Indexed(pattern);
    const { nextval, optimizedIndices } = computeNextVal1Indexed(pattern, next);

    expect(next.slice(1)).toEqual([0, 1, 1, 2, 3, 4, 2, 2, 3, 4, 5, 6]);
    expect(nextval.slice(1)).toEqual([0, 1, 0, 1, 0, 4, 2, 1, 0, 1, 0, 4]);
    expect(optimizedIndices).toEqual([3, 4, 5, 8, 9, 10, 11, 12]);
  });

  it('computes exact Wangdao 408 1-indexed next[] and nextval[] for "aaaab"', () => {
    const pattern = 'aaaab';
    const next = computeNext1Indexed(pattern);
    const { nextval, optimizedIndices } = computeNextVal1Indexed(pattern, next);

    expect(next.slice(1)).toEqual([0, 1, 2, 3, 4]);
    expect(nextval.slice(1)).toEqual([0, 0, 0, 0, 4]);
    expect(optimizedIndices).toEqual([2, 3, 4]);
  });
});

describe('KMP — 主串匹配正确性与 nextval 效率优势', () => {
  it.each(KMP_PRESETS)(
    'matches preset "$label" at exact 1-indexed position with nextval comparisons <= next',
    (preset) => {
      const expected0 = preset.text.indexOf(preset.pattern);
      const expected1 = expected0 >= 0 ? expected0 + 1 : 0;

      const stdRun = runKmpSilent(preset.text, preset.pattern, false);
      const optRun = runKmpSilent(preset.text, preset.pattern, true);

      expect(stdRun.matchPos1Based).toBe(expected1);
      expect(optRun.matchPos1Based).toBe(expected1);
      expect(optRun.comparisons).toBeLessThanOrEqual(stdRun.comparisons);

      // Verify SnapshotEngine phase B match snapshots match silent count
      const frames = generateKmpSnapshots({
        phase: 'match',
        text: preset.text,
        pattern: preset.pattern,
        useNextVal: true,
      });
      const engine = new SnapshotEngine(frames);
      const final = engine.getAt(engine.getTotal() - 1)!;
      expect(final.kmpState!.matchedStartIndices).toEqual(expected1 > 0 ? [expected1] : []);
      expect(final.metrics.comparisons).toBe(optRun.comparisons);
    },
  );

  it('strictly reduces comparisons on "aaabaaaabaaab" / "aaaab" when using nextval', () => {
    const stdRun = runKmpSilent('aaabaaaabaaab', 'aaaab', false);
    const optRun = runKmpSilent('aaabaaaabaaab', 'aaaab', true);
    expect(optRun.matchPos1Based).toBe(5);
    expect(optRun.comparisons).toBeLessThan(stdRun.comparisons);
  });

  it('handles mismatch (no occurrence) cleanly and keeps activeLine in template bounds', () => {
    for (const phase of ['next', 'match'] as const) {
      for (const useNextVal of [false, true]) {
        const frames = generateKmpSnapshots({
          phase,
          text: 'abacabadabac',
          pattern: 'zzzz',
          useNextVal,
        });
        const tpl = getKmpTemplate(phase, useNextVal);
        const engine = new SnapshotEngine(frames);
        for (const frame of engine.getAll()) {
          expect(frame.activeLine).toBeGreaterThanOrEqual(1);
          expect(frame.activeLine).toBeLessThanOrEqual(tpl.lines.length);
        }
        if (phase === 'match') {
          const final = engine.getAt(engine.getTotal() - 1)!;
          expect(final.kmpState!.matchedStartIndices).toEqual([]);
          expect(final.alert?.type).toBe('error');
        }
      }
    }
  });
});
