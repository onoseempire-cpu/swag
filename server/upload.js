import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import multer from 'multer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.join(__dirname, 'uploads');
export const PRODUCTS_UPLOAD_DIR = path.join(UPLOADS_DIR, 'products');
export const COLLECTIONS_UPLOAD_DIR = path.join(UPLOADS_DIR, 'collections');
export const PROOFS_UPLOAD_DIR = path.join(UPLOADS_DIR, 'proofs');
export const SEED_UPLOAD_DIR = path.join(UPLOADS_DIR, 'seed');

for (const dir of [
  UPLOADS_DIR,
  PRODUCTS_UPLOAD_DIR,
  COLLECTIONS_UPLOAD_DIR,
  PROOFS_UPLOAD_DIR,
  SEED_UPLOAD_DIR,
]) {
  fs.mkdirSync(dir, { recursive: true });
}

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const ALLOWED_PROOF_MIME = new Set([
  ...ALLOWED_IMAGE_MIME,
  'application/pdf',
]);

function makeStorage(targetDir) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, targetDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
      const safeExt = /^[.a-z0-9]+$/.test(ext) ? ext : '.jpg';
      cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`);
    },
  });
}

export const uploadMedia = multer({
  storage: makeStorage(PRODUCTS_UPLOAD_DIR),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIME.has(file.mimetype)) return cb(null, true);
    cb(new Error('Only JPG, PNG, WEBP, or AVIF images are allowed.'));
  },
});

export const uploadProof = multer({
  storage: makeStorage(PROOFS_UPLOAD_DIR),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_PROOF_MIME.has(file.mimetype)) return cb(null, true);
    cb(new Error('Only JPG, PNG, WEBP images or PDF files are allowed for payment proof.'));
  },
});
