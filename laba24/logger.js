'use strict';

const fs = require('fs');
const path = require('path');

function timestamp() {
  const date = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function write(level, layer, message, extra) {
  const entry = { time: new Date().toISOString(), level, layer, msg: message, ...extra };
  if (process.env.LOG_FILE) {
    fs.mkdirSync(path.dirname(process.env.LOG_FILE), { recursive: true });
    fs.appendFileSync(process.env.LOG_FILE, `${JSON.stringify(entry)}\n`);
  }
  if (process.env.LOG_JSON === 'true') {
    console.log(JSON.stringify(entry));
    return;
  }
  console.log(`[${timestamp()}] [${layer}] ${message}`);
}

const logger = {
  debug: (layer, message, extra) => write('debug', layer, message, extra),
  info: (layer, message, extra) => write('info', layer, message, extra),
  warn: (layer, message, extra) => write('warn', layer, message, extra),
  error: (layer, message, extra) => write('error', layer, message, extra),
};

module.exports = { logger };
