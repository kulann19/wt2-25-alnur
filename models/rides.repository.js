const pool = require('../db/pool');

const COLUMNS = `id, bike_id AS "bikeId", start_station_id AS "startStationId",
  end_station_id AS "endStationId", rider_name AS "riderName", plan,
  started_at AS "startedAt", ended_at AS "endedAt", distance_km AS "distanceKm", cost`;

async function findById(id) {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM rides WHERE id = $1`, [id]);
  return rows[0] || null;
}

// These functions are parts of a transaction, so they get its client.

async function create({ bikeId, startStationId, riderName, plan }, client) {
  const { rows } = await client.query(
    `INSERT INTO rides (bike_id, start_station_id, rider_name, plan)
     VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
    [bikeId, startStationId, riderName, plan]
  );
  return rows[0];
}

// "minutes" is the ride time until now, every started minute is counted.
async function lockById(id, client) {
  const { rows } = await client.query(
    `SELECT ${COLUMNS},
       greatest(1, ceil(extract(epoch FROM now() - started_at) / 60))::int AS minutes
     FROM rides WHERE id = $1 FOR UPDATE`,
    [id]
  );
  return rows[0] || null;
}

async function finish(id, { endStationId, distanceKm, cost }, client) {
  const { rows } = await client.query(
    `UPDATE rides SET ended_at = now(), end_station_id = $2, distance_km = $3, cost = $4
     WHERE id = $1 RETURNING ${COLUMNS}`,
    [id, endStationId, distanceKm, cost]
  );
  return rows[0];
}

module.exports = { findById, create, lockById, finish };
