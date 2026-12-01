'use strict';

/**
 * MIZAK PALACE - Point d'entrée du bot Discord.
 */

const {
  Client,
  GatewayIntentBits,
  Partials,
  Collection,
  Events,
  MessageFlags,
} = require('discord.js');
const db = require('../db');
const { loadCommands } = require('./lib/loader');
const { requireLevel, getLevel, levelName } = require('./lib/perms');
const { errorEmbed, baseEmbed, COLORS } = require('./lib/embeds');
const { sendLog } = require('./lib/helpers');
const giveaways = require('./lib/giveaways');
const tickets = require('./lib/tickets');
const utility = require('./commands/utility');
const security = require('./lib/security');
const scheduler = require('./lib/scheduler');
const { handlePrefixMessage, getPrefixes, prefixesEnabled } = require('./lib/prefix');

let client = null;

const cooldowns = new Map();
const spamTracker = new Map();

function checkCooldown(userId, commandName, seconds = 3) {
  const key = `${commandName}:${userId}`;
  const now = Date.now();
  const until = cooldowns.get(key) || 0;
  if (now < until) return Math.ceil((until - now) / 1000);
  cooldowns.set(key, now + seconds * 1000);
  return 0;
}

function checkSpam(userId) {
  const now = Date.now();
  const entry = spamTracker.get(userId) || { times: [], blockedUntil: 0 };
  if (entry.blockedUntil > now) return Math.ceil((entry.blockedUntil - now) / 1000);
  entry.times = entry.times.filter((t) => now - t < 10_000);
  entry.times.push(now);
  if (entry.times.length > 8) {
    entry.blockedUntil = now + 30_000;
    spamTracker.set(userId, entry);
    return 30;
  }
  spamTracker.set(userId, entry);
  return 0;
}

async function safeError(interaction, message, title = 'Erreur') {
  const embed = errorEmbed(message, title);
  try {
    if (interaction.deferred) await interaction.editReply({ embeds: [embed] });
    else if (interaction.replied) await interaction.followUp({ embeds: [embed], flags: MessageFlags.Ephemeral });
    else await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  } catch {
    /* interaction expirée */
  }
}

async function registerCommands(activeClient = client) {
  if (!activeClient) return;
  const commandData = activeClient.commands.size
    ? [...activeClient.commands.values()].map((command) => command.data.toJSON())
    : loadCommands().commandData;
  const guildId = process.env.GUILD_ID;
  try {
    if (guildId) {
      await activeClient.application.commands.set(commandData, guildId);
      console.log(`[COMMANDES] ${commandData.length} commandes enregistrées sur le serveur ${guildId}.`);
    } else {
      for (const guild of activeClient.guilds.cache.values()) {
        await activeClient.application.commands.set(commandData, guild.id);
        console.log(`[COMMANDES] ${commandData.length} commandes enregistrées sur ${guild.name}.`);
      }
    }
    // Nettoyage des anciennes commandes globales pour éviter les doublons.
    await activeClient.application.commands.set([]).catch(() => {});
  } catch (err) {
    console.error('[COMMANDES] Enregistrement impossible :', err.message);
  }
}

function buildIntents(withPrefixes) {
  const intents = [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers];
  if (withPrefixes) {
    intents.push(GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent);
  }
  return intents;
}

function isDisallowedIntents(error) {
  const code = error?.code ?? error?.rawError?.code;
  return code === 4014 || /disallowed intents?/i.test(String(error?.message || ''));
}

function createBotClient(withPrefixes) {
  const bot = new Client({
    intents: buildIntents(withPrefixes),
    partials: [Partials.Channel, Partials.GuildMember],
  });
  bot.commands = new Collection();
  bot.prefixEnabled = withPrefixes;
  return bot;
}

function attachHandlers(activeClient) {
  activeClient.once(Events.ClientReady, async (readyClient) => {
    const prefix = getPrefixes()[0];
    console.log('================================================');
    console.log(`  MIZAK PALACE connecté : ${readyClient.user.tag}`);
    console.log(`  Serveurs : ${readyClient.guilds.cache.size}`);
    console.log(`  Commandes : ${activeClient.commands.size}`);
    console.log(`  Préfixes : ${activeClient.prefixEnabled ? getPrefixes().join(' ') : 'désactivés'}`);
    console.log('================================================');
    readyClient.user.setPresence({
      activities: [
        {
          name: activeClient.prefixEnabled
            ? `MIZAK PALACE • /help ou ${prefix}help`
            : 'MIZAK PALACE • /help',
          type: 3,
        },
      ],
      status: 'online',
    });
    await registerCommands(activeClient);
    scheduler.startScheduler(readyClient);
    security.updateStatusEmbed(readyClient).catch(() => {});
  });

  activeClient.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isChatInputCommand()) return await handleCommand(interaction);
      if (interaction.isAutocomplete()) return await handleAutocomplete(interaction);
      if (interaction.isButton()) return await handleButton(interaction);
      if (interaction.isModalSubmit()) return; // géré localement par awaitModalSubmit
      if (interaction.isStringSelectMenu()) return; // géré par les collectors
    } catch (err) {
      console.error('[INTERACTION] Erreur non gérée :', err);
      await safeError(interaction, 'Une erreur inattendue est survenue. Réessaie dans quelques instants.');
    }
  });

  activeClient.on(Events.GuildMemberAdd, (member) => {
    security.handleMemberAdd(activeClient, member).catch((err) => console.error('[ARRIVEE]', err.message));
  });

  activeClient.on(Events.Error, (err) => console.error('[DISCORD]', err.message));
  activeClient.on(Events.Warn, (info) => console.warn('[DISCORD]', info));

  if (activeClient.prefixEnabled) {
    activeClient.on(Events.MessageCreate, (message) => {
      handlePrefixMessage(activeClient, message, (interaction) => handleCommand(interaction)).catch((err) =>
        console.error('[PREFIX] Erreur non gérée :', err)
      );
    });
  }
}

async function startBot() {
  const token = process.env.DISCORD_TOKEN;
  if (!token) {
    console.warn('[BOT] DISCORD_TOKEN manquant : le bot Discord est desactive, l’API continue de tourner.');
    return null;
  }

  const { commands } = loadCommands();
  console.log(`[BOT] ${commands.size} commandes chargées.`);

  let withPrefixes = prefixesEnabled();
  client = createBotClient(withPrefixes);
  client.commands = commands;
  attachHandlers(client);
  console.log(`[BOT] Préfixes ${withPrefixes ? `activés (${getPrefixes().join(' ')})` : 'désactivés'}.`);

  try {
    await client.login(token);
    return client;
  } catch (err) {
    // L'intent privilégié « Message Content » n'est pas activé dans le portail
    // Discord : on relance le bot sans les préfixes pour conserver les slash
    // commands et ne jamais couper le site ni l'API.
    if (withPrefixes && isDisallowedIntents(err)) {
      console.warn(
        '[BOT] Message Content Intent non autorisé : redémarrage en mode slash uniquement. Active l’intent « Message Content » dans le portail Discord puis redémarre pour a! et m!.'
      );
      try {
        client.destroy();
      } catch {
        /* déjà arrêté */
      }

      withPrefixes = false;
      client = createBotClient(false);
      client.commands = commands;
      attachHandlers(client);

      try {
        await client.login(token);
        return client;
      } catch (retryError) {
        console.error('[BOT] Connexion impossible :', retryError.message);
        console.warn('[BOT] Vérifie DISCORD_TOKEN et les intents. Le site et l’API continuent de tourner.');
        try {
          client.destroy();
        } catch {
          /* déjà arrêté */
        }
        return null;
      }
    }

    console.error('[BOT] Connexion impossible :', err.message);
    console.warn('[BOT] Vérifie DISCORD_TOKEN et les intents. Le site et l’API continuent de tourner.');
    try {
      client.destroy();
    } catch {
      /* déjà arrêté */
    }
    return null;
  }
}

async function handleCommand(interaction) {
  const command = client.commands.get(interaction.commandName);
  if (!command) return safeError(interaction, 'Commande inconnue ou désynchronisée. Un admin doit redéployer les commandes.');

  if (db.db.prepare('SELECT 1 FROM bot_bans WHERE user_id = ?').get(interaction.user.id)) {
    return safeError(interaction, 'Tu es banni de MIZAK PALACE. Contacte le support si tu penses qu’il s’agit d’une erreur.', 'Accès refusé');
  }

  const spamWait = checkSpam(interaction.user.id);
  if (spamWait > 0) return safeError(interaction, `Anti-spam : attends **${spamWait}s** avant de réutiliser une commande.`, 'Doucement !');

  const invocation = interaction.isPrefix
    ? `${interaction.prefixUsed}${interaction.invokedAs || interaction.commandName}${
        interaction.subcommandUsed ? ` ${interaction.subcommandUsed}` : ''
      }`
    : `/${interaction.commandName}`;

  const cooldown = checkCooldown(interaction.user.id, interaction.commandName, command.cooldown ?? 3);
  if (cooldown > 0) return safeError(interaction, `Patiente encore **${cooldown}s** avant de réutiliser \`${invocation}\`.`, 'Cooldown');

  const allowed = await requireLevel(interaction, command.level || 'CLIENT');
  if (!allowed) return;

  try {
    await command.execute(interaction);
  } catch (err) {
    console.error(`[COMMANDE ${invocation}]`, err);
    if (err?.isPrefixUsage) {
      return safeError(
        interaction,
        [err.message, err.usage ? `Syntaxe : \`${err.usage}\`` : null].filter(Boolean).join('\n\n'),
        'Commande incomplète'
      );
    }
    await safeError(interaction, 'Une erreur est survenue pendant l’exécution de la commande.');
    await sendLog(client, {
      action: 'bot.error',
      actorId: interaction.user.id,
      target: interaction.commandName,
      details: `Erreur : ${err.message}\n\`\`\`\n${String(err.stack || '').slice(0, 1500)}\n\`\`\``,
      severity: 'danger',
    }).catch(() => {});
  }
}

async function handleAutocomplete(interaction) {
  const command = client.commands.get(interaction.commandName);
  if (!command?.autocomplete) return interaction.respond([]).catch(() => {});
  try {
    await command.autocomplete(interaction);
  } catch (err) {
    console.error(`[AUTOCOMPLETE /${interaction.commandName}]`, err.message);
    await interaction.respond([]).catch(() => {});
  }
}

async function handleButton(interaction) {
  const id = interaction.customId;
  try {
    if (id.startsWith('gw:')) return await giveaways.handleButton(interaction);
    if (id.startsWith('ticket:')) return await tickets.handleButton(interaction);
    if (id.startsWith('panel:')) return await utility.handleButton(interaction);
    if (id.startsWith('poll:')) return await utility.handlePollButton(interaction);
    if (id.startsWith('mzkpg:') || id.startsWith('mzkconfirm:')) return; // collectors locaux
    return interaction.reply({ content: 'Cette action a expiré ou n’est plus disponible.', ephemeral: true });
  } catch (err) {
    console.error('[BOUTON]', err);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({ content: 'Une erreur est survenue sur ce bouton.', ephemeral: true }).catch(() => {});
    }
  }
}

// ---------------------------------------------------------------------------
// Arrêt propre
// ---------------------------------------------------------------------------
function shutdown(signal) {
  console.log(`\n[BOT] Arrêt demandé (${signal})...`);
  scheduler.stopScheduler();
  client.destroy();
  db.close();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('[PROCESS] Promesse rejetée non gérée :', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[PROCESS] Exception non gérée :', err);
});

module.exports = { startBot, registerCommands, getClient: () => client };
