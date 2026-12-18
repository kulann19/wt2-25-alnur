const { NotFoundError } = require('../lib/errors');

function notFound(req, res, next) {
  next(new NotFoundError(`${req.method} ${req.path} does not exist`));
}

module.exports = notFound;
