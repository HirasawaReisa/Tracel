import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { validateBody } from '../middleware/validate';
import { aiItineraryPlanSchema } from '../schemas/apiSchemas';
import { generateAIItineraryPlan } from '../services/aiItineraryService';

const router = Router();

router.post(
  '/plan',
  validateBody(aiItineraryPlanSchema),
  asyncHandler(async (req, res) => {
    const result = await generateAIItineraryPlan(req.body);
    res.json(result);
  })
);

export default router;

