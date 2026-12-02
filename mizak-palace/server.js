'use strict';

/**
 * MIZAK PALACE - API Express + site statique
 * ------------------------------------------------------------
 * Le meme processus sert :
 *   - le site public (HTML/CSS/JS) ;
 *   - l'API de licences (login, validation, reset) ;
 *   - l'API admin utilisee par admin.html et le bot Discord ;
 *   - un flux SSE pour le statut des produits en temps reel.
 *
 * Endpoints publics :
 *   GET  /api/v1/health
 *   GET  /api/v1/products
 *   GET  /api/v1/products/stream      (SSE)
 *   POST /api/v1/login                { key, hwid, ip? }
 *   POST /api/v1/validate             { token }
 *   POST /api/v1/reset                { key }
 *   POST /api/v1/client/event         { event }  (Bearer token loader)
 *   GET  /api/v1/stock
 *   GET  /api/v1/status
 *
 * Endpoints admin (Bearer admin ou x-admin-key) :
 *   POST   /api/v1/admin/login        { email, password }
 *   GET    /api/v1/admin/products
 *   PUT    /api/v1/admin/products/:slug
 *   PATCH  /api/v1/admin/products/:slug/status
 *   POST   /api/v1/admin/products/reset
 *   GET    /api/v1/admin/licenses
 *   POST   /api/v1/admin/licenses
 *   GET    /api/v1/admin/licenses/:key
 *   PATCH  /api/v1/admin/licenses/:key/bind
 *   POST   /api/v1/admin/licenses/:key/reset
 *   PATCH  /api/v1/admin/licenses/:key/status
 *   DELETE /api/v1/admin/licenses/:key
 *   GET    /api/v1/admin/activity
 *   GET    /api/v1/admin/stats
 *   POST   /api/v1/admin/keys         (compatibilite)
 *   POST   /api/v1/admin/blacklist
 */

require('./env');

const path = require('path');
const fs = require('fs');
const express = require('express');
const crypto = require('crypto');
const db = require('./db');

const PORT = Number(process.env.PORT || 3000);
const API_SECRET = process.env.API_SECRET || 'mizak-palace-dev-secret';
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || '';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@mizak.gg';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'MIZAK2026';
const ADMIN_NAME = process.env.ADMIN_NAME || 'Alex Mizak';
const LOADER_KEY = process.env.LOADER_KEY || '';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const SITE_DIR = process.env.SITE_DIR ? path.resolve(process.env.SITE_DIR) : path.join(__dirname, '..');
const SITE_PRODUCTS_FILE = path.join(__dirname, 'data', 'site-products.json');
const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(db.DATA_DIR, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const PLANS = {
  day: { days: 1, label: '1 jour' },
  week: { days: 7, label: '7 jours' },
  month: { days: 30, label: '30 jours' },
  life: { days: 0, label: 'À vie' },
};

const STATUS_TO_DB = {
  undetected: 'Undetected',
  updating: 'Updating',
  maintenance: 'Maintenance',
  offline: 'Down',
  down: 'Down',
};

const STATUS_TO_SITE = {
  undetected: 'undetected',
  updating: 'updating',
  maintenance: 'maintenance',
  down: 'offline',
  offline: 'offline',
};

// ---------------------------------------------------------------------------
// Tokens HMAC (aucune dependance externe)
// ---------------------------------------------------------------------------
function b64url(input) {
  return Buffer.from(input).toString('base64url');
}

function signPayload(payload) {
  const body = b64url(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', API_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyPayload(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', API_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig || '');
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function signToken(license) {
  return signPayload({
    lid: license.id,
    key: license.key,
    exp: Date.now() + 12 * 3600 * 1000,
  });
}

function verifyToken(token) {
  const data = verifyPayload(token);
  return data && data.lid ? data : null;
}

function signAdminToken(email) {
  return signPayload({
    role: 'admin',
    email,
    exp: Date.now() + 12 * 3600 * 1000,
  });
}

function verifyAdminToken(token) {
  const data = verifyPayload(token);
  return data && data.role === 'admin' ? data : null;
}

function signUserToken(user) {
  return signPayload({
    role: 'user',
    uid: user.id,
    email: user.email,
    exp: Date.now() + 7 * 24 * 3600 * 1000,
  });
}

function verifyUserToken(token) {
  const data = verifyPayload(token);
  return data && data.role === 'user' && data.uid ? data : null;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const expected = Buffer.from(parts[2], 'hex');
  if (!expected.length) return false;
  const actual = crypto.scryptSync(String(password), parts[1], expected.length);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a == null ? '' : a));
  const right = Buffer.from(String(b == null ? '' : b));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

// ---------------------------------------------------------------------------
// Rate limit simple en memoire
// ---------------------------------------------------------------------------
const hits = new Map();
function rateLimit(max = 30, windowMs = 60_000) {
  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = hits.get(ip) || { count: 0, reset: now + windowMs };
    if (now > entry.reset) {
      entry.count = 0;
      entry.reset = now + windowMs;
    }
    entry.count += 1;
    hits.set(ip, entry);
    if (entry.count > max) {
      return res.status(429).json({ ok: false, error: 'Trop de requetes, reessaie plus tard.' });
    }
    return next();
  };
}

function getIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length) return forwarded.split(',')[0].trim();
  return req.ip || req.socket.remoteAddress || null;
}

function isIpv4(value) {
  if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(value)) return false;
  return value.split('.').every((part) => Number(part) >= 0 && Number(part) <= 255);
}

// ---------------------------------------------------------------------------
// Produits du site
// ---------------------------------------------------------------------------
function readSiteProducts() {
  try {
    const list = JSON.parse(fs.readFileSync(SITE_PRODUCTS_FILE, 'utf8'));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function parsePrices(product) {
  try {
    const value = JSON.parse(product.prices_json || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function minPrice(prices, fallback = 0) {
  const values = Object.values(prices || {}).map(Number).filter((n) => Number.isFinite(n) && n > 0);
  return values.length ? Math.min(...values) : Number(fallback) || 0;
}

function toDbStatus(value) {
  if (value == null) return null;
  return STATUS_TO_DB[String(value).trim().toLowerCase()] || null;
}

function toSiteStatus(value) {
  return STATUS_TO_SITE[String(value || '').trim().toLowerCase()] || 'undetected';
}

function siteProduct(product) {
  return {
    slug: product.slug,
    game: product.game || '',
    status: toSiteStatus(product.status),
    visible: !!product.visibility,
    prices: parsePrices(product),
    price: Number(product.price) || 0,
    badge: product.badge || '',
    badgeTone: product.badge_tone || '',
    edition: product.edition || '',
    version: product.version || '',
    updatedAt: product.updated_at || null,
  };
}

function adminProduct(product) {
  return {
    ...siteProduct(product),
    id: product.id,
    name: product.name,
    description: product.description || '',
    image: product.image || '',
  };
}

function seedSiteProducts() {
  const items = readSiteProducts();
  let created = 0;
  for (const item of items) {
    if (!item || !item.slug) continue;
    const existing = db.getProduct(item.slug);
    if (!existing) {
      try {
        db.createProduct({
          name: `${item.name || item.slug} ${item.edition || ''}`.trim(),
          slug: item.slug,
          game: item.game || '',
          description: item.description || item.tagline || '',
          price: minPrice(item.prices),
          image: item.image || '',
          version: '1.0.0',
          status: toDbStatus(item.status) || 'Undetected',
          visibility: 1,
          edition: item.edition || '',
          prices: item.prices || {},
          badge: item.badge || '',
          badge_tone: item.badgeTone || '',
        });
        created += 1;
      } catch (error) {
        console.error(`[SEED] Impossible de creer ${item.slug} :`, error.message);
      }
      continue;
    }

    const patch = {};
    if (!existing.edition && item.edition) patch.edition = item.edition;
    if ((!existing.prices_json || existing.prices_json === '{}') && item.prices) patch.prices_json = JSON.stringify(item.prices);
    if (!existing.badge && item.badge) patch.badge = item.badge;
    if (!existing.badge_tone && item.badgeTone) patch.badge_tone = item.badgeTone;
    if (Object.keys(patch).length) db.updateProduct(existing.id, patch);
  }
  return created;
}

// ---------------------------------------------------------------------------
// Licences
// ---------------------------------------------------------------------------
function planFromDays(days) {
  const value = Number(days);
  if (value === 0) return 'life';
  if (value === 1) return 'day';
  if (value === 7) return 'week';
  if (value === 30) return 'month';
  if (value >= 365) return 'life';
  return 'custom';
}

function planLabelFromDays(days) {
  const plan = planFromDays(days);
  if (PLANS[plan]) return PLANS[plan].label;
  return `${Number(days)} jours`;
}

function formatExpiry(license) {
  if (Number(license.duration_days) === 0) return 'À vie';
  if (!license.expires_at) return 'À l’activation';
  const date = new Date(license.expires_at);
  if (isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function licenseStatus(license) {
  if (license.banned) return 'revoked';
  if (license.expires_at && new Date(license.expires_at).getTime() <= Date.now()) return 'expired';
  return 'active';
}

function adminLicense(license) {
  const product = license.product_id ? db.getProductById(license.product_id) : null;
  const status = licenseStatus(license);
  const siteUser = license.site_user_id ? db.getSiteUserById(license.site_user_id) : null;
  return {
    key: license.key,
    productSlug: product ? product.slug : '',
    productName: product ? product.name : '',
    plan: planFromDays(license.duration_days),
    planLabel: planLabelFromDays(license.duration_days),
    createdAt: license.created_at,
    expires: formatExpiry(license),
    status,
    label: status === 'revoked' ? 'Révoquée' : status === 'expired' ? 'Expiré' : 'Actif',
    ip: license.ip || 'Non liée',
    hwid: license.hwid || 'Non lié',
    activatedAt: license.activated_at || null,
    lastReset: license.last_reset || null,
    resetCount: Number(license.reset_count) || 0,
    note: license.note || '',
    discordId: license.discord_id || '',
    banned: !!license.banned,
    durationDays: Number(license.duration_days) || 0,
    siteUserId: license.site_user_id || null,
    siteUserName: siteUser ? siteUser.name : '',
    siteUserEmail: siteUser ? siteUser.email : '',
    lastLoginAt: license.last_login_at || null,
  };
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    status: user.status || 'active',
    createdAt: user.created_at || null,
    lastLoginAt: user.last_login_at || null,
    registerIp: user.register_ip || null,
    lastIp: user.last_ip || null,
  };
}

function adminUser(user) {
  return publicUser(user);
}

function publicLoaderFile(file) {
  return {
    id: file.id,
    name: file.name,
    version: file.version || '1.0.0',
    channel: file.channel || 'stable',
    size: Number(file.size) || 0,
    sha256: file.sha256 || '',
    notes: file.notes || '',
    kind: file.kind === 'bundle' ? 'bundle' : 'file',
    fileCount: Math.max(1, Number(file.file_count) || 1),
    entry: file.entry || '',
    active: !!file.active,
    downloads: Number(file.downloads) || 0,
    lastDownload: file.last_download || null,
    createdAt: file.created_at || null,
  };
}

function adminLoaderFile(file) {
  return {
    ...publicLoaderFile(file),
    downloadUrl: `/api/v1/loader/files/${file.id}/download`,
    adminDownloadUrl: `/api/v1/admin/files/${file.id}/download`,
    createdBy: file.created_by || null,
  };
}

function lookupAttempt(attempt) {
  const license = attempt.license_key ? db.findLicenseByKey(attempt.license_key) : null;
  const product = license && license.product_id ? db.getProductById(license.product_id) : null;
  return {
    id: attempt.id,
    key: attempt.license_key || null,
    hwid: attempt.hwid || null,
    ip: attempt.ip || null,
    success: !!attempt.success,
    ts: attempt.ts || null,
    productName: product ? product.name : '',
    productSlug: product ? product.slug : '',
    siteUserId: license ? license.site_user_id || null : null,
    license: license ? adminLicense(license) : null,
  };
}

const ORDER_STATUS_LABELS = {
  paid: 'Payée',
  pending: 'En attente',
  refunded: 'Remboursée',
  cancelled: 'Annulée',
};

const ORDER_STATUS_KEYS = {
  paid: 'paid',
  'payée': 'paid',
  'payee': 'paid',
  pending: 'pending',
  'en attente': 'pending',
  refunded: 'refunded',
  'remboursée': 'refunded',
  'remboursee': 'refunded',
  cancelled: 'cancelled',
  canceled: 'cancelled',
  'annulée': 'cancelled',
  'annulee': 'cancelled',
};

function adminOrder(order) {
  const name = [order.first_name, order.last_name].filter(Boolean).join(' ').trim();
  return {
    id: order.order_number,
    dbId: order.id,
    number: order.order_number,
    date: order.created_at,
    email: order.email || '',
    name: name || order.email || 'Client',
    firstName: order.first_name || '',
    lastName: order.last_name || '',
    discord: order.discord || '',
    payment: order.payment || 'card',
    items: order.items || [],
    subtotal: Number(order.subtotal) || 0,
    discount: Number(order.discount) || 0,
    total: Number(order.total) || 0,
    status: ORDER_STATUS_LABELS[order.status] || 'Payée',
    statusKey: order.status || 'paid',
    ip: order.ip || '',
    siteUserId: order.site_user_id || null,
  };
}

const AUDIT_ACTION_LABELS = {
  'order.create': 'Achat',
  'order.status': 'Statut de commande',
  'key.generate': 'Génération de clés',
  'api.keygen': 'Génération de clés (API)',
  'license.activate': 'Activation de licence',
  'license.reset': 'Reset HWID / IP',
  'license.bind': 'Liaison IP / HWID',
  'license.revoke': 'Clé révoquée',
  'license.unrevoke': 'Clé réactivée',
  'license.delete': 'Clé supprimée',
  'license.assign': 'Clé liée à un compte',
  'license.unassign': 'Clé déliée',
  'user.register': 'Inscription',
  'user.login': 'Connexion au site',
  'user.ban': 'Compte suspendu',
  'user.unban': 'Compte réactivé',
  'user.delete': 'Compte supprimé',
  'product.status': 'Statut produit',
  'product.reset': 'Catalogue réinitialisé',
  'file.upload': 'Fichier hébergé',
  'file.update': 'Fichier modifié',
  'file.delete': 'Fichier supprimé',
  'api.blacklist': 'Blacklist (API)',
};

function auditCategory(action, severity) {
  const value = String(action || '');
  if (value.startsWith('key.') || value.startsWith('license.')) return 'keys';
  if (value.startsWith('user.')) return 'accounts';
  if (value.startsWith('file.')) return 'files';
  if (value.startsWith('product.')) return 'products';
  if (value.startsWith('order.')) return 'admin';
  if (value.includes('blacklist') || severity === 'warning' || severity === 'error') return 'security';
  return 'admin';
}

function auditFromLog(row) {
  const category = auditCategory(row.action, row.severity);
  return {
    id: `log-${row.id}`,
    source: 'journal',
    category,
    categories: Array.from(new Set(['admin', category])),
    action: row.action,
    label: AUDIT_ACTION_LABELS[row.action] || row.action,
    actor: row.actor_id || 'système',
    target: row.target || '',
    details: row.details || '',
    severity: row.severity || 'info',
    ip: null,
    hwid: null,
    ts: row.created_at || null,
  };
}

function auditFromAttempt(row) {
  const license = row.license_key ? db.findLicenseByKey(row.license_key) : null;
  const product = license && license.product_id ? db.getProductById(license.product_id) : null;
  return {
    id: `attempt-${row.id}`,
    source: 'loader',
    category: 'loader',
    categories: row.success ? ['loader'] : ['loader', 'security'],
    action: row.success ? 'loader.login' : 'loader.failed',
    label: row.success ? 'Connexion loader réussie' : 'Connexion loader refusée',
    actor: row.license_key || 'clé inconnue',
    target: product ? product.name : '',
    details: row.success
      ? 'Clé validée par le loader'
      : 'Échec de validation de la clé ou du HWID',
    severity: row.success ? 'success' : 'warning',
    ip: row.ip || null,
    hwid: row.hwid || null,
    ts: row.ts || null,
  };
}

function auditFromSiteLogin(row) {
  return {
    id: `site-login-${row.id}`,
    source: 'site',
    category: 'accounts',
    categories: ['accounts'],
    action: 'site.login',
    label: 'Connexion au site',
    actor: row.email || 'compte',
    target: row.email || '',
    details: row.user_agent || '',
    severity: 'info',
    ip: row.ip || null,
    hwid: null,
    ts: row.ts || null,
  };
}

function auditFromOrder(row) {
  const order = adminOrder(row);
  const summary = order.items
    .slice(0, 3)
    .map((item) => `${item.name || item.slug || 'Article'}${item.qty > 1 ? ` ×${item.qty}` : ''}`)
    .join(', ');
  return {
    id: `order-${row.id}`,
    source: 'boutique',
    category: 'purchases',
    categories: ['purchases'],
    action: 'order.create',
    label: 'Achat',
    actor: order.email || 'client',
    target: order.id,
    details: [summary, `${order.total.toFixed(2)} €`, order.payment].filter(Boolean).join(' · '),
    severity: 'success',
    ip: order.ip || null,
    hwid: null,
    ts: order.date || null,
  };
}

function auditTimestamp(value) {
  const ms = Date.parse(value || '');
  return Number.isFinite(ms) ? ms : 0;
}

function auditMatches(event, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  return [
    event.label,
    event.action,
    event.actor,
    event.target,
    event.details,
    event.ip,
    event.hwid,
    event.category,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .includes(q);
}

function safeFileName(name) {
  const cleaned = String(name || 'fichier')
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/[\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return cleaned || 'fichier';
}

function safeBundleEntry(value) {
  return String(value || '')
    .replace(/\\/g, '/')
    .split('/')
    .filter((part) => part && part !== '.' && part !== '..')
    .map((part) => part.replace(/[\u0000-\u001f<>:"|?*]/g, '-').trim())
    .filter(Boolean)
    .join('/')
    .slice(0, 240);
}

function publicLicense(license, product) {
  return {
    key: license.key,
    product: product
      ? {
          id: product.id,
          slug: product.slug,
          game: product.game,
          name: product.name,
          edition: product.edition,
          version: product.version,
          status: product.status,
        }
      : null,
    activated_at: license.activated_at,
    expires_at: license.expires_at,
    duration_days: license.duration_days,
    hwid: license.hwid,
    ip: license.ip,
    discord_id: license.discord_id,
    reset_count: license.reset_count,
    frozen_until: license.frozen_until,
  };
}

function apiStatus(license, product) {
  const state = db.licenseState(license);
  return {
    ok: state === 'active' || state === 'unused',
    state,
    license: publicLicense(license, product),
  };
}

function logToActivity(entry) {
  const action = String(entry.action || '');
  const rules = [
    [/^product\./, 'sliders', 'Produit mis à jour'],
    [/^key\.generate|^key\.gen/, 'key', 'Clés générées'],
    [/^key\./, 'key', 'Licence modifiée'],
    [/^license\.reset/, 'refresh-cw', 'HWID + IP réinitialisés'],
    [/^license\.bind/, 'monitor', 'Machine liée'],
    [/^license\./, 'key', 'Licence modifiée'],
    [/^loader\.launch/, 'activity', 'Loader lancé'],
    [/^loader\.close/, 'activity', 'Loader fermé'],
    [/^api\./, 'activity', 'Action API'],
  ];
  const match = rules.find((rule) => rule[0].test(action));
  let at = entry.created_at || new Date().toISOString();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(at)) at = at.replace(' ', 'T') + 'Z';
  return {
    icon: match ? match[1] : 'activity',
    title: match ? match[2] : action || 'Activité',
    text: entry.details || entry.target || '',
    at,
  };
}

// ---------------------------------------------------------------------------
// Flux SSE : statut des produits en temps reel
// ---------------------------------------------------------------------------
const streamClients = new Set();
let streamWatcher = null;
let lastStreamSignature = '';

function publicProducts() {
  return db.listProducts().map(siteProduct);
}

function streamPayload() {
  return { ok: true, products: publicProducts(), at: new Date().toISOString() };
}

function writeStreamEvent(res, payload) {
  try {
    res.write(`event: products\ndata: ${JSON.stringify(payload)}\n\n`);
  } catch {
    streamClients.delete(res);
  }
}

function broadcastProducts() {
  const payload = streamPayload();
  lastStreamSignature = JSON.stringify(payload.products);
  for (const res of streamClients) writeStreamEvent(res, payload);
}

function ensureStreamWatcher() {
  if (streamWatcher) return;
  streamWatcher = setInterval(() => {
    if (!streamClients.size) {
      clearInterval(streamWatcher);
      streamWatcher = null;
      return;
    }
    const products = publicProducts();
    const signature = JSON.stringify(products);
    if (signature !== lastStreamSignature) {
      lastStreamSignature = signature;
      const payload = { ok: true, products, at: new Date().toISOString() };
      for (const res of streamClients) writeStreamEvent(res, payload);
    }
  }, 1500);
  if (typeof streamWatcher.unref === 'function') streamWatcher.unref();
}

// ---------------------------------------------------------------------------
// Application
// ---------------------------------------------------------------------------
function createApp() {
  seedSiteProducts();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', CORS_ORIGIN);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-key, x-loader-key, x-file-name, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    return next();
  });

  app.use((req, res, next) => {
    const started = Date.now();
    res.on('finish', () => {
      if (req.path !== '/api/v1/status' && req.path !== '/api/v1/health') {
        console.log(`[API] ${req.method} ${req.path} -> ${res.statusCode} (${Date.now() - started}ms)`);
      }
    });
    next();
  });

  const requireAdmin = (req, res, next) => {
    const headerKey = req.headers['x-admin-key'];
    if (ADMIN_API_KEY && headerKey && safeEqual(headerKey, ADMIN_API_KEY)) {
      req.admin = { email: 'api-key', role: 'admin' };
      return next();
    }
    const auth = String(req.headers.authorization || '');
    const token = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
    const payload = verifyAdminToken(token);
    if (payload) {
      req.admin = payload;
      return next();
    }
    return res.status(401).json({ ok: false, error: 'Authentification admin requise.' });
  };

  const requireUser = (req, res, next) => {
    const auth = String(req.headers.authorization || '');
    const token = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
    const payload = verifyUserToken(token);
    if (!payload) {
      return res.status(401).json({ ok: false, error: 'Session expirée. Reconnecte-toi.' });
    }
    const user = db.getSiteUserById(payload.uid);
    if (!user) {
      return res.status(401).json({ ok: false, error: 'Compte introuvable.' });
    }
    if (user.status === 'banned') {
      return res.status(403).json({ ok: false, error: 'Compte suspendu. Contacte le support.' });
    }
    req.user = user;
    return next();
  };

  const requireLoaderKey = (req, res, next) => {
    if (!LOADER_KEY) {
      return res.status(503).json({ ok: false, error: 'Téléchargement loader non configuré.' });
    }
    const key = req.headers['x-loader-key'] || '';
    if (!key || !safeEqual(key, LOADER_KEY)) {
      return res.status(403).json({ ok: false, error: 'Loader requis. Ce fichier n’est pas accessible depuis un navigateur.' });
    }
    return next();
  };

  // -------------------------------------------------------------------------
  // Sante
  // -------------------------------------------------------------------------
  app.get('/api/v1/health', (req, res) => {
    const stats = db.globalStats();
    const users = db.siteUserStats();
    res.json({
      ok: true,
      service: 'mizak-palace',
      version: '2.3.0',
      uptime: Math.round(process.uptime()),
      products: db.listProducts().length,
      licenses: stats.total,
      activeLicenses: stats.active,
      users: users.total,
      files: db.loaderFileStats().total,
      streamClients: streamClients.size,
      bot: {
        configured: Boolean(process.env.DISCORD_TOKEN),
        prefixEnabled: !['0', 'false', 'no', 'non', 'off', 'disabled'].includes(
          String(process.env.PREFIX_ENABLED || 'true').trim().toLowerCase()
        ),
        prefixes: String(process.env.BOT_PREFIXES || 'a!,m!')
          .split(',')
          .map((prefix) => prefix.trim())
          .filter(Boolean),
      },
      loader: {
        configured: Boolean(LOADER_KEY),
        keyLength: LOADER_KEY.length,
        fingerprint: LOADER_KEY
          ? crypto.createHash('sha256').update(LOADER_KEY).digest('hex').slice(0, 8)
          : null,
      },
    });
  });

  // -------------------------------------------------------------------------
  // Produits publics + temps reel
  // -------------------------------------------------------------------------
  app.get('/api/v1/products', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, products: publicProducts() });
  });

  app.get('/api/v1/products/stream', (req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    streamClients.add(res);
    writeStreamEvent(res, streamPayload());
    const ping = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(ping);
        streamClients.delete(res);
      }
    }, 25_000);
    if (typeof ping.unref === 'function') ping.unref();
    ensureStreamWatcher();
    req.on('close', () => {
      clearInterval(ping);
      streamClients.delete(res);
    });
  });

  // -------------------------------------------------------------------------
  // Login admin
  // -------------------------------------------------------------------------
  app.post('/api/v1/admin/login', rateLimit(10, 60_000), (req, res) => {
    const email = String(req.body?.email || '').trim();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      return res.status(400).json({ ok: false, error: 'Email et mot de passe requis.' });
    }
    if (!safeEqual(email.toLowerCase(), ADMIN_EMAIL.toLowerCase()) || !safeEqual(password, ADMIN_PASSWORD)) {
      return res.status(401).json({ ok: false, error: 'Identifiants incorrects.' });
    }
    return res.json({ ok: true, token: signAdminToken(email), email: ADMIN_EMAIL, name: ADMIN_NAME });
  });

  // -------------------------------------------------------------------------
  // Admin - produits
  // -------------------------------------------------------------------------
  app.get('/api/v1/admin/products', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, products: db.listProducts().map(adminProduct) });
  });

  app.put('/api/v1/admin/products/:slug', requireAdmin, (req, res) => {
    const product = db.getProduct(req.params.slug);
    if (!product) return res.status(404).json({ ok: false, error: 'Produit introuvable.' });

    const body = req.body || {};
    const patch = {};

    if (body.status != null) {
      const status = toDbStatus(body.status);
      if (!status) return res.status(400).json({ ok: false, error: 'Statut invalide.' });
      patch.status = status;
    }
    if (body.visible != null) patch.visibility = body.visible ? 1 : 0;
    if (body.badge != null) patch.badge = String(body.badge).slice(0, 80);
    if (body.badgeTone != null) patch.badge_tone = String(body.badgeTone).slice(0, 20);
    if (body.prices != null) {
      if (typeof body.prices !== 'object' || Array.isArray(body.prices)) {
        return res.status(400).json({ ok: false, error: 'Prix invalides.' });
      }
      const prices = {};
      for (const plan of Object.keys(PLANS)) {
        if (body.prices[plan] == null) continue;
        const value = Number(body.prices[plan]);
        if (!Number.isFinite(value) || value <= 0 || value > 100000) {
          return res.status(400).json({ ok: false, error: `Prix invalide pour ${plan}.` });
        }
        prices[plan] = Math.round(value * 100) / 100;
      }
      if (!Object.keys(prices).length) {
        return res.status(400).json({ ok: false, error: 'Aucun prix valide fourni.' });
      }
      patch.prices_json = JSON.stringify(prices);
      patch.price = minPrice(prices);
    }

    if (!Object.keys(patch).length) {
      return res.status(400).json({ ok: false, error: 'Aucune modification fournie.' });
    }

    const updated = db.updateProduct(product.id, patch);
    db.log(
      'product.update',
      req.admin?.email || 'console',
      `${updated.name} · ${Object.keys(patch).join(', ')}`,
      'info',
      updated.slug
    );
    broadcastProducts();
    return res.json({ ok: true, product: adminProduct(updated) });
  });

  app.patch('/api/v1/admin/products/:slug/status', requireAdmin, (req, res) => {
    const product = db.getProduct(req.params.slug);
    if (!product) return res.status(404).json({ ok: false, error: 'Produit introuvable.' });
    const status = toDbStatus(req.body?.status);
    if (!status) return res.status(400).json({ ok: false, error: 'Statut invalide.' });
    const updated = db.updateProduct(product.id, { status });
    db.log('product.status', req.admin?.email || 'console', `${updated.name} · ${status}`, 'info', updated.slug);
    broadcastProducts();
    return res.json({ ok: true, product: adminProduct(updated) });
  });

  app.post('/api/v1/admin/products/reset', requireAdmin, (req, res) => {
    const items = readSiteProducts();
    for (const item of items) {
      const product = db.getProduct(item.slug);
      if (!product) continue;
      db.updateProduct(product.id, {
        status: toDbStatus(item.status) || 'Undetected',
        visibility: 1,
        prices_json: JSON.stringify(item.prices || {}),
        price: minPrice(item.prices),
        badge: item.badge || '',
        badge_tone: item.badgeTone || '',
        edition: item.edition || product.edition || '',
      });
    }
    db.log('product.reset', req.admin?.email || 'console', 'Catalogue réinitialisé', 'info');
    broadcastProducts();
    return res.json({ ok: true, products: db.listProducts().map(adminProduct) });
  });

  // -------------------------------------------------------------------------
  // Comptes du site (espace client)
  // -------------------------------------------------------------------------
  app.post('/api/v1/account/register', rateLimit(10, 60_000), (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = db.normalizeEmail(req.body?.email);
    const password = String(req.body?.password || '');

    if (name.length < 2 || name.length > 40) {
      return res.status(400).json({ ok: false, error: 'Le pseudo doit contenir entre 2 et 40 caractères.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return res.status(400).json({ ok: false, error: 'Adresse e-mail invalide.' });
    }
    if (password.length < 6 || password.length > 128) {
      return res.status(400).json({ ok: false, error: 'Le mot de passe doit contenir au moins 6 caractères.' });
    }
    if (db.getSiteUserByEmail(email)) {
      return res.status(409).json({ ok: false, error: 'Un compte existe déjà avec cette adresse e-mail.' });
    }

    const user = db.createSiteUser({
      name,
      email,
      password_hash: hashPassword(password),
      ip: getIp(req),
    });
    db.recordSiteLogin(user.id, user.email, getIp(req), req.headers['user-agent']);
    db.log('user.register', user.email, `Nouveau compte · ${user.name}`, 'success', user.email);
    return res.status(201).json({ ok: true, token: signUserToken(user), user: publicUser(user) });
  });

  app.post('/api/v1/account/login', rateLimit(20, 60_000), (req, res) => {
    const email = db.normalizeEmail(req.body?.email);
    const password = String(req.body?.password || '');
    const user = db.getSiteUserByEmail(email);

    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ ok: false, error: 'E-mail ou mot de passe incorrect.' });
    }
    if (user.status === 'banned') {
      return res.status(403).json({ ok: false, error: 'Compte suspendu. Contacte le support.' });
    }

    const updated = db.touchSiteUserLogin(user.id, getIp(req));
    db.recordSiteLogin(user.id, user.email, getIp(req), req.headers['user-agent']);
    db.log('user.login', user.email, `Connexion · ${user.name}`, 'info', user.email);
    return res.json({ ok: true, token: signUserToken(updated), user: publicUser(updated) });
  });

  app.get('/api/v1/account/me', requireUser, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, user: publicUser(req.user) });
  });

  // -------------------------------------------------------------------------
  // Commandes du site (achats)
  // -------------------------------------------------------------------------
  app.post('/api/v1/orders', rateLimit(20, 60_000), (req, res) => {
    const body = req.body || {};
    const items = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
    const total = Number(body.total);
    const email = db.normalizeEmail(body.email);

    if (!items.length) return res.status(400).json({ ok: false, error: 'Le panier est vide.' });
    if (!Number.isFinite(total) || total <= 0) {
      return res.status(400).json({ ok: false, error: 'Montant de commande invalide.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return res.status(400).json({ ok: false, error: 'Adresse e-mail invalide.' });
    }

    const cleanItems = items.map((item) => ({
      slug: String(item.slug || '').slice(0, 80),
      name: String(item.name || 'Produit').slice(0, 120),
      edition: String(item.edition || '').slice(0, 80),
      plan: String(item.plan || '').slice(0, 40),
      planKey: String(item.planKey || '').slice(0, 20),
      qty: Math.max(1, Math.min(20, Number(item.qty) || 1)),
      total: Math.max(0, Number(item.total) || 0),
    }));

    const auth = String(req.headers.authorization || '');
    const token = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
    const payload = token ? verifyUserToken(token) : null;
    let user = payload && payload.uid ? db.getSiteUserById(payload.uid) : null;
    if (!user) user = db.getSiteUserByEmail(email);

    const subtotalValue = Number(body.subtotal);
    const discountValue = Number(body.discount);
    const order = db.createOrder({
      order_number: String(body.order_number || '').slice(0, 40),
      site_user_id: user ? user.id : null,
      email,
      first_name: String(body.firstName || body.first || '').slice(0, 60),
      last_name: String(body.lastName || body.last || '').slice(0, 60),
      discord: String(body.discord || '').slice(0, 80),
      payment: ['card', 'paypal', 'crypto', 'sepa'].includes(String(body.payment))
        ? String(body.payment)
        : 'card',
      items: cleanItems,
      subtotal: Number.isFinite(subtotalValue) ? subtotalValue : total,
      discount: Number.isFinite(discountValue) ? discountValue : 0,
      total,
      status: 'paid',
      ip: getIp(req),
    });

    return res.status(201).json({ ok: true, order: adminOrder(order) });
  });

  // -------------------------------------------------------------------------
  // Admin - commandes
  // -------------------------------------------------------------------------
  app.get('/api/v1/admin/orders', requireAdmin, (req, res) => {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || 'all').toLowerCase();
    const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 200));
    const { rows, total } = db.listOrders({ search, status, limit });
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      ok: true,
      orders: rows.map(adminOrder),
      total,
      stats: db.orderStats(),
    });
  });

  app.patch('/api/v1/admin/orders/:id/status', requireAdmin, (req, res) => {
    const order = db.getOrder(Number(req.params.id));
    if (!order) return res.status(404).json({ ok: false, error: 'Commande introuvable.' });
    const raw = String(req.body?.status || '').trim().toLowerCase();
    const status = ORDER_STATUS_KEYS[raw] || (['paid', 'pending', 'refunded', 'cancelled'].includes(raw) ? raw : null);
    if (!status) return res.status(400).json({ ok: false, error: 'Statut de commande invalide.' });
    const updated = db.updateOrderStatus(order.id, status);
    db.log(
      'order.status',
      req.admin?.email || 'console',
      `${order.order_number} · ${ORDER_STATUS_LABELS[status] || status}`,
      status === 'refunded' || status === 'cancelled' ? 'warning' : 'info',
      order.order_number
    );
    return res.json({ ok: true, order: adminOrder(updated) });
  });

  // -------------------------------------------------------------------------
  // Admin - journal complet (achats, cles, loader, comptes, admin)
  // -------------------------------------------------------------------------
  app.get('/api/v1/admin/logs', requireAdmin, (req, res) => {
    const category = String(req.query.category || 'all').toLowerCase();
    const query = String(req.query.q || '').trim();
    const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 200));
    const offset = Math.max(0, Number(req.query.offset) || 0);

    const events = [];
    db.getLogs(1000).forEach((row) => {
      if (row.action === 'order.create' || row.action === 'user.login') return;
      events.push(auditFromLog(row));
    });
    db.listLoginAttempts(1000).forEach((row) => events.push(auditFromAttempt(row)));
    db.listAllSiteLoginEvents(1000).forEach((row) => events.push(auditFromSiteLogin(row)));
    db.listOrders({ limit: 1000 }).rows.forEach((row) => events.push(auditFromOrder(row)));

    const all = events.filter((event) => auditMatches(event, query));
    all.sort((a, b) => auditTimestamp(b.ts) - auditTimestamp(a.ts));

    const filtered = category === 'all' ? all : all.filter((event) => event.categories.includes(category));
    const stats = { total: all.length };
    ['purchases', 'keys', 'loader', 'accounts', 'security', 'files', 'products'].forEach((key) => {
      stats[key] = all.filter((event) => event.categories.includes(key)).length;
    });
    stats.admin = all.filter((event) => event.categories.includes('admin')).length;

    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      ok: true,
      events: filtered.slice(offset, offset + limit),
      total: filtered.length,
      stats,
      category,
      query,
    });
  });

  // -------------------------------------------------------------------------
  // Admin - utilisateurs du site
  // -------------------------------------------------------------------------
  app.get('/api/v1/admin/users', requireAdmin, (req, res) => {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || 'all').toLowerCase();
    const limit = Math.min(1000, Math.max(1, Number(req.query.limit) || 500));
    const users = db.listSiteUsers({ search, status, limit }).map(adminUser);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, users, total: users.length, stats: db.siteUserStats() });
  });

  app.patch('/api/v1/admin/users/:id/status', requireAdmin, (req, res) => {
    const user = db.getSiteUserById(Number(req.params.id));
    if (!user) return res.status(404).json({ ok: false, error: 'Utilisateur introuvable.' });
    const status = String(req.body?.status || '').toLowerCase();
    if (!['active', 'banned'].includes(status)) {
      return res.status(400).json({ ok: false, error: 'Statut invalide.' });
    }
    const updated = db.setSiteUserStatus(user.id, status);
    db.log(
      status === 'banned' ? 'user.ban' : 'user.unban',
      req.admin?.email || 'console',
      `${user.email} · ${status}`,
      status === 'banned' ? 'warning' : 'success',
      user.email
    );
    return res.json({ ok: true, user: adminUser(updated) });
  });

  app.delete('/api/v1/admin/users/:id', requireAdmin, (req, res) => {
    const user = db.getSiteUserById(Number(req.params.id));
    if (!user) return res.status(404).json({ ok: false, error: 'Utilisateur introuvable.' });
    db.deleteSiteUser(user.id);
    db.log('user.delete', req.admin?.email || 'console', `Compte supprimé · ${user.email}`, 'warning', user.email);
    return res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // Admin - lookup global (compte, IP, HWID, cle, loader)
  // -------------------------------------------------------------------------
  app.get('/api/v1/admin/lookup', requireAdmin, (req, res) => {
    const query = String(req.query.q || '').trim();
    if (!query) return res.status(400).json({ ok: false, error: 'Recherche vide.' });
    const result = db.searchLookup(query, Math.min(50, Math.max(1, Number(req.query.limit) || 20)));
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      ok: true,
      query: result.query,
      users: result.users.map((entry) => ({
        ...adminUser(entry.user),
        matches: entry.matches,
        licenseCount: entry.licenseCount,
        lastSeenAt: entry.lastSeenAt,
      })),
      licenses: result.licenses.map(adminLicense),
      attempts: result.attempts.map(lookupAttempt),
      totals: result.totals,
    });
  });

  app.get('/api/v1/admin/users/:id/lookup', requireAdmin, (req, res) => {
    const lookup = db.getUserLookup(Number(req.params.id));
    if (!lookup) return res.status(404).json({ ok: false, error: 'Utilisateur introuvable.' });
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      ok: true,
      user: adminUser(lookup.user),
      licenses: lookup.licenses.map((license) => ({ ...adminLicense(license), matches: license.matches || [] })),
      products: lookup.products,
      ips: lookup.ips,
      hwids: lookup.hwids,
      attempts: lookup.attempts,
      siteLogins: lookup.siteLogins.map((event) => ({
        id: event.id,
        ip: event.ip || null,
        userAgent: event.user_agent || '',
        ts: event.ts || null,
      })),
      stats: lookup.stats,
    });
  });

  // -------------------------------------------------------------------------
  // Admin - hebergement de fichiers (loader)
  // -------------------------------------------------------------------------
  app.get('/api/v1/admin/files', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      ok: true,
      files: db.listLoaderFiles().map(adminLoaderFile),
      stats: db.loaderFileStats(),
      loaderConfigured: !!LOADER_KEY,
    });
  });

  app.post(
    '/api/v1/admin/files',
    requireAdmin,
    express.raw({ type: () => true, limit: '250mb' }),
    (req, res) => {
      if (!Buffer.isBuffer(req.body) || !req.body.length) {
        return res.status(400).json({ ok: false, error: 'Aucun fichier reçu.' });
      }
      const bundle = String(req.query.kind || '') === 'bundle';
      if (bundle && !(req.body[0] === 0x50 && req.body[1] === 0x4b && req.body[2] === 0x03 && req.body[3] === 0x04)) {
        return res.status(400).json({ ok: false, error: 'Le pack doit être une archive ZIP valide.' });
      }
      const originalName = safeFileName(req.query.name || req.headers['x-file-name'] || (bundle ? 'pack.zip' : 'loader.zip'));
      const ext = path.extname(originalName).slice(0, 12);
      const storedName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
      const target = path.join(UPLOAD_DIR, storedName);
      const fileCount = bundle
        ? Math.max(1, Math.min(5000, Math.floor(Number(req.query.files) || 1)))
        : 1;
      const entry = bundle ? safeBundleEntry(req.query.entry) : '';

      try {
        fs.writeFileSync(target, req.body);
      } catch (error) {
        console.error('[FILES] Ecriture impossible :', error.message);
        return res.status(500).json({ ok: false, error: 'Impossible d’enregistrer le fichier.' });
      }

      const sha256 = crypto.createHash('sha256').update(req.body).digest('hex');
      try {
        const file = db.createLoaderFile({
          name: originalName,
          stored_name: storedName,
          version: String(req.query.version || '1.0.0').slice(0, 40),
          channel: String(req.query.channel || 'stable').slice(0, 30),
          size: req.body.length,
          sha256,
          notes: String(req.query.notes || '').slice(0, 500),
          kind: bundle ? 'bundle' : 'file',
          file_count: fileCount,
          entry,
          active: true,
          created_by: req.admin?.email || 'console',
        });
        db.log(
          'file.upload',
          req.admin?.email || 'console',
          bundle
            ? `${file.name} · ${fileCount} fichiers · ${(file.size / 1024 / 1024).toFixed(2)} Mo`
            : `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} Mo`,
          'success',
          file.name
        );
        return res.status(201).json({ ok: true, file: adminLoaderFile(file) });
      } catch (error) {
        try { fs.unlinkSync(target); } catch { /* ignore */ }
        console.error('[FILES] Enregistrement impossible :', error.message);
        return res.status(500).json({ ok: false, error: 'Impossible d’enregistrer les métadonnées du fichier.' });
      }
    }
  );

  app.patch('/api/v1/admin/files/:id', requireAdmin, (req, res) => {
    const file = db.getLoaderFile(Number(req.params.id));
    if (!file) return res.status(404).json({ ok: false, error: 'Fichier introuvable.' });
    const patch = {};
    if (req.body?.name != null) patch.name = safeFileName(req.body.name);
    if (req.body?.version != null) patch.version = String(req.body.version).slice(0, 40);
    if (req.body?.channel != null) patch.channel = String(req.body.channel).slice(0, 30);
    if (req.body?.notes != null) patch.notes = String(req.body.notes).slice(0, 500);
    if (req.body?.active != null) patch.active = !!req.body.active;
    if (!Object.keys(patch).length) {
      return res.status(400).json({ ok: false, error: 'Aucune modification fournie.' });
    }
    const updated = db.updateLoaderFile(file.id, patch);
    db.log('file.update', req.admin?.email || 'console', `${file.name} · ${Object.keys(patch).join(', ')}`, 'info', file.name);
    return res.json({ ok: true, file: adminLoaderFile(updated) });
  });

  app.delete('/api/v1/admin/files/:id', requireAdmin, (req, res) => {
    const file = db.deleteLoaderFile(Number(req.params.id));
    if (!file) return res.status(404).json({ ok: false, error: 'Fichier introuvable.' });
    try {
      fs.unlinkSync(path.join(UPLOAD_DIR, path.basename(file.stored_name)));
    } catch { /* deja supprime */ }
    db.log('file.delete', req.admin?.email || 'console', `Fichier supprimé · ${file.name}`, 'warning', file.name);
    return res.json({ ok: true });
  });

  app.get('/api/v1/admin/files/:id/download', requireAdmin, (req, res) => {
    const file = db.getLoaderFile(Number(req.params.id));
    if (!file) return res.status(404).json({ ok: false, error: 'Fichier introuvable.' });
    const target = path.join(UPLOAD_DIR, path.basename(file.stored_name));
    if (!fs.existsSync(target)) return res.status(404).json({ ok: false, error: 'Fichier absent du disque.' });
    return res.download(target, file.name);
  });

  // -------------------------------------------------------------------------
  // Loader (acces prive par cle, pas depuis un navigateur)
  // -------------------------------------------------------------------------
  app.get('/api/v1/loader/manifest', requireLoaderKey, (req, res) => {
    const files = db.listLoaderFiles({ activeOnly: true }).map((file) => ({
      ...publicLoaderFile(file),
      downloadUrl: `/api/v1/loader/files/${file.id}/download`,
    }));
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, files, at: new Date().toISOString() });
  });

  app.get('/api/v1/loader/files/:id/download', requireLoaderKey, (req, res) => {
    const file = db.getLoaderFile(Number(req.params.id));
    if (!file || !file.active) return res.status(404).json({ ok: false, error: 'Fichier introuvable ou désactivé.' });
    const target = path.join(UPLOAD_DIR, path.basename(file.stored_name));
    if (!fs.existsSync(target)) return res.status(404).json({ ok: false, error: 'Fichier absent du disque.' });
    db.markLoaderFileDownload(file.id);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-File-Sha256', file.sha256 || '');
    return res.download(target, file.name);
  });

  // -------------------------------------------------------------------------
  // Admin - licences
  // -------------------------------------------------------------------------
  app.get('/api/v1/admin/licenses', requireAdmin, (req, res) => {
    const requested = String(req.query.status || 'all').toLowerCase();
    const search = String(req.query.search || '').trim();
    const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 500));
    let state = 'all';
    if (requested === 'revoked') state = 'banned';
    else if (requested === 'expired') state = 'expired';
    else if (requested === 'active') state = 'all';

    const { rows, total } = db.listLicenses({ state, search, limit });
    let licenses = rows.map(adminLicense);
    if (requested === 'active') licenses = licenses.filter((license) => license.status === 'active');
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, licenses, total, filtered: licenses.length });
  });

  app.post('/api/v1/admin/licenses', requireAdmin, (req, res) => {
    const body = req.body || {};
    const product = db.getProduct(body.productSlug || body.product || body.product_id);
    if (!product) return res.status(404).json({ ok: false, error: 'Produit introuvable.' });

    let days = Number(body.duration_days);
    if (body.plan != null) {
      const plan = PLANS[String(body.plan).toLowerCase()];
      if (!plan) return res.status(400).json({ ok: false, error: 'Formule invalide.' });
      days = plan.days;
    }
    if (!Number.isFinite(days) || days < 0) {
      return res.status(400).json({ ok: false, error: 'Durée invalide.' });
    }
    const quantity = Math.max(1, Math.min(20, Number(body.quantity) || 1));
    const keys = db.createKeys(product.id, days, quantity, req.admin?.email || 'console', body.note || null);
    db.log(
      'key.generate',
      req.admin?.email || 'console',
      `${keys.length} clé(s) · ${product.name} · ${planLabelFromDays(days)}`,
      'info'
    );
    const licenses = keys.map((key) => adminLicense(db.findLicenseByKey(key))).filter(Boolean);
    return res.json({ ok: true, licenses, keys, product: product.name });
  });

  app.get('/api/v1/admin/licenses/:key', requireAdmin, (req, res) => {
    const license = db.findLicenseByKey(req.params.key);
    if (!license) return res.status(404).json({ ok: false, error: 'Clé introuvable.' });
    return res.json({ ok: true, license: adminLicense(license) });
  });

  app.patch('/api/v1/admin/licenses/:key/bind', requireAdmin, (req, res) => {
    const license = db.findLicenseByKey(req.params.key);
    if (!license) return res.status(404).json({ ok: false, error: 'Clé introuvable.' });
    const ip = String(req.body?.ip || '').trim();
    const hwid = String(req.body?.hwid || '').trim().toUpperCase();
    if (!isIpv4(ip)) {
      return res.status(400).json({ ok: false, error: 'Adresse IPv4 invalide.' });
    }
    if (!/^[A-Z0-9-]{8,40}$/.test(hwid)) {
      return res.status(400).json({ ok: false, error: 'HWID invalide (8 à 40 caractères alphanumériques).' });
    }
    const updated = db.setLicenseBinding(license.key, ip, hwid);
    db.log('license.bind', req.admin?.email || 'console', `${license.key} · ${ip} · ${hwid}`, 'info', license.key);
    return res.json({ ok: true, license: adminLicense(updated) });
  });

  app.post('/api/v1/admin/licenses/:key/reset', requireAdmin, (req, res) => {
    const license = db.findLicenseByKey(req.params.key);
    if (!license) return res.status(404).json({ ok: false, error: 'Clé introuvable.' });
    const updated = db.resetLicenseBinding(license.key);
    db.log('license.reset', req.admin?.email || 'console', `HWID + IP effacés · ${license.key}`, 'info', license.key);
    return res.json({ ok: true, license: adminLicense(updated) });
  });

  app.patch('/api/v1/admin/licenses/:key/status', requireAdmin, (req, res) => {
    const license = db.findLicenseByKey(req.params.key);
    if (!license) return res.status(404).json({ ok: false, error: 'Clé introuvable.' });
    const status = String(req.body?.status || '').toLowerCase();
    if (!['active', 'revoked'].includes(status)) {
      return res.status(400).json({ ok: false, error: 'Statut invalide.' });
    }
    const updated = db.setLicenseBanned(license.key, status === 'revoked', req.body?.reason || null);
    db.log(
      status === 'revoked' ? 'license.revoke' : 'license.unrevoke',
      req.admin?.email || 'console',
      `${license.key} · ${status}`,
      status === 'revoked' ? 'warning' : 'success',
      license.key
    );
    return res.json({ ok: true, license: adminLicense(updated) });
  });

  app.post('/api/v1/admin/licenses/:key/assign', requireAdmin, (req, res) => {
    const license = db.findLicenseByKey(req.params.key);
    if (!license) return res.status(404).json({ ok: false, error: 'Clé introuvable.' });

    const raw = req.body?.siteUserId != null ? req.body.siteUserId : req.body?.userId;
    const siteUserId = raw == null || raw === '' || Number(raw) === 0 ? null : Number(raw);
    if (siteUserId != null && (!Number.isFinite(siteUserId) || siteUserId < 1)) {
      return res.status(400).json({ ok: false, error: 'Identifiant utilisateur invalide.' });
    }

    let user = null;
    if (siteUserId != null) {
      user = db.getSiteUserById(siteUserId);
      if (!user) return res.status(404).json({ ok: false, error: 'Utilisateur introuvable.' });
    }

    const updated = db.setLicenseSiteUser(license.key, siteUserId);
    if (!updated || updated.error) {
      return res.status(400).json({ ok: false, error: 'Association impossible.' });
    }

    db.log(
      user ? 'license.assign' : 'license.unassign',
      req.admin?.email || 'console',
      `${license.key} · ${user ? user.email : 'aucun compte'}`,
      'info',
      license.key
    );
    return res.json({ ok: true, license: adminLicense(updated) });
  });

  app.delete('/api/v1/admin/licenses/:key', requireAdmin, (req, res) => {
    const license = db.findLicenseByKey(req.params.key);
    if (!license) return res.status(404).json({ ok: false, error: 'Clé introuvable.' });
    db.deleteLicenseByKey(license.key);
    db.log('license.delete', req.admin?.email || 'console', `Clé supprimée · ${license.key}`, 'warning', license.key);
    return res.json({ ok: true });
  });

  app.get('/api/v1/admin/activity', requireAdmin, (req, res) => {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 40));
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, activity: db.getLogs(limit).map(logToActivity) });
  });

  // -------------------------------------------------------------------------
  // Login / validation de licence (client de jeu)
  // -------------------------------------------------------------------------
  app.post('/api/v1/login', rateLimit(30, 60_000), (req, res) => {
    const { key, hwid } = req.body || {};
    const requestedProduct = String(req.body?.product || '').trim().slice(0, 64);
    const ip = req.body?.ip || getIp(req);
    if (!key || !hwid) {
      return res.status(400).json({ ok: false, error: 'Champs requis : key, hwid.' });
    }

    if (db.getSetting('maintenance', '0') === '1') {
      return res.status(503).json({ ok: false, error: 'Maintenance en cours. Reessaie plus tard.' });
    }
    if (db.getSetting('lockdown', '0') === '1') {
      return res.status(423).json({ ok: false, error: 'Connexions temporairement bloquees.' });
    }

    const license = db.findLicenseByKey(key);
    if (!license) {
      db.recordLoginAttempt(key, hwid, ip, false);
      return res.status(404).json({ ok: false, error: 'Cle introuvable.' });
    }
    if (requestedProduct) {
      const requested = db.getProductById(license.product_id);
      const matches =
        requested &&
        (requested.slug === requestedProduct ||
          (String(requestedProduct).toLowerCase() === 'robrun-lifetime' &&
            String(requested.game || '').toLowerCase() === 'robrun'));
      if (!matches) {
        db.recordLoginAttempt(key, hwid, ip, false);
        return res.status(403).json({
          ok: false,
          code: 'wrong_product',
          error: 'Cette cle ne correspond pas au loader demande.',
        });
      }
    }
    if (db.isUserBlacklisted(license.discord_id)) {
      db.recordLoginAttempt(key, hwid, ip, false);
      return res.status(403).json({ ok: false, error: 'Compte blackliste.' });
    }

    const result = db.activate(key, license.discord_id || null, hwid, ip);
    if (!result.ok) {
      db.recordLoginAttempt(key, hwid, ip, false);
      const code = result.code === 'expired' ? 410 : result.code === 'not_found' ? 404 : 403;
      return res.status(code).json({ ok: false, code: result.code, error: result.message });
    }

    return res.json({
      ok: true,
      token: signToken(result.license),
      ...apiStatus(result.license, result.product),
    });
  });

  app.post('/api/v1/validate', rateLimit(60, 60_000), (req, res) => {
    const payload = verifyToken(req.body?.token);
    if (!payload) return res.status(401).json({ ok: false, error: 'Token invalide ou expire.' });
    const license = db.findLicense(payload.lid);
    if (!license) return res.status(404).json({ ok: false, error: 'Licence introuvable.' });
    const product = db.getProductById(license.product_id);
    const status = apiStatus(license, product);
    return res.status(status.ok ? 200 : 403).json(status);
  });

  app.post('/api/v1/reset', rateLimit(10, 60_000), (req, res) => {
    const { key } = req.body || {};
    if (!key) return res.status(400).json({ ok: false, error: 'Champ requis : key.' });
    if (db.getSetting('lockdown', '0') === '1') {
      return res.status(423).json({ ok: false, error: 'Reset temporairement bloque.' });
    }
    const result = db.clientReset(key, null);
    if (!result.ok) return res.status(403).json({ ok: false, code: result.code, error: result.message });
    return res.json({ ok: true, license: publicLicense(result.license, db.getProductById(result.license.product_id)) });
  });

  app.post('/api/v1/client/event', rateLimit(120, 60_000), (req, res) => {
    const auth = String(req.headers.authorization || '');
    const token = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
    const payload = verifyToken(token);
    if (!payload) return res.status(401).json({ ok: false, error: 'Token invalide ou expire.' });

    const license = db.findLicense(payload.lid);
    if (!license) return res.status(404).json({ ok: false, error: 'Licence introuvable.' });
    if (db.licenseState(license) !== 'active') {
      return res.status(403).json({ ok: false, error: 'Licence inactive.' });
    }

    const event = String(req.body?.event || '').trim();
    const allowed = new Set(['loader.launch', 'loader.close']);
    if (!allowed.has(event)) {
      return res.status(400).json({ ok: false, error: 'Evenement inconnu.' });
    }

    const product = db.getProductById(license.product_id);
    const loaderProduct = String(req.body?.product || '').slice(0, 40);
    const details = [event, product ? product.name : 'produit inconnu', loaderProduct]
      .filter(Boolean)
      .join(' - ');
    db.log(event, license.discord_id, details, 'info', license.key);
    return res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // Public (compatibilite bot / monitoring)
  // -------------------------------------------------------------------------
  app.get('/api/v1/stock', (req, res) => {
    const products = db.listProducts({ onlyVisible: true }).map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      price: p.price,
      status: p.status,
      version: p.version,
      stock: db.stockCount(p.id),
    }));
    res.json({ ok: true, products, total: db.stockCount() });
  });

  app.get('/api/v1/status', (req, res) => {
    const products = db.listProducts({ onlyVisible: true }).map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      status: p.status,
      version: p.version,
      updated_at: p.updated_at,
    }));
    res.json({
      ok: true,
      maintenance: db.getSetting('maintenance', '0') === '1',
      lockdown: db.getSetting('lockdown', '0') === '1',
      products,
      stats: db.globalStats(),
    });
  });

  // -------------------------------------------------------------------------
  // Admin (compatibilite bot / scripts)
  // -------------------------------------------------------------------------
  app.get('/api/v1/admin/stats', requireAdmin, (req, res) => {
    res.json({ ok: true, stats: db.globalStats(), products: db.listProducts() });
  });

  app.post('/api/v1/admin/keys', requireAdmin, (req, res) => {
    const { product_id, product, duration_days, quantity, note } = req.body || {};
    const prod = db.getProduct(product_id || product);
    if (!prod) return res.status(404).json({ ok: false, error: 'Produit introuvable.' });
    try {
      const keys = db.createKeys(prod.id, duration_days, quantity, req.admin?.email || 'api-admin', note || null);
      db.log('api.keygen', req.admin?.email || 'api-admin', `${keys.length} cle(s) pour ${prod.name}`, 'info');
      return res.json({ ok: true, keys, product: prod.name });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/v1/admin/blacklist', requireAdmin, (req, res) => {
    const { type, value, reason } = req.body || {};
    if (!['user', 'key', 'hwid', 'ip'].includes(type) || !value) {
      return res.status(400).json({ ok: false, error: 'type/value invalides.' });
    }
    db.addBlacklistEntry(type, value, reason, req.admin?.email || 'api-admin');
    if (type === 'user') db.addBlUser(value, reason, req.admin?.email || 'api-admin');
    if (type === 'key') db.addBlKey(value, reason, req.admin?.email || 'api-admin');
    db.log('api.blacklist', req.admin?.email || 'api-admin', `${type} : ${value}`, 'warning');
    return res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // Site statique
  // -------------------------------------------------------------------------
  app.use('/api', (req, res) => res.status(404).json({ ok: false, error: 'Route API introuvable.' }));

  const blocked = (pathname) => {
    if (/^\/(mizak-palace|Exemple|tools|node_modules|\.git|data|uploads|storage)(\/|$)/i.test(pathname)) return true;
    if (/(^|\/)\.env(\.|$)/i.test(pathname)) return true;
    if (/\.(db|sqlite|sqlite3|bak|log)$/i.test(pathname)) return true;
    return false;
  };

  app.use((req, res, next) => {
    if (blocked(req.path)) return res.status(404).send('Not found');
    return next();
  });

  app.use(
    express.static(SITE_DIR, {
      extensions: ['html'],
      index: 'index.html',
      dotfiles: 'deny',
      maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0,
      setHeaders(res, filePath) {
        if (/\.(html|js|css)$/i.test(filePath)) res.setHeader('Cache-Control', 'no-cache');
      },
    })
  );

  app.use((req, res) => {
    res.status(404).sendFile(path.join(SITE_DIR, '404.html'), (error) => {
      if (error) res.status(404).send('Not found');
    });
  });

  app.use((err, req, res, next) => {
    console.error('[API] Erreur non geree :', err);
    if (res.headersSent) return next(err);
    return res.status(500).json({ ok: false, error: 'Erreur interne.' });
  });

  return app;
}

function startServer() {
  if (String(process.env.API_ENABLED || 'true') === 'false') {
    console.log('[API] Desactivee (API_ENABLED=false)');
    return null;
  }
  if (process.env.NODE_ENV === 'production' && !process.env.ADMIN_PASSWORD) {
    console.warn('[SECURITE] ADMIN_PASSWORD non defini : le mot de passe par defaut est utilise.');
  }
  const app = createApp();
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[API] MIZAK PALACE en ecoute sur http://0.0.0.0:${PORT}`);
    console.log(`[SITE] Dossier servi : ${SITE_DIR}`);
    if (LOADER_KEY) {
      const fingerprint = crypto.createHash('sha256').update(LOADER_KEY).digest('hex').slice(0, 8);
      console.log(`[LOADER] Cle configuree (${LOADER_KEY.length} caracteres, empreinte ${fingerprint}).`);
    } else {
      console.warn('[LOADER] LOADER_KEY absente : les telechargements loader sont desactives.');
    }
  });
  server.on('error', (err) => console.error('[API] Erreur serveur :', err.message));
  server.on('close', () => {
    if (streamWatcher) clearInterval(streamWatcher);
    streamWatcher = null;
    streamClients.clear();
  });
  return server;
}

module.exports = {
  createApp,
  startServer,
  seedSiteProducts,
  signToken,
  verifyToken,
  signAdminToken,
  verifyAdminToken,
  PORT,
};

if (require.main === module) startServer();
