const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_in_production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const COOKIE_NAME = 'eventhub_token';

function signAuthToken(organizationId) {
  return jwt.sign({ organizationId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function setAuthCookie(res, token) {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

function clearAuthCookie(res) {
  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd
  });
}

async function requireAuth(req, res, next) {
  try {
    let token = req.cookies?.[COOKIE_NAME];
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.slice(7);
    }

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const [rows] = await pool.query(
      `SELECT id, name, email, phone, logo_media_id, description, is_active, created_at
       FROM organizations WHERE id = ? LIMIT 1`,
      [decoded.organizationId]
    );

    if (!rows.length) {
      return res.status(401).json({ error: 'Organization account not found.' });
    }

    const org = rows[0];
    if (!org.is_active) {
      return res.status(403).json({ error: 'Organization account is deactivated.' });
    }

    req.organization = {
      ...org,
      logoUrl: org.logo_media_id ? `/api/media/${org.logo_media_id}` : null
    };
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }
}

module.exports = {
  signAuthToken,
  setAuthCookie,
  clearAuthCookie,
  requireAuth
};
