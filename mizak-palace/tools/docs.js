'use strict';

/**
 * Génère docs/COMMANDS.md à partir des builders Discord.
 * Usage : node tools/docs.js
 */

const fs = require('fs');
const path = require('path');
const { loadCommands, countSubcommands } = require('../bot/lib/loader');

const OVERRIDES = {
  user: {
    warn: 'ADMIN',
    clearwarns: 'ADMIN',
    ban: 'ADMIN',
    unban: 'ADMIN',
    link: 'ADMIN',
    unlink: 'ADMIN',
  },
  reseller: {
    add: 'OWNER',
    remove: 'OWNER',
    'credits-add': 'OWNER',
    'credits-set': 'OWNER',
    list: 'OWNER',
  },
  utility: {
    panel: 'ADMIN',
    embed: 'ADMIN',
    announce: 'ADMIN',
    poll: 'ADMIN',
    stats: 'SUPPORT',
  },
};

function main() {
  const { commands, commandData } = loadCommands();
  const total = countSubcommands(commandData);
  const rows = [];
  const levelCounts = { OWNER: 0, ADMIN: 0, RESELLER: 0, SUPPORT: 0, CLIENT: 0 };

  for (const data of commandData) {
    const command = commands.get(data.name);
    const rootLevel = command?.level || 'CLIENT';
    const subs = (data.options || []).filter((option) => option.type === 1);

    if (!subs.length) {
      rows.push(`| \`/${data.name}\` | **${rootLevel}** | ${data.description} |`);
      levelCounts[rootLevel] = (levelCounts[rootLevel] || 0) + 1;
      continue;
    }

    for (const sub of subs) {
      const level = OVERRIDES[data.name]?.[sub.name] || rootLevel;
      rows.push(`| \`/${data.name} ${sub.name}\` | **${level}** | ${sub.description} |`);
      levelCounts[level] = (levelCounts[level] || 0) + 1;
    }
  }

  const content = `# MIZAK PALACE — Commandes et permissions

> ${commandData.length} commandes racine, **${total} commandes/sous-commandes**.
> Les réponses sensibles (clés, exports, sauvegardes, informations personnelles) sont **éphémères**.
> Les clés ne sont jamais affichées publiquement : seules les clés gagnées en giveaway sont envoyées en DM.

## Hiérarchie

\`OWNER > ADMIN > RESELLER > SUPPORT > CLIENT\`

| Niveau | Attribution |
| --- | --- |
| **OWNER** | \`OWNER_IDS\` dans \`.env\`, propriétaire du serveur, ou rôle \`owner_role\` |
| **ADMIN** | Rôle \`admin_role\`, ou permission Discord \`Administrator\` |
| **RESELLER** | Rôle \`reseller_role\` |
| **SUPPORT** | Rôle \`support_role\` |
| **CLIENT** | Rôle \`client_role\` ou tout membre |

Les rôles se configurent avec \`/config owner-role\` (via le rôle OWNER Discord), \`/config admin-role\`, \`/config support-role\`, \`/config reseller-role\` et \`/config client-role\`.

## Répartition

| Niveau | Commandes |
| --- | ---: |
| OWNER | ${levelCounts.OWNER || 0} |
| ADMIN | ${levelCounts.ADMIN || 0} |
| RESELLER | ${levelCounts.RESELLER || 0} |
| SUPPORT | ${levelCounts.SUPPORT || 0} |
| CLIENT | ${levelCounts.CLIENT || 0} |

## Liste complète

| Commande | Niveau requis | Description |
| --- | --- | --- |
${rows.join('\n')}

## Notes d’utilisation

- \`/key gen\` et \`/stock export\` renvoient un fichier \`.txt\` éphémère : aucune clé n’est postée dans le salon.
- \`/giveaway\` envoie les clés uniquement en message privé aux gagnants ; le bouton de réclamation permet de confirmer la réception.
- Les actions destructrices (\`delete\`, \`ban\`, \`clear\`, \`purge\`, \`restore\`, \`remove\`) demandent une confirmation par boutons.
- Les listes longues utilisent la pagination (boutons ⏮️ ◀️ ▶️ ⏭️).
- Toutes les actions sont écrites dans la table \`logs\` et, si configuré, dans le salon \`log_channel\`.
- Les commandes sont soumises à un cooldown par utilisateur et à un anti-spam global (8 commandes / 10 s).
`;

  const outDir = path.join(__dirname, '..', 'docs');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'COMMANDS.md'), content, 'utf8');
  console.log(`[DOCS] docs/COMMANDS.md généré (${total} commandes, ${commandData.length} racines).`);
}

main();
