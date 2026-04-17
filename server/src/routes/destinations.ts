import { Router, Request, Response } from 'express';
import { asyncHandler, parsePagination, paginatedResponse } from '../utils/helpers';
import * as DestRepo from '../repositories/DestinationRepo';

const router = Router();

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, offset } = parsePagination(req);
  const { search, type, city, tag } = req.query;
  const { data, total } = await DestRepo.findDestinations({
    search: search as string, type: type as string,
    city: city as string, tag: tag as string,
    limit, offset,
  });
  res.json(paginatedResponse(data, total, page, limit));
}));

router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const dest = await DestRepo.findDestinationById(req.params.id);
  if (!dest) { res.status(404).json({ error: '目的地不存在' }); return; }
  res.json(dest);
}));

router.post('/', asyncHandler(async (req: Request, res: Response) => {
  await DestRepo.createDestination(req.body);
  res.status(201).json({ id: req.body.id, message: '创建成功' });
}));

router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  await DestRepo.updateDestination(req.params.id, req.body);
  res.json({ message: '更新成功' });
}));

router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  await DestRepo.deleteDestination(req.params.id);
  res.json({ message: '删除成功' });
}));

export default router;
