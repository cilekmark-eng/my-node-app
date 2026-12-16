'use strict';

const os = require('os');

const GROUP = 'ББМО-01-23';

function formatUptime(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${hours} ч ${minutes} мин ${seconds} сек`;
}

function getPlatformMessage(platform) {
  switch (platform) {
    case 'win32':
      return 'Вы работаете в Windows';
    case 'linux':
      return 'Вы работаете в Linux';
    case 'darwin':
      return 'Вы работаете в macOS';
    default:
      return 'Неизвестная платформа';
  }
}

function collectPlatformInfo() {
  const platform = os.platform();

  return {
    platform,
    type: os.type(),
    arch: os.arch(),
    release: os.release(),
    hostname: os.hostname(),
    uptime: formatUptime(os.uptime()),
    message: getPlatformMessage(platform),
  };
}

function printPlatformInfo(info) {
  console.log(`=== Информация о системе (группа ${GROUP}) ===`);
  console.log(`Платформа: ${info.platform}`);
  console.log(`Тип ОС: ${info.type}`);
  console.log(`Архитектура: ${info.arch}`);
  console.log(`Версия ОС: ${info.release}`);
  console.log(`Имя хоста: ${info.hostname}`);
  console.log(`Время работы: ${info.uptime}`);
  console.log(info.message);
}

if (require.main === module) {
  printPlatformInfo(collectPlatformInfo());
}

module.exports = { collectPlatformInfo, printPlatformInfo, formatUptime, getPlatformMessage };
