const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

// Tests use their own file, so they do not change the real data.
const FILE = process.env.STATIONS_FILE || path.join(__dirname, '..', 'data', 'stations.json');

// Changes run one after another, so two requests cannot overwrite each other.
let queue = Promise.resolve();

function addToQueue(task) {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

async function findAll() {
  return JSON.parse(await fs.readFile(FILE, 'utf8'));
}

async function saveAll(stations) {
  await fs.writeFile(FILE, JSON.stringify(stations, null, 2) + '\n');
}

async function findById(id) {
  const stations = await findAll();
  return stations.find((station) => station.id === id) || null;
}

function create(data) {
  return addToQueue(async () => {
    const stations = await findAll();
    const now = new Date().toISOString();
    const station = { id: crypto.randomUUID(), ...data, createdAt: now, updatedAt: now };
    stations.push(station);
    await saveAll(stations);
    return station;
  });
}

function update(id, data) {
  return addToQueue(async () => {
    const stations = await findAll();
    const index = stations.findIndex((station) => station.id === id);
    if (index === -1) return null;
    stations[index] = { ...stations[index], ...data, updatedAt: new Date().toISOString() };
    await saveAll(stations);
    return stations[index];
  });
}

function remove(id) {
  return addToQueue(async () => {
    const stations = await findAll();
    const rest = stations.filter((station) => station.id !== id);
    if (rest.length === stations.length) return false;
    await saveAll(rest);
    return true;
  });
}

module.exports = { findAll, findById, create, update, remove };
