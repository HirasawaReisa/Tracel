/**
 * 核心算法库 — 向后兼容重导出
 * 
 * 实际实现已拆分到 utils/algorithms/ 目录下：
 * - types.ts: TransportType
 * - graph.ts: Graph, GraphNode, GraphEdge, 距离计算
 * - transport.ts: 交通时间估算
 * - pathfinding.ts: Dijkstra, A*
 * - tsp.ts: TSP 多点路线规划
 * - sorting.ts: 堆排序 + TopK
 * - graphBuilder.ts: 图构建工具
 */

export type { TransportType, RouteStrategy, NavigationMode } from './algorithms/types';

export { Graph, haversineDistance, simpleDistance } from './algorithms/graph';
export type { GraphNode, GraphEdge } from './algorithms/graph';

export { estimateTransportTime } from './algorithms/transport';
export type { TransportConfig } from './algorithms/transport';

export { dijkstra, aStar, calculatePathMetrics } from './algorithms/pathfinding';
export type { ShortestPathResult } from './algorithms/pathfinding';

export { greedyTSP, dpTSP } from './algorithms/tsp';

export { topKBy, heapSort, getTopKByHotScore, getTopKByRating } from './algorithms/sorting';

export { buildGraphFromRoads, buildGraphFromFacilities } from './algorithms/graphBuilder';
