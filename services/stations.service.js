const repository = require('../models/stations.repository');
const { ValidationError, NotFoundError, ConflictError } = require('../lib/errors');

const SEARCH_FIELDS = ['name', 'address', 'description'];

function matchesSearch(station, q) {
  const text = q.toLowerCase();
  return SEARCH_FIELDS.some((field) => (station[field] || '').toLowerCase().includes(text));
}

function compare(a, b) {
  return typeof a === 'number' ? a - b : a.localeCompare(b);
}

// Without "limit" all matching stations are returned.
async function list({ q, status, sort, order, page, limit }) {
  let stations = await repository.findAll();

  if (q) stations = stations.filter((station) => matchesSearch(station, q));
  if (status) stations = stations.filter((station) => station.status === status);

  const field = sort || 'name';
  const direction = order === 'desc' ? -1 : 1;
  stations.sort((a, b) => compare(a[field], b[field]) * direction);

  const total = stations.length;
  const size = limit || total || 1;
  const current = page || 1;

  return {
    items: stations.slice((current - 1) * size, current * size),
    total: total,
    page: current,
    pages: Math.max(1, Math.ceil(total / size))
  };
}

async function getById(id) {
  const station = await repository.findById(id);
  if (!station) throw new NotFoundError('Station not found');
  return station;
}

// Business rules: they need two fields or the other stations,
// so validate(schema) cannot check them.
async function checkRules(data, ownId) {
  if (data.availableBikes > data.capacity) {
    throw new ValidationError({
      availableBikes: `Available bikes (${data.availableBikes}) cannot be more than capacity (${data.capacity})`
    });
  }

  const stations = await repository.findAll();
  const sameName = stations.find(
    (station) => station.id !== ownId && station.name.toLowerCase() === data.name.toLowerCase()
  );
  if (sameName) {
    throw new ConflictError({ name: 'A station with this name already exists' }, 'Station name must be unique');
  }
}

async function create(data) {
  await checkRules(data, null);
  return repository.create(data);
}

async function update(id, data) {
  await checkRules(data, id);
  const station = await repository.update(id, data);
  if (!station) throw new NotFoundError('Station not found');
  return station;
}

async function remove(id) {
  const removed = await repository.remove(id);
  if (!removed) throw new NotFoundError('Station not found');
}

module.exports = { list, getById, create, update, remove };
