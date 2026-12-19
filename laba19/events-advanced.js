'use strict';

const EventEmitter = require('events');

const GROUP = 'ББМО-01-23';
const log = (message) => console.log(`[${GROUP}] ${message}`);

class PluginManager extends EventEmitter {
  register(pluginName, event, listener) {
    this.on(event, listener);
    this.emit('plugin:registered', { name: pluginName });
  }

  unregister(pluginName, event, listener) {
    this.removeListener(event, listener);
    this.emit('plugin:removed', { name: pluginName });
  }
}

async function main() {
  console.log('=== Система плагинов ===');

  const plugins = new PluginManager();

  plugins.on('newListener', (event) => {
    if (event !== 'newListener' && event !== 'removeListener') {
      console.log(`[newListener] Добавлен слушатель "${event}"`);
    }
  });

  plugins.on('removeListener', (event) => {
    if (event !== 'newListener' && event !== 'removeListener') {
      console.log(`[removeListener] Удалён слушатель "${event}"`);
    }
  });

  plugins.on('plugin:registered', ({ name }) => console.log(`[PLUGIN] Зарегистрирован: ${name}`));
  plugins.on('plugin:removed', ({ name }) => console.log(`[PLUGIN] Удалён: ${name}`));

  const loggerListener = () => log('LoggerPlugin: запись в лог');
  const alertListener = () => log('AlertPlugin: тревога');

  plugins.register('LoggerPlugin', 'log', loggerListener);
  plugins.register('AlertPlugin', 'alert', alertListener);
  plugins.unregister('LoggerPlugin', 'log', loggerListener);

  plugins.emit('log');
  plugins.emit('alert');

  console.log('');
  console.log('=== Демонстрация утечки ===');

  const leaky = new EventEmitter();
  leaky.setMaxListeners(2000);
  const baseListener = () => {};

  for (let i = 0; i < 10; i += 1) {
    leaky.on('data', baseListener);
  }
  console.log(`Слушателей до: ${leaky.listenerCount('data')}`);

  for (let i = 0; i < 1000; i += 1) {
    leaky.on('data', () => {});
  }
  console.log(`Слушателей после добавления 1000: ${leaky.listenerCount('data')}`);

  leaky.removeAllListeners('data');
  console.log(`Слушателей после removeAllListeners: ${leaky.listenerCount('data')}`);

  console.log('');
  console.log('=== Асинхронные слушатели ===');

  const asyncEmitter = new EventEmitter();
  asyncEmitter.on('async', async () => {
    await new Promise((resolve) => setTimeout(resolve, 100));
    log('async-слушатель завершён через 100ms');
  });

  log('emit вызван (не ждёт async-слушатель)');
  asyncEmitter.emit('async');

  setImmediate(() => log('setImmediate: отложенная задача выполнена'));

  await new Promise((resolve) => setTimeout(resolve, 200));
}

main();
