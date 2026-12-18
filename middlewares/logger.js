function logger(req, res, next) {
  const start = performance.now();

  // "finish" fires when the response is sent, so the final status is known.
  res.on('finish', () => {
    const ms = (performance.now() - start).toFixed(1);
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
  });

  next();
}

module.exports = logger;
