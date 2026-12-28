const bikesService = require('../services/bikes.service');
const ridesService = require('../services/rides.service');
const reportsService = require('../services/reports.service');
const citybikes = require('../services/citybikes.client');

async function listBikes(req, res) {
  res.json(await bikesService.listByStation(req.item.id));
}

async function addBike(req, res) {
  res.status(201).json(await bikesService.addToStation(req.item.id, req.validated));
}

async function showRide(req, res) {
  res.json(await ridesService.getById(req.params.id));
}

async function startRide(req, res) {
  const ride = await ridesService.start(req.validated);
  res.status(201).location(`/api/rides/${ride.id}`).json(ride);
}

async function finishRide(req, res) {
  res.json(await ridesService.finish(req.params.id, req.validated));
}

async function stationRevenue(req, res) {
  res.json(await reportsService.stationRevenue(req.validated));
}

async function externalNetwork(req, res) {
  const { data, cached } = await citybikes.getNetwork(req.validated.q);
  res.set('X-Cache', cached ? 'HIT' : 'MISS').json(data);
}

module.exports = { listBikes, addBike, showRide, startRide, finishRide, stationRevenue, externalNetwork };
