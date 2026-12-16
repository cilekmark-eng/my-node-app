'use strict';

const http = require('http');

const GROUP = 'BBMO-01-23';
// HTTP header values allow only Latin-1, so a Cyrillic group cannot be sent in X-Group.
// For the header we use the Latin spelling of the group; Cyrillic stays in the response bodies.
const GROUP_HEADER = 'BBMO-01-23';
const PORT = 3000;

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  const isRead = request.method === 'GET' || request.method === 'HEAD';

  if (isRead && url.pathname === '/headers') {
    const body = {
      headers: request.headers,
      method: request.method,
      url: request.url,
      httpVersion: request.httpVersion,
    };
    response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(body, null, 2));
    return;
  }

  if (isRead && url.pathname === '/headers/set') {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.setHeader('X-Powered-By', 'Node.js');
    response.setHeader('X-Group', GROUP_HEADER);
    response.setHeader('Cache-Control', 'no-cache');
    response.setHeader('X-Temp', 'remove-me');
    console.log(`[setHeader] X-Temp: ${response.getHeader('x-temp')}`);
    console.log(`[hasHeader] x-temp: ${response.hasHeader('x-temp')}`);
    response.removeHeader('X-Temp');
    console.log('[removeHeader] X-Temp removed');
    console.log(`[hasHeader] x-temp after removal: ${response.hasHeader('x-temp')}`);
    console.log(`[getHeader] x-group: ${response.getHeader('x-group')}`);
    response.writeHead(200);
    response.end('<!DOCTYPE html>\n<html lang="en">\n<head><meta charset="utf-8"><title>Headers</title></head>\n' +
      `<body>\n<h1>Custom headers are set</h1>\n<p>Group: ${GROUP}</p>\n</body>\n</html>`);
    return;
  }

  if (isRead && url.pathname === '/headers/check') {
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('X-Group', GROUP_HEADER);
    const body = {
      hasContentType: response.hasHeader('content-type'),
      hasXGroup: response.hasHeader('x-group'),
      hasUnknown: response.hasHeader('x-unknown'),
    };
    response.writeHead(200);
    response.end(JSON.stringify(body, null, 2));
    return;
  }

  response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end('404 Not Found');
});

function printHeaders(headers) {
  for (const name of ['content-type', 'x-powered-by', 'x-group', 'cache-control']) {
    if (headers.has(name)) {
      console.log(`${name}: ${headers.get(name)}`);
    }
  }
}

async function demo() {
  await new Promise((resolve) => server.listen(PORT, resolve));
  console.log(`Server started on port ${PORT}`);

  console.log('');
  console.log('# Request: GET /headers');
  console.log(`$ curl http://localhost:${PORT}/headers`);
  let response = await fetch(`http://localhost:${PORT}/headers`);
  console.log(await response.text());

  console.log('');
  console.log('# Request: GET /headers with a custom User-Agent');
  console.log(`$ curl -A "StudentAgent/1.0" http://localhost:${PORT}/headers`);
  response = await fetch(`http://localhost:${PORT}/headers`, { headers: { 'User-Agent': 'StudentAgent/1.0' } });
  const data = await response.json();
  console.log(JSON.stringify({
    'user-agent': data.headers['user-agent'],
    accept: data.headers.accept,
    host: data.headers.host,
  }, null, 2));

  console.log('');
  console.log('# Request: GET /headers/set');
  console.log(`$ curl -I http://localhost:${PORT}/headers/set`);
  response = await fetch(`http://localhost:${PORT}/headers/set`, { method: 'HEAD' });
  console.log(`HTTP/1.1 ${response.status} ${response.statusText}`);
  printHeaders(response.headers);

  console.log('');
  console.log('# Request: GET /headers/check');
  console.log(`$ curl http://localhost:${PORT}/headers/check`);
  response = await fetch(`http://localhost:${PORT}/headers/check`);
  console.log(await response.text());

  await new Promise((resolve) => server.close(resolve));
}

if (require.main === module) {
  if (process.argv.includes('--demo')) {
    demo();
  } else {
    server.listen(PORT, () => console.log(`Server started on port ${PORT}`));
  }
}
