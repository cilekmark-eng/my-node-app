const express = require('express');
const compression = require('compression');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const multer = require('multer');
const swaggerUi = require('swagger-ui-express');

const { HttpError, asyncHandler, logger, notFound, errorHandler } = require('./lib/common');
const { queryBooks } = require('./lib/query');
const { generateBooks, GENRES, isbn13 } = require('./lib/generate');
const { toCsv, parseCsv } = require('./lib/csv');
const { cache, clearCache } = require('./lib/cache');
const swaggerSpec = require('./swagger5');

const app = express();
const PORT = 3000;
const GROUP = '478';
const JWT_SECRET = process.env.JWT_SECRET || 'lab16-dev-secret';
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

let books = generateBooks(100, GROUP);
let nextBookId = books.length + 1;
const usedIsbn = () => new Set(books.map((b) => b.isbn));

const users = [{ id: 1, email: 'admin@example.com', name: 'Администратор', role: 'admin', passwordHash: bcrypt.hashSync('admin123', 8) }];
let nextUserId = 2;
let nextReviewId = 1;

const publicBook = (b) => ({ id: b.id, title: b.title, author: b.author, year: b.year, genre: b.genre, isbn: b.isbn, copies: b.copies, borrowed: b.borrowed, available: b.copies - b.borrowed > 0 });
const avgRating = (b) => (b.reviews.length ? Math.round((b.reviews.reduce((s, r) => s + r.rating, 0) / b.reviews.length) * 10) / 10 : null);

const MAX_YEAR = new Date().getFullYear();

const isbnRule = (value, helpers) => {
  const digits = String(value).replace(/-/g, '');
  if (!/^\d{13}$/.test(digits) || isbn13(digits.slice(0, 12)) !== digits) return helpers.error('any.invalid');
  return digits;
};

const base = {
  title: Joi.string().trim().min(1).max(200),
  author: Joi.string().trim().min(2).max(100),
  year: Joi.number().integer().min(1000).max(MAX_YEAR),
  genre: Joi.string().valid(...GENRES),
  isbn: Joi.string().custom(isbnRule, 'ISBN-13 с контрольной цифрой').messages({ 'any.invalid': 'isbn должен быть корректным ISBN-13' }),
  copies: Joi.number().integer().min(1).max(50),
  borrowed: Joi.number().integer().min(0).max(50),
};
const schemas = {
  register: Joi.object({ email: Joi.string().email().required(), password: Joi.string().min(6).max(100).required(), name: Joi.string().trim().min(2).max(60).required() }),
  login: Joi.object({ email: Joi.string().email().required(), password: Joi.string().required() }),
  bookCreate: Joi.object({ title: base.title.required(), author: base.author.required(), year: base.year.required(), genre: base.genre.required(), isbn: base.isbn, copies: base.copies.default(1) }),
  bookUpdate: Joi.object({ title: base.title, author: base.author, year: base.year, genre: base.genre, isbn: base.isbn, copies: base.copies, borrowed: base.borrowed }).min(1),
  review: Joi.object({ rating: Joi.number().integer().min(1).max(5).required(), comment: Joi.string().trim().max(1000).allow('') }),
  role: Joi.object({ role: Joi.string().valid('user', 'admin').required() }),
};

const validate = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
  if (error) return next(new HttpError(400, error.details.map((d) => d.message).join('; ')));
  req.body = value;
  next();
};

function authenticate(req, res, next) {
  const header = req.get('Authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(new HttpError(401, 'Требуется токен: Authorization: Bearer <token>'));
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = users.find((u) => u.id === payload.id);
    if (!user) throw new Error('no user');
    req.user = user;
    next();
  } catch {
    next(new HttpError(401, 'Недействительный или просроченный токен'));
  }
}
const requireRole = (role) => (req, res, next) =>
  req.user.role === role ? next() : next(new HttpError(403, `Доступ только для роли: ${role}`));

app.use(logger);
app.use(compression());
app.use(express.json());
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.get('/', (req, res) => res.json({ message: 'Library API', group: GROUP, docs: '/api-docs', books: books.length }));

app.post('/auth/register', validate(schemas.register), (req, res) => {
  const { email, password, name } = req.body;
  if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) throw new HttpError(409, 'Пользователь с таким email уже существует');
  users.push({ id: nextUserId++, email, name, role: 'user', passwordHash: bcrypt.hashSync(password, 8) });
  res.status(201).json({ message: 'Регистрация прошла успешно' });
});

app.post('/auth/login', validate(schemas.login), (req, res) => {
  const user = users.find((u) => u.email.toLowerCase() === req.body.email.toLowerCase());
  if (!user || !bcrypt.compareSync(req.body.password, user.passwordHash)) throw new HttpError(401, 'Неверный email или пароль');
  const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '1h' });
  res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});

const admin = express.Router();
admin.use(authenticate, requireRole('admin'));
admin.get('/users', (req, res) => res.json(users.map(({ passwordHash, ...u }) => u)));
admin.put('/users/:id/role', validate(schemas.role), (req, res) => {
  const user = users.find((u) => u.id === Number(req.params.id));
  if (!user) throw new HttpError(404, 'Пользователь не найден');
  user.role = req.body.role;
  const { passwordHash, ...safe } = user;
  res.json(safe);
});
app.use('/api/admin', admin);

const router = express.Router();
router.use(authenticate);

function findBook(req) {
  const book = books.find((b) => b.id === Number(req.params.id));
  if (!book) throw new HttpError(404, 'Книга не найдена');
  return book;
}

router.get('/', cache, (req, res) => {
  const r = queryBooks(books, req.query);
  res.json({ ...r, data: r.data.map(publicBook) });
});

router.get('/export', (req, res) => {
  const format = String(req.query.format || 'json').toLowerCase();
  if (!['json', 'csv'].includes(format)) throw new HttpError(400, 'format должен быть json или csv');
  const rows = books.map(publicBook);
  if (format === 'csv') {
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="books.csv"');
    return res.send(toCsv(rows, ['id', 'title', 'author', 'year', 'genre', 'isbn', 'copies', 'borrowed']));
  }
  res.set('Content-Disposition', 'attachment; filename="books.json"');
  res.json(rows);
});

router.post('/import', requireRole('admin'), upload.single('file'), express.text({ type: 'text/csv', limit: '2mb' }), (req, res) => {
  const text = req.file ? req.file.buffer.toString('utf8') : (typeof req.body === 'string' ? req.body : '');
  if (!text.trim()) throw new HttpError(400, 'Отправьте CSV-файл (multipart, поле file) или тело text/csv');
  const rows = parseCsv(text);
  if (!rows.length) throw new HttpError(400, 'CSV пуст или не содержит строк с данными');

  const isbns = usedIsbn();
  const imported = [], errors = [];
  rows.forEach((row, i) => {
    const line = i + 2;
    const candidate = {
      title: row.title, author: row.author, year: Number(row.year), genre: row.genre,
      ...(row.isbn ? { isbn: row.isbn } : {}), ...(row.copies ? { copies: Number(row.copies) } : {}),
    };
    const { error, value } = schemas.bookCreate.validate(candidate, { abortEarly: false });
    if (error) return errors.push({ line, error: error.details.map((d) => d.message).join('; ') });
    if (value.isbn && isbns.has(value.isbn)) return errors.push({ line, error: 'Книга с таким ISBN уже существует' });
    if (!value.isbn) { let n; do { n = isbn13('978' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0')); } while (isbns.has(n)); value.isbn = n; }
    isbns.add(value.isbn);
    const book = { id: nextBookId++, ...value, borrowed: 0, reviews: [] };
    books.push(book);
    imported.push(book.id);
  });
  if (imported.length) clearCache();
  res.json({ imported: imported.length, failed: errors.length, errors });
});

router.get('/available', cache, (req, res) => res.json(books.filter((b) => b.copies - b.borrowed > 0).map(publicBook)));

router.get('/recommendations', (req, res) => {
  let genres;
  if (req.query.genre) {
    if (!GENRES.includes(req.query.genre)) throw new HttpError(400, `genre должен быть одним из: ${GENRES.join(', ')}`);
    genres = [req.query.genre];
  } else {
    // жанры книг, которым пользователь поставил оценку >= 4
    const liked = books.filter((b) => b.reviews.some((r) => r.userId === req.user.id && r.rating >= 4)).map((b) => b.genre);
    genres = liked.length ? [...new Set(liked)] : [GENRES[Math.floor(Math.random() * GENRES.length)]];
  }
  const reviewedByMe = new Set(books.filter((b) => b.reviews.some((r) => r.userId === req.user.id)).map((b) => b.id));
  const recs = books
    .filter((b) => genres.includes(b.genre) && !reviewedByMe.has(b.id) && b.copies - b.borrowed > 0)
    .sort((a, b) => (avgRating(b) ?? 0) - (avgRating(a) ?? 0) || a.id - b.id)
    .slice(0, 5)
    .map((b) => ({ ...publicBook(b), avgRating: avgRating(b) }));
  res.json({ genres, recommendations: recs });
});

router.get('/:id', cache, (req, res) => {
  const book = findBook(req);
  res.json({ ...publicBook(book), avgRating: avgRating(book), reviews: book.reviews });
});

router.post('/', requireRole('admin'), validate(schemas.bookCreate), (req, res) => {
  const data = req.body;
  const isbns = usedIsbn();
  if (data.isbn && isbns.has(data.isbn)) throw new HttpError(409, 'Книга с таким ISBN уже существует');
  if (books.some((b) => b.title.toLowerCase() === data.title.toLowerCase() && b.author.toLowerCase() === data.author.toLowerCase())) {
    throw new HttpError(409, 'Такая книга уже существует (название + автор)');
  }
  if (!data.isbn) { let n; do { n = isbn13('978' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0')); } while (isbns.has(n)); data.isbn = n; }
  const book = { id: nextBookId++, ...data, borrowed: 0, reviews: [] };
  books.push(book);
  clearCache();
  res.status(201).json(publicBook(book));
});

router.put('/:id', requireRole('admin'), validate(schemas.bookUpdate), (req, res) => {
  const book = findBook(req);
  const data = req.body;
  const next = { ...book, ...data };
  if (next.borrowed > next.copies) throw new HttpError(400, 'borrowed не может быть больше copies');
  if (data.isbn && books.some((b) => b.id !== book.id && b.isbn === data.isbn)) throw new HttpError(409, 'Книга с таким ISBN уже существует');
  Object.assign(book, data);
  clearCache();
  res.json(publicBook(book));
});

router.delete('/:id', requireRole('admin'), (req, res) => {
  const book = findBook(req);
  books = books.filter((b) => b.id !== book.id);
  clearCache();
  res.json({ message: `Книга ${book.id} успешно удалена` });
});

router.post('/:id/reviews', validate(schemas.review), (req, res) => {
  const book = findBook(req);
  if (book.reviews.some((r) => r.userId === req.user.id)) throw new HttpError(409, 'Вы уже оставили отзыв на эту книгу');
  const review = { id: nextReviewId++, userId: req.user.id, userName: req.user.name, rating: req.body.rating, comment: req.body.comment || '', createdAt: new Date().toISOString() };
  book.reviews.push(review);
  clearCache();
  res.status(201).json(review);
});

app.use('/api/books', router);

app.get('/async-error', asyncHandler(async () => { throw new Error('async test'); }));
app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => console.log(`Сервер запущен: http://localhost:${PORT} (книг: ${books.length}, документация: /api-docs)`));
