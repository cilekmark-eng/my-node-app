const config = require('./config');
const { createApp } = require('./app');

const { app, db } = createApp();

const server = app.listen(config.app.port, () => {
  console.log(`[LR22 Task5] server listening on http://localhost:${config.app.port}`);
  console.log(`[LR22 Task5] group: ${config.app.groupName}`);
  console.log(`[LR22 Task5] pool limit: ${config.db.connectionLimit}, cache ttl: ${config.cache.ttl}s`);
});

const shutdown = async (signal) => {
  console.log(`[LR22 Task5] ${signal} received, shutting down`);
  server.close(async () => {
    await db.close();
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
