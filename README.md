# EventHub — Event Management & Registration Platform

A full-stack multi-tenant web application where organizations sign up, create events, build custom no-code landing pages and dynamic registration forms, manage ticket categories, publish public event links, collect free registrations, and export attendee data.

---

## Tech Stack & Why We Chose It

- **Frontend:** HTML5, CSS3, **Bootstrap 5** (`bootstrap` + `bootstrap-icons`), JavaScript (ES6+), **React JS** (Vite + `react-router-dom`)
  - *Why:* Bootstrap 5 provides responsive grid layouts, forms, modals, and consistent UI components across mobile, tablet, and desktop. React JS allows reusable rendering components (`LandingPageRenderer`, `DynamicFormRenderer`) shared between the no-code builder preview and the public event pages.
- **Backend:** **Node.js + Express.js**
  - *Why:* Keeps the entire codebase in JavaScript, provides clean REST API endpoints, enforces server-side tenant isolation (`organization_id` checks on every route), handles `multer` memory file uploads, and sends emails with `nodemailer`.
- **Database:** **MySQL** (`mysql2/promise`)
  - *Why:* The platform has strict relational ownership (`organizations -> events -> ticket_categories -> registrations`) and requires **ACID transactions** (`FOR UPDATE` row locking) to prevent seat overbooking during concurrent registrations. MySQL `JSON` columns store the flexible landing page sections and dynamic form schemas, while `MEDIUMBLOB` in `media_files` stores uploaded logos, banners, and speaker/sponsor images directly in the SQL database without external storage dependencies.
- **Email:** **Nodemailer**
  - Supports **Mailtrap Sandbox** or **Gmail SMTP (App Password)** via `.env`, with an automatic **Ethereal Email** test inbox fallback when SMTP credentials are not configured.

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
DB_HOST=localhost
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

## Features Completed

- **Module 1 (Organization Auth):** Sign up (with logo stored in MySQL), login, logout, `bcryptjs` password hashing, `httpOnly` JWT cookie, and strict server-side tenant isolation (`WHERE id = ? AND organization_id = ?`).
- **Module 2 (Organization Dashboard):** Total events, active events, total registrations, upcoming/past event tabs, recent registrations feed, and Create Event action.
- **Module 3 (Event Creation):** Full event metadata, online/offline mode, custom/auto-generated unique slug, banner & logo uploads stored in MySQL, plus **Bonus promotional video link** (YouTube/Vimeo embed).
- **Module 4 (Landing Page Builder):** **3 selectable layout templates** (`Classic Banner`, `Modern Split`, `Minimal Editorial`), custom colors & font selector, editable hero/highlights/gallery, all 7 section types (`About`, `Schedule`, `Speakers`, `Sponsors`, `Venue`, `FAQs`, `Contact`), add/remove/hide/reorder (**Bonus drag-and-drop** + up/down buttons), and live preview.
- **Module 5 (Dynamic Form Builder):** Locked core fields (`Full Name`, `Email`, `Phone`) + custom fields supporting all 9 core types plus **Bonus `file` upload** (image/PDF stored in MySQL), **Bonus custom validation rules** (`minLength`/`maxLength`, `min`/`max`), required toggles, custom options, and live form preview.
- **Module 6 (Ticket Categories & Capacity):** Multiple free ticket categories, per-category quantities, overall max registration cap, registration start/end date window, and automatic sold-out/expired lockouts.
- **Module 7 & 8 (Publishing & Participant Registration):** Unique readable `/event/:slug` public pages, publish/unpublish/close/cancel controls, atomic MySQL transaction preventing overbooking, server-side validation against `form_schema`, unique `REG-XXXXXX` ID, email confirmation, and **Bonus QR Code downloadable/printable ticket**.
- **Module 9 (Event Management Dashboard):** Per-event stats, category progress bars, **Bonus registrations-over-time bar chart**, search by name/email/phone/code, filter by category & date, full-detail modal (including uploaded file links), and **CSV export**.
- **Module 10 (Platform Admin Panel — Bonus):** Separate `/admin/login` portal to view all organizations, all events, and total platform registrations, activate/deactivate organizations, and take down/restore events.

## Assumptions

- `Full Name`, `Email`, and `Phone` remain locked in the registration form so every participant receives confirmation emails and is searchable on the management dashboard.
- Uploaded images and participant documents are capped at **5 MB** per file (`MEDIUMBLOB` supports up to 16 MB in MySQL).
- Admin credentials are read from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` (falling back to the documented defaults in `.env.example` for local testing).
