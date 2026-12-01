'use strict';

const { SlashCommandBuilder } = require('discord.js');
const db = require('../../db');
const { paginate } = require('../lib/pagination');
const {
  ok,
  fail,
  confirm,
  autocompleteBlacklistedUsers,
  sendLog,
  chunk,
} = require('../lib/helpers');
const { baseEmbed, COLORS, discordTime, truncate } = require('../lib/embeds');

const TYPES = [
  { name: 'Utilisateur', value: 'user' },
  { name: 'Clé / motif', value: 'key' },
  { name: 'HWID', value: 'hwid' },
  { name: 'IP', value: 'ip' },
];

function addType(sc, required = true) {
  return sc.addStringOption((o) => o.setName('type').setDescription('Type de blacklist').setRequired(required).addChoices(...TYPES));
}

const data = new SlashCommandBuilder()
  .setName('bl')
  .setDescription('Gestion des blacklists utilisateurs, clés, HWID et IP')
  .setDMPermission(false)
  .addSubcommand((sc) =>
    sc
      .setName('user-add')
      .setDescription('Blacklister un utilisateur')
      .addUserOption((o) => o.setName('utilisateur').setDescription('Utilisateur à blacklister').setRequired(true))
      .addStringOption((o) => o.setName('raison').setDescription('Raison').setRequired(true))
      .addBooleanOption((o) => o.setName('bannir_cles').setDescription('Bannir aussi toutes ses clés').setRequired(false))
  )
  .addSubcommand((sc) =>
    sc
      .setName('user-remove')
      .setDescription('Retirer un utilisateur de la blacklist')
      .addStringOption((o) => o.setName('utilisateur_id').setDescription('ID Discord').setAutocomplete(true).setRequired(true))
  )
  .addSubcommand((sc) =>
    sc
      .setName('key-add')
      .setDescription('Blacklister une clé ou un motif (ex: MIZAK-PALACE-ABC*)')
      .addStringOption((o) => o.setName('motif').setDescription('Clé exacte ou motif avec *').setRequired(true))
      .addStringOption((o) => o.setName('raison').setDescription('Raison').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc
      .setName('key-remove')
      .setDescription('Retirer une clé/motif de la blacklist')
      .addStringOption((o) => o.setName('motif').setDescription('Motif à retirer').setAutocomplete(true).setRequired(true))
  )
  .addSubcommand((sc) =>
    sc
      .setName('hwid-add')
      .setDescription('Blacklister un HWID')
      .addStringOption((o) => o.setName('valeur').setDescription('HWID').setRequired(true))
      .addStringOption((o) => o.setName('raison').setDescription('Raison').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc
      .setName('hwid-remove')
      .setDescription('Retirer un HWID de la blacklist')
      .addStringOption((o) => o.setName('valeur').setDescription('HWID').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc
      .setName('ip-add')
      .setDescription('Blacklister une IP')
      .addStringOption((o) => o.setName('valeur').setDescription('Adresse IP').setRequired(true))
      .addStringOption((o) => o.setName('raison').setDescription('Raison').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc
      .setName('ip-remove')
      .setDescription('Retirer une IP de la blacklist')
      .addStringOption((o) => o.setName('valeur').setDescription('Adresse IP').setRequired(true))
  )
  .addSubcommand((sc) => addType(sc, false).setName('list').setDescription('Lister la blacklist'))
  .addSubcommand((sc) =>
    sc
      .setName('check')
      .setDescription('Vérifier si un utilisateur, une clé, un HWID ou une IP est blacklisté')
      .addStringOption((o) => o.setName('valeur').setDescription('ID, clé, HWID ou IP').setRequired(true))
  )
  .addSubcommand((sc) =>
    addType(sc)
      .setName('import')
      .setDescription('Importer une liste en lot')
      .addStringOption((o) => o.setName('contenu').setDescription('Une valeur par ligne').setRequired(true))
      .addStringOption((o) => o.setName('raison').setDescription('Raison commune').setRequired(false))
  )
  .addSubcommand((sc) => addType(sc).setName('clear').setDescription('Vider une blacklist'));

const handlers = {
  async 'user-add'(interaction) {
    const user = interaction.options.getUser('utilisateur');
    const reason = interaction.options.getString('raison');
    const banKeys = interaction.options.getBoolean('bannir_cles') || false;
    if (db.isUserBlacklisted(user.id)) return fail(interaction, 'Cet utilisateur est déjà blacklisté.');
    db.addBlUser(user.id, reason, interaction.user.id);
    let banned = 0;
    if (banKeys) {
      banned = db.db.prepare('UPDATE licenses SET banned = 1, ban_reason = ? WHERE discord_id = ?').run(`BL utilisateur : ${reason}`, user.id).changes;
    }
    await sendLog(interaction.client, {
      action: 'bl.user_add',
      actorId: interaction.user.id,
      target: user.id,
      details: `Utilisateur ${user.tag} blacklisté. Raison : ${reason}. Clés bannies : ${banned}.`,
      severity: 'danger',
    });
    return ok(interaction, 'Utilisateur blacklisté', `<@${user.id}> ne peut plus redeem, participer aux giveaways ni ouvrir de ticket.`, [
      { name: 'Raison', value: truncate(reason, 1000), inline: false },
      { name: 'Clés bannies', value: String(banned), inline: true },
    ]);
  },

  async 'user-remove'(interaction) {
    const userId = interaction.options.getString('utilisateur_id');
    db.removeBlUser(userId);
    await sendLog(interaction.client, { action: 'bl.user_remove', actorId: interaction.user.id, target: userId, details: 'Utilisateur retiré de la blacklist.', severity: 'success' });
    return ok(interaction, 'Utilisateur retiré', `<@${userId}> n’est plus blacklisté.`);
  },

  async 'key-add'(interaction) {
    const pattern = interaction.options.getString('motif').trim().toUpperCase();
    const reason = interaction.options.getString('raison');
    db.addBlKey(pattern, reason, interaction.user.id);
    const matching = db.db
      .prepare('SELECT COUNT(*) AS c FROM licenses WHERE UPPER(key) LIKE ?')
      .get(pattern.replace(/\*/g, '%')).c;
    await sendLog(interaction.client, { action: 'bl.key_add', actorId: interaction.user.id, target: pattern, details: `Motif blacklisté. Raison : ${reason}.`, severity: 'danger' });
    return ok(interaction, 'Clé/motif blacklisté', `\`${pattern}\` est désormais refusé par l’API et le bot.`, [
      { name: 'Raison', value: truncate(reason, 1000), inline: false },
      { name: 'Clés correspondantes', value: String(matching), inline: true },
    ]);
  },

  async 'key-remove'(interaction) {
    const pattern = interaction.options.getString('motif');
    db.removeBlKey(pattern);
    await sendLog(interaction.client, { action: 'bl.key_remove', actorId: interaction.user.id, target: pattern, details: 'Motif retiré de la blacklist.', severity: 'success' });
    return ok(interaction, 'Motif retiré', `\`${pattern}\` n’est plus blacklisté.`);
  },

  async 'hwid-add'(interaction) {
    const value = interaction.options.getString('valeur');
    const reason = interaction.options.getString('raison');
    const added = db.addBlacklistEntry('hwid', value, reason, interaction.user.id);
    if (!added) return fail(interaction, 'Ce HWID est déjà blacklisté.');
    await sendLog(interaction.client, { action: 'bl.hwid_add', actorId: interaction.user.id, target: value, details: reason, severity: 'danger' });
    return ok(interaction, 'HWID blacklisté', `Le HWID \`${value}\` est refusé à la connexion.`);
  },

  async 'hwid-remove'(interaction) {
    const value = interaction.options.getString('valeur');
    db.removeBlacklistEntry('hwid', value);
    await sendLog(interaction.client, { action: 'bl.hwid_remove', actorId: interaction.user.id, target: value, details: 'HWID retiré.', severity: 'success' });
    return ok(interaction, 'HWID retiré', `Le HWID \`${value}\` n’est plus blacklisté.`);
  },

  async 'ip-add'(interaction) {
    const value = interaction.options.getString('valeur');
    const reason = interaction.options.getString('raison');
    const added = db.addBlacklistEntry('ip', value, reason, interaction.user.id);
    if (!added) return fail(interaction, 'Cette IP est déjà blacklistée.');
    await sendLog(interaction.client, { action: 'bl.ip_add', actorId: interaction.user.id, target: value, details: reason, severity: 'danger' });
    return ok(interaction, 'IP blacklistée', `L’IP \`${value}\` est refusée à la connexion.`);
  },

  async 'ip-remove'(interaction) {
    const value = interaction.options.getString('valeur');
    db.removeBlacklistEntry('ip', value);
    await sendLog(interaction.client, { action: 'bl.ip_remove', actorId: interaction.user.id, target: value, details: 'IP retirée.', severity: 'success' });
    return ok(interaction, 'IP retirée', `L’IP \`${value}\` n’est plus blacklistée.`);
  },

  async list(interaction) {
    const type = interaction.options.getString('type');
    const rows = db.listBlacklist(type, 5000);
    if (!rows.length) return fail(interaction, 'Aucune entrée.');
    const pages = chunk(rows, 10).map((slice) =>
      baseEmbed(COLORS.purple)
        .setTitle(`🚫 Blacklist${type ? ` — ${type}` : ''}`)
        .setDescription(
          slice
            .map((r) => `**${r.type}** • \`${truncate(r.value, 60)}\` • ${truncate(r.reason || 'sans raison', 80)} • ${r.created_at ? discordTime(r.created_at, 'd') : '—'}`)
            .join('\n')
        )
        .setFooter({ text: `MIZAK PALACE • ${rows.length} entrée(s)` })
    );
    return paginate(interaction, pages);
  },

  async check(interaction) {
    const value = interaction.options.getString('valeur').trim();
    const results = [];
    if (/^\d{15,22}$/.test(value)) {
      results.push(`Utilisateur : ${db.isUserBlacklisted(value) ? '❌ blacklisté' : '✅ non blacklisté'}`);
      results.push(`Ban bot : ${db.db.prepare('SELECT 1 FROM bot_bans WHERE user_id = ?').get(value) ? '❌ banni' : '✅ non banni'}`);
    }
    results.push(`Clé/motif : ${db.isKeyBlacklisted(value) ? '❌ blacklisté' : '✅ non blacklisté'}`);
    results.push(`HWID : ${db.isHwidBlacklisted(value) ? '❌ blacklisté' : '✅ non blacklisté'}`);
    results.push(`IP : ${db.isIpBlacklisted(value) ? '❌ blacklistée' : '✅ non blacklistée'}`);
    const license = db.findLicenseByKey(value);
    if (license) results.push(`Licence : \`${license.key}\` • ${db.licenseState(license)}${license.discord_id ? ` • <@${license.discord_id}>` : ''}`);
    const embed = baseEmbed(results.some((r) => r.includes('❌')) ? COLORS.danger : COLORS.success)
      .setTitle('🔎 Résultat blacklist')
      .setDescription(`Valeur testée : \`${truncate(value, 200)}\`\n\n${results.join('\n')}`);
    return interaction.reply({ embeds: [embed], flags: 64 });
  },

  async import(interaction) {
    const type = interaction.options.getString('type');
    const content = interaction.options.getString('contenu');
    const reason = interaction.options.getString('raison') || 'Import en lot';
    const values = [...new Set(content.split(/\r?\n|[,;]/).map((v) => v.trim()).filter(Boolean))];
    let added = 0;
    for (const value of values) {
      if (type === 'user') {
        if (!/^\d{15,22}$/.test(value)) continue;
        if (!db.isUserBlacklisted(value)) { db.addBlUser(value, reason, interaction.user.id); added += 1; }
      } else if (type === 'key') {
        db.addBlKey(value, reason, interaction.user.id);
        added += 1;
      } else if (db.addBlacklistEntry(type, value, reason, interaction.user.id)) {
        added += 1;
      }
    }
    await sendLog(interaction.client, { action: 'bl.import', actorId: interaction.user.id, target: type, details: `${added} entrée(s) importée(s).`, severity: 'warning' });
    return ok(interaction, 'Import terminé', `**${added}** entrée(s) ajoutée(s) à la blacklist **${type}**.`, [
      { name: 'Lignes lues', value: String(values.length), inline: true },
    ]);
  },

  async clear(interaction) {
    const type = interaction.options.getString('type');
    const count = db.listBlacklist(type, 10_000).length;
    const accepted = await confirm(interaction, {
      title: 'Vider la blacklist',
      description: `Supprimer **${count}** entrée(s) de type **${type}** ? Action irréversible.`,
      confirmLabel: 'Vider',
    });
    if (!accepted) return;
    const deleted = db.clearBlacklist(type);
    await sendLog(interaction.client, { action: 'bl.clear', actorId: interaction.user.id, target: type, details: `${deleted} entrée(s) supprimée(s).`, severity: 'danger' });
    return interaction.editReply({ embeds: [baseEmbed(COLORS.success).setTitle('🧹 Blacklist vidée').setDescription(`**${deleted}** entrée(s) supprimée(s) (${type}).`)] });
  },
};

module.exports = {
  data,
  level: 'ADMIN',
  cooldown: 3,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const handler = handlers[sub];
    if (!handler) throw new Error(`Sous-commande /bl ${sub} non implémentée.`);
    return handler(interaction);
  },
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name === 'utilisateur_id') return autocompleteBlacklistedUsers(interaction);
    if (focused.name === 'motif') {
      const rows = db.db.prepare('SELECT pattern FROM bl_keys LIMIT 25').all();
      return interaction.respond(rows.map((r) => ({ name: r.pattern.slice(0, 100), value: r.pattern })));
    }
    return interaction.respond([]);
  },
};
