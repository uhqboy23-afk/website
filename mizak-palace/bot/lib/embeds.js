'use strict';

const { EmbedBuilder } = require('discord.js');

const COLORS = {
  purple: 0x8b5cf6,
  dark: 0x0b0712,
  success: 0x22c55e,
  warning: 0xf59e0b,
  danger: 0xef4444,
  info: 0x38bdf8,
  muted: 0x64748b,
  gold: 0xfbbf24,
};

const SEVERITY_COLORS = {
  info: COLORS.info,
  success: COLORS.success,
  warning: COLORS.warning,
  danger: COLORS.danger,
  critical: COLORS.danger,
  purple: COLORS.purple,
};

function baseEmbed(color = COLORS.purple) {
  return new EmbedBuilder()
    .setColor(color)
    .setFooter({ text: 'MIZAK PALACE' })
    .setTimestamp(new Date());
}

function successEmbed(title, description, fields = []) {
  const embed = baseEmbed(COLORS.success).setTitle(`✅ ${title}`);
  if (description) embed.setDescription(description);
  if (fields.length) embed.addFields(fields);
  return embed;
}

function errorEmbed(description, title = 'Erreur') {
  return baseEmbed(COLORS.danger).setTitle(`❌ ${title}`).setDescription(String(description).slice(0, 4000));
}

function warningEmbed(title, description, fields = []) {
  const embed = baseEmbed(COLORS.warning).setTitle(`⚠️ ${title}`);
  if (description) embed.setDescription(description);
  if (fields.length) embed.addFields(fields);
  return embed;
}

function infoEmbed(title, description, fields = []) {
  const embed = baseEmbed(COLORS.purple).setTitle(`ℹ️ ${title}`);
  if (description) embed.setDescription(description);
  if (fields.length) embed.addFields(fields);
  return embed;
}

function logEmbed({ action, actorId, target, details, severity = 'info' }) {
  const embed = baseEmbed(SEVERITY_COLORS[severity] || COLORS.info)
    .setTitle(`📋 ${action}`)
    .addFields(
      { name: 'Acteur', value: actorId ? `<@${actorId}> (\`${actorId}\`)` : 'Système', inline: true },
      { name: 'Cible', value: target ? String(target).slice(0, 1024) : '—', inline: true },
      { name: 'Gravité', value: String(severity).toUpperCase(), inline: true }
    );
  if (details) embed.setDescription(String(details).slice(0, 4000));
  return embed;
}

function statusEmbed(products) {
  const groups = { Undetected: [], Updating: [], Down: [], Maintenance: [] };
  for (const p of products) {
    const key = groups[p.status] ? p.status : 'Undetected';
    groups[key].push(p);
  }
  const lines = [];
  const icons = { Undetected: '🟢', Updating: '🟡', Down: '🔴', Maintenance: '🔧' };
  for (const [status, list] of Object.entries(groups)) {
    if (!list.length) continue;
    lines.push(`**${icons[status]} ${status}**`);
    for (const p of list) lines.push(`• **${p.name}** — v${p.version || '—'}${p.visibility ? '' : ' *(masqué)*'}`);
    lines.push('');
  }
  return baseEmbed(COLORS.purple)
    .setTitle('🛰️ Statut des produits — MIZAK PALACE')
    .setDescription(lines.join('\n').slice(0, 4000) || 'Aucun produit configuré.')
    .setFooter({ text: 'MIZAK PALACE • Mis à jour automatiquement' });
}

function stockEmbed(products) {
  const embed = baseEmbed(COLORS.purple).setTitle('📦 Stock MIZAK PALACE');
  const lines = products.map((p) => {
    const count = p.stock ?? 0;
    const icon = count === 0 ? '🔴' : count <= 5 ? '🟡' : '🟢';
    return `${icon} **${p.name}** — \`${count}\` clé(s) • ${p.status}`;
  });
  embed.setDescription(lines.join('\n') || 'Aucun produit.');
  return embed;
}

function formatDuration(ms) {
  if (ms == null || Number.isNaN(ms)) return '—';
  if (ms <= 0) return 'expiré';
  const units = [
    ['j', 86400000],
    ['h', 3600000],
    ['m', 60000],
    ['s', 1000],
  ];
  for (const [suffix, value] of units) {
    if (ms >= value) {
      const n = Math.floor(ms / value);
      return `${n}${suffix}`;
    }
  }
  return '0s';
}

function discordTime(isoOrMs, style = 'R') {
  if (!isoOrMs) return '—';
  const ms = typeof isoOrMs === 'number' ? isoOrMs : new Date(isoOrMs).getTime();
  if (Number.isNaN(ms)) return '—';
  return `<t:${Math.floor(ms / 1000)}:${style}>`;
}

function progressBar(current, total, size = 12) {
  const ratio = total > 0 ? Math.min(1, current / total) : 0;
  const filled = Math.round(ratio * size);
  return `${'█'.repeat(filled)}${'░'.repeat(Math.max(0, size - filled))} ${Math.round(ratio * 100)}%`;
}

function truncate(text, max = 1024) {
  const str = String(text ?? '');
  return str.length > max ? `${str.slice(0, max - 1)}…` : str;
}

module.exports = {
  COLORS,
  SEVERITY_COLORS,
  baseEmbed,
  successEmbed,
  errorEmbed,
  warningEmbed,
  infoEmbed,
  logEmbed,
  statusEmbed,
  stockEmbed,
  formatDuration,
  discordTime,
  progressBar,
  truncate,
};
