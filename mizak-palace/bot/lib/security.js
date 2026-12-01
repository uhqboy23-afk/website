'use strict';

/**
 * MIZAK PALACE - Systèmes automatiques de sécurité et de confort.
 */

const db = require('../../db');
const { baseEmbed, statusEmbed, COLORS, warningEmbed, successEmbed, discordTime } = require('./embeds');
const { sendLog, keyMask, safeDM } = require('./helpers');

const joinTracker = new Map();
let securityHandle = null;
let autoUnlockHandle = null;

// ---------------------------------------------------------------------------
// Anti-raid
// ---------------------------------------------------------------------------
async function handleMemberAdd(client, member) {
  const guildId = member.guild.id;
  const now = Date.now();
  const windowMs = 30_000;
  const threshold = Math.max(3, Number(db.getSetting('antiraid_threshold', 8)) || 8);
  const list = (joinTracker.get(guildId) || []).filter((t) => now - t < windowMs);
  list.push(now);
  joinTracker.set(guildId, list);

  if (list.length >= threshold) {
    const action = db.getSetting('antiraid_action', 'alert');
    await sendLog(client, {
      action: 'security.antiraid',
      target: guildId,
      details: `🚨 **${list.length} arrivées en 30 secondes** sur ${member.guild.name}. Action configurée : **${action}**.`,
      severity: 'danger',
    });
    if (action === 'lockdown') {
      db.setSetting('lockdown', '1');
      await sendLog(client, {
        action: 'security.lockdown',
        target: guildId,
        details: 'Lockdown automatique activé (anti-raid). Les /redeem et /reset sont bloqués.',
        severity: 'critical',
      });
      if (autoUnlockHandle) clearTimeout(autoUnlockHandle);
      autoUnlockHandle = setTimeout(async () => {
        db.setSetting('lockdown', '0');
        await sendLog(client, {
          action: 'security.lockdown_off',
          target: guildId,
          details: 'Lockdown automatique levé après 10 minutes.',
          severity: 'warning',
        });
      }, 10 * 60_000);
    }
  }

  // Bienvenue
  const welcomeChannelId = db.getSetting('welcome_channel');
  if (welcomeChannelId) {
    try {
      const channel = await client.channels.fetch(welcomeChannelId).catch(() => null);
      if (channel?.isTextBased?.()) {
        const message = (db.getSetting('welcome_message') || 'Bienvenue {user} sur **{server}** !')
          .replaceAll('{user}', `<@${member.id}>`)
          .replaceAll('{server}', member.guild.name)
          .replaceAll('{memberCount}', String(member.guild.memberCount));
        await channel.send({ content: message });
      }
    } catch (err) {
      console.error('[WELCOME]', err.message);
    }
  }

  // Autorole
  const autoRole = db.getSetting('autorole');
  if (autoRole) {
    try {
      await member.roles.add(autoRole, 'Autorole MIZAK PALACE');
    } catch (err) {
      console.error('[AUTOROLE]', err.message);
    }
  }
}

// ---------------------------------------------------------------------------
// Synchronisation des rôles clients
// ---------------------------------------------------------------------------
async function roleSync(client) {
  const roleId = db.getSetting('client_role');
  if (!roleId || !client?.isReady?.()) return { updated: 0 };
  const rows = db.db
    .prepare('SELECT DISTINCT discord_id FROM licenses WHERE discord_id IS NOT NULL')
    .all();
  let updated = 0;

  for (const row of rows) {
    const userId = row.discord_id;
    try {
      let member = null;
      for (const guild of client.guilds.cache.values()) {
        member = await guild.members.fetch(userId).catch(() => null);
        if (member) break;
      }
      if (!member) continue;
      const licenses = db.getLicensesByDiscord(userId);
      const valid = licenses.some((l) => {
        const state = db.licenseState(l);
        return state === 'active' || state === 'frozen';
      });
      const blacklisted = db.isUserBlacklisted(userId);
      const has = member.roles.cache.has(roleId);
      if (valid && !blacklisted && !has) {
        await member.roles.add(roleId, 'Synchronisation des rôles MIZAK PALACE');
        updated += 1;
      } else if ((!valid || blacklisted) && has) {
        await member.roles.remove(roleId, 'Synchronisation des rôles MIZAK PALACE');
        updated += 1;
      }
    } catch (err) {
      console.error(`[ROLES] ${userId} :`, err.message);
    }
  }
  if (updated) console.log(`[ROLES] ${updated} rôle(s) synchronisé(s).`);
  return { updated };
}

// ---------------------------------------------------------------------------
// Rappels d'expiration
// ---------------------------------------------------------------------------
async function expiryReminders(client) {
  if (!client?.isReady?.()) return 0;
  const rows = db.db
    .prepare(
      `SELECT l.*, p.name AS product_name FROM licenses l
       LEFT JOIN products p ON p.id = l.product_id
       WHERE l.discord_id IS NOT NULL AND l.expires_at IS NOT NULL
         AND l.banned = 0 AND l.lock_reason IS NULL
         AND julianday(l.expires_at) > julianday('now')`
    )
    .all();
  let sent = 0;
  const now = Date.now();

  for (const license of rows) {
    const remaining = new Date(license.expires_at).getTime() - now;
    if (remaining <= 0) continue;
    const days = remaining / 86_400_000;
    const configured = Math.max(1, Number(db.getSetting('reminder_days', 3)) || 3);
    const thresholds = [];
    if (days <= 1) thresholds.push(1);
    else if (days <= configured) thresholds.push(configured);
    for (const kind of thresholds) {
      const already = db.db
        .prepare('SELECT 1 FROM expiration_reminders WHERE license_id = ? AND kind = ?')
        .get(license.id, String(kind));
      if (already) continue;
      const user = await client.users.fetch(license.discord_id).catch(() => null);
      if (user) {
        const embed = baseEmbed(kind === 1 ? COLORS.warning : COLORS.purple)
          .setTitle(kind === 1 ? '⏰ Ta clé expire dans moins de 24h' : '⏰ Ta clé expire bientôt')
          .setDescription(
            [
              `**Produit :** ${license.product_name || 'Produit supprimé'}`,
              `**Clé :** \`${keyMask(license.key)}\``,
              `**Expiration :** ${discordTime(license.expires_at, 'f')} (${discordTime(license.expires_at, 'R')})`,
              '',
              'Pense à renouveler avant expiration pour ne pas perdre l’accès.',
            ].join('\n')
          )
          .setFooter({ text: 'MIZAK PALACE • Rappel automatique' });
        const ok = await safeDM(user, { embeds: [embed] });
        if (ok) sent += 1;
      }
      db.db
        .prepare('INSERT OR IGNORE INTO expiration_reminders (license_id, kind, sent_at) VALUES (?, ?, ?)')
        .run(license.id, String(kind), new Date().toISOString());
    }
  }
  if (sent) console.log(`[RAPPELS] ${sent} DM d'expiration envoyé(s).`);
  return sent;
}

// ---------------------------------------------------------------------------
// Statut des produits
// ---------------------------------------------------------------------------
async function updateStatusEmbed(client) {
  const channelId = db.getSetting('status_channel');
  if (!channelId || !client?.isReady?.()) return false;
  try {
    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (!channel?.isTextBased?.()) return false;
    const products = db.listProducts({ onlyVisible: false });
    const embed = statusEmbed(products);
    const messageId = db.getSetting('status_message_id');
    if (messageId) {
      const message = await channel.messages.fetch(messageId).catch(() => null);
      if (message) {
        await message.edit({ embeds: [embed] });
        return true;
      }
    }
    const message = await channel.send({ embeds: [embed] });
    db.setSetting('status_message_id', message.id);
    return true;
  } catch (err) {
    console.error('[STATUT]', err.message);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Stock bas / restock
// ---------------------------------------------------------------------------
async function lowStockScan(client) {
  if (!client?.isReady?.()) return 0;
  const threshold = Number(db.getSetting('low_stock_threshold', 5)) || 5;
  const channelId = db.getSetting('low_stock_channel');
  if (!channelId) return 0;
  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased?.()) return 0;
  const roleId = db.getSetting('low_stock_role');
  let alerts = 0;

  for (const product of db.listProducts({ onlyVisible: true })) {
    const stock = db.stockCount(product.id);
    if (stock > threshold) continue;
    const last = Number(db.getSetting(`low_stock_last_${product.id}`, 0)) || 0;
    if (Date.now() - last < 6 * 3_600_000) continue;
    db.setSetting(`low_stock_last_${product.id}`, Date.now());
    const embed = warningEmbed(
      'Stock bas',
      `Le stock de **${product.name}** est passé à **${stock}** clé(s) (seuil : ${threshold}).`,
      [{ name: 'Produit', value: `${product.name} (#${product.id})`, inline: true }, { name: 'Stock', value: String(stock), inline: true }]
    );
    await channel.send({
      content: roleId ? `<@&${roleId}>` : undefined,
      embeds: [embed],
    }).catch((err) => console.error('[STOCK]', err.message));
    alerts += 1;
  }
  return alerts;
}

async function notifyRestock(client, product, oldStock, newStock) {
  const threshold = Number(db.getSetting('low_stock_threshold', 5)) || 5;
  if (oldStock >= threshold || newStock < threshold) return false;
  const channelId = db.getSetting('restock_channel') || db.getSetting('low_stock_channel');
  if (!channelId) return false;
  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased?.()) return false;
  const roleId = db.getSetting('restock_role') || db.getSetting('low_stock_role');
  const embed = successEmbed(
    'Restock disponible',
    `**${product.name}** est de nouveau en stock : **${newStock}** clé(s) disponible(s).`,
    [{ name: 'Seuil', value: String(threshold), inline: true }]
  );
  await channel.send({ content: roleId ? `<@&${roleId}>` : undefined, embeds: [embed] }).catch(() => {});
  return true;
}

// ---------------------------------------------------------------------------
// Alertes sécurité
// ---------------------------------------------------------------------------
async function alertOnce(client, type, fingerprint, details) {
  const exists = db.db
    .prepare("SELECT 1 FROM security_alerts WHERE type = ? AND fingerprint = ? AND julianday(created_at) > julianday('now', '-6 hours')")
    .get(type, fingerprint);
  if (exists) return false;
  db.db
    .prepare('INSERT INTO security_alerts (type, fingerprint, details, created_at) VALUES (?, ?, ?, ?)')
    .run(type, fingerprint, details, new Date().toISOString());
  await sendLog(client, { action: `security.${type}`, target: fingerprint, details, severity: 'danger' });
  return true;
}

async function securityScan(client) {
  if (!client?.isReady?.()) return 0;
  let alerts = 0;

  // Même HWID sur plusieurs licences actives
  const sharedHwid = db.db
    .prepare(
      `SELECT hwid, COUNT(*) AS c, GROUP_CONCAT(discord_id) AS users, GROUP_CONCAT(key) AS keys
       FROM licenses
       WHERE hwid IS NOT NULL AND hwid != '' AND banned = 0
         AND (expires_at IS NULL OR julianday(expires_at) > julianday('now'))
       GROUP BY hwid HAVING c > 1 LIMIT 20`
    )
    .all();
  for (const row of sharedHwid) {
    const keys = String(row.keys || '').split(',').map(keyMask).join(', ');
    const ok = await alertOnce(
      client,
      'shared_hwid',
      row.hwid,
      `HWID partagé par **${row.c}** licences actives.\nUtilisateurs : ${String(row.users || '').split(',').map((u) => `<@${u}>`).join(', ')}\nClés : ${keys}`
    );
    if (ok) alerts += 1;
  }

  // Tentatives de login échouées en masse
  const failed = db.db
    .prepare(
      `SELECT ip, COUNT(*) AS c FROM login_attempts
       WHERE success = 0 AND ip IS NOT NULL AND julianday(ts) > julianday('now', '-10 minutes')
       GROUP BY ip HAVING c >= 10 LIMIT 20`
    )
    .all();
  for (const row of failed) {
    const ok = await alertOnce(
      client,
      'failed_logins',
      row.ip,
      `**${row.c}** échecs de connexion en 10 minutes depuis l’IP \`${row.ip}\`.`
    );
    if (ok) alerts += 1;
  }

  // Une clé testée depuis plusieurs IP
  const multiIp = db.db
    .prepare(
      `SELECT license_key, COUNT(DISTINCT ip) AS c FROM login_attempts
       WHERE license_key IS NOT NULL AND ip IS NOT NULL AND julianday(ts) > julianday('now', '-1 hour')
       GROUP BY license_key HAVING c >= 3 LIMIT 20`
    )
    .all();
  for (const row of multiIp) {
    const ok = await alertOnce(
      client,
      'multi_ip',
      row.license_key,
      `La clé \`${keyMask(row.license_key)}\` a été utilisée depuis **${row.c} IP différentes** en 1 heure.`
    );
    if (ok) alerts += 1;
  }

  return alerts;
}

// ---------------------------------------------------------------------------
// Nettoyage nocturne
// ---------------------------------------------------------------------------
async function nightlyCleanup(client) {
  const now = new Date();
  if (now.getHours() !== 4) return false;
  const today = now.toISOString().slice(0, 10);
  if (db.getSetting('last_cleanup') === today) return false;
  db.setSetting('last_cleanup', today);

  const tickets = db.db
    .prepare("DELETE FROM tickets WHERE status = 'closed' AND julianday(closed_at) < julianday('now', '-30 days')")
    .run().changes;
  const giveaways = db.db
    .prepare("DELETE FROM giveaways WHERE status IN ('ended','cancelled') AND ended_at < ?")
    .run(Date.now() - 30 * 86_400_000).changes;
  const logs = db.db.prepare("DELETE FROM logs WHERE julianday(created_at) < julianday('now', '-90 days')").run().changes;
  const attempts = db.db.prepare("DELETE FROM login_attempts WHERE julianday(ts) < julianday('now', '-30 days')").run().changes;
  const alerts = db.db.prepare("DELETE FROM security_alerts WHERE julianday(created_at) < julianday('now', '-90 days')").run().changes;

  await sendLog(client, {
    action: 'system.cleanup',
    details: `Nettoyage nocturne : ${tickets} ticket(s), ${giveaways} giveaway(s), ${logs} log(s), ${attempts} tentative(s), ${alerts} alerte(s) supprimés.`,
    severity: 'info',
  });
  return true;
}

// ---------------------------------------------------------------------------
// Démarrage
// ---------------------------------------------------------------------------
function startSecurityScheduler(client) {
  if (securityHandle) clearInterval(securityHandle);
  securityHandle = setInterval(() => {
    securityScan(client).catch((err) => console.error('[SECURITE]', err.message));
    lowStockScan(client).catch((err) => console.error('[STOCK]', err.message));
    nightlyCleanup(client).catch((err) => console.error('[CLEANUP]', err.message));
  }, 5 * 60_000);

  setTimeout(() => {
    securityScan(client).catch(() => {});
    lowStockScan(client).catch(() => {});
  }, 20_000);

  setInterval(() => {
    for (const [guildId, list] of joinTracker.entries()) {
      const fresh = list.filter((t) => Date.now() - t < 30_000);
      if (fresh.length) joinTracker.set(guildId, fresh);
      else joinTracker.delete(guildId);
    }
  }, 60_000);
}

module.exports = {
  handleMemberAdd,
  roleSync,
  expiryReminders,
  updateStatusEmbed,
  lowStockScan,
  notifyRestock,
  securityScan,
  nightlyCleanup,
  startSecurityScheduler,
};
