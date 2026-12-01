-- ============================================================
--  MIZAK PALACE — Schéma SQLite complet
--  Généré automatiquement depuis db.js.
--  Le bot applique ce schéma et les migrations au démarrage.
-- ============================================================

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- TABLE bl_keys
CREATE TABLE bl_keys (
  pattern TEXT PRIMARY KEY,
  reason  TEXT,
  by      TEXT,
  ts      TEXT DEFAULT (datetime('now'))
);

-- TABLE bl_users
CREATE TABLE bl_users (
  user_id TEXT PRIMARY KEY,
  reason  TEXT,
  by      TEXT,
  ts      TEXT DEFAULT (datetime('now'))
);

-- TABLE blacklist
CREATE TABLE blacklist (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type        TEXT NOT NULL,
  value       TEXT NOT NULL,
  reason      TEXT,
  by          TEXT,
  created_at  TEXT DEFAULT (datetime('now'))
);

-- TABLE bot_bans
CREATE TABLE bot_bans (
  user_id TEXT PRIMARY KEY,
  reason  TEXT,
  ts      TEXT DEFAULT (datetime('now'))
);

-- TABLE expiration_reminders
CREATE TABLE expiration_reminders (
  license_id INTEGER NOT NULL,
  kind       TEXT NOT NULL,
  sent_at    TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (license_id, kind)
);

-- TABLE files
CREATE TABLE files (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER,
  name        TEXT,
  url         TEXT,
  version     TEXT,
  created_at  TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- TABLE giveaway_blacklist
CREATE TABLE giveaway_blacklist (
  user_id TEXT PRIMARY KEY,
  reason  TEXT
);

-- TABLE giveaway_entries
CREATE TABLE giveaway_entries (
  giveaway_id INTEGER NOT NULL,
  user_id     TEXT NOT NULL,
  entries     INTEGER DEFAULT 1,
  ts          TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (giveaway_id, user_id),
  FOREIGN KEY (giveaway_id) REFERENCES giveaways(id) ON DELETE CASCADE
);

-- TABLE giveaways
CREATE TABLE giveaways (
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

-- TABLE licenses
CREATE TABLE licenses (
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
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

-- TABLE login_attempts
CREATE TABLE login_attempts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  license_key TEXT,
  hwid        TEXT,
  ip          TEXT,
  success     INTEGER DEFAULT 0,
  ts          TEXT DEFAULT (datetime('now'))
);

-- TABLE logs
CREATE TABLE logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  action      TEXT NOT NULL,
  actor_id    TEXT,
  target      TEXT,
  details     TEXT,
  severity    TEXT DEFAULT 'info',
  created_at  TEXT DEFAULT (datetime('now'))
);

-- TABLE poll_votes
CREATE TABLE poll_votes (
  poll_id      INTEGER NOT NULL,
  user_id      TEXT NOT NULL,
  option_index INTEGER NOT NULL,
  ts           TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (poll_id, user_id),
  FOREIGN KEY (poll_id) REFERENCES polls(id) ON DELETE CASCADE
);

-- TABLE polls
CREATE TABLE polls (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id   TEXT,
  channel_id   TEXT,
  question     TEXT,
  options_json TEXT,
  created      TEXT DEFAULT (datetime('now')),
  closed       INTEGER DEFAULT 0
);

-- TABLE products
CREATE TABLE products (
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
  created_at  TEXT DEFAULT (datetime('now')),
  updated_at  TEXT DEFAULT (datetime('now'))
);

-- TABLE reseller_log
CREATE TABLE reseller_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  reseller_id TEXT NOT NULL,
  action      TEXT,
  amount      INTEGER DEFAULT 0,
  ts          TEXT DEFAULT (datetime('now'))
);

-- TABLE resellers
CREATE TABLE resellers (
  user_id         TEXT PRIMARY KEY,
  credits         INTEGER DEFAULT 0,
  created         TEXT DEFAULT (datetime('now')),
  total_generated INTEGER DEFAULT 0
);

-- TABLE security_alerts
CREATE TABLE security_alerts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type        TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  details     TEXT,
  created_at  TEXT DEFAULT (datetime('now'))
);

-- TABLE settings
CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

-- TABLE tickets
CREATE TABLE tickets (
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

-- TABLE vouches
CREATE TABLE vouches (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id   TEXT NOT NULL,
  target_id TEXT NOT NULL,
  text      TEXT,
  ts        TEXT DEFAULT (datetime('now'))
);

-- TABLE warnings
CREATE TABLE warnings (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id  TEXT NOT NULL,
  mod_id   TEXT,
  reason   TEXT,
  ts       TEXT DEFAULT (datetime('now'))
);

-- INDEX idx_attempts_ts
CREATE INDEX idx_attempts_ts ON login_attempts(ts);

-- INDEX idx_blacklist_type
CREATE INDEX idx_blacklist_type ON blacklist(type, value);

-- INDEX idx_gw_status
CREATE INDEX idx_gw_status ON giveaways(status);

-- INDEX idx_licenses_discord
CREATE INDEX idx_licenses_discord ON licenses(discord_id);

-- INDEX idx_licenses_expires
CREATE INDEX idx_licenses_expires ON licenses(expires_at);

-- INDEX idx_licenses_hwid
CREATE INDEX idx_licenses_hwid ON licenses(hwid);

-- INDEX idx_licenses_product
CREATE INDEX idx_licenses_product ON licenses(product_id);

-- INDEX idx_logs_created
CREATE INDEX idx_logs_created ON logs(created_at);
