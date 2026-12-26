const express = require('express');
const stationsController = require('../controllers/stations.controller');
const calculatorController = require('../controllers/calculator.controller');
const apiController = require('../controllers/api.controller');
const validate = require('../middlewares/validate');
const loadItem = require('../middlewares/load-item');
const { stationSchema, listQuerySchema, detailsQuerySchema } = require('../schemas/station.schema');
const { bikeSchema } = require('../schemas/bike.schema');
const { startRideSchema, finishRideSchema } = require('../schemas/ride.schema');
const { reportQuerySchema, externalQuerySchema } = require('../schemas/api.schema');
const { calculatorSchema } = require('../schemas/calculator.schema');

const router = express.Router();

router.get('/stations', validate(listQuerySchema, 'query'), stationsController.list);
router.post('/stations', validate(stationSchema), stationsController.create);
router.get('/stations/:id', validate(detailsQuerySchema, 'query'), loadItem, stationsController.show);
router.put('/stations/:id', loadItem, validate(stationSchema), stationsController.update);
router.delete('/stations/:id', stationsController.remove);

router.get('/stations/:id/bikes', loadItem, apiController.listBikes);
router.post('/stations/:id/bikes', loadItem, validate(bikeSchema), apiController.addBike);

router.get('/rides/:id', apiController.showRide);
router.post('/rides', validate(startRideSchema), apiController.startRide);
router.post('/rides/:id/finish', validate(finishRideSchema), apiController.finishRide);

router.get('/reports/station-revenue', validate(reportQuerySchema, 'query'), apiController.stationRevenue);
router.get('/external/citybikes', validate(externalQuerySchema, 'query'), apiController.externalNetwork);

router.get('/calculate', validate(calculatorSchema, 'query'), calculatorController.calculateJson);

module.exports = router;
