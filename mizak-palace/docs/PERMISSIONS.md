# MIZAK PALACE — Permissions

## 1. Hiérarchie

```text
OWNER (4) > ADMIN (3) > RESELLER (2) > SUPPORT (1) > CLIENT (0)
```

Un niveau supérieur possède automatiquement tous les droits des niveaux inférieurs.
Le niveau le plus élevé du membre est retenu : cumuler un rôle ADMIN et un rôle RESELLER donne ADMIN.

## 2. Résolution du niveau

L'ordre exact est défini dans `bot/lib/perms.js` :

1. ID présent dans `OWNER_IDS` → **OWNER**
2. Propriétaire du serveur Discord → **OWNER**
3. Rôle configuré `owner_role` → **OWNER**
4. Rôle configuré `admin_role` **ou** permission Discord `Administrator` → **ADMIN**
5. Rôle configuré `reseller_role` → **RESELLER**
6. Rôle configuré `support_role` → **SUPPORT**
7. Tout autre membre → **CLIENT**

> La permission `Administrator` donne toujours au moins ADMIN, même si le membre porte aussi un rôle RESELLER ou SUPPORT.

## 3. Configuration des rôles

Toutes les commandes de configuration sont **OWNER**.

| Commande | Effet |
| --- | --- |
| `/config owner-role role:@Owner` | Rôle OWNER (haute sécurité) |
| `/config admin-role role:@Admin` | Rôle ADMIN |
| `/config support-role role:@Support` | Rôle SUPPORT |
| `/config reseller-role role:@Reseller` | Rôle RESELLER |
| `/config client-role role:@Client` | Rôle CLIENT (vérification) |

Recommandations :

- Le rôle OWNER doit être conservé par 1 à 3 personnes maximum.
- Le rôle ADMIN ne doit pas être donné aux modérateurs Discord qui n'ont pas besoin des clés.
- Le rôle RESELLER ne doit pas recevoir la permission `Administrator`, sinon il devient ADMIN.
- Les rôles configurés doivent être **au-dessus** du rôle du bot dans la hiérarchie Discord pour que la synchronisation fonctionne.

## 4. Matrice par groupe

| Groupe | Niveau racine | Sous-commandes | Niveau réel |
| --- | --- | --- | --- |
| `/key` | ADMIN | 20 | ADMIN |
| `/stock` | ADMIN | 7 | ADMIN |
| `/product` | ADMIN | 11 | ADMIN |
| `/bl` | ADMIN | 12 | ADMIN |
| `/giveaway` | ADMIN | 16 | ADMIN |
| `/config` | OWNER | 22 | OWNER |
| `/user` | SUPPORT | 10 | SUPPORT, sauf exceptions ADMIN |
| `/reseller` | RESELLER | 8 | RESELLER, sauf exceptions OWNER |
| `/ticket` | SUPPORT | 6 | SUPPORT |
| `/utility` | CLIENT | 8 | CLIENT, avec exceptions ADMIN/SUPPORT |
| Client | CLIENT | 6 commandes racine | CLIENT |

### Exceptions `/user` — ADMIN

- `/user warn`
- `/user clearwarns`
- `/user ban`
- `/user unban`
- `/user link`
- `/user unlink`

Les autres sous-commandes (`info`, `keys`, `whois`, `warns`) restent accessibles dès SUPPORT.

### Exceptions `/reseller` — OWNER

- `/reseller add`
- `/reseller remove`
- `/reseller credits-add`
- `/reseller credits-set`
- `/reseller list`

Accessibles dès RESELLER :

- `/reseller balance`
- `/reseller gen`
- `/reseller stats`

### Exceptions `/utility`

| Commande | Niveau |
| --- | --- |
| `/utility panel` | ADMIN |
| `/utility embed` | ADMIN |
| `/utility announce` | ADMIN |
| `/utility poll` | ADMIN |
| `/utility stats` | SUPPORT |
| `/utility help` | CLIENT |
| `/utility ping` | CLIENT |
| `/utility vouch` | CLIENT |

### Commandes client

| Commande | Niveau | Portée |
| --- | --- | --- |
| `/redeem` | CLIENT | Ses propres clés |
| `/mykey` | CLIENT | Ses propres clés |
| `/reset` | CLIENT | Ses propres clés |
| `/mystatus` | CLIENT | Ses produits |
| `/verify` | CLIENT | Son compte |
| `/support` | CLIENT | Ses tickets |

## 5. Contrôles appliqués

Chaque interaction passe par :

1. **Ban bot** : un utilisateur présent dans `bot_bans` est refusé sur toutes les commandes.
2. **Anti-spam** : plus de 8 commandes en 10 s → blocage 30 s.
3. **Cooldown** : par utilisateur et par commande (valeur du module, 3 s par défaut).
4. **Niveau** : `requireLevel()` avant l'exécution.
5. **Contrôle secondaire** : certains handlers revérifient un niveau supérieur pour une sous-commande précise.

Les refus sont **éphémères** et indiquent le niveau requis et le niveau actuel.

## 6. Réponses sensibles

Sont toujours éphémères :

- clés générées, listées, exportées ou recherchées ;
- informations de licence, HWID, IP, historique ;
- profils utilisateurs, warns, logs ;
- sauvegardes et restaurations ;
- exports de stock ;
- erreurs internes.

Les giveaways sont la seule exception encadrée : la clé gagnée est envoyée **en message privé**, jamais dans le salon.

## 7. Actions destructrices

Ces actions demandent une confirmation par boutons (✅ / ❌) avant exécution :

- `/key delete`, `/key purge-expired`
- `/key ban`, `/key lock`, `/key freeze`
- `/bl clear`
- `/giveaway cancel`, `/giveaway delete`
- `/product remove`
- `/config restore`
- `/user ban`, `/user clearwarns`
- `/ticket close`
- `/stock clear`

La confirmation expire au bout de 60 secondes. Un clic sur ❌ annule sans modification.

## 8. Journalisation

Chaque action écrit dans la table `logs` :

- `action` (ex. `key.gen`, `giveaway.end`, `config.lockdown`)
- `actor_id` (auteur)
- `target` (clé, utilisateur, produit)
- `details`
- `severity` (`info`, `warning`, `danger`, `critical`)
- `created_at`

Si `log_channel` est configuré, un embed est aussi envoyé dans ce salon.
Les erreurs de commande sont journalisées avec `severity: danger`.

## 9. Bonnes pratiques

- Tester chaque rôle avec un compte secondaire.
- Ne jamais donner ADMIN à un revendeur.
- Vérifier que le bot est au-dessus des rôles attribués.
- Garder `/config view` comme référence avant toute modification.
- En cas de compromission : `/config lockdown on`, retirer les rôles sensibles, consulter `logs` et `security_alerts`.
