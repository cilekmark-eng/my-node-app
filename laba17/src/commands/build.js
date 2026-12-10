'use strict';

const buildService = require('../services/buildService');
const logger = require('../utils/logger');
const spinner = require('../utils/spinner');

// Задание 5: команда build со спиннером.
module.exports = function register(program) {
  program
    .command('build')
    .description('сборка проекта')
    .option('--config <path>', 'путь к файлу конфигурации')
    .option('--dry-run', 'показать план сборки без выполнения')
    .action((opts) => {
      const spin = spinner.start('Сборка проекта...');
      try {
        const result = buildService.build({ config: opts.config, dryRun: opts.dryRun });

        if (result.dryRun) {
          spin.stop();
          result.messages.forEach((message) => logger.info(message));
          return;
        }

        spin.succeed(`Сборка завершена за ${result.duration}`);
        logger.log(`Результат: ${result.output}`);
      } catch (err) {
        spin.fail('Сборка завершена с ошибкой');
        throw err;
      }
    });
};
