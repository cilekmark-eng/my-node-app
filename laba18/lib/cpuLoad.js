'use strict';

const os = require('os');

function cpuTimesSnapshot() {
  return os.cpus().map((c) => c.times);
}

function sumTimes(times) {
  return Object.values(times).reduce((a, b) => a + b, 0);
}

function calculateLoad(start, end) {
  const length = Math.min(start.length, end.length);
  let idleDiff = 0;
  let totalDiff = 0;
  for (let i = 0; i < length; i += 1) {
    idleDiff += end[i].idle - start[i].idle;
    totalDiff += sumTimes(end[i]) - sumTimes(start[i]);
  }
  if (totalDiff <= 0) {
    return 0;
  }
  const busyDiff = totalDiff - idleDiff;
  const load = (busyDiff / totalDiff) * 100;
  return Math.max(0, Math.min(100, Math.round(load * 10) / 10));
}

function measureCpuLoad(intervalMs) {
  return new Promise((resolve) => {
    const start = cpuTimesSnapshot();
    setTimeout(() => {
      resolve(calculateLoad(start, cpuTimesSnapshot()));
    }, intervalMs);
  });
}

module.exports = { cpuTimesSnapshot, sumTimes, calculateLoad, measureCpuLoad };
