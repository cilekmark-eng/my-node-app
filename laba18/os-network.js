'use strict';

const { GROUP } = require('./lib/common');
const { getInterfaces, getPrimaryInterface } = require('./lib/network');
const { getUserInfo } = require('./lib/user');

const interfaces = getInterfaces();
const primary = getPrimaryInterface(interfaces);
const user = getUserInfo();

console.log('=== Сетевые интерфейсы ===');
interfaces.forEach((iface) => {
  console.log(`Интерфейс: ${iface.name}`);
  console.log(`IPv4: ${iface.ipv4 || 'нет'}`);
  console.log(`IPv6: ${iface.ipv6 || 'нет'}`);
  console.log(`MAC: ${iface.maskedMac || 'нет'}`);
  console.log(`Внутренний: ${iface.internal ? 'да' : 'нет'}`);
});
console.log(`Всего интерфейсов: ${interfaces.length}`);
if (primary) {
  console.log(`Основной интерфейс: ${primary.name} (${primary.ipv4})`);
} else {
  console.log('Основной интерфейс: не найден');
}

console.log('=== Информация о пользователе ===');
console.log(`Имя пользователя: ${user.username}`);
console.log(`UID: ${user.uidText}`);
console.log(`GID: ${user.gidText}`);
console.log(`Домашняя директория: ${user.homedir}`);
console.log(`Оболочка: ${user.shell}`);
console.log(`Группа: ${GROUP}`);
console.log(`Проверка root: ${user.isRoot ? 'да' : 'нет'}`);
