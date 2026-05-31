import type { ResultSetHeader } from 'mysql2/promise';
import { execute, query } from '../db';
import type { FoodRow } from '../mappers/foodMapper';

export async function ensureUserExists(userId: string): Promise<boolean> {
  const rows = await query<{ id: string }>('SELECT id FROM users WHERE id = ? LIMIT 1', [userId]);
  return rows.length > 0;
}

export async function countFoods(destinationId?: string): Promise<number> {
  let where = 'WHERE 1=1';
  const params: unknown[] = [];
  if (destinationId) {
    where += ' AND destination_id = ?';
    params.push(destinationId);
  }
  const rows = await query<{ total: number }>(`SELECT COUNT(*) as total FROM foods ${where}`, params);
  return rows[0]?.total ?? 0;
}

export async function findFoods(args: {
  destinationId?: string;
  userId?: string;
  limit: number;
  offset: number;
}): Promise<FoodRow[]> {
  let where = 'WHERE 1=1';
  const params: unknown[] = [];
  if (args.destinationId) {
    where += ' AND f.destination_id = ?';
    params.push(args.destinationId);
  }

  const sql = args.userId
    ? `SELECT f.*, IF(fr.user_id IS NULL, 0, 1) AS has_rated
       FROM foods f
       LEFT JOIN food_ratings fr ON fr.food_id = f.id AND fr.user_id = ?
       ${where}
       ORDER BY f.hot_score DESC, f.id ASC LIMIT ${args.limit} OFFSET ${args.offset}`
    : `SELECT f.*, 0 AS has_rated
       FROM foods f
       ${where}
       ORDER BY f.hot_score DESC, f.id ASC LIMIT ${args.limit} OFFSET ${args.offset}`;
  const queryParams = args.userId ? [args.userId, ...params] : params;
  return query<FoodRow>(sql, queryParams);
}

export async function findFoodById(id: string, userId?: string): Promise<FoodRow | null> {
  const rows = await query<FoodRow>(
    userId
      ? `SELECT f.*, IF(fr.user_id IS NULL, 0, 1) AS has_rated
         FROM foods f
         LEFT JOIN food_ratings fr ON fr.food_id = f.id AND fr.user_id = ?
         WHERE f.id = ? LIMIT 1`
      : 'SELECT f.*, 0 AS has_rated FROM foods f WHERE f.id = ? LIMIT 1',
    userId ? [userId, id] : [id]
  );
  return rows.length > 0 ? rows[0] : null;
}

export async function createFood(payload: {
  id: string;
  destinationId: string;
  name: string;
  cuisine?: string;
  restaurant?: string;
  image?: string;
  facilityId?: string | null;
}): Promise<void> {
  await query(
    `INSERT INTO foods (id, destination_id, name, cuisine, restaurant, image, facility_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      payload.id,
      payload.destinationId,
      payload.name,
      payload.cuisine ?? '',
      payload.restaurant ?? '',
      payload.image ?? '',
      payload.facilityId ?? null,
    ]
  );
}

export async function updateFood(
  id: string,
  payload: {
    destinationId: string;
    name: string;
    cuisine?: string;
    restaurant?: string;
    image?: string;
    facilityId?: string | null;
  }
): Promise<number> {
  const result = await execute(
    `UPDATE foods SET destination_id=?, name=?, cuisine=?, restaurant=?, image=?, facility_id=? WHERE id=?`,
    [
      payload.destinationId,
      payload.name,
      payload.cuisine ?? '',
      payload.restaurant ?? '',
      payload.image ?? '',
      payload.facilityId ?? null,
      id,
    ]
  );
  return result.affectedRows;
}

export async function incrementFoodHotScore(id: string): Promise<number> {
  const result = await execute(
    'UPDATE foods SET hot_score = COALESCE(hot_score, 0) + 1 WHERE id = ?',
    [id]
  );
  return result.affectedRows;
}

export async function findFoodRatingMeta(id: string): Promise<Pick<FoodRow, 'rating' | 'rating_count'> | null> {
  const rows = await query<Pick<FoodRow, 'rating' | 'rating_count'>>(
    'SELECT rating, rating_count FROM foods WHERE id = ? LIMIT 1',
    [id]
  );
  return rows.length > 0 ? rows[0] : null;
}

export async function createFoodRating(args: {
  foodId: string;
  userId: string;
  score: number;
}): Promise<boolean> {
  const result = await execute(
    'INSERT IGNORE INTO food_ratings (food_id, user_id, score) VALUES (?, ?, ?)',
    [args.foodId, args.userId, args.score]
  );
  return (result as ResultSetHeader).affectedRows > 0;
}

export async function updateFoodRating(args: {
  foodId: string;
  rating: number;
  ratingCount: number;
}): Promise<void> {
  await execute('UPDATE foods SET rating = ?, rating_count = ? WHERE id = ?', [
    args.rating.toFixed(1),
    args.ratingCount,
    args.foodId,
  ]);
}

export async function deleteFood(id: string): Promise<number> {
  const result = await execute('DELETE FROM foods WHERE id = ?', [id]);
  return result.affectedRows;
}
