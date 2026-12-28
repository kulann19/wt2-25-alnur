const fs = require('fs/promises');
const path = require('path');

// Runs schema.sql and seed.sql. Used by "npm run db:setup" and by the tests.
async function setup(pool) {
  for (const file of ['schema.sql', 'seed.sql']) {
    await pool.query(await fs.readFile(path.join(__dirname, file), 'utf8'));
    console.log(`${file} - done`);
  }
}

module.exports = setup;
