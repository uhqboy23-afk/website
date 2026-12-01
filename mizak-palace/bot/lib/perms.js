'use strict';

const { PermissionFlagsBits, MessageFlags } = require('discord.js');
const db = require('../../db');
const { errorEmbed } = require('./embeds');

const LEVELS = {
  CLIENT: 0,
  SUPPORT: 1,
  RESELLER: 2,
  ADMIN: 3,
  OWNER: 4,
};

const LEVEL_NAMES = {
  0: 'CLIENT',
  1: 'SUPPORT',
  2: 'RESELLER',
  3: 'ADMIN',
  4: 'OWNER',
};

function ownerIds() {
  return String(process.env.OWNER_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
}

function hasRoleId(member, roleId) {
  if (!member || !roleId) return false;
  return member.roles?.cache?.has(String(roleId)) || false;
}

/**
 * Calcule le niveau le plus élevé du membre.
 * OWNER > ADMIN > RESELLER > SUPPORT > CLIENT.
 */
function getLevel(member, user = null) {
  if (!member) return LEVELS.CLIENT;
  const uid = String(user?.id || member.id);
  if (ownerIds().includes(uid)) return LEVELS.OWNER;
  if (member.guild?.ownerId === uid) return LEVELS.OWNER;
  if (hasRoleId(member, db.getSetting('owner_role'))) return LEVELS.OWNER;
  // La permission Administrator donne toujours au moins ADMIN, même si le
  // membre possède aussi un rôle inférieur (reseller/support).
  if (
    hasRoleId(member, db.getSetting('admin_role')) ||
    member.permissions?.has?.(PermissionFlagsBits.Administrator)
  ) {
    return LEVELS.ADMIN;
  }
  if (hasRoleId(member, db.getSetting('reseller_role'))) return LEVELS.RESELLER;
  if (hasRoleId(member, db.getSetting('support_role'))) return LEVELS.SUPPORT;
  if (hasRoleId(member, db.getSetting('client_role'))) return LEVELS.CLIENT;
  return LEVELS.CLIENT;
}

function levelName(level) {
  return LEVEL_NAMES[level] || 'CLIENT';
}

/**
 * Vérifie le niveau minimum. Répond en ephemeral et renvoie false si refusé.
 */
async function requireLevel(interaction, minimum, { silent = false } = {}) {
  const member = interaction.member;
  const level = getLevel(member, interaction.user);
  const min = typeof minimum === 'string' ? LEVELS[minimum] : minimum;
  if (level >= min) return true;
  if (!silent) {
    const embed = errorEmbed(
      `Cette commande nécessite le niveau **${levelName(min)}**.\nTon niveau actuel : **${levelName(level)}**.`,
      'Accès refusé'
    );
    if (interaction.deferred) await interaction.editReply({ embeds: [embed] }).catch(() => {});
    else if (interaction.replied) {
      await interaction.followUp({ embeds: [embed], flags: MessageFlags.Ephemeral }).catch(() => {});
    } else {
      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral }).catch(() => {});
    }
  }
  return false;
}

function isOwner(interaction) {
  return getLevel(interaction.member, interaction.user) >= LEVELS.OWNER;
}

function isAdmin(interaction) {
  return getLevel(interaction.member, interaction.user) >= LEVELS.ADMIN;
}

function isSupport(interaction) {
  return getLevel(interaction.member, interaction.user) >= LEVELS.SUPPORT;
}

module.exports = {
  LEVELS,
  LEVEL_NAMES,
  ownerIds,
  getLevel,
  levelName,
  requireLevel,
  isOwner,
  isAdmin,
  isSupport,
};
