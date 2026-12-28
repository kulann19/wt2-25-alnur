const reports = require('../models/reports.repository');
const { ValidationError } = require('../lib/errors');

async function stationRevenue({ from, to }) {
  if (from && to && from > to) {
    throw new ValidationError({ from: '"from" must not be later than "to"' });
  }
  return reports.stationRevenue({ from, to });
}

module.exports = { stationRevenue };
