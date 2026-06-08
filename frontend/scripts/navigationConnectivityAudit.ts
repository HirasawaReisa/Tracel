import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from '../../backend/node_modules/mysql2/promise';
import type { Facility, Road } from '../src/types';
import { isJunctionFacility } from '../src/utils/junction';

type DestinationRow = {
  id: string;
  name: string;
  type: 'scenic' | 'campus';
};

type FacilityRow = {
  id: string;
  destination_id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  floor: number | null;
  building_id: string | null;
  hot_score: number | null;
  is_open: number;
  is_gate: number;
};

type RoadRow = {
  id: string;
  destination_id: string;
  name: string;
  from_facility_id: string;
  to_facility_id: string;
  distance: number;
  congestion_factor: number | null;
  congestion_by_mode: string | object | null;
  transport_types: string | string[] | null;
  is_bidirectional: number;
  polyline: string | Array<{ lat: number; lng: number }> | null;
};

type DestinationAudit = {
  id: string;
  name: string;
  type: 'scenic' | 'campus';
  realFacilities: number;
  junctions: number;
  roads: number;
  components: number;
  largestComponentNodes: number;
  reachableRealFacilities: number;
  unreachableRealFacilities: number;
  unreachableSamples: Array<{ id: string; name: string; category: string }>;
};

type Point = { lat: number; lng: number };

type Segment = {
  roadId: string;
  p1: Point;
  p2: Point;
  n1: string;
  n2: string;
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
};

const COORD_KEY_SCALE = 1e7;
const POINT_EPS = 1e-7;
const T_EPS = 1e-6;
const GRID_SIZE = 0.002;

class DisjointSet {
  private parent = new Map<string, string>();
  private sizeByRoot = new Map<string, number>();

  add(id: string): void {
    if (this.parent.has(id)) return;
    this.parent.set(id, id);
    this.sizeByRoot.set(id, 1);
  }

  find(id: string): string {
    this.add(id);
    const parent = this.parent.get(id)!;
    if (parent === id) return id;
    const root = this.find(parent);
    this.parent.set(id, root);
    return root;
  }

  union(a: string, b: string): void {
    const rootA = this.find(a);
    const rootB = this.find(b);
    if (rootA === rootB) return;
    const sizeA = this.sizeByRoot.get(rootA) ?? 1;
    const sizeB = this.sizeByRoot.get(rootB) ?? 1;
    const [large, small, largeSize, smallSize] = sizeA >= sizeB
      ? [rootA, rootB, sizeA, sizeB]
      : [rootB, rootA, sizeB, sizeA];
    this.parent.set(small, large);
    this.sizeByRoot.set(large, largeSize + smallSize);
    this.sizeByRoot.delete(small);
  }

  roots(): string[] {
    for (const id of this.parent.keys()) this.find(id);
    return Array.from(new Set(this.parent.values()));
  }

  size(root: string): number {
    return this.sizeByRoot.get(this.find(root)) ?? 0;
  }
}

function readBackendEnv(): Record<string, string> {
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const envPath = path.resolve(scriptDir, '../../backend/.env');
  if (!fs.existsSync(envPath)) return {};
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(envPath, 'utf-8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 0) continue;
    out[trimmed.slice(0, eq)] = trimmed.slice(eq + 1);
  }
  return out;
}

function parseJson<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback;
  if (typeof value === 'object') return value as T;
  try {
    return JSON.parse(String(value)) as T;
  } catch {
    return fallback;
  }
}

function toFacility(row: FacilityRow): Facility {
  return {
    id: row.id,
    destinationId: row.destination_id,
    name: row.name,
    category: row.category,
    lat: Number(row.lat),
    lng: Number(row.lng),
    floor: row.floor ?? undefined,
    buildingId: row.building_id ?? undefined,
    hotScore: row.hot_score ?? undefined,
    isOpen: Boolean(row.is_open),
    is_gate: Boolean(row.is_gate),
    isGate: Boolean(row.is_gate),
  };
}

function toRoad(row: RoadRow): Road {
  return {
    id: row.id,
    destinationId: row.destination_id,
    name: row.name,
    fromFacilityId: row.from_facility_id,
    toFacilityId: row.to_facility_id,
    distance: Number(row.distance || 0),
    congestionFactor: Number(row.congestion_factor ?? 0.85),
    congestionByMode: parseJson(row.congestion_by_mode, undefined),
    transportTypes: parseJson(row.transport_types, ['walk']) as Road['transportTypes'],
    isBidirectional: Boolean(row.is_bidirectional),
    polyline: parseJson(row.polyline, undefined),
  };
}

function coordKey(lat: number, lng: number): string {
  return `${Math.round(lat * COORD_KEY_SCALE)}:${Math.round(lng * COORD_KEY_SCALE)}`;
}

function pointNodeId(point: Point, coordToFacility: Map<string, string[]>): string {
  return coordToFacility.get(coordKey(point.lat, point.lng))?.[0] ?? `coord:${coordKey(point.lat, point.lng)}`;
}

function samePoint(a: Point, b: Point): boolean {
  return Math.abs(a.lat - b.lat) <= POINT_EPS && Math.abs(a.lng - b.lng) <= POINT_EPS;
}

function dedupeConsecutivePoints(points: Point[]): Point[] {
  const result: Point[] = [];
  for (const point of points) {
    if (result.length === 0 || !samePoint(point, result[result.length - 1])) result.push(point);
  }
  return result;
}

function bboxMayOverlap(a: Segment, b: Segment): boolean {
  return !(a.maxLat < b.minLat || a.minLat > b.maxLat || a.maxLng < b.minLng || a.minLng > b.maxLng);
}

function cross(ax: number, ay: number, bx: number, by: number): number {
  return ax * by - ay * bx;
}

function segmentIntersection(
  a1: Point,
  a2: Point,
  b1: Point,
  b2: Point
): { point: Point; t1: number; t2: number } | null {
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
    point: { lat: a1.lat + t * rY, lng: a1.lng + t * rX },
    t1: Math.min(1, Math.max(0, t)),
    t2: Math.min(1, Math.max(0, u)),
  };
}

function nodeAtIntersection(segment: Segment, t: number, point: Point): string {
  if (t <= T_EPS) return segment.n1;
  if (t >= 1 - T_EPS) return segment.n2;
  return `coord:${coordKey(point.lat, point.lng)}`;
}

function usesWalkRoad(road: Road): boolean {
  const transports = road.transportTypes?.length ? road.transportTypes : ['walk'];
  return transports.includes('walk');
}

function buildSegments(facilities: Facility[], roads: Road[], dsu: DisjointSet): Segment[] {
  const facilityIds = new Set(facilities.map((facility) => facility.id));
  const facilityById = new Map(facilities.map((facility) => [facility.id, facility]));
  const coordToFacility = new Map<string, string[]>();

  for (const facility of facilities) {
    dsu.add(facility.id);
    const key = coordKey(facility.lat, facility.lng);
    const list = coordToFacility.get(key);
    if (list) list.push(facility.id);
    else coordToFacility.set(key, [facility.id]);
  }

  const segments: Segment[] = [];
  for (const road of roads) {
    if (!usesWalkRoad(road)) continue;
    if (!facilityIds.has(road.fromFacilityId) || !facilityIds.has(road.toFacilityId)) continue;
    const from = facilityById.get(road.fromFacilityId);
    const to = facilityById.get(road.toFacilityId);
    if (!from || !to) continue;

    const points = dedupeConsecutivePoints([
      { lat: from.lat, lng: from.lng },
      ...(road.polyline ?? []),
      { lat: to.lat, lng: to.lng },
    ]);
    for (let index = 1; index < points.length; index += 1) {
      const p1 = points[index - 1];
      const p2 = points[index];
      if (samePoint(p1, p2)) continue;
      const n1 = index === 1 ? road.fromFacilityId : pointNodeId(p1, coordToFacility);
      const n2 = index === points.length - 1 ? road.toFacilityId : pointNodeId(p2, coordToFacility);
      dsu.union(n1, n2);
      segments.push({
        roadId: road.id,
        p1,
        p2,
        n1,
        n2,
        minLat: Math.min(p1.lat, p2.lat),
        maxLat: Math.max(p1.lat, p2.lat),
        minLng: Math.min(p1.lng, p2.lng),
        maxLng: Math.max(p1.lng, p2.lng),
      });
    }
  }

  return segments;
}

function gridKey(x: number, y: number): string {
  return `${x}:${y}`;
}

function connectRoadIntersections(segments: Segment[], dsu: DisjointSet): void {
  const grid = new Map<string, number[]>();
  const seenPairs = new Set<string>();

  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    const minX = Math.floor(segment.minLng / GRID_SIZE);
    const maxX = Math.floor(segment.maxLng / GRID_SIZE);
    const minY = Math.floor(segment.minLat / GRID_SIZE);
    const maxY = Math.floor(segment.maxLat / GRID_SIZE);

    for (let x = minX; x <= maxX; x += 1) {
      for (let y = minY; y <= maxY; y += 1) {
        const key = gridKey(x, y);
        for (const otherIndex of grid.get(key) ?? []) {
          const pairKey = otherIndex < index ? `${otherIndex}:${index}` : `${index}:${otherIndex}`;
          if (seenPairs.has(pairKey)) continue;
          seenPairs.add(pairKey);

          const other = segments[otherIndex];
          if (other.roadId === segment.roadId || !bboxMayOverlap(segment, other)) continue;
          const intersection = segmentIntersection(segment.p1, segment.p2, other.p1, other.p2);
          if (!intersection) continue;
          const segmentNode = nodeAtIntersection(segment, intersection.t1, intersection.point);
          const otherNode = nodeAtIntersection(other, intersection.t2, intersection.point);
          dsu.union(segmentNode, otherNode);
          dsu.union(segmentNode, segment.n1);
          dsu.union(otherNode, other.n1);
        }

        const bucket = grid.get(key);
        if (bucket) bucket.push(index);
        else grid.set(key, [index]);
      }
    }
  }
}

function auditDestination(destination: DestinationRow, facilities: Facility[], roads: Road[]): DestinationAudit {
  const dsu = new DisjointSet();
  const segments = buildSegments(facilities, roads, dsu);
  connectRoadIntersections(segments, dsu);

  const realFacilities = facilities.filter((facility) => !isJunctionFacility(facility));
  const roots = dsu.roots();
  const realFacilitiesByRoot = new Map<string, number>();
  for (const facility of realFacilities) {
    const root = dsu.find(facility.id);
    realFacilitiesByRoot.set(root, (realFacilitiesByRoot.get(root) ?? 0) + 1);
  }
  let largestRoot = roots[0] ?? '';
  let largestComponentNodes = 0;
  let maxReachableRealFacilities = -1;
  for (const root of roots) {
    const reachableReal = realFacilitiesByRoot.get(root) ?? 0;
    const size = dsu.size(root);
    if (
      reachableReal > maxReachableRealFacilities ||
      (reachableReal === maxReachableRealFacilities && size > largestComponentNodes)
    ) {
      largestRoot = root;
      largestComponentNodes = size;
      maxReachableRealFacilities = reachableReal;
    }
  }

  let reachableRealFacilities = 0;
  const unreachableSamples: DestinationAudit['unreachableSamples'] = [];
  for (const facility of realFacilities) {
    if (dsu.find(facility.id) === largestRoot) {
      reachableRealFacilities += 1;
      continue;
    }
    if (unreachableSamples.length < 10) {
      unreachableSamples.push({ id: facility.id, name: facility.name, category: facility.category });
    }
  }

  return {
    id: destination.id,
    name: destination.name,
    type: destination.type,
    realFacilities: realFacilities.length,
    junctions: facilities.length - realFacilities.length,
    roads: roads.length,
    components: roots.length,
    largestComponentNodes,
    reachableRealFacilities,
    unreachableRealFacilities: realFacilities.length - reachableRealFacilities,
    unreachableSamples,
  };
}

async function main() {
  const outputArg = process.argv.find((arg) => arg.startsWith('--out='));
  const outputPath = outputArg ? path.resolve(process.cwd(), outputArg.slice('--out='.length)) : null;
  const env = { ...readBackendEnv(), ...process.env };
  const conn = await mysql.createConnection({
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '123456',
    database: env.DB_NAME || 'tracel',
    charset: 'utf8mb4',
  });

  const [destinationRows] = await conn.query('SELECT id, name, type FROM destinations ORDER BY id');
  const [facilityRows] = await conn.query('SELECT * FROM facilities ORDER BY destination_id, id');
  const [roadRows] = await conn.query('SELECT * FROM roads ORDER BY destination_id, id');
  await conn.end();

  const facilitiesByDestination = new Map<string, Facility[]>();
  for (const row of facilityRows as FacilityRow[]) {
    const facility = toFacility(row);
    const list = facilitiesByDestination.get(facility.destinationId);
    if (list) list.push(facility);
    else facilitiesByDestination.set(facility.destinationId, [facility]);
  }

  const roadsByDestination = new Map<string, Road[]>();
  for (const row of roadRows as RoadRow[]) {
    const road = toRoad(row);
    const list = roadsByDestination.get(road.destinationId);
    if (list) list.push(road);
    else roadsByDestination.set(road.destinationId, [road]);
  }

  const audits = (destinationRows as DestinationRow[]).map((destination) => auditDestination(
    destination,
    facilitiesByDestination.get(destination.id) ?? [],
    roadsByDestination.get(destination.id) ?? []
  ));

  const problematic = audits.filter((item) => item.unreachableRealFacilities > 0);
  const report = {
    generatedAt: new Date().toISOString(),
    totalDestinations: audits.length,
    connectedDestinations: audits.length - problematic.length,
    problematicDestinations: problematic.length,
    topProblems: [...problematic]
      .sort((a, b) => b.unreachableRealFacilities - a.unreachableRealFacilities)
      .slice(0, 20),
    destinations: audits,
  };

  console.log(`导航连通性审计完成：${report.connectedDestinations}/${report.totalDestinations} 个目的地道路图完整连通`);
  console.log(`存在不可达真实设施的目的地：${report.problematicDestinations}`);
  for (const item of report.topProblems.slice(0, 10)) {
    console.log(`${item.id} ${item.name}: 不可达 ${item.unreachableRealFacilities}/${item.realFacilities}，连通分量 ${item.components}，道路 ${item.roads}`);
  }

  if (outputPath) {
    fs.writeFileSync(outputPath, JSON.stringify(report, null, 2), 'utf-8');
    console.log(`报告已写入：${outputPath}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
