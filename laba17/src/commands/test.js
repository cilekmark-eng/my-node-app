'use strict';

const testService = require('../services/testService');
const logger = require('../utils/logger');
const spinner = require('../utils/spinner');

// Задание 5: команда запуска тестов проекта.
module.exports = function register(program) {
  program
    .command('test')
    .description('запуск тестов проекта')
    .action(() => {
      const spin = spinner.start('Запуск тестов...');
      const result = testService.runTests();
      spin.succeed(`Пройдено: ${result.passed}/${result.total} тестов`);
      logger.success(`Покрытие: ${result.coverage}%`);
    });
};
