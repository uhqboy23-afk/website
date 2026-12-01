'use strict';

/**
 * MIZAK PALACE - Couche SQLite
 * ------------------------------------------------------------
 * Ce fichier est volontairement autonome : il cree le schema
 * complet au premier demarrage, puis applique des migrations
 * douces (ALTER TABLE) pour les bases deja existantes.
 *
 * Tables historiques : products, licenses, files, logs, blacklist
 * Tables ajoutees     : settings, warnings, bl_users, bl_keys,
 *                       bot_bans, giveaways, giveaway_entries,
 *                       giveaway_blacklist, resellers, reseller_log,
 *                       tickets, vouches, expiration_reminders,
 *                       login_attempts, security_alerts, polls, poll_votes
 */

require('./env');

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const Database = require('better-sqlite3');

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(DATA_DIR, 'mizak.db');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------
db.exec(`
CREATE TABLE IF NOT EXISTS products (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  slug        TEXT UNIQUE,
  game        TEXT DEFAULT '',
  description TEXT DEFAULT '',
  price       REAL DEFAULT 0,
  image       TEXT DEFAULT '',
  version     TEXT DEFAULT '1.0.0',
  status      TEXT DEFAULT 'Undetected',
  visibility  INTEGER DEFAULT 1,
  edition     TEXT DEFAULT '',
  prices_json TEXT DEFAULT '{}',
  badge       TEXT DEFAULT '',
  badge_tone  TEXT DEFAULT '',
  created_at  TEXT DEFAULT (datetime('now')),
  updated_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS licenses (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  key            TEXT NOT NULL UNIQUE,
  product_id     INTEGER,
  duration_days  REAL DEFAULT 30,
  hwid           TEXT,
  ip             TEXT,
  discord_id     TEXT,
  activated_at   TEXT,
  expires_at     TEXT,
  banned         INTEGER DEFAULT 0,
  ban_reason     TEXT,
  note           TEXT,
  created_at     TEXT DEFAULT (datetime('now')),
  created_by     TEXT,
  last_reset     TEXT,
  reset_count    INTEGER DEFAULT 0,
  lock_reason    TEXT,
  frozen_until   TEXT,
  frozen_at      TEXT,
  owner_reseller_id TEXT,
  redeemed_at    TEXT,
  site_user_id   INTEGER,
  last_login_at  TEXT,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS files (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER,
  name        TEXT,
  url         TEXT,
  version     TEXT,
  created_at  TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS site_users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  status        TEXT DEFAULT 'active',
  register_ip   TEXT,
  last_ip       TEXT,
  last_login_at TEXT,
  created_at    TEXT DEFAULT (datetime('now')),
  updated_at    TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS site_login_events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  site_user_id INTEGER NOT NULL,
  email        TEXT,
  ip           TEXT,
  user_agent   TEXT,
  ts           TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  order_number TEXT NOT NULL UNIQUE,
  site_user_id INTEGER,
  email        TEXT,
  first_name   TEXT,
  last_name    TEXT,
  discord      TEXT,
  payment      TEXT DEFAULT 'card',
  items_json   TEXT DEFAULT '[]',
  subtotal     REAL DEFAULT 0,
  discount     REAL DEFAULT 0,
  total        REAL DEFAULT 0,
  status       TEXT DEFAULT 'paid',
  ip           TEXT,
  created_at   TEXT DEFAULT (datetime('now')),
  updated_at   TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS loader_files (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT NOT NULL,
  stored_name    TEXT NOT NULL,
  version        TEXT DEFAULT '1.0.0',
  channel        TEXT DEFAULT 'stable',
  size           INTEGER DEFAULT 0,
  sha256         TEXT DEFAULT '',
  notes          TEXT DEFAULT '',
  kind           TEXT DEFAULT 'file',
  file_count     INTEGER DEFAULT 1,
  entry          TEXT DEFAULT '',
  active         INTEGER DEFAULT 1,
  downloads      INTEGER DEFAULT 0,
  last_download  TEXT,
  created_by     TEXT,
  created_at     TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  action      TEXT NOT NULL,
  actor_id    TEXT,
  target      TEXT,
  details     TEXT,
  severity    TEXT DEFAULT 'info',
  created_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS blacklist (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type        TEXT NOT NULL,
  value       TEXT NOT NULL,
  reason      TEXT,
  by          TEXT,
  created_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS warnings (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id  TEXT NOT NULL,
  mod_id   TEXT,
  reason   TEXT,
  ts       TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bl_users (
  user_id TEXT PRIMARY KEY,
  reason  TEXT,
  by      TEXT,
  ts      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bl_keys (
  pattern TEXT PRIMARY KEY,
  reason  TEXT,
  by      TEXT,
  ts      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bot_bans (
  user_id TEXT PRIMARY KEY,
  reason  TEXT,
  ts      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS giveaways (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id         TEXT,
  channel_id         TEXT,
  guild_id           TEXT,
  prize_type         TEXT DEFAULT 'product',
  prize_value        TEXT,
  product_id         INTEGER,
  days               REAL DEFAULT 1,
  winners            INTEGER DEFAULT 1,
  end_ts             INTEGER,
  status             TEXT DEFAULT 'active',
  host_id            TEXT,
  requirements_json  TEXT DEFAULT '{}',
  multipliers_json   TEXT DEFAULT '[]',
  paused             INTEGER DEFAULT 0,
  created            INTEGER,
  start_ts           INTEGER,
  claim_hours        INTEGER DEFAULT 24,
  winners_json       TEXT DEFAULT '[]',
  title              TEXT,
  description        TEXT,
  is_drop            INTEGER DEFAULT 0,
  paused_at          INTEGER,
  ended_at           INTEGER,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS giveaway_entries (
  giveaway_id INTEGER NOT NULL,
  user_id     TEXT NOT NULL,
  entries     INTEGER DEFAULT 1,
  ts          TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (giveaway_id, user_id),
  FOREIGN KEY (giveaway_id) REFERENCES giveaways(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS giveaway_blacklist (
  user_id TEXT PRIMARY KEY,
  reason  TEXT
);

CREATE TABLE IF NOT EXISTS resellers (
  user_id         TEXT PRIMARY KEY,
  credits         INTEGER DEFAULT 0,
  created         TEXT DEFAULT (datetime('now')),
  total_generated INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS reseller_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  reseller_id TEXT NOT NULL,
  action      TEXT,
  amount      INTEGER DEFAULT 0,
  ts          TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tickets (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  channel_id  TEXT,
  user_id     TEXT,
  status      TEXT DEFAULT 'open',
  claimed_by  TEXT,
  created     TEXT DEFAULT (datetime('now')),
  category    TEXT DEFAULT 'Autre',
  closed_at   TEXT,
  transcript  TEXT
);

CREATE TABLE IF NOT EXISTS vouches (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id   TEXT NOT NULL,
  target_id TEXT NOT NULL,
  text      TEXT,
  ts        TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS expiration_reminders (
  license_id INTEGER NOT NULL,
  kind       TEXT NOT NULL,
  sent_at    TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (license_id, kind)
);

CREATE TABLE IF NOT EXISTS login_attempts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  license_key TEXT,
  hwid        TEXT,
  ip          TEXT,
  success     INTEGER DEFAULT 0,
  ts          TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS security_alerts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type        TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  details     TEXT,
  created_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS polls (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id   TEXT,
  channel_id   TEXT,
  question     TEXT,
  options_json TEXT,
  created      TEXT DEFAULT (datetime('now')),
  closed       INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS poll_votes (
  poll_id      INTEGER NOT NULL,
  user_id      TEXT NOT NULL,
  option_index INTEGER NOT NULL,
  ts           TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (poll_id, user_id),
  FOREIGN KEY (poll_id) REFERENCES polls(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_licenses_product ON licenses(product_id);
CREATE INDEX IF NOT EXISTS idx_licenses_discord ON licenses(discord_id);
CREATE INDEX IF NOT EXISTS idx_licenses_hwid ON licenses(hwid);
CREATE INDEX IF NOT EXISTS idx_licenses_expires ON licenses(expires_at);
CREATE INDEX IF NOT EXISTS idx_logs_created ON logs(created_at);
CREATE INDEX IF NOT EXISTS idx_blacklist_type ON blacklist(type, value);
CREATE INDEX IF NOT EXISTS idx_gw_status ON giveaways(status);
CREATE INDEX IF NOT EXISTS idx_attempts_ts ON login_attempts(ts);
`);

// ---------------------------------------------------------------------------
// Migrations douces
// ---------------------------------------------------------------------------
function tableExists(table) {
  return !!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table);
}

function ensureColumn(table, column, definition) {
  if (!tableExists(table)) return;
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    console.log(`[DB] Migration : ${table}.${column} ajoutee`);
  }
}

ensureColumn('products', 'slug', 'TEXT');
ensureColumn('products', 'game', "TEXT DEFAULT ''");
ensureColumn('products', 'image', "TEXT DEFAULT ''");
ensureColumn('products', 'version', "TEXT DEFAULT '1.0.0'");
ensureColumn('products', 'status', "TEXT DEFAULT 'Undetected'");
ensureColumn('products', 'visibility', 'INTEGER DEFAULT 1');
ensureColumn('products', 'updated_at', 'TEXT');
ensureColumn('products', 'edition', "TEXT DEFAULT ''");
ensureColumn('products', 'prices_json', "TEXT DEFAULT '{}'");
ensureColumn('products', 'badge', "TEXT DEFAULT ''");
ensureColumn('products', 'badge_tone', "TEXT DEFAULT ''");

ensureColumn('licenses', 'duration_days', 'REAL DEFAULT 30');
ensureColumn('licenses', 'discord_id', 'TEXT');
ensureColumn('licenses', 'activated_at', 'TEXT');
ensureColumn('licenses', 'expires_at', 'TEXT');
ensureColumn('licenses', 'banned', 'INTEGER DEFAULT 0');
ensureColumn('licenses', 'ban_reason', 'TEXT');
ensureColumn('licenses', 'note', 'TEXT');
ensureColumn('licenses', 'created_by', 'TEXT');
ensureColumn('licenses', 'last_reset', 'TEXT');
ensureColumn('licenses', 'reset_count', 'INTEGER DEFAULT 0');
ensureColumn('licenses', 'lock_reason', 'TEXT');
ensureColumn('licenses', 'frozen_until', 'TEXT');
ensureColumn('licenses', 'frozen_at', 'TEXT');
ensureColumn('licenses', 'owner_reseller_id', 'TEXT');
ensureColumn('licenses', 'redeemed_at', 'TEXT');
ensureColumn('licenses', 'site_user_id', 'INTEGER');
ensureColumn('licenses', 'last_login_at', 'TEXT');

db.exec(`
CREATE INDEX IF NOT EXISTS idx_licenses_site_user ON licenses(site_user_id);
CREATE INDEX IF NOT EXISTS idx_attempts_key ON login_attempts(license_key);
CREATE INDEX IF NOT EXISTS idx_attempts_ip ON login_attempts(ip);
CREATE INDEX IF NOT EXISTS idx_attempts_hwid ON login_attempts(hwid);
CREATE INDEX IF NOT EXISTS idx_site_login_user ON site_login_events(site_user_id, ts);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(site_user_id);
`);

ensureColumn('blacklist', 'reason', 'TEXT');
ensureColumn('blacklist', 'by', 'TEXT');
ensureColumn('blacklist', 'created_at', 'TEXT');
ensureColumn('logs', 'actor_id', 'TEXT');
ensureColumn('logs', 'target', 'TEXT');
ensureColumn('logs', 'details', 'TEXT');
ensureColumn('logs', 'severity', "TEXT DEFAULT 'info'");
ensureColumn('logs', 'created_at', 'TEXT');
ensureColumn('giveaways', 'start_ts', 'INTEGER');
ensureColumn('giveaways', 'claim_hours', 'INTEGER DEFAULT 24');
ensureColumn('giveaways', 'winners_json', "TEXT DEFAULT '[]'");
ensureColumn('giveaways', 'title', 'TEXT');
ensureColumn('giveaways', 'description', 'TEXT');
ensureColumn('giveaways', 'is_drop', 'INTEGER DEFAULT 0');
ensureColumn('giveaways', 'paused_at', 'INTEGER');
ensureColumn('giveaways', 'ended_at', 'INTEGER');
ensureColumn('tickets', 'category', "TEXT DEFAULT 'Autre'");
ensureColumn('tickets', 'closed_at', 'TEXT');
ensureColumn('tickets', 'transcript', 'TEXT');
ensureColumn('loader_files', 'kind', "TEXT DEFAULT 'file'");
ensureColumn('loader_files', 'file_count', 'INTEGER DEFAULT 1');
ensureColumn('loader_files', 'entry', "TEXT DEFAULT ''");

// Valeurs par defaut
const DEFAULTS = {
  maintenance: '0',
  lockdown: '0',
  reminder_days: '3',
  reset_cooldown_hours: '24',
  reset_max: '3',
  low_stock_threshold: '5',
  giveaway_claim_hours: '24',
  ticket_max: '2',
  antiraid_action: 'alert',
  antiraid_threshold: '8',
  reseller_cost_7: '1',
  reseller_cost_30: '3',
  reseller_cost_90: '8',
  reseller_cost_0: '10',
  welcome_message: 'Bienvenue {user} sur **{server}** ! Tu es le membre #{memberCount}.',
};
const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
for (const [key, value] of Object.entries(DEFAULTS)) insertSetting.run(key, value);

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------
const nowIso = () => new Date().toISOString();
const toMs = (iso) => (iso ? new Date(iso).getTime() : null);

function generateKey() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = () =>
    Array.from({ length: 4 }, () => alphabet[crypto.randomInt(0, alphabet.length)]).join('');
  return `MIZAK-PALACE-${part()}-${part()}-${part()}`;
}

function getSetting(key, fallback = null) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

function setSetting(key, value) {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, value == null ? '' : String(value));
  return value;
}

function getSettings() {
  const out = {};
  for (const row of db.prepare('SELECT key, value FROM settings').all()) out[row.key] = row.value;
  return out;
}

function getProduct(idOrSlug) {
  if (idOrSlug == null) return null;
  const raw = String(idOrSlug).trim();
  if (/^\d+$/.test(raw)) {
    const byId = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(raw));
    if (byId) return byId;
  }
  return (
    db.prepare('SELECT * FROM products WHERE slug = ? COLLATE NOCASE').get(raw) ||
    db.prepare('SELECT * FROM products WHERE name = ? COLLATE NOCASE').get(raw) ||
    null
  );
}

function getProductById(id) {
  return db.prepare('SELECT * FROM products WHERE id = ?').get(id) || null;
}

function listProducts({ onlyVisible = false } = {}) {
  return db
    .prepare(`SELECT * FROM products ${onlyVisible ? 'WHERE visibility = 1' : ''} ORDER BY name COLLATE NOCASE`)
    .all();
}

function createProduct(data) {
  const info = db
    .prepare(
      `INSERT INTO products (name, slug, game, description, price, image, version, status, visibility, edition, prices_json, badge, badge_tone, created_at, updated_at)
       VALUES (@name, @slug, @game, @description, @price, @image, @version, @status, @visibility, @edition, @prices_json, @badge, @badge_tone, @created_at, @updated_at)`
    )
    .run({
      name: data.name,
      slug: data.slug || data.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      game: data.game || '',
      description: data.description || '',
      price: Number(data.price) || 0,
      image: data.image || '',
      version: data.version || '1.0.0',
      status: data.status || 'Undetected',
      visibility: data.visibility == null ? 1 : Number(data.visibility) ? 1 : 0,
      edition: data.edition || '',
      prices_json: typeof data.prices === 'string' ? data.prices : JSON.stringify(data.prices || {}),
      badge: data.badge || '',
      badge_tone: data.badge_tone || data.badgeTone || '',
      created_at: nowIso(),
      updated_at: nowIso(),
    });
  return getProductById(info.lastInsertRowid);
}

function updateProduct(id, patch) {
  const allowed = ['name', 'slug', 'game', 'description', 'price', 'image', 'version', 'status', 'visibility', 'edition', 'prices_json', 'badge', 'badge_tone'];
  const sets = [];
  const values = [];
  for (const [key, value] of Object.entries(patch)) {
    if (!allowed.includes(key)) continue;
    sets.push(`${key} = ?`);
    values.push(key === 'visibility' ? (value ? 1 : 0) : value);
  }
  if (!sets.length) return getProductById(id);
  sets.push('updated_at = ?');
  values.push(nowIso(), id);
  db.prepare(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  return getProductById(id);
}

function deleteProduct(id) {
  return db.prepare('DELETE FROM products WHERE id = ?').run(id).changes;
}

function productStats(productId) {
  const p = getProductById(productId);
  if (!p) return null;
  const row = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN activated_at IS NULL AND banned = 0 THEN 1 ELSE 0 END) AS stock,
        SUM(CASE WHEN activated_at IS NOT NULL AND banned = 0
                  AND (expires_at IS NULL OR julianday(expires_at) > julianday('now'))
                  AND lock_reason IS NULL THEN 1 ELSE 0 END) AS active,
        SUM(CASE WHEN banned = 1 THEN 1 ELSE 0 END) AS banned,
        SUM(CASE WHEN expires_at IS NOT NULL AND julianday(expires_at) <= julianday('now') THEN 1 ELSE 0 END) AS expired
       FROM licenses WHERE product_id = ?`
    )
    .get(productId);
  return { ...p, ...row };
}

// ---------------------------------------------------------------------------
// Comptes du site (espace client)
// ---------------------------------------------------------------------------
function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function createSiteUser(data) {
  const email = normalizeEmail(data.email);
  const info = db
    .prepare(
      `INSERT INTO site_users (name, email, password_hash, status, register_ip, last_ip, created_at, updated_at)
       VALUES (?, ?, ?, 'active', ?, ?, ?, ?)`
    )
    .run(
      String(data.name || '').trim(),
      email,
      String(data.password_hash || ''),
      data.ip || null,
      data.ip || null,
      nowIso(),
      nowIso()
    );
  return getSiteUserById(info.lastInsertRowid);
}

function getSiteUserById(id) {
  return db.prepare('SELECT * FROM site_users WHERE id = ?').get(id) || null;
}

function getSiteUserByEmail(email) {
  return db.prepare('SELECT * FROM site_users WHERE email = ? COLLATE NOCASE').get(normalizeEmail(email)) || null;
}

function touchSiteUserLogin(id, ip) {
  db.prepare('UPDATE site_users SET last_login_at = ?, last_ip = ?, updated_at = ? WHERE id = ?').run(
    nowIso(),
    ip || null,
    nowIso(),
    id
  );
  return getSiteUserById(id);
}

function listSiteUsers({ search = '', status = 'all', limit = 500 } = {}) {
  const clauses = [];
  const params = [];
  if (status && status !== 'all') {
    clauses.push('status = ?');
    params.push(String(status));
  }
  if (search) {
    clauses.push('(name LIKE ? OR email LIKE ? OR register_ip LIKE ? OR last_ip LIKE ?)');
    const like = `%${String(search).trim()}%`;
    params.push(like, like, like, like);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  params.push(Math.max(1, Math.min(1000, Number(limit) || 500)));
  return db
    .prepare(`SELECT * FROM site_users ${where} ORDER BY id DESC LIMIT ?`)
    .all(...params);
}

function setSiteUserStatus(id, status) {
  const value = status === 'banned' ? 'banned' : 'active';
  db.prepare('UPDATE site_users SET status = ?, updated_at = ? WHERE id = ?').run(value, nowIso(), id);
  return getSiteUserById(id);
}

function deleteSiteUser(id) {
  return db.prepare('DELETE FROM site_users WHERE id = ?').run(id).changes;
}

function siteUserStats() {
  const one = (sql) => db.prepare(sql).get();
  return {
    total: one('SELECT COUNT(*) AS c FROM site_users').c,
    active: one("SELECT COUNT(*) AS c FROM site_users WHERE status = 'active'").c,
    banned: one("SELECT COUNT(*) AS c FROM site_users WHERE status = 'banned'").c,
    today: one("SELECT COUNT(*) AS c FROM site_users WHERE date(created_at) = date('now')").c,
    week: one("SELECT COUNT(*) AS c FROM site_users WHERE julianday(created_at) >= julianday('now', '-7 day')").c,
    onlineToday: one("SELECT COUNT(*) AS c FROM site_users WHERE date(last_login_at) = date('now')").c,
  };
}

function recordSiteLogin(userId, email, ip, userAgent) {
  if (!userId) return null;
  try {
    const info = db
      .prepare('INSERT INTO site_login_events (site_user_id, email, ip, user_agent, ts) VALUES (?, ?, ?, ?, ?)')
      .run(
        userId,
        email ? String(email) : null,
        ip ? String(ip).trim() : null,
        userAgent ? String(userAgent).slice(0, 300) : null,
        nowIso()
      );
    return info.lastInsertRowid;
  } catch (err) {
    console.error('[DB] site_login_events :', err.message);
    return null;
  }
}

function listSiteLoginEvents(userId, limit = 100) {
  return db
    .prepare('SELECT * FROM site_login_events WHERE site_user_id = ? ORDER BY id DESC LIMIT ?')
    .all(userId, Math.max(1, Math.min(500, Number(limit) || 100)));
}

// ---------------------------------------------------------------------------
// Lookup admin : relier un compte site a ses cles, IP, HWID et connexions loader
// ---------------------------------------------------------------------------
function setLicenseSiteUser(key, siteUserId) {
  const license = findLicenseByKey(key);
  if (!license) return null;
  let userId = null;
  if (siteUserId != null && siteUserId !== '') {
    const user = getSiteUserById(Number(siteUserId));
    if (!user) return { error: 'user_not_found' };
    userId = user.id;
  }
  db.prepare('UPDATE licenses SET site_user_id = ? WHERE id = ?').run(userId, license.id);
  return findLicense(license.id);
}

function searchLookup(query, limit = 20) {
  const q = String(query || '').trim();
  const max = Math.max(1, Math.min(50, Number(limit) || 20));
  if (!q) return { query: '', users: [], licenses: [], attempts: [], totals: {} };
  const like = `%${q}%`;

  const users = new Map();
  const addUser = (user, match) => {
    if (!user) return;
    if (!users.has(user.id)) users.set(user.id, { user, matches: new Set() });
    if (match) users.get(user.id).matches.add(match);
  };

  db.prepare(
    `SELECT * FROM site_users
     WHERE name LIKE ? OR email LIKE ? OR register_ip LIKE ? OR last_ip LIKE ?
     ORDER BY id DESC LIMIT ?`
  )
    .all(like, like, like, like, max)
    .forEach((user) => addUser(user, 'compte'));

  const licenses = db
    .prepare(
      `SELECT * FROM licenses
       WHERE key LIKE ? OR hwid LIKE ? OR ip LIKE ? OR discord_id LIKE ?
       ORDER BY id DESC LIMIT ?`
    )
    .all(like, like, like, like, max);

  licenses.forEach((license) => {
    if (license.site_user_id) addUser(getSiteUserById(license.site_user_id), 'licence');
  });

  const attempts = db
    .prepare(
      `SELECT * FROM login_attempts
       WHERE license_key LIKE ? OR hwid LIKE ? OR ip LIKE ?
       ORDER BY id DESC LIMIT ?`
    )
    .all(like, like, like, max);

  const attemptKeys = [...new Set(attempts.map((a) => String(a.license_key || '').trim().toUpperCase()).filter(Boolean))];
  if (attemptKeys.length) {
    const rows = db
      .prepare(
        `SELECT * FROM licenses WHERE UPPER(key) IN (${attemptKeys.map(() => '?').join(',')}) LIMIT ?`
      )
      .all(...attemptKeys.slice(0, 200), max);
    rows.forEach((license) => {
      if (license.site_user_id) addUser(getSiteUserById(license.site_user_id), 'loader');
    });
  }

  const summaries = [...users.values()].slice(0, max).map((entry) => {
    const user = entry.user;
    let linked = 0;
    try {
      const row = db
        .prepare(
          `SELECT COUNT(*) AS c FROM licenses
           WHERE site_user_id = ?
              OR (ip IS NOT NULL AND ip <> '' AND ip IN (?, ?))`
        )
        .get(user.id, user.register_ip || '', user.last_ip || '');
      linked = row ? row.c : 0;
    } catch (err) {
      linked = 0;
    }
    return {
      user,
      matches: [...entry.matches],
      licenseCount: linked,
      lastSeenAt: user.last_login_at || null,
    };
  });

  return {
    query: q,
    users: summaries,
    licenses,
    attempts,
    totals: {
      users: summaries.length,
      licenses: licenses.length,
      attempts: attempts.length,
    },
  };
}

function getUserLookup(userId) {
  const user = getSiteUserById(userId);
  if (!user) return null;

  const ipMap = new Map();
  const hwidMap = new Map();
  const licenseMap = new Map();
  const attemptMap = new Map();

  const touchIp = (value, when, source) => {
    const ip = String(value || '').trim();
    if (!ip) return null;
    if (!ipMap.has(ip)) {
      ipMap.set(ip, {
        ip,
        sources: new Set(),
        firstSeen: when || null,
        lastSeen: when || null,
        success: 0,
        failed: 0,
        licenses: 0,
      });
    }
    const row = ipMap.get(ip);
    if (source) row.sources.add(source);
    if (when) {
      if (!row.firstSeen || String(when) < String(row.firstSeen)) row.firstSeen = when;
      if (!row.lastSeen || String(when) > String(row.lastSeen)) row.lastSeen = when;
    }
    return row;
  };

  const touchHwid = (value, when, source) => {
    const hwid = String(value || '').trim().toUpperCase();
    if (!hwid) return null;
    if (!hwidMap.has(hwid)) {
      hwidMap.set(hwid, {
        hwid,
        sources: new Set(),
        firstSeen: when || null,
        lastSeen: when || null,
        success: 0,
        failed: 0,
        licenses: 0,
      });
    }
    const row = hwidMap.get(hwid);
    if (source) row.sources.add(source);
    if (when) {
      if (!row.firstSeen || String(when) < String(row.firstSeen)) row.firstSeen = when;
      if (!row.lastSeen || String(when) > String(row.lastSeen)) row.lastSeen = when;
    }
    return row;
  };

  const addLicense = (license, match) => {
    if (!license) return;
    let row = licenseMap.get(license.id);
    if (!row) {
      row = { license, matches: new Set() };
      licenseMap.set(license.id, row);
    }
    if (match) row.matches.add(match);
    const when = license.last_login_at || license.activated_at || license.created_at;
    touchIp(license.ip, when, 'licence');
    touchHwid(license.hwid, when, 'licence');
    if (license.ip) {
      const ipRow = ipMap.get(String(license.ip).trim());
      if (ipRow) ipRow.licenses += 1;
    }
  };

  const addAttempt = (attempt) => {
    if (!attempt || attemptMap.has(attempt.id)) return;
    attemptMap.set(attempt.id, attempt);
    const source = attempt.success ? 'loader ok' : 'loader échec';
    const ipRow = touchIp(attempt.ip, attempt.ts, source);
    if (ipRow) {
      if (attempt.success) ipRow.success += 1;
      else ipRow.failed += 1;
    }
    const hwidRow = touchHwid(attempt.hwid, attempt.ts, source);
    if (hwidRow) {
      if (attempt.success) hwidRow.success += 1;
      else hwidRow.failed += 1;
    }
  };

  const knownIps = () => [...ipMap.keys()].slice(0, 80);
  const knownHwids = () => [...hwidMap.keys()].slice(0, 80);
  const knownKeys = () =>
    [...licenseMap.values()].map((row) => String(row.license.key || '').toUpperCase()).filter(Boolean).slice(0, 200);

  touchIp(user.register_ip, user.created_at, 'inscription');
  touchIp(user.last_ip, user.last_login_at, 'connexion site');

  const siteLogins = listSiteLoginEvents(user.id, 100);
  siteLogins.forEach((event) => touchIp(event.ip, event.ts, 'connexion site'));

  db.prepare('SELECT * FROM licenses WHERE site_user_id = ? ORDER BY id DESC').all(user.id).forEach((license) => {
    addLicense(license, 'compte');
  });

  const attemptsForIps = () => {
    const ips = knownIps();
    if (!ips.length) return;
    db.prepare(
      `SELECT * FROM login_attempts WHERE ip IN (${ips.map(() => '?').join(',')}) ORDER BY id DESC LIMIT 300`
    )
      .all(...ips)
      .forEach(addAttempt);
  };

  const attemptsForKeys = () => {
    const keys = knownKeys();
    if (!keys.length) return;
    db.prepare(
      `SELECT * FROM login_attempts WHERE UPPER(license_key) IN (${keys.map(() => '?').join(',')})
       ORDER BY id DESC LIMIT 300`
    )
      .all(...keys)
      .forEach(addAttempt);
  };

  const attemptsForHwids = () => {
    const hwids = knownHwids();
    if (!hwids.length) return;
    db.prepare(
      `SELECT * FROM login_attempts WHERE UPPER(hwid) IN (${hwids.map(() => '?').join(',')})
       ORDER BY id DESC LIMIT 300`
    )
      .all(...hwids)
      .forEach(addAttempt);
  };

  attemptsForIps();

  for (let pass = 0; pass < 3; pass += 1) {
    const before = licenseMap.size + ipMap.size + hwidMap.size + attemptMap.size;

    const ips = knownIps();
    if (ips.length) {
      db.prepare(
        `SELECT * FROM licenses WHERE ip IN (${ips.map(() => '?').join(',')}) ORDER BY id DESC LIMIT 500`
      )
        .all(...ips)
        .forEach((license) => addLicense(license, 'ip'));
    }

    const hwids = knownHwids();
    if (hwids.length) {
      db.prepare(
        `SELECT * FROM licenses WHERE UPPER(hwid) IN (${hwids.map(() => '?').join(',')}) ORDER BY id DESC LIMIT 500`
      )
        .all(...hwids)
        .forEach((license) => addLicense(license, 'hwid'));
    }

    const keys = knownKeys();
    if (keys.length) {
      db.prepare(
        `SELECT * FROM licenses WHERE UPPER(key) IN (${keys.map(() => '?').join(',')}) ORDER BY id DESC LIMIT 500`
      )
        .all(...keys)
        .forEach((license) => addLicense(license, 'loader'));
    }

    attemptsForKeys();
    attemptsForHwids();
    attemptsForIps();

    if (before === licenseMap.size + ipMap.size + hwidMap.size + attemptMap.size) break;
  }

  const licenseRows = [...licenseMap.values()]
    .sort((a, b) => Number(b.license.id) - Number(a.license.id))
    .map((row) => ({
      ...row.license,
      matches: [...row.matches],
    }));

  const productMap = new Map();
  licenseRows.forEach((license) => {
    const product = license.product_id ? getProductById(license.product_id) : null;
    const key = license.product_id || 0;
    if (!productMap.has(key)) {
      productMap.set(key, {
        productId: license.product_id || null,
        name: product ? product.name : 'Produit inconnu',
        slug: product ? product.slug : '',
        keys: 0,
        activeKeys: 0,
        lastLoginAt: null,
      });
    }
    const row = productMap.get(key);
    row.keys += 1;
    if (licenseState(license) === 'active') row.activeKeys += 1;
    const when = license.last_login_at || license.activated_at || null;
    if (when && (!row.lastLoginAt || String(when) > String(row.lastLoginAt))) row.lastLoginAt = when;
  });

  const attempts = [...attemptMap.values()]
    .sort((a, b) => Number(b.id) - Number(a.id))
    .slice(0, 200)
    .map((attempt) => {
      const license = attempt.license_key ? findLicenseByKey(attempt.license_key) : null;
      const product = license && license.product_id ? getProductById(license.product_id) : null;
      return {
        id: attempt.id,
        key: attempt.license_key || null,
        hwid: attempt.hwid || null,
        ip: attempt.ip || null,
        success: !!attempt.success,
        ts: attempt.ts || null,
        productName: product ? product.name : '',
        productSlug: product ? product.slug : '',
        knownKey: !!license,
        linkedToUser: license ? Number(license.site_user_id) === Number(user.id) : false,
      };
    });

  let lastSeenAt = user.last_login_at || null;
  const bumpLastSeen = (value) => {
    if (value && (!lastSeenAt || String(value) > String(lastSeenAt))) lastSeenAt = value;
  };
  licenseRows.forEach((license) => {
    bumpLastSeen(license.last_login_at);
    bumpLastSeen(license.activated_at);
  });
  attempts.forEach((attempt) => bumpLastSeen(attempt.ts));
  siteLogins.forEach((event) => bumpLastSeen(event.ts));

  const ips = [...ipMap.values()]
    .sort((a, b) => String(b.lastSeen || '').localeCompare(String(a.lastSeen || '')))
    .map((row) => ({ ...row, sources: [...row.sources] }));

  const hwids = [...hwidMap.values()]
    .sort((a, b) => String(b.lastSeen || '').localeCompare(String(a.lastSeen || '')))
    .map((row) => ({ ...row, sources: [...row.sources] }));

  const successful = attempts.filter((attempt) => attempt.success).length;

  return {
    user,
    licenses: licenseRows,
    products: [...productMap.values()].sort((a, b) => b.keys - a.keys),
    ips,
    hwids,
    attempts,
    siteLogins,
    stats: {
      totalLicenses: licenseRows.length,
      activeLicenses: licenseRows.filter((license) => licenseState(license) === 'active').length,
      assignedLicenses: licenseRows.filter((license) => Number(license.site_user_id) === Number(user.id)).length,
      totalAttempts: attempts.length,
      successfulAttempts: successful,
      failedAttempts: attempts.length - successful,
      uniqueIps: ips.length,
      uniqueHwids: hwids.length,
      firstSeenAt: user.created_at || null,
      lastSeenAt,
    },
  };
}

// ---------------------------------------------------------------------------
// Fichiers du loader (hebergement prive)
// ---------------------------------------------------------------------------
function createLoaderFile(data) {
  const info = db
    .prepare(
      `INSERT INTO loader_files (name, stored_name, version, channel, size, sha256, notes, kind, file_count, entry, active, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(data.name || 'fichier'),
      String(data.stored_name || ''),
      String(data.version || '1.0.0'),
      String(data.channel || 'stable'),
      Number(data.size) || 0,
      String(data.sha256 || ''),
      String(data.notes || ''),
      String(data.kind || 'file') === 'bundle' ? 'bundle' : 'file',
      Math.max(1, Math.floor(Number(data.file_count) || 1)),
      String(data.entry || ''),
      data.active == null ? 1 : data.active ? 1 : 0,
      data.created_by || null,
      nowIso()
    );
  return getLoaderFile(info.lastInsertRowid);
}

function getLoaderFile(id) {
  return db.prepare('SELECT * FROM loader_files WHERE id = ?').get(id) || null;
}

function listLoaderFiles({ activeOnly = false, limit = 200 } = {}) {
  return db
    .prepare(
      `SELECT * FROM loader_files ${activeOnly ? 'WHERE active = 1' : ''}
       ORDER BY id DESC LIMIT ?`
    )
    .all(Math.max(1, Math.min(500, Number(limit) || 200)));
}

function updateLoaderFile(id, patch) {
  const allowed = ['name', 'version', 'channel', 'notes', 'active'];
  const sets = [];
  const values = [];
  for (const [key, value] of Object.entries(patch || {})) {
    if (!allowed.includes(key)) continue;
    sets.push(`${key} = ?`);
    values.push(key === 'active' ? (value ? 1 : 0) : String(value == null ? '' : value));
  }
  if (!sets.length) return getLoaderFile(id);
  values.push(id);
  db.prepare(`UPDATE loader_files SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  return getLoaderFile(id);
}

function deleteLoaderFile(id) {
  const file = getLoaderFile(id);
  if (!file) return null;
  db.prepare('DELETE FROM loader_files WHERE id = ?').run(id);
  return file;
}

function markLoaderFileDownload(id) {
  db.prepare('UPDATE loader_files SET downloads = downloads + 1, last_download = ? WHERE id = ?').run(nowIso(), id);
  return getLoaderFile(id);
}

function loaderFileStats() {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN active = 1 THEN 1 ELSE 0 END) AS active,
              SUM(CASE WHEN kind = 'bundle' THEN 1 ELSE 0 END) AS packs,
              COALESCE(SUM(downloads), 0) AS downloads,
              COALESCE(SUM(size), 0) AS bytes
       FROM loader_files`
    )
    .get();
  return {
    total: row.total || 0,
    active: row.active || 0,
    packs: row.packs || 0,
    downloads: row.downloads || 0,
    bytes: row.bytes || 0,
  };
}

// ---------------------------------------------------------------------------
// Commandes / achats
// ---------------------------------------------------------------------------
const ORDER_STATUSES = ['paid', 'pending', 'refunded', 'cancelled'];

function generateOrderNumber() {
  return `MZK-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function normalizeOrder(row) {
  if (!row) return null;
  let items = [];
  try {
    items = JSON.parse(row.items_json || '[]');
  } catch (err) {
    items = [];
  }
  return { ...row, items: Array.isArray(items) ? items : [] };
}

function getOrder(id) {
  return normalizeOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id));
}

function getOrderByNumber(orderNumber) {
  if (!orderNumber) return null;
  return normalizeOrder(
    db.prepare('SELECT * FROM orders WHERE order_number = ? COLLATE NOCASE').get(String(orderNumber).trim())
  );
}

function createOrder(data) {
  const items = Array.isArray(data.items) ? data.items.slice(0, 50) : [];
  const total = Math.max(0, Number(data.total) || 0);
  const subtotalValue = Number(data.subtotal);
  const subtotal = Number.isFinite(subtotalValue) && subtotalValue >= 0 ? subtotalValue : total;
  const discount = Math.max(0, Number(data.discount) || 0);
  const status = ORDER_STATUSES.includes(String(data.status)) ? String(data.status) : 'paid';

  let number = String(data.order_number || '').trim();
  if (!number) number = generateOrderNumber();
  for (let i = 0; i < 5 && getOrderByNumber(number); i += 1) number = generateOrderNumber();

  const info = db
    .prepare(
      `INSERT INTO orders
       (order_number, site_user_id, email, first_name, last_name, discord, payment,
        items_json, subtotal, discount, total, status, ip, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      number,
      data.site_user_id || null,
      normalizeEmail(data.email),
      String(data.first_name || '').slice(0, 60),
      String(data.last_name || '').slice(0, 60),
      String(data.discord || '').slice(0, 80),
      String(data.payment || 'card').slice(0, 20),
      JSON.stringify(items),
      subtotal,
      discount,
      total,
      status,
      data.ip || null,
      nowIso(),
      nowIso()
    );

  const order = getOrder(info.lastInsertRowid);
  log(
    'order.create',
    order.email || 'site',
    `Achat ${order.order_number} · ${total.toFixed(2)} EUR · ${items.length} article(s)`,
    'success',
    order.order_number
  );
  return order;
}

function listOrders({ search = '', status = 'all', limit = 200, offset = 0 } = {}) {
  const where = [];
  const params = [];
  if (status && status !== 'all') {
    where.push('status = ?');
    params.push(String(status));
  }
  if (search) {
    const like = `%${String(search).trim()}%`;
    where.push(
      '(order_number LIKE ? OR email LIKE ? OR first_name LIKE ? OR last_name LIKE ? OR discord LIKE ?)'
    );
    params.push(like, like, like, like, like);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM orders ${clause} ORDER BY id DESC LIMIT ? OFFSET ?`)
    .all(...params, Math.max(1, Math.min(1000, Number(limit) || 200)), Math.max(0, Number(offset) || 0));
  const total = db.prepare(`SELECT COUNT(*) AS c FROM orders ${clause}`).get(...params).c;
  return { rows: rows.map(normalizeOrder), total };
}

function updateOrderStatus(id, status) {
  const value = ORDER_STATUSES.includes(String(status)) ? String(status) : null;
  if (!value) return null;
  db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(value, nowIso(), id);
  return getOrder(id);
}

function orderStats() {
  const one = (sql) => db.prepare(sql).get();
  const revenue = one("SELECT COALESCE(SUM(total), 0) AS v FROM orders WHERE status = 'paid'").v;
  const today = one(
    "SELECT COALESCE(SUM(total), 0) AS v, COUNT(*) AS c FROM orders WHERE status = 'paid' AND date(created_at) = date('now')"
  );
  const week = one(
    "SELECT COALESCE(SUM(total), 0) AS v FROM orders WHERE status = 'paid' AND julianday(created_at) >= julianday('now', '-7 day')"
  ).v;
  return {
    total: one('SELECT COUNT(*) AS c FROM orders').c,
    paid: one("SELECT COUNT(*) AS c FROM orders WHERE status = 'paid'").c,
    pending: one("SELECT COUNT(*) AS c FROM orders WHERE status = 'pending'").c,
    refunded: one("SELECT COUNT(*) AS c FROM orders WHERE status = 'refunded'").c,
    cancelled: one("SELECT COUNT(*) AS c FROM orders WHERE status = 'cancelled'").c,
    revenue: Number(revenue) || 0,
    todayRevenue: Number(today.v) || 0,
    todayCount: Number(today.c) || 0,
    weekRevenue: Number(week) || 0,
  };
}

// ---------------------------------------------------------------------------
// Licences
// ---------------------------------------------------------------------------
function findLicenseByKey(key) {
  if (!key) return null;
  return db.prepare('SELECT * FROM licenses WHERE UPPER(key) = UPPER(?)').get(String(key).trim()) || null;
}

function findLicense(id) {
  return db.prepare('SELECT * FROM licenses WHERE id = ?').get(id) || null;
}

function getLicensesByDiscord(discordId) {
  return db
    .prepare('SELECT * FROM licenses WHERE discord_id = ? ORDER BY created_at DESC')
    .all(String(discordId));
}

function licenseState(license) {
  if (!license) return 'unknown';
  if (license.banned) return 'banned';
  if (license.lock_reason) return 'locked';
  if (license.frozen_until && toMs(license.frozen_until) > Date.now()) return 'frozen';
  if (license.expires_at && toMs(license.expires_at) <= Date.now()) return 'expired';
  if (!license.activated_at) return 'unused';
  return 'active';
}

function createKeys(productId, durationDays, quantity = 1, createdBy = null, note = null) {
  const product = getProductById(productId) || getProduct(productId);
  if (!product) throw new Error('Produit introuvable.');
  const qty = Math.max(1, Math.min(500, Number(quantity) || 1));
  const stmt = db.prepare(
    `INSERT INTO licenses (key, product_id, duration_days, created_at, created_by, note)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const keys = [];
  const tx = db.transaction(() => {
    for (let i = 0; i < qty; i += 1) {
      let key = generateKey();
      while (findLicenseByKey(key) || isKeyBlacklisted(key)) key = generateKey();
      stmt.run(key, product.id, Number(durationDays) || 0, nowIso(), createdBy, note);
      keys.push(key);
    }
  });
  tx();
  return keys;
}

function importKeys(productId, durationDays, rawKeys, createdBy = null, note = null) {
  const product = getProductById(productId) || getProduct(productId);
  if (!product) throw new Error('Produit introuvable.');
  const list = Array.isArray(rawKeys)
    ? rawKeys
    : String(rawKeys || '')
        .split(/\r?\n|[,;]/)
        .map((k) => k.trim())
        .filter(Boolean);
  const unique = [...new Set(list.map((k) => k.trim().toUpperCase()))];
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO licenses (key, product_id, duration_days, created_at, created_by, note)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const added = [];
  const skipped = [];
  const tx = db.transaction(() => {
    for (const key of unique) {
      if (isKeyBlacklisted(key)) {
        skipped.push(key);
        continue;
      }
      const res = stmt.run(key, product.id, Number(durationDays) || 0, nowIso(), createdBy, note);
      if (res.changes) added.push(key);
      else skipped.push(key);
    }
  });
  tx();
  return { added, skipped, product };
}

function stockCount(productId = null) {
  if (productId == null) {
    return db
      .prepare('SELECT COUNT(*) AS c FROM licenses WHERE activated_at IS NULL AND banned = 0')
      .get().c;
  }
  return db
    .prepare(
      'SELECT COUNT(*) AS c FROM licenses WHERE product_id = ? AND activated_at IS NULL AND banned = 0'
    )
    .get(productId).c;
}

function takeStockKey(productId, discordId = null) {
  const tx = db.transaction(() => {
    const candidates = db
      .prepare(
        `SELECT * FROM licenses
         WHERE product_id = ? AND activated_at IS NULL AND banned = 0
         ORDER BY id ASC LIMIT 100`
      )
      .all(productId);
    const lic = candidates.find((candidate) => !isKeyBlacklisted(candidate.key));
    if (!lic) return null;
    const now = new Date();
    const expires = lic.duration_days > 0
      ? new Date(now.getTime() + Number(lic.duration_days) * 86400000).toISOString()
      : null;
    db.prepare(
      `UPDATE licenses
       SET activated_at = ?, expires_at = ?, redeemed_at = ?, discord_id = COALESCE(?, discord_id),
           note = COALESCE(note || ' | ', '') || ?
       WHERE id = ?`
    ).run(now.toISOString(), expires, now.toISOString(), discordId, `Giveaway #${discordId || 'stock'}`, lic.id);
    return findLicense(lic.id);
  });
  return tx();
}

function activate(key, discordId = null, hwid = null, ip = null) {
  const license = findLicenseByKey(key);
  if (!license) return { ok: false, code: 'not_found', message: 'Cle introuvable.' };
  const product = getProductById(license.product_id);
  const now = Date.now();

  if (license.banned) return { ok: false, code: 'banned', message: `Cle bannie : ${license.ban_reason || 'sans raison'}.` };
  if (license.lock_reason) return { ok: false, code: 'locked', message: `Cle verrouillee : ${license.lock_reason}.` };
  if (license.frozen_until && toMs(license.frozen_until) > now) {
    return { ok: false, code: 'frozen', message: `Cle gelee jusqu'a <t:${Math.floor(toMs(license.frozen_until) / 1000)}:f>.` };
  }
  if (license.expires_at && toMs(license.expires_at) <= now) return { ok: false, code: 'expired', message: 'Cle expiree.' };
  if (!product || !product.visibility) return { ok: false, code: 'unavailable', message: 'Produit indisponible.' };
  if (isKeyBlacklisted(license.key)) return { ok: false, code: 'blacklisted', message: 'Cle blacklistee.' };
  if (discordId && isUserBlacklisted(discordId)) return { ok: false, code: 'user_blacklisted', message: 'Utilisateur blackliste.' };
  if (hwid && isHwidBlacklisted(hwid)) return { ok: false, code: 'hwid_blacklisted', message: 'HWID blackliste.' };
  if (ip && isIpBlacklisted(ip)) return { ok: false, code: 'ip_blacklisted', message: 'IP blacklistee.' };
  if (license.discord_id && discordId && String(license.discord_id) !== String(discordId)) {
    return { ok: false, code: 'other_user', message: 'Cle deja liee a un autre compte Discord.' };
  }
  if (license.hwid && hwid && String(license.hwid) !== String(hwid)) {
    return { ok: false, code: 'hwid_mismatch', message: 'HWID different. Utilise /reset.' };
  }

  const activatedAt = license.activated_at || new Date().toISOString();
  const expiresAt = license.expires_at
    ? license.expires_at
    : Number(license.duration_days) > 0
      ? new Date(new Date(activatedAt).getTime() + Number(license.duration_days) * 86400000).toISOString()
      : null;

  db.prepare(
    `UPDATE licenses
     SET activated_at = ?, expires_at = ?, redeemed_at = COALESCE(redeemed_at, ?),
         discord_id = COALESCE(discord_id, ?), hwid = COALESCE(hwid, ?), ip = ?, last_login_at = ?
     WHERE id = ?`
  ).run(activatedAt, expiresAt, activatedAt, discordId, hwid, ip, nowIso(), license.id);

  const updated = findLicense(license.id);
  recordLoginAttempt(license.key, hwid, ip, true);
  log('license.activate', discordId, `Cle ${license.key} activee`, 'success', license.key);
  return { ok: true, license: updated, product };
}

const act = activate;

function clientReset(key, discordId, opts = {}) {
  const license = findLicenseByKey(key);
  if (!license) return { ok: false, code: 'not_found', message: 'Cle introuvable.' };
  if (license.banned) return { ok: false, code: 'banned', message: 'Cle bannie.' };
  if (license.lock_reason) return { ok: false, code: 'locked', message: `Cle verrouillee : ${license.lock_reason}.` };
  if (license.frozen_until && toMs(license.frozen_until) > Date.now()) {
    return { ok: false, code: 'frozen', message: 'Cle gelee, reset impossible.' };
  }
  if (license.discord_id && discordId && String(license.discord_id) !== String(discordId)) {
    return { ok: false, code: 'other_user', message: 'Cette cle ne t appartient pas.' };
  }
  const max = Number(opts.max ?? getSetting('reset_max', 3));
  const cooldownH = Number(opts.cooldownHours ?? getSetting('reset_cooldown_hours', 24));
  if (Number(license.reset_count || 0) >= max) {
    return { ok: false, code: 'limit', message: `Limite de ${max} resets atteinte.` };
  }
  if (license.last_reset) {
    const next = toMs(license.last_reset) + cooldownH * 3600000;
    if (Date.now() < next) {
      return {
        ok: false,
        code: 'cooldown',
        message: `Patiente jusqu'a <t:${Math.floor(next / 1000)}:R>.`,
      };
    }
  }
  db.prepare(
    `UPDATE licenses SET hwid = NULL, ip = NULL, last_reset = ?, reset_count = reset_count + 1 WHERE id = ?`
  ).run(nowIso(), license.id);
  log('license.reset', discordId, `Reset HWID/IP de ${license.key}`, 'info', license.key);
  return { ok: true, license: findLicense(license.id) };
}

function setLicenseBinding(key, ip, hwid) {
  const license = findLicenseByKey(key);
  if (!license) return null;
  db.prepare('UPDATE licenses SET ip = ?, hwid = ? WHERE id = ?').run(
    ip ? String(ip).trim() : null,
    hwid ? String(hwid).trim() : null,
    license.id
  );
  return findLicense(license.id);
}

function resetLicenseBinding(key) {
  const license = findLicenseByKey(key);
  if (!license) return null;
  db.prepare('UPDATE licenses SET hwid = NULL, ip = NULL, last_reset = ?, reset_count = reset_count + 1 WHERE id = ?').run(
    nowIso(),
    license.id
  );
  return findLicense(license.id);
}

function setLicenseBanned(key, banned, reason = null) {
  const license = findLicenseByKey(key);
  if (!license) return null;
  db.prepare('UPDATE licenses SET banned = ?, ban_reason = ? WHERE id = ?').run(
    banned ? 1 : 0,
    banned ? reason || 'Révoquée depuis la console' : null,
    license.id
  );
  return findLicense(license.id);
}

function deleteLicenseByKey(key) {
  const license = findLicenseByKey(key);
  if (!license) return 0;
  return db.prepare('DELETE FROM licenses WHERE id = ?').run(license.id).changes;
}

function extendLicense(id, days) {
  const lic = findLicense(id);
  if (!lic) return null;
  const ms = Number(days) * 86400000;
  if (lic.expires_at) {
    const base = Math.max(Date.now(), toMs(lic.expires_at));
    db.prepare('UPDATE licenses SET expires_at = ? WHERE id = ?').run(new Date(base + ms).toISOString(), id);
  } else if (lic.activated_at) {
    db.prepare('UPDATE licenses SET expires_at = ? WHERE id = ?').run(new Date(Date.now() + ms).toISOString(), id);
  } else {
    db.prepare('UPDATE licenses SET duration_days = duration_days + ? WHERE id = ?').run(Number(days), id);
  }
  return findLicense(id);
}

function reduceLicense(id, days) {
  const lic = findLicense(id);
  if (!lic) return null;
  const ms = Number(days) * 86400000;
  if (lic.expires_at) {
    const next = toMs(lic.expires_at) - ms;
    db.prepare('UPDATE licenses SET expires_at = ? WHERE id = ?').run(new Date(next).toISOString(), id);
  } else {
    db.prepare('UPDATE licenses SET duration_days = MAX(0, duration_days - ?) WHERE id = ?').run(Number(days), id);
  }
  return findLicense(id);
}

function freezeLicense(id, ms) {
  const now = Date.now();
  db.prepare('UPDATE licenses SET frozen_at = ?, frozen_until = ? WHERE id = ?').run(
    new Date(now).toISOString(),
    new Date(now + ms).toISOString(),
    id
  );
  return findLicense(id);
}

function unfreezeLicense(id) {
  const lic = findLicense(id);
  if (!lic) return null;
  if (lic.frozen_at) {
    const frozenAt = toMs(lic.frozen_at);
    const frozenUntil = lic.frozen_until ? toMs(lic.frozen_until) : Date.now();
    const end = Math.min(Date.now(), frozenUntil || Date.now());
    const elapsed = Math.max(0, end - frozenAt);
    if (lic.expires_at) {
      db.prepare('UPDATE licenses SET expires_at = ?, frozen_at = NULL, frozen_until = NULL WHERE id = ?').run(
        new Date(toMs(lic.expires_at) + elapsed).toISOString(),
        id
      );
    } else {
      db.prepare('UPDATE licenses SET frozen_at = NULL, frozen_until = NULL WHERE id = ?').run(id);
    }
  }
  return findLicense(id);
}

function listLicenses({ productId = null, state = 'all', search = '', limit = 1000, offset = 0 } = {}) {
  const where = [];
  const params = [];
  if (productId != null) {
    where.push('product_id = ?');
    params.push(productId);
  }
  if (search) {
    where.push('(key LIKE ? OR hwid LIKE ? OR ip LIKE ? OR discord_id LIKE ?)');
    const q = `%${search}%`;
    params.push(q, q, q, q);
  }
  if (state === 'unused') where.push('activated_at IS NULL AND banned = 0');
  else if (state === 'active') {
    where.push(
      "activated_at IS NOT NULL AND banned = 0 AND lock_reason IS NULL AND (expires_at IS NULL OR julianday(expires_at) > julianday('now'))"
    );
  } else if (state === 'expired') where.push("expires_at IS NOT NULL AND julianday(expires_at) <= julianday('now')");
  else if (state === 'banned') where.push('banned = 1');
  else if (state === 'locked') where.push('lock_reason IS NOT NULL');
  else if (state === 'frozen') where.push("frozen_until IS NOT NULL AND julianday(frozen_until) > julianday('now')");

  const sql = `SELECT * FROM licenses ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY id DESC LIMIT ? OFFSET ?`;
  const rows = db.prepare(sql).all(...params, limit, offset);
  const countSql = `SELECT COUNT(*) AS c FROM licenses ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`;
  const total = db.prepare(countSql).get(...params).c;
  return { rows, total };
}

function purgeExpired(days = 0) {
  const cutoff = new Date(Date.now() - Number(days) * 86400000).toISOString();
  return db
    .prepare(
      "DELETE FROM licenses WHERE expires_at IS NOT NULL AND julianday(expires_at) <= julianday(?) AND activated_at IS NOT NULL"
    )
    .run(cutoff).changes;
}

// ---------------------------------------------------------------------------
// Blacklists
// ---------------------------------------------------------------------------
function patternToRegex(pattern) {
  const escaped = String(pattern)
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`, 'i');
}

function isKeyBlacklisted(key) {
  if (!key) return false;
  const exact = db
    .prepare("SELECT 1 FROM blacklist WHERE type = 'key' AND UPPER(value) = UPPER(?) LIMIT 1")
    .get(String(key).trim());
  if (exact) return true;
  const patterns = db.prepare('SELECT pattern FROM bl_keys').all();
  return patterns.some((p) => {
    try {
      return patternToRegex(p.pattern).test(String(key));
    } catch {
      return false;
    }
  });
}

function isUserBlacklisted(userId) {
  if (!userId) return false;
  return !!(
    db.prepare('SELECT 1 FROM bl_users WHERE user_id = ?').get(String(userId)) ||
    db.prepare('SELECT 1 FROM bot_bans WHERE user_id = ?').get(String(userId)) ||
    db.prepare("SELECT 1 FROM blacklist WHERE type = 'user' AND value = ?").get(String(userId))
  );
}

function isHwidBlacklisted(hwid) {
  if (!hwid) return false;
  return !!db
    .prepare("SELECT 1 FROM blacklist WHERE type = 'hwid' AND UPPER(value) = UPPER(?) LIMIT 1")
    .get(String(hwid));
}

function isIpBlacklisted(ip) {
  if (!ip) return false;
  return !!db.prepare("SELECT 1 FROM blacklist WHERE type = 'ip' AND value = ? LIMIT 1").get(String(ip));
}

function isBlacklisted(type, value) {
  if (type === 'key') return isKeyBlacklisted(value);
  if (type === 'user') return isUserBlacklisted(value);
  if (type === 'hwid') return isHwidBlacklisted(value);
  if (type === 'ip') return isIpBlacklisted(value);
  return false;
}

function addBlacklistEntry(type, value, reason, by) {
  const exists = db
    .prepare('SELECT 1 FROM blacklist WHERE type = ? AND UPPER(value) = UPPER(?) LIMIT 1')
    .get(type, String(value));
  if (exists) return false;
  db.prepare('INSERT INTO blacklist (type, value, reason, by, created_at) VALUES (?, ?, ?, ?, ?)').run(
    type,
    String(value),
    reason || null,
    by || null,
    nowIso()
  );
  return true;
}

function removeBlacklistEntry(type, value) {
  return db
    .prepare('DELETE FROM blacklist WHERE type = ? AND UPPER(value) = UPPER(?)')
    .run(type, String(value)).changes;
}

function addBlUser(userId, reason, by) {
  db.prepare('INSERT INTO bl_users (user_id, reason, by, ts) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET reason = excluded.reason, by = excluded.by, ts = excluded.ts').run(
    String(userId),
    reason || null,
    by || null,
    nowIso()
  );
  addBlacklistEntry('user', userId, reason, by);
  return true;
}

function removeBlUser(userId) {
  db.prepare('DELETE FROM bl_users WHERE user_id = ?').run(String(userId));
  removeBlacklistEntry('user', userId);
  return true;
}

function addBlKey(pattern, reason, by) {
  db.prepare('INSERT INTO bl_keys (pattern, reason, by, ts) VALUES (?, ?, ?, ?) ON CONFLICT(pattern) DO UPDATE SET reason = excluded.reason, by = excluded.by, ts = excluded.ts').run(
    String(pattern).toUpperCase(),
    reason || null,
    by || null,
    nowIso()
  );
  addBlacklistEntry('key', pattern, reason, by);
  return true;
}

function removeBlKey(pattern) {
  db.prepare('DELETE FROM bl_keys WHERE UPPER(pattern) = UPPER(?)').run(String(pattern));
  removeBlacklistEntry('key', pattern);
  return true;
}

function listBlacklist(type = null, limit = 500, offset = 0) {
  if (type) {
    return db
      .prepare('SELECT * FROM blacklist WHERE type = ? ORDER BY id DESC LIMIT ? OFFSET ?')
      .all(type, limit, offset);
  }
  return db.prepare('SELECT * FROM blacklist ORDER BY id DESC LIMIT ? OFFSET ?').all(limit, offset);
}

function clearBlacklist(type) {
  const res = db.prepare('DELETE FROM blacklist WHERE type = ?').run(type);
  if (type === 'user') db.prepare('DELETE FROM bl_users').run();
  if (type === 'key') db.prepare('DELETE FROM bl_keys').run();
  return res.changes;
}

// ---------------------------------------------------------------------------
// Logs / warnings / resellers / tickets
// ---------------------------------------------------------------------------
function log(action, actorId = null, details = '', severity = 'info', target = null) {
  try {
    db.prepare(
      'INSERT INTO logs (action, actor_id, target, details, severity, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(action, actorId ? String(actorId) : null, target ? String(target) : null, details || '', severity, nowIso());
  } catch (err) {
    console.error('[DB] Impossible d ecrire le log :', err.message);
  }
}

function getLogs(limit = 100) {
  return db.prepare('SELECT * FROM logs ORDER BY id DESC LIMIT ?').all(limit);
}

function addWarning(userId, modId, reason) {
  const info = db
    .prepare('INSERT INTO warnings (user_id, mod_id, reason, ts) VALUES (?, ?, ?, ?)')
    .run(String(userId), String(modId), reason || 'Aucune raison', nowIso());
  return db.prepare('SELECT * FROM warnings WHERE id = ?').get(info.lastInsertRowid);
}

function getWarnings(userId) {
  return db.prepare('SELECT * FROM warnings WHERE user_id = ? ORDER BY id DESC').all(String(userId));
}

function countWarnings(userId) {
  return db.prepare('SELECT COUNT(*) AS c FROM warnings WHERE user_id = ?').get(String(userId)).c;
}

function clearWarnings(userId) {
  return db.prepare('DELETE FROM warnings WHERE user_id = ?').run(String(userId)).changes;
}

function banUser(userId, reason, by) {
  const label = `Ban bot : ${reason || 'sans raison'}`;
  db.prepare('INSERT INTO bot_bans (user_id, reason, ts) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET reason = excluded.reason, ts = excluded.ts').run(
    String(userId),
    reason || null,
    nowIso()
  );
  addBlUser(userId, reason || 'Ban bot', by);
  db.prepare('UPDATE licenses SET banned = 1, ban_reason = ? WHERE discord_id = ?').run(label, String(userId));
}

function unbanUser(userId) {
  db.prepare('DELETE FROM bot_bans WHERE user_id = ?').run(String(userId));
  removeBlUser(userId);
}

function getReseller(userId) {
  return db.prepare('SELECT * FROM resellers WHERE user_id = ?').get(String(userId)) || null;
}

function addReseller(userId, credits = 0) {
  db.prepare('INSERT INTO resellers (user_id, credits, created, total_generated) VALUES (?, ?, ?, 0) ON CONFLICT(user_id) DO UPDATE SET credits = resellers.credits + excluded.credits').run(
    String(userId),
    Number(credits) || 0,
    nowIso()
  );
  return getReseller(userId);
}

function removeReseller(userId) {
  db.prepare('DELETE FROM resellers WHERE user_id = ?').run(String(userId));
  return true;
}

function setResellerCredits(userId, credits) {
  db.prepare('UPDATE resellers SET credits = ? WHERE user_id = ?').run(Number(credits) || 0, String(userId));
  return getReseller(userId);
}

function addResellerCredits(userId, amount) {
  db.prepare('UPDATE resellers SET credits = credits + ? WHERE user_id = ?').run(Number(amount) || 0, String(userId));
  return getReseller(userId);
}

function resellerLog(resellerId, action, amount = 0) {
  db.prepare('INSERT INTO reseller_log (reseller_id, action, amount, ts) VALUES (?, ?, ?, ?)').run(
    String(resellerId),
    action,
    Number(amount) || 0,
    nowIso()
  );
}

function consumeCredits(userId, amount, action = 'generate', generated = amount) {
  const tx = db.transaction(() => {
    const res = getReseller(userId);
    if (!res) return { ok: false, code: 'not_reseller', message: 'Revendeur introuvable.' };
    if (res.credits < amount) return { ok: false, code: 'credits', message: `Credits insuffisants (${res.credits}/${amount}).` };
    db.prepare('UPDATE resellers SET credits = credits - ?, total_generated = total_generated + ? WHERE user_id = ?').run(
      amount,
      Math.max(0, Number(generated) || 0),
      String(userId)
    );
    resellerLog(userId, action, -amount);
    return { ok: true, reseller: getReseller(userId) };
  });
  return tx();
}

function createTicketRow({ channelId, userId, category = 'Autre' }) {
  const info = db
    .prepare('INSERT INTO tickets (channel_id, user_id, status, created, category) VALUES (?, ?, ?, ?, ?)')
    .run(String(channelId), String(userId), 'open', nowIso(), category);
  return db.prepare('SELECT * FROM tickets WHERE id = ?').get(info.lastInsertRowid);
}

function getTicketByChannel(channelId) {
  return db.prepare('SELECT * FROM tickets WHERE channel_id = ?').get(String(channelId)) || null;
}

function getTicket(id) {
  return db.prepare('SELECT * FROM tickets WHERE id = ?').get(id) || null;
}

function countOpenTickets(userId) {
  return db
    .prepare("SELECT COUNT(*) AS c FROM tickets WHERE user_id = ? AND status = 'open'")
    .get(String(userId)).c;
}

function closeTicketRow(channelId, transcript = null) {
  db.prepare("UPDATE tickets SET status = 'closed', closed_at = ?, transcript = ? WHERE channel_id = ?").run(
    nowIso(),
    transcript,
    String(channelId)
  );
}

function addVouch(userId, targetId, text) {
  const info = db
    .prepare('INSERT INTO vouches (user_id, target_id, text, ts) VALUES (?, ?, ?, ?)')
    .run(String(userId), String(targetId), text, nowIso());
  return db.prepare('SELECT * FROM vouches WHERE id = ?').get(info.lastInsertRowid);
}

function listLoginAttempts(limit = 500) {
  return db
    .prepare('SELECT * FROM login_attempts ORDER BY id DESC LIMIT ?')
    .all(Math.max(1, Math.min(2000, Number(limit) || 500)));
}

function listAllSiteLoginEvents(limit = 500) {
  return db
    .prepare('SELECT * FROM site_login_events ORDER BY id DESC LIMIT ?')
    .all(Math.max(1, Math.min(2000, Number(limit) || 500)));
}

function recordLoginAttempt(licenseKey, hwid, ip, success) {
  try {
    db.prepare('INSERT INTO login_attempts (license_key, hwid, ip, success, ts) VALUES (?, ?, ?, ?, ?)').run(
      licenseKey || null,
      hwid || null,
      ip || null,
      success ? 1 : 0,
      nowIso()
    );
  } catch (err) {
    console.error('[DB] login_attempts :', err.message);
  }
}

// ---------------------------------------------------------------------------
// Statistiques / maintenance
// ---------------------------------------------------------------------------
function globalStats() {
  const one = (sql, ...params) => db.prepare(sql).get(...params);
  const total = one('SELECT COUNT(*) AS c FROM licenses').c;
  const active = one(
    "SELECT COUNT(*) AS c FROM licenses WHERE activated_at IS NOT NULL AND banned = 0 AND lock_reason IS NULL AND (expires_at IS NULL OR julianday(expires_at) > julianday('now'))"
  ).c;
  const expired = one("SELECT COUNT(*) AS c FROM licenses WHERE expires_at IS NOT NULL AND julianday(expires_at) <= julianday('now')").c;
  const banned = one('SELECT COUNT(*) AS c FROM licenses WHERE banned = 1').c;
  const unused = one('SELECT COUNT(*) AS c FROM licenses WHERE activated_at IS NULL AND banned = 0').c;
  const salesToday = one(
    "SELECT COUNT(*) AS c FROM licenses WHERE activated_at IS NOT NULL AND date(activated_at) = date('now')"
  ).c;
  const users = one('SELECT COUNT(DISTINCT discord_id) AS c FROM licenses WHERE discord_id IS NOT NULL').c;
  const giveawaysActive = one("SELECT COUNT(*) AS c FROM giveaways WHERE status IN ('active','paused','drop')").c;
  const ticketsOpen = one("SELECT COUNT(*) AS c FROM tickets WHERE status = 'open'").c;
  return { total, active, expired, banned, unused, salesToday, users, giveawaysActive, ticketsOpen };
}

function backupDatabase(destination) {
  return db.backup(destination);
}

function restoreDatabase(sourcePath) {
  if (!fs.existsSync(sourcePath)) throw new Error('Fichier de sauvegarde introuvable.');
  const probe = new Database(sourcePath, { readonly: true });
  let tables;
  try {
    tables = probe.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
    for (const required of ['products', 'licenses', 'logs']) {
      if (!tables.includes(required)) throw new Error(`Sauvegarde invalide : table ${required} manquante.`);
    }
  } finally {
    probe.close();
  }

  const known = [
    'products', 'licenses', 'files', 'logs', 'blacklist', 'settings', 'warnings', 'bl_users',
    'bl_keys', 'bot_bans', 'giveaways', 'giveaway_entries', 'giveaway_blacklist', 'resellers',
    'reseller_log', 'tickets', 'vouches', 'expiration_reminders', 'login_attempts',
    'security_alerts', 'polls', 'poll_votes',
  ];

  db.pragma('foreign_keys = OFF');
  try {
    db.exec(`ATTACH DATABASE '${String(sourcePath).replace(/'/g, "''")}' AS restore`);
    const tx = db.transaction(() => {
      for (const table of known) {
        if (!tables.includes(table) || !tableExists(table)) continue;
        const mainCols = db.prepare(`PRAGMA main.table_info(${table})`).all().map((c) => c.name);
        const srcCols = db.prepare(`PRAGMA restore.table_info(${table})`).all().map((c) => c.name);
        const cols = mainCols.filter((c) => srcCols.includes(c));
        if (!cols.length) continue;
        const list = cols.map((c) => `"${c}"`).join(', ');
        db.exec(`DELETE FROM main."${table}"`);
        db.exec(`INSERT INTO main."${table}" (${list}) SELECT ${list} FROM restore."${table}"`);
        if (mainCols.includes('id')) {
          const max = db.prepare(`SELECT COALESCE(MAX(id), 0) AS m FROM main."${table}"`).get().m;
          const seq = db.prepare('SELECT 1 FROM main.sqlite_sequence WHERE name = ?').get(table);
          if (seq) db.prepare('UPDATE main.sqlite_sequence SET seq = ? WHERE name = ?').run(max, table);
          else db.prepare('INSERT INTO main.sqlite_sequence (name, seq) VALUES (?, ?)').run(table, max);
        }
      }
    });
    tx();
  } finally {
    try { db.exec('DETACH DATABASE restore'); } catch { /* ignore */ }
    db.pragma('foreign_keys = ON');
  }
  return true;
}

function close() {
  try { db.close(); } catch { /* ignore */ }
}

module.exports = {
  db,
  DB_PATH,
  DATA_DIR,
  nowIso,
  toMs,
  generateKey,
  getSetting,
  setSetting,
  getSettings,
  getProduct,
  getProductById,
  listProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  productStats,
  normalizeEmail,
  createSiteUser,
  getSiteUserById,
  getSiteUserByEmail,
  touchSiteUserLogin,
  listSiteUsers,
  setSiteUserStatus,
  deleteSiteUser,
  siteUserStats,
  recordSiteLogin,
  listSiteLoginEvents,
  setLicenseSiteUser,
  searchLookup,
  getUserLookup,
  createLoaderFile,
  getLoaderFile,
  listLoaderFiles,
  updateLoaderFile,
  deleteLoaderFile,
  markLoaderFileDownload,
  loaderFileStats,
  generateOrderNumber,
  getOrder,
  getOrderByNumber,
  createOrder,
  listOrders,
  updateOrderStatus,
  orderStats,
  findLicenseByKey,
  findLicense,
  getLicensesByDiscord,
  licenseState,
  createKeys,
  importKeys,
  stockCount,
  takeStockKey,
  activate,
  act,
  clientReset,
  extendLicense,
  reduceLicense,
  freezeLicense,
  unfreezeLicense,
  listLicenses,
  setLicenseBinding,
  resetLicenseBinding,
  setLicenseBanned,
  deleteLicenseByKey,
  purgeExpired,
  patternToRegex,
  isKeyBlacklisted,
  isUserBlacklisted,
  isHwidBlacklisted,
  isIpBlacklisted,
  isBlacklisted,
  addBlacklistEntry,
  removeBlacklistEntry,
  addBlUser,
  removeBlUser,
  addBlKey,
  removeBlKey,
  listBlacklist,
  clearBlacklist,
  log,
  getLogs,
  addWarning,
  getWarnings,
  countWarnings,
  clearWarnings,
  banUser,
  unbanUser,
  getReseller,
  addReseller,
  removeReseller,
  setResellerCredits,
  addResellerCredits,
  resellerLog,
  consumeCredits,
  createTicketRow,
  getTicketByChannel,
  getTicket,
  countOpenTickets,
  closeTicketRow,
  addVouch,
  listLoginAttempts,
  listAllSiteLoginEvents,
  recordLoginAttempt,
  globalStats,
  backupDatabase,
  restoreDatabase,
  close,
};

// Permet "node db.js" pour initialiser la base.
if (require.main === module) {
  console.log(`[DB] Base initialisee : ${DB_PATH}`);
  console.log('[DB] Tables :', db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map((r) => r.name).join(', '));
  close();
}
