import { execute, query } from '../db';

type RouteRow = {
  id: string;
  destination_id: string;
  name: string;
  stops: string | string[];
};

type DestinationRow = {
  id: string;
  name: string;
  type: 'scenic' | 'campus';
};

type FacilityRow = {
  id: string;
  name: string;
  category: string;
};

const SCENIC_CLASSIC_SUFFIX = ['地标巡礼路线', '精华首访路线', '风景名片路线', '经典环游路线'];
const CAMPUS_CLASSIC_SUFFIX = ['校园地标漫游路线', '学术人文路线', '校史风景路线', '校园精华路线'];
const RELAX_SUFFIX = ['慢游散步路线', '轻松舒享路线', '半日漫步路线', '从容闲逛路线'];
const FOOD_SUFFIX = ['风味寻味路线', '咖啡补给路线', '人气觅食路线', '食堂餐吧路线'];

function parseStops(stops: string | string[]): string[] {
  if (Array.isArray(stops)) return stops.filter((x) => typeof x === 'string' && x.trim().length > 0);
  if (typeof stops !== 'string') return [];
  try {
    const parsed = JSON.parse(stops);
    return Array.isArray(parsed)
      ? parsed.filter((x) => typeof x === 'string' && x.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

function classifyRoute(name: string): 'food' | 'relax' | 'classic' {
  if (/美食|觅食|餐|咖啡|食堂/i.test(name)) return 'food';
  if (/轻松|慢游|漫步|舒享|闲逛/i.test(name)) return 'relax';
  return 'classic';
}

function cleanKeyword(raw: string, destinationName: string): string {
  let s = raw.trim();
  if (!s) return '';
  const removable = [
    destinationName,
    '大学',
    '景区',
    '公园',
    '博物院',
    '遗址',
    '风光带',
    '风景区',
    '餐厅',
    '咖啡馆',
    '咖啡',
    '食堂',
    '酒店',
    '停车场',
    '公共厕所',
    '卫生间',
    '急诊',
    '门',
    '校区',
  ];
  for (const token of removable) s = s.replaceAll(token, '');
  s = s.replace(/[()（）·\-—_,，。:：]/g, '').trim();
  if (!s) return '';
  if (s.length > 8) s = s.slice(0, 8);
  return s;
}

function pickThemeWord(
  routeType: 'food' | 'relax' | 'classic',
  destinationName: string,
  facilities: FacilityRow[]
): string {
  const byType = (cats: string[]) => facilities.filter((f) => cats.includes(f.category));
  const pickFrom = (list: FacilityRow[]) => {
    for (const f of list) {
      const keyword = cleanKeyword(f.name, destinationName);
      if (keyword.length >= 2) return keyword;
    }
    return '';
  };

  if (routeType === 'food') {
    const k = pickFrom(byType(['restaurant', 'cafe', 'canteen']));
    return k || cleanKeyword(destinationName, destinationName) || '风味';
  }
  if (routeType === 'relax') {
    const k = pickFrom(byType(['scenic_spot', 'building', 'other']));
    return k || cleanKeyword(destinationName, destinationName) || '慢游';
  }
  const k = pickFrom(byType(['scenic_spot', 'building']));
  return k || cleanKeyword(destinationName, destinationName) || '地标';
}

function buildName(
  destination: DestinationRow,
  routeType: 'food' | 'relax' | 'classic',
  theme: string,
  orderIdx: number
): string {
  const suffixes =
    routeType === 'food'
      ? FOOD_SUFFIX
      : routeType === 'relax'
        ? RELAX_SUFFIX
        : destination.type === 'campus'
          ? CAMPUS_CLASSIC_SUFFIX
          : SCENIC_CLASSIC_SUFFIX;
  const suffix = suffixes[orderIdx % suffixes.length];
  const safeTheme = theme === '地标' ? cleanKeyword(destination.name, destination.name) || '城市' : theme;
  let name = `${safeTheme}${suffix}`;
  name = name
    .replace(/校园校园/g, '校园')
    .replace(/地标地标/g, '地标')
    .replace(/风味风味/g, '风味')
    .replace(/慢游慢游/g, '慢游');
  return name;
}

async function run() {
  const destinations = await query<DestinationRow>('SELECT id, name, type FROM destinations');
  const destMap = new Map(destinations.map((d) => [d.id, d]));
  const allFacilities = await query<FacilityRow & { destination_id: string }>(
    'SELECT id, destination_id, name, category FROM facilities'
  );
  const facilityMap = new Map(allFacilities.map((f) => [f.id, f]));

  const routes = await query<RouteRow>(
    'SELECT id, destination_id, name, stops FROM tour_routes WHERE type = ? ORDER BY destination_id ASC, id ASC',
    ['classic']
  );

  let renamed = 0;
  let unchanged = 0;
  let skipped = 0;
  const previews: Array<{ id: string; destination: string; oldName: string; newName: string }> = [];

  const byDest = new Map<string, RouteRow[]>();
  for (const r of routes) {
    const list = byDest.get(r.destination_id) ?? [];
    list.push(r);
    byDest.set(r.destination_id, list);
  }

  for (const [destinationId, destRoutes] of byDest) {
    const dest = destMap.get(destinationId);
    if (!dest) {
      skipped += destRoutes.length;
      continue;
    }

    const usedNames = new Set<string>();
    for (let i = 0; i < destRoutes.length; i += 1) {
      const route = destRoutes[i];
      const routeType = classifyRoute(route.name);
      const stopIds = parseStops(route.stops);
      const facilities: FacilityRow[] = stopIds
        .map((id) => facilityMap.get(id))
        .filter((f): f is FacilityRow & { destination_id: string } => Boolean(f))
        .map((f) => ({ id: f.id, name: f.name, category: f.category }));

      const theme = pickThemeWord(routeType, dest.name, facilities);
      let newName = buildName(dest, routeType, theme, i);
      let dedupeIdx = 1;
      while (usedNames.has(newName)) {
        dedupeIdx += 1;
        newName = `${buildName(dest, routeType, theme, i)}${dedupeIdx}`;
      }
      usedNames.add(newName);

      if (newName === route.name) {
        unchanged += 1;
        continue;
      }

      await execute('UPDATE tour_routes SET name = ? WHERE id = ?', [newName, route.id]);
      renamed += 1;
      if (previews.length < 40) {
        previews.push({ id: route.id, destination: dest.name, oldName: route.name, newName });
      }
    }
  }

  console.log(
    JSON.stringify(
      {
        totalClassicRoutes: routes.length,
        renamed,
        unchanged,
        skipped,
        preview: previews,
      },
      null,
      2
    )
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
