'use strict';

const { EventEmitter } = require('node:events');
const { GROUP } = require('./lib/common');

class DatabaseConnection extends EventEmitter {
  constructor(name) {
    super();
    this.name = name || 'students-db';
    this.connected = false;
  }

  log(message) {
    console.log(`[EVENT] ${message}`);
  }

  connect() {
    this.log('Подключение к БД...');
    this.connected = true;
    this.emit('connect');
    return this;
  }

  query(sql) {
    if (!this.connected) {
      this.emit('error', new Error('Нет активного соединения'));
      return this;
    }
    this.log(`Выполнение запроса: ${sql}`);
    const isSelect = sql.trim().toUpperCase().startsWith('SELECT');
    this.emit('query', sql, isSelect ? '50 записей' : '1 запись добавлена');
    return this;
  }

  close() {
    this.log('Закрытие соединения');
    this.connected = false;
    this.emit('close');
    return this;
  }
}

if (process.argv[2] === 'crash') {
  console.log('=== Демонстрация падения без слушателя error ===');
  const broken = new DatabaseConnection();
  broken.emit('error', new Error('Connection timeout'));
  console.log('Эта строка не будет выведена');
} else {
  console.log(`=== DatabaseConnection (группа ${GROUP}) ===`);

  const db = new DatabaseConnection();
  db.on('connect', () => db.log('Соединение установлено'));
  db.on('query', (sql, result) => db.log(`Результат: ${result}`));
  db.on('close', () => db.log('Соединение закрыто'));

  db.connect();
  db.query('SELECT * FROM students');
  db.query('INSERT INTO students');
  db.close();

  console.log('=== Демонстрация ошибки ===');
  db.on('error', (error) => db.log(`Ошибка: ${error.message}`));
  db.emit('error', new Error('Connection timeout'));
  console.log('(без слушателя error — процесс упал бы с исключением)');
}
