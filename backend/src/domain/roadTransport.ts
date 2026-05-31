import type { RoadTransportType } from '../types';

const ROAD_TRANSPORT_SET = new Set<RoadTransportType>(['walk', 'bicycle', 'shuttle']);

export function normalizeRoadTransportTypes(value: unknown): RoadTransportType[] {
  const raw = Array.isArray(value) ? value : [];
  const filtered = raw.filter(
    (x): x is RoadTransportType => typeof x === 'string' && ROAD_TRANSPORT_SET.has(x as RoadTransportType)
  );
  const deduped = Array.from(new Set<RoadTransportType>(filtered));
  const withWalk: RoadTransportType[] = deduped.includes('walk') ? deduped : ['walk', ...deduped];
  return withWalk.length > 0 ? withWalk : ['walk'];
}

export function normalizeRoadCongestionByMode(value: unknown): Partial<Record<RoadTransportType, number>> | undefined {
  const obj = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const next: Partial<Record<RoadTransportType, number>> = {};
  for (const key of ['walk', 'bicycle', 'shuttle'] as const) {
    const raw = obj[key];
    if (typeof raw !== 'number' || !Number.isFinite(raw)) continue;
    next[key] = Math.min(1, Math.max(1e-3, raw));
  }
  return Object.keys(next).length > 0 ? next : undefined;
}
