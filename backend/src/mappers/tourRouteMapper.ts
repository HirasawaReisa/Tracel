type TourRouteRow = {
  id: string;
  destination_id: string;
  type: string;
  name: string;
  description: string;
  stops: string | unknown[];
  estimated_time: number;
  season: string | null;
  hot_score: number | null;
};

function safeJsonParse(val: unknown) {
  if (typeof val === 'object') return val;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return val;
    }
  }
  return val;
}

function asNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function toTourRoute(row: TourRouteRow) {
  return {
    id: row.id,
    destinationId: row.destination_id,
    type: row.type,
    name: row.name,
    description: row.description,
    stops: safeJsonParse(row.stops),
    estimatedTime: row.estimated_time,
    season: row.season,
    hotScore: asNullableNumber(row.hot_score),
  };
}

export type { TourRouteRow };
