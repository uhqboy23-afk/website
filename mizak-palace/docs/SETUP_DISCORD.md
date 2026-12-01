# MIZAK PALACE — Configuration Discord

Guide de mise en place du serveur, des rôles, des salons et des réglages initiaux.

---

## 1. Créer l'application Discord

1. Ouvre <https://discord.com/developers/applications>.
2. **New Application** → nomme-la `MIZAK PALACE`.
3. Onglet **Bot** → **Reset Token** → copie le token dans `DISCORD_TOKEN`.
4. Onglet **General Information** → copie l'**Application ID** dans `CLIENT_ID`.
5. Onglet **Bot** → **Privileged Gateway Intents** :
   - ✅ **Server Members Intent** (obligatoire : rôles, arrivées, anti-raid)
   - ✅ **Message Content Intent** (obligatoire pour les préfixes `a!` et `m!`)
   - ❌ Presence Intent (inutile)

> Si **Message Content Intent** reste désactivé, le bot bascule automatiquement en mode slash commands uniquement : `a!` et `m!` ne répondent pas, mais `/help`, `/key`, etc. continuent de fonctionner.

> Ne partage jamais le token. S'il fuite, régénère-le immédiatement.

---

## 2. Inviter le bot

Onglet **OAuth2 → URL Generator** :

- **Scopes** : `bot`, `applications.commands`
- **Bot Permissions** :
  - View Channels
  - Send Messages
  - Embed Links
  - Attach Files
  - Read Message History
  - Add Reactions
  - Manage Messages (nettoyage des messages de giveaway)
  - Manage Roles (rôle client)
  - Manage Channels (création/fermeture des tickets)
  - Mention Everyone (annonces, si tu l'utilises)
  - Use External Emojis (facultatif)

Invite le bot sur le serveur, puis **place son rôle au-dessus** des rôles Client/Support/Reseller/Admin dans la hiérarchie.

---

## 3. Structure de serveur recommandée

```text
MIZAK PALACE
├── 📢 INFORMATIONS
│   ├── #annonces
│   ├── #reglement
│   └── #statut-produits
├── 🛒 BOUTIQUE
│   ├── #produits
│   ├── #stock
│   └── #avis
├── 🎁 COMMUNAUTÉ
│   ├── #giveaways
│   └── #général
├── 🎫 SUPPORT
│   └── #ouvrir-un-ticket
├── 🔒 STAFF
│   ├── #logs
│   ├── #logs-tickets
│   ├── #alertes-stock
│   └── #alertes-sécurité
└── 📁 TICKETS (catégorie)
```

### Rôles

| Rôle | Couleur suggérée | Usage |
| --- | --- | --- |
| `Owner` | violet foncé | OWNER |
| `Admin` | violet | ADMIN |
| `Reseller` | bleu | RESELLER |
| `Support` | vert | SUPPORT |
| `Client` | gris | CLIENT (attribué par `/verify`) |
| `Membre` | — | rôle de base éventuel |
| `Giveaway Ping` | — | mention des giveaways (facultatif) |

---

## 4. Remplir `.env`

```env
DISCORD_TOKEN=...
CLIENT_ID=...
GUILD_ID=...
OWNER_IDS=ton_id_discord
API_SECRET=une_longue_chaine_aleatoire
ADMIN_API_KEY=une_autre_chaine_aleatoire
PORT=3000
TZ=Europe/Paris
```

Pour obtenir ton ID Discord : active le **Mode développeur** (Paramètres → Avancés), puis clic droit sur ton profil → **Copier l'identifiant**.

---

## 5. Démarrer

```bash
npm install
npm run deploy
npm start
```

Vérifie la console :

```text
[COMMANDES] 16 commandes enregistrées sur le serveur ...
  MIZAK PALACE connecté : MIZAK PALACE#0000
  Serveurs : 1
  Commandes : 16
[SCHEDULER] Tâches de fond démarrées.
```

Si les commandes n'apparaissent pas : attends 1 à 2 minutes, recharge Discord (`Ctrl+R`), vérifie `GUILD_ID` et les scopes `applications.commands`.

---

## 6. Configuration initiale (dans l'ordre)

Toutes ces commandes sont à exécuter par un OWNER (toi).

### 6.1 Journalisation

```text
/config log-channel salon:#logs
```

### 6.2 Rôles

```text
/config owner-role role:@Owner
/config admin-role role:@Admin
/config support-role role:@Support
/config reseller-role role:@Reseller
/config client-role role:@Client
```

### 6.3 Vérification

```text
/config view
```

Contrôle que chaque salon/rôle affiché correspond à ton serveur.

### 6.4 Statut des produits

```text
/config status-channel salon:#statut-produits
```

Le bot publie un embed et le met à jour toutes les 5 minutes.

### 6.5 Tickets

```text
/config ticket-category categorie:TICKETS
/config ticket-log salon:#logs-tickets
/config ticket-max maximum:2
/ticket setup salon:#ouvrir-un-ticket
```

Le panneau permet d'ouvrir un ticket par catégorie. Les transcripts sont envoyés dans `#logs-tickets`.

### 6.6 Bienvenue et autorole

```text
/config welcome salon:#général role:@Membre message:Bienvenue {user} sur **{server}** ! Tu es le membre #{memberCount}.
```

Variables disponibles : `{user}`, `{server}`, `{memberCount}`.

### 6.7 Avis

```text
/config vouch salon:#avis
```

### 6.8 Sécurité

```text
/config antiraid action:Alerte seulement seuil:8
/config lockdown etat:Off
/config reminder jours:3
/config reset-limits cooldown_heures:24 maximum:3
/config warn-autobl nombre:3
```

- `antiraid` : au-delà du seuil d'arrivées en 30 s, alerte ou lockdown automatique.
- `lockdown` : bloque `/redeem` et `/reset` en cas de fuite.
- `reminder` : DM de rappel avant expiration.
- `reset-limits` : cooldown et quota de resets client.
- `warn-autobl` : nombre de warns avant blacklist automatique.

### 6.9 Stock

```text
/stock low-alert seuil:5 salon:#alertes-stock role:@Admin
/stock restock-notify role:@Giveaway Ping salon:#annonces seuil:5
```

### 6.10 Giveaways

```text
/config giveaway-claim heures:24
```

Exemple de giveaway :

```text
/giveaway create prix:Produit produit:cs2-pro duree:24h gagnants:1 salon:#giveaways
```

Exemple de drop :

```text
/giveaway drop prix:Produit produit:cs2-lite salon:#giveaways
```

Les clés sont envoyées en DM aux gagnants. Le bouton de réclamation sert à confirmer la réception.

### 6.11 Panneau client

```text
/utility panel salon:#produits
```

Ajoute un panneau avec les boutons `/redeem`, `/mykey`, `/reset`, `/mystatus`, `/verify`, `/support`.

---

## 7. Créer le catalogue

### Produit

```text
/product add nom:CS2 Pro slug:cs2-pro jeu:Counter-Strike 2 prix:9.99 duree:30
```

*(adapte les options à ton builder ; `/product add` demande au minimum le nom et le prix)*

### Stock

```text
/stock add produit:cs2-pro quantite:50 duree:30
/stock view
```

### Clé manuelle

```text
/key gen produit:cs2-pro quantite:5 duree:30
```

La réponse est éphémère et contient un fichier `.txt` si plusieurs clés.

---

## 8. Revendeurs

```text
/reseller add utilisateur:@Revendeur
/reseller credits-add utilisateur:@Revendeur montant:50
/reseller balance
```

Un revendeur génère ses clés avec `/reseller gen`. Le coût par durée est configurable dans `settings` (`reseller_cost_7`, `reseller_cost_30`, `reseller_cost_90`, `reseller_cost_0`).

---

## 9. Vérification du bon fonctionnement

| Test | Résultat attendu |
| --- | --- |
| `/utility ping` | Embed avec latence et uptime |
| `/utility help` | Menu d'aide par catégorie |
| `/verify` | Rôle Client attribué si une clé active existe |
| `/mykey` | Liste éphémère des clés |
| `/redeem` | Activation + liaison Discord |
| `/ticket setup` | Panneau avec boutons de catégories |
| `/giveaway create` | Message avec bouton de participation |
| `/config view` | Toute la configuration |

Checklist complète : [`TESTS.md`](TESTS.md).

---

## 10. Dépannage

| Problème | Cause probable | Solution |
| --- | --- | --- |
| Commandes absentes | `GUILD_ID` faux ou deploy non exécuté | `npm run deploy`, vérifier l'ID |
| `Missing Access` | Bot sans permission | Réinviter avec les permissions listées |
| Rôle client non attribué | Rôle du bot trop bas | Monter le rôle du bot au-dessus de `Client` |
| Tickets non créés | Catégorie invalide / permissions | Vérifier `/config ticket-category` et Manage Channels |
| DM non reçus | MP fermés | Le bot journalise l'échec ; la clé reste récupérable |
| `better-sqlite3` erreur native | Node incompatible | `npm rebuild better-sqlite3` |
| API 401 | `ADMIN_API_KEY` absente | Ajouter l'en-tête `x-admin-key` |
| Base verrouillée | Deux instances du bot | Arrêter l'ancienne instance |

---

## 11. Mise à jour

```bash
git pull            # si versionné
npm install
npm run deploy
npm start
```

Les migrations de base sont appliquées automatiquement au démarrage. Sauvegarde avant mise à jour :

```text
/config backup
```
