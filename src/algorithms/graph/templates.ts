import type { GraphAlgorithm } from '../../engine';
import type { GraphCodeTemplate } from './types';

export const MGRAPH_STRUCT_DEFINITION = [
  'typedef struct {',
  '  VertexType Vex[MaxV];     // 顶点表',
  '  int Edge[MaxV][MaxV];     // 邻接矩阵(权值)',
  '  int vexnum, arcnum;       // 顶点数与边数',
  '} MGraph;',
] as const;

export function getGraphTemplate(algorithm: GraphAlgorithm): GraphCodeTemplate {
  if (algorithm === 'prim') {
    return {
      title: 'Prim 最小生成树（O(V²) 邻接矩阵）',
      signature: 'void Prim(MGraph G, int v0)',
      pointerVars: ['u', 'v'],
      lines: [
        'void Prim(MGraph G, int v0) {',
        '  for (int v = 0; v < n; v++) { // 初始化数组',
        '    isJoin[v] = false; lowCost[v] = G.Edge[v0][v];',
        '    parent[v] = (lowCost[v] < INF) ? v0 : -1;',
        '  }',
        '  isJoin[v0] = true; lowCost[v0] = 0; // 起点入树',
        '  for (int k = 1; k < n; k++) { // 共选 n-1 个顶点',
        '    int u = MinLowCost(!isJoin); // ① 选最小代价点',
        '    if (u == -1) break;',
        '    isJoin[u] = true;            // ② 加入 MST 集合',
        '    for (int v = 0; v < n; v++)  // ③ 更新邻接点代价',
        '      if (!isJoin[v] && G.Edge[u][v] < lowCost[v]) {',
        '        lowCost[v] = G.Edge[u][v];',
        '        parent[v] = u;',
        '      }',
        '  }',
        '}',
      ],
    };
  }

  return {
    title: 'Dijkstra 单源最短路径（O(V²) 邻接矩阵）',
    signature: 'void Dijkstra(MGraph G, int v0)',
    pointerVars: ['u', 'v'],
    lines: [
      'void Dijkstra(MGraph G, int v0) {',
      '  for (int v = 0; v < n; v++) { // 初始化三数组',
      '    final[v] = false; dist[v] = G.Edge[v0][v];',
      '    path[v] = (dist[v] < INF) ? v0 : -1;',
      '  }',
      '  final[v0] = true; dist[v0] = 0; // 源点已确定',
      '  for (int k = 1; k < n; k++) { // 循环 n-1 轮',
      '    int u = MinDist(!final);    // ① 选最小 dist 顶点',
      '    if (u == -1) break;         // 剩余点均不可达 ∞',
      '    final[u] = true;            // ② 确定最短路径',
      '    for (int v = 0; v < n; v++) // ③ 松弛邻接边 (u,v)',
      '      if (!final[v] && dist[u] + G.Edge[u][v] < dist[v]) {',
      '        dist[v] = dist[u] + G.Edge[u][v];',
      '        path[v] = u;',
      '      }',
      '  }',
      '}',
    ],
  };
}
