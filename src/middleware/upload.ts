import multer from 'multer';
import { badRequest } from '../lib/app-error.js';

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_SIZE = 2 * 1024 * 1024; // 2 MB

// keeps the file in memory, then it is streamed to Cloudinary
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_SIZE, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
      cb(badRequest('Only JPG, PNG or WEBP images are allowed'));
      return;
    }
    cb(null, true);
  },
});
