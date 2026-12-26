const withTransaction = require('../db/transaction');
const rides = require('../models/rides.repository');
const bikes = require('../models/bikes.repository');
const stations = require('../models/stations.repository');
const { calculate } = require('../lib/calculator');
const { ValidationError, NotFoundError, ConflictError } = require('../lib/errors');

async function getById(id) {
  const ride = await rides.findById(id);
  if (!ride) throw new NotFoundError('Ride not found');
  return ride;
}

function start({ bikeId, riderName, plan }) {
  return withTransaction(async (client) => {
    const bike = await bikes.lockById(bikeId, client);
    if (!bike) throw new ValidationError({ bikeId: 'This bike does not exist' });
    if (bike.status !== 'available') throw new ConflictError(undefined, 'The bike is not available');

    const station = await stations.lockById(bike.stationId, client);
    if (station.status !== 'active') throw new ConflictError(undefined, 'The station is not active');

    const ride = await rides.create({ bikeId, startStationId: station.id, riderName, plan }, client);
    await bikes.takeFromStation(bikeId, client);
    await stations.changeAvailableBikes(station.id, -1, client);
    return ride;
  });
}

// Main transaction of the assignment: end the ride and put the bike into the
// end station. If the station is full, the last UPDATE breaks the CHECK
// stations_bikes_fit_capacity and ROLLBACK cancels the first two updates.
async function finish(rideId, { endStationId, distanceKm }) {
  try {
    return await withTransaction(async (client) => {
      const ride = await rides.lockById(rideId, client);
      if (!ride) throw new NotFoundError('Ride not found');
      if (ride.endedAt) throw new ConflictError(undefined, 'The ride is already finished');

      const station = await stations.lockById(endStationId, client);
      if (!station) throw new ValidationError({ endStationId: 'This station does not exist' });
      if (station.status !== 'active') throw new ConflictError(undefined, 'The station is not active');

      // The same tariffs as in the calculator from Assignment 1.
      const { fares } = calculate({ minutes: ride.minutes, plan: ride.plan, distance: distanceKm });

      const finished = await rides.finish(rideId, { endStationId, distanceKm, cost: fares[ride.plan] }, client);
      await bikes.putToStation(ride.bikeId, endStationId, client);
      await stations.changeAvailableBikes(endStationId, 1, client);
      return finished;
    });
  } catch (error) {
    if (error.constraint === 'stations_bikes_fit_capacity') {
      throw new ConflictError(undefined, 'The end station is full, the ride is still active');
    }
    throw error;
  }
}

module.exports = { getById, start, finish };
