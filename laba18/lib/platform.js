'use strict';

const os = require('os');
const { formatUptime } = require('./common');

function describePlatform(platform) {
  if (platform === 'win32') {
    return 'Вы работаете в Windows';
  }
  if (platform === 'linux') {
    return 'Вы работаете в Linux';
  }
  if (platform === 'darwin') {
    return 'Вы работаете в macOS';
  }
  return 'Неизвестная платформа';
}

function getPlatformInfo() {
  const platform = os.platform();
  const uptime = os.uptime();
  return {
    platform,
    type: os.type(),
    arch: os.arch(),
    release: os.release(),
    hostname: os.hostname(),
    uptime,
    uptimeText: formatUptime(uptime),
    platformName: describePlatform(platform)
  };
}

module.exports = { getPlatformInfo, describePlatform };
