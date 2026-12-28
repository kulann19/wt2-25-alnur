const pool = require('../db/pool');
const setup = require('../db/setup');

async function main() {
  try {
    await setup(pool);
    console.log('The database is ready.');
  } catch (error) {
    console.error('Database setup failed:', error.message || error.code);
    if (error.code === '3D000') console.error('Create it first: CREATE DATABASE bikesharing;');
    if (error.code === '28P01') console.error('Check the user and the password in DATABASE_URL (.env).');
    if (error.code === 'ECONNREFUSED') console.error('PostgreSQL is not running or the port in DATABASE_URL is wrong.');
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
