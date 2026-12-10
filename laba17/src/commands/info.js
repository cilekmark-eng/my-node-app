'use strict';

const infoService = require('../services/infoService');
const output = require('../utils/output');

// Задание 1: вывод информации о группе.
module.exports = function register(program) {
  program
    .command('info')
    .description('вывести информацию о группе')
    .action(() => {
      const info = infoService.getInfo();
      output.write(
        [
          `Группа: ${info.group}`,
          `Студент: ${info.student}`,
          `Лабораторная работа: ${info.lab}`,
          `Дата: ${info.date}`,
        ].join('\n')
      );
    });
};
