import { describe, expect, it } from 'vitest';
import {
  generateGraphSnapshots,
  getGraphTemplate,
  GRAPH_PRESETS,
} from '../algorithms/graph';
import { SnapshotEngine } from '../engine';

describe('Graph — Dijkstra 最短路径 (含不可达 ∞ 边界)', () => {
  it('computes exact dist[] and path[] on classic-5 directed weighted graph', () => {
    const frames = generateGraphSnapshots({
      algorithm: 'dijkstra',
      presetId: 'classic-5',
      startId: 'V0',
    });
    const engine = new SnapshotEngine(frames);
    const final = engine.getAt(engine.getTotal() - 1)!;
    const table = final.graphState!.table;

    const distById = Object.fromEntries(table.map((r) => [r.vertexId, r.distOrCost]));
    const pathById = Object.fromEntries(table.map((r) => [r.vertexId, r.parentOrPath]));

    // V0->V4(5), V4->V3(2)=7, V4->V1(3)=8, V1->V2(1)=9
    expect(distById).toEqual({ V0: 0, V1: 8, V2: 9, V3: 7, V4: 5 });
    expect(pathById).toEqual({ V0: null, V1: 'V4', V2: 'V1', V3: 'V4', V4: 'V0' });
    expect(table.every((r) => r.settled)).toBe(true);
    expect(engine.getAll().some((f) => f.quiz?.kind === 'graph-next-vertex')).toBe(true);
  });

  it('handles unreachable vertices (dist = null / ∞, path = null / -1) cleanly', () => {
    const frames = generateGraphSnapshots({
      algorithm: 'dijkstra',
      presetId: 'unreachable-5',
      startId: 'V0',
    });
    const engine = new SnapshotEngine(frames);
    const final = engine.getAt(engine.getTotal() - 1)!;
    const table = final.graphState!.table;

    const distById = Object.fromEntries(table.map((r) => [r.vertexId, r.distOrCost]));
    const settledById = Object.fromEntries(table.map((r) => [r.vertexId, r.settled]));
    const pathById = Object.fromEntries(table.map((r) => [r.vertexId, r.parentOrPath]));

    // V0->V2(2)->V1(3)->V3(8), V4 has no incoming edge -> unreachable ∞
    expect(distById).toEqual({ V0: 0, V1: 3, V2: 2, V3: 8, V4: null });
    expect(settledById.V4).toBe(false);
    expect(pathById.V4).toBeNull();
  });
});

describe('Graph — Prim 最小生成树 (总权值与 n-1 边数校验)', () => {
  it('computes exact MST total weight = 15 and n-1 = 5 edges on Wangdao 6-vertex graph', () => {
    const frames = generateGraphSnapshots({
      algorithm: 'prim',
      presetId: 'exam-6',
      startId: 'V0',
    });
    const engine = new SnapshotEngine(frames);
    const final = engine.getAt(engine.getTotal() - 1)!;
    const gs = final.graphState!;

    expect(gs.mstTotalWeight).toBe(15);
    expect(gs.mstEdgeCount).toBe(5);
    expect(gs.table.every((r) => r.settled)).toBe(true);
    expect(gs.edges.filter((e) => e.status === 'tree').length).toBe(5);
  });

  it('produces valid n-1 edge MSTs and within-bound activeLine across all presets', () => {
    const expectedMstWeight: Record<string, number> = {
      'classic-5': 11,
      'exam-6': 15,
      'unreachable-5': 10,
    };

    for (const preset of GRAPH_PRESETS) {
      for (const algorithm of ['dijkstra', 'prim'] as const) {
        const frames = generateGraphSnapshots({
          algorithm,
          presetId: preset.id,
          startId: preset.vertices[0].id,
        });
        const tpl = getGraphTemplate(algorithm);
        const engine = new SnapshotEngine(frames);

        for (const frame of engine.getAll()) {
          expect(frame.activeLine).toBeGreaterThanOrEqual(1);
          expect(frame.activeLine).toBeLessThanOrEqual(tpl.lines.length);
        }

        if (algorithm === 'prim') {
          const final = engine.getAt(engine.getTotal() - 1)!;
          expect(final.graphState!.mstEdgeCount).toBe(preset.vertices.length - 1);
          expect(final.graphState!.mstTotalWeight).toBe(expectedMstWeight[preset.id]);
        }
      }
    }
  });
});
