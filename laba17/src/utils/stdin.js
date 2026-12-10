'use strict';

function readStdin() {
  return new Promise((resolve) => {
    if (process.stdin.isTTY) {
      resolve(null);
      return;
    }

    let data = '';
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      resolve(data.trim() || null);
    };

    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', finish);
    process.stdin.on('error', finish);

    setTimeout(finish, 200);
  });
}

module.exports = { readStdin };
