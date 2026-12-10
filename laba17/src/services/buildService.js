'use strict';

const fs = require('fs');
const { CliError } = require('../utils/errors');

// Кандидаты на файл конфигурации, если путь не задан явно.
const DEFAULT_CANDIDATES = ['config.json', 'cli.config.json', 'package.json'];

function resolveConfig(configPath) {
  if (configPath) {
    return fs.existsSync(configPath) ? configPath : null;
  }
  return DEFAULT_CANDIDATES.find((candidate) => fs.existsSync(candidate)) || null;
}

function build({ config, dryRun = false } = {}) {
  const output = 'dist/my-cli.js';

  if (dryRun) {
    return {
      dryRun: true,
      output,
      messages: [
        `[DRY-RUN] Будет собрано: ${output}`,
        '[DRY-RUN] Файлы изменены не были (режим проверки)',
      ],
    };
  }

  const resolved = resolveConfig(config);
  if (!resolved) {
    throw new CliError(
      'файл конфигурации не найден\nУкажите путь через --config'
    );
  }

  return { dryRun: false, output, config: resolved, duration: '2.3s' };
}

module.exports = { build, resolveConfig };
