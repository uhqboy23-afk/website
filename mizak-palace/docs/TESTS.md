# MIZAK PALACE — Tests

Deux niveaux : tests automatiques (sans Discord) et checklist manuelle sur un serveur de test.

---

## 1. Tests automatiques

### 1.1 Validation des commandes

```bash
npm run check
```

Attendu :

```text
[CHECK] ✅ OK — 16 commandes racine, 136 au total, handlers complets.
```

Le script vérifie :

- présence de `data` et `execute` ;
- noms uniques (racines et sous-commandes) ;
- descriptions valides (1–100 caractères) ;
- handler présent pour chaque sous-commande ;
- autocomplete déclaré quand une option l'utilise.

### 1.2 Smoke test complet

```bash
node tools/smoke.js
```

Attendu :

```text
[SMOKE] ✅ Tous les tests sont passés.
```

Le test utilise un dossier temporaire (`DATA_DIR`) et couvre :

| Domaine | Vérifications |
| --- | --- |
| Clés | génération, activation, contrôle HWID, reset client |
| Licences | gel/dégel, bannissement, verrouillage, expiration |
| Blacklists | utilisateurs, clés, motifs |
| Modération | warnings, bannissement bot, blacklist auto |
| Revendeurs | crédits, génération, débit |
| Tickets | ouverture, claim, fermeture, transcript |
| Stock | import, déduplication, clés blacklistées ignorées |
| Giveaways | fin, tirage, claim, reroll, stock en attente, drop |
| Backup | sauvegarde, restauration, `sqlite_sequence` |
| API | login, validate, stock, maintenance |

### 1.3 Syntaxe

```powershell
Get-ChildItem -Recurse -Filter *.js |
  Where-Object { $_.FullName -notmatch 'node_modules' } |
  ForEach-Object { node --check $_.FullName }
```

Aucune sortie = aucune erreur de syntaxe.

### 1.4 Régénération de la documentation

```bash
node tools/docs.js
node tools/dump-schema.js
```

Attendu :

```text
[DOCS] docs/COMMANDS.md généré (136 commandes, 16 racines).
[SCHEMA] sql/schema.sql généré (30 objets).
```

### 1.5 Tests API manuels (PowerShell)

Démarre le bot (`npm start`), puis :

```powershell
# Login
$login = Invoke-RestMethod -Uri http://localhost:3000/api/v1/login `
  -Method Post -ContentType 'application/json' `
  -Body (@{ key = 'MIZAK-PALACE-XXXX-XXXX-XXXX'; hwid = 'TEST-HWID-001' } | ConvertTo-Json)

$login

# Validation du token
Invoke-RestMethod -Uri http://localhost:3000/api/v1/validate `
  -Method Post -ContentType 'application/json' `
  -Body (@{ token = $login.token } | ConvertTo-Json)

# Stock public
Invoke-RestMethod -Uri http://localhost:3000/api/v1/stock

# Statut
Invoke-RestMethod -Uri http://localhost:3000/api/v1/status

# Route admin
Invoke-RestMethod -Uri http://localhost:3000/api/v1/admin/stats `
  -Headers @{ 'x-admin-key' = $env:ADMIN_API_KEY }
```

Attendu :

- `login` → `200` avec `token` ;
- `validate` → `200` avec `license.state = active` ;
- `stock` → `200` avec la liste des produits ;
- `status` → `200` avec `maintenance` ;
- `admin/stats` → `200` avec les compteurs ;
- mauvais `x-admin-key` → `401`.

Cas d'erreur à tester :

| Requête | Attendu |
| --- | --- |
| Login clé inexistante | `401` |
| Login clé expirée | `403` |
| Login HWID différent | `403` |
| Login clé gelée | `403` |
| Login clé bannie | `403` |
| Login pendant maintenance | `503` |
| Trop de requêtes | `429` |

---

## 2. Checklist manuelle Discord

Utilise un **serveur de test** et un **compte secondaire** pour les tests client.

### 2.1 Démarrage

- [ ] `npm start` affiche le nom du bot, le nombre de serveurs et de commandes.
- [ ] `[SCHEDULER] Tâches de fond démarrées.` apparaît.
- [ ] Les 16 commandes racine sont visibles.
- [ ] `/utility ping` répond.
- [ ] Aucune erreur dans la console après 5 minutes.

### 2.2 Permissions

Tester avec un compte de chaque niveau :

- [ ] CLIENT : `/key gen` → refus ADMIN ; `/mykey` → OK.
- [ ] SUPPORT : `/user info` → OK ; `/user ban` → refus ADMIN.
- [ ] RESELLER : `/reseller balance` → OK ; `/reseller add` → refus OWNER.
- [ ] ADMIN : `/key gen` → OK ; `/config view` → refus OWNER.
- [ ] OWNER : `/config view` → OK.
- [ ] Un ADMIN avec aussi le rôle RESELLER conserve le niveau ADMIN.
- [ ] Un utilisateur banni du bot est refusé partout.
- [ ] Le 9e clic de commande en 10 s déclenche l'anti-spam.

### 2.3 Cycle de vie d'une clé

- [ ] `/key gen produit:... quantite:3 duree:30j` → réponse éphémère + fichier.
- [ ] `/key info cle:...` → détails complets, éphémère.
- [ ] `/key extend`, `/key reduce` → expiration mise à jour.
- [ ] `/key freeze` puis `/key unfreeze` → expiration décalée du gel.
- [ ] `/key lock` puis `/key unlock` → activation bloquée puis rétablie.
- [ ] `/key ban` puis `/key unban` → activation refusée puis rétablie.
- [ ] `/key reset-hwid` et `/key reset-ip` → champs vidés.
- [ ] `/key transfer` → nouveau propriétaire.
- [ ] `/key change-product` → produit modifié.
- [ ] `/key export` → fichier `.txt` éphémère.
- [ ] `/key delete` → confirmation puis suppression.
- [ ] `/key purge-expired` → confirmation puis purge.

### 2.4 Stock et produits

- [ ] `/product add` → produit créé.
- [ ] `/product edit`, `/product price`, `/product version`, `/product status` → champs modifiés.
- [ ] `/product visibility` → produit masqué/affiché.
- [ ] `/product remove` → confirmation puis suppression.
- [ ] `/stock add quantite:10` → stock augmenté.
- [ ] `/stock add cles:...` → import sans doublon.
- [ ] `/stock view` → quantités correctes.
- [ ] `/stock remove` → stock diminué.
- [ ] `/stock clear` → confirmation puis stock vidé.
- [ ] `/stock low-alert` → alerte envoyée sous le seuil.
- [ ] `/stock restock-notify` → notification envoyée au restock.
- [ ] `/stock export` → fichier `.txt` éphémère.

### 2.5 Commandes client

- [ ] `/redeem` avec une clé valide → licence liée au compte.
- [ ] `/mykey` → liste des clés, aucune clé d'un autre utilisateur.
- [ ] `/reset` → HWID/IP réinitialisés, cooldown appliqué.
- [ ] Deuxième `/reset` immédiat → refus cooldown.
- [ ] `/mystatus` → statut des produits possédés.
- [ ] `/verify` → rôle client attribué.
- [ ] `/support` → ticket créé.

### 2.6 Tickets

- [ ] `/ticket setup` → panneau avec boutons de catégories.
- [ ] Ouverture → salon privé créé, client + support présents.
- [ ] `/ticket claim` → ticket attribué au membre du staff.
- [ ] `/ticket add` / `/ticket remove` → permissions mises à jour.
- [ ] `/ticket transcript` → fichier HTML envoyé dans le salon de logs.
- [ ] `/ticket close` → confirmation, salon fermé, transcript envoyé.
- [ ] Limite `/config ticket-max` respectée.

### 2.7 Giveaways

- [ ] `/giveaway create prix:Produit ... duree:2m` → message + bouton.
- [ ] Participation → entrée enregistrée, bouton mis à jour.
- [ ] Exigence de rôle → utilisateur sans rôle refusé.
- [ ] Multiplicateur → nombre d'entrées correct.
- [ ] Fin automatique → gagnant annoncé, clé en DM.
- [ ] `/giveaway claim` → réception confirmée.
- [ ] `/giveaway reroll` → nouveau gagnant, ancien retiré.
- [ ] `/giveaway pause` / `resume` → timer figé puis repris.
- [ ] `/giveaway end` → fin immédiate.
- [ ] `/giveaway cancel` → confirmation puis annulation.
- [ ] `/giveaway drop` → premier clic gagne, pas de bouton claim.
- [ ] Stock vide + reroll → statut `pending_stock`, reprise après restock.
- [ ] `/giveaway bl-add` → utilisateur exclu.
- [ ] `/giveaway entries` / `winners` / `list` → pagination correcte.
- [ ] `/giveaway schedule` → création à l'heure prévue.

### 2.8 Modération et blacklists

- [ ] `/user warn` → warning enregistré.
- [ ] `/user warns` → liste paginée.
- [ ] `/user clearwarns` → confirmation puis suppression.
- [ ] `/user ban` → utilisateur banni + clés blacklistées.
- [ ] `/user unban` → utilisateur débanni.
- [ ] `/user link` / `/user unlink` → licence liée/déliée.
- [ ] `/user whois` par clé, HWID, IP et ID Discord.
- [ ] `/bl user-add` → `/redeem` refusé pour cet utilisateur.
- [ ] `/bl key-add` avec motif `MIZAK-PALACE-ABC*` → clés correspondantes refusées.
- [ ] `/bl hwid-add` / `ip-add` → activation refusée.
- [ ] `/bl list` → pagination.
- [ ] `/bl import` → import en lot.
- [ ] `/bl clear` → confirmation puis vidage.
- [ ] 3 warns (selon `/config warn-autobl`) → blacklist automatique.

### 2.9 Revendeurs

- [ ] `/reseller add` → revendeur créé.
- [ ] `/reseller credits-add` → solde augmenté.
- [ ] `/reseller balance` → solde correct.
- [ ] `/reseller gen` → clés générées, crédits débités.
- [ ] Crédits insuffisants → refus.
- [ ] `/reseller stats` → historique et totaux.
- [ ] `/reseller list` → liste OWNER.
- [ ] `/reseller remove` → confirmation puis retrait.

### 2.10 Configuration et sauvegardes

- [ ] `/config view` → tous les réglages.
- [ ] `/config log-channel` → logs reçus dans le salon.
- [ ] `/config maintenance on` → `/redeem` et API refusés.
- [ ] `/config maintenance off` → retour à la normale.
- [ ] `/config lockdown on` → `/redeem` et `/reset` bloqués.
- [ ] `/config reminder` → DM de rappel avant expiration.
- [ ] `/config welcome` → message + autorole à l'arrivée.
- [ ] `/config vouch` → `/utility vouch` publié dans le salon.
- [ ] `/config antiraid` → alerte au dépassement du seuil.
- [ ] `/config backup` → fichier `.db` éphémère.
- [ ] `/config restore` → confirmation puis restauration.
- [ ] `/config status-channel` → embed de statut mis à jour.

### 2.11 Automatisations

- [ ] Synchronisation des rôles après ajout d'une clé active.
- [ ] Rappel d'expiration envoyé en DM.
- [ ] Embed de statut rafraîchi.
- [ ] Alerte de stock bas.
- [ ] Notification de restock.
- [ ] Alerte sécurité (échecs de connexion, multi-IP).
- [ ] Nettoyage nocturne à 4 h (vérifier `system.cleanup` dans les logs).
- [ ] Anti-raid : simuler plusieurs arrivées rapides.

### 2.12 Robustesse

- [ ] Cooldown par commande respecté.
- [ ] Anti-spam global respecté.
- [ ] Confirmation expirée → aucune action.
- [ ] Clic sur un bouton de giveaway terminé → message clair.
- [ ] Commande sans permission → réponse éphémère.
- [ ] Erreur interne → message générique + log `bot.error`.
- [ ] Redémarrage → giveaways actifs repris, statut republié.
- [ ] Deux instances simultanées → éviter (verrou SQLite).

---

## 3. Vérification des logs

Dans le salon de logs, contrôler la présence des événements :

```text
key.gen            key.delete         key.ban
key.freeze         key.unfreeze       key.transfer
stock.add          stock.remove       stock.clear
product.add        product.remove     product.status
giveaway.create    giveaway.end       giveaway.reroll
ticket.open        ticket.close       ticket.claim
user.warn          user.ban           user.unban
reseller.add       reseller.gen       reseller.credits
config.lockdown    config.restore     config.owner_role
security.antiraid  security.scan      system.cleanup
bot.error
```

Chaque entrée doit contenir : auteur, cible, détails, sévérité, horodatage.

---

## 4. Critères d'acceptation

- [ ] `npm run check` passe sans erreur.
- [ ] `node tools/smoke.js` passe intégralement.
- [ ] Aucune clé visible dans un salon public.
- [ ] Toutes les réponses sensibles sont éphémères.
- [ ] Les 5 niveaux de permission sont respectés.
- [ ] Les actions destructrices demandent confirmation.
- [ ] Les listes longues sont paginées.
- [ ] Les giveaways survivent à un redémarrage.
- [ ] Les logs sont écrits en base et dans le salon.
- [ ] L'API répond correctement aux cas nominaux et d'erreur.
- [ ] Aucune erreur non gérée dans la console après 24 h.

---

## 5. Nettoyage après les tests

- Supprimer les produits/clés de test (`/product remove`, `/key delete`).
- Vider le stock de test (`/stock clear`).
- Retirer les rôles de test.
- Supprimer les tickets de test.
- Restaurer une sauvegarde si la base de test contient des données fictives.
- Ne jamais lancer `tools/smoke.js` avec `DATA_DIR` pointant vers la production.
