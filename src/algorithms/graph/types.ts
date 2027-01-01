import type { GraphAlgorithm } from '../../engine';
import type { CodeTemplate } from '../linkedList/types';

export interface GraphVertexDef {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface GraphEdgeDef {
  id: string;
  from: string;
  to: string;
  weight: number;
}

export interface GraphPreset {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  vertices: readonly GraphVertexDef[];
  directedEdges: readonly GraphEdgeDef[];
  undirectedEdges: readonly GraphEdgeDef[];
}

export interface GraphParams {
  algorithm: GraphAlgorithm;
  presetId: string;
  startId: string;
}

export const GRAPH_PRESETS: readonly GraphPreset[] = [
  {
    id: 'classic-5',
    label: '王道 5 顶点经典网',
    shortLabel: '5顶点经典',
    description: '多轮松弛更新清晰可见，408 高频手算例题',
    vertices: [
      { id: 'V0', label: 'V0', x: 110, y: 210 },
      { id: 'V1', label: 'V1', x: 270, y: 90 },
      { id: 'V2', label: 'V2', x: 470, y: 90 },
      { id: 'V3', label: 'V3', x: 470, y: 315 },
      { id: 'V4', label: 'V4', x: 270, y: 315 },
    ],
    directedEdges: [
      { id: 'd01', from: 'V0', to: 'V1', weight: 10 },
      { id: 'd04', from: 'V0', to: 'V4', weight: 5 },
      { id: 'd12', from: 'V1', to: 'V2', weight: 1 },
      { id: 'd14', from: 'V1', to: 'V4', weight: 2 },
      { id: 'd23', from: 'V2', to: 'V3', weight: 4 },
      { id: 'd32', from: 'V3', to: 'V2', weight: 6 },
      { id: 'd41', from: 'V4', to: 'V1', weight: 3 },
      { id: 'd42', from: 'V4', to: 'V2', weight: 9 },
      { id: 'd43', from: 'V4', to: 'V3', weight: 2 },
    ],
    undirectedEdges: [
      { id: 'u01', from: 'V0', to: 'V1', weight: 6 },
      { id: 'u02', from: 'V0', to: 'V2', weight: 1 },
      { id: 'u04', from: 'V0', to: 'V4', weight: 5 },
      { id: 'u12', from: 'V1', to: 'V2', weight: 5 },
      { id: 'u14', from: 'V1', to: 'V4', weight: 3 },
      { id: 'u23', from: 'V2', to: 'V3', weight: 5 },
      { id: 'u24', from: 'V2', to: 'V4', weight: 6 },
      { id: 'u34', from: 'V3', to: 'V4', weight: 2 },
    ],
  },
  {
    id: 'exam-6',
    label: '王道 6 顶点考题网',
    shortLabel: '6顶点真题',
    description: '教材经典 6 顶点最小生成树（MST 总权值 = 15）与最短路',
    vertices: [
      { id: 'V0', label: 'V0', x: 100, y: 205 },
      { id: 'V1', label: 'V1', x: 245, y: 80 },
      { id: 'V2', label: 'V2', x: 270, y: 205 },
      { id: 'V3', label: 'V3', x: 245, y: 330 },
      { id: 'V4', label: 'V4', x: 455, y: 95 },
      { id: 'V5', label: 'V5', x: 455, y: 315 },
    ],
    directedEdges: [
      { id: 'e01', from: 'V0', to: 'V1', weight: 2 },
      { id: 'e02', from: 'V0', to: 'V2', weight: 5 },
      { id: 'e12', from: 'V1', to: 'V2', weight: 1 },
      { id: 'e14', from: 'V1', to: 'V4', weight: 6 },
      { id: 'e23', from: 'V2', to: 'V3', weight: 2 },
      { id: 'e24', from: 'V2', to: 'V4', weight: 4 },
      { id: 'e35', from: 'V3', to: 'V5', weight: 3 },
      { id: 'e45', from: 'V4', to: 'V5', weight: 2 },
    ],
    undirectedEdges: [
      { id: 'p01', from: 'V0', to: 'V1', weight: 6 },
      { id: 'p02', from: 'V0', to: 'V2', weight: 1 },
      { id: 'p03', from: 'V0', to: 'V3', weight: 5 },
      { id: 'p12', from: 'V1', to: 'V2', weight: 5 },
      { id: 'p14', from: 'V1', to: 'V4', weight: 3 },
      { id: 'p23', from: 'V2', to: 'V3', weight: 5 },
      { id: 'p24', from: 'V2', to: 'V4', weight: 6 },
      { id: 'p25', from: 'V2', to: 'V5', weight: 4 },
      { id: 'p35', from: 'V3', to: 'V5', weight: 2 },
      { id: 'p45', from: 'V4', to: 'V5', weight: 6 },
    ],
  },
  {
    id: 'unreachable-5',
    label: '含不可达 ∞ 边界图',
    shortLabel: '含不可达∞',
    description: 'Dijkstra 演示不可达顶点 dist=∞ 边界；Prim 演示标准 5 顶点 MST',
    vertices: [
      { id: 'V0', label: 'V0', x: 110, y: 205 },
      { id: 'V1', label: 'V1', x: 255, y: 95 },
      { id: 'V2', label: 'V2', x: 255, y: 315 },
      { id: 'V3', label: 'V3', x: 425, y: 205 },
      { id: 'V4', label: 'V4', x: 545, y: 115 },
    ],
    directedEdges: [
      { id: 'r01', from: 'V0', to: 'V1', weight: 4 },
      { id: 'r02', from: 'V0', to: 'V2', weight: 2 },
      { id: 'r21', from: 'V2', to: 'V1', weight: 1 },
      { id: 'r13', from: 'V1', to: 'V3', weight: 5 },
      { id: 'r23', from: 'V2', to: 'V3', weight: 8 },
      { id: 'r43', from: 'V4', to: 'V3', weight: 3 }, // V4 has no incoming edge -> ∞ from V0!
    ],
    undirectedEdges: [
      { id: 'm01', from: 'V0', to: 'V1', weight: 4 },
      { id: 'm02', from: 'V0', to: 'V2', weight: 2 },
      { id: 'm12', from: 'V1', to: 'V2', weight: 1 },
      { id: 'm13', from: 'V1', to: 'V3', weight: 5 },
      { id: 'm23', from: 'V2', to: 'V3', weight: 8 },
      { id: 'm34', from: 'V3', to: 'V4', weight: 2 },
      { id: 'm14', from: 'V1', to: 'V4', weight: 9 },
    ],
  },
];

export function getGraphPreset(presetId: string): GraphPreset {
  return GRAPH_PRESETS.find((p) => p.id === presetId) ?? GRAPH_PRESETS[0];
}

export type GraphCodeTemplate = CodeTemplate;
