'use strict';

const {
  GROUP, fmt, toGb, collectCpu, collectMemory, loadAverage,
} = require('./common');

const simulateLow = process.argv.includes('--simulate-low');

const cpu = collectCpu();
console.log('=== Информация о процессоре ===');
console.log(`Количество логических ядер: ${cpu.logicalCores}`);
console.log(`Модель процессора: ${cpu.model}`);
cpu.freqMhz.forEach((mhz, i) => console.log(`  Ядро ${i}: ${mhz} МГц`));
console.log(`Средняя частота: ${cpu.avgMhz} МГц`);
console.log();

console.log('=== Средняя загрузка системы (1, 5, 15 мин) ===');
const la = loadAverage();
if (la === null) {
  console.log('Недоступно в Windows (там нет load average)');
} else {
  console.log(`[${la.map((v) => fmt(v)).join(', ')}]`);
}
console.log();

let mem = collectMemory();
if (simulateLow) {
  const free = Math.floor(mem.totalBytes * 0.1);
  mem = {
    ...mem,
    freeBytes: free,
    usedBytes: mem.totalBytes - free,
    freePercent: 10,
    usedPercent: 90,
  };
  console.log('(режим симуляции: свободно 10% памяти)');
}
console.log('=== Информация о памяти ===');
console.log(`Общий объём: ${fmt(toGb(mem.totalBytes))} ГБ`);
console.log(`Свободно: ${fmt(toGb(mem.freeBytes))} ГБ`);
console.log(`Использовано: ${fmt(toGb(mem.usedBytes))} ГБ (${fmt(mem.usedPercent, 1)}%)`);
console.log(`Группа: ${GROUP}`);

if (mem.freePercent < 20) {
  console.log(`⚠ ПРЕДУПРЕЖДЕНИЕ: свободной памяти меньше 20% (${fmt(mem.freePercent, 1)}%)`);
} else {
  console.log('Память в норме');
}
