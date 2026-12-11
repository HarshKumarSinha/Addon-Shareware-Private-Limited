const bcrypt = require('bcryptjs');
const { initDatabase, pool } = require('../config/db');
const { createDefaultLandingPageConfig } = require('../utils/defaults');

async function seed() {
  await initDatabase();

  const demoEmail = 'techcouncil@demo.com';
  const [existingOrgs] = await pool.query('SELECT id FROM organizations WHERE email = ? LIMIT 1', [demoEmail]);
  let orgId;

  if (existingOrgs.length > 0) {
    orgId = existingOrgs[0].id;
    console.log('Demo organization already exists (id=' + orgId + ').');
  } else {
    const hash = await bcrypt.hash('Demo@1234', 10);
    const [orgRes] = await pool.query(
      `INSERT INTO organizations (name, email, phone, password_hash, description)
       VALUES (?, ?, ?, ?, ?)`,
      [
        'TechCouncil University',
        demoEmail,
        '+91 9876543210',
        hash,
        'Student-led technology community hosting hackathons, workshops, and annual tech fests.'
      ]
    );
    orgId = orgRes.insertId;
    console.log('Created demo organization:', demoEmail);
  }

  const demoSlug = 'techfest-2027';
  const [existingEvents] = await pool.query('SELECT id FROM events WHERE slug = ? LIMIT 1', [demoSlug]);
  if (existingEvents.length > 0) {
    console.log('Demo event "techfest-2027" already exists.');
    await pool.end();
    return;
  }

  const landingConfig = createDefaultLandingPageConfig({
    title: 'TechFest 2027 — Annual Innovation Summit',
    description: 'Two days of hands-on coding workshops, startup demos, and keynote talks.',
    category: 'Tech & Hackathon',
    startTime: '09:30',
    mode: 'OFFLINE',
    venue: 'Main Innovation Auditorium, Block B',
    organizerDetails: 'TechCouncil Core Team',
    contactInfo: 'events@techcouncil.demo / +91 9876543210'
  });

  const formSchema = [
    { id: 'full_name', label: 'Full Name', type: 'short_text', required: true, locked: true, placeholder: 'Enter your full name', options: [] },
    { id: 'email', label: 'Email Address', type: 'email', required: true, locked: true, placeholder: 'you@example.com', options: [] },
    { id: 'phone', label: 'Phone Number', type: 'phone', required: true, locked: true, placeholder: '+91 9876543210', options: [] },
    { id: 'college', label: 'College / Company', type: 'short_text', required: true, locked: false, minLength: '2', maxLength: '100', placeholder: 'Your institution', options: [] },
    { id: 'track', label: 'Preferred Track', type: 'dropdown', required: true, locked: false, options: ['Web & Cloud', 'AI & Data Science', 'Product Design'] },
    { id: 'experience', label: 'Experience Level', type: 'radio', required: true, locked: false, options: ['Beginner', 'Intermediate', 'Advanced'] },
    { id: 'interests', label: 'Sessions Interested In', type: 'checkbox', required: false, locked: false, options: ['Keynote', 'Hackathon', 'Networking'] },
    { id: 'age', label: 'Age', type: 'number', required: false, locked: false, min: '16', max: '99', placeholder: '21', options: [] }
  ];

  const [evRes] = await pool.query(
    `INSERT INTO events (
       organization_id, title, slug, description, category, event_date,
       start_time, end_time, mode, venue, organizer_details, contact_info,
       promo_video_url, status, max_registrations, landing_page_config, form_schema
     ) VALUES (?, ?, ?, ?, ?, '2027-02-20', '09:30', '17:30', 'OFFLINE', ?, ?, ?, ?, 'PUBLISHED', 200, ?, ?)`,
    [
      orgId,
      'TechFest 2027 — Annual Innovation Summit',
      demoSlug,
      'Join 200+ developers, designers, and founders for keynotes, workshops, and live project showcases.',
      'Tech & Hackathon',
      'Main Innovation Auditorium, Block B',
      'TechCouncil Core Team',
      'events@techcouncil.demo / +91 9876543210',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      JSON.stringify(landingConfig),
      JSON.stringify(formSchema)
    ]
  );
  const eventId = evRes.insertId;

  const [catGen] = await pool.query(
    `INSERT INTO ticket_categories (event_id, name, description, capacity, registered_count, sort_order)
     VALUES (?, 'General Pass', 'Full day access to talks & booths', 100, 1, 0)`,
    [eventId]
  );
  const [catStu] = await pool.query(
    `INSERT INTO ticket_categories (event_id, name, description, capacity, registered_count, sort_order)
     VALUES (?, 'Student Pass', 'Dedicated pass for college students', 80, 1, 1)`,
    [eventId]
  );
  const [catVip] = await pool.query(
    `INSERT INTO ticket_categories (event_id, name, description, capacity, registered_count, sort_order)
     VALUES (?, 'VIP Speaker Lounge', 'Front-row seating & networking lunch', 20, 1, 2)`,
    [eventId]
  );

  const sampleRegistrations = [
    {
      code: 'REG-DEMO01',
      catId: catStu.insertId,
      name: 'Aarav Sharma',
      email: 'aarav.sharma@example.com',
      phone: '+91 9811122233',
      responses: {
        full_name: 'Aarav Sharma',
        email: 'aarav.sharma@example.com',
        phone: '+91 9811122233',
        college: 'NIT Delhi',
        track: 'Web & Cloud',
        experience: 'Intermediate',
        interests: ['Keynote', 'Hackathon'],
        age: 20
      }
    },
    {
      code: 'REG-DEMO02',
      catId: catGen.insertId,
      name: 'Priya Nair',
      email: 'priya.nair@example.com',
      phone: '+91 9822233344',
      responses: {
        full_name: 'Priya Nair',
        email: 'priya.nair@example.com',
        phone: '+91 9822233344',
        college: 'Addon Shareware Tech',
        track: 'AI & Data Science',
        experience: 'Advanced',
        interests: ['Keynote', 'Networking'],
        age: 24
      }
    },
    {
      code: 'REG-DEMO03',
      catId: catVip.insertId,
      name: 'Rohan Verma',
      email: 'rohan.verma@example.com',
      phone: '+91 9833344455',
      responses: {
        full_name: 'Rohan Verma',
        email: 'rohan.verma@example.com',
        phone: '+91 9833344455',
        college: 'DesignLabs Studio',
        track: 'Product Design',
        experience: 'Intermediate',
        interests: ['Networking'],
        age: 27
      }
    }
  ];

  for (const r of sampleRegistrations) {
    await pool.query(
      `INSERT INTO registrations (
         registration_code, event_id, ticket_category_id,
         participant_name, participant_email, participant_phone, responses
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [r.code, eventId, r.catId, r.name, r.email, r.phone, JSON.stringify(r.responses)]
    );
  }

  console.log('Seeded event "/event/techfest-2027" with 3 ticket categories and 3 registrations.');
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
