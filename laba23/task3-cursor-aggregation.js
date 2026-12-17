require('dotenv').config();
const { MongoClient } = require('mongodb');
const { spawnSync } = require('child_process');

const URI = process.env.MONGO_URI;
const DB_NAME = process.env.MONGO_DB || 'bbmo_01_23';
const GROUP = process.env.GROUP_NAME || 'ББМО-01-23';
const COLLECTION = 'students';
const BIG = 'students_big';
const BIG_TARGET = 1000000;
const CHUNK = 50000;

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

function mb(value) {
  return (value / 1024 / 1024).toFixed(1) + ' MB';
}

function stages(explain) {
  const list = [];
  let node = explain.queryPlanner && explain.queryPlanner.winningPlan;
  if (node && !node.stage && node.queryPlan) node = node.queryPlan;
  while (node && node.stage) {
    list.push(node.stage);
    node = node.inputStage;
  }
  return list.length ? list.join(' -> ') : 'n/a';
}

function buildStudents() {
  const groups = [GROUP, 'ББМО-02-23', 'ББМО-03-23'];
  const names = [
    'Иван Иванов', 'Мария Петрова', 'Пётр Сидоров', 'Анна Кузнецова', 'Олег Смирнов', 'Дмитрий Волков',
    'Елена Морозова', 'Сергей Новиков', 'Татьяна Лебедева', 'Андрей Козлов', 'Ольга Соколова', 'Никита Попов',
    'Юлия Орлова',
  ];
  const docs = [];
  for (let i = 0; i < 1000; i += 1) {
    docs.push({
      name: names[i % names.length],
      group_name: groups[i % groups.length],
      course: (i % 4) + 1,
      grade: Number((2 + (i % 300) / 100).toFixed(2)),
      email: 'st' + i + '@example.com',
      created_at: new Date(Date.now() - (i % 365) * 86400000),
    });
  }
  return docs;
}

async function seedStudents(db) {
  const students = db.collection(COLLECTION);
  await students.drop().catch(() => {});
  const dataset = buildStudents();
  for (let i = 0; i < dataset.length; i += 200) {
    await students.insertMany(dataset.slice(i, i + 200));
  }
  return students;
}

async function seedGroups(db) {
  const groups = db.collection('groups');
  await groups.drop().catch(() => {});
  await groups.insertMany([
    { group_name: GROUP, faculty: 'ИБ', curator: 'Иванов И.И.' },
    { group_name: 'ББМО-02-23', faculty: 'ИБ', curator: 'Петров П.П.' },
    { group_name: 'ББМО-03-23', faculty: 'ИБ', curator: 'Сидоров С.С.' },
  ]);
  return groups;
}

async function ensureBig(big) {
  const existing = await big.estimatedDocumentCount();
  if (existing >= BIG_TARGET) {
    info(BIG + ' already contains ' + existing + ' documents');
    return;
  }
  info('generating ' + (BIG_TARGET - existing) + ' documents into ' + BIG + ' ...');
  const groups = [GROUP, 'ББМО-02-23', 'ББМО-03-23'];
  const started = Date.now();
  let done = existing;
  while (done < BIG_TARGET) {
    const size = Math.min(CHUNK, BIG_TARGET - done);
    const batch = [];
    for (let i = 0; i < size; i += 1) {
      const n = done + i;
      batch.push({
        name: 'student-' + n,
        group_name: groups[n % groups.length],
        course: (n % 4) + 1,
        grade: Number((2 + (n % 30) / 10).toFixed(1)),
        email: 'big' + n + '@example.com',
        created_at: new Date(),
      });
    }
    await big.insertMany(batch, { ordered: false });
    done += size;
    if (done % 200000 === 0) {
      info('inserted ' + done + ' / ' + BIG_TARGET);
    }
  }
  ok('inserted ' + BIG_TARGET + ' documents in ' + ((Date.now() - started) / 1000).toFixed(1) + ' s');
}

function toArrayChild() {
  const code = [
    "require('dotenv').config();",
    "const { MongoClient } = require('mongodb');",
    '(async () => {',
    '  const client = new MongoClient(process.env.MONGO_URI);',
    '  await client.connect();',
    "  const docs = await client.db(process.env.MONGO_DB).collection('" + BIG + "').find({}).toArray();",
    "  console.log('loaded ' + docs.length + ' documents');",
    '  await client.close();',
    '})();',
  ].join('\n');
  return spawnSync(process.execPath, ['--max-old-space-size=256', '-e', code], {
    cwd: __dirname,
    encoding: 'utf8',
    timeout: 120000,
  });
}

async function main() {
  const client = new MongoClient(URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const db = client.db(DB_NAME);

  section('Cursors');
  const students = await seedStudents(db);
  await seedGroups(db);
  ok('collection ' + COLLECTION + ' seeded with 1000 documents');

  const cursor = students.find({ group_name: GROUP });
  info('find() returns a cursor, not the data: ' + cursor.constructor.name);
  const started = Date.now();
  let counted = 0;
  for await (const doc of cursor) {
    counted += 1;
  }
  ok('for await (const doc of cursor) -> ' + counted + ' documents in ' + (Date.now() - started) + ' ms');

  const peek = students.find({}).batchSize(3);
  const firstDoc = await peek.next();
  info('cursor.batchSize(3) + cursor.next() -> name=' + firstDoc.name);
  await peek.close();
  ok('cursor.close() released the server-side cursor');

  section('Aggregations');
  const avgByGroup = await students.aggregate([
    { $group: { _id: '$group_name', avgGrade: { $avg: '$grade' }, students: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]).toArray();
  ok('$group $avg -> average grade by group:');
  for (const row of avgByGroup) {
    line(row._id + ': ' + row.avgGrade.toFixed(2) + ' (' + row.students + ' students)');
  }

  const byCourse = await students.aggregate([
    { $group: { _id: '$course', students: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]).toArray();
  ok('$group $sum -> students by course:');
  for (const row of byCourse) {
    line(row._id + ' course: ' + row.students);
  }

  const top10 = await students.aggregate([
    { $match: { group_name: GROUP } },
    { $sort: { grade: -1 } },
    { $limit: 10 },
    { $project: { _id: 0, name: 1, grade: 1 } },
  ]).toArray();
  ok('$match + $sort + $limit + $project -> top-10 by grade (' + GROUP + '):');
  for (const row of top10.slice(0, 5)) {
    line(row.name + ' -> ' + row.grade);
  }

  const joined = await students.aggregate([
    { $match: { group_name: GROUP } },
    { $group: { _id: '$group_name', students: { $sum: 1 }, avgGrade: { $avg: '$grade' } } },
    { $lookup: { from: 'groups', localField: '_id', foreignField: 'group_name', as: 'group' } },
    { $unwind: '$group' },
    { $project: { _id: 0, group_name: '$_id', students: 1, avgGrade: { $round: ['$avgGrade', 2] }, curator: '$group.curator' } },
  ]).toArray();
  ok('$lookup -> JOIN with groups collection:');
  for (const row of joined) {
    line(JSON.stringify(row));
  }

  section('Streaming (1 000 000 documents)');
  const big = db.collection(BIG);
  await ensureBig(big);

  const before = process.memoryUsage().heapUsed;
  let peak = before;
  let processed = 0;
  let sum = 0;
  const streamStart = Date.now();
  const stream = big.find({}).batchSize(1000);
  for await (const doc of stream) {
    processed += 1;
    sum += doc.grade;
    if (processed % 100000 === 0) {
      const used = process.memoryUsage().heapUsed;
      if (used > peak) peak = used;
    }
  }
  const streamTime = (Date.now() - streamStart) / 1000;
  ok('for await iteration with batchSize=1000 processed ' + processed + ' documents in ' + streamTime.toFixed(1) + ' s');
  info('peak heap growth during iteration: ' + mb(peak - before) + ' (average grade=' + (sum / processed).toFixed(2) + ')');

  const child = toArrayChild();
  const err = (child.stderr || '').trim().split('\n').filter(Boolean);
  const failLine = err.find((row) => row.includes('heap out of memory')) || err[err.length - 1] || 'no error';
  console.log('[FAIL] toArray() in a child process (256 MB heap):');
  line(failLine.trim());
  ok('toArray() loads the whole result set into memory - unsafe for large data');

  section('Indexes');
  await big.dropIndexes().catch(() => {});
  const noIndex = await big.find({ email: 'big500000@example.com' }).explain('executionStats');
  ok('explain() without index (email lookup):');
  line('stages=' + stages(noIndex) + ' executionTimeMillis=' + noIndex.executionStats.executionTimeMillis +
    ' totalDocsExamined=' + noIndex.executionStats.totalDocsExamined);

  await big.createIndex({ group_name: 1 });
  await big.createIndex({ email: 1 });
  const emailIndex = await big.find({ email: 'big500000@example.com' }).explain('executionStats');
  ok('explain() with index (email lookup):');
  line('stages=' + stages(emailIndex) + ' executionTimeMillis=' + emailIndex.executionStats.executionTimeMillis +
    ' totalDocsExamined=' + emailIndex.executionStats.totalDocsExamined);
  const speedUp = (noIndex.executionStats.executionTimeMillis / Math.max(emailIndex.executionStats.executionTimeMillis, 1)).toFixed(0);
  ok('speed-up: ~' + speedUp + 'x');

  const groupIndex = await big.find({ group_name: 'ББМО-02-23' }).explain('executionStats');
  info('group_name lookup now uses: stages=' + stages(groupIndex));

  ok('created indexes on ' + COLLECTION + ':');
  info('createIndex({ group_name: 1 })');
  await students.createIndex({ group_name: 1 });
  info('createIndex({ group_name: 1, grade: -1 })');
  await students.createIndex({ group_name: 1, grade: -1 });
  info('createIndex({ email: 1 }, { unique: true })');
  await students.createIndex({ email: 1 }, { unique: true });
  const names = await students.indexes();
  for (const index of names) {
    line(index.name + (index.unique ? ' [unique]' : ''));
  }

  section('Text search');
  await students.createIndex({ name: 'text' });
  ok('created text index: name_text');
  const found = await students.find(
    { $text: { $search: 'Иван' } },
    { projection: { _id: 0, name: 1, score: { $meta: 'textScore' } } }
  ).sort({ score: { $meta: 'textScore' } }).toArray();
  ok('find({ $text: { $search: "Иван" } }) -> ' + found.length + ' documents');
  info('ranked by relevance (textScore):');
  for (const row of found.slice(0, 5)) {
    line('score=' + row.score + ' name=' + row.name);
  }

  await client.close();
  section('Done');
}

main().catch((error) => {
  console.log('[FAIL] ' + error.name + ': ' + error.message);
  process.exit(1);
});
