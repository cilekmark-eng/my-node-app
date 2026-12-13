'use strict';

const http = require('node:http');
const { GROUP, STUDENT, htmlPage, logRequest, headerValue } = require('./lib/common');

const PORT = Number(process.env.PORT || 3000);

function sendHtml(res, status, title, rows) {
  const body = htmlPage(title, rows);
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'X-Group': headerValue(GROUP)
  });
  res.end(body);
}

const routes = {
  '/': (req, res) => {
    sendHtml(res, 200, '=== Лабораторная работа №20 ===', [
      `Группа: ${GROUP}`,
      `Метод: ${req.method}`,
      `URL: ${req.url}`
    ]);
  },
  '/about': (req, res) => {
    sendHtml(res, 200, '=== О студенте ===', [
      `Группа: ${GROUP}`,
      `Студент: ${STUDENT}`
    ]);
  }
};

const server = http.createServer((req, res) => {
  const handler = routes[req.url];
  let status = 200;

  if (handler) {
    handler(req, res);
  } else {
    status = 404;
    sendHtml(res, 404, '=== 404 Not Found ===', [
      `Путь ${req.url} не найден`
    ]);
  }

  logRequest(req.method, req.url, status);
});

server.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
  console.log(`Группа: ${GROUP}`);
  console.log(`http://localhost:${PORT}/`);
});
