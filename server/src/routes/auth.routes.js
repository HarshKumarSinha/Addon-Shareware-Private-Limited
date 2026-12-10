const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { upload, saveMediaFile } = require('../middleware/upload');
const {
  signAuthToken,
  setAuthCookie,
  clearAuthCookie,
  requireAuth
} = require('../middleware/auth');
const { isValidEmail, isValidPhone } = require('../utils/validation');

const router = express.Router();

function formatOrg(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    description: row.description,
    logoUrl: row.logo_media_id ? `/api/media/${row.logo_media_id}` : null,
    createdAt: row.created_at
  };
}

// POST /api/auth/signup
router.post('/signup', upload.single('logo'), async (req, res, next) => {
  try {
    const { name, email, phone, password, description } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Organization name is required.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ error: 'A valid phone number is required.' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const [existing] = await pool.query(
      'SELECT id FROM organizations WHERE email = ? LIMIT 1',
      [normalizedEmail]
    );
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An organization with this email already exists.' });
    }

    let logoMediaId = null;
    if (req.file) {
      const saved = await saveMediaFile(req.file);
      logoMediaId = saved.id;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      `INSERT INTO organizations (name, email, phone, password_hash, logo_media_id, description)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        name.trim(),
        normalizedEmail,
        phone.trim(),
        passwordHash,
        logoMediaId,
        description ? description.trim() : null
      ]
    );

    if (logoMediaId) {
      await pool.query('UPDATE media_files SET organization_id = ? WHERE id = ?', [
        result.insertId,
        logoMediaId
      ]);
    }

    const [rows] = await pool.query(
      'SELECT id, name, email, phone, logo_media_id, description, created_at FROM organizations WHERE id = ?',
      [result.insertId]
    );

    const token = signAuthToken(result.insertId);
    setAuthCookie(res, token);

    return res.status(201).json({
      message: 'Organization registered successfully.',
      organization: formatOrg(rows[0])
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const [rows] = await pool.query(
      `SELECT id, name, email, phone, password_hash, logo_media_id, description, is_active, created_at
       FROM organizations WHERE email = ? LIMIT 1`,
      [email.trim().toLowerCase()]
    );

    if (!rows.length) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const org = rows[0];
    if (!org.is_active) {
      return res.status(403).json({ error: 'This organization account has been deactivated.' });
    }

    const match = await bcrypt.compare(password, org.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signAuthToken(org.id);
    setAuthCookie(res, token);

    return res.json({
      message: 'Logged in successfully.',
      organization: formatOrg(org)
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  return res.json({ message: 'Logged out successfully.' });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  return res.json({ organization: req.organization });
});

module.exports = router;
