import { execute, query } from '../db';
import type { TourRouteRow } from '../mappers/tourRouteMapper';

export async function countTourRoutes(filters: {
  destinationId?: string;
  type?: string;
}): Promise<number> {
  let where = 'WHERE 1=1';
  const params: unknown[] = [];
  if (filters.destinationId) {
    where += ' AND destination_id = ?';
    params.push(filters.destinationId);
  }
  if (filters.type) {
    where += ' AND type = ?';
    params.push(filters.type);
  }
  const rows = await query<{ total: number }>(`SELECT COUNT(*) as total FROM tour_routes ${where}`, params);
  return rows[0]?.total ?? 0;
}

export async function findTourRoutes(filters: {
  destinationId?: string;
  type?: string;
  limit: number;
  offset: number;
}): Promise<TourRouteRow[]> {
  let where = 'WHERE 1=1';
  const params: unknown[] = [];
  if (filters.destinationId) {
    where += ' AND destination_id = ?';
    params.push(filters.destinationId);
  }
  if (filters.type) {
    where += ' AND type = ?';
    params.push(filters.type);
  }
  return query<TourRouteRow>(
    `SELECT * FROM tour_routes ${where} ORDER BY hot_score DESC, id ASC LIMIT ${filters.limit} OFFSET ${filters.offset}`,
    params
  );
}

export async function findTourRouteById(id: string): Promise<TourRouteRow | null> {
  const rows = await query<TourRouteRow>('SELECT * FROM tour_routes WHERE id = ?', [id]);
  return rows.length > 0 ? rows[0] : null;
}

export async function createTourRoute(payload: {
  id: string;
  destinationId: string;
  type?: string;
  name: string;
  description?: string;
  stops?: unknown[];
  estimatedTime?: number;
  season?: string | null;
  hotScore?: number | null;
}): Promise<void> {
  await query(
    `INSERT INTO tour_routes (id, destination_id, type, name, description, stops, estimated_time, season, hot_score)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      payload.id,
      payload.destinationId,
      payload.type ?? 'custom',
      payload.name,
      payload.description ?? '',
      JSON.stringify(payload.stops ?? []),
      payload.estimatedTime ?? 0,
      payload.season ?? null,
      payload.hotScore ?? null,
    ]
  );
}

export async function updateTourRoute(
  id: string,
  payload: {
    destinationId: string;
    type?: string;
    name: string;
    description?: string;
    stops?: unknown[];
    estimatedTime?: number;
    season?: string | null;
    hotScore?: number | null;
  }
): Promise<number> {
  const result = await execute(
    `UPDATE tour_routes SET destination_id=?, type=?, name=?, description=?, stops=?, estimated_time=?, season=?, hot_score=? WHERE id=?`,
    [
      payload.destinationId,
      payload.type ?? 'custom',
      payload.name,
      payload.description ?? '',
      JSON.stringify(payload.stops ?? []),
      payload.estimatedTime ?? 0,
      payload.season ?? null,
      payload.hotScore ?? null,
      id,
    ]
  );
  return result.affectedRows;
}

export async function deleteTourRoute(id: string): Promise<number> {
  const result = await execute('DELETE FROM tour_routes WHERE id = ?', [id]);
  return result.affectedRows;
}
