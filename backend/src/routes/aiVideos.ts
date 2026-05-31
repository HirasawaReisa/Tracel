import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { validateBody, validateParams } from '../middleware/validate';
import { aiVideoJobSchema, idParamSchema } from '../schemas/apiSchemas';
import { createAIVideoJob, getAIVideoJob, retryAIVideoJob } from '../services/aiVideoService';
import { HttpError } from '../middleware/errors';

const router = Router();

router.post(
  '/',
  validateBody(aiVideoJobSchema),
  asyncHandler(async (req, res) => {
    const body = req.body;
    const userId = String(req.headers['x-user-id'] || '').trim();
    if (!userId) throw new HttpError(401, '缺少用户身份信息，请重新登录');

    const result = await createAIVideoJob({
      diaryId: body.diaryId,
      userId,
      title: body.title,
      content: body.content,
      destinationName: body.destinationName,
      style: body.style,
      media: body.media,
    });
    res.status(201).json(result);
  })
);

router.get(
  '/:id',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const job = await getAIVideoJob(id);
    res.json(job);
  })
);

router.post(
  '/:id/retry',
  validateParams(idParamSchema),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await retryAIVideoJob(id);
    res.json({ message: '已重试', id });
  })
);

export default router;
