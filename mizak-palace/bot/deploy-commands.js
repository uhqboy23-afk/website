'use strict';

require('dotenv').config();

const { REST, Routes } = require('discord.js');
const { loadCommands, countSubcommands } = require('./lib/loader');

async function main() {
  const token = process.env.DISCORD_TOKEN;
  const clientId = process.env.CLIENT_ID;
  const guildId = process.env.GUILD_ID;
  if (!token || !clientId) {
    console.error('[DEPLOY] DISCORD_TOKEN et CLIENT_ID sont requis dans .env');
    process.exit(1);
  }

  const { commandData } = loadCommands();
  const total = countSubcommands(commandData);
  console.log(`[DEPLOY] ${commandData.length} commandes racine, ${total} commandes/sous-commandes.`);

  const rest = new REST({ version: '10' }).setToken(token);
  try {
    if (guildId) {
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commandData });
      console.log(`[DEPLOY] Commandes enregistrées sur la guild ${guildId}.`);
      await rest.put(Routes.applicationCommands(clientId), { body: [] });
      console.log('[DEPLOY] Anciennes commandes globales nettoyées.');
    } else {
      await rest.put(Routes.applicationCommands(clientId), { body: commandData });
      console.log('[DEPLOY] Commandes globales enregistrées (propagation jusqu’à 1h).');
    }
    process.exit(0);
  } catch (err) {
    console.error('[DEPLOY] Erreur :', err);
    process.exit(1);
  }
}

main();
