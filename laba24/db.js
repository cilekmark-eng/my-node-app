'use strict';

const { MongoClient } = require('mongodb');
const { DB_NAME } = require('./config');
const { logger } = require('./logger');

let client = null;
let db = null;

async function connect(uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017') {
  if (db) {
    return db;
  }
  client = new MongoClient(uri);
  await client.connect();
  db = client.db(DB_NAME);
  logger.info('DB', `MongoDB подключена: ${DB_NAME}`);
  return db;
}

function getDb() {
  if (!db) {
    const error = new Error('MongoDB не подключена');
    error.status = 503;
    throw error;
  }
  return db;
}

async function close() {
  if (client) {
    await client.close();
    client = null;
    db = null;
  }
}

module.exports = { connect, getDb, close, DB_NAME };
