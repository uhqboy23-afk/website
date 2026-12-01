'use strict';

const { SlashCommandBuilder, AttachmentBuilder, MessageFlags } = require('discord.js');
const db = require('../../db');
const tickets = require('../lib/tickets');
const { ok, fail, sendLog } = require('../lib/helpers');
const { requireLevel } = require('../lib/perms');

const data = new SlashCommandBuilder()
  .setName('ticket')
  .setDescription('Gestion du système de tickets')
  .setDMPermission(false)
  .addSubcommand((sc) =>
    sc.setName('setup').setDescription('Envoyer le panneau d’ouverture de tickets').addChannelOption((o) => o.setName('salon').setDescription('Salon du panneau').setRequired(false))
  )
  .addSubcommand((sc) => sc.setName('close').setDescription('Fermer le ticket courant'))
  .addSubcommand((sc) =>
    sc.setName('add').setDescription('Ajouter un membre au ticket').addUserOption((o) => o.setName('utilisateur').setDescription('Membre à ajouter').setRequired(true))
  )
  .addSubcommand((sc) =>
    sc.setName('remove').setDescription('Retirer un membre du ticket').addUserOption((o) => o.setName('utilisateur').setDescription('Membre à retirer').setRequired(true))
  )
  .addSubcommand((sc) => sc.setName('transcript').setDescription('Générer le transcript du ticket courant'))
  .addSubcommand((sc) => sc.setName('claim').setDescription('Prendre en charge le ticket courant'));

const handlers = {
  async setup(interaction) {
    const allowed = await requireLevel(interaction, 'ADMIN');
    if (!allowed) return;
    const channel = interaction.options.getChannel('salon') || interaction.channel;
    if (!channel?.isTextBased?.()) return fail(interaction, 'Salon invalide.');
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    await tickets.sendPanel(channel);
    await sendLog(interaction.client, { action: 'ticket.setup', actorId: interaction.user.id, target: channel.id, details: 'Panneau de tickets envoyé.', severity: 'info' });
    return ok(interaction, 'Panneau de tickets envoyé', `Le panneau est en ligne dans <#${channel.id}>.`);
  },

  async close(interaction) {
    return tickets.closeTicket(interaction);
  },

  async add(interaction) {
    const ticket = db.getTicketByChannel(interaction.channel.id);
    if (!ticket) return fail(interaction, 'Ce salon n’est pas un ticket.');
    const user = interaction.options.getUser('utilisateur');
    await interaction.channel.permissionOverwrites.edit(user.id, {
      ViewChannel: true,
      SendMessages: true,
      ReadMessageHistory: true,
      AttachFiles: true,
    });
    return ok(interaction, 'Membre ajouté', `<@${user.id}> peut maintenant voir et répondre au ticket.`);
  },

  async remove(interaction) {
    const ticket = db.getTicketByChannel(interaction.channel.id);
    if (!ticket) return fail(interaction, 'Ce salon n’est pas un ticket.');
    const user = interaction.options.getUser('utilisateur');
    await interaction.channel.permissionOverwrites.edit(user.id, { ViewChannel: false });
    return ok(interaction, 'Membre retiré', `<@${user.id}> n’a plus accès au ticket.`);
  },

  async transcript(interaction) {
    const ticket = db.getTicketByChannel(interaction.channel.id);
    if (!ticket) return fail(interaction, 'Ce salon n’est pas un ticket.');
    const html = await tickets.buildTranscript(interaction.channel, ticket);
    const file = new AttachmentBuilder(Buffer.from(html, 'utf8'), { name: `ticket-${ticket.id}.html` });
    return interaction.reply({ content: '📄 Transcript du ticket :', files: [file], flags: 64 });
  },

  async claim(interaction) {
    return tickets.claimTicket(interaction);
  },
};

module.exports = {
  data,
  level: 'SUPPORT',
  cooldown: 3,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const handler = handlers[sub];
    if (!handler) throw new Error(`Sous-commande /ticket ${sub} non implémentée.`);
    return handler(interaction);
  },
};
