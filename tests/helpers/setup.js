// Must be loaded before app.js: it switches the application to the test database.
const http = require('node:http');
require('dotenv').config({ quiet: true });

if (!process.env.TEST_DATABASE_URL || process.env.TEST_DATABASE_URL === process.env.DATABASE_URL) {
  throw new Error('Set TEST_DATABASE_URL in .env. It must be a separate database, the tests delete its tables.');
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

// A small fake of the CityBikes API, so the tests do not need the internet.
const calls = {};
const fakeApi = http.createServer((req, res) => {
  const id = req.url.split('/').pop();
  calls[id] = (calls[id] || 0) + 1;

  if (id === 'slow') return; // never answers
  if (id === 'missing') res.writeHead(404).end('{}');
  else if (id === 'broken') res.writeHead(500).end('error');
  else if (id === 'html') res.end('<html></html>');
  else if (id === 'strange') res.end('{"other":true}');
  else {
    res.end(JSON.stringify({
      network: {
        id: id, name: 'Test Bike', company: ['Test'], href: `/v2/networks/${id}`,
        location: { city: 'Astana', country: 'KZ', latitude: 51.1, longitude: 71.4 },
        stations: [
          { id: '1', name: 'A', free_bikes: 5, empty_slots: 10, extra: {} },
          { id: '2', name: 'B', free_bikes: 1, empty_slots: null, extra: {} }
        ]
      }
    }));
  }
});

async function prepare() {
  await new Promise((resolve) => fakeApi.listen(0, resolve));
  process.env.CITYBIKES_BASE_URL = `http://localhost:${fakeApi.address().port}`;
  process.env.CITYBIKES_TIMEOUT_MS = '200';

  const pool = require('../../db/pool');
  await require('../../db/setup')(pool);
  return pool;
}

async function close() {
  fakeApi.closeAllConnections();
  fakeApi.close();
  await require('../../db/pool').end();
}

module.exports = { prepare, close, calls };
