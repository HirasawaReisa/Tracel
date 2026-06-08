import { Graph, simpleDistance } from './graph';
import type { GraphEdge } from './graph';
import type { NavigationMode, TransportType } from './types';
import { estimateTransportTime, getTransportBaseSpeed, getTransportWaitTime } from './transport';

const COORD_KEY_SCALE = 1e7;
const POINT_EPS = 1e-7;
const T_EPS = 1e-6;

type GeoPoint = { lat: number; lng: number };

type RoadLike = {
  id?: string;
  fromFacilityId: string;
  toFacilityId: string;
  distance: number;
  congestionFactor?: number;
  congestionByMode?: Partial<Record<TransportType, number>>;
  transportTypes: TransportType[];
  isBidirectional: boolean;
  polyline?: Array<{ lat: number; lng: number }>;
};

type Segment = {
  roadId: string;
  transportType: TransportType;
  congestionFactor: number;
  isBidirectional: boolean;
  roadTotalDistance: number;
  roadTotalGeom: number;
  p1: GeoPoint;
  p2: GeoPoint;
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
  splitPoints: Array<{ t: number; point: GeoPoint; nodeId: string }>;
};

function coordKey(lat: number, lng: number): string {
  return `${Math.round(lat * COORD_KEY_SCALE)}:${Math.round(lng * COORD_KEY_SCALE)}`;
}

function nearlyEqual(a: number, b: number, eps = POINT_EPS): boolean {
  return Math.abs(a - b) <= eps;
}

function samePoint(a: GeoPoint, b: GeoPoint, eps = POINT_EPS): boolean {
  return nearlyEqual(a.lat, b.lat, eps) && nearlyEqual(a.lng, b.lng, eps);
}

function dedupeConsecutivePoints(points: GeoPoint[]): GeoPoint[] {
  if (points.length <= 1) return points;
  const result: GeoPoint[] = [points[0]];
  for (let i = 1; i < points.length; i += 1) {
    if (!samePoint(points[i], result[result.length - 1])) {
      result.push(points[i]);
    }
  }
  return result;
}

function bboxMayOverlap(a: Segment, b: Segment): boolean {
  if (a.maxLat < b.minLat || a.minLat > b.maxLat) return false;
  if (a.maxLng < b.minLng || a.minLng > b.maxLng) return false;
  return true;
}

function cross(ax: number, ay: number, bx: number, by: number): number {
  return ax * by - ay * bx;
}

function segmentIntersection(
  a1: GeoPoint,
  a2: GeoPoint,
  b1: GeoPoint,
  b2: GeoPoint
): { point: GeoPoint; t1: number; t2: number } | null {
  const rX = a2.lng - a1.lng;
  const rY = a2.lat - a1.lat;
  const sX = b2.lng - b1.lng;
  const sY = b2.lat - b1.lat;
  const qpX = b1.lng - a1.lng;
  const qpY = b1.lat - a1.lat;

  const rxs = cross(rX, rY, sX, sY);
  if (Math.abs(rxs) < POINT_EPS) return null;

  const t = cross(qpX, qpY, sX, sY) / rxs;
  const u = cross(qpX, qpY, rX, rY) / rxs;
  if (t < -T_EPS || t > 1 + T_EPS || u < -T_EPS || u > 1 + T_EPS) return null;

  return {
    point: {
      lat: a1.lat + t * rY,
      lng: a1.lng + t * rX,
    },
    t1: Math.min(1, Math.max(0, t)),
    t2: Math.min(1, Math.max(0, u)),
  };
}

function pushSplitPoint(seg: Segment, t: number, point: GeoPoint, nodeId: string): void {
  const existing = seg.splitPoints.find((x) => Math.abs(x.t - t) <= T_EPS);
  if (existing) return;
  seg.splitPoints.push({ t, point, nodeId });
}

function uniqueTransports(items: TransportType[]): TransportType[] {
  const seen = new Set<TransportType>();
  const out: TransportType[] = [];
  for (const item of items) {
    if (seen.has(item)) continue;
    seen.add(item);
    out.push(item);
  }
  return out;
}

function resolveModeTransports(
  available: TransportType[],
  navigationMode?: NavigationMode,
  fallbackPreferred: TransportType = 'walk'
): TransportType[] {
  const normalized = uniqueTransports(available.length > 0 ? available : ['walk']);
  const scopedSet = fallbackPreferred === 'shuttle'
    ? new Set<TransportType>(['walk', 'shuttle'])
    : fallbackPreferred === 'bicycle'
      ? new Set<TransportType>(['walk', 'bicycle'])
      : new Set<TransportType>(['walk', fallbackPreferred]);
  const scoped = normalized.filter((t) => scopedSet.has(t));
  switch (navigationMode) {
    case 'bicycle_only':
      return normalized.includes('bicycle') ? ['bicycle'] : [];
    case 'shuttle_only':
      return normalized.includes('shuttle') ? ['shuttle'] : [];
    case 'auto_fastest_mix':
      return scoped.length > 0 ? scoped : normalized;
    default:
      return normalized.includes(fallbackPreferred)
        ? [fallbackPreferred]
        : normalized.includes('walk')
          ? ['walk']
          : [normalized[0]];
  }
}

function pickCongestionFactor(road: RoadLike, transportType: TransportType): number {
  const modeFactor = road.congestionByMode?.[transportType];
  const raw = typeof modeFactor === 'number' ? modeFactor : road.congestionFactor ?? 1;
  return Math.min(1, Math.max(1e-3, raw));
}

export function buildGraphFromRoads(
  facilities: Array<{ id: string; name: string; lat: number; lng: number; floor?: number }>,
  roads: RoadLike[],
  preferredTransport: TransportType = 'walk',
  navigationMode?: NavigationMode
): Graph {
  const graph = new Graph();
  const facilityIds = new Set(facilities.map((f) => f.id));
  const facilityById = new Map(facilities.map((f) => [f.id, f] as const));

  const facilityCoordIndex = new Map<string, string[]>();
  for (const f of facilities) {
    const key = coordKey(f.lat, f.lng);
    const list = facilityCoordIndex.get(key);
    if (list) list.push(f.id);
    else facilityCoordIndex.set(key, [f.id]);
  }

  const dynamicNodes = new Map<string, { id: string; name: string; lat: number; lng: number; floor?: number }>();
  for (const fac of facilities) {
    dynamicNodes.set(fac.id, fac);
  }

  const syntheticNodeByCoord = new Map<string, string>();
  let syntheticCounter = 0;
  const registerNodeAtPoint = (point: GeoPoint, preferredId?: string): string => {
    if (preferredId) return preferredId;
    const key = coordKey(point.lat, point.lng);
    const facIds = facilityCoordIndex.get(key);
    if (facIds && facIds.length > 0) return facIds[0];

    const existing = syntheticNodeByCoord.get(key);
    if (existing) return existing;

    syntheticCounter += 1;
    const nodeId = `rn-${syntheticCounter}`;
    syntheticNodeByCoord.set(key, nodeId);
    dynamicNodes.set(nodeId, {
      id: nodeId,
      name: `路网节点-${syntheticCounter}`,
      lat: point.lat,
      lng: point.lng,
    });
    return nodeId;
  };

  const segments: Segment[] = [];

  for (let roadIdx = 0; roadIdx < roads.length; roadIdx += 1) {
    const road = roads[roadIdx];
    if (!facilityIds.has(road.fromFacilityId) || !facilityIds.has(road.toFacilityId)) continue;

    const available: TransportType[] = road.transportTypes?.length ? road.transportTypes : ['walk'];
    const activeTransports = resolveModeTransports(available, navigationMode, preferredTransport);
    if (activeTransports.length === 0) continue;

    const fromFac = facilityById.get(road.fromFacilityId);
    const toFac = facilityById.get(road.toFacilityId);
    if (!fromFac || !toFac) continue;

    const rawPoints: GeoPoint[] = [
      { lat: fromFac.lat, lng: fromFac.lng },
      ...(road.polyline ?? []),
      { lat: toFac.lat, lng: toFac.lng },
    ];
    const points = dedupeConsecutivePoints(rawPoints);
    if (points.length < 2) continue;

    let totalGeom = 0;
    for (let i = 1; i < points.length; i += 1) {
      totalGeom += simpleDistance(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
    }
    if (totalGeom <= 0) continue;

    const roadTotalDistance = road.distance > 0 ? road.distance : totalGeom;
    const roadId = road.id ?? `road-${roadIdx}`;

    for (const activeTransport of activeTransports) {
      const roadCongestion = pickCongestionFactor(road, activeTransport);
      for (let i = 1; i < points.length; i += 1) {
        const p1 = points[i - 1];
        const p2 = points[i];
        if (samePoint(p1, p2)) continue;

        const startNodeId = i === 1 ? road.fromFacilityId : registerNodeAtPoint(p1);
        const endNodeId = i === points.length - 1 ? road.toFacilityId : registerNodeAtPoint(p2);

        segments.push({
          roadId,
          transportType: activeTransport,
          congestionFactor: roadCongestion,
          isBidirectional: road.isBidirectional,
          roadTotalDistance,
          roadTotalGeom: totalGeom,
          p1,
          p2,
          minLat: Math.min(p1.lat, p2.lat),
          maxLat: Math.max(p1.lat, p2.lat),
          minLng: Math.min(p1.lng, p2.lng),
          maxLng: Math.max(p1.lng, p2.lng),
          splitPoints: [
            { t: 0, point: p1, nodeId: startNodeId },
            { t: 1, point: p2, nodeId: endNodeId },
          ],
        });
      }
    }
  }

  for (let i = 0; i < segments.length; i += 1) {
    for (let j = i + 1; j < segments.length; j += 1) {
      const a = segments[i];
      const b = segments[j];
      if (a.roadId === b.roadId) continue;
      if (!bboxMayOverlap(a, b)) continue;

      const inter = segmentIntersection(a.p1, a.p2, b.p1, b.p2);
      if (!inter) continue;

      const isAStart = inter.t1 <= T_EPS;
      const isAEnd = inter.t1 >= 1 - T_EPS;
      const isBStart = inter.t2 <= T_EPS;
      const isBEnd = inter.t2 >= 1 - T_EPS;

      const nodeId =
        isAStart ? a.splitPoints[0].nodeId :
        isAEnd ? a.splitPoints[a.splitPoints.length - 1].nodeId :
        isBStart ? b.splitPoints[0].nodeId :
        isBEnd ? b.splitPoints[b.splitPoints.length - 1].nodeId :
        registerNodeAtPoint(inter.point);

      pushSplitPoint(a, inter.t1, inter.point, nodeId);
      pushSplitPoint(b, inter.t2, inter.point, nodeId);
    }
  }

  for (const node of dynamicNodes.values()) {
    graph.addNode({
      id: node.id,
      name: node.name,
      lat: node.lat,
      lng: node.lng,
      floor: node.floor,
    });
  }

  for (const seg of segments) {
    const sorted = [...seg.splitPoints].sort((x, y) => x.t - y.t);
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      if (prev.nodeId === curr.nodeId) continue;

      const geomDist = simpleDistance(prev.point.lat, prev.point.lng, curr.point.lat, curr.point.lng);
      if (geomDist <= 0.001) continue;

      const distance = seg.roadTotalGeom > 0
        ? seg.roadTotalDistance * (geomDist / seg.roadTotalGeom)
        : geomDist;
      const baseSpeed = Math.max(1e-6, getTransportBaseSpeed(seg.transportType));
      const waitTime = getTransportWaitTime(seg.transportType);
      const driveTime = distance / (baseSpeed * seg.congestionFactor);

      const edge: GraphEdge = {
        from: prev.nodeId,
        to: curr.nodeId,
        distance,
        time: waitTime + driveTime,
        transportType: seg.transportType,
        roadId: seg.roadId,
      };

      if (seg.isBidirectional || seg.transportType === 'walk') graph.addEdge(edge);
      else graph.addDirectedEdge(edge);
    }
  }


  // --- Connect orphan facilities using spatial bucket (O(n)) ---
  const graphNodes = graph.getAllNodes();
  const orphans = facilities.filter((f) => !dynamicNodes.has(f.id));
  if (orphans.length > 0 && graphNodes.length > 0) {
    const GRID = 0.01;
    const grid = new Map<string, typeof graphNodes>();
    for (const node of graphNodes) {
      const kx = Math.floor(node.lat / GRID);
      const ky = Math.floor(node.lng / GRID);
      const key = kx + ':' + ky;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key)!.push(node);
    }
    for (const orphan of orphans) {
      const okx = Math.floor(orphan.lat / GRID);
      const oky = Math.floor(orphan.lng / GRID);
      let nearestDist = Infinity;
      let nearestId = '';
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const key = (okx + dx) + ':' + (oky + dy);
          const bucket = grid.get(key);
          if (!bucket) continue;
          for (const node of bucket) {
            const d = simpleDistance(orphan.lat, orphan.lng, node.lat, node.lng);
            if (d < nearestDist) { nearestDist = d; nearestId = node.id; }
          }
        }
      }
      if (nearestId && Number.isFinite(nearestDist) && nearestDist < 2000) {
        graph.addNode({ id: orphan.id, name: orphan.name, lat: orphan.lat, lng: orphan.lng, floor: (orphan as { floor?: number }).floor });
        const waitTime = getTransportWaitTime(preferredTransport);
        const baseSpeed = Math.max(1e-6, getTransportBaseSpeed(preferredTransport));
        graph.addEdge({ from: orphan.id, to: nearestId, distance: nearestDist, time: waitTime + nearestDist / baseSpeed, transportType: preferredTransport });
      }
    }
  }

  return graph;
}

export function buildGraphFromFacilities(
  facilities: Array<{ id: string; name: string; lat: number; lng: number; floor?: number }>,
  maxEdgeDistance: number = 500
): Graph {
  const graph = new Graph();

  for (const fac of facilities) {
    graph.addNode({
      id: fac.id,
      name: fac.name,
      lat: fac.lat,
      lng: fac.lng,
      floor: fac.floor,
    });
  }

  const nodes = graph.getAllNodes();
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dist = simpleDistance(nodes[i].lat, nodes[i].lng, nodes[j].lat, nodes[j].lng);
      if (dist <= maxEdgeDistance) {
        graph.addEdge({
          from: nodes[i].id,
          to: nodes[j].id,
          distance: dist,
          time: estimateTransportTime(dist, 'walk'),
          transportType: 'walk',
        });
      }
    }
  }

  return graph;
}
