import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { idParamSchema, tourRouteSchema, tourRoutesQuerySchema } from '../schemas/apiSchemas';
import { paginatedResponse, parsePagination } from '../utils/helpers';
import * as tourRouteService from '../services/tourRouteService';

const router = Router();

router.get(
  '/',
  validateQuery(tourRoutesQuerySchema),
  asyncHandler(async (req, res) => {
    const { page, limit, offset } = parsePagination(req);
    const { destinationId, type } = req.query as Record<string, string | undefined>;
    const result = await tourRouteService.listTourRoutes({
      destinationId,
      type,
      page,
      limit,
      offset,
    });
    res.json(
      paginatedResponse(result.data, result.total, result.page, result.limit)
    );
  })
);

router.get(
  '/:id',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const result = await tourRouteService.getTourRouteById(id);
    res.json(result);
  })
);

router.post(
  '/',
  validateBody(tourRouteSchema),
  asyncHandler(async (req, res) => {
    const result = await tourRouteService.createTourRoute(req.body);
    res.status(201).json({ id: result.id, message: '已创建' });
  })
);

router.put(
  '/:id',
  validateParams(idParamSchema),
  validateBody(tourRouteSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await tourRouteService.updateTourRoute(id, req.body);
    res.json({ message: '已更新' });
  })
);

router.delete(
  '/:id',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await tourRouteService.deleteTourRoute(id);
    res.json({ message: '已删除' });
  })
);

export default router;
