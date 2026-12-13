const http = require('http');
const fs = require('fs/promises');
const path = require('path');
const { calculate } = require('./lib/calculator');
const { validate } = require('./lib/validate');
const storage = require('./lib/storage');
const { sendHtml, sendJson, readBody, parseQuery } = require('./lib/http-utils');
const pages = require('./lib/pages');

const PORT = process.env.PORT || 3000;

async function showForm(req, res) {
  const html = await pages.formPage({}, {});
  sendHtml(res, 200, html);
}

async function sendStyle(req, res) {
  const css = await fs.readFile(path.join(__dirname, 'public', 'style.css'), 'utf8');
  res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
  res.end(css);
}

async function calculateFromForm(req, res) {
  const body = await readBody(req);
  const raw = Object.fromEntries(new URLSearchParams(body));
  const check = validate(raw);

  if (!check.ok) {
    const html = await pages.formPage(raw, check.errors);
    sendHtml(res, 400, html);
    return;
  }

  const result = calculate(check.values);
  const record = await storage.addRecord(check.values, result);
  const lastTen = await storage.getHistory(10);
  sendHtml(res, 200, pages.resultPage(record, lastTen));
}

async function calculateFromApi(req, res, url) {
  const raw = parseQuery(url);
  const check = validate(raw);

  if (!check.ok) {
    sendJson(res, 400, { error: 'ValidationError', details: check.errors });
    return;
  }

  const result = calculate(check.values);
  const record = await storage.addRecord(check.values, result);
  sendJson(res, 200, {
    input: record.input,
    result: record.result,
    calculatedAt: record.createdAt
  });
}

async function showHistory(req, res, url) {
  const limitText = url.searchParams.get('limit');
  let limit = 20;

  if (limitText !== null) {
    if (!/^\d+$/.test(limitText) || Number(limitText) < 1 || Number(limitText) > 100) {
      sendJson(res, 400, {
        error: 'ValidationError',
        details: { limit: 'Limit must be a whole number between 1 and 100' }
      });
      return;
    }
    limit = Number(limitText);
  }

  const items = await storage.getHistory(limit);
  sendJson(res, 200, items);
}

async function deleteHistory(req, res) {
  await storage.clearHistory();
  res.writeHead(204);
  res.end();
}

async function downloadCsv(req, res) {
  const items = await storage.getHistory(Infinity);
  const lines = ['id,createdAt,minutes,plan,distanceKm,payAsYouGo,dayPass,subscription,cheapestPlan,category,co2SavedGrams'];

  for (const item of items) {
    lines.push([
      item.id,
      item.createdAt,
      item.input.minutes,
      item.input.plan,
      item.input.distance,
      item.result.fares['pay-as-you-go'],
      item.result.fares['day-pass'],
      item.result.fares['subscription'],
      item.result.cheapestPlan,
      item.result.category,
      item.result.co2SavedGrams
    ].join(','));
  }

  res.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="history.csv"'
  });
  res.end(lines.join('\n'));
}

async function showAbout(req, res) {
  sendHtml(res, 200, pages.aboutPage());
}

const routes = new Map([
  ['GET /', showForm],
  ['GET /style.css', sendStyle],
  ['POST /calculate', calculateFromForm],
  ['GET /api/calculate', calculateFromApi],
  ['GET /api/history', showHistory],
  ['DELETE /api/history', deleteHistory],
  ['GET /api/history.csv', downloadCsv],
  ['GET /about', showAbout]
]);

function getAllowedMethods(pathname) {
  const methods = [];
  for (const key of routes.keys()) {
    const [method, routePath] = key.split(' ');
    if (routePath === pathname) {
      methods.push(method);
    }
  }
  return methods;
}

function sendError(res, pathname, status, title, message) {
  if (pathname.startsWith('/api/')) {
    sendJson(res, status, { error: title, message: message });
  } else {
    sendHtml(res, status, pages.errorPage(status, title, message));
  }
}

const server = http.createServer(async (req, res) => {
  const startTime = performance.now();

  res.on('finish', () => {
    const time = (performance.now() - startTime).toFixed(1);
    console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${res.statusCode} ${time}ms`);
  });

  const url = new URL(req.url, 'http://localhost');
  const handler = routes.get(`${req.method} ${url.pathname}`);

  try {
    if (handler) {
      await handler(req, res, url);
      return;
    }

    const allowed = getAllowedMethods(url.pathname);
    if (allowed.length > 0) {
      res.setHeader('Allow', allowed.join(', '));
      sendError(res, url.pathname, 405, 'Method Not Allowed', `Use ${allowed.join(' or ')} for this path`);
      return;
    }

    sendError(res, url.pathname, 404, 'Not Found', `Page ${url.pathname} does not exist`);
  } catch (error) {
    if (res.headersSent) return;

    if (error.status === 413) {
      res.setHeader('Connection', 'close');
      sendError(res, url.pathname, 413, 'Payload Too Large', 'The form data must be smaller than 10 KB');
      return;
    }

    console.error(error);
    sendError(res, url.pathname, 500, 'Internal Server Error', 'Something went wrong. Please try again later.');
  }
});

async function start() {
  await storage.createFileIfMissing();
  server.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
}

start();
