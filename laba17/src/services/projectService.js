'use strict';

const { CliError } = require('../utils/errors');

const PROJECT_TYPES = [
  { value: 'web', label: 'Web-приложение' },
  { value: 'cli', label: 'CLI-утилита' },
  { value: 'lib', label: 'Библиотека' },
  { value: 'microservice', label: 'Микросервис' },
];

const OPTION_LABELS = {
  typescript: 'TypeScript',
  eslint: 'ESLint',
  prettier: 'Prettier',
  jest: 'Jest',
};

function typeLabel(value) {
  const found = PROJECT_TYPES.find((t) => t.value === value);
  if (!found) {
    throw new CliError(
      `недопустимый тип проекта "${value}". Допустимые: ${PROJECT_TYPES.map((t) => t.value).join(', ')}`
    );
  }
  return found.label;
}

// Инициализация проекта: собирает нормализованный объект результата.
function init({ name, type, options = [], git = false, token } = {}) {
  if (!name) throw new CliError('не указано название проекта (--name)');

  return {
    name,
    type,
    typeLabel: typeLabel(type),
    options,
    git: Boolean(git),
    hasToken: Boolean(token),
  };
}

module.exports = { init, PROJECT_TYPES, OPTION_LABELS };
