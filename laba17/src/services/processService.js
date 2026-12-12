'use strict';

const fs = require('fs');

function processFiles({ files = [], onProgress } = {}) {
  const processed = [];
  const missing = [];

  files.forEach((file, index) => {
    if (fs.existsSync(file)) {
      processed.push({ file, size: fs.statSync(file).size });
    } else {
      missing.push(file);
    }
    if (typeof onProgress === 'function') {
      onProgress(index + 1, files.length, file);
    }
  });

  return {
    processed,
    missing,
    data: {
      total: files.length,
      processed: processed.map((item) => item.file),
      missing,
    },
  };
}

module.exports = { processFiles };
