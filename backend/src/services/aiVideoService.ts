import { randomUUID } from 'crypto';
import { HttpError } from '../middleware/errors';
import { getDashscopeApiKey } from './systemSettings';
import * as AIVideoRepo from '../repositories/AIVideoRepo';
import {
  buildStoryboardByQwen,
  createWanTask,
  type InputMedia,
  type JobInput,
  type Scene,
  waitForTask,
} from './aiVideoClient';
import {
  concatVideos,
  copyVideo,
  downloadRemoteVideo,
  ensureAIVideoDir,
  extractCoverFrame,
  hasFfmpeg,
  resolveAIVideoPath,
  writeEmptyFile,
} from './aiVideoMediaPipeline';
import { appendVideoToDiary } from './aiVideoDiaryBridge';

const DASHSCOPE_VIDEO_MODEL = process.env.DASHSCOPE_VIDEO_MODEL || 'wan2.7-i2v-2026-04-25';
const AI_WORKER_TICK_MS = Math.max(5000, Number(process.env.AI_VIDEO_WORKER_TICK_MS || 10000));

let workerStarted = false;
const activeJobs = new Set<string>();

function compactUuid() {
  return randomUUID().replace(/-/g, '');
}

async function getDashscopeApiKeyOrThrow(): Promise<string> {
  const { apiKey } = await getDashscopeApiKey();
  if (!apiKey) {
    throw new HttpError(500, '未配置 DASHSCOPE_API_KEY，无法生成 AI 视频');
  }
  return apiKey;
}

function mediaToImageUrls(media: InputMedia[]): string[] {
  return media
    .filter((m) => m.type === 'image' && typeof m.url === 'string' && m.url.length > 0)
    .map((m) => m.url);
}

function buildFallbackStoryboard(input: JobInput, imageCount: number): Scene[] {
  const sceneCount = Math.max(1, Math.min(3, imageCount));
  const base = [
    `${input.destinationName}清晨光线，镜头缓慢推进，游客进入画面，电影感氛围，细节清晰，稳定运镜`,
    `${input.destinationName}核心景观特写，人物走动与回眸，镜头平移跟拍，层次分明，光影自然`,
    `${input.destinationName}收尾全景，夕阳色调，镜头后拉，旅行纪念感，质感真实`,
  ];
  return Array.from({ length: sceneCount }).map((_, idx) => ({
    prompt: base[idx] || base[base.length - 1],
    seconds: sceneCount === 1 ? 8 : 5,
  }));
}

async function loadJob(jobId: string): Promise<AIVideoRepo.AIVideoJobRow | null> {
  return AIVideoRepo.findJobById(jobId);
}

async function updateJob(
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
) {
  await AIVideoRepo.updateJob(jobId, patch);
}

async function processJobInternal(jobId: string): Promise<void> {
  await getDashscopeApiKeyOrThrow();
  const job = await loadJob(jobId);
  if (!job) return;
  if (job.status === 'succeeded') return;
  const input = JSON.parse(job.input_json || '{}') as JobInput;
  const inputWithDefaults: JobInput = {
    title: '',
    content: '',
    destinationName: '',
    style: 'cinematic',
    media: [],
    ...input,
  };
  const imageUrls = mediaToImageUrls(inputWithDefaults.media);
  if (imageUrls.length === 0) {
    throw new HttpError(400, '至少需要一张图片用于 AI 视频渲染');
  }

  await updateJob(jobId, { status: 'running', progress: 5, started: true, error_message: null });

  const dashscopeApiKey = await getDashscopeApiKeyOrThrow();
  let scenes = await buildStoryboardByQwen(inputWithDefaults, imageUrls.length, dashscopeApiKey).catch(() => []);
  if (scenes.length === 0) scenes = buildFallbackStoryboard(inputWithDefaults, imageUrls.length);
  scenes = scenes.slice(0, Math.max(1, Math.min(3, imageUrls.length)));
  await updateJob(jobId, { progress: 15, storyboard_json: { scenes } });

  ensureAIVideoDir();
  const localClipPaths: string[] = [];
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const sourceImage = imageUrls[Math.min(i, imageUrls.length - 1)];
    const clipId = `aiclip-${compactUuid()}`;
    await AIVideoRepo.insertClip({
      id: clipId,
      jobId,
      seq: i + 1,
      model: DASHSCOPE_VIDEO_MODEL,
      prompt: scene.prompt,
      inputUrl: sourceImage,
    });

    await updateJob(jobId, { progress: 20 + Math.floor((i / scenes.length) * 60) });
    const taskId = await createWanTask({
      prompt: scene.prompt,
      imageUrl: sourceImage,
      seconds: scene.seconds,
      dashscopeApiKey,
    });
    await AIVideoRepo.markClipRunning(clipId, taskId);

    const remoteClipUrl = await waitForTask(taskId, dashscopeApiKey);
    const saved = await downloadRemoteVideo(remoteClipUrl, `${jobId}-clip-${i + 1}.mp4`);
    localClipPaths.push(saved.localPath);
    await AIVideoRepo.markClipSucceeded(clipId, saved.publicUrl);
  }

  const finalName = `${jobId}-final.mp4`;
  const finalPath = resolveAIVideoPath(finalName);
  const coverName = `${jobId}-cover.jpg`;
  const coverPath = resolveAIVideoPath(coverName);

  if (localClipPaths.length === 1) {
    copyVideo(localClipPaths[0], finalPath);
  } else {
    const ffmpegReady = await hasFfmpeg();
    if (!ffmpegReady) {
      throw new HttpError(500, '本机未安装 ffmpeg，无法拼接多段 AI 视频。请安装 ffmpeg 后重试。');
    }
    await concatVideos(localClipPaths, finalPath);
  }

  if (await hasFfmpeg()) {
    await extractCoverFrame(finalPath, coverPath);
  } else {
    writeEmptyFile(coverPath);
  }

  const finalVideoUrl = `/uploads/ai-videos/${finalName}`;
  const coverUrl = `/uploads/ai-videos/${coverName}`;
  await appendVideoToDiary(job.diary_id, finalVideoUrl, coverUrl);

  await updateJob(jobId, {
    status: 'succeeded',
    progress: 100,
    final_video_url: finalVideoUrl,
    cover_url: coverUrl,
    finished: true,
    error_message: null,
  });
}

async function processJob(jobId: string): Promise<void> {
  if (activeJobs.has(jobId)) return;
  activeJobs.add(jobId);
  try {
    await processJobInternal(jobId);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI 视频生成失败';
    await updateJob(jobId, { status: 'failed', error_message: message, finished: true });
  } finally {
    activeJobs.delete(jobId);
  }
}

export async function createAIVideoJob(args: {
  diaryId: string;
  userId: string;
  title: string;
  content: string;
  destinationName: string;
  style: string;
  media: InputMedia[];
}): Promise<{ jobId: string }> {
  await getDashscopeApiKeyOrThrow();
  const imageUrls = mediaToImageUrls(args.media);
  if (imageUrls.length === 0) {
    throw new HttpError(400, '至少上传 1 张图片才能生成 AI 视频');
  }
  const diaryId = await AIVideoRepo.findDiaryId(args.diaryId);
  if (!diaryId) {
    throw new HttpError(404, '日记不存在，无法生成 AI 视频');
  }

  const jobId = `aivjob-${compactUuid()}`;
  const prompt = (args.content || args.title || '').slice(0, 1000);
  await AIVideoRepo.createJob({
    id: jobId,
    diaryId: args.diaryId,
    userId: args.userId,
    style: args.style || 'cinematic',
    prompt,
    inputJson: JSON.stringify({
      title: args.title,
      content: args.content,
      destinationName: args.destinationName,
      style: args.style || 'cinematic',
      media: args.media,
    } satisfies JobInput),
  });

  void processJob(jobId);
  return { jobId };
}

export async function getAIVideoJob(jobId: string): Promise<{
  id: string;
  diaryId: string;
  userId: string;
  status: string;
  progress: number;
  style: string;
  finalVideoUrl: string | null;
  coverUrl: string | null;
  errorMessage: string | null;
  storyboard: unknown;
  clips: Array<{ seq: number; status: string; clipUrl: string | null; errorMessage: string | null }>;
}> {
  const job = await loadJob(jobId);
  if (!job) throw new HttpError(404, '任务不存在');
  const clips = await AIVideoRepo.findClipsByJobId(jobId);
  return {
    id: job.id,
    diaryId: job.diary_id,
    userId: job.user_id,
    status: job.status,
    progress: Number(job.progress || 0),
    style: job.style,
    finalVideoUrl: job.final_video_url,
    coverUrl: job.cover_url,
    errorMessage: job.error_message,
    storyboard: (() => {
      if (!job.storyboard_json) return null;
      try {
        return JSON.parse(job.storyboard_json);
      } catch {
        return null;
      }
    })(),
    clips: clips.map((c) => ({
      seq: Number(c.seq),
      status: c.status,
      clipUrl: c.clip_url,
      errorMessage: c.error_message,
    })),
  };
}

export async function retryAIVideoJob(jobId: string): Promise<void> {
  const job = await loadJob(jobId);
  if (!job) throw new HttpError(404, '任务不存在');
  await AIVideoRepo.deleteClipsByJobId(jobId);
  await updateJob(jobId, {
    status: 'queued',
    progress: 0,
    final_video_url: null,
    cover_url: null,
    error_message: null,
  });
  void processJob(jobId);
}

async function tickWorker(): Promise<void> {
  const pendingIds = await AIVideoRepo.listPendingJobIds(5);
  for (const jobId of pendingIds) {
    if (!activeJobs.has(jobId)) {
      void processJob(jobId);
    }
  }
}

export function startAIVideoWorker() {
  if (workerStarted) return;
  workerStarted = true;
  void tickWorker();
  setInterval(() => {
    void tickWorker();
  }, AI_WORKER_TICK_MS);
}
