const express = require('express');
const { pool } = require('../config/db');
const {
  signAdminToken,
  setAdminCookie,
  clearAdminCookie,
  requireAdmin
} = require('../middleware/auth');

const router = express.Router();

function getAdminCredentials() {
  return {
    email: (process.env.ADMIN_EMAIL || 'admin@eventhub.local').trim().toLowerCase(),
    password: process.env.ADMIN_PASSWORD || 'Admin@EventHub2026'
  };
}

// POST /api/admin/login
router.post('/login', (req, res) => {
  const { email, password } = req.body;
  const creds = getAdminCredentials();

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  if (email.trim().toLowerCase() !== creds.email || password !== creds.password) {
    return res.status(401).json({ error: 'Invalid platform admin credentials.' });
  }

  const token = signAdminToken(creds.email);
  setAdminCookie(res, token);
  return res.json({ admin: { email: creds.email } });
});

// POST /api/admin/logout
router.post('/logout', (req, res) => {
  clearAdminCookie(res);
  return res.json({ message: 'Admin logged out.' });
});

// GET /api/admin/me
router.get('/me', requireAdmin, (req, res) => {
  return res.json({ admin: req.admin });
});

// GET /api/admin/overview - Platform-wide stats, all organizations, and all events
router.get('/overview', requireAdmin, async (req, res, next) => {
  try {
    const [[orgStats]] = await pool.query(
      `SELECT COUNT(*) AS totalOrganizations,
              SUM(CASE WHEN is_active = TRUE THEN 1 ELSE 0 END) AS activeOrganizations
       FROM organizations`
    );
    const [[eventStats]] = await pool.query(
      `SELECT COUNT(*) AS totalEvents,
              SUM(CASE WHEN status = 'PUBLISHED' THEN 1 ELSE 0 END) AS publishedEvents
       FROM events`
    );
    const [[regStats]] = await pool.query('SELECT COUNT(*) AS totalRegistrations FROM registrations');

    const [organizations] = await pool.query(
      `SELECT o.id, o.name, o.email, o.phone, o.logo_media_id AS logoMediaId,
              o.description, o.is_active AS isActive, o.created_at AS createdAt,
              COUNT(DISTINCT e.id) AS eventCount,
              COUNT(DISTINCT r.id) AS registrationCount
       FROM organizations o
       LEFT JOIN events e ON e.organization_id = o.id
       LEFT JOIN registrations r ON r.event_id = e.id
       GROUP BY o.id
       ORDER BY o.created_at DESC`
    );

    const [events] = await pool.query(
      `SELECT e.id, e.title, e.slug, e.category, DATE_FORMAT(e.event_date, '%Y-%m-%d') AS eventDate,
              e.mode, e.status, e.created_at AS createdAt,
              o.id AS organizationId, o.name AS organizationName, o.is_active AS orgIsActive,
              COALESCE(SUM(tc.registered_count), 0) AS registrationCount,
              COALESCE(SUM(tc.capacity), 0) AS totalCapacity
       FROM events e
       INNER JOIN organizations o ON e.organization_id = o.id
       LEFT JOIN ticket_categories tc ON tc.event_id = e.id
       GROUP BY e.id
       ORDER BY e.created_at DESC`
    );

    return res.json({
      stats: {
        totalOrganizations: Number(orgStats.totalOrganizations || 0),
        activeOrganizations: Number(orgStats.activeOrganizations || 0),
        totalEvents: Number(eventStats.totalEvents || 0),
        publishedEvents: Number(eventStats.publishedEvents || 0),
        totalRegistrations: Number(regStats.totalRegistrations || 0)
      },
      organizations: organizations.map((o) => ({
        ...o,
        isActive: Boolean(o.isActive),
        eventCount: Number(o.eventCount),
        registrationCount: Number(o.registrationCount),
        logoUrl: o.logoMediaId ? `/api/media/${o.logoMediaId}` : null
      })),
      events: events.map((ev) => ({
        ...ev,
        orgIsActive: Boolean(ev.orgIsActive),
        registrationCount: Number(ev.registrationCount),
        totalCapacity: Number(ev.totalCapacity)
      }))
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/admin/organizations/:id/status - Activate or deactivate organization
router.patch('/organizations/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const orgId = Number(req.params.id);
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ error: 'isActive boolean is required.' });
    }

    const [result] = await pool.query(
      'UPDATE organizations SET is_active = ? WHERE id = ?',
      [isActive, orgId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Organization not found.' });
    }
    return res.json({ message: `Organization ${isActive ? 'activated' : 'deactivated'}.`, isActive });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/admin/events/:id/takedown - Take down inappropriate event (sets CANCELLED) or restore to DRAFT
router.patch('/events/:id/takedown', requireAdmin, async (req, res, next) => {
  try {
    const eventId = Number(req.params.id);
    const action = req.body?.action === 'RESTORE' ? 'RESTORE' : 'TAKEDOWN';
    const nextStatus = action === 'RESTORE' ? 'DRAFT' : 'CANCELLED';

    const [result] = await pool.query('UPDATE events SET status = ? WHERE id = ?', [nextStatus, eventId]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Event not found.' });
    }
    return res.json({
      message: action === 'RESTORE' ? 'Event restored to DRAFT.' : 'Event has been taken down.',
      status: nextStatus
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
