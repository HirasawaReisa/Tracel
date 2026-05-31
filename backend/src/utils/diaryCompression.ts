import { brotliCompressSync, brotliDecompressSync, constants as zlibConstants } from 'zlib';

export const DIARY_COMPRESSION_CODEC = 'brotli-v1';

interface DiaryCompressedPayload {
  content: string;
  media: unknown[];
  tags: unknown[];
}

export interface CompressedDiaryResult {
  codec: string;
  rawSize: number;
  compressedSize: number;
  binary: Buffer;
}

function normalizePayload(payload: Partial<DiaryCompressedPayload>): DiaryCompressedPayload {
  return {
    content: typeof payload.content === 'string' ? payload.content : '',
    media: Array.isArray(payload.media) ? payload.media : [],
    tags: Array.isArray(payload.tags) ? payload.tags : [],
  };
}

export function compressDiaryPayload(payload: Partial<DiaryCompressedPayload>): CompressedDiaryResult {
  const normalized = normalizePayload(payload);
  const raw = Buffer.from(JSON.stringify(normalized), 'utf8');
  const compressed = brotliCompressSync(raw, {
    params: {
      [zlibConstants.BROTLI_PARAM_QUALITY]: 5,
    },
  });

  return {
    codec: DIARY_COMPRESSION_CODEC,
    rawSize: raw.length,
    compressedSize: compressed.length,
    binary: compressed,
  };
}

export function decompressDiaryPayload(
  binary: Buffer | Uint8Array | null | undefined,
  codec: string | null | undefined
): DiaryCompressedPayload | null {
  if (!binary || !codec) return null;
  if (codec !== DIARY_COMPRESSION_CODEC) return null;

  try {
    const raw = brotliDecompressSync(binary);
    const parsed = JSON.parse(raw.toString('utf8')) as Partial<DiaryCompressedPayload>;
    return normalizePayload(parsed);
  } catch {
    return null;
  }
}

