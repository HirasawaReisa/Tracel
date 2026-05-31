import { HttpError } from '../middleware/errors';
import { normalizeRoadCongestionByMode, normalizeRoadTransportTypes } from '../domain/roadTransport';
import * as FacilityRepo from '../repositories/FacilityRepo';
import * as RoadRepo from '../repositories/RoadRepo';
import type { Road } from '../types';

function normalizeRoadInput(rawRoad: any): Road {
  return {
    ...rawRoad,
    transportTypes: normalizeRoadTransportTypes(rawRoad?.transportTypes),
    congestionByMode: normalizeRoadCongestionByMode(rawRoad?.congestionByMode),
  };
}

async function validateRoadPayload(road: Road, excludeRoadId?: string): Promise<void> {
  if (road.fromFacilityId === road.toFacilityId) {
    throw new HttpError(400, '道路起点和终点不能相同');
  }

  const [from, to] = await Promise.all([
    FacilityRepo.findFacilityById(road.fromFacilityId),
    FacilityRepo.findFacilityById(road.toFacilityId),
  ]);
  if (!from || !to) throw new HttpError(400, '道路端点不存在');
  if (from.destinationId !== road.destinationId || to.destinationId !== road.destinationId) {
    throw new HttpError(400, '道路端点必须属于同一目的地');
  }

  const clashIds = await RoadRepo.findRoadConflicts({
    destinationId: road.destinationId,
    fromFacilityId: road.fromFacilityId,
    toFacilityId: road.toFacilityId,
    excludeRoadId,
  });
  if (clashIds.length > 0) throw new HttpError(400, '该两点之间已存在道路');
}

export async function listRoads(destinationId: string) {
  return RoadRepo.findRoadsByDestination(destinationId);
}

export async function getRoadById(id: string) {
  const road = await RoadRepo.findRoadById(id);
  if (!road) throw new HttpError(404, '道路未找到');
  return road;
}

export async function createRoad(payload: any): Promise<{ id: string }> {
  const normalized = normalizeRoadInput(payload);
  await validateRoadPayload(normalized);
  await RoadRepo.createRoad(normalized);
  return { id: normalized.id };
}

export async function updateRoad(id: string, payload: any): Promise<void> {
  const current = await RoadRepo.findRoadById(id);
  if (!current) throw new HttpError(404, '道路未找到');

  const normalized = normalizeRoadInput(payload);
  if (normalized.destinationId !== current.destinationId) {
    throw new HttpError(400, '不允许跨目的地移动道路');
  }
  await validateRoadPayload(normalized, id);
  await RoadRepo.updateRoad(id, normalized);
}

export async function deleteRoad(id: string): Promise<void> {
  const affected = await RoadRepo.deleteRoad(id);
  if (affected === 0) throw new HttpError(404, '道路未找到');
}
