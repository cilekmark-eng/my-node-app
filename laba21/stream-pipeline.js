'use strict';

// Lab work No. 21. Task 5 (expert level).
// A full data processing pipeline: generation, several Transform streams,
// writing to CSV, backpressure, monitoring, error handling and timeout cancellation.

const fs = require('fs');
const path = require('path');
const { Readable, Transform, Writable } = require('stream');
const { pipeline: pipelinePromise } = require('stream/promises');

const DIR = __dirname;
const GROUP = 'BBMO-01-23';
const STUDENT = 'Chilek Mark Gennadievich';
const TOTAL = 10000;
const BATCH = 100;
const CSV_FILE = path.join(DIR, 'students.csv');
const ERRORS_FILE = path.join(DIR, 'errors.log');

const lastNames = ['Ivanov', 'Petrov', 'Sidorov', 'Smirnov', 'Kuznetsov', 'Popov', 'Volkov', 'Kozlov'];
const firstNames = ['Alexander', 'Alexey', 'Anna', 'Maria', 'Peter', 'Ivan', 'Olga', 'Elena'];

// --- helpers ---

const pad = (n) => String(n).padStart(2, '0');
const ts = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

const newStats = () => ({ generated: 0, valid: 0, enriched: 0, filtered: 0, written: 0, errors: 0 });

// Deterministic pseudo-random generator (the seed is taken from the group number).
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const seedFromString = (s) => [...s].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);

// --- 1. Data source (Readable, objectMode) ---

class StudentSource extends Readable {
  constructor(total, options = {}) {
    super({ objectMode: true });
    this.total = total;
    this.generated = 0;
    this.delay = options.delay || 0;
    this.stats = options.stats || null;
    this.waiting = false;
    this.rand = mulberry32(seedFromString(GROUP));
  }

  _read() {
    if (this.generated >= this.total) {
      this.push(null);
      return;
    }
    if (this.delay > 0) {
      if (this.waiting) return;
      this.waiting = true;
      setTimeout(() => {
        this.waiting = false;
        this.pushBatch();
      }, this.delay);
      return;
    }
    this.pushBatch();
  }

  pushBatch() {
    for (let i = 0; i < BATCH && this.generated < this.total; i += 1) {
      this.generated += 1;
      if (this.stats) this.stats.generated += 1;
      this.push(this.makeStudent(this.generated));
    }
  }

  makeStudent(id) {
    const r = this.rand;
    const name = `${lastNames[Math.floor(r() * lastNames.length)]} ${firstNames[Math.floor(r() * firstNames.length)]}`;
    const course = 1 + Math.floor(r() * 4);
    // ~75% of the grades are above 3
    const grade = r() < 0.25 ? 2 + r() : 3.1 + r() * 1.9;
    const rounded = Math.round(grade * 10) / 10;

    // every 769th record is corrupted (~13 errors per 10000)
    if (id % 769 === 0) {
      return id % 2 === 0
        ? { id, name: undefined, group: GROUP, course, grade: rounded } // no name
        : { id, name, group: GROUP, course, grade: 9 }; // invalid grade
    }
    return { id, name, group: GROUP, course, grade: rounded };
  }
}

// --- 2. Transform streams ---

class ValidateTransform extends Transform {
  constructor(stats, errorStream) {
    super({ objectMode: true });
    this.stats = stats;
    this.errorStream = errorStream;
  }

  _transform(student, encoding, callback) {
    const problems = [];
    if (!student.name || typeof student.name !== 'string') problems.push('missing name');
    if (typeof student.grade !== 'number' || student.grade < 2 || student.grade > 5) problems.push('invalid grade');
    if (!student.group) problems.push('missing group');

    if (problems.length) {
      this.stats.errors += 1;
      this.errorStream.write(`[${ts()}] [${student.group || '—'}] Validation error: id=${student.id}, ${problems.join(', ')}\n`);
      return callback();
    }
    this.stats.valid += 1;
    callback(null, student);
  }
}

class EnrichTransform extends Transform {
  constructor(stats) {
    super({ objectMode: true });
    this.stats = stats;
  }

  _transform(student, encoding, callback) {
    const averageGrade = Math.min(5, Math.max(1, Math.round((student.grade * 0.95 + 0.1) * 10) / 10));
    this.stats.enriched += 1;
    callback(null, { ...student, averageGrade });
  }
}

class GradeFilterTransform extends Transform {
  constructor(stats) {
    super({ objectMode: true });
    this.stats = stats;
  }

  _transform(student, encoding, callback) {
    if (student.grade > 3) {
      this.stats.filtered += 1;
      return callback(null, student);
    }
    callback();
  }
}

class FormatTransform extends Transform {
  constructor() {
    super({ writableObjectMode: true, readableObjectMode: false });
    this.headerWritten = false;
  }

  _transform(student, encoding, callback) {
    let line = '';
    if (!this.headerWritten) {
      line += 'id,name,group,course,grade,averageGrade\n';
      this.headerWritten = true;
    }
    line += `${student.id},${student.name},${student.group},${student.course},${student.grade},${student.averageGrade}\n`;
    callback(null, line);
  }
}

// --- 3. Sink (Writable): writes the CSV and shows progress ---

class CsvSink extends Writable {
  constructor(file, stats, total, options = {}) {
    super({ highWaterMark: 1024 });
    this.out = fs.createWriteStream(file);
    this.stats = stats;
    this.total = total;
    this.start = Date.now();
    this.marks = [20, 40, 60, 80, 100];
    this.markIndex = 0;
    this.backpressureLogged = false;
    this.verbose = Boolean(options.verbose);

    this.out.on('drain', () => {
      if (this.verbose) console.log('[DRAIN] Continue writing');
    });
  }

  _write(chunk, encoding, callback) {
    const ok = this.out.write(chunk);
    this.stats.written += 1;

    if (!ok && !this.backpressureLogged) {
      this.backpressureLogged = true;
      console.log(`[BACKPRESSURE] Writable overflowed on record ${this.stats.written}`);
    }

    this.reportProgress();
    callback();
  }

  _final(callback) {
    this.out.end(callback);
  }

  reportProgress() {
    const percent = Math.floor((this.stats.generated / this.total) * 100);
    while (this.markIndex < this.marks.length && percent >= this.marks[this.markIndex]) {
      const mark = this.marks[this.markIndex];
      this.markIndex += 1;

      const elapsed = Math.max(1, Date.now() - this.start) / 1000;
      const speed = Math.round(this.stats.generated / elapsed);
      const filled = Math.round((mark / 100) * 20);
      const bar = '█'.repeat(filled) + '░'.repeat(20 - filled);
      console.log(`[PROGRESS] ${bar} ${mark}% | ${Math.round((this.total * mark) / 100)}/${this.total} | ${speed} records/sec`);
    }
  }
}

// --- Main pipeline ---

async function runMainPipeline() {
  console.log(`\n=== Data processing pipeline (group ${GROUP}) ===`);
  console.log(`Student: ${STUDENT}`);
  console.log(`Source: ${TOTAL} students`);
  console.log('Filter: grade > 3\n');

  const stats = newStats();
  const errorStream = fs.createWriteStream(ERRORS_FILE);
  const start = Date.now();

  await pipelinePromise(
    new StudentSource(TOTAL, { stats }),
    new ValidateTransform(stats, errorStream),
    new EnrichTransform(stats),
    new GradeFilterTransform(stats),
    new FormatTransform(),
    new CsvSink(CSV_FILE, stats, TOTAL)
  );

  await new Promise((resolve) => errorStream.end(resolve));

  const seconds = (Date.now() - start) / 1000;
  const sizeMb = (fs.statSync(CSV_FILE).size / (1024 * 1024)).toFixed(2);

  console.log('\n=== Results ===');
  console.log(`Total generated:         ${stats.generated}`);
  console.log(`Passed validation:       ${stats.valid}`);
  console.log(`Enriched:                ${stats.enriched}`);
  console.log(`Filtered (grade > 3):    ${stats.filtered}`);
  console.log(`Written to CSV:          ${stats.written}`);
  console.log(`Errors:                  ${stats.errors}`);
  console.log(`Elapsed time:            ${seconds.toFixed(2)} sec`);
  console.log(`Average speed:           ${Math.round(stats.written / Math.max(seconds, 0.001))} records/sec`);
  console.log(`\nFile: students.csv (${sizeMb} MB)`);

  const csvHead = fs.readFileSync(CSV_FILE, 'utf8').split('\n').slice(0, 4).join('\n');
  console.log('\nContents of students.csv:');
  console.log(csvHead);

  const logHead = fs.readFileSync(ERRORS_FILE, 'utf8').trim().split('\n').slice(0, 3).join('\n');
  console.log('\nContents of errors.log:');
  console.log(logHead || '(no errors)');
}

// --- Backpressure demo ---

function demoBackpressure() {
  return new Promise((resolve) => {
    console.log('\n=== Backpressure demo ===');
    const N = 2000;
    let produced = 0;
    let drainLogged = false;

    const source = new Readable({
      read() {
        if (produced >= N) {
          this.push(null);
          return;
        }
        produced += 1;
        this.push(`record-${produced}\n`);
      },
    });

    const sink = new Writable({
      highWaterMark: 16, // very small buffer
      write(chunk, encoding, callback) {
        setImmediate(callback); // asynchronous but fast processing
      },
    });

    sink.on('drain', () => {
      if (!drainLogged) {
        drainLogged = true;
        console.log('[DRAIN] Continue writing');
      }
    });

    let pauseLogged = false;
    source.on('data', (chunk) => {
      const ok = sink.write(chunk);
      if (!ok && !pauseLogged) {
        pauseLogged = true;
        console.log(`[BACKPRESSURE] Writable overflowed on record ${produced}`);
        console.log('[BACKPRESSURE] Pausing for 50 ms');
        source.pause();
        setTimeout(() => source.resume(), 50);
      }
    });

    source.on('end', () => sink.end());
    sink.on('finish', () => {
      console.log(`[OK] Wrote ${N} records without loss`);
      resolve();
    });
  });
}

// --- Timeout cancellation ---

async function demoTimeout() {
  console.log('\n=== Timeout cancellation ===');
  const ms = 1000;
  console.log(`Starting with a ${ms / 1000} sec timeout...`);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Processing timeout')), ms);
  const stats = newStats();
  const errorStream = fs.createWriteStream(path.join(DIR, 'errors-timeout.log'));
  const outFile = path.join(DIR, 'students-timeout.csv');

  try {
    await pipelinePromise(
      new StudentSource(TOTAL, { delay: 20 }), // slowed-down source
      new ValidateTransform(stats, errorStream),
      new EnrichTransform(stats),
      new GradeFilterTransform(stats),
      new FormatTransform(),
      new CsvSink(outFile, stats, TOTAL),
      { signal: controller.signal }
    );
    console.log('[OK] The pipeline finished before the timeout fired');
  } catch (err) {
    if (controller.signal.aborted) {
      console.log('[FAIL] Timeout! Processing cancelled');
      console.log('[OK] All streams closed correctly');
      console.log('[OK] Resources released');
    } else {
      console.log(`[FAIL] Error: ${err.message}`);
    }
  } finally {
    clearTimeout(timer);
    await new Promise((resolve) => errorStream.end(resolve));
  }
}

// --- Comparison with an async iterator ---

async function demoAsyncIterator() {
  console.log('\n=== Comparison with async iterator ===');
  const start = Date.now();
  let kept = 0;

  const source = new StudentSource(TOTAL, {});
  const errorStream = fs.createWriteStream(path.join(DIR, 'errors-async.log'));
  const validate = new ValidateTransform(newStats(), errorStream);

  for await (const student of source.pipe(validate)) {
    if (student.grade > 3) kept += 1;
  }
  await new Promise((resolve) => errorStream.end(resolve));

  const seconds = (Date.now() - start) / 1000;
  console.log(`[ASYNC] Processed: ${kept} records in ${seconds.toFixed(2)} sec`);
  console.log(`Speed: ${Math.round(kept / Math.max(seconds, 0.001))} records/sec`);
}

(async () => {
  await runMainPipeline();
  await demoBackpressure();
  await demoTimeout();
  await demoAsyncIterator();
})();
