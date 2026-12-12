'use strict';

const http = require('node:http');
const os = require('node:os');
const { EventEmitter } = require('node:events');
const { GROUP, plural } = require('./lib/common');

const PORT = 3000;

class EventBus extends EventEmitter {
  constructor() {
    super();
    this._registry = new Map();
    this._wildcards = new Set();
    this._stat = new Map();
    this._total = 0;
  }

  on(event, listener, priority = 0) {
    this._store(event, listener, priority, false);
    return this;
  }

  once(event, listener, priority = 0) {
    this._store(event, listener, priority, true);
    return this;
  }

  _store(event, listener, priority, once) {
    if (!this._registry.has(event)) {
      this._registry.set(event, []);
    }
    this._registry.get(event).push({ listener, priority, once });
    this._registry.get(event).sort((a, b) => b.priority - a.priority);
  }

  onAny(listener) {
    this._wildcards.add(listener);
    return this;
  }

  offAny(listener) {
    this._wildcards.delete(listener);
    return this;
  }

  off(event, listener) {
    const list = this._registry.get(event);
    if (!list) {
      return this;
    }
    const next = list.filter((entry) => entry.listener !== listener);
    if (next.length === 0) {
      this._registry.delete(event);
    } else {
      this._registry.set(event, next);
    }
    return this;
  }

  emit(event, ...args) {
    const stat = this._statOf(event);
    stat.count += 1;
    stat.lastTime = Date.now();
    this._total += 1;

    const entries = (this._registry.get(event) || []).slice();
    for (const entry of entries) {
      try {
        entry.listener(...args);
      } catch (error) {
        this._reportError(event, error);
      }
      if (entry.once) {
        this.off(event, entry.listener);
      }
    }

    for (const listener of this._wildcards) {
      try {
        listener(event, args);
      } catch (error) {
        this._reportError(event, error);
      }
    }

    return entries.length > 0 || this._wildcards.size > 0;
  }

  _statOf(event) {
    if (!this._stat.has(event)) {
      this._stat.set(event, { count: 0, errors: 0, lastTime: 0 });
    }
    return this._stat.get(event);
  }

  _reportError(event, error) {
    this._statOf(event).errors += 1;
    const handlers = (this._registry.get('error') || []).slice();
    if (handlers.length === 0) {
      console.log(`[ERROR] [${GROUP}] Ошибка в слушателе "${event}": ${error.message}`);
      return;
    }
    for (const entry of handlers) {
      entry.listener(error, event);
    }
  }

  getMetrics() {
    const events = {};
    const errors = {};
    const listeners = {};
    let lastEventTime = 0;
    for (const [name, stat] of this._stat) {
      events[name] = stat.count;
      if (stat.errors > 0) {
        errors[name] = stat.errors;
      }
      if (stat.lastTime > lastEventTime) {
        lastEventTime = stat.lastTime;
      }
    }
    for (const [name, list] of this._registry) {
      if (list.length > 0) {
        listeners[name] = list.length;
      }
    }
    return {
      group: GROUP,
      events,
      total: this._total,
      listeners,
      errors,
      wildcardListeners: this._wildcards.size,
      lastEventTime: lastEventTime ? new Date(lastEventTime).toISOString() : null,
    };
  }
}

const bus = new EventBus();

bus.on('error', (error, event) => {
  console.log(`[ERROR] [${GROUP}] Ошибка в слушателе "${event}": ${error.message}`);
}, 100);

console.log(`=== EventBus (группа ${GROUP}) ===`);

console.log('--- Приоритеты ---');
const high = () => console.log('[priority 10] Высокий приоритет');
const mid = () => console.log('[priority 5] Средний приоритет');
const low = () => console.log('[priority 0] Низкий приоритет');
bus.on('greet', low, 0);
bus.on('greet', high, 10);
bus.on('greet', mid, 5);
bus.emit('greet', 'Иван');

console.log('--- Wildcard ---');
const wildcardLogger = (event, args) => {
  console.log(`[onAny] Событие "${event}" с аргументами: ${JSON.stringify(args)}`);
};
bus.onAny(wildcardLogger);
bus.off('greet', high);
bus.off('greet', mid);
bus.off('greet', low);
bus.emit('greet', 'Иван');
bus.emit('info', GROUP);
bus.offAny(wildcardLogger);

console.log('--- Once-кэш ---');
let tickCount = 0;
let onceCalls = 0;
bus.on('tick', () => {
  tickCount += 1;
  console.log(`[tick] Вызов ${tickCount}`);
});
bus.once('tick', () => {
  onceCalls += 1;
});
bus.emit('tick');
bus.emit('tick');
bus.emit('tick');
console.log(`once-слушатель вызван: ${onceCalls} ${plural(onceCalls, 'раз', 'раза', 'раз')}`);

console.log('--- Обработка ошибок ---');
bus.on('test', () => {
  throw new Error('Деление на ноль');
});
bus.on('test2', () => {
  throw new Error('Неверный формат данных');
});
bus.emit('test');
bus.emit('test2');

console.log('--- Метрики ---');
const metrics = bus.getMetrics();
for (const [name, count] of Object.entries(metrics.events)) {
  const errorCount = metrics.errors[name] || 0;
  const extra = errorCount > 0
    ? ` (${errorCount} ${plural(errorCount, 'ошибка', 'ошибки', 'ошибок')})`
    : '';
  console.log(`${name}: ${count} ${plural(count, 'вызов', 'вызова', 'вызовов')}${extra}`);
}
console.log(`Всего событий: ${metrics.total}`);

console.log('--- Интеграция с os ---');
bus.on('system', (snapshot) => {
  console.log(`[system] Платформа: ${snapshot.platform}, CPU: ${snapshot.cpus} ядер, ` +
    `свободно ОЗУ: ${snapshot.freeMem} ГБ, загрузка: ${snapshot.load}`);
});
bus.emit('system', {
  platform: os.platform(),
  cpus: os.cpus().length,
  freeMem: (os.freemem() / 1024 ** 3).toFixed(2),
  load: os.loadavg()[0].toFixed(2),
});

console.log('--- HTTP-сервер ---');
bus.on('request', (method, url) => {
  const load = os.loadavg()[0].toFixed(2);
  const free = (os.freemem() / 1024 ** 3).toFixed(2);
  console.log(`[request] ${method} ${url} | load=${load} free=${free} ГБ`);
});

const server = http.createServer((req, res) => {
  bus.emit('request', req.method, req.url);

  if (req.url === '/metrics') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(bus.getMetrics(), null, 2));
    return;
  }

  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`EventBus (группа ${GROUP}) работает. Метрики: GET /metrics\n`);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('404 Not Found\n');
});

server.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT} (GET /metrics)`);
});
