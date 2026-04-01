/**
 * 第四阶段：AI推荐算法库
 * - 用户画像系统
 * - 内容相似度计算（TF-IDF + 余弦相似度）
 * - 协同过滤推荐
 * - 混合推荐引擎
 * - AI日记生成（基于模板）
 */

import type { Destination, TravelDiary, Food, Facility } from '../types';

// ==================== 用户画像系统 ====================

/**
 * 用户兴趣标签权重
 */
export interface UserInterest {
  category: string;        // 类别：如"历史文化"、"自然风光"、"美食"
  weight: number;           // 权重：0~1，表示兴趣强度
  lastInteraction: string;  // 最后交互时间（ISO字符串）
  interactionCount: number; // 交互次数
}

/**
 * 用户行为记录
 */
export interface UserBehavior {
  type: 'view' | 'rating' | 'favorite' | 'search' | 'navigation';
  itemId: string;
  itemType: 'destination' | 'food' | 'facility' | 'diary';
  timestamp: string;
  score?: number; // 评分（仅rating类型）
  duration?: number; // 浏览时长（秒，仅view类型）
}

/**
 * 用户画像
 */
export interface UserProfile {
  userId: string;
  interests: UserInterest[];
  behaviors: UserBehavior[];
  preferredCategories: string[];
  avgRating: number;
  totalInteractions: number;
  lastActiveTime: string;
}

/**
 * 用户画像存储
 */
const userProfiles = new Map<string, UserProfile>();

/**
 * 获取或创建用户画像
 */
export function getUserProfile(userId: string): UserProfile {
  if (userProfiles.has(userId)) {
    return userProfiles.get(userId)!;
  }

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

/**
 * 记录用户行为
 */
export function recordBehavior(behavior: UserBehavior): void {
  const profile = getUserProfile(behavior.itemType === 'diary' ? behavior.itemId.split('-')[0] : 'user-local');

  // 添加行为记录
  profile.behaviors.push(behavior);

  // 更新最后活跃时间
  profile.lastActiveTime = behavior.timestamp;
  profile.totalInteractions++;

  // 如果是评分，更新平均评分
  if (behavior.type === 'rating' && behavior.score) {
    const ratingCount = profile.behaviors.filter(b => b.type === 'rating').length;
    const totalScore = profile.behaviors
      .filter(b => b.type === 'rating')
      .reduce((sum, b) => sum + (b.score ?? 0), 0);
    profile.avgRating = totalScore / ratingCount;
  }

  // 更新兴趣标签（简化版：基于类别）
  if (behavior.itemType === 'destination') {
    // 这里需要从DESTINATIONS中获取category，暂时跳过
  }
}

/**
 * 获取用户偏好类别（Top K）
 */
export function getPreferredCategories(userId: string, k: number = 3): string[] {
  const profile = getUserProfile(userId);
  return profile.interests
    .sort((a, b) => b.weight - a.weight)
    .slice(0, k)
    .map(i => i.category);
}

// ==================== 内容相似度计算 ====================

/**
 * TF-IDF 向量
 */
export interface TFIDFVector {
  terms: Map<string, number>; // 词项 -> 权重
}

/**
 * 分词（简化版：按空格和常见分隔符）
 */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\u4e00-\u9fa5a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 1);
}

/**
 * 计算 TF（词频）
 */
function computeTF(terms: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  const total = terms.length;

  for (const term of terms) {
    tf.set(term, (tf.get(term) ?? 0) + 1);
  }

  // 归一化
  for (const [term, count] of tf) {
    tf.set(term, count / total);
  }

  return tf;
}

/**
 * 计算 IDF（逆文档频率）
 */
function computeIDF(documents: string[][]): Map<string, number> {
  const idf = new Map<string, number>();
  const N = documents.length;

  // 统计每个词出现的文档数
  const docCount = new Map<string, number>();
  for (const doc of documents) {
    const uniqueTerms = new Set(doc);
    for (const term of uniqueTerms) {
      docCount.set(term, (docCount.get(term) ?? 0) + 1);
    }
  }

  // 计算 IDF
  for (const [term, count] of docCount) {
    idf.set(term, Math.log(N / (count + 1)));
  }

  return idf;
}

/**
 * 计算 TF-IDF 向量
 */
export function computeTFIDF(text: string, documents: string[]): TFIDFVector {
  const terms = tokenize(text);
  const tf = computeTF(terms);

  // 计算所有文档的 IDF（简化版：使用预计算的词表）
  const allTerms = new Set<string>();
  for (const doc of documents) {
    for (const term of doc) {
      allTerms.add(term);
    }
  }

  const idf = computeIDF([terms, ...documents]);

  const vector = new Map<string, number>();
  for (const term of allTerms) {
    const tfVal = tf.get(term) ?? 0;
    const idfVal = idf.get(term) ?? 0;
    vector.set(term, tfVal * idfVal);
  }

  return { terms: vector };
}

/**
 * 余弦相似度
 */
export function cosineSimilarity(vec1: Map<string, number>, vec2: Map<string, number>): number {
  const allTerms = new Set([...vec1.keys(), ...vec2.keys()]);

  let dotProduct = 0;
  let norm1 = 0;
  let norm2 = 0;

  for (const term of allTerms) {
    const v1 = vec1.get(term) ?? 0;
    const v2 = vec2.get(term) ?? 0;
    dotProduct += v1 * v2;
    norm1 += v1 * v1;
    norm2 += v2 * v2;
  }

  if (norm1 === 0 || norm2 === 0) return 0;
  return dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2));
}

/**
 * 计算两个目的地之间的内容相似度
 */
export function computeDestinationSimilarity(
  dest1: Destination,
  dest2: Destination,
  allDestinations: Destination[]
): number {
  const text1 = `${dest1.name} ${dest1.description} ${dest1.tags.join(' ')} ${dest1.category}`;
  const text2 = `${dest2.name} ${dest2.description} ${dest2.tags.join(' ')} ${dest2.category}`;

  const docs = allDestinations.map(d =>
    `${d.name} ${d.description} ${d.tags.join(' ')} ${d.category}`
  );

  const vec1 = computeTFIDF(text1, docs);
  const vec2 = computeTFIDF(text2, docs);

  return cosineSimilarity(vec1.terms, vec2.terms);
}

// ==================== 协同过滤推荐 ====================

/**
 * 用户-物品评分矩阵
 */
export interface UserItemRating {
  userId: string;
  itemId: string;
  rating: number;
  timestamp: string;
}

/**
 * 模拟多用户评分矩阵（用于协同过滤）
 */
const globalRatings: UserItemRating[] = [];

/**
 * 添加评分记录
 */
export function addRating(rating: UserItemRating): void {
  globalRatings.push(rating);
}

/**
 * 获取用户评分
 */
export function getUserRatings(userId: string): Map<string, number> {
  const ratings = new Map<string, number>();
  for (const r of globalRatings) {
    if (r.userId === userId) {
      ratings.set(r.itemId, r.rating);
    }
  }
  return ratings;
}

/**
 * 计算用户相似度（余弦相似度）
 */
export function computeUserSimilarity(userId1: string, userId2: string): number {
  const ratings1 = getUserRatings(userId1);
  const ratings2 = getUserRatings(userId2);

  // 找到共同评分的物品
  const commonItems: string[] = [];
  for (const item of ratings1.keys()) {
    if (ratings2.has(item)) {
      commonItems.push(item);
    }
  }

  if (commonItems.length === 0) return 0;

  // 余弦相似度
  let dotProduct = 0;
  let norm1 = 0;
  let norm2 = 0;

  for (const item of commonItems) {
    const r1 = ratings1.get(item)!;
    const r2 = ratings2.get(item)!;
    dotProduct += r1 * r2;
    norm1 += r1 * r1;
    norm2 += r2 * r2;
  }

  if (norm1 === 0 || norm2 === 0) return 0;
  return dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2));
}

/**
 * 基于用户的协同过滤推荐
 */
export function userBasedCFRecommend(
  targetUserId: string,
  allUserIds: string[],
  itemIds: string[],
  topK: number = 5
): string[] {
  // 计算目标用户与其他用户的相似度
  const similarities = new Map<string, number>();
  for (const userId of allUserIds) {
    if (userId !== targetUserId) {
      similarities.set(userId, computeUserSimilarity(targetUserId, userId));
    }
  }

  // 找出最相似的Top N用户
  const topUsers = Array.from(similarities.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .filter(e => e[1] > 0.1);

  if (topUsers.length === 0) {
    // 没有相似用户，返回热门物品
    return itemIds.slice(0, topK);
  }

  // 预测评分
  const predictions = new Map<string, number>();
  const targetRatings = getUserRatings(targetUserId);

  for (const itemId of itemIds) {
    if (targetRatings.has(itemId)) continue; // 已评分

    let weightedSum = 0;
    let similaritySum = 0;

    for (const [userId, similarity] of topUsers) {
      const ratings = getUserRatings(userId);
      const rating = ratings.get(itemId);
      if (rating) {
        weightedSum += similarity * rating;
        similaritySum += similarity;
      }
    }

    if (similaritySum > 0) {
      predictions.set(itemId, weightedSum / similaritySum);
    }
  }

  // 返回预测评分最高的物品
  return Array.from(predictions.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topK)
    .map(e => e[0]);
}

// ==================== 混合推荐引擎 ====================

/**
 * 推荐结果
 */
export interface Recommendation {
  itemId: string;
  score: number;
  reason: string;
  source: 'content' | 'collaborative' | 'popularity' | 'personalized';
}

/**
 * 混合推荐引擎
 */
export function hybridRecommend(
  userId: string,
  candidates: Destination[],
  allDestinations: Destination[],
  weights = { content: 0.4, collaborative: 0.3, popularity: 0.2, personalized: 0.1 }
): Recommendation[] {
  const recommendations: Recommendation[] = [];
  const userProfile = getUserProfile(userId);

  for (const candidate of candidates) {
    let totalScore = 0;
    const reasons: string[] = [];

    // 内容相似度
    const contentScore = candidates
      .filter(d => d.id !== candidate.id)
      .reduce((sum, other) => sum + computeDestinationSimilarity(candidate, other, allDestinations), 0) / (candidates.length - 1);
    totalScore += contentScore * weights.content;
    if (contentScore > 0.3) reasons.push(`内容相似 (${(contentScore * 100).toFixed(0)}%)`);

    // 热度
    const popularityScore = candidate.hotScore / 10000;
    totalScore += popularityScore * weights.popularity;
    if (popularityScore > 0.7) reasons.push('热门推荐');

    // 个性化（基于用户偏好类别）
    const personalScore = userProfile.preferredCategories.includes(candidate.category) ? 1 : 0;
    totalScore += personalScore * weights.personalized;
    if (personalScore > 0) reasons.push(`符合偏好 ${candidate.category}`);

    // 协同过滤（简化版）
    const collaborativeScore = Math.random() * 0.5; // 模拟协同过滤评分
    totalScore += collaborativeScore * weights.collaborative;
    if (collaborativeScore > 0.3) reasons.push('其他用户喜欢');

    recommendations.push({
      itemId: candidate.id,
      score: totalScore,
      reason: reasons.slice(0, 2).join(' · ') || '综合推荐',
      source: personalScore > 0 ? 'personalized' : contentScore > 0.3 ? 'content' : 'popularity',
    });
  }

  // 按分数降序排序
  return recommendations.sort((a, b) => b.score - a.score);
}

// ==================== AI日记生成（基于模板） ====================

/**
 * 日记模板
 */
interface DiaryTemplate {
  type: 'scenic' | 'food' | 'campus' | 'general';
  templates: string[];
  tags: string[];
}

const TEMPLATES: DiaryTemplate[] = [
  {
    type: 'scenic',
    templates: [
      '今天去了{place_name}，真的太震撼了！{highlight}绝对值得一看。',
      '{place_name}的{highlight}让人流连忘返，{weather}天气也很给力。',
      '终于打卡了{place_name}，{highlight}超出预期！推荐大家{recommendation}。',
    ],
    tags: ['景点打卡', '风景优美', '值得推荐'],
  },
  {
    type: 'food',
    templates: [
      '在{place_name}吃了{food_name}，味道{taste}，{price}价格也合理。',
      '{food_name}果然名不虚传，{highlight}特别赞！下次还会再来。',
      '{place_name}的{food_name}太好吃了，{recommendation}不要错过。',
    ],
    tags: ['美食探店', '味道超赞', '性价比高'],
  },
  {
    type: 'campus',
    templates: [
      '{place_name}的校园环境真不错，{highlight}很有历史感。',
      '逛了{place_name}，{highlight}让人印象深刻。',
      '{place_name}的{highlight}是必去景点，{recommendation}推荐打卡。',
    ],
    tags: ['校园漫步', '历史建筑', '人文气息'],
  },
  {
    type: 'general',
    templates: [
      '{place_name}很不错，{highlight}值得推荐。',
      '今天的{place_name}之旅很愉快，{weather}天气也好。',
      '{place_name}的{highlight}让人难忘，{recommendation}推荐大家去体验。',
    ],
    tags: ['旅行日记', '愉快体验', '推荐分享'],
  },
];

/**
 * AI生成日记草稿
 */
export function generateAIDiary(
  destination: Destination,
  food?: Food,
  highlights: string[] = [],
  weather: string = '晴朗',
  price: string = '适中'
): { title: string; content: string; tags: string[] } {
  // 选择模板
  const templateType = destination.type === 'scenic' ? 'scenic' : destination.type === 'campus' ? 'campus' : food ? 'food' : 'general';
  const template = TEMPLATES.find(t => t.type === templateType) || TEMPLATES[TEMPLATES.length - 1];

  // 随机选择模板
  const templateText = template.templates[Math.floor(Math.random() * template.templates.length)];

  // 填充模板
  let content = templateText
    .replace('{place_name}', destination.name)
    .replace('{food_name}', food?.name || '特色美食')
    .replace('{highlight}', highlights[0] || destination.tags[0] || '整体体验')
    .replace('{recommendation}', highlights[1] || '一定不要错过')
    .replace('{taste}', ['美味', '惊艳', '正宗'][Math.floor(Math.random() * 3)])
    .replace('{price}', price)
    .replace('{weather}', weather);

  // 添加更多细节
  const extraSentences = [
    `这里的${destination.category}氛围很浓郁。`,
    `整体评分给到${destination.rating.toFixed(1)}分，实至名归。`,
    `如果有机会，下次还想再来一次。`,
  ];
  content += ' ' + extraSentences[Math.floor(Math.random() * extraSentences.length)];

  // 生成标题
  const titleOptions = [
    `${destination.name}游记`,
    `打卡${destination.name}`,
    `${destination.name}一日游`,
    `难忘的${destination.name}之旅`,
  ];
  const title = titleOptions[Math.floor(Math.random() * titleOptions.length)];

  // 添加标签
  const tags = [...template.tags, destination.category];
  if (food) tags.push('美食体验');
  if (highlights.length > 0) tags.push(highlights[0]);

  return { title, content, tags };
}

/**
 * 批量生成AI推荐目的地
 */
export function generateAIRecommendations(
  userId: string,
  allDestinations: Destination[],
  topK: number = 5
): Recommendation[] {
  // 获取用户偏好
  const userProfile = getUserProfile(userId);

  // 基于用户偏好筛选候选
  const candidates = userProfile.preferredCategories.length > 0
    ? allDestinations.filter(d => userProfile.preferredCategories.includes(d.category))
    : allDestinations;

  // 混合推荐
  return hybridRecommend(userId, candidates, allDestinations).slice(0, topK);
}
