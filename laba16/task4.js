// Задание 4: API библиотеки (фильтры, пагинация, сортировка, поиск, статистика, лог в файл)
const fs = require('fs');
const path = require('path');
const express = require('express');
const { HttpError, logger, notFound, errorHandler, fmtDate } = require('./lib/common');
const { validateBook } = require('./lib/validate');
const { queryBooks } = require('./lib/query');

const app = express();
const PORT = 3000;
const LOG_FILE = path.join(__dirname, 'operations.log');

let books = [
  { id: 1, title: 'Война и мир', author: 'Лев Толстой', year: 1869, genre: 'роман' },
  { id: 2, title: 'Анна Каренина', author: 'Лев Толстой', year: 1877, genre: 'роман' },
  { id: 3, title: 'Преступление и наказание', author: 'Фёдор Достоевский', year: 1866, genre: 'роман' },
  { id: 4, title: 'Идиот', author: 'Фёдор Достоевский', year: 1869, genre: 'роман' },
  { id: 5, title: 'Вишнёвый сад', author: 'Антон Чехов', year: 1904, genre: 'пьеса' },
  { id: 6, title: 'Мастер и Маргарита', author: 'Михаил Булгаков', year: 1967, genre: 'роман' },
  { id: 7, title: 'Собачье сердце', author: 'Михаил Булгаков', year: 1925, genre: 'повесть' },
  { id: 8, title: 'Евгений Онегин', author: 'Александр Пушкин', year: 1833, genre: 'поэма' },
];
let nextId = 9;

// Логирование операций в файл
function logOperation(action, details) {
  const line = `[${fmtDate(new Date())}] ${action} ${JSON.stringify(details)}\n`;
  fs.appendFile(LOG_FILE, line, (err) => { if (err) console.error('Ошибка записи лога:', err.message); });
}

app.use(logger);
app.use(express.json());

app.get('/api/books', (req, res) => res.json(queryBooks(books, req.query)));

// Статистика (до /:id!)
app.get('/api/books/stats', (req, res) => {
  const byAuthor = {}, byGenre = {};
  for (const b of books) {
    byAuthor[b.author] = (byAuthor[b.author] || 0) + 1;
    const g = b.genre || 'не указан';
    byGenre[g] = (byGenre[g] || 0) + 1;
  }
  const years = books.map((b) => b.year);
  res.json({
    total: books.length,
    byAuthor,
    byGenre,
    oldestYear: years.length ? Math.min(...years) : null,
    newestYear: years.length ? Math.max(...years) : null,
  });
});

function findBook(req) {
  const book = books.find((b) => b.id === Number(req.params.id));
  if (!book) throw new HttpError(404, 'Книга не найдена');
  return book;
}

const isDuplicate = (title, author, exceptId) =>
  books.some((b) => b.id !== exceptId && b.title.toLowerCase() === title.toLowerCase() && b.author.toLowerCase() === author.toLowerCase());

app.get('/api/books/:id', (req, res) => res.json(findBook(req)));

app.post('/api/books', (req, res) => {
  const data = validateBook(req.body);
  if (isDuplicate(data.title, data.author)) throw new HttpError(409, 'Такая книга уже существует (название + автор)');
  const book = { id: nextId++, ...data };
  books.push(book);
  logOperation('CREATE', book);
  res.status(201).json(book);
});

app.put('/api/books/:id', (req, res) => {
  const book = findBook(req);
  const data = validateBook(req.body, { partial: true });
  const merged = { ...book, ...data };
  if (isDuplicate(merged.title, merged.author, book.id)) throw new HttpError(409, 'Такая книга уже существует (название + автор)');
  Object.assign(book, data);
  logOperation('UPDATE', book);
  res.json(book);
});

app.delete('/api/books/:id', (req, res) => {
  const book = findBook(req);
  books = books.filter((b) => b.id !== book.id);
  logOperation('DELETE', book);
  res.json({ message: `Книга ${book.id} успешно удалена` });
});

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => console.log(`Сервер запущен: http://localhost:${PORT} (лог операций: operations.log)`));
