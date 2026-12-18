'use strict';

const { logger } = require('../logger');

async function errorMiddleware(ctx, next) {
  try {
    await next();
    if (ctx.status === 404 && !ctx.body) {
      ctx.status = 404;
      ctx.body = { error: 'Not found', status: 404 };
    }
  } catch (error) {
    const status = error.status || error.statusCode || 500;
    ctx.status = status;
    const body = { error: status === 500 ? 'Internal server error' : error.message, status };
    if (error.details) {
      body.details = error.details;
    }
    if (status === 500) {
      logger.error('ERROR', error.stack || error.message);
    } else {
      logger.warn('ERROR', `${status} ${error.message}`);
    }
    ctx.body = body;
  }
}

module.exports = { errorMiddleware };
