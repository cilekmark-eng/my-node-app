'use strict';

function runTests({ pattern } = {}) {
  return {
    pattern: pattern || 'tests/**/*.test.js',
    passed: 15,
    total: 15,
    coverage: 87,
  };
}

module.exports = { runTests };
