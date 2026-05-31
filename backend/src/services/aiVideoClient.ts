import { HttpError } from '../middleware/errors';

const DASHSCOPE_BASE_URL = (process.env.DASHSCOPE_BASE_URL || 'https://dashscope.aliyuncs.com').replace(/\/+$/, '');
const DASHSCOPE_TEXT_MODEL = process.env.DASHSCOPE_TEXT_MODEL || 'qwen-plus';
const DASHSCOPE_VIDEO_MODEL = process.env.DASHSCOPE_VIDEO_MODEL || 'wan2.7-i2v-2026-04-25';
const DASHSCOPE_VIDEO_RESOLUTION = process.env.DASHSCOPE_VIDEO_RESOLUTION || '720P';
const DASHSCOPE_VIDEO_DURATION = Math.max(2, Math.min(15, Number(process.env.DASHSCOPE_VIDEO_DURATION || 5)));
const AI_POLL_INTERVAL_MS = Math.max(5000, Number(process.env.AI_VIDEO_POLL_INTERVAL_MS || 15000));
const AI_TIMEOUT_MS = Math.max(120000, Number(process.env.AI_VIDEO_TIMEOUT_MS || 1800000));

export interface InputMedia {
  type: 'image' | 'video';
  url: string;
}

export interface Scene {
  prompt: string;
  seconds: number;
}

export interface JobInput {
  title: string;
  content: string;
  destinationName: string;
  style: string;
  media: InputMedia[];
}

interface DashscopeTaskResult {
  output?: {
    task_id?: string;
    task_status?: string;
    status?: string;
    video_url?: string;
    results?: Array<{ url?: string; video_url?: string }>;
    code?: string;
    message?: string;
  };
  code?: string;
  message?: string;
}

function parseJson<T>(input: unknown, fallback: T): T {
  if (input && typeof input === 'object') {
    return input as T;
  }
  if (typeof input !== 'string' || input.length === 0) return fallback;
  try {
    return JSON.parse(input) as T;
  } catch {
    return fallback;
  }
}

function toAbsoluteUrl(rawUrl: string): string {
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  if (/^data:image\//i.test(rawUrl)) return rawUrl;
  if (/^file:\/\//i.test(rawUrl)) return rawUrl;
  throw new HttpError(400, `图片地址不可用：${rawUrl.slice(0, 80)}`);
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
    throw new HttpError(502, `阿里百炼接口调用失败: ${msg}`);
  }
  return parsed;
}

function pickVideoUrl(result: DashscopeTaskResult): string | null {
  const direct = result?.output?.video_url;
  if (typeof direct === 'string' && direct.length > 0) return direct;
  const results = result?.output?.results;
  if (Array.isArray(results)) {
    for (const item of results) {
      if (typeof item?.video_url === 'string' && item.video_url.length > 0) return item.video_url;
      if (typeof item?.url === 'string' && item.url.length > 0) return item.url;
    }
  }
  return null;
}

export async function buildStoryboardByQwen(
  input: JobInput,
  imageCount: number,
  dashscopeApiKey: string
): Promise<Scene[]> {
  const endpoint = `${DASHSCOPE_BASE_URL}/compatible-mode/v1/chat/completions`;
  const prompt = [
    '你是旅游短视频导演。请根据用户游记信息输出 JSON，不要输出 Markdown。',
    '字段要求：{"scenes":[{"prompt":"...", "seconds":5}]}',
    `镜头数量固定为 ${Math.max(1, Math.min(3, imageCount))} 个，seconds 取 3~8 的整数，总时长<=15秒。`,
    'prompt 要聚焦镜头语言、主体动作、光影、镜头运动，避免口号和抽象词。',
    `目的地：${input.destinationName}`,
    `标题：${input.title}`,
    `正文：${input.content}`,
    `风格：${input.style}`,
  ].join('\n');

  const body = {
    model: DASHSCOPE_TEXT_MODEL,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: '你是严格输出 JSON 的视频分镜助手。' },
      { role: 'user', content: prompt },
    ],
    temperature: 0.7,
  };

  const response = await callJson(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${dashscopeApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const content = response?.choices?.[0]?.message?.content;
  const parsed = parseJson<{ scenes?: Array<{ prompt?: string; seconds?: number }> }>(
    typeof content === 'string' ? content : '',
    {}
  );

  const candidate = Array.isArray(parsed.scenes) ? parsed.scenes : [];
  const scenes: Scene[] = candidate
    .map((s) => ({
      prompt: String(s?.prompt || '').trim(),
      seconds: Math.max(3, Math.min(8, Number(s?.seconds || 5))),
    }))
    .filter((s) => s.prompt.length > 0);

  return scenes;
}

export async function createWanTask(args: {
  prompt: string;
  imageUrl: string;
  seconds: number;
  dashscopeApiKey: string;
}): Promise<string> {
  const endpoint = `${DASHSCOPE_BASE_URL}/api/v1/services/aigc/video-generation/video-synthesis`;
  const body = {
    model: DASHSCOPE_VIDEO_MODEL,
    input: {
      prompt: args.prompt,
      media: [
        {
          type: 'first_frame',
          url: toAbsoluteUrl(args.imageUrl),
        },
      ],
    },
    parameters: {
      resolution: DASHSCOPE_VIDEO_RESOLUTION,
      duration: Math.max(2, Math.min(15, args.seconds || DASHSCOPE_VIDEO_DURATION)),
      prompt_extend: true,
      watermark: false,
    },
  };

  const response = await callJson(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${args.dashscopeApiKey}`,
      'Content-Type': 'application/json',
      'X-DashScope-Async': 'enable',
    },
    body: JSON.stringify(body),
  });

  const taskId = response?.output?.task_id;
  if (!taskId || typeof taskId !== 'string') {
    throw new HttpError(502, '万相创建任务失败：未返回 task_id');
  }
  return taskId;
}

export async function waitForTask(taskId: string, dashscopeApiKey: string): Promise<string> {
  const endpoint = `${DASHSCOPE_BASE_URL}/api/v1/tasks/${taskId}`;
  const deadline = Date.now() + AI_TIMEOUT_MS;

  while (Date.now() < deadline) {
    const res = (await callJson(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${dashscopeApiKey}`,
      },
    })) as DashscopeTaskResult;

    const status = String(res?.output?.task_status || res?.output?.status || '').toUpperCase();
    if (status === 'SUCCEEDED') {
      const url = pickVideoUrl(res);
      if (!url) throw new HttpError(502, `任务 ${taskId} 成功但未返回视频 URL`);
      return url;
    }
    if (status === 'FAILED' || status === 'CANCELED') {
      const err = res?.output?.message || res?.message || '未知错误';
      throw new HttpError(502, `任务 ${taskId} 失败: ${err}`);
    }

    await new Promise((resolve) => setTimeout(resolve, AI_POLL_INTERVAL_MS));
  }

  throw new HttpError(504, `任务 ${taskId} 超时`);
}
