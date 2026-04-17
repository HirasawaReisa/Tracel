/**
 * 核心算法库 barrel export
 * 
 * 拆分为：
 * - types.ts: 基础类型（TransportType）
 * - graph.ts: 图数据结构 + 距离计算
 * - transport.ts: 交通时间估算
 * - pathfinding.ts: Dijkstra + A*
 * - tsp.ts: TSP 多点路线规划
 * - sorting.ts: 堆排序 + TopK
 * - graphBuilder.ts: 图构建工具
 */

// 基础类型
export type { TransportType } from './types';

// 图 + 距离
export { Graph, haversineDistance, simpleDistance } from './graph';
export type { GraphNode, GraphEdge } from './graph';

// 交通估算
export { estimateTransportTime } from './transport';
export type { TransportConfig } from './transport';

// 寻路
export { dijkstra, aStar, calculatePathMetrics } from './pathfinding';
export type { ShortestPathResult } from './pathfinding';

// TSP
export { greedyTSP, dpTSP } from './tsp';

// 排序
export { heapSort, getTopKByHotScore, getTopKByRating } from './sorting';

// 图构建
export { buildGraphFromRoads, buildGraphFromFacilities } from './graphBuilder';
