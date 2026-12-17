const WebSocket = require('ws');
const config = require('./config');

const socket = new WebSocket('ws://localhost:' + config.wsPort);

socket.on('open', () => {
  console.log('[WS] Подключён к ws://localhost:' + config.wsPort);
});

socket.on('message', (raw) => {
  const event = JSON.parse(raw.toString());
  if (event.type === 'welcome') {
    console.log('[WS] ' + event.message);
  } else {
    console.log('[WS] ' + event.operationType + ': ' + JSON.stringify(event.documentKey) +
      (event.updatedFields ? ' fields=' + JSON.stringify(event.updatedFields) : ''));
  }
});

socket.on('error', (error) => {
  console.log('[WS] error: ' + error.message);
});
