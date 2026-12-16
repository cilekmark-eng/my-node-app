'use strict';

const EventEmitter = require('events');
const os = require('os');
const http = require('http');

const GROUP = 'ББМО-01-23';
const PORT = 3000;

class EventBus extends EventEmitter {
  constructor() {
    super();
    this.handlers = new Map();
    this.anyHandlers = [];
    this.metrics = new Map();
    this.total = 0;
    this.lastEventTime = null;
    this.sequence = 0;
  }

  on(event, listener, priority = 0) {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, []);
    }
    this.handlers.get(event).push({ listener, priority, sequence: this.sequence, once: false });
    this.sequence += 1;
    return this;
  }

  once(event, listener, priority = 0) {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, []);
    }
    this.handlers.get(event).push({ listener, priority, sequence: this.sequence, once: true });
    this.sequence += 1;
    return this;
  }

  off(event, listener) {
    const list = this.handlers.get(event) || [];
    this.handlers.set(event, list.filter((item) => item.listener !== listener));
    return this;
  }

  onAny(listener) {
    this.anyHandlers.push(listener);
    return this;
  }

  emit(event, ...args) {
    const list = (this.handlers.get(event) || []).slice();

    this.metrics.set(event, (this.metrics.get(event) || 0) + 1);
    this.total += 1;
    this.lastEventTime = new Date().toISOString();

    for (const anyListener of this.anyHandlers.slice()) {
      anyListener(event, args);
    }

    const sorted = list.sort((a, b) => b.priority - a.priority || a.sequence - b.sequence);

    for (const item of sorted) {
      if (item.once) {
        this.off(event, item.listener);
      }
      try {
        item.listener(...args);
      } catch (error) {
        this.handleListenerError(event, error);
      }
    }

    if (event === 'error' && sorted.length === 0) {
      throw args[0] instanceof Error ? args[0] : new Error(String(args[0]));
    }

    return sorted.length > 0;
  }

  handleListenerError(event, error) {
    console.log(`[ERROR] [${GROUP}] Ошибка в слушателе "${event}": ${error.message}`);
    const errorHandlers = this.handlers.get('error') || [];
    if (event !== 'error' && errorHandlers.length > 0) {
      this.emit('error', error);
    }
  }

  getMetrics() {
    const events = {};
    for (const [event, count] of this.metrics) {
      events[event] = count;
    }
    const listeners = {};
    for (const [event, list] of this.handlers) {
      if (list.length > 0) {
        listeners[event] = list.length;
      }
    }
    return {
      group: GROUP,
      events,
      total: this.total,
      lastEventTime: this.lastEventTime,
      listeners,
    };
  }
}

async function main() {
  console.log(`=== EventBus (группа ${GROUP}) ===`);

  const bus = new EventBus();
  bus.on('error', (error) => console.log(`[ERROR] [${GROUP}] Ошибка: ${error.message}`), 100);

  console.log('');
  console.log('--- Приоритеты ---');
  bus.on('priority', () => console.log('[priority 0] Низкий приоритет'), 0);
  bus.on('priority', () => console.log('[priority 5] Средний приоритет'), 5);
  bus.on('priority', () => console.log('[priority 10] Высокий приоритет'), 10);
  bus.emit('priority');

  console.log('');
  console.log('--- Wildcard ---');
  bus.onAny((event, args) => {
    if (event === 'greet' || event === 'info') {
      console.log(`[onAny] Событие "${event}" с аргументами: ${JSON.stringify(args)}`);
    }
  });
  bus.on('greet', (name) => console.log(`[greet] Привет, ${name}!`));
  bus.on('info', (group) => console.log(`[info] Группа: ${group}`));
  bus.emit('greet', 'Иван');
  bus.emit('info', GROUP);

  console.log('');
  console.log('--- Once-кэш ---');
  let tickCalls = 0;
  let onceCalls = 0;
  bus.on('tick', () => {
    tickCalls += 1;
    console.log(`[tick] Вызов ${tickCalls}`);
  });
  bus.once('tick', () => {
    onceCalls += 1;
  });
  bus.emit('tick');
  bus.emit('tick');
  bus.emit('tick');
  console.log(`once-слушатель вызван: ${onceCalls} раз`);

  console.log('');
  console.log('--- Обработка ошибок ---');
  bus.on('test', () => {
    throw new Error('сломанный слушатель');
  });
  bus.on('test2', () => {
    throw new Error('ещё одна ошибка');
  });
  bus.emit('test');
  bus.emit('test2');

  console.log('');
  console.log('--- Метрики ---');
  const metrics = bus.getMetrics();
  for (const [event, count] of Object.entries(metrics.events)) {
    console.log(`${event}: ${count}`);
  }
  console.log(`Всего событий: ${metrics.total}`);

  console.log('');
  console.log('--- Интеграция с os и http ---');
  bus.onAny((event, args) => {
    if (event === 'monitor' || event === 'request') {
      console.log(`[onAny] "${event}": ${JSON.stringify(args)}`);
    }
  });
  bus.on('monitor', (data) => console.log(`[monitor] CPU: ${data.cores} ядер, свободно RAM: ${data.freeGb} ГБ`));
  bus.on('request', (request) => console.log(`[request] ${request.method} ${request.url}`));

  const cpus = os.cpus();
  bus.emit('monitor', {
    platform: os.platform(),
    arch: os.arch(),
    cores: cpus.length,
    model: cpus[0].model.trim(),
    freeGb: (os.freemem() / (1024 * 1024 * 1024)).toFixed(2),
  });

  const server = http.createServer((request, response) => {
    bus.emit('request', { method: request.method, url: request.url });
    if (request.url === '/metrics') {
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify(bus.getMetrics(), null, 2));
    } else {
      response.writeHead(404);
      response.end('Not found');
    }
  });

  await new Promise((resolve) => server.listen(PORT, resolve));
  console.log(`HTTP-сервер слушает http://localhost:${PORT}`);

  const response = await fetch(`http://localhost:${PORT}/metrics`);
  const body = await response.text();
  console.log(`$ curl http://localhost:${PORT}/metrics`);
  console.log(body);

  await new Promise((resolve) => server.close(resolve));
}

main();
