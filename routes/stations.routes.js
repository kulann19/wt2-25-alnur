const express = require('express');
const controller = require('../controllers/stations.controller');
const validate = require('../middlewares/validate');
const loadItem = require('../middlewares/load-item');
const { stationSchema, listQuerySchema } = require('../schemas/station.schema');

const router = express.Router();

router.get('/', validate(listQuerySchema, 'query'), controller.list);
router.post('/', controller.prepareCreateForm, validate(stationSchema), controller.create);

// "/new" must be before "/:id", otherwise "new" is treated as an id
router.get('/new', controller.prepareCreateForm, controller.showForm);

router.get('/:id', loadItem, controller.show);
router.post('/:id', loadItem, controller.prepareEditForm, validate(stationSchema), controller.update);
router.get('/:id/edit', loadItem, controller.prepareEditForm, controller.showForm);
router.post('/:id/delete', loadItem, controller.remove);

module.exports = router;
