/**
 * 最短路径算法：Dijkstra + A*
 */

import { Graph } from './graph';
import type { GraphNode, GraphEdge } from './graph';
import type { TransportType } from './types';

export interface ShortestPathResult {
  path: GraphNode[];
  totalDistance: number;
  totalTime: number;
  transportTypes: TransportType[];
}

/**
 * Dijkstra 最短路径算法
 */
export function dijkstra(
  graph: Graph,
  startId: string,
  endId: string
): ShortestPathResult | null {
  const distances = new Map<string, number>();
  const previous = new Map<string, string>();
  const visited = new Set<string>();
  const pq: { nodeId: string; dist: number }[] = [];

  // 初始化
  for (const node of graph.getAllNodes()) {
    distances.set(node.id, Infinity);
    pq.push({ nodeId: node.id, dist: Infinity });
  }
  distances.set(startId, 0);
  pq.push({ nodeId: startId, dist: 0 });

  while (pq.length > 0) {
    // 取出最小距离节点
    pq.sort((a, b) => a.dist - b.dist);
    const { nodeId: current, dist } = pq.shift()!;

    if (visited.has(current)) continue;
    visited.add(current);

    if (current === endId) break;

    const neighbors = graph.getNeighbors(current);
    for (const edge of neighbors) {
      if (visited.has(edge.to)) continue;

      const alt = dist + edge.time;
      if (alt < (distances.get(edge.to) ?? Infinity)) {
        distances.set(edge.to, alt);
        previous.set(edge.to, current);
        pq.push({ nodeId: edge.to, dist: alt });
      }
    }
  }

  // 重建路径
  if (distances.get(endId) === Infinity) return null;

  const path: GraphNode[] = [];
  let current: string | undefined = endId;
  while (current) {
    const node = graph.getNode(current);
    if (!node) break;
    path.unshift(node);
    current = previous.get(current);
  }

  // 计算总距离和交通方式
  const { totalDistance, totalTime, transportTypes } = calculatePathMetrics(
    graph,
    path
  );

  return { path, totalDistance, totalTime, transportTypes };
}

/**
 * A* 启发式最短路径算法
 */
export function aStar(
  graph: Graph,
  startId: string,
  endId: string,
  heuristic: (a: GraphNode, b: GraphNode) => number
): ShortestPathResult | null {
  const gScore = new Map<string, number>(); // 起点到当前的最小成本
  const fScore = new Map<string, number>(); // 预估总成本
  const previous = new Map<string, string>();
  const visited = new Set<string>();
  const pq: { nodeId: string; f: number }[] = [];

  const startNode = graph.getNode(startId);
  const endNode = graph.getNode(endId);
  if (!startNode || !endNode) return null;

  // 初始化
  for (const node of graph.getAllNodes()) {
    gScore.set(node.id, Infinity);
    fScore.set(node.id, Infinity);
  }
  gScore.set(startId, 0);
  fScore.set(startId, heuristic(startNode, endNode));
  pq.push({ nodeId: startId, f: fScore.get(startId)! });

  while (pq.length > 0) {
    pq.sort((a, b) => a.f - b.f);
    const { nodeId: current } = pq.shift()!;

    if (visited.has(current)) continue;
    visited.add(current);

    if (current === endId) break;

    const neighbors = graph.getNeighbors(current);
    for (const edge of neighbors) {
      if (visited.has(edge.to)) continue;

      const tentativeG = (gScore.get(current) ?? 0) + edge.time;
      if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
        const toNode = graph.getNode(edge.to);
        if (!toNode) continue;

        previous.set(edge.to, current);
        gScore.set(edge.to, tentativeG);
        fScore.set(edge.to, tentativeG + heuristic(toNode, endNode));
        pq.push({ nodeId: edge.to, f: fScore.get(edge.to)! });
      }
    }
  }

  // 重建路径
  if (gScore.get(endId) === Infinity) return null;

  const path: GraphNode[] = [];
  let current: string | undefined = endId;
  while (current) {
    const node = graph.getNode(current);
    if (!node) break;
    path.unshift(node);
    current = previous.get(current);
  }

  const { totalDistance, totalTime, transportTypes } = calculatePathMetrics(
    graph,
    path
  );

  return { path, totalDistance, totalTime, transportTypes };
}

/**
 * 计算路径指标（总距离、总时间、交通方式）
 */
export function calculatePathMetrics(
  graph: Graph,
  path: GraphNode[]
): { totalDistance: number; totalTime: number; transportTypes: TransportType[] } {
  let totalDistance = 0;
  let totalTime = 0;
  const transportTypes: TransportType[] = [];

  for (let i = 0; i < path.length - 1; i++) {
    const edges = graph.getNeighbors(path[i].id);
    const edge = edges.find(e => e.to === path[i + 1].id);
    if (edge) {
      totalDistance += edge.distance;
      totalTime += edge.time;
      transportTypes.push(edge.transportType);
    }
  }

  return { totalDistance, totalTime, transportTypes };
}
