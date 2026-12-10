'use strict';

const cliProgress = require('cli-progress');

// Прогресс-бар обновляется в одной строке (\r) и пишет в stderr.
function createBar() {
  return new cliProgress.SingleBar(
    {
      format: '[{bar}] {percentage}% | {value}/{total} | ETA: {eta_formatted}',
      barCompleteChar: '█',
      barIncompleteChar: '░',
      clearOnComplete: true,
      hideCursor: true,
      stream: process.stderr,
    },
    cliProgress.Presets.shades_classic
  );
}

module.exports = { createBar };
