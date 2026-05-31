import { execute, query } from '../db';
import type { Road } from '../types';
import { normalizeRoadCongestionByMode, normalizeRoadTransportTypes } from '../domain/roadTransport';

function safeJson(val: any): any {
  if (typeof val === 'object') return val;
  try { return JSON.parse(val); } catch { return val; }
}

function rowToRoad(r: any): Road {
  return {
    id: r.id,
    destinationId: r.destination_id,
    name: r.name,
    fromFacilityId: r.from_facility_id,
    toFacilityId: r.to_facility_id,
    distance: r.distance,
    congestionFactor: typeof r.congestion_factor === 'number' ? r.congestion_factor : 0.85,
    congestionByMode: r.congestion_by_mode ? normalizeRoadCongestionByMode(safeJson(r.congestion_by_mode)) : undefined,
    transportTypes: normalizeRoadTransportTypes(safeJson(r.transport_types)),
    isBidirectional: Boolean(r.is_bidirectional),
    polyline: r.polyline ? safeJson(r.polyline) : undefined,
  };
}

export async function findRoadsByDestination(destinationId: string): Promise<Road[]> {
  const rows = await query('SELECT * FROM roads WHERE destination_id = ?', [destinationId]);
  return (rows as any[]).map(rowToRoad);
}

export async function findRoadById(id: string): Promise<Road | null> {
  const rows = await query('SELECT * FROM roads WHERE id = ?', [id]);
  return rows.length ? rowToRoad((rows as any[])[0]) : null;
}

export async function findRoadConflicts(args: {
  destinationId: string;
  fromFacilityId: string;
  toFacilityId: string;
  excludeRoadId?: string;
}): Promise<string[]> {
  const rows = await query<{ id: string }>(
    'SELECT id FROM roads WHERE destination_id = ? AND ((from_facility_id = ? AND to_facility_id = ?) OR (from_facility_id = ? AND to_facility_id = ?))' +
      (args.excludeRoadId ? ' AND id <> ?' : ''),
    args.excludeRoadId
      ? [
          args.destinationId,
          args.fromFacilityId,
          args.toFacilityId,
          args.toFacilityId,
          args.fromFacilityId,
          args.excludeRoadId,
        ]
      : [
          args.destinationId,
          args.fromFacilityId,
          args.toFacilityId,
          args.toFacilityId,
          args.fromFacilityId,
        ]
  );
  return rows.map((row) => row.id);
}

export async function createRoad(r: Road): Promise<void> {
  const transportTypes = normalizeRoadTransportTypes(r.transportTypes);
  const congestionByMode = normalizeRoadCongestionByMode(r.congestionByMode);
  await query(
    `INSERT INTO roads (id, destination_id, name, from_facility_id, to_facility_id, distance, congestion_factor, congestion_by_mode, transport_types, is_bidirectional, polyline)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [r.id, r.destinationId, r.name || '', r.fromFacilityId, r.toFacilityId,
     r.distance || 0, r.congestionFactor ?? 0.85, congestionByMode ? JSON.stringify(congestionByMode) : null, JSON.stringify(transportTypes),
     r.isBidirectional !== false ? 1 : 0,
     r.polyline ? JSON.stringify(r.polyline) : null]
  );
}

export async function updateRoad(id: string, r: Road): Promise<void> {
  const transportTypes = normalizeRoadTransportTypes(r.transportTypes);
  const congestionByMode = normalizeRoadCongestionByMode(r.congestionByMode);
  await query(
    `UPDATE roads SET destination_id=?, name=?, from_facility_id=?, to_facility_id=?, distance=?, congestion_factor=?, congestion_by_mode=?, transport_types=?, is_bidirectional=?, polyline=? WHERE id=?`,
    [r.destinationId, r.name || '', r.fromFacilityId, r.toFacilityId,
     r.distance || 0, r.congestionFactor ?? 0.85, congestionByMode ? JSON.stringify(congestionByMode) : null, JSON.stringify(transportTypes),
     r.isBidirectional !== false ? 1 : 0,
     r.polyline ? JSON.stringify(r.polyline) : null, id]
  );
}

export async function deleteRoad(id: string): Promise<number> {
  const result = await execute('DELETE FROM roads WHERE id = ?', [id]);
  return result.affectedRows;
}
