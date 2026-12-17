const config = require('../config');

module.exports = (db, cache) => ({
  async metrics(ctx) {
    const { queries, errors, totalTime } = db.metrics;
    const connections = db.pool.pool ? db.pool.pool._allConnections.length : null;
    ctx.body = {
      data: {
        groupName: config.app.groupName,
        queries,
        errors,
        totalTimeMs: Number(totalTime.toFixed(1)),
        avgTimeMs: queries === 0 ? 0 : Number((totalTime / queries).toFixed(2)),
        poolConnections: connections,
        uptimeSec: Number(process.uptime().toFixed(1)),
        memoryMb: Number((process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1)),
      },
    };
  },

  async cacheStats(ctx) {
    ctx.body = { data: cache.stats() };
  },
});
