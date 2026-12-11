const multer = require('multer');
const { pool } = require('../config/db');

const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml'
]);

const PARTICIPANT_MIME_TYPES = new Set([
  ...IMAGE_MIME_TYPES,
  'application/pdf'
]);

function createUploader(allowedTypes, errorMessage) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      if (allowedTypes.has(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error(errorMessage));
      }
    }
  });
}

const upload = createUploader(
  IMAGE_MIME_TYPES,
  'Only image files (JPG, PNG, WEBP, GIF, SVG) are allowed.'
);

const participantUpload = createUploader(
  PARTICIPANT_MIME_TYPES,
  'Only image files or PDF documents (max 5 MB) are allowed.'
);

/**
 * Persists an uploaded image buffer inside the MySQL media_files table.
 */
async function saveMediaFile(file, organizationId = null) {
  if (!file) return null;
  const [result] = await pool.query(
    `INSERT INTO media_files (organization_id, original_name, mime_type, size_bytes, data)
     VALUES (?, ?, ?, ?, ?)`,
    [organizationId, file.originalname, file.mimetype, file.size, file.buffer]
  );
  return {
    id: result.insertId,
    url: `/api/media/${result.insertId}`
  };
}

module.exports = {
  upload,
  participantUpload,
  saveMediaFile
};
