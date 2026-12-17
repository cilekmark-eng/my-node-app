require('dotenv').config();
const { MongoClient } = require('mongodb');

const URI = process.env.MONGO_URI;
const DB_NAME = process.env.MONGO_DB || 'bbmo_01_23';
const SCENARIO = ((process.argv.find((arg) => arg.startsWith('--scenario=')) || '').split('=')[1] || 'default');

function section(title) {
  console.log('');
  console.log('=== ' + title + ' ===');
}

function ok(text) {
  console.log('[OK]   ' + text);
}

function info(text) {
  console.log('[INFO] ' + text);
}

function fail(text) {
  console.log('[FAIL] ' + text);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function maskUri(uri) {
  return uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@');
}

async function singleClient() {
  section('Connection (single MongoClient)');
  console.log('    uri: ' + maskUri(URI));
  console.log('    database: ' + DB_NAME);
  const client = new MongoClient(URI, { maxPoolSize: 10, serverSelectionTimeoutMS: 5000 });
  const started = Date.now();
  await client.connect();
  ok('client.connect() established a pooled connection in ' + (Date.now() - started) + ' ms');
  const db = client.db(DB_NAME);
  const ping = await db.command({ ping: 1 });
  ok('db.command({ ping: 1 }) ok=' + ping.ok);
  const hello = await db.admin().command({ hello: 1 });
  info('topology: setName=' + (hello.setName || 'n/a') + ' maxWireVersion=' + hello.maxWireVersion +
    ' primary=' + Boolean(hello.isWritablePrimary));
  await client.close();
  ok('client.close() released the connection pool');
}

async function serverInformation() {
  section('Server information');
  const client = new MongoClient(URI, { maxPoolSize: 10, serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const build = await client.db('admin').command({ buildInfo: 1 });
  ok('MongoDB version: ' + build.version);
  info('gitVersion: ' + build.gitVersion);
  const list = await client.db('admin').admin().listDatabases();
  console.log('    databases:');
  for (const entry of list.databases) {
    console.log('      - ' + entry.name + ' ' + (entry.sizeOnDisk / 1024 / 1024).toFixed(2) + ' MB');
  }
  const collections = await client.db(DB_NAME).listCollections().toArray();
  console.log('    collections in ' + DB_NAME + ':');
  if (collections.length === 0) {
    console.log('      (empty - the database is created lazily on first write)');
  } else {
    for (const collection of collections) {
      console.log('      - ' + collection.name + ' [' + collection.type + ']');
    }
  }
  await client.close();
}

async function heartbeat() {
  section('Heartbeat events');
  const client = new MongoClient(URI, { heartbeatFrequencyMS: 2000, serverSelectionTimeoutMS: 5000 });
  let succeeded = 0;
  let failed = 0;
  client.on('serverHeartbeatSucceeded', (event) => {
    succeeded += 1;
    const stamp = event.reply && event.reply.localTime ? new Date(event.reply.localTime).toISOString() : new Date().toISOString();
    info('serverHeartbeatSucceeded #' + succeeded + ' roundTrip=' + event.duration + ' ms ' + stamp);
  });
  client.on('serverHeartbeatFailed', () => {
    failed += 1;
  });
  await client.connect();
  await sleep(5000);
  ok('heartbeat checks: succeeded=' + succeeded + ' failed=' + failed);
  await client.close();
}

async function heartbeatFailure() {
  section('Heartbeat failure and automatic reconnect');
  const client = new MongoClient('mongodb://127.0.0.1:9999/?directConnection=true', {
    heartbeatFrequencyMS: 1000,
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 1000,
    socketTimeoutMS: 1000,
  });
  let failed = 0;
  const seen = new Promise((resolve) => {
    client.on('serverHeartbeatFailed', (event) => {
      failed += 1;
      if (failed <= 4) {
        info('serverHeartbeatFailed #' + failed + ' ' + (event.failure && event.failure.message ? event.failure.message : 'connection refused'));
      }
      if (failed === 3) resolve();
    });
    setTimeout(resolve, 8000);
  });
  client.connect().catch(() => {});
  await seen;
  ok('the driver retries automatically instead of failing fast (failed checks=' + failed + ')');
  await client.close();
}

async function badUri() {
  section('Connection error (bad URI)');
  const badUri = 'mongodb://student:wrong_password@localhost:27017/bbmo_01_23';
  console.log('    uri: ' + maskUri(badUri));
  const client = new MongoClient(badUri, { serverSelectionTimeoutMS: 4000 });
  try {
    await client.connect();
    await client.db(DB_NAME).command({ ping: 1 });
    fail('expected an authentication error but ping succeeded');
  } catch (error) {
    fail(error.name + ': ' + error.message.split('\n')[0]);
  } finally {
    await client.close();
  }
}

(async () => {
  console.log('node task1-connection.js' + (SCENARIO === 'bad' ? ' --scenario=bad' : ''));
  if (SCENARIO === 'bad') {
    await badUri();
    return;
  }
  await singleClient();
  await serverInformation();
  await heartbeat();
  await heartbeatFailure();
})().catch((error) => {
  fail('unexpected error: ' + error.message);
  process.exit(1);
});
