import { Router, Request, Response } from 'express';
import { query } from '../db';
import { asyncHandler, parsePagination, paginatedResponse } from '../utils/helpers';

const router = Router();

// GET /api/foods
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, offset } = parsePagination(req);
  const { destinationId } = req.query;

  let where = 'WHERE 1=1';
  const params: any[] = [];
  if (destinationId) {
    where += ' AND destination_id = ?';
    params.push(destinationId);
  }

  const totalRows = await query(
    `SELECT COUNT(*) as total FROM foods ${where}`, params
  );
  const total = (totalRows as any[])[0]?.total || 0;

  const rows = await query(
    `SELECT * FROM foods ${where} ORDER BY hot_score DESC LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  const data = (rows as any[]).map(r => ({
    id: r.id,
    destinationId: r.destination_id,
    name: r.name,
    cuisine: r.cuisine,
    restaurant: r.restaurant,
    price: Number(r.price),
    rating: Number(r.rating),
    hotScore: r.hot_score,
    image: r.image,
    facilityId: r.facility_id,
  }));

  res.json(paginatedResponse(data, total, page, limit));
}));

// GET /api/foods/:id
router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const rows = await query('SELECT * FROM foods WHERE id = ?', [req.params.id]);
  if (rows.length === 0) {
    res.status(404).json({ error: '美食不存在' });
    return;
  }
  const r = (rows as any[])[0];
  res.json({
    id: r.id, destinationId: r.destination_id, name: r.name,
    cuisine: r.cuisine, restaurant: r.restaurant, price: Number(r.price),
    rating: Number(r.rating), hotScore: r.hot_score, image: r.image,
    facilityId: r.facility_id,
  });
}));

// POST /api/foods
router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const f = req.body;
  await query(
    `INSERT INTO foods (id, destination_id, name, cuisine, restaurant, price, rating, hot_score, image, facility_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [f.id, f.destinationId, f.name, f.cuisine || '', f.restaurant || '',
     f.price || 0, f.rating || 0, f.hotScore || 0, f.image || '', f.facilityId || null]
  );
  res.status(201).json({ id: f.id, message: '创建成功' });
}));

// PUT /api/foods/:id
router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  const f = req.body;
  await query(
    `UPDATE foods SET destination_id=?, name=?, cuisine=?, restaurant=?, price=?, rating=?, hot_score=?, image=?, facility_id=? WHERE id=?`,
    [f.destinationId, f.name, f.cuisine || '', f.restaurant || '',
     f.price || 0, f.rating || 0, f.hotScore || 0, f.image || '',
     f.facilityId || null, req.params.id]
  );
  res.json({ message: '更新成功' });
}));

// DELETE /api/foods/:id
router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  await query('DELETE FROM foods WHERE id = ?', [req.params.id]);
  res.json({ message: '删除成功' });
}));

export default router;
