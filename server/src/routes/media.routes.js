const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { upload, saveMediaFile } = require('../middleware/upload');

const router = express.Router();

// POST /api/media/upload - Protected upload for banners, logos, speaker/sponsor images
router.post('/upload', requireAuth, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select an image file to upload.' });
    }
    const saved = await saveMediaFile(req.file, req.organization.id);
    return res.status(201).json({
      id: saved.id,
      url: saved.url,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/media/:id - Publicly serves image bytes stored in MySQL
router.get('/:id', async (req, res, next) => {
  try {
    const mediaId = Number(req.params.id);
    if (!Number.isInteger(mediaId) || mediaId <= 0) {
      return res.status(400).json({ error: 'Invalid media ID.' });
    }

    const [rows] = await pool.query(
      'SELECT mime_type, data FROM media_files WHERE id = ? LIMIT 1',
      [mediaId]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'Media file not found.' });
    }

    res.setHeader('Content-Type', rows[0].mime_type);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(rows[0].data);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
