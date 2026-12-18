const { PLANS } = require('../lib/calculator');

const calculatorSchema = {
  minutes: { label: 'Ride minutes', type: 'integer', required: true, min: 1, max: 1440 },
  plan: { label: 'Plan', type: 'enum', required: true, values: Object.keys(PLANS) },
  distance: { label: 'Distance', type: 'number', required: true, min: 0.1, max: 100, decimals: 1 }
};

module.exports = { calculatorSchema };
