/**
 * 路由规划服务
 * 集成图算法，为地图导航和路线推荐提供支持
 * 第七阶段：图根据管理员编辑的道路构建，不再自动按距离连边
 * 大门机制：每个景区/校园必须有大门，远距离导航先到大门再入内
 */

import { Graph, buildGraphFromRoads, buildGraphFromFacilities, dijkstra, aStar, greedyTSP, dpTSP, simpleDistance, estimateTransportTime } from '../utils/algorithms';
import type { ShortestPathResult, TransportType } from '../utils/algorithms';
import type { Facility, Road, Destination } from '../types';

// 缓存图实例（按目的地ID + 数据版本）
const graphCache = new Map<string, { graph: Graph; version: number }>();
let dataVersion = 0;

/**
 * 通知数据已变更（管理后台增删改设施/道路后调用）
 */
export function invalidateRouteCache(): void {
  graphCache.clear();
  dataVersion++;
}

/**
 * 获取当前数据版本号
 */
export function getDataVersion(): number {
  return dataVersion;
}

/**
 * 获取目的地的图（根据道路数据构建）
 * @param destinationId 目的地ID
 * @param allFacilities 全部设施列表（包含大门节点）
 * @param allRoads 全部道路列表
 */
export function getGraphForDestination(
  destinationId: string,
  allFacilities: Facility[],
  allRoads: Road[]
): Graph {
  if (graphCache.has(destinationId)) {
    const cached = graphCache.get(destinationId)!;
    if (cached.version === dataVersion) {
      return cached.graph;
    }
    graphCache.delete(destinationId);
  }

  const facilities = allFacilities.filter(f => f.destinationId === destinationId);
  const roads = allRoads.filter(r => r.destinationId === destinationId);

  // 如果没有道路数据，回退到旧的距离自动连边
  if (roads.length === 0) {
    const graph = buildGraphFromFacilities(facilities, 500);
    graphCache.set(destinationId, { graph, version: dataVersion });
    return graph;
  }

  const graph = buildGraphFromRoads(facilities, roads);
  graphCache.set(destinationId, { graph, version: dataVersion });
  return graph;
}

/**
 * 获取目的地的门节点（仅开放状态的大门）
 */
export function getGatesForDestination(
  destinationId: string,
  allFacilities: Facility[]
): Facility[] {
  return allFacilities.filter(
    f => f.destinationId === destinationId && f.id.startsWith('gate-')
  );
}

/**
 * 找到距离用户最近的目的地大门
 */
export function findNearestGate(
  destinationId: string,
  userLat: number,
  userLng: number,
  allFacilities: Facility[]
): Facility | null {
  const gates = getGatesForDestination(destinationId, allFacilities);
  if (gates.length === 0) return null;

  let nearest: Facility | null = null;
  let minDist = Infinity;
  for (const gate of gates) {
    const dist = simpleDistance(userLat, userLng, gate.lat, gate.lng);
    if (dist < minDist) {
      minDist = dist;
      nearest = gate;
    }
  }
  return nearest;
}

/**
 * 判断用户是否远距离导航（距目的地大门 > 5km）
 * 5km ≈ 0.045 纬度/经度（粗略估算）
 */
const FAR_DISTANCE_THRESHOLD = 5000; // 5km

export function isFarNavigation(
  userLat: number,
  userLng: number,
  destination: Destination,
  allFacilities: Facility[]
): { far: boolean; gate: Facility | null; distanceToGate: number } {
  const gate = findNearestGate(destination.id, userLat, userLng, allFacilities);
  if (!gate) return { far: false, gate: null, distanceToGate: 0 };

  const dist = simpleDistance(userLat, userLng, gate.lat, gate.lng);
  return {
    far: dist > FAR_DISTANCE_THRESHOLD,
    gate,
    distanceToGate: dist,
  };
}

/**
 * 远距离导航结果类型
 */
export interface FarNavigationResult {
  /** 完整路线 polyline 坐标序列 */
  polyline: Array<{ lat: number; lng: number }>;
  /** 外部路程（用户→大门）直线坐标 */
  externalLine: Array<{ lat: number; lng: number }>;
  /** 内部路程（大门→目标）详细坐标 */
  internalLine: Array<{ lat: number; lng: number }>;
  /** 外部路程距离（米） */
  externalDistance: number;
  /** 内部路程距离（米） */
  internalDistance: number;
  /** 外部路程预计时间（秒），按汽车速度60km/h估算 */
  externalTime: number;
  /** 内部路程预计时间（秒） */
  internalTime: number;
  /** 是否有内部路径 */
  hasInternalRoute: boolean;
  /** 大门名称 */
  gateName: string;
  /** 目标设施名称 */
  targetName: string;
}

/**
 * 规划远距离导航路线
 * 外部路径：用户位置 → 目的地大门（蓝色虚线直线）
 * 内部路径：大门 → 目标设施（Dijkstra/A* 最短路径）
 *
 * @param userLat 用户纬度
 * @param userLng 用户经度
 * @param destination 目的地
 * @param targetFacilityId 目标设施ID（null则仅导航到大门）
 * @param allFacilities 全部设施
 * @param allRoads 全部道路
 */
export function planFarNavigation(
  userLat: number,
  userLng: number,
  destination: Destination,
  targetFacilityId: string | null,
  allFacilities: Facility[],
  allRoads: Road[]
): FarNavigationResult | null {
  const gate = findNearestGate(destination.id, userLat, userLng, allFacilities);
  if (!gate) return null;

  // 外部路径：用户位置 → 大门（直线）
  const externalDistance = simpleDistance(userLat, userLng, gate.lat, gate.lng);
  // 外部时间按汽车 60km/h 估算（实际需第三方导航）
  const externalTime = (externalDistance / 1000 / 60) * 3600; // 秒
  const externalLine: Array<{ lat: number; lng: number }> = [
    { lat: userLat, lng: userLng },
    { lat: gate.lat, lng: gate.lng },
  ];

  // 查找目标设施名称
  const targetFacility = targetFacilityId
    ? allFacilities.find(f => f.id === targetFacilityId)
    : null;
  const targetName = targetFacility?.name ?? destination.name;

  // 内部路径：大门 → 目标设施
  let internalLine: Array<{ lat: number; lng: number }> = [];
  let internalDistance = 0;
  let internalTime = 0;
  let hasInternalRoute = false;

  if (targetFacilityId && targetFacilityId !== gate.id) {
    const internalResult = planRoute(
      destination.id,
      gate.id,
      targetFacilityId,
      allFacilities,
      allRoads,
      true
    );
    if (internalResult) {
      internalLine = buildDetailedPolyline(internalResult, allRoads, allFacilities);
      internalDistance = internalResult.totalDistance;
      internalTime = internalResult.totalTime;
      hasInternalRoute = true;
    } else {
      // 无法规划内部路径，仅标记到达大门
      hasInternalRoute = false;
    }
  }

  // 拼接完整 polyline：外部直线 + 内部路径
  const polyline = [
    ...externalLine,
    ...(hasInternalRoute ? internalLine.slice(1) : []), // 跳过内部路径第一个点（与大门重合）
  ];

  return {
    polyline,
    externalLine,
    internalLine,
    externalDistance,
    internalDistance,
    externalTime,
    internalTime,
    hasInternalRoute,
    gateName: gate.name,
    targetName,
  };
}

/**
 * 规划两点之间的最短路径
 */
export function planRoute(
  destinationId: string,
  startId: string,
  endId: string,
  allFacilities: Facility[],
  allRoads: Road[],
  useAStar: boolean = true
): ShortestPathResult | null {
  const graph = getGraphForDestination(destinationId, allFacilities, allRoads);

  if (useAStar) {
    return aStar(
      graph,
      startId,
      endId,
      (a, b) => {
        const dx = (b.lng - a.lng) * 111320 * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180);
        const dy = (b.lat - a.lat) * 110540;
        return Math.sqrt(dx * dx + dy * dy);
      }
    );
  } else {
    return dijkstra(graph, startId, endId);
  }
}

/**
 * 规划多点路线（TSP）
 */
export function planMultiPointRoute(
  destinationId: string,
  startId: string,
  visitIds: string[],
  allFacilities: Facility[],
  allRoads: Road[],
  useDP: boolean = false
): ShortestPathResult | null {
  const graph = getGraphForDestination(destinationId, allFacilities, allRoads);

  if (useDP && visitIds.length <= 15) {
    return dpTSP(graph, startId, visitIds);
  } else {
    return greedyTSP(graph, startId, visitIds);
  }
}

/**
 * 获取设施之间的预估时间
 */
export function estimateTimeBetween(
  destinationId: string,
  fromId: string,
  toId: string,
  allFacilities: Facility[],
  allRoads: Road[],
  transportType: TransportType = 'walk'
): number {
  const result = planRoute(destinationId, fromId, toId, allFacilities, allRoads, false);
  return result?.totalTime ?? 0;
}

/**
 * 智能推荐路线（基于热度）
 */
export function recommendRoute(
  destinationId: string,
  startPointId: string,
  allFacilities: Facility[],
  allRoads: Road[],
  maxStops: number = 5,
  timeLimit: number = 7200
): ShortestPathResult | null {
  const graph = getGraphForDestination(destinationId, allFacilities, allRoads);
  const facilities = allFacilities.filter(f => f.destinationId === destinationId);

  // 按热度排序，排除起点
  const sorted = facilities
    .filter(f => f.id !== startPointId)
    .sort((a, b) => (b.hotScore ?? 0) - (a.hotScore ?? 0))
    .slice(0, maxStops);

  const visitIds = sorted.map(f => f.id);

  const result = greedyTSP(graph, startPointId, visitIds);

  if (result && result.totalTime > timeLimit) {
    for (let i = maxStops - 1; i >= 2; i--) {
      const reduced = visitIds.slice(0, i);
      const retry = greedyTSP(graph, startPointId, reduced);
      if (retry && retry.totalTime <= timeLimit) {
        return retry;
      }
    }
  }

  return result;
}

/**
 * 获取道路的完整坐标序列（包含起终点和中间路径点）
 * 如果道路没有 polyline，则回退为起终点直线
 */
export function getRoadPolyline(
  road: Road,
  allFacilities: Facility[]
): Array<{ lat: number; lng: number }> {
  if (road.polyline && road.polyline.length > 0) {
    return road.polyline;
  }
  const from = allFacilities.find(f => f.id === road.fromFacilityId);
  const to = allFacilities.find(f => f.id === road.toFacilityId);
  if (!from || !to) return [];
  return [
    { lat: from.lat, lng: from.lng },
    { lat: to.lat, lng: to.lng },
  ];
}

/**
 * 根据最短路径结果生成包含 polyline 中间点的完整坐标序列
 * 每段路径如果有 polyline 数据，会插入中间折点
 */
export function buildDetailedPolyline(
  result: ShortestPathResult,
  allRoads: Road[],
  allFacilities: Facility[]
): Array<{ lat: number; lng: number }> {
  const detailedPoints: Array<{ lat: number; lng: number }> = [];
  const path = result.path;

  for (let i = 0; i < path.length; i++) {
    if (i === 0) {
      detailedPoints.push({ lat: path[i].lat, lng: path[i].lng });
      continue;
    }

    // 查找 path[i-1] → path[i] 之间是否有道路 polyline
    const road = allRoads.find(
      r => (r.fromFacilityId === path[i - 1].id && r.toFacilityId === path[i].id) ||
           (r.isBidirectional && r.fromFacilityId === path[i].id && r.toFacilityId === path[i - 1].id)
    );

    if (road?.polyline && road.polyline.length > 2) {
      // 有 polyline：确定方向并插入中间点（不含起终点）
      const isForward = road.fromFacilityId === path[i - 1].id;
      const midPoints = isForward
        ? road.polyline.slice(1, -1)
        : [...road.polyline].reverse().slice(1, -1);
      detailedPoints.push(...midPoints);
    }

    detailedPoints.push({ lat: path[i].lat, lng: path[i].lng });
  }

  return detailedPoints;
}

/**
 * 清除缓存
 */
export function clearRouteCache(): void {
  graphCache.clear();
}
