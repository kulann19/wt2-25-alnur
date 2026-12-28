const config = require('../lib/config').citybikes;
const { ValidationError, NotFoundError, UpstreamError } = require('../lib/errors');

const CACHE_TIME_MS = 10 * 60 * 1000;
const cache = new Map(); // network id -> { data, savedAt }

async function request(id) {
  const headers = config.apiKey ? { 'x-api-key': config.apiKey } : {};

  try {
    const response = await fetch(`${config.baseUrl}/networks/${id}`, {
      headers: headers,
      signal: AbortSignal.timeout(config.timeoutMs)
    });
    if (response.status === 404) throw new NotFoundError(`Bike network "${id}" not found`);
    if (!response.ok) throw new Error(`CityBikes answered with status ${response.status}`);

    const body = await response.json(); // fails if this is not JSON
    if (!body?.network?.location || !Array.isArray(body.network.stations)) {
      throw new Error('CityBikes answered with an unexpected format');
    }
    return body.network;
  } catch (error) {
    if (error instanceof NotFoundError) throw error;

    console.error('CityBikes request failed:', error.message, error.cause?.code || '');
    if (error.name === 'TimeoutError') throw new UpstreamError(504, 'The CityBikes API did not answer in time');
    throw new UpstreamError(502, 'The CityBikes API is not available');
  }
}

// CityBikes returns hundreds of stations. We count the totals on our server
// and return only 9 fields.
function clean(network) {
  let freeBikes = 0;
  let emptySlots = 0;
  for (const station of network.stations) {
    freeBikes += station.free_bikes || 0; // some networks send null
    emptySlots += station.empty_slots || 0;
  }
  const docks = freeBikes + emptySlots;

  return {
    networkId: network.id,
    name: network.name,
    city: network.location.city,
    country: network.location.country,
    stationsCount: network.stations.length,
    freeBikes: freeBikes,
    emptySlots: emptySlots,
    occupancyPercent: docks > 0 ? Math.round((freeBikes / docks) * 100) : null,
    fetchedAt: new Date().toISOString()
  };
}

// Returns { data, cached }. Only successful answers are saved in the cache.
async function getNetwork(id) {
  // The id becomes a part of the URL, so check it before the request.
  if (!/^[a-z0-9_-]{2,60}$/i.test(id)) {
    throw new ValidationError({ q: 'Network id can have only letters, digits, "-" and "_"' });
  }

  const saved = cache.get(id);
  if (saved && Date.now() - saved.savedAt < CACHE_TIME_MS) {
    return { data: saved.data, cached: true };
  }

  const data = clean(await request(id));
  cache.set(id, { data: data, savedAt: Date.now() });
  return { data: data, cached: false };
}

module.exports = { getNetwork };
