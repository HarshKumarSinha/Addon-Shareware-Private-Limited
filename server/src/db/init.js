const { initDatabase, pool } = require('../config/db');

(async () => {
  try {
    await initDatabase();
    console.log('MySQL database and tables initialized successfully.');
    await pool.end();
    process.exit(0);
  } catch (err) {
    console.error('Failed to initialize MySQL database:', err.message);
    process.exit(1);
  }
})();
