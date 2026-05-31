import { execute, query, withTransaction } from '../db';
import type { Destination } from '../types';

function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function rowToDestination(r: any, tags: string[]): Destination {
  return {
    id: r.id,
    name: r.name,
    type: r.type,
    category: r.category,
    tags,
    description: r.description,
    coverImage: r.cover_image,
    coverImageLandscape: r.cover_image_landscape || r.cover_image,
    coverImageSquare: r.cover_image_square || r.cover_image,
    location: {
      lat: asNumber(r.lat),
      lng: asNumber(r.lng),
      address: r.address,
      city: r.city,
    },
    hotScore: asNullableNumber(r.hot_score),
    rating: asNullableNumber(r.rating),
    ratingCount: asNullableNumber(r.rating_count),
    visitCount: asNullableNumber(r.visit_count),
  };
}

export async function findDestinations(filters: {
  search?: string; type?: string; city?: string; tag?: string;
  limit: number; offset: number;
}): Promise<{ data: Destination[]; total: number }> {
  let where = 'WHERE 1=1';
  const params: any[] = [];

  if (filters.search) { where += ' AND d.name LIKE ?'; params.push(`%${filters.search}%`); }
  if (filters.type) { where += ' AND d.type = ?'; params.push(filters.type); }
  if (filters.city) { where += ' AND d.city = ?'; params.push(filters.city); }
  if (filters.tag) { where += ' AND d.id IN (SELECT destination_id FROM destination_tags WHERE tag = ?)'; params.push(filters.tag); }

  const totalRows = await query(`SELECT COUNT(*) as total FROM destinations d ${where}`, params);
  const total = asNumber((totalRows as any[])[0]?.total);

  const rows = await query(
    `SELECT d.* FROM destinations d ${where} ORDER BY d.hot_score DESC LIMIT ${filters.limit} OFFSET ${filters.offset}`,
    params
  );

  const ids = (rows as any[]).map((r) => r.id);
  const tagsMap: Record<string, string[]> = {};
  if (ids.length > 0) {
    const tagRows = await query(`SELECT destination_id, tag FROM destination_tags WHERE destination_id IN (?)`, [ids]);
    for (const t of tagRows as any[]) {
      (tagsMap[t.destination_id] ??= []).push(t.tag);
    }
  }

  return { data: (rows as any[]).map((r) => rowToDestination(r, tagsMap[r.id] || [])), total };
}

export async function findDestinationById(id: string): Promise<Destination | null> {
  const rows = await query('SELECT * FROM destinations WHERE id = ?', [id]);
  if (!rows.length) return null;
  const tags = await query('SELECT tag FROM destination_tags WHERE destination_id = ?', [id]);
  return rowToDestination((rows as any[])[0], (tags as any[]).map((t) => t.tag));
}

export async function createDestination(d: Destination): Promise<void> {
  await query(
    `INSERT INTO destinations (id, name, type, category, description, cover_image, cover_image_landscape, cover_image_square, lat, lng, address, city, hot_score, rating, rating_count, visit_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      d.id,
      d.name,
      d.type,
      d.category || '',
      d.description || '',
      d.coverImage || '',
      d.coverImageLandscape || d.coverImage || '',
      d.coverImageSquare || d.coverImage || '',
      d.location?.lat || 0,
      d.location?.lng || 0,
      d.location?.address || '',
      d.location?.city || '',
      null,
      d.rating ?? null,
      d.ratingCount ?? null,
      d.visitCount ?? null,
    ]
  );
  for (const tag of d.tags ?? []) {
    await query('INSERT IGNORE INTO destination_tags (destination_id, tag) VALUES (?, ?)', [d.id, tag]);
  }
}

export async function updateDestination(id: string, d: Destination): Promise<boolean> {
  return withTransaction(async (conn) => {
    const [result] = await conn.execute(
      `UPDATE destinations SET name=?, type=?, category=?, description=?, cover_image=?, cover_image_landscape=?, cover_image_square=?,
       lat=?, lng=?, address=?, city=?, visit_count=? WHERE id=?`,
      [
        d.name,
        d.type,
        d.category || '',
        d.description || '',
        d.coverImage || '',
        d.coverImageLandscape || d.coverImage || '',
        d.coverImageSquare || d.coverImage || '',
        d.location?.lat || 0,
        d.location?.lng || 0,
        d.location?.address || '',
        d.location?.city || '',
        d.visitCount ?? null,
        id,
      ]
    );

    const affectedRows = (result as any).affectedRows ?? 0;
    if (affectedRows === 0) return false;

    await conn.execute('DELETE FROM destination_tags WHERE destination_id = ?', [id]);
    for (const tag of d.tags ?? []) {
      await conn.execute('INSERT INTO destination_tags (destination_id, tag) VALUES (?, ?)', [id, tag]);
    }

    return true;
  });
}

export async function deleteDestination(id: string): Promise<boolean> {
  const result = await execute('DELETE FROM destinations WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

export async function incrementDestinationView(id: string): Promise<number> {
  const result = await execute(
    'UPDATE destinations SET hot_score = COALESCE(hot_score, 0) + 1, visit_count = COALESCE(visit_count, 0) + 1 WHERE id = ?',
    [id]
  );
  return result.affectedRows;
}

export async function findDestinationRatingMeta(id: string): Promise<{ rating: number | null; ratingCount: number }> {
  const rows = await query<{ rating: number | null; rating_count: number | null }>(
    'SELECT rating, rating_count FROM destinations WHERE id = ? LIMIT 1',
    [id]
  );
  if (!rows.length) return { rating: null, ratingCount: -1 };
  return {
    rating: rows[0].rating,
    ratingCount: Number(rows[0].rating_count ?? 0),
  };
}

export async function updateDestinationRating(id: string, rating: number, ratingCount: number): Promise<void> {
  await execute('UPDATE destinations SET rating = ?, rating_count = ? WHERE id = ?', [rating, ratingCount, id]);
}
