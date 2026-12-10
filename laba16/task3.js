const express = require('express');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const { HttpError, asyncHandler, logger, notFound, errorHandler } = require('./lib/common');

const app = express();
const PORT = 3000;

app.use(logger);


app.use(compression({ threshold: 0 }));

// ограничение скорости 100 запросов в минуту с одного IP
app.use(rateLimit({
  windowMs: 60 * 1000,
  limit: 100,
  standardHeaders: true,  // RateLimit-Limit / RateLimit-Remaining / RateLimit-Reset
  legacyHeaders: true,    // X-RateLimit-*
  handler: (req, res) => res.status(429).json({ error: 'Слишком много запросов, попробуйте позже', status: 429 }),
}));

app.use(express.json());

const books = Array.from({ length: 30 }, (_, i) => ({
  id: i + 1,
  title: `Книга №${i + 1}`,
  author: ['Толстой', 'Достоевский', 'Чехов'][i % 3],
  year: 1850 + i,
}));

app.get('/', (req, res) => res.json({ message: 'Express middleware demo', routes: ['/books', '/books/:id', '/error', '/async-error'] }));
app.get('/books', (req, res) => res.json(books));
app.get('/books/:id', (req, res) => {
  const book = books.find((b) => b.id === Number(req.params.id));
  if (!book) throw new HttpError(404, 'Книга не найдена');
  res.json(book);
});

app.get('/error', () => { throw new Error('Тестовая синхронная ошибка'); });
app.get('/async-error', asyncHandler(async () => {
  await new Promise((r) => setTimeout(r, 50));
  throw new Error('Тестовая асинхронная ошибка');
}));

app.use(notFound);
app.use(errorHandler); 
app.listen(PORT, () => console.log(`Сервер запущен: http://localhost:${PORT}`));
