import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const FACILITIES_FILE = path.resolve(__dirname, '../../../data/cleaned/facilities.json');
const GATES_FILE = path.resolve(__dirname, '../../../data/cleaned/gates.json');
const BATCH_SIZE = 1000;

type FacilitySeed = {
  id: string;
  destinationId: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  floor?: number | null;
  buildingId?: string | null;
  hotScore?: number | null;
  isOpen?: boolean;
  is_gate?: boolean;
};

function readJson<T>(filePath: string): T[] {
  if (!fs.existsSync(filePath)) return [];
  return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T[];
}

async function main() {
  const conn = await mysql.createConnection({
    host: '127.0.0.1',
    port: 3306,
    user: 'root',
    password: '147272',
    database: 'tracel',
    charset: 'utf8mb4',
  });

  const facilities = readJson<FacilitySeed>(FACILITIES_FILE);
  const gates = readJson<FacilitySeed>(GATES_FILE).map((g) => ({ ...g, is_gate: true }));
  const rows = [...facilities, ...gates];

  console.log(`Loaded ${rows.length} facilities`);
  await conn.query('SET FOREIGN_KEY_CHECKS = 0');
  await conn.query('DELETE FROM roads');
  await conn.query('DELETE FROM facilities');
  await conn.query('SET FOREIGN_KEY_CHECKS = 1');

  let inserted = 0;
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    const values = batch.map((f) => [
      f.id,
      f.destinationId,
      f.name,
      f.category || 'other',
      f.lat,
      f.lng,
      f.floor ?? null,
      f.buildingId ?? null,
      f.hotScore ?? null,
      f.isOpen === false ? 0 : 1,
      f.is_gate ? 1 : 0,
    ]);

    await conn.query(
      `INSERT INTO facilities (id, destination_id, name, category, lat, lng, floor, building_id, hot_score, is_open, is_gate)
       VALUES ?`,
      [values]
    );

    inserted += batch.length;
    if (inserted % (BATCH_SIZE * 10) === 0 || inserted === rows.length) {
      console.log(`Inserted ${inserted}/${rows.length}`);
    }
  }

  await conn.end();
  console.log('Facility import complete');
}

main().catch((err) => {
  console.error('Facility import failed:', err);
  process.exit(1);
});
