'use strict';

const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { GROUP, mimeType, timestamp, htmlPage, headerValue } = require('./lib/common');
const { createSelfSignedCertificate } = require('./lib/selfsigned');

const PORT = Number(process.env.PORT || 3000);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);
const CACHE_TTL = 60 * 1000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const TMP_DIR = path.join(__dirname, 'tmp');
const STREAM_FILE = path.join(TMP_DIR, 'big-file.bin');
const LOG_FILE = path.join(__dirname, 'access.log');

const startedAt = Date.now();
const cache = new Map();
const metrics = {
  total: 0,
  byMethod: {},
  byStatus: {},
  cached: 0,
  notModified: 0,
  forbidden: 0
};

function ensureDirs() {
  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });
  if (!fs.existsSync(STREAM_FILE)) {
    fs.writeFileSync(STREAM_FILE, Buffer.alloc(2 * 1024 * 1024, 0x41));
  }
}

function info(message) {
  console.log(`[INFO] ${message}`);
}

function sendText(res, status, text) {
  const body = String(text);
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function accessLog(req, status) {
  const line = `[${timestamp()}] [${GROUP}] ${req.method} ${req.url} ${status}\n`;
  process.stdout.write(line);
  fs.appendFileSync(LOG_FILE, line, 'utf8');
}

function groupHeader(req, res, next) {
  res.setHeader('X-Group', headerValue(GROUP));
  next();
}

function metricsMiddleware(req, res, next) {
  metrics.total += 1;
  metrics.byMethod[req.method] = (metrics.byMethod[req.method] || 0) + 1;
  res.on('finish', () => {
    const code = String(res.statusCode);
    metrics.byStatus[code] = (metrics.byStatus[code] || 0) + 1;
  });
  next();
}

function logMiddleware(req, res, next) {
  res.on('finish', () => accessLog(req, res.statusCode));
  next();
}

function cacheMiddleware(req, res, next) {
  if (req.method !== 'GET') {
    cache.clear();
    next();
    return;
  }

  const conditional = req.headers['if-none-match'] || req.headers['if-modified-since'];
  if (req.url.split('?')[0] === '/stream' || conditional) {
    next();
    return;
  }

  res.setHeader('Cache-Control', 'max-age=60');

  const hit = cache.get(req.url);
  if (hit && hit.expires > Date.now()) {
    metrics.cached += 1;
    res.setHeader('X-Cache', 'HIT');
    res.writeHead(hit.status, hit.headers);
    res.end(hit.body);
    return;
  }

  res.setHeader('X-Cache', 'MISS');
  const chunks = [];
  const originalWrite = res.write.bind(res);
  const originalEnd = res.end.bind(res);

  res.write = (chunk, encoding, callback) => {
    if (chunk && typeof chunk !== 'function') {
      chunks.push(Buffer.from(chunk));
    }
    return originalWrite(chunk, encoding, callback);
  };

  res.end = (chunk, encoding, callback) => {
    if (chunk && typeof chunk !== 'function') {
      chunks.push(Buffer.from(chunk));
    }
    if (res.statusCode === 200) {
      const headers = Object.assign({}, res.getHeaders());
      delete headers['x-cache'];
      cache.set(req.url, {
        status: res.statusCode,
        headers,
        body: Buffer.concat(chunks),
        expires: Date.now() + CACHE_TTL
      });
    }
    return originalEnd(chunk, encoding, callback);
  };

  next();
}

function staticMiddleware(req, res, next) {
  const rawPath = req.url.split('?')[0];
  if (!rawPath.startsWith('/static/')) {
    next();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendText(res, 405, '405 Method Not Allowed');
    return;
  }

  const relative = decodeURIComponent(rawPath.slice('/static/'.length));
  const filePath = path.resolve(PUBLIC_DIR, relative);
  const inside = path.relative(PUBLIC_DIR, filePath);

  if (inside.startsWith('..') || path.isAbsolute(inside)) {
    metrics.forbidden += 1;
    info(`path traversal заблокирован: ${req.url}`);
    sendText(res, 403, '403 Forbidden');
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (error || !stats.isFile()) {
      sendText(res, 404, '404 Not Found');
      return;
    }

    const etag = `"${crypto.createHash('sha1')
      .update(`${stats.size}-${stats.mtimeMs}`)
      .digest('hex')
      .slice(0, 12)}"`;
    const lastModified = stats.mtime.toUTCString();
    const byEtag = req.headers['if-none-match'];
    const since = req.headers['if-modified-since'];

    res.setHeader('ETag', etag);
    res.setHeader('Last-Modified', lastModified);
    res.setHeader('Content-Type', mimeType(path.extname(filePath).toLowerCase()));

    if ((byEtag && byEtag === etag) || (since && new Date(since) >= stats.mtime)) {
      metrics.notModified += 1;
      res.writeHead(304);
      res.end();
      return;
    }

    res.writeHead(200, { 'Content-Length': stats.size });
    fs.createReadStream(filePath).pipe(res);
  });
}

function streamMiddleware(req, res, next) {
  if (req.url.split('?')[0] !== '/stream') {
    next();
    return;
  }

  const stats = fs.statSync(STREAM_FILE);
  res.writeHead(200, {
    'Content-Type': 'application/octet-stream',
    'Content-Length': stats.size,
    'Content-Disposition': 'attachment; filename="big-file.bin"'
  });

  let sent = 0;
  const stream = fs.createReadStream(STREAM_FILE);
  stream.on('data', (chunk) => {
    sent += chunk.length;
    const percent = Math.floor((sent / stats.size) * 100);
    if (percent % 25 === 0) {
      info(`стриминг /stream: ${percent}%`);
    }
  });
  stream.on('end', () => info(`стриминг /stream завершён: ${sent} байт`));
  stream.pipe(res);
}

function apiMiddleware(req, res, next) {
  const pathname = req.url.split('?')[0];

  if (pathname === '/metrics' && req.method === 'GET') {
    sendJson(res, 200, {
      group: GROUP,
      total: metrics.total,
      byMethod: metrics.byMethod,
      byStatus: metrics.byStatus,
      cache: { size: cache.size, hits: metrics.cached, notModified: metrics.notModified, forbidden: metrics.forbidden },
      streamFile: `${fs.statSync(STREAM_FILE).size} байт`,
      uptime: Math.round((Date.now() - startedAt) / 1000)
    });
    return;
  }

  if (pathname === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(htmlPage('=== HTTP-сервер ЛР20 ===', [
      `Группа: ${GROUP}`,
      'Middleware: ' + middleware.length,
      'HTTPS: порт ' + HTTPS_PORT,
      'Статика: /static/index.html',
      'Метрики: /metrics',
      'Стриминг: /stream'
    ]));
    return;
  }

  next();
}

function notFound(req, res) {
  sendText(res, 404, '404 Not Found');
}

function errorHandler(error, req, res) {
  console.error(`[ERROR] ${error.message}`);
  if (!res.headersSent) {
    sendText(res, 500, '500 Internal Server Error');
  } else {
    res.end();
  }
}

const middleware = [
  groupHeader,
  metricsMiddleware,
  logMiddleware,
  cacheMiddleware,
  staticMiddleware,
  streamMiddleware,
  apiMiddleware
];

function run(req, res) {
  let index = 0;
  function next(error) {
    if (error) {
      errorHandler(error, req, res);
      return;
    }
    const layer = middleware[index];
    index += 1;
    if (!layer) {
      notFound(req, res);
      return;
    }
    try {
      layer(req, res, next);
    } catch (caught) {
      next(caught);
    }
  }
  next();
}

ensureDirs();

const server = http.createServer(run);
server.on('clientError', (error, socket) => {
  info(`clientError: ${error.code}`);
  socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});
server.on('error', (error) => console.error(`[ERROR] сервер: ${error.message}`));

const { key, cert } = createSelfSignedCertificate({ commonName: 'localhost' });
const httpsServer = https.createServer({ key, cert }, run);
httpsServer.on('error', (error) => console.error(`[ERROR] https: ${error.message}`));

server.listen(PORT, () => info(`HTTP-сервер запущен на порту ${PORT}`));
httpsServer.listen(HTTPS_PORT, () => info(`HTTPS-сервер запущен на порту ${HTTPS_PORT}`));
info(`Группа: ${GROUP}`);
info(`Статика: ${PUBLIC_DIR}`);

function shutdown() {
  info('Получен SIGINT, завершение работы...');
  server.close();
  httpsServer.close();
  setTimeout(() => {
    info('Серверы остановлены, кэш очищен');
    process.exit(0);
  }, 200);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('message', (message) => {
  if (message === 'shutdown') shutdown();
});
