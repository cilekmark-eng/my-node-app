'use strict';

const reportService = require('../services/reportService');
const logger = require('../utils/logger');

// Задание 2: опции и флаги для генерации отчёта.
module.exports = function register(program) {
  program
    .command('generate')
    .description('сгенерировать отчёт')
    .option('-t, --type <type>', 'тип отчёта', 'html')
    .option('-o, --output <path>', 'путь для сохранения')
    .option('-f, --force', 'перезаписать существующий файл')
    .option('--dry-run', 'показать что будет сделано без выполнения')
    .action((opts, command) => {
      const { verbose } = command.optsWithGlobals();
      const result = reportService.generate({
        type: opts.type,
        output: opts.output,
        dryRun: opts.dryRun,
        force: opts.force,
      });

      if (result.dryRun) {
        result.messages.forEach((message) => logger.info(message));
        return;
      }

      if (verbose) {
        logger.verbose('Запуск генерации отчёта...');
        logger.verbose(`Тип отчёта: ${result.type}`);
        logger.verbose(`Путь сохранения: ${opts.output || result.output}`);
      }
      logger.success(`Отчёт успешно сгенерирован: ${opts.output || result.output}`);
    });
};
