import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { randomUUID } from 'crypto';
import { Router } from 'express';
import { HttpError } from '../middleware/errors';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();
const ROOT_DIR = path.resolve(__dirname, '../../..');
const DEST_COVER_DIR = path.join(ROOT_DIR, 'data', 'uploads', 'destination-covers');
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

fs.mkdirSync(DEST_COVER_DIR, { recursive: true });

function extensionFor(file: Express.Multer.File): string {
  const fromName = path.extname(file.originalname || '').toLowerCase();
  if (fromName) return fromName;
  if (file.mimetype === 'image/png') return '.png';
  if (file.mimetype === 'image/webp') return '.webp';
  return '.jpg';
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, DEST_COVER_DIR),
  filename: (_req, file, cb) => {
    const ext = extensionFor(file);
    cb(null, `${Date.now()}-${randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_TYPES.has(file.mimetype)) {
      cb(new HttpError(400, '仅支持 jpg/png/webp 格式图片'));
      return;
    }
    cb(null, true);
  },
});

router.get(
  '/files/:name',
  asyncHandler(async (req, res) => {
    const name = String(req.params.name || '');
    if (!name || name !== path.basename(name)) {
      throw new HttpError(400, '无效的文件名');
    }

    const filePath = path.join(DEST_COVER_DIR, name);
    if (!fs.existsSync(filePath)) {
      throw new HttpError(404, '文件未找到');
    }
    res.sendFile(filePath);
  })
);

router.post(
  '/destination-cover',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, '未上传文件');

    const relativeUrl = `/api/uploads/files/${req.file.filename}`;
    const proto = (req.headers['x-forwarded-proto'] as string | undefined) ?? req.protocol;
    const host = req.get('host');
    const url = host ? `${proto}://${host}${relativeUrl}` : relativeUrl;

    res.status(201).json({
      url,
      relativeUrl,
      filename: req.file.filename,
      size: req.file.size,
      mimetype: req.file.mimetype,
    });
  })
);

export default router;
