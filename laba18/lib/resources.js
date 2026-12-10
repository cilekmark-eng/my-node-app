'use strict';

const os = require('os');
const { toGB, round2 } = require('./common');

function getCpuInfo() {
  const cpus = os.cpus();
  const cores = cpus.length;
  const model = cores > 0 ? cpus[0].model.trim() : 'неизвестно';
  const frequencies = cpus.map((c) => c.speed);
  const avgSpeed = cores > 0
    ? frequencies.reduce((a, b) => a + b, 0) / cores
    : 0;
  return { cores, model, frequencies, avgSpeed: Math.round(avgSpeed) };
}

function getMemoryInfo() {
  const total = os.totalmem();
  const free = os.freemem();
  const used = total - free;
  return {
    totalBytes: total,
    freeBytes: free,
    usedBytes: used,
    totalGB: round2(toGB(total)),
    freeGB: round2(toGB(free)),
    usedGB: round2(toGB(used)),
    usedPercent: round2((used / total) * 100),
    freePercent: round2((free / total) * 100)
  };
}

function getLoadAverage() {
  const values = os.loadavg().map((v) => round2(v));
  return { values, available: os.platform() !== 'win32' };
}

module.exports = { getCpuInfo, getMemoryInfo, getLoadAverage };
