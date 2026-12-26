const { Pool, types } = require('pg');
const config = require('../lib/config');

// By default pg turns DATE into a JavaScript Date (with a time zone shift)
// and NUMERIC into a string. The forms and JSON need '2024-05-01' and 5.2.
types.setTypeParser(types.builtins.DATE, (text) => text);
types.setTypeParser(types.builtins.NUMERIC, Number);

if (!config.databaseUrl) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
}

// One pool for the whole application.
const pool = new Pool({ connectionString: config.databaseUrl, max: 10 });

// An idle connection can break, for example when PostgreSQL restarts.
pool.on('error', (error) => console.error('Idle database connection failed:', error.message));

module.exports = pool;
