'use strict';

const convertService = require('../services/convertService');
const logger = require('../utils/logger');
const output = require('../utils/output');

// Задание 2: конвертация файла с длинными/короткими опциями.
module.exports = function register(program) {
  program
    .command('convert')
    .description('конвертировать файл')
    .option('-i, --input <path>', 'входной файл')
    .option('-t, --to <format>', 'целевой формат (json, csv, yaml, txt)', 'json')
    .option('-o, --output <path>', 'выходной файл')
    .action((opts) => {
      const result = convertService.convert({
        input: opts.input,
        to: opts.to,
        output: opts.output,
      });

      if (opts.output) {
        logger.success(`Файл сконвертирован: ${opts.output}`);
      } else {
        output.write(result.text.trimEnd());
      }
    });
};
