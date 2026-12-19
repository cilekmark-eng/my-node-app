'use strict';

const EventEmitter = require('events');

const GROUP = 'ББМО-01-23';
const emitter = new EventEmitter();

let onCount = 0;
let onceCount = 0;

console.log('=== Сравнение on и once ===');

emitter.on('tick', () => {
  onCount += 1;
  console.log(`[tick #${onCount}] on-слушатель`);
});

emitter.once('tick', () => {
  onceCount += 1;
  console.log(`[tick #${onceCount}] once-слушатель`);
});

emitter.emit('tick');
emitter.emit('tick');
emitter.emit('tick');

console.log('');
console.log(`on-слушатель вызван: ${onCount} раз`);
console.log(`once-слушатель вызван: ${onceCount} раз`);

console.log('');
console.log('=== Управление подписками ===');

const extra = new EventEmitter();
const first = () => {};
const second = () => {};
const third = () => {};

extra.on('data', first);
extra.on('data', second);
extra.on('data', third);

console.log(`Слушателей до удаления: ${extra.listenerCount('data')}`);
console.log(`listeners('data').length: ${extra.listeners('data').length}`);

extra.removeListener('data', second);
console.log(`Слушателей после удаления одного: ${extra.listenerCount('data')}`);

extra.removeAllListeners('data');
console.log(`Слушателей после removeAllListeners: ${extra.listenerCount('data')}`);

console.log('');
console.log('=== Порядок вызова ===');

const order = new EventEmitter();
order.on('order', () => console.log(`1. Первый слушатель (группа ${GROUP})`));
order.on('order', () => console.log('2. Второй слушатель'));
order.on('order', () => console.log('3. Третий слушатель'));
order.emit('order');
