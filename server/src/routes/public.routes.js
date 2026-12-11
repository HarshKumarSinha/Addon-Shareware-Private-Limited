const express = require('express');
const crypto = require('crypto');
const { pool } = require('../config/db');
const { participantUpload, saveMediaFile } = require('../middleware/upload');
const { validateDynamicResponses } = require('../utils/validation');
const { sendRegistrationConfirmation } = require('../utils/email');

const router = express.Router();

function parseJson(val, fallback) {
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

function evaluateRegistrationWindow(event, categories) {
  const now = new Date();
  const totalRegistered = categories.reduce((sum, c) => sum + c.registered_count, 0);
  const totalCategoryCapacity = categories.reduce((sum, c) => sum + c.capacity, 0);
  const effectiveMax = event.max_registrations
    ? Math.min(event.max_registrations, totalCategoryCapacity)
    : totalCategoryCapacity;
  const overallRemaining = Math.max(0, effectiveMax - totalRegistered);

  let registrationOpen = true;
  let closedReason = null;

  if (event.status === 'CANCELLED') {
    registrationOpen = false;
    closedReason = 'This event has been cancelled by the organizer.';
  } else if (event.status === 'CLOSED') {
    registrationOpen = false;
    closedReason = 'Registrations for this event have been closed.';
  } else if (event.registration_start && now < new Date(event.registration_start)) {
    registrationOpen = false;
    closedReason = `Registrations open on ${new Date(event.registration_start).toLocaleString()}.`;
  } else if (event.registration_end && now > new Date(event.registration_end)) {
    registrationOpen = false;
    closedReason = 'The registration deadline has passed.';
  } else if (overallRemaining <= 0) {
    registrationOpen = false;
    closedReason = 'All seats for this event are sold out.';
  }

  return { registrationOpen, closedReason, overallRemaining, totalRegistered, effectiveMax };
}

// GET /api/public/events/:slug - Public landing page data (no auth required)
router.get('/events/:slug', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT e.*, DATE_FORMAT(e.event_date, '%Y-%m-%d') AS eventDate,
              o.name AS organizationName, o.logo_media_id AS orgLogoMediaId, o.description AS organizationDescription
       FROM events e
       INNER JOIN organizations o ON e.organization_id = o.id
       WHERE e.slug = ? AND e.status != 'DRAFT' AND o.is_active = TRUE
       LIMIT 1`,
      [req.params.slug]
    );

    if (!rows.length) {
      return res.status(404).json({ error: 'Event not found or not published yet.' });
    }

    const row = rows[0];
    const [categories] = await pool.query(
      `SELECT id, name, description, capacity, registered_count
       FROM ticket_categories
       WHERE event_id = ?
       ORDER BY sort_order ASC, id ASC`,
      [row.id]
    );

    const availability = evaluateRegistrationWindow(row, categories);

    return res.json({
      event: {
        id: row.id,
        title: row.title,
        slug: row.slug,
        description: row.description,
        category: row.category,
        eventDate: row.eventDate,
        startTime: row.start_time,
        endTime: row.end_time,
        mode: row.mode,
        venue: row.venue,
        organizerDetails: row.organizer_details,
        contactInfo: row.contact_info,
        status: row.status,
        bannerUrl: row.banner_media_id ? `/api/media/${row.banner_media_id}` : null,
        logoUrl: row.logo_media_id ? `/api/media/${row.logo_media_id}` : null,
        promoVideoUrl: row.promo_video_url || null,
        registrationStart: row.registration_start,
        registrationEnd: row.registration_end,
        landingPageConfig: parseJson(row.landing_page_config, {}),
        formSchema: parseJson(row.form_schema, []),
        organization: {
          name: row.organizationName,
          description: row.organizationDescription,
          logoUrl: row.orgLogoMediaId ? `/api/media/${row.orgLogoMediaId}` : null
        }
      },
      ticketCategories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        capacity: c.capacity,
        remaining: Math.max(0, Math.min(c.capacity - c.registered_count, availability.overallRemaining))
      })),
      availability
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/public/events/:slug/upload - Upload participant document/image for dynamic 'file' fields
router.post('/events/:slug/upload', participantUpload.single('file'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT e.id, e.organization_id
       FROM events e
       INNER JOIN organizations o ON e.organization_id = o.id
       WHERE e.slug = ? AND e.status = 'PUBLISHED' AND o.is_active = TRUE
       LIMIT 1`,
      [req.params.slug]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'Event is not accepting uploads.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Please select a file to upload.' });
    }

    const saved = await saveMediaFile(req.file, rows[0].organization_id);
    return res.status(201).json({
      id: saved.id,
      url: saved.url,
      originalName: req.file.originalname
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/public/events/:slug/register - Atomic transactional participant registration
router.post('/events/:slug/register', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const { ticketCategoryId, responses } = req.body;
    if (!ticketCategoryId) {
      return res.status(400).json({ error: 'Please select a ticket category.' });
    }

    await conn.beginTransaction();

    const [eventRows] = await conn.query(
      `SELECT e.*, DATE_FORMAT(e.event_date, '%Y-%m-%d') AS eventDate, o.name AS organizationName, o.is_active
       FROM events e
       INNER JOIN organizations o ON e.organization_id = o.id
       WHERE e.slug = ?
       FOR UPDATE`,
      [req.params.slug]
    );

    if (!eventRows.length || eventRows[0].status === 'DRAFT' || !eventRows[0].is_active) {
      await conn.rollback();
      return res.status(404).json({ error: 'Event is not available for registration.' });
    }

    const event = eventRows[0];
    const [allCategories] = await conn.query(
      'SELECT id, name, capacity, registered_count FROM ticket_categories WHERE event_id = ? FOR UPDATE',
      [event.id]
    );

    const availability = evaluateRegistrationWindow(event, allCategories);
    if (!availability.registrationOpen) {
      await conn.rollback();
      return res.status(400).json({ error: availability.closedReason || 'Registration is closed.' });
    }
    if (event.status !== 'PUBLISHED') {
      await conn.rollback();
      return res.status(400).json({ error: 'Event is not open for registration.' });
    }

    const chosenCategory = allCategories.find((c) => c.id === Number(ticketCategoryId));
    if (!chosenCategory) {
      await conn.rollback();
      return res.status(400).json({ error: 'Selected ticket category does not exist.' });
    }
    if (chosenCategory.registered_count >= chosenCategory.capacity) {
      await conn.rollback();
      return res.status(400).json({ error: `Sorry, "${chosenCategory.name}" tickets are sold out.` });
    }

    const formSchema = parseJson(event.form_schema, []);
    const validation = validateDynamicResponses(formSchema, responses);
    if (!validation.isValid) {
      await conn.rollback();
      return res.status(400).json({
        error: 'Please fix the highlighted form errors.',
        fieldErrors: validation.errors
      });
    }

    const cleaned = validation.cleaned;
    const nameField = formSchema.find((f) => f.id === 'full_name') || formSchema.find((f) => f.type === 'short_text');
    const emailField = formSchema.find((f) => f.id === 'email') || formSchema.find((f) => f.type === 'email');
    const phoneField = formSchema.find((f) => f.id === 'phone') || formSchema.find((f) => f.type === 'phone');

    const participantName = String((nameField && cleaned[nameField.id]) || 'Participant').trim();
    const participantEmail = String((emailField && cleaned[emailField.id]) || '').trim();
    const participantPhone = String((phoneField && cleaned[phoneField.id]) || '').trim();

    const registrationCode = `REG-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    await conn.query(
      'UPDATE ticket_categories SET registered_count = registered_count + 1 WHERE id = ?',
      [chosenCategory.id]
    );

    await conn.query(
      `INSERT INTO registrations (
         registration_code, event_id, ticket_category_id,
         participant_name, participant_email, participant_phone, responses
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        registrationCode,
        event.id,
        chosenCategory.id,
        participantName,
        participantEmail,
        participantPhone,
        JSON.stringify(cleaned)
      ]
    );

    await conn.commit();

    let emailResult = { sent: false, previewUrl: null };
    if (participantEmail) {
      emailResult = await sendRegistrationConfirmation({
        to: participantEmail,
        participantName,
        eventTitle: event.title,
        eventDate: event.eventDate,
        startTime: event.start_time,
        endTime: event.end_time,
        venue: event.venue,
        mode: event.mode,
        ticketCategoryName: chosenCategory.name,
        registrationCode,
        organizationName: event.organizationName
      });
    }

    return res.status(201).json({
      message: 'Registration completed successfully!',
      registration: {
        registrationCode,
        participantName,
        participantEmail,
        participantPhone,
        ticketCategoryName: chosenCategory.name,
        eventTitle: event.title,
        eventSlug: event.slug,
        eventDate: event.eventDate,
        startTime: event.start_time,
        endTime: event.end_time,
        venue: event.venue,
        mode: event.mode,
        organizationName: event.organizationName,
        emailSent: emailResult.sent,
        emailPreviewUrl: emailResult.previewUrl || null
      }
    });
  } catch (err) {
    await conn.rollback();
    return next(err);
  } finally {
    conn.release();
  }
});

// GET /api/public/registrations/:code - Fetch confirmation ticket pass
router.get('/registrations/:code', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.registration_code AS registrationCode, r.participant_name AS participantName,
              r.participant_email AS participantEmail, r.participant_phone AS participantPhone,
              r.created_at AS createdAt, tc.name AS ticketCategoryName,
              e.title AS eventTitle, e.slug AS eventSlug, DATE_FORMAT(e.event_date, '%Y-%m-%d') AS eventDate,
              e.start_time AS startTime, e.end_time AS endTime, e.venue, e.mode,
              o.name AS organizationName
       FROM registrations r
       INNER JOIN ticket_categories tc ON r.ticket_category_id = tc.id
       INNER JOIN events e ON r.event_id = e.id
       INNER JOIN organizations o ON e.organization_id = o.id
       WHERE r.registration_code = ?
       LIMIT 1`,
      [req.params.code]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'Registration ticket not found.' });
    }
    return res.json({ registration: rows[0] });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
