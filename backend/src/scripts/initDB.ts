import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function runMigration(conn: mysql.Connection, sql: string) {
  try {
    await conn.query(sql);
  } catch (e: any) {
    if (e.errno === 1060 || e.errno === 1050) return;
    throw e;
  }
}

export async function initDB() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    charset: 'utf8mb4',
    multipleStatements: true,
  });

  console.log('⏳ 正在初始化数据库...');

  const sql = fs.readFileSync(path.resolve(__dirname, '../schema.sql'), 'utf-8');

  await conn.query(sql);

  // Ensure new columns exist for upgraded deployments.
  const migrateSql = fs.readFileSync(
    path.resolve(__dirname, '../migrations/20260524_diary_compression.sql'),
    'utf-8'
  );
  await runMigration(conn, migrateSql);

  const aiVideoSql = fs.readFileSync(
    path.resolve(__dirname, '../migrations/20260524_ai_video_jobs.sql'),
    'utf-8'
  );
  const aiStatements = aiVideoSql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  for (const stmt of aiStatements) {
    await runMigration(conn, stmt);
  }

  const addFoodRatingCountSql = fs.readFileSync(
    path.resolve(__dirname, '../migrations/20260530_add_food_rating_count.sql'),
    'utf-8'
  );
  await runMigration(conn, addFoodRatingCountSql);

  const addFoodRatingsTableSql = fs.readFileSync(
    path.resolve(__dirname, '../migrations/20260530_add_food_ratings_table.sql'),
    'utf-8'
  );
  await runMigration(conn, addFoodRatingsTableSql);
  const addRoadCongestionByModeSql = fs.readFileSync(
    path.resolve(__dirname, '../migrations/20260531_add_road_congestion_by_mode.sql'),
    'utf-8'
  );
  await runMigration(conn, addRoadCongestionByModeSql);
  const normalizeRoadTransportSql = fs.readFileSync(
    path.resolve(__dirname, '../migrations/20260531_road_walk_always_and_remove_car_bus.sql'),
    'utf-8'
  );
  await runMigration(conn, normalizeRoadTransportSql);

  const removeFoodPriceSql = fs.readFileSync(
    path.resolve(__dirname, '../migrations/20260530_remove_food_price.sql'),
    'utf-8'
  );
  await runMigration(conn, removeFoodPriceSql);

  await conn.end();
  console.log('✅ 数据库 tracel 就绪');
}

// 直接运行时执行初始化
if (require.main === module) {
  initDB().catch(err => {
    console.error('❌ 初始化失败:', err.message);
    process.exit(1);
  });
}
