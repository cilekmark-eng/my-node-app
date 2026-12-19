'use strict';

const os = require('os');
const { GROUP, collectSystem, formatUptime } = require('./common');

const s = collectSystem();

console.log(`=== Информация о системе (группа ${GROUP}) ===`);
console.log(`Платформа: ${s.platform}`);       
console.log(`Тип ОС: ${s.type}`);            
console.log(`Архитектура: ${s.arch}`);         
console.log(`Версия ОС: ${s.release}`);         
console.log(`Имя хоста: ${s.hostname}`);        
console.log(`Время работы: ${formatUptime(s.uptimeSec)} (${s.uptimeSec} сек)`);

switch (s.platform) {
  case 'win32':  console.log('Вы работаете в Windows'); break;
  case 'linux':  console.log('Вы работаете в Linux');   break;
  case 'darwin': console.log('Вы работаете в macOS');   break;
  default:       console.log('Неизвестная платформа');
}
