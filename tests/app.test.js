const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const helper = require('./helpers/setup');

let app;
test.before(async () => {
  await helper.prepare();
  app = require('../app');
});
test.after(helper.close);

const validate = require('../middlewares/validate');

const valid = {
  name: 'Test Station',
  address: 'Test street 1',
  capacity: '10',
  availableBikes: '5',
  status: 'active',
  openedAt: '2024-05-01',
  description: ''
};

function postForm(url, data) {
  return request(app).post(url).type('form').send(data);
}

async function createStation(data) {
  const res = await postForm('/stations', { ...valid, ...data });
  assert.equal(res.status, 303);
  return res.headers.location.split('?')[0];
}

// Runs the middleware without a server.
function runValidate(schema, body) {
  const req = { body };
  let error;
  validate(schema)(req, { locals: {} }, (err) => { error = err; });
  return { error, values: req.validated };
}

test('validate: converts types', () => {
  const schema = { count: { label: 'Count', type: 'integer' }, price: { label: 'Price', type: 'number' } };
  const { error, values } = runValidate(schema, { count: '7', price: '2.5' });
  assert.equal(error, undefined);
  assert.deepEqual(values, { count: 7, price: 2.5 });
});

test('validate: collects all errors', () => {
  const schema = {
    title: { label: 'Title', type: 'string', required: true, min: 2 },
    day: { label: 'Day', type: 'date', required: true },
    size: { label: 'Size', type: 'enum', values: ['s', 'm'] }
  };
  const { error } = runValidate(schema, { title: 'a', day: '2026-02-31', size: 'x' });
  assert.equal(error.status, 400);
  assert.deepEqual(Object.keys(error.fields), ['title', 'day', 'size']);
});

test('GET /api/stations returns data and meta', async () => {
  const res = await request(app).get('/api/stations');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 10);
  assert.deepEqual(res.body.meta, { page: 1, limit: 10, total: 10 });
});

test('GET /api/stations: search, filter and sort', async () => {
  const found = await request(app).get('/api/stations?q=KBTU');
  assert.equal(found.body.data.length, 1);

  const active = await request(app).get('/api/stations?status=active&sort=capacity&order=desc');
  assert.ok(active.body.data.every((station) => station.status === 'active'));
  const capacities = active.body.data.map((station) => station.capacity);
  assert.deepEqual(capacities, [...capacities].sort((a, b) => b - a));
});

test('GET /api/stations: wrong query values give 400 JSON', async () => {
  for (const query of ['sort=id', 'order=up', 'status=unknown', 'q=a&q=b', 'page=0', 'limit=51']) {
    const res = await request(app).get(`/api/stations?${query}`);
    assert.equal(res.status, 400, query);
    assert.equal(res.body.error, 'ValidationError');
  }
});

test('GET /api/stations/:id: 200, 400 and 404', async () => {
  const all = await request(app).get('/api/stations');
  const one = await request(app).get(`/api/stations/${all.body.data[0].id}`);
  const { bikes, ...station } = one.body;
  assert.deepEqual(station, all.body.data[0]);
  assert.equal(bikes.length, station.availableBikes);

  const wrong = await request(app).get('/api/stations/unknown');
  assert.equal(wrong.status, 400);
  assert.doesNotMatch(wrong.text, /uuid/); // no raw database message

  const missing = await request(app).get('/api/stations/00000000-0000-0000-0000-000000000000');
  assert.equal(missing.status, 404);
  assert.deepEqual(missing.body, { error: 'NotFound', message: 'Station not found' });
});

test('GET /api/calculate: 200 and 400', async () => {
  const ok = await request(app).get('/api/calculate?minutes=120&plan=subscription&distance=20');
  assert.equal(ok.status, 200);
  assert.equal(ok.body.result.overpay, 0);
  const bad = await request(app).get('/api/calculate?minutes=0&plan=x&distance=1.55');
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(bad.body.details), ['minutes', 'plan', 'distance']);
});

test('pages answer 200, unknown pages 404', async () => {
  for (const url of ['/', '/about', '/stations', '/stations/new', '/calculator', '/calculator?minutes=30&plan=day-pass&distance=5']) {
    assert.equal((await request(app).get(url)).status, 200, url);
  }
  assert.equal((await request(app).get('/calculator?minutes=0')).status, 400);
  assert.equal((await request(app).get('/stations?sort=id')).status, 400);

  const page = await request(app).get('/nothing');
  assert.equal(page.status, 404);
  assert.match(page.headers['content-type'], /html/);
  const api = await request(app).get('/api/nothing');
  assert.equal(api.status, 404);
  assert.equal(api.body.error, 'NotFound');
});

test('create, update and delete a station', async () => {
  const link = await createStation({ name: 'Life Cycle' });
  assert.match((await request(app).get(`${link}?msg=created`)).text, /Station created/);
  assert.match((await request(app).get(`${link}/edit`)).text, /value="Life Cycle"/);

  const updated = await postForm(link, { ...valid, name: 'Life Cycle', capacity: '12' });
  assert.equal(updated.status, 303);
  const json = await request(app).get(`/api${link}`);
  assert.equal(json.body.capacity, 12);

  const deleted = await postForm(`${link}/delete`, {});
  assert.equal(deleted.status, 303);
  assert.equal(deleted.headers.location, '/stations?msg=deleted');
  for (const res of [
    await request(app).get(link),
    await request(app).get(`${link}/edit`),
    await postForm(link, valid),
    await postForm(`${link}/delete`, {})
  ]) assert.equal(res.status, 404);
});

test('invalid form: 400, messages and entered values', async () => {
  const res = await postForm('/stations', { ...valid, name: 'My entered name', capacity: 'abc' });
  assert.equal(res.status, 400);
  assert.match(res.text, /Capacity must be a whole number/);
  assert.match(res.text, /value="My entered name"/);
  assert.match(res.text, /value="abc"/);
  assert.equal((await request(app).post('/stations')).status, 400); // no body at all
});

test('rule: available bikes cannot be more than capacity', async () => {
  const res = await postForm('/stations', { ...valid, name: 'Too Many', availableBikes: '11' });
  assert.equal(res.status, 400);
  assert.match(res.text, /cannot be more than capacity/);
});

test('rule: station name is unique', async () => {
  const res = await postForm('/stations', { ...valid, name: 'kbtu campus' });
  assert.equal(res.status, 409);
  assert.match(res.text, /already exists/);
});

test('XSS: user text is escaped', async () => {
  const attack = '<script>alert(1)</script>';
  const link = await createStation({ name: attack });
  for (const url of [link, `${link}/edit`, '/stations?q=alert']) {
    const page = await request(app).get(url);
    assert.ok(!page.text.includes(attack), url);
    assert.ok(page.text.includes('&lt;script&gt;'), url);
  }
});

test('pagination keeps the filters', async () => {
  const res = await request(app).get('/stations?status=active&limit=2&page=2');
  assert.match(res.text, /status=active&amp;limit=2&amp;page=1/);
  assert.match(res.text, /status=active&amp;limit=2&amp;page=3/);
});
