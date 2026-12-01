'use strict';

const {
  SlashCommandBuilder,
  AttachmentBuilder,
  MessageFlags,
} = require('discord.js');
const fs = require('fs');
const path = require('path');
const db = require('../../db');
const { paginate } = require('../lib/pagination');
const {
  reply,
  ok,
  fail,
  confirm,
  sendLog,
} = require('../lib/helpers');
const { baseEmbed, COLORS } = require('../lib/embeds');
const security = require('../lib/security');

const ON_OFF = [
  { name: 'Activer', value: '1' },
  { name: 'Désactiver', value: '0' },
];

function channelLine(id) {
  return id ? `<#${id}>` : 'Non configuré';
}
function roleLine(id) {
  return id ? `<@&${id}>` : 'Non configuré';
}

const data = new SlashCommandBuilder()
  .setName('config')
  .setDescription('Configuration complète du bot MIZAK PALACE')
  .setDMPermission(false)
  .addSubcommand((sc) =>
    sc.setName('log-channel').setDescription('Définir le salon des logs').addChannelOption((o) => o.setName('salon').setDescription('Salon de logs').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc.setName('client-role').setDescription('Définir le rôle client').addRoleOption((o) => o.setName('role').setDescription('Rôle client').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc.setName('admin-role').setDescription('Définir le rôle admin').addRoleOption((o) => o.setName('role').setDescription('Rôle admin').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc.setName('support-role').setDescription('Définir le rôle support').addRoleOption((o) => o.setName('role').setDescription('Rôle support').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc.setName('reseller-role').setDescription('Définir le rôle revendeur').addRoleOption((o) => o.setName('role').setDescription('Rôle revendeur').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc.setName('owner-role').setDescription('Définir le rôle owner (haute sécurité)').addRoleOption((o) => o.setName('role').setDescription('Rôle owner').setRequired(true))
  )
  .addSubcommand((sc) => sc.setName('view').setDescription('Afficher toute la configuration'))
  .addSubcommand((sc) =>
    sc.setName('maintenance').setDescription('Activer/désactiver la maintenance').addStringOption((o) => o.setName('etat').setDescription('État').setRequired(true).addChoices(...ON_OFF))
  )
  .addSubcommand((sc) => sc.setName('backup').setDescription('Sauvegarder la base de données'))
  .addSubcommand((sc) =>
    sc
      .setName('restore')
      .setDescription('Restaurer une sauvegarde de la base')
      .addAttachmentOption((o) => o.setName('fichier').setDescription('Fichier .db').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc
      .setName('reminder')
      .setDescription('Configurer les rappels d’expiration')
      .addIntegerOption((o) => o.setName('jours').setDescription('Nombre de jours avant expiration').setMinValue(1).setMaxValue(30).setRequired(true))
  )
  .addSubcommand((sc) =>
    sc.setName('lockdown').setDescription('Bloquer les redeem/reset en cas de fuite').addStringOption((o) => o.setName('etat').setDescription('État').setRequired(true).addChoices(...ON_OFF))
  )
  .addSubcommand((sc) =>
    sc
      .setName('welcome')
      .setDescription('Configurer le message de bienvenue et l’autorole')
      .addChannelOption((o) => o.setName('salon').setDescription('Salon de bienvenue').setRequired(false))
      .addStringOption((o) => o.setName('message').setDescription('Message ({user}, {server}, {memberCount})').setRequired(false))
      .addRoleOption((o) => o.setName('role').setDescription('Rôle automatique').setRequired(false))
  )
  .addSubcommand((sc) =>
    sc.setName('vouch').setDescription('Définir le salon des avis').addChannelOption((o) => o.setName('salon').setDescription('Salon des vouches').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc
      .setName('antiraid')
      .setDescription('Configurer l’anti-raid')
      .addStringOption((o) =>
        o.setName('action').setDescription('Action').setRequired(true).addChoices({ name: 'Alerte seulement', value: 'alert' }, { name: 'Lockdown automatique', value: 'lockdown' })
      )
      .addIntegerOption((o) => o.setName('seuil').setDescription('Arrivées en 30s avant alerte').setMinValue(3).setMaxValue(100).setRequired(false))
  )
  .addSubcommand((sc) =>
    sc.setName('status-channel').setDescription('Salon du statut des produits').addChannelOption((o) => o.setName('salon').setDescription('Salon de statut').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc.setName('ticket-category').setDescription('Catégorie des tickets').addChannelOption((o) => o.setName('categorie').setDescription('Catégorie Discord').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc.setName('ticket-log').setDescription('Salon des transcripts').addChannelOption((o) => o.setName('salon').setDescription('Salon de logs tickets').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc.setName('ticket-max').setDescription('Nombre maximum de tickets ouverts par utilisateur').addIntegerOption((o) => o.setName('maximum').setDescription('Maximum').setMinValue(1).setMaxValue(10).setRequired(true))
  )
  .addSubcommand((sc) =>
    sc
      .setName('reset-limits')
      .setDescription('Configurer les limites de reset client')
      .addIntegerOption((o) => o.setName('cooldown_heures').setDescription('Cooldown en heures').setMinValue(1).setMaxValue(720).setRequired(true))
      .addIntegerOption((o) => o.setName('maximum').setDescription('Nombre maximum de resets').setMinValue(1).setMaxValue(100).setRequired(true))
  )
  .addSubcommand((sc) =>
    sc.setName('warn-autobl').setDescription('Nombre de warns avant blacklist automatique').addIntegerOption((o) => o.setName('nombre').setDescription('Seuil').setMinValue(1).setMaxValue(20).setRequired(true))
  )
  .addSubcommand((sc) =>
    sc.setName('giveaway-claim').setDescription('Délai de réclamation des giveaways').addIntegerOption((o) => o.setName('heures').setDescription('Heures').setMinValue(1).setMaxValue(720).setRequired(true))
  );

const handlers = {
  async 'log-channel'(interaction) {
    const channel = interaction.options.getChannel('salon');
    db.setSetting('log_channel', channel.id);
    return ok(interaction, 'Salon de logs configuré', `Les logs seront envoyés dans <#${channel.id}>.`);
  },
  async 'client-role'(interaction) {
    const role = interaction.options.getRole('role');
    db.setSetting('client_role', role.id);
    return ok(interaction, 'Rôle client configuré', `Le rôle client est maintenant <@&${role.id}>.`);
  },
  async 'admin-role'(interaction) {
    const role = interaction.options.getRole('role');
    db.setSetting('admin_role', role.id);
    return ok(interaction, 'Rôle admin configuré', `Le rôle admin est maintenant <@&${role.id}>.`);
  },
  async 'support-role'(interaction) {
    const role = interaction.options.getRole('role');
    db.setSetting('support_role', role.id);
    return ok(interaction, 'Rôle support configuré', `Le rôle support est maintenant <@&${role.id}>.`);
  },
  async 'reseller-role'(interaction) {
    const role = interaction.options.getRole('role');
    db.setSetting('reseller_role', role.id);
    return ok(interaction, 'Rôle revendeur configuré', `Le rôle revendeur est maintenant <@&${role.id}>.`);
  },
  async 'owner-role'(interaction) {
    const role = interaction.options.getRole('role');
    db.setSetting('owner_role', role.id);
    await sendLog(interaction.client, {
      action: 'config.owner_role',
      actorId: interaction.user.id,
      target: role.id,
      details: `Rôle owner défini : ${role.name}.`,
      severity: 'critical',
    });
    return ok(interaction, 'Rôle owner configuré', `Le rôle owner est maintenant <@&${role.id}>. Tous ses membres ont le niveau OWNER.`);
  },

  async view(interaction) {
    const s = db.getSettings();
    const embed = baseEmbed(COLORS.purple)
      .setTitle('⚙️ Configuration MIZAK PALACE')
      .addFields(
        { name: 'Salon logs', value: channelLine(s.log_channel), inline: true },
        { name: 'Rôle client', value: roleLine(s.client_role), inline: true },
        { name: 'Rôle admin', value: roleLine(s.admin_role), inline: true },
        { name: 'Rôle support', value: roleLine(s.support_role), inline: true },
        { name: 'Rôle revendeur', value: roleLine(s.reseller_role), inline: true },
        { name: 'Maintenance', value: s.maintenance === '1' ? '🔴 Activée' : '🟢 Désactivée', inline: true },
        { name: 'Lockdown', value: s.lockdown === '1' ? '🔴 Activé' : '🟢 Désactivé', inline: true },
        { name: 'Rappels expiration', value: `${s.reminder_days || 3} jour(s)`, inline: true },
        { name: 'Reset client', value: `Cooldown ${s.reset_cooldown_hours || 24}h • max ${s.reset_max || 3}`, inline: true },
        { name: 'Stock bas', value: `Seuil ${s.low_stock_threshold || 5} • ${channelLine(s.low_stock_channel)}`, inline: true },
        { name: 'Statut produits', value: channelLine(s.status_channel), inline: true },
        { name: 'Giveaway claim', value: `${s.giveaway_claim_hours || 24}h`, inline: true },
        { name: 'Anti-raid', value: `${s.antiraid_action || 'alert'} • seuil ${s.antiraid_threshold || 8}`, inline: true },
        { name: 'Bienvenue', value: `${channelLine(s.welcome_channel)} • ${roleLine(s.autorole)}`, inline: true },
        { name: 'Vouch', value: channelLine(s.vouch_channel), inline: true },
        { name: 'Tickets', value: `${channelLine(s.ticket_category)} • max ${s.ticket_max || 2}`, inline: true }
      );
    return interaction.reply({ embeds: [embed], flags: 64 });
  },

  async maintenance(interaction) {
    const state = interaction.options.getString('etat');
    db.setSetting('maintenance', state);
    await sendLog(interaction.client, {
      action: 'config.maintenance',
      actorId: interaction.user.id,
      details: state === '1' ? 'Maintenance ACTIVÉE.' : 'Maintenance désactivée.',
      severity: state === '1' ? 'warning' : 'success',
    });
    return ok(interaction, 'Maintenance', state === '1' ? 'La maintenance est activée. Les logins API sont refusés.' : 'La maintenance est désactivée.');
  },

  async backup(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const dir = path.join(db.DATA_DIR, 'backups');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `mizak-backup-${Date.now()}.db`);
    await db.backupDatabase(file);
    const attachment = new AttachmentBuilder(file, { name: path.basename(file) });
    await sendLog(interaction.client, { action: 'config.backup', actorId: interaction.user.id, details: `Sauvegarde générée : ${path.basename(file)}`, severity: 'info' });
    return reply(interaction, {
      embeds: [baseEmbed(COLORS.success).setTitle('💾 Sauvegarde prête').setDescription('La base de données est ci-joint. Conserve ce fichier en lieu sûr.')],
      files: [attachment],
    });
  },

  async restore(interaction) {
    const attachment = interaction.options.getAttachment('fichier');
    if (!attachment.name.endsWith('.db') && !attachment.name.endsWith('.sqlite')) {
      return fail(interaction, 'Le fichier doit être une base SQLite (.db).');
    }
    const accepted = await confirm(interaction, {
      title: 'Restaurer la base',
      description: 'Cette action remplace TOUTES les données actuelles (produits, clés, logs, config). Continuer ?',
      confirmLabel: 'Restaurer',
    });
    if (!accepted) return;

    const dir = path.join(db.DATA_DIR, 'restore');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `restore-${Date.now()}.db`);
    const response = await fetch(attachment.url);
    if (!response.ok) return interaction.editReply({ embeds: [baseEmbed(COLORS.danger).setTitle('❌ Téléchargement impossible')] });
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.subarray(0, 15).toString() !== 'SQLite format 3') {
      return interaction.editReply({ embeds: [baseEmbed(COLORS.danger).setTitle('❌ Fichier invalide').setDescription('Ce fichier n’est pas une base SQLite.')] });
    }
    fs.writeFileSync(file, buffer);
    try {
      db.restoreDatabase(file);
      await sendLog(interaction.client, { action: 'config.restore', actorId: interaction.user.id, details: `Base restaurée depuis ${attachment.name}.`, severity: 'critical' });
      return interaction.editReply({ embeds: [baseEmbed(COLORS.success).setTitle('✅ Base restaurée').setDescription('La sauvegarde a été appliquée. Redémarre le bot si certains salons ne se mettent pas à jour.')] });
    } catch (err) {
      return interaction.editReply({ embeds: [baseEmbed(COLORS.danger).setTitle('❌ Restauration échouée').setDescription(err.message)] });
    }
  },

  async reminder(interaction) {
    const days = interaction.options.getInteger('jours');
    db.setSetting('reminder_days', days);
    return ok(interaction, 'Rappels configurés', `Les rappels seront envoyés **${days} jour(s)** avant expiration (ainsi que 24h avant).`);
  },

  async lockdown(interaction) {
    const state = interaction.options.getString('etat');
    db.setSetting('lockdown', state);
    await sendLog(interaction.client, {
      action: 'config.lockdown',
      actorId: interaction.user.id,
      details: state === '1' ? 'LOCKDOWN ACTIVÉ : redeem/reset bloqués.' : 'Lockdown levé.',
      severity: state === '1' ? 'critical' : 'success',
    });
    return ok(interaction, 'Lockdown', state === '1' ? 'Les /redeem et /reset sont bloqués jusqu’à désactivation.' : 'Les commandes client sont de nouveau disponibles.');
  },

  async welcome(interaction) {
    const channel = interaction.options.getChannel('salon');
    const message = interaction.options.getString('message');
    const role = interaction.options.getRole('role');
    if (channel) db.setSetting('welcome_channel', channel.id);
    if (message) db.setSetting('welcome_message', message);
    if (role) db.setSetting('autorole', role.id);
    return ok(interaction, 'Bienvenue configurée', 'Les paramètres de bienvenue ont été mis à jour.', [
      { name: 'Salon', value: channelLine(db.getSetting('welcome_channel')), inline: true },
      { name: 'Autorole', value: roleLine(db.getSetting('autorole')), inline: true },
    ]);
  },

  async vouch(interaction) {
    const channel = interaction.options.getChannel('salon');
    db.setSetting('vouch_channel', channel.id);
    return ok(interaction, 'Salon des avis configuré', `Les vouches seront publiés dans <#${channel.id}>.`);
  },

  async antiraid(interaction) {
    const action = interaction.options.getString('action');
    const threshold = interaction.options.getInteger('seuil');
    db.setSetting('antiraid_action', action);
    if (threshold) db.setSetting('antiraid_threshold', threshold);
    return ok(interaction, 'Anti-raid configuré', `Action : **${action}** • seuil : **${threshold || db.getSetting('antiraid_threshold', 8)}** arrivées / 30s.`);
  },

  async 'status-channel'(interaction) {
    const channel = interaction.options.getChannel('salon');
    db.setSetting('status_channel', channel.id);
    db.setSetting('status_message_id', '');
    await security.updateStatusEmbed(interaction.client);
    return ok(interaction, 'Salon de statut configuré', `L’embed de statut sera maintenu dans <#${channel.id}>.`);
  },

  async 'ticket-category'(interaction) {
    const category = interaction.options.getChannel('categorie');
    db.setSetting('ticket_category', category.id);
    return ok(interaction, 'Catégorie des tickets', `Les nouveaux tickets seront créés dans **${category.name}**.`);
  },

  async 'ticket-log'(interaction) {
    const channel = interaction.options.getChannel('salon');
    db.setSetting('ticket_log_channel', channel.id);
    return ok(interaction, 'Logs tickets configurés', `Les transcripts seront envoyés dans <#${channel.id}>.`);
  },

  async 'ticket-max'(interaction) {
    const max = interaction.options.getInteger('maximum');
    db.setSetting('ticket_max', max);
    return ok(interaction, 'Limite de tickets', `Chaque utilisateur pourra ouvrir **${max}** ticket(s) simultanément.`);
  },

  async 'reset-limits'(interaction) {
    const cooldown = interaction.options.getInteger('cooldown_heures');
    const max = interaction.options.getInteger('maximum');
    db.setSetting('reset_cooldown_hours', cooldown);
    db.setSetting('reset_max', max);
    return ok(interaction, 'Limites de reset', `Cooldown : **${cooldown}h** • maximum : **${max}** reset(s) par clé.`);
  },

  async 'warn-autobl'(interaction) {
    const count = interaction.options.getInteger('nombre');
    db.setSetting('warn_autobl', count);
    return ok(interaction, 'Auto-sanction', `Un utilisateur sera blacklisté automatiquement après **${count}** avertissement(s).`);
  },

  async 'giveaway-claim'(interaction) {
    const hours = interaction.options.getInteger('heures');
    db.setSetting('giveaway_claim_hours', hours);
    return ok(interaction, 'Délai de réclamation', `Les gagnants auront **${hours}h** pour réclamer leur prix avant reroll automatique.`);
  },
};

module.exports = {
  data,
  level: 'OWNER',
  cooldown: 3,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const handler = handlers[sub];
    if (!handler) throw new Error(`Sous-commande /config ${sub} non implémentée.`);
    return handler(interaction);
  },
};
