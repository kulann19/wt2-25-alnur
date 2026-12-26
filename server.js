const config = require('./lib/config'); // first: it reads .env
const app = require('./app');
const pool = require('./db/pool');

const server = app.listen(config.port, (error) => {
  if (error) throw error; // for example, the port is already in use
  console.log(`Server is running on http://localhost:${config.port}`);
});

// Ctrl+C or stop from the system: finish current requests, then close the pool.
let stopping = false;
function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  console.log(`${signal}: stopping the server`);
  server.close(async () => {
    await pool.end();
    console.log('Database pool is closed');
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
