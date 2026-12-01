/* Génère les coquilles HTML du site MIZAK PALACE. */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");

const pages = [
  ["index.html", "home", "", "MIZAK PALACE — Cheats indétectés & clés instantanées", "Cheats privés et indétectés pour CS2, Valorant, Fortnite, Warzone et 150 autres jeux. Livraison instantanée, support 24/7.", ["pages-views"]],
  ["catalogue.html", "catalog", "", "Catalogue — MIZAK PALACE", "Découvrez les cheats MIZAK PALACE pour CS2, Valorant, Fortnite, Warzone, Rust et plus. Filtrez par jeu, statut, prix et note.", ["pages-views"]],
  ["produit.html", "product", "", "Produit — MIZAK PALACE", "Fiche produit MIZAK PALACE : fonctionnalités, configuration, avis et tarifs. Clé livrée instantanément.", ["pages-views"]],
  ["avis.html", "reviews", "", "Avis vérifiés — MIZAK PALACE", "Les avis vérifiés des joueurs MIZAK PALACE. Note moyenne, distribution et retours d’expérience.", ["pages-community"]],
  ["classement.html", "leaderboard", "", "Classement des fournisseurs — MIZAK PALACE", "Le classement indépendant des fournisseurs de cheats : score, avis, stabilité et support.", ["pages-community"]],
  ["statut.html", "status", "", "Statut des produits — MIZAK PALACE", "Disponibilité, uptime et dernières mises à jour de tous les produits MIZAK PALACE en temps réel.", ["pages-community"]],
  ["support.html", "support", "", "Support & aide — MIZAK PALACE", "Centre d’aide MIZAK PALACE : FAQ, guides d’installation, contact et support Discord 24/7.", ["pages-community"]],
  ["a-propos.html", "about", "", "À propos — MIZAK PALACE", "L’histoire de MIZAK PALACE, notre mission, nos valeurs et l’équipe derrière les produits.", ["pages-community"]],
  ["blog.html", "blog", "", "Blog & guides — MIZAK PALACE", "Guides, analyses et coulisses MIZAK PALACE : réglages, sécurité, mises à jour et tutoriels.", ["pages-community"]],
  ["article.html", "article", "", "Article — MIZAK PALACE", "Lisez les guides et analyses de l’équipe MIZAK PALACE.", ["pages-community"]],
  ["cgv.html", "legal", "cgv", "Conditions générales de vente — MIZAK PALACE", "Les conditions générales de vente des licences numériques MIZAK PALACE.", ["pages-community"]],
  ["confidentialite.html", "legal", "confidentialite", "Politique de confidentialité — MIZAK PALACE", "Comment MIZAK PALACE collecte, utilise et protège vos données personnelles.", ["pages-community"]],
  ["mentions-legales.html", "legal", "mentions", "Mentions légales — MIZAK PALACE", "Mentions légales, éditeur, hébergement et propriété intellectuelle de MIZAK PALACE.", ["pages-community"]],
  ["404.html", "error", "", "Page introuvable — MIZAK PALACE", "Cette page n’existe pas ou a été déplacée.", ["pages-community"]],
  ["connexion.html", "login", "", "Connexion — MIZAK PALACE", "Connectez-vous à votre espace client MIZAK PALACE pour retrouver vos clés et commandes.", ["pages-account"]],
  ["inscription.html", "register", "", "Créer un compte — MIZAK PALACE", "Créez votre compte MIZAK PALACE et accédez instantanément à vos licences.", ["pages-account"]],
  ["panier.html", "cart", "", "Panier — MIZAK PALACE", "Votre panier MIZAK PALACE : licences, quantités, code promo et total.", ["pages-account"]],
  ["commande.html", "checkout", "", "Commande — MIZAK PALACE", "Finalisez votre commande MIZAK PALACE en toute sécurité. Livraison instantanée.", ["pages-account"]],
  ["compte.html", "account", "", "Mon compte — MIZAK PALACE", "Votre espace client MIZAK PALACE : clés, commandes, profil et sécurité.", ["pages-account"]],
];

const head = (title, description) => `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <meta name="theme-color" content="#070a12">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="MIZAK PALACE">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="assets/img/hero.svg">
  <link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Inter+Tight:wght@600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/base.css">
  <link rel="stylesheet" href="assets/css/layout.css">
  <link rel="stylesheet" href="assets/css/components.css">
  <link rel="stylesheet" href="assets/css/pages.css">
  <link rel="stylesheet" href="assets/css/responsive.css">
</head>`;

for (const [file, page, legal, title, description, extra] of pages) {
  const scripts = ["data.js", "site.js", "pages.js"].concat(extra.map((name) => name + ".js"));
  const html = `${head(title, description)}
<body data-page="${page}"${legal ? ` data-legal="${legal}"` : ""}>
  <a class="skip-link" href="#main">Aller au contenu</a>
  <div id="site-header"></div>
  <main id="main" class="site-main" data-page-root>
    <noscript>
      <div class="section"><div class="container"><div class="notice notice--yellow">
        <strong>JavaScript est requis.</strong> Activez JavaScript pour afficher cette page.
      </div></div></div>
    </noscript>
  </main>
  <div id="site-footer"></div>
  <div id="site-overlays"></div>
${scripts.map((script) => `  <script src="assets/js/${script}"></script>`).join("\n")}
</body>
</html>
`;
  fs.writeFileSync(path.join(root, file), html, "utf8");
  console.log("écrit", file);
}

console.log(pages.length + " pages générées.");

