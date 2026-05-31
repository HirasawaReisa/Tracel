import type { Destination, Food, TravelDiary } from '../types';

export interface UserInterest {
  category: string;
  weight: number;
  lastInteraction: string;
  interactionCount: number;
}

export interface UserBehavior {
  type: 'view' | 'rating' | 'favorite' | 'search' | 'navigation';
  itemId: string;
  itemType: 'destination' | 'food' | 'facility' | 'diary';
  timestamp: string;
  score?: number;
  duration?: number;
  category?: string;
  tags?: string[];
  destinationId?: string;
  relatedDestinationId?: string;
  query?: string;
}

export interface UserProfile {
  userId: string;
  interests: UserInterest[];
  behaviors: UserBehavior[];
  preferredCategories: string[];
  avgRating: number;
  totalInteractions: number;
  lastActiveTime: string;
}

const userProfiles = new Map<string, UserProfile>();

function safeNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function hasFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function normalizeTextToken(value: string | undefined | null): string {
  return (value ?? '').trim().toLowerCase();
}

function behaviorBaseWeight(behaviorType: UserBehavior['type']): number {
  if (behaviorType === 'rating') return 1.2;
  if (behaviorType === 'favorite') return 1.1;
  if (behaviorType === 'navigation') return 1.0;
  if (behaviorType === 'view') return 0.6;
  return 0.4;
}

function behaviorScoreFactor(behavior: UserBehavior): number {
  if (behavior.type !== 'rating') return 1;
  const score = safeNumber(behavior.score, 3);
  return clamp01(score / 5);
}

function daysSince(timestamp: string, nowMs: number): number {
  const t = new Date(timestamp).getTime();
  if (!Number.isFinite(t)) return 365;
  return Math.max(0, (nowMs - t) / (24 * 3600 * 1000));
}

function behaviorRecencyWeight(timestamp: string, nowMs: number): number {
  const days = daysSince(timestamp, nowMs);
  return Math.exp(-days / 30);
}

function updateProfileInterests(profile: UserProfile, behavior: UserBehavior): void {
  if (!behavior.category) return;

  const nowMs = Date.now();
  const weightDelta = behaviorBaseWeight(behavior.type) * Math.max(0.2, behaviorScoreFactor(behavior)) * behaviorRecencyWeight(behavior.timestamp, nowMs);

  const index = profile.interests.findIndex((i) => i.category === behavior.category);
  if (index >= 0) {
    const current = profile.interests[index];
    profile.interests[index] = {
      ...current,
      weight: current.weight + weightDelta,
      interactionCount: current.interactionCount + 1,
      lastInteraction: behavior.timestamp,
    };
  } else {
    profile.interests.push({
      category: behavior.category,
      weight: weightDelta,
      interactionCount: 1,
      lastInteraction: behavior.timestamp,
    });
  }

  profile.interests.sort((a, b) => b.weight - a.weight);
  profile.preferredCategories = profile.interests.slice(0, 5).map((i) => i.category);
}

export function getUserProfile(userId: string): UserProfile {
  if (userProfiles.has(userId)) return userProfiles.get(userId)!;

  const profile: UserProfile = {
    userId,
    interests: [],
    behaviors: [],
    preferredCategories: [],
    avgRating: 0,
    totalInteractions: 0,
    lastActiveTime: new Date().toISOString(),
  };

  userProfiles.set(userId, profile);
  return profile;
}

export function recordBehavior(behavior: UserBehavior): void {
  const profile = getUserProfile('user-local');

  profile.behaviors.push(behavior);
  if (profile.behaviors.length > 500) {
    profile.behaviors.splice(0, profile.behaviors.length - 500);
  }

  profile.lastActiveTime = behavior.timestamp;
  profile.totalInteractions += 1;
  updateProfileInterests(profile, behavior);

  if (behavior.type === 'rating' && behavior.score !== undefined) {
    const ratingBehaviors = profile.behaviors.filter((b) => b.type === 'rating' && b.score !== undefined);
    const totalScore = ratingBehaviors.reduce((sum, b) => sum + safeNumber(b.score, 0), 0);
    profile.avgRating = ratingBehaviors.length > 0 ? totalScore / ratingBehaviors.length : 0;
  }
}

export function getPreferredCategories(userOrId: string | UserProfile, k: number = 3): string[] {
  const profile = typeof userOrId === 'string' ? getUserProfile(userOrId) : userOrId;
  return profile.interests
    .slice()
    .sort((a, b) => b.weight - a.weight)
    .slice(0, k)
    .map((i) => i.category);
}

export interface Recommendation {
  itemId: string;
  score: number;
  reason: string;
  source: 'content' | 'collaborative' | 'popularity' | 'personalized';
}

export interface RecommendationContext {
  diaries?: TravelDiary[];
  foods?: Food[];
}

function fastContentScore(a: Destination, b: Destination): number {
  const setA = new Set([a.category, a.type, ...a.tags].map(normalizeTextToken).filter(Boolean));
  const setB = new Set([b.category, b.type, ...b.tags].map(normalizeTextToken).filter(Boolean));

  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union <= 0 ? 0 : intersection / union;
}

function normalizeByMax(value: number, maxValue: number): number {
  if (maxValue <= 0) return 0;
  return clamp01(value / maxValue);
}

function getBehaviorDestinationId(behavior: UserBehavior): string | null {
  if (behavior.itemType === 'destination') return behavior.itemId;
  if (behavior.destinationId) return behavior.destinationId;
  if (behavior.relatedDestinationId) return behavior.relatedDestinationId;
  return null;
}

function buildDestinationAffinity(userProfile: UserProfile, allDestinations: Destination[]): Array<{ destination: Destination; weight: number }> {
  const nowMs = Date.now();
  const destinationMap = new Map(allDestinations.map((d) => [d.id, d]));
  const weights = new Map<string, number>();

  for (const behavior of userProfile.behaviors) {
    const destinationId = getBehaviorDestinationId(behavior);
    if (!destinationId) continue;
    if (behavior.type === 'rating' && safeNumber(behavior.score, 0) < 3) continue;

    const destination = destinationMap.get(destinationId);
    if (!destination) continue;

    const delta = behaviorBaseWeight(behavior.type)
      * Math.max(0.2, behaviorScoreFactor(behavior))
      * behaviorRecencyWeight(behavior.timestamp, nowMs);
    weights.set(destination.id, (weights.get(destination.id) ?? 0) + delta);
  }

  return [...weights.entries()]
    .map(([id, weight]) => ({ destination: destinationMap.get(id), weight }))
    .filter((item): item is { destination: Destination; weight: number } => Boolean(item.destination))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 20);
}

function buildCategoryPreference(userProfile: UserProfile): Map<string, number> {
  const nowMs = Date.now();
  const categoryWeights = new Map<string, number>();

  for (const behavior of userProfile.behaviors) {
    if (!behavior.category) continue;
    const key = normalizeTextToken(behavior.category);
    if (!key) continue;

    const delta = behaviorBaseWeight(behavior.type)
      * Math.max(0.2, behaviorScoreFactor(behavior))
      * behaviorRecencyWeight(behavior.timestamp, nowMs);

    categoryWeights.set(key, (categoryWeights.get(key) ?? 0) + delta);
  }

  for (const interest of userProfile.interests) {
    const key = normalizeTextToken(interest.category);
    if (!key) continue;
    categoryWeights.set(key, (categoryWeights.get(key) ?? 0) + safeNumber(interest.weight, 0));
  }

  return categoryWeights;
}

function buildPeerCategoryPreference(currentUserId: string): Map<string, number> {
  const peerScores = new Map<string, number>();
  const nowMs = Date.now();

  for (const [userId, profile] of userProfiles.entries()) {
    if (userId === currentUserId) continue;
    for (const behavior of profile.behaviors) {
      if (!behavior.category) continue;
      const key = normalizeTextToken(behavior.category);
      if (!key) continue;
      const delta = behaviorBaseWeight(behavior.type)
        * Math.max(0.2, behaviorScoreFactor(behavior))
        * behaviorRecencyWeight(behavior.timestamp, nowMs);
      peerScores.set(key, (peerScores.get(key) ?? 0) + delta);
    }
  }

  return peerScores;
}

function buildDestinationCommunityStats(
  allDestinations: Destination[],
  context: RecommendationContext | undefined
): {
  byDestination: Map<string, { diaryCount: number; diaryAvgRating: number; diaryHot: number; foodCount: number; foodAvgRating: number; foodHot: number }>;
  maxDiaryCount: number;
  maxDiaryHot: number;
  maxFoodCount: number;
  maxFoodHot: number;
} {
  const byDestination = new Map<string, { diaryCount: number; diaryAvgRating: number; diaryHot: number; foodCount: number; foodAvgRating: number; foodHot: number }>();

  for (const dest of allDestinations) {
    byDestination.set(dest.id, {
      diaryCount: 0,
      diaryAvgRating: 0,
      diaryHot: 0,
      foodCount: 0,
      foodAvgRating: 0,
      foodHot: 0,
    });
  }

  const diaryTmp = new Map<string, { count: number; ratingSum: number; hotSum: number }>();
  for (const diary of context?.diaries ?? []) {
    const item = diaryTmp.get(diary.destinationId) ?? { count: 0, ratingSum: 0, hotSum: 0 };
    item.count += 1;
    item.ratingSum += safeNumber(diary.rating, 0);
    item.hotSum += safeNumber(diary.hotScore, 0) + safeNumber(diary.viewCount, 0);
    diaryTmp.set(diary.destinationId, item);
  }

  const foodTmp = new Map<string, { count: number; ratingSum: number; hotSum: number }>();
  for (const food of context?.foods ?? []) {
    const item = foodTmp.get(food.destinationId) ?? { count: 0, ratingSum: 0, hotSum: 0 };
    item.count += 1;
    item.ratingSum += safeNumber(food.rating, 0);
    item.hotSum += safeNumber(food.hotScore, 0);
    foodTmp.set(food.destinationId, item);
  }

  let maxDiaryCount = 1;
  let maxDiaryHot = 1;
  let maxFoodCount = 1;
  let maxFoodHot = 1;

  for (const [destId] of byDestination.entries()) {
    const d = diaryTmp.get(destId);
    const f = foodTmp.get(destId);

    const diaryCount = d?.count ?? 0;
    const diaryAvgRating = diaryCount > 0 ? d!.ratingSum / diaryCount : 0;
    const diaryHot = d?.hotSum ?? 0;

    const foodCount = f?.count ?? 0;
    const foodAvgRating = foodCount > 0 ? f!.ratingSum / foodCount : 0;
    const foodHot = f?.hotSum ?? 0;

    byDestination.set(destId, { diaryCount, diaryAvgRating, diaryHot, foodCount, foodAvgRating, foodHot });

    maxDiaryCount = Math.max(maxDiaryCount, diaryCount);
    maxDiaryHot = Math.max(maxDiaryHot, diaryHot);
    maxFoodCount = Math.max(maxFoodCount, foodCount);
    maxFoodHot = Math.max(maxFoodHot, foodHot);
  }

  return { byDestination, maxDiaryCount, maxDiaryHot, maxFoodCount, maxFoodHot };
}

function buildTrendCategoryScore(allDestinations: Destination[]): Map<string, number> {
  const trend = new Map<string, number>();
  for (const dest of allDestinations) {
    const key = normalizeTextToken(dest.category);
    if (!key) continue;
    const signal = safeNumber(dest.visitCount, 0) + safeNumber(dest.ratingCount, 0) + safeNumber(dest.hotScore, 0) / 50;
    trend.set(key, (trend.get(key) ?? 0) + signal);
  }
  return trend;
}

export function hybridRecommend(
  userId: string,
  candidates: Destination[],
  allDestinations: Destination[],
  weights = { content: 0.35, collaborative: 0.25, popularity: 0.25, personalized: 0.15 },
  context?: RecommendationContext
): Recommendation[] {
  if (candidates.length === 0) return [];

  const recommendations: Recommendation[] = [];
  const userProfile = getUserProfile(userId);
  const destinationAffinity = buildDestinationAffinity(userProfile, allDestinations);
  const categoryPreference = buildCategoryPreference(userProfile);
  const peerCategoryPreference = buildPeerCategoryPreference(userId);
  const trendCategoryScore = buildTrendCategoryScore(allDestinations);
  const communityStats = buildDestinationCommunityStats(allDestinations, context);

  const maxHot = Math.max(...allDestinations.map((d) => safeNumber(d.hotScore, 0)), 1);
  const maxRatingCount = Math.max(...allDestinations.map((d) => safeNumber(d.ratingCount, 0)), 1);
  const maxVisitCount = Math.max(...allDestinations.map((d) => safeNumber(d.visitCount, 0)), 1);

  const maxPreferenceWeight = Math.max(...categoryPreference.values(), 1);
  const maxPeerWeight = Math.max(...peerCategoryPreference.values(), 1);
  const maxTrendWeight = Math.max(...trendCategoryScore.values(), 1);

  for (const candidate of candidates) {
    const reasons: string[] = [];

    const contentScore = destinationAffinity.length > 0
      ? destinationAffinity.reduce((sum, item) => sum + fastContentScore(candidate, item.destination) * item.weight, 0)
        / destinationAffinity.reduce((sum, item) => sum + item.weight, 0)
      : 0;

    const popularityScore = clamp01(
      normalizeByMax(safeNumber(candidate.hotScore, 0), maxHot) * 0.45
      + normalizeByMax(safeNumber(candidate.ratingCount, 0), maxRatingCount) * 0.3
      + normalizeByMax(safeNumber(candidate.visitCount, 0), maxVisitCount) * 0.25
    );

    const categoryKey = normalizeTextToken(candidate.category);
    const personalScore = categoryKey
      ? normalizeByMax(categoryPreference.get(categoryKey) ?? 0, maxPreferenceWeight)
      : 0;

    const peerScore = categoryKey
      ? normalizeByMax(peerCategoryPreference.get(categoryKey) ?? 0, maxPeerWeight)
      : 0;
    const trendScore = categoryKey
      ? normalizeByMax(trendCategoryScore.get(categoryKey) ?? 0, maxTrendWeight)
      : 0;

    const community = communityStats.byDestination.get(candidate.id);
    const diarySignal = community
      ? clamp01(
        normalizeByMax(community.diaryCount, communityStats.maxDiaryCount) * 0.5
        + normalizeByMax(community.diaryHot, communityStats.maxDiaryHot) * 0.3
        + clamp01(community.diaryAvgRating / 5) * 0.2
      )
      : 0;
    const foodSignal = community
      ? clamp01(
        normalizeByMax(community.foodCount, communityStats.maxFoodCount) * 0.4
        + normalizeByMax(community.foodHot, communityStats.maxFoodHot) * 0.4
        + clamp01(community.foodAvgRating / 5) * 0.2
      )
      : 0;

    const collaborativeScore = clamp01(peerScore * 0.45 + trendScore * 0.25 + diarySignal * 0.2 + foodSignal * 0.1);

    const scoreMap = {
      content: contentScore,
      popularity: popularityScore,
      personalized: personalScore,
      collaborative: collaborativeScore,
    };

    const totalScore = clamp01(
      contentScore * weights.content
      + collaborativeScore * weights.collaborative
      + popularityScore * weights.popularity
      + personalScore * weights.personalized
    );

    if (personalScore >= 0.25) {
      reasons.push(`偏好匹配 ${candidate.category}`);
    }
    if (contentScore >= 0.22) {
      reasons.push('与近期访问内容相似');
    }
    if (collaborativeScore >= 0.25) {
      reasons.push('同类用户互动较高');
    }
    if (popularityScore >= 0.4 && hasFiniteNumber(candidate.rating)) {
      reasons.push(`口碑热度高（${candidate.rating.toFixed(1)}分）`);
    }

    const dominantSource = (Object.entries(scoreMap)
      .sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'popularity') as Recommendation['source'];

    recommendations.push({
      itemId: candidate.id,
      score: totalScore,
      reason: reasons.slice(0, 2).join(' · ') || (hasFiniteNumber(candidate.rating) ? `综合推荐（评分${candidate.rating.toFixed(1)}）` : '综合推荐'),
      source: dominantSource,
    });
  }

  return recommendations.sort((a, b) => b.score - a.score);
}

interface DiaryTemplate {
  type: 'scenic' | 'food' | 'campus' | 'general';
  tags: string[];
}

const TEMPLATES: DiaryTemplate[] = [
  { type: 'scenic', tags: ['景点打卡', '风景体验', '真实记录'] },
  { type: 'food', tags: ['美食探店', '口味记录', '消费参考'] },
  { type: 'campus', tags: ['校园漫步', '建筑观察', '人文体验'] },
  { type: 'general', tags: ['旅行记录', '路线参考', '体验分享'] },
];

function dedupe(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const val = item.trim();
    if (!val || seen.has(val)) continue;
    seen.add(val);
    result.push(val);
  }
  return result;
}

export function generateAIDiary(
  destination: Destination,
  food?: Food,
  highlights: string[] = [],
  weather: string = '晴'
): { title: string; content: string; tags: string[] } {
  const templateType = destination.type === 'scenic'
    ? 'scenic'
    : destination.type === 'campus'
      ? 'campus'
      : food
        ? 'food'
        : 'general';

  const template = TEMPLATES.find((t) => t.type === templateType) ?? TEMPLATES[TEMPLATES.length - 1];
  const primaryHighlight = highlights.find((h) => h.trim()) || destination.tags[0] || destination.category;
  const secondaryHighlight = highlights.find((h) => h.trim() && h !== primaryHighlight) || destination.tags[1] || '路线组织清晰';

  const hasRating = hasFiniteNumber(destination.rating);
  const hasVisitCount = hasFiniteNumber(destination.visitCount);
  const hasRatingCount = hasFiniteNumber(destination.ratingCount);
  const hasHotScore = hasFiniteNumber(destination.hotScore);
  const rating = hasRating ? destination.rating : null;
  const visitCount = hasVisitCount ? Math.max(0, Math.round(destination.visitCount)) : null;
  const ratingCount = hasRatingCount ? Math.max(0, Math.round(destination.ratingCount)) : null;
  const hotScore = hasHotScore ? Math.max(0, Math.round(destination.hotScore)) : null;

  const destinationTypeLabel = destination.type === 'campus' ? '校园' : '景区';
  const lines: string[] = [
    `今天实地走访了${destination.location.city}的${destination.name}（${destinationTypeLabel}）。`,
    `整体定位偏${destination.category}，最直观的感受是${primaryHighlight}，另外${secondaryHighlight}也很有辨识度。`,
    (hasRating || hasRatingCount || hasVisitCount || hasHotScore)
      ? `当前平台数据：评分 ${hasRating ? rating!.toFixed(1) : '暂无'}（${hasRatingCount ? ratingCount : '暂无'} 人评分），累计访问 ${hasVisitCount ? visitCount : '暂无'}，热度 ${hasHotScore ? hotScore : '暂无'}。`
      : '当前平台数据：评分、热度与访问数据暂无。',
  ];

  if (food) {
    const foodRating = hasFiniteNumber(food.rating) ? food.rating : null;
    lines.push(
      `这次也体验了${food.restaurant}的${food.name}（${food.cuisine}），店内评分 ${foodRating !== null ? foodRating.toFixed(1) : '暂无'}。`
    );
  }

  lines.push(`当天天气：${weather}。结合现场路况和设施分布，建议预留充足步行时间。`);

  if (hasRating && rating! >= 4.5) {
    lines.push('如果偏好高口碑目的地，这里值得优先安排。');
  } else if (hasRating && rating! >= 4.0) {
    lines.push('整体表现稳定，适合按半天到一天节奏慢慢逛。');
  } else {
    lines.push('建议先看你最关心的设施或点位，再决定停留时长。');
  }

  const title = food
    ? `${destination.name}行程与美食记录`
    : `${destination.name}实地体验记录`;

  const tags = dedupe([
    ...template.tags,
    destination.category,
    ...destination.tags.slice(0, 2),
    primaryHighlight,
    food ? '美食体验' : '',
  ]);

  return { title, content: lines.join(' '), tags };
}

export function generateAIRecommendations(
  userId: string,
  allDestinations: Destination[],
  topK: number = 5,
  context?: RecommendationContext
): Recommendation[] {
  const userProfile = getUserProfile(userId);
  const preferredCategories = getPreferredCategories(userProfile, 5);

  const hasPreferences = preferredCategories.length > 0;
  const candidates = hasPreferences
    ? allDestinations
      .filter((d) => preferredCategories.includes(d.category))
      .concat(allDestinations.filter((d) => !preferredCategories.includes(d.category)).slice(0, 80))
    : allDestinations;

  const uniqueCandidates = Array.from(new Map(candidates.map((d) => [d.id, d])).values());
  return hybridRecommend(userId, uniqueCandidates, allDestinations, undefined, context).slice(0, topK);
}
