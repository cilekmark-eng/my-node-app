'use strict';

require('dotenv').config({ quiet: true });

const bcrypt = require('bcryptjs');
const { connect, close, getDb } = require('../db');
const User = require('../models/user');
const AuthService = require('../services/authService');

const GROUPS = ['ББМО-01-23', 'ББМО-02-23', 'ББМО-03-23'];
const NAMES = ['Иван', 'Мария', 'Петр', 'Анна', 'Сергей', 'Ольга', 'Дмитрий', 'Екатерина', 'Алексей', 'Наталья'];

async function seed() {
  await connect();
  await User.ensureIndexes();
  await AuthService.ensureIndexes();

  const users = getDb().collection('users');
  await users.deleteMany({});
  await getDb().collection('sessions').deleteMany({});

  const passwordHash = await bcrypt.hash('secret123', 10);
  const documents = [];

  for (let index = 0; index < 24; index += 1) {
    documents.push({
      name: `${NAMES[index % NAMES.length]} ${index + 1}`,
      email: `user${index + 1}@example.com`,
      group_name: GROUPS[index % GROUPS.length],
      age: 17 + (index % 14),
      course: 1 + (index % 4),
      role: 'user',
      passwordHash,
      createdAt: new Date(Date.now() - index * 3600000),
      updatedAt: new Date(),
      deleted_at: null,
    });
  }

  documents.push({
    name: 'Администратор',
    email: 'admin@example.com',
    group_name: GROUPS[0],
    age: 30,
    course: 4,
    role: 'admin',
    passwordHash: await bcrypt.hash('admin12345', 10),
    createdAt: new Date(),
    updatedAt: new Date(),
    deleted_at: null,
  });

  await users.insertMany(documents);
  console.log(`[SEED] добавлено пользователей: ${documents.length}`);
  console.log('[SEED] admin@example.com / admin12345');
  console.log('[SEED] user1@example.com / secret123');
  await close();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
