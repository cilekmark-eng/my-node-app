'use strict';

const { logger } = require('../logger');
const { httpRequests, httpDuration } = require('../metrics');

async function loggerMiddleware(ctx, next) {
  const started = Date.now();
  ctx.res.on('finish', () => {
    const ms = Date.now() - started;
    const labels = {
      method: ctx.method,
      path: String(ctx._matchedRoute || ctx.path),
      status: String(ctx.status),
    };
    httpRequests.inc(labels);
    httpDuration.observe(labels, ms);
    logger.info('HTTP', `${ctx.method} ${ctx.url} ${ctx.status} ${ms}ms`, { ...labels, ms });
  });
  await next();
}

module.exports = { loggerMiddleware };
