'use strict';

function write(data) {
  const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  process.stdout.write(text + '\n');
}

module.exports = { write };
