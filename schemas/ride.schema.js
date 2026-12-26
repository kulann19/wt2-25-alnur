const { PLANS } = require('../lib/calculator');

const startRideSchema = {
  bikeId: { label: 'Bike id', type: 'string', required: true },
  riderName: { label: 'Rider name', type: 'string', required: true, min: 2, max: 100 },
  plan: { label: 'Plan', type: 'enum', required: true, values: Object.keys(PLANS) }
};

const finishRideSchema = {
  endStationId: { label: 'End station id', type: 'string', required: true },
  distanceKm: { label: 'Distance', type: 'number', required: true, min: 0.1, max: 100, decimals: 1 }
};

module.exports = { startRideSchema, finishRideSchema };
