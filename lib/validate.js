const { PLANS } = require('./calculator');

function validate(raw) {
  const errors = {};
  const values = {};

  const minutesText = String(raw.minutes || '').trim();
  if (minutesText === '') {
    errors.minutes = 'Ride minutes are required';
  } else if (!/^\d+$/.test(minutesText)) {
    errors.minutes = 'Ride minutes must be a whole number';
  } else if (Number(minutesText) < 1 || Number(minutesText) > 1440) {
    errors.minutes = 'Ride minutes must be between 1 and 1440';
  } else {
    values.minutes = Number(minutesText);
  }

  const plan = String(raw.plan || '').trim();
  if (plan === '') {
    errors.plan = 'Plan is required';
  } else if (!PLANS[plan]) {
    errors.plan = 'Plan must be pay-as-you-go, day-pass or subscription';
  } else {
    values.plan = plan;
  }

  const distanceText = String(raw.distance || '').trim();
  if (distanceText === '') {
    errors.distance = 'Distance is required';
  } else if (!/^\d+(\.\d)?$/.test(distanceText)) {
    errors.distance = 'Distance must be a number with at most one decimal';
  } else if (Number(distanceText) < 0.1 || Number(distanceText) > 100) {
    errors.distance = 'Distance must be between 0.1 and 100 km';
  } else {
    values.distance = Number(distanceText);
  }

  return {
    ok: Object.keys(errors).length === 0,
    values: values,
    errors: errors
  };
}

module.exports = { validate };
