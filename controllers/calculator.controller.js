const { calculate, PLANS } = require('../lib/calculator');
const { calculatorSchema } = require('../schemas/calculator.schema');

function showForm(req, res, next) {
  const data = { title: 'Fare calculator', plans: PLANS, schema: calculatorSchema, result: null };
  res.locals.form = { view: 'calculator', data: data };

  // No parameters: the user only opened the page. Otherwise go to validation.
  if (Object.keys(req.query).length === 0) {
    res.render('calculator', { ...data, values: {}, errors: {} });
    return;
  }
  next();
}

function showResult(req, res) {
  const { view, data } = res.locals.form;
  res.render(view, { ...data, values: req.validated, errors: {}, result: calculate(req.validated) });
}

function calculateJson(req, res) {
  res.json({
    input: req.validated,
    result: calculate(req.validated),
    calculatedAt: new Date().toISOString()
  });
}

module.exports = { showForm, showResult, calculateJson };
