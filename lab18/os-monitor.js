
const fs = require('fs');
const path = require('path');
const { Worker } = require('worker_threads');
const os = require('os');
const c = require('./common');

const { GROUP, fmt, toGb } = c;
const stress = process.argv.includes('--stress');
const lowMem = process.argv.includes('--low-mem');
const LOG_FILE = path.join(__dirname, 'monitor.log');

let warnings = 0;

function logWarning(text) {
  fs.appendFileSync(LOG_FILE, `[${c.timestamp()}] [${GROUP}] Предупреждение: ${text}\n`, 'utf8');
  warnings++;
}


function startStress() {
  for (let i = 0; i < os.cpus().length; i++) {
    const w = new Worker('while (true) { Math.sqrt(Math.random()); }', { eval: true });
    w.unref();
  }
}

function snapshot() {
  const sys = c.collectSystem();
  const cpu = c.collectCpu();
  const mem = c.collectMemory();
  const la = c.loadAverage();
  const user = c.collectUser();
  return {
    timestamp: c.timestamp(),
    group: GROUP,
    system: sys,
    cpu,
    memory: {
      totalGb: c.round2(toGb(mem.totalBytes)),
      freeGb: c.round2(toGb(mem.freeBytes)),
      usedPercent: c.round2(mem.usedPercent),
    },
    loadAverage: la ? la.map(c.round2) : 'недоступно',
    network: c.collectNetwork().map((i) => ({
      name: i.name, ipv4: i.ipv4, ipv6: i.ipv6, mac: c.maskMac(i.mac), internal: i.internal,
    })),
    user: {
      name: user.name, uid: user.uid, gid: user.gid,
      home: user.home, shell: user.shell, isRoot: user.isRoot,
    },
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

process.on('SIGINT', () => {
  console.log();
  console.log(`Мониторинг остановлен. Предупреждений: ${warnings}`);
  process.exit(0);
});

async function main() {
  console.log('=== Первичный сбор данных ===');
  console.log(JSON.stringify(snapshot(), null, 2));
  console.log();

  if (stress) {
    startStress();
    console.log('(режим --stress: ядра CPU нагружаются)');
  }

  console.log('=== Расчёт загрузки CPU (интервал 1 сек) ===');
  const a = c.cpuSample();
  await sleep(1000);
  const b = c.cpuSample();
  const d = c.cpuDiff(a, b);
  console.log(`Замер 1: total=${a.total}, idle=${a.idle}`);
  console.log(`Замер 2: total=${b.total}, idle=${b.idle}`);
  console.log(`busy_diff = ${d.busyDiff}, total_diff = ${d.totalDiff}`);
  console.log(`Загрузка = busy_diff / total_diff * 100 = ${fmt(d.percent, 1)}%`);
  console.log();

  console.log(`Мониторинг (группа ${GROUP}). Ctrl+C для выхода.`);
  let prev = c.cpuSample();
  let lastLen = 0;

  while (true) {
    await sleep(2000);

    const cur = c.cpuSample();
    const cpuPct = c.cpuDiff(prev, cur).percent;
    prev = cur;

    let mem = c.collectMemory();
    if (lowMem) {
      const free = Math.floor(mem.totalBytes * 0.05);
      mem = { ...mem, freeBytes: free, freePercent: 5, usedPercent: 95 };
    }

    const cpuMark = cpuPct > 80 ? ' ⚠⚠' : cpuPct > 50 ? ' ⚠' : '';
    const memLow = mem.freePercent < 10;

    const line =
      `CPU: ${fmt(cpuPct, 1)}% | RAM: ${fmt(mem.usedPercent, 1)}% ` +
      `(${fmt(toGb(mem.freeBytes))} ГБ свободно)${cpuMark}${memLow ? ' ⚠ RAM' : ''}`;

    process.stdout.write('\r' + line.padEnd(lastLen));
    lastLen = line.length;

    if (cpuPct > 80) logWarning(`CPU ${fmt(cpuPct, 1)}% (критично)`);
    else if (cpuPct > 50) logWarning(`CPU ${fmt(cpuPct, 1)}% (повышенная загрузка)`);
    if (memLow) logWarning(`свободно памяти ${fmt(mem.freePercent, 1)}% (меньше 10%)`);
  }
}

main();
