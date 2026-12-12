'use strict';

const { EventEmitter } = require('node:events');
const { GROUP_LATIN } = require('./lib/common');

class PluginManager extends EventEmitter {
  constructor() {
    super();
    this.plugins = new Map();

    this.on('removeListener', (event) => {
      console.log(`[removeListener] Удалён слушатель "${event}"`);
    });

    this.on('newListener', (event) => {
      console.log(`[newListener] Добавлен слушатель "${event}"`);
    });

    this.on('plugin:registered', (name) => {
      console.log(`[PLUGIN] Зарегистрирован: ${name}`);
    });

    this.on('plugin:removed', (name) => {
      console.log(`[PLUGIN] Удалён: ${name}`);
    });
  }

  register(name, event) {
    const handler = (payload) => {
      console.log(`[PLUGIN] ${name} получил: ${payload}`);
    };
    this.plugins.set(name, { event, handler });
    this.emit('plugin:registered', name);
    this.on(event, handler);
  }

  unregister(name) {
    const plugin = this.plugins.get(name);
    if (!plugin) {
      return;
    }
    this.removeListener(plugin.event, plugin.handler);
    this.plugins.delete(name);
    this.emit('plugin:removed', name);
  }
}

console.log('=== Система плагинов ===');
const manager = new PluginManager();
manager.register('LoggerPlugin', 'log');
manager.register('AlertPlugin', 'alert');
manager.unregister('LoggerPlugin');

console.log('=== Демонстрация утечки ===');
const leaky = new EventEmitter();
leaky.setMaxListeners(0);
for (let i = 0; i < 10; i += 1) {
  leaky.on('data', () => {});
}
console.log(`Слушателей до: ${leaky.listenerCount('data')}`);
for (let i = 0; i < 1000; i += 1) {
  leaky.on('data', () => {});
}
console.log(`Слушателей после добавления 1000: ${leaky.listenerCount('data')}`);
leaky.removeAllListeners('data');
console.log(`Слушателей после removeAllListeners: ${leaky.listenerCount('data')}`);

console.log('=== Асинхронные слушатели ===');
const asyncBus = new EventEmitter();
asyncBus.on('work', async () => {
  await new Promise((resolve) => setTimeout(resolve, 100));
  setImmediate(() => {
    console.log(`[${GROUP_LATIN}] async-слушатель завершён через 100ms`);
  });
});

asyncBus.emit('work');
console.log(`[${GROUP_LATIN}] emit вызван (не ждёт async-слушатель)`);
