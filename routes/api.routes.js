const express = require('express');
const stationsController = require('../controllers/stations.controller');
const calculatorController = require('../controllers/calculator.controller');
const validate = require('../middlewares/validate');
const loadItem = require('../middlewares/load-item');
const { listQuerySchema } = require('../schemas/station.schema');
const { calculatorSchema } = require('../schemas/calculator.schema');

const router = express.Router();

router.get('/stations', validate(listQuerySchema, 'query'), stationsController.list);
router.get('/stations/:id', loadItem, stationsController.show);
router.get('/calculate', validate(calculatorSchema, 'query'), calculatorController.calculateJson);

module.exports = router;
