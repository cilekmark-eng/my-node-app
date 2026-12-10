'use strict';

const { spawnSync } = require('child_process');
const path = require('path');

const BIN = path.join(__dirname, '..', '..', 'bin', 'my-cli.js');

// Запускаем CLI как отдельный процесс, чтобы проверить реальные коды возврата.
function runCli(args, options = {}) {
  return spawnSync(process.execPath, [BIN, ...args], {
    encoding: 'utf8',
    ...options,
  });
}

describe('интеграционные тесты CLI', () => {
  test('--help выводит справку с кодом 0', () => {
    const result = runCli(['--help']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Usage: my-cli');
  });

  test('--version выводит версию', () => {
    const result = runCli(['--version']);
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe('1.0.0');
  });

  test('неизвестная команда возвращает код 1', () => {
    const result = runCli(['unknown-command']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('неизвестная команда');
  });

  test('build --dry-run не изменяет файлы', () => {
    const result = runCli(['build', '--dry-run']);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain('[DRY-RUN]');
  });

  test('greet выводит приветствие в stdout', () => {
    const result = runCli(['greet', 'Тест']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('Привет, Тест!');
  });

  test('process возвращает код 1 при отсутствующем файле', () => {
    const result = runCli(['process', '--files', 'package.json', 'nope.txt']);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('"missing"');
  });
});
