const fs = require('fs');
const path = require('path');

const FACILITY_PATH = path.join(__dirname, '..', 'cleaned', 'facilities.json');
const OUTPUT_PATH = path.join(
  __dirname,
  '..',
  '..',
  'frontend',
  'src',
  'data',
  'tsinghuaFacilityIntroductions.json'
);

const DEST_ID = 'dest-001';

const CURATED_BY_NAME = {
  二校门: '二校门是清华最早主校门的延续形态，也是校园最具代表性的历史地标之一。',
  大礼堂: '大礼堂是清华早期核心建筑之一，长期承担重要集会、演讲与典礼活动。',
  水木清华: '水木清华位于工字厅北侧，是清华园最具代表性的古典园林景观之一。',
  日晷: '日晷位于大礼堂草坪一带，是清华校园常见的标志性纪念景观。',
  清华学堂: '清华学堂是清华早期重要建筑之一，承载了学校早期教学与学术记忆。',
  清华大学图书馆: '清华大学图书馆是学校核心学术资源空间，承担文献服务与学习支持功能。',
  新清华学堂: '新清华学堂是校园大型文化演出与会议空间，承担多类型公共文化活动。',
  清华大学艺术博物馆: '清华大学艺术博物馆是校园重要公共文化场馆，面向校内外开展展览与教育活动。',
  西体育馆: '西体育馆是清华早期体育建筑之一，见证了学校长期体育传统的发展。',
  近春园: '近春园是清华重要人文景观区，与荷塘景观和校园文学记忆紧密相连。',
  荷塘月色: '荷塘月色景观是清华园经典景点之一，常与校园文学记忆一同被提及。',
};

const normalizeName = (name) =>
  String(name || '')
    .toLowerCase()
    .replace(/[\s·\-—_]/g, '')
    .replace(/[()（）[\]【】]/g, '');

function isUnknownName(name) {
  const n = String(name || '').trim();
  if (!n) return true;
  if (/^\d+$/.test(n)) return true;
  if (/^(入口|出口|gate)$/i.test(n)) return true;
  if (n.length <= 1) return true;
  return false;
}

function getServiceTextByCategory(category) {
  if (category === 'cafe') return '提供饮品与简餐服务';
  if (category === 'restaurant') return '提供餐饮服务';
  if (category === 'restroom') return '提供公共卫生服务';
  if (category === 'parking') return '提供车辆停放服务';
  if (category === 'firstaid') return '提供应急医疗与健康支持';
  return '';
}

function generateBuildingIntro(name) {
  if (name.includes('图书馆')) return `${name}是清华大学校园内的重要学习与文献服务空间。`;
  if (name.includes('实验室')) return `${name}是清华大学校园内的重要实验与科研空间。`;
  if (name.includes('学院') || name.includes('系馆')) return `${name}是清华大学相关院系的教学科研空间之一。`;
  if (name.includes('学堂')) return `${name}是清华大学校园内的重要教学与学术活动空间。`;
  if (name.includes('博物馆') || name.includes('展馆')) return `${name}是清华大学校园内的重要文化展示与交流空间。`;
  if (name.includes('体育馆') || name.includes('操场')) return `${name}是清华大学校园内的体育活动空间。`;
  if (name.includes('宿舍') || name.includes('公寓')) return `${name}是清华大学校园内的生活居住空间。`;
  if (name.includes('食堂') || name.includes('餐厅')) return `${name}是清华大学校园内的餐饮服务空间。`;
  if (name.includes('楼') || name.includes('馆') || name.includes('中心') || name.includes('院')) {
    return `${name}是清华大学校园内的一处教学、科研或综合服务建筑。`;
  }
  return `${name}是清华大学校园内的一处建筑空间。`;
}

function generateOtherIntro(name) {
  if (name.includes('校门') || name.endsWith('门') || name.includes('大门')) return `${name}是清华大学校园内的重要出入口点位。`;
  if (name.includes('广场')) return `${name}是清华大学校园内的公共开放空间。`;
  if (name.includes('草坪')) return `${name}是清华大学校园内的景观绿地空间。`;
  if (name.includes('路') || name.includes('桥')) return `${name}是清华大学校园内的通行连接点位。`;
  if (name.includes('园') || name.includes('景')) return `${name}是清华大学校园内的景观场所。`;
  return `${name}是清华大学校园内的一处功能点位。`;
}

function generateIntro(name, category) {
  if (category === 'scenic_spot') return `${name}是清华大学校园内的代表性景观点之一。`;
  if (category === 'building') return generateBuildingIntro(name);
  if (category === 'other') return generateOtherIntro(name);

  const serviceText = getServiceTextByCategory(category);
  if (serviceText) return `${name}位于清华大学校园范围内，主要${serviceText}。`;
  return `${name}是清华大学校园内的一处场所。`;
}

function findCuratedIntro(name) {
  const normalized = normalizeName(name);
  for (const [key, value] of Object.entries(CURATED_BY_NAME)) {
    const nk = normalizeName(key);
    if (normalized === nk || normalized.includes(nk) || nk.includes(normalized)) return value;
  }
  return null;
}

function main() {
  const facilities = JSON.parse(fs.readFileSync(FACILITY_PATH, 'utf8'));
  const targets = facilities.filter((f) => f.destinationId === DEST_ID);

  const byFacilityId = {};
  const skipped = [];
  const sourceType = { curated: 0, generated: 0 };

  for (const fac of targets) {
    const name = String(fac.name || '').trim();
    if (isUnknownName(name)) {
      skipped.push({ id: fac.id, name: fac.name, category: fac.category });
      continue;
    }

    const curated = findCuratedIntro(name);
    if (curated) {
      byFacilityId[fac.id] = curated;
      sourceType.curated += 1;
      continue;
    }

    byFacilityId[fac.id] = generateIntro(name, fac.category);
    sourceType.generated += 1;
  }

  const output = {
    destinationId: DEST_ID,
    generatedAt: new Date().toISOString(),
    totalFacilities: targets.length,
    recordedFacilities: Object.keys(byFacilityId).length,
    skippedFacilities: skipped.length,
    sourceType,
    byFacilityId,
    skipped,
  };

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');

  console.log(
    JSON.stringify(
      {
        total: targets.length,
        recorded: Object.keys(byFacilityId).length,
        skipped: skipped.length,
        coverageRate: Number(((Object.keys(byFacilityId).length / targets.length) * 100).toFixed(2)),
        sourceType,
      },
      null,
      2
    )
  );
}

main();
