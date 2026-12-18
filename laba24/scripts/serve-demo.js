'use strict';

process.env.LOG_JSON = process.env.LOG_JSON || 'false';
process.env.PORT = process.env.PORT || '3000';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'demo-access-secret';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'demo-refresh-secret';
process.env.DB_NAME = process.env.DB_NAME || 'bbmo_01_23_demo';

const { MongoMemoryServer } = require('mongodb-memory-server');

async function main() {
  const mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();

  const { connect } = require('../db');
  const { start, stop } = require('../app');

  await connect();
  const { server } = await start();

  const shutdown = async () => {
    await stop(server);
    await mongo.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
