import { query, withTransaction } from '../db';
import type { Facility } from '../types';

function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function rowToFacility(r: any): Facility {
  return {
    id: r.id,
    destinationId: r.destination_id,
    name: r.name,
    category: r.category,
    lat: asNumber(r.lat),
    lng: asNumber(r.lng),
    floor: r.floor == null ? undefined : asNumber(r.floor),
    buildingId: r.building_id,
    hotScore: asNullableNumber(r.hot_score),
    isOpen: Boolean(r.is_open),
    is_gate: Boolean(r.is_gate),
  };
}

export async function findFacilities(filters: {
  destinationId?: string; category?: string; isGate?: boolean; search?: string;
  limit: number; offset: number;
}): Promise<{ data: Facility[]; total: number }> {
  let where = 'WHERE 1=1';
  const params: any[] = [];

  if (filters.destinationId) { where += ' AND destination_id = ?'; params.push(filters.destinationId); }
  if (filters.category) {
    const categories = filters.category.split(',').map((item) => item.trim()).filter(Boolean);
    if (categories.length === 1) {
      where += ' AND category = ?';
      params.push(categories[0]);
    } else if (categories.length > 1) {
      where += ` AND category IN (${categories.map(() => '?').join(', ')})`;
      params.push(...categories);
    }
  }
  if (filters.isGate !== undefined) { where += ' AND is_gate = ?'; params.push(Number(filters.isGate)); }
  if (filters.search) { where += ' AND name LIKE ?'; params.push(`%${filters.search}%`); }

  const totalRows = await query(`SELECT COUNT(*) as total FROM facilities ${where}`, params);
  const total = asNumber((totalRows as any[])[0]?.total);
  const rows = await query(
    `SELECT * FROM facilities ${where} ORDER BY hot_score DESC LIMIT ${filters.limit} OFFSET ${filters.offset}`,
    params
  );
  return { data: (rows as any[]).map(rowToFacility), total };
}

export async function findFacilityById(id: string): Promise<Facility | null> {
  const rows = await query('SELECT * FROM facilities WHERE id = ?', [id]);
  return rows.length ? rowToFacility((rows as any[])[0]) : null;
}

export async function createFacility(f: Facility & { isGate?: boolean }): Promise<void> {
  await query(
    `INSERT INTO facilities (id, destination_id, name, category, lat, lng, floor, building_id, hot_score, is_open, is_gate)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      f.id,
      f.destinationId,
      f.name,
      f.category || 'other',
      f.lat,
      f.lng,
      f.floor ?? null,
      f.buildingId ?? null,
      f.hotScore ?? null,
      f.isOpen !== false ? 1 : 0,
      f.isGate ? 1 : 0,
    ]
  );
}

export async function updateFacility(id: string, f: Facility & { isGate?: boolean }): Promise<void> {
  await query(
    `UPDATE facilities SET destination_id=?, name=?, category=?, lat=?, lng=?, floor=?, building_id=?, hot_score=?, is_open=?, is_gate=? WHERE id=?`,
    [
      f.destinationId,
      f.name,
      f.category || 'other',
      f.lat,
      f.lng,
      f.floor ?? null,
      f.buildingId ?? null,
      f.hotScore ?? null,
      f.isOpen !== false ? 1 : 0,
      f.isGate ? 1 : 0,
      id,
    ]
  );
}

export async function deleteFacilityCascade(id: string): Promise<void> {
  await withTransaction(async (conn) => {
    await conn.execute('DELETE FROM roads WHERE from_facility_id = ? OR to_facility_id = ?', [id, id]);
    await conn.execute('UPDATE foods SET facility_id = NULL WHERE facility_id = ?', [id]);
    await conn.execute('DELETE FROM facilities WHERE id = ?', [id]);
  });
}
