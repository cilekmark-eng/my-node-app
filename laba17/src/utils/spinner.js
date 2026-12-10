'use strict';

const ora = require('ora');

function start(text) {
  const spinner = ora({ text, stream: process.stderr });
  spinner.start();
  return spinner;
}

module.exports = { start };
