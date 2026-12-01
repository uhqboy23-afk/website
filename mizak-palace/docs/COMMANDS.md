# MIZAK PALACE — Commandes et permissions

> 16 commandes racine, **136 commandes/sous-commandes**.
> Les réponses sensibles (clés, exports, sauvegardes, informations personnelles) sont **éphémères**.
> Les clés ne sont jamais affichées publiquement : seules les clés gagnées en giveaway sont envoyées en DM.
> Les mêmes commandes existent avec les préfixes `a!` et `m!` (réponses **publiques**) : `a!help`, `m!stock`, `a!key gen quantite=5 produit=robrun duree=30j`. Pour les actions sensibles, privilégier les slash commands.

## Hiérarchie

`OWNER > ADMIN > RESELLER > SUPPORT > CLIENT`

| Niveau | Attribution |
| --- | --- |
| **OWNER** | `OWNER_IDS` dans `.env`, propriétaire du serveur, ou rôle `owner_role` |
| **ADMIN** | Rôle `admin_role`, ou permission Discord `Administrator` |
| **RESELLER** | Rôle `reseller_role` |
| **SUPPORT** | Rôle `support_role` |
| **CLIENT** | Rôle `client_role` ou tout membre |

Les rôles se configurent avec `/config owner-role` (via le rôle OWNER Discord), `/config admin-role`, `/config support-role`, `/config reseller-role` et `/config client-role`.

## Répartition

| Niveau | Commandes |
| --- | ---: |
| OWNER | 27 |
| ADMIN | 76 |
| RESELLER | 3 |
| SUPPORT | 11 |
| CLIENT | 9 |

## Liste complète

| Commande | Niveau requis | Description |
| --- | --- | --- |
| `/bl user-add` | **ADMIN** | Blacklister un utilisateur |
| `/bl user-remove` | **ADMIN** | Retirer un utilisateur de la blacklist |
| `/bl key-add` | **ADMIN** | Blacklister une clé ou un motif (ex: MIZAK-PALACE-ABC*) |
| `/bl key-remove` | **ADMIN** | Retirer une clé/motif de la blacklist |
| `/bl hwid-add` | **ADMIN** | Blacklister un HWID |
| `/bl hwid-remove` | **ADMIN** | Retirer un HWID de la blacklist |
| `/bl ip-add` | **ADMIN** | Blacklister une IP |
| `/bl ip-remove` | **ADMIN** | Retirer une IP de la blacklist |
| `/bl list` | **ADMIN** | Lister la blacklist |
| `/bl check` | **ADMIN** | Vérifier si un utilisateur, une clé, un HWID ou une IP est blacklisté |
| `/bl import` | **ADMIN** | Importer une liste en lot |
| `/bl clear` | **ADMIN** | Vider une blacklist |
| `/redeem` | **CLIENT** | Activer une clé et la lier à ton compte Discord |
| `/mykey` | **CLIENT** | Afficher toutes tes clés et leur statut |
| `/reset` | **CLIENT** | Réinitialiser le HWID et l’IP de ta clé |
| `/mystatus` | **CLIENT** | Voir le statut des produits que tu possèdes |
| `/verify` | **CLIENT** | Vérifier ta licence et obtenir le rôle client |
| `/support` | **CLIENT** | Ouvrir rapidement un ticket de support |
| `/config log-channel` | **OWNER** | Définir le salon des logs |
| `/config client-role` | **OWNER** | Définir le rôle client |
| `/config admin-role` | **OWNER** | Définir le rôle admin |
| `/config support-role` | **OWNER** | Définir le rôle support |
| `/config reseller-role` | **OWNER** | Définir le rôle revendeur |
| `/config owner-role` | **OWNER** | Définir le rôle owner (haute sécurité) |
| `/config view` | **OWNER** | Afficher toute la configuration |
| `/config maintenance` | **OWNER** | Activer/désactiver la maintenance |
| `/config backup` | **OWNER** | Sauvegarder la base de données |
| `/config restore` | **OWNER** | Restaurer une sauvegarde de la base |
| `/config reminder` | **OWNER** | Configurer les rappels d’expiration |
| `/config lockdown` | **OWNER** | Bloquer les redeem/reset en cas de fuite |
| `/config welcome` | **OWNER** | Configurer le message de bienvenue et l’autorole |
| `/config vouch` | **OWNER** | Définir le salon des avis |
| `/config antiraid` | **OWNER** | Configurer l’anti-raid |
| `/config status-channel` | **OWNER** | Salon du statut des produits |
| `/config ticket-category` | **OWNER** | Catégorie des tickets |
| `/config ticket-log` | **OWNER** | Salon des transcripts |
| `/config ticket-max` | **OWNER** | Nombre maximum de tickets ouverts par utilisateur |
| `/config reset-limits` | **OWNER** | Configurer les limites de reset client |
| `/config warn-autobl` | **OWNER** | Nombre de warns avant blacklist automatique |
| `/config giveaway-claim` | **OWNER** | Délai de réclamation des giveaways |
| `/giveaway create` | **ADMIN** | Créer un giveaway |
| `/giveaway drop` | **ADMIN** | Drop instantané : le premier qui clique gagne |
| `/giveaway end` | **ADMIN** | Terminer un giveaway immédiatement |
| `/giveaway reroll` | **ADMIN** | Tirer un nouveau gagnant |
| `/giveaway cancel` | **ADMIN** | Annuler un giveaway |
| `/giveaway edit` | **ADMIN** | Modifier un giveaway |
| `/giveaway pause` | **ADMIN** | Mettre un giveaway en pause |
| `/giveaway resume` | **ADMIN** | Reprendre un giveaway en pause |
| `/giveaway list` | **ADMIN** | Lister les giveaways |
| `/giveaway entries` | **ADMIN** | Voir les participants |
| `/giveaway winners` | **ADMIN** | Voir les gagnants |
| `/giveaway delete` | **ADMIN** | Supprimer un giveaway et son message |
| `/giveaway bl-add` | **ADMIN** | Exclure un utilisateur des giveaways |
| `/giveaway bl-remove` | **ADMIN** | Réautoriser un utilisateur exclu des giveaways |
| `/giveaway schedule` | **ADMIN** | Programmer un giveaway |
| `/giveaway claim` | **ADMIN** | Réclamer son prix de giveaway |
| `/key gen` | **ADMIN** | Générer des clés |
| `/key info` | **ADMIN** | Afficher toutes les informations d’une clé |
| `/key delete` | **ADMIN** | Supprimer définitivement une clé |
| `/key extend` | **ADMIN** | Prolonger une clé |
| `/key reduce` | **ADMIN** | Réduire la durée d’une clé |
| `/key ban` | **ADMIN** | Bannir une clé |
| `/key unban` | **ADMIN** | Débannir une clé |
| `/key reset-hwid` | **ADMIN** | Réinitialiser le HWID d’une clé |
| `/key reset-ip` | **ADMIN** | Réinitialiser l’IP d’une clé |
| `/key lock` | **ADMIN** | Verrouiller une clé |
| `/key unlock` | **ADMIN** | Déverrouiller une clé |
| `/key freeze` | **ADMIN** | Geler une clé (temps en pause) |
| `/key unfreeze` | **ADMIN** | Dégeler une clé et décaler son expiration |
| `/key transfer` | **ADMIN** | Transférer une clé à un utilisateur |
| `/key note` | **ADMIN** | Modifier la note d’une clé |
| `/key search` | **ADMIN** | Rechercher des clés |
| `/key list` | **ADMIN** | Lister les clés avec filtres |
| `/key change-product` | **ADMIN** | Changer le produit d’une clé |
| `/key purge-expired` | **ADMIN** | Purger les clés expirées |
| `/key export` | **ADMIN** | Exporter des clés en fichier .txt |
| `/product add` | **ADMIN** | Ajouter un produit |
| `/product edit` | **ADMIN** | Modifier un champ d’un produit |
| `/product remove` | **ADMIN** | Supprimer un produit |
| `/product list` | **ADMIN** | Lister tous les produits |
| `/product info` | **ADMIN** | Statistiques détaillées d’un produit |
| `/product status` | **ADMIN** | Mettre à jour le statut d’un produit |
| `/product version` | **ADMIN** | Mettre à jour la version |
| `/product price` | **ADMIN** | Mettre à jour le prix |
| `/product image` | **ADMIN** | Mettre à jour l’image |
| `/product visibility` | **ADMIN** | Afficher ou masquer un produit |
| `/product announce-update` | **ADMIN** | Annoncer une mise à jour |
| `/reseller add` | **OWNER** | Ajouter un revendeur |
| `/reseller remove` | **OWNER** | Retirer un revendeur |
| `/reseller credits-add` | **OWNER** | Ajouter des crédits à un revendeur |
| `/reseller credits-set` | **OWNER** | Définir le solde de crédits d’un revendeur |
| `/reseller balance` | **RESELLER** | Afficher le solde de crédits |
| `/reseller gen` | **RESELLER** | Générer des clés avec ses crédits |
| `/reseller stats` | **RESELLER** | Statistiques d’un revendeur |
| `/reseller list` | **OWNER** | Lister les revendeurs |
| `/stock add` | **ADMIN** | Ajouter des clés au stock (import ou génération) |
| `/stock remove` | **ADMIN** | Retirer des clés non utilisées du stock |
| `/stock view` | **ADMIN** | Voir le stock par produit |
| `/stock low-alert` | **ADMIN** | Configurer l’alerte de stock bas |
| `/stock clear` | **ADMIN** | Vider le stock non utilisé d’un produit |
| `/stock export` | **ADMIN** | Exporter le stock en .txt |
| `/stock restock-notify` | **ADMIN** | Configurer la notification de restock |
| `/ticket setup` | **SUPPORT** | Envoyer le panneau d’ouverture de tickets |
| `/ticket close` | **SUPPORT** | Fermer le ticket courant |
| `/ticket add` | **SUPPORT** | Ajouter un membre au ticket |
| `/ticket remove` | **SUPPORT** | Retirer un membre du ticket |
| `/ticket transcript` | **SUPPORT** | Générer le transcript du ticket courant |
| `/ticket claim` | **SUPPORT** | Prendre en charge le ticket courant |
| `/user info` | **SUPPORT** | Profil complet d’un utilisateur |
| `/user keys` | **SUPPORT** | Lister les clés d’un utilisateur |
| `/user whois` | **SUPPORT** | Retrouver un utilisateur depuis une clé, un HWID ou une IP |
| `/user warn` | **ADMIN** | Avertir un utilisateur |
| `/user warns` | **SUPPORT** | Lister les avertissements d’un utilisateur |
| `/user clearwarns` | **ADMIN** | Effacer les avertissements d’un utilisateur |
| `/user ban` | **ADMIN** | Bannir un utilisateur du bot et blacklister ses clés |
| `/user unban` | **ADMIN** | Débannir un utilisateur du bot |
| `/user link` | **ADMIN** | Lier une clé à un utilisateur |
| `/user unlink` | **ADMIN** | Délier une clé de son utilisateur |
| `/utility panel` | **ADMIN** | Envoyer le panneau client permanent |
| `/utility embed` | **ADMIN** | Créer un embed personnalisé |
| `/utility announce` | **ADMIN** | Envoyer une annonce |
| `/utility poll` | **ADMIN** | Créer un sondage à boutons |
| `/utility stats` | **SUPPORT** | Statistiques globales du bot |
| `/utility help` | **CLIENT** | Aide par catégorie |
| `/utility ping` | **CLIENT** | Latence et uptime |
| `/utility vouch` | **CLIENT** | Laisser un avis sur un produit ou un service |

## Notes d’utilisation

- `/key gen` et `/stock export` renvoient un fichier `.txt` éphémère : aucune clé n’est postée dans le salon.
- `/giveaway` envoie les clés uniquement en message privé aux gagnants ; le bouton de réclamation permet de confirmer la réception.
- Les actions destructrices (`delete`, `ban`, `clear`, `purge`, `restore`, `remove`) demandent une confirmation par boutons.
- Les listes longues utilisent la pagination (boutons ⏮️ ◀️ ▶️ ⏭️).
- Toutes les actions sont écrites dans la table `logs` et, si configuré, dans le salon `log_channel`.
- Les commandes sont soumises à un cooldown par utilisateur et à un anti-spam global (8 commandes / 10 s).
