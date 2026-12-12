'use strict';

const { GROUP } = require('./lib/common');
const { getCpuInfo, getMemoryInfo, getLoadAverage } = require('./lib/resources');

const cpu = getCpuInfo();
const memory = getMemoryInfo();
const load = getLoadAverage();

console.log('=== Информация о процессоре ===');
console.log(`Количество логических ядер: ${cpu.cores}`);
console.log(`Модель процессора: ${cpu.model}`);
console.log(`Частота ядер (МГц): ${cpu.frequencies.join(', ')}`);
console.log(`Средняя частота: ${cpu.avgSpeed} МГц`);

console.log('=== Информация о памяти ===');
console.log(`Общий объём: ${memory.totalGB} ГБ`);
console.log(`Свободно: ${memory.freeGB} ГБ`);
console.log(`Использовано: ${memory.usedGB} ГБ (${memory.usedPercent}%)`);
console.log(`Группа: ${GROUP}`);

if (memory.freePercent < 20) {
  console.log('ВНИМАНИЕ: свободной памяти меньше 20%');
} else {
  console.log('Память в норме');
}

console.log('=== Средняя загрузка системы ===');
if (load.available) {
  console.log(`За 1 мин: ${load.values[0]}`);
  console.log(`За 5 мин: ${load.values[1]}`);
  console.log(`За 15 мин: ${load.values[2]}`);
} else {
  console.log('Средняя загрузка недоступна в Windows');
}
