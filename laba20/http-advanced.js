'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const GROUP = 'ББМО-01-23';
// Значение HTTP-заголовка должно быть в Latin-1: кириллица в X-Group недопустима.
const GROUP_HEADER = 'BBMO-01-23';
const PORT = 3000;
const HTTPS_PORT = 3443;
const PUBLIC_DIR = path.join(__dirname, 'public');
const LOG_FILE = path.join(__dirname, 'access.log');
const BIG_FILE = path.join(__dirname, 'big-file.bin');
const CERT_FILE = path.join(__dirname, 'certs', 'cert.pem');
const KEY_FILE = path.join(__dirname, 'certs', 'key.pem');
const CACHE_TTL = 60 * 1000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.bin': 'application/octet-stream',
};

const metrics = { total: 0, byMethod: {}, byStatus: {}, startedAt: Date.now() };
const cache = new Map();
const cachedData = { value: 1 };
const demoLogLines = [];
let demoMode = false;

function timestamp() {
  const date = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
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

function groupHeader(request, response, next) {
  response.setHeader('X-Group', GROUP_HEADER);
  next();
}

function requestLogger(request, response, next) {
  response.on('finish', () => {
    metrics.total += 1;
    metrics.byMethod[request.method] = (metrics.byMethod[request.method] || 0) + 1;
    metrics.byStatus[response.statusCode] = (metrics.byStatus[response.statusCode] || 0) + 1;

    const line = `[${timestamp()}] [${GROUP}] ${request.method} ${request.url} ${response.statusCode}`;
    fs.appendFileSync(LOG_FILE, `${line}\n`, 'utf8');
    if (demoMode) {
      demoLogLines.push(line);
    } else {
      console.log(line);
    }
  });
  next();
}

function cacheMiddleware(request, response, next) {
  const isCacheable = request.method === 'GET' &&
    !request.url.startsWith('/stream') &&
    !request.url.startsWith('/metrics') &&
    !request.headers['if-none-match'] &&
    !request.headers['if-modified-since'];

  if (!isCacheable) {
    next();
    return;
  }

  const entry = cache.get(request.url);
  if (entry && entry.expires > Date.now()) {
    response.writeHead(entry.status, { ...entry.headers, 'X-Cache': 'HIT', 'X-Group': GROUP_HEADER });
    response.end(entry.body);
    return;
  }

  response.setHeader('X-Cache', 'MISS');
  response.setHeader('Cache-Control', 'max-age=60');

  const chunks = [];
  const originalWrite = response.write.bind(response);
  const originalEnd = response.end.bind(response);

  response.write = (chunk, ...args) => {
    if (chunk) {
      chunks.push(Buffer.from(chunk));
    }
    return originalWrite(chunk, ...args);
  };

  response.end = (chunk, ...args) => {
    if (chunk) {
      chunks.push(Buffer.from(chunk));
    }
    const headers = { ...response.getHeaders() };
    delete headers['x-cache'];
    cache.set(request.url, {
      status: response.statusCode,
      headers,
      body: Buffer.concat(chunks),
      expires: Date.now() + CACHE_TTL,
    });
    return originalEnd(chunk, ...args);
  };

  next();
}

function staticMiddleware(request, response, next) {
  const rawPath = request.url.split('?')[0];

  if (!rawPath.startsWith('/static/')) {
    next();
    return;
  }

  const relative = decodeURIComponent(rawPath.slice('/static/'.length));
  if (relative.includes('..')) {
    response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('403 Forbidden');
    return;
  }

  const filePath = path.normalize(path.join(PUBLIC_DIR, relative));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    response.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('403 Forbidden');
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (error || !stats.isFile()) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('404 Not Found');
      return;
    }

    const etag = `"${crypto.createHash('md5').update(`${stats.mtimeMs}-${stats.size}`).digest('hex').slice(0, 12)}"`;
    const lastModified = stats.mtime.toUTCString();
    const ifNoneMatch = request.headers['if-none-match'];
    const ifModifiedSince = request.headers['if-modified-since'];
    const notModified = ifNoneMatch === etag ||
      (ifModifiedSince && new Date(ifModifiedSince) >= new Date(lastModified));

    if (notModified) {
      response.writeHead(304, { ETag: etag, 'Last-Modified': lastModified });
      response.end();
      return;
    }

    const mime = MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    response.writeHead(200, {
      'Content-Type': mime,
      ETag: etag,
      'Last-Modified': lastModified,
      'Cache-Control': 'max-age=60',
    });
    fs.createReadStream(filePath).pipe(response);
  });
}

function streamRoute(request, response) {
  const stats = fs.statSync(BIG_FILE);
  response.writeHead(200, {
    'Content-Type': 'application/octet-stream',
    'Content-Length': stats.size,
  });

  let sent = 0;
  let nextProgress = 25;
  const stream = fs.createReadStream(BIG_FILE);

  stream.on('data', (chunk) => {
    sent += chunk.length;
    const percent = Math.floor((sent / stats.size) * 100);
    if (percent >= nextProgress) {
      console.log(`[STREAM] ${sent} / ${stats.size} байт (${percent}%)`);
      nextProgress += 25;
    }
  });

  stream.on('error', () => {
    response.destroy();
  });

  stream.pipe(response);
}

function routesMiddleware(request, response, next) {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (request.method === 'GET' && url.pathname === '/') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end('<!DOCTYPE html>\n<html lang="ru">\n<head><meta charset="utf-8"><title>HTTP advanced</title></head>\n' +
      `<body>\n<h1>=== HTTP-сервер работает! ===</h1>\n<p>Группа: ${GROUP}</p>\n</body>\n</html>`);
    return;
  }

  if (request.method === 'GET' && url.pathname === '/metrics') {
    const body = {
      group: GROUP,
      total: metrics.total,
      byMethod: metrics.byMethod,
      byStatus: metrics.byStatus,
      uptime: Math.round((Date.now() - metrics.startedAt) / 1000),
    };
    response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(body, null, 2));
    return;
  }

  if (request.method === 'GET' && url.pathname === '/stream') {
    streamRoute(request, response);
    return;
  }

  if (request.method === 'GET' && url.pathname === '/cached-data') {
    response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify({ group: GROUP, value: cachedData.value, cachedAt: timestamp() }, null, 2));
    return;
  }

  if (request.method === 'POST' && url.pathname === '/cached-data') {
    cachedData.value += 1;
    cache.clear();
    response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify({ group: GROUP, value: cachedData.value, cacheCleared: true }, null, 2));
    return;
  }

  next();
}

function notFoundMiddleware(request, response) {
  response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end(`404 Not Found: ${request.url}`);
}

const middleware = [groupHeader, requestLogger, cacheMiddleware, staticMiddleware, routesMiddleware, notFoundMiddleware];

function run(request, response, index = 0) {
  const current = middleware[index];
  if (!current) {
    return;
  }
  try {
    current(request, response, () => run(request, response, index + 1));
  } catch (error) {
    if (!response.headersSent) {
      response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    response.end('500 Internal Server Error');
  }
}

const httpServer = http.createServer(run);

const httpsServer = https.createServer(
  { key: fs.readFileSync(KEY_FILE), cert: fs.readFileSync(CERT_FILE) },
  (request, response) => {
    response.setHeader('X-Group', GROUP_HEADER);
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end('<!DOCTYPE html>\n<html lang="ru">\n<head><meta charset="utf-8"><title>HTTPS</title></head>\n' +
      `<body>\n<h1>=== HTTPS работает! ===</h1>\n<p>Группа: ${GROUP}</p>\n</body>\n</html>`);
  },
);

httpServer.on('error', (error) => console.error(`[ERROR] HTTP: ${error.message}`));
httpsServer.on('error', (error) => console.error(`[ERROR] HTTPS: ${error.message}`));
httpServer.on('clientError', (error, socket) => {
  socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});

function ensureBigFile() {
  if (!fs.existsSync(BIG_FILE)) {
    fs.writeFileSync(BIG_FILE, crypto.randomBytes(2 * 1024 * 1024));
  }
}

function startServers() {
  ensureBigFile();
  return Promise.all([
    new Promise((resolve) => httpServer.listen(PORT, resolve)),
    new Promise((resolve) => httpsServer.listen(HTTPS_PORT, resolve)),
  ]).then(() => {
    console.log(`[INFO] HTTP-сервер запущен на порту ${PORT}`);
    console.log(`[INFO] HTTPS-сервер запущен на порту ${HTTPS_PORT}`);
    console.log(`[INFO] Группа: ${GROUP}`);
  });
}

function shutdown(signal) {
  console.log('');
  console.log(`[INFO] Получен ${signal}. Завершение работы...`);
  return Promise.all([
    new Promise((resolve) => httpServer.close(() => {
      console.log('[INFO] HTTP-сервер остановлен');
      resolve();
    })),
    new Promise((resolve) => httpsServer.close(() => {
      console.log('[INFO] HTTPS-сервер остановлен');
      resolve();
    })),
  ]);
}

async function showCache(label) {
  const response = await fetch(`http://localhost:${PORT}/cached-data`);
  const body = await response.json();
  console.log(`${label}: X-Cache: ${response.headers.get('x-cache')}, Cache-Control: ${response.headers.get('cache-control')}`);
  console.log(JSON.stringify(body));
}

async function demo() {
  demoMode = true;
  fs.writeFileSync(LOG_FILE, '', 'utf8');
  await startServers();

  console.log('');
  console.log('# Статика');
  console.log(`$ curl http://localhost:${PORT}/static/index.html`);
  let response = await fetch(`http://localhost:${PORT}/static/index.html`);
  const html = await response.text();
  console.log(html.split('\n').slice(0, 3).join('\n'));
  console.log('...');

  console.log('');
  console.log('# Кэширование статики');
  console.log(`$ curl -I http://localhost:${PORT}/static/style.css`);
  response = await fetch(`http://localhost:${PORT}/static/style.css`, { method: 'HEAD' });
  const etag = response.headers.get('etag');
  console.log(`HTTP/1.1 ${response.status} ${response.statusText}`);
  for (const name of ['content-type', 'cache-control', 'etag']) {
    console.log(`${name}: ${response.headers.get(name)}`);
  }

  console.log('');
  console.log(`$ curl -I http://localhost:${PORT}/static/style.css -H 'If-None-Match: ${etag}'`);
  response = await fetch(`http://localhost:${PORT}/static/style.css`, { headers: { 'If-None-Match': etag } });
  console.log(`HTTP/1.1 ${response.status} ${response.statusText}`);

  console.log('');
  console.log('# Защита от path traversal');
  console.log(`$ curl http://localhost:${PORT}/static/../secret.txt`);
  const traversalStatus = await new Promise((resolve, reject) => {
    const request = http.request({ host: 'localhost', port: PORT, path: '/static/../secret.txt' }, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    request.on('error', reject);
    request.end();
  });
  console.log(`${traversalStatus} ${traversalStatus === 403 ? 'Forbidden' : 'Not Found'}`);

  console.log('');
  console.log('# Кэширование GET-запросов (60 секунд)');
  await showCache('1-й запрос');
  await showCache('2-й запрос');
  console.log(`$ curl -X POST http://localhost:${PORT}/cached-data`);
  response = await fetch(`http://localhost:${PORT}/cached-data`, { method: 'POST' });
  console.log(await response.text());
  await showCache('После изменения');

  console.log('');
  console.log('# Стриминг');
  console.log(`$ curl http://localhost:${PORT}/stream > big-file.zip`);
  const received = await new Promise((resolve, reject) => {
    const request = http.get({ host: 'localhost', port: PORT, path: '/stream' }, (res) => {
      let bytes = 0;
      res.on('data', (chunk) => {
        bytes += chunk.length;
      });
      res.on('end', () => resolve(bytes));
    });
    request.on('error', reject);
  });
  console.log(`[CLIENT] получено ${received} байт`);

  console.log('');
  console.log('# HTTPS');
  console.log(`$ curl -k https://localhost:${HTTPS_PORT}/`);
  const httpsBody = await new Promise((resolve, reject) => {
    https.get({ hostname: 'localhost', port: HTTPS_PORT, path: '/', rejectUnauthorized: false }, (res) => {
      let text = '';
      res.on('data', (chunk) => {
        text += chunk;
      });
      res.on('end', () => resolve(text));
    }).on('error', reject);
  });
  console.log(toText(httpsBody));

  console.log('');
  console.log('# Метрики');
  console.log(`$ curl http://localhost:${PORT}/metrics`);
  response = await fetch(`http://localhost:${PORT}/metrics`);
  console.log(await response.text());

  console.log('');
  console.log('# Логи (access.log)');
  const logLines = fs.readFileSync(LOG_FILE, 'utf8').trim().split('\n');
  logLines.slice(-8).forEach((line) => console.log(line));

  await shutdown('SIGINT (демонстрация)');
}

if (require.main === module) {
  process.on('SIGINT', () => {
    shutdown('SIGINT');
  });

  if (process.argv.includes('--demo')) {
    demo();
  } else {
    startServers();
  }
}
