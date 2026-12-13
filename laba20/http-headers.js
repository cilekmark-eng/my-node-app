'use strict';

const http = require('node:http');
const { GROUP, htmlPage, logRequest, headerValue, decodeHeaderValue } = require('./lib/common');

const PORT = Number(process.env.PORT || 3000);

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'X-Powered-By': 'Node.js',
    'X-Group': headerValue(GROUP)
  });
  res.end(body);
}

function sendHtml(res, status, title, rows) {
  const body = htmlPage(title, rows);
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function handleHeaders(req, res) {
  sendJson(res, 200, {
    headers: req.headers,
    method: req.method,
    url: req.url,
    httpVersion: req.httpVersion
  });
}

function handleHeadersSet(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Powered-By', 'Node.js');
  res.setHeader('X-Group', headerValue(GROUP));
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('X-Debug', 'temporary');

  const before = res.getHeader('X-Debug');
  res.removeHeader('X-Debug');
  const after = res.hasHeader('X-Debug');

  const body = htmlPage('=== Установленные заголовки ===', [
    `Content-Type: ${res.getHeader('Content-Type')}`,
    `X-Powered-By: ${res.getHeader('X-Powered-By')}`,
    `X-Group: ${decodeHeaderValue(res.getHeader('X-Group'))}`,
    `Cache-Control: ${res.getHeader('Cache-Control')}`,
    `getHeader('X-Debug') до удаления: ${before}`,
    `hasHeader('X-Debug') после удаления: ${after}`
  ]);
  res.writeHead(200);
  res.end(body);
}

function handleHeadersCheck(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Group', headerValue(GROUP));

  sendJson(res, 200, {
    hasContentType: res.hasHeader('Content-Type'),
    hasXGroup: res.hasHeader('X-Group'),
    hasUnknown: res.hasHeader('X-Unknown')
  });
}

const routes = {
  '/headers': handleHeaders,
  '/headers/set': handleHeadersSet,
  '/headers/check': handleHeadersCheck
};

const server = http.createServer((req, res) => {
  const handler = routes[req.url];
  let status = 200;

  if (handler) {
    handler(req, res);
  } else {
    status = 404;
    sendHtml(res, 404, '=== 404 Not Found ===', [`Путь ${req.url} не найден`]);
  }

  logRequest(req.method, req.url, status);
});

server.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
  console.log(`Группа: ${GROUP}`);
  console.log(`GET http://localhost:${PORT}/headers`);
});
