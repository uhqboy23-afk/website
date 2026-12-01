'use strict';

/**
 * MIZAK PALACE - Orchestrateur des tâches de fond.
 */

const db = require('../../db');
const security = require('./security');
const giveaways = require('./giveaways');

const timers = [];

function every(ms, name, fn) {
  const handle = setInterval(() => {
    Promise.resolve()
      .then(fn)
      .catch((err) => console.error(`[SCHEDULER:${name}]`, err.message));
  }, ms);
  timers.push(handle);
  return handle;
}

function startScheduler(client) {
  // Rôles clients : toutes les 5 minutes
  every(5 * 60_000, 'roles', () => security.roleSync(client));
  setTimeout(() => security.roleSync(client).catch(() => {}), 15_000);

  // Rappels d'expiration : toutes les heures
  every(60 * 60_000, 'expirations', () => security.expiryReminders(client));
  setTimeout(() => security.expiryReminders(client).catch(() => {}), 30_000);

  // Statut produits : toutes les 5 minutes
  every(5 * 60_000, 'status', () => security.updateStatusEmbed(client));
  setTimeout(() => security.updateStatusEmbed(client).catch(() => {}), 10_000);

  // Sécurité + stock bas + nettoyage nocturne
  security.startSecurityScheduler(client);

  // Giveaways : scheduler dédié (15 secondes)
  giveaways.startScheduler(client);

  console.log('[SCHEDULER] Tâches de fond démarrées.');
}

function stopScheduler() {
  for (const handle of timers) clearInterval(handle);
  timers.length = 0;
  giveaways.stopScheduler();
}

module.exports = { startScheduler, stopScheduler };
