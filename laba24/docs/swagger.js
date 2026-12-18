'use strict';

const { GROUP } = require('../config');

const userProperties = {
  _id: { type: 'string', example: '665f1c2ab7d4c93f1a2b3c4d' },
  name: { type: 'string', example: 'Иван' },
  email: { type: 'string', example: 'ivan@example.com' },
  group_name: { type: 'string', example: GROUP },
  age: { type: 'integer', example: 20 },
  course: { type: 'integer', example: 2 },
  role: { type: 'string', enum: ['user', 'admin', 'moderator'] },
  createdAt: { type: 'string', format: 'date-time' },
};

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'REST API пользователей (Koa + MongoDB)',
    version: '1.0.0',
    description: `Лабораторная работа №24. Группа ${GROUP}.`,
  },
  servers: [{ url: 'http://localhost:3000' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      User: { type: 'object', properties: userProperties },
      UserInput: {
        type: 'object',
        required: ['name', 'email', 'group_name'],
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 100 },
          email: { type: 'string', format: 'email' },
          group_name: { type: 'string', pattern: '^ББМО-\\d{2}-\\d{2}$' },
          age: { type: 'integer', minimum: 16, maximum: 100 },
          course: { type: 'integer', minimum: 1, maximum: 4 },
          password: { type: 'string', minLength: 6 },
        },
      },
      Pagination: {
        type: 'object',
        properties: {
          total: { type: 'integer' },
          page: { type: 'integer' },
          limit: { type: 'integer' },
          pages: { type: 'integer' },
        },
      },
      Error: {
        type: 'object',
        properties: {
          error: { type: 'string' },
          status: { type: 'integer' },
          details: { type: 'array', items: { type: 'object' } },
        },
      },
    },
  },
  paths: {
    '/api/users': {
      get: {
        tags: ['Users'],
        summary: 'Список пользователей',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, maximum: 100 } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['name', '-name', 'age', '-age', 'course', '-course', 'created_at', '-created_at'] } },
          { name: 'group_name', in: 'query', schema: { type: 'string' } },
          { name: 'course', in: 'query', schema: { type: 'integer' } },
          { name: 'age_min', in: 'query', schema: { type: 'integer' } },
          { name: 'age_max', in: 'query', schema: { type: 'integer' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Список пользователей',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    data: { type: 'array', items: { $ref: '#/components/schemas/User' } },
                    pagination: { $ref: '#/components/schemas/Pagination' },
                  },
                },
              },
            },
          },
          400: { description: 'Ошибка валидации', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        },
      },
      post: {
        tags: ['Users'],
        summary: 'Создать пользователя',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/UserInput' } } },
        },
        responses: {
          201: { description: 'Создано' },
          400: { description: 'Ошибка валидации' },
          401: { description: 'Нет токена' },
          409: { description: 'Email уже существует' },
        },
      },
    },
    '/api/users/{id}': {
      get: {
        tags: ['Users'],
        summary: 'Один пользователь',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Пользователь' }, 404: { description: 'Не найден' } },
      },
      put: {
        tags: ['Users'],
        summary: 'Обновить пользователя',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/UserInput' } } },
        },
        responses: { 200: { description: 'Обновлено' }, 404: { description: 'Не найден' } },
      },
      delete: {
        tags: ['Users'],
        summary: 'Удалить пользователя (admin или владелец)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Удалено' }, 403: { description: 'Недостаточно прав' }, 404: { description: 'Не найден' } },
      },
    },
    '/api/users/search': {
      get: {
        tags: ['Users'],
        summary: 'Поиск по name и email',
        parameters: [
          { name: 'q', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: { 200: { description: 'Результаты поиска' } },
      },
    },
    '/api/users/stats': {
      get: {
        tags: ['Users'],
        summary: 'Статистика (агрегация MongoDB)',
        responses: { 200: { description: 'total, averageAge, byGroup, byCourse' } },
      },
    },
    '/api/users/export': {
      get: {
        tags: ['Users'],
        summary: 'Экспорт в CSV',
        responses: { 200: { description: 'CSV-файл', content: { 'text/csv': {} } } },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Регистрация',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 6 },
                  group_name: { type: 'string' },
                  age: { type: 'integer' },
                  course: { type: 'integer' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Пользователь и токены' }, 409: { description: 'Email уже существует' } },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Вход, возврат JWT',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: { email: { type: 'string' }, password: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'accessToken, refreshToken, expiresIn' }, 401: { description: 'Invalid credentials' } },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Обновить access token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['refreshToken'], properties: { refreshToken: { type: 'string' } } },
            },
          },
        },
        responses: { 200: { description: 'Новые токены' }, 401: { description: 'Неверный refresh token' } },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Выход, отзыв refresh token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['refreshToken'], properties: { refreshToken: { type: 'string' } } },
            },
          },
        },
        responses: { 200: { description: 'Токен отозван' } },
      },
    },
    '/api/admin/users': {
      get: {
        tags: ['Admin'],
        summary: 'Все пользователи (только admin)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Список' }, 403: { description: 'Недостаточно прав' } },
      },
    },
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Healthcheck',
        responses: { 200: { description: 'status, uptime, db' } },
      },
    },
    '/metrics': {
      get: {
        tags: ['System'],
        summary: 'Prometheus-метрики',
        responses: { 200: { description: 'Метрики Prometheus' } },
      },
    },
  },
};
