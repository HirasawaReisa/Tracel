import path from 'path';
import fs from 'fs';
import { pool } from '../db';

function readSqlStatementsFromMigration(relativePath: string): string[] | null {
  const candidates = [
    path.resolve(__dirname, `./migrations/${relativePath}`),
    path.resolve(__dirname, `../migrations/${relativePath}`),
    path.resolve(__dirname, `../src/migrations/${relativePath}`),
    path.resolve(__dirname, `../../src/migrations/${relativePath}`),
  ];
  const migrationPath = candidates.find((p) => fs.existsSync(p));
  if (!migrationPath) {
    console.warn(`Migration file not found: ${candidates.join(' | ')}`);
    return null;
  }

  return fs
    .readFileSync(migrationPath, 'utf8')
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export async function ensureDiarySchema(): Promise<void> {
  const [columnRows] = await pool.query<any[]>('SHOW COLUMNS FROM diaries');
  const existing = new Set(columnRows.map((row) => String(row.Field)));
  const [indexRows] = await pool.query<any[]>('SHOW INDEX FROM diaries');
  const existingIndexes = new Set(indexRows.map((row) => String(row.Key_name)));
  const ftRows = indexRows.filter((row) => String(row.Key_name) === 'ft_diary_search');
  const parserName = ftRows[0] ? String(ftRows[0].Parser ?? '').toLowerCase() : '';
  const hasNgramParser = parserName === 'ngram';
  const alterClauses: string[] = [];

  if (!existing.has('content_search')) {
    alterClauses.push('ADD COLUMN content_search TEXT NOT NULL AFTER content');
  }
  if (!existing.has('payload_codec')) {
    alterClauses.push('ADD COLUMN payload_codec VARCHAR(32) DEFAULT NULL AFTER tags_json');
  }
  if (!existing.has('payload_raw_size')) {
    alterClauses.push('ADD COLUMN payload_raw_size INT DEFAULT NULL AFTER payload_codec');
  }
  if (!existing.has('payload_size')) {
    alterClauses.push('ADD COLUMN payload_size INT DEFAULT NULL AFTER payload_raw_size');
  }
  if (!existing.has('payload_blob')) {
    alterClauses.push('ADD COLUMN payload_blob LONGBLOB DEFAULT NULL AFTER payload_size');
  }

  if (alterClauses.length > 0) {
    await pool.query(`ALTER TABLE diaries ${alterClauses.join(', ')}`);
    console.log(`Applied diary schema patch: ${alterClauses.length} column(s) added.`);
  }

  if (!existingIndexes.has('ft_diary_search')) {
    await pool.query(
      'ALTER TABLE diaries ADD FULLTEXT INDEX ft_diary_search (title, content_search, destination_name, author_name) WITH PARSER ngram'
    );
    console.log('Applied diary schema patch: fulltext index ft_diary_search added with ngram parser.');
  } else if (!hasNgramParser) {
    await pool.query('ALTER TABLE diaries DROP INDEX ft_diary_search');
    await pool.query(
      'ALTER TABLE diaries ADD FULLTEXT INDEX ft_diary_search (title, content_search, destination_name, author_name) WITH PARSER ngram'
    );
    console.log('Applied diary schema patch: fulltext index ft_diary_search rebuilt with ngram parser.');
  }

  if (!existingIndexes.has('idx_diary_title')) {
    await pool.query('ALTER TABLE diaries ADD INDEX idx_diary_title (title)');
    console.log('Applied diary schema patch: index idx_diary_title added.');
  }

  await pool.query(
    "UPDATE diaries SET content_search = COALESCE(content, '') WHERE content_search IS NULL OR content_search = ''"
  );
}

export async function ensureAIVideoTables(): Promise<void> {
  const statements = readSqlStatementsFromMigration('20260524_ai_video_jobs.sql');
  if (!statements) return;
  for (const stmt of statements) {
    await pool.query(stmt);
  }
}

export async function ensureFoodSchema(): Promise<void> {
  const [columnRows] = await pool.query<any[]>('SHOW COLUMNS FROM foods');
  const existing = new Set(columnRows.map((row) => String(row.Field)));
  if (!existing.has('rating_count')) {
    await pool.query('ALTER TABLE foods ADD COLUMN rating_count INT NOT NULL DEFAULT 0 AFTER rating');
    console.log('Applied food schema patch: column rating_count added.');
  }
  if (!existing.has('price')) return;
  await pool.query('ALTER TABLE foods DROP COLUMN price');
  console.log('Applied food schema patch: column price removed.');
}

export async function ensureFoodRatingsTable(): Promise<void> {
  const [rows] = await pool.query<any[]>("SHOW TABLES LIKE 'food_ratings'");
  if (rows.length > 0) return;
  const statements = readSqlStatementsFromMigration('20260530_add_food_ratings_table.sql');
  if (!statements) return;
  for (const stmt of statements) {
    await pool.query(stmt);
  }
  console.log('Applied food schema patch: table food_ratings added.');
}

export async function ensureDestinationCoverSchema(): Promise<void> {
  const [columnRows] = await pool.query<any[]>('SHOW COLUMNS FROM destinations');
  const existing = new Set(columnRows.map((row) => String(row.Field)));
  const alterClauses: string[] = [];

  if (!existing.has('cover_image_landscape')) {
    alterClauses.push("ADD COLUMN cover_image_landscape VARCHAR(500) NOT NULL DEFAULT '' AFTER cover_image");
  }
  if (!existing.has('cover_image_square')) {
    alterClauses.push("ADD COLUMN cover_image_square VARCHAR(500) NOT NULL DEFAULT '' AFTER cover_image_landscape");
  }

  if (alterClauses.length > 0) {
    await pool.query(`ALTER TABLE destinations ${alterClauses.join(', ')}`);
    console.log(`Applied destination schema patch: ${alterClauses.length} cover image column(s) added.`);
  }

  await pool.query(
    "UPDATE destinations SET cover_image_landscape = cover_image WHERE (cover_image_landscape IS NULL OR cover_image_landscape = '')"
  );
  await pool.query(
    "UPDATE destinations SET cover_image_square = cover_image WHERE (cover_image_square IS NULL OR cover_image_square = '')"
  );
}
