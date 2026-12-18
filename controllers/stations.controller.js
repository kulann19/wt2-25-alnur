const stationsService = require('../services/stations.service');
const { stationSchema, listQuerySchema } = require('../schemas/station.schema');

const PAGE_SIZE = 6;
const MESSAGES = { created: 'Station created', updated: 'Station updated', deleted: 'Station deleted' };

// JSON for /api, HTML for pages. Everything before this line is shared.
function isApi(req) {
  return req.baseUrl.startsWith('/api');
}

// Link to another page of the list that keeps the current filters.
function pageLink(query, page) {
  const params = new URLSearchParams();
  for (const key of ['q', 'status', 'sort', 'order', 'limit']) {
    if (query[key]) params.set(key, query[key]);
  }
  params.set('page', page);
  return `/stations?${params}`;
}

async function list(req, res) {
  const query = req.validated;

  if (isApi(req)) {
    const result = await stationsService.list(query);
    res.json(result.items);
    return;
  }

  const result = await stationsService.list({ ...query, limit: query.limit || PAGE_SIZE });
  res.render('stations/list', {
    title: 'Stations',
    result: result,
    query: query,
    schema: listQuerySchema,
    message: MESSAGES[req.query.msg],
    previousLink: result.page > 1 ? pageLink(query, Math.min(result.page - 1, result.pages)) : null,
    nextLink: result.page < result.pages ? pageLink(query, result.page + 1) : null
  });
}

function show(req, res) {
  if (isApi(req)) {
    res.json(req.item);
    return;
  }
  res.render('stations/show', {
    title: req.item.name,
    station: req.item,
    message: MESSAGES[req.query.msg]
  });
}

// These two middlewares describe the form. The error handler uses
// res.locals.form to show the same form again after a failed POST.
function prepareCreateForm(req, res, next) {
  res.locals.form = {
    view: 'stations/form',
    data: { title: 'New station', action: '/stations', cancelLink: '/stations', schema: stationSchema }
  };
  next();
}

function prepareEditForm(req, res, next) {
  const link = `/stations/${req.item.id}`;
  res.locals.form = {
    view: 'stations/form',
    data: { title: 'Edit station', action: link, cancelLink: link, schema: stationSchema }
  };
  next();
}

function showForm(req, res) {
  const { view, data } = res.locals.form;
  res.render(view, { ...data, values: req.item || {}, errors: {} });
}

async function create(req, res) {
  const station = await stationsService.create(req.validated);
  res.redirect(303, `/stations/${station.id}?msg=created`);
}

async function update(req, res) {
  await stationsService.update(req.item.id, req.validated);
  res.redirect(303, `/stations/${req.item.id}?msg=updated`);
}

async function remove(req, res) {
  await stationsService.remove(req.item.id);
  res.redirect(303, '/stations?msg=deleted');
}

module.exports = { list, show, prepareCreateForm, prepareEditForm, showForm, create, update, remove };
