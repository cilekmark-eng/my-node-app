// Ручная валидация книги (задания 2-4)
const { HttpError } = require('./common');

function validateBook(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Тело запроса должно быть JSON-объектом');
  const maxYear = new Date().getFullYear();
  const fields = ['title', 'author', 'year', 'genre'];

  if (partial) {
    if (!fields.some((f) => body[f] !== undefined)) throw new HttpError(400, 'Нужно передать хотя бы одно поле: title, author, year, genre');
  } else {
    if (body.title === undefined || body.author === undefined || body.year === undefined) {
      throw new HttpError(400, 'Обязательные поля: title, author, year');
    }
  }
  if (body.title !== undefined && (typeof body.title !== 'string' || !body.title.trim())) throw new HttpError(400, 'title не должно быть пустым');
  if (body.author !== undefined && (typeof body.author !== 'string' || !body.author.trim())) throw new HttpError(400, 'author не должно быть пустым');
  if (body.year !== undefined && (!Number.isInteger(body.year) || body.year < 1 || body.year > maxYear)) {
    throw new HttpError(400, `year должно быть целым числом от 1 до ${maxYear}`);
  }
  if (body.genre !== undefined && (typeof body.genre !== 'string' || !body.genre.trim())) throw new HttpError(400, 'genre должно быть непустой строкой');

  const clean = {};
  for (const f of fields) {
    if (body[f] !== undefined) clean[f] = typeof body[f] === 'string' ? body[f].trim() : body[f];
  }
  return clean;
}

module.exports = { validateBook };
