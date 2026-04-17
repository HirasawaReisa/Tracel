import { Router, Request, Response } from 'express';
import { asyncHandler, parsePagination, paginatedResponse } from '../utils/helpers';
import * as FacilityRepo from '../repositories/FacilityRepo';

const router = Router();

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, offset } = parsePagination(req);
  const { destinationId, category, isGate, search } = req.query;
  const { data, total } = await FacilityRepo.findFacilities({
    destinationId: destinationId as string,
    category: category as string,
    isGate: isGate !== undefined ? isGate === '1' || isGate === 'true' : undefined,
    search: search as string,
    limit, offset,
  });
  res.json(paginatedResponse(data, total, page, limit));
}));

router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const facility = await FacilityRepo.findFacilityById(req.params.id);
  if (!facility) { res.status(404).json({ error: '设施不存在' }); return; }
  res.json(facility);
}));

router.post('/', asyncHandler(async (req: Request, res: Response) => {
  await FacilityRepo.createFacility(req.body);
  res.status(201).json({ id: req.body.id, message: '创建成功' });
}));

router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  await FacilityRepo.updateFacility(req.params.id, req.body);
  res.json({ message: '更新成功' });
}));

router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  await FacilityRepo.deleteFacility(req.params.id);
  res.json({ message: '删除成功' });
}));

export default router;
