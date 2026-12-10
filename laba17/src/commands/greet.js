'use strict';

const greetService = require('../services/greetService');
const output = require('../utils/output');

// Задание 1: позиционный аргумент и вывод в stdout.
module.exports = function register(program) {
  program
    .command('greet <name>')
    .description('поприветствовать пользователя')
    .action((name) => {
      output.write(greetService.greet(name));
    });
};
