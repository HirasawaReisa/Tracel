import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const DATA_DIR = path.resolve(__dirname, '../../../data/cleaned');

async function ensureDB() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    charset: 'utf8mb4',
    multipleStatements: true,
  });

  console.log('⏳ 检查/创建数据库...');
  const sql = fs.readFileSync(path.resolve(__dirname, '../schema.sql'), 'utf-8');
  await conn.query(sql);
  await conn.end();
  console.log('✅ 数据库就绪');
}

async function getPool() {
  return mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    database: process.env.DB_NAME || 'tracel',
    waitForConnections: true,
    connectionLimit: 10,
    charset: 'utf8mb4',
  });
}

interface CleanedDestination {
  id: string; name: string; type: string; category: string;
  tags: string[]; description: string; coverImage: string;
  location: { lat: number; lng: number; address: string; city: string };
  hotScore: number; rating: number; ratingCount: number; visitCount: number;
}

interface CleanedFacility {
  id: string; destinationId: string; name: string; category: string;
  lat: number; lng: number; is_gate: boolean; hotScore?: number;
  floor?: number; buildingId?: string; isOpen?: boolean;
}

interface CleanedRoad {
  id: string; destinationId: string; name: string;
  fromFacilityId: string; toFacilityId: string;
  distance: number; transportTypes: string[];
  isBidirectional: boolean; polyline?: Array<{ lat: number; lng: number }>;
}

async function seed() {
  await ensureDB();
  const pool = await getPool();
  console.log('\n⏳ 开始数据迁移...\n');

  // 1. 导入目的地
  console.log('📍 导入 destinations...');
  const destinations: CleanedDestination[] = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'destinations.json'), 'utf-8')
  );

  for (const d of destinations) {
    await pool.execute(
      `INSERT IGNORE INTO destinations (id, name, type, category, description, cover_image, lat, lng, address, city, hot_score, rating, rating_count, visit_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [d.id, d.name, d.type, d.category, d.description, d.coverImage || '',
       d.location.lat, d.location.lng, d.location.address, d.location.city,
       d.hotScore, d.rating, d.ratingCount, d.visitCount]
    );

    // 导入标签
    if (d.tags && d.tags.length > 0) {
      for (const tag of d.tags) {
        await pool.execute(
          `INSERT IGNORE INTO destination_tags (destination_id, tag) VALUES (?, ?)`,
          [d.id, tag]
        );
      }
    }
  }
  console.log(`   ✅ ${destinations.length} 条目的地 + 标签`);

  // 2. 导入设施（普通设施）
  console.log('🏛️ 导入 facilities...');
  const facilities: CleanedFacility[] = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'facilities.json'), 'utf-8')
  );

  let facCount = 0;
  for (const f of facilities) {
    await pool.execute(
      `INSERT IGNORE INTO facilities (id, destination_id, name, category, lat, lng, hot_score, is_gate, is_open, floor, building_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?)`,
      [f.id, f.destinationId, f.name, f.category, f.lat, f.lng,
       f.hotScore || 0, f.floor || null, f.buildingId || null]
    );
    facCount++;
  }
  console.log(`   ✅ ${facCount} 条普通设施`);

  // 3. 导入大门（作为设施）
  console.log('🚪 导入 gates...');
  const gates: CleanedFacility[] = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'gates.json'), 'utf-8')
  );

  let gateCount = 0;
  for (const g of gates) {
    await pool.execute(
      `INSERT IGNORE INTO facilities (id, destination_id, name, category, lat, lng, hot_score, is_gate, is_open)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1)`,
      [g.id, g.destinationId, g.name, g.category || 'other', g.lat, g.lng, g.hotScore || 0]
    );
    gateCount++;
  }
  console.log(`   ✅ ${gateCount} 条大门`);

  // 4. 导入道路
  console.log('🛣️ 导入 roads...');
  const roads: CleanedRoad[] = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'roads.json'), 'utf-8')
  );

  let roadCount = 0;
  // 批量插入，每 500 条一批
  const batchSize = 500;
  for (let i = 0; i < roads.length; i += batchSize) {
    const batch = roads.slice(i, i + batchSize);
    const values = batch.map(r => [
      r.id, r.destinationId, r.name, r.fromFacilityId, r.toFacilityId,
      r.distance, JSON.stringify(r.transportTypes),
      r.isBidirectional ? 1 : 0,
      r.polyline ? JSON.stringify(r.polyline) : null
    ]);

    await pool.query(
      `INSERT IGNORE INTO roads (id, destination_id, name, from_facility_id, to_facility_id, distance, transport_types, is_bidirectional, polyline)
       VALUES ?`,
      [values]
    );
    roadCount += batch.length;
  }
  console.log(`   ✅ ${roadCount} 条道路`);

  // 5. 导入 mockData 中的 foods 和 tour_routes
  console.log('🍜 导入 foods & tour_routes...');
  const mockData = fs.readFileSync(
    path.resolve(__dirname, '../../../app/src/data/mockData.ts'), 'utf-8'
  );

  // 提取 FOODS 数组
  const foodsMatch = mockData.match(/export const FOODS[\s\S]*?=\s*(\[[\s\S]*?\n\]);/);
  if (foodsMatch) {
    // 用 eval 解析（mockData.ts 中的数组字面量是合法 JS）
    const foods = eval('(' + foodsMatch[1] + ')') as any[];
    for (const f of foods) {
      await pool.execute(
        `INSERT IGNORE INTO foods (id, destination_id, name, cuisine, restaurant, price, rating, hot_score, image, facility_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [f.id, f.destinationId, f.name, f.cuisine, f.restaurant, f.price,
         f.rating, f.hotScore, f.image || '', f.facilityId || null]
      );
    }
    console.log(`   ✅ ${foods.length} 条美食`);
  } else {
    console.log('   ⚠️ 未找到 FOODS 数据');
  }

  // 提取 TOUR_ROUTES 数组
  const routesMatch = mockData.match(/export const TOUR_ROUTES[\s\S]*?=\s*(\[[\s\S]*?\n\]);/);
  if (routesMatch) {
    const routes = eval('(' + routesMatch[1] + ')') as any[];
    for (const r of routes) {
      await pool.execute(
        `INSERT IGNORE INTO tour_routes (id, destination_id, type, name, description, stops, estimated_time, season, hot_score)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [r.id, r.destinationId, r.type, r.name, r.description,
         JSON.stringify(r.stops), r.estimatedTime, r.season || null, r.hotScore]
      );
    }
    console.log(`   ✅ ${routes.length} 条游览路线`);
  } else {
    console.log('   ⚠️ 未找到 TOUR_ROUTES 数据');
  }

  console.log('\n🎉 数据迁移完成！');

  // 打印统计
  const [stats] = await pool.query(
    `SELECT 'destinations' AS tbl, COUNT(*) AS cnt FROM destinations
     UNION ALL SELECT 'destination_tags', COUNT(*) FROM destination_tags
     UNION ALL SELECT 'facilities', COUNT(*) FROM facilities
     UNION ALL SELECT 'roads', COUNT(*) FROM roads
     UNION ALL SELECT 'foods', COUNT(*) FROM foods
     UNION ALL SELECT 'tour_routes', COUNT(*) FROM tour_routes`
  );
  console.log('\n📊 数据统计:');
  for (const row of stats as any[]) {
    console.log(`   ${row.tbl}: ${row.cnt}`);
  }

  await pool.end();
}

seed().catch(err => {
  console.error('❌ 迁移失败:', err);
  process.exit(1);
});
