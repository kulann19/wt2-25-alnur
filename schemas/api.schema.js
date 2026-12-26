// Query parameters of the report and of the external API.
const reportQuerySchema = {
  from: { label: 'From', type: 'date' },
  to: { label: 'To', type: 'date' }
};

const externalQuerySchema = {
  q: { label: 'Network id (q)', type: 'string', required: true, max: 60 }
};

module.exports = { reportQuerySchema, externalQuerySchema };
