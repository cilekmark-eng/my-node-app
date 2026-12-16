'use strict';

const { Writable } = require('stream');

const GROUP = 'BBMO-01-23';
const STUDENT = 'Chilek Mark Gennadievich';

const CHUNKS = [
  `Group: ${GROUP}`,
  `Student: ${STUDENT}`,
  'Lab work: No. 21',
  'Topic: Streams in Node.js',
];

const HIGH_WATER_MARK = 60;

class LogWritable extends Writable {
  constructor(options) {
    super(options);
    this.written = 0;
  }

  _write(chunk, encoding, callback) {
    console.log(`[WRITE] ${chunk.toString('utf8').trim()}`);
    this.written += 1;
    setTimeout(callback, 80);
  }
}

console.log('\n=== Writable stream demo ===\n');

const sink = new LogWritable({ highWaterMark: HIGH_WATER_MARK });

sink.on('drain', () => {
  console.log('[DRAIN] Buffer freed, continue writing');
  writeNext();
});

sink.on('finish', () => {
  console.log('\n[FINISH] All data written');
  console.log(`Total written: ${sink.written} chunks`);
});

sink.on('error', (err) => {
  console.error(`[ERROR] ${err.message}`);
});

let index = 0;

function writeNext() {
  while (index < CHUNKS.length) {
    const ok = sink.write(CHUNKS[index] + '\n');
    index += 1;
    console.log(`write() returned: ${ok}${ok ? '' : '  <- buffer overflow!'}`);
    if (!ok) {
      return;
    }
  }
  sink.end();
}

writeNext();
