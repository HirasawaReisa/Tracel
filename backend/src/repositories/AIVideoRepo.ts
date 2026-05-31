import { execute, query } from '../db';

export interface AIVideoJobRow {
  id: string;
  diary_id: string;
  user_id: string;
  status: string;
  progress: number;
  style: string;
  prompt: string;
  input_json: string;
  storyboard_json: string | null;
  final_video_url: string | null;
  cover_url: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface AIVideoClipRow {
  id: string;
  job_id: string;
  seq: number;
  model: string;
  prompt: string;
  input_url: string;
  task_id: string | null;
  status: string;
  clip_url: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export async function findDiaryId(diaryId: string): Promise<string | null> {
  const rows = await query<{ id: string }>('SELECT id FROM diaries WHERE id = ? LIMIT 1', [diaryId]);
  return rows[0]?.id ?? null;
}

export async function findDiaryRowById(diaryId: string): Promise<any | null> {
  const rows = await query<any>('SELECT * FROM diaries WHERE id = ? LIMIT 1', [diaryId]);
  return rows[0] ?? null;
}

export async function updateDiaryCompressedPayload(args: {
  diaryId: string;
  payloadCodec: string;
  payloadRawSize: number;
  payloadSize: number;
  payloadBlob: Buffer;
}): Promise<void> {
  await execute(
    `UPDATE diaries
     SET media_json=?, payload_codec=?, payload_raw_size=?, payload_size=?, payload_blob=?, updated_at=NOW(), is_ai_generated=1
     WHERE id=?`,
    [JSON.stringify([]), args.payloadCodec, args.payloadRawSize, args.payloadSize, args.payloadBlob, args.diaryId]
  );
}

export async function createJob(args: {
  id: string;
  diaryId: string;
  userId: string;
  style: string;
  prompt: string;
  inputJson: string;
}): Promise<void> {
  await execute(
    `INSERT INTO ai_video_jobs
    (id, diary_id, user_id, status, progress, style, prompt, input_json)
    VALUES (?, ?, ?, 'queued', 0, ?, ?, ?)`,
    [args.id, args.diaryId, args.userId, args.style, args.prompt, args.inputJson]
  );
}

export async function findJobById(jobId: string): Promise<AIVideoJobRow | null> {
  const rows = await query<AIVideoJobRow>('SELECT * FROM ai_video_jobs WHERE id = ? LIMIT 1', [jobId]);
  return rows[0] ?? null;
}

export async function updateJob(
  jobId: string,
  patch: Partial<{
    status: string;
    progress: number;
    storyboard_json: unknown;
    final_video_url: string | null;
    cover_url: string | null;
    error_message: string | null;
    started: boolean;
    finished: boolean;
  }>
): Promise<void> {
  const updates: string[] = [];
  const params: unknown[] = [];
  if (patch.status !== undefined) {
    updates.push('status = ?');
    params.push(patch.status);
  }
  if (patch.progress !== undefined) {
    updates.push('progress = ?');
    params.push(patch.progress);
  }
  if (patch.storyboard_json !== undefined) {
    updates.push('storyboard_json = ?');
    params.push(JSON.stringify(patch.storyboard_json));
  }
  if (patch.final_video_url !== undefined) {
    updates.push('final_video_url = ?');
    params.push(patch.final_video_url);
  }
  if (patch.cover_url !== undefined) {
    updates.push('cover_url = ?');
    params.push(patch.cover_url);
  }
  if (patch.error_message !== undefined) {
    updates.push('error_message = ?');
    params.push(patch.error_message);
  }
  if (patch.started) {
    updates.push('started_at = COALESCE(started_at, NOW())');
  }
  if (patch.finished) {
    updates.push('finished_at = NOW()');
  }
  if (updates.length === 0) return;
  await execute(`UPDATE ai_video_jobs SET ${updates.join(', ')}, updated_at = NOW() WHERE id = ?`, [...params, jobId]);
}

export async function insertClip(args: {
  id: string;
  jobId: string;
  seq: number;
  model: string;
  prompt: string;
  inputUrl: string;
}): Promise<void> {
  await execute(
    `INSERT INTO ai_video_clips
    (id, job_id, seq, model, prompt, input_url, status)
    VALUES (?, ?, ?, ?, ?, ?, 'queued')`,
    [args.id, args.jobId, args.seq, args.model, args.prompt, args.inputUrl]
  );
}

export async function markClipRunning(clipId: string, taskId: string): Promise<void> {
  await execute('UPDATE ai_video_clips SET task_id = ?, status = ? WHERE id = ?', [taskId, 'running', clipId]);
}

export async function markClipSucceeded(clipId: string, clipUrl: string): Promise<void> {
  await execute('UPDATE ai_video_clips SET status = ?, clip_url = ? WHERE id = ?', ['succeeded', clipUrl, clipId]);
}

export async function findClipsByJobId(jobId: string): Promise<AIVideoClipRow[]> {
  return query<AIVideoClipRow>('SELECT * FROM ai_video_clips WHERE job_id = ? ORDER BY seq ASC', [jobId]);
}

export async function deleteClipsByJobId(jobId: string): Promise<void> {
  await execute('DELETE FROM ai_video_clips WHERE job_id = ?', [jobId]);
}

export async function listPendingJobIds(limit = 5): Promise<string[]> {
  const rows = await query<{ id: string }>(
    `SELECT id FROM ai_video_jobs
     WHERE status IN ('queued', 'running')
     ORDER BY created_at ASC
     LIMIT ?`,
    [limit]
  );
  return rows.map((row) => row.id);
}
