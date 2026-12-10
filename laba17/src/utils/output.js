'use strict';

// Данные (результаты работы программы) всегда идут в stdout,
// отдельно от логов в stderr (принцип разделения потоков).
function write(data) {
  const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  process.stdout.write(text + '\n');
}

module.exports = { write };
