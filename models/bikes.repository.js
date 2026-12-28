const pool = require('../db/pool');

const COLUMNS = 'id, code, model, status, station_id AS "stationId", created_at AS "createdAt"';

async function findByStation(stationId) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS} FROM bikes WHERE station_id = $1 ORDER BY code`,
    [stationId]
  );
  return rows;
}

// These functions are parts of a transaction, so they get its client.

async function create({ code, model, stationId }, client) {
  const { rows } = await client.query(
    `INSERT INTO bikes (code, model, station_id) VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
    [code, model, stationId]
  );
  return rows[0];
}

async function lockById(id, client) {
  const { rows } = await client.query(`SELECT ${COLUMNS} FROM bikes WHERE id = $1 FOR UPDATE`, [id]);
  return rows[0] || null;
}

async function takeFromStation(id, client) {
  await client.query("UPDATE bikes SET status = 'in_use', station_id = NULL WHERE id = $1", [id]);
}

async function putToStation(id, stationId, client) {
  await client.query("UPDATE bikes SET status = 'available', station_id = $2 WHERE id = $1", [id, stationId]);
}

module.exports = { findByStation, create, lockById, takeFromStation, putToStation };
