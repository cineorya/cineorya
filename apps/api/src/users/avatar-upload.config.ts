import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { extname, join } from 'path';
import { diskStorage } from 'multer';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const AVATAR_UPLOAD_DIR = join(__dirname, '..', '..', 'uploads', 'avatars');

// Matches main.ts's `useStaticAssets(..., { prefix: '/uploads/' })` plus
// this module's own `avatars` subdirectory — the public path a served
// avatar file is reachable at, and how we recognize "one of our own
// uploads" later when deciding whether to clean up an old file.
export const AVATAR_URL_PREFIX = '/uploads/avatars/';

/**
 * Multer config for POST /users/me/avatar. The uploaded file is written to
 * a flat local `uploads/avatars/` directory under a server-generated
 * filename (never the client's own filename — avoids path traversal and
 * collisions) and served back statically from main.ts's useStaticAssets.
 */
export const avatarUploadOptions: MulterOptions = {
  storage: diskStorage({
    destination: AVATAR_UPLOAD_DIR,
    filename: (_req, file, callback) => {
      callback(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`);
    },
  }),
  limits: { fileSize: MAX_AVATAR_SIZE_BYTES },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      callback(
        new BadRequestException(
          'Avatar must be a JPEG, PNG, WebP or GIF image',
        ),
        false,
      );
      return;
    }
    callback(null, true);
  },
};
