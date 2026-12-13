'use strict';

const http = require('node:http');
const { URL } = require('node:url');
const { GROUP, logRequest, headerValue } = require('./lib/common');

const PORT = Number(process.env.PORT || 3000);

let nextId = 3;
const students = [
  { id: 1, name: 'Иван', group: GROUP },
  { id: 2, name: 'Мария', group: GROUP }
];

const posts = [
  { id: 10, userId: 1, title: 'Первый пост' },
  { id: 11, userId: 1, title: 'Второй пост' }
];

function compile(pattern) {
  const keys = [];
  const source = pattern
    .split('/')
    .map((part) => {
      if (part.startsWith(':')) {
        keys.push(part.slice(1));
        return '([^/]+)';
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  return { regex: new RegExp(`^${source}$`), keys };
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'X-Group': headerValue(GROUP)
  });
  res.end(body);
}

function sendText(res, status, text) {
  const body = String(text);
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'X-Group': headerValue(GROUP)
  });
  res.end(body);
}

function readJson(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        resolve(null);
      }
    });
    req.on('error', () => resolve({}));
  });
}

const routes = [
  {
    method: 'GET',
    pattern: '/api/students',
    handler: (req, res, params, query) => {
      const filtered = query.group
        ? students.filter((student) => student.group === query.group)
        : students;
      sendJson(res, 200, filtered);
    }
  },
  {
    method: 'POST',
    pattern: '/api/students',
    handler: async (req, res) => {
      const data = await readJson(req);
      if (data === null) {
        sendJson(res, 400, { error: 'Некорректный JSON' });
        return;
      }
      const student = {
        id: nextId,
        name: data.name || 'Без имени',
        group: data.group || GROUP
      };
      nextId += 1;
      students.push(student);
      sendJson(res, 201, student);
    }
  },
  {
    method: 'GET',
    pattern: '/api/students/:id',
    handler: (req, res, params) => {
      const student = students.find((item) => item.id === Number(params.id));
      if (!student) {
        sendJson(res, 404, { error: 'Студент не найден', id: Number(params.id) });
        return;
      }
      sendJson(res, 200, student);
    }
  },
  {
    method: 'PUT',
    pattern: '/api/students/:id',
    handler: async (req, res, params) => {
      const student = students.find((item) => item.id === Number(params.id));
      if (!student) {
        sendJson(res, 404, { error: 'Студент не найден', id: Number(params.id) });
        return;
      }
      const data = await readJson(req);
      if (data === null) {
        sendJson(res, 400, { error: 'Некорректный JSON' });
        return;
      }
      if (data.name) student.name = data.name;
      if (data.group) student.group = data.group;
      sendJson(res, 200, student);
    }
  },
  {
    method: 'DELETE',
    pattern: '/api/students/:id',
    handler: (req, res, params) => {
      const index = students.findIndex((item) => item.id === Number(params.id));
      if (index < 0) {
        sendJson(res, 404, { error: 'Студент не найден', id: Number(params.id) });
        return;
      }
      students.splice(index, 1);
      sendJson(res, 200, { deleted: true, id: Number(params.id) });
    }
  },
  {
    method: 'GET',
    pattern: '/users/:id',
    handler: (req, res, params) => {
      sendJson(res, 200, { id: Number(params.id), group: GROUP });
    }
  },
  {
    method: 'GET',
    pattern: '/users/:userId/posts/:postId',
    handler: (req, res, params) => {
      const list = posts.filter(
        (post) => post.userId === Number(params.userId) && post.id === Number(params.postId)
      );
      sendJson(res, 200, { userId: Number(params.userId), postId: Number(params.postId), posts: list });
    }
  },
  {
    method: 'GET',
    pattern: '/search',
    handler: (req, res, params, query) => {
      sendJson(res, 200, {
        q: query.q || '',
        limit: query.limit ? Number(query.limit) : 10,
        group: GROUP
      });
    }
  }
];

routes.forEach((route) => {
  const compiled = compile(route.pattern);
  route.regex = compiled.regex;
  route.keys = compiled.keys;
});

function match(method, pathname) {
  let pathMatched = false;
  for (const route of routes) {
    const found = route.regex.exec(pathname);
    if (!found) {
      continue;
    }
    pathMatched = true;
    if (route.method !== method) {
      continue;
    }
    const params = {};
    route.keys.forEach((key, index) => {
      params[key] = decodeURIComponent(found[index + 1]);
    });
    return { route, params, pathMatched };
  }
  return { route: null, params: null, pathMatched };
}

const server = http.createServer((req, res) => {
  const parsed = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(parsed.pathname);
  const query = Object.fromEntries(parsed.searchParams.entries());

  const matched = match(req.method, pathname);
  let status = 200;

  if (!matched.route) {
    status = matched.pathMatched ? 405 : 404;
    sendText(res, status, status === 405 ? '405 Method Not Allowed' : '404 Not Found');
  } else {
    const originalWriteHead = res.writeHead.bind(res);
    res.writeHead = (code, ...rest) => {
      status = code;
      return originalWriteHead(code, ...rest);
    };
    matched.route.handler(req, res, matched.params, query);
  }

  res.on('finish', () => {
    logRequest(req.method, req.url, status, true);
  });
});

server.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
  console.log(`Группа: ${GROUP}`);
  console.log('GET    /api/students');
  console.log('POST   /api/students');
  console.log('GET    /api/students/:id');
  console.log('PUT    /api/students/:id');
  console.log('DELETE /api/students/:id');
});
