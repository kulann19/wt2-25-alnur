const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const helper = require('./helpers/setup');
const fromDatabaseError = require('../lib/db-errors');

const NO_ID = '00000000-0000-0000-0000-000000000000';
const KBTU = '1e7da96b-d7b5-4891-ac3f-22a0997d1ae6';
const SAIRAN_CLOSED = '220d42c1-8cb4-4894-9674-f68adb9cb035';

let app;
let pool;
test.before(async () => {
  pool = await helper.prepare();
  app = require('../app');
});
test.after(helper.close);

let number = 200;
async function createStation(data) {
  const res = await request(app).post('/api/stations').send({
    name: `Station ${number++}`, address: 'Test street 1', capacity: 5, availableBikes: 0,
    status: 'active', openedAt: '2024-05-01', ...data
  });
  assert.equal(res.status, 201);
  return res.body;
}

async function addBike(stationId) {
  const res = await request(app).post(`/api/stations/${stationId}/bikes`).send({ code: `TS-${number++}`, model: 'E-Bike' });
  assert.equal(res.status, 201);
  return res.body;
}

async function startRide(bikeId) {
  const res = await request(app).post('/api/rides').send({ bikeId, riderName: 'Kulan Alnur', plan: 'pay-as-you-go' });
  assert.equal(res.status, 201);
  return res.body;
}

async function row(table, id) {
  return (await pool.query(`SELECT * FROM ${table} WHERE id = $1`, [id])).rows[0];
}

test('POST, PUT and DELETE /api/stations', async () => {
  const created = await request(app).post('/api/stations').send({
    name: 'JSON Station', address: 'Test street 1', capacity: 10, availableBikes: 5, status: 'active', openedAt: '2024-05-01'
  });
  assert.equal(created.status, 201);
  const link = `/api/stations/${created.body.id}`;
  assert.equal(created.headers.location, link);
  assert.equal(created.body.openedAt, '2024-05-01'); // the date is not shifted

  const body = { name: 'JSON Station 2', address: 'New street 2', capacity: 12, availableBikes: 0, status: 'closed', openedAt: '2024-06-01' };
  const updated = await request(app).put(link).send(body);
  assert.equal(updated.status, 200);
  assert.equal(updated.body.capacity, 12);
  assert.equal((await request(app).put(link).send({ name: 'Only name' })).status, 400);
  assert.equal((await request(app).put(link).send({ ...body, name: 'KBTU CAMPUS' })).status, 409);
  assert.equal((await request(app).put(`/api/stations/${NO_ID}`).send(body)).status, 404);

  assert.equal((await request(app).delete(link)).status, 204);
  assert.equal((await request(app).delete(link)).status, 404);
});

test('broken JSON gives 400', async () => {
  const res = await request(app).post('/api/stations').type('json').send('{"name":');
  assert.equal(res.status, 400);
});

test('a station with bikes cannot be deleted: 409 in the API and on the page', async () => {
  const api = await request(app).delete(`/api/stations/${KBTU}`);
  assert.equal(api.status, 409);
  assert.doesNotMatch(api.text, /foreign key|constraint/);
  assert.equal((await request(app).post(`/stations/${KBTU}/delete`)).status, 409);
});

test('SQL injection and special characters are normal text', async () => {
  for (const q of ["' OR 1=1 --", "'; DROP TABLE stations; --", '%', '_']) {
    const res = await request(app).get('/api/stations').query({ q });
    assert.equal(res.status, 200);
    assert.equal(res.body.meta.total, 0, q);
  }
  assert.equal((await request(app).get('/api/stations?q=%00')).status, 400);
});

test('bikes of a station', async () => {
  const station = await createStation({ capacity: 1 });
  const link = `/api/stations/${station.id}/bikes`;
  const bike = await addBike(station.id);

  assert.deepEqual((await request(app).get(link)).body, [bike]);
  assert.equal((await row('stations', station.id)).available_bikes, 1);

  assert.equal((await request(app).post(link).send({ code: 'TS-999', model: 'E-Bike' })).status, 409); // full
  assert.equal((await request(app).post(link).send({ code: 'bad', model: 'E-Bike' })).status, 400);
  assert.equal((await request(app).get(`/api/stations/${NO_ID}/bikes`)).status, 404);

  // The code is not unique: +1 must not be saved.
  const other = await createStation();
  const duplicate = await request(app).post(`/api/stations/${other.id}/bikes`).send({ code: 'KB-001', model: 'E-Bike' });
  assert.equal(duplicate.status, 409);
  assert.equal((await row('stations', other.id)).available_bikes, 0);
});

test('ride: start and finish change the bike and both stations', async () => {
  const from = await createStation();
  const to = await createStation();
  const bike = await addBike(from.id);

  const ride = await startRide(bike.id);
  assert.equal((await row('stations', from.id)).available_bikes, 0);
  assert.equal((await row('bikes', bike.id)).status, 'in_use');

  const again = await request(app).post('/api/rides').send({ bikeId: bike.id, riderName: 'Other', plan: 'day-pass' });
  assert.equal(again.status, 409);

  await pool.query("UPDATE rides SET started_at = now() - interval '9 minutes 30 seconds' WHERE id = $1", [ride.id]);
  const finished = await request(app).post(`/api/rides/${ride.id}/finish`).send({ endStationId: to.id, distanceKm: 2.5 });
  assert.equal(finished.status, 200);
  assert.equal(finished.body.cost, 500); // 200 + 10 minutes * 30
  assert.equal(finished.body.distanceKm, 2.5);
  assert.equal((await row('stations', to.id)).available_bikes, 1);
  assert.equal((await row('bikes', bike.id)).station_id, to.id);

  const twice = await request(app).post(`/api/rides/${ride.id}/finish`).send({ endStationId: to.id, distanceKm: 2.5 });
  assert.equal(twice.status, 409);
});

test('ROLLBACK: the end station is full, nothing is saved', async () => {
  const from = await createStation();
  const full = await createStation({ capacity: 1 });
  const bike = await addBike(from.id);
  await addBike(full.id);
  const ride = await startRide(bike.id);

  const res = await request(app).post(`/api/rides/${ride.id}/finish`).send({ endStationId: full.id, distanceKm: 1 });
  assert.equal(res.status, 409);
  assert.match(res.body.message, /full/);

  const savedRide = await row('rides', ride.id);
  assert.equal(savedRide.ended_at, null);
  assert.equal(savedRide.cost, null);
  const savedBike = await row('bikes', bike.id);
  assert.equal(savedBike.status, 'in_use');
  assert.equal(savedBike.station_id, null);
  assert.equal((await row('stations', full.id)).available_bikes, 1);
});

test('two rides at the same time: the bike goes only to one person', async () => {
  const station = await createStation();
  const bike = await addBike(station.id);
  const send = () => request(app).post('/api/rides').send({ bikeId: bike.id, riderName: 'Fast', plan: 'day-pass' });
  const results = await Promise.all([send(), send(), send()]);
  assert.deepEqual(results.map((res) => res.status).sort(), [201, 409, 409]);
});

test('ride errors', async () => {
  const good = { riderName: 'Test', plan: 'day-pass' };
  assert.equal((await request(app).post('/api/rides').send({ ...good, bikeId: 'abc' })).status, 400);
  assert.equal((await request(app).post('/api/rides').send({ ...good, bikeId: NO_ID })).status, 400);
  assert.equal((await request(app).get(`/api/rides/${NO_ID}`)).status, 404);

  const { rows } = await pool.query('SELECT id FROM rides WHERE ended_at IS NULL LIMIT 1');
  const link = `/api/rides/${rows[0].id}`;
  assert.equal((await request(app).get(link)).status, 200);
  assert.equal((await request(app).post(`${link}/finish`).send({ endStationId: NO_ID, distanceKm: 1 })).status, 400);
  assert.equal((await request(app).post(`${link}/finish`).send({ endStationId: SAIRAN_CLOSED, distanceKm: 1 })).status, 409);
  assert.equal((await request(app).post(`/api/rides/${NO_ID}/finish`).send({ endStationId: KBTU, distanceKm: 1 })).status, 404);
});

test('report: totals, date range and stations without rides', async () => {
  const all = await request(app).get('/api/reports/station-revenue?from=2026-11-01&to=2026-11-30');
  assert.equal(all.status, 200);
  const abay = all.body.find((item) => item.stationName === 'Abay Square');
  assert.equal(abay.ridesCount, 2);
  assert.equal(abay.revenueKzt, 2500);
  assert.equal(abay.totalKm, 12);
  assert.equal(abay.averageMinutes, 35);
  assert.equal(all.body.find((item) => item.stationName === 'Sairan Lake').ridesCount, 0);

  // Both dates are included.
  const day = await request(app).get('/api/reports/station-revenue?from=2026-11-15&to=2026-11-15');
  assert.equal(day.body.reduce((sum, item) => sum + item.ridesCount, 0), 1);

  assert.equal((await request(app).get('/api/reports/station-revenue?from=2026-02-31')).status, 400);
  assert.equal((await request(app).get('/api/reports/station-revenue?from=2026-12-02&to=2026-12-01')).status, 400);
});

test('external API: clean fields, computed value and cache', async () => {
  const first = await request(app).get('/api/external/citybikes?q=good');
  assert.equal(first.status, 200);
  assert.equal(first.headers['x-cache'], 'MISS');
  assert.equal(Object.keys(first.body).length, 9);
  assert.equal(first.body.freeBikes, 6);
  assert.equal(first.body.occupancyPercent, 38); // 6 of 16

  const second = await request(app).get('/api/external/citybikes?q=good');
  assert.equal(second.headers['x-cache'], 'HIT');
  assert.deepEqual(second.body, first.body);
  assert.equal(helper.calls.good, 1);
});

test('external API: errors', async () => {
  const expected = { missing: 404, broken: 502, html: 502, strange: 502, slow: 504 };
  for (const [id, status] of Object.entries(expected)) {
    const res = await request(app).get(`/api/external/citybikes?q=${id}`);
    assert.equal(res.status, status, id);
  }
  await request(app).get('/api/external/citybikes?q=broken');
  assert.equal(helper.calls.broken, 2); // errors are not cached

  assert.equal((await request(app).get('/api/external/citybikes')).status, 400);
  assert.equal((await request(app).get('/api/external/citybikes?q=../secret')).status, 400);
  assert.equal(helper.calls.secret, undefined);
});

test('include=external adds the real network to the station', async () => {
  const res = await request(app).get(`/api/stations/${KBTU}?include=external`);
  assert.equal(res.status, 200);
  assert.equal(res.body.external.city, 'Astana');
  assert.equal((await request(app).get(`/api/stations/${KBTU}?include=other`)).status, 400);
});

test('database errors become HTTP errors', () => {
  assert.equal(fromDatabaseError({ code: '23505' }).status, 409);
  assert.equal(fromDatabaseError({ code: '23503' }, true).status, 409);
  assert.equal(fromDatabaseError({ code: '23001' }, true).status, 409);
  assert.equal(fromDatabaseError({ code: '23503' }, false).status, 400);
  assert.equal(fromDatabaseError({ code: '23514' }).status, 400);
  assert.equal(fromDatabaseError({ code: '22P02' }).status, 400);
  const other = new Error('other');
  assert.equal(fromDatabaseError(other), other);
});
