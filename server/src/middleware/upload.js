const multer = require('multer');
const { pool } = require('../config/db');

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml'
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024 // 5 MB max per image
  },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (JPG, PNG, WEBP, GIF, SVG) are allowed.'));
    }
  }
});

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
  saveMediaFile
};
