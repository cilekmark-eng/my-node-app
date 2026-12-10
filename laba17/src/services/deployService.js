'use strict';

// Развёртывание проекта. Возвращает данные о результате.
function deploy({ env = 'production', force = false } = {}) {
  return {
    env,
    force: Boolean(force),
    url: `https://my-app-${env}.example.com`,
  };
}

module.exports = { deploy };
