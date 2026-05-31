import { compressDiaryPayload, decompressDiaryPayload } from '../utils/diaryCompression';
import * as AIVideoRepo from '../repositories/AIVideoRepo';

function safeParseJsonArray(input: unknown): unknown[] {
  if (Array.isArray(input)) return input;
  if (typeof input !== 'string' || input.length === 0) return [];
  try {
    const parsed = JSON.parse(input);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function appendVideoToDiary(diaryId: string, videoUrl: string, coverUrl: string): Promise<void> {
  const row = await AIVideoRepo.findDiaryRowById(diaryId);
  if (!row) return;

  const decompressed = decompressDiaryPayload(row.payload_blob, row.payload_codec);
  const content = decompressed?.content ?? row.content ?? '';
  const media = decompressed?.media ?? safeParseJsonArray(row.media_json);
  const tags = decompressed?.tags ?? safeParseJsonArray(row.tags_json);

  const nextMedia = Array.isArray(media) ? [...media] : [];
  nextMedia.unshift({ type: 'video', url: videoUrl, thumbnail: coverUrl });
  const compressed = compressDiaryPayload({
    content,
    media: nextMedia,
    tags: Array.isArray(tags) ? tags : [],
  });

  await AIVideoRepo.updateDiaryCompressedPayload({
    diaryId,
    payloadCodec: compressed.codec,
    payloadRawSize: compressed.rawSize,
    payloadSize: compressed.compressedSize,
    payloadBlob: compressed.binary,
  });
}
