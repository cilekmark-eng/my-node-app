'use strict';

// Lab 21. Task 4 (hard level).
// Transform streams, object mode and async iterators.

const { Readable, Transform, Writable } = require('stream');
const { pipeline } = require('stream/promises');

const GROUP = 'BBMO-01-23';
const OTHER_GROUP = 'BBMO-02-23';

// 1. UpperCaseTransform: a string -> upper case with the group prefix.
class UpperCaseTransform extends Transform {
  _transform(chunk, encoding, callback) {
    callback(null, `[${GROUP}] ${chunk.toString('utf8').toUpperCase()}`);
  }
}

// 2. JsonParserTransform: a JSON string -> an object (object mode on the readable side).
class JsonParserTransform extends Transform {
  constructor(options) {
    super({ readableObjectMode: true, writableObjectMode: false, ...options });
  }

  _transform(chunk, encoding, callback) {
    try {
      callback(null, JSON.parse(chunk.toString('utf8')));
    } catch (err) {
      callback(err);
    }
  }
}

// 3. FilterTransform: keeps only the objects that satisfy the predicate.
class FilterTransform extends Transform {
  constructor(predicate, options) {
    super({ objectMode: true, ...options });
    this.predicate = predicate;
  }

  _transform(obj, encoding, callback) {
    if (this.predicate(obj)) callback(null, obj);
    else callback();
  }
}

// UpperCaseTransform demo.
async function demoTransform() {
  console.log('\n=== Transform stream demo ===');
  const inputs = ['group bbmo-01-23', 'student chilek mark gennadievich'];
  const outputs = [];

  for await (const out of Readable.from(inputs, { objectMode: false }).pipe(new UpperCaseTransform())) {
    outputs.push(out.toString('utf8'));
  }

  inputs.forEach((input, i) => {
    console.log(`Input:  "${input}"`);
    console.log(`Output: "${outputs[i]}"`);
    console.log('');
  });
}

// Object mode demo.
async function demoObjectMode() {
  console.log('=== Object Mode demo ===');
  const students = [
    { id: 1, name: 'Ivan', group: GROUP },
    { id: 2, name: 'Maria', group: OTHER_GROUP },
    { id: 3, name: 'Peter', group: GROUP },
  ];

  const printer = () =>
    new Writable({
      objectMode: true,
      write(obj, encoding, callback) {
        console.log(`[OBJECT] { id: ${obj.id}, name: "${obj.name}", group: "${obj.group}" }`);
        callback();
      },
    });

  await pipeline(Readable.from(students, { objectMode: true }), printer());

  console.log(`\nAfter filtering (only ${GROUP}):`);
  await pipeline(
    Readable.from(students, { objectMode: true }),
    new FilterTransform((s) => s.group === GROUP),
    printer()
  );
}

// Async iterator demo.
async function demoAsyncIterator() {
  console.log('\n=== Async iterator demo ===');
  const source = Readable.from(['Data 1', 'Data 2', 'Data 3']);
  let n = 0;
  for await (const chunk of source) {
    n += 1;
    console.log(`[ASYNC] Received chunk ${n}: "${chunk}"`);
  }
  console.log('[ASYNC] Stream finished');
}

// Transform chain: read -> JSON -> count -> filter -> write.
async function demoChain() {
  console.log('\n=== Transform chain ===');
  console.log('Read -> JSON parser -> Filter -> Write');

  const lines = [];
  for (let i = 1; i <= 10; i += 1) {
    const group = i <= 3 ? GROUP : OTHER_GROUP;
    lines.push(JSON.stringify({ id: i, name: `Student ${i}`, group }));
  }

  let processed = 0;
  const counter = new Transform({
    objectMode: true,
    transform(obj, encoding, callback) {
      processed += 1;
      callback(null, obj);
    },
  });

  const kept = [];
  await pipeline(
    Readable.from(lines, { objectMode: false }),
    new JsonParserTransform(),
    counter,
    new FilterTransform((s) => s.group === GROUP),
    new Writable({
      objectMode: true,
      write(obj, encoding, callback) {
        kept.push(obj);
        callback();
      },
    })
  );

  console.log(`[OK] Processed ${processed} lines, filtered out ${processed - kept.length}`);
}

(async () => {
  await demoTransform();
  await demoObjectMode();
  await demoAsyncIterator();
  await demoChain();
})();
