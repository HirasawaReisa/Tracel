import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { hashPassword } from '../utils/auth';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const DATA_DIR = path.resolve(__dirname, '../../../data/cleaned');

async function runMigration(conn: mysql.Connection, sql: string) {
  try {
    await conn.query(sql);
  } catch (e: any) {
    if (e.errno === 1060 || e.errno === 1050) return; // duplicate column/table
    throw e;
  }
}

async function ensureDB() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    charset: 'utf8mb4',
    multipleStatements: true,
  });

  const sql = fs.readFileSync(path.resolve(__dirname, '../schema.sql'), 'utf-8');
  await conn.query(sql);
  const migrateSql = fs.readFileSync(
    path.resolve(__dirname, '../migrations/20260524_diary_compression.sql'),
    'utf-8'
  );
  try {
    await runMigration(conn, migrateSql);
  } catch (e: any) {
    if (e.errno !== 1060) throw e; // ignore duplicate column
  }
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
}

async function getPool() {
  return mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    database: process.env.DB_NAME || 'tracel',
    waitForConnections: true,
    connectionLimit: 10,
    charset: 'utf8mb4',
  });
}

function readJsonIfExists<T>(filePath: string): T[] {
  if (!fs.existsSync(filePath)) return [];
  return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T[];
}

async function seedUsers(pool: mysql.Pool) {
  const adminPassword = await hashPassword('admin123');
  await pool.execute('DELETE FROM users WHERE username = ? OR id = ?', ['user', 'user-002']);
  await pool.execute(
    `INSERT IGNORE INTO users (id, username, password, nickname, avatar, role)
     VALUES
     ('user-001', 'admin', ?, '系统管理员', 'https://api.dicebear.com/7.x/shapes/svg?seed=admin', 'admin')
     ON DUPLICATE KEY UPDATE
       password = VALUES(password),
       nickname = VALUES(nickname),
       avatar = VALUES(avatar),
       role = VALUES(role)`,
    [adminPassword]
  );
}

async function truncateBusinessTables(pool: mysql.Pool) {
  const stmts = [
    'SET FOREIGN_KEY_CHECKS = 0',
    'TRUNCATE TABLE destination_tags',
    'TRUNCATE TABLE roads',
    'TRUNCATE TABLE facilities',
    'TRUNCATE TABLE foods',
    'TRUNCATE TABLE tour_routes',
    'TRUNCATE TABLE diary_comments',
    'TRUNCATE TABLE diaries',
    'TRUNCATE TABLE destinations',
    'SET FOREIGN_KEY_CHECKS = 1',
  ];
  for (const s of stmts) {
    await pool.query(s);
  }
}

async function seed() {
  await ensureDB();
  const pool = await getPool();
  const truncate = process.argv.includes('--truncate');

  if (truncate) {
    console.log('truncate business tables before seeding...');
    await truncateBusinessTables(pool);
  }

  const destinations = readJsonIfExists<any>(path.join(DATA_DIR, 'destinations.json'));
  for (const d of destinations) {
    await pool.execute(
      `INSERT IGNORE INTO destinations (id, name, type, category, description, cover_image, lat, lng, address, city, hot_score, rating, rating_count, visit_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        d.id, d.name, d.type, d.category, d.description, d.coverImage || '',
        d.location.lat, d.location.lng, d.location.address, d.location.city,
        d.hotScore ?? null, d.rating ?? null, d.ratingCount ?? null, d.visitCount ?? null,
      ]
    );
    for (const tag of d.tags ?? []) {
      await pool.execute(
        `INSERT IGNORE INTO destination_tags (destination_id, tag) VALUES (?, ?)`,
        [d.id, tag]
      );
    }
  }

  const facilities = readJsonIfExists<any>(path.join(DATA_DIR, 'facilities.json'));
  for (const f of facilities) {
    await pool.execute(
      `INSERT IGNORE INTO facilities (id, destination_id, name, category, lat, lng, hot_score, is_gate, is_open, floor, building_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?)`,
      [f.id, f.destinationId, f.name, f.category, f.lat, f.lng, f.hotScore ?? null, f.floor || null, f.buildingId || null]
    );
  }

  const gates = readJsonIfExists<any>(path.join(DATA_DIR, 'gates.json'));
  for (const g of gates) {
    await pool.execute(
      `INSERT IGNORE INTO facilities (id, destination_id, name, category, lat, lng, hot_score, is_gate, is_open)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1)`,
      [g.id, g.destinationId, g.name, g.category || 'other', g.lat, g.lng, g.hotScore ?? null]
    );
  }

  const roads = readJsonIfExists<any>(path.join(DATA_DIR, 'roads.json'));
  for (const r of roads) {
    await pool.execute(
      `INSERT IGNORE INTO roads (id, destination_id, name, from_facility_id, to_facility_id, distance, congestion_factor, congestion_by_mode, transport_types, is_bidirectional, polyline)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        r.id, r.destinationId, r.name, r.fromFacilityId, r.toFacilityId,
        r.distance || 0, r.congestionFactor ?? 0.85, r.congestionByMode ? JSON.stringify(r.congestionByMode) : null, JSON.stringify(r.transportTypes || ['walk']), r.isBidirectional ? 1 : 0,
        r.polyline ? JSON.stringify(r.polyline) : null,
      ]
    );
  }

  const foods = readJsonIfExists<any>(path.join(DATA_DIR, 'foods.json'));
  for (const f of foods) {
    await pool.execute(
      `INSERT IGNORE INTO foods (id, destination_id, name, cuisine, restaurant, rating, rating_count, hot_score, image, facility_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [f.id, f.destinationId, f.name, f.cuisine || '', f.restaurant || '', f.rating ?? null, f.ratingCount ?? 0, f.hotScore ?? null, f.image || '', f.facilityId || null]
    );
  }

  const routes = readJsonIfExists<any>(path.join(DATA_DIR, 'tour_routes.json'));
  for (const r of routes) {
    await pool.execute(
      `INSERT IGNORE INTO tour_routes (id, destination_id, type, name, description, stops, estimated_time, season, hot_score)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [r.id, r.destinationId, r.type || 'custom', r.name, r.description || '', JSON.stringify(r.stops || []), r.estimatedTime || 0, r.season || null, r.hotScore ?? null]
    );
  }

  await seedUsers(pool);
  await pool.end();
}

seed().catch((err) => {
  console.error('seed failed:', err);
  process.exit(1);
});
