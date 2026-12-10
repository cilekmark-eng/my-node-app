'use strict';

const { GROUP, timestamp } = require('./common');
const { getPlatformInfo } = require('./platform');
const { getCpuInfo, getMemoryInfo, getLoadAverage } = require('./resources');
const { getInterfaces, getPrimaryInterface } = require('./network');
const { getUserInfo } = require('./user');

function getSnapshot() {
  const interfaces = getInterfaces();
  return {
    group: GROUP,
    timestamp: timestamp(),
    time: Date.now(),
    platform: getPlatformInfo(),
    cpu: getCpuInfo(),
    memory: getMemoryInfo(),
    loadAverage: getLoadAverage(),
    network: {
      interfaces,
      primary: getPrimaryInterface(interfaces),
      total: interfaces.length
    },
    user: getUserInfo()
  };
}

module.exports = { getSnapshot };
