'use strict';

const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const db = require('../../db');
const giveaways = require('../lib/giveaways');
const { paginate } = require('../lib/pagination');
const {
  reply,
  ok,
  fail,
  confirm,
  parseDurationDays,
  parseDuration,
  parseMultipliers,
  autocompleteProducts,
  autocompleteLicenses,
  autocompleteGiveaways,
  getProductFromOption,
  sendLog,
  chunk,
} = require('../lib/helpers');
const { baseEmbed, COLORS, discordTime, truncate } = require('../lib/embeds');

function addPrizeOptions(sc, withDuration = true) {
  sc.addStringOption((o) =>
    o
      .setName('prix')
      .setDescription('Type de prix')
      .setRequired(true)
      .addChoices({ name: 'Produit (clé du stock)', value: 'product' }, { name: 'Clé existante', value: 'key' })
  )
    .addStringOption((o) => o.setName('produit').setDescription('Produit à gagner').setAutocomplete(true).setRequired(false))
    .addStringOption((o) => o.setName('cle').setDescription('Clé à gagner').setAutocomplete(true).setRequired(false));
  if (withDuration) sc.addStringOption((o) => o.setName('duree').setDescription('Durée (ex: 2h, 1j, 7j)').setRequired(true));
  return sc;
}

function addRequirements(sc) {
  return sc
    .addRoleOption((o) => o.setName('role_requis').setDescription('Rôle obligatoire').setRequired(false))
    .addRoleOption((o) => o.setName('role_interdit').setDescription('Rôle interdit').setRequired(false))
    .addIntegerOption((o) => o.setName('age_compte').setDescription('Âge minimum du compte Discord (jours)').setMinValue(0).setMaxValue(3650).setRequired(false))
    .addIntegerOption((o) => o.setName('anciennete').setDescription('Ancienneté minimum sur le serveur (jours)').setMinValue(0).setMaxValue(3650).setRequired(false))
    .addStringOption((o) => o.setName('multiplicateurs').setDescription('Ex: 123456789012345678:x3,987654321098765432:x2').setRequired(false));
}

function addGiveawayId(sc) {
  return sc.addStringOption((o) => o.setName('giveaway').setDescription('Giveaway').setAutocomplete(true).setRequired(true));
}

const data = new SlashCommandBuilder()
  .setName('giveaway')
  .setDescription('Système complet de giveaways')
  .setDMPermission(false)
  .addSubcommand((sc) =>
    addRequirements(
      addPrizeOptions(
        sc
          .setName('create')
          .setDescription('Créer un giveaway')
          .addIntegerOption((o) => o.setName('gagnants').setDescription('Nombre de gagnants').setMinValue(1).setMaxValue(50).setRequired(false))
          .addChannelOption((o) => o.setName('salon').setDescription('Salon du giveaway').setRequired(false))
          .addIntegerOption((o) => o.setName('claim_heures').setDescription('Délai de réclamation en heures').setMinValue(1).setMaxValue(720).setRequired(false))
          .addStringOption((o) => o.setName('titre').setDescription('Titre personnalisé').setRequired(false))
          .addStringOption((o) => o.setName('description').setDescription('Description').setRequired(false))
      )
    )
  )
  .addSubcommand((sc) =>
    addPrizeOptions(
      sc
        .setName('drop')
        .setDescription('Drop instantané : le premier qui clique gagne')
        .addChannelOption((o) => o.setName('salon').setDescription('Salon du drop').setRequired(false))
        .addStringOption((o) => o.setName('titre').setDescription('Titre').setRequired(false)),
      false
    )
  )
  .addSubcommand((sc) => addGiveawayId(sc).setName('end').setDescription('Terminer un giveaway immédiatement'))
  .addSubcommand((sc) =>
    addGiveawayId(sc)
      .setName('reroll')
      .setDescription('Tirer un nouveau gagnant')
      .addBooleanOption((o) => o.setName('garder_ancien').setDescription('Conserver l’ancien gagnant').setRequired(false))
  )
  .addSubcommand((sc) => addGiveawayId(sc).setName('cancel').setDescription('Annuler un giveaway'))
  .addSubcommand((sc) =>
    addGiveawayId(sc)
      .setName('edit')
      .setDescription('Modifier un giveaway')
      .addStringOption((o) =>
        o
          .setName('champ')
          .setDescription('Champ à modifier')
          .setRequired(true)
          .addChoices(
            { name: 'Titre', value: 'title' },
            { name: 'Description', value: 'description' },
            { name: 'Durée', value: 'days' },
            { name: 'Gagnants', value: 'winners' },
            { name: 'Clé', value: 'key' },
            { name: 'Produit', value: 'product' }
          )
      )
      .addStringOption((o) => o.setName('valeur').setDescription('Nouvelle valeur').setRequired(true))
  )
  .addSubcommand((sc) => addGiveawayId(sc).setName('pause').setDescription('Mettre un giveaway en pause'))
  .addSubcommand((sc) => addGiveawayId(sc).setName('resume').setDescription('Reprendre un giveaway en pause'))
  .addSubcommand((sc) =>
    sc
      .setName('list')
      .setDescription('Lister les giveaways')
      .addStringOption((o) =>
        o
          .setName('statut')
          .setDescription('Filtrer par statut')
          .setRequired(false)
          .addChoices(
            { name: 'Tous', value: 'all' },
            { name: 'Actifs', value: 'active' },
            { name: 'En pause', value: 'paused' },
            { name: 'Programmés', value: 'scheduled' },
            { name: 'Terminés', value: 'ended' },
            { name: 'Annulés', value: 'cancelled' }
          )
      )
  )
  .addSubcommand((sc) => addGiveawayId(sc).setName('entries').setDescription('Voir les participants'))
  .addSubcommand((sc) => addGiveawayId(sc).setName('winners').setDescription('Voir les gagnants'))
  .addSubcommand((sc) => addGiveawayId(sc).setName('delete').setDescription('Supprimer un giveaway et son message'))
  .addSubcommand((sc) =>
    sc
      .setName('bl-add')
      .setDescription('Exclure un utilisateur des giveaways')
      .addUserOption((o) => o.setName('utilisateur').setDescription('Utilisateur').setRequired(true))
      .addStringOption((o) => o.setName('raison').setDescription('Raison').setRequired(false))
  )
  .addSubcommand((sc) =>
    sc
      .setName('bl-remove')
      .setDescription('Réautoriser un utilisateur exclu des giveaways')
      .addUserOption((o) => o.setName('utilisateur').setDescription('Utilisateur').setRequired(true))
  )
  .addSubcommand((sc) =>
    addRequirements(
      addPrizeOptions(
        sc
          .setName('schedule')
          .setDescription('Programmer un giveaway')
          .addStringOption((o) => o.setName('debut').setDescription('Dans 2h ou date ISO (2026-12-01T20:00:00)').setRequired(true))
          .addIntegerOption((o) => o.setName('gagnants').setDescription('Nombre de gagnants').setMinValue(1).setMaxValue(50).setRequired(false))
          .addChannelOption((o) => o.setName('salon').setDescription('Salon du giveaway').setRequired(false))
          .addIntegerOption((o) => o.setName('claim_heures').setDescription('Délai de réclamation en heures').setMinValue(1).setMaxValue(720).setRequired(false))
          .addStringOption((o) => o.setName('titre').setDescription('Titre personnalisé').setRequired(false))
      )
    )
  )
  .addSubcommand((sc) => addGiveawayId(sc).setName('claim').setDescription('Réclamer son prix de giveaway'));

async function buildFromOptions(interaction, startTs = null) {
  const prizeType = interaction.options.getString('prix');
  const product = getProductFromOption(interaction);
  const key = interaction.options.getString('cle');
  if (prizeType === 'product' && !product) return { error: 'Sélectionne un produit valide.' };
  if (prizeType === 'key' && !key) return { error: 'Indique une clé valide.' };
  if (prizeType === 'key' && !db.findLicenseByKey(key)) return { error: 'Cette clé n’existe pas dans la base.' };
  if (prizeType === 'product' && db.stockCount(product.id) === 0) {
    // On autorise, mais on prévient : le giveaway passera en attente de stock.
  }

  const channel = interaction.options.getChannel('salon') || interaction.channel;
  if (!channel?.isTextBased?.()) return { error: 'Salon invalide.' };
  const durationRaw = interaction.options.getString('duree') || '1j';
  const days = parseDurationDays(durationRaw, 1);
  const winners = interaction.options.getInteger('gagnants') || 1;
  const requirements = {
    requiredRole: interaction.options.getRole('role_requis')?.id || null,
    forbiddenRole: interaction.options.getRole('role_interdit')?.id || null,
    minAccountAgeDays: interaction.options.getInteger('age_compte') || 0,
    minMemberDays: interaction.options.getInteger('anciennete') || 0,
  };
  const multipliers = parseMultipliers(interaction.options.getString('multiplicateurs'));
  const claimHours = interaction.options.getInteger('claim_heures') || Number(db.getSetting('giveaway_claim_hours', 24)) || 24;
  const title = interaction.options.getString('titre');
  const description = interaction.options.getString('description');

  const gw = await giveaways.createGiveaway(interaction.client, {
    channelId: channel.id,
    guildId: interaction.guildId,
    hostId: interaction.user.id,
    prizeType,
    prizeValue: prizeType === 'key' ? key : product?.name,
    productId: prizeType === 'product' ? product?.id : null,
    days,
    winners,
    requirements,
    multipliers,
    startTs: startTs || null,
    claimHours,
    title,
    description,
  });
  return { gw, product };
}

const handlers = {
  async create(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const { gw, product, error } = await buildFromOptions(interaction);
    if (error) return fail(interaction, error);
    await sendLog(interaction.client, {
      action: 'giveaway.create',
      actorId: interaction.user.id,
      target: `#${gw.id}`,
      details: `Giveaway créé : ${giveaways.prizeLabel(gw)} • ${gw.winners} gagnant(s) • ${gw.days}j.`,
      severity: 'success',
    });
    return reply(interaction, {
      embeds: [
        baseEmbed(COLORS.success)
          .setTitle('🎉 Giveaway créé')
          .setDescription(
            [
              `**Giveaway :** #${gw.id}`,
              `**Prix :** ${giveaways.prizeLabel(gw)}`,
              `**Salon :** <#${gw.channel_id}>`,
              `**Fin :** ${discordTime(gw.end_ts, 'f')} (${discordTime(gw.end_ts, 'R')})`,
              product && db.stockCount(product.id) === 0 ? '\n⚠️ Stock actuellement vide : le giveaway sera mis en attente de restock à la fin.' : '',
            ].join('\n')
          ),
      ],
    });
  },

  async drop(interaction) {
    const prizeType = interaction.options.getString('prix');
    const product = getProductFromOption(interaction);
    const key = interaction.options.getString('cle');
    if (prizeType === 'product' && !product) return fail(interaction, 'Produit invalide.');
    if (prizeType === 'key' && (!key || !db.findLicenseByKey(key))) return fail(interaction, 'Clé invalide.');
    const channel = interaction.options.getChannel('salon') || interaction.channel;
    if (!channel?.isTextBased?.()) return fail(interaction, 'Salon invalide.');
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const gw = await giveaways.createGiveaway(interaction.client, {
      channelId: channel.id,
      guildId: interaction.guildId,
      hostId: interaction.user.id,
      prizeType,
      prizeValue: prizeType === 'key' ? key : product?.name,
      productId: prizeType === 'product' ? product?.id : null,
      days: 0.01,
      winners: 1,
      drop: true,
      title: interaction.options.getString('titre') || 'Drop instantané',
    });
    await sendLog(interaction.client, {
      action: 'giveaway.drop_create',
      actorId: interaction.user.id,
      target: `#${gw.id}`,
      details: `Drop instantané : ${giveaways.prizeLabel(gw)}.`,
      severity: 'info',
    });
    return reply(interaction, {
      embeds: [baseEmbed(COLORS.success).setTitle('⚡ Drop lancé').setDescription(`Le drop est en ligne dans <#${channel.id}> !`)],
    });
  },

  async end(interaction) {
    const id = Number(interaction.options.getString('giveaway'));
    const accepted = await confirm(interaction, {
      title: 'Terminer le giveaway',
      description: `Terminer immédiatement le giveaway #${id} et tirer les gagnants ?`,
      confirmLabel: 'Terminer',
      danger: false,
    });
    if (!accepted) return;
    const result = await giveaways.endGiveaway(interaction.client, id, { manual: true, reason: 'manuel' });
    if (!result.ok) return interaction.editReply({ embeds: [baseEmbed(COLORS.danger).setTitle('❌ Impossible de terminer').setDescription(result.message)] });
    return interaction.editReply({
      embeds: [
        baseEmbed(COLORS.success)
          .setTitle('🏁 Giveaway terminé')
          .setDescription(result.winners.length ? `Gagnant(s) : ${result.winners.map((w) => `<@${w.userId}>`).join(', ')}\nLes clés ont été envoyées en DM.` : 'Aucun participant.'),
      ],
    });
  },

  async reroll(interaction) {
    const id = Number(interaction.options.getString('giveaway'));
    const keep = interaction.options.getBoolean('garder_ancien') || false;
    const result = await giveaways.rerollGiveaway(interaction.client, id, { keepOld: keep });
    if (!result.ok) return fail(interaction, result.message);
    return ok(interaction, 'Reroll effectué', `Nouveau gagnant : <@${result.winner.userId}>. La clé a été envoyée en DM.`);
  },

  async cancel(interaction) {
    const id = Number(interaction.options.getString('giveaway'));
    const accepted = await confirm(interaction, {
      title: 'Annuler le giveaway',
      description: `Annuler le giveaway #${id} ? Les participants ne pourront plus participer.`,
      confirmLabel: 'Annuler le giveaway',
    });
    if (!accepted) return;
    const result = await giveaways.cancelGiveaway(interaction.client, id);
    if (!result.ok) return interaction.editReply({ embeds: [baseEmbed(COLORS.danger).setTitle('❌ Erreur').setDescription(result.message)] });
    return interaction.editReply({ embeds: [baseEmbed(COLORS.success).setTitle('✅ Giveaway annulé').setDescription(`Le giveaway #${id} a été annulé.`)] });
  },

  async edit(interaction) {
    const id = Number(interaction.options.getString('giveaway'));
    const field = interaction.options.getString('champ');
    const value = interaction.options.getString('valeur');
    const patch = {};
    if (field === 'title') patch.title = value;
    else if (field === 'description') patch.description = value;
    else if (field === 'days') patch.days = parseDurationDays(value, 1);
    else if (field === 'winners') patch.winners = Math.max(1, Math.min(50, Number(value) || 1));
    else if (field === 'key') {
      if (!db.findLicenseByKey(value)) return fail(interaction, 'Clé introuvable.');
      patch.prize_type = 'key';
      patch.prize_value = value;
      patch.product_id = null;
    } else if (field === 'product') {
      const product = db.getProduct(value);
      if (!product) return fail(interaction, 'Produit introuvable.');
      patch.prize_type = 'product';
      patch.product_id = product.id;
      patch.prize_value = product.name;
    }
    const result = await giveaways.editGiveaway(interaction.client, id, patch);
    if (!result.ok) return fail(interaction, result.message);
    return ok(interaction, 'Giveaway modifié', `Le giveaway #${id} a été mis à jour.`);
  },

  async pause(interaction) {
    const id = Number(interaction.options.getString('giveaway'));
    const result = await giveaways.pauseGiveaway(interaction.client, id);
    if (!result.ok) return fail(interaction, result.message);
    return ok(interaction, 'Giveaway en pause', `Le giveaway #${id} est en pause. Le temps restant est suspendu.`);
  },

  async resume(interaction) {
    const id = Number(interaction.options.getString('giveaway'));
    const result = await giveaways.resumeGiveaway(interaction.client, id);
    if (!result.ok) return fail(interaction, result.message);
    return ok(interaction, 'Giveaway repris', `Le giveaway #${id} est de nouveau actif.`);
  },

  async list(interaction) {
    const status = interaction.options.getString('statut') || 'all';
    const rows = status === 'all'
      ? db.db.prepare('SELECT * FROM giveaways ORDER BY id DESC LIMIT 500').all()
      : db.db.prepare('SELECT * FROM giveaways WHERE status = ? ORDER BY id DESC LIMIT 500').all(status);
    if (!rows.length) return fail(interaction, 'Aucun giveaway.');
    const pages = chunk(rows, 8).map((slice) =>
      baseEmbed(COLORS.purple)
        .setTitle('🎁 Giveaways')
        .setDescription(
          slice
            .map((g) => `**#${g.id}** • ${giveaways.prizeLabel(g)} • ${g.status} • ${g.winners} gagnant(s) • fin ${discordTime(g.end_ts, 'R')}`)
            .join('\n')
        )
        .setFooter({ text: `MIZAK PALACE • ${rows.length} giveaway(s)` })
    );
    return paginate(interaction, pages);
  },

  async entries(interaction) {
    const id = Number(interaction.options.getString('giveaway'));
    const gw = giveaways.getGiveaway(id);
    if (!gw) return fail(interaction, 'Giveaway introuvable.');
    const entries = giveaways.getEntries(id);
    if (!entries.length) return fail(interaction, 'Aucun participant.');
    const pages = chunk(entries, 10).map((slice) =>
      baseEmbed(COLORS.purple)
        .setTitle(`👥 Participants — giveaway #${id}`)
        .setDescription(slice.map((e) => `<@${e.user_id}> • **${e.entries}** entrée(s) • ${discordTime(e.ts, 'R')}`).join('\n'))
        .setFooter({ text: `MIZAK PALACE • ${entries.length} participant(s)` })
    );
    return paginate(interaction, pages);
  },

  async winners(interaction) {
    const id = Number(interaction.options.getString('giveaway'));
    const gw = giveaways.getGiveaway(id);
    if (!gw) return fail(interaction, 'Giveaway introuvable.');
    const winners = giveaways.json(gw.winners_json, []);
    if (!winners.length) return fail(interaction, 'Aucun gagnant pour le moment.');
    const embed = baseEmbed(COLORS.gold)
      .setTitle(`🏆 Gagnants — giveaway #${id}`)
      .setDescription(
        winners
          .map((w) => `<@${w.userId}> • ${w.claimed ? '✅ réclamé' : w.expired ? '⌛ expiré' : '⏳ en attente'} • clé envoyée en DM`)
          .join('\n')
      );
    return interaction.reply({ embeds: [embed], flags: 64 });
  },

  async delete(interaction) {
    const id = Number(interaction.options.getString('giveaway'));
    const accepted = await confirm(interaction, {
      title: 'Supprimer le giveaway',
      description: `Supprimer définitivement le giveaway #${id} et son message ?`,
      confirmLabel: 'Supprimer',
    });
    if (!accepted) return;
    const result = await giveaways.deleteGiveaway(interaction.client, id);
    if (!result.ok) return interaction.editReply({ embeds: [baseEmbed(COLORS.danger).setTitle('❌ Erreur').setDescription(result.message)] });
    return interaction.editReply({ embeds: [baseEmbed(COLORS.success).setTitle('🗑️ Giveaway supprimé').setDescription(`Le giveaway #${id} a été supprimé.`)] });
  },

  async 'bl-add'(interaction) {
    const user = interaction.options.getUser('utilisateur');
    const reason = interaction.options.getString('raison') || 'Exclu des giveaways';
    db.db.prepare('INSERT INTO giveaway_blacklist (user_id, reason) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET reason = excluded.reason').run(user.id, reason);
    await sendLog(interaction.client, { action: 'giveaway.bl_add', actorId: interaction.user.id, target: user.id, details: reason, severity: 'warning' });
    return ok(interaction, 'Utilisateur exclu', `<@${user.id}> ne peut plus participer aux giveaways.`);
  },

  async 'bl-remove'(interaction) {
    const user = interaction.options.getUser('utilisateur');
    db.db.prepare('DELETE FROM giveaway_blacklist WHERE user_id = ?').run(user.id);
    await sendLog(interaction.client, { action: 'giveaway.bl_remove', actorId: interaction.user.id, target: user.id, details: 'Exclusion giveaway retirée.', severity: 'success' });
    return ok(interaction, 'Exclusion retirée', `<@${user.id}> peut de nouveau participer.`);
  },

  async schedule(interaction) {
    const raw = interaction.options.getString('debut');
    let startTs;
    const ms = parseDuration(raw);
    if (ms != null) startTs = Date.now() + ms;
    else {
      const parsed = Date.parse(raw);
      if (Number.isNaN(parsed)) return fail(interaction, 'Date invalide. Utilise `2h`, `1j` ou une date ISO.');
      startTs = parsed;
    }
    if (startTs <= Date.now() + 5000) return fail(interaction, 'La date de début doit être dans le futur.');
    const { gw, error } = await buildFromOptions(interaction, startTs);
    if (error) return fail(interaction, error);
    await sendLog(interaction.client, {
      action: 'giveaway.schedule',
      actorId: interaction.user.id,
      target: `#${gw.id}`,
      details: `Giveaway programmé pour ${new Date(startTs).toISOString()}.`,
      severity: 'info',
    });
    return ok(interaction, 'Giveaway programmé', `Le giveaway #${gw.id} démarrera ${discordTime(startTs, 'R')} (${discordTime(startTs, 'f')}).`);
  },

  async claim(interaction) {
    const id = Number(interaction.options.getString('giveaway'));
    const result = await giveaways.claimPrize(interaction, id);
    if (!result.ok) return fail(interaction, result.message);
    return ok(interaction, 'Prix réclamé', result.message);
  },
};

module.exports = {
  data,
  level: 'ADMIN',
  cooldown: 3,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const handler = handlers[sub];
    if (!handler) throw new Error(`Sous-commande /giveaway ${sub} non implémentée.`);
    return handler(interaction);
  },
  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name === 'produit') return autocompleteProducts(interaction);
    if (focused.name === 'cle') return autocompleteLicenses(interaction);
    if (focused.name === 'giveaway') return autocompleteGiveaways(interaction);
    return interaction.respond([]);
  },
};
