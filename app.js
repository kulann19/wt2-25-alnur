const express = require('express');
const path = require('path');
const logger = require('./middlewares/logger');
const notFound = require('./middlewares/not-found');
const errorHandler = require('./middlewares/error-handler');
const pagesRoutes = require('./routes/pages.routes');
const stationsRoutes = require('./routes/stations.routes');
const calculatorRoutes = require('./routes/calculator.routes');
const apiRoutes = require('./routes/api.routes');
const student = require('./lib/student');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.locals.student = student; // the footer is on every page

// 1. parsers and static files
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// 2. logger
app.use(logger);

// 3. routes
app.use('/', pagesRoutes);
app.use('/stations', stationsRoutes);
app.use('/calculator', calculatorRoutes);
app.use('/api', apiRoutes);

// 4. no route matched
app.use(notFound);

// 5. all errors end here
app.use(errorHandler);

module.exports = app;
