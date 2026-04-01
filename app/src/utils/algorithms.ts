/**
 * 第三阶段核心算法库
 * - 堆排序TopK（局部排序）
 * - 图数据结构 + Dijkstra + A*
 * - TSP多点路线规划（贪心+动态规划）
 * - 混合交通时间估算
 */

// ==================== 排序算法 ====================

/**
 * 堆排序 Top K（仅对前K个元素排序，时间复杂度 O(n + k log n)）
 * @param arr 数组
 * @param compare 比较函数
 * @param k 返回前k个（默认全部）
 */
export function heapSort<T>(
  arr: T[],
  compare: (a: T, b: T) => number,
  k?: number
): T[] {
  const n = arr.length;
  if (n <= 1) return [...arr];

  // 构建最大堆（根据compare定义）
  const heap = [...arr];
  
  // 从最后一个非叶子节点开始向下调整
  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {
    heapify(heap, n, i, compare);
  }

  const result: T[] = [];
  const limit = k ?? n;

  // 逐个取出堆顶元素
  for (let i = n - 1; i >= 0 && result.length < limit; i--) {
    // 交换堆顶和当前末尾
    [heap[0], heap[i]] = [heap[i], heap[0]];
    result.push(heap[i]);
    
    // 对剩余部分重新堆化
    heapify(heap, i, 0, compare);
  }

  return k ? result.slice(0, k) : result;
}

/**
 * 堆化（最大堆）
 */
function heapify<T>(
  arr: T[],
  size: number,
  root: number,
  compare: (a: T, b: T) => number
): void {
  let largest = root;
  const left = 2 * root + 1;
  const right = 2 * root + 2;

  if (left < size && compare(arr[left], arr[largest]) > 0) {
    largest = left;
  }
  if (right < size && compare(arr[right], arr[largest]) > 0) {
    largest = right;
  }

  if (largest !== root) {
    [arr[root], arr[largest]] = [arr[largest], arr[root]];
    heapify(arr, size, largest, compare);
  }
}

/**
 * Top K 热度榜（基于hotScore降序）
 */
export function getTopKByHotScore<T extends { hotScore: number }>(
  items: T[],
  k: number = 10
): T[] {
  return heapSort(items, (a, b) => b.hotScore - a.hotScore, k);
}

/**
 * Top K 好评榜（基于rating降序，rating相同时ratingCount升序）
 */
export function getTopKByRating<T extends { rating: number; ratingCount: number }>(
  items: T[],
  k: number = 10
): T[] {
  return heapSort(items, (a, b) => {
    if (b.rating !== a.rating) return b.rating - a.rating;
    return a.ratingCount - b.ratingCount;
  }, k);
}

// ==================== 图数据结构 ====================

/**
 * 图节点（设施）
 */
export interface GraphNode {
  id: string;
  name: string;
  lat: number;
  lng: number;
  floor?: number; // 楼层（用于室内导航）
}

/**
 * 图边（路径）
 */
export interface GraphEdge {
  from: string;
  to: string;
  distance: number; // 米
  time: number; // 秒（按步行速度估算）
  transportType: TransportType;
}

/**
 * 交通方式
 */
export type TransportType = 'walk' | 'bicycle' | 'shuttle' | 'car' | 'bus';

/**
 * 图
 */
export class Graph {
  private nodes: Map<string, GraphNode> = new Map();
  private edges: Map<string, GraphEdge[]> = new Map(); // adjacency list

  addNode(node: GraphNode): void {
    this.nodes.set(node.id, node);
    if (!this.edges.has(node.id)) {
      this.edges.set(node.id, []);
    }
  }

  addEdge(edge: GraphEdge): void {
    // 双向边
    this.edges.get(edge.from)?.push(edge);
    this.edges.get(edge.to)?.push({
      from: edge.to,
      to: edge.from,
      distance: edge.distance,
      time: edge.time,
      transportType: edge.transportType,
    });
  }

  addDirectedEdge(edge: GraphEdge): void {
    // 仅单向边
    this.edges.get(edge.from)?.push(edge);
  }

  getNeighbors(nodeId: string): GraphEdge[] {
    return this.edges.get(nodeId) || [];
  }

  getNode(nodeId: string): GraphNode | undefined {
    return this.nodes.get(nodeId);
  }

  getAllNodes(): GraphNode[] {
    return Array.from(this.nodes.values());
  }
}

/**
 * 计算两点间直线距离（Haversine公式，单位：米）
 */
export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // 地球半径（米）
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

/**
 * 计算两点间直线距离（简化版，小范围适用）
 */
export function simpleDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dx = (lng2 - lng1) * 111320 * Math.cos(((lat1 + lat2) / 2) * Math.PI / 180);
  const dy = (lat2 - lat1) * 110540;
  return Math.sqrt(dx * dx + dy * dy);
}

// ==================== Dijkstra 最短路径 ====================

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
function calculatePathMetrics(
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

// ==================== TSP 多点路线规划 ====================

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

// ==================== 混合交通时间估算 ====================

export interface TransportConfig {
  walkSpeed: number;       // m/s，默认 1.4（步行）
  bicycleSpeed: number;    // m/s，默认 4.0（自行车）
  shuttleSpeed: number;    // m/s，默认 5（电瓶车）
  shuttleWaitTime: number; // 平均等待时间（秒），默认 180（3分钟）
  carSpeed: number;        // m/s，默认 13.9（约50km/h）
  carWaitTime: number;     // 平均等待/找车位时间（秒），默认 300（5分钟）
  busSpeed: number;        // m/s，默认 8（约29km/h）
  busWaitTime: number;     // 平均等待时间（秒），默认 300（5分钟）
}

const DEFAULT_TRANSPORT_CONFIG: TransportConfig = {
  walkSpeed: 1.4,
  bicycleSpeed: 4.0,
  shuttleSpeed: 5,
  shuttleWaitTime: 180,
  carSpeed: 13.9,
  carWaitTime: 300,
  busSpeed: 8,
  busWaitTime: 300,
};

/**
 * 估算交通时间
 */
export function estimateTransportTime(
  distance: number,
  type: TransportType,
  config: TransportConfig = DEFAULT_TRANSPORT_CONFIG
): number {
  switch (type) {
    case 'walk':
      return distance / config.walkSpeed;
    case 'bicycle':
      return distance / config.bicycleSpeed;
    case 'shuttle':
      return config.shuttleWaitTime + distance / config.shuttleSpeed;
    case 'car':
      return config.carWaitTime + distance / config.carSpeed;
    case 'bus':
      return config.busWaitTime + distance / config.busSpeed;
  }
}

/**
 * 构建图（从设施数据，按距离自动连边）
 * @deprecated 推荐使用 buildGraphFromRoads
 */
export function buildGraphFromFacilities(
  facilities: Array<{ id: string; name: string; lat: number; lng: number; floor?: number }>,
  maxEdgeDistance: number = 500 // 米
): Graph {
  const graph = new Graph();

  // 添加节点
  for (const fac of facilities) {
    graph.addNode({
      id: fac.id,
      name: fac.name,
      lat: fac.lat,
      lng: fac.lng,
      floor: fac.floor,
    });
  }

  // 添加边（基于距离）
  const nodes = graph.getAllNodes();
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dist = simpleDistance(
        nodes[i].lat,
        nodes[i].lng,
        nodes[j].lat,
        nodes[j].lng
      );

      if (dist <= maxEdgeDistance) {
        const time = estimateTransportTime(dist, 'walk');
        graph.addEdge({
          from: nodes[i].id,
          to: nodes[j].id,
          distance: dist,
          time,
          transportType: 'walk',
        });
      }
    }
  }

  return graph;
}

/**
 * 从道路数据构建图（第七阶段：管理员编辑道路网络）
 * 每条 Road 定义两个设施/大门节点之间的连通关系
 * 图只包含被道路连接的节点，未被连接的设施不可达
 */
export function buildGraphFromRoads(
  facilities: Array<{ id: string; name: string; lat: number; lng: number; floor?: number }>,
  roads: Array<{
    fromFacilityId: string;
    toFacilityId: string;
    distance: number;
    transportTypes: TransportType[];
    isBidirectional: boolean;
  }>
): Graph {
  const graph = new Graph();

  // 添加所有设施节点（包括大门）
  for (const fac of facilities) {
    graph.addNode({
      id: fac.id,
      name: fac.name,
      lat: fac.lat,
      lng: fac.lng,
      floor: fac.floor,
    });
  }

  // 根据道路添加边
  for (const road of roads) {
    // 跳过设施不存在的道路
    const fromExists = facilities.some(f => f.id === road.fromFacilityId);
    const toExists = facilities.some(f => f.id === road.toFacilityId);
    if (!fromExists || !toExists) continue;

    // 取道路允许的交通方式中第一个（简化处理）
    const primaryTransport = road.transportTypes[0] || 'walk';

    // 正向边
    const forwardEdge: GraphEdge = {
      from: road.fromFacilityId,
      to: road.toFacilityId,
      distance: road.distance,
      time: estimateTransportTime(road.distance, primaryTransport),
      transportType: primaryTransport,
    };

    if (road.isBidirectional) {
      graph.addEdge(forwardEdge);
    } else {
      graph.addDirectedEdge(forwardEdge);
    }
  }

  return graph;
}
