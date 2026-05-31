import { HttpError } from '../middleware/errors';
import { toFoodWithUserRating } from '../mappers/foodMapper';
import * as FoodRepo from '../repositories/FoodRepo';

function asNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export async function listFoods(args: {
  destinationId?: string;
  userId?: string;
  page: number;
  limit: number;
  offset: number;
}) {
  const total = await FoodRepo.countFoods(args.destinationId);
  const rows = await FoodRepo.findFoods({
    destinationId: args.destinationId,
    userId: args.userId,
    limit: args.limit,
    offset: args.offset,
  });
  return {
    data: rows.map(toFoodWithUserRating),
    total,
    page: args.page,
    limit: args.limit,
  };
}

export async function getFoodById(id: string, userId?: string) {
  const row = await FoodRepo.findFoodById(id, userId);
  if (!row) throw new HttpError(404, '美食未找到');
  return toFoodWithUserRating(row);
}

export async function createFood(payload: {
  id: string;
  destinationId: string;
  name: string;
  cuisine?: string;
  restaurant?: string;
  image?: string;
  facilityId?: string | null;
}): Promise<{ id: string }> {
  await FoodRepo.createFood(payload);
  return { id: payload.id };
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
): Promise<void> {
  const affected = await FoodRepo.updateFood(id, payload);
  if (affected === 0) throw new HttpError(404, '美食未找到');
}

export async function viewFood(id: string): Promise<void> {
  const affected = await FoodRepo.incrementFoodHotScore(id);
  if (affected === 0) throw new HttpError(404, '美食未找到');
}

export async function rateFood(args: {
  id: string;
  score: number;
  userId: string;
}): Promise<{ rating: number; ratingCount: number }> {
  if (!args.userId) throw new HttpError(401, '缺少用户身份信息，请重新登录');
  const userExists = await FoodRepo.ensureUserExists(args.userId);
  if (!userExists) throw new HttpError(401, '用户不存在，请重新登录');

  const current = await FoodRepo.findFoodRatingMeta(args.id);
  if (!current) throw new HttpError(404, 'Food not found');

  const inserted = await FoodRepo.createFoodRating({
    foodId: args.id,
    userId: args.userId,
    score: args.score,
  });
  if (!inserted) throw new HttpError(409, '你已经给这道美食评过分');

  const oldRating = asNullableNumber(current.rating) ?? 0;
  const oldCount = Number(current.rating_count ?? 0);
  const ratingCount = oldCount + 1;
  const rating = (oldRating * oldCount + args.score) / ratingCount;

  await FoodRepo.updateFoodRating({
    foodId: args.id,
    rating,
    ratingCount,
  });
  return { rating: parseFloat(rating.toFixed(1)), ratingCount };
}

export async function deleteFood(id: string): Promise<void> {
  const affected = await FoodRepo.deleteFood(id);
  if (affected === 0) throw new HttpError(404, '美食未找到');
}
