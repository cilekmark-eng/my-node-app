'use strict';

const http = require('http');

const GROUP = 'ББМО-01-23';
const STUDENT = 'Чилек Марк Геннадьевич';
const PORT = 3000;

function timestamp() {
  const date = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function page(title, lines) {
  const content = lines.map((line) => `<p>${line}</p>`).join('\n');
  return `<!DOCTYPE html>\n<html lang="ru">\n<head><meta charset="utf-8"><title>${title}</title></head>\n` +
    `<body>\n<h1>=== ${title} ===</h1>\n${content}\n</body>\n</html>`;
}

function toText(html) {
  return html
    .replace(/<!DOCTYPE[^>]*>/i, '')
    .replace(/<head>[\s\S]*?<\/head>/i, '')
    .replace(/<[^>]+>/g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
}

const server = http.createServer((request, response) => {
  console.log(`[${timestamp()}] ${request.method} ${request.url}`);

  if (request.method === 'GET' && request.url === '/') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(page('Лабораторная работа №20', [`Группа: ${GROUP}`, `Метод: ${request.method}`, `URL: ${request.url}`]));
    return;
  }

  if (request.method === 'GET' && request.url === '/about') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(page('О студенте', [`Группа: ${GROUP}`, `Студент: ${STUDENT}`]));
    return;
  }

  response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
  response.end(page('404 Not Found', [`Путь ${request.url} не найден`]));
});

async function demo() {
  await new Promise((resolve) => server.listen(PORT, resolve));
  console.log(`Сервер запущен на порту ${PORT}`);

  for (const path of ['/', '/about', '/unknown']) {
    console.log('');
    console.log(`# В браузере: http://localhost:${PORT}${path}`);
    const response = await fetch(`http://localhost:${PORT}${path}`);
    console.log(`HTTP ${response.status} ${response.statusText}`);
    console.log(toText(await response.text()));
  }

  await new Promise((resolve) => server.close(resolve));
}

if (require.main === module) {
  if (process.argv.includes('--demo')) {
    demo();
  } else {
    server.listen(PORT, () => console.log(`Сервер запущен на порту ${PORT}`));
  }
}
