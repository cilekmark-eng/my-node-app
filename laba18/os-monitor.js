'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');

const { collectPlatformInfo } = require('./os-info');
const { collectCpuInfo, collectMemoryInfo, collectLoadInfo } = require('./os-resources');
const { collectNetworkInfo, collectUserInfo } = require('./os-network');

const GROUP = 'ББМО-01-23';
const INTERVAL_MS = 2000;
const LOG_FILE = path.join(__dirname, 'monitor.log');
const GB = 1024 * 1024 * 1024;

function timestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function collectSnapshot(memoryOptions = {}) {
  return {
    timestamp: timestamp(),
    group: GROUP,
    platform: collectPlatformInfo(),
    cpu: collectCpuInfo(),
    memory: collectMemoryInfo(memoryOptions),
    load: collectLoadInfo(),
    network: collectNetworkInfo(),
    user: collectUserInfo(),
  };
}

function sumTimes(cpus) {
  return cpus.reduce((acc, cpu) => {
    const t = cpu.times;
    const total = t.user + t.nice + t.sys + t.idle + t.irq;
    const idle = t.idle + t.nice;
    acc.total += total;
    acc.busy += total - idle;
    return acc;
  }, { total: 0, busy: 0 });
}

function measureCpuLoad(previous, current) {
  const before = sumTimes(previous);
  const after = sumTimes(current);
  const busyDiff = after.busy - before.busy;
  const totalDiff = after.total - before.total;
  const percent = totalDiff > 0 ? (busyDiff / totalDiff) * 100 : 0;

  return { busyDiff, totalDiff, percent };
}

function getStatus(cpuPercent, freePercent) {
  const notes = [];
  let level = 'норма';
  let icon = '';

  if (cpuPercent > 80) {
    level = 'критично';
    icon = '⚠⚠';
    notes.push(`CPU > 80% (${cpuPercent.toFixed(1)}%)`);
  } else if (cpuPercent > 50) {
    level = 'предупреждение';
    icon = '⚠';
    notes.push(`CPU > 50% (${cpuPercent.toFixed(1)}%)`);
  }
  if (freePercent < 10) {
    notes.push(`Свободно памяти < 10% (${freePercent.toFixed(1)}%)`);
    if (!icon) icon = '⚠';
  }
  return { level, icon, notes };
}

function formatLine(cpuPercent, memory, status) {
  return `CPU: ${cpuPercent.toFixed(1)}% | ` +
    `RAM: ${(100 - Number(memory.freePercent)).toFixed(1)}% ` +
    `(${memory.freeGb} ГБ свободно) ${status.icon}`.trimEnd();
}

function logWarning(message) {
  const line = `[${timestamp()}] [${GROUP}] Предупреждение: ${message}\n`;
  fs.appendFileSync(LOG_FILE, line, 'utf8');
}

function printHeader() {
  console.log(`Мониторинг (группа ${GROUP}). Ctrl+C для выхода.`);
}

function printSnapshot(snapshot) {
  console.log('=== Первичный сбор данных ===');
  console.log(JSON.stringify(snapshot, null, 2));
  console.log('');
}

function printCpuCalculation(measurement) {
  console.log('=== Расчёт загрузки CPU ===');
  console.log('Формула: загрузка = busy_diff / total_diff * 100');
  console.log(`busy_diff = ${measurement.busyDiff}, total_diff = ${measurement.totalDiff}`);
  console.log(`Загрузка = ${measurement.busyDiff} / ${measurement.totalDiff} * 100 = ${measurement.percent.toFixed(1)}%`);
  console.log('');
}

function stopMonitoring(warningCount) {
  console.log('');
  console.log(`Мониторинг остановлен. Предупреждений: ${warningCount}`);
}

async function runDemo() {
  const scenarios = [
    { cpu: 12.5, freePercent: 48.2 },
    { cpu: 78.9, freePercent: 52.1 },
    { cpu: 92.4, freePercent: 55.3 },
    { cpu: 55.3, freePercent: 30.0 },
    { cpu: 7.1, freePercent: 8.0 },
  ];

  fs.writeFileSync(LOG_FILE, '', 'utf8');
  printHeader();
  printSnapshot(collectSnapshot());

  const before = os.cpus();
  await new Promise((resolve) => setTimeout(resolve, 300));
  const after = os.cpus();
  printCpuCalculation(measureCpuLoad(before, after));

  let warnings = 0;
  console.log('=== Работа мониторинга (демонстрационные значения) ===');
  for (const scenario of scenarios) {
    const memory = {
      freeGb: (16 * scenario.freePercent / 100).toFixed(2),
      freePercent: scenario.freePercent.toFixed(1),
    };
    const status = getStatus(scenario.cpu, scenario.freePercent);
    console.log(formatLine(scenario.cpu, memory, status));
    if (status.notes.length > 0) {
      const message = status.notes.join('; ');
      logWarning(message);
      warnings += 1;
    }
  }
  stopMonitoring(warnings);
}

function runReal() {
  fs.writeFileSync(LOG_FILE, '', 'utf8');
  printHeader();
  printSnapshot(collectSnapshot());

  let previous = os.cpus();
  const firstDelay = setTimeout(() => {
    const current = os.cpus();
    const measurement = measureCpuLoad(previous, current);
    printCpuCalculation(measurement);
    previous = current;

    let warnings = 0;
    const timer = setInterval(() => {
      const now = os.cpus();
      const cpuPercent = measureCpuLoad(previous, now).percent;
      previous = now;
      const memory = collectMemoryInfo();
      const freePercent = Number(memory.freePercent);
      const status = getStatus(cpuPercent, freePercent);

      process.stdout.write(`\r${formatLine(cpuPercent, memory, status)}`);
      if (status.notes.length > 0) {
        logWarning(status.notes.join('; '));
        warnings += 1;
      }
    }, INTERVAL_MS);

    process.on('SIGINT', () => {
      clearInterval(timer);
      clearTimeout(firstDelay);
      stopMonitoring(warnings);
      process.exit(0);
    });
  }, INTERVAL_MS);
}

if (require.main === module) {
  if (process.argv.includes('--demo')) {
    runDemo();
  } else {
    runReal();
  }
}

module.exports = {
  collectSnapshot,
  measureCpuLoad,
  getStatus,
  formatLine,
  logWarning,
  timestamp,
};
