# MIZAK PALACE — hébergement & mise en ligne

Le site est servi par le backend Express de `mizak-palace/` : le même processus expose le site statique, l’API de licences, l’espace client et la console admin. Un hébergement purement statique reste possible pour le site public, mais la console admin nécessite obligatoirement l’API : sans serveur joignable, elle affiche un écran « Serveur indisponible ».

## 1. Aperçu local

Depuis la racine du projet :

```powershell
npm install
npm start
# puis ouvrir http://127.0.0.1:3000/
```

`npm start` lance `mizak-palace/bot.js` : API Express + site + bot Discord. Sans `DISCORD_TOKEN`, le bot se désactive automatiquement et le site/API continuent de fonctionner.

Pour un aperçu statique sans backend :

```powershell
python -m http.server 4173
# puis ouvrir http://127.0.0.1:4173/
```

Dans ce mode, le site public s’affiche mais la console admin reste inaccessible : elle exige l’API MIZAK PALACE et n’utilise aucune donnée locale.

## 2. Railway (recommandé)

Le guide complet est dans [`DEPLOY-RAILWAY.md`](DEPLOY-RAILWAY.md). En résumé :

1. Pousser le dépôt sur GitHub, créer un projet Railway et connecter le repo.
2. Ajouter un volume monté sur `/data` et définir `DATA_DIR=/data`.
3. Renseigner `API_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_API_KEY`, `LOADER_KEY`, puis `DISCORD_TOKEN` / `CLIENT_ID` / `GUILD_ID` pour le bot.
4. Garder **une seule replica** : SQLite et les uploads ne sont pas partagés entre instances.
5. Vérifier `/api/v1/health` après déploiement.

## 3. Netlify

1. Créer un nouveau site Netlify et glisser le dossier complet, ou connecter le dépôt.
2. Le fichier `netlify.toml` est déjà configuré : publication à la racine, aucun build.
3. Vérifier que `admin.html`, `robots.txt`, `sitemap.xml` et le dossier `assets/` sont bien inclus.

En CLI :

```powershell
npx netlify-cli deploy --prod --dir .
```

> Netlify ne sert que le front-end : l’API `/api/v1/*` n’est pas disponible et la console admin affiche « Serveur indisponible ». Pour la production, héberger le backend sur Railway et servir le site depuis ce backend.

## 4. Vercel

```powershell
npx vercel --prod
```

`vercel.json` active les URLs propres (`/catalogue`), les en-têtes de sécurité et le cache des assets. Aucun framework n’est détecté : choisir « Other » si l’interface le demande. Même limite que Netlify : pas d’API ni de base de données.

## 5. Apache / cPanel / OVH

1. Envoyer tous les fichiers à la racine du domaine (`public_html` ou `www`).
2. Conserver `.htaccess` : il gère l’URL sans extension, la page 404, la compression et le cache.
3. Vérifier que `mod_rewrite`, `mod_headers` et `mod_expires` sont activés.

Pour le mode complet, un VPS avec Node.js ≥ 18 est nécessaire (Express + SQLite + volume pour `DATA_DIR`).

## 6. GitHub Pages

Le dépôt publie automatiquement le site statique sur GitHub Pages via `.github/workflows/pages.yml` :

- URL : <https://uhqboy23-afk.github.io/website/>
- Le workflow copie les pages HTML, `assets/`, `robots.txt` et `sitemap.xml` dans l’artefact Pages.
- L’API reste sur Railway : `assets/js/data.js` détecte `github.io` et pointe les appels `/api/v1/*` vers `https://mizak.up.railway.app`. La console admin et l’espace client fonctionnent donc aussi depuis Pages, tant que Railway est en ligne et que `CORS_ORIGIN` autorise l’origine (par défaut `*`).
- Pour un domaine personnalisé, ajouter un fichier `CNAME` et définir `window.MIZAK_API_ORIGIN = "https://mizak.up.railway.app"` avant le chargement de `data.js`, ou adapter la détection dans `data.js`.
- `.htaccess` est ignoré ; les liens `.html` restent valides.

## 7. Administration

La console fonctionne uniquement avec le serveur MIZAK PALACE.

- URL : `/admin.html`
- Identifiants : `ADMIN_EMAIL` / `ADMIN_PASSWORD` définis dans les variables d’environnement.
- Session : token Bearer 12 h, ou en-tête `x-admin-key` pour les intégrations (bot, scripts, IA).
- La console vérifie `/api/v1/health` au chargement. Si l’API est injoignable, elle affiche un écran « Serveur indisponible » avec un bouton **Réessayer** ; aucune donnée locale n’est utilisée.

Fonctions disponibles :

| Section | Contenu |
| --- | --- |
| Tableau de bord | Ventes, commandes, utilisateurs, activité récente |
| Produits | Prix, badges, visibilité et statut public en temps réel (SSE) |
| Commandes | Historique des achats, statut (payée, en attente, remboursée, annulée), export CSV |
| Utilisateurs | Comptes inscrits, suspension, suppression, recherche |
| Clés | Génération, liaison IP/HWID, reset, révocation, affectation à un compte |
| Logs | Journal consolidé : achats, clés, connexions loader, connexions site, actions admin, sécurité |
| Héberger un fichier | Pack multi-fichiers ou fichier seul, lien `x-loader-key`, activation/suppression |
| Paramètres | Identité de la boutique et état de la connexion serveur |

La recherche admin accepte un e-mail, un pseudo, une IP, un HWID, une clé `MIZAK-PALACE-…` ou un numéro de commande.

Le navigateur ne conserve que deux éléments : le jeton de session administrateur (`mizak_admin_token_v1` / `mizak_admin_session_v1`) et les préférences d’affichage de la console (`mizak_admin_settings_v1`). Toutes les données métier (produits, commandes, clés, utilisateurs, fichiers, logs) proviennent de l’API et sont stockées dans la base Railway.

### Packs d’installation multi-fichiers

Dans **Système → Héberger un fichier** :

1. Sélectionnez plusieurs fichiers avec **Fichiers**, ou choisissez un dossier complet avec **Dossier complet**.
2. Vérifiez le résumé : nombre de fichiers, taille totale, fichier d’entrée détecté.
3. Donnez un nom au pack, une version et un canal, puis cliquez sur **Créer le pack et l’envoyer**.
4. Le navigateur construit un ZIP contenant tous les fichiers et `mizak-bundle.json`, puis l’envoie en une seule requête.
5. Le bouton **lien** copie l’URL unique du pack. Le loader la télécharge avec `x-loader-key`, extrait les fichiers et lance l’entrée déclarée.

Le pack est limité à **240 Mo côté navigateur** (250 Mo côté serveur) et à **5 000 fichiers**. Un seul fichier sélectionné sans dossier reste envoyé directement, sans ZIP.

Le contrat `mizak-bundle.json` et la procédure d’extraction sont détaillés dans [`AI_PROMPT.md`](AI_PROMPT.md#packs-multi-fichiers-kind-bundle).

> ⚠️ Sans backend joignable, la console ne propose aucun mode de secours local. Il faut démarrer `npm start` en local ou déployer le service Railway.

## 8. Domaine et SEO

Le domaine `https://mizak.gg` est utilisé dans `robots.txt` et `sitemap.xml`. En cas de changement de domaine, remplacer les URLs dans ces deux fichiers.

`admin.html` est marqué `noindex,nofollow` et exclu du sitemap. Les pages compte, connexion, inscription, panier et commande sont également exclues de l’indexation.

## 9. Fichiers de déploiement

| Fichier | Rôle |
| --- | --- |
| `railway.json` | Build, start et healthcheck Railway |
| `package.json` | Script `start` racine (`node mizak-palace/bot.js`) |
| `.env.example` | Variables d’environnement du backend |
| `mizak-palace/.env.example` | Modèle détaillé (bot, API, admin, loader) |
| `netlify.toml` | Publication et en-têtes Netlify |
| `vercel.json` | URLs propres, en-têtes et cache Vercel |
| `.htaccess` | Réécriture, 404, cache et compression Apache |
| `robots.txt` | Directives d’indexation |
| `sitemap.xml` | Plan du site statique |
