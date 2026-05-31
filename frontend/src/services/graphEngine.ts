import { Graph, buildGraphFromRoads, buildGraphFromFacilities, dijkstra, aStar } from '../utils/algorithms';
import type { ShortestPathResult, TransportType, RouteStrategy, NavigationMode } from '../utils/algorithms';
import type { Facility, Road } from '../types';

interface GraphCacheEntry {
  snapshot: string;
  graph: Graph;
}

function fnv1aUpdate(hash: number, value: string): number {
  let h = hash;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildSnapshot(destinationId: string, facilities: Facility[], roads: Road[]): string {
  let hash = 2166136261;
  hash = fnv1aUpdate(hash, destinationId);

  for (const f of facilities) {
    if (f.destinationId !== destinationId) continue;
    hash = fnv1aUpdate(hash, `${f.id}|${f.lat}|${f.lng}|${f.floor ?? ''}|${f.isOpen ?? ''}`);
  }

  for (const r of roads) {
    if (r.destinationId !== destinationId) continue;
    hash = fnv1aUpdate(hash, `${r.id}|${r.fromFacilityId}|${r.toFacilityId}|${r.distance}|${r.congestionFactor ?? ''}|${JSON.stringify(r.congestionByMode ?? {})}|${r.isBidirectional}|${r.transportTypes.join(',')}`);
  }

  return `${destinationId}:${hash.toString(16)}:${facilities.length}:${roads.length}`;
}

export class GraphEngine {
  private dataVersion = 0;
  private graphCache = new Map<string, GraphCacheEntry>();
  private pathCache = new Map<string, ShortestPathResult | null>();

  invalidate(): void {
    this.dataVersion++;
    this.graphCache.clear();
    this.pathCache.clear();
  }

  clear(): void {
    this.graphCache.clear();
    this.pathCache.clear();
  }

  getVersion(): number {
    return this.dataVersion;
  }

  private ensureGraph(
    destinationId: string,
    allFacilities: Facility[],
    allRoads: Road[],
    transportType: TransportType = 'walk',
    navigationMode?: NavigationMode
  ): { graph: Graph; snapshot: string } {
    const modeKey = navigationMode ?? 'legacy';
    const snapshot = `${buildSnapshot(destinationId, allFacilities, allRoads)}|${transportType}|${modeKey}`;
    const cacheKey = `${destinationId}:${transportType}:${modeKey}`;
    const cached = this.graphCache.get(cacheKey);
    if (cached && cached.snapshot === snapshot) {
      return { graph: cached.graph, snapshot };
    }

    const facilities = allFacilities.filter((f) => f.destinationId === destinationId);
    const roads = allRoads.filter((r) => r.destinationId === destinationId);
    const graph = roads.length === 0
      ? buildGraphFromFacilities(facilities, 500)
      : buildGraphFromRoads(facilities, roads, transportType, navigationMode);

    this.graphCache.set(cacheKey, { graph, snapshot });
    return { graph, snapshot };
  }

  getGraph(
    destinationId: string,
    allFacilities: Facility[],
    allRoads: Road[],
    transportType: TransportType = 'walk',
    navigationMode?: NavigationMode
  ): Graph {
    return this.ensureGraph(destinationId, allFacilities, allRoads, transportType, navigationMode).graph;
  }

  planPath(
    destinationId: string,
    startId: string,
    endId: string,
    allFacilities: Facility[],
    allRoads: Road[],
    useAStar: boolean,
    transportType: TransportType = 'walk',
    strategy: RouteStrategy = 'fastest',
    navigationMode?: NavigationMode
  ): ShortestPathResult | null {
    const { graph, snapshot } = this.ensureGraph(destinationId, allFacilities, allRoads, transportType, navigationMode);
    const key = `${snapshot}|${startId}|${endId}|${useAStar ? 'a' : 'd'}|${strategy}`;

    if (this.pathCache.has(key)) {
      return this.pathCache.get(key) ?? null;
    }

    const result = useAStar
      ? aStar(graph, startId, endId, (a, b) => {
          const dx = (b.lng - a.lng) * 111320 * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180);
          const dy = (b.lat - a.lat) * 110540;
          return Math.sqrt(dx * dx + dy * dy);
        }, strategy)
      : dijkstra(graph, startId, endId, strategy);

    this.pathCache.set(key, result);
    return result;
  }
}

export const graphEngine = new GraphEngine();
