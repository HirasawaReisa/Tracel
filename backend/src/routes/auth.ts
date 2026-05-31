import { Router } from 'express';
import { query } from '../db';
import { asyncHandler } from '../middleware/asyncHandler';
import { validateBody } from '../middleware/validate';
import { loginSchema, registerSchema } from '../schemas/apiSchemas';
import { HttpError } from '../middleware/errors';
import { hashPassword, verifyPassword } from '../utils/auth';

function toUserResponse(user: any) {
  return {
    id: user.id,
    username: user.username,
    nickname: user.nickname,
    avatar: user.avatar,
    role: user.role,
    createdAt: user.created_at,
  };
}

const router = Router();

router.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { username, password } = req.body;
    const rows = await query<any>(
      'SELECT id, username, password, nickname, avatar, role, created_at FROM users WHERE username = ? LIMIT 1',
      [username]
    );
    if (rows.length === 0) throw new HttpError(401, '用户名或密码错误');

    const user = rows[0];
    const ok = await verifyPassword(password, user.password);
    if (!ok) throw new HttpError(401, '用户名或密码错误');

    res.json({ user: toUserResponse(user) });
  })
);

router.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const { username, password, nickname } = req.body as { username: string; password: string; nickname?: string };
    const existed = await query<any>('SELECT id FROM users WHERE username = ? LIMIT 1', [username]);
    if (existed.length > 0) throw new HttpError(409, '用户名已存在');

    const id = `user-${Date.now()}`;
    const passwordHash = await hashPassword(password);
    const finalNickname = (nickname && nickname.trim()) || username;
    const avatar = `https://api.dicebear.com/7.x/shapes/svg?seed=${encodeURIComponent(username)}`;

    await query(
      'INSERT INTO users (id, username, password, nickname, avatar, role) VALUES (?, ?, ?, ?, ?, ?)',
      [id, username, passwordHash, finalNickname, avatar, 'user']
    );

    const createdRows = await query<any>(
      'SELECT id, username, nickname, avatar, role, created_at FROM users WHERE id = ? LIMIT 1',
      [id]
    );
    if (createdRows.length === 0) throw new HttpError(500, '注册成功但读取用户信息失败');

    res.status(201).json({ user: toUserResponse(createdRows[0]) });
  })
);

export default router;
