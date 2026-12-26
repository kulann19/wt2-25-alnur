const { ValidationError } = require('../lib/errors');

function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  // 2026-02-31 is moved to March by JavaScript, so compare with the original text
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

// Checks one field. Returns { value } or { error }.
function checkField(input, rule) {
  const { label, type, min, max } = rule;
  // JSON can have real numbers, forms and queries always have strings.
  const raw = typeof input === 'number' ? String(input) : input;

  if (raw !== undefined && raw !== null && typeof raw !== 'string') {
    return { error: `${label} must be a single value` }; // ?q=a&q=b gives an array
  }

  const text = (raw || '').trim();
  if (text === '') {
    return rule.required ? { error: `${label} is required` } : { value: null };
  }

  if (type === 'string') {
    if (min !== undefined && text.length < min) return { error: `${label} must have at least ${min} characters` };
    if (max !== undefined && text.length > max) return { error: `${label} must have at most ${max} characters` };
    if (rule.pattern && !rule.pattern.test(text)) return { error: `${label} must look like ${rule.example}` };
    return { value: text };
  }

  if (type === 'enum') {
    if (!rule.values.includes(text)) return { error: `${label} must be one of: ${rule.values.join(', ')}` };
    return { value: text };
  }

  let value = text;
  if (type === 'integer') {
    if (!/^-?\d+$/.test(text)) return { error: `${label} must be a whole number` };
    value = Number(text);
  } else if (type === 'number') {
    if (!/^-?\d+(\.\d+)?$/.test(text)) return { error: `${label} must be a number` };
    const decimals = (text.split('.')[1] || '').length;
    if (rule.decimals !== undefined && decimals > rule.decimals) {
      return { error: `${label} must have at most ${rule.decimals} decimal place(s)` };
    }
    value = Number(text);
  } else if (type === 'date') {
    if (!isRealDate(text)) return { error: `${label} must be a valid date (YYYY-MM-DD)` };
  } else {
    throw new Error(`Unknown type in schema: ${type}`);
  }

  // Dates are compared as text, this works for the YYYY-MM-DD format.
  if (min !== undefined && value < min) return { error: `${label} must be at least ${min}` };
  if (max !== undefined && value > max) return { error: `${label} must be at most ${max}` };
  return { value };
}

// Middleware factory: validate(schema) returns a middleware for this schema.
// source is 'body' for forms and JSON and 'query' for the part after "?".
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const raw = req[source] || {};
    const values = {};
    const errors = {};

    for (const field of Object.keys(schema)) {
      const result = checkField(raw[field], schema[field]);
      if (result.error) {
        errors[field] = result.error;
      } else {
        values[field] = result.value;
      }
    }

    res.locals.enteredValues = raw; // to fill the form again after an error

    if (Object.keys(errors).length > 0) {
      next(new ValidationError(errors));
      return;
    }

    req.validated = values;
    next();
  };
}

module.exports = validate;
