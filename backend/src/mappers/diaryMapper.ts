import { decompressDiaryPayload } from '../utils/diaryCompression';

export function rowToDiary(r: any) {
  const decompressed = decompressDiaryPayload(r.payload_blob, r.payload_codec);
  const content = decompressed?.content ?? r.content ?? '';
  const media = decompressed?.media ?? (r.media_json ? JSON.parse(r.media_json) : []);
  const tags = decompressed?.tags ?? (r.tags_json ? JSON.parse(r.tags_json) : []);

  return {
    id: r.id,
    authorId: r.author_id,
    authorName: r.author_name,
    authorAvatar: r.author_avatar || undefined,
    title: r.title,
    content,
    destinationId: r.destination_id,
    destinationName: r.destination_name,
    media,
    tags,
    hotScore: Number(r.hot_score ?? 0),
    rating: Number(r.rating ?? 0),
    ratingCount: Number(r.rating_count ?? 0),
    viewCount: Number(r.view_count ?? 0),
    voteCount: Number(r.vote_count ?? 0),
    commentCount: Number(r.comment_count ?? 0),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    isAIGenerated: Boolean(r.is_ai_generated),
    aiVideo: r.ai_job_id
      ? {
          jobId: r.ai_job_id,
          status: String(r.ai_job_status || 'queued'),
          progress: Number(r.ai_job_progress ?? 0),
          errorMessage: r.ai_job_error || undefined,
          finalVideoUrl: r.ai_job_video_url || undefined,
          coverUrl: r.ai_job_cover_url || undefined,
          clips: Array.isArray(r.ai_job_clips)
            ? r.ai_job_clips.map((c: any) => ({
                seq: Number(c?.seq ?? 0),
                status: String(c?.status || 'queued'),
                clipUrl: c?.clip_url || undefined,
                errorMessage: c?.error_message || undefined,
              }))
            : [],
        }
      : undefined,
  };
}

export function mapDiaryCommentRows(rows: any[]) {
  return rows.map((r) => ({
    id: r.id,
    diaryId: r.diary_id,
    authorId: r.author_id,
    authorName: r.author_name,
    content: r.content,
    createdAt: r.created_at,
    likeCount: Number(r.like_count ?? 0),
    replyToId: r.reply_to_id || undefined,
    replyToName: r.reply_to_name || undefined,
  }));
}
