import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { destinationFiltersSchema, destinationSchema, idParamSchema, rateDestinationSchema } from '../schemas/apiSchemas';
import { paginatedResponse, parsePagination } from '../utils/helpers';
import * as destinationService from '../services/destinationService';

const router = Router();

router.get(
  '/',
  validateQuery(destinationFiltersSchema),
  asyncHandler(async (req, res) => {
    const { page, limit, offset } = parsePagination(req);
    const { search, type, city, tag } = req.query as Record<string, string | undefined>;
    const { data, total } = await destinationService.listDestinations({ search, type, city, tag, limit, offset });
    res.json(paginatedResponse(data, total, page, limit));
  })
);

router.get(
  '/:id',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const dest = await destinationService.getDestinationById(id);
    res.json(dest);
  })
);

router.post(
  '/',
  validateBody(destinationSchema),
  asyncHandler(async (req, res) => {
    const result = await destinationService.createDestination(req.body);
    res.status(201).json({ id: result.id, message: '已创建' });
  })
);

router.put(
  '/:id',
  validateParams(idParamSchema),
  validateBody(destinationSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await destinationService.updateDestination(id, req.body);
    res.json({ message: '已更新' });
  })
);

router.post(
  '/:id/view',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await destinationService.viewDestination(id);
    res.json({ ok: true });
  })
);

router.post(
  '/:id/rate',
  validateParams(idParamSchema),
  validateBody(rateDestinationSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const { score } = req.body as { score: number };
    const result = await destinationService.rateDestination(id, score);
    res.json(result);
  })
);

router.delete(
  '/:id',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await destinationService.deleteDestination(id);
    res.json({ message: '已删除' });
  })
);

export default router;
