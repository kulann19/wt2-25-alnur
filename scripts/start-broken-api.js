// Starts the application with a wrong address of the external API.
// It is used to test 502 in Postman: GET {{brokenUrl}}/api/external/citybikes
process.env.CITYBIKES_BASE_URL = 'http://localhost:1';
process.env.PORT = '3001';
require('../server');
