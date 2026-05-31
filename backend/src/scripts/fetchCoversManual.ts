import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const UPLOAD_DIR = path.resolve(__dirname, '../../../../data/uploads/destination-covers');
const PUBLIC_PREFIX = '/uploads/destination-covers';

const TARGETS: Array<{ id: string; name: string; file: string }> = [
  { id: 'dest-005', name: '北京理工大学', file: 'Main_gate_of_Beijing_Institute_of_Technology_main_campus_(20210523072112).jpg' },
  { id: 'dest-009', name: '中央民族大学', file: 'Minzu_University_of_China_(20170330115818).jpg' },
  { id: 'dest-010', name: '北京交通大学', file: 'Snow_Senery_in_Beijing_Jiaotong_University_-_panoramio.jpg' },
  { id: 'dest-011', name: '北京科技大学', file: 'School_of_Materials_Science_and_Engineering_USTB.jpg' },
  { id: 'dest-012', name: '北京林业大学', file: 'Beijing_Forestry_University_(9560160003).jpg' },
  { id: 'dest-014', name: '中国传媒大学', file: 'Communication_University_of_China_campus_1.jpg' },
  { id: 'dest-015', name: '对外经济贸易大学', file: 'UIBE_International_Plaza_(20230213150741).jpg' },
  { id: 'dest-017', name: '中国政法大学', file: 'East_gate_of_CUPL_Haidian_Campus_(20220324135443).jpg' },
];

// 中央财经、北体大、华北电力 - 用 Wikimedia API 搜索
const SEARCH_TARGETS: Array<{ id: string; name: string; query: string }> = [
  { id: 'dest-016', name: '中央财经大学', query: 'Central University of Finance and Economics Beijing' },
  { id: 'dest-018', name: '北京体育大学', query: 'Beijing Sport University' },
  { id: 'dest-019', name: '华北电力大学', query: 'North China Electric Power University Beijing' },
];

function sanitizeName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_').slice(0, 48);
}

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchBuffer(url: string, retries = 3): Promise<Buffer | null> {
  for (let i = 0; i < retries; i++) {
    if (i > 0) {
      const wait = 5000 * i;
      console.log(`    等待 ${wait/1000}s 后重试...`);
      await sleep(wait);
    }
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
          'Referer': 'https://commons.wikimedia.org/',
        },
        signal: AbortSignal.timeout(30000),
      });
      if (res.status === 429) {
        const retryAfter = res.headers.get('retry-after');
        const wait = retryAfter ? parseInt(retryAfter) * 1000 : 10000;
        console.log(`    429 限速, 等待 ${wait/1000}s...`);
        await sleep(wait);
        continue;
      }
      if (!res.ok) { console.log(`    HTTP ${res.status}`); return null; }
      return Buffer.from(await res.arrayBuffer());
    } catch (e) {
      console.log(`    fetch error: ${(e as Error).message}`);
    }
  }
  return null;
}

async function getWikimediaUrl(filename: string): Promise<string | null> {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&titles=File:${encodeURIComponent(filename)}&prop=imageinfo&iiprop=url|size`;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'TracelCoverBot/1.0' } });
    const data = await res.json() as any;
    const pages = data?.query?.pages;
    if (!pages) return null;
    const page = Object.values(pages)[0] as any;
    return page?.imageinfo?.[0]?.url ?? null;
  } catch {
    return null;
  }
}

async function searchWikimediaImage(query: string): Promise<string | null> {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url|size`;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'TracelCoverBot/1.0' } });
    const data = await res.json() as any;
    const pages = data?.query?.pages;
    if (!pages) return null;
    const candidates = Object.values(pages)
      .map((p: any) => p.imageinfo?.[0])
      .filter((i: any) => i?.url && Number(i.width) >= 800)
      .sort((a: any, b: any) => Number(b.width) * Number(b.height) - Number(a.width) * Number(a.height));
    return (candidates[0] as any)?.url ?? null;
  } catch {
    return null;
  }
}

async function writeCovers(id: string, name: string, image: Buffer) {
  const base = `${id}-${sanitizeName(name)}`;
  const landscapeFile = `${base}-landscape.jpg`;
  const squareFile = `${base}-square.jpg`;

  await sharp(image)
    .resize(1280, 720, { fit: 'cover', position: 'attention' })
    .jpeg({ quality: 84 })
    .toFile(path.join(UPLOAD_DIR, landscapeFile));

  await sharp(image)
    .resize(720, 720, { fit: 'cover', position: 'attention' })
    .jpeg({ quality: 84 })
    .toFile(path.join(UPLOAD_DIR, squareFile));

  return {
    landscapeUrl: `${PUBLIC_PREFIX}/${landscapeFile}`,
    squareUrl: `${PUBLIC_PREFIX}/${squareFile}`,
  };
}

async function run() {
  await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });

  const db = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '147272',
    database: process.env.DB_NAME || 'tracel',
  });

  const results: any[] = [];

  // 处理已知文件名的目的地
  for (const t of TARGETS) {
    console.log(`[${t.id}] ${t.name} - 获取图片URL...`);
    const imgUrl = await getWikimediaUrl(t.file);
    if (!imgUrl) {
      console.log(`  ✗ 未找到图片URL`);
      results.push({ ...t, status: 'fail', reason: 'no-url' });
      continue;
    }
    console.log(`  URL: ${imgUrl.slice(0, 80)}`);
    await sleep(3000); // 避免限速
    const buf = await fetchBuffer(imgUrl);
    if (!buf) {
      console.log(`  ✗ 下载失败`);
      results.push({ ...t, status: 'fail', reason: 'download-failed' });
      continue;
    }
    try {
      const { landscapeUrl, squareUrl } = await writeCovers(t.id, t.name, buf);
      await db.execute(
        'UPDATE destinations SET cover_image = ?, cover_image_landscape = ?, cover_image_square = ? WHERE id = ?',
        [landscapeUrl, landscapeUrl, squareUrl, t.id]
      );
      console.log(`  ✓ 成功`);
      results.push({ ...t, status: 'ok', landscapeUrl, squareUrl });
    } catch (err) {
      console.log(`  ✗ 处理失败: ${err}`);
      results.push({ ...t, status: 'fail', reason: String(err) });
    }
  }

  // 处理需要搜索的目的地
  for (const t of SEARCH_TARGETS) {
    console.log(`[${t.id}] ${t.name} - 搜索图片...`);
    await sleep(3000);
    const imgUrl = await searchWikimediaImage(t.query);
    if (!imgUrl) {
      console.log(`  ✗ 搜索无结果`);
      results.push({ ...t, status: 'fail', reason: 'no-search-result' });
      continue;
    }
    console.log(`  URL: ${imgUrl.slice(0, 80)}`);
    await sleep(3000);
    const buf = await fetchBuffer(imgUrl);
    if (!buf) {
      console.log(`  ✗ 下载失败`);
      results.push({ ...t, status: 'fail', reason: 'download-failed' });
      continue;
    }
    try {
      const { landscapeUrl, squareUrl } = await writeCovers(t.id, t.name, buf);
      await db.execute(
        'UPDATE destinations SET cover_image = ?, cover_image_landscape = ?, cover_image_square = ? WHERE id = ?',
        [landscapeUrl, landscapeUrl, squareUrl, t.id]
      );
      console.log(`  ✓ 成功`);
      results.push({ ...t, status: 'ok', landscapeUrl, squareUrl });
    } catch (err) {
      console.log(`  ✗ 处理失败: ${err}`);
      results.push({ ...t, status: 'fail', reason: String(err) });
    }
  }

  await db.end();

  const ok = results.filter(r => r.status === 'ok').length;
  const fail = results.filter(r => r.status !== 'ok').length;
  console.log(`\n完成: ${ok} 成功, ${fail} 失败`);
  results.filter(r => r.status !== 'ok').forEach(r => console.log(`  失败: ${r.name} - ${r.reason}`));
}

run().catch(err => { console.error(err); process.exit(1); });
