const metrics = require('../services/metrics.service');

module.exports = async function measure(ctx, next) {
  const started = Date.now();
  try {
    await next();
  } finally {
    metrics.record(ctx.method, ctx._matchedRoute || ctx.path, ctx.status, Date.now() - started);
  }
};
