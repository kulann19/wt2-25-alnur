const STATUSES = ['active', 'maintenance', 'closed'];
const SORT_FIELDS = ['name', 'capacity', 'availableBikes', 'openedAt'];

// Used by create, by update and by the HTML form (min, max, required).
const stationSchema = {
  name: { label: 'Name', type: 'string', required: true, min: 3, max: 100 },
  address: { label: 'Address', type: 'string', required: true, min: 5, max: 200 },
  capacity: { label: 'Capacity', type: 'integer', required: true, min: 1, max: 100 },
  availableBikes: { label: 'Available bikes', type: 'integer', required: true, min: 0, max: 100 },
  status: { label: 'Status', type: 'enum', required: true, values: STATUSES },
  openedAt: { label: 'Opening date', type: 'date', required: true, min: '2010-01-01', max: '2030-12-31' },
  description: { label: 'Description', type: 'string', required: false, max: 500 }
};

// Query parameters of the list: /stations and /api/stations.
const listQuerySchema = {
  q: { label: 'Search', type: 'string', max: 100 },
  status: { label: 'Status', type: 'enum', values: STATUSES },
  sort: { label: 'Sort', type: 'enum', values: SORT_FIELDS },
  order: { label: 'Order', type: 'enum', values: ['asc', 'desc'] },
  page: { label: 'Page', type: 'integer', min: 1, max: 10000 },
  limit: { label: 'Limit', type: 'integer', min: 1, max: 50 }
};

// Query parameters of GET /api/stations/:id
const detailsQuerySchema = {
  include: { label: 'Include', type: 'enum', values: ['external'] }
};

module.exports = { stationSchema, listQuerySchema, detailsQuerySchema };
