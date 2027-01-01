import { describe, expect, it } from 'vitest';
import {
  generateHashTableSnapshots,
  getHashTemplate,
  HASH_TABLE_PRESETS,
} from '../algorithms/hashTable';
import { SnapshotEngine } from '../engine';

describe('Hash Table — 线性探测 & 拉链法槽位分布与 408 ASL 精确计算', () => {
  it('matches classic 408 hand-calculation on m=10, p=7, keys=[7,8,30,11,18,9,14] (Linear Probing)', () => {
    const frames = generateHashTableSnapshots({
      mode: 'linear-probing',
      action: 'build',
      tableSize: 10,
      divisor: 7,
      keys: [7, 8, 30, 11, 18, 9, 14],
      searchKey: 14,
    });
    const engine = new SnapshotEngine(frames);
    const final = engine.getAt(engine.getTotal() - 1)!;
    const hs = final.hashTableState!;

    // Exact 408 textbook slot layout: [7, 8, 30, 9, 11, 18, 14, null, null, null]
    expect(hs.slots.map((s) => s.value)).toEqual([
      7, 8, 30, 9, 11, 18, 14, null, null, null,
    ]);

    // Exact ASL_success = (1 + 1 + 1 + 2 + 1 + 2 + 7) / 7 = 15 / 7
    expect(hs.asl.successNumerator).toBe(15);
    expect(hs.asl.successDenominator).toBe(7);
    expect(hs.asl.successValue).toBeCloseTo(15 / 7, 6);

    // Exact ASL_fail (strictly 408 denominator = p = 7): (8 + 7 + 6 + 5 + 4 + 3 + 2) / 7 = 35 / 7 = 5.0
    expect(hs.asl.failDenominator).toBe(7);
    expect(hs.asl.failNumerator).toBe(35);
    expect(hs.asl.failValue).toBeCloseTo(5.0, 6);
    expect(hs.asl.failTerms.map((t) => t.probes)).toEqual([8, 7, 6, 5, 4, 3, 2]);
  });

  it('matches classic 408 hand-calculation on m=10, p=7, keys=[7,8,30,11,18,9,14] (Chaining)', () => {
    const frames = generateHashTableSnapshots({
      mode: 'chaining',
      action: 'build',
      tableSize: 10,
      divisor: 7,
      keys: [7, 8, 30, 11, 18, 9, 14],
      searchKey: 14,
    });
    const engine = new SnapshotEngine(frames);
    const final = engine.getAt(engine.getTotal() - 1)!;
    const hs = final.hashTableState!;

    // Chains: 0:[7,14], 1:[8], 2:[30,9], 3:[], 4:[11,18], 5:[], 6:[]
    expect(hs.slots[0].chain.map((n) => n.key)).toEqual([7, 14]);
    expect(hs.slots[1].chain.map((n) => n.key)).toEqual([8]);
    expect(hs.slots[2].chain.map((n) => n.key)).toEqual([30, 9]);
    expect(hs.slots[3].chain.map((n) => n.key)).toEqual([]);
    expect(hs.slots[4].chain.map((n) => n.key)).toEqual([11, 18]);

    // ASL_success = (1+2 + 1 + 1+2 + 1+2) / 7 = 10 / 7
    expect(hs.asl.successNumerator).toBe(10);
    expect(hs.asl.successDenominator).toBe(7);
    expect(hs.asl.successValue).toBeCloseTo(10 / 7, 6);

    // ASL_fail (including null pointer check, denominator = p = 7): (3+2+3+1+3+1+1)/7 = 14/7 = 2.0
    expect(hs.asl.failDenominator).toBe(7);
    expect(hs.asl.failNumerator).toBe(14);
    expect(hs.asl.failValue).toBeCloseTo(2.0, 6);
  });

  it('supports interactive search (both hit and miss) with accurate comparison counts', () => {
    const preset = HASH_TABLE_PRESETS[0];

    // Linear probing hit (14 requires 7 comparisons from addr 0 -> slot 6)
    const lpHit = generateHashTableSnapshots({
      mode: 'linear-probing',
      action: 'search',
      tableSize: preset.tableSize,
      divisor: preset.divisor,
      keys: preset.keys,
      searchKey: 14,
    });
    const lpHitFinal = new SnapshotEngine(lpHit).getAt(lpHit.length - 1)!;
    expect(lpHitFinal.hashTableState!.searchResult).toBe('found');
    expect(lpHitFinal.hashTableState!.searchComparisons).toBe(7);

    // Linear probing miss (21 % 7 = 0 -> probes 0..7 -> 8 comparisons)
    const lpMiss = generateHashTableSnapshots({
      mode: 'linear-probing',
      action: 'search',
      tableSize: preset.tableSize,
      divisor: preset.divisor,
      keys: preset.keys,
      searchKey: 21,
    });
    const lpMissFinal = new SnapshotEngine(lpMiss).getAt(lpMiss.length - 1)!;
    expect(lpMissFinal.hashTableState!.searchResult).toBe('not-found');
    expect(lpMissFinal.hashTableState!.searchComparisons).toBe(8);

    // Chaining hit (14 is 2nd in bucket 0 -> 2 comparisons) & miss (21 -> 2 nodes + NULL = 3 comparisons)
    const chHit = generateHashTableSnapshots({
      mode: 'chaining',
      action: 'search',
      tableSize: preset.tableSize,
      divisor: preset.divisor,
      keys: preset.keys,
      searchKey: 14,
    });
    const chHitFinal = new SnapshotEngine(chHit).getAt(chHit.length - 1)!;
    expect(chHitFinal.hashTableState!.searchResult).toBe('found');
    expect(chHitFinal.hashTableState!.searchComparisons).toBe(2);

    const chMiss = generateHashTableSnapshots({
      mode: 'chaining',
      action: 'search',
      tableSize: preset.tableSize,
      divisor: preset.divisor,
      keys: preset.keys,
      searchKey: 21,
    });
    const chMissFinal = new SnapshotEngine(chMiss).getAt(chMiss.length - 1)!;
    expect(chMissFinal.hashTableState!.searchResult).toBe('not-found');
    expect(chMissFinal.hashTableState!.searchComparisons).toBe(3);
  });

  it('keeps activeLine strictly within C template bounds across all modes and actions', () => {
    const preset = HASH_TABLE_PRESETS[0];
    for (const mode of ['linear-probing', 'chaining'] as const) {
      for (const action of ['build', 'search'] as const) {
        const frames = generateHashTableSnapshots({
          mode,
          action,
          tableSize: preset.tableSize,
          divisor: preset.divisor,
          keys: preset.keys,
          searchKey: 14,
        });
        const tpl = getHashTemplate(mode, action);
        for (const frame of frames) {
          expect(frame.activeLine).toBeGreaterThanOrEqual(1);
          expect(frame.activeLine).toBeLessThanOrEqual(tpl.lines.length);
        }
      }
    }
  });
});
