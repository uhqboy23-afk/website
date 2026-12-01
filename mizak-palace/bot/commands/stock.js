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
} = require('../lib/helpers');
const { baseEmbed, COLORS } = require('../lib/embeds');
const security = require('../lib/security');

function addProduct(sc, required = true) {
  return sc.addStringOption((o) =>
    o.setName('produit').setDescription('Produit concerné').setAutocomplete(true).setRequired(required)
  );
}

const data = new SlashCommandBuilder()
  .setName('stock')
  .setDescription('Gestion du stock de clés')
  .setDMPermission(false)
  .addSubcommand((sc) =>
    addProduct(
      sc
        .addStringOption((o) => o.setName('duree').setDescription('Durée des clés (ex: 30j)').setRequired(true))
        .addStringOption((o) => o.setName('cles').setDescription('Liste de clés (une par ligne ou séparées par des virgules)').setRequired(false))
        .addIntegerOption((o) => o.setName('quantite').setDescription('Générer automatiquement N clés').setMinValue(0).setMaxValue(500).setRequired(false))
        .addStringOption((o) => o.setName('note').setDescription('Note interne').setRequired(false))
    )
      .setName('add')
      .setDescription('Ajouter des clés au stock (import ou génération)')
  )
  .addSubcommand((sc) =>
    addProduct(
      sc
        .addIntegerOption((o) => o.setName('quantite').setDescription('Nombre de clés à retirer').setMinValue(1).setMaxValue(500).setRequired(true))
    )
      .setName('remove')
      .setDescription('Retirer des clés non utilisées du stock')
  )
  .addSubcommand((sc) => addProduct(sc, false).setName('view').setDescription('Voir le stock par produit'))
  .addSubcommand((sc) =>
    sc
      .addIntegerOption((o) => o.setName('seuil').setDescription('Seuil d’alerte').setMinValue(0).setMaxValue(1000).setRequired(true))
      .addChannelOption((o) => o.setName('salon').setDescription('Salon d’alerte').setRequired(true))
      .addRoleOption((o) => o.setName('role').setDescription('Rôle à mentionner').setRequired(false))
      .setName('low-alert')
      .setDescription('Configurer l’alerte de stock bas')
  )
  .addSubcommand((sc) => addProduct(sc).setName('clear').setDescription('Vider le stock non utilisé d’un produit'))
  .addSubcommand((sc) => addProduct(sc, false).setName('export').setDescription('Exporter le stock en .txt'))
  .addSubcommand((sc) =>
    sc
      .addRoleOption((o) => o.setName('role').setDescription('Rôle à mentionner au restock').setRequired(true))
      .addChannelOption((o) => o.setName('salon').setDescription('Salon de notification').setRequired(false))
      .addIntegerOption((o) => o.setName('seuil').setDescription('Seuil de déclenchement').setMinValue(1).setMaxValue(1000).setRequired(false))
      .setName('restock-notify')
      .setDescription('Configurer la notification de restock')
  );

const handlers = {
  async add(interaction) {
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    const days = parseDurationDays(interaction.options.getString('duree'), 30);
    const raw = interaction.options.getString('cles');
    const quantity = interaction.options.getInteger('quantite') || 0;
    const note = interaction.options.getString('note');
    if (!raw && !quantity) return fail(interaction, 'Fournis une liste de clés ou une quantité à générer.');

    const oldStock = db.stockCount(product.id);
    let added = [];
    let skipped = [];
    if (raw) {
      const result = db.importKeys(product.id, days, raw, interaction.user.id, note);
      added = result.added;
      skipped = result.skipped;
    }
    if (quantity > 0) {
      const generated = db.createKeys(product.id, days, quantity, interaction.user.id, note);
      added = added.concat(generated);
    }
    const newStock = db.stockCount(product.id);
    await security.notifyRestock(interaction.client, product, oldStock, newStock);
    await sendLog(interaction.client, {
      action: 'stock.add',
      actorId: interaction.user.id,
      target: product.name,
      details: `${added.length} clé(s) ajoutée(s) au stock de ${product.name} (durée ${days}j).`,
      severity: 'success',
    });
    return ok(interaction, 'Stock ajouté', `**${added.length}** clé(s) ajoutée(s) à **${product.name}**.`, [
      { name: 'Stock avant', value: String(oldStock), inline: true },
      { name: 'Stock après', value: String(newStock), inline: true },
      { name: 'Ignorées (doublons)', value: String(skipped.length), inline: true },
    ]);
  },

  async remove(interaction) {
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    const quantity = interaction.options.getInteger('quantite');
    const available = db.stockCount(product.id);
    if (!available) return fail(interaction, 'Aucune clé non utilisée en stock.');
    const accepted = await confirm(interaction, {
      title: 'Retirer des clés',
      description: `Retirer **${Math.min(quantity, available)}** clé(s) non utilisée(s) de **${product.name}** ?`,
      confirmLabel: 'Retirer',
    });
    if (!accepted) return;
    const ids = db.db
      .prepare('SELECT id FROM licenses WHERE product_id = ? AND activated_at IS NULL AND banned = 0 ORDER BY id ASC LIMIT ?')
      .all(product.id, quantity)
      .map((r) => r.id);
    const remove = db.db.prepare('DELETE FROM licenses WHERE id = ?');
    const tx = db.db.transaction(() => ids.forEach((id) => remove.run(id)));
    tx();
    await sendLog(interaction.client, {
      action: 'stock.remove',
      actorId: interaction.user.id,
      target: product.name,
      details: `${ids.length} clé(s) retirée(s) du stock.`,
      severity: 'warning',
    });
    return interaction.editReply({
      embeds: [baseEmbed(COLORS.success).setTitle('🗑️ Stock retiré').setDescription(`**${ids.length}** clé(s) retirée(s). Stock restant : **${db.stockCount(product.id)}**.`)],
    });
  },

  async view(interaction) {
    const product = getProductFromOption(interaction);
    const products = product ? [product] : db.listProducts();
    if (!products.length) return fail(interaction, 'Aucun produit configuré.');
    const pages = chunk(products, 10).map((slice) => {
      const embed = baseEmbed(COLORS.purple).setTitle('📦 Stock par produit');
      embed.setDescription(
        slice
          .map((p) => {
            const count = db.stockCount(p.id);
            const icon = count === 0 ? '🔴' : count <= 5 ? '🟡' : '🟢';
            return `${icon} **${p.name}** — \`${count}\` clé(s) • ${p.status} • v${p.version || '—'}`;
          })
          .join('\n')
      );
      return embed;
    });
    return paginate(interaction, pages);
  },

  async 'low-alert'(interaction) {
    const threshold = interaction.options.getInteger('seuil');
    const channel = interaction.options.getChannel('salon');
    const role = interaction.options.getRole('role');
    db.setSetting('low_stock_threshold', threshold);
    db.setSetting('low_stock_channel', channel.id);
    db.setSetting('low_stock_role', role?.id || '');
    await sendLog(interaction.client, {
      action: 'config.low_stock',
      actorId: interaction.user.id,
      target: channel.id,
      details: `Seuil ${threshold}, salon <#${channel.id}>, rôle ${role ? `<@&${role.id}>` : 'aucun'}.`,
      severity: 'info',
    });
    await security.lowStockScan(interaction.client);
    return ok(interaction, 'Alerte stock configurée', `Une alerte sera envoyée dans <#${channel.id}> dès que le stock passera sous **${threshold}**.`, [
      { name: 'Rôle mentionné', value: role ? `<@&${role.id}>` : 'Aucun', inline: true },
    ]);
  },

  async clear(interaction) {
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    const count = db.stockCount(product.id);
    const accepted = await confirm(interaction, {
      title: 'Vider le stock',
      description: `Supprimer **${count}** clé(s) non utilisée(s) de **${product.name}** ? Action irréversible.`,
      confirmLabel: 'Vider',
    });
    if (!accepted) return;
    db.db.prepare('DELETE FROM licenses WHERE product_id = ? AND activated_at IS NULL AND banned = 0').run(product.id);
    await sendLog(interaction.client, {
      action: 'stock.clear',
      actorId: interaction.user.id,
      target: product.name,
      details: `${count} clé(s) supprimée(s) du stock.`,
      severity: 'danger',
    });
    return interaction.editReply({
      embeds: [baseEmbed(COLORS.success).setTitle('🧹 Stock vidé').setDescription(`**${count}** clé(s) supprimée(s) de **${product.name}**.`)],
    });
  },

  async export(interaction) {
    const product = getProductFromOption(interaction);
    const rows = db.listLicenses({ productId: product?.id || null, state: 'unused', limit: 10_000 }).rows;
    if (!rows.length) return fail(interaction, 'Aucune clé en stock à exporter.');
    const lines = rows.map((l) => `${l.key} | ${db.getProductById(l.product_id)?.name || ''} | ${l.duration_days}j`);
    const file = new AttachmentBuilder(Buffer.from(lines.join('\n'), 'utf8'), { name: `mizak-stock-${Date.now()}.txt` });
    return reply(interaction, {
      embeds: [baseEmbed(COLORS.success).setTitle('📤 Export du stock').setDescription(`**${rows.length}** clé(s) non utilisée(s).`)],
      files: [file],
    });
  },

  async 'restock-notify'(interaction) {
    const role = interaction.options.getRole('role');
    const channel = interaction.options.getChannel('salon');
    const threshold = interaction.options.getInteger('seuil');
    db.setSetting('restock_role', role.id);
    if (channel) db.setSetting('restock_channel', channel.id);
    if (threshold != null) db.setSetting('low_stock_threshold', threshold);
    await sendLog(interaction.client, {
      action: 'config.restock',
      actorId: interaction.user.id,
      target: role.id,
      details: `Rôle ${role.name}, salon ${channel ? channel.id : 'hérité'}.`,
      severity: 'info',
    });
    return ok(interaction, 'Notification de restock configurée', `Le rôle <@&${role.id}> sera mentionné dès que le stock repassera au-dessus du seuil.`, [
      { name: 'Salon', value: channel ? `<#${channel.id}>` : 'Salon d’alerte stock', inline: true },
      { name: 'Seuil', value: String(threshold ?? db.getSetting('low_stock_threshold', 5)), inline: true },
    ]);
  },
};

module.exports = {
  data,
  level: 'ADMIN',
  cooldown: 3,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const handler = handlers[sub];
    if (!handler) throw new Error(`Sous-commande /stock ${sub} non implémentée.`);
    return handler(interaction);
  },
  async autocomplete(interaction) {
    if (interaction.options.getFocused(true).name === 'produit') return autocompleteProducts(interaction);
    return interaction.respond([]);
  },
};
