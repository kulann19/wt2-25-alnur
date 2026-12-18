const stationsService = require('../services/stations.service');

// Finds the station by :id. If it does not exist, the service throws
// NotFoundError and Express 5 sends it to the error handler.
async function loadItem(req, res, next) {
  req.item = await stationsService.getById(req.params.id);
  next();
}

module.exports = loadItem;
