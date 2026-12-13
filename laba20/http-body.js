'use strict';

const http = require('node:http');
const querystring = require('node:querystring');
const { GROUP, logRequest, headerValue } = require('./lib/common');

const PORT = Number(process.env.PORT || 3000);
const MAX_BODY = 1024 * 1024;

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'X-Group': headerValue(GROUP)
  });
  res.end(body);
}

function sendText(res, status, text, type) {
  const body = String(text);
  res.writeHead(status, {
    'Content-Type': type || 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'X-Group': headerValue(GROUP)
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let aborted = false;

    req.on('data', (chunk) => {
      if (aborted) {
        return;
      }
      size += chunk.length;
      if (size > MAX_BODY) {
        aborted = true;
        const error = new Error('Payload Too Large');
        error.code = 'TOO_LARGE';
        reject(error);
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (!aborted) {
        resolve(Buffer.concat(chunks));
      }
    });

    req.on('error', (error) => {
      if (!aborted) {
        reject(error);
      }
    });
  });
}

function handleEcho(req, res, raw) {
  const type = String(req.headers['content-type'] || '').split(';')[0].trim();
  const text = raw.toString('utf8');

  console.log(`  [ББМО-01-23] получено тело: ${raw.length} байт, Content-Type: ${type || 'не указан'}`);

  if (type === 'application/json') {
    let data;
    try {
      data = JSON.parse(text);
    } catch (error) {
      sendJson(res, 400, { error: 'Некорректный JSON', group: GROUP });
      return 400;
    }
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      data.group = GROUP;
    }
    sendJson(res, 200, data);
    return 200;
  }

  if (type === 'application/x-www-form-urlencoded') {
    sendJson(res, 200, querystring.parse(text));
    return 200;
  }

  if (type === 'application/octet-stream') {
    sendJson(res, 200, {
      contentLength: raw.length,
      firstBytes: [...raw.slice(0, 8)],
      group: GROUP
    });
    return 200;
  }

  sendText(res, 200, text);
  return 200;
}

function handleForm(req, res, raw) {
  const params = querystring.parse(raw.toString('utf8'));
  console.log(`  [ББМО-01-23] форма: ${raw.length} байт, полей: ${Object.keys(params).length}`);
  sendJson(res, 200, params);
  return 200;
}

const server = http.createServer((req, res) => {
  if (req.url !== '/echo' && req.url !== '/form') {
    sendText(res, 404, `Путь ${req.url} не найден`);
    logRequest(req.method, req.url, 404, true);
    return;
  }

  if (req.method !== 'POST') {
    sendText(res, 405, '405 Method Not Allowed');
    logRequest(req.method, req.url, 405, true);
    return;
  }

  readBody(req)
    .then((raw) => {
      const status = req.url === '/echo' ? handleEcho(req, res, raw) : handleForm(req, res, raw);
      logRequest(req.method, req.url, status, true);
    })
    .catch((error) => {
      if (error.code === 'TOO_LARGE') {
        console.log(`  [ББМО-01-23] превышен лимит тела: больше ${MAX_BODY} байт`);
        sendText(res, 413, '413 Payload Too Large');
        logRequest(req.method, req.url, 413, true);
        return;
      }
      sendText(res, 500, '500 Internal Server Error');
      logRequest(req.method, req.url, 500, true);
    });
});

server.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
  console.log(`Группа: ${GROUP}`);
  console.log(`POST http://localhost:${PORT}/echo`);
  console.log(`POST http://localhost:${PORT}/form`);
});
