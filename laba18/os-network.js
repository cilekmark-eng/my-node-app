'use strict';

const os = require('os');

const GROUP = 'ББМО-01-23';

function maskMac(mac) {
  if (!mac) {
    return 'отсутствует';
  }
  const parts = mac.split(':');
  if (parts.length !== 6) {
    return mac;
  }
  return `${parts[0]}:${parts[1]}:${parts[2]}:**:**:**`;
}

function collectNetworkInfo() {
  const interfaces = os.networkInterfaces();
  const list = [];
  let primary = null;

  for (const [name, addresses] of Object.entries(interfaces)) {
    for (const address of addresses) {
      const entry = {
        name,
        family: address.family === 4 || address.family === 'IPv4' ? 'IPv4' : 'IPv6',
        address: address.address,
        mac: maskMac(address.mac),
        internal: address.internal,
      };
      list.push(entry);

      if (!primary && entry.family === 'IPv4' && !entry.internal) {
        primary = entry;
      }
    }
  }

  return { interfaces: list, primary };
}

function collectUserInfo() {
  const info = os.userInfo();
  const isUnix = os.platform() !== 'win32';
  const isRoot = isUnix && info.uid === 0;

  return {
    username: info.username,
    uid: isUnix ? info.uid : 'недоступно (Windows)',
    gid: isUnix ? info.gid : 'недоступно (Windows)',
    homedir: info.homedir,
    shell: info.shell || 'недоступно (Windows)',
    isRoot,
  };
}

function printNetworkInfo() {
  const network = collectNetworkInfo();
  const user = collectUserInfo();

  console.log('=== Сетевые интерфейсы ===');
  for (const item of network.interfaces) {
    console.log(`Интерфейс: ${item.name}`);
    console.log(`${item.family}: ${item.address}`);
    console.log(`MAC: ${item.mac}`);
    console.log(`Внутренний: ${item.internal ? 'да' : 'нет'}`);
    console.log('');
  }
  console.log(`Всего интерфейсов: ${network.interfaces.length}`);
  if (network.primary) {
    console.log(`Основной интерфейс: ${network.primary.name} (${network.primary.address})`);
  } else {
    console.log('Основной интерфейс: не найден');
  }
  console.log('');
  console.log('=== Информация о пользователе ===');
  console.log(`Имя пользователя: ${user.username}`);
  console.log(`UID: ${user.uid}`);
  console.log(`GID: ${user.gid}`);
  console.log(`Домашняя директория: ${user.homedir}`);
  console.log(`Оболочка: ${user.shell}`);
  console.log(`Группа: ${GROUP}`);
  console.log(`Проверка root: ${user.isRoot ? 'да (пользователь root!)' : 'нет'}`);
}

if (require.main === module) {
  printNetworkInfo();
}

module.exports = { maskMac, collectNetworkInfo, collectUserInfo, printNetworkInfo };
