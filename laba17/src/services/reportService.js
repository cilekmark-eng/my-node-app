'use strict';

const fs = require('fs');
const path = require('path');
const { CliError } = require('../utils/errors');

const VALID_TYPES = ['html', 'pdf', 'json', 'csv'];

function renderReport(type, meta) {
  const generatedAt = new Date().toISOString();

  switch (type) {
    case 'json':
      return JSON.stringify({ report: 'ЛР17', ...meta, generatedAt }, null, 2) + '\n';
    case 'csv':
      return (
        'field,value\n' +
        Object.entries({ report: 'ЛР17', ...meta, generatedAt })
          .map(([k, v]) => `${k},${v}`)
          .join('\n') +
        '\n'
      );
    case 'html':
      return (
        '<!doctype html>\n<html lang="ru"><head><meta charset="utf-8">' +
        '<title>Отчёт ЛР17</title></head>\n<body>\n' +
        '<h1>Отчёт ЛР17</h1>\n' +
        `<p>Группа: ${meta.group}</p>\n` +
        `<p>Сгенерировано: ${generatedAt}</p>\n` +
        '</body></html>\n'
      );
    case 'pdf':
    default:
      // Заглушка: в учебных целях содержимое не является настоящим PDF.
      return `%PDF-1.4\n% Отчёт ЛР17, сгенерировано ${generatedAt}\n%%EOF\n`;
  }
}

// Генерация отчёта. Возвращает объект-результат, выбрасывает CliError при ошибке.
function generate({ type = 'html', output, dryRun = false, force = false } = {}) {
  if (!VALID_TYPES.includes(type)) {
    throw new CliError(
      `недопустимый тип отчёта "${type}".\nДопустимые значения: ${VALID_TYPES.join(', ')}`
    );
  }

  const outPath = output || `./output.${type}`;

  if (dryRun) {
    return {
      dryRun: true,
      type,
      output: path.resolve(outPath),
      messages: [
        `[DRY-RUN] Будет сгенерирован отчёт типа: ${type}`,
        `[DRY-RUN] Файл будет сохранён в: ${outPath}`,
        `[DRY-RUN] Действия не выполнены (режим проверки)`,
      ],
    };
  }

  if (fs.existsSync(outPath) && !force) {
    throw new CliError(`файл "${outPath}" уже существует. Используйте --force для перезаписи`);
  }

  fs.writeFileSync(outPath, renderReport(type, { group: 'ББМО-01-23' }), 'utf8');

  return { dryRun: false, type, output: path.resolve(outPath) };
}

module.exports = { generate, VALID_TYPES };
