/* ============================================================
   MIZAK — vues : avis, classement, statut, support, à propos,
   blog, article, pages légales, 404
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
     AVIS
     ============================================================ */
  MP.reviews = function () {
    const extraReviews = [];
    const games = [];
    D.reviews.forEach(function (review) {
      if (games.indexOf(review.game) === -1) games.push(review.game);
    });

    const state = { game: "all", sort: "recent", page: 1 };
    const perPage = 6;

    const all = function () { return extraReviews.concat(D.reviews); };

    const html =
      H.pageHero({
        breadcrumb: [{ label: "Avis" }],
        eyebrow: "1 888 avis vérifiés",
        title: "La confiance se <span class=\"gradient-text\">mérite</span>.",
        lead: "Chaque avis est publié après une commande confirmée. Nous n’effaçons pas les critiques : elles nous aident à progresser.",
        side: '<button class="btn btn-primary" type="button" data-review-open>' + icon("star") + " Donner mon avis</button>",
      }) +
      '<section class="reviews-page"><div class="container">' +
        '<div class="reviews-overview reveal">' +
          '<div class="reviews-score-big">' +
            '<strong>' + D.config.rating.average.toFixed(1).replace(".", ",") + "<small>/5</small></strong>" +
            M.stars(D.config.rating.average) +
            "<p>Basé sur " + num(D.config.rating.count) + " avis vérifiés</p>" +
          "</div>" +
          '<div class="reviews-bars">' + H.ratingBars(D.config.rating.distribution) + "</div>" +
        "</div>" +
        '<div class="reviews-page-toolbar">' +
          "<h2>Tous les avis</h2>" +
          '<div class="row" style="gap:8px;flex-wrap:wrap">' +
            '<div class="reviews-toolbar" style="margin:0">' +
              '<button class="filter-chip active" type="button" data-game="all">Tous</button>' +
              games.map(function (slug) {
                return '<button class="filter-chip" type="button" data-game="' + slug + '">' + esc(H.gameShort(slug)) + "</button>";
              }).join("") +
            "</div>" +
            '<select class="select" id="reviewSort" style="width:170px;min-height:36px;font-size:11px">' +
              '<option value="recent">Plus récents</option>' +
              '<option value="best">Meilleures notes</option>' +
              '<option value="helpful">Plus utiles</option>' +
            "</select>" +
          "</div>" +
        "</div>" +
        '<div class="reviews-page-grid" id="reviewsGrid"></div>' +
        '<div class="catalog-pagination" id="reviewsPagination"></div>' +
        '<div class="review-note">' + icon("shield-check") + "<div><strong>Avis authentiques.</strong> Chaque avis est lié à une commande et un identifiant de licence. Un avis peut être retiré uniquement s’il contient des données personnelles ou des propos illégaux. Consultez notre <a href=\"cgv.html\">politique d’avis</a>.</div></div>" +
      "</div></section>" +
      H.newsletter() +
      H.ctaPanel();

    H.render(html);

    const grid = document.getElementById("reviewsGrid");
    const pagination = document.getElementById("reviewsPagination");
    const sort = document.getElementById("reviewSort");
    const chips = document.querySelectorAll("[data-game]");

    const filtered = function () {
      let list = all().filter(function (review) { return state.game === "all" || review.game === state.game; });
      if (state.sort === "best") list = list.slice().sort(function (a, b) { return b.rating - a.rating; });
      if (state.sort === "helpful") list = list.slice().sort(function (a, b) { return b.helpful - a.helpful; });
      return list;
    };

    const draw = function () {
      const list = filtered();
      const pages = Math.max(1, Math.ceil(list.length / perPage));
      state.page = Math.max(1, Math.min(pages, state.page));
      const slice = list.slice((state.page - 1) * perPage, state.page * perPage);
      grid.innerHTML = slice.map(function (review) { return H.reviewCard(review, H.gameShort(review.game)); }).join("");
      if (pages <= 1) {
        pagination.innerHTML = "";
      } else {
        let out = '<button class="page-btn" type="button" data-review-page="' + (state.page - 1) + '"' + (state.page === 1 ? " disabled" : "") + ">" + icon("chevron-left") + "</button>";
        for (let i = 1; i <= pages; i++) out += '<button class="page-btn' + (i === state.page ? " active" : "") + '" type="button" data-review-page="' + i + '">' + i + "</button>";
        out += '<button class="page-btn" type="button" data-review-page="' + (state.page + 1) + '"' + (state.page === pages ? " disabled" : "") + ">" + icon("chevron-right") + "</button>";
        pagination.innerHTML = out;
      }
      M.initReveal();
    };

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        chips.forEach(function (other) { other.classList.toggle("active", other === chip); });
        state.game = chip.dataset.game;
        state.page = 1;
        draw();
      });
    });
    sort.addEventListener("change", function () {
      state.sort = sort.value;
      state.page = 1;
      draw();
    });
    pagination.addEventListener("click", function (event) {
      const button = event.target.closest("[data-review-page]");
      if (!button || button.disabled) return;
      state.page = parseInt(button.dataset.reviewPage, 10);
      draw();
      document.querySelector(".reviews-page-toolbar").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    const openReviewModal = function () {
      const body =
        '<form class="auth-form" data-review-form>' +
          '<div class="field"><label>Votre note</label><div class="star-input" data-star-input>' +
            [1, 2, 3, 4, 5].map(function (value) { return '<button type="button" data-star="' + value + '" aria-label="' + value + ' étoile' + (value > 1 ? "s" : "") + '">' + icon("star") + "</button>"; }).join("") +
          "</div></div>" +
          '<div class="form-grid">' +
            '<div class="field"><label for="reviewAuthor">Pseudo</label><input class="input" id="reviewAuthor" name="author" placeholder="Votre pseudo" required></div>' +
            '<div class="field"><label for="reviewGame">Jeu</label><select class="select" id="reviewGame" name="game">' +
              D.games.map(function (game) { return '<option value="' + game.slug + '">' + esc(game.name) + "</option>"; }).join("") +
            "</select></div>" +
          "</div>" +
          '<div class="field"><label for="reviewTitle">Titre</label><input class="input" id="reviewTitle" name="title" placeholder="Résumez votre expérience" required></div>' +
          '<div class="field"><label for="reviewText">Votre avis</label><textarea class="textarea" id="reviewText" name="text" placeholder="Ce qui vous a plu, ce qui pourrait être amélioré…" required></textarea></div>' +
          '<div class="notice">' + icon("info") + "<div>Votre avis sera publié après vérification de votre commande. Les données personnelles sont automatiquement masquées.</div></div>" +
          '<button class="btn btn-primary btn-full" type="submit">Publier mon avis ' + icon("send") + "</button>" +
        "</form>";

      M.openModal({ title: "Donner mon avis", subtitle: "Merci de partager votre expérience avec la communauté.", body: body });
      let rating = 5;
      const starsHost = document.querySelector("[data-star-input]");
      const paint = function () {
        starsHost.querySelectorAll("[data-star]").forEach(function (button) {
          button.classList.toggle("active", parseInt(button.dataset.star, 10) <= rating);
        });
      };
      starsHost.addEventListener("click", function (event) {
        const button = event.target.closest("[data-star]");
        if (!button) return;
        rating = parseInt(button.dataset.star, 10);
        paint();
      });
      paint();

      document.querySelector("[data-review-form]").addEventListener("submit", function (event) {
        event.preventDefault();
        const form = event.target;
        if (!form.checkValidity()) { form.reportValidity(); return; }
        const data = new FormData(form);
        extraReviews.unshift({
          game: data.get("game"),
          author: String(data.get("author")).trim(),
          rating: rating,
          title: String(data.get("title")).trim(),
          text: String(data.get("text")).trim(),
          date: "Aujourd’hui",
          verified: true,
          helpful: 0,
        });
        M.closeModal();
        M.toast("Avis publié", "Merci ! Votre avis est maintenant visible.");
        state.game = "all";
        state.sort = "recent";
        state.page = 1;
        sort.value = "recent";
        chips.forEach(function (chip) { chip.classList.toggle("active", chip.dataset.game === "all"); });
        draw();
      });
    };

    document.querySelector("[data-review-open]").addEventListener("click", openReviewModal);
    draw();
    H.setTitle("Avis vérifiés");
  };

  /* ============================================================
     CLASSEMENT
     ============================================================ */
  MP.leaderboard = function () {
    const podium = [D.providers[1], D.providers[0], D.providers[2]];
    const podiumRank = [2, 1, 3];

    const html =
      H.pageHero({
        breadcrumb: [{ label: "Classement" }],
        eyebrow: "Mise à jour quotidienne",
        title: "Le classement des <span class=\"gradient-text\">fournisseurs</span>.",
        lead: "Un score indépendant basé sur les avis vérifiés, la stabilité des builds, la vitesse des correctifs et la qualité du support.",
        side: '<span class="badge badge-green">' + icon("activity") + " 8 fournisseurs suivis</span>",
      }) +
      '<section class="leaderboard-page"><div class="container">' +
        '<div class="podium">' +
          podium.map(function (provider, index) {
            const rank = podiumRank[index];
            return (
              '<article class="podium-card' + (rank === 1 ? " first" : "") + ' reveal">' +
                (rank === 1 ? '<span class="podium-crown">' + icon("crown") + "</span>" : "") +
                '<span class="podium-avatar">' + esc(H.initials(provider.name)) + "</span>" +
                "<h3>" + esc(provider.name) + "</h3>" +
                "<p>" + esc(provider.desc) + "</p>" +
                '<div class="podium-stats">' +
                  "<span><strong>" + provider.score + "</strong>Score</span>" +
                  "<span><strong>" + provider.rating.toFixed(1).replace(".", ",") + "</strong>Note</span>" +
                  "<span><strong>" + num(provider.reviews) + "</strong>Avis</span>" +
                "</div>" +
              "</article>"
            );
          }).join("") +
        "</div>" +
        '<div class="section-head align-left" style="margin-bottom:22px">' +
          '<span class="eyebrow">Classement complet</span>' +
          "<h2>Tous les fournisseurs</h2>" +
          "<p>Le score Mizak Palace est recalculé chaque nuit à partir des données publiques et de nos tests internes.</p>" +
        "</div>" +
        '<div class="table-wrap"><table class="data-table leaderboard-table"><thead><tr>' +
          "<th>Rang</th><th>Fournisseur</th><th>Note</th><th>Avis</th><th>Produits</th><th>Tendance</th><th>Score</th>" +
        "</tr></thead><tbody>" +
          D.providers.map(function (provider, index) {
            const rank = index + 1;
            const trend = provider.trend === "up" ? '<span class="trend-up">' + icon("trending-up") + " +2</span>" : provider.trend === "down" ? '<span class="trend-down">' + icon("trending-down") + " -1</span>" : '<span class="trend-flat">' + icon("minus") + " stable</span>";
            return (
              "<tr>" +
                '<td data-label="Rang"><span class="rank-cell">' + (rank === 1 ? icon("crown") : "") + "#" + rank + "</span></td>" +
                '<td data-label="Fournisseur"><div class="provider-cell"><span class="leader-avatar">' + esc(H.initials(provider.name)) + '</span><div><strong>' + esc(provider.name) + "</strong><span>" + esc(provider.desc) + "</span></div></div></td>" +
                '<td data-label="Note"><strong>' + provider.rating.toFixed(1).replace(".", ",") + "</strong> " + M.stars(provider.rating) + "</td>" +
                '<td data-label="Avis">' + num(provider.reviews) + "</td>" +
                '<td data-label="Produits">' + provider.products + "</td>" +
                '<td data-label="Tendance">' + trend + "</td>" +
                '<td data-label="Score"><span class="badge ' + (provider.score >= 90 ? "badge-green" : provider.score >= 80 ? "badge-blue" : "badge-yellow") + '">' + provider.score + " / 100</span></td>" +
              "</tr>"
            );
          }).join("") +
        "</tbody></table></div>" +
        '<div class="review-note">' + icon("info") + "<div><strong>Méthodologie.</strong> 40 % avis clients, 25 % stabilité des builds, 20 % réactivité du support, 15 % transparence des mises à jour. Un fournisseur ne peut pas acheter sa place. <a href=\"a-propos.html\">En savoir plus</a>.</div></div>" +
      "</div></section>" +
      H.ctaPanel();

    H.render(html);
    H.setTitle("Classement des fournisseurs");
  };

  /* ============================================================
     STATUT
     ============================================================ */
  MP.status = function () {
    const incidents = [
      { title: "Correctif CS2 Lite en cours de déploiement", text: "Le build est en phase de test finale. Retour prévu aujourd’hui à 20:00 CET.", date: "Il y a 2 h", color: "var(--yellow)" },
      { title: "Maintenance planifiée — Rainbow Six", text: "BattlEye a déployé une mise à jour. Le bypass est en cours de mise à jour.", date: "Il y a 6 h", color: "var(--red)" },
      { title: "Mise à jour du loader 4.2.1", text: "Amélioration de la stabilité au lancement et réduction de l’utilisation mémoire.", date: "Hier", color: "var(--green)" },
    ];
    const visibleProducts = D.products.filter(function (p) { return p.visible !== false; });
    const totalProducts = visibleProducts.length;
    const available = visibleProducts.filter(function (p) { return p.status === "undetected"; }).length;
    const updating = visibleProducts.filter(function (p) { return p.status === "updating"; }).length;
    const maintenance = visibleProducts.filter(function (p) { return p.status === "maintenance"; }).length;
    const statusSummary = available + " produits sur " + totalProducts + " sont disponibles. " +
      (updating ? updating + (updating > 1 ? " mises à jour" : " mise à jour") + " en cours" : "") +
      (updating && maintenance ? " et " : "") +
      (maintenance ? maintenance + (maintenance > 1 ? " maintenances" : " maintenance") + " planifiée" : "") + ".";

    const html =
      H.pageHero({
        breadcrumb: [{ label: "Statut" }],
        eyebrow: "Temps réel",
        title: "Statut des <span class=\"gradient-text\">produits</span>.",
        lead: "Consultez la disponibilité, la dernière mise à jour et l’uptime de chaque produit. Les maintenances sont annoncées à l’avance sur Discord.",
        side: '<button class="btn btn-secondary" type="button" data-status-refresh>' + icon("refresh-cw") + " Actualiser</button>",
      }) +
      '<section class="status-page"><div class="container">' +
        '<div class="status-banner reveal">' +
          '<div class="status-banner-left"><span class="status-pulse">' + icon("activity") + "</span><div><h2>Services opérationnels</h2><p>" + statusSummary + "</p></div></div>" +
          '<div class="status-banner-meta">' +
            "<div><strong>99,7 %</strong>Uptime 30 jours</div>" +
            "<div><strong id=\"statusChecked\">À l’instant</strong>Dernière vérification</div>" +
            "<div><strong>" + (updating + maintenance) + "</strong>Produits en cours</div>" +
          "</div>" +
        "</div>" +
        '<div class="status-toolbar"><h2>Tous les produits</h2><span class="status-refresh-note" id="statusNote">Mise à jour automatique toutes les 60 secondes</span></div>' +
        '<div class="table-wrap"><table class="data-table status-table"><thead><tr><th>Produit</th><th>Statut</th><th>Dernière mise à jour</th><th>Uptime 30 j</th><th></th></tr></thead><tbody>' +
          visibleProducts.map(function (product) {
            const game = M.gameBySlug(product.game);
            const info = D.statusInfo[product.slug] || { lastUpdate: "—", uptime: 99 };
            return (
              "<tr>" +
                '<td data-label="Produit"><div class="status-product-name"><span class="cover-mini" style="--art:url(' + M.asset("assets/img/covers/" + game.slug + ".svg") + ');width:34px;height:40px"></span><div><strong>' + esc(product.name) + " " + esc(product.edition) + "</strong><span>" + esc(game.name) + "</span></div></div></td>" +
                '<td data-label="Statut">' + H.statusPill(product.status, product.slug) + "</td>" +
                '<td data-label="Dernière mise à jour">' + esc(info.lastUpdate) + "</td>" +
                '<td data-label="Uptime 30 j"><div class="uptime-bar"><i style="--u:' + info.uptime + '%"></i><span>' + String(info.uptime).replace(".", ",") + " %</span></div></td>" +
                '<td data-label="Détails"><a class="btn btn-ghost btn-sm" href="' + M.productUrl(product) + '">Détails ' + icon("arrow-right") + "</a></td>" +
              "</tr>"
            );
          }).join("") +
        "</tbody></table></div>" +
        '<div class="status-legend">' +
          '<span><i style="--c:var(--green)"></i> Indétecté</span>' +
          '<span><i style="--c:var(--yellow)"></i> Mise à jour</span>' +
          '<span><i style="--c:var(--red)"></i> Maintenance</span>' +
          '<span><i style="--c:var(--muted-2)"></i> Hors ligne</span>' +
        "</div>" +
        '<div class="section-head align-left" style="margin:52px 0 0"><span class="eyebrow">Incidents</span><h2>Dernières annonces</h2></div>' +
        '<div class="incident-list">' +
          incidents.map(function (incident) {
            return '<div class="incident"><span class="incident-dot" style="background:' + incident.color + ';box-shadow:0 0 10px ' + incident.color + '"></span><div><strong>' + esc(incident.title) + "</strong><p>" + esc(incident.text) + "</p></div><time>" + esc(incident.date) + "</time></div>";
          }).join("") +
        "</div>" +
        '<div class="notice notice--accent mt-32">' + icon("discord") + '<div><strong>Alertes en direct.</strong> Rejoignez le Discord et activez le rôle <em>Statut</em> pour être notifié dès qu’un produit passe en maintenance ou revient en ligne. <a href="https://' + D.config.discord + '" target="_blank" rel="noopener">Rejoindre le serveur</a>.</div></div>' +
      "</div></section>";

    H.render(html);
    H.setTitle("Statut des produits");

    const refresh = document.querySelector("[data-status-refresh]");
    if (refresh) {
      refresh.addEventListener("click", function () {
        const now = new Date();
        const stamp = now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
        document.getElementById("statusChecked").textContent = stamp;
        document.getElementById("statusNote").textContent = "Vérifié manuellement à " + stamp;
        M.toast("Statut actualisé", "Les données ont été récupérées à " + stamp + ".");
      });
    }
  };

  /* ============================================================
     SUPPORT
     ============================================================ */
  MP.support = function () {
    const html =
      '<section class="support-page"><div class="container">' +
        '<div class="support-search-wrap">' +
          '<span class="eyebrow">Centre d’aide</span>' +
          "<h1>Comment pouvons-nous <span class=\"gradient-text\">vous aider</span> ?</h1>" +
          "<p>Recherchez une réponse parmi nos 44 articles, ou contactez directement l’équipe support.</p>" +
          '<div class="support-search">' +
            '<div class="input-icon">' + icon("search") + '<input class="input" type="search" id="supportSearch" placeholder="Rechercher : installation, clé, remboursement…" aria-label="Rechercher dans l’aide"></div>' +
            '<button class="btn btn-primary" type="button" data-support-search>Rechercher</button>' +
          "</div>" +
        "</div>" +
        '<div class="support-cats">' +
          D.supportCats.map(function (cat) {
            return (
              '<button class="support-cat" type="button" data-support-cat="' + esc(cat.title) + '">' +
                '<span class="feature-icon">' + icon(cat.icon) + "</span>" +
                "<h3>" + esc(cat.title) + "</h3>" +
                "<p>" + esc(cat.desc) + "</p>" +
                "<span>" + esc(cat.count) + " " + icon("arrow-right") + "</span>" +
              "</button>"
            );
          }).join("") +
        "</div>" +
        '<div class="support-layout">' +
          '<div class="support-faq">' +
            "<h2>Questions fréquentes</h2>" +
            H.faqAccordion(D.faqs, true) +
            '<div id="faqEmpty" hidden>' + H.emptyState("search", "Aucun résultat", "Essayez un autre mot-clé ou contactez le support.", "") + "</div>" +
          "</div>" +
          '<aside class="support-contact">' +
            "<h3>Contacter le support</h3>" +
            "<p>Réponse moyenne en moins de 15 minutes, 24 h/24 et 7 j/7.</p>" +
            '<form class="form-grid" data-demo-form data-success="Votre ticket a été créé. Un agent vous répond sur Discord ou par e-mail.">' +
              '<div class="field span-2"><label for="supportEmail">Adresse e-mail</label><input class="input" id="supportEmail" type="email" name="email" placeholder="votre@email.com" required></div>' +
              '<div class="field span-2"><label for="supportSubject">Sujet</label><select class="select" id="supportSubject" name="subject"><option>Problème d’installation</option><option>Clé ou activation</option><option>Paiement & facturation</option><option>Remboursement</option><option>Autre demande</option></select></div>' +
              '<div class="field span-2"><label for="supportMessage">Message</label><textarea class="textarea" id="supportMessage" name="message" placeholder="Décrivez votre problème avec le plus de détails possible…" required></textarea></div>' +
              '<div class="field span-2"><button class="btn btn-primary" type="submit">Envoyer le message ' + icon("send") + "</button></div>" +
            "</form>" +
            '<div class="notice">' + icon("info") + "<div>Pour une réponse plus rapide, indiquez votre numéro de commande et votre pseudo Discord.</div></div>" +
            '<a class="discord-card" href="https://' + D.config.discord + '" target="_blank" rel="noopener">' +
              '<span class="discord-icon">' + M.brandIcon("discord") + "</span>" +
              "<div><strong>Discord MIZAK PALACE</strong><span>12 400 membres · support en direct</span></div>" +
              icon("arrow-up-right") +
            "</a>" +
            '<div class="response">' + icon("check-circle") + " Temps de réponse moyen : 12 minutes</div>" +
          "</aside>" +
        "</div>" +
      "</div></section>" +
      H.ctaPanel();

    H.render(html);
    H.setTitle("Support & aide");

    const input = document.getElementById("supportSearch");
    const items = function () { return Array.prototype.slice.call(document.querySelectorAll(".support-faq .accordion-item")); };
    const empty = document.getElementById("faqEmpty");

    const filterFaq = function () {
      const query = input.value.trim().toLowerCase();
      let visible = 0;
      items().forEach(function (item) {
        const match = !query || item.textContent.toLowerCase().indexOf(query) !== -1;
        item.hidden = !match;
        if (match) visible++;
      });
      if (empty) empty.hidden = visible > 0;
      if (query && visible) {
        document.querySelector(".support-faq").scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };

    input.addEventListener("input", filterFaq);
    document.querySelector("[data-support-search]").addEventListener("click", filterFaq);
    document.querySelectorAll("[data-support-cat]").forEach(function (button) {
      button.addEventListener("click", function () {
        input.value = button.dataset.supportCat;
        filterFaq();
      });
    });
  };

  /* ============================================================
     À PROPOS
     ============================================================ */
  MP.about = function () {
    const html =
      '<section class="about-page">' +
        '<div class="about-hero"><div class="container"><div class="about-hero-grid">' +
          '<div class="reveal-left">' +
            '<span class="eyebrow">Depuis 2018</span>' +
            "<h1>Nous construisons les outils que nous <span class=\"gradient-text\">voulons utiliser</span>.</h1>" +
            "<p>MIZAK PALACE est né d’une frustration simple : les cheats de l’époque étaient chers, instables et vendus par des intermédiaires injoignables. Nous avons décidé de développer les nôtres, de les tester publiquement et d’assumer chaque mise à jour.</p>" +
            '<div class="hero-actions" style="justify-content:flex-start">' +
              '<a class="btn btn-primary" href="catalogue.html">Découvrir nos produits ' + icon("arrow-right") + "</a>" +
              '<a class="btn btn-secondary" href="https://' + D.config.discord + '" target="_blank" rel="noopener">' + icon("discord") + " Rejoindre le Discord</a>" +
            "</div>" +
            '<div class="about-stats">' +
              [["8+", "années"], ["100 K+", "commandes"], ["1 888", "avis vérifiés"], ["24/7", "support"]].map(function (row) {
                return '<div class="about-stat"><strong>' + row[0] + "</strong><span>" + row[1] + "</span></div>";
              }).join("") +
            "</div>" +
          "</div>" +
          '<div class="about-visual reveal-right">' +
            '<div class="about-ring"></div>' +
            M.coverArt("cs2", { title: "MIZAK PALACE", badge: "Est. 2018", badgeTone: "accent" }) +
          "</div>" +
        "</div></div></div>" +

        '<div class="container">' +
          '<div class="split" style="margin-bottom:80px">' +
            '<div class="split-copy">' +
              '<span class="eyebrow">Notre mission</span>' +
              "<h2>Rendre la triche… transparente.</h2>" +
              "<p>Nous ne prétendons pas que c’est sans risque. Nous promettons en revanche de dire la vérité sur l’état de nos produits, de rembourser quand nous échouons et de ne jamais vendre une clé que nous n’utiliserions pas nous-mêmes.</p>" +
              "<p>Chaque build passe par trois étapes : développement interne, test sur serveurs réels, puis publication. Si un produit n’est pas stable, il passe en maintenance et les licences sont prolongées.</p>" +
              '<ul class="split-list">' +
                "<li>" + icon("check-circle") + " Aucun revendeur tiers : vous parlez directement aux développeurs.</li>" +
                "<li>" + icon("check-circle") + " Statut public, historique des incidents et uptime mesuré.</li>" +
                "<li>" + icon("check-circle") + " Remboursement sous 48 h si nous ne parvenons pas à résoudre un problème.</li>" +
              "</ul>" +
            "</div>" +
            '<div class="split-visual reveal-right">' +
              M.coverArt("valorant", { title: "TRANSPARENCE", badge: "Notre engagement" }) +
              '<div class="floating-card fc-a"><span class="fc-icon">' + icon("shield-check") + '</span><div><strong>0 clé revendue</strong><span>100 % direct éditeur</span></div></div>' +
              '<div class="floating-card fc-b"><span class="fc-icon">' + icon("headset") + '</span><div><strong>12 min</strong><span>réponse moyenne</span></div></div>' +
            "</div>" +
          "</div>" +

          '<div class="section-head align-left"><span class="eyebrow">Notre histoire</span><h2>Huit ans d’itérations.</h2><p>Les dates qui ont façonné MIZAK PALACE.</p></div>' +
          '<div class="timeline">' +
            [
              ["2018", "Premiers pas", "Un loader expérimental pour CS:GO, partagé avec une communauté de 200 joueurs. Les premiers retours deviennent notre feuille de route."],
              ["2021", "Le passage au kernel", "Réécriture complète du bypass. MIZAK PALACE devient l’un des premiers fournisseurs à publier un statut public de ses produits."],
              ["2023", "MIZAK PALACE", "Lancement de notre bot Discord et de l’espace client unifié : clés, licences, tickets et commandes au même endroit."],
              ["2026", "161 jeux couverts", "Une équipe de 14 personnes, 798 produits suivis et plus de 100 000 commandes livrées."],
            ].map(function (row) {
              return '<div class="timeline-item"><span class="timeline-year">' + row[0] + "</span><div><h3>" + row[1] + "</h3><p>" + row[2] + "</p></div></div>";
            }).join("") +
          "</div>" +

          '<div class="section-head align-left" style="margin-top:80px"><span class="eyebrow">Nos valeurs</span><h2>Ce qui ne se négocie pas.</h2></div>' +
          '<div class="values-grid">' +
            [
              ["01", "Transparence radicale", "Nous publions les maintenances, les échecs et les remboursements. Un produit en difficulté reste visible, avec un statut clair."],
              ["02", "Sécurité avant tout", "Aucune donnée bancaire stockée, clés chiffrées, accès support limité et journalisé. La sécurité de nos clients passe avant les ventes."],
              ["03", "Communauté d’abord", "Les fonctionnalités sont votées sur Discord. Les beta-testeurs reçoivent les builds en avance et sont rémunérés en licences."],
            ].map(function (value) {
              return '<article class="value-card reveal"><span class="value-num">' + value[0] + "</span><h3>" + value[1] + "</h3><p>" + value[2] + "</p></article>";
            }).join("") +
          "</div>" +

          '<div class="section-head align-left" style="margin-top:80px"><span class="eyebrow">L’équipe</span><h2>Des joueurs, pas des vendeurs.</h2></div>' +
          '<div class="team-grid">' +
            [
              ["Nox", "Fondateur & lead dev", "NO"],
              ["Aria", "Développeuse kernel", "AR"],
              ["Kaze", "Responsable support", "KZ"],
              ["Lumen", "Sécurité & anti-cheat", "LU"],
            ].map(function (member) {
              return '<article class="team-card reveal"><span class="team-avatar">' + member[2] + "</span><h3>" + member[0] + "</h3><span>" + member[1] + "</span></article>";
            }).join("") +
          "</div>" +
        "</div>" +
      "</section>" +
      H.ctaPanel();

    H.render(html);
    H.setTitle("À propos");
  };

  /* ============================================================
     BLOG
     ============================================================ */
  MP.blog = function () {
    const categories = [];
    D.posts.forEach(function (post) {
      if (categories.indexOf(post.category) === -1) categories.push(post.category);
    });
    const featured = D.posts.find(function (post) { return post.featured; }) || D.posts[0];
    const others = D.posts.filter(function (post) { return post.slug !== featured.slug; });

    const html =
      H.pageHero({
        breadcrumb: [{ label: "Blog" }],
        eyebrow: "Guides & analyses",
        title: "Le journal <span class=\"gradient-text\">MIZAK PALACE</span>.",
        lead: "Réglages, sécurité, coulisses et mises à jour : tout ce que nous apprenons en testant nos builds, partagé sans filtre.",
      }) +
      '<section class="blog-page"><div class="container">' +
        '<article class="blog-featured reveal" id="featuredPost">' +
          '<div class="blog-featured-art" style="--art:url(' + M.asset("assets/img/blog/" + featured.art + ".svg") + ')"></div>' +
          '<div class="blog-featured-copy">' +
            '<span class="badge badge-accent">' + esc(featured.category) + "</span>" +
            "<h2>" + esc(featured.title) + "</h2>" +
            "<p>" + esc(featured.excerpt) + "</p>" +
            '<div class="blog-meta"><span>' + esc(featured.author) + '</span><span class="dot"></span><span>' + esc(featured.date) + '</span><span class="dot"></span><span>' + esc(featured.read) + "</span></div>" +
            '<a class="btn btn-primary" href="article.html?slug=' + encodeURIComponent(featured.slug) + '">Lire l’article ' + icon("arrow-right") + "</a>" +
          "</div>" +
        "</article>" +
        '<div class="blog-toolbar">' +
          "<h2>Derniers articles</h2>" +
          '<div class="reviews-toolbar" style="margin:0">' +
            '<button class="filter-chip active" type="button" data-blog-cat="all">Tous</button>' +
            categories.map(function (category) { return '<button class="filter-chip" type="button" data-blog-cat="' + esc(category) + '">' + esc(category) + "</button>"; }).join("") +
          "</div>" +
        "</div>" +
        '<div class="blog-grid" id="blogGrid">' + others.map(H.blogCard).join("") + "</div>" +
        '<div class="center mt-32" id="blogEmpty" hidden>' + H.emptyState("file-text", "Aucun article dans cette catégorie", "Revenez bientôt : nous publions plusieurs articles par mois.", "") + "</div>" +
      "</div></section>" +
      '<section class="section-sm"><div class="container">' + H.newsletter() + "</div></section>" +
      H.ctaPanel();

    H.render(html);
    H.setTitle("Blog & guides");

    const grid = document.getElementById("blogGrid");
    const empty = document.getElementById("blogEmpty");
    const featuredHost = document.getElementById("featuredPost");
    const chips = document.querySelectorAll("[data-blog-cat]");

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        chips.forEach(function (other) { other.classList.toggle("active", other === chip); });
        const category = chip.dataset.blogCat;
        const list = category === "all" ? others : others.filter(function (post) { return post.category === category; });
        grid.innerHTML = list.map(H.blogCard).join("");
        empty.hidden = list.length > 0;
        featuredHost.hidden = category !== "all" && featured.category !== category;
        M.initReveal();
      });
    });
  };

  /* ============================================================
     ARTICLE
     ============================================================ */
  MP.article = function () {
    const slug = H.qs("slug");
    const post = D.posts.find(function (item) { return item.slug === slug; }) || D.posts[0];
    if (!post) {
      H.render(H.emptyState("file-text", "Article introuvable", "Cet article n’existe pas ou a été déplacé.", '<a class="btn btn-primary" href="blog.html">Retour au blog</a>'));
      return;
    }

    const headings = [];
    const regex = /<h2 id="([^"]+)"[^>]*>(.*?)<\/h2>/g;
    let match;
    while ((match = regex.exec(post.content))) {
      headings.push({ id: match[1], title: match[2].replace(/<[^>]+>/g, "") });
    }

    const related = D.posts.filter(function (item) { return item.slug !== post.slug; }).slice(0, 3);
    const shareUrl = encodeURIComponent(window.location.href);
    const shareTitle = encodeURIComponent(post.title);

    const html =
      '<article class="article-page">' +
        '<div class="article-hero"><div class="container">' +
          '<div class="article-hero-inner">' +
            '<a class="badge badge-accent" href="blog.html">' + esc(post.category) + "</a>" +
            "<h1>" + esc(post.title) + "</h1>" +
            '<div class="blog-meta"><span>' + esc(post.author) + '</span><span class="dot"></span><span>' + esc(post.date) + '</span><span class="dot"></span><span>' + esc(post.read) + " de lecture</span></div>" +
          "</div>" +
          '<div class="article-cover" style="--art:url(' + M.asset("assets/img/blog/" + post.art + ".svg") + ')"></div>' +
        "</div></div>" +
        '<div class="container">' +
          '<div class="article-layout">' +
            '<div class="article-body">' +
              '<div class="prose">' + post.content + "</div>" +
              '<div class="author-card">' +
                '<span class="review-avatar">' + esc(H.initials(post.author)) + "</span>" +
                "<div><strong>" + esc(post.author) + "</strong><span>Équipe éditoriale MIZAK PALACE · " + esc(post.category) + "</span></div>" +
              "</div>" +
            "</div>" +
            '<aside class="article-toc">' +
              "<h4>Au sommaire</h4>" +
              (headings.length ? headings.map(function (heading) { return '<a href="#' + heading.id + '">' + esc(heading.title) + "</a>"; }).join("") : '<a href="#">Introduction</a>') +
              '<div class="share">' +
                '<a href="https://twitter.com/intent/tweet?url=' + shareUrl + '&text=' + shareTitle + '" target="_blank" rel="noopener" aria-label="Partager sur X">' + M.brandIcon("x-social") + "</a>" +
                '<a href="https://t.me/share/url?url=' + shareUrl + '" target="_blank" rel="noopener" aria-label="Partager sur Telegram">' + M.brandIcon("telegram") + "</a>" +
                '<a href="https://' + D.config.discord + '" target="_blank" rel="noopener" aria-label="Rejoindre Discord">' + M.brandIcon("discord") + "</a>" +
                '<a href="#" data-copy="' + esc(window.location.href) + '" aria-label="Copier le lien">' + icon("copy") + "</a>" +
              "</div>" +
            "</aside>" +
          "</div>" +
          '<div class="article-related">' +
            "<h2>À lire ensuite</h2>" +
            '<div class="blog-grid">' + related.map(H.blogCard).join("") + "</div>" +
          "</div>" +
        "</div>" +
      "</article>" +
      H.newsletter();

    H.render(html);
    H.setTitle(post.title);

    document.querySelectorAll(".article-toc a[href^='#']").forEach(function (link) {
      link.addEventListener("click", function (event) {
        const target = document.getElementById(link.getAttribute("href").slice(1));
        if (target) {
          event.preventDefault();
          target.scrollIntoView({ behavior: "smooth", block: "start" });
          history.replaceState({}, "", link.getAttribute("href"));
        }
      });
    });
  };

  /* ============================================================
     PAGES LÉGALES
     ============================================================ */
  const legalDocs = {
    cgv: {
      title: "Conditions générales de vente",
      updated: "Dernière mise à jour : 12 novembre 2026",
      sections: [
        ["objet", "1. Objet", "<p>Les présentes conditions régissent la vente de licences numériques de logiciels édités par MIZAK PALACE. Toute commande implique l’acceptation sans réserve de ces conditions. Les produits sont réservés aux personnes majeures et à un usage strictement personnel.</p>"],
        ["produits", "2. Produits et licences", "<p>Chaque licence est nominative, liée à une machine (HWID) et non transférable. Une licence donne accès au loader, aux mises à jour et au support pendant la durée choisie. La durée commence à la première activation et non à la date d’achat.</p><ul><li>Licence 1 jour : 24 heures à compter de l’activation.</li><li>Licence 7 jours : 7 × 24 heures.</li><li>Licence 30 jours : 30 × 24 heures.</li><li>Licence à vie : valable tant que le produit est maintenu par MIZAK PALACE.</li></ul>"],
        ["prix", "3. Prix et paiement", "<p>Les prix sont affichés en euros, toutes taxes comprises. Le paiement est exigible immédiatement. Nous acceptons les cartes bancaires, PayPal et les cryptomonnaies via des prestataires sécurisés. Aucune donnée bancaire n’est stockée sur nos serveurs.</p><p>Les codes promotionnels sont cumulables dans la limite d’un code par commande et ne sont pas rétroactifs.</p>"],
        ["livraison", "4. Livraison numérique", "<p>La clé est délivrée immédiatement après validation du paiement, dans l’espace client et par e-mail. En cas de retard supérieur à 30 minutes, contactez le support. Aucun envoi physique n’est effectué.</p>"],
        ["retractation", "5. Droit de rétractation", "<p>Conformément à l’article L221-28 du Code de la consommation, le droit de rétractation ne s’applique pas aux contenus numériques fournis immédiatement après l’achat. Toutefois, MIZAK PALACE applique une garantie commerciale : si le produit ne fonctionne pas et que le support ne parvient pas à le résoudre sous 48 heures, la commande est remboursée intégralement.</p>"],
        ["responsabilite", "6. Responsabilité et risques", "<p>L’utilisation d’un logiciel de triche peut entraîner la suspension ou le bannissement du compte de jeu. MIZAK PALACE ne peut être tenu responsable des sanctions appliquées par un éditeur ni des dommages indirects. Le client reconnaît utiliser le produit à ses propres risques et en conformité avec les lois applicables.</p>"],
        ["support", "7. Support et mises à jour", "<p>Le support est disponible 24/7 via ticket ou Discord. Les maintenances liées aux mises à jour des anti-cheats sont incluses. Pendant une maintenance, la licence est prolongée automatiquement du temps d’indisponibilité constaté.</p>"],
        ["litiges", "8. Droit applicable", "<p>Les présentes conditions sont soumises au droit français. En cas de litige, une solution amiable sera recherchée avant toute action judiciaire. Les tribunaux compétents sont ceux du ressort du siège de MIZAK PALACE.</p>"],
      ],
    },
    confidentialite: {
      title: "Politique de confidentialité",
      updated: "Dernière mise à jour : 12 novembre 2026",
      sections: [
        ["collecte", "1. Données collectées", "<p>Nous collectons uniquement les données nécessaires à la fourniture du service : adresse e-mail, pseudo, identifiant Discord, historique de commandes, identifiant matériel (HWID) et journaux techniques.</p><ul><li>Données de compte : e-mail, pseudo, mot de passe chiffré.</li><li>Données de commande : produit, durée, montant, statut.</li><li>Données techniques : HWID, version du loader, journaux d’erreurs.</li></ul>"],
        ["usage", "2. Utilisation des données", "<p>Vos données servent à activer votre licence, sécuriser votre compte, répondre à vos demandes et vous informer des mises à jour. Nous ne vendons ni ne louons vos données à des tiers.</p>"],
        ["conservation", "3. Durée de conservation", "<p>Les données de compte sont conservées tant que le compte est actif, puis 12 mois après la dernière connexion. Les journaux techniques sont conservés 90 jours. Les données de facturation sont conservées 10 ans conformément aux obligations comptables.</p>"],
        ["partage", "4. Partage", "<p>Les données peuvent être transmises à nos prestataires de paiement et d’hébergement, uniquement pour l’exécution du service. Ces prestataires sont liés par des engagements de confidentialité et de sécurité.</p>"],
        ["droits", "5. Vos droits", "<p>Conformément au RGPD, vous disposez d’un droit d’accès, de rectification, d’effacement, de limitation et d’opposition. Écrivez à <a href=\"mailto:support@mizak.gg\">support@mizak.gg</a>. Une réponse est apportée sous 30 jours.</p>"],
        ["cookies", "6. Cookies et traceurs", "<p>Le site utilise uniquement des cookies techniques nécessaires au panier, à la session et à la mémorisation de vos préférences. Aucun cookie publicitaire n’est déposé. Vous pouvez les supprimer à tout moment depuis votre navigateur.</p>"],
      ],
    },
    mentions: {
      title: "Mentions légales",
      updated: "Dernière mise à jour : 12 novembre 2026",
      sections: [
        ["editeur", "1. Éditeur du site", "<p>MIZAK PALACE — société de droit français. Siège social : 18 rue des Lilas, 75011 Paris. Contact : <a href=\"mailto:support@mizak.gg\">support@mizak.gg</a>. Directeur de la publication : Nox, fondateur.</p>"],
        ["hebergement", "2. Hébergement", "<p>Le site est hébergé par un prestataire européen conforme au RGPD. Les serveurs sont situés dans l’Union européenne. Les coordonnées complètes de l’hébergeur sont disponibles sur demande.</p>"],
        ["propriete", "3. Propriété intellectuelle", "<p>L’ensemble des contenus (textes, visuels, logos, code, loader) est la propriété exclusive de MIZAK PALACE. Toute reproduction, diffusion ou modification sans autorisation écrite est interdite. Les marques et logos des jeux cités appartiennent à leurs éditeurs respectifs.</p>"],
        ["donnees", "4. Données personnelles", "<p>Le traitement des données est décrit dans notre <a href=\"confidentialite.html\">politique de confidentialité</a>. Pour exercer vos droits, contactez le délégué à la protection des données à l’adresse support@mizak.gg.</p>"],
        ["responsabilite", "5. Limitation de responsabilité", "<p>MIZAK PALACE s’efforce d’assurer l’exactitude des informations publiées, sans garantir l’absence d’erreur. Les liens externes ne sauraient engager notre responsabilité. L’utilisation des produits est soumise aux CGV.</p>"],
        ["contact", "6. Contact", "<p>Pour toute question légale : <a href=\"mailto:support@mizak.gg\">support@mizak.gg</a>. Pour une réclamation : formulaire de contact du support, rubrique « Autre demande ».</p>"],
      ],
    },
  };

  MP.legal = function () {
    const key = document.body.dataset.legal || "cgv";
    const doc = legalDocs[key] || legalDocs.cgv;

    const html =
      H.pageHero({
        breadcrumb: [{ label: doc.title }],
        eyebrow: "Informations légales",
        title: doc.title,
        lead: "Des règles claires, sans petites lignes cachées. Si vous avez une question, le support répond sous 24 h.",
      }) +
      '<section class="section"><div class="container">' +
        '<div class="legal-layout">' +
          '<aside class="legal-toc"><h4>Sommaire</h4>' +
            doc.sections.map(function (section) { return '<a href="#' + section[0] + '">' + esc(section[1]) + "</a>"; }).join("") +
          "</aside>" +
          '<div class="prose"><p class="legal-updated">' + esc(doc.updated) + "</p>" +
            doc.sections.map(function (section) { return '<h2 id="' + section[0] + '">' + esc(section[1]) + "</h2>" + section[2]; }).join("") +
            '<div class="notice notice--accent mt-32">' + icon("info") + "<div><strong>Une question ?</strong> Écrivez-nous à <a href=\"mailto:" + D.config.email + "\">" + D.config.email + "</a> ou ouvrez un ticket depuis la page <a href=\"support.html\">Support</a>.</div></div>" +
          "</div>" +
        "</div>" +
      "</div></section>";

    H.render(html);
    H.setTitle(doc.title);
  };

  /* ============================================================
     404
     ============================================================ */
  MP.error = function () {
    H.render(
      '<section class="error-page"><div class="container"><div class="error-content">' +
        '<span class="badge badge-red">' + icon("alert") + " Erreur 404</span>" +
        "<h1>Perdu<span class=\"accent-text\">.</span></h1>" +
        "<p>Cette page n’existe pas, a été déplacée ou n’a jamais été construite. Pas de panique : votre prochain cheat est à un clic.</p>" +
        '<div class="error-actions">' +
          '<a class="btn btn-primary" href="index.html">' + icon("home") + " Retour à l’accueil</a>" +
          '<a class="btn btn-secondary" href="catalogue.html">Explorer le catalogue ' + icon("arrow-right") + "</a>" +
        "</div>" +
        '<div class="error-links">' +
          '<a class="btn btn-ghost btn-sm" href="support.html">Support</a>' +
          '<a class="btn btn-ghost btn-sm" href="statut.html">Statut</a>' +
          '<a class="btn btn-ghost btn-sm" href="blog.html">Blog</a>' +
        "</div>" +
      "</div></div></section>"
    );
    H.setTitle("Page introuvable");
  };
})();
