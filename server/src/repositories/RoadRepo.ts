import { query } from '../db';
import type { Road } from '@tracel/types';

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
    transportTypes: safeJson(r.transport_types),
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

export async function createRoad(r: Road): Promise<void> {
  await query(
    `INSERT INTO roads (id, destination_id, name, from_facility_id, to_facility_id, distance, transport_types, is_bidirectional, polyline)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [r.id, r.destinationId, r.name || '', r.fromFacilityId, r.toFacilityId,
     r.distance || 0, JSON.stringify(r.transportTypes || []),
     r.isBidirectional !== false ? 1 : 0,
     r.polyline ? JSON.stringify(r.polyline) : null]
  );
}

export async function updateRoad(id: string, r: Road): Promise<void> {
  await query(
    `UPDATE roads SET destination_id=?, name=?, from_facility_id=?, to_facility_id=?, distance=?, transport_types=?, is_bidirectional=?, polyline=? WHERE id=?`,
    [r.destinationId, r.name || '', r.fromFacilityId, r.toFacilityId,
     r.distance || 0, JSON.stringify(r.transportTypes || []),
     r.isBidirectional !== false ? 1 : 0,
     r.polyline ? JSON.stringify(r.polyline) : null, id]
  );
}

export async function deleteRoad(id: string): Promise<void> {
  await query('DELETE FROM roads WHERE id = ?', [id]);
}
