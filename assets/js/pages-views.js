/* ============================================================
   MIZAK — vues : accueil, catalogue, produit
   ============================================================ */

(function () {
  "use strict";

  const M = window.MZK;
  const MP = window.MIZAK_PAGES;
  if (!M || !MP) return;

  const D = M.D;
  const esc = M.esc;
  const icon = M.icon;
  const money = M.money;
  const num = M.num;
  const H = MP.helpers;

  /* ============================================================
     ACCUEIL
     ============================================================ */
  MP.home = function () {
    const stats = D.config.stats;
    const topProducts = D.products.filter(function (p) { return p.visible !== false; }).sort(function (a, b) { return b.sales - a.sales; }).slice(0, 4);
    const topProviders = D.providers.slice(0, 3);
    const latestPosts = D.posts.slice(0, 3);

    const heroStats = [
      { value: stats.years, suffix: "+", label: "Années d’expertise", icon: "award", href: "a-propos.html" },
      { value: stats.products, suffix: "+", label: "Produits disponibles", icon: "package", href: "catalogue.html" },
      { value: stats.purchases, suffix: "", label: "Commandes livrées", icon: "shopping-bag", href: "avis.html" },
    ];

    const html =
      '<section class="hero">' +
        '<div class="hero-art" aria-hidden="true"></div>' +
        '<div class="container">' +
          '<div class="hero-content">' +
            '<a class="hero-badge" href="statut.html"><span class="tag">' + icon("shield-check") + ' Vérifié</span> Tous les systèmes sont opérationnels <span class="muted-2">·</span> Statut en direct ' + icon("arrow-right") + "</a>" +
            '<h1><span class="line">Dominez chaque</span><span class="line accent-text">partie.</span></h1>' +
            '<p class="hero-sub">Cheats privés, indétectés et mis à jour quotidiennement pour <strong>ROB RUN, CS2, Valorant, Fortnite</strong> et 9 autres jeux. Livraison instantanée, support 24/7.</p>' +
            '<div class="hero-actions">' +
              '<a class="btn btn-primary btn-lg" href="catalogue.html">Explorer le catalogue ' + icon("arrow-right") + "</a>" +
              '<a class="btn btn-secondary btn-lg" href="#jeux">' + icon("gamepad") + " Voir les jeux</a>" +
            "</div>" +
            '<div class="hero-trust">' +
              "<span>" + icon("zap") + " Livraison en moins de 30 s</span>" +
              "<span>" + icon("shield-check") + " Bypass kernel privé</span>" +
              "<span>" + icon("headset") + " Support 24/7</span>" +
            "</div>" +
          "</div>" +
        "</div>" +
      "</section>" +

      '<section class="home-brief">' +
        '<div class="container">' +
          '<div class="home-brief-grid">' +
            '<div class="panel brief-panel reveal">' +
              '<div class="panel-head">' +
                '<div><span class="panel-kicker">Qui sommes-nous</span><h2>Le cheat privé, sans compromis.</h2></div>' +
                '<a class="panel-link" href="a-propos.html">Notre histoire ' + icon("arrow-right") + "</a>" +
              "</div>" +
              '<div class="panel-body">' +
                '<p class="brief-lead">MIZAK PALACE développe ses propres cheats depuis 2018. Chaque build est compilé en interne, chiffré et testé sur des serveurs réels avant d’être publié. Pas de revendeur, pas de copie publique, pas de mauvaise surprise.</p>' +
                '<ul class="brief-list">' +
                  "<li>" + icon("check-circle") + " Bypass kernel privé, mis à jour sous 24 h après chaque patch.</li>" +
                  "<li>" + icon("check-circle") + " Clé livrée instantanément dans votre espace client.</li>" +
                  "<li>" + icon("check-circle") + " Support humain 24/7, réponse moyenne en moins de 15 minutes.</li>" +
                "</ul>" +
                '<div class="brief-games"><span>Jeux populaires</span>' +
                  D.games.slice(0, 5).map(function (gm) {
                    return '<a href="' + M.gameUrl(gm) + '"><span class="dot-color" style="--c:' + gm.accent + '"></span>' + esc(gm.short) + "</a>";
                  }).join("") +
                  '<a href="catalogue.html">Tout voir ' + icon("arrow-right") + "</a>" +
                "</div>" +
              "</div>" +
            "</div>" +
            '<aside class="home-sidebar">' +
              '<div class="side-stats">' +
                heroStats.map(function (stat) {
                  return (
                    '<a class="side-stat reveal" href="' + stat.href + '">' +
                      '<span class="side-stat-copy"><span class="side-stat-label">' + esc(stat.label) + "</span>" +
                      '<strong data-count="' + stat.value + '" data-suffix="' + stat.suffix + '">0</strong></span>' +
                      '<span class="side-stat-icon">' + icon(stat.icon) + "</span>" +
                    "</a>"
                  );
                }).join("") +
              "</div>" +
              '<div class="panel side-live reveal">' +
                '<div class="panel-head"><h3>Statut en direct</h3><a class="panel-link" href="statut.html">Tout voir</a></div>' +
                '<div class="panel-body">' +
                  topProducts.slice(0, 3).map(function (p) {
                    return '<a class="live-row" href="' + M.productUrl(p) + '"><span class="live-name">' + esc(H.gameShort(p.game)) + " <small>" + esc(p.edition) + "</small></span>" + H.statusPill(p.status, p.slug) + "</a>";
                  }).join("") +
                "</div>" +
              "</div>" +
            "</aside>" +
          "</div>" +
        "</div>" +
      "</section>" +

      '<section class="section-tight">' +
        '<div class="container">' + H.promoStrip() + "</div>" +
      "</section>" +

      '<section class="section games-section" id="jeux">' +
        '<div class="container">' +
          '<div class="section-head align-left">' +
            '<span class="eyebrow">Catalogue</span>' +
            "<h2>Choisissez votre terrain de jeu.</h2>" +
            "<p>" + D.games.length + " licences suivies de près, des builds testés chaque jour et un statut mis à jour en temps réel.</p>" +
          "</div>" +
        "</div>" +
        '<div class="games-wrap">' +
          '<div class="games-track" id="gamesTrack">' + D.games.map(M.gameCard).join("") + "</div>" +
        "</div>" +
        '<div class="games-controls">' +
          '<button class="carousel-arrow" type="button" data-carousel-prev aria-label="Jeux précédents">' + icon("chevron-left") + "</button>" +
          '<div class="carousel-dots" id="gamesDots">' + D.games.map(function (g, i) { return '<button class="carousel-dot" type="button" data-dot="' + i + '" aria-label="Aller au jeu ' + esc(g.name) + '"></button>'; }).join("") + "</div>" +
          '<button class="carousel-arrow" type="button" data-carousel-next aria-label="Jeux suivants">' + icon("chevron-right") + "</button>" +
        "</div>" +
      "</section>" +

      '<section class="section">' +
        '<div class="container">' +
          H.sectionHead({ eyebrow: "Best-sellers", title: "Les produits que les joueurs choisissent.", lead: "Sélectionnés pour leur stabilité, leur discrétion et la qualité de leur support." }) +
          H.productGrid(topProducts, 4) +
          '<div class="center mt-32"><a class="btn btn-secondary" href="catalogue.html">Voir les ' + D.products.length + ' produits ' + icon("arrow-right") + "</a></div>" +
        "</div>" +
      "</section>" +

      '<section class="section">' +
        '<div class="container">' +
          '<div class="split">' +
            '<div class="split-visual reveal-left">' +
              M.coverArt("robrun", { title: "Mizak RobRun", badge: "Best-seller", badgeTone: "accent" }) +
              '<div class="floating-card fc-a"><span class="fc-icon">' + icon("zap") + '</span><div><strong>Clé livrée</strong><span>en moins de 30 secondes</span></div></div>' +
              '<div class="floating-card fc-b"><span class="fc-icon">' + icon("shield-check") + '</span><div><strong>Undetected</strong><span>depuis 47 jours</span></div></div>' +
            "</div>" +
            '<div class="split-copy reveal-right">' +
              '<span class="eyebrow">Pourquoi MIZAK PALACE</span>' +
              "<h2>La précision d’un build privé, la simplicité d’un loader.</h2>" +
              "<p>Depuis 2018, nous développons nos propres cheats sans dépendre de fournisseurs tiers. Chaque mise à jour est testée sur des serveurs réels avant d’être publiée, et chaque client est suivi par un humain.</p>" +
              '<ul class="split-list">' +
                "<li>" + icon("check-circle") + " Bypass kernel signé et mis à jour sous 24 h après chaque patch.</li>" +
                "<li>" + icon("check-circle") + " Loader chiffré, sans injection dans le dossier du jeu.</li>" +
                "<li>" + icon("check-circle") + " HWID reset offert une fois par mois, sans ticket.</li>" +
                "<li>" + icon("check-circle") + " Remboursement sous 48 h si le produit ne fonctionne pas.</li>" +
              "</ul>" +
              '<div class="mt-24"><a class="btn btn-primary" href="a-propos.html">Notre histoire ' + icon("arrow-up-right") + "</a></div>" +
            "</div>" +
          "</div>" +
        "</div>" +
      "</section>" +

      '<section class="section">' +
        '<div class="container">' +
          H.sectionHead({ eyebrow: "L’expérience MIZAK PALACE", title: "Tout ce qu’il faut pour jouer sereinement.", lead: "Pas de promesses vagues. Des outils concrets, un support réactif et une transparence totale sur l’état des produits." }) +
          '<div class="features-grid">' +
            [
              ["shield-check", "Indétectable par design", "Bypass privé, compilation kernel et obfuscation à chaque build. Le statut de chaque produit est public et mis à jour en direct.", "statut.html", "Voir le statut"],
              ["zap", "Livraison instantanée", "Votre clé apparaît dans votre espace client dès la validation du paiement. Aucun intermédiaire, aucune attente.", "catalogue.html", "Commander"],
              ["headset", "Support humain 24/7", "Une équipe de joueurs, pas de bots. Réponse moyenne en moins de 15 minutes sur Discord et par ticket.", "support.html", "Contacter"],
              ["refresh-cw", "Mises à jour continues", "Correctifs déployés sous 24 h, licences prolongées automatiquement pendant les maintenances.", "blog.html", "Lire le blog"],
            ].map(function (f) {
              return (
                '<article class="feature-card reveal">' +
                  '<span class="feature-icon">' + icon(f[0]) + "</span>" +
                  "<h3>" + esc(f[1]) + "</h3>" +
                  "<p>" + esc(f[2]) + "</p>" +
                  '<a class="feature-link" href="' + f[3] + '">' + esc(f[4]) + " " + icon("arrow-right") + "</a>" +
                "</article>"
              );
            }).join("") +
          "</div>" +
        "</div>" +
      "</section>" +

      '<section class="section">' +
        '<div class="container">' +
          H.sectionHead({ eyebrow: "En 3 étapes", title: "De l’achat à la première partie.", lead: "Moins de deux minutes, sans configuration compliquée." }) +
          '<div class="steps-grid">' +
            [
              ["gamepad", "Choisissez votre jeu", "Parcourez le catalogue, comparez les éditions et sélectionnez la durée qui vous convient.", "search"],
              ["credit-card", "Payez en toute sécurité", "Carte bancaire, PayPal ou crypto. Paiement chiffré et confirmation immédiate.", "lock"],
              ["rocket", "Lancez et jouez", "Recevez votre clé, téléchargez le loader et profitez de votre première partie en quelques minutes.", "play"],
            ].map(function (step, i) {
              return (
                '<article class="step-card reveal">' +
                  '<span class="step-ico">' + icon(step[3]) + "</span>" +
                  '<span class="step-num">0' + (i + 1) + "</span>" +
                  "<h3>" + esc(step[1]) + "</h3>" +
                  "<p>" + esc(step[2]) + "</p>" +
                "</article>"
              );
            }).join("") +
          "</div>" +
        "</div>" +
      "</section>" +

      '<section class="section">' +
        '<div class="container">' +
          H.sectionHead({ eyebrow: "Avis vérifiés", title: "Ils jouent déjà avec MIZAK PALACE.", lead: "Chaque avis provient d’une commande confirmée. Aucun avis acheté, aucune sélection." }) +
          '<div class="reviews-toolbar" id="homeReviewFilters">' +
            '<button class="filter-chip active" type="button" data-review-game="all">Tous</button>' +
            ["cs2", "valorant", "fortnite", "warzone", "rust"].map(function (slug) {
              return '<button class="filter-chip" type="button" data-review-game="' + slug + '">' + esc(H.gameShort(slug)) + "</button>";
            }).join("") +
          "</div>" +
          '<div class="reviews-carousel"><div class="reviews-track" id="homeReviews"></div></div>' +
          '<div class="reviews-pager">' +
            '<button class="pager-arrow" type="button" data-review-prev aria-label="Avis précédents">' + icon("chevron-left") + "</button>" +
            '<div class="pager-middle"><div class="pager-count"><strong id="reviewPageNow">1</strong> / <span id="reviewPageTotal">1</span></div><div class="pager-progress"><span id="reviewProgress" style="width:33%"></span></div></div>' +
            '<button class="pager-arrow" type="button" data-review-next aria-label="Avis suivants">' + icon("chevron-right") + "</button>" +
          "</div>" +
          '<div class="reviews-summary">' +
            '<div class="reviews-summary-item"><span>Note moyenne</span><strong>' + D.config.rating.average.toFixed(1).replace(".", ",") + " / 5</strong></div>" +
            '<div class="reviews-summary-item"><span>Avis vérifiés</span><strong>' + num(D.config.rating.count) + "</strong></div>" +
            '<div class="reviews-summary-item"><span>Recommandent MIZAK PALACE</span><strong>98 %</strong></div>' +
          "</div>" +
          '<div class="center mt-24"><a class="btn btn-ghost" href="avis.html">Lire tous les avis ' + icon("arrow-right") + "</a></div>" +
        "</div>" +
      "</section>" +

      '<section class="section">' +
        '<div class="container">' +
          H.sectionHead({ eyebrow: "Classement", title: "Les fournisseurs les mieux notés.", lead: "Un score calculé à partir des avis vérifiés, de la stabilité des builds et de la réactivité du support." }) +
          '<div class="leaderboard-grid">' +
            [topProviders[1], topProviders[0], topProviders[2]].map(function (provider) {
              const rank = provider === topProviders[0] ? 1 : provider === topProviders[1] ? 2 : 3;
              return H.leaderCard(provider, rank);
            }).join("") +
          "</div>" +
          '<div class="center mt-32"><a class="btn btn-secondary" href="classement.html">Voir le classement complet ' + icon("arrow-right") + "</a></div>" +
        "</div>" +
      "</section>" +

      '<section class="section">' +
        '<div class="container">' +
          '<div class="section-head align-left">' +
            '<span class="eyebrow">Blog & guides</span>' +
            "<h2>Apprenez à jouer plus discret.</h2>" +
            "<p>Réglages, analyses et coulisses : nos guides sont écrits par les joueurs qui testent les builds.</p>" +
          "</div>" +
          '<div class="blog-grid">' + latestPosts.map(H.blogCard).join("") + "</div>" +
          '<div class="center mt-32"><a class="btn btn-ghost" href="blog.html">Tous les articles ' + icon("arrow-right") + "</a></div>" +
        "</div>" +
      "</section>" +

      '<section class="section">' +
        '<div class="container">' +
          '<div class="faq-grid">' +
            '<div class="faq-intro">' +
              '<span class="eyebrow">FAQ</span>' +
              "<h2>Vos questions, nos réponses.</h2>" +
              "<p>Tout ce qu’il faut savoir avant de commander. Une autre question ? Le support répond en moins de 15 minutes.</p>" +
              '<a class="btn btn-secondary" href="support.html">' + icon("headset") + " Contacter le support</a>" +
            "</div>" +
            H.faqAccordion(D.faqs.slice(0, 5), true) +
          "</div>" +
        "</div>" +
      "</section>" +

      '<section class="section-sm"><div class="container">' + H.newsletter() + "</div></section>" +
      H.ctaPanel();

    H.render(html);
    H.setTitle("Cheats indétectés & clés instantanées");

    /* Carrousel de jeux */
    const track = document.getElementById("gamesTrack");
    const dots = document.getElementById("gamesDots");
    if (track) {
      const cards = Array.prototype.slice.call(track.children);
      const dotButtons = dots ? Array.prototype.slice.call(dots.children) : [];
      let active = 0;

      const setActive = function (index, scroll) {
        active = Math.max(0, Math.min(cards.length - 1, index));
        cards.forEach(function (card, i) { card.classList.toggle("is-active", i === active); });
        dotButtons.forEach(function (dot, i) { dot.classList.toggle("active", i === active); });
        if (scroll) {
          const card = cards[active];
          if (card) track.scrollTo({ left: card.offsetLeft - track.offsetLeft - (track.clientWidth - card.clientWidth) / 2, behavior: "smooth" });
        }
      };

      const nearest = function () {
        const center = track.getBoundingClientRect().left + track.clientWidth / 2;
        let best = 0;
        let distance = Infinity;
        cards.forEach(function (card, i) {
          const box = card.getBoundingClientRect();
          const d = Math.abs(box.left + box.width / 2 - center);
          if (d < distance) { distance = d; best = i; }
        });
        setActive(best, false);
      };

      setActive(0, false);
      track.addEventListener("scroll", function () {
        window.clearTimeout(track._scrollTimer);
        track._scrollTimer = window.setTimeout(nearest, 90);
      }, { passive: true });
      window.addEventListener("resize", nearest);

      document.querySelectorAll("[data-carousel-prev]").forEach(function (button) {
        button.addEventListener("click", function () { setActive(active - 1, true); });
      });
      document.querySelectorAll("[data-carousel-next]").forEach(function (button) {
        button.addEventListener("click", function () { setActive(active + 1, true); });
      });
      dotButtons.forEach(function (dot) {
        dot.addEventListener("click", function () { setActive(parseInt(dot.dataset.dot, 10), true); });
      });
    }

    /* Carrousel d’avis */
    const reviewsHost = document.getElementById("homeReviews");
    if (reviewsHost) {
      const filterButtons = document.querySelectorAll("#homeReviewFilters [data-review-game]");
      let game = "all";
      let page = 0;
      const perPage = 3;

      const list = function () {
        return D.reviews.filter(function (review) { return game === "all" || review.game === game; });
      };

      const draw = function () {
        const reviews = list();
        const pages = Math.max(1, Math.ceil(reviews.length / perPage));
        page = Math.max(0, Math.min(pages - 1, page));
        const slice = reviews.slice(page * perPage, page * perPage + perPage);
        reviewsHost.innerHTML = slice.map(function (review) { return H.reviewCard(review, H.gameShort(review.game)); }).join("");
        const now = document.getElementById("reviewPageNow");
        const total = document.getElementById("reviewPageTotal");
        const progress = document.getElementById("reviewProgress");
        if (now) now.textContent = page + 1;
        if (total) total.textContent = pages;
        if (progress) progress.style.width = ((page + 1) / pages) * 100 + "%";
        M.initReveal();
      };

      filterButtons.forEach(function (button) {
        button.addEventListener("click", function () {
          filterButtons.forEach(function (other) { other.classList.toggle("active", other === button); });
          game = button.dataset.reviewGame;
          page = 0;
          draw();
        });
      });
      document.querySelector("[data-review-prev]").addEventListener("click", function () {
        const pages = Math.max(1, Math.ceil(list().length / perPage));
        page = (page - 1 + pages) % pages;
        draw();
      });
      document.querySelector("[data-review-next]").addEventListener("click", function () {
        const pages = Math.max(1, Math.ceil(list().length / perPage));
        page = (page + 1) % pages;
        draw();
      });
      draw();
    }
  };

  /* ============================================================
     CATALOGUE
     ============================================================ */
  MP.catalog = function () {
    const params = new URLSearchParams(window.location.search);
    const allTags = [];
    D.games.forEach(function (game) {
      if (allTags.indexOf(game.tag) === -1) allTags.push(game.tag);
    });

    const state = {
      games: params.get("jeu") ? [params.get("jeu")] : [],
      tags: params.get("tag") ? [params.get("tag")] : [],
      statuses: params.get("statut") ? [params.get("statut")] : [],
      prices: params.get("prix") ? params.get("prix").split(",") : [],
      ratings: params.get("note") ? [parseFloat(params.get("note"))] : [],
      q: params.get("q") || "",
      sort: params.get("tri") || "popularite",
      page: Math.max(1, parseInt(params.get("page") || "1", 10) || 1),
    };
    const perPage = 9;

    const countGame = function (slug) {
      return D.products.filter(function (p) { return p.game === slug; }).length;
    };
    const countTag = function (tag) {
      return D.products.filter(function (p) {
        const g = M.gameBySlug(p.game);
        return g && g.tag === tag;
      }).length;
    };
    const countStatus = function (status) {
      return D.products.filter(function (p) { return p.status === status; }).length;
    };
    const inPrice = function (price, bucket) {
      if (bucket === "0-20") return price < 20;
      if (bucket === "20-40") return price >= 20 && price < 40;
      if (bucket === "40-70") return price >= 40 && price < 70;
      return price >= 70;
    };

    const filtersHTML =
      '<div class="filters-head"><strong>' + icon("sliders") + " Filtres</strong><div class=\"row\" style=\"gap:8px\"><button type=\"button\" data-filters-reset>Réinitialiser</button><button class=\"filters-close\" type=\"button\" data-filters-close aria-label=\"Fermer les filtres\">" + icon("x") + "</button></div></div>" +
      '<div class="filter-group">' +
        '<div class="filter-group-title" data-filter-collapse><span>Jeux</span>' + icon("chevron-down") + "</div>" +
        '<div class="filter-options">' +
          D.games.map(function (game) {
            return '<label class="filter-option"><input type="checkbox" data-filter="game" value="' + game.slug + '"' + (state.games.indexOf(game.slug) !== -1 ? " checked" : "") + '><span class="dot-color" style="--c:' + game.accent + '"></span>' + esc(game.name) + '<span class="count">' + countGame(game.slug) + "</span></label>";
          }).join("") +
        "</div>" +
      "</div>" +
      '<div class="filter-group">' +
        '<div class="filter-group-title" data-filter-collapse><span>Catégories</span>' + icon("chevron-down") + "</div>" +
        '<div class="filter-options">' +
          allTags.map(function (tag) {
            return '<label class="filter-option"><input type="checkbox" data-filter="tag" value="' + esc(tag) + '"' + (state.tags.indexOf(tag) !== -1 ? " checked" : "") + ">" + esc(tag) + '<span class="count">' + countTag(tag) + "</span></label>";
          }).join("") +
        "</div>" +
      "</div>" +
      '<div class="filter-group">' +
        '<div class="filter-group-title" data-filter-collapse><span>Statut</span>' + icon("chevron-down") + "</div>" +
        '<div class="filter-options">' +
          [["undetected", "Indétecté"], ["updating", "Mise à jour"], ["maintenance", "Maintenance"]].map(function (row) {
            return '<label class="filter-option"><input type="checkbox" data-filter="status" value="' + row[0] + '"' + (state.statuses.indexOf(row[0]) !== -1 ? " checked" : "") + ">" + row[1] + '<span class="count">' + countStatus(row[0]) + "</span></label>";
          }).join("") +
        "</div>" +
      "</div>" +
      '<div class="filter-group">' +
        '<div class="filter-group-title" data-filter-collapse><span>Prix à partir de</span>' + icon("chevron-down") + "</div>" +
        '<div class="filter-options">' +
          [["0-20", "Moins de 20 €"], ["20-40", "20 € – 40 €"], ["40-70", "40 € – 70 €"], ["70+", "Plus de 70 €"]].map(function (row) {
            return '<label class="filter-option"><input type="checkbox" data-filter="price" value="' + row[0] + '"' + (state.prices.indexOf(row[0]) !== -1 ? " checked" : "") + ">" + row[1] + "</label>";
          }).join("") +
        "</div>" +
      "</div>" +
      '<div class="filter-group">' +
        '<div class="filter-group-title" data-filter-collapse><span>Note minimale</span>' + icon("chevron-down") + "</div>" +
        '<div class="filter-options">' +
          [4.5, 4, 3.5].map(function (rating) {
            return '<label class="filter-option"><input type="checkbox" data-filter="rating" value="' + rating + '"' + (state.ratings.indexOf(rating) !== -1 ? " checked" : "") + ">" + icon("star") + " " + String(rating).replace(".", ",") + " et plus</label>";
          }).join("") +
        "</div>" +
      "</div>" +
      '<div class="filters-apply"><button class="btn btn-primary" type="button" data-filters-close>Voir les résultats</button></div>';

    const html =
      H.pageHero({
        breadcrumb: [{ label: "Catalogue" }],
        eyebrow: D.products.length + " produits · " + D.games.length + " jeux",
        title: "Le catalogue <span class=\"gradient-text\">MIZAK PALACE</span>.",
        lead: "Des builds privés pour les jeux les plus compétitifs. Filtrez par jeu, statut, prix ou note pour trouver votre prochain avantage.",
        side: '<a class="btn btn-secondary" href="statut.html">' + icon("activity") + " Statut des produits</a>",
      }) +
      '<section class="catalog-page"><div class="container">' +
        '<div class="catalog-layout">' +
          '<aside class="filters-panel" id="filtersPanel" aria-label="Filtres du catalogue">' + filtersHTML + "</aside>" +
          '<div class="catalog-main">' +
            '<div class="catalog-toolbar-mobile">' +
              '<button class="btn btn-secondary btn-sm" type="button" data-filters-open>' + icon("sliders") + " Filtres</button>" +
              '<button class="btn btn-ghost btn-sm" type="button" data-filters-reset>Réinitialiser</button>' +
            "</div>" +
            '<div class="catalog-topbar">' +
              '<div class="catalog-search input-icon">' + icon("search") + '<input class="input" type="search" id="catalogSearch" placeholder="Rechercher un jeu, un produit…" value="' + esc(state.q) + '" aria-label="Rechercher dans le catalogue"></div>' +
              '<div class="catalog-sort"><label for="catalogSort">Trier par</label><select class="select" id="catalogSort">' +
                [
                  ["popularite", "Popularité"],
                  ["note", "Meilleures notes"],
                  ["prix-asc", "Prix croissant"],
                  ["prix-desc", "Prix décroissant"],
                  ["nom", "Nom (A–Z)"],
                ].map(function (option) { return '<option value="' + option[0] + '"' + (state.sort === option[0] ? " selected" : "") + ">" + option[1] + "</option>"; }).join("") +
              "</select></div>" +
            "</div>" +
            '<div class="catalog-count" id="catalogCount"></div>' +
            '<div class="active-filters" id="activeFilters"></div>' +
            '<div class="catalog-grid" id="catalogGrid"></div>' +
            '<div class="catalog-pagination" id="catalogPagination"></div>' +
            '<div class="catalog-help">' +
              '<div><h3>Vous ne trouvez pas votre jeu ?</h3><p>Nous ajoutons de nouveaux produits chaque semaine. Demandez le vôtre sur Discord.</p></div>' +
              '<a class="btn btn-secondary" href="https://' + D.config.discord + '" target="_blank" rel="noopener">' + icon("discord") + " Demander un jeu</a>" +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div></section>" +
      '<div class="filters-backdrop" id="filtersBackdrop"></div>';

    H.render(html);

    const grid = document.getElementById("catalogGrid");
    const countHost = document.getElementById("catalogCount");
    const pagination = document.getElementById("catalogPagination");
    const activeHost = document.getElementById("activeFilters");
    const search = document.getElementById("catalogSearch");
    const sort = document.getElementById("catalogSort");
    const panel = document.getElementById("filtersPanel");
    const backdrop = document.getElementById("filtersBackdrop");

    const normalize = function (value) {
      return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    };

    const filtered = function () {
      const query = normalize(state.q);
      let list = D.products.filter(function (product) {
        const game = M.gameBySlug(product.game);
        if (!game) return false;
        if (product.visible === false) return false;
        if (state.games.length && state.games.indexOf(product.game) === -1) return false;
        if (state.tags.length && state.tags.indexOf(game.tag) === -1) return false;
        if (state.statuses.length && state.statuses.indexOf(product.status) === -1) return false;
        if (state.prices.length && !state.prices.some(function (bucket) { return inPrice(M.fromPrice(product), bucket); })) return false;
        if (state.ratings.length && !state.ratings.some(function (rating) { return product.rating >= rating; })) return false;
        if (query) {
          const haystack = normalize([product.name, product.edition, product.tagline, game.name, game.tag].join(" "));
          if (haystack.indexOf(query) === -1) return false;
        }
        return true;
      });
      list.sort(function (a, b) {
        if (state.sort === "note") return b.rating - a.rating;
        if (state.sort === "prix-asc") return M.fromPrice(a) - M.fromPrice(b);
        if (state.sort === "prix-desc") return M.fromPrice(b) - M.fromPrice(a);
        if (state.sort === "nom") return a.name.localeCompare(b.name, "fr");
        return b.sales - a.sales;
      });
      return list;
    };

    const syncUrl = function () {
      const next = new URLSearchParams();
      if (state.games.length === 1) next.set("jeu", state.games[0]);
      if (state.tags.length === 1) next.set("tag", state.tags[0]);
      if (state.statuses.length === 1) next.set("statut", state.statuses[0]);
      if (state.prices.length) next.set("prix", state.prices.join(","));
      if (state.ratings.length === 1) next.set("note", state.ratings[0]);
      if (state.q) next.set("q", state.q);
      if (state.sort !== "popularite") next.set("tri", state.sort);
      if (state.page > 1) next.set("page", state.page);
      const query = next.toString();
      window.history.replaceState({}, "", window.location.pathname + (query ? "?" + query : ""));
    };

    const chip = function (label, type, value) {
      return '<span class="active-filter">' + esc(label) + '<button type="button" data-remove-filter="' + type + '" data-value="' + esc(value) + '" aria-label="Retirer le filtre ' + esc(label) + '">' + icon("x") + "</button></span>";
    };

    const draw = function () {
      const list = filtered();
      const pages = Math.max(1, Math.ceil(list.length / perPage));
      state.page = Math.max(1, Math.min(pages, state.page));
      const slice = list.slice((state.page - 1) * perPage, state.page * perPage);

      if (countHost) {
        countHost.innerHTML = "<strong>" + list.length + "</strong> produit" + (list.length > 1 ? "s" : "") + " trouvé" + (list.length > 1 ? "s" : "") + (state.page > 1 ? " · page " + state.page + " sur " + pages : "");
      }

      if (!list.length) {
        grid.innerHTML = H.emptyState("search", "Aucun produit ne correspond", "Essayez d’élargir vos filtres ou de rechercher un autre jeu.", '<button class="btn btn-primary" type="button" data-filters-reset>Réinitialiser les filtres</button>');
      } else {
        grid.innerHTML = slice.map(M.productCard).join("");
      }

      if (pagination) {
        if (pages <= 1) {
          pagination.innerHTML = "";
        } else {
          let buttons = '<button class="page-btn" type="button" data-page="' + (state.page - 1) + '"' + (state.page === 1 ? " disabled" : "") + ' aria-label="Page précédente">' + icon("chevron-left") + "</button>";
          for (let i = 1; i <= pages; i++) {
            buttons += '<button class="page-btn' + (i === state.page ? " active" : "") + '" type="button" data-page="' + i + '" aria-current="' + (i === state.page ? "page" : "false") + '">' + i + "</button>";
          }
          buttons += '<button class="page-btn" type="button" data-page="' + (state.page + 1) + '"' + (state.page === pages ? " disabled" : "") + ' aria-label="Page suivante">' + icon("chevron-right") + "</button>";
          pagination.innerHTML = buttons;
        }
      }

      const chips = [];
      state.games.forEach(function (slug) {
        const game = M.gameBySlug(slug);
        if (game) chips.push(chip(game.name, "game", slug));
      });
      state.tags.forEach(function (tag) { chips.push(chip(tag, "tag", tag)); });
      state.statuses.forEach(function (status) { chips.push(chip(M.statusLabel(status), "status", status)); });
      state.prices.forEach(function (bucket) {
        const labels = { "0-20": "Moins de 20 €", "20-40": "20–40 €", "40-70": "40–70 €", "70+": "70 € et plus" };
        chips.push(chip(labels[bucket] || bucket, "price", bucket));
      });
      state.ratings.forEach(function (rating) { chips.push(chip(String(rating).replace(".", ",") + "★ et plus", "rating", String(rating))); });
      if (state.q) chips.push(chip("« " + state.q + " »", "q", state.q));
      if (chips.length) chips.push('<button class="active-filter-reset" type="button" data-filters-reset>Tout effacer</button>');
      activeHost.innerHTML = chips.join("");

      if (search && search.value !== state.q) search.value = state.q;
      if (sort) sort.value = state.sort;
      syncUrl();
      M.initReveal();
    };

    const readFilters = function () {
      state.games = [];
      state.tags = [];
      state.statuses = [];
      state.prices = [];
      state.ratings = [];
      panel.querySelectorAll("input[data-filter]:checked").forEach(function (input) {
        const type = input.dataset.filter;
        if (type === "game") state.games.push(input.value);
        if (type === "tag") state.tags.push(input.value);
        if (type === "status") state.statuses.push(input.value);
        if (type === "price") state.prices.push(input.value);
        if (type === "rating") state.ratings.push(parseFloat(input.value));
      });
    };

    const reset = function () {
      state.games = [];
      state.tags = [];
      state.statuses = [];
      state.prices = [];
      state.ratings = [];
      state.q = "";
      state.sort = "popularite";
      state.page = 1;
      panel.querySelectorAll("input[data-filter]").forEach(function (input) { input.checked = false; });
      if (search) search.value = "";
      if (sort) sort.value = "popularite";
      draw();
    };

    panel.addEventListener("change", function (event) {
      if (!event.target.matches("input[data-filter]")) return;
      readFilters();
      state.page = 1;
      draw();
    });

    panel.addEventListener("click", function (event) {
      const collapse = event.target.closest("[data-filter-collapse]");
      if (collapse) {
        collapse.closest(".filter-group").classList.toggle("collapsed");
        return;
      }
      if (event.target.closest("[data-filters-reset]")) {
        reset();
        return;
      }
      if (event.target.closest("[data-filters-close]")) {
        closeFilters();
      }
    });

    if (search) {
      let timer;
      search.addEventListener("input", function () {
        window.clearTimeout(timer);
        timer = window.setTimeout(function () {
          state.q = search.value.trim();
          state.page = 1;
          draw();
        }, 180);
      });
    }

    if (sort) {
      sort.addEventListener("change", function () {
        state.sort = sort.value;
        state.page = 1;
        draw();
      });
    }

    document.addEventListener("click", function (event) {
      const page = event.target.closest("[data-page]");
      if (page && pagination && pagination.contains(page)) {
        state.page = parseInt(page.dataset.page, 10);
        draw();
        const anchor = document.querySelector(".catalog-topbar");
        if (anchor) anchor.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (event.target.closest("[data-filters-reset]")) {
        reset();
        return;
      }
      if (event.target.closest("[data-filters-open]")) {
        openFilters();
        return;
      }
      const remove = event.target.closest("[data-remove-filter]");
      if (remove) {
        const type = remove.dataset.removeFilter;
        const value = remove.dataset.value;
        if (type === "game") state.games = state.games.filter(function (v) { return v !== value; });
        if (type === "tag") state.tags = state.tags.filter(function (v) { return v !== value; });
        if (type === "status") state.statuses = state.statuses.filter(function (v) { return v !== value; });
        if (type === "price") state.prices = state.prices.filter(function (v) { return v !== value; });
        if (type === "rating") state.ratings = state.ratings.filter(function (v) { return String(v) !== value; });
        if (type === "q") { state.q = ""; if (search) search.value = ""; }
        panel.querySelectorAll("input[data-filter]").forEach(function (input) {
          if (input.value === value && input.dataset.filter === type) input.checked = false;
        });
        state.page = 1;
        draw();
      }
    });

    function openFilters() {
      panel.classList.add("open");
      backdrop.classList.add("open");
      document.body.classList.add("no-scroll");
    }
    function closeFilters() {
      panel.classList.remove("open");
      backdrop.classList.remove("open");
      document.body.classList.remove("no-scroll");
    }
    backdrop.addEventListener("click", closeFilters);
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeFilters();
    });

    draw();
    H.setTitle("Catalogue");
  };

  /* ============================================================
     PRODUIT
     ============================================================ */
  MP.product = function () {
    const slug = H.qs("slug");
    const product = slug ? M.productBySlug(slug) : D.products[0];
    if (!product) {
      H.render(
        H.pageHero({ breadcrumb: [{ label: "Catalogue", href: "catalogue.html" }, { label: "Produit introuvable" }], eyebrow: "Erreur 404", title: "Ce produit n’existe pas.", lead: "Il a peut-être été renommé ou retiré du catalogue." }) +
        '<section class="section"><div class="container">' + H.emptyState("package", "Produit introuvable", "Retournez au catalogue pour découvrir nos produits disponibles.", '<a class="btn btn-primary" href="catalogue.html">Voir le catalogue</a>') + "</div></section>"
      );
      return;
    }

    const game = M.gameBySlug(product.game);
    const planKeys = M.availablePlans(product);
    const planTags = { month: "Populaire", life: "Économique" };
    let plan = M.defaultPlan(product);

    const variants = [
      M.coverArt(game, { title: product.name, badge: product.badge, badgeTone: product.badgeTone }),
      M.coverArt(game, { title: "ESP PREVIEW" }),
      M.coverArt(game, { title: "LOADER" }),
    ];

    const priceOf = function (key) { return product.prices[key]; };
    const oldOf = function (key) {
      const price = priceOf(key);
      if (product.oldPrice && product.oldPrice > price && key !== "day") return product.oldPrice;
      return Math.round(price * 1.35 * 100) / 100;
    };

    const reviewList = D.reviews.filter(function (review) { return review.game === product.game; });
    const related = D.products.filter(function (item) { return item.visible !== false && item.slug !== product.slug && item.game === product.game; })
      .concat(D.products.filter(function (item) { return item.visible !== false && item.slug !== product.slug && item.game !== product.game; }))
      .slice(0, 4);

    const plansHTML = planKeys.map(function (key) {
      const value = priceOf(key);
      return (
        '<label class="plan-option">' +
          '<input type="radio" name="plan" value="' + key + '"' + (key === plan ? " checked" : "") + ">" +
          (planKeys.length > 1 && planTags[key] ? '<span class="plan-tag">' + planTags[key] + "</span>" : "") +
          "<strong>" + (planKeys.length === 1 ? D.config.plans[key].label : D.config.plans[key].short) + "</strong>" +
          "<span>" + money(value) + "</span>" +
        "</label>"
      );
    }).join("");

    const featuresHTML = product.features.map(function (feature) {
      return "<li>" + icon("check") + "<span>" + esc(feature) + "</span></li>";
    }).join("");

    const featureGroupsHTML = product.featureGroups.map(function (group) {
      return (
        '<div class="feature-row">' + icon(group.icon) +
          "<div><strong>" + esc(group.title) + "</strong><span>" + esc(group.desc) + "</span></div>" +
        "</div>"
      );
    }).join("");

    const reqHTML = function (rows) {
      return '<div class="req-grid">' + rows.map(function (row) {
        return '<div class="req-row"><span>' + esc(row[0]) + "</span><strong>" + esc(row[1]) + "</strong></div>";
      }).join("") + "</div>";
    };

    const productReviews = (reviewList.length ? reviewList : D.reviews).slice(0, 3).map(function (review) {
      return (
        '<article class="product-review">' +
          '<div class="product-review-top">' +
            '<span class="review-avatar">' + esc(H.initials(review.author)) + "</span>" +
            "<strong>" + esc(review.author) + "</strong>" + M.stars(review.rating) +
            '<span class="review-date review-date">' + esc(review.date) + "</span>" +
          "</div>" +
          "<p>" + esc(review.text) + "</p>" +
        "</article>"
      );
    }).join("");

    const distribution = D.config.rating.distribution;

    const html =
      '<section class="product-page"><div class="container">' +
        H.breadcrumb([
          { label: "Catalogue", href: "catalogue.html" },
          { label: game.name, href: "catalogue.html?jeu=" + game.slug },
          { label: product.name + " — " + product.edition },
        ]) +
        '<div class="product-layout mt-24">' +
          '<div class="product-gallery">' +
            '<div class="product-cover-main" id="productMainCover">' + variants[0] + "</div>" +
            '<div class="product-cover-thumbs">' +
              variants.map(function (variant, index) {
                return '<button class="product-thumb' + (index === 0 ? " active" : "") + '" type="button" data-thumb-index="' + index + '" aria-label="Vue ' + (index + 1) + '">' + variant + '<span class="thumb-label">Vue ' + (index + 1) + "</span></button>";
              }).join("") +
            "</div>" +
          "</div>" +
          '<div class="product-info">' +
            '<div class="product-info-top">' +
              '<span class="badge badge-accent">' + esc(game.tag) + "</span>" +
              '<span class="badge">' + esc(game.name) + "</span>" +
              H.statusPill(product.status, product.slug) +
            "</div>" +
            '<h1 class="product-title">' + esc(product.name) + ' <span class="accent-text">' + esc(product.edition) + "</span></h1>" +
            '<p class="product-subtitle">' + esc(product.tagline) + "</p>" +
            '<div class="product-meta-row">' +
              '<div class="product-meta-group">' +
                '<div class="rating">' + M.stars(product.rating) + "<strong>" + product.rating.toFixed(1).replace(".", ",") + "</strong><span>(" + product.reviewCount + " avis)</span></div>" +
                '<span class="rating-sep"></span>' +
                "<span class=\"muted\">" + num(product.sales) + " ventes</span>" +
              "</div>" +
              "<span class=\"product-meta-delivery green\">" + icon("zap") + " Livraison instantanée</span>" +
            "</div>" +
            (product.status !== "undetected" ? '<div class="notice notice--yellow mt-16">' + icon("alert") + "<div><strong>Produit en " + M.statusLabel(product.status).toLowerCase() + ".</strong> Les achats restent possibles ; votre licence sera prolongée pendant l’indisponibilité.</div></div>" : "") +
            '<div class="product-buy-box">' +
              '<div class="plan-label"><span>Durée de la licence</span><span>' + icon("shield-check") + " Activation instantanée</span></div>" +
              '<div class="plan-grid" id="planGrid" data-plans="' + planKeys.length + '">' + plansHTML + "</div>" +
              '<div class="product-price-line">' +
                '<div class="product-price-main"><strong id="productPrice">' + money(priceOf(plan)) + '</strong><s id="productOldPrice">' + money(oldOf(plan)) + "</s></div>" +
                '<span class="product-price-save" id="productSave">-' + Math.round((1 - priceOf(plan) / oldOf(plan)) * 100) + "%</span>" +
              "</div>" +
              '<div class="product-actions">' +
                '<button class="btn btn-secondary" type="button" data-add-to-cart="' + product.slug + '" data-plan="' + plan + '">' + icon("cart") + " Ajouter au panier</button>" +
                '<button class="btn btn-primary" type="button" data-buy-now="' + product.slug + '" data-plan="' + plan + '">' + icon("zap") + " Acheter maintenant</button>" +
              "</div>" +
              '<div class="product-benefits">' +
                "<span class=\"product-benefit\">" + icon("check-circle") + " Clé livrée immédiatement</span>" +
                "<span class=\"product-benefit\">" + icon("check-circle") + " Mises à jour incluses</span>" +
                "<span class=\"product-benefit\">" + icon("check-circle") + " Support 24/7</span>" +
                "<span class=\"product-benefit\">" + icon("check-circle") + " Paiement sécurisé</span>" +
              "</div>" +
              '<div class="product-trust">' + icon("lock") + " Paiement chiffré " + icon("shield") + " Données protégées " + icon("refresh-cw") + " Remboursement sous conditions</div>" +
            "</div>" +
          "</div>" +
        "</div>" +

        '<div class="product-tabs-wrap" data-tabs>' +
          '<div class="tabs" role="tablist">' +
            '<button class="tab-btn active" type="button" data-tab="description" role="tab">Description</button>' +
            '<button class="tab-btn" type="button" data-tab="features" role="tab">Fonctionnalités <span class="badge">' + product.features.length + "</span></button>" +
            '<button class="tab-btn" type="button" data-tab="config" role="tab">Configuration</button>' +
            '<button class="tab-btn" type="button" data-tab="reviews" role="tab">Avis <span class="badge">' + product.reviewCount + "</span></button>" +
          "</div>" +
          '<div class="product-tab-content">' +
            '<div class="tab-panel active" data-panel="description">' +
              '<div class="product-section">' +
                "<h2>À propos de " + esc(product.name) + " " + esc(product.edition) + "</h2>" +
                "<p>" + esc(product.longDescription) + "</p>" +
                "<p>" + esc(product.longDescription2) + "</p>" +
                "<h3>Ce qui est inclus</h3>" +
                "<ul>" + featuresHTML + "</ul>" +
                '<div class="notice notice--accent mt-24">' + icon("info") + "<div><strong>Mises à jour incluses.</strong> Chaque patch du jeu est suivi d’un correctif sous 24 h. Votre licence est prolongée automatiquement pendant les maintenances.</div></div>" +
              "</div>" +
            "</div>" +
            '<div class="tab-panel" data-panel="features">' +
              '<div class="product-section">' +
                "<h2>Fonctionnalités détaillées</h2>" +
                "<p>Chaque module peut être activé indépendamment depuis le menu du loader. Les réglages sont sauvegardés par profil.</p>" +
                '<div class="feature-grid">' + featureGroupsHTML + "</div>" +
              "</div>" +
            "</div>" +
            '<div class="tab-panel" data-panel="config">' +
              '<div class="product-section">' +
                "<h2>Configuration requise</h2>" +
                "<p>Vérifiez que votre machine respecte ces prérequis avant l’achat. Le produit est réservé aux PC Windows.</p>" +
                reqHTML(product.requirements) +
                "<h3>Réglages recommandés</h3>" +
                reqHTML(product.config) +
                '<div class="notice notice--yellow mt-24">' + icon("alert") + "<div><strong>Compte secondaire recommandé.</strong> Aucun cheat ne peut garantir un risque nul. Utilisez un compte dédié pour préserver votre compte principal.</div></div>" +
              "</div>" +
            "</div>" +
            '<div class="tab-panel" data-panel="reviews">' +
              '<div class="product-section">' +
                "<h2>Avis des joueurs</h2>" +
                '<div class="product-reviews-summary">' +
                  '<div class="product-reviews-score"><strong>' + product.rating.toFixed(1).replace(".", ",") + "</strong>" + M.stars(product.rating) + "<span>" + product.reviewCount + " avis vérifiés</span></div>" +
                  H.ratingBars(distribution) +
                "</div>" +
                '<div class="review-list">' + productReviews + "</div>" +
                '<div class="center mt-24"><a class="btn btn-secondary" href="avis.html">Tous les avis ' + icon("arrow-right") + "</a></div>" +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +

        '<div class="related-products">' +
          "<h2>Produits similaires</h2>" +
          H.productGrid(related, 4) +
        "</div>" +
      "</div></section>" +
      H.ctaPanel();

    H.render(html);
    H.setTitle(product.name + " " + product.edition);

    const priceHost = document.getElementById("productPrice");
    const oldHost = document.getElementById("productOldPrice");
    const saveHost = document.getElementById("productSave");

    const updatePrice = function (key) {
      plan = key;
      const price = priceOf(key);
      const old = oldOf(key);
      priceHost.textContent = money(price);
      oldHost.textContent = money(old);
      saveHost.textContent = "-" + Math.round((1 - price / old) * 100) + "%";
      document.querySelectorAll("[data-add-to-cart], [data-buy-now]").forEach(function (button) {
        if (button.dataset.addToCart === product.slug || button.dataset.buyNow === product.slug) button.dataset.plan = key;
      });
    };

    document.getElementById("planGrid").addEventListener("change", function (event) {
      if (event.target.name === "plan") updatePrice(event.target.value);
    });

    document.querySelectorAll("[data-thumb-index]").forEach(function (button) {
      button.addEventListener("click", function () {
        const index = parseInt(button.dataset.thumbIndex, 10);
        document.getElementById("productMainCover").innerHTML = variants[index];
        document.querySelectorAll("[data-thumb-index]").forEach(function (other) {
          other.classList.toggle("active", other === button);
        });
      });
    });
  };
})();
