# EventHub — Event Management & Registration Platform

A full-stack multi-tenant web application where organizations sign up, create events, build custom no-code landing pages and dynamic registration forms, manage ticket categories, publish public event links, collect free registrations, and export attendee data.

---

## Tech Stack & Design Decisions

- **Frontend:** HTML5, CSS3, Bootstrap 5 (`bootstrap`, `bootstrap-icons`), JavaScript, React JS (Vite + `react-router-dom`)
  - Bootstrap 5 gives clean responsive layouts across mobile, tablet, and desktop without writing large CSS stylesheets from scratch. React lets me share `LandingPageRenderer` and `DynamicFormRenderer` directly between the builder live preview and the public `/event/:slug` page so the preview always matches what visitors see.
- **Backend:** Node.js + Express.js
  - Keeps both frontend and backend in JavaScript, with clear route separation (`auth`, `dashboard`, `events`, `public`, `media`, `admin`) and server-side tenant checks (`organization_id` from the JWT cookie, never from `req.body`).
- **Database:** MySQL (`mysql2/promise`)
  - Chosen over NoSQL because organizations, events, ticket categories, and registrations have clear parent-child relationships and require ACID transactions (`FOR UPDATE` row locks) to stop overbooking when multiple visitors register at the same time. Flexible builder configs (`landing_page_config`, `form_schema`, `responses`) live in MySQL `JSON` columns, and uploaded files are stored as `MEDIUMBLOB` in `media_files` so the project runs self-contained with only MySQL.
- **Email:** Nodemailer
  - Configured via `.env` for Mailtrap Sandbox or Gmail SMTP (App Password), with an automatic Ethereal test inbox fallback when SMTP credentials are not filled in.

---

## Database Schema & ER Diagram

```mermaid
erDiagram
    organizations ||--o{ events : hosts
    media_files ||--o{ organizations : logo
    media_files ||--o{ events : banner_or_logo
    events ||--o{ ticket_categories : offers
    events ||--o{ registrations : receives
    ticket_categories ||--o{ registrations : assigned_to

    organizations {
        int id PK
        varchar name
        varchar email UK
        varchar phone
        varchar password_hash
        int logo_media_id FK
        text description
        boolean is_active
        timestamp created_at
    }

    media_files {
        int id PK
        int organization_id
        varchar original_name
        varchar mime_type
        int size_bytes
        mediumblob data
        timestamp created_at
    }

    events {
        int id PK
        int organization_id FK
        varchar title
        varchar slug UK
        text description
        varchar category
        date event_date
        varchar start_time
        varchar end_time
        enum mode
        varchar venue
        text organizer_details
        varchar contact_info
        int banner_media_id FK
        int logo_media_id FK
        varchar promo_video_url
        enum status
        int max_registrations
        datetime registration_start
        datetime registration_end
        json landing_page_config
        json form_schema
    }

    ticket_categories {
        int id PK
        int event_id FK
        varchar name
        varchar description
        int capacity
        int registered_count
        int sort_order
    }

    registrations {
        int id PK
        varchar registration_code UK
        int event_id FK
        int ticket_category_id FK
        varchar participant_name
        varchar participant_email
        varchar participant_phone
        json responses
        timestamp created_at
    }
```

---

## Local Setup Instructions

### Prerequisites
- **Node.js** v18+ (tested with v22)
- **MySQL Server** 8.0+ running locally

### 1. Configure Environment Variables
Copy `.env.example` to `.env` in the project root:
```bash
cp .env.example .env
```
Update `.env` with your MySQL password and a strong `JWT_SECRET`:
```env
PORT=5000
CLIENT_URL=http://localhost:5173
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=event_platform
JWT_SECRET=your_random_secret_key
```

#### Free Email Options (Optional)
- **Zero-config (Default):** Leave `SMTP_USER` / `SMTP_PASS` as placeholder or blank. The server automatically creates a free **Ethereal Email** test account and logs a preview URL in the server console (and returns it on the confirmation page in dev) for every registration email.
- **Mailtrap Sandbox (Free):** Create a free inbox at [mailtrap.io](https://mailtrap.io) and copy its SMTP host/port/username/password into `.env`.
- **Gmail SMTP (Free):** Set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER=your@gmail.com`, and `SMTP_PASS=<16-char Google App Password>`.

### 2. Install Dependencies & Initialize Database
```bash
# Backend
cd server
npm install
npm run init-db
npm run seed   # Optional: populates a sample org, TechFest 2027 event, and 3 registrations

# Frontend
cd ../client
npm install
```
*(Note: Starting the server also runs `initDatabase()` automatically, creating `event_platform` and all tables if they do not exist.)*

### 3. Run the Application
Open two terminals:
```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — React Frontend (http://localhost:5173)
cd client
npm run dev
```

### 4. Test Credentials (After running `npm run seed`)
- **Demo Organization Login (`/login`):**
  - Email: `techcouncil@demo.com`
  - Password: `Demo@1234`
  - Sample Public Event URL: `/event/techfest-2027`
- **Platform Admin Login (`/admin/login`):**
  - Email: `admin@eventhub.local` (or `ADMIN_EMAIL` in `.env`)
  - Password: `Admin@EventHub2026` (or `ADMIN_PASSWORD` in `.env`)

### 5. Run Automated Tests
```bash
cd server
npm test
```

---

## Features Implemented

- **Organization Auth & Isolation:** Sign-up with logo upload, login/logout, `bcryptjs` password hashing, `httpOnly` JWT cookie, and server-side ownership checks (`WHERE id = ? AND organization_id = ?`).
- **Organization Dashboard:** Total events, active published events, total registrations, upcoming/past event tabs, and recent registrations feed.
- **Event Creation & Media:** Event details, online/offline toggle, custom or auto-generated unique slug, banner/logo uploads stored in MySQL, and optional YouTube/Vimeo promotional video embed.
- **No-Code Landing Page Builder:** 3 templates (`Classic Banner`, `Modern Split`, `Minimal Editorial`), theme colors & font selector, hero/highlights/gallery editor, 7 section types (`About`, `Schedule`, `Speakers`, `Sponsors`, `Venue`, `FAQs`, `Contact`), drag-and-drop + up/down reordering, and live preview.
- **Dynamic Registration Form Builder:** Locked core fields (`Full Name`, `Email`, `Phone`) plus custom fields (`short_text`, `long_text`, `email`, `phone`, `number`, `dropdown`, `radio`, `checkbox`, `date`, `file`), min/max length & number range rules, custom options, and preview mode.
- **Ticket Categories & Capacity:** Multiple free ticket categories, per-category quantities, overall registration cap, registration start/end window, and automatic sold-out/expired enforcement.
- **Public Event Page & Registration:** No-login `/event/:slug` page, remaining seat counters, transactional registration preventing race-condition overbooking, server-side dynamic validation, unique `REG-XXXXXX` ID, confirmation email, and downloadable/printable QR code pass.
- **Event Management Dashboard:** Per-event stats, category progress bars, daily registrations chart, search (name/email/phone/code), category & date filters, full-details modal, and CSV export.
- **Platform Admin Panel:** Separate `/admin/login` dashboard for reviewing organizations and events, activating/deactivating organizations, and taking down or restoring events.

## Assumptions & Known Trade-offs

- `Full Name`, `Email`, and `Phone` remain locked in every registration form so confirmation emails and participant search/filtering work reliably for all events.
- File uploads (logos, banners, speaker photos, and participant document fields) are stored in MySQL `media_files` (`MEDIUMBLOB`) with a 5 MB per-file limit rather than an external object store (like S3 or Cloudinary), keeping local setup self-contained.
- If `SMTP_USER`/`SMTP_PASS` are left unconfigured in `.env`, confirmation emails route to Ethereal's sandbox inbox and return a preview URL for testing rather than failing registration.
- Admin login reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env` (falling back to the defaults in `.env.example` for local testing).
