require('dotenv').config();
const { MongoClient, ObjectId } = require('mongodb');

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

function line(text) {
  console.log('       ' + text);
}

function maskUri(uri) {
  return uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@');
}

function json(value) {
  return JSON.stringify(value, (key, item) => (item instanceof ObjectId ? 'ObjectId("' + item.toHexString() + '")' : item));
}

function oid(id) {
  return 'ObjectId("' + id.toHexString() + '")';
}

function bytes(value) {
  return Buffer.byteLength(JSON.stringify(value), 'utf8');
}

function buildDataset() {
  const groups = [GROUP, 'ББМО-02-23', 'ББМО-03-23'];
  const first = ['Иван', 'Мария', 'Пётр', 'Анна', 'Олег', 'Дмитрий', 'Елена', 'Сергей', 'Татьяна', 'Андрей'];
  const last = ['Иванов', 'Петрова', 'Сидоров', 'Кузнецова', 'Смирнов', 'Волков', 'Морозова', 'Новиков', 'Лебедева', 'Козлов'];
  const docs = [];
  for (let g = 0; g < groups.length; g += 1) {
    for (let i = 0; i < 10; i += 1) {
      docs.push({
        name: first[i] + ' ' + last[i],
        group_name: groups[g],
        course: (i % 4) + 1,
        grade: Number((2.6 + ((i * 3 + g * 5) % 25) / 10).toFixed(1)),
        email: 'student' + g + i + '@example.com',
        created_at: new Date(Date.now() - i * 86400000),
      });
    }
  }
  return docs;
}

async function main() {
  const client = new MongoClient(URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const db = client.db(DB_NAME);
  const students = db.collection(COLLECTION);

  section('Collection students (group ' + GROUP + ')');
  console.log('    uri: ' + maskUri(URI));
  console.log('    database: ' + DB_NAME);
  console.log('    collection: ' + COLLECTION);

  await students.drop().catch(() => {});
  await students.createIndex({ group_name: 1 });
  ok('index created: group_name_1');

  const dataset = buildDataset();

  section('INSERT');
  const first = await students.insertOne(dataset[0]);
  ok('insertOne -> insertedId=' + oid(first.insertedId));
  const rest = await students.insertMany(dataset.slice(1, 4));
  ok('insertMany -> ' + Object.keys(rest.insertedIds).length + ' documents, insertedIds=' + json(rest.insertedIds));
  const bulk = await students.insertMany(dataset.slice(4));
  ok('insertMany -> ' + Object.keys(bulk.insertedIds).length + ' documents (bulk)');
  const total = await students.countDocuments({});
  info('documents in collection: ' + total);

  section('SELECT (find)');
  const all = await students.find({}).sort({ name: 1 }).toArray();
  ok('find({}) -> ' + all.length + ' documents');
  for (const doc of all.slice(0, 3)) {
    line(json({ _id: doc._id, name: doc.name, group_name: doc.group_name, grade: doc.grade }));
  }
  const byGroup = await students.find({ group_name: GROUP }).sort({ name: 1 }).toArray();
  ok('find({ group_name: "' + GROUP + '" }) -> ' + byGroup.length + ' documents');
  for (const doc of byGroup.slice(0, 5)) {
    line(json({ name: doc.name, group_name: doc.group_name, grade: doc.grade }));
  }
  const top = await students.find({}).sort({ grade: -1 }).limit(5).toArray();
  ok('find().sort({ grade: -1 }).limit(5) -> top 5 by grade');
  for (const doc of top) {
    line(json({ name: doc.name, grade: doc.grade }));
  }
  const page = await students.find({}).sort({ _id: 1 }).skip(20).limit(10).toArray();
  ok('find().limit(10).skip(20) -> page 3, returned=' + page.length);
  const one = await students.findOne({ _id: first.insertedId });
  ok('findOne({ _id }) -> ' + json({ name: one.name, course: one.course, grade: one.grade }));

  section('UPDATE');
  const upOne = await students.updateOne(
    { _id: first.insertedId },
    { $set: { grade: 5.0 }, $inc: { course: 1 }, $push: { skills: 'MongoDB' } }
  );
  ok('updateOne -> matchedCount=' + upOne.matchedCount + ' modifiedCount=' + upOne.modifiedCount);
  const upMany = await students.updateMany(
    { group_name: GROUP },
    { $inc: { course: 1 }, $set: { updated_at: new Date() } }
  );
  ok('updateMany (group=' + GROUP + ', $inc: course+1) -> matchedCount=' + upMany.matchedCount + ' modifiedCount=' + upMany.modifiedCount);
  const unset = await students.updateOne({ _id: first.insertedId }, { $unset: { updated_at: '' } });
  ok('updateOne ($unset: updated_at) -> modifiedCount=' + unset.modifiedCount);

  section('DELETE');
  const delOne = await students.deleteOne({ name: 'Андрей Козлов', group_name: GROUP });
  ok('deleteOne -> deletedCount=' + delOne.deletedCount);
  const delMany = await students.deleteMany({ grade: { $lt: 3 } });
  ok('deleteMany (grade < 3) -> deletedCount=' + delMany.deletedCount);
  const left = await students.countDocuments({});
  info('documents left: ' + left);

  section('Projections');
  const full = await students.find({ group_name: GROUP }).sort({ name: 1 }).limit(5).toArray();
  const projected = await students.find({ group_name: GROUP }, { projection: { name: 1, grade: 1, _id: 0 } }).sort({ name: 1 }).limit(5).toArray();
  info('full documents: ' + bytes(full) + ' bytes');
  for (const doc of full.slice(0, 3)) {
    line(json(doc));
  }
  info('projection { name: 1, grade: 1, _id: 0 }: ' + bytes(projected) + ' bytes');
  for (const doc of projected) {
    line(json(doc));
  }
  const saved = Math.round((1 - bytes(projected) / bytes(full)) * 100);
  ok('network traffic reduced by ~' + saved + '%');

  await client.close();
  section('Done');
}

main().catch((error) => {
  console.log('[FAIL] ' + error.name + ': ' + error.message);
  process.exit(1);
});
