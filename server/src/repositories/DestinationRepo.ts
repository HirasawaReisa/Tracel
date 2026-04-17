import { query } from '../db';
import type { Destination } from '@tracel/types';

/** 将数据库行映射为 Destination 类型 */
function rowToDestination(r: any, tags: string[]): Destination {
  return {
    id: r.id,
    name: r.name,
    type: r.type,
    category: r.category,
    tags,
    description: r.description,
    coverImage: r.cover_image,
    location: { lat: r.lat, lng: r.lng, address: r.address, city: r.city },
    hotScore: r.hot_score,
    rating: r.rating,
    ratingCount: r.rating_count,
    visitCount: r.visit_count,
  };
}

export async function findDestinations(filters: {
  search?: string; type?: string; city?: string; tag?: string;
  limit: number; offset: number;
}): Promise<{ data: Destination[]; total: number }> {
  let where = 'WHERE 1=1';
  const params: any[] = [];

  if (filters.search) { where += ' AND d.name LIKE ?'; params.push(`%${filters.search}%`); }
  if (filters.type)   { where += ' AND d.type = ?';    params.push(filters.type); }
  if (filters.city)   { where += ' AND d.city = ?';    params.push(filters.city); }
  if (filters.tag)    { where += ' AND d.id IN (SELECT destination_id FROM destination_tags WHERE tag = ?)'; params.push(filters.tag); }

  const totalRows = await query(`SELECT COUNT(*) as total FROM destinations d ${where}`, params);
  const total = (totalRows as any[])[0]?.total || 0;

  const rows = await query(
    `SELECT d.* FROM destinations d ${where} ORDER BY d.hot_score DESC LIMIT ${filters.limit} OFFSET ${filters.offset}`,
    params
  );

  const ids = (rows as any[]).map(r => r.id);
  let tagsMap: Record<string, string[]> = {};
  if (ids.length > 0) {
    const tagRows = await query(`SELECT destination_id, tag FROM destination_tags WHERE destination_id IN (?)`, [ids]);
    for (const t of tagRows as any[]) {
      (tagsMap[t.destination_id] ??= []).push(t.tag);
    }
  }

  return { data: (rows as any[]).map(r => rowToDestination(r, tagsMap[r.id] || [])), total };
}

export async function findDestinationById(id: string): Promise<Destination | null> {
  const rows = await query('SELECT * FROM destinations WHERE id = ?', [id]);
  if (!rows.length) return null;
  const tags = await query('SELECT tag FROM destination_tags WHERE destination_id = ?', [id]);
  return rowToDestination((rows as any[])[0], (tags as any[]).map(t => t.tag));
}

export async function createDestination(d: Destination): Promise<void> {
  await query(
    `INSERT INTO destinations (id, name, type, category, description, cover_image, lat, lng, address, city, hot_score, rating, rating_count, visit_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [d.id, d.name, d.type, d.category || '', d.description || '', d.coverImage || '',
     d.location?.lat || 0, d.location?.lng || 0, d.location?.address || '', d.location?.city || '',
     d.hotScore || 0, d.rating || 0, d.ratingCount || 0, d.visitCount || 0]
  );
  for (const tag of d.tags ?? []) {
    await query('INSERT IGNORE INTO destination_tags (destination_id, tag) VALUES (?, ?)', [d.id, tag]);
  }
}

export async function updateDestination(id: string, d: Destination): Promise<void> {
  await query(
    `UPDATE destinations SET name=?, type=?, category=?, description=?, cover_image=?,
     lat=?, lng=?, address=?, city=?, hot_score=?, rating=?, rating_count=?, visit_count=? WHERE id=?`,
    [d.name, d.type, d.category || '', d.description || '', d.coverImage || '',
     d.location?.lat || 0, d.location?.lng || 0, d.location?.address || '', d.location?.city || '',
     d.hotScore || 0, d.rating || 0, d.ratingCount || 0, d.visitCount || 0, id]
  );
  if (d.tags) {
    await query('DELETE FROM destination_tags WHERE destination_id = ?', [id]);
    for (const tag of d.tags) {
      await query('INSERT INTO destination_tags (destination_id, tag) VALUES (?, ?)', [id, tag]);
    }
  }
}

export async function deleteDestination(id: string): Promise<void> {
  await query('DELETE FROM destinations WHERE id = ?', [id]);
}
