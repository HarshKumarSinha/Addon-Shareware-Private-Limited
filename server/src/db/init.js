const { initDatabase, pool } = require('../config/db');

(async () => {
  try {
    await initDatabase();
    console.log('MySQL database and tables initialized successfully.');
    await pool.end();
    process.exit(0);
  } catch (err) {
    const details = err.errors
      ? err.errors.map((e) => `${e.code || ''} ${e.message || e}`).join('; ')
      : `${err.code || ''} ${err.message || err}`.trim();
    console.error('Failed to initialize MySQL database:', details);
    process.exit(1);
  }
})();
