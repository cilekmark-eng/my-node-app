'use strict';

const EventEmitter = require('events');
const { execFileSync } = require('child_process');

const GROUP = 'ББМО-01-23';

class DatabaseConnection extends EventEmitter {
  constructor(name) {
    super();
    this.name = name;
    this.connected = false;
  }

  connect() {
    this.connected = true;
    this.emit('connect', { name: this.name, group: GROUP });
    return this;
  }

  query(sql) {
    if (!this.connected) {
      this.error('Нет соединения с БД');
      return this;
    }
    const rows = sql.trim().toUpperCase().startsWith('SELECT') ? 50 : 1;
    this.emit('query', { sql, rows });
    return this;
  }

  close() {
    this.connected = false;
    this.emit('close', { name: this.name });
    return this;
  }

  error(message) {
    this.emit('error', new Error(message));
    return this;
  }
}

console.log(`=== DatabaseConnection (группа ${GROUP}) ===`);

const db = new DatabaseConnection('students.db');

db.on('connect', () => console.log('[EVENT] Соединение установлено'));
db.on('query', ({ sql, rows }) => {
  console.log(`[EVENT] Выполнение запроса: ${sql}`);
  console.log(`[EVENT] Результат: ${rows} ${rows === 1 ? 'запись добавлена' : 'записей'}`);
});
db.on('close', () => console.log('[EVENT] Соединение закрыто'));

console.log('[EVENT] Подключение к БД...');
db.connect()
  .query('SELECT * FROM students')
  .query('INSERT INTO students');
console.log('[EVENT] Закрытие соединения');
db.close();

console.log('');
console.log('=== Демонстрация ошибки ===');
db.on('error', (error) => console.log(`[EVENT] Ошибка: ${error.message}`));
db.error('Connection timeout');
console.log('(без слушателя error процесс упал бы с исключением)');

console.log('');
console.log('=== Падение без слушателя error ===');
const crashCode = "const { EventEmitter } = require('events'); const emitter = new EventEmitter(); emitter.emit('error', new Error('Connection timeout'));";

try {
  execFileSync(process.execPath, ['-e', crashCode], { encoding: 'utf8', stdio: 'pipe' });
} catch (error) {
  const stderr = String(error.stderr || '').trim();
  const lines = stderr.split('\n');
  const index = lines.findIndex((line) => line.startsWith('Error:'));
  console.log(`Дочерний процесс завершился с кодом ${error.status}`);
  console.log(lines.slice(index, index + 4).join('\n'));
}
