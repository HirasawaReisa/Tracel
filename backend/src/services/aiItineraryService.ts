import { HttpError } from '../middleware/errors';
import { query } from '../db';
import { getDashscopeApiKey } from './systemSettings';

const DASHSCOPE_BASE_URL = (process.env.DASHSCOPE_BASE_URL || 'https://dashscope.aliyuncs.com').replace(/\/+$/, '');
const DASHSCOPE_ITINERARY_MODEL = process.env.DASHSCOPE_ITINERARY_MODEL || 'qwen3.6-flash';

type FacilityLiteRow = {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  floor: number | null;
  building_id: string | null;
  is_gate: number | null;
  is_open: number | null;
};

export type ItineraryPlanInput = {
  destinationId: string;
  durationMinutes: number;
  startTime?: string;
  preferences: string;
};

export type ItineraryPlanSegment = {
  index: number;
  start: string;
  end: string;
  facilityId: string;
  facilityName: string;
  activity: string;
  reason: string;
  tags?: string[];
};

export type ItineraryPlanResult = {
  summary: string;
  totalMinutes: number;
  segments: ItineraryPlanSegment[];
  tips: string[];
};

function normalizeFacilityName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[()（）\[\]【】·•\-—_'"`.,，。:：]/g, '');
}

function parseJson<T>(input: unknown, fallback: T): T {
  if (input && typeof input === 'object') return input as T;
  if (typeof input !== 'string') return fallback;
  try {
    return JSON.parse(input) as T;
  } catch {
    return fallback;
  }
}

async function callJson(url: string, init: RequestInit): Promise<any> {
  const resp = await fetch(url, init);
  const text = await resp.text();
  let parsed: any = null;
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = null;
  }
  if (!resp.ok) {
    const msg = parsed?.message || parsed?.error?.message || text || `HTTP ${resp.status}`;
    throw new HttpError(502, `AI 接口调用失败: ${msg}`);
  }
  return parsed;
}

async function getDashscopeApiKeyOrThrow(): Promise<string> {
  const { apiKey } = await getDashscopeApiKey();
  if (!apiKey) throw new HttpError(500, '未配置 DASHSCOPE_API_KEY，无法生成 AI 行程单');
  return apiKey;
}

function isRealFacility(row: Pick<FacilityLiteRow, 'id' | 'name'>): boolean {
  if (row.id.startsWith('fac-rn-')) return false;
  if (row.name.startsWith('路网节点-')) return false;
  return true;
}

function validateAndNormalizePlan(
  raw: any,
  input: ItineraryPlanInput,
  facilities: Array<{ id: string; name: string }>
): ItineraryPlanResult {
  const allowed = new Map(facilities.map((f) => [f.id, f]));
  const byNameExact = new Map<string, { id: string; name: string }>();
  const byNameLoose = new Map<string, { id: string; name: string }>();
  for (const fac of facilities) {
    const exactKey = fac.name.trim();
    if (exactKey && !byNameExact.has(exactKey)) byNameExact.set(exactKey, fac);
    const looseKey = normalizeFacilityName(fac.name);
    if (looseKey && !byNameLoose.has(looseKey)) byNameLoose.set(looseKey, fac);
  }

  const totalMinutes = Math.max(60, Math.min(24 * 60, Number(raw?.totalMinutes || input.durationMinutes)));
  const summary = String(raw?.summary || '').trim() || `总时长约 ${totalMinutes} 分钟的行程安排`;
  const tips = Array.isArray(raw?.tips) ? raw.tips.map((x: unknown) => String(x)).slice(0, 8) : [];

  const source = Array.isArray(raw?.segments) ? raw.segments : [];
  const segments: ItineraryPlanSegment[] = source
    .map((s: any, i: number) => {
      const facilityIdRaw = String(s?.facilityId || '').trim();
      const facilityNameRaw = String(s?.facilityName || '').trim();

      let fac = facilityIdRaw ? allowed.get(facilityIdRaw) : undefined;
      if (!fac && facilityNameRaw) {
        fac = byNameExact.get(facilityNameRaw);
      }
      if (!fac && facilityNameRaw) {
        fac = byNameLoose.get(normalizeFacilityName(facilityNameRaw));
      }
      if (!fac) return null;

      return {
        index: i + 1,
        start: String(s?.start || '').trim() || '',
        end: String(s?.end || '').trim() || '',
        facilityId: fac.id,
        facilityName: facilityNameRaw || fac.name,
        activity: String(s?.activity || '').trim() || '自由参观',
        reason: String(s?.reason || '').trim() || '',
        tags: Array.isArray(s?.tags) ? s.tags.map((x: unknown) => String(x)) : [],
      };
    })
    .filter((x): x is ItineraryPlanSegment => Boolean(x))
    .slice(0, 20);

  if (segments.length === 0) {
    throw new HttpError(502, 'AI 返回结果无有效场所，无法生成行程单（模型未返回可匹配的场所ID/名称）');
  }

  return { summary, totalMinutes, segments, tips };
}

export async function generateAIItineraryPlan(input: ItineraryPlanInput): Promise<ItineraryPlanResult> {
  const destinationRows = await query<{ id: string; name: string; type: string; city: string; description: string }>(
    'SELECT id, name, type, city, description FROM destinations WHERE id = ? LIMIT 1',
    [input.destinationId]
  );
  if (destinationRows.length === 0) throw new HttpError(404, '目的地不存在');
  const dest = destinationRows[0];

  const facilityRows = await query<FacilityLiteRow>(
    `SELECT id, name, category, lat, lng, floor, building_id, is_gate, is_open
     FROM facilities
     WHERE destination_id = ?
     ORDER BY is_gate DESC, hot_score DESC, id ASC`,
    [input.destinationId]
  );

  const visibleFacilities = facilityRows.filter(isRealFacility).map((f) => ({
    id: f.id,
    name: f.name,
    category: f.category,
    lat: f.lat,
    lng: f.lng,
    floor: f.floor,
    buildingId: f.building_id,
    isGate: Boolean(f.is_gate),
    isOpen: f.is_open == null ? undefined : Boolean(f.is_open),
  }));

  if (visibleFacilities.length === 0) {
    throw new HttpError(400, '当前目的地暂无可用场所，无法生成行程单');
  }

  const facilityPayloadForAi = visibleFacilities.slice(0, 150);
  const dashscopeApiKey = await getDashscopeApiKeyOrThrow();
  const endpoint = `${DASHSCOPE_BASE_URL}/compatible-mode/v1/chat/completions`;

  const prompt = [
    '你是旅游行程规划助手。请根据给定场所与偏好输出“可执行的舒适行程单”。',
    '只输出 JSON，不要输出 Markdown，不要解释。',
    '返回结构：',
    '{"summary":"...","totalMinutes":360,"segments":[{"start":"09:00","end":"10:20","facilityId":"fac-1","facilityName":"...","activity":"...","reason":"...","tags":["室内","休息"]}],"tips":["..."]}',
    '规则：',
    '1) 只能使用给定 facilities 中的 facilityId。',
    '2) segments 按时间顺序；总时长不要超过 totalMinutes。',
    '3) 必须尽量满足用户偏好（休息、午餐、避晒等）。',
    '4) 若偏好冲突，仍给最优可执行方案并在 tips 说明。',
    '5) tags 必须输出中文词汇（例如：室内、户外、休息、用餐、观景），禁止英文 tags。',
    `destination: ${JSON.stringify({ id: dest.id, name: dest.name, type: dest.type, city: dest.city, description: dest.description })}`,
    `input: ${JSON.stringify({ durationMinutes: input.durationMinutes, startTime: input.startTime ?? '', preferences: input.preferences })}`,
    `facilities: ${JSON.stringify(facilityPayloadForAi)}`,
  ].join('\n');

  const response = await callJson(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${dashscopeApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: DASHSCOPE_ITINERARY_MODEL,
      enable_thinking: false,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: '你是严格输出 JSON 的旅游行程规划助手。' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.6,
    }),
  });

  const content = response?.choices?.[0]?.message?.content;
  const parsed = parseJson<any>(typeof content === 'string' ? content : '', {});
  return validateAndNormalizePlan(parsed, input, visibleFacilities);
}
