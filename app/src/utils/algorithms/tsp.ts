/**
 * TSP 多点路线规划：贪心 + 动态规划
 */

import { Graph } from './graph';
import type { GraphNode } from './graph';
import { dijkstra } from './pathfinding';
import { calculatePathMetrics } from './pathfinding';
import type { ShortestPathResult } from './pathfinding';

/**
 * 贪心 TSP（最近邻策略，时间复杂度 O(n^2)）
 */
export function greedyTSP(
  graph: Graph,
  startId: string,
  visitIds: string[]
): ShortestPathResult | null {
  if (visitIds.length === 0) return null;

  const path: GraphNode[] = [];
  let currentId = startId;
  const unvisited = new Set(visitIds);

  while (unvisited.size > 0) {
    // 找最近的未访问节点
    let nearestId: string | null = null;
    let minDist = Infinity;

    for (const id of unvisited) {
      const result = dijkstra(graph, currentId, id);
      if (result && result.totalDistance < minDist) {
        minDist = result.totalDistance;
        nearestId = id;
      }
    }

    if (!nearestId) return null;

    const result = dijkstra(graph, currentId, nearestId);
    if (!result) return null;

    // 将中间节点加入路径
    for (let i = 1; i < result.path.length; i++) {
      path.push(result.path[i]);
    }

    currentId = nearestId;
    unvisited.delete(nearestId);
  }

  // 返回起点（可选）
  const returnResult = dijkstra(graph, currentId, startId);
  if (returnResult) {
    for (let i = 1; i < returnResult.path.length; i++) {
      path.push(returnResult.path[i]);
    }
  }

  return {
    path: [graph.getNode(startId)!, ...path],
    ...calculatePathMetrics(graph, [graph.getNode(startId)!, ...path]),
  };
}

/**
 * 动态规划 TSP（精确解，时间复杂度 O(n^2 * 2^n)）
 * 注意：仅适用于 n ≤ 15 的场景
 */
export function dpTSP(
  graph: Graph,
  startId: string,
  visitIds: string[]
): ShortestPathResult | null {
  if (visitIds.length === 0) return null;

  const n = visitIds.length;
  const INF = Infinity;

  // dp[mask][i] = 从起点出发，访问mask中的城市，最后到达i的最小距离
  const dp: Map<number, Map<number, number>> = new Map();
  const parent: Map<number, Map<number, number>> = new Map();

  // 初始化
  for (let mask = 0; mask < 1 << n; mask++) {
    dp.set(mask, new Map());
    parent.set(mask, new Map());
  }

  // 从起点到每个节点的距离
  for (let i = 0; i < n; i++) {
    const result = dijkstra(graph, startId, visitIds[i]);
    const dist = result?.totalDistance ?? INF;
    dp.get(1 << i)!.set(i, dist);
  }

  // 填充dp表
  for (let mask = 1; mask < 1 << n; mask++) {
    if ((mask & (mask - 1)) === 0) continue; // 跳过只有一个元素的mask

    for (let last = 0; last < n; last++) {
      if (!(mask & (1 << last))) continue;

      let minDist = INF;
      let prev = -1;

      for (let prevLast = 0; prevLast < n; prevLast++) {
        if (prevLast === last || !(mask & (1 << prevLast))) continue;

        const prevMask = mask ^ (1 << last);
        const dist = dp.get(prevMask)!.get(prevLast)!;
        const edgeResult = dijkstra(graph, visitIds[prevLast], visitIds[last]);
        const edgeDist = edgeResult?.totalDistance ?? INF;

        if (dist + edgeDist < minDist) {
          minDist = dist + edgeDist;
          prev = prevLast;
        }
      }

      dp.get(mask)!.set(last, minDist);
      parent.get(mask)!.set(last, prev);
    }
  }

  // 找最小距离
  const fullMask = (1 << n) - 1;
  let minLast = -1;
  let minDist = INF;
  for (let last = 0; last < n; last++) {
    const dist = dp.get(fullMask)!.get(last)!;
    if (dist < minDist) {
      minDist = dist;
      minLast = last;
    }
  }

  if (minDist === INF) return null;

  // 重建路径
  const order: number[] = [];
  let mask = fullMask;
  let last = minLast;

  while (mask > 0) {
    order.unshift(last);
    const prev = parent.get(mask)!.get(last)!;
    mask ^= 1 << last;
    last = prev;
  }

  // 构建完整路径
  const pathNodes: GraphNode[] = [graph.getNode(startId)!];
  let currentId = startId;

  for (const idx of order) {
    const result = dijkstra(graph, currentId, visitIds[idx]);
    if (!result) return null;

    for (let i = 1; i < result.path.length; i++) {
      pathNodes.push(result.path[i]);
    }

    currentId = visitIds[idx];
  }

  // 返回起点（可选）
  const returnResult = dijkstra(graph, currentId, startId);
  if (returnResult) {
    for (let i = 1; i < returnResult.path.length; i++) {
      pathNodes.push(returnResult.path[i]);
    }
  }

  return {
    path: pathNodes,
    ...calculatePathMetrics(graph, pathNodes),
  };
}
