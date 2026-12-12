'use strict';

const { EventEmitter } = require('node:events');
const { GROUP, plural } = require('./lib/common');

const emitter = new EventEmitter();
let onCalls = 0;
let onceCalls = 0;

emitter.on('tick', (n) => {
  onCalls += 1;
  console.log(`[tick #${n}] on-слушатель`);
});

emitter.once('tick', (n) => {
  onceCalls += 1;
  console.log(`[tick #${n}] once-слушатель`);
});

console.log('=== Сравнение on и once ===');
emitter.emit('tick', 1);
emitter.emit('tick', 2);
emitter.emit('tick', 3);
console.log(`on-слушатель вызван: ${onCalls} ${plural(onCalls, 'раз', 'раза', 'раз')}`);
console.log(`once-слушатель вызван: ${onceCalls} ${plural(onceCalls, 'раз', 'раза', 'раз')}`);

console.log('=== Управление подписками ===');
const manager = new EventEmitter();
manager.on('task', () => {});
manager.on('task', () => {});
manager.addListener('task', () => {});
console.log(`Слушателей до удаления: ${manager.listenerCount('task')}`);
manager.removeListener('task', manager.listeners('task')[1]);
console.log(`Слушателей после удаления одного: ${manager.listenerCount('task')}`);
manager.removeAllListeners('task');
console.log(`Слушателей после removeAllListeners: ${manager.listenerCount('task')}`);

console.log('=== Порядок вызова ===');
const ordered = new EventEmitter();
ordered.on('order', () => console.log(`1. Первый слушатель (группа ${GROUP})`));
ordered.addListener('order', () => console.log('2. Второй слушатель'));
ordered.on('order', () => console.log('3. Третий слушатель'));
ordered.emit('order');
