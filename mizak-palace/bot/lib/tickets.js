'use strict';

/**
 * MIZAK PALACE - Système de tickets
 */

const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits,
  AttachmentBuilder,
  MessageFlags,
} = require('discord.js');
const db = require('../../db');
const { baseEmbed, successEmbed, errorEmbed, warningEmbed, COLORS, discordTime } = require('./embeds');
const { confirm, sendLog, safeDM } = require('./helpers');
const { getLevel, LEVELS } = require('./perms');

const CATEGORIES = ['Achat', 'Support', 'Reset', 'Autre'];

function panelEmbed() {
  return baseEmbed(COLORS.purple)
    .setTitle('🎫 Support MIZAK PALACE')
    .setDescription(
      [
        'Besoin d’aide ? Notre équipe est là.',
        '',
        '**Catégories disponibles :**',
        '🛒 **Achat** — question avant achat, paiement, commande',
        '🛠️ **Support** — problème technique, installation',
        '🔄 **Reset** — reset HWID / IP',
        '❓ **Autre** — toute autre demande',
        '',
        'Clique sur le bouton correspondant pour ouvrir un ticket privé.',
      ].join('\n')
    );
}

function panelComponents() {
  const row = new ActionRowBuilder();
  const emojis = { Achat: '🛒', Support: '🛠️', Reset: '🔄', Autre: '❓' };
  for (const category of CATEGORIES) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`ticket:open:${category}`)
        .setLabel(category)
        .setEmoji(emojis[category])
        .setStyle(category === 'Achat' ? ButtonStyle.Success : ButtonStyle.Primary)
    );
  }
  return [row];
}

async function sendPanel(channel) {
  return channel.send({ embeds: [panelEmbed()], components: panelComponents() });
}

function ticketControls() {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('ticket:claim').setLabel('Prendre en charge').setEmoji('🙋').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('ticket:close').setLabel('Fermer le ticket').setEmoji('🔒').setStyle(ButtonStyle.Danger)
    ),
  ];
}

function sanitize(name) {
  return String(name)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

async function openTicket(interaction, category) {
  const guild = interaction.guild;
  const user = interaction.user;
  if (!guild) return { ok: false, message: 'Les tickets ne sont disponibles que sur un serveur.' };
  if (db.isUserBlacklisted(user.id)) return { ok: false, message: 'Tu es blacklisté, impossible d’ouvrir un ticket.' };
  const max = Math.max(1, Number(db.getSetting('ticket_max', 2)) || 2);
  if (db.countOpenTickets(user.id) >= max) {
    return { ok: false, message: `Tu as déjà ${max} ticket(s) ouvert(s). Ferme-en un avant d’en ouvrir un autre.` };
  }

  const supportRole = db.getSetting('support_role');
  const categoryId = db.getSetting('ticket_category');
  const parent = categoryId ? guild.channels.cache.get(categoryId) : null;
  const overwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionFlagsBits.ViewChannel],
    },
    {
      id: user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
      ],
    },
    {
      id: interaction.client.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.AttachFiles,
      ],
    },
  ];
  if (supportRole) {
    overwrites.push({
      id: supportRole,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.AttachFiles,
      ],
    });
  }

  const channel = await guild.channels.create({
    name: `ticket-${sanitize(user.username)}`,
    type: ChannelType.GuildText,
    parent: parent?.type === ChannelType.GuildCategory ? parent.id : undefined,
    topic: `Ticket de ${user.tag} (${user.id}) • ${category}`,
    permissionOverwrites: overwrites,
  });

  const ticket = db.createTicketRow({ channelId: channel.id, userId: user.id, category });
  const embed = baseEmbed(COLORS.purple)
    .setTitle(`🎫 Ticket #${ticket.id} — ${category}`)
    .setDescription(
      [
        `Bienvenue <@${user.id}> !`,
        '',
        'Décris ton problème avec le maximum de détails :',
        '• Produit concerné',
        '• Message d’erreur exact',
        '• Captures d’écran si possible',
        '',
        'Un membre du support va te répondre rapidement.',
      ].join('\n')
    )
    .addFields(
      { name: 'Catégorie', value: category, inline: true },
      { name: 'Ouvert', value: discordTime(Date.now(), 'R'), inline: true }
    );
  await channel.send({ content: `<@${user.id}>${supportRole ? ` <@&${supportRole}>` : ''}`, embeds: [embed], components: ticketControls() });

  await sendLog(interaction.client, {
    action: 'ticket.open',
    actorId: user.id,
    target: channel.id,
    details: `Ticket #${ticket.id} (${category}) ouvert par ${user.tag}.`,
    severity: 'info',
  });

  return { ok: true, channel, ticket };
}

async function buildTranscript(channel, ticket) {
  const messages = [];
  let lastId;
  for (let i = 0; i < 10; i += 1) {
    const batch = await channel.messages.fetch({ limit: 100, before: lastId }).catch(() => null);
    if (!batch || !batch.size) break;
    messages.push(...batch.values());
    lastId = batch.last().id;
    if (batch.size < 100) break;
  }
  messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);

  const esc = (value) =>
    String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');

  const rows = messages
    .map((m) => {
      const attachments = m.attachments.map((a) => `<a href="${esc(a.url)}">${esc(a.name)}</a>`).join(' ');
      return `<div class="msg"><div class="head"><img src="${esc(m.author.displayAvatarURL({ size: 64 }))}" alt=""><b>${esc(m.author.tag)}</b><span>${new Date(m.createdTimestamp).toLocaleString('fr-FR')}</span></div><div class="body">${esc(m.content).replaceAll('\n', '<br>')}${attachments ? `<br>${attachments}` : ''}</div></div>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Ticket #${ticket.id} - MIZAK PALACE</title>
<style>
body{background:#07060b;color:#e5e7eb;font-family:Arial,sans-serif;margin:0;padding:30px}
h1{color:#8b5cf6}.meta{color:#94a3b8;margin-bottom:24px}
.msg{background:#120d1d;border:1px solid #2a2140;border-radius:10px;padding:12px;margin:10px 0}
.head{display:flex;align-items:center;gap:10px;margin-bottom:6px}.head img{width:28px;height:28px;border-radius:50%}
.head span{color:#64748b;font-size:12px;margin-left:auto}.body{white-space:normal;line-height:1.5}
a{color:#a78bfa}
</style></head><body>
<h1>MIZAK PALACE — Ticket #${ticket.id}</h1>
<div class="meta">Utilisateur : ${esc(ticket.user_id)} • Catégorie : ${esc(ticket.category)} • Ouvert : ${esc(ticket.created)}</div>
${rows || '<p>Aucun message.</p>'}
</body></html>`;
}

async function closeTicket(interaction) {
  const channel = interaction.channel;
  const ticket = db.getTicketByChannel(channel.id);
  if (!ticket) return interaction.reply({ content: 'Ce salon n’est pas un ticket.', ephemeral: true });

  const level = getLevel(interaction.member, interaction.user);
  if (String(ticket.user_id) !== interaction.user.id && level < LEVELS.SUPPORT) {
    return interaction.reply({ content: 'Seul le propriétaire ou le support peut fermer ce ticket.', ephemeral: true });
  }

  const accepted = await confirm(interaction, {
    title: 'Fermer le ticket',
    description: 'Le salon sera supprimé après génération du transcript. Continuer ?',
    confirmLabel: 'Fermer',
    danger: true,
  });
  if (!accepted) return;

  const html = await buildTranscript(channel, ticket);
  const file = new AttachmentBuilder(Buffer.from(html, 'utf8'), { name: `ticket-${ticket.id}.html` });
  const logChannelId = db.getSetting('ticket_log_channel') || db.getSetting('log_channel');
  if (logChannelId) {
    const logChannel = await interaction.client.channels.fetch(logChannelId).catch(() => null);
    if (logChannel?.isTextBased?.()) {
      await logChannel.send({
        embeds: [
          successEmbed('Ticket fermé', `Ticket #${ticket.id} fermé par <@${interaction.user.id}>.`, [
            { name: 'Utilisateur', value: `<@${ticket.user_id}>`, inline: true },
            { name: 'Catégorie', value: ticket.category, inline: true },
          ]),
        ],
        files: [file],
      }).catch(() => {});
    }
  }

  const owner = await interaction.client.users.fetch(ticket.user_id).catch(() => null);
  if (owner) {
    await safeDM(owner, {
      embeds: [baseEmbed(COLORS.purple).setTitle(`Ticket #${ticket.id} fermé`).setDescription('Merci d’avoir contacté MIZAK PALACE. Voici le transcript de ton ticket.')],
      files: [new AttachmentBuilder(Buffer.from(html, 'utf8'), { name: `ticket-${ticket.id}.html` })],
    });
  }

  db.closeTicketRow(channel.id, html);
  await sendLog(interaction.client, {
    action: 'ticket.close',
    actorId: interaction.user.id,
    target: channel.id,
    details: `Ticket #${ticket.id} fermé.`,
    severity: 'success',
  });

  await interaction.editReply({ embeds: [successEmbed('Ticket fermé', 'Le salon sera supprimé dans 3 secondes.')] }).catch(() => {});
  setTimeout(() => channel.delete('Ticket fermé').catch(() => {}), 3000);
}

async function claimTicket(interaction) {
  const ticket = db.getTicketByChannel(interaction.channel.id);
  if (!ticket) return interaction.reply({ content: 'Ce salon n’est pas un ticket.', ephemeral: true });
  const level = getLevel(interaction.member, interaction.user);
  if (level < LEVELS.SUPPORT) return interaction.reply({ content: 'Réservé au support.', ephemeral: true });
  if (ticket.claimed_by) {
    return interaction.reply({ content: `Déjà pris en charge par <@${ticket.claimed_by}>.`, ephemeral: true });
  }
  db.db.prepare('UPDATE tickets SET claimed_by = ? WHERE id = ?').run(interaction.user.id, ticket.id);
  await sendLog(interaction.client, {
    action: 'ticket.claim',
    actorId: interaction.user.id,
    target: interaction.channel.id,
    details: `Ticket #${ticket.id} pris en charge.`,
    severity: 'info',
  });
  return interaction.reply({ embeds: [successEmbed('Ticket pris en charge', `Ce ticket est maintenant suivi par <@${interaction.user.id}>.`)] });
}

async function handleButton(interaction) {
  const parts = interaction.customId.split(':');
  const action = parts[1];
  if (action === 'open') {
    const category = parts[2] || 'Autre';
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const result = await openTicket(interaction, category);
    if (!result.ok) return interaction.editReply({ embeds: [errorEmbed(result.message)] });
    return interaction.editReply({ embeds: [successEmbed('Ticket ouvert', `Ton ticket est disponible ici : <#${result.channel.id}>`)] });
  }
  if (action === 'close') return closeTicket(interaction);
  if (action === 'claim') return claimTicket(interaction);
  return interaction.reply({ content: 'Action ticket inconnue.', ephemeral: true });
}

module.exports = {
  CATEGORIES,
  sendPanel,
  openTicket,
  closeTicket,
  claimTicket,
  buildTranscript,
  handleButton,
};
