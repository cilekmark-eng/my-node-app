// Фильтрация, поиск, сортировка и пагинация списка книг (задания 4-5)
const { HttpError } = require('./common');

const SORT_FIELDS = ['id', 'title', 'author', 'year', 'genre'];

function intParam(value, name, { min = 0, max = Infinity, def } = {}) {
  if (value === undefined || value === '') return def;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${name} должно быть целым числом (${min}..${max === Infinity ? '∞' : max})`);
  return n;
}

function queryBooks(books, q) {
  const limit = intParam(q.limit, 'limit', { min: 1, max: 100, def: 10 });
  const page = intParam(q.page, 'page', { min: 1, def: 1 });
  const year = intParam(q.year, 'year', { min: 1 });
  const yearFrom = intParam(q.yearFrom, 'yearFrom', { min: 1 });
  const yearTo = intParam(q.yearTo, 'yearTo', { min: 1 });

  let result = books.slice();
  const lc = (s) => String(s).toLowerCase();

  if (q.author) result = result.filter((b) => lc(b.author).includes(lc(q.author)));
  if (q.genre) result = result.filter((b) => lc(b.genre || '') === lc(q.genre));
  if (year !== undefined) result = result.filter((b) => b.year === year);
  if (yearFrom !== undefined) result = result.filter((b) => b.year >= yearFrom);
  if (yearTo !== undefined) result = result.filter((b) => b.year <= yearTo);
  if (q.search) {
    const s = lc(q.search);
    result = result.filter((b) => lc(b.title).includes(s) || lc(b.author).includes(s));
  }

  if (q.sort) {
    const rules = String(q.sort).split(',').map((r) => ({ field: r.replace(/^-/, ''), dir: r.startsWith('-') ? -1 : 1 }));
    for (const r of rules) {
      if (!SORT_FIELDS.includes(r.field)) throw new HttpError(400, `Сортировка по полю "${r.field}" не поддерживается`);
    }
    result.sort((a, b) => {
      for (const { field, dir } of rules) {
        const x = a[field] ?? '', y = b[field] ?? '';
        const cmp = typeof x === 'string' ? x.localeCompare(y, 'ru') : x - y;
        if (cmp !== 0) return cmp * dir;
      }
      return 0;
    });
  }

  const total = result.length;
  const start = (page - 1) * limit;
  return { total, page, limit, pages: Math.ceil(total / limit), data: result.slice(start, start + limit) };
}

module.exports = { queryBooks };
