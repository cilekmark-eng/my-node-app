'use strict';

const http = require('http');

const GROUP = 'ББМО-01-23';
const PORT = 3000;
const LIMIT = 1024 * 1024;

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;

    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > LIMIT) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });

    request.on('end', () => {
      if (tooLarge) {
        const error = new Error('Payload Too Large');
        error.statusCode = 413;
        error.size = size;
        reject(error);
        return;
      }
      resolve({ buffer: Buffer.concat(chunks), size });
    });

    request.on('error', reject);
  });
}

function parseBody(buffer, contentType) {
  const text = buffer.toString('utf8');
  if (contentType.includes('application/json')) {
    return { type: 'json', value: JSON.parse(text || '{}') };
  }
  if (contentType.includes('application/x-www-form-urlencoded')) {
    return { type: 'form', value: Object.fromEntries(new URLSearchParams(text)) };
  }
  if (contentType.includes('application/octet-stream')) {
    return { type: 'binary', value: buffer };
  }
  return { type: 'text', value: text };
}

function send(response, status, contentType, body) {
  response.writeHead(status, { 'Content-Type': contentType });
  response.end(body);
}

const server = http.createServer(async (request, response) => {
  const isPost = request.method === 'POST' && (request.url === '/echo' || request.url === '/form');

  if (!isPost) {
    send(response, 404, 'text/plain; charset=utf-8', '404 Not Found');
    return;
  }

  try {
    const { buffer, size } = await readBody(request);
    console.log(`[BODY] ${request.url} размер тела: ${size} байт`);

    const contentType = request.headers['content-type'] || 'text/plain';
    const parsed = parseBody(buffer, contentType);

    if (request.url === '/form') {
      send(response, 200, 'application/json; charset=utf-8', JSON.stringify(parsed.value, null, 2));
      return;
    }

    if (parsed.type === 'json') {
      const body = { ...parsed.value, group: GROUP };
      send(response, 200, 'application/json; charset=utf-8', JSON.stringify(body, null, 2));
      return;
    }

    if (parsed.type === 'binary') {
      send(response, 200, 'application/octet-stream', parsed.value);
      return;
    }

    send(response, 200, 'text/plain; charset=utf-8', parsed.value);
  } catch (error) {
    const status = error.statusCode || 400;
    console.log(`[BODY] ${request.url} размер тела: ${error.size} байт → ${status} Payload Too Large`);
    send(response, status, 'text/plain; charset=utf-8', `${status} Payload Too Large`);
  }
});

async function demo() {
  await new Promise((resolve) => server.listen(PORT, resolve));
  console.log(`Сервер запущен на порту ${PORT}`);

  console.log('');
  console.log('# POST /echo с JSON');
  console.log(`$ curl -X POST http://localhost:${PORT}/echo -H "Content-Type: application/json" -d '{"message": "Hello"}'`);
  let response = await fetch(`http://localhost:${PORT}/echo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Hello' }),
  });
  console.log(await response.text());

  console.log('');
  console.log('# POST /echo с text/plain');
  console.log(`$ curl -X POST http://localhost:${PORT}/echo -H "Content-Type: text/plain" -d 'Hello, world!'`);
  response = await fetch(`http://localhost:${PORT}/echo`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: 'Hello, world!',
  });
  console.log(await response.text());

  console.log('');
  console.log('# POST /form');
  console.log(`$ curl -X POST http://localhost:${PORT}/form -d 'name=Иван&group=ББМО-01-23'`);
  response = await fetch(`http://localhost:${PORT}/form`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'name=Иван&group=ББМО-01-23',
  });
  console.log(await response.text());

  console.log('');
  console.log('# Превышение размера (1 МБ)');
  console.log(`$ curl -X POST http://localhost:${PORT}/echo -H "Content-Type: application/json" -d @large-file.json`);
  const large = JSON.stringify({ data: 'x'.repeat(LIMIT) });
  response = await fetch(`http://localhost:${PORT}/echo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: large,
  });
  console.log(await response.text());

  await new Promise((resolve) => server.close(resolve));
}

if (require.main === module) {
  if (process.argv.includes('--demo')) {
    demo();
  } else {
    server.listen(PORT, () => console.log(`Сервер запущен на порту ${PORT}`));
  }
}
