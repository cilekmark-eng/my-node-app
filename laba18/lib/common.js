'use strict';

const GROUP = 'ББМО-01-23';

function formatUptime(seconds) {
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return `${hours} ч ${minutes} мин ${secs} сек`;
}

function toGB(bytes) {
  return bytes / 1024 ** 3;
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function maskMac(mac) {
  if (!mac) {
    return mac;
  }
  const parts = mac.split(':');
  if (parts.length !== 6) {
    return mac;
  }
  return `${parts[0]}:${parts[1]}:${parts[2]}:**:**:**`;
}

function timestamp(date) {
  const d = date || new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

module.exports = { GROUP, formatUptime, toGB, round2, maskMac, timestamp };
