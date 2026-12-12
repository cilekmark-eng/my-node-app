'use strict';

const fs = require('fs');
const path = require('path');
const util = require('util');
const { GROUP, timestamp } = require('./lib/common');
const { getSnapshot } = require('./lib/snapshot');
const { measureCpuLoad } = require('./lib/cpuLoad');

const INTERVAL_MS = 2000;
const MAX_UPDATES = Number(process.env.MONITOR_MAX_UPDATES) || 0;
const LOG_FILE = path.join(__dirname, 'monitor.log');

let warnings = 0;
let updates = 0;
let running = true;

function logWarning(message) {
  warnings += 1;
  const line = `[${timestamp()}] [${GROUP}] Предупреждение: ${message}\n`;
  fs.appendFileSync(LOG_FILE, line, 'utf8');
}

function buildStatusLine(cpuLoad, snapshot) {
  const mem = snapshot.memory;
  let mark = '';
  if (cpuLoad > 80) {
    mark = ' !!!';
  } else if (cpuLoad > 50) {
    mark = ' !';
  }
  return `CPU: ${cpuLoad}% | RAM: ${mem.usedPercent}% (${mem.freeGB} ГБ свободно)${mark}`;
}

async function tick() {
  const snapshot = getSnapshot();
  const cpuLoad = await measureCpuLoad(INTERVAL_MS);

  process.stdout.write(`\r${buildStatusLine(cpuLoad, snapshot)}`);

  if (cpuLoad > 80) {
    logWarning(`критическая загрузка CPU: ${cpuLoad}%`);
  } else if (cpuLoad > 50) {
    logWarning(`высокая загрузка CPU: ${cpuLoad}%`);
  }

  if (snapshot.memory.freePercent < 10) {
    logWarning(`мало свободной памяти: ${snapshot.memory.freeGB} ГБ`);
  }
}

function shutdown() {
  running = false;
  process.stdout.write('\n');
  console.log(`Мониторинг остановлен. Предупреждений: ${warnings}`);
  process.exit(0);
}

async function loop() {
  while (running) {
    await tick();
    updates += 1;
    if (MAX_UPDATES > 0 && updates >= MAX_UPDATES) {
      shutdown();
      return;
    }
  }
}

const initial = getSnapshot();
console.log(`Первичный слепок системы (${initial.timestamp}), группа ${initial.group}`);
console.log(util.inspect(initial, { depth: null, breakLength: 100, compact: 3 }));
console.log(`Мониторинг (группа ${GROUP}). Ctrl+C для выхода.`);
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

loop().catch((error) => {
  console.error(`Ошибка мониторинга: ${error.message}`);
  process.exit(1);
});
