import { execute, query } from '../db';
import { randomUUID } from 'crypto';

const DIARY_FT_MATCH_EXPR = 'MATCH(d.title, d.content_search, d.destination_name, d.author_name)';

export function compactUuid() {
  return randomUUID().replace(/-/g, '');
}

export function attachAIVideoStatus(baseRows: any[], aiRows: any[]): any[] {
  const aiMap = new Map<string, any>();
  for (const row of aiRows) {
    const existed = aiMap.get(row.diary_id);
    if (!existed) {
      aiMap.set(row.diary_id, row);
      continue;
    }
    const existedTime = new Date(existed.created_at).getTime();
    const nextTime = new Date(row.created_at).getTime();
    if (nextTime >= existedTime) aiMap.set(row.diary_id, row);
  }

  return baseRows.map((r) => {
    const ai = aiMap.get(r.id);
    if (!ai) return r;
    return {
      ...r,
      ai_job_id: ai.id,
      ai_job_status: ai.status,
      ai_job_progress: ai.progress,
      ai_job_error: ai.error_message,
      ai_job_video_url: ai.final_video_url,
      ai_job_cover_url: ai.cover_url,
      ai_job_clips: ai.clips,
    };
  });
}

export async function findDiaries(params: {
  destinationId?: string;
  search?: string;
  exactTitle?: boolean;
  limit: number;
  offset: number;
}): Promise<{ rows: any[]; total: number }> {
  const { destinationId, search, exactTitle, limit, offset } = params;
  const normalizedSearch = (search ?? '').trim();

  let where = 'WHERE 1=1';
  const countParams: unknown[] = [];

  if (destinationId) {
    where += ' AND d.destination_id = ?';
    countParams.push(destinationId);
  }

  let relevanceSelect = '0 AS search_relevance,';
  let orderBy = 'ORDER BY d.hot_score DESC, d.created_at DESC';
  const rowParams: unknown[] = [...countParams];

  if (normalizedSearch) {
    if (exactTitle) {
      where += ' AND d.title = ?';
      countParams.push(normalizedSearch);
      rowParams.push(normalizedSearch);
    } else {
      where += ` AND ${DIARY_FT_MATCH_EXPR} AGAINST (? IN BOOLEAN MODE)`;
      countParams.push(normalizedSearch);
      relevanceSelect = `${DIARY_FT_MATCH_EXPR} AGAINST (? IN BOOLEAN MODE) AS search_relevance,`;
      orderBy = 'ORDER BY search_relevance DESC, d.hot_score DESC, d.created_at DESC';
      rowParams.push(normalizedSearch, normalizedSearch);
    }
  }

  const totalRows = await query<{ total: number }>(
    `SELECT COUNT(*) as total FROM diaries d ${where}`,
    countParams as any[]
  );
  const total = totalRows[0]?.total ?? 0;

  const rows = await query<any>(
    `SELECT d.*,
            ${relevanceSelect}
            (SELECT COUNT(*) FROM diary_comments c WHERE c.diary_id = d.id) AS comment_count,
            NULL AS ai_job_id,
            NULL AS ai_job_status,
            0 AS ai_job_progress,
            NULL AS ai_job_error,
            NULL AS ai_job_video_url,
            NULL AS ai_job_cover_url
     FROM diaries d
     ${where}
     ${orderBy}
     LIMIT ${limit} OFFSET ${offset}`,
    rowParams as any[]
  );

  const diaryIds = rows.map((r) => r.id).filter((id: unknown) => typeof id === 'string');
  if (diaryIds.length === 0) return { rows, total };

  const placeholders = diaryIds.map(() => '?').join(',');
  const aiRows = await query<any>(
    `SELECT j.id, j.diary_id, j.status, j.progress, j.error_message, j.final_video_url, j.cover_url, j.created_at,
            COALESCE(
              (
                SELECT JSON_ARRAYAGG(
                  JSON_OBJECT(
                    'seq', c.seq,
                    'status', c.status,
                    'clip_url', c.clip_url,
                    'error_message', c.error_message
                  )
                )
                FROM ai_video_clips c
                WHERE c.job_id = j.id
              ),
              JSON_ARRAY()
            ) AS clips
     FROM ai_video_jobs j
     WHERE diary_id IN (${placeholders})
     ORDER BY created_at DESC`,
    diaryIds as any[]
  );
  return { rows: attachAIVideoStatus(rows, aiRows), total };
}

export async function findDiaryById(id: string): Promise<any | null> {
  const rows = await query<any>('SELECT * FROM diaries WHERE id = ? LIMIT 1', [id]);
  return rows[0] ?? null;
}

export async function createDiary(args: {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  title: string;
  content: string;
  destinationId: string;
  destinationName: string;
  hotScore?: number;
  rating?: number;
  ratingCount?: number;
  viewCount?: number;
  voteCount?: number;
  isAIGenerated?: boolean;
  payloadCodec: string;
  payloadRawSize: number;
  payloadSize: number;
  payloadBlob: Buffer;
}): Promise<void> {
  await query(
    `INSERT INTO diaries
    (id, author_id, author_name, author_avatar, title, content, content_search, destination_id, destination_name, media_json, tags_json, payload_codec, payload_raw_size, payload_size, payload_blob, hot_score, rating, rating_count, view_count, vote_count, created_at, updated_at, is_ai_generated)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?)`,
    [
      args.id,
      args.authorId,
      args.authorName,
      args.authorAvatar ?? null,
      args.title,
      '',
      args.content,
      args.destinationId,
      args.destinationName,
      JSON.stringify([]),
      JSON.stringify([]),
      args.payloadCodec,
      args.payloadRawSize,
      args.payloadSize,
      args.payloadBlob,
      args.hotScore ?? 0,
      args.rating ?? 0,
      args.ratingCount ?? 0,
      args.viewCount ?? 0,
      args.voteCount ?? 0,
      args.isAIGenerated ? 1 : 0,
    ]
  );
}

export async function updateDiaryById(id: string, args: {
  title: string;
  content: string;
  destinationId: string;
  destinationName: string;
  hotScore: number;
  rating: number;
  ratingCount: number;
  viewCount: number;
  voteCount: number;
  isAIGenerated: boolean;
  payloadCodec: string;
  payloadRawSize: number;
  payloadSize: number;
  payloadBlob: Buffer;
}): Promise<void> {
  await query(
    `UPDATE diaries
     SET title=?, content=?, content_search=?, destination_id=?, destination_name=?, media_json=?, tags_json=?, payload_codec=?, payload_raw_size=?, payload_size=?, payload_blob=?, hot_score=?, rating=?, rating_count=?, view_count=?, vote_count=?, updated_at=NOW(), is_ai_generated=?
     WHERE id=?`,
    [
      args.title,
      '',
      args.content,
      args.destinationId,
      args.destinationName,
      JSON.stringify([]),
      JSON.stringify([]),
      args.payloadCodec,
      args.payloadRawSize,
      args.payloadSize,
      args.payloadBlob,
      args.hotScore ?? 0,
      args.rating ?? 0,
      args.ratingCount ?? 0,
      args.viewCount ?? 0,
      args.voteCount ?? 0,
      args.isAIGenerated ? 1 : 0,
      id,
    ]
  );
}

export async function deleteDiaryByIdForRole(id: string, userId: string, role: 'user' | 'admin') {
  if (role === 'admin') return execute('DELETE FROM diaries WHERE id = ?', [id]);
  return execute('DELETE FROM diaries WHERE id = ? AND author_id = ?', [id, userId]);
}

export async function countDiaryById(id: string): Promise<number> {
  const rows = await query<{ total: number }>('SELECT COUNT(*) as total FROM diaries WHERE id = ?', [id]);
  return Number(rows[0]?.total ?? 0);
}

export async function clearAllDiaries(): Promise<number> {
  const countRows = await query<{ total: number }>('SELECT COUNT(*) as total FROM diaries');
  const total = Number(countRows[0]?.total ?? 0);
  await query('DELETE FROM diaries');
  return total;
}

export async function resetAllDestinationRatings(): Promise<void> {
  await execute('UPDATE destinations SET rating = 0.0, rating_count = 0');
}

export async function incrementDiaryView(id: string) {
  return execute('UPDATE diaries SET view_count = view_count + 1, hot_score = hot_score + 1 WHERE id = ?', [id]);
}

export async function voteDiaryById(id: string, vote: 'up' | 'down') {
  const delta = vote === 'up' ? 1 : -1;
  const hot = vote === 'up' ? 10 : -10;
  return execute(
    'UPDATE diaries SET vote_count = GREATEST(vote_count + ?, 0), hot_score = GREATEST(hot_score + ?, 0) WHERE id = ?',
    [delta, hot, id]
  );
}

export async function rateDiaryById(id: string, score: number) {
  const rows = await query<any>('SELECT rating, rating_count, destination_id FROM diaries WHERE id = ? LIMIT 1', [id]);
  if (rows.length === 0) return null;
  const current = rows[0];
  const newCount = Number(current.rating_count) + 1;
  const newRating = (Number(current.rating) * Number(current.rating_count) + score) / newCount;
  await query('UPDATE diaries SET rating = ?, rating_count = ? WHERE id = ?', [newRating, newCount, id]);
  return {
    destinationId: String(current.destination_id || ''),
    rating: newRating,
    ratingCount: newCount,
  };
}

export async function getDestinationRatingRow(destinationId: string) {
  const rows = await query<any>('SELECT rating, rating_count FROM destinations WHERE id = ? LIMIT 1', [destinationId]);
  return rows[0] ?? null;
}

export async function updateDestinationRating(destinationId: string, score: number) {
  const row = await getDestinationRatingRow(destinationId);
  if (!row) return;
  const oldDestRating = Number(row.rating ?? 0);
  const oldDestCount = Number(row.rating_count ?? 0);
  const newDestCount = oldDestCount + 1;
  const newDestRating = (oldDestRating * oldDestCount + score) / newDestCount;
  await query('UPDATE destinations SET rating = ?, rating_count = ? WHERE id = ?', [newDestRating, newDestCount, destinationId]);
}

export async function recalculateDestinationRatingFromDiaries(destinationId: string) {
  const rows = await query<{ total_score: number | null; total_count: number | null }>(
    `SELECT
      COALESCE(SUM(COALESCE(rating, 0) * COALESCE(rating_count, 0)), 0) AS total_score,
      COALESCE(SUM(COALESCE(rating_count, 0)), 0) AS total_count
     FROM diaries
     WHERE destination_id = ?`,
    [destinationId]
  );
  const totalScore = Number(rows[0]?.total_score ?? 0);
  const totalCount = Number(rows[0]?.total_count ?? 0);
  const nextRating = totalCount > 0 ? Number((totalScore / totalCount).toFixed(1)) : 0.0;
  await execute('UPDATE destinations SET rating = ?, rating_count = ? WHERE id = ?', [nextRating, totalCount, destinationId]);
}

export async function recalculateAllDestinationRatingsFromDiaries() {
  await execute(
    `UPDATE destinations d
     LEFT JOIN (
       SELECT
         destination_id,
         COALESCE(SUM(COALESCE(rating, 0) * COALESCE(rating_count, 0)), 0) AS total_score,
         COALESCE(SUM(COALESCE(rating_count, 0)), 0) AS total_count
       FROM diaries
       GROUP BY destination_id
     ) s ON s.destination_id = d.id
     SET
       d.rating = CASE
         WHEN COALESCE(s.total_count, 0) > 0 THEN ROUND(s.total_score / s.total_count, 1)
         ELSE 0.0
       END,
       d.rating_count = COALESCE(s.total_count, 0)`
  );
}

export async function findDiaryComments(diaryId: string) {
  return query<any>('SELECT * FROM diary_comments WHERE diary_id = ? ORDER BY created_at DESC', [diaryId]);
}

export async function createDiaryComment(args: {
  id: string;
  diaryId: string;
  authorId: string;
  authorName: string;
  content: string;
  replyToId?: string;
  replyToName?: string;
}) {
  await query(
    `INSERT INTO diary_comments
    (id, diary_id, author_id, author_name, content, created_at, like_count, reply_to_id, reply_to_name)
    VALUES (?, ?, ?, ?, ?, NOW(), 0, ?, ?)`,
    [args.id, args.diaryId, args.authorId, args.authorName, args.content, args.replyToId ?? null, args.replyToName ?? null]
  );
}

export async function likeCommentById(id: string) {
  return execute('UPDATE diary_comments SET like_count = like_count + 1 WHERE id = ?', [id]);
}

export async function findUserById(userId: string) {
  const rows = await query<{ id: string; role: 'user' | 'admin' }>(
    'SELECT id, role FROM users WHERE id = ? LIMIT 1',
    [userId]
  );
  return rows[0] ?? null;
}

export async function findUserByUsernameForAdminAuth(username: string) {
  const rows = await query<any>('SELECT id, role, password FROM users WHERE username = ? LIMIT 1', [username]);
  return rows[0] ?? null;
}
