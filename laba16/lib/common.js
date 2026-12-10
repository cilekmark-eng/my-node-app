// Общие middleware и утилиты
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const pad = (n) => String(n).padStart(2, '0');
const fmtDate = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

// Логирование: [2024-01-15 14:30:25] GET /books 200 - 15ms
function logger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const end = Date.now();
    console.log(
      `[${fmtDate(new Date(start))}] ${req.method} ${req.originalUrl} ${res.statusCode} - ${end - start}ms ` +
      `(начало: ${fmtDate(new Date(start))}, конец: ${fmtDate(new Date(end))})`
    );
  });
  next();
}

function notFound(req, res, next) {
  next(new HttpError(404, 'Маршрут не найден'));
}

// Централизованная обработка ошибок
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || err.statusCode || 500;
  let message = status < 500 ? err.message : 'Внутренняя ошибка сервера';
  if (err.type === 'entity.parse.failed') { status = 400; message = 'Невалидный JSON'; }
  if (status >= 500) console.error(err);
  res.status(status).json({ error: message, status });
}

module.exports = { HttpError, asyncHandler, logger, notFound, errorHandler, fmtDate };
