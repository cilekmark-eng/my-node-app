
const bearer = [{ bearerAuth: [] }];
const json = (schema) => ({ 'application/json': { schema } });
const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'ID книги' };
const err = (d) => ({ description: d, content: json(ref('Error')) });
const q = (name, type, description) => ({ name, in: 'query', schema: { type }, description });

module.exports = {
  openapi: '3.0.3',
  info: { title: 'Library API (ЛР16, ББМО-01-23)', version: '1.0.0', description: 'REST API библиотеки на Express.js с JWT. Админ по умолчанию: admin@example.com / admin123' },
  servers: [{ url: 'http://localhost:3000' }],
  tags: [{ name: 'Auth' }, { name: 'Books' }, { name: 'Admin' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: { type: 'object', properties: { error: { type: 'string' }, status: { type: 'integer' } } },
      Review: { type: 'object', properties: { id: { type: 'integer' }, userId: { type: 'integer' }, userName: { type: 'string' }, rating: { type: 'integer', minimum: 1, maximum: 5 }, comment: { type: 'string' }, createdAt: { type: 'string' } } },
      Book: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, title: { type: 'string' }, author: { type: 'string' }, year: { type: 'integer' },
          genre: { type: 'string', enum: ['роман', 'фантастика', 'детектив', 'фэнтези', 'поэзия', 'история', 'научпоп'] },
          isbn: { type: 'string', example: '9785170000001' }, copies: { type: 'integer' }, borrowed: { type: 'integer' }, available: { type: 'boolean' },
        },
      },
      BookInput: {
        type: 'object', required: ['title', 'author', 'year', 'genre'],
        properties: {
          title: { type: 'string', example: 'Тихий город' }, author: { type: 'string', example: 'Лев Толстой' }, year: { type: 'integer', example: 2020 },
          genre: { type: 'string', example: 'роман' }, isbn: { type: 'string', example: '9780306406157' }, copies: { type: 'integer', example: 3 },
        },
      },
      Credentials: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string', example: 'user@example.com' }, password: { type: 'string', example: 'secret123' } } },
    },
  },
  paths: {
    '/auth/register': { post: { tags: ['Auth'], summary: 'Регистрация', requestBody: { required: true, content: json({ type: 'object', required: ['email', 'password', 'name'], properties: { email: { type: 'string', example: 'user@example.com' }, password: { type: 'string', example: 'secret123' }, name: { type: 'string', example: 'Иван' } } }) }, responses: { 201: { description: 'Успешная регистрация' }, 400: err('Ошибка валидации'), 409: err('Email уже занят') } } },
    '/auth/login': { post: { tags: ['Auth'], summary: 'Вход (возвращает JWT)', requestBody: { required: true, content: json(ref('Credentials')) }, responses: { 200: { description: 'JWT токен', content: json({ type: 'object', properties: { token: { type: 'string' } } }) }, 401: err('Неверные данные') } } },
    '/api/books': {
      get: { tags: ['Books'], summary: 'Список книг (фильтры, пагинация, сортировка, поиск)', security: bearer, parameters: [q('author', 'string', 'Фильтр по автору'), q('genre', 'string', 'Фильтр по жанру'), q('year', 'integer', 'Год издания'), q('yearFrom', 'integer', 'Год от'), q('yearTo', 'integer', 'Год до'), q('search', 'string', 'Поиск по названию/автору'), q('sort', 'string', 'Например: title, -year'), q('limit', 'integer', 'По умолчанию 10, максимум 100'), q('page', 'integer', 'Номер страницы')], responses: { 200: { description: 'OK' }, 401: err('Нет токена') } },
      post: { tags: ['Books'], summary: 'Добавить книгу (admin)', security: bearer, requestBody: { required: true, content: json(ref('BookInput')) }, responses: { 201: { description: 'Создано', content: json(ref('Book')) }, 400: err('Ошибка валидации'), 403: err('Нужна роль admin'), 409: err('Дубликат') } },
    },
    '/api/books/export': { get: { tags: ['Books'], summary: 'Экспорт книг', security: bearer, parameters: [{ name: 'format', in: 'query', schema: { type: 'string', enum: ['json', 'csv'], default: 'json' } }], responses: { 200: { description: 'Файл JSON или CSV' } } } },
    '/api/books/import': { post: { tags: ['Books'], summary: 'Импорт из CSV (admin)', description: 'Колонки: title,author,year,genre,isbn,copies. Отправьте multipart-поле file или тело text/csv.', security: bearer, requestBody: { required: true, content: { 'multipart/form-data': { schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } }, 'text/csv': { schema: { type: 'string' } } } }, responses: { 200: { description: 'Результат импорта' }, 400: err('Некорректный CSV'), 403: err('Нужна роль admin') } } },
    '/api/books/recommendations': { get: { tags: ['Books'], summary: 'Рекомендации по жанру', security: bearer, parameters: [q('genre', 'string', 'Жанр (если не указан — по вашим отзывам)')], responses: { 200: { description: 'До 5 книг' } } } },
    '/api/books/available': { get: { tags: ['Books'], summary: 'Доступные книги (есть свободные экземпляры)', security: bearer, responses: { 200: { description: 'OK' } } } },
    '/api/books/{id}': {
      get: { tags: ['Books'], summary: 'Книга с отзывами', security: bearer, parameters: [idParam], responses: { 200: { description: 'OK' }, 404: err('Не найдена') } },
      put: { tags: ['Books'], summary: 'Обновить книгу (admin)', security: bearer, parameters: [idParam], requestBody: { required: true, content: json({ type: 'object', properties: { title: { type: 'string' }, author: { type: 'string' }, year: { type: 'integer' }, genre: { type: 'string' }, copies: { type: 'integer' }, borrowed: { type: 'integer' } } }) }, responses: { 200: { description: 'Обновлено' }, 400: err('Ошибка валидации'), 403: err('Нужна роль admin'), 404: err('Не найдена') } },
      delete: { tags: ['Books'], summary: 'Удалить книгу (admin)', security: bearer, parameters: [idParam], responses: { 200: { description: 'Удалено' }, 403: err('Нужна роль admin'), 404: err('Не найдена') } },
    },
    '/api/books/{id}/reviews': { post: { tags: ['Books'], summary: 'Добавить отзыв', security: bearer, parameters: [idParam], requestBody: { required: true, content: json({ type: 'object', required: ['rating'], properties: { rating: { type: 'integer', minimum: 1, maximum: 5, example: 5 }, comment: { type: 'string', example: 'Отличная книга' } } }) }, responses: { 201: { description: 'Отзыв добавлен', content: json(ref('Review')) }, 400: err('Ошибка валидации'), 404: err('Книга не найдена'), 409: err('Отзыв уже оставлен') } } },
    '/api/admin/users': { get: { tags: ['Admin'], summary: 'Список пользователей (admin)', security: bearer, responses: { 200: { description: 'OK' }, 403: err('Нужна роль admin') } } },
    '/api/admin/users/{id}/role': { put: { tags: ['Admin'], summary: 'Сменить роль пользователя (admin)', security: bearer, parameters: [idParam], requestBody: { required: true, content: json({ type: 'object', required: ['role'], properties: { role: { type: 'string', enum: ['user', 'admin'] } } }) }, responses: { 200: { description: 'OK' }, 404: err('Пользователь не найден') } } },
  },
};
