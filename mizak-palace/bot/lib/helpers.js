'use strict';

const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');
const db = require('../../db');
const {
  baseEmbed,
  successEmbed,
  errorEmbed,
  warningEmbed,
  infoEmbed,
  logEmbed,
  COLORS,
} = require('./embeds');

// ---------------------------------------------------------------------------
// Réponses
// ---------------------------------------------------------------------------
async function reply(interaction, payload, { ephemeral = true } = {}) {
  const data = typeof payload === 'string' ? { embeds: [infoEmbed('Information', payload)] } : { ...payload };
  if (data.flags == null && ephemeral) data.flags = MessageFlags.Ephemeral;
  if (interaction.deferred) {
    const { flags, ...rest } = data;
    return interaction.editReply(rest);
  }
  if (interaction.replied) return interaction.followUp(data);
  return interaction.reply(data);
}

async function ok(interaction, title, description, fields = [], opts = {}) {
  return reply(interaction, { embeds: [successEmbed(title, description, fields)] }, opts);
}

async function fail(interaction, description, title = 'Erreur') {
  return reply(interaction, { embeds: [errorEmbed(description, title)] }, { ephemeral: true });
}

async function warn(interaction, title, description, fields = []) {
  return reply(interaction, { embeds: [warningEmbed(title, description, fields)] }, { ephemeral: true });
}

async function info(interaction, title, description, fields = [], opts = {}) {
  return reply(interaction, { embeds: [infoEmbed(title, description, fields)] }, opts);
}

// ---------------------------------------------------------------------------
// Confirmation (boutons)
// ---------------------------------------------------------------------------
/**
 * Demande une confirmation. À appeler AVANT deferReply.
 * @returns {Promise<boolean>}
 */
async function confirm(interaction, { title = 'Confirmation', description = 'Confirmer cette action ?', confirmLabel = 'Confirmer', cancelLabel = 'Annuler', danger = true, time = 60_000 } = {}) {
  const id = `mzkconfirm:${interaction.id}`;
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`${id}:yes`)
      .setLabel(confirmLabel)
      .setEmoji(danger ? '🗑️' : '✅')
      .setStyle(danger ? ButtonStyle.Danger : ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`${id}:no`)
      .setLabel(cancelLabel)
      .setStyle(ButtonStyle.Secondary)
  );

  const embed = (danger ? warningEmbed(title, description) : infoEmbed(title, description));
  let message;
  if (interaction.deferred) {
    message = await interaction.editReply({ embeds: [embed], components: [row], fetchReply: true });
  } else if (interaction.replied) {
    message = await interaction.followUp({ embeds: [embed], components: [row], flags: MessageFlags.Ephemeral, fetchReply: true });
  } else {
    message = await interaction.reply({ embeds: [embed], components: [row], flags: MessageFlags.Ephemeral, fetchReply: true });
  }

  try {
    const button = await message.awaitMessageComponent({
      filter: (i) => i.user.id === interaction.user.id && i.customId.startsWith(id),
      time,
    });
    const accepted = button.customId.endsWith(':yes');
    await button.update({
      embeds: [
        accepted
          ? warningEmbed(title, '✅ Action confirmée, traitement en cours…')
          : infoEmbed(title, '❌ Action annulée.'),
      ],
      components: [],
    });
    return accepted;
  } catch {
    await interaction.editReply({ components: [] }).catch(() => {});
    return false;
  }
}

// ---------------------------------------------------------------------------
// Durées
// ---------------------------------------------------------------------------
const UNIT_MS = {
  s: 1000,
  sec: 1000,
  seconde: 1000,
  secondes: 1000,
  m: 60_000,
  min: 60_000,
  minute: 60_000,
  minutes: 60_000,
  h: 3_600_000,
  heure: 3_600_000,
  heures: 3_600_000,
  d: 86_400_000,
  j: 86_400_000,
  jour: 86_400_000,
  jours: 86_400_000,
  w: 604_800_000,
  semaine: 604_800_000,
  semaines: 604_800_000,
  mo: 2_592_000_000,
  mois: 2_592_000_000,
  y: 31_536_000_000,
  an: 31_536_000_000,
  ans: 31_536_000_000,
};

function parseDuration(input) {
  if (input == null || input === '') return null;
  const str = String(input).trim().toLowerCase();
  if (['0', 'vie', 'lifetime', 'permanent', 'perm'].includes(str)) return 0;
  const re = /(\d+(?:[.,]\d+)?)\s*(secondes?|sec|semaines?|sem|minutes?|min|heures?|heure|jours?|jour|mois|ans?|an|mo|h|d|j|w|m|s|y)/g;
  let total = 0;
  let matched = false;
  let match;
  while ((match = re.exec(str)) !== null) {
    matched = true;
    const n = Number(match[1].replace(',', '.'));
    const unit = match[2];
    total += n * (UNIT_MS[unit] || 0);
  }
  if (matched) return total;
  const n = Number(str.replace(',', '.'));
  if (Number.isFinite(n)) return n * 86_400_000;
  return null;
}

function parseDurationDays(input, defaultDays = 30) {
  const ms = parseDuration(input);
  if (ms == null) return defaultDays;
  return ms === 0 ? 0 : ms / 86_400_000;
}

function formatDuration(ms) {
  if (ms == null || Number.isNaN(ms)) return '—';
  if (ms <= 0) return 'expiré';
  const units = [
    ['j', 86_400_000],
    ['h', 3_600_000],
    ['m', 60_000],
    ['s', 1000],
  ];
  for (const [suffix, value] of units) {
    if (ms >= value) return `${Math.floor(ms / value)}${suffix}`;
  }
  return '0s';
}

// ---------------------------------------------------------------------------
// Autocomplete
// ---------------------------------------------------------------------------
async function autocompleteProducts(interaction, { visibleOnly = false } = {}) {
  const focused = interaction.options.getFocused().toLowerCase();
  const products = db.listProducts({ onlyVisible: visibleOnly });
  const choices = products
    .filter((p) => `${p.name} ${p.slug} ${p.game}`.toLowerCase().includes(focused))
    .slice(0, 25)
    .map((p) => ({
      name: `${p.name} • ${p.status} • ${db.stockCount(p.id)} en stock`.slice(0, 100),
      value: String(p.id),
    }));
  return interaction.respond(choices);
}

async function autocompleteLicenses(interaction) {
  const focused = interaction.options.getFocused().toLowerCase();
  const { rows } = db.listLicenses({ limit: 500 });
  const choices = rows
    .filter((l) => `${l.key} ${l.note || ''} ${l.hwid || ''} ${l.discord_id || ''}`.toLowerCase().includes(focused))
    .slice(0, 25)
    .map((l) => {
      const product = db.getProductById(l.product_id);
      const state = db.licenseState(l);
      return {
        name: `${l.key} • ${product?.name || 'Produit supprimé'} • ${state}`.slice(0, 100),
        value: l.key,
      };
    });
  return interaction.respond(choices);
}

async function autocompleteGiveaways(interaction) {
  const focused = interaction.options.getFocused().toLowerCase();
  const rows = db.db
    .prepare("SELECT * FROM giveaways WHERE status != 'cancelled' ORDER BY id DESC LIMIT 100")
    .all();
  const choices = rows
    .filter((g) => `#${g.id} ${g.prize_value || ''} ${g.title || ''} ${g.status}`.toLowerCase().includes(focused))
    .slice(0, 25)
    .map((g) => ({
      name: `#${g.id} • ${g.prize_value || 'Giveaway'} • ${g.status}`.slice(0, 100),
      value: String(g.id),
    }));
  return interaction.respond(choices);
}

async function autocompleteBlacklistedUsers(interaction) {
  const focused = interaction.options.getFocused().toLowerCase();
  const rows = db.db.prepare('SELECT * FROM bl_users ORDER BY ts DESC LIMIT 200').all();
  const choices = rows
    .filter((r) => `${r.user_id} ${r.reason || ''}`.toLowerCase().includes(focused))
    .slice(0, 25)
    .map((r) => {
      const user = interaction.client.users.cache.get(r.user_id);
      return {
        name: `${user ? `${user.username} • ` : ''}${r.user_id} • ${r.reason || 'sans raison'}`.slice(0, 100),
        value: r.user_id,
      };
    });
  return interaction.respond(choices);
}

// ---------------------------------------------------------------------------
// Résolution d'entités
// ---------------------------------------------------------------------------
function resolveProduct(input) {
  return db.getProduct(input);
}

function resolveLicense(input) {
  if (input == null) return null;
  const byKey = db.findLicenseByKey(input);
  if (byKey) return byKey;
  if (/^\d+$/.test(String(input))) return db.findLicense(Number(input));
  return null;
}

async function resolveUser(interaction, name = 'utilisateur') {
  const user = interaction.options.getUser(name, false);
  if (user) return user;
  const raw = interaction.options.getString(name, false);
  if (raw && /^\d{15,22}$/.test(raw.trim())) {
    return interaction.client.users.fetch(raw.trim()).catch(() => null);
  }
  return null;
}

async function resolveMember(interaction, userId) {
  if (!interaction.guild) return null;
  return interaction.guild.members.fetch(userId).catch(() => null);
}

function getProductFromOption(interaction, name = 'produit') {
  const raw = interaction.options.getString(name, false);
  return raw ? db.getProduct(raw) : null;
}

function getLicenseFromOption(interaction, name = 'cle') {
  const raw = interaction.options.getString(name, false);
  return raw ? resolveLicense(raw) : null;
}

// ---------------------------------------------------------------------------
// Logs
// ---------------------------------------------------------------------------
async function sendLog(client, { action, actorId = null, target = null, details = '', severity = 'info' }) {
  db.log(action, actorId, details, severity, target);
  const channelId = db.getSetting('log_channel');
  if (!channelId || !client?.isReady?.()) return;
  try {
    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (channel?.isTextBased?.()) {
      await channel.send({ embeds: [logEmbed({ action, actorId, target, details, severity })] });
    }
  } catch (err) {
    console.error('[LOG] Envoi salon impossible :', err.message);
  }
}

// ---------------------------------------------------------------------------
// Divers
// ---------------------------------------------------------------------------
function keyMask(key) {
  if (!key) return '—';
  const str = String(key);
  if (str.length <= 10) return `${str.slice(0, 3)}••••`;
  return `${str.slice(0, 14)}••••${str.slice(-4)}`;
}

async function safeDM(user, payload) {
  try {
    return await user.send(payload);
  } catch {
    return null;
  }
}

function chunk(array, size) {
  const out = [];
  for (let i = 0; i < array.length; i += size) out.push(array.slice(i, i + size));
  return out;
}

function formatMoney(value) {
  return `${Number(value || 0).toFixed(2).replace('.', ',')} €`;
}

function parseMultipliers(input) {
  if (!input) return [];
  return String(input)
    .split(/[,;]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [roleId, multiplier] = part.split(/[:x*]/).map((s) => s.trim());
      return { roleId, multiplier: Math.max(1, Math.min(10, Number(multiplier) || 1)) };
    })
    .filter((m) => /^\d{15,22}$/.test(m.roleId));
}

function parseIdList(input) {
  if (!input) return [];
  return String(input)
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => /^\d{15,22}$/.test(s));
}

function canManageGuild(interaction) {
  return !!interaction.guild;
}

module.exports = {
  reply,
  ok,
  fail,
  warn,
  info,
  confirm,
  parseDuration,
  parseDurationDays,
  formatDuration,
  autocompleteProducts,
  autocompleteLicenses,
  autocompleteGiveaways,
  autocompleteBlacklistedUsers,
  resolveProduct,
  resolveLicense,
  resolveUser,
  resolveMember,
  getProductFromOption,
  getLicenseFromOption,
  sendLog,
  keyMask,
  safeDM,
  chunk,
  formatMoney,
  parseMultipliers,
  parseIdList,
  canManageGuild,
  baseEmbed,
  successEmbed,
  errorEmbed,
  warningEmbed,
  infoEmbed,
  COLORS,
};
