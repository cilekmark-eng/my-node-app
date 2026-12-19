'use strict';
const { GROUP, isWindows, maskMac, collectNetwork, collectUser } = require('./common');

const ifaces = collectNetwork();
console.log('=== Сетевые интерфейсы ===');
for (const i of ifaces) {
  console.log(`Интерфейс: ${i.name}`);
  i.ipv4.forEach((a) => console.log(`  IPv4: ${a}`));
  i.ipv6.forEach((a) => console.log(`  IPv6: ${a}`));
  console.log(`  MAC: ${maskMac(i.mac)}`);       
  console.log(`  Внутренний: ${i.internal ? 'да' : 'нет'}`);
  console.log();
}
console.log(`Всего интерфейсов: ${ifaces.length}`);

const primary = ifaces.find((i) => !i.internal && i.ipv4.length > 0);
console.log(primary
  ? `Основной интерфейс: ${primary.name} (${primary.ipv4[0]})`
  : 'Основной интерфейс: не найден');
console.log();

const u = collectUser();
console.log('=== Информация о пользователе ===');
console.log(`Имя пользователя: ${u.name}`);
if (isWindows()) {
  console.log('UID: -1 (в Windows не применимо)');
  console.log('GID: -1 (в Windows не применимо)');
} else {
  console.log(`UID: ${u.uid}`);
  console.log(`GID: ${u.gid}`);
}
console.log(`Домашняя директория: ${u.home}`);
console.log(`Оболочка по умолчанию: ${u.shell}`);
console.log(`Группа: ${GROUP}`);
console.log(`Проверка root: ${u.isRoot ? 'да' : 'нет'}`);
if (u.isRoot) {
  console.log('⚠ ПРЕДУПРЕЖДЕНИЕ: запуск от root/администратора небезопасен!');
} else {
  console.log('OK: пользователь не root');
}
