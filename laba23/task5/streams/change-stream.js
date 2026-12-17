const db = require('../config/db');
const config = require('../config');

function startChangeStream(broadcast) {
  const collection = db.getDb().collection(config.collection);
  const stream = collection.watch([], { fullDocument: 'updateLookup' });

  stream.on('error', (error) => {
    console.log('[STREAM] error: ' + error.message);
  });

  (async () => {
    for await (const change of stream) {
      const event = {
        type: 'change',
        operationType: change.operationType,
        documentKey: change.documentKey,
        fullDocument: change.fullDocument || null,
        updatedFields: change.updateDescription ? change.updateDescription.updatedFields : null,
        timestamp: new Date().toISOString(),
      };
      console.log('[CHANGE] ' + event.operationType + ': ' + JSON.stringify(event.documentKey));
      broadcast(event);
    }
  })();

  return stream;
}

module.exports = { startChangeStream };
