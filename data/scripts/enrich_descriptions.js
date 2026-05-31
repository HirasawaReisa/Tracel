const fs = require('fs');

const INPUT_PATH = 'data/cleaned/destinations.json';
const SOURCE_REPORT_PATH = 'data/cleaned/destination_description_sources.json';
const FAILED_REPORT_PATH = 'data/cleaned/destination_description_failed.json';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function decodeHtmlEntities(text) {
  return String(text || '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function cleanText(text) {
  return decodeHtmlEntities(text)
    .replace(/\[[^\]]+\]/g, '')
    .replace(/[\uFFFD]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function clipDescription(raw, minLen = 80, maxLen = 150) {
  const text = cleanText(raw);
  if (!text) return '';

  // 优先按句号切句，拼到合适长度
  const sentences = text
    .split(/(?<=[。！？])/)
    .map((s) => s.trim())
    .filter(Boolean);

  let out = '';
  for (const s of sentences) {
    if ((out + s).length > maxLen) break;
    out += s;
    if (out.length >= minLen) break;
  }

  if (!out) {
    out = text.slice(0, maxLen);
    if (!/[。！？]$/.test(out)) out += '。';
    return out;
  }

  if (out.length > maxLen) out = out.slice(0, maxLen);
  if (!/[。！？]$/.test(out)) out += '。';
  return out;
}

async function fetchWithRetry(url, retries = 3) {
  let lastErr;
  for (let i = 0; i < retries; i += 1) {
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: HEADERS,
        redirect: 'follow',
        signal: AbortSignal.timeout(20000),
      });
      const text = await res.text();
      return { ok: res.ok, status: res.status, url: res.url, text };
    } catch (err) {
      lastErr = err;
      await sleep(500 * (i + 1));
    }
  }
  throw lastErr;
}

function parseTitle(html) {
  const m = html.match(/<title>([\s\S]*?)<\/title>/i);
  return cleanText(m ? m[1] : '');
}

function parseMetaDescription(html) {
  const m = html.match(/<meta\s+name=["']description["']\s+content=["']([\s\S]*?)["']\s*\/?\s*>/i)
    || html.match(/<meta\s+content=["']([\s\S]*?)["']\s+name=["']description["']\s*\/?\s*>/i);
  return cleanText(m ? m[1] : '');
}

function extractFirstBaikeItemLink(html) {
  const hits = [...html.matchAll(/href=["'](\/item\/[^"'#?<>\s]+(?:\/\d+)?)?["']/g)]
    .map((m) => m[1])
    .filter(Boolean);
  const unique = [...new Set(hits)];
  return unique[0] ? `https://baike.baidu.com${unique[0]}` : null;
}

async function fetchBaikeIntroByItem(name) {
  const url = `https://baike.baidu.com/item/${encodeURIComponent(name)}`;
  const page = await fetchWithRetry(url);
  const desc = parseMetaDescription(page.text);
  const title = parseTitle(page.text);
  if (!desc || desc.length < 30) return null;
  return {
    descriptionRaw: desc,
    sourceUrl: page.url || url,
    sourceName: '百度百科',
    sourceTitle: title,
    confidence: title.includes(name) ? 'high' : 'medium',
  };
}

async function fetchBaikeIntroBySearch(name, city) {
  const keyword = city ? `${name} ${city}` : name;
  const searchUrl = `https://baike.baidu.com/search/word?word=${encodeURIComponent(keyword)}`;
  const page = await fetchWithRetry(searchUrl);
  const hit = extractFirstBaikeItemLink(page.text);
  if (!hit) return null;
  const item = await fetchWithRetry(hit);
  const desc = parseMetaDescription(item.text);
  const title = parseTitle(item.text);
  if (!desc || desc.length < 30) return null;
  return {
    descriptionRaw: desc,
    sourceUrl: item.url || hit,
    sourceName: '百度百科',
    sourceTitle: title,
    confidence: title.includes(name) ? 'medium' : 'low',
  };
}

async function getIntro(destination) {
  const name = destination.name;
  const city = destination?.location?.city || '';

  try {
    const direct = await fetchBaikeIntroByItem(name);
    if (direct) return direct;
  } catch (_) {}

  try {
    const searched = await fetchBaikeIntroBySearch(name, city);
    if (searched) return searched;
  } catch (_) {}

  return null;
}

async function main() {
  const destinations = JSON.parse(fs.readFileSync(INPUT_PATH, 'utf8'));
  const sourceReport = [];
  const failed = [];

  let updated = 0;

  for (let i = 0; i < destinations.length; i += 1) {
    const d = destinations[i];
    process.stdout.write(`[${i + 1}/${destinations.length}] ${d.name} ... `);

    const intro = await getIntro(d);
    if (!intro) {
      process.stdout.write('FAILED\n');
      failed.push({ id: d.id, name: d.name, city: d.location?.city || '' });
      await sleep(250);
      continue;
    }

    const finalDesc = clipDescription(intro.descriptionRaw, 80, 150);
    if (!finalDesc || finalDesc.length < 40) {
      process.stdout.write('TOO_SHORT\n');
      failed.push({ id: d.id, name: d.name, city: d.location?.city || '', reason: 'too_short' });
      await sleep(250);
      continue;
    }

    d.description = finalDesc;
    updated += 1;
    sourceReport.push({
      id: d.id,
      name: d.name,
      city: d.location?.city || '',
      sourceName: intro.sourceName,
      sourceTitle: intro.sourceTitle,
      sourceUrl: intro.sourceUrl,
      confidence: intro.confidence,
      description: finalDesc,
      fetchedAt: new Date().toISOString(),
    });

    process.stdout.write('OK\n');
    await sleep(250);
  }

  fs.writeFileSync(INPUT_PATH, JSON.stringify(destinations, null, 2) + '\n', 'utf8');
  fs.writeFileSync(SOURCE_REPORT_PATH, JSON.stringify(sourceReport, null, 2) + '\n', 'utf8');
  fs.writeFileSync(FAILED_REPORT_PATH, JSON.stringify(failed, null, 2) + '\n', 'utf8');

  console.log(`\nDone. updated=${updated}, failed=${failed.length}, total=${destinations.length}`);
}

main().catch((err) => {
  console.error('enrich failed:', err);
  process.exit(1);
});
