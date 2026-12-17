const metrics = require('../services/metrics.service');
const cache = require('../services/cache.service');

module.exports = {
  async get(ctx) {
    ctx.body = { metrics: metrics.snapshot(), cache: cache.stats() };
  },
};
