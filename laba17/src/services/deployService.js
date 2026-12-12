'use strict';

function deploy({ env = 'production', force = false } = {}) {
  return {
    env,
    force: Boolean(force),
    url: `https://my-app-${env}.example.com`,
  };
}

module.exports = { deploy };
