'use strict';

require('./env');

const { startServer } = require('./server');
const { startBot } = require('./bot/index');

console.log('[MIZAK] Démarrage de MIZAK PALACE...');
startServer();
startBot().catch((error) => {
  console.error('[BOT] Démarrage impossible :', error);
});
