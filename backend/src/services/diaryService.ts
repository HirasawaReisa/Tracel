import { HttpError } from '../middleware/errors';
import { verifyPassword } from '../utils/auth';
import { compressDiaryPayload } from '../utils/diaryCompression';
import { mapDiaryCommentRows, rowToDiary } from '../mappers/diaryMapper';
import * as DiaryRepo from '../repositories/DiaryRepo';

export async function clearAllDiaries(args: {
  username: string;
  password: string;
}): Promise<{ deletedCount: number; message: string }> {
  const admin = await DiaryRepo.findUserByUsernameForAdminAuth(args.username);
  if (!admin) throw new HttpError(401, '管理员验证失败');
  const ok = await verifyPassword(args.password, admin.password);
  if (!ok) throw new HttpError(401, '管理员验证失败');
  if (admin.role !== 'admin') throw new HttpError(403, '仅管理员可执行该操作');

  const deletedCount = await DiaryRepo.clearAllDiaries();
  await DiaryRepo.resetAllDestinationRatings();
  return { message: '已清空全部旅游日记', deletedCount };
}

export async function listDiaries(args: {
  destinationId?: string;
  search?: string;
  exactTitle?: boolean;
  page: number;
  limit: number;
  offset: number;
}) {
  const { rows, total } = await DiaryRepo.findDiaries({
    destinationId: args.destinationId,
    search: args.search,
    exactTitle: args.exactTitle,
    limit: args.limit,
    offset: args.offset,
  });
  return {
    rows: rows.map(rowToDiary),
    total,
    page: args.page,
    limit: args.limit,
  };
}

export async function createDiary(payload: any): Promise<{ id: string }> {
  const id = payload.id && payload.id.trim() ? payload.id : `diary-${DiaryRepo.compactUuid()}`;
  const compressed = compressDiaryPayload({
    content: payload.content,
    media: payload.media ?? [],
    tags: payload.tags ?? [],
  });

  await DiaryRepo.createDiary({
    id,
    authorId: payload.authorId,
    authorName: payload.authorName,
    authorAvatar: payload.authorAvatar ?? null,
    title: payload.title,
    content: payload.content,
    destinationId: payload.destinationId,
    destinationName: payload.destinationName,
    hotScore: payload.hotScore ?? 0,
    rating: payload.rating ?? 0,
    ratingCount: payload.ratingCount ?? 0,
    viewCount: payload.viewCount ?? 0,
    voteCount: payload.voteCount ?? 0,
    isAIGenerated: Boolean(payload.isAIGenerated),
    payloadCodec: compressed.codec,
    payloadRawSize: compressed.rawSize,
    payloadSize: compressed.compressedSize,
    payloadBlob: compressed.binary,
  });
  await DiaryRepo.recalculateDestinationRatingFromDiaries(String(payload.destinationId));
  return { id };
}

export async function updateDiary(id: string, patch: any): Promise<void> {
  const row = await DiaryRepo.findDiaryById(id);
  if (!row) throw new HttpError(404, '日记未找到');
  const current = rowToDiary(row);
  const next = { ...current, ...patch };

  next.hotScore = current.hotScore;
  next.rating = current.rating;
  next.ratingCount = current.ratingCount;
  next.viewCount = current.viewCount;
  next.isAIGenerated = current.isAIGenerated;

  const compressed = compressDiaryPayload({
    content: next.content,
    media: next.media ?? [],
    tags: next.tags ?? [],
  });

  await DiaryRepo.updateDiaryById(id, {
    title: next.title,
    content: next.content,
    destinationId: next.destinationId,
    destinationName: next.destinationName,
    hotScore: next.hotScore ?? 0,
    rating: next.rating ?? 0,
    ratingCount: next.ratingCount ?? 0,
    viewCount: next.viewCount ?? 0,
    voteCount: next.voteCount ?? 0,
    isAIGenerated: Boolean(next.isAIGenerated),
    payloadCodec: compressed.codec,
    payloadRawSize: compressed.rawSize,
    payloadSize: compressed.compressedSize,
    payloadBlob: compressed.binary,
  });
}

export async function deleteDiary(id: string, userId: string): Promise<void> {
  if (!userId) throw new HttpError(401, '缺少用户身份信息，请重新登录');
  const user = await DiaryRepo.findUserById(userId);
  if (!user) throw new HttpError(401, '用户不存在，请重新登录');

  const result = await DiaryRepo.deleteDiaryByIdForRole(id, userId, user.role);
  if (result.affectedRows === 0) {
    const exists = await DiaryRepo.countDiaryById(id);
    if (exists === 0) throw new HttpError(404, '日记未找到');
    throw new HttpError(403, '仅作者本人或管理员可删除该日记');
  }
  await DiaryRepo.recalculateAllDestinationRatingsFromDiaries();
}

export async function viewDiary(id: string): Promise<void> {
  const result = await DiaryRepo.incrementDiaryView(id);
  if (result.affectedRows === 0) throw new HttpError(404, '日记未找到');
}

export async function rateDiary(id: string, score: number): Promise<{ rating: number; ratingCount: number }> {
  const result = await DiaryRepo.rateDiaryById(id, score);
  if (!result) throw new HttpError(404, '日记未找到');
  if (result.destinationId) {
    await DiaryRepo.updateDestinationRating(result.destinationId, score);
  }
  return {
    rating: Math.round(result.rating * 10) / 10,
    ratingCount: result.ratingCount,
  };
}

export async function voteDiary(id: string, vote: 'up' | 'down'): Promise<void> {
  const result = await DiaryRepo.voteDiaryById(id, vote);
  if (result.affectedRows === 0) throw new HttpError(404, '日记未找到');
}

export async function listDiaryComments(id: string) {
  const rows = await DiaryRepo.findDiaryComments(id);
  return { data: mapDiaryCommentRows(rows) };
}

export async function createDiaryComment(id: string, payload: any): Promise<{ id: string }> {
  const commentId = `comment-${DiaryRepo.compactUuid()}`;
  await DiaryRepo.createDiaryComment({
    id: commentId,
    diaryId: id,
    authorId: payload.authorId,
    authorName: payload.authorName,
    content: payload.content,
    replyToId: payload.replyToId,
    replyToName: payload.replyToName,
  });
  return { id: commentId };
}

export async function likeComment(id: string): Promise<void> {
  const result = await DiaryRepo.likeCommentById(id);
  if (result.affectedRows === 0) throw new HttpError(404, '评论未找到');
}
