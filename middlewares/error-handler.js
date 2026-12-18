// Express recognises an error handler by its four parameters,
// so "next" must stay here.
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    next(err);
    return;
  }

  const isClientError = err.status >= 400 && err.status < 500;
  const status = isClientError ? err.status : 500;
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
