import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { facilityFiltersSchema, facilitySchema, idParamSchema } from '../schemas/apiSchemas';
import { paginatedResponse, parsePagination } from '../utils/helpers';
import * as facilityService from '../services/facilityService';

const router = Router();

router.get(
  '/',
  validateQuery(facilityFiltersSchema),
  asyncHandler(async (req, res) => {
    const { page, limit, offset } = parsePagination(req);
    const { destinationId, category, isGate, search } = req.query as Record<string, string | undefined>;
    const { data, total } = await facilityService.listFacilities({
      destinationId,
      category,
      isGate: isGate !== undefined ? isGate === '1' || isGate === 'true' : undefined,
      search,
      limit,
      offset,
    });
    res.json(paginatedResponse(data, total, page, limit));
  })
);

router.get(
  '/:id',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const facility = await facilityService.getFacilityById(id);
    res.json(facility);
  })
);

router.post(
  '/',
  validateBody(facilitySchema),
  asyncHandler(async (req, res) => {
    const result = await facilityService.createFacility(req.body);
    res.status(201).json({ id: result.id, message: '已创建' });
  })
);

router.put(
  '/:id',
  validateParams(idParamSchema),
  validateBody(facilitySchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await facilityService.updateFacility(id, req.body);
    res.json({ message: '已更新' });
  })
);

router.delete(
  '/:id',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await facilityService.deleteFacility(id);
    res.json({ message: '已删除' });
  })
);

export default router;
