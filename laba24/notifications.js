'use strict';

const { WebSocketServer, WebSocket } = require('ws');
const { logger } = require('./logger');

let server = null;

function init(httpServer) {
  server = new WebSocketServer({ server: httpServer, path: '/ws' });
  server.on('connection', (socket) => {
    socket.send(JSON.stringify({ type: 'connected', message: 'WebSocket подключён' }));
  });
  logger.info('WS', 'WebSocket-сервер запущен на /ws');
  return server;
}

function broadcast(event) {
  if (!server) {
    return;
  }
  const message = JSON.stringify(event);
  for (const client of server.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }
}

async function close() {
  if (!server) {
    return;
  }
  for (const client of server.clients) {
    client.terminate();
  }
  await new Promise((resolve) => server.close(resolve));
  server = null;
}

module.exports = { init, broadcast, close };
