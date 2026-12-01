# MIZAK PALACE — API & prompt d'intégration

Documentation destinée à un développeur ou à une IA qui doit créer un **client de licence**, un **loader** ou un **script d'administration** connecté à MIZAK PALACE.

- Base URL locale : `http://127.0.0.1:3000`
- Base URL Railway : `https://ton-domaine.up.railway.app`
- Toutes les routes sont sous `/api/v1`
- Les réponses sont en JSON, sauf les téléchargements de fichiers (binaire)
- Les erreurs suivent le format `{ "ok": false, "error": "message", "code": "..." }`

> Remplace `BASE_URL` par l'URL réelle de ton déploiement.

---

## 1. Authentifications

| Type | En-tête | Durée | Usage |
| --- | --- | --- | --- |
| Licence client | `Authorization: Bearer <token>` | 12 h | `/api/v1/validate` |
| Compte du site | `Authorization: Bearer <token>` | 7 jours | `/api/v1/account/me` |
| Admin | `Authorization: Bearer <token>` | 12 h | `/api/v1/admin/*` |
| Admin (script) | `x-admin-key: <ADMIN_API_KEY>` | permanent | `/api/v1/admin/*` |
| Loader | `x-loader-key: <LOADER_KEY>` | permanent | `/api/v1/loader/*` |

Le token de licence est renvoyé par `POST /api/v1/login`. Le token admin est renvoyé par `POST /api/v1/admin/login`. Le token client est renvoyé par l'inscription ou la connexion du compte.

**Ne jamais exposer `ADMIN_PASSWORD`, `ADMIN_API_KEY`, `API_SECRET` ou `LOADER_KEY` dans le JavaScript du site public.** La clé loader est destinée au loader desktop, pas au navigateur.

---

## 2. Routes publiques

### `GET /api/v1/health`

Vérifie que le service tourne.

```json
{
  "ok": true,
  "service": "mizak-palace",
  "version": "2.3.0",
  "uptime": 42,
  "products": 15,
  "licenses": 0,
  "activeLicenses": 0,
  "users": 0,
  "files": 0,
  "streamClients": 0
}
```

### `GET /api/v1/products`

Catalogue public utilisé par le site. `Cache-Control: no-store`.

```json
{
  "ok": true,
  "products": [
    {
      "slug": "robrun-lifetime",
      "game": "robrun",
      "status": "undetected",
      "visible": true,
      "prices": { "life": 9.99 },
      "price": 9.99,
      "badge": "Best-seller",
      "badgeTone": "accent",
      "edition": "Édition Lifetime",
      "version": "1.0.0",
      "updatedAt": "2026-12-01T17:52:31.055Z"
    }
  ]
}
```

Statuts site : `undetected`, `updating`, `maintenance`, `offline`.

### `GET /api/v1/products/stream` (SSE)

Flux temps réel des statuts produits.

```text
event: products
data: {"ok":true,"products":[...],"at":"2026-12-01T18:00:00.000Z"}

: ping
```

Le client doit :

- se connecter avec `EventSource` ou une lecture HTTP streamée ;
- écouter l'événement `products` ;
- se reconnecter automatiquement après une coupure ;
- ignorer les commentaires `: ping`.

### `GET /api/v1/stock`

```json
{
  "ok": true,
  "products": [
    { "id": 1, "name": "Mizak RobRun Édition Lifetime", "slug": "robrun-lifetime", "price": 9.99, "status": "Undetected", "version": "1.0.0", "stock": 12 }
  ],
  "total": 12
}
```

### `GET /api/v1/status`

```json
{
  "ok": true,
  "maintenance": false,
  "lockdown": false,
  "products": [
    { "id": 1, "name": "Mizak RobRun Édition Lifetime", "slug": "robrun-lifetime", "status": "Undetected", "version": "1.0.0", "updated_at": "2026-12-01 17:52:31" }
  ],
  "stats": {
    "total": 0,
    "active": 0,
    "expired": 0,
    "banned": 0,
    "unused": 0,
    "salesToday": 0,
    "users": 0,
    "giveawaysActive": 0,
    "ticketsOpen": 0
  }
}
```

---

## 3. Licence client (login / validate / reset)

### `POST /api/v1/login`

Active la licence sur une machine ou vérifie qu'elle est déjà liée à ce HWID.

**Requête**

```json
{
  "key": "MIZAK-PALACE-XXXX-XXXX-XXXX",
  "hwid": "A4F2-9C1B-7E3D-2F80",
  "ip": "203.0.113.42"
}
```

`ip` est facultatif : le serveur utilise `x-forwarded-for` ou l'adresse de la connexion.

**Réponse 200**

```json
{
  "ok": true,
  "token": "eyJ...signature",
  "state": "active",
  "license": {
    "key": "MIZAK-PALACE-XXXX-XXXX-XXXX",
    "product": {
      "id": 1,
      "name": "Mizak RobRun Édition Lifetime",
      "version": "1.0.0",
      "status": "Undetected"
    },
    "activated_at": "2026-12-01T18:00:00.000Z",
    "expires_at": "2027-12-01T18:00:00.000Z",
    "duration_days": 0,
    "hwid": "A4F2-9C1B-7E3D-2F80",
    "ip": "203.0.113.42",
    "discord_id": null,
    "reset_count": 0,
    "frozen_until": null
  }
}
```

`state` peut valoir : `active`, `unused`, `expired`, `banned`, `locked`, `frozen`, `unknown`.

**Erreurs utiles**

| HTTP | `code` | Signification |
| --- | --- | --- |
| 400 | — | `key` ou `hwid` manquant |
| 404 | `not_found` | Clé inconnue |
| 403 | `hwid_mismatch` | Licence liée à une autre machine |
| 403 | `banned` / `locked` / `frozen` | Licence bloquée |
| 410 | `expired` | Licence expirée |
| 503 | — | Maintenance globale |
| 423 | — | Connexions temporairement bloquées |

### `POST /api/v1/validate`

Vérifie un token sans renvoyer de nouveau token.

**Requête**

```json
{ "token": "eyJ...signature" }
```

**Réponse 200**

```json
{
  "ok": true,
  "state": "active",
  "license": { "...": "même structure que ci-dessus" }
}
```

Si la licence n'est plus valide, HTTP `403` avec `{ "ok": false, "state": "expired", ... }`. Un token invalide ou expiré renvoie HTTP `401`.

### `POST /api/v1/reset`

Détache la licence de son HWID/IP. À utiliser avec parcimonie : la route est limitée à 10 appels/minute.

```json
{ "key": "MIZAK-PALACE-XXXX-XXXX-XXXX" }
```

**Réponse 200**

```json
{
  "ok": true,
  "license": {
    "key": "MIZAK-PALACE-XXXX-XXXX-XXXX",
    "product": { "id": 1, "name": "...", "version": "1.0.0", "status": "Undetected" },
    "activated_at": null,
    "expires_at": null,
    "duration_days": 0,
    "hwid": null,
    "ip": null,
    "discord_id": null,
    "reset_count": 1,
    "frozen_until": null
  }
}
```

Après un reset, le client doit refaire `POST /api/v1/login` avec le nouveau HWID.

### Cycle recommandé côté client

1. Lire la clé et calculer le HWID stable de la machine.
2. `POST /api/v1/login`.
3. Stocker le token **en mémoire** (ou dans un coffre chiffré), jamais en clair dans un fichier partagé.
4. Toutes les 5 à 15 minutes : `POST /api/v1/validate`.
5. Si `401` : refaire `POST /api/v1/login`.
6. Si `403` avec `state` : afficher le motif et arrêter le produit.
7. Si `410` : proposer le renouvellement.
8. Si `503` ou `423` : afficher un message de maintenance, réessayer plus tard.
9. Pour changer de PC : `POST /api/v1/reset`, puis login.

---

## 4. Comptes du site (espace client)

Ces routes concernent les comptes créés depuis `inscription.html`. Elles ne remplacent pas les licences.

### `POST /api/v1/account/register`

```json
{
  "name": "Alex Martin",
  "email": "alex@example.com",
  "password": "motdepasse123"
}
```

- `name` : 2 à 40 caractères
- `password` : 6 à 128 caractères
- e-mail unique, insensible à la casse

**Réponse 201**

```json
{
  "ok": true,
  "token": "eyJ...signature",
  "user": {
    "id": 1,
    "name": "Alex Martin",
    "email": "alex@example.com",
    "status": "active",
    "createdAt": "2026-12-01T18:00:00.000Z",
    "lastLoginAt": null,
    "registerIp": "203.0.113.42",
    "lastIp": "203.0.113.42"
  }
}
```

Erreurs : `409` e-mail déjà utilisé, `400` validation.

### `POST /api/v1/account/login`

```json
{ "email": "alex@example.com", "password": "motdepasse123" }
```

Réponse identique à l'inscription (token 7 jours). Un compte suspendu renvoie `403`.

### `GET /api/v1/account/me`

```http
Authorization: Bearer <token>
```

```json
{ "ok": true, "user": { "id": 1, "name": "Alex Martin", "email": "alex@example.com", "status": "active" } }
```

### `POST /api/v1/orders`

Enregistre un achat. Le token client est optionnel : s'il est fourni, la commande est rattachée au compte ; sinon elle est rattachée à l'e-mail.

```http
Authorization: Bearer <token client>   (optionnel)
Content-Type: application/json
```

```json
{
  "firstName": "Alex",
  "lastName": "Martin",
  "email": "alex@example.com",
  "discord": "alex#0001",
  "payment": "card",
  "items": [
    { "slug": "robrun-lifetime", "name": "Mizak RobRun", "edition": "Édition Lifetime", "plan": "Lifetime", "planKey": "life", "qty": 1, "total": 9.99 }
  ],
  "subtotal": 9.99,
  "discount": 0,
  "total": 9.99
}
```

**Réponse 201**

```json
{
  "ok": true,
  "order": {
    "id": "MZK-2026-06A7E7",
    "dbId": 1,
    "number": "MZK-2026-06A7E7",
    "email": "alex@example.com",
    "name": "Alex Martin",
    "items": [ { "slug": "robrun-lifetime", "name": "Mizak RobRun", "qty": 1, "total": 9.99 } ],
    "subtotal": 9.99,
    "discount": 0,
    "total": 9.99,
    "status": "Payée",
    "statusKey": "paid",
    "ip": "203.0.113.42"
  }
}
```

Erreurs : `400` panier vide, montant invalide ou e-mail invalide. Les commandes sont aussi visibles dans **Admin → Commandes** et **Admin → Logs**.

---

## 5. Administration

### `POST /api/v1/admin/login`

```json
{ "email": "admin@mizak.gg", "password": "ton_mot_de_passe" }
```

```json
{ "ok": true, "token": "eyJ...signature", "email": "admin@mizak.gg", "name": "Alex Mizak" }
```

Le token dure 12 h. Les scripts peuvent aussi utiliser `x-admin-key: ADMIN_API_KEY`.

### Produits

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/v1/admin/products` | Tous les produits, y compris masqués |
| `PUT` | `/api/v1/admin/products/:slug` | Mise à jour partielle |
| `PATCH` | `/api/v1/admin/products/:slug/status` | Change uniquement le statut |
| `POST` | `/api/v1/admin/products/reset` | Restaure le catalogue de départ |

`PUT` accepte :

```json
{
  "status": "undetected",
  "visible": true,
  "badge": "Best-seller",
  "badgeTone": "accent",
  "prices": { "life": 9.99 }
}
```

Statuts acceptés : `undetected`, `updating`, `maintenance`, `offline` (ou `down`). Les prix doivent être > 0 et ≤ 100 000.

```json
{ "status": "maintenance" }
```

`PATCH .../status` diffuse immédiatement le changement au site via SSE.

### Licences

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/v1/admin/licenses?status=all&search=&limit=500` | Liste filtrable |
| `POST` | `/api/v1/admin/licenses` | Génère 1 à 20 clés |
| `GET` | `/api/v1/admin/licenses/:key` | Détail d'une clé |
| `PATCH` | `/api/v1/admin/licenses/:key/bind` | Lie IP + HWID |
| `POST` | `/api/v1/admin/licenses/:key/reset` | Efface IP + HWID |
| `PATCH` | `/api/v1/admin/licenses/:key/status` | Active / révoque |
| `DELETE` | `/api/v1/admin/licenses/:key` | Supprime la clé |

Génération :

```json
{
  "productSlug": "robrun-lifetime",
  "plan": "life",
  "quantity": 1,
  "note": "Commande MZK-2026-1234"
}
```

`plan` : `day`, `week`, `month`, `life`. Sinon `duration_days` (0 = à vie).

Réponse :

```json
{
  "ok": true,
  "licenses": [ { "key": "MIZAK-PALACE-XXXX-XXXX-XXXX", "productSlug": "robrun-lifetime", "plan": "life", "status": "active" } ],
  "keys": [ "MIZAK-PALACE-XXXX-XXXX-XXXX" ],
  "product": "Mizak RobRun Édition Lifetime"
}
```

Liaison :

```json
{ "ip": "203.0.113.42", "hwid": "A4F2-9C1B-7E3D-2F80" }
```

Statut :

```json
{ "status": "revoked", "reason": "Chargeback" }
```

`status` : `active` ou `revoked`.

### Utilisateurs du site

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/v1/admin/users?search=&status=all&limit=500` | Comptes inscrits |
| `GET` | `/api/v1/admin/users/:id/lookup` | Profil complet : clés, produits, IP, HWID, tentatives, connexions site |
| `PATCH` | `/api/v1/admin/users/:id/status` | `{ "status": "active" }` ou `{ "status": "banned" }` |
| `DELETE` | `/api/v1/admin/users/:id` | Supprime le compte |

Réponse de liste :

```json
{
  "ok": true,
  "users": [
    {
      "id": 1,
      "name": "Alex Martin",
      "email": "alex@example.com",
      "status": "active",
      "createdAt": "2026-12-01T18:00:00.000Z",
      "lastLoginAt": "2026-12-01T18:05:00.000Z",
      "registerIp": "203.0.113.42",
      "lastIp": "203.0.113.42"
    }
  ],
  "total": 1,
  "stats": { "total": 1, "active": 1, "banned": 0, "today": 1, "week": 1, "onlineToday": 1 }
}
```

### Fichiers loader

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/v1/admin/files` | Liste + statistiques |
| `POST` | `/api/v1/admin/files?name=loader.zip&version=1.0.0&channel=stable` | Upload binaire ; ajouter `kind=bundle&files=12&entry=RobRun.exe` pour un pack |
| `PATCH` | `/api/v1/admin/files/:id` | `{ "active": false }`, nom, version, canal, notes |
| `DELETE` | `/api/v1/admin/files/:id` | Supprime le fichier et son entrée |
| `GET` | `/api/v1/admin/files/:id/download` | Téléchargement admin |

Upload simple :

```http
POST /api/v1/admin/files?name=loader.zip&version=1.0.0&channel=stable&notes=Build%20du%2001%2F12
Authorization: Bearer <token admin>
Content-Type: application/octet-stream

<octets du fichier>
```

Upload d'un pack multi-fichiers :

```http
POST /api/v1/admin/files?name=RobRun.zip&version=1.0.0&channel=stable&kind=bundle&files=12&entry=RobRun.exe
Authorization: Bearer <token admin>
Content-Type: application/octet-stream

<octets du ZIP contenant mizak-bundle.json>
```

Limite : **250 Mo**. Réponse :

```json
{
  "ok": true,
  "file": {
    "id": 12,
    "name": "loader.zip",
    "version": "1.0.0",
    "channel": "stable",
    "size": 1048576,
    "sha256": "9f6c...",
    "notes": "Build du 01/12",
    "kind": "bundle",
    "fileCount": 12,
    "entry": "RobRun.exe",
    "active": true,
    "downloads": 0,
    "lastDownload": null,
    "createdAt": "2026-12-01T18:00:00.000Z",
    "downloadUrl": "/api/v1/loader/files/12/download",
    "adminDownloadUrl": "/api/v1/admin/files/12/download",
    "createdBy": "admin@mizak.gg"
  }
}
```

### Recherche et affectation

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/v1/admin/lookup?q=` | Recherche par e-mail, pseudo, IP, HWID, clé ou commande |
| `POST` | `/api/v1/admin/licenses/:key/assign` | `{ "siteUserId": 1 }` ou `{ "siteUserId": null }` |

`GET /api/v1/admin/lookup?q=203.0.113.42` :

```json
{
  "ok": true,
  "query": "203.0.113.42",
  "users": [
    { "id": 1, "name": "Alex Martin", "email": "alex@example.com", "matches": ["ip"], "licenseCount": 1, "lastSeenAt": "2026-12-01T18:05:00.000Z" }
  ],
  "licenses": [
    { "key": "MIZAK-PALACE-XXXX-XXXX-XXXX", "productSlug": "robrun-lifetime", "status": "active", "ip": "203.0.113.42", "hwid": "A4F2-9C1B-7E3D-2F80", "siteUserId": 1 }
  ],
  "attempts": [
    { "licenseKey": "MIZAK-PALACE-XXXX-XXXX-XXXX", "ip": "203.0.113.42", "hwid": "A4F2-9C1B-7E3D-2F80", "success": true, "ts": "2026-12-01T18:05:00.000Z" }
  ],
  "totals": { "users": 1, "licenses": 1, "attempts": 1 }
}
```

`GET /api/v1/admin/users/:id/lookup` renvoie en plus `products`, `ips`, `hwids`, `siteLogins` et `stats`.

Affectation d'une clé à un compte :

```json
{ "siteUserId": 1 }
```

### Commandes

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/v1/admin/orders?search=&status=all&limit=200` | Commandes + statistiques |
| `PATCH` | `/api/v1/admin/orders/:id/status` | Change le statut |

Statuts acceptés : `paid`, `pending`, `refunded`, `cancelled` (ou les libellés français `Payée`, `En attente`, `Remboursée`, `Annulée`).

```json
{ "status": "refunded" }
```

Réponse : `{ "ok": true, "order": { … } }`. Chaque changement crée une entrée dans les logs admin.

### Logs consolidés

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/v1/admin/logs?category=all&q=&limit=200&offset=0` | Journal fusionné |

Catégories : `purchases`, `keys`, `loader`, `accounts`, `admin`, `security`, `files`, `products`. `q` cherche dans le libellé, l'auteur, la cible, les détails, l'IP et le HWID.

```json
{
  "ok": true,
  "events": [
    {
      "id": "attempt-12",
      "source": "loader",
      "category": "loader",
      "categories": ["loader", "security"],
      "action": "loader.failed",
      "label": "Connexion loader refusée",
      "actor": "MIZAK-PALACE-XXXX-XXXX-XXXX",
      "target": "Mizak RobRun Édition Lifetime",
      "details": "Échec de validation de la clé ou du HWID",
      "severity": "warning",
      "ip": "203.0.113.42",
      "hwid": "A4F2-9C1B-7E3D-2F80",
      "ts": "2026-12-01T18:05:00.000Z"
    }
  ],
  "total": 1,
  "stats": { "total": 1, "purchases": 0, "keys": 0, "loader": 1, "accounts": 0, "admin": 0, "security": 1, "files": 0, "products": 0 },
  "category": "all",
  "query": ""
}
```

### Activité et statistiques

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/v1/admin/activity?limit=40` | Journal d'activité |
| `GET` | `/api/v1/admin/stats` | Statistiques globales + produits |

---

## 6. Loader privé

Le loader ne passe pas par l'admin. Il utilise uniquement `LOADER_KEY`.

### `GET /api/v1/loader/manifest`

```http
x-loader-key: TA_LOADER_KEY
```

```json
{
  "ok": true,
  "files": [
    {
      "id": 12,
      "name": "loader.zip",
      "version": "1.0.0",
      "channel": "stable",
      "size": 1048576,
      "sha256": "9f6c...",
      "notes": "Build du 01/12",
      "kind": "bundle",
      "fileCount": 12,
      "entry": "RobRun.exe",
      "active": true,
      "downloads": 3,
      "lastDownload": "2026-12-01T18:10:00.000Z",
      "createdAt": "2026-12-01T18:00:00.000Z",
      "downloadUrl": "/api/v1/loader/files/12/download"
    }
  ],
  "at": "2026-12-01T18:00:00.000Z"
}
```

Seuls les fichiers `active: true` apparaissent. `kind: "file"` désigne un fichier seul ; `kind: "bundle"` désigne une archive ZIP multi-fichiers.

### Packs multi-fichiers (`kind: "bundle"`)

Le ZIP contient à sa racine `mizak-bundle.json` :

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
    { "path": "RobRun.exe", "size": 1048576, "crc32": "9f6c1a2b" },
    { "path": "data/config.ini", "size": 512, "crc32": "0a1b2c3d" }
  ],
  "createdAt": "2026-12-01T18:00:00.000Z"
}
```

Procédure loader recommandée :

1. Vérifier le `sha256` du ZIP téléchargé avec celui du manifeste.
2. Lire `mizak-bundle.json` sans l'extraire.
3. Refuser tout chemin absolu, `..` ou entrée hors de `install.root`.
4. Extraire chaque fichier dans `install.root` (`.` = dossier d'installation du loader).
5. Vérifier `size` et `crc32` de chaque fichier extrait.
6. Si `install.launch` vaut `entry` et que `entry` est non vide, lancer ce fichier depuis le dossier d'installation.

Sans `entry`, le loader extrait simplement les fichiers. Le nombre de fichiers est aussi exposé par `fileCount` dans le manifeste API.

### `GET /api/v1/loader/files/:id/download`

```http
x-loader-key: TA_LOADER_KEY
```

Réponse : binaire avec `Content-Disposition: attachment` et `X-File-Sha256`.

Erreurs :

| HTTP | Cause |
| --- | --- |
| `403` | `x-loader-key` absente ou incorrecte — un navigateur reçoit ce code |
| `404` | Fichier introuvable, supprimé ou désactivé |
| `503` | `LOADER_KEY` non configurée côté serveur |

### Mise à jour du loader

1. Le loader lit sa version locale.
2. Il appelle le manifeste avec `x-loader-key`.
3. Il compare `version` et `sha256`.
4. Si différent, il télécharge le binaire, vérifie le SHA-256, puis remplace l'ancien fichier.
5. Il ne doit **jamais** accepter un fichier dont le SHA-256 ne correspond pas au manifeste.

---

## 7. Exemples d'intégration

### JavaScript / Node.js — login licence

```js
const BASE_URL = "https://ton-domaine.up.railway.app";

async function loginLicense(key, hwid) {
  const response = await fetch(`${BASE_URL}/api/v1/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, hwid }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || `Erreur ${response.status}`);
  }
  return data; // { token, state, license }
}

async function validateLicense(token) {
  const response = await fetch(`${BASE_URL}/api/v1/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  const data = await response.json();
  return { ok: response.ok && data.ok, data };
}
```

### JavaScript — manifeste loader

```js
async function fetchLoaderManifest(loaderKey) {
  const response = await fetch(`${BASE_URL}/api/v1/loader/manifest`, {
    headers: { "x-loader-key": loaderKey },
  });
  if (!response.ok) throw new Error(`Manifeste refusé (${response.status})`);
  return response.json();
}

async function downloadLoaderFile(loaderKey, file) {
  const response = await fetch(`${BASE_URL}${file.downloadUrl}`, {
    headers: { "x-loader-key": loaderKey },
  });
  if (!response.ok) throw new Error(`Téléchargement refusé (${response.status})`);
  return response.arrayBuffer();
}
```

### Python — login + validation

```python
import requests

BASE_URL = "https://ton-domaine.up.railway.app"

def login_license(key: str, hwid: str) -> dict:
    response = requests.post(
        f"{BASE_URL}/api/v1/login",
        json={"key": key, "hwid": hwid},
        timeout=15,
    )
    data = response.json()
    if not response.ok:
        raise RuntimeError(data.get("error", f"HTTP {response.status_code}"))
    return data

def validate_license(token: str) -> dict:
    response = requests.post(
        f"{BASE_URL}/api/v1/validate",
        json={"token": token},
        timeout=15,
    )
    return response.json()
```

### C# — login licence

```csharp
using System.Net.Http.Json;

var client = new HttpClient { BaseAddress = new Uri("https://ton-domaine.up.railway.app") };

var response = await client.PostAsJsonAsync("/api/v1/login", new
{
    key = "MIZAK-PALACE-XXXX-XXXX-XXXX",
    hwid = "A4F2-9C1B-7E3D-2F80"
});

var data = await response.Content.ReadFromJsonAsync<Dictionary<string, object>>();
if (!response.IsSuccessStatusCode)
    throw new Exception(data?["error"]?.ToString() ?? $"HTTP {(int)response.StatusCode}");
```

---

## 8. Prompt prêt à copier pour une IA

Copie le bloc ci-dessous dans ChatGPT, Claude, Cursor ou tout autre assistant, en remplaçant `BASE_URL` et le langage si besoin.

````text
Tu es développeur senior en intégration d'API et sécurité logicielle.

Objectif : écrire un client desktop (ou un loader) complet et robuste pour l'API MIZAK PALACE.

BASE_URL = https://ton-domaine.up.railway.app

CONTEXTE
MIZAK PALACE est une boutique de licences gaming. L'API permet :
- d'activer une licence sur une machine (clé + HWID) ;
- de valider régulièrement le token de licence ;
- de réinitialiser la liaison HWID/IP ;
- de lire le catalogue et les statuts produits ;
- d'enregistrer un achat côté site ;
- de rechercher un utilisateur/clé et de consulter le journal admin ;
- de télécharger des fichiers privés réservés au loader.

RÈGLES GÉNÉRALES
- Toujours utiliser HTTPS en production.
- Envoyer et recevoir du JSON, sauf pour les fichiers binaires.
- Les erreurs ont la forme { "ok": false, "error": "...", "code": "..." }.
- Ne jamais mettre ADMIN_PASSWORD, ADMIN_API_KEY, API_SECRET ou LOADER_KEY dans le site web public.
- La LOADER_KEY est embarquée dans le loader desktop : ne pas la journaliser, ne pas l'afficher.
- Stocker le token de licence en mémoire ou dans un stockage chiffré. Ne pas l'écrire en clair dans les logs.
- Gérer les timeouts, les erreurs réseau et les réponses non JSON.
- Ne jamais faire confiance au client pour décider si une licence est valide : la décision vient toujours du serveur.

ENDPOINTS À INTÉGRER

1) POST /api/v1/login
Body : { "key": "MIZAK-PALACE-XXXX-XXXX-XXXX", "hwid": "A4F2-9C1B-7E3D-2F80", "ip": "203.0.113.42" }
- ip est facultatif.
- Succès 200 : { ok, token, state, license }
- state : active, unused, expired, banned, locked, frozen, unknown
- Erreurs : 400 champs manquants, 404 clé inconnue, 403 HWID différent ou licence bloquée, 410 expirée, 503 maintenance, 423 lockdown.
- Le token de licence dure 12 h.

2) POST /api/v1/validate
Body : { "token": "..." }
- Succès 200 : { ok: true, state, license }
- 401 : token invalide ou expiré → refaire un login.
- 403 : licence plus valide → afficher state et arrêter le produit.

3) POST /api/v1/reset
Body : { "key": "..." }
- Détache la licence du HWID et de l'IP.
- Succès 200 : { ok: true, license }
- 403 : reset refusé (code et message à afficher).
- 423 : reset temporairement bloqué.
- Après reset, refaire un login avec le nouveau HWID.

4) GET /api/v1/products
- Retourne { ok, products: [{ slug, game, status, visible, prices, price, badge, badgeTone, edition, version, updatedAt }] }.
- status : undetected, updating, maintenance, offline.
- prices est un objet { day, week, month, life } avec les formules disponibles.

5) GET /api/v1/products/stream (SSE)
- Événement "products" avec { ok, products, at }.
- Se reconnecter automatiquement.
- Ignorer les lignes ": ping".

6) GET /api/v1/stock
- Retourne { ok, products: [{ id, name, slug, price, status, version, stock }], total }.

7) GET /api/v1/status
- Retourne { ok, maintenance, lockdown, products, stats }.
- Si maintenance ou lockdown est true, afficher un message et ne pas lancer le produit.

8) Comptes du site (facultatif)
- POST /api/v1/account/register { name, email, password } → 201 { ok, token, user }
- POST /api/v1/account/login { email, password } → 200 { ok, token, user }
- GET /api/v1/account/me avec Authorization: Bearer <token> → { ok, user }
- Le token compte dure 7 jours.
- Un compte suspendu renvoie 403.

9) POST /api/v1/orders (facultatif)
- Body : { firstName, lastName, email, discord, payment, items, subtotal, discount, total }
- payment : card, paypal, crypto ou sepa.
- Authorization: Bearer <token compte> est facultatif ; sinon la commande est rattachée à l'e-mail.
- Succès 201 : { ok, order: { id, dbId, number, email, items, total, status, statusKey, ip } }.
- Erreurs : 400 panier vide, montant invalide ou e-mail invalide.

10) Administration (scripts uniquement, jamais dans le client public)
- POST /api/v1/admin/login { email, password } → { ok, token, email, name } (12 h) ; ou x-admin-key: <ADMIN_API_KEY>.
- GET /api/v1/admin/lookup?q=<email|pseudo|ip|hwid|clé|commande> → { ok, users, licenses, attempts, totals }.
- GET /api/v1/admin/users/:id/lookup → profil complet (clés, produits, IP, HWID, tentatives, connexions site).
- POST /api/v1/admin/licenses/:key/assign { siteUserId } → rattache/détache une clé d'un compte.
- GET /api/v1/admin/orders?search=&status=all → { ok, orders, total, stats }.
- PATCH /api/v1/admin/orders/:id/status { status } → paid, pending, refunded ou cancelled.
- GET /api/v1/admin/logs?category=all&q=&limit=200&offset=0 → journal fusionné (achats, clés, loader, comptes, admin, sécurité, fichiers, produits).
- GET /api/v1/admin/files et POST /api/v1/admin/files pour gérer les loaders.

11) Loader privé
- GET /api/v1/loader/manifest avec l'en-tête x-loader-key: <LOADER_KEY>
  → { ok, files: [{ id, name, version, channel, size, sha256, notes, kind, fileCount, entry, active, downloads, lastDownload, createdAt, downloadUrl }], at }
- GET /api/v1/loader/files/:id/download avec le même en-tête → binaire + X-File-Sha256.
- 403 si la clé est absente/incorrecte (un navigateur reçoit 403).
- 503 si LOADER_KEY n'est pas configurée.
- Ne télécharger que les fichiers active: true.
- Vérifier le SHA-256 après téléchargement avant de remplacer le fichier local.

COMPORTEMENT ATTENDU DU CLIENT
- Au démarrage : lire la clé, calculer un HWID stable, appeler /login.
- Afficher le produit, la version, la date d'expiration et l'état.
- Toutes les 5 à 15 minutes : appeler /validate.
- Si 401 : relancer /login une fois, puis afficher une erreur si échec.
- Si 403/410 : afficher le motif, proposer le renouvellement ou le reset.
- Si 503/423 : message de maintenance, retry avec backoff exponentiel (max 5 minutes).
- Fournir un bouton "Réinitialiser ma machine" qui appelle /reset avec confirmation.
- Pour le loader : comparer version + SHA-256, télécharger, vérifier, remplacer, relancer.
- Journaliser les erreurs sans jamais écrire la clé de licence complète ni la LOADER_KEY.
- Afficher des messages en français, clairs et non techniques.

SÉCURITÉ
- Ne pas désactiver la vérification TLS.
- Ne pas accepter de certificat auto-signé en production.
- Ne pas stocker les secrets dans le dépôt Git.
- Ne pas exposer les routes admin dans le client public.
- Limiter les resets et prévenir l'utilisateur des conséquences.
- Valider les entrées (clé non vide, HWID 8-40 caractères alphanumériques/tirets, IP IPv4 si fournie).

LIVRABLE
Écris le code complet, prêt à compiler, avec :
- une classe/service API ;
- la gestion des erreurs HTTP ;
- le cycle login/validate/reset ;
- la vérification du manifeste loader et du SHA-256 ;
- des commentaires en français ;
- un exemple d'utilisation au démarrage.
````

---

## 9. Notes de sécurité

- `LOADER_KEY` et `ADMIN_API_KEY` sont des secrets **serveur**. Un loader desktop peut être analysé : pour une protection forte, ajoute une signature, une obfuscation et une vérification d'intégrité côté loader.
- Les tokens sont signés en HMAC avec `API_SECRET`. Changer `API_SECRET` invalide tous les tokens en circulation.
- Les routes admin acceptent un token de 12 h ou `x-admin-key`. Utilise un mot de passe admin long et unique.
- Les téléchargements loader ne doivent jamais être servis par le dossier statique : ils passent uniquement par `/api/v1/loader/*` avec la clé.
- Le site public ne doit contenir aucun secret. `assets/js/*` est visible par tous.
- En cas de fuite de `LOADER_KEY`, change la variable Railway et redéploie : les anciens loaders seront refusés.
