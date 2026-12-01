'use strict';

const { SlashCommandBuilder } = require('discord.js');
const db = require('../../db');
const { paginate } = require('../lib/pagination');
const {
  ok,
  fail,
  confirm,
  autocompleteProducts,
  getProductFromOption,
  sendLog,
  chunk,
  formatMoney,
} = require('../lib/helpers');
const { baseEmbed, COLORS, discordTime, truncate } = require('../lib/embeds');
const security = require('../lib/security');

function addProduct(sc, required = true) {
  return sc.addStringOption((o) =>
    o.setName('produit').setDescription('Produit concerné').setAutocomplete(true).setRequired(required)
  );
}

const data = new SlashCommandBuilder()
  .setName('product')
  .setDescription('Gestion du catalogue de produits')
  .setDMPermission(false)
  .addSubcommand((sc) =>
    sc
      .setName('add')
      .setDescription('Ajouter un produit')
      .addStringOption((o) => o.setName('nom').setDescription('Nom du produit').setRequired(true).setMaxLength(100))
      .addNumberOption((o) => o.setName('prix').setDescription('Prix en euros').setMinValue(0).setRequired(true))
      .addStringOption((o) => o.setName('description').setDescription('Description').setRequired(false).setMaxLength(2000))
      .addStringOption((o) => o.setName('jeu').setDescription('Jeu concerné').setRequired(false))
      .addStringOption((o) => o.setName('slug').setDescription('Identifiant URL (auto si vide)').setRequired(false))
      .addStringOption((o) => o.setName('image').setDescription('URL de l’image').setRequired(false))
      .addStringOption((o) => o.setName('version').setDescription('Version (ex: 2.4.1)').setRequired(false))
  )
  .addSubcommand((sc) =>
    addProduct(sc)
      .setName('edit')
      .setDescription('Modifier un champ d’un produit')
      .addStringOption((o) =>
        o
          .setName('champ')
          .setDescription('Champ à modifier')
          .setRequired(true)
          .addChoices(
            { name: 'Nom', value: 'name' },
            { name: 'Slug', value: 'slug' },
            { name: 'Jeu', value: 'game' },
            { name: 'Description', value: 'description' },
            { name: 'Prix', value: 'price' },
            { name: 'Image', value: 'image' },
            { name: 'Version', value: 'version' },
            { name: 'Statut', value: 'status' },
            { name: 'Visibilité', value: 'visibility' }
          )
      )
      .addStringOption((o) => o.setName('valeur').setDescription('Nouvelle valeur').setRequired(true).setMaxLength(2000))
  )
  .addSubcommand((sc) => addProduct(sc).setName('remove').setDescription('Supprimer un produit'))
  .addSubcommand((sc) => sc.setName('list').setDescription('Lister tous les produits'))
  .addSubcommand((sc) => addProduct(sc).setName('info').setDescription('Statistiques détaillées d’un produit'))
  .addSubcommand((sc) =>
    addProduct(sc)
      .setName('status')
      .setDescription('Mettre à jour le statut d’un produit')
      .addStringOption((o) =>
        o
          .setName('statut')
          .setDescription('Nouveau statut')
          .setRequired(true)
          .addChoices(
            { name: 'Undetected', value: 'Undetected' },
            { name: 'Updating', value: 'Updating' },
            { name: 'Down', value: 'Down' },
            { name: 'Maintenance', value: 'Maintenance' }
          )
      )
  )
  .addSubcommand((sc) =>
    addProduct(sc)
      .setName('version')
      .setDescription('Mettre à jour la version')
      .addStringOption((o) => o.setName('version').setDescription('Nouvelle version').setRequired(true))
  )
  .addSubcommand((sc) =>
    addProduct(sc)
      .setName('price')
      .setDescription('Mettre à jour le prix')
      .addNumberOption((o) => o.setName('prix').setDescription('Nouveau prix en euros').setMinValue(0).setRequired(true))
  )
  .addSubcommand((sc) =>
    addProduct(sc)
      .setName('image')
      .setDescription('Mettre à jour l’image')
      .addStringOption((o) => o.setName('url').setDescription('URL de l’image').setRequired(true))
  )
  .addSubcommand((sc) =>
    addProduct(sc)
      .setName('visibility')
      .setDescription('Afficher ou masquer un produit')
      .addBooleanOption((o) => o.setName('visible').setDescription('Visible dans le catalogue ?').setRequired(true))
  )
  .addSubcommand((sc) =>
    addProduct(sc)
      .setName('announce-update')
      .setDescription('Annoncer une mise à jour')
      .addStringOption((o) => o.setName('message').setDescription('Message d’annonce').setRequired(true).setMaxLength(2000))
      .addChannelOption((o) => o.setName('salon').setDescription('Salon d’annonce').setRequired(false))
      .addRoleOption((o) => o.setName('role').setDescription('Rôle à mentionner').setRequired(false))
  );

const handlers = {
  async add(interaction) {
    const name = interaction.options.getString('nom');
    const price = interaction.options.getNumber('prix');
    const description = interaction.options.getString('description') || '';
    const game = interaction.options.getString('jeu') || '';
    const slug = interaction.options.getString('slug') || undefined;
    const image = interaction.options.getString('image') || '';
    const version = interaction.options.getString('version') || '1.0.0';
    if (db.getProduct(name)) return fail(interaction, 'Un produit porte déjà ce nom.');
    try {
      const product = db.createProduct({ name, price, description, game, slug, image, version });
      await sendLog(interaction.client, { action: 'product.add', actorId: interaction.user.id, target: product.name, details: `Produit #${product.id} créé.`, severity: 'success' });
      return ok(interaction, 'Produit ajouté', `**${product.name}** a été créé.`, [
        { name: 'ID', value: String(product.id), inline: true },
        { name: 'Prix', value: formatMoney(product.price), inline: true },
        { name: 'Slug', value: product.slug || '—', inline: true },
      ]);
    } catch (err) {
      return fail(interaction, `Impossible de créer le produit : ${err.message}`);
    }
  },

  async edit(interaction) {
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    const field = interaction.options.getString('champ');
    let value = interaction.options.getString('valeur');
    if (field === 'price') {
      value = Number(value.replace(',', '.'));
      if (!Number.isFinite(value) || value < 0) return fail(interaction, 'Prix invalide.');
    }
    if (field === 'visibility') {
      value = ['1', 'true', 'oui', 'on', 'visible'].includes(value.toLowerCase()) ? 1 : 0;
    }
    if (field === 'status' && !['Undetected', 'Updating', 'Down', 'Maintenance'].includes(value)) {
      return fail(interaction, 'Statut invalide.');
    }
    let updated;
    try {
      updated = db.updateProduct(product.id, { [field]: value });
    } catch (err) {
      return fail(interaction, `Impossible de modifier le produit : ${err.message}`);
    }
    if (!updated) return fail(interaction, 'Produit introuvable après modification.');
    if (field === 'status') await security.updateStatusEmbed(interaction.client);
    await sendLog(interaction.client, { action: 'product.edit', actorId: interaction.user.id, target: product.name, details: `${field} → ${value}`, severity: 'info' });
    return ok(interaction, 'Produit modifié', `**${product.name}** a été mis à jour.`, [
      { name: 'Champ', value: field, inline: true },
      { name: 'Valeur', value: truncate(String(value), 500), inline: true },
    ]);
  },

  async remove(interaction) {
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    const stats = db.productStats(product.id);
    const accepted = await confirm(interaction, {
      title: 'Supprimer le produit',
      description: `Supprimer **${product.name}** ?\n**${stats.total}** clé(s) seront détachées du produit (elles ne seront pas supprimées).`,
      confirmLabel: 'Supprimer',
    });
    if (!accepted) return;
    db.deleteProduct(product.id);
    await sendLog(interaction.client, { action: 'product.delete', actorId: interaction.user.id, target: product.name, details: `Produit #${product.id} supprimé.`, severity: 'danger' });
    return interaction.editReply({ embeds: [baseEmbed(COLORS.success).setTitle('🗑️ Produit supprimé').setDescription(`**${product.name}** a été supprimé.`)] });
  },

  async list(interaction) {
    const products = db.listProducts();
    if (!products.length) return fail(interaction, 'Aucun produit.');
    const pages = chunk(products, 8).map((slice) =>
      baseEmbed(COLORS.purple)
        .setTitle('🛒 Catalogue MIZAK PALACE')
        .setDescription(
          slice
            .map((p) => {
              const stock = db.stockCount(p.id);
              return `**${p.name}** (#${p.id}) • ${formatMoney(p.price)} • ${p.status} • v${p.version || '—'} • stock **${stock}** • ${p.visibility ? '👁️ visible' : '🙈 masqué'}`;
            })
            .join('\n')
        )
        .setFooter({ text: `MIZAK PALACE • ${products.length} produit(s)` })
    );
    return paginate(interaction, pages);
  },

  async info(interaction) {
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    const stats = db.productStats(product.id);
    const embed = baseEmbed(COLORS.purple)
      .setTitle(`📊 ${product.name}`)
      .setDescription(truncate(product.description || 'Aucune description.', 1500))
      .addFields(
        { name: 'ID', value: String(product.id), inline: true },
        { name: 'Prix', value: formatMoney(product.price), inline: true },
        { name: 'Version', value: product.version || '—', inline: true },
        { name: 'Statut', value: product.status, inline: true },
        { name: 'Visibilité', value: product.visibility ? 'Visible' : 'Masqué', inline: true },
        { name: 'Jeu', value: product.game || '—', inline: true },
        { name: 'Clés totales', value: String(stats.total || 0), inline: true },
        { name: 'Stock', value: String(stats.stock || 0), inline: true },
        { name: 'Actives', value: String(stats.active || 0), inline: true },
        { name: 'Expirées', value: String(stats.expired || 0), inline: true },
        { name: 'Bannies', value: String(stats.banned || 0), inline: true },
        { name: 'Créé', value: product.created_at ? discordTime(product.created_at, 'f') : '—', inline: true }
      );
    if (product.image) embed.setThumbnail(product.image);
    return interaction.reply({ embeds: [embed] });
  },

  async status(interaction) {
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    const status = interaction.options.getString('statut');
    db.updateProduct(product.id, { status });
    await security.updateStatusEmbed(interaction.client);
    await sendLog(interaction.client, { action: 'product.status', actorId: interaction.user.id, target: product.name, details: `${product.status} → ${status}`, severity: 'info' });
    return ok(interaction, 'Statut mis à jour', `**${product.name}** est maintenant **${status}**.`, [
      { name: 'Salon statut', value: db.getSetting('status_channel') ? `<#${db.getSetting('status_channel')}>` : 'Non configuré', inline: true },
    ]);
  },

  async version(interaction) {
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    const version = interaction.options.getString('version');
    db.updateProduct(product.id, { version });
    await sendLog(interaction.client, { action: 'product.version', actorId: interaction.user.id, target: product.name, details: `v${version}`, severity: 'info' });
    return ok(interaction, 'Version mise à jour', `**${product.name}** est maintenant en **v${version}**.`);
  },

  async price(interaction) {
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    const price = interaction.options.getNumber('prix');
    db.updateProduct(product.id, { price });
    await sendLog(interaction.client, { action: 'product.price', actorId: interaction.user.id, target: product.name, details: formatMoney(price), severity: 'info' });
    return ok(interaction, 'Prix mis à jour', `**${product.name}** coûte désormais **${formatMoney(price)}**.`);
  },

  async image(interaction) {
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    const url = interaction.options.getString('url');
    if (!/^https?:\/\//i.test(url)) return fail(interaction, 'URL invalide (http/https requis).');
    db.updateProduct(product.id, { image: url });
    return ok(interaction, 'Image mise à jour', `L’image de **${product.name}** a été modifiée.`);
  },

  async visibility(interaction) {
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    const visible = interaction.options.getBoolean('visible');
    db.updateProduct(product.id, { visibility: visible ? 1 : 0 });
    await sendLog(interaction.client, { action: 'product.visibility', actorId: interaction.user.id, target: product.name, details: visible ? 'Visible' : 'Masqué', severity: 'warning' });
    return ok(interaction, visible ? 'Produit visible' : 'Produit masqué', `**${product.name}** est maintenant **${visible ? 'visible' : 'masqué'}** dans le catalogue.`);
  },

  async 'announce-update'(interaction) {
    const product = getProductFromOption(interaction);
    if (!product) return fail(interaction, 'Produit introuvable.');
    const message = interaction.options.getString('message');
    const channel = interaction.options.getChannel('salon') || interaction.channel;
    const role = interaction.options.getRole('role');
    if (!channel?.isTextBased?.()) return fail(interaction, 'Salon invalide.');
    const embed = baseEmbed(COLORS.purple)
      .setTitle(`🚀 Mise à jour — ${product.name}`)
      .setDescription(message)
      .addFields(
        { name: 'Version', value: product.version || '—', inline: true },
        { name: 'Statut', value: product.status, inline: true },
        { name: 'Produit', value: product.name, inline: true }
      )
      .setThumbnail(product.image || null);
    await channel.send({ content: role ? `<@&${role.id}>` : undefined, embeds: [embed] });
    await sendLog(interaction.client, { action: 'product.announce', actorId: interaction.user.id, target: product.name, details: `Annonce dans <#${channel.id}>`, severity: 'info' });
    return ok(interaction, 'Annonce envoyée', `L’annonce a été publiée dans <#${channel.id}>.`);
  },
};

module.exports = {
  data,
  level: 'ADMIN',
  cooldown: 3,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const handler = handlers[sub];
    if (!handler) throw new Error(`Sous-commande /product ${sub} non implémentée.`);
    return handler(interaction);
  },
  async autocomplete(interaction) {
    if (interaction.options.getFocused(true).name === 'produit') return autocompleteProducts(interaction);
    return interaction.respond([]);
  },
};
