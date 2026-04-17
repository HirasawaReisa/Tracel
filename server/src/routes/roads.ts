import { Router, Request, Response } from 'express';
import { asyncHandler } from '../utils/helpers';
import * as RoadRepo from '../repositories/RoadRepo';

const router = Router();

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { destinationId } = req.query;
  if (!destinationId) { res.status(400).json({ error: '缺少 destinationId 参数' }); return; }
  const data = await RoadRepo.findRoadsByDestination(destinationId as string);
  res.json({ data });
}));

router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const road = await RoadRepo.findRoadById(req.params.id);
  if (!road) { res.status(404).json({ error: '道路不存在' }); return; }
  res.json(road);
}));

router.post('/', asyncHandler(async (req: Request, res: Response) => {
  await RoadRepo.createRoad(req.body);
  res.status(201).json({ id: req.body.id, message: '创建成功' });
}));

router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  await RoadRepo.updateRoad(req.params.id, req.body);
  res.json({ message: '更新成功' });
}));

router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  await RoadRepo.deleteRoad(req.params.id);
  res.json({ message: '删除成功' });
}));

export default router;
