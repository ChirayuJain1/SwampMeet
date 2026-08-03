'use strict';

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { randomUUID } = require('crypto');

const UPLOADS_DIR = path.join(__dirname, '../../uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const extensionByMimeType = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const extension = extensionByMimeType[file.mimetype] || '';
    cb(null, `${randomUUID()}${extension}`);
  },
});

const fileFilter = (_req, file, cb) => {
  if (extensionByMimeType[file.mimetype]) {
    return cb(null, true);
  }
  const error = new Error('Only JPEG, PNG, GIF, and WebP images are allowed');
  error.status = 400;
  return cb(error);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { files: 1, fileSize: 5 * 1024 * 1024 },
});

module.exports = upload;
