'use strict';

const request = require('supertest');
const bcrypt = require('bcryptjs');
const { createApp } = require('../../app');
const User = require('../../models/user');
const AuthService = require('../../services/authService');
const { getDb } = require('../../db');

const app = createApp();
const api = () => request(app.callback());

async function makeUser(overrides = {}) {
  return User.create({
    name: 'Иван',
    email: 'ivan@example.com',
    group_name: 'ББМО-01-23',
    age: 20,
    course: 2,
    passwordHash: await bcrypt.hash('secret123', 10),
    ...overrides,
  });
}

async function tokenFor(user) {
  const { accessToken } = await AuthService.issueTokens(user);
  return accessToken;
}

beforeAll(async () => {
  await User.ensureIndexes();
  await AuthService.ensureIndexes();
});

beforeEach(async () => {
  await getDb().collection('users').deleteMany({});
  await getDb().collection('sessions').deleteMany({});
});

describe('GET /api/users', () => {
  test('возвращает список, пагинацию и заголовок X-Group', async () => {
    await makeUser();
    await makeUser({ name: 'Мария', email: 'maria@example.com' });
    const response = await api().get('/api/users').expect(200);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.pagination).toEqual({ total: 2, page: 1, limit: 10, pages: 1 });
    expect(response.headers['x-group']).toBe('BBMO-01-23');
  });

  test('фильтрует по группе и курсу', async () => {
    await makeUser();
    await makeUser({ email: 'other@example.com', group_name: 'ББМО-02-23', course: 3 });
    const response = await api().get('/api/users').query({ group_name: 'ББМО-01-23', course: 2 }).expect(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].email).toBe('ivan@example.com');
  });

  test('сортирует по возрасту по убыванию', async () => {
    await makeUser({ age: 18 });
    await makeUser({ email: 'old@example.com', age: 30 });
    const response = await api().get('/api/users?sort=-age').expect(200);
    expect(response.body.data.map((user) => user.age)).toEqual([30, 18]);
  });

  test('отдаёт 400 при неверных query-параметрах', async () => {
    const response = await api().get('/api/users?page=0').expect(400);
    expect(response.body.error).toBe('Validation failed');
    expect(response.body.details[0].field).toBe('page');
  });

  test('отдаёт 400 для недопустимого sort', async () => {
    await api().get('/api/users?sort=password').expect(400);
  });
});

describe('POST /api/users', () => {
  test('401 без токена', async () => {
    const response = await api().post('/api/users').send({ name: 'Петр', email: 'p@example.com', group_name: 'ББМО-01-23' }).expect(401);
    expect(response.body.error).toBe('Unauthorized');
  });

  test('создаёт пользователя с токеном', async () => {
    const admin = await makeUser({ role: 'admin' });
    const token = await tokenFor(admin);
    const response = await api()
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Петр', email: 'petr@example.com', group_name: 'ББМО-01-23', age: 20, course: 2 })
      .expect(201);
    expect(response.body.data.email).toBe('petr@example.com');
    expect(response.body.data.passwordHash).toBeUndefined();
  });

  test('409 при дубликате email', async () => {
    const admin = await makeUser({ role: 'admin' });
    const token = await tokenFor(admin);
    await api()
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Дубликат', email: 'ivan@example.com', group_name: 'ББМО-01-23' })
      .expect(409);
  });

  test('400 с деталями валидации', async () => {
    const admin = await makeUser({ role: 'admin' });
    const token = await tokenFor(admin);
    const response = await api()
      .post('/api/users')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'П', email: 'bad', group_name: 'ABC', age: 5 })
      .expect(400);
    const fields = response.body.details.map((item) => item.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'group_name', 'age']));
  });
});

describe('GET /api/users/:id', () => {
  test('404 для несуществующего id', async () => {
    const response = await api().get('/api/users/999').expect(404);
    expect(response.body).toMatchObject({ error: 'User not found', status: 404 });
  });

  test('возвращает пользователя по id', async () => {
    const user = await makeUser();
    const response = await api().get(`/api/users/${user._id}`).expect(200);
    expect(response.body.data.email).toBe('ivan@example.com');
  });
});

describe('PUT и DELETE /api/users/:id', () => {
  test('обновляет пользователя', async () => {
    const user = await makeUser();
    const token = await tokenFor(user);
    const response = await api()
      .put(`/api/users/${user._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ age: 25 })
      .expect(200);
    expect(response.body.data.age).toBe(25);
  });

  test('404 при обновлении несуществующего', async () => {
    const user = await makeUser();
    const token = await tokenFor(user);
    await api()
      .put('/api/users/000000000000000000000000')
      .set('Authorization', `Bearer ${token}`)
      .send({ age: 25 })
      .expect(404);
  });

  test('403 при удалении чужого пользователя', async () => {
    const user = await makeUser();
    const other = await makeUser({ email: 'other@example.com' });
    const token = await tokenFor(other);
    await api().delete(`/api/users/${user._id}`).set('Authorization', `Bearer ${token}`).expect(403);
  });

  test('владелец удаляет себя, документ помечается deleted_at', async () => {
    const user = await makeUser();
    const token = await tokenFor(user);
    const response = await api().delete(`/api/users/${user._id}`).set('Authorization', `Bearer ${token}`).expect(200);
    expect(response.body.data).toEqual({ deleted: true, id: String(user._id) });
    const stored = await getDb().collection('users').findOne({ email: 'ivan@example.com' });
    expect(stored.deleted_at).toBeInstanceOf(Date);
    await api().get(`/api/users/${user._id}`).expect(404);
  });
});

describe('Поиск, статистика и экспорт', () => {
  test('GET /api/users/search находит по имени', async () => {
    await makeUser();
    await makeUser({ name: 'Мария', email: 'maria@example.com' });
    const response = await api().get('/api/users/search?q=Иван').expect(200);
    expect(response.body.found).toBe(1);
    expect(response.body.data[0].name).toBe('Иван');
  });

  test('GET /api/users/stats агрегирует данные', async () => {
    await makeUser({ age: 20 });
    await makeUser({ email: 'second@example.com', age: 30, group_name: 'ББМО-02-23', course: 3 });
    const response = await api().get('/api/users/stats').expect(200);
    expect(response.body.total).toBe(2);
    expect(response.body.averageAge).toBe(25);
    expect(response.body.byGroup).toEqual({ 'ББМО-01-23': 1, 'ББМО-02-23': 1 });
    expect(response.body.byCourse).toEqual({ 2: 1, 3: 1 });
  });

  test('GET /api/users/export отдаёт CSV', async () => {
    await makeUser();
    const response = await api().get('/api/users/export').expect(200);
    expect(response.headers['content-type']).toContain('text/csv');
    expect(response.text.split('\n')[0]).toContain('name,email');
    expect(response.text).toContain('ivan@example.com');
  });
});

describe('GET /api/admin/users', () => {
  test('403 для обычного пользователя', async () => {
    const user = await makeUser();
    const token = await tokenFor(user);
    const response = await api().get('/api/admin/users').set('Authorization', `Bearer ${token}`).expect(403);
    expect(response.body.error).toContain('Forbidden');
  });

  test('200 для администратора', async () => {
    const admin = await makeUser({ role: 'admin', email: 'admin@example.com' });
    const token = await tokenFor(admin);
    await api().get('/api/admin/users').set('Authorization', `Bearer ${token}`).expect(200);
  });

  test('401 без токена', async () => {
    await api().get('/api/admin/users').expect(401);
  });
});
