'use strict';

const { SlashCommandBuilder, AttachmentBuilder } = require('discord.js');
const db = require('../../db');
const { paginate } = require('../lib/pagination');
const {
  reply,
  ok,
  fail,
  confirm,
  parseDurationDays,
  autocompleteProducts,
  getProductFromOption,
  sendLog,
  chunk,
  formatMoney,
} = require('../lib/helpers');
const { baseEmbed, COLORS, discordTime } = require('../lib/embeds');
const { requireLevel, getLevel, LEVELS } = require('../lib/perms');

function addUser(sc, required = false) {
  return sc.addUserOption((o) => o.setName('utilisateur').setDescription('Revendeur').setRequired(required));
}
function addProduct(sc) {
  return sc.addStringOption((o) => o.setName('produit').setDescription('Produit').setAutocomplete(true).setRequired(true));
}

const data = new SlashCommandBuilder()
  .setName('reseller')
  .setDescription('Gestion des revendeurs et de leurs crédits')
  .setDMPermission(false)
  .addSubcommand((sc) =>
    addUser(sc, true)
      .setName('add')
      .setDescription('Ajouter un revendeur')
      .addIntegerOption((o) => o.setName('credits').setDescription('Crédits initiaux').setMinValue(0).setRequired(false))
  )
  .addSubcommand((sc) => addUser(sc, true).setName('remove').setDescription('Retirer un revendeur'))
  .addSubcommand((sc) =>
    addUser(sc, true)
      .setName('credits-add')
      .setDescription('Ajouter des crédits à un revendeur')
      .addIntegerOption((o) => o.setName('montant').setDescription('Crédits à ajouter').setMinValue(1).setRequired(true))
  )
  .addSubcommand((sc) =>
    addUser(sc, true)
      .setName('credits-set')
      .setDescription('Définir le solde de crédits d’un revendeur')
      .addIntegerOption((o) => o.setName('montant').setDescription('Nouveau solde').setMinValue(0).setRequired(true))
  )
  .addSubcommand((sc) => addUser(sc).setName('balance').setDescription('Afficher le solde de crédits'))
  .addSubcommand((sc) =>
    addProduct(
      sc
        .setName('gen')
        .setDescription('Générer des clés avec ses crédits')
        .addStringOption((o) => o.setName('duree').setDescription('Durée (ex: 7j, 30j)').setRequired(true))
        .addIntegerOption((o) => o.setName('quantite').setDescription('Nombre de clés').setMinValue(1).setMaxValue(100).setRequired(true))
        .addUserOption((o) => o.setName('utilisateur').setDescription('Revendeur ciblé (OWNER uniquement)').setRequired(false))
    )
  )
  .addSubcommand((sc) => addUser(sc).setName('stats').setDescription('Statistiques d’un revendeur'))
  .addSubcommand((sc) => sc.setName('list').setDescription('Lister les revendeurs'));

function costForDays(days) {
  const rounded = Math.max(0, Math.round(Number(days) || 0));
  const key = `reseller_cost_${rounded}`;
  const fallback = rounded === 0 ? 10 : Math.max(1, Math.ceil(rounded / 7));
  return Math.max(1, Number(db.getSetting(key, fallback)) || fallback);
}

function resolveTarget(interaction) {
  const selected = interaction.options.getUser('utilisateur');
  if (selected) return selected;
  return interaction.user;
}

const handlers = {
  async add(interaction) {
    const user = interaction.options.getUser('utilisateur');
    const credits = interaction.options.getInteger('credits') || 0;
    if (db.getReseller(user.id)) return fail(interaction, 'Ce revendeur existe déjà.');
    db.addReseller(user.id, credits);
    await sendLog(interaction.client, { action: 'reseller.add', actorId: interaction.user.id, target: user.id, details: `Revendeur ajouté avec ${credits} crédit(s).`, severity: 'success' });
    return ok(interaction, 'Revendeur ajouté', `<@${user.id}> est maintenant revendeur.`, [
      { name: 'Crédits', value: String(credits), inline: true },
    ]);
  },

  async remove(interaction) {
    const user = interaction.options.getUser('utilisateur');
    if (!db.getReseller(user.id)) return fail(interaction, 'Revendeur introuvable.');
    const accepted = await confirm(interaction, {
      title: 'Retirer le revendeur',
      description: `Retirer <@${user.id}> de la liste des revendeurs ? Son solde sera perdu.`,
      confirmLabel: 'Retirer',
    });
    if (!accepted) return;
    db.removeReseller(user.id);
    await sendLog(interaction.client, { action: 'reseller.remove', actorId: interaction.user.id, target: user.id, details: 'Revendeur retiré.', severity: 'warning' });
    return interaction.editReply({ embeds: [baseEmbed(COLORS.success).setTitle('✅ Revendeur retiré').setDescription(`<@${user.id}> n’est plus revendeur.`)] });
  },

  async 'credits-add'(interaction) {
    const user = interaction.options.getUser('utilisateur');
    const amount = interaction.options.getInteger('montant');
    if (!db.getReseller(user.id)) return fail(interaction, 'Revendeur introuvable.');
    const res = db.addResellerCredits(user.id, amount);
    db.resellerLog(user.id, 'credits_add', amount);
    await sendLog(interaction.client, { action: 'reseller.credits_add', actorId: interaction.user.id, target: user.id, details: `+${amount} crédit(s).`, severity: 'info' });
    return ok(interaction, 'Crédits ajoutés', `<@${user.id}> a maintenant **${res.credits}** crédit(s).`);
  },

  async 'credits-set'(interaction) {
    const user = interaction.options.getUser('utilisateur');
    const amount = interaction.options.getInteger('montant');
    if (!db.getReseller(user.id)) return fail(interaction, 'Revendeur introuvable.');
    const res = db.setResellerCredits(user.id, amount);
    db.resellerLog(user.id, 'credits_set', amount);
    await sendLog(interaction.client, { action: 'reseller.credits_set', actorId: interaction.user.id, target: user.id, details: `Solde défini à ${amount}.`, severity: 'warning' });
    return ok(interaction, 'Solde mis à jour', `<@${user.id}> a maintenant **${res.credits}** crédit(s).`);
  },

  async balance(interaction) {
    const target = resolveTarget(interaction);
    if (target.id !== interaction.user.id && getLevel(interaction.member, interaction.user) < LEVELS.OWNER) {
      return fail(interaction, 'Tu ne peux consulter que ton propre solde.');
    }
    const res = db.getReseller(target.id);
    if (!res) return fail(interaction, 'Revendeur introuvable.');
    return reply(interaction, {
      embeds: [
        baseEmbed(COLORS.purple)
          .setTitle('💳 Solde revendeur')
          .setDescription(`<@${target.id}> possède **${res.credits}** crédit(s).`)
          .addFields(
            { name: 'Total généré', value: String(res.total_generated || 0), inline: true },
            { name: 'Depuis', value: discordTime(res.created, 'f'), inline: true }
          ),
      ],
    });
  },

  async gen(interaction) {
    const target = resolveTarget(interaction);
    if (target.id !== interaction.user.id && getLevel(interaction.member, interaction.user) < LEVELS.OWNER) {
      return fail(interaction, 'Seul un OWNER peut générer pour un autre revendeur.');
    }
    const reseller = db.getReseller(target.id);
    if (!reseller) return fail(interaction, 'Ce compte n’est pas revendeur.');
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    const days = parseDurationDays(interaction.options.getString('duree'), 30);
    const quantity = interaction.options.getInteger('quantite');
    const unitCost = costForDays(days);
    const totalCost = unitCost * quantity;
    if (reseller.credits < totalCost) {
      return fail(interaction, `Crédits insuffisants : **${reseller.credits}** disponibles, **${totalCost}** requis (${unitCost}/clé).`);
    }

    const consumed = db.consumeCredits(target.id, totalCost, 'generate', quantity);
    if (!consumed.ok) return fail(interaction, consumed.message);

    let keys;
    try {
      keys = db.createKeys(product.id, days, quantity, target.id, `Revendeur ${target.id}`);
      const update = db.db.prepare('UPDATE licenses SET owner_reseller_id = ? WHERE key = ?');
      const tx = db.db.transaction(() => keys.forEach((key) => update.run(target.id, key)));
      tx();
    } catch (err) {
      db.addResellerCredits(target.id, totalCost);
      db.resellerLog(target.id, 'refund', totalCost);
      return fail(interaction, `Erreur de génération : ${err.message}. Crédits remboursés.`);
    }

    await sendLog(interaction.client, {
      action: 'reseller.gen',
      actorId: interaction.user.id,
      target: target.id,
      details: `${keys.length} clé(s) ${product.name} (${days}j) générées. Coût : ${totalCost} crédit(s).`,
      severity: 'success',
    });
    const file = new AttachmentBuilder(Buffer.from(keys.join('\n'), 'utf8'), { name: `mizak-reseller-${target.id}-${Date.now()}.txt` });
    return reply(interaction, {
      embeds: [
        baseEmbed(COLORS.success)
          .setTitle('🔑 Clés revendeur générées')
          .setDescription(
            [
              `**Produit :** ${product.name}`,
              `**Durée :** ${days === 0 ? 'À vie' : `${days} jour(s)`}`,
              `**Quantité :** ${keys.length}`,
              `**Coût :** ${totalCost} crédit(s) (${unitCost}/clé)`,
              `**Solde restant :** ${db.getReseller(target.id).credits}`,
              '',
              'Les clés sont dans le fichier ci-joint. Ce message est éphémère.',
            ].join('\n')
          ),
      ],
      files: [file],
    });
  },

  async stats(interaction) {
    const target = resolveTarget(interaction);
    if (target.id !== interaction.user.id && getLevel(interaction.member, interaction.user) < LEVELS.OWNER) {
      return fail(interaction, 'Tu ne peux consulter que tes propres statistiques.');
    }
    const res = db.getReseller(target.id);
    if (!res) return fail(interaction, 'Revendeur introuvable.');
    const logs = db.db.prepare('SELECT * FROM reseller_log WHERE reseller_id = ? ORDER BY id DESC LIMIT 10').all(target.id);
    const keys = db.db.prepare('SELECT COUNT(*) AS c FROM licenses WHERE owner_reseller_id = ?').get(target.id).c;
    return reply(interaction, {
      embeds: [
        baseEmbed(COLORS.purple)
          .setTitle('📊 Statistiques revendeur')
          .setDescription(`<@${target.id}>`)
          .addFields(
            { name: 'Crédits', value: String(res.credits), inline: true },
            { name: 'Clés générées', value: String(keys), inline: true },
            { name: 'Total crédits utilisés', value: String(res.total_generated || 0), inline: true },
            { name: 'Depuis', value: discordTime(res.created, 'f'), inline: true },
            { name: 'Dernières opérations', value: logs.length ? logs.map((l) => `• ${l.action} ${l.amount > 0 ? '+' : ''}${l.amount} — ${discordTime(l.ts, 'R')}`).join('\n') : 'Aucune', inline: false }
          ),
      ],
    });
  },

  async list(interaction) {
    const rows = db.db.prepare('SELECT * FROM resellers ORDER BY credits DESC').all();
    if (!rows.length) return fail(interaction, 'Aucun revendeur.');
    const pages = chunk(rows, 10).map((slice) =>
      baseEmbed(COLORS.purple)
        .setTitle('💼 Revendeurs MIZAK PALACE')
        .setDescription(slice.map((r) => `<@${r.user_id}> • **${r.credits}** crédit(s) • ${r.total_generated || 0} générée(s)`).join('\n'))
        .setFooter({ text: `MIZAK PALACE • ${rows.length} revendeur(s)` })
    );
    return paginate(interaction, pages);
  },
};

const OWNER_SUBS = new Set(['add', 'remove', 'credits-add', 'credits-set', 'list']);

module.exports = {
  data,
  level: 'RESELLER',
  cooldown: 3,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    if (OWNER_SUBS.has(sub)) {
      const allowed = await requireLevel(interaction, 'OWNER');
      if (!allowed) return;
    }
    const handler = handlers[sub];
    if (!handler) throw new Error(`Sous-commande /reseller ${sub} non implémentée.`);
    return handler(interaction);
  },
  async autocomplete(interaction) {
    if (interaction.options.getFocused(true).name === 'produit') return autocompleteProducts(interaction);
    return interaction.respond([]);
  },
};
