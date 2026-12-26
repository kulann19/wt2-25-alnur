const pool = require('../db/pool');

// Database columns -> names that the views and the API already use.
const COLUMNS = `s.id, s.name, s.address, s.capacity, s.available_bikes AS "availableBikes",
  s.status, s.opened_at AS "openedAt", s.description,
  s.created_at AS "createdAt", s.updated_at AS "updatedAt"`;

// ORDER BY cannot take a column name as $1, so the name comes only from this list.
const SORT_COLUMNS = {
  name: 'lower(s.name)',
  capacity: 's.capacity',
  availableBikes: 's.available_bikes',
  openedAt: 's.opened_at'
};

// % and _ have a special meaning in ILIKE, the user means normal characters.
function escapeLike(text) {
  return text.replace(/[\\%_]/g, '\\$&');
}

async function findPage({ q, status, sort, order, page, limit }) {
  const conditions = [];
  const params = [];

  if (q) {
    params.push(`%${escapeLike(q)}%`);
    const n = params.length;
    conditions.push(`(s.name ILIKE $${n} OR s.address ILIKE $${n} OR s.description ILIKE $${n})`);
  }
  if (status) {
    params.push(status);
    conditions.push(`s.status = $${params.length}`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sortColumn = SORT_COLUMNS[sort] || SORT_COLUMNS.name;
  const direction = order === 'desc' ? 'DESC' : 'ASC';

  const count = await pool.query(`SELECT count(*)::int AS total FROM stations s ${where}`, params);
  const rows = await pool.query(
    `SELECT ${COLUMNS} FROM stations s ${where}
     ORDER BY ${sortColumn} ${direction}, s.id
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows, total: count.rows[0].total };
}

// One query for the station and its bikes. LEFT JOIN: a station without bikes
// is still found, it gives one row where all bike columns are NULL.
async function findById(id) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS}, b.id AS "bikeId", b.code AS "bikeCode", b.model AS "bikeModel"
     FROM stations s
     LEFT JOIN bikes b ON b.station_id = s.id
     WHERE s.id = $1
     ORDER BY b.code`,
    [id]
  );
  if (rows.length === 0) return null;

  // The station is repeated in every row: take it once and collect the bikes.
  const { bikeId, bikeCode, bikeModel, ...station } = rows[0];
  station.bikes = rows
    .filter((row) => row.bikeId !== null)
    .map((row) => ({ id: row.bikeId, code: row.bikeCode, model: row.bikeModel }));
  return station;
}

async function create(data) {
  const { rows } = await pool.query(
    `INSERT INTO stations AS s (name, address, capacity, available_bikes, status, opened_at, description)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING ${COLUMNS}`,
    [data.name, data.address, data.capacity, data.availableBikes, data.status, data.openedAt, data.description]
  );
  return rows[0];
}

async function update(id, data) {
  const { rows } = await pool.query(
    `UPDATE stations AS s
     SET name = $2, address = $3, capacity = $4, available_bikes = $5,
         status = $6, opened_at = $7, description = $8, updated_at = now()
     WHERE s.id = $1
     RETURNING ${COLUMNS}`,
    [id, data.name, data.address, data.capacity, data.availableBikes, data.status, data.openedAt, data.description]
  );
  return rows[0] || null;
}

async function remove(id) {
  const result = await pool.query('DELETE FROM stations WHERE id = $1', [id]);
  return result.rowCount > 0;
}

// The next two functions are parts of a transaction, so they get its client.

// FOR UPDATE: other transactions wait until this one is finished.
async function lockById(id, client) {
  const { rows } = await client.query(`SELECT ${COLUMNS} FROM stations s WHERE s.id = $1 FOR UPDATE`, [id]);
  return rows[0] || null;
}

async function changeAvailableBikes(id, difference, client) {
  await client.query(
    'UPDATE stations SET available_bikes = available_bikes + $2, updated_at = now() WHERE id = $1',
    [id, difference]
  );
}

module.exports = { findPage, findById, create, update, remove, lockById, changeAvailableBikes };
