'use strict';

const { SlashCommandBuilder } = require('discord.js');
const db = require('../../db');
const { paginate } = require('../lib/pagination');
const {
  ok,
  fail,
  confirm,
  autocompleteLicenses,
  resolveLicense,
  sendLog,
  chunk,
  keyMask,
} = require('../lib/helpers');
const { baseEmbed, COLORS, discordTime, truncate } = require('../lib/embeds');
const { requireLevel } = require('../lib/perms');

const ADMIN_SUBS = new Set(['warn', 'clearwarns', 'ban', 'unban', 'link', 'unlink']);

function addUser(sc, required = true) {
  return sc.addUserOption((o) => o.setName('utilisateur').setDescription('Utilisateur Discord').setRequired(required));
}
function addKey(sc, required = true) {
  return sc.addStringOption((o) => o.setName('cle').setDescription('Clé de licence').setAutocomplete(true).setRequired(required));
}

const data = new SlashCommandBuilder()
  .setName('user')
  .setDescription('Gestion des utilisateurs et de leurs licences')
  .setDMPermission(false)
  .addSubcommand((sc) => addUser(sc).setName('info').setDescription('Profil complet d’un utilisateur'))
  .addSubcommand((sc) => addUser(sc).setName('keys').setDescription('Lister les clés d’un utilisateur'))
  .addSubcommand((sc) =>
    sc
      .setName('whois')
      .setDescription('Retrouver un utilisateur depuis une clé, un HWID ou une IP')
      .addStringOption((o) => o.setName('recherche').setDescription('Clé, HWID, IP ou ID Discord').setRequired(true))
  )
  .addSubcommand((sc) =>
    addUser(sc)
      .setName('warn')
      .setDescription('Avertir un utilisateur')
      .addStringOption((o) => o.setName('raison').setDescription('Raison').setRequired(true))
  )
  .addSubcommand((sc) => addUser(sc).setName('warns').setDescription('Lister les avertissements d’un utilisateur'))
  .addSubcommand((sc) => addUser(sc).setName('clearwarns').setDescription('Effacer les avertissements d’un utilisateur'))
  .addSubcommand((sc) =>
    addUser(sc)
      .setName('ban')
      .setDescription('Bannir un utilisateur du bot et blacklister ses clés')
      .addStringOption((o) => o.setName('raison').setDescription('Raison').setRequired(true))
  )
  .addSubcommand((sc) => addUser(sc).setName('unban').setDescription('Débannir un utilisateur du bot'))
  .addSubcommand((sc) => addKey(sc).addUserOption((o) => o.setName('utilisateur').setDescription('Propriétaire').setRequired(true)).setName('link').setDescription('Lier une clé à un utilisateur'))
  .addSubcommand((sc) => addKey(sc).setName('unlink').setDescription('Délier une clé de son utilisateur'));

const handlers = {
  async info(interaction) {
    const user = interaction.options.getUser('utilisateur');
    const licenses = db.getLicensesByDiscord(user.id);
    const active = licenses.filter((l) => ['active', 'frozen'].includes(db.licenseState(l))).length;
    const warns = db.getWarnings(user.id);
    const blacklisted = db.isUserBlacklisted(user.id);
    const botBanned = !!db.db.prepare('SELECT 1 FROM bot_bans WHERE user_id = ?').get(user.id);
    const reseller = db.getReseller(user.id);
    const products = [...new Set(licenses.map((l) => db.getProductById(l.product_id)?.name).filter(Boolean))];
    const embed = baseEmbed(blacklisted || botBanned ? COLORS.danger : COLORS.purple)
      .setTitle(`👤 Profil — ${user.tag}`)
      .setThumbnail(user.displayAvatarURL({ size: 128 }))
      .addFields(
        { name: 'ID', value: `\`${user.id}\``, inline: true },
        { name: 'Compte créé', value: discordTime(user.createdAt, 'f'), inline: true },
        { name: 'Clés', value: String(licenses.length), inline: true },
        { name: 'Actives', value: String(active), inline: true },
        { name: 'Warns', value: String(warns.length), inline: true },
        { name: 'Blacklist', value: blacklisted ? '❌ Oui' : '✅ Non', inline: true },
        { name: 'Ban bot', value: botBanned ? '❌ Oui' : '✅ Non', inline: true },
        { name: 'Revendeur', value: reseller ? `✅ ${reseller.credits} crédit(s)` : '—', inline: true },
        { name: 'Produits', value: products.length ? truncate(products.join(', '), 1000) : 'Aucun', inline: false }
      );
    return interaction.reply({ embeds: [embed], flags: 64 });
  },

  async keys(interaction) {
    const user = interaction.options.getUser('utilisateur');
    const licenses = db.getLicensesByDiscord(user.id);
    if (!licenses.length) return fail(interaction, 'Cet utilisateur n’a aucune clé.');
    const pages = chunk(licenses, 8).map((slice) =>
      baseEmbed(COLORS.purple)
        .setTitle(`🔑 Clés de ${user.tag}`)
        .setDescription(
          slice
            .map((l) => {
              const p = db.getProductById(l.product_id);
              return `\`${keyMask(l.key)}\` • **${p?.name || '—'}** • ${db.licenseState(l)}${l.expires_at ? ` • ${discordTime(l.expires_at, 'R')}` : ''}`;
            })
            .join('\n')
        )
        .setFooter({ text: `MIZAK PALACE • ${licenses.length} clé(s)` })
    );
    return paginate(interaction, pages);
  },

  async whois(interaction) {
    const query = interaction.options.getString('recherche').trim();
    const { rows } = db.listLicenses({ search: query, limit: 1000 });
    if (!rows.length) return fail(interaction, 'Aucune licence trouvée pour cette recherche.');
    const byUser = new Map();
    for (const license of rows) {
      const key = license.discord_id || 'non-lié';
      if (!byUser.has(key)) byUser.set(key, []);
      byUser.get(key).push(license);
    }
    const pages = [...byUser.entries()].map(([userId, licenses]) =>
      baseEmbed(COLORS.purple)
        .setTitle('🕵️ WhoIs')
        .setDescription(
          [
            `**Recherche :** \`${truncate(query, 100)}\``,
            `**Utilisateur :** ${userId === 'non-lié' ? 'Non lié' : `<@${userId}> (\`${userId}\`)`}`,
            '',
            ...licenses.slice(0, 10).map((l) => {
              const p = db.getProductById(l.product_id);
              return `• \`${keyMask(l.key)}\` — **${p?.name || '—'}** — ${db.licenseState(l)}`;
            }),
          ].join('\n')
        )
    );
    return paginate(interaction, pages);
  },

  async warn(interaction) {
    const user = interaction.options.getUser('utilisateur');
    const reason = interaction.options.getString('raison');
    const warning = db.addWarning(user.id, interaction.user.id, reason);
    const count = db.countWarnings(user.id);
    const threshold = Math.max(1, Number(db.getSetting('warn_autobl', 3)) || 3);
    let auto = false;
    if (count >= threshold && !db.isUserBlacklisted(user.id)) {
      db.addBlUser(user.id, `Auto-sanction : ${count} avertissements`, interaction.client.user.id);
      auto = true;
    }
    await sendLog(interaction.client, {
      action: 'user.warn',
      actorId: interaction.user.id,
      target: user.id,
      details: `Avertissement #${warning.id} : ${reason}${auto ? ' — BLACKLIST AUTOMATIQUE' : ''}`,
      severity: auto ? 'danger' : 'warning',
    });
    await user.send({
      embeds: [
        baseEmbed(auto ? COLORS.danger : COLORS.warning)
          .setTitle('⚠️ Avertissement MIZAK PALACE')
          .setDescription(`Tu as reçu un avertissement.\n**Raison :** ${reason}\n**Total :** ${count}/${threshold}`),
      ],
    }).catch(() => {});
    return ok(interaction, 'Avertissement ajouté', `<@${user.id}> a reçu un avertissement.`, [
      { name: 'Raison', value: truncate(reason, 1000), inline: false },
      { name: 'Total', value: `${count}/${threshold}`, inline: true },
      { name: 'Blacklist auto', value: auto ? 'Oui' : 'Non', inline: true },
    ]);
  },

  async warns(interaction) {
    const user = interaction.options.getUser('utilisateur');
    const warns = db.getWarnings(user.id);
    if (!warns.length) return fail(interaction, 'Aucun avertissement.');
    const pages = chunk(warns, 10).map((slice) =>
      baseEmbed(COLORS.warning)
        .setTitle(`⚠️ Avertissements de ${user.tag}`)
        .setDescription(
          slice
            .map((w) => `**#${w.id}** • <@${w.mod_id}> • ${truncate(w.reason, 200)} • ${discordTime(w.ts, 'R')}`)
            .join('\n')
        )
    );
    return paginate(interaction, pages);
  },

  async clearwarns(interaction) {
    const user = interaction.options.getUser('utilisateur');
    const count = db.countWarnings(user.id);
    const accepted = await confirm(interaction, {
      title: 'Effacer les avertissements',
      description: `Supprimer les **${count}** avertissement(s) de <@${user.id}> ?`,
      confirmLabel: 'Effacer',
      danger: false,
    });
    if (!accepted) return;
    db.clearWarnings(user.id);
    await sendLog(interaction.client, { action: 'user.clearwarns', actorId: interaction.user.id, target: user.id, details: `${count} avertissement(s) effacé(s).`, severity: 'info' });
    return interaction.editReply({ embeds: [baseEmbed(COLORS.success).setTitle('✅ Avertissements effacés').setDescription(`**${count}** avertissement(s) supprimé(s).`)] });
  },

  async ban(interaction) {
    const user = interaction.options.getUser('utilisateur');
    const reason = interaction.options.getString('raison');
    const accepted = await confirm(interaction, {
      title: 'Bannir l’utilisateur',
      description: `Bannir <@${user.id}> du bot, le blacklister et bannir toutes ses clés ?`,
      confirmLabel: 'Bannir',
    });
    if (!accepted) return;
    db.banUser(user.id, reason, interaction.user.id);
    await sendLog(interaction.client, { action: 'user.ban', actorId: interaction.user.id, target: user.id, details: reason, severity: 'danger' });
    await user.send({
      embeds: [baseEmbed(COLORS.danger).setTitle('⛔ Accès MIZAK PALACE révoqué').setDescription(`Tu as été banni.\n**Raison :** ${reason}`)],
    }).catch(() => {});
    return interaction.editReply({ embeds: [baseEmbed(COLORS.danger).setTitle('⛔ Utilisateur banni').setDescription(`<@${user.id}> est banni et blacklisté. Toutes ses clés ont été bannies.`)] });
  },

  async unban(interaction) {
    const user = interaction.options.getUser('utilisateur');
    db.unbanUser(user.id);
    const unbanKeys = db.db
      .prepare("UPDATE licenses SET banned = 0, ban_reason = NULL WHERE discord_id = ? AND (ban_reason LIKE 'Ban bot%' OR ban_reason IS NULL)")
      .run(user.id).changes;
    await sendLog(interaction.client, { action: 'user.unban', actorId: interaction.user.id, target: user.id, details: `Débanni. ${unbanKeys} clé(s) réactivée(s).`, severity: 'success' });
    return ok(interaction, 'Utilisateur débanni', `<@${user.id}> n’est plus banni ni blacklisté.`, [
      { name: 'Clés réactivées', value: String(unbanKeys), inline: true },
    ]);
  },

  async link(interaction) {
    const license = resolveLicense(interaction.options.getString('cle'));
    if (!license) return fail(interaction, 'Clé introuvable.');
    const user = interaction.options.getUser('utilisateur');
    db.db.prepare('UPDATE licenses SET discord_id = ?, hwid = NULL, ip = NULL WHERE id = ?').run(user.id, license.id);
    await sendLog(interaction.client, { action: 'user.link', actorId: interaction.user.id, target: user.id, details: `Clé ${license.key} liée.`, severity: 'info' });
    await user.send({
      embeds: [baseEmbed(COLORS.success).setTitle('🔑 Une clé t’a été liée').setDescription(`La clé \`${license.key}\` est maintenant liée à ton compte.`)],
    }).catch(() => {});
    return ok(interaction, 'Clé liée', `\`${license.key}\` est maintenant liée à <@${user.id}>.`);
  },

  async unlink(interaction) {
    const license = resolveLicense(interaction.options.getString('cle'));
    if (!license) return fail(interaction, 'Clé introuvable.');
    db.db.prepare('UPDATE licenses SET discord_id = NULL, hwid = NULL, ip = NULL WHERE id = ?').run(license.id);
    await sendLog(interaction.client, { action: 'user.unlink', actorId: interaction.user.id, target: license.key, details: 'Clé déliée.', severity: 'warning' });
    return ok(interaction, 'Clé déliée', `\`${license.key}\` n’est plus liée à un utilisateur.`);
  },
};

module.exports = {
  data,
  level: 'SUPPORT',
  cooldown: 3,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    if (ADMIN_SUBS.has(sub)) {
      const allowed = await requireLevel(interaction, 'ADMIN');
      if (!allowed) return;
    }
    const handler = handlers[sub];
    if (!handler) throw new Error(`Sous-commande /user ${sub} non implémentée.`);
    return handler(interaction);
  },
  async autocomplete(interaction) {
    if (interaction.options.getFocused(true).name === 'cle') return autocompleteLicenses(interaction);
    return interaction.respond([]);
  },
};
