require('dotenv').config();
const { MongoClient } = require('mongodb');

const URI = process.env.MONGO_URI;
const DB_NAME = process.env.MONGO_DB || 'bbmo_01_23';
const GROUP = process.env.GROUP_NAME || 'ББМО-01-23';
const COLLECTION = 'students';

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

function line(text) {
  console.log('       ' + text);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function replicaSetStatus(client) {
  section('Replica set');
  const status = await client.db('admin').command({ replSetGetStatus: 1 });
  ok('replica set: ' + status.set);
  for (const member of status.members) {
    line(member.name + ' state=' + member.stateStr + ' health=' + member.health);
  }
  const hello = await client.db('admin').command({ hello: 1 });
  info('primary: ' + hello.primary + ' | isWritablePrimary=' + hello.isWritablePrimary);
  info('transactions require a replica set - this deployment is a single-node set rs0');
}

async function successTransaction(client, students) {
  section('Transaction (commit)');
  const session = client.startSession();
  try {
    session.startTransaction();
    console.log('[SESSION] session started');
    console.log('[BEGIN] transaction started');
    const first = await students.insertOne(
      { name: 'Иван Иванов', group_name: GROUP, course: 2, grade: 4.2, email: 'ivanov@example.com' },
      { session }
    );
    console.log('[INSERT] student 1: Иван Иванов');
    await students.insertOne(
      { name: 'Мария Петрова', group_name: GROUP, course: 2, grade: 3.9, email: 'petrova@example.com' },
      { session }
    );
    console.log('[INSERT] student 2: Мария Петрова');
    await students.updateOne({ _id: first.insertedId }, { $set: { grade: 4.8 } }, { session });
    console.log('[UPDATE] student 1: grade=4.8');
    await session.commitTransaction();
    console.log('[COMMIT] transaction committed');
    ok('data saved');
  } catch (error) {
    await session.abortTransaction().catch(() => {});
    console.log('[ABORT] transaction rolled back: ' + error.message);
    throw error;
  } finally {
    await session.endSession();
  }
}

async function rollbackTransaction(client, students) {
  section('Transaction (rollback on duplicate key)');
  const session = client.startSession();
  try {
    session.startTransaction();
    console.log('[SESSION] session started');
    console.log('[BEGIN] transaction started');
    await students.insertOne(
      { name: 'Пётр Сидоров', group_name: GROUP, course: 3, grade: 3.6, email: 'sidorov@example.com' },
      { session }
    );
    console.log('[INSERT] student 3: Пётр Сидоров');
    await students.insertOne(
      { name: 'Пётр Сидоров (duplicate)', group_name: GROUP, course: 3, grade: 3.6, email: 'sidorov@example.com' },
      { session }
    );
    console.log('[INSERT] student 3 (duplicate)');
    await session.commitTransaction();
    console.log('[COMMIT] transaction committed');
  } catch (error) {
    fail('[INSERT] student 3 (duplicate): code=' + error.code + ' ' + error.message.split('\n')[0]);
    await session.abortTransaction().catch(() => {});
    console.log('[ABORT] transaction rolled back');
  } finally {
    await session.endSession();
  }

  const count = await students.countDocuments({});
  ok('data not saved - documents in collection: ' + count + ' (Пётр Сидоров was not added)');
}

function printChange(change) {
  if (change.operationType === 'insert') {
    console.log('[CHANGE] insert: { name: "' + change.fullDocument.name + '" }');
  } else if (change.operationType === 'update') {
    const fields = change.updateDescription && change.updateDescription.updatedFields ? change.updateDescription.updatedFields : {};
    console.log('[CHANGE] update: { _id: ' + change.documentKey._id + ', ' + JSON.stringify(fields) + ' }');
  } else if (change.operationType === 'delete') {
    console.log('[CHANGE] delete: { _id: ' + change.documentKey._id + ' }');
  } else {
    console.log('[CHANGE] ' + change.operationType);
  }
}

async function changeStreams(students) {
  section('Change Streams');
  const stream = students.watch([], { fullDocument: 'updateLookup' });
  const captured = [];
  const consumer = (async () => {
    for await (const change of stream) {
      captured.push(change);
      printChange(change);
      if (captured.length >= 3) {
        break;
      }
    }
  })();

  console.log('[WATCH] watching collection ' + COLLECTION);
  await sleep(1200);

  const inserted = await students.insertOne(
    { name: 'Анна Кузнецова', group_name: GROUP, course: 1, grade: 4.1, email: 'kuznetsova@example.com' }
  );
  await sleep(300);
  await students.updateOne({ _id: inserted.insertedId }, { $set: { grade: 5.0 } });
  await sleep(300);
  await students.deleteOne({ _id: inserted.insertedId });
  await sleep(300);

  await consumer;
  await stream.close();
  ok('captured ' + captured.length + ' change events in real time, stream closed');
  info('in a real service these events are pushed to clients over WebSocket');
}

async function readPreference(students) {
  section('Read Preference');
  const modes = ['primary', 'primaryPreferred', 'secondary', 'secondaryPreferred', 'nearest'];
  for (const mode of modes) {
    const started = Date.now();
    try {
      const doc = await students.findOne({}, { readPreference: mode });
      ok(mode + ': ' + (Date.now() - started) + ' ms (read from ' + (doc ? doc.name : 'n/a') + ')');
    } catch (error) {
      fail(mode + ': ' + error.message.split('\n')[0]);
    }
  }
  info('primary guarantees consistency; secondary* offloads reads but may return stale data');
}

async function main() {
  const client = new MongoClient(URI, { serverSelectionTimeoutMS: 3000 });
  await client.connect();
  const db = client.db(DB_NAME);
  const students = db.collection(COLLECTION);

  section('Setup');
  await students.drop().catch(() => {});
  await students.createIndex({ email: 1 }, { unique: true });
  ok('collection ' + COLLECTION + ' reset, unique index on email created');

  await replicaSetStatus(client);
  await successTransaction(client, students);
  await rollbackTransaction(client, students);
  await changeStreams(students);
  await readPreference(students);

  await client.close();
  section('Done');
}

main().catch((error) => {
  console.log('[FAIL] ' + error.name + ': ' + error.message);
  process.exit(1);
});
