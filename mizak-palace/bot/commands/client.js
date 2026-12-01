'use strict';

const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const db = require('../../db');
const { paginate } = require('../lib/pagination');
const {
  reply,
  ok,
  fail,
  sendLog,
  keyMask,
  chunk,
} = require('../lib/helpers');
const { baseEmbed, COLORS, discordTime, formatDuration } = require('../lib/embeds');
const { getLevel, LEVELS } = require('../lib/perms');
const tickets = require('../lib/tickets');

function isMaintenanceBlocked(interaction) {
  if (db.getSetting('maintenance', '0') === '1' && getLevel(interaction.member, interaction.user) < LEVELS.ADMIN) {
    return '🛠️ Le service est en maintenance. Réessaie plus tard.';
  }
  return null;
}

function isLockdown() {
  return db.getSetting('lockdown', '0') === '1';
}

async function addClientRole(interaction) {
  const roleId = db.getSetting('client_role');
  if (!roleId || !interaction.member) return false;
  try {
    await interaction.member.roles.add(roleId, 'Licence MIZAK PALACE active');
    return true;
  } catch {
    return false;
  }
}

const redeem = {
  data: new SlashCommandBuilder()
    .setName('redeem')
    .setDescription('Activer une clé et la lier à ton compte Discord')
    .setDMPermission(false)
    .addStringOption((o) => o.setName('cle').setDescription('Ta clé MIZAK PALACE').setRequired(true)),
  level: 'CLIENT',
  cooldown: 5,
  async execute(interaction) {
    const blocked = isMaintenanceBlocked(interaction);
    if (blocked) return fail(interaction, blocked);
    if (isLockdown()) return fail(interaction, 'Les activations sont temporairement bloquées. Contacte le support.');

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const key = interaction.options.getString('cle').trim();
    const license = db.findLicenseByKey(key);
    if (!license) return fail(interaction, 'Clé introuvable. Vérifie qu’elle est correctement copiée.');
    if (db.isUserBlacklisted(interaction.user.id)) return fail(interaction, 'Ton compte est blacklisté. Contacte le support.');
    if (license.discord_id && String(license.discord_id) !== interaction.user.id) {
      return fail(interaction, 'Cette clé est déjà liée à un autre compte Discord.');
    }
    if (license.banned) return fail(interaction, `Cette clé est bannie : ${license.ban_reason || 'sans raison'}.`);
    if (license.lock_reason) return fail(interaction, `Cette clé est verrouillée : ${license.lock_reason}.`);
    if (license.expires_at && new Date(license.expires_at).getTime() <= Date.now()) return fail(interaction, 'Cette clé est expirée.');
    if (db.isKeyBlacklisted(key)) return fail(interaction, 'Cette clé est blacklistée.');

    const result = db.activate(key, interaction.user.id);
    if (!result.ok) return fail(interaction, result.message);
    const roleGiven = await addClientRole(interaction);
    await sendLog(interaction.client, {
      action: 'client.redeem',
      actorId: interaction.user.id,
      target: key,
      details: `Clé ${key} activée (${result.product?.name || 'produit'}).`,
      severity: 'success',
    });

    const embed = baseEmbed(COLORS.success)
      .setTitle('✅ Clé activée')
      .setDescription(
        [
          `**Produit :** ${result.product?.name || '—'}`,
          `**Clé :** \`${keyMask(key)}\``,
          `**Expiration :** ${result.license.expires_at ? `${discordTime(result.license.expires_at, 'f')} (${discordTime(result.license.expires_at, 'R')})` : 'À vie'}`,
          roleGiven ? `**Rôle :** <@&${db.getSetting('client_role')}> attribué` : '',
          '',
          'Utilise `/mykey` pour retrouver tes licences et `/reset` en cas de changement de matériel.',
        ].filter(Boolean).join('\n')
      );
    return reply(interaction, { embeds: [embed] });
  },
};

const mykey = {
  data: new SlashCommandBuilder().setName('mykey').setDescription('Afficher toutes tes clés et leur statut').setDMPermission(false),
  level: 'CLIENT',
  cooldown: 3,
  async execute(interaction) {
    const licenses = db.getLicensesByDiscord(interaction.user.id);
    if (!licenses.length) return fail(interaction, 'Tu n’as aucune clé liée à ton compte. Utilise `/redeem`.');
    const pages = chunk(licenses, 6).map((slice) =>
      baseEmbed(COLORS.purple)
        .setTitle('🔑 Tes licences MIZAK PALACE')
        .setDescription(
          slice
            .map((l) => {
              const p = db.getProductById(l.product_id);
              const state = db.licenseState(l);
              const icon = state === 'active' ? '🟢' : state === 'frozen' ? '🧊' : state === 'expired' ? '🔴' : '🟡';
              return [
                `${icon} **${p?.name || 'Produit supprimé'}** — ${state}`,
                `\`${keyMask(l.key)}\` • ${l.expires_at ? discordTime(l.expires_at, 'R') : 'À vie'} • ${l.reset_count || 0} reset(s)`,
              ].join('\n');
            })
            .join('\n\n')
        )
        .setFooter({ text: `MIZAK PALACE • ${licenses.length} licence(s)` })
    );
    return paginate(interaction, pages);
  },
};

const reset = {
  data: new SlashCommandBuilder()
    .setName('reset')
    .setDescription('Réinitialiser le HWID et l’IP de ta clé')
    .setDMPermission(false)
    .addStringOption((o) => o.setName('cle').setDescription('Clé à réinitialiser').setAutocomplete(true).setRequired(true)),
  level: 'CLIENT',
  cooldown: 10,
  async execute(interaction) {
    const blocked = isMaintenanceBlocked(interaction);
    if (blocked) return fail(interaction, blocked);
    if (isLockdown()) return fail(interaction, 'Les resets sont temporairement bloqués. Contacte le support.');
    const key = interaction.options.getString('cle');
    const result = db.clientReset(key, interaction.user.id);
    if (!result.ok) return fail(interaction, result.message);
    await sendLog(interaction.client, {
      action: 'client.reset',
      actorId: interaction.user.id,
      target: key,
      details: `Reset HWID/IP (${result.license.reset_count} au total).`,
      severity: 'info',
    });
    const max = Number(db.getSetting('reset_max', 3));
    return ok(interaction, '🔄 Reset effectué', `Le HWID et l’IP de \`${keyMask(key)}\` ont été réinitialisés.`, [
      { name: 'Resets utilisés', value: `${result.license.reset_count}/${max}`, inline: true },
      { name: 'Prochain reset', value: `Dans ${db.getSetting('reset_cooldown_hours', 24)}h`, inline: true },
    ]);
  },
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused().toLowerCase();
    const licenses = db.getLicensesByDiscord(interaction.user.id);
    return interaction.respond(
      licenses
        .filter((l) => `${l.key} ${db.getProductById(l.product_id)?.name || ''}`.toLowerCase().includes(focused))
        .slice(0, 25)
        .map((l) => ({
          name: `${keyMask(l.key)} • ${db.getProductById(l.product_id)?.name || '—'} • ${db.licenseState(l)}`.slice(0, 100),
          value: l.key,
        }))
    );
  },
};

const mystatus = {
  data: new SlashCommandBuilder().setName('mystatus').setDescription('Voir le statut des produits que tu possèdes').setDMPermission(false),
  level: 'CLIENT',
  cooldown: 3,
  async execute(interaction) {
    const licenses = db.getLicensesByDiscord(interaction.user.id);
    if (!licenses.length) return fail(interaction, 'Tu ne possèdes aucune licence.');
    const seen = new Set();
    const lines = [];
    for (const license of licenses) {
      if (seen.has(license.product_id)) continue;
      seen.add(license.product_id);
      const p = db.getProductById(license.product_id);
      if (!p) continue;
      const state = db.licenseState(license);
      const icon = p.status === 'Undetected' ? '🟢' : p.status === 'Updating' ? '🟡' : '🔴';
      lines.push(`${icon} **${p.name}** — ${p.status} • v${p.version || '—'}\n> Ta licence : ${state}${license.expires_at ? ` • ${discordTime(license.expires_at, 'R')}` : ' • À vie'}`);
    }
    return reply(interaction, {
      embeds: [
        baseEmbed(COLORS.purple)
          .setTitle('🛰️ Statut de tes produits')
          .setDescription(lines.join('\n\n') || 'Aucun produit.')
          .setFooter({ text: 'MIZAK PALACE • Statut mis à jour par l’équipe' }),
      ],
    });
  },
};

const verify = {
  data: new SlashCommandBuilder().setName('verify').setDescription('Vérifier ta licence et obtenir le rôle client').setDMPermission(false),
  level: 'CLIENT',
  cooldown: 10,
  async execute(interaction) {
    const licenses = db.getLicensesByDiscord(interaction.user.id);
    const valid = licenses.filter((l) => ['active', 'frozen'].includes(db.licenseState(l)));
    if (!valid.length) return fail(interaction, 'Aucune licence active trouvée. Utilise `/redeem` avec une clé valide.');
    const roleId = db.getSetting('client_role');
    if (!roleId) return fail(interaction, 'Le rôle client n’est pas configuré. Contacte un administrateur.');
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      await interaction.member.roles.add(roleId, 'Vérification de licence MIZAK PALACE');
    } catch {
      return fail(interaction, 'Impossible de te donner le rôle. Vérifie la hiérarchie des rôles du bot.');
    }
    await sendLog(interaction.client, {
      action: 'client.verify',
      actorId: interaction.user.id,
      details: `${valid.length} licence(s) active(s), rôle client attribué.`,
      severity: 'success',
    });
    return ok(interaction, '✅ Vérification réussie', `Tu as **${valid.length}** licence(s) active(s). Le rôle <@&${roleId}> t’a été attribué.`);
  },
};

const support = {
  data: new SlashCommandBuilder()
    .setName('support')
    .setDescription('Ouvrir rapidement un ticket de support')
    .setDMPermission(false)
    .addStringOption((o) => o.setName('sujet').setDescription('Sujet de ta demande').setRequired(false).setMaxLength(200)),
  level: 'CLIENT',
  cooldown: 30,
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const result = await tickets.openTicket(interaction, 'Support');
    if (!result.ok) return fail(interaction, result.message);
    const subject = interaction.options.getString('sujet');
    if (subject) {
      await result.channel.send({ content: `**Sujet :** ${subject}` }).catch(() => {});
    }
    return ok(interaction, '🎫 Ticket ouvert', `Ton ticket est disponible ici : <#${result.channel.id}>`);
  },
};

module.exports = [redeem, mykey, reset, mystatus, verify, support];
