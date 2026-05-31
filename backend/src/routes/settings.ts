import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { validateBody } from '../middleware/validate';
import { updateAIApiKeySchema } from '../schemas/apiSchemas';
import { HttpError } from '../middleware/errors';
import { getDashscopeApiKey, setDashscopeApiKey } from '../services/systemSettings';
import { query } from '../db';

const router = Router();

async function ensureAdminByHeader(userId: string): Promise<void> {
  const rows = await query<{ id: string; role: string }>(
    'SELECT id, role FROM users WHERE id = ? LIMIT 1',
    [userId]
  );
  if (rows.length === 0) throw new HttpError(401, '用户不存在，请重新登录');
  if (rows[0].role !== 'admin') throw new HttpError(403, '仅管理员可修改 AI 配置');
}

router.get(
  '/ai-api-key',
  asyncHandler(async (req, res) => {
    const userId = String(req.headers['x-user-id'] || '').trim();
    if (!userId) throw new HttpError(401, '缺少用户身份信息，请重新登录');
    await ensureAdminByHeader(userId);

    const info = await getDashscopeApiKey();
    const raw = info.apiKey || '';
    const masked = raw.length <= 8 ? '*'.repeat(Math.max(raw.length, 1)) : `${raw.slice(0, 4)}****${raw.slice(-4)}`;

    res.json({
      configured: raw.length > 0,
      source: info.source,
      updatedAt: info.updatedAt,
      apiKey: raw,
      maskedKey: raw.length > 0 ? masked : '',
    });
  })
);

router.put(
  '/ai-api-key',
  validateBody(updateAIApiKeySchema),
  asyncHandler(async (req, res) => {
    const userId = String(req.headers['x-user-id'] || '').trim();
    if (!userId) throw new HttpError(401, '缺少用户身份信息，请重新登录');
    await ensureAdminByHeader(userId);

    const { apiKey } = req.body as { apiKey: string };
    await setDashscopeApiKey(apiKey, userId);
    res.json({ message: 'AI API Key 已更新' });
  })
);

export default router;
