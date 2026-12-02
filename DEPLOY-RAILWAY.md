# MIZAK PALACE — déploiement Railway

Ce guide met en ligne **le site, l'API, la console admin et le bot Discord** dans un seul service Railway.

## 1. Ce qui tourne sur Railway

Un seul processus Node.js (`npm start`) sert :

| Élément | URL / détail |
| --- | --- |
| Site public | `https://ton-domaine.up.railway.app/` |
| Console admin | `https://ton-domaine.up.railway.app/admin.html` |
| API de licences | `https://ton-domaine.up.railway.app/api/v1/...` |
| Statut temps réel (SSE) | `/api/v1/products/stream` |
| Fichiers loader | stockés dans le volume `/data/uploads` |
| Logs admin | `/api/v1/admin/logs` (achats, clés, loader, comptes, actions admin) |
| Bot Discord | démarré automatiquement si `DISCORD_TOKEN` est présent |

> Le site reste du HTML/CSS/JS statique. Express ajoute simplement l'API, le temps réel et la protection des dossiers sensibles.

---

## 2. Préparer le dépôt

1. Envoyer le projet sur GitHub (dépôt privé recommandé).
2. Vérifier que ces fichiers sont bien à la racine du dépôt :
   - `package.json`
   - `railway.json`
   - `mizak-palace/`
   - `assets/`
   - les pages `.html`

Le `.gitignore` exclut déjà `node_modules`, `.env`, la base SQLite et les fichiers uploadés. Le catalogue de démarrage `mizak-palace/data/site-products.json` doit rester versionné.

---

## 3. Créer le service Railway

1. Ouvrir [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub repo**.
2. Sélectionner le dépôt MIZAK PALACE.
3. Railway détecte Node.js via `package.json` et `railway.json`.
4. Ne pas définir de **Root Directory** : le service doit voir tout le dépôt.
5. La commande de démarrage est déjà `npm start` ; elle lance `node mizak-palace/bot.js`.

Le build installe les dépendances à la racine (`express`, `better-sqlite3`, `discord.js`, `dotenv`), puis Node résout ces modules depuis `mizak-palace/`.

---

## 4. Ajouter le volume persistant

Sans volume, la base SQLite et les fichiers uploadés seraient perdus à chaque redéploiement.

1. Service → **Volumes** → **Add Volume**.
2. Mount path : **`/data`**.
3. Redéployer le service.
4. Ajouter la variable :

```text
DATA_DIR=/data
```

Les fichiers du loader vont dans `/data/uploads` (valeur par défaut). La base est créée dans `/data/mizak.db`.

> Utiliser **une seule instance** Railway : SQLite ne supporte pas plusieurs conteneurs qui écrivent dans le même fichier.

---

## 5. Variables d'environnement

Service → **Variables** → ajouter les variables suivantes.

### Obligatoires

| Variable | Exemple | Rôle |
| --- | --- | --- |
| `DATA_DIR` | `/data` | Base SQLite + uploads sur le volume |
| `API_SECRET` | longue chaîne aléatoire | Signature des tokens licence / admin / compte |
| `ADMIN_EMAIL` | `admin@mizak.gg` | Identifiant de la console |
| `ADMIN_PASSWORD` | mot de passe fort | Mot de passe de la console |
| `ADMIN_NAME` | `Alex Mizak` | Nom affiché dans la console |
| `LOADER_KEY` | longue clé secrète | Autorise les téléchargements du loader |

### Recommandées

| Variable | Exemple | Rôle |
| --- | --- | --- |
| `NODE_ENV` | `production` | Cache des assets et mode production |
| `TZ` | `Europe/Paris` | Fuseau des logs et tâches |
| `CORS_ORIGIN` | `https://ton-domaine.up.railway.app` | Origine autorisée pour l'API |
| `ADMIN_API_KEY` | longue clé | Accès admin par en-tête `x-admin-key` (bot/scripts) |
| `PORT` | laisser Railway le fournir | Port d'écoute |

### Discord (facultatif)

| Variable | Rôle |
| --- | --- |
| `DISCORD_TOKEN` | Token du bot |
| `CLIENT_ID` | Application ID Discord |
| `GUILD_ID` | Serveur où enregistrer les slash commands |
| `OWNER_IDS` | IDs Discord OWNER, séparés par des virgules |
| `PREFIX_ENABLED` | `true` pour activer `a!` et `m!` (défaut : `true`) |
| `BOT_PREFIXES` | Préfixes acceptés, séparés par des virgules (défaut : `a!,m!`) |

Si `DISCORD_TOKEN` est absent, le bot est désactivé mais **le site et l'API continuent de tourner**.

#### Préfixes `a!` et `m!`

Le bot accepte les commandes par message en plus des slash commands :

```text
a!help
a!stock
a!redeem TA-CLE
a!key gen quantite=5 produit=robrun duree=30j
m!mykey
```

Deux intents sont nécessaires dans le **portail développeur Discord → Bot → Privileged Gateway Intents** :

- **Server Members Intent** (déjà requis pour le bot)
- **Message Content Intent** (obligatoire pour lire `a!...` et `m!...`)

Si `Message Content Intent` n'est pas activé, le bot redémarre automatiquement en mode slash uniquement : le site, l'API et les slash commands continuent de fonctionner, mais les préfixes restent inactifs. Les réponses aux préfixes sont publiques ; pour les commandes sensibles (clés, stock, configuration), utiliser les slash commands.

### Générer les secrets

PowerShell / Node :

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Utiliser une valeur différente pour `API_SECRET`, `ADMIN_API_KEY` et `LOADER_KEY`.

---

## 6. Déployer et vérifier

1. Railway lance le build puis `npm start`.
2. Ouvrir l'URL publique générée dans **Settings → Networking → Generate Domain**.
3. Vérifier la santé de l'API :

```text
https://ton-domaine.up.railway.app/api/v1/health
```

Réponse attendue :

```json
{
  "ok": true,
  "service": "mizak-palace",
  "version": "2.3.0",
  "products": 15,
  "users": 0,
  "files": 0
}
```

4. Ouvrir `/admin.html` et se connecter avec `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
5. Vérifier que l'écran de connexion s'affiche (l'API est détectée via `/api/v1/health`).
6. Modifier le statut d'un produit : `/statut.html` doit se mettre à jour sans rechargement.

### Si la console affiche « Serveur indisponible »

L'API n'est pas joignable depuis le navigateur. Vérifier :

- le service Railway est bien **Active** ;
- `/api/v1/health` répond en JSON ;
- l'URL utilisée est bien celle de Railway (pas un fichier ouvert en `file://`) ;
- le navigateur ne bloque pas la requête (console réseau).

---

## 7. Bot Discord

1. Créer l'application sur le [portail développeur Discord](https://discord.com/developers/applications).
2. Activer **Server Members Intent** et **Message Content Intent** (ce dernier pour `a!` et `m!`).
3. Inviter le bot avec les scopes `bot` + `applications.commands`.
4. Renseigner `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID`, `OWNER_IDS` sur Railway.
5. Redéployer : le bot enregistre les commandes à la connexion.

Les changements de produits effectués avec les commandes du bot sont publiés vers le site via le flux SSE (synchronisation automatique).

Pour enregistrer les commandes sans redémarrer :

```powershell
npm run deploy:commands
```

(en local, avec le `.env` rempli)

---

## 8. Héberger un fichier loader

1. Console admin → **Système → Héberger un fichier**.
2. Ajouter plusieurs fichiers (**Fichiers**) ou un dossier complet (**Dossier complet**), puis vérifier le résumé du pack.
3. Renseigner le nom du pack, la version, le canal et éventuellement le fichier à lancer.
4. Cliquer sur **Créer le pack et l’envoyer**. Le navigateur construit un ZIP avec `mizak-bundle.json` et l’envoie en une requête (240 Mo côté navigateur, 250 Mo côté serveur).
5. L’archive apparaît dans le tableau. Le bouton **lien** copie une URL du type :

```text
https://ton-domaine.up.railway.app/api/v1/loader/files/12/download
```

6. Cette URL **ne fonctionne pas dans un navigateur** : elle renvoie `403 Loader requis`.
7. Le loader doit appeler le manifeste puis télécharger avec l'en-tête secret :

```http
GET /api/v1/loader/manifest
x-loader-key: TA_LOADER_KEY
```

```http
GET /api/v1/loader/files/12/download
x-loader-key: TA_LOADER_KEY
```

Le manifeste ne liste que les fichiers **actifs**. Désactiver un fichier dans la console le retire immédiatement du manifeste et bloque son téléchargement.

Pour un pack, le manifeste expose aussi `kind: "bundle"`, `fileCount` et `entry`. Le loader télécharge le ZIP, vérifie son SHA-256, lit `mizak-bundle.json`, extrait les fichiers dans le dossier d’installation puis lance `entry`. Le détail du contrat est dans [`AI_PROMPT.md`](AI_PROMPT.md#packs-multi-fichiers-kind-bundle). Un fichier seul conserve `kind: "file"` et se télécharge sans extraction.

> `LOADER_KEY` est embarquée dans le loader. Un utilisateur très motivé peut l'extraire d'un binaire non protégé : ajouter obfuscation, signature et vérification côté loader si nécessaire. Ne jamais mettre cette clé dans le JavaScript du site public.

### Authentification du loader (API Mizak)

Le loader MIZAK PALACE n'utilise plus KeyAuth : il valide les clés directement sur l'API Railway.

| Endpoint | Corps | Rôle |
| --- | --- | --- |
| `POST /api/v1/login` | `{ key, hwid, product }` | Active la clé, lie le HWID et renvoie un token de 12 h |
| `POST /api/v1/validate` | `{ token }` | Vérifie le token et l'état de la licence au redémarrage |
| `POST /api/v1/reset` | `{ key }` | Réinitialise le HWID (limite et cooldown configurables) |
| `POST /api/v1/client/event` | `{ event, product }` + `Authorization: Bearer <token>` | Journalise `loader.launch` et `loader.close` dans l'activité admin |

Le champ `product` vaut `robrun-lifetime` : une clé d'un autre produit est refusée **avant** toute activation et n'est donc pas liée au poste. La réponse `login` expose `license.product.slug`, `license.product.game`, `expires_at` et `reset_count`, ce qui permet au loader d'afficher le produit, l'échéance et le bouton **Reset HWID**.

Les erreurs sont renvoyées avec un `code` stable : `not_found`, `expired`, `banned`, `locked`, `frozen`, `hwid_mismatch`, `wrong_product`, `cooldown`, `limit`, `unavailable`. Le loader les traduit en messages utilisateur.

---

## 9. Commandes, utilisateurs, lookup et logs

### Commandes

- Le site enregistre chaque achat via `POST /api/v1/orders`.
- La console **Ventes → Commandes** liste les achats, filtre par statut et permet d'exporter un CSV.
- `PATCH /api/v1/admin/orders/:id/status` accepte `paid`, `pending`, `refunded`, `cancelled`.
- Les commandes sont persistées dans la table `orders` du volume `/data`.

### Utilisateurs et lookup

- Chaque inscription crée un compte dans `site_users` et une entrée `site_login_events` à la connexion.
- **Utilisateurs** permet de suspendre, réactiver ou supprimer un compte.
- La barre de recherche admin accepte un e-mail, un pseudo, une IP, un HWID, une clé ou un numéro de commande.
- La fiche utilisateur affiche les clés, produits, IP, HWID, tentatives loader et connexions au site.
- Une clé peut être rattachée ou détachée d'un compte avec `POST /api/v1/admin/licenses/:key/assign`.

### Logs

**Système → Logs** fusionne quatre sources :

| Source | Contenu |
| --- | --- |
| `orders` | Achats et changements de statut |
| `logs` | Générations de clés, actions admin, produits, fichiers, bans |
| `login_attempts` | Connexions loader réussies et refusées (IP + HWID) |
| `site_login_events` | Connexions à l'espace client |

Filtres disponibles : Tout, Achats, Clés & licences, Connexions loader, Connexions comptes, Actions admin, Sécurité, Fichiers, Produits. La recherche couvre l'auteur, la cible, l'IP, le HWID et les détails. L'API correspondante est `GET /api/v1/admin/logs?category=&q=&limit=&offset=`.

---

## 10. Sauvegardes

Le volume `/data` contient tout ce qui est important :

```text
/data/mizak.db          base SQLite (produits, licences, comptes, commandes, logs)
/data/uploads/          fichiers loader
/data/backups/          sauvegardes éventuelles
```

Pour sauvegarder :

- Railway → service → **Volumes** → télécharger le volume, ou
- depuis le bot : `/config backup`, ou
- copier régulièrement `/data/mizak.db` et `/data/uploads/`.

Ne pas supprimer le volume lors d'un redéploiement.

---

## 11. Mettre à jour le site

```powershell
git add .
git commit -m "Mise à jour MIZAK PALACE"
git push
```

Railway redéploie automatiquement. Les données du volume sont conservées.

---

## 12. Dépannage rapide

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| `502` / service en crash | Build ou démarrage échoué | Onglet **Deploy Logs** |
| `better-sqlite3` ne s'installe pas | Node trop récent / build natif | Garder Node 22 (`.nvmrc` + `engines`) |
| Base vide après redéploiement | Pas de volume ou `DATA_DIR` absent | Monter `/data` + `DATA_DIR=/data` |
| Console « Serveur indisponible » | API non joignable | Tester `/api/v1/health` puis **Réessayer** |
| `403 Loader requis` dans le navigateur | Comportement normal | Utiliser le loader avec `x-loader-key` |
| `503 Téléchargement loader non configuré` | `LOADER_KEY` absente | Ajouter la variable et redéployer |
| Upload refusé (413) | Fichier > 250 Mo | Compresser ou augmenter la limite |
| Bot hors ligne | Token/intents manquants | Vérifier `DISCORD_TOKEN` et **Server Members Intent** |
| Statut non actualisé | SSE bloqué par un proxy | Vérifier `/api/v1/products/stream` |

---

## 13. Lancement local (rappel)

À la racine du projet :

```powershell
npm install
copy .env.example .env
# éditer .env
npm start
```

Puis ouvrir `http://127.0.0.1:3000/`.

Pour travailler uniquement sur le front, un simple serveur statique suffit, mais **les comptes, l'admin API et l'hébergement de fichiers nécessitent `npm start`**.
