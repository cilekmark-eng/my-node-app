'use strict';

const fs = require('fs');
const processService = require('../services/processService');
const logger = require('../utils/logger');
const output = require('../utils/output');
const spinner = require('../utils/spinner');
const progress = require('../utils/progress');
const { CliError } = require('../utils/errors');

// Задание 4: цвета, спиннеры, прогресс-бары и разделение потоков.
module.exports = function register(program) {
  program
    .command('process')
    .description('обработка файлов с прогресс-баром и разделением потоков')
    .requiredOption('--files <files...>', 'список файлов для обработки')
    .option('-o, --output <path>', 'файл для записи результата (по умолчанию stdout)')
    .action((opts) => {
      const files = opts.files || [];
      if (files.length === 0) {
        throw new CliError('не указаны файлы (--files)');
      }

      const isTTY = Boolean(process.stderr.isTTY);
      const spin = spinner.start('Обработка файлов...');
      const bar = isTTY ? progress.createBar() : null;
      if (bar) bar.start(files.length, 0);

      const result = processService.processFiles({
        files,
        onProgress: (current) => {
          if (bar) bar.update(current);
        },
      });

      if (bar) bar.stop();
      spin.stop();

      // Логи и предупреждения — в stderr.
      result.processed.forEach((item) => logger.success(`Файл ${item.file} обработан`));
      result.missing.forEach((file) => logger.error(`Файл ${file} не найден`));
      if (result.missing.length > 0) {
        logger.warn(`Пропущено ${result.missing.length} файл(ов)`);
      }

      // Данные — в stdout (или в указанный файл).
      const json = JSON.stringify(result.data, null, 2);
      if (opts.output && opts.output !== '-') {
        fs.writeFileSync(opts.output, json + '\n', 'utf8');
      } else {
        output.write(result.data);
      }

      if (result.missing.length > 0) {
        process.exitCode = 1;
      }
    });
};
