'use strict';

const { CliError } = require('../utils/errors');

const GROUP = 'ББМО-01-23';

// Бизнес-логика команды greet (не зависит от ввода-вывода).
function greet(name) {
  if (!name || !String(name).trim()) {
    throw new CliError('не указано имя пользователя');
  }
  return `Привет, ${name}! Добро пожаловать в CLI-приложение группы ${GROUP}.`;
}

module.exports = { greet, GROUP };
