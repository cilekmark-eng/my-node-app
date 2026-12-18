'use strict';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../../app');
const { getDb } = require('../../db');

const app = createApp();
const api = () => request(app.callback());

const registerBody = {
  name: 'Иван',
  email: 'ivan@example.com',
  password: 'secret123',
  group_name: 'ББМО-01-23',
  age: 20,
  course: 2,
};

beforeEach(async () => {
  await getDb().collection('users').deleteMany({});
  await getDb().collection('sessions').deleteMany({});
});

describe('Аутентификация', () => {
  test('регистрация возвращает токены и не отдаёт пароль', async () => {
    const response = await api().post('/api/auth/register').send(registerBody).expect(201);
    expect(response.body.accessToken).toBeDefined();
    expect(response.body.refreshToken).toBeDefined();
    expect(response.body.expiresIn).toBe(900);
    expect(response.body.data.email).toBe('ivan@example.com');
    expect(response.body.data.passwordHash).toBeUndefined();
  });

  test('пароль хранится только в виде bcrypt-хэша', async () => {
    await api().post('/api/auth/register').send(registerBody).expect(201);
    const stored = await getDb().collection('users').findOne({ email: 'ivan@example.com' });
    expect(stored.password).toBeUndefined();
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$10\$/);
  });

  test('повторная регистрация email возвращает 409', async () => {
    await api().post('/api/auth/register').send(registerBody).expect(201);
    const response = await api().post('/api/auth/register').send(registerBody).expect(409);
    expect(response.body.error).toBe('Email already exists');
  });

  test('вход возвращает JWT', async () => {
    await api().post('/api/auth/register').send(registerBody).expect(201);
    const response = await api().post('/api/auth/login').send({ email: 'ivan@example.com', password: 'secret123' }).expect(200);
    expect(response.body.accessToken.split('.')).toHaveLength(3);
  });

  test('неверный пароль возвращает 401 без деталей', async () => {
    await api().post('/api/auth/register').send(registerBody).expect(201);
    const response = await api().post('/api/auth/login').send({ email: 'ivan@example.com', password: 'wrong' }).expect(401);
    expect(response.body.error).toBe('Invalid credentials');
  });

  test('refresh выдаёт новую пару и отзывает старый токен', async () => {
    const registered = await api().post('/api/auth/register').send(registerBody).expect(201);
    const refreshed = await api().post('/api/auth/refresh').send({ refreshToken: registered.body.refreshToken }).expect(200);
    expect(refreshed.body.accessToken).toBeDefined();
    await api().post('/api/auth/refresh').send({ refreshToken: registered.body.refreshToken }).expect(401);
  });

  test('logout отзывает refresh token', async () => {
    const registered = await api().post('/api/auth/register').send(registerBody).expect(201);
    await api().post('/api/auth/logout').send({ refreshToken: registered.body.refreshToken }).expect(200);
    await api().post('/api/auth/refresh').send({ refreshToken: registered.body.refreshToken }).expect(401);
  });

  test('защищённый маршрут работает с токеном', async () => {
    const registered = await api().post('/api/auth/register').send(registerBody).expect(201);
    await api()
      .post('/api/users')
      .set('Authorization', `Bearer ${registered.body.accessToken}`)
      .send({ name: 'Петр', email: 'petr@example.com', group_name: 'ББМО-01-23' })
      .expect(201);
  });

  test('просроченный токен возвращает 401 с подсказкой обновить', async () => {
    const { userId, email } = { userId: '000000000000000000000000', email: 'ivan@example.com' };
    const expired = jwt.sign({ userId, email, role: 'user' }, process.env.JWT_SECRET, { expiresIn: -1, algorithm: 'HS256' });
    const response = await api()
      .post('/api/users')
      .set('Authorization', `Bearer ${expired}`)
      .send({ name: 'Петр', email: 'petr@example.com', group_name: 'ББМО-01-23' })
      .expect(401);
    expect(response.body.error).toBe('Token expired, please refresh');
  });

  test('неверный токен возвращает 401', async () => {
    const response = await api()
      .post('/api/users')
      .set('Authorization', 'Bearer invalid.token.value')
      .send({ name: 'Петр', email: 'petr@example.com', group_name: 'ББМО-01-23' })
      .expect(401);
    expect(response.body.error).toBe('Invalid token');
  });
});
