const { MongoClient } = require('mongodb');
const config = require('./index');

let client = null;
let database = null;

async function connect() {
  client = new MongoClient(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  database = client.db(config.dbName);
  return { client, database };
}

function getDb() {
  if (!database) {
    throw new Error('database is not connected');
  }
  return database;
}

function getClient() {
  if (!client) {
    throw new Error('client is not connected');
  }
  return client;
}

async function close() {
  if (client) {
    await client.close();
  }
  client = null;
  database = null;
}

module.exports = { connect, getDb, getClient, close };
