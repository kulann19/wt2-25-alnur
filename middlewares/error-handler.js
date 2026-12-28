const fromDatabaseError = require('../lib/db-errors');

// Express recognises an error handler by its four parameters,
// so "next" must stay here.
function errorHandler(originalError, req, res, next) {
  if (res.headersSent) {
    next(originalError);
    return;
  }

  // HTML forms can only send POST, so pages delete with POST /stations/:id/delete.
  const isDelete = req.method === 'DELETE' || req.path.endsWith('/delete');
  const err = fromDatabaseError(originalError, isDelete);
  if (err !== originalError) {
    // The real database message is only for the server log.
    console.error(`Database error ${originalError.code}: ${originalError.message}`);
  }

  // 502 and 504 are set by the client of the external API.
  const isExpected = (err.status >= 400 && err.status < 500) || err.status === 502 || err.status === 504;
  const status = isExpected ? err.status : 500;
  let name = err.name;
  let message = err.message;

  if (status === 500) {
    console.error(err.stack);
    name = 'InternalServerError';
    message = 'Something went wrong. Please try again later.';
  }

  res.status(status);

  if (req.originalUrl.startsWith('/api/')) {
    res.json({ error: name, message: message, details: err.fields });
    return;
  }

  // The route has a form: show it again with messages and entered values.
  const form = res.locals.form;
  if (form && err.fields) {
    res.render(form.view, { ...form.data, values: res.locals.enteredValues, errors: err.fields });
    return;
  }

  res.render('error', { title: `Error ${status}`, status, message, fields: err.fields || {} });
}

module.exports = errorHandler;
