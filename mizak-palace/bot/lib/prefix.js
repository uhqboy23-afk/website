'use strict';

/**
 * MIZAK PALACE - Commandes par préfixe (a! et m!).
 *
 * Le bot reste basé sur les slash commands : ce module transforme un message
 * préfixé en une fausse interaction compatible avec les commandes existantes.
 * Les réponses restent publiques (Discord n'autorise pas l'ephemeral hors
 * interaction), les boutons de confirmation et la pagination continuent de
 * fonctionner car les messages renvoyés sont de vrais messages Discord.
 */

const { baseEmbed, errorEmbed, COLORS } = require('./embeds');

const DEFAULT_PREFIXES = ['a!', 'm!'];

// Sous-commande utilisée quand l'utilisateur tape seulement la commande.
const DEFAULT_SUBS = {
  stock: 'view',
  product: 'list',
  key: 'list',
  bl: 'list',
  config: 'view',
  giveaway: 'list',
  reseller: 'list',
};

// Alias pratiques. Une valeur texte cible une commande directe ; un objet
// permet de viser une sous-commande par défaut.
const ALIASES = {
  // Aide
  aide: { command: 'utility', sub: 'help' },
  cmds: { command: 'utility', sub: 'help' },
  commandes: { command: 'utility', sub: 'help' },

  // Client
  cle: { command: 'mykey' },
  cles: { command: 'mykey' },
  clefs: { command: 'mykey' },
  mescles: { command: 'mykey' },
  licences: { command: 'mykey' },
  activer: { command: 'redeem' },
  activation: { command: 'redeem' },
  resethwid: { command: 'reset' },
  'reset-hwid': { command: 'reset' },
  statut: { command: 'mystatus' },
  status: { command: 'mystatus' },
  verifier: { command: 'verify' },
  'vérifier': { command: 'verify' },
  sujet: { command: 'support' },
  tickets: { command: 'ticket' },
  vouch: { command: 'utility', sub: 'vouch' },
  avis: { command: 'utility', sub: 'vouch' },

  // Boutique
  stock: { command: 'stock', sub: 'view' },
  stocks: { command: 'stock', sub: 'view' },
  produits: { command: 'product', sub: 'list' },
  product: { command: 'product', sub: 'list' },
  products: { command: 'product', sub: 'list' },
  boutique: { command: 'product', sub: 'list' },
  shop: { command: 'product', sub: 'list' },

  // Administration
  panel: { command: 'utility', sub: 'panel' },
  panneau: { command: 'utility', sub: 'panel' },
  ping: { command: 'utility', sub: 'ping' },
  latence: { command: 'utility', sub: 'ping' },
  stats: { command: 'utility', sub: 'stats' },
  statistiques: { command: 'utility', sub: 'stats' },
  annonce: { command: 'utility', sub: 'announce' },
  announce: { command: 'utility', sub: 'announce' },
  sondage: { command: 'utility', sub: 'poll' },
  poll: { command: 'utility', sub: 'poll' },
  keygen: { command: 'key', sub: 'gen' },
  gen: { command: 'key', sub: 'gen' },
  generate: { command: 'key', sub: 'gen' },
  generer: { command: 'key', sub: 'gen' },
  'générer': { command: 'key', sub: 'gen' },
  addstock: { command: 'stock', sub: 'add' },
  stockadd: { command: 'stock', sub: 'add' },
  blacklist: { command: 'bl', sub: 'list' },
  blacklists: { command: 'bl', sub: 'list' },
  configuration: { command: 'config', sub: 'view' },
  concours: { command: 'giveaway', sub: 'list' },
  gw: { command: 'giveaway', sub: 'list' },
  revendeur: { command: 'reseller', sub: 'list' },
  revendeurs: { command: 'reseller', sub: 'list' },
  utilisateur: { command: 'user' },
  utilisateurs: { command: 'user' },
  membre: { command: 'user' },
};

const HELP_ALIASES = new Set(['help', 'aide', 'commands', 'commandes', 'cmds', 'prefix', 'prefixes']);

class PrefixUsageError extends Error {
  constructor(message, usage = null) {
    super(message);
    this.name = 'PrefixUsageError';
    this.isPrefixUsage = true;
    this.usage = usage;
  }
}

function isTruthy(value, fallback = true) {
  if (value == null || value === '') return fallback;
  return !['0', 'false', 'no', 'non', 'off', 'disabled', 'desactive', 'désactivé'].includes(
    String(value).trim().toLowerCase()
  );
}

function prefixesEnabled() {
  return isTruthy(process.env.PREFIX_ENABLED, true);
}

function getPrefixes() {
  const raw = String(process.env.BOT_PREFIXES || '').trim();
  const list = (raw || DEFAULT_PREFIXES.join(','))
    .split(',')
    .map((prefix) => prefix.trim())
    .filter(Boolean);
  return list.length ? list : DEFAULT_PREFIXES.slice();
}

function normalizeAlias(value) {
  if (typeof value === 'string') return { command: value, sub: null };
  return { command: value.command, sub: value.sub || null };
}

// ---------------------------------------------------------------------------
// Lecture des arguments
// ---------------------------------------------------------------------------
function tokenize(input) {
  const tokens = [];
  let current = '';
  let quote = null;
  let started = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (quote) {
      if (char === '\\' && (input[i + 1] === quote || input[i + 1] === '\\')) {
        current += input[i + 1];
        i += 1;
        continue;
      }
      if (char === quote) {
        quote = null;
        continue;
      }
      current += char;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      started = true;
      continue;
    }
    if (/\s/.test(char)) {
      if (started || current) {
        tokens.push(current);
        current = '';
        started = false;
      }
      continue;
    }
    current += char;
    started = true;
  }

  if (started || current) tokens.push(current);
  return tokens;
}

function buildUsage(prefix, invokedAs, sub, options) {
  const parts = [`${prefix}${invokedAs}`];
  if (sub) parts.push(sub);
  for (const option of options) {
    parts.push(option.required ? `<${option.name}>` : `[${option.name}]`);
  }
  return parts.join(' ');
}

async function resolveUser(message, raw, usage) {
  const mention = raw.match(/^<@!?(\d+)>$/);
  const id = mention ? mention[1] : /^\d{15,25}$/.test(raw) ? raw : null;
  if (id) {
    const user =
      message.mentions?.users?.get(id) ||
      message.client.users.cache.get(id) ||
      (await message.client.users.fetch(id).catch(() => null));
    if (user) return user;
    throw new PrefixUsageError(`Membre introuvable : \`${raw}\`.`, usage);
  }

  const needle = raw.replace(/^@/, '').trim().toLowerCase();
  const guild = message.guild;
  const matches = (member) =>
    [member.user?.username, member.user?.tag, member.displayName, member.nickname]
      .filter(Boolean)
      .some((value) => value.toLowerCase() === needle);

  const cached = guild?.members.cache.find(matches);
  if (cached) return cached.user;

  const fetched = guild
    ? await guild.members.fetch({ query: needle, limit: 10 }).catch(() => null)
    : null;
  const found = fetched?.find?.(matches);
  if (found) return found.user;

  throw new PrefixUsageError(
    `Membre introuvable : \`${raw}\`. Mentionne-le (\`@pseudo\`) ou donne son identifiant.`,
    usage
  );
}

async function resolveChannel(message, raw, usage) {
  const mention = raw.match(/^<#(\d+)>$/);
  const clean = raw.replace(/^#/, '').trim();
  const id = mention ? mention[1] : /^\d{15,25}$/.test(clean) ? clean : null;

  if (id) {
    const channel =
      message.guild?.channels.cache.get(id) ||
      (await message.guild?.channels.fetch(id).catch(() => null));
    if (channel) return channel;
    throw new PrefixUsageError(`Salon introuvable : \`${raw}\`.`, usage);
  }

  const needle = clean.toLowerCase();
  const channel = message.guild?.channels.cache.find((item) => {
    if (!item.name) return false;
    if (item.name.toLowerCase() === needle) return true;
    const parent = item.parent?.name ? `${item.parent.name}/${item.name}` : null;
    return parent ? parent.toLowerCase() === needle : false;
  });
  if (channel) return channel;
  throw new PrefixUsageError(`Salon introuvable : \`${raw}\`. Mentionne-le (\`#salon\`) ou donne son identifiant.`, usage);
}

async function resolveRole(message, raw, usage) {
  const mention = raw.match(/^<@&(\d+)>$/);
  const clean = raw.replace(/^@/, '').trim();
  const id = mention ? mention[1] : /^\d{15,25}$/.test(clean) ? clean : null;

  if (id) {
    const role = message.guild?.roles.cache.get(id);
    if (role) return role;
    throw new PrefixUsageError(`Rôle introuvable : \`${raw}\`.`, usage);
  }

  const needle = clean.toLowerCase();
  const role = message.guild?.roles.cache.find((item) => item.name.toLowerCase() === needle);
  if (role) return role;
  throw new PrefixUsageError(`Rôle introuvable : \`${raw}\`. Mentionne-le (\`@rôle\`) ou donne son identifiant.`, usage);
}

async function resolveMentionable(message, raw, usage) {
  if (/^<@&\d+>$/.test(raw)) return resolveRole(message, raw, usage);
  try {
    return await resolveUser(message, raw, usage);
  } catch (err) {
    if (!(err instanceof PrefixUsageError)) throw err;
    return resolveRole(message, raw, usage);
  }
}

async function convertOption(message, option, raw, usage) {
  const value = String(raw).trim();

  if (option.type === 4) {
    if (!/^-?\d+$/.test(value)) {
      throw new PrefixUsageError(`**${option.name}** doit être un nombre entier.`, usage);
    }
    return Number(value);
  }

  if (option.type === 10) {
    const number = Number(value.replace(',', '.'));
    if (!Number.isFinite(number)) {
      throw new PrefixUsageError(`**${option.name}** doit être un nombre.`, usage);
    }
    return number;
  }

  if (option.type === 5) {
    const normalized = value.toLowerCase();
    if (['true', 'oui', 'yes', 'y', '1', 'on', 'activer', 'active'].includes(normalized)) return true;
    if (['false', 'non', 'no', 'n', '0', 'off', 'desactiver', 'désactiver', 'inactive'].includes(normalized)) return false;
    throw new PrefixUsageError(`**${option.name}** doit être \`oui\` ou \`non\`.`, usage);
  }

  if (option.type === 6) return resolveUser(message, value, usage);
  if (option.type === 7) return resolveChannel(message, value, usage);
  if (option.type === 8) return resolveRole(message, value, usage);
  if (option.type === 9) return resolveMentionable(message, value, usage);

  if (option.type === 11) {
    const attachment = message.attachments.first();
    if (!attachment) {
      throw new PrefixUsageError('Ajoute le fichier en pièce jointe au message.', usage);
    }
    return attachment;
  }

  return value;
}

async function parseOptionValues(message, options, tokens, prefix, invokedAs, sub) {
  const usage = buildUsage(prefix, invokedAs, sub, options);
  const byName = new Map(options.map((option) => [option.name.toLowerCase(), option]));
  const named = new Map();
  const positional = [];

  for (const token of tokens) {
    const equals = token.indexOf('=');
    if (equals > 0) {
      const key = token.slice(0, equals).toLowerCase().replace(/-/g, '_');
      const option = byName.get(key);
      if (option) {
        named.set(option.name, token.slice(equals + 1));
        continue;
      }
    }
    positional.push(token);
  }

  const values = new Map();
  let position = 0;

  // Nombre d'options obligatoires restantes après chaque option. Sert à ne
  // pas gaspiller un argument dans une option facultative quand il manque
  // encore des valeurs obligatoires (ex: `key gen` commence par `note`).
  const requiredAfter = new Array(options.length).fill(0);
  let requiredRemaining = 0;
  for (let i = options.length - 1; i >= 0; i -= 1) {
    requiredAfter[i] = requiredRemaining;
    if (options[i].required && !named.has(options[i].name)) requiredRemaining += 1;
  }

  for (let i = 0; i < options.length; i += 1) {
    const option = options[i];
    let raw;

    if (named.has(option.name)) {
      raw = named.get(option.name);
    } else if (position < positional.length) {
      // Le dernier champ texte absorbe les mots restants : pratique pour
      // `a!support mon problème` ou `a!vouch @membre super service`.
      if (i === options.length - 1 && option.type === 3) {
        raw = positional.slice(position).join(' ');
        position = positional.length;
      } else if (!option.required && positional.length - position <= requiredAfter[i]) {
        // Option facultative : on la saute pour garder les arguments pour
        // les options obligatoires suivantes.
        continue;
      } else {
        raw = positional[position];
        position += 1;
      }
    }

    if (raw === undefined) continue;
    try {
      values.set(option.name, await convertOption(message, option, raw, usage));
    } catch (err) {
      if (err instanceof PrefixUsageError) throw err;
      throw new PrefixUsageError(`Valeur invalide pour **${option.name}** : ${err.message}`, usage);
    }
  }

  if (position < positional.length) {
    throw new PrefixUsageError(
      `Trop d’arguments : \`${positional.slice(position).join(' ')}\`.`,
      usage
    );
  }

  for (const option of options) {
    if (option.required && !values.has(option.name)) {
      throw new PrefixUsageError(`L’option obligatoire **${option.name}** est manquante.`, usage);
    }
  }

  return values;
}

// ---------------------------------------------------------------------------
// Fausse interaction
// ---------------------------------------------------------------------------
class PrefixOptions {
  constructor({ values, schemaOptions, subcommand, subcommandGroup }) {
    this._values = values;
    this._schema = schemaOptions;
    this.subcommand = subcommand;
    this.subcommandGroup = subcommandGroup;
  }

  getSubcommand(required = true) {
    if (!this.subcommand && required) {
      throw new PrefixUsageError('Sous-commande manquante.');
    }
    return this.subcommand || null;
  }

  getSubcommandGroup(required = true) {
    if (!this.subcommandGroup && required) {
      throw new PrefixUsageError('Groupe de sous-commandes manquant.');
    }
    return this.subcommandGroup || null;
  }

  _get(name, required = false) {
    if (!this._values.has(name)) {
      if (required) throw new PrefixUsageError(`L’option **${name}** est obligatoire.`);
      return null;
    }
    return this._values.get(name);
  }

  getString(name, required = false) {
    return this._get(name, required);
  }

  getInteger(name, required = false) {
    return this._get(name, required);
  }

  getNumber(name, required = false) {
    return this._get(name, required);
  }

  getBoolean(name, required = false) {
    return this._get(name, required);
  }

  getUser(name, required = false) {
    return this._get(name, required);
  }

  getMember(name, required = false) {
    return this._get(name, required);
  }

  getChannel(name, required = false) {
    return this._get(name, required);
  }

  getRole(name, required = false) {
    return this._get(name, required);
  }

  getMentionable(name, required = false) {
    return this._get(name, required);
  }

  getAttachment(name, required = false) {
    return this._get(name, required);
  }

  getFocused() {
    return '';
  }
}

class PrefixInteraction {
  constructor({ client, message, member, commandName, subcommand, subProvided, options, prefix, invokedAs }) {
    this.client = client;
    this.message = message;
    this.id = `pfx-${message.id}`;
    this.applicationId = client.application?.id || null;
    this.type = 2;
    this.user = message.author;
    this.member = member || message.member;
    this.guild = message.guild;
    this.guildId = message.guildId;
    this.channel = message.channel;
    this.channelId = message.channelId;
    this.commandName = commandName;
    this.options = options;
    this.deferred = false;
    this.replied = false;

    this.isPrefix = true;
    this.prefixUsed = prefix;
    this.invokedAs = invokedAs;
    this.subcommandUsed = subProvided ? subcommand : null;

    this._replyMessage = null;
    this._sent = [];
  }

  isChatInputCommand() {
    return true;
  }

  isRepliable() {
    return true;
  }

  inGuild() {
    return Boolean(this.guild);
  }

  _clean(payload) {
    const data = typeof payload === 'string' ? { content: payload } : { ...payload };
    delete data.flags;
    delete data.ephemeral;
    delete data.fetchReply;
    if (data.allowedMentions === undefined) data.allowedMentions = { repliedUser: false };
    return data;
  }

  async _send(payload) {
    const data = this._clean(payload);
    let sent;
    try {
      sent =
        this.replied || this.deferred
          ? await this.channel.send(data)
          : await this.message.reply(data);
    } catch {
      sent = await this.channel.send(data);
    }

    this.replied = true;
    this.deferred = false;
    if (!this._replyMessage) this._replyMessage = sent;
    this._sent.push(sent);
    return sent;
  }

  async reply(payload) {
    return this._send(payload);
  }

  async followUp(payload) {
    const data = this._clean(payload);
    const sent = await this.channel.send(data);
    this._sent.push(sent);
    return sent;
  }

  async editReply(payload) {
    const data = this._clean(payload);
    if (this._replyMessage) return this._replyMessage.edit(data);
    return this._send(data);
  }

  async deferReply() {
    this.deferred = true;
    return this;
  }

  async deferUpdate() {
    this.deferred = true;
    return this;
  }

  async showModal() {
    throw new PrefixUsageError(
      'Les formulaires Discord ne sont pas disponibles en préfixe. Utilise la slash command correspondante.'
    );
  }

  async awaitModalSubmit() {
    throw new PrefixUsageError(
      'Les formulaires Discord ne sont pas disponibles en préfixe. Utilise la slash command correspondante.'
    );
  }
}

// ---------------------------------------------------------------------------
// Résolution de la commande
// ---------------------------------------------------------------------------
function subcommandNames(command) {
  return (command.data.toJSON().options || [])
    .filter((option) => option.type === 1)
    .map((option) => option.name);
}

function findSubcommandSchema(command, sub) {
  return (
    (command.data.toJSON().options || []).find(
      (option) => option.type === 1 && option.name === sub
    ) || null
  );
}

async function parsePrefix(client, message, input, prefix) {
  const tokens = tokenize(input);
  if (!tokens.length) return { help: true };

  const rawName = tokens.shift();
  const token = rawName.toLowerCase();

  if (HELP_ALIASES.has(token)) return { help: true };

  let target = null;
  let invokedAs = token;

  const alias = ALIASES[token] ? normalizeAlias(ALIASES[token]) : null;
  if (alias) {
    const command = client.commands.get(alias.command);
    if (command) {
      target = {
        command,
        defaultSub: alias.sub || DEFAULT_SUBS[alias.command] || null,
      };
    }
  }

  if (!target) {
    const command = client.commands.get(token);
    if (command) {
      target = { command, defaultSub: DEFAULT_SUBS[token] || null };
    }
  }

  if (!target) return { unknown: token };

  const { command } = target;
  const subNames = subcommandNames(command);
  let sub = null;
  let subProvided = false;

  if (subNames.length) {
    const candidate = tokens[0] ? tokens[0].toLowerCase() : null;
    if (candidate && subNames.includes(candidate)) {
      sub = candidate;
      tokens.shift();
      subProvided = true;
    } else if (target.defaultSub && subNames.includes(target.defaultSub)) {
      sub = target.defaultSub;
    } else {
      return { needsSubcommand: true, command, subNames, invokedAs, prefix };
    }
  }

  const schema = sub ? findSubcommandSchema(command, sub) : command.data.toJSON();
  const options = schema?.options || [];
  const values = await parseOptionValues(message, options, tokens, prefix, invokedAs, sub);

  return {
    command,
    commandName: command.data.name,
    subcommand: sub,
    subProvided,
    invokedAs,
    prefix,
    options: new PrefixOptions({
      values,
      schemaOptions: options,
      subcommand: sub,
      subcommandGroup: null,
    }),
  };
}

// ---------------------------------------------------------------------------
// Aide
// ---------------------------------------------------------------------------
function helpEmbed(prefix) {
  const active = getPrefixes()
    .map((item) => `\`${item}\``)
    .join(' · ');

  return baseEmbed(COLORS.purple)
    .setTitle('📚 Commandes préfixe — MIZAK PALACE')
    .setDescription(
      [
        `**Préfixes actifs :** ${active}`,
        '',
        '**Client**',
        `\`${prefix}help\` · \`${prefix}mykey\` · \`${prefix}redeem <clé>\` · \`${prefix}reset <clé>\``,
        `\`${prefix}status\` · \`${prefix}verify\` · \`${prefix}support [sujet]\` · \`${prefix}vouch @membre "texte"\``,
        `\`${prefix}stock\` · \`${prefix}products\` · \`${prefix}product info <produit>\``,
        '',
        '**Admin / équipe**',
        `\`${prefix}panel\` · \`${prefix}key list\` · \`${prefix}key gen <quantite> <produit> <duree>\``,
        `\`${prefix}stock add ...\` · \`${prefix}product add ...\` · \`${prefix}bl list\` · \`${prefix}config view\``,
        `\`${prefix}giveaway list\` · \`${prefix}ticket setup\` · \`${prefix}user info @membre\` · \`${prefix}reseller list\``,
        '',
        '**Syntaxe**',
        '• Espaces : `' + prefix + 'vouch @membre "super service"`',
        `• Options nommées : \`${prefix}key gen quantite=5 produit=robrun duree=30j\``,
        '• Les alias fonctionnent : `aide`, `ping`, `statut`, `gen`, `boutique`…',
        '',
        '⚠️ Les réponses aux préfixes sont **publiques**. Pour les commandes sensibles (clés, stock, configuration), utilise plutôt les slash commands : `/key`, `/stock`, `/config`.',
      ].join('\n')
    )
    .setFooter({ text: 'MIZAK PALACE • a! et m! sont interchangeables' });
}

function levenshtein(a, b) {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const matrix = Array.from({ length: rows }, () => new Array(cols).fill(0));
  for (let i = 0; i < rows; i += 1) matrix[i][0] = i;
  for (let j = 0; j < cols; j += 1) matrix[0][j] = j;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[rows - 1][cols - 1];
}

function suggestCommand(client, token) {
  const candidates = new Set([...client.commands.keys(), ...Object.keys(ALIASES)]);
  let best = null;
  let bestDistance = 3;
  for (const candidate of candidates) {
    const distance = levenshtein(token, candidate);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return bestDistance <= 2 ? best : null;
}

async function sendError(message, title, description, usage = null) {
  const embed = errorEmbed(description, title);
  if (usage) embed.addFields({ name: 'Syntaxe', value: `\`${usage}\`` });
  const payload = { embeds: [embed], allowedMentions: { repliedUser: false } };
  try {
    return await message.reply(payload);
  } catch {
    return message.channel.send(payload).catch(() => null);
  }
}

async function sendHelp(message, prefix) {
  const payload = { embeds: [helpEmbed(prefix)], allowedMentions: { repliedUser: false } };
  try {
    return await message.reply(payload);
  } catch {
    return message.channel.send(payload).catch(() => null);
  }
}

// ---------------------------------------------------------------------------
// Point d'entrée
// ---------------------------------------------------------------------------
/**
 * @param {import('discord.js').Client} client
 * @param {import('discord.js').Message} message
 * @param {(interaction: PrefixInteraction) => Promise<void>} runCommand
 * @returns {Promise<boolean>} true si le message a été traité
 */
async function handlePrefixMessage(client, message, runCommand) {
  if (!message?.author || message.author.bot) return false;
  if (!message.guild) return false;

  const content = message.content || '';
  if (!content) return false;

  const prefix = getPrefixes().find((item) =>
    content.toLowerCase().startsWith(item.toLowerCase())
  );
  if (!prefix) return false;

  const input = content.slice(prefix.length).trim();
  if (!input) {
    await sendHelp(message, prefix);
    return true;
  }

  if (typeof message.channel.sendTyping === 'function') {
    message.channel.sendTyping().catch(() => {});
  }

  let parsed;
  try {
    parsed = await parsePrefix(client, message, input, prefix);
  } catch (err) {
    if (err?.isPrefixUsage) {
      await sendError(message, 'Commande incomplète', err.message, err.usage);
      return true;
    }
    console.error('[PREFIX] Analyse impossible :', err);
    await sendError(message, 'Erreur', 'Impossible de lire cette commande.').catch(() => {});
    return true;
  }

  if (parsed.help) {
    await sendHelp(message, prefix);
    return true;
  }

  if (parsed.unknown) {
    const suggestion = suggestCommand(client, parsed.unknown);
    await sendError(
      message,
      'Commande inconnue',
      [
        `La commande \`${prefix}${parsed.unknown}\` n’existe pas.`,
        suggestion ? `Essaie \`${prefix}${suggestion}\`.` : null,
        `Utilise \`${prefix}help\` pour voir la liste.`,
      ]
        .filter(Boolean)
        .join('\n')
    );
    return true;
  }

  if (parsed.needsSubcommand) {
    await sendError(
      message,
      'Sous-commande manquante',
      [
        `La commande \`${prefix}${parsed.invokedAs}\` attend une sous-commande :`,
        ...parsed.subNames.map((sub) => `• \`${prefix}${parsed.invokedAs} ${sub}\``),
      ].join('\n'),
      `${prefix}${parsed.invokedAs} <${parsed.subNames[0]}>`
    );
    return true;
  }

  if (parsed.commandName === 'utility' && parsed.subcommand === 'embed') {
    await sendError(
      message,
      'Slash command requise',
      'La création d’embed utilise un formulaire Discord, impossible à ouvrir depuis un message.\nUtilise `/utility embed`.'
    );
    return true;
  }

  let member = message.member;
  if (!member) {
    member = await message.guild.members.fetch(message.author.id).catch(() => null);
  }

  const interaction = new PrefixInteraction({
    client,
    message,
    member,
    commandName: parsed.commandName,
    subcommand: parsed.subcommand,
    subProvided: parsed.subProvided,
    options: parsed.options,
    prefix: parsed.prefix,
    invokedAs: parsed.invokedAs,
  });

  await runCommand(interaction);
  return true;
}

module.exports = {
  DEFAULT_PREFIXES,
  PrefixInteraction,
  PrefixOptions,
  PrefixUsageError,
  getPrefixes,
  handlePrefixMessage,
  prefixesEnabled,
  tokenize,
};
