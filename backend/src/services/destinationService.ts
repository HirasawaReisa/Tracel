import { HttpError } from '../middleware/errors';
import * as DestRepo from '../repositories/DestinationRepo';
import type { Destination } from '../types';

export async function listDestinations(args: {
  search?: string;
  type?: string;
  city?: string;
  tag?: string;
  limit: number;
  offset: number;
}) {
  return DestRepo.findDestinations(args);
}

export async function getDestinationById(id: string) {
  const destination = await DestRepo.findDestinationById(id);
  if (!destination) throw new HttpError(404, '目的地未找到');
  return destination;
}

export async function createDestination(payload: Destination): Promise<{ id: string }> {
  await DestRepo.createDestination(payload);
  return { id: payload.id };
}

export async function updateDestination(id: string, payload: Destination): Promise<void> {
  const updated = await DestRepo.updateDestination(id, payload);
  if (!updated) throw new HttpError(404, '目的地未找到');
}

export async function viewDestination(id: string): Promise<void> {
  const affected = await DestRepo.incrementDestinationView(id);
  if (affected === 0) throw new HttpError(404, 'Destination not found');
}

export async function rateDestination(id: string, score: number): Promise<{ rating: number; ratingCount: number }> {
  const current = await DestRepo.findDestinationRatingMeta(id);
  if (current.ratingCount < 0) throw new HttpError(404, 'Destination not found');

  const oldRating = Number(current.rating ?? 0);
  const oldCount = current.ratingCount;
  const ratingCount = oldCount + 1;
  const rating = parseFloat(((oldRating * oldCount + score) / ratingCount).toFixed(1));
  await DestRepo.updateDestinationRating(id, rating, ratingCount);
  return { rating, ratingCount };
}

export async function deleteDestination(id: string): Promise<void> {
  const deleted = await DestRepo.deleteDestination(id);
  if (!deleted) throw new HttpError(404, '目的地未找到');
}
