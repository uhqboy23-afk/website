/* ============================================================
   MIZAK — page runtime & composants partagés
   ============================================================ */

(function () {
  "use strict";

  const M = window.MZK;
  if (!M) return;

  const D = M.D;
  const esc = M.esc;
  const icon = M.icon;
  const money = M.money;
  const num = M.num;
  const MP = (window.MIZAK_PAGES = window.MIZAK_PAGES || {});

  /* ------------------------------------------------------------
     Utilitaires
     ------------------------------------------------------------ */
  function qs(name, fallback) {
    const params = new URLSearchParams(window.location.search);
    return params.get(name) || fallback || "";
  }

  function root() {
    return document.querySelector("[data-page-root]");
  }

  function render(html) {
    const host = root();
    if (host) host.innerHTML = html;
    refresh();
    return host;
  }

  function refresh() {
    if (M.initReveal) M.initReveal();
    if (M.initCounters) M.initCounters();
  }

  function initials(name) {
    return String(name || "?")
      .replace(/[^A-Za-zÀ-ÿ0-9 ]/g, "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(function (part) { return part.charAt(0).toUpperCase(); })
      .join("");
  }

  function setTitle(title) {
    document.title = title + " — MIZAK PALACE";
  }

  function stars(rating) {
    return M.stars(rating);
  }

  function statusPill(status, slug) {
    return '<span class="status status--' + status + '"' + (slug ? ' data-product-status="' + esc(slug) + '"' : "") + ">" + M.statusLabel(status) + "</span>";
  }

  function breadcrumb(items) {
    return (
      '<nav class="breadcrumb" aria-label="Fil d’Ariane">' +
        '<a href="index.html">Accueil</a>' +
        items.map(function (item) {
          return icon("chevron-right") + (item.href ? '<a href="' + item.href + '">' + esc(item.label) + "</a>" : '<span class="current">' + esc(item.label) + "</span>");
        }).join("") +
      "</nav>"
    );
  }

  function pageHero(opts) {
    return (
      '<section class="page-hero">' +
        '<div class="container">' +
          '<div class="page-hero-inner">' +
            "<div>" +
              (opts.breadcrumb ? breadcrumb(opts.breadcrumb) : "") +
              (opts.eyebrow ? '<span class="eyebrow">' + esc(opts.eyebrow) + "</span>" : "") +
              "<h1>" + opts.title + "</h1>" +
              (opts.lead ? "<p>" + opts.lead + "</p>" : "") +
            "</div>" +
            (opts.side ? '<div class="page-hero-side">' + opts.side + "</div>" : "") +
          "</div>" +
        "</div>" +
      "</section>"
    );
  }

  function sectionHead(opts) {
    return (
      '<div class="section-head' + (opts.align === "left" ? " align-left" : "") + '">' +
        (opts.eyebrow ? '<span class="eyebrow">' + esc(opts.eyebrow) + "</span>" : "") +
        "<h2>" + opts.title + "</h2>" +
        (opts.lead ? "<p>" + opts.lead + "</p>" : "") +
      "</div>"
    );
  }

  function reviewCard(review, gameName) {
    return (
      '<article class="review-card reveal">' +
        '<div class="review-top">' + stars(review.rating) + '<span class="review-date">' + esc(review.date) + "</span></div>" +
        "<h3>" + esc(review.title) + "</h3>" +
        '<p class="review-text">' + esc(review.text) + "</p>" +
        '<div class="review-foot">' +
          '<span class="review-avatar">' + esc(initials(review.author)) + "</span>" +
          '<div class="review-author"><strong>' + esc(review.author) + (review.verified ? icon("check-circle") : "") + "</strong><span>Achat vérifié</span></div>" +
          '<span class="review-game">' + esc(gameName || "MIZAK PALACE") + "</span>" +
        "</div>" +
      "</article>"
    );
  }

  function blogCard(post) {
    return (
      '<article class="blog-card reveal">' +
        '<a class="blog-card-art" href="article.html?slug=' + encodeURIComponent(post.slug) + '" style="--art:url(' + M.asset("assets/img/blog/" + post.art + ".svg") + ')" aria-label="' + esc(post.title) + '">' +
          '<span class="badge">' + esc(post.category) + "</span>" +
        "</a>" +
        '<div class="blog-card-body">' +
          '<div class="blog-meta"><span>' + esc(post.date) + '</span><span class="dot"></span><span>' + esc(post.read) + "</span></div>" +
          "<h3><a href=\"article.html?slug=" + encodeURIComponent(post.slug) + "\">" + esc(post.title) + "</a></h3>" +
          "<p>" + esc(post.excerpt) + "</p>" +
          '<div class="blog-meta"><span>' + esc(post.author) + '</span><span class="dot"></span><span>Lire l’article</span></div>' +
        "</div>" +
      "</article>"
    );
  }

  function leaderCard(provider, rank) {
    const first = rank === 1;
    return (
      '<article class="leader-card reveal' + (first ? " is-first" : "") + '">' +
        '<div class="leader-top">' +
          '<span class="leader-rank">' + (first ? icon("crown") : "") + "#" + rank + "</span>" +
          '<span class="leader-avatar">' + esc(initials(provider.name)) + "</span>" +
          '<div class="leader-identity"><strong>' + esc(provider.name) + "</strong><span>" + esc(provider.desc) + "</span></div>" +
        "</div>" +
        '<div class="leader-body">' +
          "<div>" +
            '<span class="leader-score-label">Score Mizak Palace</span>' +
            '<div class="leader-rating">' + icon("star") + provider.rating.toFixed(1).replace(".", ",") + " · " + num(provider.reviews) + " avis</div>" +
            '<div class="leader-products">' + provider.products + " produits suivis</div>" +
          "</div>" +
          M.scoreRing(provider.score) +
        "</div>" +
      "</article>"
    );
  }

  function faqAccordion(items, single) {
    return (
      '<div class="accordion"' + (single ? " data-single" : "") + ">" +
        items.map(function (item, i) {
          return (
            '<div class="accordion-item' + (i === 0 ? " open" : "") + '">' +
              '<button class="accordion-trigger" type="button" aria-expanded="' + (i === 0 ? "true" : "false") + '">' +
                "<span>" + esc(item.q) + "</span>" +
                '<span class="acc-icon">' + icon("plus") + "</span>" +
              "</button>" +
              '<div class="accordion-panel"><div><p>' + item.a + "</p></div></div>" +
            "</div>"
          );
        }).join("") +
      "</div>"
    );
  }

  function newsletter() {
    return (
      '<div class="newsletter reveal">' +
        '<div class="newsletter-copy">' +
          '<span class="eyebrow">Newsletter</span>' +
          "<h3>Les meilleures offres, avant tout le monde.</h3>" +
          "<p>Un e-mail par semaine : nouveautés, correctifs et codes promo exclusifs.</p>" +
        "</div>" +
        '<form class="newsletter-form" data-newsletter>' +
          '<input class="input" type="email" name="email" placeholder="votre@email.com" aria-label="Adresse e-mail" required>' +
          '<button class="btn btn-primary" type="submit">S’inscrire ' + icon("arrow-right") + "</button>" +
        "</form>" +
      "</div>"
    );
  }

  function ctaPanel() {
    return (
      '<section class="section">' +
        '<div class="container">' +
          '<div class="cta-panel reveal">' +
            '<div class="cta-panel-copy">' +
              '<span class="eyebrow">Prêt à jouer ?</span>' +
              "<h2>Votre prochaine partie commence ici.</h2>" +
              "<p>Choisissez votre jeu, recevez votre clé instantanément et profitez d’un support 24/7. Plus de 100 000 joueurs nous font déjà confiance.</p>" +
              '<div class="cta-panel-actions">' +
                '<a class="btn btn-primary" href="catalogue.html">Explorer le catalogue ' + icon("arrow-right") + "</a>" +
                '<a class="btn btn-secondary" href="https://' + D.config.discord + '" target="_blank" rel="noopener">Rejoindre le Discord ' + icon("discord") + "</a>" +
              "</div>" +
            "</div>" +
            '<div class="cta-panel-visual">' +
              '<div class="cta-orbit">' + M.logoMark + '<span class="orb"></span><span class="orb"></span><span class="orb"></span></div>' +
            "</div>" +
          "</div>" +
        "</div>" +
      "</section>"
    );
  }

  function promoStrip() {
    return (
      '<div class="promo-strip">' +
        icon("gift") +
        "<span>Code <strong>MIZAK10</strong> — 10 % de réduction sur votre première commande.</span>" +
        '<a href="catalogue.html">En profiter ' + icon("arrow-right") + "</a>" +
      "</div>"
    );
  }

  function emptyState(iconName, title, text, action) {
    return (
      '<div class="empty-state">' +
        '<div class="empty-icon">' + icon(iconName) + "</div>" +
        "<h3>" + esc(title) + "</h3>" +
        "<p>" + esc(text) + "</p>" +
        (action || "") +
      "</div>"
    );
  }

  function productGrid(list, cols) {
    return '<div class="products-grid' + (cols === 3 ? " cols-3" : "") + '">' + list.map(M.productCard).join("") + "</div>";
  }

  function gameName(slug) {
    const g = M.gameBySlug(slug);
    return g ? g.name : "MIZAK PALACE";
  }

  function gameShort(slug) {
    const g = M.gameBySlug(slug);
    return g ? g.short : "MIZAK PALACE";
  }

  function ratingBars(distribution) {
    return (
      '<div class="review-bars">' +
        distribution.map(function (row) {
          return (
            '<div class="review-bar-row">' +
              "<span>" + row.stars + "★</span>" +
              '<span class="bar"><i style="width:' + row.pct + '%"></i></span>' +
              "<span>" + row.pct + "%</span>" +
            "</div>"
          );
        }).join("") +
      "</div>"
    );
  }

  function starsStatic(value) {
    return stars(value);
  }

  MP.helpers = {
    qs: qs,
    root: root,
    render: render,
    refresh: refresh,
    initials: initials,
    setTitle: setTitle,
    stars: stars,
    statusPill: statusPill,
    breadcrumb: breadcrumb,
    pageHero: pageHero,
    sectionHead: sectionHead,
    reviewCard: reviewCard,
    blogCard: blogCard,
    leaderCard: leaderCard,
    faqAccordion: faqAccordion,
    newsletter: newsletter,
    ctaPanel: ctaPanel,
    promoStrip: promoStrip,
    emptyState: emptyState,
    productGrid: productGrid,
    gameName: gameName,
    gameShort: gameShort,
    ratingBars: ratingBars,
    starsStatic: starsStatic,
  };

  /* ------------------------------------------------------------
     Routeur de pages
     ------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", function () {
    const page = document.body.dataset.page;
    const view = MP[page];
    if (typeof view !== "function") return;
    try {
      view();
    } catch (error) {
      console.error("[MIZAK] Erreur de rendu :", error);
      const host = root();
      if (host) {
        host.innerHTML =
          '<section class="section"><div class="container">' +
          emptyState("alert", "Cette page n’a pas pu être chargée", "Rechargez la page ou revenez à l’accueil.", '<a class="btn btn-primary" href="index.html">Retour à l’accueil</a>') +
          "</div></section>";
      }
    }
  });
})();
