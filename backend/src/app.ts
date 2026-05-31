import path from 'path';
import cors from 'cors';
import express from 'express';
import { pool } from './db';
import authRoutes from './routes/auth';
import destinationRoutes from './routes/destinations';
import diaryRoutes from './routes/diaries';
import aiVideoRoutes from './routes/aiVideos';
import aiItineraryRoutes from './routes/aiItineraries';
import settingsRoutes from './routes/settings';
import facilityRoutes from './routes/facilities';
import foodRoutes from './routes/foods';
import roadRoutes from './routes/roads';
import tourRouteRoutes from './routes/tourRoutes';
import uploadRoutes from './routes/uploads';
import { asyncHandler } from './middleware/asyncHandler';
import { errorHandler, notFoundHandler } from './middleware/errors';

const ROOT_DIR = path.resolve(__dirname, '../..');

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use('/uploads', express.static(path.join(ROOT_DIR, 'data', 'uploads')));

  app.use('/api/auth', authRoutes);
  app.use('/api/destinations', destinationRoutes);
  app.use('/api/facilities', facilityRoutes);
  app.use('/api/roads', roadRoutes);
  app.use('/api/foods', foodRoutes);
  app.use('/api/tour-routes', tourRouteRoutes);
  app.use('/api/diaries', diaryRoutes);
  app.use('/api/ai/videos', aiVideoRoutes);
  app.use('/api/ai/itineraries', aiItineraryRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/uploads', uploadRoutes);

  app.get(
    '/api/health',
    asyncHandler(async (_req, res) => {
      await pool.execute('SELECT 1 as ok');
      res.json({ status: 'ok', db: 'connected', time: new Date().toISOString() });
    })
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
