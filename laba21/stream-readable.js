'use strict';

// Lab 21. Task 1 (basic level).
// A simple Readable stream: generating data in pieces and reading it in flowing mode.

const { Readable } = require('stream');

const GROUP = 'BBMO-01-23';
const STUDENT = 'Chilek Mark Gennadievich';

// The pieces of data the stream yields one chunk at a time.
const CHUNKS = [
  `Group: ${GROUP}`,
  `Student: ${STUDENT}`,
  'Lab work: No. 21',
  'Topic: Streams in Node.js',
];

// A Readable stream that generates data piece by piece.
class InfoReadable extends Readable {
  constructor(items, options) {
    super(options);
    this.items = items;
    this.index = 0;
  }

  _read() {
    if (this.index >= this.items.length) {
      this.push(null); // end of stream
      return;
    }
    this.push(Buffer.from(this.items[this.index++], 'utf8'));
  }
}

console.log('\n=== Readable stream demo ===\n');

const source = new InfoReadable(CHUNKS);
let chunksCount = 0;
let totalBytes = 0;

source.on('data', (chunk) => {
  chunksCount += 1;
  totalBytes += chunk.length;
  console.log(`[CHUNK ${chunksCount}] ${chunk.toString('utf8')}`);
});

source.on('end', () => {
  console.log('\n[END] Stream finished');
  console.log(`Total chunks received: ${chunksCount}`);
  console.log(`Total data size: ${totalBytes} bytes`);
});

source.on('error', (err) => {
  console.error(`[ERROR] ${err.message}`);
});
