'use strict';

const os = require('os');

function getUserInfo() {
  const info = os.userInfo();
  const isUnix = process.platform !== 'win32';
  const uid = typeof info.uid === 'number' ? info.uid : -1;
  const gid = typeof info.gid === 'number' ? info.gid : -1;
  return {
    username: info.username,
    uid,
    gid,
    uidText: isUnix ? String(uid) : 'недоступно (Windows)',
    gidText: isUnix ? String(gid) : 'недоступно (Windows)',
    homedir: os.homedir(),
    shell: info.shell || 'неизвестно',
    isRoot: isUnix && uid === 0
  };
}

module.exports = { getUserInfo };
