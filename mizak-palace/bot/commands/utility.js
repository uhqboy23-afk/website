'use strict';

const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  MessageFlags,
} = require('discord.js');
const db = require('../../db');
const {
  reply,
  ok,
  fail,
  sendLog,
  keyMask,
} = require('../lib/helpers');
const { baseEmbed, statusEmbed, stockEmbed, COLORS, discordTime, progressBar, formatDuration } = require('../lib/embeds');
const { requireLevel, getLevel, LEVELS } = require('../lib/perms');

function panelEmbed() {
  return baseEmbed(COLORS.purple)
    .setTitle('🎮 MIZAK PALACE — Espace client')
    .setDescription(
      [
        'Bienvenue dans l’espace client **MIZAK PALACE**.',
        '',
        '• **Redeem** — activer une clé sur ton compte',
        '• **Ma clé** — consulter tes licences',
        '• **Reset HWID** — réinitialiser ton matériel',
        '• **Statut produits** — voir l’état des cheats',
        '• **Stock** — voir les produits disponibles',
        '',
        'Pour toute question, ouvre un ticket avec `/support`.',
      ].join('\n')
    )
    .setFooter({ text: 'MIZAK PALACE • Système automatisé' });
}

function panelComponents() {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('panel:redeem').setLabel('Redeem').setEmoji('🔑').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('panel:mykey').setLabel('Ma clé').setEmoji('📋').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('panel:reset').setLabel('Reset HWID').setEmoji('🔄').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('panel:status').setLabel('Statut produits').setEmoji('🛰️').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('panel:stock').setLabel('Stock').setEmoji('📦').setStyle(ButtonStyle.Secondary)
    ),
  ];
}

async function doRedeem(interaction, key) {
  if (db.getSetting('maintenance', '0') === '1' && getLevel(interaction.member, interaction.user) < LEVELS.ADMIN) {
    return interaction.reply({ embeds: [baseEmbed(COLORS.warning).setTitle('🛠️ Maintenance').setDescription('Le service est en maintenance.')], flags: MessageFlags.Ephemeral });
  }
  if (db.getSetting('lockdown', '0') === '1') {
    return interaction.reply({ embeds: [baseEmbed(COLORS.danger).setTitle('🔒 Activations bloquées').setDescription('Les activations sont temporairement bloquées.')], flags: MessageFlags.Ephemeral });
  }
  const license = db.findLicenseByKey(key);
  if (!license) return interaction.reply({ embeds: [baseEmbed(COLORS.danger).setTitle('❌ Clé introuvable')], flags: MessageFlags.Ephemeral });
  if (db.isUserBlacklisted(interaction.user.id)) return interaction.reply({ embeds: [baseEmbed(COLORS.danger).setTitle('❌ Compte blacklisté')], flags: MessageFlags.Ephemeral });
  if (license.discord_id && String(license.discord_id) !== interaction.user.id) {
    return interaction.reply({ embeds: [baseEmbed(COLORS.danger).setTitle('❌ Clé déjà liée à un autre compte')], flags: MessageFlags.Ephemeral });
  }
  const result = db.activate(key, interaction.user.id);
  if (!result.ok) return interaction.reply({ embeds: [baseEmbed(COLORS.danger).setTitle('❌ Activation impossible').setDescription(result.message)], flags: MessageFlags.Ephemeral });
  const roleId = db.getSetting('client_role');
  if (roleId && interaction.member) await interaction.member.roles.add(roleId, 'Redeem MIZAK PALACE').catch(() => {});
  await sendLog(interaction.client, { action: 'client.redeem', actorId: interaction.user.id, target: key, details: `Redeem via panel (${result.product?.name || '—'}).`, severity: 'success' });
  return interaction.reply({
    embeds: [
      baseEmbed(COLORS.success)
        .setTitle('✅ Clé activée')
        .setDescription(`**${result.product?.name || 'Produit'}**\nExpiration : ${result.license.expires_at ? discordTime(result.license.expires_at, 'f') : 'À vie'}\n\nUtilise \`/mykey\` pour voir tes licences.`),
    ],
    flags: MessageFlags.Ephemeral,
  });
}

async function doReset(interaction, key) {
  if (db.getSetting('lockdown', '0') === '1') {
    return interaction.reply({ embeds: [baseEmbed(COLORS.danger).setTitle('🔒 Reset bloqué')], flags: MessageFlags.Ephemeral });
  }
  const result = db.clientReset(key, interaction.user.id);
  if (!result.ok) return interaction.reply({ embeds: [baseEmbed(COLORS.danger).setTitle('❌ Reset impossible').setDescription(result.message)], flags: MessageFlags.Ephemeral });
  await sendLog(interaction.client, { action: 'client.reset', actorId: interaction.user.id, target: key, details: 'Reset via panel.', severity: 'info' });
  return interaction.reply({ embeds: [baseEmbed(COLORS.success).setTitle('🔄 Reset effectué').setDescription(`HWID et IP réinitialisés.\nResets : ${result.license.reset_count}/${db.getSetting('reset_max', 3)}`)], flags: MessageFlags.Ephemeral });
}

async function handleButton(interaction) {
  const action = interaction.customId.split(':')[1];
  if (action === 'redeem') {
    const modal = new ModalBuilder().setCustomId('panel:redeem-modal').setTitle('Activer une clé');
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('cle').setLabel('Ta clé MIZAK PALACE').setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder('MIZAK-PALACE-XXXX-XXXX-XXXX')
      )
    );
    await interaction.showModal(modal);
    const submitted = await interaction.awaitModalSubmit({ time: 300_000, filter: (i) => i.customId === 'panel:redeem-modal' && i.user.id === interaction.user.id }).catch(() => null);
    if (!submitted) return;
    return doRedeem(submitted, submitted.fields.getTextInputValue('cle').trim());
  }

  if (action === 'reset') {
    const modal = new ModalBuilder().setCustomId('panel:reset-modal').setTitle('Reset HWID / IP');
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('cle').setLabel('Ta clé').setStyle(TextInputStyle.Short).setRequired(true)
      )
    );
    await interaction.showModal(modal);
    const submitted = await interaction.awaitModalSubmit({ time: 300_000, filter: (i) => i.customId === 'panel:reset-modal' && i.user.id === interaction.user.id }).catch(() => null);
    if (!submitted) return;
    return doReset(submitted, submitted.fields.getTextInputValue('cle').trim());
  }

  if (action === 'mykey') {
    const licenses = db.getLicensesByDiscord(interaction.user.id);
    if (!licenses.length) return interaction.reply({ content: 'Tu n’as aucune clé. Utilise **Redeem**.', ephemeral: true });
    return interaction.reply({
      embeds: [
        baseEmbed(COLORS.purple)
          .setTitle('🔑 Tes licences')
          .setDescription(licenses.slice(0, 10).map((l) => {
            const p = db.getProductById(l.product_id);
            return `\`${keyMask(l.key)}\` • **${p?.name || '—'}** • ${db.licenseState(l)}${l.expires_at ? ` • ${discordTime(l.expires_at, 'R')}` : ''}`;
          }).join('\n'))
          .setFooter({ text: 'MIZAK PALACE • /mykey pour la liste complète' }),
      ],
      flags: MessageFlags.Ephemeral,
    });
  }

  if (action === 'status') {
    return interaction.reply({ embeds: [statusEmbed(db.listProducts())], flags: MessageFlags.Ephemeral });
  }

  if (action === 'stock') {
    const products = db.listProducts({ onlyVisible: true }).map((p) => ({ ...p, stock: db.stockCount(p.id) }));
    return interaction.reply({ embeds: [stockEmbed(products)], flags: MessageFlags.Ephemeral });
  }

  return interaction.reply({ content: 'Action inconnue.', ephemeral: true });
}

async function handlePollButton(interaction) {
  const [, , rawId, rawIndex] = interaction.customId.split(':');
  const poll = db.db.prepare('SELECT * FROM polls WHERE id = ?').get(Number(rawId));
  if (!poll) return interaction.reply({ content: 'Sondage introuvable.', ephemeral: true });
  if (poll.closed) return interaction.reply({ content: 'Ce sondage est terminé.', ephemeral: true });
  const index = Number(rawIndex);
  const options = JSON.parse(poll.options_json || '[]');
  if (!options[index]) return interaction.reply({ content: 'Option invalide.', ephemeral: true });
  db.db.prepare(
    'INSERT INTO poll_votes (poll_id, user_id, option_index, ts) VALUES (?, ?, ?, ?) ON CONFLICT(poll_id, user_id) DO UPDATE SET option_index = excluded.option_index, ts = excluded.ts'
  ).run(poll.id, interaction.user.id, index, new Date().toISOString());
  await updatePollMessage(interaction.client, poll.id);
  return interaction.reply({ content: `Vote enregistré : **${options[index]}**`, ephemeral: true });
}

function pollEmbed(poll) {
  const options = JSON.parse(poll.options_json || '[]');
  const votes = db.db.prepare('SELECT option_index, COUNT(*) AS c FROM poll_votes WHERE poll_id = ? GROUP BY option_index').all(poll.id);
  const counts = Object.fromEntries(votes.map((v) => [v.option_index, v.c]));
  const total = votes.reduce((sum, v) => sum + v.c, 0);
  const lines = options.map((opt, i) => `**${i + 1}.** ${opt} — ${counts[i] || 0} vote(s)\n${progressBar(counts[i] || 0, total || 1, 10)}`);
  return baseEmbed(COLORS.purple)
    .setTitle(`📊 ${poll.question}`)
    .setDescription(lines.join('\n\n'))
    .setFooter({ text: `MIZAK PALACE • ${total} vote(s)` });
}

function pollComponents(poll) {
  const options = JSON.parse(poll.options_json || '[]');
  const rows = [];
  for (let i = 0; i < options.length; i += 5) {
    rows.push(
      new ActionRowBuilder().addComponents(
        ...options.slice(i, i + 5).map((opt, j) =>
          new ButtonBuilder()
            .setCustomId(`poll:vote:${poll.id}:${i + j}`)
            .setLabel(`${i + j + 1}. ${opt}`.slice(0, 80))
            .setStyle(ButtonStyle.Secondary)
        )
      )
    );
  }
  return rows;
}

async function updatePollMessage(client, pollId) {
  const poll = db.db.prepare('SELECT * FROM polls WHERE id = ?').get(pollId);
  if (!poll?.message_id || !poll.channel_id) return;
  const channel = await client.channels.fetch(poll.channel_id).catch(() => null);
  const message = channel ? await channel.messages.fetch(poll.message_id).catch(() => null) : null;
  if (message) await message.edit({ embeds: [pollEmbed(poll)], components: pollComponents(poll) }).catch(() => {});
}

const HELP = {
  'Clés': ['/key gen', '/key info', '/key list', '/key ban', '/key reset-hwid', '/key freeze', '/key export'],
  'Stock': ['/stock add', '/stock remove', '/stock view', '/stock low-alert', '/stock export'],
  'Produits': ['/product add', '/product edit', '/product status', '/product info', '/product announce-update'],
  'Blacklist': ['/bl user-add', '/bl key-add', '/bl hwid-add', '/bl ip-add', '/bl list', '/bl check'],
  'Utilisateurs': ['/user info', '/user keys', '/user whois', '/user warn', '/user ban', '/user link'],
  'Giveaways': ['/giveaway create', '/giveaway drop', '/giveaway end', '/giveaway reroll', '/giveaway list', '/giveaway claim'],
  'Revendeurs': ['/reseller add', '/reseller gen', '/reseller balance', '/reseller stats'],
  'Tickets': ['/ticket setup', '/ticket close', '/ticket add', '/ticket claim', '/ticket transcript'],
  'Configuration': ['/config view', '/config log-channel', '/config maintenance', '/config backup', '/config restore'],
  'Client': ['/redeem', '/mykey', '/reset', '/mystatus', '/verify', '/support'],
  'Utilitaires': ['/utility panel', '/utility embed', '/utility announce', '/utility poll', '/utility stats', '/utility help', '/utility ping', '/utility vouch'],
};

const data = new SlashCommandBuilder()
  .setName('utility')
  .setDescription('Outils d’administration et panneaux')
  .setDMPermission(false)
  .addSubcommand((sc) =>
    sc.setName('panel').setDescription('Envoyer le panneau client permanent').addChannelOption((o) => o.setName('salon').setDescription('Salon').setRequired(false))
  )
  .addSubcommand((sc) =>
    sc
      .setName('embed')
      .setDescription('Créer un embed personnalisé')
      .addChannelOption((o) => o.setName('salon').setDescription('Salon cible').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc
      .setName('announce')
      .setDescription('Envoyer une annonce')
      .addChannelOption((o) => o.setName('salon').setDescription('Salon').setRequired(true))
      .addStringOption((o) => o.setName('message').setDescription('Message').setRequired(true).setMaxLength(2000))
      .addRoleOption((o) => o.setName('role').setDescription('Rôle à mentionner').setRequired(false))
      .addStringOption((o) => o.setName('titre').setDescription('Titre de l’embed').setRequired(false))
  )
  .addSubcommand((sc) =>
    sc
      .setName('poll')
      .setDescription('Créer un sondage à boutons')
      .addStringOption((o) => o.setName('question').setDescription('Question').setRequired(true).setMaxLength(200))
      .addStringOption((o) => o.setName('options').setDescription('Options séparées par des virgules').setRequired(true).setMaxLength(1000))
      .addChannelOption((o) => o.setName('salon').setDescription('Salon').setRequired(false))
  )
  .addSubcommand((sc) => sc.setName('stats').setDescription('Statistiques globales du bot'))
  .addSubcommand((sc) => sc.setName('help').setDescription('Aide par catégorie'))
  .addSubcommand((sc) => sc.setName('ping').setDescription('Latence et uptime'))
  .addSubcommand((sc) =>
    sc
      .setName('vouch')
      .setDescription('Laisser un avis sur un produit ou un service')
      .addUserOption((o) => o.setName('cible').setDescription('Membre concerné').setRequired(true))
      .addStringOption((o) => o.setName('texte').setDescription('Ton avis').setRequired(true).setMaxLength(1000))
  );

const handlers = {
  async panel(interaction) {
    const channel = interaction.options.getChannel('salon') || interaction.channel;
    if (!channel?.isTextBased?.()) return fail(interaction, 'Salon invalide.');
    await channel.send({ embeds: [panelEmbed()], components: panelComponents() });
    await sendLog(interaction.client, { action: 'utility.panel', actorId: interaction.user.id, target: channel.id, details: 'Panneau client envoyé.', severity: 'info' });
    return ok(interaction, 'Panneau envoyé', `Le panneau client est en ligne dans <#${channel.id}>.`);
  },

  async embed(interaction) {
    const channel = interaction.options.getChannel('salon');
    if (!channel?.isTextBased?.()) return fail(interaction, 'Salon invalide.');
    const modal = new ModalBuilder().setCustomId('utility:embed-modal').setTitle('Créer un embed');
    modal.addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('titre').setLabel('Titre').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(256)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('description').setLabel('Description').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(4000)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('couleur').setLabel('Couleur hex (ex: #8b5cf6)').setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(7))
    );
    await interaction.showModal(modal);
    const submitted = await interaction.awaitModalSubmit({ time: 300_000, filter: (i) => i.customId === 'utility:embed-modal' && i.user.id === interaction.user.id }).catch(() => null);
    if (!submitted) return;
    const title = submitted.fields.getTextInputValue('titre');
    const description = submitted.fields.getTextInputValue('description');
    const colorRaw = submitted.fields.getTextInputValue('couleur') || '#8b5cf6';
    const color = /^#[0-9a-f]{6}$/i.test(colorRaw) ? parseInt(colorRaw.slice(1), 16) : COLORS.purple;
    await channel.send({ embeds: [baseEmbed(color).setTitle(title).setDescription(description)] });
    await sendLog(interaction.client, { action: 'utility.embed', actorId: interaction.user.id, target: channel.id, details: 'Embed personnalisé envoyé.', severity: 'info' });
    return submitted.reply({ content: `✅ Embed envoyé dans <#${channel.id}>.`, ephemeral: true });
  },

  async announce(interaction) {
    const channel = interaction.options.getChannel('salon');
    const message = interaction.options.getString('message');
    const role = interaction.options.getRole('role');
    const title = interaction.options.getString('titre') || '📢 Annonce MIZAK PALACE';
    if (!channel?.isTextBased?.()) return fail(interaction, 'Salon invalide.');
    await channel.send({
      content: role ? `<@&${role.id}>` : undefined,
      embeds: [baseEmbed(COLORS.purple).setTitle(title).setDescription(message)],
    });
    await sendLog(interaction.client, { action: 'utility.announce', actorId: interaction.user.id, target: channel.id, details: message, severity: 'info' });
    return ok(interaction, 'Annonce envoyée', `L’annonce a été publiée dans <#${channel.id}>.`);
  },

  async poll(interaction) {
    const question = interaction.options.getString('question');
    const raw = interaction.options.getString('options');
    const channel = interaction.options.getChannel('salon') || interaction.channel;
    if (!channel?.isTextBased?.()) return fail(interaction, 'Salon invalide.');
    const options = raw.split(',').map((o) => o.trim()).filter(Boolean).slice(0, 10);
    if (options.length < 2) return fail(interaction, 'Il faut au moins 2 options séparées par des virgules.');
    const info = db.db
      .prepare('INSERT INTO polls (channel_id, question, options_json, created) VALUES (?, ?, ?, ?)')
      .run(channel.id, question, JSON.stringify(options), new Date().toISOString());
    const poll = db.db.prepare('SELECT * FROM polls WHERE id = ?').get(info.lastInsertRowid);
    const message = await channel.send({ embeds: [pollEmbed(poll)], components: pollComponents(poll) });
    db.db.prepare('UPDATE polls SET message_id = ? WHERE id = ?').run(message.id, poll.id);
    return ok(interaction, 'Sondage créé', `Le sondage est en ligne dans <#${channel.id}>.`);
  },

  async stats(interaction) {
    const stats = db.globalStats();
    const uptime = formatDuration(interaction.client.uptime || 0);
    const memory = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
    return reply(interaction, {
      embeds: [
        baseEmbed(COLORS.purple)
          .setTitle('📊 Statistiques MIZAK PALACE')
          .addFields(
            { name: 'Clés totales', value: String(stats.total), inline: true },
            { name: 'Actives', value: String(stats.active), inline: true },
            { name: 'Expirées', value: String(stats.expired), inline: true },
            { name: 'Bannies', value: String(stats.banned), inline: true },
            { name: 'Stock', value: String(stats.unused), inline: true },
            { name: 'Ventes du jour', value: String(stats.salesToday), inline: true },
            { name: 'Clients', value: String(stats.users), inline: true },
            { name: 'Giveaways actifs', value: String(stats.giveawaysActive), inline: true },
            { name: 'Tickets ouverts', value: String(stats.ticketsOpen), inline: true },
            { name: 'Uptime', value: uptime, inline: true },
            { name: 'Ping', value: `${interaction.client.ws.ping}ms`, inline: true },
            { name: 'Mémoire', value: `${memory} Mo`, inline: true }
          )
          .setFooter({ text: 'MIZAK PALACE • Statistiques en temps réel' }),
      ],
    });
  },

  async help(interaction) {
    const menu = new StringSelectMenuBuilder()
      .setCustomId('help:select')
      .setPlaceholder('Choisir une catégorie')
      .addOptions(Object.keys(HELP).map((cat) => new StringSelectMenuOptionBuilder().setLabel(cat).setValue(cat).setEmoji('📂')));
    const message = await interaction.reply({
      embeds: [baseEmbed(COLORS.purple).setTitle('📚 Aide MIZAK PALACE').setDescription('Sélectionne une catégorie pour voir les commandes.')],
      components: [new ActionRowBuilder().addComponents(menu)],
      flags: MessageFlags.Ephemeral,
      fetchReply: true,
    });
    const collector = message.createMessageComponentCollector({ filter: (i) => i.user.id === interaction.user.id && i.customId === 'help:select', time: 120_000 });
    collector.on('collect', async (i) => {
      const cat = i.values[0];
      await i.update({
        embeds: [
          baseEmbed(COLORS.purple)
            .setTitle(`📚 Aide — ${cat}`)
            .setDescription((HELP[cat] || []).map((cmd) => `\`${cmd}\``).join('\n')),
        ],
        components: [new ActionRowBuilder().addComponents(menu)],
      });
    });
  },

  async ping(interaction) {
    const start = Date.now();
    await db.db.prepare('SELECT 1').get();
    const dbLatency = Date.now() - start;
    return reply(interaction, {
      embeds: [
        baseEmbed(COLORS.success)
          .setTitle('🏓 Pong')
          .addFields(
            { name: 'WebSocket', value: `${interaction.client.ws.ping}ms`, inline: true },
            { name: 'Base SQLite', value: `${dbLatency}ms`, inline: true },
            { name: 'Uptime', value: formatDuration(interaction.client.uptime || 0), inline: true }
          ),
      ],
    });
  },

  async vouch(interaction) {
    const target = interaction.options.getUser('cible');
    const text = interaction.options.getString('texte');
    if (target.id === interaction.user.id) return fail(interaction, 'Tu ne peux pas te laisser un avis à toi-même.');
    const channelId = db.getSetting('vouch_channel');
    if (!channelId) return fail(interaction, 'Le salon des avis n’est pas configuré.');
    const channel = await interaction.client.channels.fetch(channelId).catch(() => null);
    if (!channel?.isTextBased?.()) return fail(interaction, 'Salon des avis introuvable.');
    db.addVouch(interaction.user.id, target.id, text);
    await channel.send({
      embeds: [
        baseEmbed(COLORS.success)
          .setTitle('⭐ Nouvel avis client')
          .setDescription(text)
          .addFields(
            { name: 'Auteur', value: `<@${interaction.user.id}>`, inline: true },
            { name: 'Concernant', value: `<@${target.id}>`, inline: true }
          ),
      ],
    });
    await sendLog(interaction.client, { action: 'utility.vouch', actorId: interaction.user.id, target: target.id, details: text, severity: 'info' });
    return ok(interaction, 'Merci pour ton avis', 'Ton vouch a été publié.');
  },
};

module.exports = {
  data,
  level: 'CLIENT',
  cooldown: 3,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    if (['panel', 'embed', 'announce', 'poll'].includes(sub)) {
      const allowed = await requireLevel(interaction, 'ADMIN');
      if (!allowed) return;
    }
    if (sub === 'stats') {
      const allowed = await requireLevel(interaction, 'SUPPORT');
      if (!allowed) return;
    }
    const handler = handlers[sub];
    if (!handler) throw new Error(`Sous-commande /utility ${sub} non implémentée.`);
    return handler(interaction);
  },
  handleButton,
  handlePollButton,
  updatePollMessage,
};
