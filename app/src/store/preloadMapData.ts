import type { Facility, Road } from '../types';
import { facilitiesApi, roadsApi } from '../api';
import { DESTINATIONS, FOODS } from '../data/mockData';

let _facilities: Facility[] | null = null;
let _roads: Road[] | null = null;
let _loadPromise: Promise<{ facilities: Facility[]; roads: Road[] }> | null = null;

export async function preloadMapData(): Promise<{ facilities: Facility[]; roads: Road[] }> {
  if (_facilities && _roads) return { facilities: _facilities, roads: _roads };
  if (_loadPromise) return _loadPromise;
  _loadPromise = (async () => {
    const [facRes, roadRes] = await Promise.all([
      facilitiesApi.list({ limit: 1000 }),
      // roads 按需加载，此处仅预热设施
      Promise.resolve({ data: [] as Road[] }),
    ]);
    _facilities = facRes.data;
    _roads = roadRes.data;
    _loadPromise = null;
    return { facilities: _facilities, roads: _roads };
  })();
  return _loadPromise;
}

export async function loadRoadsByDestination(destinationId: string): Promise<Road[]> {
  if (_roads?.length) return _roads.filter(r => r.destinationId === destinationId);
  const res = await roadsApi.listByDestination(destinationId);
  // 合并到缓存
  const existing = _roads ?? [];
  const ids = new Set(existing.map(r => r.id));
  _roads = [...existing, ...res.data.filter(r => !ids.has(r.id))];
  return res.data;
}

export function getFacilities(): Facility[] { return _facilities ?? []; }
export function getRoads(): Road[] { return _roads ?? []; }

// ===== admin 计数器 =====
const maxId = (arr: { id: string }[], prefix: string) =>
  arr.reduce((max, item) => {
    const num = parseInt(item.id.replace(prefix, ''), 10);
    return isNaN(num) ? max : Math.max(max, num);
  }, 0);

let adminDestCounter = maxId(DESTINATIONS, 'dest-');
let adminFacCounter = 0;
let adminFoodCounter = maxId(FOODS, 'food-');
let adminRoadCounter = 0;

export function ensureAdminCounters() {
  if (adminFacCounter === 0 && getFacilities().length > 0) {
    adminFacCounter = maxId(getFacilities(), 'fac-');
    adminRoadCounter = maxId(getRoads(), 'road-');
  }
}

export function getAdminDestCounter() { return adminDestCounter; }
export function setAdminDestCounter(v: number) { adminDestCounter = v; }
export function getAdminFacCounter() { return adminFacCounter; }
export function setAdminFacCounter(v: number) { adminFacCounter = v; }
export function getAdminFoodCounter() { return adminFoodCounter; }
export function setAdminFoodCounter(v: number) { adminFoodCounter = v; }
export function getAdminRoadCounter() { return adminRoadCounter; }
export function setAdminRoadCounter(v: number) { adminRoadCounter = v; }
