'use strict';

/**
 * MIZAK PALACE - Moteur de giveaways
 * ------------------------------------------------------------
 * Persistance SQLite, boutons, conditions, multiplicateurs,
 * drops instantanés, réclamation, reroll et scheduler.
 */

const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const db = require('../../db');
const { baseEmbed, COLORS, discordTime, formatDuration, truncate } = require('./embeds');
const { sendLog, safeDM } = require('./helpers');

const ACTIVE_STATUSES = ['active', 'paused', 'drop'];
let schedulerHandle = null;

function json(value, fallback) {
  try {
    const parsed = JSON.parse(value || '');
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function getGiveaway(id) {
  return db.db.prepare('SELECT * FROM giveaways WHERE id = ?').get(Number(id)) || null;
}

function getEntries(id) {
  return db.db
    .prepare('SELECT * FROM giveaway_entries WHERE giveaway_id = ? ORDER BY entries DESC, ts ASC')
    .all(Number(id));
}

function countEntries(id) {
  return db.db.prepare('SELECT COUNT(*) AS c FROM giveaway_entries WHERE giveaway_id = ?').get(Number(id)).c;
}

function totalEntries(id) {
  return db.db
    .prepare('SELECT COALESCE(SUM(entries), 0) AS c FROM giveaway_entries WHERE giveaway_id = ?')
    .get(Number(id)).c;
}

function prizeLabel(gw) {
  if (gw.prize_type === 'product') {
    const product = db.getProductById(gw.product_id);
    return product ? `${product.name} (${gw.days} jour(s))` : (gw.prize_value || 'Produit supprimé');
  }
  return gw.prize_value || 'Clé MIZAK PALACE';
}

function requirements(gw) {
  return json(gw.requirements_json, {});
}

function multipliers(gw) {
  return json(gw.multipliers_json, []);
}

function requirementsText(gw) {
  const req = requirements(gw);
  const lines = [];
  if (req.requiredRole) lines.push(`• Rôle requis : <@&${req.requiredRole}>`);
  if (req.forbiddenRole) lines.push(`• Rôle interdit : <@&${req.forbiddenRole}>`);
  if (req.minAccountAgeDays) lines.push(`• Compte Discord : ${req.minAccountAgeDays} jour(s) minimum`);
  if (req.minMemberDays) lines.push(`• Ancienneté serveur : ${req.minMemberDays} jour(s) minimum`);
  return lines.length ? lines.join('\n') : '• Aucune condition particulière';
}

function multipliersText(gw) {
  const list = multipliers(gw);
  if (!list.length) return null;
  return list.map((m) => `<@&${m.roleId}> ×${m.multiplier}`).join(' • ');
}

function buildEmbed(gw) {
  const count = countEntries(gw.id);
  const total = totalEntries(gw.id);
  const winners = json(gw.winners_json, []);
  const ended = ['ended', 'cancelled', 'pending_stock'].includes(gw.status);
  const embed = baseEmbed(gw.status === 'cancelled' ? COLORS.danger : ended ? COLORS.gold : COLORS.purple)
    .setTitle(`🎁 ${gw.title || 'Giveaway MIZAK PALACE'}`)
    .setDescription(
      [
        `**Prix :** ${prizeLabel(gw)}`,
        `**Gagnant(s) :** ${gw.winners}`,
        `**Hôte :** <@${gw.host_id}>`,
        gw.status === 'drop'
          ? '**⚡ Drop instantané :** le premier qui clique gagne la clé !'
          : `**Fin :** ${discordTime(gw.end_ts, 'R')} (${discordTime(gw.end_ts, 'f')})`,
        gw.description ? `\n${truncate(gw.description, 500)}` : '',
      ].filter(Boolean).join('\n')
    )
    .addFields(
      { name: '👥 Participants', value: `**${count}** personne(s) • **${total}** entrée(s)`, inline: true },
      { name: '📌 Statut', value: gw.status, inline: true }
    );

  const mult = multipliersText(gw);
  if (mult) embed.addFields({ name: '🚀 Multiplicateurs', value: mult, inline: false });
  if (!['drop'].includes(gw.status)) embed.addFields({ name: '📋 Conditions', value: requirementsText(gw), inline: false });

  if (winners.length) {
    embed.addFields({
      name: '🏆 Gagnant(s)',
      value: winners
        .map((w) => `<@${w.userId}>${w.claimed ? ' ✅' : w.expired ? ' ⌛' : ' ⏳'}`)
        .join('\n')
        .slice(0, 1024),
      inline: false,
    });
  }

  if (gw.status === 'paused') embed.setColor(COLORS.warning);
  return embed;
}

function buildComponents(gw) {
  if (gw.status === 'active') {
    return [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`gw:join:${gw.id}`)
          .setLabel('Participer / Quitter')
          .setEmoji('🎉')
          .setStyle(ButtonStyle.Primary)
      ),
    ];
  }
  if (gw.status === 'drop') {
    return [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`gw:drop:${gw.id}`)
          .setLabel('Récupérer la clé')
          .setEmoji('⚡')
          .setStyle(ButtonStyle.Danger)
      ),
    ];
  }
  if (gw.status === 'paused') {
    return [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`gw:join:${gw.id}`)
          .setLabel('Giveaway en pause')
          .setEmoji('⏸️')
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(true)
      ),
    ];
  }
  return [];
}

async function publish(client, gw) {
  if (!gw?.channel_id) return gw;
  try {
    const channel = await client.channels.fetch(gw.channel_id).catch(() => null);
    if (!channel?.isTextBased?.()) return gw;
    const payload = { embeds: [buildEmbed(gw)], components: buildComponents(gw) };
    if (gw.message_id) {
      const message = await channel.messages.fetch(gw.message_id).catch(() => null);
      if (message) {
        await message.edit(payload);
        return gw;
      }
    }
    const message = await channel.send(payload);
    db.db.prepare('UPDATE giveaways SET message_id = ? WHERE id = ?').run(message.id, gw.id);
    return getGiveaway(gw.id);
  } catch (err) {
    console.error('[GIVEAWAY] Publication impossible :', err.message);
    return gw;
  }
}

async function createGiveaway(client, opts) {
  const now = Date.now();
  const start = opts.startTs ? Number(opts.startTs) : now;
  const days = Math.max(0.01, Number(opts.days) || 1);
  const status = opts.drop ? 'drop' : start > now + 3000 ? 'scheduled' : 'active';
  const end = status === 'scheduled' ? start + days * 86_400_000 : now + days * 86_400_000;
  const info = db.db
    .prepare(
      `INSERT INTO giveaways
       (channel_id, guild_id, prize_type, prize_value, product_id, days, winners, end_ts, status,
        host_id, requirements_json, multipliers_json, paused, created, start_ts, claim_hours,
        winners_json, title, description, is_drop)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, '[]', ?, ?, ?)`
    )
    .run(
      opts.channelId,
      opts.guildId,
      opts.prizeType || 'product',
      opts.prizeValue || null,
      opts.productId || null,
      days,
      Math.max(1, Number(opts.winners) || 1),
      end,
      status,
      opts.hostId,
      JSON.stringify(opts.requirements || {}),
      JSON.stringify(opts.multipliers || []),
      now,
      start,
      Math.max(1, Number(opts.claimHours) || Number(db.getSetting('giveaway_claim_hours', 24)) || 24),
      opts.title || null,
      opts.description || null,
      opts.drop ? 1 : 0
    );

  let gw = getGiveaway(info.lastInsertRowid);
  if (status !== 'scheduled') gw = await publish(client, gw);
  return gw;
}

async function startScheduled(client) {
  const now = Date.now();
  const rows = db.db.prepare("SELECT * FROM giveaways WHERE status = 'scheduled' AND start_ts <= ?").all(now);
  for (const gw of rows) {
    const end = now + Number(gw.days) * 86_400_000;
    db.db
      .prepare("UPDATE giveaways SET status = 'active', start_ts = ?, end_ts = ? WHERE id = ?")
      .run(now, end, gw.id);
    const fresh = getGiveaway(gw.id);
    await publish(client, fresh);
    await sendLog(client, {
      action: 'giveaway.start',
      target: `#${gw.id}`,
      details: `Giveaway programmé démarré : ${prizeLabel(gw)}`,
      severity: 'info',
    });
  }
}

function pickWinners(entries, count, exclude = []) {
  const excluded = new Set(exclude.map(String));
  const pool = [];
  for (const entry of entries) {
    if (excluded.has(String(entry.user_id))) continue;
    const weight = Math.max(1, Math.min(10, Number(entry.entries) || 1));
    for (let i = 0; i < weight; i += 1) pool.push(String(entry.user_id));
  }
  const chosen = new Set();
  let guard = 0;
  while (chosen.size < count && pool.length && guard < 10_000) {
    guard += 1;
    const index = Math.floor(Math.random() * pool.length);
    const userId = pool.splice(index, 1)[0];
    if (!excluded.has(userId)) chosen.add(userId);
  }
  return [...chosen];
}

function allocatePrize(gw, userId) {
  if (gw.prize_type === 'product') {
    if (!gw.product_id) return { error: 'Produit manquant.' };
    const license = db.takeStockKey(gw.product_id, userId);
    if (!license) return { error: 'Stock vide.' };
    return { key: license.key, licenseId: license.id };
  }

  const rawKey = String(gw.prize_value || '').trim();
  if (!rawKey) return { error: 'Clé manquante.' };
  const license = db.findLicenseByKey(rawKey);
  if (!license) return { key: rawKey, licenseId: null };
  if (license.discord_id && String(license.discord_id) !== String(userId)) {
    return { error: 'Clé déjà liée à un autre utilisateur.' };
  }
  const result = db.activate(license.key, userId);
  if (!result.ok && result.code !== 'hwid_mismatch') return { error: result.message };
  return { key: license.key, licenseId: license.id };
}

async function dmWinner(client, gw, winner) {
  try {
    const user = await client.users.fetch(winner.userId).catch(() => null);
    if (!user) throw new Error('Utilisateur introuvable');
    const embed = baseEmbed(COLORS.gold)
      .setTitle('🏆 Tu as gagné un giveaway MIZAK PALACE !')
      .setDescription(
        [
          `**Prix :** ${prizeLabel(gw)}`,
          `**Giveaway :** #${gw.id} — ${gw.title || 'Giveaway'}`,
          '',
          `**Ta clé :** \`${winner.key}\``,
          '',
          winner.claimed
            ? 'La clé est déjà activée sur ton compte. Conserve-la précieusement.'
            : 'Clique sur le bouton ci-dessous pour confirmer la réception. Sans confirmation, la clé pourra être remise en jeu.',
        ].join('\n')
      )
      .setFooter({ text: 'MIZAK PALACE • Garde cette clé secrète' });
    const payload = { embeds: [embed] };
    if (!winner.claimed) {
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`gw:claim:${gw.id}`).setLabel('Réclamer ma clé').setEmoji('✅').setStyle(ButtonStyle.Success)
      );
      payload.components = [row];
    }
    await user.send(payload);
    return true;
  } catch (err) {
    await sendLog(client, {
      action: 'giveaway.dm_failed',
      target: winner.userId,
      details: `Impossible d'envoyer la clé du giveaway #${gw.id} : ${err.message}`,
      severity: 'warning',
    });
    return false;
  }
}

async function endGiveaway(client, id, { manual = false, reason = 'fin' } = {}) {
  let gw = getGiveaway(id);
  if (!gw) return { ok: false, message: 'Giveaway introuvable.' };
  if (!['active', 'paused', 'pending_stock'].includes(gw.status)) {
    return { ok: false, message: `Giveaway déjà ${gw.status}.` };
  }

  const entries = getEntries(gw.id);
  if (!entries.length) {
    db.db.prepare("UPDATE giveaways SET status = 'ended', ended_at = ?, winners_json = '[]' WHERE id = ?").run(Date.now(), gw.id);
    gw = getGiveaway(gw.id);
    await publish(client, gw);
    await sendLog(client, {
      action: 'giveaway.end',
      target: `#${gw.id}`,
      details: `Giveaway terminé sans participant (${reason}).`,
      severity: 'warning',
    });
    return { ok: true, winners: [], empty: true };
  }

  const requested = Math.max(1, Number(gw.winners) || 1);
  const selected = pickWinners(entries, requested);
  const winners = [];
  let stockError = false;

  for (const userId of selected) {
    const prize = allocatePrize(gw, userId);
    if (!prize || prize.error) {
      stockError = true;
      continue;
    }
    winners.push({ userId, key: prize.key, licenseId: prize.licenseId, claimed: false, expired: false, wonAt: Date.now() });
  }

  if (!winners.length) {
    db.db.prepare("UPDATE giveaways SET status = 'pending_stock', ended_at = ? WHERE id = ?").run(Date.now(), gw.id);
    gw = getGiveaway(gw.id);
    await publish(client, gw);
    await sendLog(client, {
      action: 'giveaway.pending_stock',
      target: `#${gw.id}`,
      details: `Stock vide pour le giveaway #${gw.id}. Reroll en attente, alerte admin.`,
      severity: 'danger',
    });
    return { ok: false, message: 'Stock vide : giveaway en attente de réapprovisionnement.', pending: true };
  }

  db.db
    .prepare("UPDATE giveaways SET status = 'ended', ended_at = ?, winners_json = ? WHERE id = ?")
    .run(Date.now(), JSON.stringify(winners), gw.id);
  gw = getGiveaway(gw.id);

  for (const winner of winners) await dmWinner(client, gw, winner);
  await publish(client, gw);

  await sendLog(client, {
    action: 'giveaway.end',
    target: `#${gw.id}`,
    details: `Giveaway terminé (${reason}). Gagnants : ${winners.map((w) => w.userId).join(', ')}${stockError ? ' — stock partiel' : ''}.`,
    severity: 'success',
  });

  return { ok: true, winners, stockError };
}

async function rerollGiveaway(client, id, { keepOld = false, exclude = [] } = {}) {
  let gw = getGiveaway(id);
  if (!gw) return { ok: false, message: 'Giveaway introuvable.' };
  const oldWinners = json(gw.winners_json, []);
  const entries = getEntries(gw.id);
  const excluded = [...exclude, ...(keepOld ? [] : oldWinners.map((w) => w.userId))];
  const selected = pickWinners(entries, 1, excluded);
  if (!selected.length) return { ok: false, message: 'Aucun participant éligible pour le reroll.' };

  const userId = selected[0];
  const prize = allocatePrize(gw, userId);
  if (!prize || prize.error) {
    db.db.prepare("UPDATE giveaways SET status = 'pending_stock' WHERE id = ?").run(gw.id);
    await sendLog(client, {
      action: 'giveaway.reroll_stock',
      target: `#${gw.id}`,
      details: `Reroll impossible (${prize?.error || 'stock vide'}).`,
      severity: 'danger',
    });
    return { ok: false, message: prize?.error || 'Stock vide.' };
  }

  const winner = { userId, key: prize.key, licenseId: prize.licenseId, claimed: false, expired: false, wonAt: Date.now() };
  const winners = keepOld ? [...oldWinners, winner] : [winner];
  db.db.prepare('UPDATE giveaways SET winners_json = ?, status = ? WHERE id = ?').run(
    JSON.stringify(winners),
    'ended',
    gw.id
  );
  gw = getGiveaway(gw.id);
  await dmWinner(client, gw, winner);
  await publish(client, gw);
  await sendLog(client, {
    action: 'giveaway.reroll',
    target: `#${gw.id}`,
    details: `Nouveau gagnant : ${userId}`,
    severity: 'info',
  });
  return { ok: true, winner };
}

async function cancelGiveaway(client, id) {
  const gw = getGiveaway(id);
  if (!gw) return { ok: false, message: 'Giveaway introuvable.' };
  db.db.prepare("UPDATE giveaways SET status = 'cancelled', ended_at = ? WHERE id = ?").run(Date.now(), id);
  const fresh = getGiveaway(id);
  await publish(client, fresh);
  await sendLog(client, {
    action: 'giveaway.cancel',
    target: `#${id}`,
    details: `Giveaway annulé : ${prizeLabel(gw)}`,
    severity: 'warning',
  });
  return { ok: true };
}

async function pauseGiveaway(client, id) {
  const gw = getGiveaway(id);
  if (!gw || gw.status !== 'active') return { ok: false, message: 'Giveaway actif introuvable.' };
  db.db.prepare("UPDATE giveaways SET status = 'paused', paused = 1, paused_at = ? WHERE id = ?").run(Date.now(), id);
  await publish(client, getGiveaway(id));
  return { ok: true };
}

async function resumeGiveaway(client, id) {
  const gw = getGiveaway(id);
  if (!gw || gw.status !== 'paused') return { ok: false, message: 'Giveaway en pause introuvable.' };
  const pausedFor = gw.paused_at ? Date.now() - Number(gw.paused_at) : 0;
  db.db
    .prepare("UPDATE giveaways SET status = 'active', paused = 0, paused_at = NULL, end_ts = end_ts + ? WHERE id = ?")
    .run(pausedFor, id);
  await publish(client, getGiveaway(id));
  return { ok: true };
}

async function editGiveaway(client, id, patch) {
  const gw = getGiveaway(id);
  if (!gw) return { ok: false, message: 'Giveaway introuvable.' };
  const allowed = ['title', 'description', 'prize_value', 'product_id', 'prize_type', 'days', 'winners'];
  const sets = [];
  const values = [];
  for (const [key, value] of Object.entries(patch)) {
    if (!allowed.includes(key)) continue;
    sets.push(`${key} = ?`);
    values.push(value);
  }
  if (patch.days != null) {
    const start = Number(gw.start_ts || gw.created || Date.now());
    sets.push('end_ts = ?');
    values.push(start + Number(patch.days) * 86_400_000);
  }
  if (!sets.length) return { ok: false, message: 'Aucun champ à modifier.' };
  values.push(id);
  db.db.prepare(`UPDATE giveaways SET ${sets.join(', ')} WHERE id = ?`).run(...values);
  const fresh = getGiveaway(id);
  await publish(client, fresh);
  return { ok: true, giveaway: fresh };
}

async function deleteGiveaway(client, id) {
  const gw = getGiveaway(id);
  if (!gw) return { ok: false, message: 'Giveaway introuvable.' };
  if (gw.message_id && gw.channel_id) {
    const channel = await client.channels.fetch(gw.channel_id).catch(() => null);
    const message = channel ? await channel.messages.fetch(gw.message_id).catch(() => null) : null;
    if (message) await message.delete().catch(() => {});
  }
  db.db.prepare('DELETE FROM giveaway_entries WHERE giveaway_id = ?').run(id);
  db.db.prepare('DELETE FROM giveaways WHERE id = ?').run(id);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Conditions & participation
// ---------------------------------------------------------------------------
function checkRequirements(member, gw) {
  const req = requirements(gw);
  if (req.requiredRole && !member.roles.cache.has(String(req.requiredRole))) {
    return { ok: false, message: `Tu dois avoir le rôle <@&${req.requiredRole}> pour participer.` };
  }
  if (req.forbiddenRole && member.roles.cache.has(String(req.forbiddenRole))) {
    return { ok: false, message: `Le rôle <@&${req.forbiddenRole}> ne peut pas participer.` };
  }
  if (req.minAccountAgeDays) {
    const days = (Date.now() - member.user.createdTimestamp) / 86_400_000;
    if (days < Number(req.minAccountAgeDays)) {
      return { ok: false, message: `Ton compte Discord doit avoir au moins ${req.minAccountAgeDays} jour(s).` };
    }
  }
  if (req.minMemberDays) {
    const days = (Date.now() - (member.joinedTimestamp || Date.now())) / 86_400_000;
    if (days < Number(req.minMemberDays)) {
      return { ok: false, message: `Tu dois être sur le serveur depuis au moins ${req.minMemberDays} jour(s).` };
    }
  }
  return { ok: true };
}

function entryWeight(member, gw) {
  let weight = 1;
  for (const m of multipliers(gw)) {
    if (member.roles.cache.has(String(m.roleId))) weight = Math.max(weight, Number(m.multiplier) || 1);
  }
  return Math.min(10, weight);
}

function detectMultiAccount(gwId, userId) {
  const participants = getEntries(gwId).map((e) => String(e.user_id));
  const mine = db.getLicensesByDiscord(userId).filter((l) => l.hwid || l.ip);
  if (!mine.length) return null;
  for (const other of participants) {
    if (other === String(userId)) continue;
    const theirs = db.getLicensesByDiscord(other);
    for (const a of mine) {
      for (const b of theirs) {
        if (a.hwid && b.hwid && a.hwid === b.hwid) return { userId: other, type: 'HWID' };
        if (a.ip && b.ip && a.ip === b.ip) return { userId: other, type: 'IP' };
      }
    }
  }
  return null;
}

async function joinGiveaway(client, interaction, gw) {
  if (gw.status !== 'active') return { ok: false, message: `Ce giveaway est ${gw.status}.` };
  if (Number(gw.end_ts) <= Date.now()) return { ok: false, message: 'Ce giveaway est terminé.' };
  if (db.isUserBlacklisted(interaction.user.id)) return { ok: false, message: 'Tu es blacklisté, participation refusée.' };
  if (db.db.prepare('SELECT 1 FROM giveaway_blacklist WHERE user_id = ?').get(interaction.user.id)) {
    return { ok: false, message: 'Tu es exclu des giveaways.' };
  }
  const req = checkRequirements(interaction.member, gw);
  if (!req.ok) return req;

  const existing = db.db
    .prepare('SELECT * FROM giveaway_entries WHERE giveaway_id = ? AND user_id = ?')
    .get(gw.id, interaction.user.id);

  if (existing) {
    db.db.prepare('DELETE FROM giveaway_entries WHERE giveaway_id = ? AND user_id = ?').run(gw.id, interaction.user.id);
    await publish(client, getGiveaway(gw.id));
    return { ok: true, left: true, message: 'Tu ne participes plus à ce giveaway.' };
  }

  const weight = entryWeight(interaction.member, gw);
  db.db
    .prepare('INSERT INTO giveaway_entries (giveaway_id, user_id, entries, ts) VALUES (?, ?, ?, ?)')
    .run(gw.id, interaction.user.id, weight, new Date().toISOString());

  const multi = detectMultiAccount(gw.id, interaction.user.id);
  if (multi) {
    await sendLog(client, {
      action: 'security.giveaway_multi',
      target: interaction.user.id,
      details: `Soupçon de multi-compte sur le giveaway #${gw.id} : ${multi.type} partagé avec <@${multi.userId}>.`,
      severity: 'danger',
    });
  }

  await publish(client, getGiveaway(gw.id));
  return {
    ok: true,
    joined: true,
    message: `Participation enregistrée avec **${weight} entrée(s)** ! Bonne chance 🍀`,
  };
}

async function dropGiveaway(client, interaction, gw) {
  const result = db.db
    .prepare("UPDATE giveaways SET status = 'ended', ended_at = ? WHERE id = ? AND status = 'drop'")
    .run(Date.now(), gw.id);
  if (!result.changes) return { ok: false, message: 'Trop tard, quelqu’un a déjà récupéré la clé !' };

  const prize = allocatePrize(gw, interaction.user.id);
  if (!prize || prize.error) {
    db.db.prepare("UPDATE giveaways SET status = 'pending_stock' WHERE id = ?").run(gw.id);
    await publish(client, getGiveaway(gw.id));
    await sendLog(client, {
      action: 'giveaway.drop_stock',
      target: `#${gw.id}`,
      details: `Drop sans stock : ${prize?.error || 'stock vide'}`,
      severity: 'danger',
    });
    return { ok: false, message: 'Stock vide, préviens un administrateur.' };
  }

  const winner = { userId: interaction.user.id, key: prize.key, licenseId: prize.licenseId, claimed: true, expired: false, wonAt: Date.now() };
  db.db.prepare('UPDATE giveaways SET winners_json = ? WHERE id = ?').run(JSON.stringify([winner]), gw.id);
  const fresh = getGiveaway(gw.id);
  await publish(client, fresh);
  await dmWinner(client, fresh, winner);
  await sendLog(client, {
    action: 'giveaway.drop',
    target: `#${gw.id}`,
    details: `<@${interaction.user.id}> a remporté le drop instantané.`,
    severity: 'success',
  });
  return { ok: true, winner };
}

async function claimPrize(interaction, id) {
  const gw = getGiveaway(id);
  if (!gw) return { ok: false, message: 'Giveaway introuvable.' };
  const winners = json(gw.winners_json, []);
  const winner = winners.find((w) => String(w.userId) === String(interaction.user.id));
  if (!winner) return { ok: false, message: 'Tu ne fais pas partie des gagnants.' };
  if (winner.claimed) return { ok: true, already: true, message: 'Tu as déjà réclamé ce prix.' };
  winner.claimed = true;
  winner.claimedAt = Date.now();
  db.db.prepare('UPDATE giveaways SET winners_json = ? WHERE id = ?').run(JSON.stringify(winners), gw.id);
  return { ok: true, message: 'Prix réclamé avec succès. Conserve ta clé précieusement !' };
}

async function handleButton(interaction) {
  const [, action, rawId] = interaction.customId.split(':');
  const id = Number(rawId);
  const gw = getGiveaway(id);
  if (!gw) {
    return interaction.reply({ content: 'Giveaway introuvable.', ephemeral: true });
  }

  if (action === 'join') {
    const result = await joinGiveaway(interaction.client, interaction, gw);
    return interaction.reply({ content: result.message, ephemeral: true });
  }
  if (action === 'drop') {
    const result = await dropGiveaway(interaction.client, interaction, gw);
    return interaction.reply({
      content: result.ok
        ? '⚡ **Félicitations !** Tu as remporté le drop. La clé t’a été envoyée en message privé.'
        : result.message,
      ephemeral: true,
    });
  }
  if (action === 'claim') {
    const result = await claimPrize(interaction, id);
    return interaction.reply({ content: result.message, ephemeral: true });
  }
  return interaction.reply({ content: 'Action inconnue.', ephemeral: true });
}

// ---------------------------------------------------------------------------
// Scheduler
// ---------------------------------------------------------------------------
async function tick(client) {
  if (!client?.isReady?.()) return;
  await startScheduled(client);

  const due = db.db
    .prepare("SELECT * FROM giveaways WHERE status IN ('active','paused') AND end_ts <= ?")
    .all(Date.now());
  for (const gw of due) {
    if (gw.status === 'paused') continue;
    await endGiveaway(client, gw.id, { reason: 'timer' });
  }

  const pending = db.db.prepare("SELECT * FROM giveaways WHERE status = 'pending_stock'").all();
  for (const gw of pending) {
    if (gw.prize_type === 'product' && db.stockCount(gw.product_id) > 0) {
      db.db.prepare("UPDATE giveaways SET status = 'active', end_ts = ? WHERE id = ?").run(Date.now(), gw.id);
      await endGiveaway(client, gw.id, { reason: 'restock' });
    } else if (gw.prize_type === 'key' && db.findLicenseByKey(gw.prize_value)) {
      db.db.prepare("UPDATE giveaways SET status = 'active', end_ts = ? WHERE id = ?").run(Date.now(), gw.id);
      await endGiveaway(client, gw.id, { reason: 'restock' });
    }
  }

  const ended = db.db
    .prepare("SELECT * FROM giveaways WHERE status = 'ended' AND ended_at IS NOT NULL")
    .all();
  for (const gw of ended) {
    const winners = json(gw.winners_json, []);
    if (!winners.length) continue;
    const deadline = Number(gw.ended_at) + Number(gw.claim_hours || 24) * 3_600_000;
    if (Date.now() < deadline) continue;
    const unclaimed = winners.filter((w) => !w.claimed && !w.expired);
    if (!unclaimed.length) continue;
    for (const winner of unclaimed) {
      winner.expired = true;
      winner.expiredAt = Date.now();
    }
    db.db.prepare('UPDATE giveaways SET winners_json = ? WHERE id = ?').run(JSON.stringify(winners), gw.id);
    for (const winner of unclaimed) {
      await sendLog(client, {
        action: 'giveaway.claim_expired',
        target: winner.userId,
        details: `Le gagnant n'a pas réclamé le giveaway #${gw.id}. Reroll automatique.`,
        severity: 'warning',
      });
      await rerollGiveaway(client, gw.id, { keepOld: true, exclude: [winner.userId] });
    }
  }
}

function startScheduler(client) {
  if (schedulerHandle) clearInterval(schedulerHandle);
  schedulerHandle = setInterval(() => {
    tick(client).catch((err) => console.error('[GIVEAWAY] Scheduler :', err.message));
  }, 15_000);
  setTimeout(() => tick(client).catch(() => {}), 8_000);
  console.log('[GIVEAWAY] Scheduler démarré (15s).');
}

function stopScheduler() {
  if (schedulerHandle) clearInterval(schedulerHandle);
  schedulerHandle = null;
}

module.exports = {
  ACTIVE_STATUSES,
  getGiveaway,
  getEntries,
  countEntries,
  totalEntries,
  prizeLabel,
  buildEmbed,
  buildComponents,
  publish,
  createGiveaway,
  startScheduled,
  endGiveaway,
  rerollGiveaway,
  cancelGiveaway,
  pauseGiveaway,
  resumeGiveaway,
  editGiveaway,
  deleteGiveaway,
  joinGiveaway,
  dropGiveaway,
  claimPrize,
  handleButton,
  pickWinners,
  tick,
  startScheduler,
  stopScheduler,
  json,
};
