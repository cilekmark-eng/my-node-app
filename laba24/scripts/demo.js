'use strict';

process.env.LOG_JSON = 'false';
process.env.PORT = process.env.PORT || '3000';
process.env.JWT_SECRET = 'demo-access-secret';
process.env.JWT_REFRESH_SECRET = 'demo-refresh-secret';
process.env.DB_NAME = 'bbmo_01_23_demo';

const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const WebSocket = require('ws');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.LOG_FILE = path.join(__dirname, '..', 'logs', 'app.log');

const BASE = `http://localhost:${process.env.PORT}`;
const GROUPS = ['ББМО-01-23', 'ББМО-02-23', 'ББМО-03-23'];
const NAMES = ['Иван', 'Мария', 'Петр', 'Анна', 'Сергей', 'Ольга', 'Дмитрий', 'Екатерина', 'Алексей', 'Наталья'];

function section(title) {
  console.log('');
  console.log(`# ===== ${title} =====`);
  console.log('');
}

function maskTokens(text) {
  return String(text).replace(/("(?:access|refresh)Token":\s*")([^"]{18})[^"]*(")/g, '$1$2...$3');
}

function printText(text, maxLines, lineFilter) {
  if (!text) {
    return;
  }
  let lines = text.split('\n');
  if (lineFilter) {
    lines = lines.filter((line) => lineFilter.test(line));
  }
  if (maxLines) {
    lines = lines.slice(0, maxLines);
  }
  console.log(lines.join('\n'));
}

async function call(method, endpoint, options = {}) {
  const { body, token, showHeaders = [], mask = false, maxLines, lineFilter } = options;
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const parts = [`$ curl ${method === 'GET' ? '' : `-X ${method} `}${BASE}${endpoint}`];
  if (token) {
    parts.push('-H "Authorization: Bearer <token>"');
  }
  if (body !== undefined) {
    const bodyText = JSON.stringify(body).replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '<token>');
    parts.push(`-H "Content-Type: application/json" -d '${bodyText}'`);
  }
  console.log(parts.join(' '));
  const response = await fetch(`${BASE}${endpoint}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  console.log(`HTTP ${response.status} ${response.statusText}`);
  for (const name of showHeaders) {
    console.log(`${name}: ${response.headers.get(name)}`);
  }
  const text = await response.text();
  printText(mask ? maskTokens(text) : text, maxLines, lineFilter);
  console.log('');
  return { response, text, json: (() => {
    try {
      return JSON.parse(text);
    } catch {
      return {};
    }
  })() };
}

async function seedData() {
  const { getDb } = require('../db');
  const users = getDb().collection('users');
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
}

async function main() {
  fs.rmSync(process.env.LOG_FILE, { force: true });

  const mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();

  const { connect, getDb } = require('../db');
  const User = require('../models/user');
  const UserService = require('../services/userService');
  const { start, stop } = require('../app');

  console.log('$ npm start');
  await connect();
  await User.ensureIndexes();
  await seedData();

  const { server } = await start();

  const login = await call('POST', '/api/auth/login', {
    body: { email: 'admin@example.com', password: 'admin12345' },
    mask: true,
  });
  const admin = login.json;

  section('Задание 1. Базовый REST API на Koa.js');
  await call('GET', '/api/users?limit=3');
  const created = await call('POST', '/api/users', {
    token: admin.accessToken,
    body: { name: 'Петр', email: 'petr@example.com', group_name: 'ББМО-01-23', age: 20, course: 2 },
  });
  const createdId = created.json.data._id;
  await call('GET', `/api/users/${createdId}`);
  await call('PUT', `/api/users/${createdId}`, {
    token: admin.accessToken,
    body: { age: 21, course: 3 },
  });
  await call('POST', '/api/users', {
    token: admin.accessToken,
    body: { name: 'П', email: 'invalid', group_name: 'ABC', age: 10 },
  });
  await call('POST', '/api/users', {
    token: admin.accessToken,
    body: { name: 'Дубликат', email: 'petr@example.com', group_name: 'ББМО-01-23', age: 20 },
  });
  await call('GET', '/api/users/999');
  await call('GET', '/api/users?limit=1', { showHeaders: ['x-group', 'content-type'] });

  section('Задание 2. MVC: модель, сервис, контроллер');
  console.log('User.findAll({ limit: 2 })');
  const found = await User.findAll({ limit: 2 });
  console.log(JSON.stringify({ total: found.total, items: found.items.map((item) => item.email) }, null, 2));
  console.log('');
  console.log('UserService.create({ ... })');
  const serviceUser = await UserService.create({
    name: 'Сервисный пользователь',
    email: 'service@example.com',
    group_name: 'ББМО-01-23',
    age: 22,
    course: 2,
  });
  console.log(JSON.stringify(serviceUser, null, 2));
  console.log('');
  await call('GET', `/api/users/${serviceUser._id}`, { showHeaders: ['x-group', 'x-ratelimit-limit', 'x-ratelimit-remaining'] });
  await call('POST', '/api/users', {
    token: admin.accessToken,
    body: { name: 'Иван', email: 'service@example.com', group_name: 'ББМО-01-23' },
  });
  await call('POST', '/api/users', {
    token: admin.accessToken,
    body: { name: 'X', email: 'not-an-email', group_name: 'ББМО-1-23', age: 5, course: 9 },
  });

  section('Задание 3. Пагинация, фильтрация, сортировка, поиск');
  await call('GET', '/api/users?page=2&limit=5&sort=-age');
  await call('GET', '/api/users?group_name=%D0%91%D0%91%D0%9C%D0%9E-01-23&course=2');
  await call('GET', '/api/users?sort=-name&limit=5');
  await call('GET', '/api/users/search?q=Иван');
  await call('GET', '/api/users?page=0');
  await call('GET', '/api/users?sort=password');
  await call('GET', '/api/users/stats');
  await call('GET', '/api/users/export?limit=5', { maxLines: 7 });

  section('Задание 4. Аутентификация, авторизация, безопасность');
  const registered = await call('POST', '/api/auth/register', {
    body: { name: 'Никита', email: 'nikita@example.com', password: 'secret123', group_name: 'ББМО-01-23', age: 19, course: 1 },
    mask: true,
  });
  const studentToken = registered.json.accessToken;
  const payload = JSON.parse(Buffer.from(admin.accessToken.split('.')[1], 'base64url').toString('utf8'));
  console.log('Payload access token:');
  console.log(JSON.stringify(payload, null, 2));
  console.log(`TTL access token: ${payload.exp - payload.iat} секунд`);
  console.log('');
  await call('POST', '/api/users', {
    body: { name: 'Без токена', email: 'no-token@example.com', group_name: 'ББМО-01-23' },
  });
  await call('GET', '/api/admin/users', { token: studentToken });
  await call('GET', '/api/admin/users?limit=2', { token: admin.accessToken });
  await call('POST', '/api/auth/refresh', { body: { refreshToken: admin.refreshToken }, mask: true });
  const stored = await getDb().collection('users').findOne({ email: 'nikita@example.com' });
  console.log(`email: ${stored.email}`);
  console.log(`password в БД: ${stored.password}`);
  console.log(`passwordHash в БД: ${stored.passwordHash}`);
  console.log(`bcrypt-раунды: ${stored.passwordHash.split('$')[2]}`);
  console.log('');
  console.log('Rate limiting (10 попыток входа в минуту на IP):');
  const statuses = [];
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const response = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@example.com', password: 'wrong-password' }),
    });
    statuses.push(response.status);
    await response.text();
  }
  console.log(`HTTP статусы: ${statuses.join(', ')}`);
  console.log('');

  section('Задание 5. WebSocket, health, metrics, JSON-логи');
  const socket = new WebSocket('ws://localhost:3000/ws');
  const messages = [];
  socket.on('message', (data) => messages.push(data.toString()));
  await new Promise((resolve, reject) => {
    socket.on('open', resolve);
    socket.on('error', reject);
  });
  await call('POST', '/api/users', {
    token: admin.accessToken,
    body: { name: 'WebSocket', email: 'ws@example.com', group_name: 'ББМО-01-23', age: 23 },
  });
  await new Promise((resolve) => setTimeout(resolve, 400));
  console.log('# Сообщения WebSocket-клиента:');
  messages.forEach((message) => console.log(message));
  socket.close();
  console.log('');
  await call('GET', '/health');
  await call('GET', '/ready');
  await call('GET', '/metrics', { maxLines: 14, lineFilter: /^(# (HELP|TYPE) http_request|http_request)/ });
  console.log('# JSON-логи (logs/app.log, последние строки):');
  const logLines = fs.readFileSync(process.env.LOG_FILE, 'utf8').trim().split('\n');
  logLines.slice(-6).forEach((logLine) => console.log(logLine));
  console.log('');

  await stop(server);
  await mongo.stop();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
