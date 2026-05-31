import { HttpError } from '../middleware/errors';
import * as FacilityRepo from '../repositories/FacilityRepo';
import type { Facility } from '../types';

type FacilityPayload = Facility & {
  isGate?: boolean;
  is_gate?: boolean;
};

function normalizeFacilityPayload(body: FacilityPayload): FacilityPayload {
  const next = { ...body };
  if (typeof next.isGate !== 'boolean' && typeof next.is_gate === 'boolean') {
    next.isGate = next.is_gate;
  }
  return next;
}

export async function listFacilities(args: {
  destinationId?: string;
  category?: string;
  isGate?: boolean;
  search?: string;
  limit: number;
  offset: number;
}) {
  return FacilityRepo.findFacilities(args);
}

export async function getFacilityById(id: string) {
  const facility = await FacilityRepo.findFacilityById(id);
  if (!facility) throw new HttpError(404, '设施未找到');
  return facility;
}

export async function createFacility(payload: FacilityPayload): Promise<{ id: string }> {
  const normalized = normalizeFacilityPayload(payload);
  await FacilityRepo.createFacility(normalized);
  return { id: normalized.id };
}

export async function updateFacility(id: string, payload: FacilityPayload): Promise<void> {
  const normalized = normalizeFacilityPayload(payload);
  const current = await FacilityRepo.findFacilityById(id);
  if (!current) throw new HttpError(404, '设施未找到');
  if (normalized.destinationId !== current.destinationId) {
    throw new HttpError(400, '不允许跨目的地移动场所，请删除后重建');
  }
  await FacilityRepo.updateFacility(id, normalized);
}

export async function deleteFacility(id: string): Promise<void> {
  const facility = await FacilityRepo.findFacilityById(id);
  if (!facility) throw new HttpError(404, '设施未找到');
  await FacilityRepo.deleteFacilityCascade(id);
}
