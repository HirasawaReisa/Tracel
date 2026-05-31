type FoodRow = {
  id: string;
  destination_id: string;
  name: string;
  cuisine: string;
  restaurant: string;
  rating: number | string | null;
  rating_count: number | null;
  hot_score: number | null;
  image: string;
  facility_id: string | null;
  has_rated?: number | null;
};

function asNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function toFood(row: FoodRow) {
  return {
    id: row.id,
    destinationId: row.destination_id,
    name: row.name,
    cuisine: row.cuisine,
    restaurant: row.restaurant,
    rating: asNullableNumber(row.rating),
    ratingCount: Number(row.rating_count ?? 0),
    hotScore: asNullableNumber(row.hot_score),
    image: row.image,
    facilityId: row.facility_id,
  };
}

export function toFoodWithUserRating(row: FoodRow) {
  return {
    ...toFood(row),
    hasRated: Number(row.has_rated ?? 0) === 1,
  };
}

export type { FoodRow };
