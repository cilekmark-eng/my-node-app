'use strict';

const { EventEmitter } = require('node:events');
const { GROUP } = require('./lib/common');

const emitter = new EventEmitter();

emitter.on('greet', (name) => {
  console.log(`[greet] Привет, ${name}!`);
});

emitter.on('info', (group) => {
  console.log(`[info] Группа: ${group}`);
});

emitter.on('bye', () => {
  console.log('[bye] До свидания!');
});

console.log('=== Демонстрация EventEmitter ===');

emitter.emit('greet', 'Иван');
emitter.emit('info', GROUP);
emitter.emit('bye');

emitter.removeAllListeners('greet');
emitter.on('greet', () => {});

const noListeners = emitter.emit('unknown');
const withListeners = emitter.emit('greet');

console.log(`Событие "unknown" без слушателей: ${noListeners}`);
console.log(`Событие "greet" со слушателями: ${withListeners}`);
