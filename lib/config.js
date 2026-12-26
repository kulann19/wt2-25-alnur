// All settings come from .env or from the environment.
// Variables that are already set (for example by tests) are not replaced by .env.
require('dotenv').config({ quiet: true });

module.exports = {
  port: process.env.PORT || 3000,
  databaseUrl: process.env.DATABASE_URL,
  citybikes: {
    baseUrl: process.env.CITYBIKES_BASE_URL || 'https://api.citybik.es/v2',
    apiKey: process.env.CITYBIKES_API_KEY, // optional, the API also works without a key
    network: process.env.CITYBIKES_NETWORK || 'velobike',
    timeoutMs: Number(process.env.CITYBIKES_TIMEOUT_MS) || 5000
  }
};
