'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const processService = require('../../src/services/processService');

describe('processService.processFiles', () => {
  test('делит файлы на обработанные и отсутствующие', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lr17-'));
    const existing = path.join(dir, 'a.txt');
    fs.writeFileSync(existing, 'data');

    const progress = [];
    const result = processService.processFiles({
      files: [existing, 'nope.txt'],
      onProgress: (current, total) => progress.push([current, total]),
    });

    expect(result.processed).toHaveLength(1);
    expect(result.missing).toEqual(['nope.txt']);
    expect(progress).toEqual([
      [1, 2],
      [2, 2],
    ]);

    fs.rmSync(dir, { recursive: true, force: true });
  });
});
