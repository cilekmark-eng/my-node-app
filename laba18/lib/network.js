'use strict';

const os = require('os');
const { maskMac } = require('./common');

function getInterfaces() {
  const raw = os.networkInterfaces();
  const list = [];
  for (const [name, addresses] of Object.entries(raw)) {
    if (!addresses || addresses.length === 0) {
      continue;
    }
    const ipv4 = addresses.find((a) => a.family === 'IPv4') || null;
    const ipv6 = addresses.find((a) => a.family === 'IPv6') || null;
    const mac = ipv4 ? ipv4.mac : addresses[0].mac;
    const internal = addresses.every((a) => a.internal);
    list.push({
      name,
      ipv4: ipv4 ? ipv4.address : null,
      ipv6: ipv6 ? ipv6.address : null,
      maskedMac: maskMac(mac),
      internal
    });
  }
  return list;
}

function getPrimaryInterface(interfaces) {
  return interfaces.find((i) => !i.internal && i.ipv4) || null;
}

module.exports = { getInterfaces, getPrimaryInterface };
