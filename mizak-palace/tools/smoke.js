'use strict';

/**
 * Test de fumée local : base SQLite + API Express.
 * N'utilise pas Discord. À lancer avec `node tools/smoke.js`.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'mizak-smoke-'));
process.env.DATA_DIR = temp;
process.env.API_ENABLED = 'false';

const db = require('../db');
const { createApp } = require('../server');
const giveaways = require('../bot/lib/giveaways');

async function main() {
  console.log('[SMOKE] Dossier temporaire :', temp);

  const product = db.createProduct({
    name: 'Test CS2',
    slug: 'test-cs2',
    price: 19.99,
    description: 'Produit de test',
    version: '1.0.0',
    status: 'Undetected',
  });
  assert(product.id, 'produit créé');

  const keys = db.createKeys(product.id, 30, 3, 'tester', 'smoke');
  assert.strictEqual(keys.length, 3);
  assert.strictEqual(db.stockCount(product.id), 3);
  console.log('[SMOKE] 3 clés générées.');

  const activated = db.activate(keys[0], '123456789012345678', 'HWID-TEST-1', '10.0.0.1');
  assert.strictEqual(activated.ok, true, activated.message);
  assert.strictEqual(db.licenseState(activated.license), 'active');
  assert.strictEqual(db.stockCount(product.id), 2);
  console.log('[SMOKE] Activation OK.');

  const wrongHwid = db.activate(keys[0], '123456789012345678', 'HWID-AUTRE', '10.0.0.1');
  assert.strictEqual(wrongHwid.ok, false);
  assert.strictEqual(wrongHwid.code, 'hwid_mismatch');
  console.log('[SMOKE] Contrôle HWID OK.');

  const reset = db.clientReset(keys[0], '123456789012345678');
  assert.strictEqual(reset.ok, true, reset.message);
  assert.strictEqual(reset.license.hwid, null);
  console.log('[SMOKE] Reset client OK.');

  const frozen = db.freezeLicense(activated.license.id, 3_600_000);
  assert.strictEqual(db.licenseState(frozen), 'frozen');
  const unfrozen = db.unfreezeLicense(activated.license.id);
  assert.notStrictEqual(db.licenseState(unfrozen), 'frozen');
  console.log('[SMOKE] Gel/dégel OK.');

  db.addBlUser('999999999999999999', 'test', 'smoke');
  assert.strictEqual(db.isUserBlacklisted('999999999999999999'), true);
  db.addBlKey('MIZAK-PALACE-ABC*', 'test pattern', 'smoke');
  assert.strictEqual(db.isKeyBlacklisted('MIZAK-PALACE-ABC-DEF'), true);
  db.addBlacklistEntry('hwid', 'HWID-BLOCKED', 'test', 'smoke');
  assert.strictEqual(db.isHwidBlacklisted('HWID-BLOCKED'), true);
  console.log('[SMOKE] Blacklists OK.');

  db.addWarning('123456789012345678', 'admin', 'test warn');
  assert.strictEqual(db.countWarnings('123456789012345678'), 1);
  db.addReseller('111111111111111111', 10);
  const consumed = db.consumeCredits('111111111111111111', 3, 'generate', 3);
  assert.strictEqual(consumed.ok, true);
  assert.strictEqual(db.getReseller('111111111111111111').credits, 7);
  console.log('[SMOKE] Warnings/revendeurs OK.');

  const ticket = db.createTicketRow({ channelId: '123', userId: '456', category: 'Support' });
  assert(ticket.id);
  assert.strictEqual(db.countOpenTickets('456'), 1);
  db.closeTicketRow('123', '<html></html>');
  assert.strictEqual(db.countOpenTickets('456'), 0);
  console.log('[SMOKE] Tickets OK.');

  // Import avec doublons
  const imported = db.importKeys(product.id, 30, 'TEST-IMPORT-1\nTEST-IMPORT-1\nTEST-IMPORT-2', 'smoke');
  assert.strictEqual(imported.added.length, 2);
  assert.strictEqual(imported.skipped.length, 0);
  const reimported = db.importKeys(product.id, 30, 'TEST-IMPORT-1\nTEST-IMPORT-2', 'smoke');
  assert.strictEqual(reimported.added.length, 0);
  assert.strictEqual(reimported.skipped.length, 2);
  console.log('[SMOKE] Import de clés OK.');

  // Giveaways (client Discord simulé)
  const fakeClient = {
    isReady: () => true,
    channels: { fetch: async () => null },
    users: { fetch: async () => null },
    guilds: { cache: new Map() },
  };
  const winnerId = '222222222222222222';
  const secondId = '333333333333333333';
  const gw = await giveaways.createGiveaway(fakeClient, {
    channelId: '999',
    guildId: '888',
    hostId: '777',
    prizeType: 'product',
    prizeValue: product.name,
    productId: product.id,
    days: 1,
    winners: 1,
    requirements: {},
    multipliers: [],
  });
  assert(gw.id, 'giveaway créé');
  db.db
    .prepare('INSERT INTO giveaway_entries (giveaway_id, user_id, entries, ts) VALUES (?, ?, ?, ?)')
    .run(gw.id, winnerId, 1, new Date().toISOString());

  const ended = await giveaways.endGiveaway(fakeClient, gw.id);
  assert.strictEqual(ended.ok, true, ended.message);
  assert.strictEqual(ended.winners.length, 1);
  assert.strictEqual(ended.winners[0].userId, winnerId);
  const winnerLicense = db.findLicenseByKey(ended.winners[0].key);
  assert(winnerLicense, 'licence gagnante existante');
  assert.strictEqual(String(winnerLicense.discord_id), winnerId);
  assert.strictEqual(db.licenseState(winnerLicense), 'active');
  console.log('[SMOKE] Giveaway terminé, clé attribuée au gagnant.');

  const claim = await giveaways.claimPrize({ user: { id: winnerId } }, gw.id);
  assert.strictEqual(claim.ok, true);
  const claimAgain = await giveaways.claimPrize({ user: { id: winnerId } }, gw.id);
  assert.strictEqual(claimAgain.already, true);
  console.log('[SMOKE] Réclamation du prix OK.');

  db.db
    .prepare('INSERT INTO giveaway_entries (giveaway_id, user_id, entries, ts) VALUES (?, ?, ?, ?)')
    .run(gw.id, secondId, 1, new Date().toISOString());
  db.db
    .prepare('DELETE FROM licenses WHERE product_id = ? AND activated_at IS NULL AND banned = 0')
    .run(product.id);
  const rerollNoStock = await giveaways.rerollGiveaway(fakeClient, gw.id, { keepOld: true });
  assert.strictEqual(rerollNoStock.ok, false);
  assert.strictEqual(giveaways.getGiveaway(gw.id).status, 'pending_stock');
  console.log('[SMOKE] Reroll sans stock → pending_stock OK.');

  db.createKeys(product.id, 30, 1, 'smoke');
  await giveaways.tick(fakeClient);
  assert.strictEqual(giveaways.getGiveaway(gw.id).status, 'ended');
  console.log('[SMOKE] Reprise automatique après restock OK.');

  const dropProduct = db.createProduct({ name: 'Drop Test', slug: 'drop-test', price: 1 });
  db.createKeys(dropProduct.id, 7, 1, 'smoke');
  const dropGw = await giveaways.createGiveaway(fakeClient, {
    channelId: '999',
    guildId: '888',
    hostId: '777',
    prizeType: 'product',
    prizeValue: dropProduct.name,
    productId: dropProduct.id,
    days: 0.01,
    winners: 1,
    drop: true,
    title: 'Drop test',
  });
  const dropResult = await giveaways.dropGiveaway(fakeClient, { user: { id: '444444444444444444' } }, dropGw);
  assert.strictEqual(dropResult.ok, true, dropResult.message);
  const dropAgain = await giveaways.dropGiveaway(fakeClient, { user: { id: '555555555555555555' } }, dropGw);
  assert.strictEqual(dropAgain.ok, false);
  console.log('[SMOKE] Drop instantané OK.');

  // Sauvegarde / restauration
  const backupPath = path.join(temp, 'backup.db');
  await db.backupDatabase(backupPath);
  const productsBeforeRestore = db.listProducts().length;
  db.createProduct({ name: 'After Backup', slug: 'after-backup', price: 2 });
  assert(db.getProduct('After Backup'), 'produit temporaire créé');
  db.restoreDatabase(backupPath);
  assert.strictEqual(db.getProduct('After Backup'), null);
  assert.strictEqual(db.listProducts().length, productsBeforeRestore);
  console.log('[SMOKE] Sauvegarde / restauration OK.');

  // API
  const app = createApp();
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;

  const freshKey = keys[1];
  const login = await fetch(`${base}/api/v1/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ key: freshKey, hwid: 'HWID-API-1' }),
  });
  const loginData = await login.json();
  assert.strictEqual(login.status, 200, JSON.stringify(loginData));
  assert(loginData.token, 'token reçu');
  console.log('[SMOKE] Login API OK.');

  const validate = await fetch(`${base}/api/v1/validate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token: loginData.token }),
  });
  const validateData = await validate.json();
  assert.strictEqual(validate.status, 200, JSON.stringify(validateData));
  console.log('[SMOKE] Validation token OK.');

  const stock = await fetch(`${base}/api/v1/stock`).then((r) => r.json());
  assert.strictEqual(stock.ok, true);
  assert(stock.products.length >= 1);
  console.log('[SMOKE] Endpoint stock OK.');

  db.setSetting('maintenance', '1');
  const maintenance = await fetch(`${base}/api/v1/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ key: keys[2], hwid: 'HWID-API-2' }),
  });
  assert.strictEqual(maintenance.status, 503);
  db.setSetting('maintenance', '0');
  console.log('[SMOKE] Maintenance API OK.');

  server.close();
  db.close();
  fs.rmSync(temp, { recursive: true, force: true });
  console.log('\n[SMOKE] ✅ Tous les tests sont passés.');
}

main().catch((err) => {
  console.error('\n[SMOKE] ❌ Échec :', err);
  try { db.close(); } catch { /* ignore */ }
  process.exit(1);
});
