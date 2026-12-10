'use strict';

const logger = require('./logger');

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
