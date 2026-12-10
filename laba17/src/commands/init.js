'use strict';

const inquirer = require('inquirer');
const projectService = require('../services/projectService');
const logger = require('../utils/logger');
const { CliError } = require('../utils/errors');
const { readStdin } = require('../utils/stdin');

const { PROJECT_TYPES, OPTION_LABELS } = projectService;

function optionsFromFlags(opts) {
  return Object.keys(OPTION_LABELS)
    .filter((key) => Boolean(opts[key]))
    .map((key) => OPTION_LABELS[key]);
}

function summarize(result) {
  logger.success(`Проект "${result.name}" успешно инициализирован!`);
  logger.log(`Тип: ${result.typeLabel}`);
  logger.log(`Опции: ${result.options.length ? result.options.join(', ') : 'нет'}`);
  logger.log(`Git: ${result.git ? 'да' : 'нет'}`);
}

async function runInteractive(base) {
  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'name',
      message: 'Введите название проекта:',
      default: 'my-project',
      when: () => !base.name,
    },
    {
      type: 'list',
      name: 'type',
      message: 'Выберите тип проекта:',
      choices: PROJECT_TYPES.map((t) => ({ name: t.label, value: t.value })),
      when: () => !base.type,
    },
    {
      type: 'checkbox',
      name: 'choiceOptions',
      message: 'Выберите дополнительные опции:',
      choices: Object.entries(OPTION_LABELS).map(([value, name]) => ({ name, value })),
    },
    {
      type: 'confirm',
      name: 'git',
      message: 'Использовать Git?',
      default: true,
    },
    {
      type: 'password',
      name: 'token',
      message: 'Введите токен доступа:',
      mask: '*',
    },
  ]);

  const options = base.options.length
    ? base.options
    : (answers.choiceOptions || []).map((value) => OPTION_LABELS[value]);

  return projectService.init({
    name: base.name || answers.name,
    type: base.type || answers.type,
    options,
    git: answers.git,
    token: answers.token,
  });
}

// Задания 3 и 5: интерактивный init + работа через флаги.
module.exports = function register(program) {
  program
    .command('init')
    .description('инициализация проекта (интерактивно или через флаги)')
    .option('--name <name>', 'название проекта')
    .option('--type <type>', `тип проекта (${PROJECT_TYPES.map((t) => t.value).join(', ')})`)
    .option('--typescript', 'добавить TypeScript')
    .option('--eslint', 'добавить ESLint')
    .option('--prettier', 'добавить Prettier')
    .option('--jest', 'добавить Jest')
    .option('--git', 'инициализировать Git-репозиторий')
    .option('--token <token>', 'токен доступа')
    .option('--no-interactive', 'отключить интерактивный режим (для CI/CD)')
    .action(async (opts) => {
      const flagOptions = optionsFromFlags(opts);
      const canInteract = opts.interactive !== false && process.stdin.isTTY;

      // Неинтерактивный режим:
      // либо явно через --no-interactive, либо когда stdin не терминал.
      if (!canInteract) {
        const stdinName = await readStdin();
        const name = opts.name || stdinName;

        if (!name) {
          throw new CliError('в неинтерактивном режиме необходимо указать --name и --type');
        }
        if (!opts.type) {
          throw new CliError('недостаточно данных. Укажите --type');
        }

        summarize(
          projectService.init({
            name,
            type: opts.type,
            options: flagOptions,
            git: opts.git,
            token: opts.token,
          })
        );
        return;
      }

      // Все обязательные данные переданы флагами — диалог не запускается.
      if (opts.name && opts.type) {
        summarize(
          projectService.init({
            name: opts.name,
            type: opts.type,
            options: flagOptions,
            git: opts.git,
            token: opts.token,
          })
        );
        return;
      }

      // Интерактивный диалог.
      summarize(await runInteractive({ name: opts.name, type: opts.type, options: flagOptions }));
    });
};
