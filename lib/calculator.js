const PLANS = {
  'pay-as-you-go': { name: 'Pay-as-you-go', unlock: 200, freeMinutes: 0, perMinute: 30 },
  'day-pass': { name: 'Day pass', unlock: 0, freeMinutes: 60, perMinute: 20 },
  'subscription': { name: 'Subscription', unlock: 0, freeMinutes: 45, perMinute: 15 }
};

const CO2_PER_KM = 120;
const MAX_OK_OVERPAY = 500;

function getFare(planKey, minutes) {
  const plan = PLANS[planKey];
  const paidMinutes = Math.max(0, minutes - plan.freeMinutes);
  return plan.unlock + paidMinutes * plan.perMinute;
}

function getCategory(overpay) {
  if (overpay === 0) return 'optimal';
  if (overpay <= MAX_OK_OVERPAY) return 'acceptable';
  return 'overpaying';
}

function calculate(input) {
  const { minutes, plan, distance } = input;

  const fares = {
    'pay-as-you-go': getFare('pay-as-you-go', minutes),
    'day-pass': getFare('day-pass', minutes),
    'subscription': getFare('subscription', minutes)
  };

  let cheapestPlan = 'pay-as-you-go';
  for (const key in fares) {
    if (fares[key] < fares[cheapestPlan]) {
      cheapestPlan = key;
    }
  }

  const overpay = fares[plan] - fares[cheapestPlan];

  return {
    fares: fares,
    selectedPlan: plan,
    cheapestPlan: cheapestPlan,
    overpay: overpay,
    category: getCategory(overpay),
    co2SavedGrams: Math.round(distance * CO2_PER_KM * 10) / 10
  };
}

module.exports = { calculate, PLANS };
