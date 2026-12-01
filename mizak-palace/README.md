# MIZAK PALACE

Bot Discord **discord.js v14** + API Express + SQLite + site vitrine et console admin pour la gestion complète d'une boutique de licences gaming : clés, stock, produits, commandes, giveaways, tickets, revendeurs, blacklists et sécurité.

- **16 commandes racine**, **120 sous-commandes** (136 entrées au total)
- Interface 100 % française, embeds violet/noir, footer `MIZAK PALACE`
- Toutes les réponses sensibles sont **éphémères**
- Toutes les actions sont journalisées en base et dans le salon de logs
- Aucune clé n'est publiée dans un salon : les gains de giveaway partent en **DM**

---

## Sommaire

1. [Fonctionnalités](#fonctionnalités)
2. [Arborescence](#arborescence)
3. [Prérequis](#prérequis)
4. [Démarrage rapide](#démarrage-rapide)
5. [Variables d'environnement](#variables-denvironnement)
6. [Commandes](#commandes)
7. [Hiérarchie et permissions](#hiérarchie-et-permissions)
8. [Base de données](#base-de-données)
9. [API HTTP](#api-http)
10. [Tâches automatiques](#tâches-automatiques)
11. [Outils et tests](#outils-et-tests)
12. [Intégration à un projet existant](#intégration-à-un-projet-existant)
13. [Sécurité](#sécurité)

---

## Fonctionnalités

### Gestion des licences
- Génération de clés au format `MIZAK-PALACE-XXXX-XXXX-XXXX` (alphabet sans caractères ambigus)
- Activation, liaison Discord, HWID, IP, durée, expiration, note, produit
- Gel/dégel avec décalage automatique de l'expiration
- Verrouillage, bannissement, transfert, changement de produit
- Reset HWID/IP côté client avec cooldown et quota configurables
- Import/export de clés, purge des expirées, recherche multi-critères

### Stock et produits
- Stock par produit, seuil d'alerte, notification de restock
- Produits avec slug, jeu, image, version, statut, prix, visibilité
- Annonce automatique des mises à jour produit
- Statut des produits publié et actualisé dans un salon dédié

### Giveaways
- Création, édition, pause/reprise, fin anticipée, annulation, suppression
- Exigences : rôle, ancienneté, messages, niveau, boost
- Multiplicateurs d'entrées par rôle
- Drops instantanés (premier clic)
- Tirage sans remise, reroll, liste des participants/gagnants
- Réclamation du prix avec délai, relance et reroll automatique
- Programmation de giveaways
- Blacklist giveaway séparée
- **Prix en clé envoyés uniquement en DM**, avec récupération du stock en cas d'échec

### Tickets et support
- Panneau d'ouverture avec catégories
- Salons privés, claim, ajout/retrait de membres, fermeture
- Transcript HTML envoyé dans le salon de logs
- Limite de tickets ouverts par utilisateur
- Commande rapide `/support`

### Revendeurs
- Crédits, génération de clés à coût configurable (7/30/90/à vie)
- Historique des mouvements dans `reseller_log`
- Statistiques et classement

### Site et console admin
- Site statique multi-pages servi par le même processus Express (`admin.html`, catalogue, compte, commande…)
- Console admin : produits et statuts en temps réel (SSE), commandes, utilisateurs, clés, fichiers, paramètres
- Génération de clés, liaison IP/HWID, reset, révocation et affectation à un compte client
- Recherche centralisée par e-mail, pseudo, IP, HWID, clé ou numéro de commande
- Hébergement de fichiers loader privés : un ou plusieurs fichiers regroupés en pack ZIP (250 Mo), lien utilisable uniquement avec l'en-tête `x-loader-key`
- Journal **Logs** consolidé : achats, génération de clés, connexions loader, connexions au site, actions admin et sécurité
- Espace client : inscription/connexion, clés, commandes, profil

### Communauté
- Vérification de licence et attribution automatique du rôle client
- Synchronisation périodique des rôles
- Rappels d'expiration par DM
- Avertissements, blacklist utilisateurs/clés/HWID/IP
- Bannissement bot avec blacklist automatique des clés
- Vouches, sondages, annonces, embeds personnalisés
- Bienvenue + autorole
- Anti-raid avec alerte ou lockdown automatique

---

## Arborescence

```text
mizak-palace/
├── bot.js                      # Point d'entrée (API + bot)
├── server.js                   # API Express
├── db.js                       # Schéma SQLite, migrations, helpers
├── package.json
├── .env.example
├── bot/
│   ├── index.js                # Client Discord, routage, cooldowns, anti-spam
│   ├── deploy-commands.js      # Enregistrement des slash commands
│   ├── commands/
│   │   ├── key.js              # /key (20 sous-commandes)
│   │   ├── stock.js            # /stock (7)
│   │   ├── product.js          # /product (11)
│   │   ├── bl.js               # /bl (12)
│   │   ├── user.js             # /user (10)
│   │   ├── giveaway.js         # /giveaway (16)
│   │   ├── reseller.js         # /reseller (8)
│   │   ├── ticket.js           # /ticket (6)
│   │   ├── config.js           # /config (22)
│   │   ├── utility.js          # /utility (8)
│   │   └── client.js           # /redeem /mykey /reset /mystatus /verify /support
│   └── lib/
│       ├── loader.js           # Chargement automatique des commandes
│       ├── embeds.js           # Embeds violet/noir + footer MIZAK PALACE
│       ├── perms.js            # Hiérarchie OWNER > ADMIN > RESELLER > SUPPORT > CLIENT
│       ├── helpers.js          # Réponses, confirmations, durées, logs, autocomplete
│       ├── pagination.js       # Listes paginées
│       ├── giveaways.js        # Moteur de giveaways + scheduler
│       ├── tickets.js          # Panneau, salons, transcripts
│       ├── security.js         # Rôles, rappels, alertes, anti-raid, cleanup
│       └── scheduler.js        # Orchestrateur des tâches de fond
├── sql/
│   ├── schema.sql              # Schéma complet généré
│   └── migrate_from_v1.sql     # Migration depuis une base v1
├── docs/
│   ├── COMMANDS.md             # Liste des 136 commandes + niveaux
│   ├── PERMISSIONS.md          # Matrice détaillée des permissions
│   ├── SETUP_DISCORD.md        # Configuration du serveur Discord
│   └── TESTS.md                # Tests automatiques et manuels
├── tools/
│   ├── check.js                # Validation statique des commandes
│   ├── smoke.js                # Tests SQLite/API/giveaways/backup
│   ├── docs.js                 # Génère docs/COMMANDS.md
│   └── dump-schema.js          # Génère sql/schema.sql
└── data/                       # Créé au démarrage (SQLite + backups)
```

---

## Prérequis

- **Node.js ≥ 18** (testé sous Node 26)
- Un bot Discord avec les intents **Server Members** activés
- Le module natif `better-sqlite3` (installé via `npm install`)

---

## Démarrage rapide

```bash
cd mizak-palace
npm install
cp .env.example .env
# édite .env : DISCORD_TOKEN, CLIENT_ID, GUILD_ID, OWNER_IDS, API_SECRET
npm run deploy      # enregistre les slash commands
npm start           # démarre l'API puis le bot
```

Le bot :
1. crée la base `data/mizak.db` et applique les migrations ;
2. charge automatiquement les modules de `bot/commands` ;
3. enregistre les commandes sur `GUILD_ID` (ou sur chaque serveur si absent) ;
4. démarre les tâches de fond (rôles, rappels, statut, sécurité, giveaways).

> `npm run deploy` est facultatif : le bot enregistre aussi les commandes à la connexion. Utilise-le pour mettre à jour les commandes sans redémarrer le bot.

### Scripts npm

| Script | Action |
| --- | --- |
| `npm start` | Lance l'API et le bot |
| `npm run dev` | Relance automatique (`node --watch`) |
| `npm run deploy` | Enregistre les slash commands |
| `npm run db:init` | Crée/initialise la base |
| `npm run check` | Vérifie les commandes sans Discord |

---

## Variables d'environnement

| Variable | Obligatoire | Description |
| --- | --- | --- |
| `DISCORD_TOKEN` | Non | Token du bot ; sans token, le bot se désactive et l'API continue |
| `CLIENT_ID` | Recommandé | Application ID Discord |
| `GUILD_ID` | Recommandé | Serveur principal ; commandes enregistrées en guild |
| `OWNER_IDS` | Recommandé | IDs Discord OWNER, séparés par des virgules |
| `PREFIX_ENABLED` | Non | `true` pour activer `a!` et `m!` (défaut : `true`) ; nécessite l'intent Message Content |
| `BOT_PREFIXES` | Non | Préfixes acceptés, séparés par des virgules (défaut : `a!,m!`) |
| `PORT` | Non | Port de l'API (défaut `3000`) |
| `API_ENABLED` | Non | `false` pour désactiver l'API |
| `API_SECRET` | Oui (API) | Secret HMAC des tokens de licence et de session |
| `ADMIN_API_KEY` | Oui (admin) | Clé `x-admin-key` des routes admin et du bot |
| `ADMIN_EMAIL` | Non | E-mail de connexion console (défaut `admin@mizak.gg`) |
| `ADMIN_PASSWORD` | Oui (prod) | Mot de passe console ; défaut de dev à changer |
| `ADMIN_NAME` | Non | Nom affiché dans la console |
| `LOADER_KEY` | Non | Secret exigé dans `x-loader-key` pour télécharger les loaders |
| `CORS_ORIGIN` | Non | Origine autorisée (défaut `*`) |
| `DB_PATH` | Non | Chemin SQLite (défaut `data/mizak.db`) |
| `DATA_DIR` | Non | Dossier de données, backups et uploads (Railway : `/data`) |
| `SITE_DIR` | Non | Dossier du site statique (défaut : racine du dépôt) |
| `UPLOAD_DIR` | Non | Dossier des fichiers loader (défaut : `DATA_DIR/uploads`) |
| `LOG_PREFIX` | Non | Préfixe des logs console |
| `TZ` | Non | Fuseau du nettoyage nocturne |

---

## Commandes

Liste complète avec niveaux : [`docs/COMMANDS.md`](docs/COMMANDS.md).

| Groupe | Entrées | Rôle principal |
| --- | ---: | --- |
| `/key` | 20 | Génération, info, extension, ban, gel, transfert, export |
| `/stock` | 7 | Ajout, retrait, vue, alertes, export |
| `/product` | 11 | CRUD produit, statut, version, prix, visibilité |
| `/bl` | 12 | Blacklist utilisateurs/clés/HWID/IP |
| `/user` | 10 | Profil, clés, whois, warns, ban, link |
| `/giveaway` | 16 | Création, drop, fin, reroll, pause, programme |
| `/reseller` | 8 | Crédits, génération, stats, liste |
| `/ticket` | 6 | Panneau, claim, close, transcript |
| `/config` | 22 | Rôles, salons, maintenance, backup, anti-raid |
| `/utility` | 8 | Panneau, embed, annonce, sondage, stats, help |
| Client | 6 | `/redeem` `/mykey` `/reset` `/mystatus` `/verify` `/support` |

Les commandes sont aussi disponibles avec les préfixes **`a!`** et **`m!`** (ex. `a!help`, `m!stock`, `a!key gen quantite=5 produit=robrun duree=30j`). Il faut activer **Message Content Intent** dans le portail Discord ; sinon le bot reste en slash commands uniquement.

---

## Hiérarchie et permissions

```text
OWNER > ADMIN > RESELLER > SUPPORT > CLIENT
```

| Niveau | Attribution |
| --- | --- |
| **OWNER** | `OWNER_IDS`, propriétaire du serveur, rôle `owner_role` |
| **ADMIN** | Rôle `admin_role` ou permission Discord `Administrator` |
| **RESELLER** | Rôle `reseller_role` |
| **SUPPORT** | Rôle `support_role` |
| **CLIENT** | Rôle `client_role` ou tout membre |

Configuration initiale (en tant que propriétaire du serveur) :

```text
/config owner-role role:@Owner
/config admin-role role:@Admin
/config support-role role:@Support
/config reseller-role role:@Reseller
/config client-role role:@Client
```

Détails et matrice complète : [`docs/PERMISSIONS.md`](docs/PERMISSIONS.md).

---

## Base de données

SQLite via `better-sqlite3`, mode WAL, migrations douces au démarrage.

Tables historiques : `products`, `licenses`, `files`, `logs`, `blacklist`.

Tables bot : `settings`, `warnings`, `bl_users`, `bl_keys`, `bot_bans`, `giveaways`, `giveaway_entries`, `giveaway_blacklist`, `resellers`, `reseller_log`, `tickets`, `vouches`, `expiration_reminders`, `login_attempts`, `security_alerts`, `polls`, `poll_votes`.

Tables site et console : `site_users` (comptes clients), `site_login_events` (connexions au site), `orders` (achats), `loader_files` (fichiers hébergés).

Colonnes ajoutées à `licenses` : `lock_reason`, `frozen_until`, `frozen_at`, `owner_reseller_id`, `redeemed_at`, `site_user_id`, `last_login_at`, etc.

- Schéma complet : [`sql/schema.sql`](sql/schema.sql)
- Migration v1 : [`sql/migrate_from_v1.sql`](sql/migrate_from_v1.sql)
- Sauvegarde : `/config backup` (fichier `.db` éphémère)
- Restauration : `/config restore` (confirmation par boutons)

---

## API HTTP

### Public et espace client

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/v1/health` | État du service et compteurs |
| `GET` | `/api/v1/products` | Catalogue public (prix, statut, badge) |
| `GET` | `/api/v1/products/stream` | Flux SSE des changements de statut produit |
| `POST` | `/api/v1/login` | `{ key, hwid, ip? }` → token HMAC 12 h |
| `POST` | `/api/v1/validate` | `{ token }` → état de la licence |
| `POST` | `/api/v1/reset` | `{ key }` → reset HWID/IP |
| `GET` | `/api/v1/stock` | Stock public par produit |
| `GET` | `/api/v1/status` | Statut produits + maintenance |
| `POST` | `/api/v1/account/register` | `{ name, email, password }` → compte + token 7 j |
| `POST` | `/api/v1/account/login` | `{ email, password }` → token 7 j |
| `GET` | `/api/v1/account/me` | Profil du compte connecté |
| `POST` | `/api/v1/orders` | Enregistre un achat (articles, total, paiement) |
| `GET` | `/api/v1/loader/manifest` | Manifeste des loaders actifs |
| `GET` | `/api/v1/loader/files/:id/download` | Binaire loader ; exige l'en-tête `x-loader-key` |

### Admin (Bearer 12 h ou `x-admin-key`)

| Méthode | Route | Description |
| --- | --- | --- |
| `POST` | `/api/v1/admin/login` | `{ email, password }` → token admin 12 h |
| `GET` | `/api/v1/admin/products` | Catalogue complet |
| `PATCH` | `/api/v1/admin/products/:slug/status` | Change le statut public en temps réel |
| `GET` | `/api/v1/admin/licenses` | Licences et recherche |
| `POST` | `/api/v1/admin/licenses` | Génère des clés |
| `PATCH` | `/api/v1/admin/licenses/:key/bind` | Lie IP + HWID |
| `POST` | `/api/v1/admin/licenses/:key/reset` | Efface IP + HWID |
| `POST` | `/api/v1/admin/licenses/:key/assign` | Affecte la clé à un compte (`siteUserId`) |
| `GET` | `/api/v1/admin/users` | Comptes clients inscrits |
| `PATCH` | `/api/v1/admin/users/:id/status` | Active / suspend un compte |
| `GET` | `/api/v1/admin/users/:id/lookup` | Profil complet : clés, produits, IP, HWID, tentatives, connexions |
| `GET` | `/api/v1/admin/lookup?q=` | Recherche par e-mail, pseudo, IP, HWID, clé ou commande |
| `GET` | `/api/v1/admin/orders` | Commandes + statistiques de ventes |
| `PATCH` | `/api/v1/admin/orders/:id/status` | `paid`, `pending`, `refunded`, `cancelled` |
| `GET` | `/api/v1/admin/logs` | Journal consolidé (`category`, `q`, `limit`, `offset`) |
| `GET` | `/api/v1/admin/files` | Fichiers loader + statistiques |
| `POST` | `/api/v1/admin/files` | Upload binaire (250 Mo) ; paramètres `kind`, `files`, `entry` pour un pack ZIP |
| `PATCH` | `/api/v1/admin/files/:id` | Renomme, versionne, active/désactive |
| `DELETE` | `/api/v1/admin/files/:id` | Supprime le fichier et son entrée |
| `GET` | `/api/v1/admin/stats` | Statistiques globales |
| `POST` | `/api/v1/admin/blacklist` | Blacklist (admin) |

Les routes admin exigent l'en-tête `x-admin-key` ou un Bearer admin. Un rate limit mémoire protège les routes publiques. Les catégories de `/api/v1/admin/logs` sont `purchases`, `keys`, `loader`, `accounts`, `admin`, `security`, `files` et `products`.

### Packs loader multi-fichiers

La console **Héberger un fichier** permet de sélectionner plusieurs fichiers ou un dossier complet. Le navigateur construit un ZIP (stocké sans compression) qui contient :

- `mizak-bundle.json` à la racine ;
- tous les fichiers sélectionnés, avec leurs chemins relatifs.

L'upload correspondant :

```http
POST /api/v1/admin/files?name=RobRun.zip&version=1.0.0&channel=stable&kind=bundle&files=12&entry=RobRun.exe
Authorization: Bearer <token admin>
Content-Type: application/octet-stream

<octets du ZIP>
```

Le manifeste intégré au ZIP a ce format :

```json
{
  "format": "mizak-bundle",
  "formatVersion": 1,
  "name": "RobRun",
  "version": "1.0.0",
  "channel": "stable",
  "entry": "RobRun.exe",
  "install": { "mode": "extract", "root": ".", "launch": "entry" },
  "files": [
    { "path": "RobRun.exe", "size": 1048576, "crc32": "9f6c1a2b" }
  ],
  "createdAt": "2026-12-01T18:00:00.000Z"
}
```

Le loader doit : télécharger le ZIP avec `x-loader-key`, vérifier le SHA-256 du ZIP téléchargé avec celui exposé par l'API, lire `mizak-bundle.json`, extraire chaque entrée dans `install.root`, vérifier les tailles/CRC32, puis lancer `entry` si `install.launch` vaut `entry`. Les fichiers et le manifeste exposent `kind` (`bundle` ou `file`), `fileCount` et `entry` dans `/api/v1/loader/manifest`.

---

## Tâches automatiques

| Tâche | Fréquence |
| --- | --- |
| Synchronisation des rôles clients | 5 min |
| Rappels d'expiration (DM) | 1 h |
| Mise à jour de l'embed de statut | 5 min |
| Scan sécurité + stock bas + cleanup | 5 min |
| Giveaways (fin, claim, reroll, programme) | 15 s |
| Nettoyage nocturne | quotidien à 4 h |
| Anti-raid | temps réel (fenêtre 30 s) |

Le nettoyage supprime les tickets fermés > 30 j, giveaways terminés > 30 j, logs/alertes > 90 j et tentatives de connexion > 30 j.

---

## Outils et tests

```bash
npm run check          # 16 racines, 136 entrées, handlers complets
node tools/smoke.js    # SQLite + API + giveaways + backup/restore
node tools/docs.js     # régénère docs/COMMANDS.md
node tools/dump-schema.js  # régénère sql/schema.sql
```

`tools/smoke.js` utilise un dossier temporaire et ne touche pas à la base de production. Il teste notamment : génération/activation de clé, HWID, reset, gel/dégel, blacklists, warnings, revendeurs, tickets, import, giveaways (fin, claim, reroll, stock en attente, drop), sauvegarde/restauration et routes API.

Checklist manuelle Discord : [`docs/TESTS.md`](docs/TESTS.md).

---

## Intégration à un projet existant

Le projet est autonome. Pour le greffer sur une base ou un bot existant :

1. Sauvegarde ta base et ton code.
2. Vérifie que `db.js` expose bien les helpers utilisés par `bot/` (`getSetting`, `setSetting`, `licenseState`, `generateKey`, `takeStockKey`, etc.).
3. Applique `sql/migrate_from_v1.sql` si ta base vient d'une v1 (ignore les erreurs `duplicate column name`).
4. Compare les tables `products`/`licenses` : le bot attend les colonnes listées dans `sql/schema.sql`.
5. Si ton API existante diffère, garde `server.js` d'origine et branche uniquement `bot/` sur ton `db.js`.

---

## Sécurité

- Ne commit jamais `.env`, `data/` ni les sauvegardes.
- Utilise un `API_SECRET` long et aléatoire ; change-le en cas de fuite.
- `ADMIN_API_KEY` doit être différent de `API_SECRET`.
- Le token du bot ne doit jamais apparaître dans les logs.
- Les commandes sensibles sont éphémères ; les clés ne sont jamais postées publiquement.
- Active la double authentification sur le compte Discord qui héberge le bot.
- En cas de fuite de clés : `/config lockdown on`, puis rotation des secrets et analyse des logs.

---

## Licence

Projet privé MIZAK. Tous droits réservés.
