import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { foodSchema, foodsQuerySchema, idParamSchema, rateFoodSchema } from '../schemas/apiSchemas';
import { paginatedResponse, parsePagination } from '../utils/helpers';
import * as foodService from '../services/foodService';

const router = Router();

router.get(
  '/',
  validateQuery(foodsQuerySchema),
  asyncHandler(async (req, res) => {
    const { page, limit, offset } = parsePagination(req);
    const { destinationId } = req.query as Record<string, string | undefined>;
    const userId = String(req.headers['x-user-id'] || '').trim();
    const result = await foodService.listFoods({
      destinationId,
      userId,
      page,
      limit,
      offset,
    });
    res.json(paginatedResponse(result.data, result.total, result.page, result.limit));
  })
);

router.get(
  '/:id',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const userId = String(req.headers['x-user-id'] || '').trim();
    const result = await foodService.getFoodById(id, userId || undefined);
    res.json(result);
  })
);

router.post(
  '/',
  validateBody(foodSchema),
  asyncHandler(async (req, res) => {
    const result = await foodService.createFood(req.body);
    res.status(201).json({ id: result.id, message: '已创建' });
  })
);

router.put(
  '/:id',
  validateParams(idParamSchema),
  validateBody(foodSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await foodService.updateFood(id, req.body);
    res.json({ message: '已更新' });
  })
);

router.post(
  '/:id/view',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await foodService.viewFood(id);
    res.json({ message: 'ok' });
  })
);

router.post(
  '/:id/rate',
  validateParams(idParamSchema),
  validateBody(rateFoodSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const { score } = req.body as { score: number };
    const userId = String(req.headers['x-user-id'] || '').trim();
    const result = await foodService.rateFood({ id, score, userId });
    res.json(result);
  })
);

router.delete(
  '/:id',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await foodService.deleteFood(id);
    res.json({ message: '已删除' });
  })
);

export default router;
