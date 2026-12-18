import multer from 'multer';
import { HttpError } from './errors';

export const uploadPhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(new HttpError(400, 'La foto debe ser JPG, PNG o WebP'));
    } else cb(null, true);
  }
}).single('photo');
