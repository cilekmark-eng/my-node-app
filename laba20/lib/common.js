'use strict';

const GROUP = 'ББМО-01-23';
const STUDENT = 'Чилек Марк Геннадьевич';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function headerValue(value) {
  return Buffer.from(String(value), 'utf8').toString('latin1');
}

function decodeHeaderValue(value) {
  return Buffer.from(String(value), 'latin1').toString('utf8');
}

function mimeType(extension) {
  return MIME[extension] || 'application/octet-stream';
}

function timestamp(date) {
  const d = date || new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function logRequest(method, url, status, withGroup) {
  const prefix = withGroup ? `[${GROUP}] ` : '';
  console.log(`[${timestamp()}] ${prefix}${method} ${url} ${status}`);
}

function htmlPage(title, rows) {
  return [
    '<!DOCTYPE html>',
    '<html lang="ru">',
    '<head>',
    '  <meta charset="utf-8">',
    `  <title>${title}</title>`,
    '</head>',
    '<body>',
    `  <h1>${title}</h1>`,
    ...rows.map((row) => `  <p>${row}</p>`),
    '</body>',
    '</html>',
    ''
  ].join('\n');
}

module.exports = {
  GROUP,
  STUDENT,
  MIME,
  mimeType,
  headerValue,
  decodeHeaderValue,
  timestamp,
  logRequest,
  htmlPage
};
