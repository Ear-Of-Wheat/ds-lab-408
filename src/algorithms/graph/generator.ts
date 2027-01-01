import type {
  GraphEdgeSnapshot,
  GraphSnapshotState,
  GraphTableEntry,
  GraphVertexSnapshot,
  SnapshotInput,
  SnapshotQuiz,
} from '../../engine';
import { getGraphPreset, type GraphParams } from './types';

function fmtDist(val: number | null): string {
  return val === null ? '∞' : String(val);
}

export function generateGraphSnapshots(params: GraphParams): SnapshotInput[] {
  const preset = getGraphPreset(params.presetId);
  const vertices = preset.vertices;
  const directed = params.algorithm === 'dijkstra';
  const rawEdges = directed ? preset.directedEdges : preset.undirectedEdges;
  const startId = vertices.some((v) => v.id === params.startId)
    ? params.startId
    : vertices[0].id;

  const frames: SnapshotInput[] = [];
  const metrics = { pointerHops: 0, comparisons: 0, allocCount: 0, freeCount: 0 };

  // Build adjacency helper
  const getEdge = (u: string, v: string) =>
    rawEdges.find(
      (e) =>
        (e.from === u && e.to === v) ||
        (!directed && e.from === v && e.to === u),
    );

  const settled = new Map<string, boolean>(vertices.map((v) => [v.id, false]));
  const distOrCost = new Map<string, number | null>(vertices.map((v) => [v.id, null]));
  const parentOrPath = new Map<string, string | null>(vertices.map((v) => [v.id, null]));
  const mstEdgeIds = new Set<string>();
  let mstTotalWeight = 0;
  let quizSeq = 0;

  const pushFrame = (opts: {
    activeLine: number;
    round: number;
    currentVertexId?: string | null;
    checkingEdgeId?: string | null;
    relaxedEdgeIds?: ReadonlySet<string>;
    updatedMeta?: Map<
      string,
      { prevDist: number | null; prevParent: string | null }
    >;
    narration: string;
    quiz?: SnapshotQuiz;
    alert?: SnapshotInput['alert'];
  }) => {
    const vSnaps: GraphVertexSnapshot[] = vertices.map((v) => {
      let status: GraphVertexSnapshot['status'] = 'unvisited';
      if (opts.currentVertexId === v.id) {
        status = 'current';
      } else if (settled.get(v.id)) {
        status = 'settled';
      } else if (distOrCost.get(v.id) !== null) {
        status = 'candidate';
      }
      return { ...v, status };
    });

    const eSnaps: GraphEdgeSnapshot[] = rawEdges.map((e) => {
      let status: GraphEdgeSnapshot['status'] = 'normal';
      if (opts.checkingEdgeId === e.id) {
        status = 'checking';
      } else if (opts.relaxedEdgeIds?.has(e.id)) {
        status = 'relaxed';
      } else if (mstEdgeIds.has(e.id)) {
        status = 'tree';
      }
      return { ...e, status };
    });

    const table: GraphTableEntry[] = vertices.map((v) => {
      const upd = opts.updatedMeta?.get(v.id);
      return {
        vertexId: v.id,
        label: v.label,
        settled: Boolean(settled.get(v.id)),
        distOrCost: distOrCost.get(v.id) ?? null,
        prevDistOrCost: upd ? upd.prevDist : undefined,
        parentOrPath: parentOrPath.get(v.id) ?? null,
        prevParentOrPath: upd ? upd.prevParent : undefined,
        isCurrent: opts.currentVertexId === v.id,
        justUpdated: Boolean(upd),
      };
    });

    const state: GraphSnapshotState = {
      algorithm: params.algorithm,
      directed,
      startId,
      vertices: vSnaps,
      edges: eSnaps,
      table,
      mstTotalWeight: params.algorithm === 'prim' ? mstTotalWeight : undefined,
      mstEdgeCount: params.algorithm === 'prim' ? mstEdgeIds.size : undefined,
      round: opts.round,
    };

    const settledCount = Array.from(settled.values()).filter(Boolean).length;

    frames.push({
      structureType: 'graph',
      nodes: [],
      pointers: [],
      brokenEdges: [],
      activeLine: opts.activeLine,
      variables: {
        算法: params.algorithm === 'dijkstra' ? 'Dijkstra' : 'Prim',
        起点v0: startId,
        当前u: opts.currentVertexId ?? '-',
        已确定: `${settledCount}/${vertices.length}`,
        ...(params.algorithm === 'prim' ? { MST总权: String(mstTotalWeight) } : {}),
      },
      narration: opts.narration,
      metrics: { ...metrics },
      quiz: opts.quiz,
      alert: opts.alert,
      graphState: state,
    });
  };

  // Initialization
  settled.set(startId, true);
  distOrCost.set(startId, 0);
  parentOrPath.set(startId, null);

  for (const v of vertices) {
    if (v.id === startId) continue;
    const edge = getEdge(startId, v.id);
    if (edge) {
      distOrCost.set(v.id, edge.weight);
      parentOrPath.set(v.id, startId);
    } else {
      distOrCost.set(v.id, null);
      parentOrPath.set(v.id, null);
    }
  }

  pushFrame({
    activeLine: 6,
    round: 0,
    currentVertexId: startId,
    narration:
      params.algorithm === 'dijkstra'
        ? `初始化：源点 ${startId} 加入 final[]，dist[${startId}]=0，其余邻接顶点按直接边权填表，无边记 ∞。`
        : `初始化：起点 ${startId} 加入 MST（isJoin[${startId}]=true），lowCost[] 填入与 ${startId} 相连的直接边权。`,
  });

  // Main greedy loop: up to n - 1 rounds
  for (let round = 1; round < vertices.length; round++) {
    // Gather unsettled reachable candidates
    const candidates = vertices
      .filter((v) => !settled.get(v.id) && distOrCost.get(v.id) !== null)
      .sort((a, b) => {
        const da = distOrCost.get(a.id)!;
        const db = distOrCost.get(b.id)!;
        if (da !== db) return da - db;
        return a.id.localeCompare(b.id);
      });

    if (candidates.length === 0) {
      const unreachableList = vertices
        .filter((v) => !settled.get(v.id))
        .map((v) => v.label);
      pushFrame({
        activeLine: 9,
        round,
        narration: `剩余未确定顶点（${unreachableList.join(', ')}）的 ${params.algorithm === 'dijkstra' ? 'dist' : 'lowCost'} 均为 ∞（不可达），算法提前终止！`,
      });
      break;
    }

    const best = candidates[0];
    const bestVal = distOrCost.get(best.id)!;
    metrics.comparisons += candidates.length;

    // 408 Self-Quiz Checkpoint before selecting the next greedy vertex (when >= 2 unsettled vertices exist)
    const unsettledAll = vertices.filter((v) => !settled.get(v.id));
    let quiz: SnapshotQuiz | undefined;
    if (unsettledAll.length >= 2) {
      const options = unsettledAll.slice(0, 4).map((v) => v.label);
      if (!options.includes(best.label)) {
        options[options.length - 1] = best.label;
      }
      const metricName = params.algorithm === 'dijkstra' ? 'dist' : 'lowCost';
      const setName = params.algorithm === 'dijkstra' ? 'final[]' : 'isJoin[]';
      quiz = {
        id: `graph-quiz-${params.algorithm}-${++quizSeq}-${best.id}`,
        kind: 'graph-next-vertex',
        prompt: `第 ${round} 轮：根据当前状态表，下一个加入 ${setName} 的顶点是哪一个？`,
        options: options.sort(),
        correctAnswer: best.label,
        explanation: `答案是 ${best.label}！在所有未加入 ${setName} 的顶点中，${best.label} 的 ${metricName} = ${bestVal} 为当前最小值。`,
      };

      pushFrame({
        activeLine: 8,
        round,
        quiz,
        narration: `第 ${round} 轮选点前自测：扫描所有未确定顶点，找出 ${metricName}[] 最小者！`,
      });
    }

    // Settle best vertex u
    settled.set(best.id, true);
    metrics.pointerHops += 1;
    const parentId = parentOrPath.get(best.id);
    if (parentId) {
      const treeEdge = getEdge(parentId, best.id);
      if (treeEdge) {
        mstEdgeIds.add(treeEdge.id);
        if (params.algorithm === 'prim') {
          mstTotalWeight += treeEdge.weight;
        }
      }
    }

    pushFrame({
      activeLine: 10,
      round,
      currentVertexId: best.id,
      narration:
        params.algorithm === 'dijkstra'
          ? `第 ${round} 轮：选中最小 dist 顶点 ${best.label}（dist=${bestVal}），标记 final[${best.label}]=true！`
          : `第 ${round} 轮：选中最小代价顶点 ${best.label}（边 ${parentId}-${best.label} 权 ${bestVal}），加入 MST，当前总权 = ${mstTotalWeight}！`,
    });

    // Relaxation / lowCost update across neighbors of u
    const relaxedEdges = new Set<string>();
    const updatedMeta = new Map<
      string,
      { prevDist: number | null; prevParent: string | null }
    >();

    for (const v of vertices) {
      if (settled.get(v.id)) continue;
      const edge = getEdge(best.id, v.id);
      if (!edge) continue;

      metrics.comparisons += 1;
      const oldVal = distOrCost.get(v.id) ?? null;
      const candidateVal =
        params.algorithm === 'dijkstra' ? bestVal + edge.weight : edge.weight;

      if (oldVal === null || candidateVal < oldVal) {
        const oldParent = parentOrPath.get(v.id) ?? null;
        updatedMeta.set(v.id, { prevDist: oldVal, prevParent: oldParent });
        distOrCost.set(v.id, candidateVal);
        parentOrPath.set(v.id, best.id);
        relaxedEdges.add(edge.id);
        metrics.pointerHops += 1;

        pushFrame({
          activeLine: 13,
          round,
          currentVertexId: best.id,
          checkingEdgeId: edge.id,
          relaxedEdgeIds: new Set(relaxedEdges),
          updatedMeta: new Map(updatedMeta),
          narration:
            params.algorithm === 'dijkstra'
              ? `松弛成功！经 ${best.label}→${v.label} 路径更短：dist[${v.label}] 由 ${fmtDist(oldVal)} → ${candidateVal}，path[${v.label}] = ${best.label}！`
              : `更新代价！边 (${best.label}, ${v.label}) 权值 ${candidateVal} < 原 ${fmtDist(oldVal)}，lowCost[${v.label}] 更新为 ${candidateVal}！`,
        });
      }
    }
  }

  // Final completion frame
  if (params.algorithm === 'dijkstra') {
    const summary = vertices
      .map((v) => `${v.label}:${fmtDist(distOrCost.get(v.id) ?? null)}`)
      .join('  ');
    pushFrame({
      activeLine: 17,
      round: vertices.length - 1,
      alert: {
        type: 'success',
        title: `Dijkstra 最短路径计算完成（源点 ${startId}）`,
        message: `最终 dist[]：${summary}`,
      },
      narration: `Dijkstra 算法结束！所有从 ${startId} 出发的最短路径已定稿。`,
    });
  } else {
    pushFrame({
      activeLine: 17,
      round: vertices.length - 1,
      alert: {
        type: 'success',
        title: `Prim 最小生成树构建完成（总权值 = ${mstTotalWeight}）`,
        message: `共选出 ${mstEdgeIds.size} 条树边（n - 1 = ${vertices.length - 1}），所有顶点已连通且总代价最小。`,
      },
      narration: `Prim 算法结束！最小生成树共 ${mstEdgeIds.size} 条边，总权值 = ${mstTotalWeight}。`,
    });
  }

  return frames;
}
