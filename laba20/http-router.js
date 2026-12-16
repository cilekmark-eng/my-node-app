'use strict';

const http = require('http');

const GROUP = 'ББМО-01-23';
const PORT = 3000;

let nextId = 3;
const students = [
  { id: 1, name: 'Иван', group: GROUP },
  { id: 2, name: 'Мария', group: GROUP },
];

const demoLogs = [];
let demoMode = false;

function timestamp() {
  const date = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      try {
        resolve(text ? JSON.parse(text) : {});
      } catch (error) {
        reject(new Error('Некорректный JSON'));
      }
    });
    request.on('error', reject);
  });
}

function sendJson(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(data, null, 2));
}

function listStudents(request, response, query) {
  const group = query.get('group');
  const result = group ? students.filter((student) => student.group === group) : students;
  sendJson(response, 200, result);
}

function getStudent(request, response, query, params) {
  const student = students.find((item) => item.id === Number(params.id));
  if (!student) {
    sendJson(response, 404, { error: 'Студент не найден' });
    return;
  }
  sendJson(response, 200, student);
}

async function createStudent(request, response) {
  const body = await readBody(request);
  const student = { id: nextId, name: body.name, group: body.group || GROUP };
  nextId += 1;
  students.push(student);
  sendJson(response, 201, student);
}

async function updateStudent(request, response, query, params) {
  const student = students.find((item) => item.id === Number(params.id));
  if (!student) {
    sendJson(response, 404, { error: 'Студент не найден' });
    return;
  }
  const body = await readBody(request);
  Object.assign(student, body);
  sendJson(response, 200, student);
}

function deleteStudent(request, response, query, params) {
  const index = students.findIndex((item) => item.id === Number(params.id));
  if (index === -1) {
    sendJson(response, 404, { error: 'Студент не найден' });
    return;
  }
  const [removed] = students.splice(index, 1);
  sendJson(response, 200, { deleted: true, id: removed.id });
}

const routes = [
  { method: 'GET', pattern: /^\/api\/students$/, handler: listStudents },
  { method: 'GET', pattern: /^\/api\/students\/(\d+)$/, keys: ['id'], handler: getStudent },
  { method: 'POST', pattern: /^\/api\/students$/, handler: createStudent },
  { method: 'PUT', pattern: /^\/api\/students\/(\d+)$/, keys: ['id'], handler: updateStudent },
  { method: 'DELETE', pattern: /^\/api\/students\/(\d+)$/, keys: ['id'], handler: deleteStudent },
];

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  response.on('finish', () => {
    const line = `[${timestamp()}] [${GROUP}] ${request.method} ${request.url} ${response.statusCode}`;
    if (demoMode) {
      demoLogs.push(line);
    } else {
      console.log(line);
    }
  });

  const matches = [];
  for (const route of routes) {
    const match = route.pattern.exec(url.pathname);
    if (match) {
      const params = {};
      (route.keys || []).forEach((key, index) => {
        params[key] = decodeURIComponent(match[index + 1]);
      });
      matches.push({ route, params });
    }
  }

  if (matches.length === 0) {
    sendJson(response, 404, { error: 'Маршрут не найден' });
    return;
  }

  const byMethod = matches.find((item) => item.route.method === request.method);
  if (!byMethod) {
    response.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('405 Method Not Allowed');
    return;
  }

  try {
    await byMethod.route.handler(request, response, url.searchParams, byMethod.params);
  } catch (error) {
    sendJson(response, 500, { error: error.message });
  }
});

async function call(method, path, body) {
  console.log('');
  const curlBody = body ? ` -H "Content-Type: application/json" -d '${JSON.stringify(body)}'` : '';
  console.log(`$ curl -X ${method} http://localhost:${PORT}${path}${curlBody}`);
  const response = await fetch(`http://localhost:${PORT}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  console.log(`HTTP ${response.status} ${response.statusText}`);
  const text = await response.text();
  if (text) {
    console.log(text);
  }
}

async function demo() {
  demoMode = true;
  await new Promise((resolve) => server.listen(PORT, resolve));
  console.log(`Сервер запущен на порту ${PORT}`);

  await call('GET', '/api/students');
  await call('GET', `/api/students?group=${encodeURIComponent(GROUP)}`);
  await call('GET', '/api/students/1');
  await call('POST', '/api/students', { name: 'Петр', group: GROUP });
  await call('PUT', '/api/students/1', { name: 'Иван Иванов' });
  await call('DELETE', '/api/students/1');
  await call('PATCH', '/api/students/1');

  console.log('');
  console.log('=== Логи ===');
  demoLogs.forEach((line) => console.log(line));

  await new Promise((resolve) => server.close(resolve));
}

if (require.main === module) {
  if (process.argv.includes('--demo')) {
    demo();
  } else {
    server.listen(PORT, () => console.log(`Сервер запущен на порту ${PORT}`));
  }
}
