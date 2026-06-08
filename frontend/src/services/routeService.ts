import { greedyTSP, dpTSP, simpleDistance, estimateTransportTime } from '../utils/algorithms';
import type { ShortestPathResult, Graph, TransportType, RouteStrategy, NavigationMode } from '../utils/algorithms';
import type { Facility, Road, Destination, GateNavigationResult } from '../types';
import { graphEngine } from './graphEngine';

export type { GateNavigationResult } from '../types';

export interface NearbyReachableFacility {
  facility: Facility;
  distance: number;
  time: number;
}

export interface RouteSegmentSummary {
  transportType: TransportType;
  distance: number;
  time: number;
  fromId: string;
  toId: string;
  roadId?: string;
}

export interface RouteSegmentPolyline extends RouteSegmentSummary {
  points: Array<{ lat: number; lng: number }>;
}

export function summarizePathSegments(result: ShortestPathResult): RouteSegmentSummary[] {
  const segments = result.segmentModes ?? [];
  if (segments.length === 0) return [];

  const merged: RouteSegmentSummary[] = [];
  for (const seg of segments) {
    const last = merged[merged.length - 1];
    if (last && last.transportType === seg.transportType) {
      last.distance += seg.distance;
      last.time += seg.time;
      last.toId = seg.toId;
      continue;
    }
    merged.push({
      transportType: seg.transportType,
      distance: seg.distance,
      time: seg.time,
      fromId: seg.fromId,
      toId: seg.toId,
    });
  }
  return merged;
}

export function buildSegmentPolylines(result: ShortestPathResult): RouteSegmentPolyline[] {
  const raw = result.segmentModes ?? [];
  if (raw.length === 0 || result.path.length < 2) return [];

  const out: RouteSegmentPolyline[] = [];
  let current: RouteSegmentPolyline | null = null;

  for (let i = 0; i < raw.length; i += 1) {
    const seg = raw[i];
    const fromNode = result.path[i];
    const toNode = result.path[i + 1];
    if (!fromNode || !toNode) continue;

    if (!current || current.transportType !== seg.transportType) {
      if (current) out.push(current);
      current = {
        transportType: seg.transportType,
        distance: seg.distance,
        time: seg.time,
        fromId: seg.fromId,
        toId: seg.toId,
        roadId: seg.roadId,
        points: [
          { lat: fromNode.lat, lng: fromNode.lng },
          { lat: toNode.lat, lng: toNode.lng },
        ],
      };
      continue;
    }

    current.distance += seg.distance;
    current.time += seg.time;
    current.toId = seg.toId;
    if (seg.roadId) current.roadId = seg.roadId;
    current.points.push({ lat: toNode.lat, lng: toNode.lng });
  }

  if (current) out.push(current);
  return out;
}

export function invalidateRouteCache(): void {
  graphEngine.invalidate();
}

export function getDataVersion(): number {
  return graphEngine.getVersion();
}

export function getGraphForDestination(
  destinationId: string,
  allFacilities: Facility[],
  allRoads: Road[],
  transportType: TransportType = 'walk',
  navigationMode?: NavigationMode
): Graph {
  return graphEngine.getGraph(destinationId, allFacilities, allRoads, transportType, navigationMode);
}

export function selectNavigationGate(
  destinationId: string,
  userLat: number,
  userLng: number,
  allFacilities: Facility[]
): Facility | null {
  const destinationFacilities = allFacilities.filter((f) => f.destinationId === destinationId);
  if (destinationFacilities.length === 0) return null;

  const gateFacilities = destinationFacilities.filter((f) => Boolean(f.is_gate));
  const candidates = gateFacilities.length > 0 ? gateFacilities : destinationFacilities;

  let nearest: Facility | null = null;
  let minDist = Infinity;
  for (const facility of candidates) {
    const dist = simpleDistance(userLat, userLng, facility.lat, facility.lng);
    if (dist < minDist) {
      minDist = dist;
      nearest = facility;
    }
  }
  return nearest;
}

export function planGateNavigation(
  userLat: number,
  userLng: number,
  destination: Destination,
  gate: Facility,
  targetFacilityId: string | null,
  allFacilities: Facility[],
  allRoads: Road[],
  transportType: TransportType = 'walk',
  routeStrategy: RouteStrategy = 'fastest',
  navigationMode?: NavigationMode
): GateNavigationResult {
  const externalDistance = simpleDistance(userLat, userLng, gate.lat, gate.lng);
  const externalLine = [
    { lat: userLat, lng: userLng },
    { lat: gate.lat, lng: gate.lng },
  ];

  const targetFacility = targetFacilityId ? allFacilities.find((f) => f.id === targetFacilityId) : null;
  const targetName = targetFacility?.name ?? destination.name;

  let internalLine: Array<{ lat: number; lng: number }> = [];
  let internalDistance = 0;
  let internalTime = 0;
  let internalSegments: RouteSegmentSummary[] = [];
  let hasInternalRoute = false;

  if (targetFacilityId && targetFacilityId !== gate.id) {
    const internalResult = planRoute(
      destination.id,
      gate.id,
      targetFacilityId,
      allFacilities,
      allRoads,
      true,
      transportType,
      routeStrategy,
      navigationMode
    );
    if (internalResult) {
      internalLine = buildDetailedPolyline(internalResult, allRoads, allFacilities);
      internalDistance = internalResult.totalDistance;
      internalTime = internalResult.totalTime;
      internalSegments = summarizePathSegments(internalResult);
      hasInternalRoute = true;
    }
  }

  const polyline = [
    ...externalLine,
    ...(hasInternalRoute ? internalLine.slice(1) : []),
  ];

  return {
    polyline,
    externalLine,
    internalLine,
    externalDistance,
    internalDistance,
    externalTime: estimateTransportTime(externalDistance, transportType),
    internalTime,
    internalSegments,
    hasInternalRoute,
    gateName: gate.name,
    targetName,
    gate,
  };
}

export function planRoute(
  destinationId: string,
  startId: string,
  endId: string,
  allFacilities: Facility[],
  allRoads: Road[],
  useAStar: boolean = true,
  transportType: TransportType = 'walk',
  routeStrategy: RouteStrategy = 'fastest',
  navigationMode?: NavigationMode
): ShortestPathResult | null {
  return graphEngine.planPath(
    destinationId,
    startId,
    endId,
    allFacilities,
    allRoads,
    useAStar,
    transportType,
    routeStrategy,
    navigationMode
  );
}

export function findNearbyReachableFacilities(
  destinationId: string,
  sourceFacilityId: string,
  categoryWhitelist: string[],
  allFacilities: Facility[],
  allRoads: Road[],
  transportType: TransportType = 'walk',
  routeStrategy: RouteStrategy = 'fastest',
  navigationMode?: NavigationMode
): NearbyReachableFacility[] {
  const categorySet = new Set(categoryWhitelist);
  const candidates = allFacilities.filter((f) => (
    f.destinationId === destinationId &&
    f.id !== sourceFacilityId &&
    categorySet.has(f.category)
  ));

  const reachable: NearbyReachableFacility[] = [];
  for (const target of candidates) {
    const result = planRoute(
      destinationId,
      sourceFacilityId,
      target.id,
      allFacilities,
      allRoads,
      true,
      transportType,
      routeStrategy,
      navigationMode
    );
    if (!result) continue;
    reachable.push({
      facility: target,
      distance: result.totalDistance,
      time: result.totalTime,
    });
  }

  // Nearby list still reads better when sorted by physical distance.
  reachable.sort((a, b) => a.distance - b.distance);
  return reachable;
}

export function planMultiPointRoute(
  destinationId: string,
  startId: string,
  visitIds: string[],
  allFacilities: Facility[],
  allRoads: Road[],
  useDP: boolean = false,
  transportType: TransportType = 'walk',
  returnToStart: boolean = true,
  routeStrategy: RouteStrategy = 'fastest',
  navigationMode?: NavigationMode
): ShortestPathResult | null {
  const graph = getGraphForDestination(destinationId, allFacilities, allRoads, transportType, navigationMode);
  if (useDP && visitIds.length <= 15) return dpTSP(graph, startId, visitIds, returnToStart, routeStrategy);
  return greedyTSP(graph, startId, visitIds, returnToStart, routeStrategy);
}

export function estimateTimeBetween(
  destinationId: string,
  fromId: string,
  toId: string,
  allFacilities: Facility[],
  allRoads: Road[],
  transportType: TransportType = 'walk',
  routeStrategy: RouteStrategy = 'fastest',
  navigationMode?: NavigationMode
): number {
  const result = planRoute(destinationId, fromId, toId, allFacilities, allRoads, false, transportType, routeStrategy, navigationMode);
  return result?.totalTime ?? 0;
}

export function getRoadPolyline(
  road: Road,
  allFacilities: Facility[]
): Array<{ lat: number; lng: number }> {
  if (road.polyline && road.polyline.length > 0) return road.polyline;
  const from = allFacilities.find((f) => f.id === road.fromFacilityId);
  const to = allFacilities.find((f) => f.id === road.toFacilityId);
  if (!from || !to) return [];
  return [
    { lat: from.lat, lng: from.lng },
    { lat: to.lat, lng: to.lng },
  ];
}

export function buildDetailedPolyline(
  result: ShortestPathResult,
  allRoads: Road[],
  allFacilities: Facility[]
): Array<{ lat: number; lng: number }> {
  void allFacilities;

  const roadMap = new Map<string, Road>();
  for (const r of allRoads) {
    roadMap.set(`${r.fromFacilityId}->${r.toFacilityId}`, r);
    if (r.isBidirectional) {
      roadMap.set(`${r.toFacilityId}->${r.fromFacilityId}`, r);
    }
  }

  const detailedPoints: Array<{ lat: number; lng: number }> = [];
  const path = result.path;

  for (let i = 0; i < path.length; i++) {
    if (i === 0) {
      detailedPoints.push({ lat: path[i].lat, lng: path[i].lng });
      continue;
    }

    const key = `${path[i - 1].id}->${path[i].id}`;
    const road = roadMap.get(key);

    if (road?.polyline && road.polyline.length > 2) {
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

export function clearRouteCache(): void {
  graphEngine.clear();
}
