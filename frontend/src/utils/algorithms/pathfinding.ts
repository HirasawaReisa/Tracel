/**
 * 最短路径算法：Dijkstra + A*
 */

import { Graph } from './graph';
import type { GraphNode } from './graph';
import type { TransportType } from './types';
import type { RouteStrategy } from './types';

export interface ShortestPathResult {
  path: GraphNode[];
  totalDistance: number;
  totalTime: number;
  transportTypes: TransportType[];
  segmentModes: Array<{
    fromId: string;
    toId: string;
    transportType: TransportType;
    distance: number;
    time: number;
    roadId?: string;
  }>;
}

function edgeWeightByStrategy(
  edge: { time: number; distance: number },
  strategy: RouteStrategy
): number {
  return strategy === 'shortest' ? edge.distance : edge.time;
}

// ---- 最小堆（二叉堆）实现，替代 array.sort 优先队列 ----
class MinHeap<T> {
  private heap: T[] = [];
  private compare: (a: T, b: T) => number;

  constructor(compare: (a: T, b: T) => number) {
    this.compare = compare;
  }

  push(item: T) {
    this.heap.push(item);
    this._bubbleUp(this.heap.length - 1);
  }

  pop(): T | undefined {
    if (this.heap.length === 0) return undefined;
    const top = this.heap[0];
    const last = this.heap.pop()!;
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this._sinkDown(0);
    }
    return top;
  }

  get size() { return this.heap.length; }

  private _bubbleUp(i: number) {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.compare(this.heap[i], this.heap[parent]) < 0) {
        [this.heap[i], this.heap[parent]] = [this.heap[parent], this.heap[i]];
        i = parent;
      } else break;
    }
  }

  private _sinkDown(i: number) {
    const n = this.heap.length;
    while (true) {
      let smallest = i;
      const l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && this.compare(this.heap[l], this.heap[smallest]) < 0) smallest = l;
      if (r < n && this.compare(this.heap[r], this.heap[smallest]) < 0) smallest = r;
      if (smallest === i) break;
      [this.heap[i], this.heap[smallest]] = [this.heap[smallest], this.heap[i]];
      i = smallest;
    }
  }
}

/**
 * Dijkstra 最短路径算法（最小堆优先队列，O((V+E)logV)）
 */
export function dijkstra(
  graph: Graph,
  startId: string,
  endId: string,
  strategy: RouteStrategy = 'fastest'
): ShortestPathResult | null {
  const distances = new Map<string, number>();
  const edgeByNode = new Map<string, { from: string; to: string; distance: number; time: number; transportType: TransportType; roadId?: string }>();
  const previous = new Map<string, string>();
  const visited = new Set<string>();

  distances.set(startId, 0);
  const pq = new MinHeap<{ nodeId: string; dist: number }>((a, b) => a.dist - b.dist);
  pq.push({ nodeId: startId, dist: 0 });

  while (pq.size > 0) {
    const { nodeId: current, dist } = pq.pop()!;

    if (visited.has(current)) continue;
    visited.add(current);

    if (current === endId) break;

    const neighbors = graph.getNeighbors(current);
    for (const edge of neighbors) {
      if (visited.has(edge.to)) continue;

      const alt = dist + edgeWeightByStrategy(edge, strategy);
      if (alt < (distances.get(edge.to) ?? Infinity)) {
        distances.set(edge.to, alt);
        previous.set(edge.to, current);
        edgeByNode.set(edge.to, {
          from: current,
          to: edge.to,
          distance: edge.distance,
          time: edge.time,
          transportType: edge.transportType,
          roadId: edge.roadId,
        });
        pq.push({ nodeId: edge.to, dist: alt });
      }
    }
  }

  if ((distances.get(endId) ?? Infinity) === Infinity) return null;

  const path: GraphNode[] = [];
  let current: string | undefined = endId;
  while (current) {
    const node = graph.getNode(current);
    if (!node) break;
    path.unshift(node);
    current = previous.get(current);
  }

  const { totalDistance, totalTime, transportTypes, segmentModes } = calculatePathMetrics(graph, path, edgeByNode);
  return { path, totalDistance, totalTime, transportTypes, segmentModes };
}

/**
 * A* 启发式最短路径算法（最小堆优先队列）
 */
export function aStar(
  graph: Graph,
  startId: string,
  endId: string,
  heuristic: (a: GraphNode, b: GraphNode) => number,
  strategy: RouteStrategy = 'fastest'
): ShortestPathResult | null {
  const gScore = new Map<string, number>();
  const edgeByNode = new Map<string, { from: string; to: string; distance: number; time: number; transportType: TransportType; roadId?: string }>();
  const previous = new Map<string, string>();
  const visited = new Set<string>();

  const startNode = graph.getNode(startId);
  const endNode = graph.getNode(endId);
  if (!startNode || !endNode) return null;

  gScore.set(startId, 0);
  const pq = new MinHeap<{ nodeId: string; f: number }>((a, b) => a.f - b.f);
  pq.push({ nodeId: startId, f: heuristic(startNode, endNode) });

  while (pq.size > 0) {
    const { nodeId: current } = pq.pop()!;

    if (visited.has(current)) continue;
    visited.add(current);

    if (current === endId) break;

    const neighbors = graph.getNeighbors(current);
    for (const edge of neighbors) {
      if (visited.has(edge.to)) continue;

      const tentativeG = (gScore.get(current) ?? 0) + edgeWeightByStrategy(edge, strategy);
      if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
        const toNode = graph.getNode(edge.to);
        if (!toNode) continue;

        previous.set(edge.to, current);
        gScore.set(edge.to, tentativeG);
        edgeByNode.set(edge.to, {
          from: current,
          to: edge.to,
          distance: edge.distance,
          time: edge.time,
          transportType: edge.transportType,
          roadId: edge.roadId,
        });
        pq.push({ nodeId: edge.to, f: tentativeG + heuristic(toNode, endNode) });
      }
    }
  }

  if ((gScore.get(endId) ?? Infinity) === Infinity) return null;

  const path: GraphNode[] = [];
  let current: string | undefined = endId;
  while (current) {
    const node = graph.getNode(current);
    if (!node) break;
    path.unshift(node);
    current = previous.get(current);
  }

  const { totalDistance, totalTime, transportTypes, segmentModes } = calculatePathMetrics(graph, path, edgeByNode);
  return { path, totalDistance, totalTime, transportTypes, segmentModes };
}

/**
 * 计算路径指标（总距离、总时间、交通方式）
 */
export function calculatePathMetrics(
  graph: Graph,
  path: GraphNode[],
  edgeByNode?: Map<string, { from: string; to: string; distance: number; time: number; transportType: TransportType; roadId?: string }>
): {
  totalDistance: number;
  totalTime: number;
  transportTypes: TransportType[];
  segmentModes: Array<{
    fromId: string;
    toId: string;
    transportType: TransportType;
    distance: number;
    time: number;
    roadId?: string;
  }>;
} {
  let totalDistance = 0;
  let totalTime = 0;
  const transportTypes: TransportType[] = [];
  const segmentModes: Array<{
    fromId: string;
    toId: string;
    transportType: TransportType;
    distance: number;
    time: number;
    roadId?: string;
  }> = [];

  for (let i = 0; i < path.length - 1; i++) {
    const fromId = path[i].id;
    const toId = path[i + 1].id;
    let edge = edgeByNode?.get(toId);
    if (!edge || edge.from !== fromId) {
      const edges = graph.getNeighbors(fromId);
      edge = edges.find((e) => e.to === toId);
    }
    if (edge) {
      totalDistance += edge.distance;
      totalTime += edge.time;
      transportTypes.push(edge.transportType);
      segmentModes.push({
        fromId,
        toId,
        transportType: edge.transportType,
        distance: edge.distance,
        time: edge.time,
        roadId: edge.roadId,
      });
    }
  }

  return { totalDistance, totalTime, transportTypes, segmentModes };
}
