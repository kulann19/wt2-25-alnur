const bikeSchema = {
  code: { label: 'Code', type: 'string', required: true, pattern: /^[A-Z]{2}-\d{3,5}$/, example: 'KB-101' },
  model: { label: 'Model', type: 'string', required: true, min: 2, max: 50 }
};

module.exports = { bikeSchema };
