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

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  partials: [Partials.Channel, Partials.GuildMember],
});

client.commands = new Collection();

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

async function registerCommands() {
  const commandData = client.commands.size
    ? [...client.commands.values()].map((command) => command.data.toJSON())
    : loadCommands().commandData;
  const guildId = process.env.GUILD_ID;
  try {
    if (guildId) {
      await client.application.commands.set(commandData, guildId);
      console.log(`[COMMANDES] ${commandData.length} commandes enregistrées sur le serveur ${guildId}.`);
    } else {
      for (const guild of client.guilds.cache.values()) {
        await client.application.commands.set(commandData, guild.id);
        console.log(`[COMMANDES] ${commandData.length} commandes enregistrées sur ${guild.name}.`);
      }
    }
    // Nettoyage des anciennes commandes globales pour éviter les doublons.
    await client.application.commands.set([]).catch(() => {});
  } catch (err) {
    console.error('[COMMANDES] Enregistrement impossible :', err.message);
  }
}

function startBot() {
  const token = process.env.DISCORD_TOKEN;
  if (!token) {
    console.warn('[BOT] DISCORD_TOKEN manquant : le bot Discord est desactive, l’API continue de tourner.');
    return null;
  }

  const { commands } = loadCommands();
  client.commands = commands;
  console.log(`[BOT] ${commands.size} commandes chargées.`);

  client.once(Events.ClientReady, async (readyClient) => {
    console.log('================================================');
    console.log(`  MIZAK PALACE connecté : ${readyClient.user.tag}`);
    console.log(`  Serveurs : ${readyClient.guilds.cache.size}`);
    console.log(`  Commandes : ${commands.size}`);
    console.log('================================================');
    readyClient.user.setPresence({
      activities: [{ name: 'MIZAK PALACE • /help', type: 3 }],
      status: 'online',
    });
    await registerCommands();
    scheduler.startScheduler(readyClient);
    security.updateStatusEmbed(readyClient).catch(() => {});
  });

  client.on(Events.InteractionCreate, async (interaction) => {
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

  client.on(Events.GuildMemberAdd, (member) => {
    security.handleMemberAdd(client, member).catch((err) => console.error('[ARRIVEE]', err.message));
  });

  client.on(Events.Error, (err) => console.error('[DISCORD]', err.message));
  client.on(Events.Warn, (info) => console.warn('[DISCORD]', info));

  client.login(token).catch((err) => {
    console.error('[BOT] Connexion impossible :', err.message);
    process.exit(1);
  });

  return client;
}

async function handleCommand(interaction) {
  const command = client.commands.get(interaction.commandName);
  if (!command) return safeError(interaction, 'Commande inconnue ou désynchronisée. Un admin doit redéployer les commandes.');

  if (db.db.prepare('SELECT 1 FROM bot_bans WHERE user_id = ?').get(interaction.user.id)) {
    return safeError(interaction, 'Tu es banni de MIZAK PALACE. Contacte le support si tu penses qu’il s’agit d’une erreur.', 'Accès refusé');
  }

  const spamWait = checkSpam(interaction.user.id);
  if (spamWait > 0) return safeError(interaction, `Anti-spam : attends **${spamWait}s** avant de réutiliser une commande.`, 'Doucement !');

  const cooldown = checkCooldown(interaction.user.id, interaction.commandName, command.cooldown ?? 3);
  if (cooldown > 0) return safeError(interaction, `Patiente encore **${cooldown}s** avant de réutiliser \`/${interaction.commandName}\`.`, 'Cooldown');

  const allowed = await requireLevel(interaction, command.level || 'CLIENT');
  if (!allowed) return;

  try {
    await command.execute(interaction);
  } catch (err) {
    console.error(`[COMMANDE /${interaction.commandName}]`, err);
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

module.exports = { client, startBot, registerCommands };
