'use strict';

const logger = require('./logger');

// Ожидаемая ошибка CLI с корректным кодом возврата.
class CliError extends Error {
  constructor(message, exitCode = 1) {
    super(message);
    this.name = 'CliError';
    this.exitCode = exitCode;
  }
}

function isProduction() {
  return process.env.NODE_ENV === 'production';
}

// Единая точка обработки ошибок.
// В production — краткое сообщение, в development — детальный стектрейс.
function handleError(err) {
  const known = err instanceof CliError;
  const message = (err && err.message) || 'Неизвестная ошибка';

  if (isProduction()) {
    logger.error(message);
  } else if (known) {
    logger.error(message);
  } else {
    logger.error((err && err.stack) || message);
  }

  process.exitCode = (err && err.exitCode) || 1;
}

// Перехват неотловленных ошибок вместо аварийного завершения со стектрейсом.
function setupProcessHandlers() {
  process.on('uncaughtException', (err) => {
    handleError(err);
    process.exit(1);
  });
  process.on('unhandledRejection', (err) => {
    handleError(err);
    process.exit(1);
  });
}

module.exports = { CliError, handleError, setupProcessHandlers, isProduction };
