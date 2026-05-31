import { HttpError } from '../middleware/errors';
import { toTourRoute } from '../mappers/tourRouteMapper';
import * as TourRouteRepo from '../repositories/TourRouteRepo';

export async function listTourRoutes(args: {
  destinationId?: string;
  type?: string;
  page: number;
  limit: number;
  offset: number;
}) {
  const total = await TourRouteRepo.countTourRoutes({
    destinationId: args.destinationId,
    type: args.type,
  });
  const rows = await TourRouteRepo.findTourRoutes({
    destinationId: args.destinationId,
    type: args.type,
    limit: args.limit,
    offset: args.offset,
  });
  return {
    data: rows.map(toTourRoute),
    total,
    page: args.page,
    limit: args.limit,
  };
}

export async function getTourRouteById(id: string) {
  const row = await TourRouteRepo.findTourRouteById(id);
  if (!row) throw new HttpError(404, '游览路线未找到');
  return toTourRoute(row);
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
}): Promise<{ id: string }> {
  await TourRouteRepo.createTourRoute(payload);
  return { id: payload.id };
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
): Promise<void> {
  const affected = await TourRouteRepo.updateTourRoute(id, payload);
  if (affected === 0) throw new HttpError(404, '游览路线未找到');
}

export async function deleteTourRoute(id: string): Promise<void> {
  const affected = await TourRouteRepo.deleteTourRoute(id);
  if (affected === 0) throw new HttpError(404, '游览路线未找到');
}
