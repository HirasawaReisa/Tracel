import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import { pool } from './db';
import destinationRoutes from './routes/destinations';
import facilityRoutes from './routes/facilities';
import roadRoutes from './routes/roads';
import foodRoutes from './routes/foods';
import tourRouteRoutes from './routes/tourRoutes';

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// 路由
app.use('/api/destinations', destinationRoutes);
app.use('/api/facilities', facilityRoutes);
app.use('/api/roads', roadRoutes);
app.use('/api/foods', foodRoutes);
app.use('/api/tour-routes', tourRouteRoutes);

// 健康检查
app.get('/api/health', async (_req, res) => {
  try {
    const [rows] = await pool.execute('SELECT 1 as ok');
    res.json({ status: 'ok', db: 'connected', time: new Date().toISOString() });
  } catch (err: any) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// 启动
async function start() {
  try {
    // 测试数据库连接
    await pool.execute('SELECT 1');
    app.listen(PORT, () => {
      console.log(`🚀 Tracel Server running at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('❌ 启动失败:', err);
    console.error('💡 提示: 请先运行 npm run seed 初始化数据库');
    process.exit(1);
  }
}

start();
