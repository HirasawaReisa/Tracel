import { pinyin } from 'pinyin-pro';

type PinyinIndex = {
  full: string;
  initials: string;
  tokens: string[];
};

const pinyinCache = new Map<string, PinyinIndex>();

function normalizeText(input: string): string {
  return input.toLowerCase().replace(/\s+/g, '');
}

function normalizeLatin(input: string): string {
  return normalizeText(input).replace(/[^a-z0-9]/g, '');
}

function getPinyinIndex(text: string): PinyinIndex {
  const cached = pinyinCache.get(text);
  if (cached) return cached;

  const arr = pinyin(text, {
    toneType: 'none',
    type: 'array',
    nonZh: 'consecutive',
    v: true,
  }) as string[];

  const tokens = arr.map((x) => normalizeLatin(x)).filter(Boolean);
  const full = tokens.join('');
  const initials = tokens.map((x) => x[0]).join('');

  const idx: PinyinIndex = { full, initials, tokens };
  pinyinCache.set(text, idx);
  return idx;
}

function editDistanceWithin(a: string, b: string, limit: number): boolean {
  const n = a.length;
  const m = b.length;
  if (Math.abs(n - m) > limit) return false;

  let prev = new Array(m + 1);
  for (let j = 0; j <= m; j += 1) prev[j] = j;

  for (let i = 1; i <= n; i += 1) {
    const curr = new Array(m + 1);
    curr[0] = i;
    let rowMin = curr[0];
    const ai = a.charCodeAt(i - 1);

    for (let j = 1; j <= m; j += 1) {
      const cost = ai === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
      if (curr[j] < rowMin) rowMin = curr[j];
    }

    if (rowMin > limit) return false;
    prev = curr;
  }

  return prev[m] <= limit;
}

function nearInPinyin(query: string, target: string): boolean {
  if (!query || !target) return false;
  if (target.includes(query)) return true;
  if (query.length < 4) return false;

  const maxDist = query.length <= 6 ? 1 : 2;
  const minLen = Math.max(1, query.length - maxDist);
  const maxLen = Math.min(target.length, query.length + maxDist);

  for (let start = 0; start < target.length; start += 1) {
    for (let len = minLen; len <= maxLen; len += 1) {
      const end = start + len;
      if (end > target.length) break;
      const piece = target.slice(start, end);
      if (editDistanceWithin(query, piece, maxDist)) return true;
    }
  }

  return false;
}

function fuzzyMatchSingle(query: string, text: string): boolean {
  if (!query) return true;
  const normalizedText = normalizeText(text);
  const normalizedQuery = normalizeText(query);
  if (normalizedText.includes(normalizedQuery)) return true;

  const latinQuery = normalizeLatin(query);
  if (!latinQuery) return false;

  const idx = getPinyinIndex(text);
  if (idx.full.includes(latinQuery) || idx.initials.includes(latinQuery)) return true;

  if (nearInPinyin(latinQuery, idx.full) || nearInPinyin(latinQuery, idx.initials)) {
    return true;
  }

  return idx.tokens.some((t) => nearInPinyin(latinQuery, t));
}

export function fuzzyMatchAny(query: string, texts: Array<string | null | undefined>): boolean {
  const q = query.trim();
  if (!q) return true;
  return texts.some((t) => (typeof t === 'string' && t.length > 0 ? fuzzyMatchSingle(q, t) : false));
}

