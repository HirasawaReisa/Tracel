import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { execFile } from 'child_process';
import { randomUUID } from 'crypto';
import { HttpError } from '../middleware/errors';

const execFileAsync = promisify(execFile);
const ROOT_DIR = path.resolve(__dirname, '../../..');
const AI_VIDEO_DIR = path.join(ROOT_DIR, 'data', 'uploads', 'ai-videos');

function compactUuid() {
  return randomUUID().replace(/-/g, '');
}

function escapeConcatPath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/'/g, "'\\''");
}

export function ensureAIVideoDir(): void {
  fs.mkdirSync(AI_VIDEO_DIR, { recursive: true });
}

export function resolveAIVideoPath(filename: string): string {
  return path.join(AI_VIDEO_DIR, filename);
}

export async function downloadRemoteVideo(url: string, filename: string): Promise<{ localPath: string; publicUrl: string }> {
  ensureAIVideoDir();
  const localPath = resolveAIVideoPath(filename);
  const resp = await fetch(url);
  if (!resp.ok || !resp.body) {
    throw new HttpError(502, `下载生成视频失败: HTTP ${resp.status}`);
  }
  const buffer = Buffer.from(await resp.arrayBuffer());
  fs.writeFileSync(localPath, buffer);
  return {
    localPath,
    publicUrl: `/uploads/ai-videos/${filename}`,
  };
}

export async function hasFfmpeg(): Promise<boolean> {
  try {
    await execFileAsync('ffmpeg', ['-version']);
    return true;
  } catch {
    return false;
  }
}

export async function concatVideos(clipPaths: string[], outPath: string): Promise<void> {
  const listFile = resolveAIVideoPath(`concat-${compactUuid()}.txt`);
  const content = clipPaths.map((p) => `file '${escapeConcatPath(p)}'`).join('\n');
  fs.writeFileSync(listFile, content, 'utf8');
  try {
    await execFileAsync('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', outPath]);
  } finally {
    if (fs.existsSync(listFile)) fs.unlinkSync(listFile);
  }
}

export async function extractCoverFrame(videoPath: string, coverPath: string): Promise<void> {
  await execFileAsync('ffmpeg', ['-y', '-ss', '00:00:00.5', '-i', videoPath, '-frames:v', '1', coverPath]);
}

export function copyVideo(sourcePath: string, targetPath: string): void {
  fs.copyFileSync(sourcePath, targetPath);
}

export function writeEmptyFile(filePath: string): void {
  fs.writeFileSync(filePath, Buffer.alloc(0));
}
