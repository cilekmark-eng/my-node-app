'use strict';

const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.DB_NAME = `bbmo_test_${process.env.JEST_WORKER_ID || 1}`;
process.env.LOG_JSON = 'false';
process.env.RATE_LIMIT_MAX = '10000';
process.env.LOGIN_RATE_LIMIT_MAX = '1000';
delete process.env.LOG_FILE;

const { connect, close, getDb } = require('../db');

let mongo = null;

beforeAll(async () => {
  if (process.env.MONGODB_URI) {
    await connect(process.env.MONGODB_URI);
  } else {
    mongo = await MongoMemoryServer.create();
    await connect(mongo.getUri());
  }
});

afterAll(async () => {
  if (getDb()) {
    await getDb().dropDatabase();
  }
  await close();
  if (mongo) {
    await mongo.stop();
  }
});
