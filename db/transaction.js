const pool = require('./pool');

// Runs work(client) between BEGIN and COMMIT. Any error means ROLLBACK.
// All queries of one transaction must use the same client, not the pool.
async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release(); // give the connection back to the pool
  }
}

module.exports = withTransaction;
