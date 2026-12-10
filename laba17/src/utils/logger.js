'use strict';

const chalk = require('chalk');

const colorEnabled = !process.env.NO_COLOR && Boolean(process.stdout.isTTY);
chalk.level = colorEnabled ? 1 : 0;

let verboseEnabled = false;

function setVerbose(value) {
  verboseEnabled = Boolean(value);
}

function isVerbose() {
  return verboseEnabled;
}

function write(text) {
  process.stderr.write(text + '\n');
}

module.exports = {
  setVerbose,
  isVerbose,
  colorEnabled,
  success: (msg) => write(chalk.green('✔ ' + msg)),
  error: (msg) => write(chalk.red('✖ ' + msg)),
  warn: (msg) => write(chalk.yellow('⚠ ' + msg)),
  info: (msg) => write(chalk.blue(msg)),
  log: (msg) => write(msg),
  verbose: (msg) => {
    if (verboseEnabled) write(chalk.gray('[VERBOSE] ' + msg));
  },
};
