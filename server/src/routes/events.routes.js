const express = require('express');
const { pool } = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const {
  createDefaultLandingPageConfig,
  createDefaultFormSchema,
  slugify
} = require('../utils/defaults');
const { validateFormSchema } = require('../utils/validation');
const { escapeCsvCell } = require('../utils/csv');

const router = express.Router();
router.use(requireAuth);

function parseJsonField(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return val;
}

function formatDateTimeInput(val) {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatEventRow(row) {
  return {
    id: row.id,
    organizationId: row.organization_id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    category: row.category,
    eventDate: row.eventDate || row.event_date,
    startTime: row.start_time,
    endTime: row.end_time,
    mode: row.mode,
    venue: row.venue,
    organizerDetails: row.organizer_details,
    contactInfo: row.contact_info,
    bannerMediaId: row.banner_media_id,
    logoMediaId: row.logo_media_id,
    promoVideoUrl: row.promo_video_url || null,
    bannerUrl: row.banner_media_id ? `/api/media/${row.banner_media_id}` : null,
    logoUrl: row.logo_media_id ? `/api/media/${row.logo_media_id}` : null,
    status: row.status,
    maxRegistrations: row.max_registrations,
    registrationStart: formatDateTimeInput(row.registration_start),
    registrationEnd: formatDateTimeInput(row.registration_end),
    landingPageConfig: parseJsonField(row.landing_page_config, {}),
    formSchema: parseJsonField(row.form_schema, []),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function getOwnedEvent(eventId, organizationId) {
  const [rows] = await pool.query(
    `SELECT *, DATE_FORMAT(event_date, '%Y-%m-%d') AS eventDate
     FROM events
     WHERE id = ? AND organization_id = ?
     LIMIT 1`,
    [eventId, organizationId]
  );
  return rows[0] || null;
}

async function generateUniqueSlug(baseTitle, excludeEventId = null) {
  const base = slugify(baseTitle);
  let candidate = base;
  let counter = 1;

  while (true) {
    const query = excludeEventId
      ? 'SELECT id FROM events WHERE slug = ? AND id != ? LIMIT 1'
      : 'SELECT id FROM events WHERE slug = ? LIMIT 1';
    const params = excludeEventId ? [candidate, excludeEventId] : [candidate];
    const [existing] = await pool.query(query, params);
    if (!existing.length) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}

// GET /api/events - List org events
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT e.*, DATE_FORMAT(e.event_date, '%Y-%m-%d') AS eventDate,
              COALESCE(SUM(tc.registered_count), 0) AS registrationCount,
              COALESCE(SUM(tc.capacity), 0) AS totalCategoryCapacity
       FROM events e
       LEFT JOIN ticket_categories tc ON tc.event_id = e.id
       WHERE e.organization_id = ?
       GROUP BY e.id
       ORDER BY e.created_at DESC`,
      [req.organization.id]
    );
    return res.json({
      events: rows.map((r) => ({
        ...formatEventRow(r),
        registrationCount: Number(r.registrationCount),
        totalCategoryCapacity: Number(r.totalCategoryCapacity)
      }))
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/events - Create new event
router.post('/', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const {
      title,
      slug: requestedSlug,
      description,
      category,
      eventDate,
      startTime,
      endTime,
      mode,
      venue,
      organizerDetails,
      contactInfo,
      bannerMediaId,
      logoMediaId,
      promoVideoUrl
    } = req.body;

    if (!title || !description || !category || !eventDate || !startTime || !endTime || !venue || !contactInfo) {
      return res.status(400).json({ error: 'Please fill in all required event details.' });
    }

    const eventMode = mode === 'ONLINE' ? 'ONLINE' : 'OFFLINE';
    const uniqueSlug = await generateUniqueSlug(requestedSlug || title);
    const defaultLanding = createDefaultLandingPageConfig({
      title: title.trim(),
      description: description.trim(),
      category: category.trim(),
      startTime,
      mode: eventMode,
      venue: venue.trim(),
      organizerDetails: organizerDetails ? organizerDetails.trim() : req.organization.name,
      contactInfo: contactInfo.trim()
    });
    const defaultForm = createDefaultFormSchema();

    await conn.beginTransaction();
    const [result] = await conn.query(
      `INSERT INTO events (
         organization_id, title, slug, description, category, event_date,
         start_time, end_time, mode, venue, organizer_details, contact_info,
         banner_media_id, logo_media_id, promo_video_url, status, landing_page_config, form_schema
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DRAFT', ?, ?)`,
      [
        req.organization.id,
        title.trim(),
        uniqueSlug,
        description.trim(),
        category.trim(),
        eventDate,
        startTime,
        endTime,
        eventMode,
        venue.trim(),
        organizerDetails ? organizerDetails.trim() : req.organization.name,
        contactInfo.trim(),
        bannerMediaId || null,
        logoMediaId || null,
        promoVideoUrl ? promoVideoUrl.trim() : null,
        JSON.stringify(defaultLanding),
        JSON.stringify(defaultForm)
      ]
    );

    // Create a default General ticket category so the event is immediately configurable
    await conn.query(
      `INSERT INTO ticket_categories (event_id, name, description, capacity, sort_order)
       VALUES (?, 'General Pass', 'Standard free entry ticket', 100, 0)`,
      [result.insertId]
    );

    await conn.commit();

    const created = await getOwnedEvent(result.insertId, req.organization.id);
    return res.status(201).json({ event: formatEventRow(created) });
  } catch (err) {
    await conn.rollback();
    return next(err);
  } finally {
    conn.release();
  }
});

// GET /api/events/:id - Full event workspace data
router.get('/:id', async (req, res, next) => {
  try {
    const event = await getOwnedEvent(Number(req.params.id), req.organization.id);
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const [categories] = await pool.query(
      `SELECT id, name, description, capacity, registered_count AS registeredCount, sort_order AS sortOrder
       FROM ticket_categories
       WHERE event_id = ?
       ORDER BY sort_order ASC, id ASC`,
      [event.id]
    );

    return res.json({
      event: formatEventRow(event),
      ticketCategories: categories
    });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/events/:id - Update basic event details
router.put('/:id', async (req, res, next) => {
  try {
    const event = await getOwnedEvent(Number(req.params.id), req.organization.id);
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const {
      title,
      slug: requestedSlug,
      description,
      category,
      eventDate,
      startTime,
      endTime,
      mode,
      venue,
      organizerDetails,
      contactInfo,
      bannerMediaId,
      logoMediaId,
      promoVideoUrl
    } = req.body;

    if (!title || !description || !category || !eventDate || !startTime || !endTime || !venue || !contactInfo) {
      return res.status(400).json({ error: 'Please fill in all required event details.' });
    }

    const nextSlug = requestedSlug
      ? await generateUniqueSlug(requestedSlug, event.id)
      : event.slug;

    await pool.query(
      `UPDATE events
       SET title = ?, slug = ?, description = ?, category = ?, event_date = ?,
           start_time = ?, end_time = ?, mode = ?, venue = ?,
           organizer_details = ?, contact_info = ?, banner_media_id = ?, logo_media_id = ?, promo_video_url = ?
       WHERE id = ? AND organization_id = ?`,
      [
        title.trim(),
        nextSlug,
        description.trim(),
        category.trim(),
        eventDate,
        startTime,
        endTime,
        mode === 'ONLINE' ? 'ONLINE' : 'OFFLINE',
        venue.trim(),
        organizerDetails ? organizerDetails.trim() : null,
        contactInfo.trim(),
        bannerMediaId !== undefined ? bannerMediaId : event.banner_media_id,
        logoMediaId !== undefined ? logoMediaId : event.logo_media_id,
        promoVideoUrl !== undefined ? (promoVideoUrl ? promoVideoUrl.trim() : null) : event.promo_video_url,
        event.id,
        req.organization.id
      ]
    );

    const updated = await getOwnedEvent(event.id, req.organization.id);
    return res.json({ event: formatEventRow(updated) });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/events/:id/landing-page - Save Landing Page Builder configuration
router.put('/:id/landing-page', async (req, res, next) => {
  try {
    const event = await getOwnedEvent(Number(req.params.id), req.organization.id);
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const { landingPageConfig } = req.body;
    if (!landingPageConfig || typeof landingPageConfig !== 'object' || !Array.isArray(landingPageConfig.sections)) {
      return res.status(400).json({ error: 'Invalid landing page configuration.' });
    }

    await pool.query(
      'UPDATE events SET landing_page_config = ? WHERE id = ? AND organization_id = ?',
      [JSON.stringify(landingPageConfig), event.id, req.organization.id]
    );

    return res.json({ message: 'Landing page saved.', landingPageConfig });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/events/:id/form-schema - Save Dynamic Registration Form Builder schema
router.put('/:id/form-schema', async (req, res, next) => {
  try {
    const event = await getOwnedEvent(Number(req.params.id), req.organization.id);
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const { formSchema } = req.body;
    const errorMsg = validateFormSchema(formSchema);
    if (errorMsg) {
      return res.status(400).json({ error: errorMsg });
    }

    await pool.query(
      'UPDATE events SET form_schema = ? WHERE id = ? AND organization_id = ?',
      [JSON.stringify(formSchema), event.id, req.organization.id]
    );

    return res.json({ message: 'Registration form saved.', formSchema });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/events/:id/tickets - Sync ticket categories & registration limits/dates
router.put('/:id/tickets', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const event = await getOwnedEvent(Number(req.params.id), req.organization.id);
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const { categories, maxRegistrations, registrationStart, registrationEnd } = req.body;
    if (!Array.isArray(categories) || categories.length === 0) {
      return res.status(400).json({ error: 'At least one ticket category is required.' });
    }

    if (registrationStart && registrationEnd && new Date(registrationStart) >= new Date(registrationEnd)) {
      return res.status(400).json({ error: 'Registration end date must be after the start date.' });
    }

    const parsedMax =
      maxRegistrations !== '' && maxRegistrations !== null && maxRegistrations !== undefined
        ? Number(maxRegistrations)
        : null;
    if (parsedMax !== null && (!Number.isInteger(parsedMax) || parsedMax < 1)) {
      return res.status(400).json({ error: 'Maximum registration limit must be a positive whole number.' });
    }

    await conn.beginTransaction();

    const [existingRows] = await conn.query(
      'SELECT id, registered_count FROM ticket_categories WHERE event_id = ? FOR UPDATE',
      [event.id]
    );
    const existingMap = new Map(existingRows.map((r) => [r.id, r]));
    const incomingIds = new Set();

    let totalRegistered = 0;
    for (const r of existingRows) totalRegistered += r.registered_count;
    if (parsedMax !== null && parsedMax < totalRegistered) {
      await conn.rollback();
      return res.status(400).json({
        error: `Maximum registration limit (${parsedMax}) cannot be less than current registrations (${totalRegistered}).`
      });
    }

    for (let i = 0; i < categories.length; i += 1) {
      const cat = categories[i];
      const cap = Number(cat.capacity);
      if (!cat.name || !cat.name.trim() || !Number.isInteger(cap) || cap < 1) {
        await conn.rollback();
        return res.status(400).json({ error: 'Every ticket category needs a name and a capacity of at least 1.' });
      }

      if (cat.id && existingMap.has(Number(cat.id))) {
        const existing = existingMap.get(Number(cat.id));
        if (cap < existing.registered_count) {
          await conn.rollback();
          return res.status(400).json({
            error: `Capacity for "${cat.name}" (${cap}) cannot be less than existing registrations (${existing.registered_count}).`
          });
        }
        incomingIds.add(existing.id);
        await conn.query(
          `UPDATE ticket_categories
           SET name = ?, description = ?, capacity = ?, sort_order = ?
           WHERE id = ? AND event_id = ?`,
          [cat.name.trim(), cat.description ? cat.description.trim() : null, cap, i, existing.id, event.id]
        );
      } else {
        const [ins] = await conn.query(
          `INSERT INTO ticket_categories (event_id, name, description, capacity, sort_order)
           VALUES (?, ?, ?, ?, ?)`,
          [event.id, cat.name.trim(), cat.description ? cat.description.trim() : null, cap, i]
        );
        incomingIds.add(ins.insertId);
      }
    }

    // Delete removed categories only if they have 0 registrations
    for (const existing of existingRows) {
      if (!incomingIds.has(existing.id)) {
        if (existing.registered_count > 0) {
          await conn.rollback();
          return res.status(400).json({
            error: 'Cannot delete a ticket category that already has participant registrations.'
          });
        }
        await conn.query('DELETE FROM ticket_categories WHERE id = ? AND event_id = ?', [
          existing.id,
          event.id
        ]);
      }
    }

    await conn.query(
      `UPDATE events
       SET max_registrations = ?, registration_start = ?, registration_end = ?
       WHERE id = ? AND organization_id = ?`,
      [
        parsedMax,
        registrationStart ? new Date(registrationStart) : null,
        registrationEnd ? new Date(registrationEnd) : null,
        event.id,
        req.organization.id
      ]
    );

    await conn.commit();

    const [updatedCategories] = await pool.query(
      `SELECT id, name, description, capacity, registered_count AS registeredCount, sort_order AS sortOrder
       FROM ticket_categories WHERE event_id = ? ORDER BY sort_order ASC, id ASC`,
      [event.id]
    );
    const updatedEvent = await getOwnedEvent(event.id, req.organization.id);

    return res.json({
      message: 'Ticket settings saved.',
      event: formatEventRow(updatedEvent),
      ticketCategories: updatedCategories
    });
  } catch (err) {
    await conn.rollback();
    return next(err);
  } finally {
    conn.release();
  }
});

// PATCH /api/events/:id/status - Publish, unpublish (draft), close registrations, or cancel
router.patch('/:id/status', async (req, res, next) => {
  try {
    const event = await getOwnedEvent(Number(req.params.id), req.organization.id);
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const { status } = req.body;
    const allowed = new Set(['DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED']);
    if (!allowed.has(status)) {
      return res.status(400).json({ error: 'Invalid status value.' });
    }

    if (status === 'PUBLISHED') {
      const [cats] = await pool.query(
        'SELECT id FROM ticket_categories WHERE event_id = ? AND capacity > 0 LIMIT 1',
        [event.id]
      );
      if (!cats.length) {
        return res.status(400).json({ error: 'Add at least one ticket category before publishing.' });
      }
    }

    await pool.query(
      'UPDATE events SET status = ? WHERE id = ? AND organization_id = ?',
      [status, event.id, req.organization.id]
    );

    return res.json({ message: `Event status updated to ${status}.`, status });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/events/:id - Delete event
router.delete('/:id', async (req, res, next) => {
  try {
    const [result] = await pool.query(
      'DELETE FROM events WHERE id = ? AND organization_id = ?',
      [Number(req.params.id), req.organization.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Event not found.' });
    }
    return res.json({ message: 'Event deleted successfully.' });
  } catch (err) {
    return next(err);
  }
});

async function queryEventParticipants(eventId, { search, ticketCategoryId, dateFrom, dateTo }) {
  const conditions = ['r.event_id = ?'];
  const params = [eventId];

  if (search && search.trim()) {
    const like = `%${search.trim()}%`;
    conditions.push('(r.participant_name LIKE ? OR r.participant_email LIKE ? OR r.participant_phone LIKE ? OR r.registration_code LIKE ?)');
    params.push(like, like, like, like);
  }
  if (ticketCategoryId) {
    conditions.push('r.ticket_category_id = ?');
    params.push(Number(ticketCategoryId));
  }
  if (dateFrom) {
    conditions.push('DATE(r.created_at) >= ?');
    params.push(dateFrom);
  }
  if (dateTo) {
    conditions.push('DATE(r.created_at) <= ?');
    params.push(dateTo);
  }

  const [rows] = await pool.query(
    `SELECT r.id, r.registration_code AS registrationCode,
            r.ticket_category_id AS ticketCategoryId,
            tc.name AS ticketCategoryName,
            r.participant_name AS participantName,
            r.participant_email AS participantEmail,
            r.participant_phone AS participantPhone,
            r.responses,
            r.created_at AS createdAt
     FROM registrations r
     INNER JOIN ticket_categories tc ON r.ticket_category_id = tc.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY r.created_at DESC`,
    params
  );

  return rows.map((row) => ({
    ...row,
    responses: parseJsonField(row.responses, {})
  }));
}

// GET /api/events/:id/participants - Per-event stats + searchable/filterable participants
router.get('/:id/participants', async (req, res, next) => {
  try {
    const event = await getOwnedEvent(Number(req.params.id), req.organization.id);
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const [categories] = await pool.query(
      `SELECT id, name, capacity, registered_count AS registeredCount
       FROM ticket_categories WHERE event_id = ? ORDER BY sort_order ASC, id ASC`,
      [event.id]
    );

    const totalRegistrations = categories.reduce((acc, c) => acc + c.registeredCount, 0);
    const totalCategoryCapacity = categories.reduce((acc, c) => acc + c.capacity, 0);
    const effectiveMax = event.max_registrations
      ? Math.min(event.max_registrations, totalCategoryCapacity)
      : totalCategoryCapacity;

    const participants = await queryEventParticipants(event.id, req.query);

    // Daily registrations trend for bonus chart
    const [timelineRows] = await pool.query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS date, COUNT(*) AS count
       FROM registrations
       WHERE event_id = ?
       GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
       ORDER BY date ASC`,
      [event.id]
    );

    return res.json({
      stats: {
        totalRegistrations,
        totalCapacity: effectiveMax,
        seatsRemaining: Math.max(0, effectiveMax - totalRegistrations),
        categories: categories.map((c) => ({
          ...c,
          remaining: Math.max(0, c.capacity - c.registeredCount)
        })),
        timeline: timelineRows.map((t) => ({ date: t.date, count: Number(t.count) }))
      },
      participants
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/events/:id/participants/export - Export participants to CSV
router.get('/:id/participants/export', async (req, res, next) => {
  try {
    const event = await getOwnedEvent(Number(req.params.id), req.organization.id);
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const formSchema = parseJsonField(event.form_schema, []);
    const participants = await queryEventParticipants(event.id, req.query);

    const dynamicFields = formSchema.filter((f) => !['full_name', 'email', 'phone'].includes(f.id));
    const headers = [
      'Registration ID',
      'Ticket Category',
      'Participant Name',
      'Email',
      'Phone',
      'Registered At',
      ...dynamicFields.map((f) => f.label)
    ];

    const lines = [headers.map(escapeCsvCell).join(',')];
    for (const p of participants) {
      const row = [
        p.registrationCode,
        p.ticketCategoryName,
        p.participantName,
        p.participantEmail,
        p.participantPhone,
        new Date(p.createdAt).toISOString(),
        ...dynamicFields.map((f) => p.responses?.[f.id] ?? '')
      ];
      lines.push(row.map(escapeCsvCell).join(','));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${event.slug}-participants.csv"`);
    return res.send(lines.join('\r\n'));
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
