'use strict';

const os = require('os');

const GROUP = 'ББМО-01-23';
const GB = 1024 * 1024 * 1024;
const LOW_MEMORY_THRESHOLD = 20;

function collectCpuInfo() {
  const cpus = os.cpus();
  const speeds = cpus.map((cpu) => cpu.speed);
  const average = speeds.reduce((sum, speed) => sum + speed, 0) / speeds.length;

  return {
    cores: cpus.length,
    model: cpus[0] ? cpus[0].model : 'Неизвестно',
    speeds,
    averageSpeed: Math.round(average),
  };
}

function collectMemoryInfo(options = {}) {
  const total = os.totalmem();
  const realFree = os.freemem();
  const free = options.simulateLowMemory ? total * 0.12 : realFree;
  const used = total - free;
  const usedPercent = (used / total) * 100;
  const freePercent = (free / total) * 100;

  return {
    totalGb: (total / GB).toFixed(2),
    freeGb: (free / GB).toFixed(2),
    usedGb: (used / GB).toFixed(2),
    usedPercent: usedPercent.toFixed(1),
    freePercent: freePercent.toFixed(1),
    isLow: freePercent < LOW_MEMORY_THRESHOLD,
    simulated: Boolean(options.simulateLowMemory),
  };
}

function collectLoadInfo() {
  const [one, five, fifteen] = os.loadavg();
  const available = os.platform() !== 'win32' && (one > 0 || five > 0 || fifteen > 0);

  return {
    available,
    values: [one.toFixed(2), five.toFixed(2), fifteen.toFixed(2)],
  };
}

function printResources(options = {}) {
  const cpu = collectCpuInfo();
  const memory = collectMemoryInfo(options);
  const load = collectLoadInfo();

  console.log('=== Информация о процессоре ===');
  console.log(`Количество логических ядер: ${cpu.cores}`);
  console.log(`Модель процессора: ${cpu.model}`);
  console.log(`Частота ядер (МГц): ${cpu.speeds.join(', ')}`);
  console.log(`Средняя частота: ${cpu.averageSpeed} МГц`);
  console.log('');
  console.log('=== Информация о памяти ===');
  console.log(`Общий объём: ${memory.totalGb} ГБ`);
  console.log(`Свободно: ${memory.freeGb} ГБ`);
  console.log(`Использовано: ${memory.usedGb} ГБ (${memory.usedPercent}%)`);
  console.log(`Группа: ${GROUP}`);
  if (memory.isLow) {
    console.log('ВНИМАНИЕ: свободной памяти меньше 20%!');
  } else {
    console.log('Память в норме');
  }
  console.log('');
  console.log('=== Средняя загрузка системы ===');
  if (load.available) {
    console.log(`За 1 минуту: ${load.values[0]}`);
    console.log(`За 5 минут: ${load.values[1]}`);
    console.log(`За 15 минут: ${load.values[2]}`);
  } else {
    console.log('На Windows средняя загрузка системы недоступна (os.loadavg() возвращает 0)');
    console.log(`Значения os.loadavg(): [${load.values.join(', ')}]`);
  }
  if (memory.simulated) {
    console.log('');
    console.log('(демонстрационный режим: свободная память имитирована)');
  }
}

if (require.main === module) {
  printResources({ simulateLowMemory: process.argv.includes('--low-memory') });
}

module.exports = { collectCpuInfo, collectMemoryInfo, collectLoadInfo, printResources };
