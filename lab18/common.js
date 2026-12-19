'use strict';
const os = require('os');
const { spawnSync } = require('child_process');

const GROUP = 'ББМО-01-23';

const isWindows = () => os.platform() === 'win32';

const pad = (n) => String(n).padStart(2, '0');

function timestamp(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
         `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const fmt = (x, digits = 2) => Number(x).toFixed(digits);
const round2 = (x) => Math.round(x * 100) / 100;
const toGb = (bytes) => bytes / 1024 ** 3;

function formatUptime(sec) {
  sec = Math.floor(sec);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h} ч ${m} мин ${s} сек`;
}

function collectSystem() {
  return {
    platform: os.platform(),
    type: os.type(),
    arch: os.arch(),
    release: os.release(),
    hostname: os.hostname(),
    uptimeSec: Math.floor(os.uptime()),
  };
}

function collectCpu() {
  const cpus = os.cpus();
  const freqMhz = cpus.map((c) => c.speed);
  const avgMhz = freqMhz.length
    ? Math.round(freqMhz.reduce((a, b) => a + b, 0) / freqMhz.length)
    : 0;
  return {
    logicalCores: cpus.length,
    model: cpus.length ? cpus[0].model.trim() : 'неизвестно',
    freqMhz,
    avgMhz,
  };
}

function collectMemory() {
  const total = os.totalmem();
  const free = os.freemem();
  return {
    totalBytes: total,
    freeBytes: free,
    usedBytes: total - free,
    freePercent: (free * 100) / total,
    usedPercent: 100 - (free * 100) / total,
  };
}

function loadAverage() {
  if (isWindows()) return null;
  return os.loadavg();
}

function maskMac(mac) {
  if (!mac || mac === '00:00:00:00:00:00') return 'нет';
  const parts = mac.toUpperCase().split(':');
  return [...parts.slice(0, 3), ...parts.slice(3).map(() => '**')].join(':');
}

function collectNetwork() {
  const result = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    if (!addrs) continue;
    const v4 = addrs.filter((a) => a.family === 'IPv4' || a.family === 4).map((a) => a.address);
    const v6 = addrs.filter((a) => a.family === 'IPv6' || a.family === 6).map((a) => a.address);
    if (!v4.length && !v6.length) continue;
    result.push({
      name,
      ipv4: v4,
      ipv6: v6,
      mac: addrs[0].mac,
      internal: addrs[0].internal,
    });
  }
  return result;
}

function isWindowsAdmin() {
  const r = spawnSync('net', ['session'], { stdio: 'ignore' });
  return r.status === 0;
}

function collectUser() {
  const u = os.userInfo();
  const shell = u.shell || process.env.COMSPEC || 'не определена';
  const root = isWindows() ? isWindowsAdmin() : (u.uid === 0 || u.username === 'root');
  return {
    name: u.username,
    uid: u.uid,
    gid: u.gid,
    home: u.homedir,
    shell,
    isRoot: root,
  };
}

function cpuSample() {
  let total = 0;
  let idle = 0;
  for (const c of os.cpus()) {
    const t = c.times;
    total += t.user + t.nice + t.sys + t.idle + t.irq;
    idle += t.idle;
  }
  return { total, idle };
}

function cpuDiff(a, b) {
  const totalDiff = b.total - a.total;
  const idleDiff = b.idle - a.idle;
  const busyDiff = totalDiff - idleDiff;
  const percent = totalDiff <= 0 ? 0 : Math.min(100, Math.max(0, (busyDiff / totalDiff) * 100));
  return { busyDiff, totalDiff, percent };
}

module.exports = {
  GROUP, isWindows, timestamp, fmt, round2, toGb, formatUptime,
  collectSystem, collectCpu, collectMemory, loadAverage,
  maskMac, collectNetwork, collectUser, cpuSample, cpuDiff,
};
