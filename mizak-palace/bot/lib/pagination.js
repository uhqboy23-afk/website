'use strict';

const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
} = require('discord.js');
const { errorEmbed, baseEmbed } = require('./embeds');

function withPageFooter(embed, page, total) {
  if (!(embed instanceof EmbedBuilder)) return embed;
  const clone = EmbedBuilder.from(embed);
  const footer = clone.data.footer?.text || 'MIZAK PALACE';
  const base = footer.replace(/\s*•\s*Page \d+\/\d+$/, '');
  clone.setFooter({ text: `${base} • Page ${page + 1}/${total}` });
  return clone;
}

function normalizePage(page, index, total) {
  if (page instanceof EmbedBuilder) return { embeds: [withPageFooter(page, index, total)] };
  if (page?.embeds) {
    return {
      ...page,
      embeds: page.embeds.map((e) => (e instanceof EmbedBuilder ? withPageFooter(e, index, total) : e)),
    };
  }
  return { embeds: [withPageFooter(baseEmbed().setDescription(String(page)), index, total)] };
}

function buildRow(id, page, total) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`${id}:first`).setEmoji('⏮️').setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
    new ButtonBuilder().setCustomId(`${id}:prev`).setEmoji('◀️').setStyle(ButtonStyle.Primary).setDisabled(page === 0),
    new ButtonBuilder().setCustomId(`${id}:next`).setEmoji('▶️').setStyle(ButtonStyle.Primary).setDisabled(page >= total - 1),
    new ButtonBuilder().setCustomId(`${id}:last`).setEmoji('⏭️').setStyle(ButtonStyle.Secondary).setDisabled(page >= total - 1)
  );
}

/**
 * Pagination générique avec boutons.
 * @param {Interaction} interaction
 * @param {Array<EmbedBuilder|object|string>} pages
 * @param {{ephemeral?: boolean, time?: number}} options
 */
async function paginate(interaction, pages, { ephemeral = true, time = 180_000 } = {}) {
  if (!Array.isArray(pages) || pages.length === 0) {
    const payload = { embeds: [errorEmbed('Aucun résultat à afficher.', 'Liste vide')] };
    if (ephemeral) payload.flags = MessageFlags.Ephemeral;
    if (interaction.deferred) return interaction.editReply(payload);
    if (interaction.replied) return interaction.followUp(payload);
    return interaction.reply(payload);
  }

  let page = 0;
  const total = pages.length;
  const id = `mzkpg:${interaction.id}`;
  const build = () => ({
    ...normalizePage(pages[page], page, total),
    components: total > 1 ? [buildRow(id, page, total)] : [],
  });

  const first = build();
  let message;
  if (interaction.deferred) message = await interaction.editReply(first);
  else if (interaction.replied) {
    message = await interaction.followUp({
      ...first,
      flags: ephemeral ? MessageFlags.Ephemeral : undefined,
      fetchReply: true,
    });
  } else {
    message = await interaction.reply({
      ...first,
      flags: ephemeral ? MessageFlags.Ephemeral : undefined,
      fetchReply: true,
    });
  }

  if (total <= 1) return;
  if (!message) return;

  const collector = message.createMessageComponentCollector({
    filter: (i) => i.user.id === interaction.user.id && i.customId.startsWith(`${id}:`),
    time,
  });

  collector.on('collect', async (i) => {
    const action = i.customId.split(':')[1];
    if (action === 'first') page = 0;
    else if (action === 'prev') page = Math.max(0, page - 1);
    else if (action === 'next') page = Math.min(total - 1, page + 1);
    else if (action === 'last') page = total - 1;
    try {
      await i.update(build());
    } catch (err) {
      console.error('[PAGINATION]', err.message);
    }
  });

  collector.on('end', async () => {
    try {
      await message.edit({ components: [] });
    } catch {
      /* message supprimé */
    }
  });
}

function chunk(array, size) {
  const out = [];
  for (let i = 0; i < array.length; i += size) out.push(array.slice(i, i + size));
  return out;
}

module.exports = { paginate, chunk };
