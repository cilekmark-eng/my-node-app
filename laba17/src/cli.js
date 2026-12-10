'use strict';

const { Command } = require('commander');
const errors = require('./utils/errors');
const logger = require('./utils/logger');

const registerGreet = require('./commands/greet');
const registerInfo = require('./commands/info');
const registerGenerate = require('./commands/generate');
const registerConvert = require('./commands/convert');
const registerInit = require('./commands/init');
const registerBuild = require('./commands/build');
const registerTest = require('./commands/test');
const registerDeploy = require('./commands/deploy');
const registerProcess = require('./commands/process');

const VERSION = '1.0.0';

function buildProgram() {
  const program = new Command();

  program
    .name('my-cli')
    .description('CLI-приложение для лабораторной работы №17')
    .version(VERSION, '-V, --version', 'output the version number')
    .option('-v, --verbose', 'подробный вывод')
    .showHelpAfterError();

  registerGreet(program);
  registerInfo(program);
  registerGenerate(program);
  registerConvert(program);
  registerInit(program);
  registerBuild(program);
  registerTest(program);
  registerDeploy(program);
  registerProcess(program);

  program.on('command:*', (operands) => {
    logger.error(`неизвестная команда "${operands[0]}"`);
    logger.info('Для справки используйте: my-cli --help');
    process.exit(1);
  });

  return program;
}

function run(argv) {
  errors.setupProcessHandlers();
  const program = buildProgram();

  if (argv.length <= 2) {
    program.outputHelp();
    return;
  }

  program.parseAsync(argv).catch((err) => {
    errors.handleError(err);
    process.exit(1);
  });
}

module.exports = { run, buildProgram, VERSION };
