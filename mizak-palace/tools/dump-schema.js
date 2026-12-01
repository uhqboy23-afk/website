'use strict';

/**
 * Génère sql/schema.sql à partir du schéma réellement créé par db.js.
 * Usage : node tools/dump-schema.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'mizak-schema-'));
process.env.DATA_DIR = temp;
process.env.DB_PATH = path.join(temp, 'schema.db');

const db = require('../db');

const rows = db.db
  .prepare(
    `SELECT type, name, sql FROM sqlite_master
     WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'
     ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END, name`
  )
  .all();

const header = `-- ============================================================
--  MIZAK PALACE — Schéma SQLite complet
--  Généré automatiquement depuis db.js.
--  Le bot applique ce schéma et les migrations au démarrage.
-- ============================================================

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

`;

const body = rows
  .map((row) => `-- ${row.type.toUpperCase()} ${row.name}\n${String(row.sql).trim()};`)
  .join('\n\n');

const outDir = path.join(__dirname, '..', 'sql');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'schema.sql'), `${header}${body}\n`, 'utf8');

console.log(`[SCHEMA] sql/schema.sql généré (${rows.length} objets).`);
db.close();
fs.rmSync(temp, { recursive: true, force: true });
