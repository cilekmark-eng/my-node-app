'use strict';

const { GROUP } = require('./lib/common');
const { getPlatformInfo } = require('./lib/platform');

const info = getPlatformInfo();

console.log(`=== Информация о системе (группа ${GROUP}) ===`);
console.log(`Платформа: ${info.platform}`);
console.log(`Тип ОС: ${info.type}`);
console.log(`Архитектура: ${info.arch}`);
console.log(`Версия ОС: ${info.release}`);
console.log(`Имя хоста: ${info.hostname}`);
console.log(`Время работы: ${info.uptimeText}`);
console.log(info.platformName);
