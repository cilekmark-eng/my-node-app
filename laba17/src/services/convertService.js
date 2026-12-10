'use strict';

const fs = require('fs');
const path = require('path');
const { CliError } = require('../utils/errors');

const VALID_FORMATS = ['json', 'csv', 'yaml', 'txt'];

function serialize(records, format) {
  const list = Array.isArray(records) ? records : [records];

  switch (format) {
    case 'json':
      return JSON.stringify(list, null, 2) + '\n';
    case 'csv': {
      const keys = [...new Set(list.flatMap((item) => Object.keys(item)))];
      const rows = list.map((item) => keys.map((k) => item[k]).join(','));
      return [keys.join(','), ...rows].join('\n') + '\n';
    }
    case 'yaml':
      return (
        list
          .map((item) =>
            Object.entries(item)
              .map(([k, v]) => `- ${k}: ${v}`)
              .join('\n')
          )
          .join('\n') + '\n'
      );
    case 'txt':
    default:
      return list.map((item) => Object.values(item).join(' ')).join('\n') + '\n';
  }
}

// Конвертация файла между форматами.
function convert({ input, to = 'json', output } = {}) {
  if (!input) throw new CliError('не указан входной файл (--input)');
  if (!VALID_FORMATS.includes(to)) {
    throw new CliError(
      `недопустимый формат "${to}". Допустимые значения: ${VALID_FORMATS.join(', ')}`
    );
  }
  if (!fs.existsSync(input)) {
    throw new CliError(`файл "${input}" не найден`);
  }

  const raw = fs.readFileSync(input, 'utf8');
  let records;
  try {
    records = JSON.parse(raw);
  } catch (_) {
    // Если входной файл не JSON — трактуем каждую строку как запись.
    records = raw
      .trim()
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => ({ value: line }));
  }

  const text = serialize(records, to);
  if (output) fs.writeFileSync(output, text, 'utf8');

  return { input, to, output: output ? path.resolve(output) : null, text };
}

module.exports = { convert, VALID_FORMATS };
