'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Charge automatiquement tous les fichiers de bot/commands.
 * Un fichier peut exporter un objet commande ou un tableau de commandes.
 */
function loadCommands() {
  const dir = path.join(__dirname, '..', 'commands');
  const files = fs.readdirSync(dir).filter((file) => file.endsWith('.js')).sort();
  const commands = new Map();
  const duplicates = [];

  for (const file of files) {
    const fullPath = path.join(dir, file);
    delete require.cache[require.resolve(fullPath)];
    const loaded = require(fullPath);
    const list = Array.isArray(loaded) ? loaded : [loaded];
    for (const command of list) {
      if (!command?.data?.name) {
        console.warn(`[LOADER] ${file} ignoré : data.name manquant.`);
        continue;
      }
      if (typeof command.execute !== 'function') {
        console.warn(`[LOADER] ${file} ignoré : execute manquant.`);
        continue;
      }
      if (commands.has(command.data.name)) {
        duplicates.push(command.data.name);
        continue;
      }
      commands.set(command.data.name, command);
    }
  }

  if (duplicates.length) console.warn('[LOADER] Doublons ignorés :', duplicates.join(', '));
  const commandData = [...commands.values()].map((command) => command.data.toJSON());
  return { commands, commandData };
}

function countSubcommands(commandData) {
  return commandData.reduce((total, command) => {
    const options = command.options || [];
    return total + 1 + options.filter((option) => option.type === 1).length;
  }, 0);
}

module.exports = { loadCommands, countSubcommands };
