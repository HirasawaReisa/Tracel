const fs = require('fs');
const path = require('path');

const FACILITY_PATH = path.join(__dirname, '..', 'cleaned', 'facilities.json');
const INTRO_PATH = path.join(__dirname, '..', '..', 'frontend', 'src', 'data', 'tsinghuaFacilityIntroductions.json');

const DEST_ID = 'dest-001';
const SOURCE_URLS = [
  'https://www.tsinghua.edu.cn/info/1966/76622.htm',
  'https://www.tsinghua.edu.cn/zjqh/xyfg/xyjg.htm',
];

const ALIAS_MAP = {
  清华主楼: ['中央主楼', '东主楼', '西主楼', '主楼'],
  第六教学楼: ['第六教学楼A区', '第六教学楼B区', '第六教学楼C区', '第六教学楼', '裕元楼'],
  新土木馆: ['新土木馆', '何善衡楼'],
  综合体育中心: ['综合体育中心'],
  跳水馆: ['游泳馆', '跳水馆'],
  紫荆学生公寓: ['紫荆学生公寓', '紫荆公寓'],
  紫荆公寓区: ['紫荆学生公寓', '紫荆公寓'],
  二校门: ['二校门'],
  日晷: ['日晷'],
  清华学堂: ['清华学堂'],
  工字厅: ['工字厅'],
  水木清华: ['水木清华'],
  自清亭: ['自清亭'],
  闻亭: ['闻亭'],
  大礼堂: ['大礼堂'],
  科学馆: ['科学馆'],
  同方部: ['同方部'],
  '新水利馆、电机馆、同方部': ['新水利馆', '电机馆', '同方部'],
  六教: ['第六教学楼A区', '第六教学楼B区', '第六教学楼C区', '第六教学楼', '六教'],
  图书馆: ['清华大学图书馆', '图书馆'],
  艺术博物馆: ['清华大学艺术博物馆', '艺术博物馆'],
  理学院楼: ['物理学院楼', '理学院楼'],
  天文台: ['清华天文台', '天文台'],
  近春园: ['近春园西楼', '近春园'],
  主楼: ['中央主楼', '东主楼', '西主楼', '主楼'],
};

const STOP_TITLES = new Set([
  '出自晋人谢混诗句',
  '光绪三代礼部侍郎殷兆镛撰书的名联',
]);

function normalizeName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[\s·\-—_]/g, '')
    .replace(/[()（）[\]【】]/g, '');
}

function decodeEntities(text) {
  return String(text || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"');
}

function htmlToText(html) {
  return decodeEntities(
    String(html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<\/p>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/\r/g, '')
    .replace(/\n+/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function clipIntro(text, maxLen = 220) {
  const raw = String(text || '').trim();
  if (!raw) return '';
  if (raw.length <= maxLen) return raw;
  const chunk = raw.slice(0, maxLen);
  const idx = Math.max(chunk.lastIndexOf('。'), chunk.lastIndexOf('；'), chunk.lastIndexOf('！'));
  if (idx >= 40) return chunk.slice(0, idx + 1);
  return chunk + '。';
}

function extractSectionsFromText(text) {
  const compact = text.replace(/\n/g, ' ');
  const regex = /([^\s：]{2,30})：([^：]{20,1200}?)(?=(?:[^\s：]{2,30}：)|$)/g;
  const sections = [];
  for (const m of compact.matchAll(regex)) {
    const title = String(m[1] || '').trim();
    const body = clipIntro(String(m[2] || '').trim());
    if (!title || !body || body.length < 20) continue;
    if (STOP_TITLES.has(title)) continue;
    sections.push({ title, body });
  }
  return sections;
}

function extractSectionsFromXyjgHtml(html) {
  const sections = [];
  const regex = /<h5>([\s\S]*?)<\/h5>[\s\S]*?<p[\s\S]*?>([\s\S]*?)<\/p>/gi;
  for (const m of html.matchAll(regex)) {
    const title = htmlToText(m[1]).replace(/\n/g, ' ').trim();
    const body = clipIntro(htmlToText(m[2]).replace(/\n/g, ' '));
    if (!title || !body || body.length < 20) continue;
    if (STOP_TITLES.has(title)) continue;
    sections.push({ title, body });
  }
  return sections;
}

function findMatchingFacilities(facilities, title) {
  const aliasList = ALIAS_MAP[title] || [title];
  const normalizedAliases = aliasList.map((name) => normalizeName(name));
  const allowedCategories = new Set(['building', 'scenic_spot', 'other']);

  const isSuffixMatch = (facilityName, alias) => {
    if (facilityName === alias) return true;
    if (!facilityName.startsWith(alias)) return false;
    const suffix = facilityName.slice(alias.length);
    if (!suffix) return true;
    return /^(?:[A-Za-z]区|[东西南北]区?|[0-9一二三四五六七八九十]+号楼|[0-9一二三四五六七八九十]+号|[A-Za-z]座|[0-9]+区)$/.test(suffix);
  };

  return facilities.filter((f) => {
    if (!allowedCategories.has(f.category)) return false;
    const fn = normalizeName(f.name);
    if (!fn) return false;
    return normalizedAliases.some((alias) => isSuffixMatch(fn, alias));
  });
}

async function fetchSectionsFromUrl(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  const html = await res.text();
  if (url.includes('/xyfg/xyjg.htm')) {
    return extractSectionsFromXyjgHtml(html).map((s) => ({ ...s, sourceUrl: url }));
  }
  const text = htmlToText(html);
  return extractSectionsFromText(text).map((s) => ({ ...s, sourceUrl: url }));
}

async function main() {
  const facilities = JSON.parse(fs.readFileSync(FACILITY_PATH, 'utf8')).filter((f) => f.destinationId === DEST_ID);
  const introData = JSON.parse(fs.readFileSync(INTRO_PATH, 'utf8'));
  const byFacilityId = { ...(introData.byFacilityId || {}) };

  const sections = [];
  for (const url of SOURCE_URLS) {
    const partial = await fetchSectionsFromUrl(url);
    sections.push(...partial);
  }

  const sourceRecords = [];
  for (const section of sections) {
    const hits = findMatchingFacilities(facilities, section.title);
    for (const fac of hits) {
      if (!byFacilityId[fac.id]) byFacilityId[fac.id] = section.body;
      sourceRecords.push({
        facilityId: fac.id,
        facilityName: fac.name,
        sectionTitle: section.title,
        sourceUrl: section.sourceUrl,
      });
    }
  }

  const recordedFacilities = Object.keys(byFacilityId).length;
  const output = {
    ...introData,
    generatedAt: new Date().toISOString(),
    recordedFacilities,
    skippedFacilities: facilities.length - recordedFacilities,
    sourceType: {
      ...(introData.sourceType || {}),
      officialExtracted: sourceRecords.length,
    },
    byFacilityId,
    sourceRecords,
  };
  fs.writeFileSync(INTRO_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');

  console.log(
    JSON.stringify(
      {
        totalFacilities: facilities.length,
        sections: sections.length,
        officialMappedRecords: sourceRecords.length,
        recordedFacilities,
        skippedFacilities: facilities.length - recordedFacilities,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error('[official-enrich] failed', err);
  process.exit(1);
});
