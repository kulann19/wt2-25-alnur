const withTransaction = require('../db/transaction');
const bikes = require('../models/bikes.repository');
const stations = require('../models/stations.repository');
const { NotFoundError, ConflictError } = require('../lib/errors');

function listByStation(stationId) {
  return bikes.findByStation(stationId);
}

// Two tables: a new row in bikes and +1 in stations.available_bikes.
function addToStation(stationId, { code, model }) {
  return withTransaction(async (client) => {
    const station = await stations.lockById(stationId, client);
    if (!station) throw new NotFoundError('Station not found');
    if (station.availableBikes >= station.capacity) {
      throw new ConflictError(undefined, 'The station has no free docks');
    }

    const bike = await bikes.create({ code, model, stationId }, client);
    await stations.changeAvailableBikes(stationId, 1, client);
    return bike;
  });
}

module.exports = { listByStation, addToStation };
