const express = require('express');
const { HttpError, notFound, errorHandler } = require('./lib/common');
const { validateBook } = require('./lib/validate');

const app = express();
const PORT = 3000;

let books = [
  { id: 1, title: 'Война и мир', author: 'Толстой', year: 1869 },
  { id: 2, title: 'Анна Каренина', author: 'Толстой', year: 1877 },
  { id: 3, title: 'Преступление и наказание', author: 'Достоевский', year: 1866 },
];
let nextId = 4;

app.use(express.json());

app.get('/api/books', (req, res) => res.json(books));

app.get('/api/books/search', (req, res) => {
  const { author } = req.query;
  if (!author) throw new HttpError(400, 'Параметр author обязателен');
  res.json(books.filter((b) => b.author.toLowerCase().includes(String(author).toLowerCase())));
});

function findBook(req) {
  const book = books.find((b) => b.id === Number(req.params.id));
  if (!book) throw new HttpError(404, 'Книга не найдена');
  return book;
}

app.get('/api/books/:id', (req, res) => res.json(findBook(req)));

app.post('/api/books', (req, res) => {
  const data = validateBook(req.body);
  const book = { id: nextId++, ...data };
  books.push(book);
  res.status(201).json(book);
});

app.put('/api/books/:id', (req, res) => {
  const book = findBook(req);
  Object.assign(book, validateBook(req.body, { partial: true }));
  res.json(book);
});

app.delete('/api/books/:id', (req, res) => {
  const book = findBook(req);
  books = books.filter((b) => b.id !== book.id);
  res.json({ message: `Книга ${book.id} успешно удалена` });
});

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => console.log(`Сервер запущен: http://localhost:${PORT}`));
