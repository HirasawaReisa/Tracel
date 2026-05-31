import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const ROADS_FILE = path.resolve(__dirname, '../../../data/cleaned/roads.json');
const BATCH_SIZE = 200;

type RoadSeed = {
  id: string;
  destinationId: string;
  name: string;
  fromFacilityId: string;
  toFacilityId: string;
  distance?: number;
  congestionFactor?: number;
  congestionByMode?: Partial<Record<'walk' | 'bicycle' | 'shuttle', number>>;
  transportTypes?: string[];
  isBidirectional?: boolean;
  polyline?: Array<{ lat: number; lng: number }> | null;
};

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    database: process.env.DB_NAME || 'tracel',
    charset: 'utf8mb4',
  });

  const roads = JSON.parse(fs.readFileSync(ROADS_FILE, 'utf-8')) as RoadSeed[];
  console.log(`Loaded ${roads.length} roads`);

  await conn.query('TRUNCATE TABLE roads');

  let inserted = 0;
  for (let i = 0; i < roads.length; i += BATCH_SIZE) {
    const batch = roads.slice(i, i + BATCH_SIZE).map((r) => [
      r.id,
      r.destinationId,
      r.name || '',
      r.fromFacilityId,
      r.toFacilityId,
      r.distance ?? 0,
      r.congestionFactor ?? 0.85,
      r.congestionByMode ? JSON.stringify(r.congestionByMode) : null,
      JSON.stringify(r.transportTypes?.length ? r.transportTypes : ['walk']),
      r.isBidirectional !== false ? 1 : 0,
      r.polyline ? JSON.stringify(r.polyline) : null,
    ]);

    await conn.query(
      `INSERT INTO roads (id, destination_id, name, from_facility_id, to_facility_id, distance, congestion_factor, congestion_by_mode, transport_types, is_bidirectional, polyline)
       VALUES ?`,
      [batch]
    );

    inserted += batch.length;
    if (inserted % (BATCH_SIZE * 10) === 0 || inserted === roads.length) {
      console.log(`Inserted ${inserted}/${roads.length}`);
    }
  }

  await conn.end();
  console.log('Road import complete');
}

main().catch((err) => {
  console.error('Road import failed:', err);
  process.exit(1);
});
