import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { execute, query } from '../db';

type DestRow = {
  id: string;
  name: string;
  cover_image: string;
  cover_image_landscape?: string;
  cover_image_square?: string;
};

const LIMIT = 20;
const UPLOAD_DIR = path.resolve(__dirname, '../../../data/uploads/destination-covers');
const PUBLIC_PREFIX = '/uploads/destination-covers';

function sanitizeName(name: string): string {
  return name
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 48);
}

async function ensureDir() {
  await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
}

async function fetchJson<T>(url: string): Promise<T | null> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 12000);
  try {
    const res = await fetch(url, {
      signal: ac.signal,
      headers: {
        'User-Agent': 'TracelCoverBot/1.0 (educational project)',
      },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function fetchBuffer(url: string): Promise<Buffer | null> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 15000);
  try {
    const res = await fetch(url, {
      signal: ac.signal,
      headers: {
        'User-Agent': 'TracelCoverBot/1.0 (educational project)',
      },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const ab = await res.arrayBuffer();
    return Buffer.from(ab);
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function lookupImageUrl(name: string): Promise<string | null> {
  const queryText = encodeURIComponent(name.trim());
  type CommonsResp = {
    query?: {
      pages?: Record<string, {
        ns?: number;
        title?: string;
        imageinfo?: Array<{
          url?: string;
          width?: number;
          height?: number;
        }>;
      }>;
    };
  };
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search` +
    `&gsrsearch=${queryText}&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url|size`;
  const data = await fetchJson<CommonsResp>(url);
  if (!data?.query?.pages) return null;

  const candidates = Object.values(data.query.pages)
    .map((p) => p.imageinfo?.[0])
    .filter((info): info is { url?: string; width?: number; height?: number } => Boolean(info))
    .filter((info) => typeof info.url === 'string' && info.url.length > 0)
    .filter((info) => Number(info.width ?? 0) >= 900 && Number(info.height ?? 0) >= 600)
    .sort((a, b) => (Number(b.width ?? 0) * Number(b.height ?? 0)) - (Number(a.width ?? 0) * Number(a.height ?? 0)));

  return candidates[0]?.url ?? null;
}

async function writeCovers(id: string, name: string, image: Buffer) {
  const base = `${id}-${sanitizeName(name)}`;
  const landscapeFile = `${base}-landscape.jpg`;
  const squareFile = `${base}-square.jpg`;
  const landscapeAbs = path.join(UPLOAD_DIR, landscapeFile);
  const squareAbs = path.join(UPLOAD_DIR, squareFile);

  await sharp(image)
    .resize(1280, 720, { fit: 'cover', position: 'attention' })
    .jpeg({ quality: 84 })
    .toFile(landscapeAbs);
  await sharp(image)
    .resize(720, 720, { fit: 'cover', position: 'attention' })
    .jpeg({ quality: 84 })
    .toFile(squareAbs);

  return {
    landscapeUrl: `${PUBLIC_PREFIX}/${landscapeFile}`,
    squareUrl: `${PUBLIC_PREFIX}/${squareFile}`,
  };
}

async function run() {
  await ensureDir();

  const allRows = await query<DestRow>(
    `SELECT id, name, cover_image, cover_image_landscape, cover_image_square
     FROM destinations
     ORDER BY hot_score DESC, id ASC
     LIMIT ${LIMIT}`
  );
  const rows = allRows.filter((d) => {
    const hasLandscape = typeof d.cover_image_landscape === 'string' && d.cover_image_landscape.trim().length > 0;
    const hasSquare = typeof d.cover_image_square === 'string' && d.cover_image_square.trim().length > 0;
    return !(hasLandscape && hasSquare);
  });

  let success = 0;
  let failed = 0;
  const logs: Array<{ id: string; name: string; status: 'ok' | 'fail'; reason?: string; landscapeUrl?: string; squareUrl?: string }> = [];

  for (const d of rows) {
    const imageUrl = await lookupImageUrl(d.name);
    if (!imageUrl) {
      failed += 1;
      logs.push({ id: d.id, name: d.name, status: 'fail', reason: 'no-image-from-commons' });
      continue;
    }

    const buf = await fetchBuffer(imageUrl);
    if (!buf) {
      failed += 1;
      logs.push({ id: d.id, name: d.name, status: 'fail', reason: 'download-failed' });
      continue;
    }

    try {
      const { landscapeUrl, squareUrl } = await writeCovers(d.id, d.name, buf);
      await execute(
        `UPDATE destinations
         SET cover_image = ?, cover_image_landscape = ?, cover_image_square = ?
         WHERE id = ?`,
        [landscapeUrl, landscapeUrl, squareUrl, d.id]
      );
      success += 1;
      logs.push({ id: d.id, name: d.name, status: 'ok', landscapeUrl, squareUrl });
    } catch (err) {
      failed += 1;
      logs.push({ id: d.id, name: d.name, status: 'fail', reason: err instanceof Error ? err.message : 'sharp-failed' });
    }
  }

  console.log(JSON.stringify({ limit: LIMIT, todo: rows.length, success, failed, logs }, null, 2));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
