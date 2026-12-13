const test = require('node:test');
const assert = require('node:assert/strict');
const { calculate } = require('../lib/calculator');

test('typical: 30 min, 5 km, pay-as-you-go', () => {
  const result = calculate({ minutes: 30, plan: 'pay-as-you-go', distance: 5 });
  assert.deepEqual(result.fares, { 'pay-as-you-go': 1100, 'day-pass': 0, 'subscription': 0 });
  assert.equal(result.cheapestPlan, 'day-pass');
  assert.equal(result.overpay, 1100);
  assert.equal(result.category, 'overpaying');
  assert.equal(result.co2SavedGrams, 600);
});

test('typical: 90 min, 12 km, day pass', () => {
  const result = calculate({ minutes: 90, plan: 'day-pass', distance: 12 });
  assert.deepEqual(result.fares, { 'pay-as-you-go': 2900, 'day-pass': 600, 'subscription': 675 });
  assert.equal(result.cheapestPlan, 'day-pass');
  assert.equal(result.category, 'optimal');
  assert.equal(result.co2SavedGrams, 1440);
});

test('typical: 120 min, subscription is the cheapest', () => {
  const result = calculate({ minutes: 120, plan: 'subscription', distance: 20 });
  assert.equal(result.fares['day-pass'], 1200);
  assert.equal(result.fares['subscription'], 1125);
  assert.equal(result.cheapestPlan, 'subscription');
  assert.equal(result.category, 'optimal');
});

test('boundary: subscription is free until 45 min', () => {
  assert.equal(calculate({ minutes: 45, plan: 'subscription', distance: 1 }).fares['subscription'], 0);
  assert.equal(calculate({ minutes: 46, plan: 'subscription', distance: 1 }).fares['subscription'], 15);
});

test('boundary: day pass is free until 60 min', () => {
  assert.equal(calculate({ minutes: 60, plan: 'day-pass', distance: 1 }).fares['day-pass'], 0);
  assert.equal(calculate({ minutes: 61, plan: 'day-pass', distance: 1 }).fares['day-pass'], 20);
});

test('boundary: 105 min is a tie, 106 min subscription wins', () => {
  const tie = calculate({ minutes: 105, plan: 'subscription', distance: 1 });
  assert.equal(tie.fares['day-pass'], 900);
  assert.equal(tie.fares['subscription'], 900);
  assert.equal(tie.cheapestPlan, 'day-pass');
  assert.equal(tie.category, 'optimal');

  const after = calculate({ minutes: 106, plan: 'day-pass', distance: 1 });
  assert.equal(after.cheapestPlan, 'subscription');
});

test('boundary: overpay 500 is acceptable, 515 is overpaying', () => {
  const exact = calculate({ minutes: 205, plan: 'day-pass', distance: 1 });
  assert.equal(exact.overpay, 500);
  assert.equal(exact.category, 'acceptable');

  const over = calculate({ minutes: 208, plan: 'day-pass', distance: 1 });
  assert.equal(over.overpay, 515);
  assert.equal(over.category, 'overpaying');
});

test('category acceptable: 70 min with subscription', () => {
  const result = calculate({ minutes: 70, plan: 'subscription', distance: 3 });
  assert.equal(result.fares['day-pass'], 200);
  assert.equal(result.fares['subscription'], 375);
  assert.equal(result.overpay, 175);
  assert.equal(result.category, 'acceptable');
});

test('CO2 for 0.1 km is 12 g', () => {
  const result = calculate({ minutes: 10, plan: 'day-pass', distance: 0.1 });
  assert.equal(result.co2SavedGrams, 12);
});
