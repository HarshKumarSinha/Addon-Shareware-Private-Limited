const fs = require('fs');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');

const rootEnvPath = path.resolve(__dirname, '../../.env');
const serverEnvPath = path.resolve(__dirname, '../.env');
require('dotenv').config({ path: rootEnvPath });
require('dotenv').config({ path: serverEnvPath });

const { initDatabase } = require('./config/db');
const authRoutes = require('./routes/auth.routes');
const mediaRoutes = require('./routes/media.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const eventsRoutes = require('./routes/events.routes');
const publicRoutes = require('./routes/public.routes');
const adminRoutes = require('./routes/admin.routes');

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/admin', adminRoutes);

// Central error handler (including Multer file size/type errors)
app.use((err, req, res, next) => {
  console.error('[Server Error]', err);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Uploaded file must be 5 MB or smaller.' });
  }
  return res.status(err.status || 400).json({
    error: err.message || 'An unexpected server error occurred.'
  });
});

(async () => {
  if (!fs.existsSync(rootEnvPath) && !fs.existsSync(serverEnvPath)) {
    console.warn('[Warning] No .env file found. Copy .env.example to .env and set DB_PASSWORD.');
  }
  try {
    await initDatabase();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    const details = err.errors
      ? err.errors.map((e) => `${e.code || ''} ${e.message || e}`).join('; ')
      : `${err.code || ''} ${err.message || err}`.trim();
    console.error('Could not start server (check MySQL service & .env credentials):', details);
    process.exit(1);
  }
})();
