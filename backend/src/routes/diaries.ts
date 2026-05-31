import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import {
  clearAllDiariesSchema,
  diariesQuerySchema,
  diaryCommentSchema,
  diarySchema,
  idParamSchema,
  rateDiarySchema,
  voteDiarySchema,
} from '../schemas/apiSchemas';
import { paginatedResponse, parsePagination } from '../utils/helpers';
import * as diaryService from '../services/diaryService';

const router = Router();

router.post(
  '/clear-all',
  validateBody(clearAllDiariesSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as { username: string; password: string; confirmText: 'CLEAR' };
    const result = await diaryService.clearAllDiaries({
      username: body.username,
      password: body.password,
    });
    res.json(result);
  })
);

router.get(
  '/',
  validateQuery(diariesQuerySchema),
  asyncHandler(async (req, res) => {
    const { page, limit, offset } = parsePagination(req);
    const { destinationId, search, exactTitle } = req.query as Record<string, string | undefined>;
    const result = await diaryService.listDiaries({
      destinationId,
      search,
      exactTitle: exactTitle === '1' || exactTitle === 'true',
      page,
      limit,
      offset,
    });
    res.json(paginatedResponse(result.rows, result.total, result.page, result.limit));
  })
);

router.post(
  '/',
  validateBody(diarySchema),
  asyncHandler(async (req, res) => {
    const result = await diaryService.createDiary(req.body);
    res.status(201).json(result);
  })
);

router.put(
  '/:id',
  validateParams(idParamSchema),
  validateBody(diarySchema.partial()),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await diaryService.updateDiary(id, req.body);
    res.json({ message: '已更新' });
  })
);

router.delete(
  '/:id',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const userId = String(req.headers['x-user-id'] || '').trim();
    await diaryService.deleteDiary(id, userId);
    res.json({ message: '已删除' });
  })
);

router.post(
  '/:id/view',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await diaryService.viewDiary(id);
    res.json({ message: 'ok' });
  })
);

router.post(
  '/:id/rate',
  validateParams(idParamSchema),
  validateBody(rateDiarySchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const { score } = req.body as { score: number };
    const result = await diaryService.rateDiary(id, score);
    res.json(result);
  })
);

router.post(
  '/:id/vote',
  validateParams(idParamSchema),
  validateBody(voteDiarySchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const { vote } = req.body as { vote: 'up' | 'down' };
    await diaryService.voteDiary(id, vote);
    res.json({ message: 'ok' });
  })
);

router.get(
  '/:id/comments',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const result = await diaryService.listDiaryComments(id);
    res.json(result);
  })
);

router.post(
  '/:id/comments',
  validateParams(idParamSchema),
  validateBody(diaryCommentSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const result = await diaryService.createDiaryComment(id, req.body);
    res.status(201).json(result);
  })
);

router.post(
  '/comments/:id/like',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await diaryService.likeComment(id);
    res.json({ message: 'ok' });
  })
);

export default router;
