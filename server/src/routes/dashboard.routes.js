const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/dashboard - Organization summary stats, upcoming/past events, recent registrations
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const orgId = req.organization.id;

    const [[eventCounts]] = await pool.query(
      `SELECT
         COUNT(*) AS totalEvents,
         SUM(CASE WHEN status = 'PUBLISHED' THEN 1 ELSE 0 END) AS activeEvents
       FROM events
       WHERE organization_id = ?`,
      [orgId]
    );

    const [[regCounts]] = await pool.query(
      `SELECT COUNT(*) AS totalRegistrations
       FROM registrations r
       INNER JOIN events e ON r.event_id = e.id
       WHERE e.organization_id = ?`,
      [orgId]
    );

    const [events] = await pool.query(
      `SELECT
         e.id, e.title, e.slug, e.category, DATE_FORMAT(e.event_date, '%Y-%m-%d') AS eventDate,
         e.start_time AS startTime, e.end_time AS endTime, e.mode, e.venue, e.status,
         e.banner_media_id AS bannerMediaId, e.logo_media_id AS logoMediaId,
         e.max_registrations AS maxRegistrations, e.created_at AS createdAt,
         COALESCE(SUM(tc.registered_count), 0) AS registrationCount,
         COALESCE(SUM(tc.capacity), 0) AS totalCategoryCapacity
       FROM events e
       LEFT JOIN ticket_categories tc ON tc.event_id = e.id
       WHERE e.organization_id = ?
       GROUP BY e.id
       ORDER BY e.event_date ASC, e.created_at DESC`,
      [orgId]
    );

    const todayStr = new Date().toISOString().slice(0, 10);
    const mappedEvents = events.map((ev) => ({
      ...ev,
      registrationCount: Number(ev.registrationCount),
      totalCategoryCapacity: Number(ev.totalCategoryCapacity),
      bannerUrl: ev.bannerMediaId ? `/api/media/${ev.bannerMediaId}` : null,
      logoUrl: ev.logoMediaId ? `/api/media/${ev.logoMediaId}` : null
    }));

    const upcomingEvents = mappedEvents.filter((ev) => ev.eventDate >= todayStr && ev.status !== 'CANCELLED');
    const pastEvents = mappedEvents
      .filter((ev) => ev.eventDate < todayStr || ev.status === 'CANCELLED')
      .reverse();

    const [recentRegistrations] = await pool.query(
      `SELECT
         r.id, r.registration_code AS registrationCode,
         r.participant_name AS participantName,
         r.participant_email AS participantEmail,
         r.participant_phone AS participantPhone,
         r.created_at AS createdAt,
         e.id AS eventId, e.title AS eventTitle, e.slug AS eventSlug,
         tc.name AS ticketCategoryName
       FROM registrations r
       INNER JOIN events e ON r.event_id = e.id
       INNER JOIN ticket_categories tc ON r.ticket_category_id = tc.id
       WHERE e.organization_id = ?
       ORDER BY r.created_at DESC
       LIMIT 10`,
      [orgId]
    );

    return res.json({
      stats: {
        totalEvents: Number(eventCounts.totalEvents || 0),
        activeEvents: Number(eventCounts.activeEvents || 0),
        totalRegistrations: Number(regCounts.totalRegistrations || 0)
      },
      upcomingEvents,
      pastEvents,
      recentRegistrations
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
