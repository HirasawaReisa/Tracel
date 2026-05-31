import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { idParamSchema, roadSchema, roadsQuerySchema } from '../schemas/apiSchemas';
import * as roadService from '../services/roadService';

const router = Router();

router.get(
  '/',
  validateQuery(roadsQuerySchema),
  asyncHandler(async (req, res) => {
    const { destinationId } = req.query as Record<string, string>;
    const data = await roadService.listRoads(destinationId);
    res.json({ data });
  })
);

router.get(
  '/:id',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const road = await roadService.getRoadById(id);
    res.json(road);
  })
);

router.post(
  '/',
  validateBody(roadSchema),
  asyncHandler(async (req, res) => {
    const result = await roadService.createRoad(req.body);
    res.status(201).json({ id: result.id, message: '已创建' });
  })
);

router.put(
  '/:id',
  validateParams(idParamSchema),
  validateBody(roadSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await roadService.updateRoad(id, req.body);
    res.json({ message: '已更新' });
  })
);

router.delete(
  '/:id',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await roadService.deleteRoad(id);
    res.json({ message: '已删除' });
  })
);

export default router;
