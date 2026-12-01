-- ============================================================
--  MIZAK PALACE — Migration depuis une base v1
--  À exécuter UNE FOIS sur une base existante (products/licenses/
--  files/logs/blacklist) avant de démarrer le bot.
--
--  Le bot (db.js) applique automatiquement ces migrations avec
--  une vérification de colonne. Ce fichier sert de référence ou
--  pour une migration manuelle.
--
--  SQLite ne supporte pas "ADD COLUMN IF NOT EXISTS" : si une
--  colonne existe déjà, l'instruction correspondante échouera.
--  Ignore alors l'erreur "duplicate column name".
-- ============================================================

PRAGMA foreign_keys = OFF;

-- ---------------------------------------------------------------------------
-- 1. Colonnes ajoutées aux tables historiques
-- ---------------------------------------------------------------------------
ALTER TABLE products ADD COLUMN slug TEXT;
ALTER TABLE products ADD COLUMN game TEXT DEFAULT '';
ALTER TABLE products ADD COLUMN image TEXT DEFAULT '';
ALTER TABLE products ADD COLUMN version TEXT DEFAULT '1.0.0';
ALTER TABLE products ADD COLUMN status TEXT DEFAULT 'Undetected';
ALTER TABLE products ADD COLUMN visibility INTEGER DEFAULT 1;
ALTER TABLE products ADD COLUMN updated_at TEXT;

ALTER TABLE licenses ADD COLUMN duration_days REAL DEFAULT 30;
ALTER TABLE licenses ADD COLUMN discord_id TEXT;
ALTER TABLE licenses ADD COLUMN activated_at TEXT;
ALTER TABLE licenses ADD COLUMN expires_at TEXT;
ALTER TABLE licenses ADD COLUMN banned INTEGER DEFAULT 0;
ALTER TABLE licenses ADD COLUMN ban_reason TEXT;
ALTER TABLE licenses ADD COLUMN note TEXT;
ALTER TABLE licenses ADD COLUMN created_by TEXT;
ALTER TABLE licenses ADD COLUMN last_reset TEXT;
ALTER TABLE licenses ADD COLUMN reset_count INTEGER DEFAULT 0;
ALTER TABLE licenses ADD COLUMN lock_reason TEXT;
ALTER TABLE licenses ADD COLUMN frozen_until TEXT;
ALTER TABLE licenses ADD COLUMN frozen_at TEXT;
ALTER TABLE licenses ADD COLUMN owner_reseller_id TEXT;
ALTER TABLE licenses ADD COLUMN redeemed_at TEXT;

ALTER TABLE blacklist ADD COLUMN reason TEXT;
ALTER TABLE blacklist ADD COLUMN by TEXT;
ALTER TABLE blacklist ADD COLUMN created_at TEXT;

ALTER TABLE logs ADD COLUMN actor_id TEXT;
ALTER TABLE logs ADD COLUMN target TEXT;
ALTER TABLE logs ADD COLUMN details TEXT;
ALTER TABLE logs ADD COLUMN severity TEXT DEFAULT 'info';
ALTER TABLE logs ADD COLUMN created_at TEXT;

-- ---------------------------------------------------------------------------
-- 2. Nouvelles tables bot
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 3. Index
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_licenses_product ON licenses(product_id);
CREATE INDEX IF NOT EXISTS idx_licenses_discord ON licenses(discord_id);
CREATE INDEX IF NOT EXISTS idx_licenses_hwid ON licenses(hwid);
CREATE INDEX IF NOT EXISTS idx_licenses_expires ON licenses(expires_at);
CREATE INDEX IF NOT EXISTS idx_logs_created ON logs(created_at);
CREATE INDEX IF NOT EXISTS idx_blacklist_type ON blacklist(type, value);
CREATE INDEX IF NOT EXISTS idx_gw_status ON giveaways(status);
CREATE INDEX IF NOT EXISTS idx_attempts_ts ON login_attempts(ts);

-- ---------------------------------------------------------------------------
-- 4. Valeurs par défaut
-- ---------------------------------------------------------------------------
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('maintenance', '0'),
  ('lockdown', '0'),
  ('reminder_days', '3'),
  ('reset_cooldown_hours', '24'),
  ('reset_max', '3'),
  ('low_stock_threshold', '5'),
  ('giveaway_claim_hours', '24'),
  ('ticket_max', '2'),
  ('antiraid_action', 'alert'),
  ('antiraid_threshold', '8'),
  ('reseller_cost_7', '1'),
  ('reseller_cost_30', '3'),
  ('reseller_cost_90', '8'),
  ('reseller_cost_0', '10'),
  ('welcome_message', 'Bienvenue {user} sur **{server}** ! Tu es le membre #{memberCount}.');

PRAGMA foreign_keys = ON;
