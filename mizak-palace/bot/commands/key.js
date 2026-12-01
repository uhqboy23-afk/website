'use strict';

const {
  SlashCommandBuilder,
  AttachmentBuilder,
} = require('discord.js');
const db = require('../../db');
const { paginate } = require('../lib/pagination');
const {
  reply,
  ok,
  fail,
  confirm,
  parseDurationDays,
  formatDuration,
  autocompleteProducts,
  autocompleteLicenses,
  getProductFromOption,
  getLicenseFromOption,
  sendLog,
  keyMask,
  chunk,
} = require('../lib/helpers');
const { baseEmbed, COLORS, discordTime, truncate } = require('../lib/embeds');

function addProduct(sc, required = true) {
  return sc.addStringOption((o) =>
    o.setName('produit').setDescription('Produit concerné').setAutocomplete(true).setRequired(required)
  );
}
function addKey(sc, required = true) {
  return sc.addStringOption((o) =>
    o.setName('cle').setDescription('Clé de licence').setAutocomplete(true).setRequired(required)
  );
}
function addDuration(sc, name = 'duree', description = 'Durée (ex: 7j, 30j, 2h, 1mo)') {
  return sc.addStringOption((o) => o.setName(name).setDescription(description).setRequired(true));
}
function addState(sc, required = false) {
  return sc.addStringOption((o) =>
    o
      .setName('etat')
      .setDescription('Filtrer par état')
      .setRequired(required)
      .addChoices(
        { name: 'Toutes', value: 'all' },
        { name: 'Non activées', value: 'unused' },
        { name: 'Actives', value: 'active' },
        { name: 'Expirées', value: 'expired' },
        { name: 'Bannies', value: 'banned' },
        { name: 'Verrouillées', value: 'locked' },
        { name: 'Gelées', value: 'frozen' }
      )
  );
}

const data = new SlashCommandBuilder()
  .setName('key')
  .setDescription('Gestion complète des clés de licence')
  .setDMPermission(false)
  .addSubcommand((sc) => addDuration(addProduct(sc.addStringOption((o) => o.setName('note').setDescription('Note interne').setRequired(false)).addIntegerOption((o) => o.setName('quantite').setDescription('Nombre de clés (1-500)').setMinValue(1).setMaxValue(500).setRequired(true))), 'duree', 'Durée de la licence (ex: 7j, 30j, 90j, 1mo)').setName('gen').setDescription('Générer des clés'))
  .addSubcommand((sc) => addKey(sc).setName('info').setDescription('Afficher toutes les informations d’une clé'))
  .addSubcommand((sc) => addKey(sc).setName('delete').setDescription('Supprimer définitivement une clé'))
  .addSubcommand((sc) => addDuration(addKey(sc), 'duree', 'Durée à ajouter (ex: 7j)').setName('extend').setDescription('Prolonger une clé'))
  .addSubcommand((sc) => addDuration(addKey(sc), 'duree', 'Durée à retirer (ex: 7j)').setName('reduce').setDescription('Réduire la durée d’une clé'))
  .addSubcommand((sc) => addKey(sc).addStringOption((o) => o.setName('raison').setDescription('Raison du bannissement').setRequired(true)).setName('ban').setDescription('Bannir une clé'))
  .addSubcommand((sc) => addKey(sc).setName('unban').setDescription('Débannir une clé'))
  .addSubcommand((sc) => addKey(sc).setName('reset-hwid').setDescription('Réinitialiser le HWID d’une clé'))
  .addSubcommand((sc) => addKey(sc).setName('reset-ip').setDescription('Réinitialiser l’IP d’une clé'))
  .addSubcommand((sc) => addKey(sc).addStringOption((o) => o.setName('raison').setDescription('Raison du verrouillage').setRequired(true)).setName('lock').setDescription('Verrouiller une clé'))
  .addSubcommand((sc) => addKey(sc).setName('unlock').setDescription('Déverrouiller une clé'))
  .addSubcommand((sc) => addDuration(addKey(sc), 'duree', 'Durée du gel (ex: 2h, 1j)').setName('freeze').setDescription('Geler une clé (temps en pause)'))
  .addSubcommand((sc) => addKey(sc).setName('unfreeze').setDescription('Dégeler une clé et décaler son expiration'))
  .addSubcommand((sc) => addKey(sc).addUserOption((o) => o.setName('utilisateur').setDescription('Nouveau propriétaire').setRequired(true)).setName('transfer').setDescription('Transférer une clé à un utilisateur'))
  .addSubcommand((sc) => addKey(sc).addStringOption((o) => o.setName('texte').setDescription('Note interne').setRequired(true)).setName('note').setDescription('Modifier la note d’une clé'))
  .addSubcommand((sc) => sc.addStringOption((o) => o.setName('recherche').setDescription('Clé, HWID, IP ou ID Discord').setRequired(true)).setName('search').setDescription('Rechercher des clés'))
  .addSubcommand((sc) => addState(addProduct(sc, false)).setName('list').setDescription('Lister les clés avec filtres'))
  .addSubcommand((sc) => addProduct(addKey(sc)).setName('change-product').setDescription('Changer le produit d’une clé'))
  .addSubcommand((sc) => sc.addIntegerOption((o) => o.setName('jours').setDescription('Ancienneté minimale d’expiration en jours (0 = tout)').setMinValue(0).setMaxValue(3650).setRequired(false)).setName('purge-expired').setDescription('Purger les clés expirées'))
  .addSubcommand((sc) => addState(addProduct(sc, false), false).setName('export').setDescription('Exporter des clés en fichier .txt'));

const handlers = {
  async gen(interaction) {
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    const duration = interaction.options.getString('duree');
    const days = parseDurationDays(duration, 30);
    const quantity = interaction.options.getInteger('quantite');
    const note = interaction.options.getString('note');
    const keys = db.createKeys(product.id, days, quantity, interaction.user.id, note);
    await sendLog(interaction.client, {
      action: 'key.gen',
      actorId: interaction.user.id,
      target: product.name,
      details: `${keys.length} clé(s) générée(s) pour ${product.name} (${days} jour(s)).`,
      severity: 'success',
    });
    const file = new AttachmentBuilder(Buffer.from(keys.join('\n'), 'utf8'), {
      name: `mizak-keys-${product.slug || product.id}-${Date.now()}.txt`,
    });
    const embed = baseEmbed(COLORS.success)
      .setTitle('🔑 Clés générées')
      .setDescription(
        [
          `**Produit :** ${product.name}`,
          `**Durée :** ${days === 0 ? 'À vie' : `${days} jour(s)`}`,
          `**Quantité :** ${keys.length}`,
          note ? `**Note :** ${note}` : '',
          '',
          'Les clés sont dans le fichier ci-joint. Ce message est éphémère.',
        ].filter(Boolean).join('\n')
      )
      .setFooter({ text: 'MIZAK PALACE • Ne partage jamais ces clés' });
    return reply(interaction, { embeds: [embed], files: [file] });
  },

  async info(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    const product = db.getProductById(license.product_id);
    const state = db.licenseState(license);
    const embed = baseEmbed(state === 'active' ? COLORS.success : state === 'banned' ? COLORS.danger : COLORS.purple)
      .setTitle('🔎 Informations de la clé')
      .addFields(
        { name: 'Clé', value: `\`${license.key}\``, inline: false },
        { name: 'Produit', value: product ? product.name : 'Produit supprimé', inline: true },
        { name: 'État', value: state, inline: true },
        { name: 'Durée', value: license.duration_days === 0 ? 'À vie' : `${license.duration_days} jour(s)`, inline: true },
        { name: 'Propriétaire', value: license.discord_id ? `<@${license.discord_id}> (\`${license.discord_id}\`)` : 'Non liée', inline: true },
        { name: 'Activée', value: license.activated_at ? discordTime(license.activated_at, 'f') : 'Jamais', inline: true },
        { name: 'Expire', value: license.expires_at ? `${discordTime(license.expires_at, 'f')} (${discordTime(license.expires_at, 'R')})` : '—', inline: true },
        { name: 'HWID', value: license.hwid ? `\`${license.hwid}\`` : '—', inline: true },
        { name: 'IP', value: license.ip ? `\`${license.ip}\`` : '—', inline: true },
        { name: 'Resets', value: `${license.reset_count || 0}`, inline: true },
        { name: 'Créée', value: license.created_at ? discordTime(license.created_at, 'f') : '—', inline: true },
        { name: 'Créée par', value: license.created_by ? `<@${license.created_by}>` : '—', inline: true },
        { name: 'Note', value: truncate(license.note || '—', 500), inline: false }
      );
    if (license.ban_reason) embed.addFields({ name: 'Raison du ban', value: license.ban_reason, inline: false });
    if (license.lock_reason) embed.addFields({ name: 'Verrouillage', value: license.lock_reason, inline: false });
    if (license.frozen_until) embed.addFields({ name: 'Gelée jusqu’à', value: discordTime(license.frozen_until, 'f'), inline: false });
    return reply(interaction, { embeds: [embed] });
  },

  async delete(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    const accepted = await confirm(interaction, {
      title: 'Supprimer la clé',
      description: `Supprimer définitivement \`${license.key}\` ? Cette action est irréversible.`,
      confirmLabel: 'Supprimer',
    });
    if (!accepted) return;
    db.db.prepare('DELETE FROM licenses WHERE id = ?').run(license.id);
    await sendLog(interaction.client, {
      action: 'key.delete',
      actorId: interaction.user.id,
      target: license.key,
      details: `Clé supprimée (${license.key}).`,
      severity: 'warning',
    });
    return interaction.editReply({ embeds: [baseEmbed(COLORS.success).setTitle('✅ Clé supprimée').setDescription(`\`${license.key}\` a été supprimée.`)] });
  },

  async extend(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    const days = parseDurationDays(interaction.options.getString('duree'), 7);
    const updated = db.extendLicense(license.id, days);
    await sendLog(interaction.client, { action: 'key.extend', actorId: interaction.user.id, target: license.key, details: `+${days} jour(s).`, severity: 'info' });
    return ok(interaction, 'Durée prolongée', `\`${license.key}\` a été prolongée de **${days} jour(s)**.`, [
      { name: 'Nouvelle expiration', value: updated.expires_at ? discordTime(updated.expires_at, 'f') : `${updated.duration_days} jour(s)`, inline: true },
    ]);
  },

  async reduce(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    const days = parseDurationDays(interaction.options.getString('duree'), 7);
    const updated = db.reduceLicense(license.id, days);
    await sendLog(interaction.client, { action: 'key.reduce', actorId: interaction.user.id, target: license.key, details: `-${days} jour(s).`, severity: 'warning' });
    return ok(interaction, 'Durée réduite', `\`${license.key}\` a été réduite de **${days} jour(s)**.`, [
      { name: 'Nouvelle expiration', value: updated.expires_at ? discordTime(updated.expires_at, 'f') : `${updated.duration_days} jour(s)`, inline: true },
    ]);
  },

  async ban(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    const reason = interaction.options.getString('raison');
    db.db.prepare('UPDATE licenses SET banned = 1, ban_reason = ? WHERE id = ?').run(reason, license.id);
    await sendLog(interaction.client, { action: 'key.ban', actorId: interaction.user.id, target: license.key, details: reason, severity: 'danger' });
    return ok(interaction, 'Clé bannie', `\`${license.key}\` est désormais bannie.`, [{ name: 'Raison', value: reason, inline: false }]);
  },

  async unban(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    db.db.prepare('UPDATE licenses SET banned = 0, ban_reason = NULL WHERE id = ?').run(license.id);
    await sendLog(interaction.client, { action: 'key.unban', actorId: interaction.user.id, target: license.key, details: 'Clé débannie.', severity: 'success' });
    return ok(interaction, 'Clé débannie', `\`${license.key}\` est de nouveau utilisable.`);
  },

  async 'reset-hwid'(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    db.db.prepare('UPDATE licenses SET hwid = NULL, last_reset = ?, reset_count = reset_count + 1 WHERE id = ?').run(new Date().toISOString(), license.id);
    await sendLog(interaction.client, { action: 'key.reset_hwid', actorId: interaction.user.id, target: license.key, details: 'HWID réinitialisé.', severity: 'info' });
    return ok(interaction, 'HWID réinitialisé', `Le HWID de \`${license.key}\` a été effacé.`);
  },

  async 'reset-ip'(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    db.db.prepare('UPDATE licenses SET ip = NULL WHERE id = ?').run(license.id);
    await sendLog(interaction.client, { action: 'key.reset_ip', actorId: interaction.user.id, target: license.key, details: 'IP réinitialisée.', severity: 'info' });
    return ok(interaction, 'IP réinitialisée', `L’IP de \`${license.key}\` a été effacée.`);
  },

  async lock(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    const reason = interaction.options.getString('raison');
    db.db.prepare('UPDATE licenses SET lock_reason = ? WHERE id = ?').run(reason, license.id);
    await sendLog(interaction.client, { action: 'key.lock', actorId: interaction.user.id, target: license.key, details: reason, severity: 'warning' });
    return ok(interaction, 'Clé verrouillée', `\`${license.key}\` est verrouillée.`, [{ name: 'Raison', value: reason, inline: false }]);
  },

  async unlock(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    db.db.prepare('UPDATE licenses SET lock_reason = NULL WHERE id = ?').run(license.id);
    await sendLog(interaction.client, { action: 'key.unlock', actorId: interaction.user.id, target: license.key, details: 'Clé déverrouillée.', severity: 'success' });
    return ok(interaction, 'Clé déverrouillée', `\`${license.key}\` est de nouveau utilisable.`);
  },

  async freeze(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    const ms = parseDurationDays(interaction.options.getString('duree'), 1) * 86_400_000;
    if (!ms) return fail(interaction, 'Durée de gel invalide.');
    const updated = db.freezeLicense(license.id, ms);
    await sendLog(interaction.client, { action: 'key.freeze', actorId: interaction.user.id, target: license.key, details: `Gelée ${formatDuration(ms)}.`, severity: 'warning' });
    return ok(interaction, 'Clé gelée', `\`${license.key}\` est gelée. Le temps d’expiration est suspendu.`, [
      { name: 'Jusqu’à', value: discordTime(updated.frozen_until, 'f'), inline: true },
    ]);
  },

  async unfreeze(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    const updated = db.unfreezeLicense(license.id);
    await sendLog(interaction.client, { action: 'key.unfreeze', actorId: interaction.user.id, target: license.key, details: 'Clé dégelée, expiration décalée.', severity: 'success' });
    return ok(interaction, 'Clé dégelée', `\`${license.key}\` est de nouveau active. L’expiration a été décalée du temps de gel.`, [
      { name: 'Expiration', value: updated.expires_at ? discordTime(updated.expires_at, 'f') : '—', inline: true },
    ]);
  },

  async transfer(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    const target = interaction.options.getUser('utilisateur');
    const accepted = await confirm(interaction, {
      title: 'Transférer la clé',
      description: `Transférer \`${license.key}\` à <@${target.id}> ? Le HWID et l’IP seront réinitialisés.`,
      confirmLabel: 'Transférer',
      danger: false,
    });
    if (!accepted) return;
    db.db.prepare('UPDATE licenses SET discord_id = ?, hwid = NULL, ip = NULL WHERE id = ?').run(target.id, license.id);
    await sendLog(interaction.client, { action: 'key.transfer', actorId: interaction.user.id, target: target.id, details: `Clé ${license.key} transférée.`, severity: 'warning' });
    await target.send({
      embeds: [
        baseEmbed(COLORS.success)
          .setTitle('🔑 Une clé t’a été transférée')
          .setDescription(`La clé \`${license.key}\` t’appartient désormais.\nUtilise \`/mykey\` pour voir tes licences.`),
      ],
    }).catch(() => {});
    return interaction.editReply({ embeds: [baseEmbed(COLORS.success).setTitle('✅ Clé transférée').setDescription(`\`${license.key}\` appartient maintenant à <@${target.id}>.`)] });
  },

  async note(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    const text = interaction.options.getString('texte');
    db.db.prepare('UPDATE licenses SET note = ? WHERE id = ?').run(text, license.id);
    return ok(interaction, 'Note mise à jour', `La note de \`${license.key}\` a été modifiée.`, [{ name: 'Note', value: truncate(text, 1000), inline: false }]);
  },

  async search(interaction) {
    const query = interaction.options.getString('recherche');
    const { rows } = db.listLicenses({ search: query, limit: 1000 });
    if (!rows.length) return fail(interaction, 'Aucun résultat.');
    const pages = chunk(rows, 8).map((slice) =>
      baseEmbed(COLORS.purple)
        .setTitle(`🔎 Recherche : ${query}`)
        .setDescription(
          slice
            .map((l) => {
              const p = db.getProductById(l.product_id);
              return `\`${keyMask(l.key)}\` • **${p?.name || '—'}** • ${db.licenseState(l)}${l.discord_id ? ` • <@${l.discord_id}>` : ''}`;
            })
            .join('\n')
        )
    );
    return paginate(interaction, pages);
  },

  async list(interaction) {
    const product = getProductFromOption(interaction);
    const state = interaction.options.getString('etat') || 'all';
    const { rows, total } = db.listLicenses({ productId: product?.id || null, state, limit: 5000 });
    if (!rows.length) return fail(interaction, 'Aucune clé trouvée.');
    const pages = chunk(rows, 10).map((slice) =>
      baseEmbed(COLORS.purple)
        .setTitle('📋 Liste des clés')
        .setDescription(
          slice
            .map((l) => {
              const p = db.getProductById(l.product_id);
              return `\`${keyMask(l.key)}\` • **${p?.name || '—'}** • ${db.licenseState(l)}${l.discord_id ? ` • <@${l.discord_id}>` : ''}`;
            })
            .join('\n')
        )
        .setFooter({ text: `MIZAK PALACE • ${total} résultat(s)` })
    );
    return paginate(interaction, pages);
  },

  async 'change-product'(interaction) {
    const license = getLicenseFromOption(interaction);
    if (!license) return fail(interaction, 'Clé introuvable.');
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    db.db.prepare('UPDATE licenses SET product_id = ? WHERE id = ?').run(product.id, license.id);
    await sendLog(interaction.client, { action: 'key.change_product', actorId: interaction.user.id, target: license.key, details: `Nouveau produit : ${product.name}`, severity: 'warning' });
    return ok(interaction, 'Produit modifié', `\`${license.key}\` est maintenant liée à **${product.name}**.`);
  },

  async 'purge-expired'(interaction) {
    const days = interaction.options.getInteger('jours') || 0;
    const accepted = await confirm(interaction, {
      title: 'Purger les clés expirées',
      description: `Supprimer toutes les clés expirées depuis au moins **${days} jour(s)** ? Action irréversible.`,
      confirmLabel: 'Purger',
    });
    if (!accepted) return;
    const count = db.purgeExpired(days);
    await sendLog(interaction.client, { action: 'key.purge', actorId: interaction.user.id, details: `${count} clé(s) expirée(s) purgée(s).`, severity: 'warning' });
    return interaction.editReply({ embeds: [baseEmbed(COLORS.success).setTitle('🧹 Purge terminée').setDescription(`**${count}** clé(s) expirée(s) supprimée(s).`)] });
  },

  async export(interaction) {
    const product = getProductFromOption(interaction);
    const state = interaction.options.getString('etat') || 'all';
    const { rows } = db.listLicenses({ productId: product?.id || null, state, limit: 10_000 });
    if (!rows.length) return fail(interaction, 'Aucune clé à exporter.');
    const lines = rows.map((l) => {
      const p = db.getProductById(l.product_id);
      return [l.key, p?.name || '', l.duration_days, l.discord_id || '', l.activated_at || '', l.expires_at || '', db.licenseState(l)].join(' | ');
    });
    const file = new AttachmentBuilder(Buffer.from(lines.join('\n'), 'utf8'), { name: `mizak-export-${Date.now()}.txt` });
    return reply(interaction, {
      embeds: [baseEmbed(COLORS.success).setTitle('📤 Export terminé').setDescription(`**${rows.length}** clé(s) exportée(s).`)],
      files: [file],
    });
  },
};

module.exports = {
  data,
  level: 'ADMIN',
  cooldown: 3,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const handler = handlers[sub];
    if (!handler) throw new Error(`Sous-commande /key ${sub} non implémentée.`);
    return handler(interaction);
  },
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name === 'produit') return autocompleteProducts(interaction);
    if (focused.name === 'cle') return autocompleteLicenses(interaction);
    return interaction.respond([]);
  },
};
