'use strict';

/**
 * Vérification statique du projet :
 * - charge toutes les commandes ;
 * - vérifie les noms/descriptions ;
 * - vérifie que chaque sous-commande possède bien un handler.
 * Ne se connecte pas à Discord.
 */

const fs = require('fs');
const path = require('path');
const { loadCommands, countSubcommands } = require('../bot/lib/loader');

const COMMANDS_DIR = path.join(__dirname, '..', 'bot', 'commands');

function extractHandlerKeys(source) {
  const start = source.indexOf('const handlers = {');
  if (start === -1) return null;
  const end = source.indexOf('\n};', start);
  const block = source.slice(start, end === -1 ? source.length : end);
  const keys = new Set();
  const re = /^\s{2}(?:async\s+)?(?:'([a-z0-9-]+)'|([A-Za-z0-9_-]+))\s*\(/gm;
  let match;
  while ((match = re.exec(block)) !== null) keys.add(match[1] || match[2]);
  return keys;
}

function main() {
  const errors = [];
  try {
    const { commands, commandData } = loadCommands();
    const total = countSubcommands(commandData);
    console.log(`\n[CHECK] ${commands.size} commandes racine chargées.`);
    console.log(`[CHECK] ${total} commandes + sous-commandes.\n`);

    if (commandData.length > 100) {
      errors.push('Plus de 100 commandes racine : Discord refuserait l’enregistrement.');
    }

    const names = new Set();
    for (const command of commandData) {
      if (names.has(command.name)) errors.push(`Doublon de commande racine : /${command.name}`);
      names.add(command.name);
      if (!command.description || command.description.length > 100) {
        errors.push(`Description invalide pour /${command.name}`);
      }
      const subs = (command.options || []).filter((o) => o.type === 1);
      const subNames = new Set();
      for (const sub of subs) {
        if (subNames.has(sub.name)) errors.push(`Doublon de sous-commande : /${command.name} ${sub.name}`);
        subNames.add(sub.name);
        if (!sub.description || sub.description.length > 100) {
          errors.push(`Description invalide pour /${command.name} ${sub.name}`);
        }
      }
      console.log(`/${command.name} — ${command.description}`);
      for (const sub of subs) console.log(`   └ /${command.name} ${sub.name} — ${sub.description}`);
      if (!subs.length) console.log('   └ (commande directe)');
    }

    // Couverture des handlers de sous-commandes
    for (const file of fs.readdirSync(COMMANDS_DIR).filter((f) => f.endsWith('.js'))) {
      const fullPath = path.join(COMMANDS_DIR, file);
      const loaded = require(fullPath);
      const list = Array.isArray(loaded) ? loaded : [loaded];
      const source = fs.readFileSync(fullPath, 'utf8');
      for (const command of list) {
        if (!command?.data?.name) continue;
        const json = command.data.toJSON();
        const subs = (json.options || []).filter((o) => o.type === 1).map((o) => o.name);
        if (!subs.length) continue;
        const keys = extractHandlerKeys(source);
        if (!keys) {
          errors.push(`${file} : bloc "handlers" introuvable pour /${json.name}.`);
          continue;
        }
        for (const sub of subs) {
          if (!keys.has(sub)) errors.push(`${file} : handler manquant pour /${json.name} ${sub}.`);
        }
      }
    }

    if (errors.length) {
      console.error('\n[CHECK] ❌ Problèmes détectés :');
      for (const error of errors) console.error(`  - ${error}`);
      process.exitCode = 1;
    } else {
      console.log(`\n[CHECK] ✅ OK — ${commandData.length} commandes racine, ${total} au total, handlers complets.`);
    }
  } catch (err) {
    console.error('[CHECK] Erreur :', err);
    process.exitCode = 1;
  }
}

main();
