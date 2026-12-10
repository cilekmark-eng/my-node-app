'use strict';

const inquirer = require('inquirer');
const deployService = require('../services/deployService');
const logger = require('../utils/logger');
const spinner = require('../utils/spinner');
const { CliError } = require('../utils/errors');

// Задание 5: команда deploy с подтверждением для production.
module.exports = function register(program) {
  program
    .command('deploy')
    .description('развёртывание проекта')
    .option('-e, --env <env>', 'окружение (development, staging, production)', 'production')
    .option('-f, --force', 'развернуть без подтверждения')
    .action(async (opts) => {
      if (opts.env === 'production' && !opts.force) {
        logger.warn('Вы собираетесь развернуть проект в production!');

        if (!process.stdin.isTTY) {
          throw new CliError(
            'в неинтерактивном режиме для развёртывания в production требуется --force'
          );
        }

        const { confirmed } = await inquirer.prompt([
          { type: 'confirm', name: 'confirmed', message: 'Продолжить?', default: false },
        ]);
        if (!confirmed) {
          logger.info('Развёртывание отменено');
          return;
        }
      }

      const spin = spinner.start('Развёртывание...');
      const result = deployService.deploy({ env: opts.env, force: opts.force });
      spin.succeed('Развёрнуто успешно');
      logger.log(`URL: ${result.url}`);
    });
};
