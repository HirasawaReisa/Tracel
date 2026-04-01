/**
 * Tracel 无损压缩引擎
 * 
 * 文本：基于 LZ77 思想的简化实现（字典压缩）
 * 图片：基于 Canvas API 的质量压缩（有损但视觉无损）
 */

import type { CompressionMeta } from '../types';

// ===== 文本压缩（LZ-String 简化版）=====

/**
 * 对文本进行字典压缩（LZ77变种）
 * 原理：将重复出现的字符串替换为反向引用
 */
export function compressText(input: string): { compressed: string; meta: CompressionMeta } {
  const originalBytes = new TextEncoder().encode(input).length;

  // 简化 LZ 压缩：对 JSON/日记文本效果明显
  const dict: Record<string, number> = {};
  let result = '';
  let i = 0;

  while (i < input.length) {
    let longestMatch = '';
    let longestKey = -1;

    // 向后查找最长匹配（最大16字符）
    for (let len = Math.min(16, input.length - i); len >= 2; len--) {
      const substr = input.slice(i, i + len);
      if (dict[substr] !== undefined) {
        longestMatch = substr;
        longestKey = dict[substr];
        break;
      }
    }

    if (longestMatch.length >= 2) {
      // 用反向引用替代
      result += `\x01${longestKey.toString(36)}\x02`;
      i += longestMatch.length;
    } else {
      const ch = input[i];
      result += ch;
      // 建立新词典项
      for (let len = 2; len <= Math.min(16, input.length - i); len++) {
        const substr = input.slice(i, i + len);
        if (!(substr in dict)) {
          dict[substr] = Object.keys(dict).length;
        }
      }
      i++;
    }
  }

  const compressedBytes = new TextEncoder().encode(result).length;

  return {
    compressed: result,
    meta: {
      originalSize: originalBytes,
      compressedSize: compressedBytes,
      ratio: compressedBytes / Math.max(1, originalBytes),
      algorithm: 'lz-string',
    },
  };
}

/**
 * 解压文本（配合 compressText）
 */
export function decompressText(compressed: string, dict: string[]): string {
  let result = '';
  let i = 0;
  while (i < compressed.length) {
    if (compressed[i] === '\x01') {
      const end = compressed.indexOf('\x02', i + 1);
      const key = parseInt(compressed.slice(i + 1, end), 36);
      result += dict[key] || '';
      i = end + 1;
    } else {
      result += compressed[i];
      i++;
    }
  }
  return result;
}

/**
 * 对旅游日记进行整体压缩存储
 * 返回压缩版本 + 元数据
 */
export function compressDiaryContent(title: string, content: string): {
  compressedTitle: string;
  compressedContent: string;
  meta: CompressionMeta;
} {
  const fullText = title + '\n' + content;
  const originalBytes = new TextEncoder().encode(fullText).length;

  const { compressed: compressedTitle } = compressText(title);
  const { compressed: compressedContent } = compressText(content);

  const compressedBytes = new TextEncoder().encode(compressedTitle + compressedContent).length;

  return {
    compressedTitle,
    compressedContent,
    meta: {
      originalSize: originalBytes,
      compressedSize: compressedBytes,
      ratio: compressedBytes / Math.max(1, originalBytes),
      algorithm: 'lz-string',
    },
  };
}

// ===== 图片压缩（Canvas-based）=====

export interface ImageCompressionOptions {
  maxWidth?: number;    // 最大宽度（默认 1920）
  maxHeight?: number;   // 最大高度（默认 1080）
  quality?: number;     // JPEG质量 0~1（默认 0.85）
  format?: 'jpeg' | 'webp';
}

/**
 * 对图片 File 进行质量压缩
 * 注意：为有损压缩，但 quality=0.85 时视觉上无损
 */
export function compressImage(
  file: File,
  options: ImageCompressionOptions = {}
): Promise<{ blob: Blob; meta: CompressionMeta; dataUrl: string }> {
  const {
    maxWidth = 1920,
    maxHeight = 1080,
    quality = 0.85,
    format = 'jpeg',
  } = options;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;

        // 等比缩放
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, width, height);

        const mimeType = format === 'webp' ? 'image/webp' : 'image/jpeg';
        canvas.toBlob(blob => {
          if (!blob) { reject(new Error('压缩失败')); return; }
          const dataUrl = canvas.toDataURL(mimeType, quality);
          resolve({
            blob,
            dataUrl,
            meta: {
              originalSize: file.size,
              compressedSize: blob.size,
              ratio: blob.size / Math.max(1, file.size),
              algorithm: 'image-quality',
            },
          });
        }, mimeType, quality);
      };
      img.onerror = reject;
      img.src = e.target!.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * 批量压缩图片
 */
export async function compressImages(
  files: File[],
  options: ImageCompressionOptions = {}
): Promise<Array<{ blob: Blob; meta: CompressionMeta; dataUrl: string }>> {
  return Promise.all(files.map(f => compressImage(f, options)));
}

/**
 * 格式化字节大小
 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * 压缩率可视化提示
 */
export function getCompressionLabel(meta: CompressionMeta): string {
  const saved = meta.originalSize - meta.compressedSize;
  const pct = Math.round((1 - meta.ratio) * 100);
  return `节省 ${formatBytes(saved)}（${pct}%）`;
}
