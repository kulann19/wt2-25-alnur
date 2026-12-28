const repository = require('../models/stations.repository');
const { ValidationError, NotFoundError } = require('../lib/errors');

const DEFAULT_LIMIT = 10;

async function list(query) {
  const page = query.page || 1;
  const limit = query.limit || DEFAULT_LIMIT;
  const { items, total } = await repository.findPage({ ...query, page, limit });

  return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

async function getById(id) {
  const station = await repository.findById(id);
  if (!station) throw new NotFoundError('Station not found');
  return station;
}

// This rule needs two fields, so validate(schema) cannot check it.
// The database also has it as CHECK, but here the message is better.
// The unique name is checked only by the database (see lib/db-errors.js).
function checkRules(data) {
  if (data.availableBikes > data.capacity) {
    throw new ValidationError({
      availableBikes: `Available bikes (${data.availableBikes}) cannot be more than capacity (${data.capacity})`
    });
  }
}

async function create(data) {
  checkRules(data);
  return repository.create(data);
}

async function update(id, data) {
  checkRules(data);
  const station = await repository.update(id, data);
  if (!station) throw new NotFoundError('Station not found');
  return station;
}

async function remove(id) {
  const removed = await repository.remove(id);
  if (!removed) throw new NotFoundError('Station not found');
}

module.exports = { list, getById, create, update, remove };
