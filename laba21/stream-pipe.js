'use strict';

const fs = require('fs');
const path = require('path');
const { pipeline, Transform } = require('stream');

const DIR = __dirname;
const input = path.join(DIR, 'input.txt');
const pipeOut = path.join(DIR, 'output-pipe.txt');
const pipelineOut = path.join(DIR, 'output-pipeline.txt');
const chainOut = path.join(DIR, 'output-chain.txt');
const pipeErrOut = path.join(DIR, 'output-pipe-error.txt');
const pipelineErrOut = path.join(DIR, 'output-pipeline-error.txt');
const missing = path.join(DIR, 'missing.txt');

const section = (title) => console.log(`\n=== ${title} ===`);
const shortErr = (err) => err.message.split(',')[0];

function demoPipeSuccess() {
  return new Promise((resolve, reject) => {
    section('pipe() demo');
    console.log(`Read:  ${path.basename(input)}`);
    console.log(`Write: ${path.basename(pipeOut)}`);

    const rs = fs.createReadStream(input);
    const ws = fs.createWriteStream(pipeOut);
    rs.on('error', reject);
    ws.on('error', reject);
    ws.on('finish', () => {
      console.log('[OK] Copy finished');
      console.log(`Size: ${fs.statSync(pipeOut).size} bytes`);
      resolve();
    });
    rs.pipe(ws);
  });
}

function demoPipeError() {
  return new Promise((resolve) => {
    section('pipe() with an error');
    console.log(`Read: ${path.basename(missing)}`);

    const rs = fs.createReadStream(missing);
    const ws = fs.createWriteStream(pipeErrOut);
    let destClosed = false;
    ws.on('close', () => { destClosed = true; });

    rs.on('error', (err) => {
      console.log(`[ERR] Error: ${shortErr(err)}`);
      setTimeout(() => {
        console.log(`[WARN] Destination stream closed: ${destClosed ? 'yes' : 'no'}`);
        console.log('[WARN] Warning: pipe() did not close the destination stream!');
        console.log('[WARN] A memory leak is possible.');
        ws.end();
        resolve();
      }, 100);
    });

    rs.pipe(ws);
  });
}

function demoPipelineSuccess() {
  return new Promise((resolve, reject) => {
    section('pipeline() demo');
    console.log(`Read:  ${path.basename(input)}`);
    console.log(`Write: ${path.basename(pipelineOut)}`);

    pipeline(fs.createReadStream(input), fs.createWriteStream(pipelineOut), (err) => {
      if (err) return reject(err);
      console.log('[OK] Copy finished');
      resolve();
    });
  });
}

function demoPipelineError() {
  return new Promise((resolve) => {
    section('pipeline() with an error');
    console.log(`Read: ${path.basename(missing)}`);

    const rs = fs.createReadStream(missing);
    const ws = fs.createWriteStream(pipelineErrOut);

    pipeline(rs, ws, (err) => {
      if (err) console.log(`[ERR] Error: ${shortErr(err)}`);
      console.log(`[OK] All streams closed automatically (destroyed: ${rs.destroyed && ws.destroyed})`);
      console.log('[OK] No leaks');
      resolve();
    });
  });
}

function demoChain() {
  return new Promise((resolve, reject) => {
    section('Stream chain');
    console.log('input.txt -> uppercase -> reverse -> output-chain.txt');

    const upper = new Transform({
      transform(chunk, encoding, callback) {
        callback(null, chunk.toString('utf8').toUpperCase());
      },
    });
    const reverse = new Transform({
      transform(chunk, encoding, callback) {
        const reversed = chunk
          .toString('utf8')
          .split('\n')
          .map((line) => line.split('').reverse().join(''))
          .join('\n');
        callback(null, reversed);
      },
    });

    pipeline(fs.createReadStream(input), upper, reverse, fs.createWriteStream(chainOut), (err) => {
      if (err) return reject(err);
      console.log('[OK] Processing finished');
      resolve();
    });
  });
}

function demoCompare() {
  section('Content comparison');
  const original = fs.readFileSync(input, 'utf8');
  const viaPipe = fs.readFileSync(pipeOut, 'utf8');
  const viaPipeline = fs.readFileSync(pipelineOut, 'utf8');
  console.log(`input.txt == output-pipe.txt:     ${original === viaPipe ? 'match' : 'differ'}`);
  console.log(`input.txt == output-pipeline.txt: ${original === viaPipeline ? 'match' : 'differ'}`);
}

(async () => {
  await demoPipeSuccess();
  await demoPipeError();
  await demoPipelineSuccess();
  await demoPipelineError();
  await demoChain();
  demoCompare();
})();
