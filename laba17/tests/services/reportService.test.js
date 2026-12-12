'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const reportService = require('../../src/services/reportService');

describe('reportService.generate', () => {
  test('в режиме dry-run возвращает план без записи файла', () => {
    const result = reportService.generate({ type: 'html', dryRun: true });
    expect(result.dryRun).toBe(true);
    expect(result.messages).toHaveLength(3);
  });

  test('создаёт файл отчёта', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lr17-'));
    const output = path.join(dir, 'report.json');

    const result = reportService.generate({ type: 'json', output });

    expect(fs.existsSync(output)).toBe(true);
    expect(result.type).toBe('json');

    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('выбрасывает ошибку при недопустимом типе', () => {
    expect(() => reportService.generate({ type: 'doc' })).toThrow(/недопустимый тип/);
  });
});
