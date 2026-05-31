/**
 * TSP 多点路线规划：贪心 + 动态规划
 * 优化：预计算距离矩阵，避免 DP 填表时重复调用 dijkstra
 */

import { Graph } from './graph';
import type { GraphNode } from './graph';
import { dijkstra } from './pathfinding';
import { calculatePathMetrics } from './pathfinding';
import type { ShortestPathResult } from './pathfinding';
import type { RouteStrategy } from './types';

/**
 * 预计算所有相关节点对之间的最短路径
 */
function precomputeDistances(
  graph: Graph,
  startId: string,
  visitIds: string[],
  strategy: RouteStrategy
): {
  distMatrix: Map<string, Map<string, number>>;
  pathMatrix: Map<string, Map<string, GraphNode[]>>;
} {
  const allIds = [startId, ...visitIds];
  const distMatrix = new Map<string, Map<string, number>>();
  const pathMatrix = new Map<string, Map<string, GraphNode[]>>();

  for (const from of allIds) {
    distMatrix.set(from, new Map());
    pathMatrix.set(from, new Map());
    for (const to of allIds) {
      if (from === to) {
        distMatrix.get(from)!.set(to, 0);
        pathMatrix.get(from)!.set(to, []);
        continue;
      }
      const result = dijkstra(graph, from, to, strategy);
      const weight = strategy === 'shortest' ? result?.totalDistance : result?.totalTime;
      distMatrix.get(from)!.set(to, weight ?? Infinity);
      pathMatrix.get(from)!.set(to, result?.path ?? []);
    }
  }

  return { distMatrix, pathMatrix };
}

/**
 * 贪心 TSP（最近邻策略，时间复杂度 O(n^2)）
 */
export function greedyTSP(
  graph: Graph,
  startId: string,
  visitIds: string[],
  returnToStart: boolean = true,
  strategy: RouteStrategy = 'fastest'
): ShortestPathResult | null {
  if (visitIds.length === 0) return null;

  const { distMatrix, pathMatrix } = precomputeDistances(graph, startId, visitIds, strategy);

  const path: GraphNode[] = [];
  let currentId = startId;
  const unvisited = new Set(visitIds);

  while (unvisited.size > 0) {
    let nearestId: string | null = null;
    let minDist = Infinity;

    for (const id of unvisited) {
      const dist = distMatrix.get(currentId)!.get(id) ?? Infinity;
      if (dist < minDist) {
        minDist = dist;
        nearestId = id;
      }
    }

    if (!nearestId || minDist === Infinity) return null;

    const segPath = pathMatrix.get(currentId)!.get(nearestId) ?? [];
    for (let i = 1; i < segPath.length; i++) path.push(segPath[i]);

    currentId = nearestId;
    unvisited.delete(nearestId);
  }

  if (returnToStart) {
    const returnPath = pathMatrix.get(currentId)!.get(startId) ?? [];
    for (let i = 1; i < returnPath.length; i++) path.push(returnPath[i]);
  }

  const fullPath = [graph.getNode(startId)!, ...path];
  return { path: fullPath, ...calculatePathMetrics(graph, fullPath) };
}

/**
 * 动态规划 TSP（精确解，时间复杂度 O(n^2 * 2^n)）
 * 注意：仅适用于 n ≤ 15 的场景
 */
export function dpTSP(
  graph: Graph,
  startId: string,
  visitIds: string[],
  returnToStart: boolean = true,
  strategy: RouteStrategy = 'fastest'
): ShortestPathResult | null {
  if (visitIds.length === 0) return null;

  const n = visitIds.length;
  const INF = Infinity;

  // 预计算距离矩阵，避免 DP 填表时重复调用 dijkstra
  const { distMatrix, pathMatrix } = precomputeDistances(graph, startId, visitIds, strategy);

  const getD = (from: string, to: string) => distMatrix.get(from)!.get(to) ?? INF;

  // dp[mask][i] = 从起点出发，访问 mask 中的城市，最后到达 i 的最小距离
  const dp: number[][] = Array.from({ length: 1 << n }, () => new Array(n).fill(INF));
  const parent: number[][] = Array.from({ length: 1 << n }, () => new Array(n).fill(-1));

  // 初始化：起点到每个节点
  for (let i = 0; i < n; i++) {
    dp[1 << i][i] = getD(startId, visitIds[i]);
  }

  // 填充 dp 表
  for (let mask = 1; mask < 1 << n; mask++) {
    if ((mask & (mask - 1)) === 0) continue; // 跳过只有一个元素的 mask

    for (let last = 0; last < n; last++) {
      if (!(mask & (1 << last))) continue;

      const prevMask = mask ^ (1 << last);
      for (let prev = 0; prev < n; prev++) {
        if (!(prevMask & (1 << prev))) continue;

        const candidate = dp[prevMask][prev] + getD(visitIds[prev], visitIds[last]);
        if (candidate < dp[mask][last]) {
          dp[mask][last] = candidate;
          parent[mask][last] = prev;
        }
      }
    }
  }

  // 找最小距离
  const fullMask = (1 << n) - 1;
  let minLast = -1;
  let minDist = INF;
  for (let last = 0; last < n; last++) {
    if (dp[fullMask][last] < minDist) {
      minDist = dp[fullMask][last];
      minLast = last;
    }
  }

  if (minDist === INF) return null;

  // 重建访问顺序
  const order: number[] = [];
  let mask = fullMask;
  let last = minLast;
  while (mask > 0) {
    order.unshift(last);
    const prev = parent[mask][last];
    mask ^= 1 << last;
    last = prev;
  }

  // 构建完整路径（使用预计算的路径矩阵）
  const pathNodes: GraphNode[] = [graph.getNode(startId)!];
  let currentId = startId;

  for (const idx of order) {
    const segPath = pathMatrix.get(currentId)!.get(visitIds[idx]) ?? [];
    for (let i = 1; i < segPath.length; i++) pathNodes.push(segPath[i]);
    currentId = visitIds[idx];
  }

  if (returnToStart) {
    const returnPath = pathMatrix.get(currentId)!.get(startId) ?? [];
    for (let i = 1; i < returnPath.length; i++) pathNodes.push(returnPath[i]);
  }

  return { path: pathNodes, ...calculatePathMetrics(graph, pathNodes) };
}
