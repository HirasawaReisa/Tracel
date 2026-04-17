import { Router, Request, Response } from 'express';
import { query } from '../db';
import { asyncHandler, parsePagination, paginatedResponse } from '../utils/helpers';

/** 安全解析 JSON 字段（mysql2 可能自动解析 JSON 列） */
function safeJsonParse(val: any): any {
  if (typeof val === 'object') return val;
  if (typeof val === 'string') {
    try { return JSON.parse(val); }
    catch { return val; }
  }
  return val;
}

const router = Router();

// GET /api/tour-routes
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, offset } = parsePagination(req);
  const { destinationId, type } = req.query;

  let where = 'WHERE 1=1';
  const params: any[] = [];
  if (destinationId) {
    where += ' AND destination_id = ?';
    params.push(destinationId);
  }
  if (type) {
    where += ' AND type = ?';
    params.push(type);
  }

  const totalRows = await query(
    `SELECT COUNT(*) as total FROM tour_routes ${where}`, params
  );
  const total = (totalRows as any[])[0]?.total || 0;

  const rows = await query(
    `SELECT * FROM tour_routes ${where} ORDER BY hot_score DESC LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  const data = (rows as any[]).map(r => ({
    id: r.id,
    destinationId: r.destination_id,
    type: r.type,
    name: r.name,
    description: r.description,
    stops: safeJsonParse(r.stops),
    estimatedTime: r.estimated_time,
    season: r.season,
    hotScore: r.hot_score,
  }));

  res.json(paginatedResponse(data, total, page, limit));
}));

// GET /api/tour-routes/:id
router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const rows = await query('SELECT * FROM tour_routes WHERE id = ?', [req.params.id]);
  if (rows.length === 0) {
    res.status(404).json({ error: '路线不存在' });
    return;
  }
  const r = (rows as any[])[0];
  res.json({
    id: r.id, destinationId: r.destination_id, type: r.type,
    name: r.name, description: r.description, stops: safeJsonParse(r.stops),
    estimatedTime: r.estimated_time, season: r.season, hotScore: r.hot_score,
  });
}));

// POST /api/tour-routes
router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const r = req.body;
  await query(
    `INSERT INTO tour_routes (id, destination_id, type, name, description, stops, estimated_time, season, hot_score)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [r.id, r.destinationId, r.type || 'custom', r.name, r.description || '',
     JSON.stringify(r.stops || []), r.estimatedTime || 0, r.season || null, r.hotScore || 0]
  );
  res.status(201).json({ id: r.id, message: '创建成功' });
}));

// PUT /api/tour-routes/:id
router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  const r = req.body;
  await query(
    `UPDATE tour_routes SET destination_id=?, type=?, name=?, description=?, stops=?, estimated_time=?, season=?, hot_score=? WHERE id=?`,
    [r.destinationId, r.type || 'custom', r.name, r.description || '',
     JSON.stringify(r.stops || []), r.estimatedTime || 0, r.season || null,
     r.hotScore || 0, req.params.id]
  );
  res.json({ message: '更新成功' });
}));

// DELETE /api/tour-routes/:id
router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  await query('DELETE FROM tour_routes WHERE id = ?', [req.params.id]);
  res.json({ message: '删除成功' });
}));

export default router;
