const express = require('express');
const controller = require('../controllers/calculator.controller');
const validate = require('../middlewares/validate');
const { calculatorSchema } = require('../schemas/calculator.schema');

const router = express.Router();

router.get('/', controller.showForm, validate(calculatorSchema, 'query'), controller.showResult);

module.exports = router;
