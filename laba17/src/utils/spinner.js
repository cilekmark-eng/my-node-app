'use strict';

const ora = require('ora');

// Спиннер пишет в stderr, чтобы не мешать данным в stdout.
function start(text) {
  const spinner = ora({ text, stream: process.stderr });
  spinner.start();
  return spinner;
}

module.exports = { start };
