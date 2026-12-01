/* ============================================================
   MIZAK — vues : connexion, inscription, panier, commande, compte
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

  const USER_KEY = "mizak_user_v1";
  const DEMO_USERS_KEY = "mizak_users_v1";
  const ORDERS_KEY = "mizak_orders_v1";
  const ADMIN_KEYS_KEY = "mizak_admin_keys_v1";
  const USER_API = window.MZK_USER;
  let userApiReady = null;

  function ensureUserApi() {
    if (!USER_API) return Promise.resolve(false);
    if (!userApiReady) userApiReady = USER_API.detect();
    return userApiReady;
  }

  function rememberDemoUser(user) {
    try {
      const raw = localStorage.getItem(DEMO_USERS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const entries = Array.isArray(list) ? list : [];
      const email = String(user.email || "").toLowerCase();
      const index = entries.findIndex(function (entry) { return String(entry.email || "").toLowerCase() === email; });
      const record = {
        id: user.id || email,
        name: user.name,
        email: user.email,
        status: "active",
        createdAt: user.createdAt || user.joined || new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
        registerIp: user.registerIp || "Démo locale",
        lastIp: user.lastIp || "Démo locale",
      };
      if (index === -1) entries.unshift(record);
      else entries[index] = Object.assign({}, entries[index], record);
      localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(entries.slice(0, 100)));
    } catch (error) {
      /* stockage indisponible */
    }
  }

  function normalizeUser(user) {
    if (!user || typeof user !== "object") return null;
    return Object.assign({}, user, { joined: user.joined || user.createdAt || null });
  }

  function readUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? normalizeUser(JSON.parse(raw)) : null;
    } catch (error) {
      return null;
    }
  }

  function saveUser(user) {
    try { localStorage.setItem(USER_KEY, JSON.stringify(normalizeUser(user))); } catch (error) { /* ignore */ }
  }

  function readOrders() {
    try {
      const raw = localStorage.getItem(ORDERS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (error) {
      return [];
    }
  }

  function saveOrders(list) {
    try { localStorage.setItem(ORDERS_KEY, JSON.stringify(list.slice(0, 30))); } catch (error) { /* ignore */ }
  }

  function readAdminKeys() {
    try {
      const raw = localStorage.getItem(ADMIN_KEYS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (error) {
      return [];
    }
  }

  function saveAdminKeys(list) {
    try { localStorage.setItem(ADMIN_KEYS_KEY, JSON.stringify(list.slice(0, 500))); } catch (error) { /* ignore */ }
  }

  function prettyDate(value) {
    const date = value ? new Date(value) : new Date();
    if (isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
  }

  function nameFromEmail(email) {
    const raw = String(email || "").split("@")[0].replace(/[._-]+/g, " ").trim();
    if (!raw) return "Joueur MIZAK PALACE";
    return raw.split(" ").map(function (part) { return part.charAt(0).toUpperCase() + part.slice(1); }).join(" ");
  }

  /* ============================================================
     CONNEXION / INSCRIPTION
     ============================================================ */
  function authVisual() {
    return (
      '<div class="auth-visual">' +
        '<a class="brand" href="index.html">' + M.logoMark + '<span class="brand-text">MIZAK <span class="brand-palace">PALACE</span></span></a>' +
        '<div class="auth-quote">' +
          '<span class="eyebrow">Espace client</span>' +
          "<h2>Votre avantage, à portée de clé.</h2>" +
          "<p>Retrouvez vos licences, vos commandes et vos factures dans un espace unique. Le support est à un message, pas à un formulaire perdu.</p>" +
          '<div class="auth-proof">' +
            "<div><strong>100 K+</strong><span>commandes livrées</span></div>" +
            "<div><strong>4,4/5</strong><span>note moyenne</span></div>" +
            "<div><strong>24/7</strong><span>support humain</span></div>" +
          "</div>" +
        "</div>" +
      "</div>"
    );
  }

  MP.login = function () {
    H.render(
      '<div class="auth-page">' +
        authVisual() +
        '<div class="auth-panel"><div class="auth-card">' +
          "<h1>Bon retour.</h1>" +
          "<p>Connectez-vous pour accéder à vos clés, commandes et licences.</p>" +
          '<form class="auth-form" data-auth-form="login">' +
            '<div class="field"><label for="loginEmail">Adresse e-mail</label><div class="input-icon">' + icon("mail") + '<input class="input" id="loginEmail" name="email" type="email" placeholder="votre@email.com" autocomplete="email" required></div></div>' +
            '<div class="field"><label for="loginPassword">Mot de passe</label><div class="input-icon has-action">' + icon("lock") + '<input class="input" id="loginPassword" name="password" type="password" placeholder="Votre mot de passe" minlength="6" autocomplete="current-password" required><button class="input-action" type="button" data-toggle-password aria-label="Afficher le mot de passe">' + icon("eye") + "</button></div></div>" +
            '<div class="auth-row"><label class="row" style="gap:7px"><input type="checkbox" name="remember" checked> Se souvenir de moi</label><a href="support.html">Mot de passe oublié ?</a></div>' +
            '<button class="btn btn-primary btn-full" type="submit">Se connecter ' + icon("arrow-right") + "</button>" +
          "</form>" +
          '<div class="auth-divider">ou continuer avec</div>' +
          '<div class="social-auth">' +
            '<button class="btn btn-secondary" type="button" data-demo-social="discord">' + M.brandIcon("discord") + " Discord</button>" +
            '<button class="btn btn-secondary" type="button" data-demo-social="google">' + icon("globe") + " Google</button>" +
          "</div>" +
          '<p class="auth-switch">Pas encore de compte ? <a href="inscription.html">Créer un compte</a></p>' +
          '<div class="auth-benefits">' +
            "<span>" + icon("check-circle") + " Clés disponibles immédiatement</span>" +
            "<span>" + icon("check-circle") + " Historique de commandes et factures</span>" +
            "<span>" + icon("check-circle") + " Support prioritaire 24/7</span>" +
          "</div>" +
          '<p class="auth-note">Démo : utilisez n’importe quel e-mail et un mot de passe de 6 caractères minimum. Aucune donnée n’est envoyée.</p>' +
        "</div></div>" +
      "</div>"
    );
    H.setTitle("Connexion");

    document.querySelector("[data-auth-form]").addEventListener("submit", async function (event) {
      event.preventDefault();
      const form = event.target;
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const data = new FormData(form);
      const email = String(data.get("email")).trim();
      const password = String(data.get("password") || "");
      const submit = form.querySelector('button[type="submit"]');
      if (submit) submit.disabled = true;

      try {
        const apiAvailable = await ensureUserApi();
        if (apiAvailable) {
          const result = await USER_API.login(email, password);
          saveUser(result.user);
          M.toast("Connexion réussie", "Bienvenue " + result.user.name + ". Votre espace client est prêt.");
          window.setTimeout(function () { window.location.href = "compte.html"; }, 450);
          return;
        }

        const user = { name: nameFromEmail(email), email: email, joined: new Date().toISOString() };
        saveUser(user);
        rememberDemoUser(user);
        M.toast("Connexion réussie", "Bienvenue " + user.name + ". Votre espace client est prêt.");
        window.setTimeout(function () { window.location.href = "compte.html"; }, 550);
      } catch (error) {
        M.toast("Connexion impossible", error && error.message ? error.message : "Vérifiez vos identifiants.", "error");
      } finally {
        if (submit) submit.disabled = false;
      }
    });

    ensureUserApi().then(function (ok) {
      const note = document.querySelector(".auth-note");
      if (ok && note) {
        note.textContent = "Connexion sécurisée : votre compte est enregistré sur le serveur MIZAK PALACE.";
      }
    });
  };

  MP.register = function () {
    H.render(
      '<div class="auth-page">' +
        authVisual() +
        '<div class="auth-panel"><div class="auth-card">' +
          "<h1>Créer un compte.</h1>" +
          "<p>Un compte, toutes vos licences. L’inscription prend moins de trente secondes.</p>" +
          '<form class="auth-form" data-auth-form="register">' +
            '<div class="field"><label for="registerName">Pseudo</label><div class="input-icon">' + icon("user") + '<input class="input" id="registerName" name="name" type="text" placeholder="Votre pseudo" minlength="2" autocomplete="nickname" required></div></div>' +
            '<div class="field"><label for="registerEmail">Adresse e-mail</label><div class="input-icon">' + icon("mail") + '<input class="input" id="registerEmail" name="email" type="email" placeholder="votre@email.com" autocomplete="email" required></div></div>' +
            '<div class="field"><label for="registerPassword">Mot de passe</label><div class="input-icon has-action">' + icon("lock") + '<input class="input" id="registerPassword" name="password" type="password" placeholder="6 caractères minimum" minlength="6" autocomplete="new-password" required><button class="input-action" type="button" data-toggle-password aria-label="Afficher le mot de passe">' + icon("eye") + "</button></div><span class=\"field-hint\">Utilisez au moins 6 caractères, avec une majuscule et un chiffre.</span></div>" +
            '<label class="filter-option" style="padding:2px 0"><input type="checkbox" name="terms" required> J’accepte les <a href="cgv.html" style="color:#93c5fd;text-decoration:underline">CGV</a> et la <a href="confidentialite.html" style="color:#93c5fd;text-decoration:underline">politique de confidentialité</a>.</label>' +
            '<button class="btn btn-primary btn-full" type="submit">Créer mon compte ' + icon("arrow-right") + "</button>" +
          "</form>" +
          '<div class="auth-divider">ou s’inscrire avec</div>' +
          '<div class="social-auth">' +
            '<button class="btn btn-secondary" type="button" data-demo-social="discord">' + M.brandIcon("discord") + " Discord</button>" +
            '<button class="btn btn-secondary" type="button" data-demo-social="google">' + icon("globe") + " Google</button>" +
          "</div>" +
          '<p class="auth-switch">Déjà inscrit ? <a href="connexion.html">Se connecter</a></p>' +
          '<p class="auth-note">En créant un compte, vous recevrez uniquement les e-mails liés à vos commandes. La newsletter est optionnelle.</p>' +
        "</div></div>" +
      "</div>"
    );
    H.setTitle("Créer un compte");

    document.querySelector("[data-auth-form]").addEventListener("submit", async function (event) {
      event.preventDefault();
      const form = event.target;
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const data = new FormData(form);
      const name = String(data.get("name")).trim();
      const email = String(data.get("email")).trim();
      const password = String(data.get("password") || "");
      const submit = form.querySelector('button[type="submit"]');
      if (submit) submit.disabled = true;

      try {
        const apiAvailable = await ensureUserApi();
        if (apiAvailable) {
          const result = await USER_API.register({ name: name, email: email, password: password });
          saveUser(result.user);
          M.toast("Compte créé", "Bienvenue dans MIZAK PALACE, " + result.user.name + ". Votre espace est prêt.");
          window.setTimeout(function () { window.location.href = "compte.html"; }, 550);
          return;
        }

        const user = { name: name, email: email, joined: new Date().toISOString() };
        saveUser(user);
        rememberDemoUser(user);
        M.toast("Compte créé", "Bienvenue dans MIZAK PALACE, " + user.name + ". Votre espace est prêt.");
        window.setTimeout(function () { window.location.href = "compte.html"; }, 650);
      } catch (error) {
        M.toast("Inscription impossible", error && error.message ? error.message : "Réessayez dans un instant.", "error");
      } finally {
        if (submit) submit.disabled = false;
      }
    });

    ensureUserApi().then(function (ok) {
      const note = document.querySelector(".auth-note");
      if (ok && note) {
        note.textContent = "Votre compte est enregistré sur le serveur MIZAK PALACE. Seuls les e-mails liés à vos commandes vous seront envoyés.";
      }
    });
  };

  /* ============================================================
     PANIER
     ============================================================ */
  function cartItemHTML(item) {
    return (
      '<div class="cart-item">' +
        '<a class="cart-item-art" href="' + M.productUrl(item.product) + '" style="--art:url(' + M.asset("assets/img/covers/" + item.game.slug + ".svg") + ')" aria-label="' + esc(item.product.name) + '"></a>' +
        '<div class="cart-item-info">' +
          "<h3>" + esc(item.product.name) + "<span>" + esc(item.product.edition) + "</span></h3>" +
          '<div class="cart-item-tags"><span class="badge">' + esc(item.planLabel) + '</span><span class="badge">' + esc(item.game.name) + "</span></div>" +
          '<div class="cart-item-actions">' +
            '<div class="qty"><button type="button" data-qty="dec" data-slug="' + item.slug + '" data-plan="' + item.plan + '" aria-label="Diminuer la quantité">' + icon("minus") + "</button><span>" + item.qty + '</span><button type="button" data-qty="inc" data-slug="' + item.slug + '" data-plan="' + item.plan + '" aria-label="Augmenter la quantité">' + icon("plus") + "</button></div>" +
            '<button class="remove-link" type="button" data-remove="' + item.slug + '" data-plan="' + item.plan + '">' + icon("trash") + " Retirer</button>" +
          "</div>" +
        "</div>" +
        '<div class="cart-item-price"><strong>' + money(item.total) + "</strong><span>" + money(item.price) + " / licence</span></div>" +
      "</div>"
    );
  }

  function cartSummaryHTML(totals) {
    return (
      "<h2>Récapitulatif</h2>" +
      '<div class="summary-line"><span>Sous-total</span><strong>' + money(totals.subtotal) + "</strong></div>" +
      (totals.promo ? '<div class="summary-line discount"><span>Réduction ' + esc(totals.promo.code) + '</span><strong>−' + money(totals.discount) + "</strong></div>" : "") +
      '<div class="summary-line"><span>Livraison numérique</span><strong>Instantanée</strong></div>' +
      '<div class="summary-total"><span>Total</span><strong>' + money(totals.total) + "</strong></div>" +
      '<form class="promo-row" data-promo-form><input class="input" type="text" name="promo" placeholder="Code promo" value="' + (totals.promo ? esc(totals.promo.code) : "") + '" aria-label="Code promo"><button class="btn btn-secondary" type="submit">' + (totals.promo ? "OK" : "Appliquer") + "</button></form>" +
      (totals.promo ? '<button class="active-filter-reset" type="button" data-promo-remove style="margin-top:8px">Retirer le code promo</button>' : "") +
      '<a class="btn btn-primary btn-full" href="commande.html">Passer commande ' + icon("arrow-right") + "</a>" +
      '<div class="summary-trust"><span>' + icon("lock") + " Paiement sécurisé</span><span>" + icon("zap") + " Livraison instantanée</span><span>" + icon("shield-check") + " Garantie 48 h</span></div>" +
      '<div class="notice">' + icon("info") + "<div>Les clés sont livrées immédiatement après paiement. Un e-mail de confirmation est envoyé à l’adresse indiquée.</div></div>"
    );
  }

  MP.cart = function () {
    const draw = function () {
      const totals = M.cartTotals();
      if (!totals.items.length) {
        H.render(
          H.pageHero({ breadcrumb: [{ label: "Panier" }], eyebrow: "Panier", title: "Votre panier.", lead: "Vos licences apparaîtront ici avant validation." }) +
          '<section class="section"><div class="container">' +
            '<div class="cart-empty-page">' +
              '<div class="empty-icon">' + icon("shopping-bag") + "</div>" +
              "<h2>Votre panier est vide.</h2>" +
              "<p>Ajoutez un produit pour commencer. La livraison de la clé est instantanée, 24 h/24.</p>" +
              '<div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap"><a class="btn btn-primary" href="catalogue.html">Explorer le catalogue ' + icon("arrow-right") + '</a><a class="btn btn-secondary" href="avis.html">Lire les avis</a></div>' +
            "</div>" +
            '<div class="section-head align-left" style="margin-top:64px"><span class="eyebrow">Recommandations</span><h2>Les best-sellers du moment</h2></div>' +
            H.productGrid(D.products.slice().sort(function (a, b) { return b.sales - a.sales; }).slice(0, 4), 4) +
          "</div></section>" +
          H.ctaPanel()
        );
        return;
      }

      H.render(
        H.pageHero({
          breadcrumb: [{ label: "Panier" }],
          eyebrow: totals.count + " article" + (totals.count > 1 ? "s" : ""),
          title: "Votre panier.",
          lead: "Vérifiez vos licences puis passez commande. Vous pouvez modifier les quantités à tout moment.",
        }) +
        '<section class="section"><div class="container">' +
          '<div class="cart-layout">' +
            '<div class="cart-items-panel">' +
              '<div class="cart-items-head"><h2>Vos licences</h2><span>' + totals.count + " article" + (totals.count > 1 ? "s" : "") + "</span></div>" +
              totals.items.map(cartItemHTML).join("") +
            "</div>" +
            '<aside class="summary-card" id="cartSummary">' + cartSummaryHTML(totals) + "</aside>" +
          "</div>" +
          '<div class="cart-note">' + icon("shield-check") + " Paiement traité par un prestataire certifié. MIZAK PALACE ne stocke aucune donnée bancaire.</div>" +
        "</div></section>" +
        H.ctaPanel()
      );
    };

    draw();
    M.refreshCartPage = draw;
    window.addEventListener("cart:updated", draw);

    document.addEventListener("submit", function (event) {
      const form = event.target.closest("[data-promo-form]");
      if (!form) return;
      event.preventDefault();
      const value = new FormData(form).get("promo");
      if (M.setPromo(value)) {
        M.toast("Code appliqué", "MIZAK10 vous offre 10 % de réduction.");
        draw();
      } else {
        M.toast("Code invalide", "Ce code promo n’existe pas ou a expiré.", "error");
      }
    });

    document.addEventListener("click", function (event) {
      if (event.target.closest("[data-promo-remove]")) {
        event.preventDefault();
        M.clearPromo();
        M.toast("Code retiré", "Le total a été mis à jour.");
        draw();
      }
    });

    H.setTitle("Panier");
  };

  /* ============================================================
     COMMANDE
     ============================================================ */
  MP.checkout = function () {
    const totals = M.cartTotals();
    if (!totals.items.length) {
      H.render(
        H.pageHero({ breadcrumb: [{ label: "Panier", href: "panier.html" }, { label: "Commande" }], eyebrow: "Commande", title: "Finaliser la commande." }) +
        '<section class="section"><div class="container">' +
          '<div class="cart-empty-page">' +
            '<div class="empty-icon">' + icon("shopping-bag") + "</div>" +
            "<h2>Il n’y a rien à commander.</h2>" +
            "<p>Ajoutez au moins une licence à votre panier pour accéder au paiement.</p>" +
            '<a class="btn btn-primary" href="catalogue.html">Voir le catalogue ' + icon("arrow-right") + "</a>" +
          "</div>" +
        "</div></section>"
      );
      H.setTitle("Commande");
      return;
    }

    const summary = function () {
      const data = M.cartTotals();
      return (
        "<h2>Votre commande</h2>" +
        '<div class="order-lines">' +
          data.items.map(function (item) {
            return '<div class="order-line"><span>' + esc(item.product.name) + " — " + esc(item.planLabel) + " ×" + item.qty + "</span><strong>" + money(item.total) + "</strong></div>";
          }).join("") +
        "</div>" +
        '<div class="summary-line"><span>Sous-total</span><strong>' + money(data.subtotal) + "</strong></div>" +
        (data.promo ? '<div class="summary-line discount"><span>Réduction ' + esc(data.promo.code) + '</span><strong>−' + money(data.discount) + "</strong></div>" : "") +
        '<div class="summary-total"><span>Total</span><strong>' + money(data.total) + "</strong></div>" +
        '<form class="promo-row" data-promo-form><input class="input" type="text" name="promo" placeholder="Code promo" value="' + (data.promo ? esc(data.promo.code) : "") + '" aria-label="Code promo"><button class="btn btn-secondary" type="submit">Appliquer</button></form>' +
        '<div class="summary-trust"><span>' + icon("lock") + " Paiement sécurisé</span><span>" + icon("zap") + " Livraison instantanée</span></div>" +
        '<div class="notice notice--green">' + icon("shield-check") + "<div>Votre clé sera disponible immédiatement dans votre espace client et envoyée par e-mail.</div></div>"
      );
    };

    H.render(
      H.pageHero({
        breadcrumb: [{ label: "Panier", href: "panier.html" }, { label: "Commande" }],
        eyebrow: "Paiement sécurisé",
        title: "Finaliser la commande.",
        lead: "Dernière étape : vos coordonnées et votre moyen de paiement. La clé est livrée instantanément.",
      }) +
      '<section class="section"><div class="container">' +
        '<div class="checkout-steps">' +
          '<span class="checkout-step done"><span class="num">' + icon("check") + "</span>Panier</span>" +
          '<span class="checkout-step-sep"></span>' +
          '<span class="checkout-step active"><span class="num">2</span>Coordonnées</span>' +
          '<span class="checkout-step-sep"></span>' +
          '<span class="checkout-step"><span class="num">3</span>Paiement</span>' +
        "</div>" +
        '<div class="checkout-layout">' +
          '<form id="checkoutForm">' +
            '<div class="checkout-card">' +
              "<h2>1. Vos coordonnées</h2>" +
              '<div class="form-grid">' +
                '<div class="field span-2"><label for="checkoutEmail">Adresse e-mail</label><input class="input" id="checkoutEmail" name="email" type="email" placeholder="vous@email.com" autocomplete="email" required></div>' +
                '<div class="field"><label for="checkoutFirst">Prénom</label><input class="input" id="checkoutFirst" name="first" placeholder="Alex" autocomplete="given-name" required></div>' +
                '<div class="field"><label for="checkoutLast">Nom</label><input class="input" id="checkoutLast" name="last" placeholder="Martin" autocomplete="family-name" required></div>' +
                '<div class="field span-2"><label for="checkoutDiscord">Pseudo Discord <span class="muted-2">(optionnel)</span></label><input class="input" id="checkoutDiscord" name="discord" placeholder="alex#0001"></div>' +
              "</div>" +
            "</div>" +
            '<div class="checkout-card">' +
              "<h2>2. Moyen de paiement</h2>" +
              '<div class="payment-methods">' +
                '<label class="payment-method"><input type="radio" name="payment" value="card" checked><span class="pm-icon">VISA</span><span class="pm-copy"><strong>Carte bancaire</strong><span>Visa, Mastercard, American Express</span></span></label>' +
                '<label class="payment-method"><input type="radio" name="payment" value="paypal"><span class="pm-icon">PP</span><span class="pm-copy"><strong>PayPal</strong><span>Paiement en 2 clics, protection acheteur</span></span></label>' +
                '<label class="payment-method"><input type="radio" name="payment" value="crypto"><span class="pm-icon">BTC</span><span class="pm-copy"><strong>Cryptomonnaie</strong><span>BTC, ETH, USDT, LTC — -2 % de remise</span></span></label>' +
              "</div>" +
              '<div class="form-grid mt-16" id="cardFields">' +
                '<div class="field span-2"><label for="cardNumber">Numéro de carte</label><input class="input" id="cardNumber" name="card" inputmode="numeric" placeholder="4242 4242 4242 4242" autocomplete="cc-number"></div>' +
                '<div class="field"><label for="cardExp">Expiration</label><input class="input" id="cardExp" name="exp" inputmode="numeric" placeholder="MM/AA" autocomplete="cc-exp"></div>' +
                '<div class="field"><label for="cardCvc">CVC</label><input class="input" id="cardCvc" name="cvc" inputmode="numeric" placeholder="123" autocomplete="cc-csc"></div>' +
              "</div>" +
              '<div class="notice mt-16">' + icon("lock") + "<div>Paiement chiffré via un prestataire certifié PCI-DSS. Aucune donnée bancaire n’est stockée par MIZAK PALACE.</div></div>" +
            "</div>" +
            '<div class="checkout-card">' +
              "<h2>3. Vérification</h2>" +
              '<label class="filter-option" style="padding:2px 0"><input type="checkbox" name="terms" required> J’accepte les <a href="cgv.html" style="color:#93c5fd;text-decoration:underline">CGV</a> et je comprends que la clé est livrée immédiatement.</label>' +
              '<label class="filter-option" style="padding:6px 0 0"><input type="checkbox" name="newsletter"> Recevoir les nouveautés et offres MIZAK PALACE (optionnel).</label>' +
            "</div>" +
            '<button class="btn btn-primary btn-full" type="submit" style="margin-top:14px">Payer ' + money(totals.total) + " " + icon("arrow-right") + "</button>" +
            '<p class="auth-note">En validant, vous acceptez nos <a href="cgv.html">CGV</a>. Démo : aucun paiement réel n’est effectué.</p>' +
          "</form>" +
          '<aside class="summary-card" id="checkoutSummary">' + summary() + "</aside>" +
        "</div>" +
      "</div></section>"
    );
    H.setTitle("Commande");

    const summaryHost = document.getElementById("checkoutSummary");
    const form = document.getElementById("checkoutForm");

    summaryHost.addEventListener("submit", function (event) {
      const promoForm = event.target.closest("[data-promo-form]");
      if (!promoForm) return;
      event.preventDefault();
      if (M.setPromo(new FormData(promoForm).get("promo"))) {
        M.toast("Code appliqué", "MIZAK10 vous offre 10 % de réduction.");
        summaryHost.innerHTML = summary();
        const pay = form.querySelector('button[type="submit"]');
        if (pay) pay.innerHTML = "Payer " + money(M.cartTotals().total) + " " + icon("arrow-right");
      } else {
        M.toast("Code invalide", "Ce code promo n’existe pas ou a expiré.", "error");
      }
    });

    form.addEventListener("change", function (event) {
      if (event.target.name === "payment") {
        document.getElementById("cardFields").hidden = event.target.value !== "card";
      }
    });

    const cardNumber = document.getElementById("cardNumber");
    if (cardNumber) {
      cardNumber.addEventListener("input", function () {
        const digits = cardNumber.value.replace(/\D/g, "").slice(0, 16);
        cardNumber.value = digits.replace(/(.{4})/g, "$1 ").trim();
      });
    }
    const cardExp = document.getElementById("cardExp");
    if (cardExp) {
      cardExp.addEventListener("input", function () {
        const digits = cardExp.value.replace(/\D/g, "").slice(0, 4);
        cardExp.value = digits.length > 2 ? digits.slice(0, 2) + "/" + digits.slice(2) : digits;
      });
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      const data = new FormData(form);
      const payment = data.get("payment");
      if (payment === "card") {
        const digits = String(data.get("card") || "").replace(/\D/g, "");
        const exp = String(data.get("exp") || "").trim();
        const cvc = String(data.get("cvc") || "").replace(/\D/g, "");
        if (digits.length !== 16 || !/^\d{2}\/\d{2}$/.test(exp) || cvc.length < 3) {
          M.toast("Carte incomplète", "Vérifiez le numéro, la date d’expiration et le CVC.", "error");
          return;
        }
      }

      const current = M.cartTotals();
      if (!current.items.length) {
        M.toast("Panier vide", "Votre panier a expiré. Retournez au catalogue.", "error");
        return;
      }

      const random = Math.random().toString(36).slice(2, 6).toUpperCase();
      const order = {
        id: "MZK-" + new Date().getFullYear() + "-" + random,
        date: new Date().toISOString(),
        email: String(data.get("email")),
        name: String(data.get("first")) + " " + String(data.get("last")),
        payment: payment,
        items: current.items.map(function (item) {
          return { slug: item.slug, name: item.product.name, edition: item.product.edition, plan: item.planLabel, planKey: item.plan, qty: item.qty, total: item.total };
        }),
        subtotal: current.subtotal,
        discount: current.discount,
        total: current.total,
        status: "Payée",
      };
      if (USER_API) {
        ensureUserApi().then(function (available) {
          if (!available) return;
          USER_API.createOrder({
            order_number: order.id,
            firstName: String(data.get("first") || ""),
            lastName: String(data.get("last") || ""),
            email: order.email,
            discord: String(data.get("discord") || ""),
            payment: payment,
            items: order.items,
            subtotal: order.subtotal,
            discount: order.discount,
            total: order.total,
          }).catch(function () {
            /* serveur indisponible : la commande reste enregistrée localement */
          });
        });
      }

      const orders = readOrders();
      orders.unshift(order);
      saveOrders(orders);

      const generatedKeys = [];
      current.items.forEach(function (item) {
        for (let i = 0; i < item.qty; i++) {
          generatedKeys.push({
            key: M.licenseKey(item.product),
            productSlug: item.slug,
            plan: item.plan,
            planLabel: item.planLabel,
            createdAt: new Date().toISOString(),
            expires: M.licenseExpiry(item.plan),
            status: "active",
            label: "Actif",
            order: order.id,
            ip: "Non liée",
            hwid: "Non lié",
          });
        }
      });
      if (generatedKeys.length) saveAdminKeys(generatedKeys.concat(readAdminKeys()));

      M.saveCart([]);
      M.clearPromo();

      H.render(
        '<section class="section"><div class="container">' +
          '<div class="order-success">' +
            '<div class="success-icon">' + icon("check") + "</div>" +
            "<h1>Commande confirmée.</h1>" +
            "<p>Merci " + esc(order.name) + ". Votre clé a été envoyée à <strong>" + esc(order.email) + "</strong> et sera aussi disponible dans votre espace client.</p>" +
            '<div class="order-id">' + icon("receipt") + "<span>" + esc(order.id) + '</span><button type="button" data-copy="' + esc(order.id) + '" aria-label="Copier le numéro de commande">' + icon("copy") + "</button></div>" +
            '<div class="success-actions">' +
              '<a class="btn btn-primary" href="compte.html#cles">Voir mes clés ' + icon("key") + "</a>" +
              '<a class="btn btn-secondary" href="catalogue.html">Continuer mes achats</a>' +
            "</div>" +
            '<div class="notice notice--green mt-32" style="text-align:left">' + icon("zap") + "<div><strong>Livraison instantanée.</strong> Si vous ne recevez pas votre clé sous 5 minutes, ouvrez un ticket avec le numéro " + esc(order.id) + ".</div></div>" +
          "</div>" +
        "</div></section>" +
        H.ctaPanel()
      );
      H.setTitle("Commande confirmée");
      M.toast("Paiement accepté", "Commande " + order.id + " confirmée.");
    });
  };

  /* ============================================================
     COMPTE
     ============================================================ */
  function renderAccount(user, authenticated) {
    const sampleKeys = [
      { product: M.productBySlug("robrun-lifetime"), plan: M.planLabel("life"), key: "MIZAK-RBRN-8T4K-2LQX", expires: "À vie", status: "undetected", label: "Actif", ip: "92.184.104.37", hwid: "A4F2-9C1B-7E3D-2F80" },
      { product: M.productBySlug("cs2-pro"), plan: M.planLabel("month"), key: "MIZAK-CS2P-7K4D-9XQ2", expires: "29 déc. 2026", status: "undetected", label: "Actif", ip: "82.64.112.208", hwid: "C7D9-1E4A-8B62-5A31" },
      { product: M.productBySlug("valorant-vanguard"), plan: M.planLabel("week"), key: "MIZAK-VALV-2F8H-6TRW", expires: "06 déc. 2026", status: "undetected", label: "Actif", ip: "78.214.56.19", hwid: "E2A8-4F71-9C3D-6B05" },
      { product: M.productBySlug("rust-legacy"), plan: M.planLabel("day"), key: "MIZAK-RUST-9Q1M-4ZXC", expires: "28 nov. 2026", status: "offline", label: "Expiré", ip: "176.143.22.84", hwid: "B9C4-7D2E-1F85-3A67" },
    ];

    const generatedKeys = readAdminKeys().map(function (entry) {
      const product = M.productBySlug(entry.productSlug);
      if (!product) return null;
      return {
        product: product,
        plan: entry.planLabel || M.planLabel(entry.plan),
        key: entry.key,
        expires: entry.expires || M.licenseExpiry(entry.plan),
        status: entry.status === "active" ? "undetected" : "offline",
        label: entry.status === "active" ? "Actif" : entry.status === "revoked" ? "Révoquée" : "Expiré",
        ip: entry.ip || "Non liée",
        hwid: entry.hwid || "Non lié",
      };
    }).filter(Boolean);

    const keys = generatedKeys.length ? generatedKeys : sampleKeys;
    const activeKeys = keys.filter(function (entry) { return entry.status === "undetected"; });

    const sampleOrders = [
      { id: "MZK-2026-9C3F", date: "2026-11-27T16:20:00.000Z", label: "Mizak RobRun — Édition Lifetime (À vie)", total: 9.99, status: "Payée" },
      { id: "MZK-2026-8F2A", date: "2026-11-24T14:12:00.000Z", label: "Mizak CS2 — Édition Pro (30 jours)", total: 49.99, status: "Payée" },
      { id: "MZK-2026-6B1C", date: "2026-11-18T19:44:00.000Z", label: "Mizak Valorant — Vanguard (7 jours)", total: 24.99, status: "Payée" },
      { id: "MZK-2026-4D9E", date: "2026-10-02T09:30:00.000Z", label: "Mizak Rust — Legacy (1 jour)", total: 9.99, status: "Payée" },
    ];

    const storedOrders = readOrders().map(function (order) {
      return {
        id: order.id,
        date: order.date,
        label: (order.items || []).map(function (item) { return item.name + " (" + item.plan + ")"; }).join(", ") || "Commande MIZAK PALACE",
        total: order.total,
        status: order.status || "Payée",
      };
    });

    const orders = storedOrders.length ? storedOrders : sampleOrders;

    const orderBadge = function (status) {
      const tone = { "Payée": "badge-green", "En attente": "badge-yellow", "Remboursée": "badge-blue", "Annulée": "badge-red" }[status] || "badge";
      return '<span class="badge ' + tone + '">' + esc(status) + "</span>";
    };

    const keyCard = function (entry) {
      return (
        '<article class="key-card">' +
          '<div class="key-card-top">' +
            '<span class="cover-mini" style="--art:url(' + M.asset("assets/img/covers/" + M.gameBySlug(entry.product.game).slug + ".svg") + ')"></span>' +
            "<div><strong>" + esc(entry.product.name) + " " + esc(entry.product.edition) + "</strong><span>" + (entry.expires === "À vie" ? "Licence à vie · sans expiration" : esc(entry.plan) + " · expire le " + esc(entry.expires)) + "</span></div>" +
          "</div>" +
          '<div class="key-value"><span>' + esc(entry.key) + '</span><button type="button" data-copy="' + esc(entry.key) + '" aria-label="Copier la clé">' + icon("copy") + "</button></div>" +
          '<div class="key-meta"><span class="status status--' + entry.status + '">' + esc(entry.label) + "</span><span>" + (entry.hwid && entry.hwid !== "Non lié" ? "Machine liée" : "Non liée") + "</span></div>" +
          '<div class="key-machine"><span><b>IP</b> ' + esc(entry.ip || "Non liée") + '</span><span><b>HWID</b> ' + esc(entry.hwid || "Non lié") + "</span></div>" +
        "</article>"
      );
    };

    const ordersTable = function () {
      return (
        '<div class="table-wrap"><table class="data-table orders-table"><thead><tr><th>Commande</th><th>Date</th><th>Contenu</th><th>Total</th><th>Statut</th><th>Facture</th></tr></thead><tbody>' +
          orders.map(function (order) {
            return (
              "<tr>" +
                '<td data-label="Commande"><strong>' + esc(order.id) + "</strong></td>" +
                '<td data-label="Date">' + esc(prettyDate(order.date)) + "</td>" +
                '<td data-label="Contenu">' + esc(order.label) + "</td>" +
                '<td data-label="Total"><strong>' + money(order.total) + "</strong></td>" +
                '<td data-label="Statut">' + orderBadge(order.status) + "</td>" +
                '<td data-label="Facture"><button class="btn btn-ghost btn-sm" type="button" data-invoice="' + esc(order.id) + '">' + icon("download") + " PDF</button></td>" +
              "</tr>"
            );
          }).join("") +
        "</tbody></table></div>"
      );
    };

    const html =
      H.pageHero({
        breadcrumb: [{ label: "Mon compte" }],
        eyebrow: "Espace client",
        title: "Bonjour, <span class=\"gradient-text\">" + esc(user.name.split(" ")[0]) + "</span>.",
        lead: "Retrouvez vos licences, vos commandes et vos informations de sécurité.",
        side: '<a class="btn btn-secondary" href="catalogue.html">' + icon("shopping-bag") + " Nouvel achat</a>",
      }) +
      '<section class="section"><div class="container">' +
        (authenticated ? "" : '<div class="notice notice--accent mb-24">' + icon("info") + '<div><strong>Mode démonstration.</strong> Vous consultez un compte exemple. <a href="connexion.html">Connectez-vous</a> ou <a href="inscription.html">créez un compte</a> pour personnaliser cet espace. Les données restent dans votre navigateur.</div></div>') +
        '<div class="account-layout">' +
          '<aside class="account-sidebar">' +
            '<div class="account-user"><span class="review-avatar">' + esc(H.initials(user.name)) + "</span><div><strong>" + esc(user.name) + "</strong><span>" + esc(user.email) + "</span></div></div>" +
            '<nav class="account-nav" aria-label="Navigation du compte">' +
              '<a href="#apercu" class="active" data-account-tab="overview">' + icon("dashboard") + " Aperçu</a>" +
              '<a href="#cles" data-account-tab="keys">' + icon("key") + " Mes clés</a>" +
              '<a href="#commandes" data-account-tab="orders">' + icon("receipt") + " Commandes</a>" +
              '<a href="#profil" data-account-tab="profile">' + icon("user") + " Profil</a>" +
              '<a href="#securite" data-account-tab="security">' + icon("shield") + " Sécurité</a>" +
              '<div class="sep"></div>' +
              '<a href="#" class="danger" data-account-logout>' + icon("log-out") + " Déconnexion</a>" +
            "</nav>" +
          "</aside>" +
          '<div class="account-content">' +
            '<div class="account-view" data-account-view="overview">' +
              '<div class="account-head"><div><h1>Vue d’ensemble</h1><p>Membre depuis le ' + esc(prettyDate(user.joined)) + "</p></div><a class=\"btn btn-secondary btn-sm\" href=\"#cles\" data-account-tab=\"keys\">Gérer mes clés</a></div>" +
              '<div class="account-stat-grid">' +
                '<div class="account-stat"><span class="feature-icon">' + icon("shopping-bag") + "</span><strong>" + (orders.length + 11) + "</strong><span>commandes au total</span></div>" +
                '<div class="account-stat"><span class="feature-icon">' + icon("key") + "</span><strong>" + activeKeys.length + "</strong><span>licences actives</span></div>" +
                '<div class="account-stat"><span class="feature-icon">' + icon("award") + "</span><strong>120</strong><span>points fidélité</span></div>" +
              "</div>" +
              '<div class="account-section"><div class="account-section-head"><h2>Licences actives</h2><a href="#cles" data-account-tab="keys">Tout voir</a></div><div class="key-grid">' + keys.slice(0, 2).map(keyCard).join("") + "</div></div>" +
              '<div class="account-section"><div class="account-section-head"><h2>Dernières commandes</h2><a href="#commandes" data-account-tab="orders">Tout voir</a></div>' + ordersTable() + "</div>" +
              '<div class="notice notice--green mt-24">' + icon("shield-check") + "<div><strong>Votre compte est sécurisé.</strong> La double authentification est recommandée. <a href=\"#securite\" data-account-tab=\"security\">Configurer</a></div></div>" +
            "</div>" +

            '<div class="account-view" data-account-view="keys" hidden>' +
              '<div class="account-head"><div><h1>Mes clés</h1><p>Vos licences et leur état en temps réel.</p></div><a class="btn btn-secondary btn-sm" href="catalogue.html">' + icon("plus") + " Nouvelle clé</a></div>" +
              '<div class="key-grid">' + keys.map(keyCard).join("") + "</div>" +
              '<div class="notice mt-24">' + icon("info") + "<div>Une clé enregistre l’IP et le HWID de la machine. Le bouton « Reset HWID + IP » efface ces deux valeurs et permet de lier un nouveau PC.</div></div>" +
              '<div class="account-section"><div class="account-section-head"><h2>Reset HWID + IP</h2></div><form class="profile-form form-grid" id="hwidResetForm"><div class="field span-2"><label for="hwidKey">Clé concernée</label><select class="select" id="hwidKey">' + keys.map(function (entry) { return "<option>" + esc(entry.key) + "</option>"; }).join("") + '</select></div><div class="field span-2"><p class="field-hint">L’IP et le HWID enregistrés seront effacés. La licence reste active et pourra être liée à un nouveau PC.</p><button class="btn btn-secondary" type="submit">Reset HWID + IP ' + icon("refresh-cw") + "</button></div></form></div>" +
            "</div>" +

            '<div class="account-view" data-account-view="orders" hidden>' +
              '<div class="account-head"><div><h1>Commandes</h1><p>Historique complet de vos achats et factures.</p></div><a class="btn btn-secondary btn-sm" href="catalogue.html">' + icon("shopping-bag") + " Boutique</a></div>" +
              ordersTable() +
              '<div class="notice mt-24">' + icon("download") + "<div>Les factures sont disponibles pendant 10 ans. Un e-mail de confirmation est envoyé après chaque paiement.</div></div>" +
            "</div>" +

            '<div class="account-view" data-account-view="profile" hidden>' +
              '<div class="account-head"><div><h1>Profil</h1><p>Ces informations apparaissent sur vos factures.</p></div></div>' +
              '<form class="profile-form form-grid" id="profileForm">' +
                '<div class="field"><label for="profileName">Nom complet</label><input class="input" id="profileName" name="name" value="' + esc(user.name) + '" required></div>' +
                '<div class="field"><label for="profileEmail">Adresse e-mail</label><input class="input" id="profileEmail" name="email" type="email" value="' + esc(user.email) + '" required></div>' +
                '<div class="field"><label for="profileDiscord">Discord</label><input class="input" id="profileDiscord" name="discord" placeholder="alex#0001"></div>' +
                '<div class="field"><label for="profileCountry">Pays</label><select class="select" id="profileCountry" name="country"><option>France</option><option>Belgique</option><option>Suisse</option><option>Canada</option><option>Luxembourg</option></select></div>' +
                '<div class="field span-2"><button class="btn btn-primary" type="submit">Enregistrer les modifications ' + icon("check") + "</button></div>" +
              "</form>" +
              '<div class="account-section"><div class="account-section-head"><h2>Préférences</h2></div><label class="filter-option" style="padding:4px 0"><input type="checkbox" checked> Recevoir les alertes de maintenance par e-mail</label><label class="filter-option" style="padding:4px 0"><input type="checkbox" checked> Recevoir la newsletter hebdomadaire</label><label class="filter-option" style="padding:4px 0"><input type="checkbox"> Recevoir les offres promotionnelles</label></div>' +
            "</div>" +

            '<div class="account-view" data-account-view="security" hidden>' +
              '<div class="account-head"><div><h1>Sécurité</h1><p>Protégez votre compte et vos licences.</p></div><span class="badge badge-green">' + icon("shield-check") + " Niveau élevé</span></div>" +
              '<div class="account-stat-grid">' +
                '<div class="account-stat"><span class="feature-icon">' + icon("fingerprint") + "</span><strong>2FA</strong><span>activer la double authentification</span></div>" +
                '<div class="account-stat"><span class="feature-icon">' + icon("monitor") + "</span><strong>1</strong><span>appareil connecté</span></div>" +
                '<div class="account-stat"><span class="feature-icon">' + icon("clock") + "</span><strong>28 nov.</strong><span>dernière connexion</span></div>" +
              "</div>" +
              '<div class="account-section"><div class="account-section-head"><h2>Mot de passe</h2></div><form class="profile-form form-grid" data-demo-form data-success="Mot de passe mis à jour. Vos autres sessions ont été déconnectées."><div class="field span-2"><label for="currentPassword">Mot de passe actuel</label><input class="input" id="currentPassword" type="password" required></div><div class="field"><label for="newPassword">Nouveau mot de passe</label><input class="input" id="newPassword" type="password" minlength="6" required></div><div class="field"><label for="confirmPassword">Confirmer</label><input class="input" id="confirmPassword" type="password" minlength="6" required></div><div class="field span-2"><button class="btn btn-secondary" type="submit">Mettre à jour ' + icon("lock") + "</button></div></form></div>" +
              '<div class="account-section"><div class="account-section-head"><h2>Double authentification</h2></div><div class="notice">' + icon("fingerprint") + "<div><strong>Recommandée.</strong> Ajoutez une couche de sécurité avec une application d’authentification. <button class=\"active-filter-reset\" type=\"button\" data-toggle-2fa>Activer la 2FA</button></div></div></div>" +
              '<div class="account-section"><div class="account-section-head"><h2>Sessions actives</h2><a href="#" data-demo-action="session">Déconnecter les autres</a></div><div class="table-wrap"><table class="data-table sessions-table"><thead><tr><th>Appareil</th><th>Localisation</th><th>Dernière activité</th><th>Statut</th></tr></thead><tbody><tr><td data-label="Appareil"><strong>Windows 11 · Chrome</strong></td><td data-label="Localisation">Paris, France</td><td data-label="Dernière activité">À l’instant</td><td data-label="Statut"><span class="badge badge-green">Session actuelle</span></td></tr><tr><td data-label="Appareil">iPhone 15 · Safari</td><td data-label="Localisation">Paris, France</td><td data-label="Dernière activité">Il y a 3 jours</td><td data-label="Statut"><span class="badge">Inactive</span></td></tr></tbody></table></div></div>' +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div></section>";

    H.render(html);
    H.setTitle("Mon compte");

    const views = document.querySelectorAll("[data-account-view]");
    const tabs = document.querySelectorAll("[data-account-tab]");
    const activate = function (name, updateHash) {
      const target = document.querySelector('[data-account-view="' + name + '"]');
      if (!target) return;
      views.forEach(function (view) { view.hidden = view !== target; });
      tabs.forEach(function (tab) { tab.classList.toggle("active", tab.dataset.accountTab === name); });
      if (updateHash) window.history.replaceState({}, "", "#" + (name === "overview" ? "apercu" : name === "keys" ? "cles" : name === "orders" ? "commandes" : name === "security" ? "securite" : name));
    };

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function (event) {
        event.preventDefault();
        activate(tab.dataset.accountTab, true);
        document.querySelector(".account-content").scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    const initial = window.location.hash.replace("#", "");
    if (initial) {
      const map = { apercu: "overview", cles: "keys", commandes: "orders", profil: "profile", securite: "security" };
      activate(map[initial] || initial, false);
    }

    const profileForm = document.getElementById("profileForm");
    if (profileForm) {
      profileForm.addEventListener("submit", function (event) {
        event.preventDefault();
        if (!profileForm.checkValidity()) { profileForm.reportValidity(); return; }
        const data = new FormData(profileForm);
        const updated = { name: String(data.get("name")).trim(), email: String(data.get("email")).trim(), joined: user.joined };
        saveUser(updated);
        document.querySelector(".account-user strong").textContent = updated.name;
        document.querySelector(".account-user span:last-child").textContent = updated.email;
        document.querySelector(".account-user .review-avatar").textContent = H.initials(updated.name);
        M.toast("Profil mis à jour", "Vos informations ont été enregistrées.");
      });
    }

    const hwidForm = document.getElementById("hwidResetForm");
    if (hwidForm) {
      hwidForm.addEventListener("submit", function (event) {
        event.preventDefault();
        const select = hwidForm.querySelector("#hwidKey");
        const code = select ? select.value : "";
        const stored = readAdminKeys();
        const entry = stored.find(function (item) { return item.key === code; });
        if (!entry) {
          M.toast("Demande envoyée", "Le support traite les resets sous 15 minutes.");
          return;
        }
        if ((!entry.ip || entry.ip === "Non liée") && (!entry.hwid || entry.hwid === "Non lié")) {
          M.toast("Aucune liaison", "Cette clé n’est liée à aucune IP ni aucun HWID.");
          return;
        }
        entry.ip = "Non liée";
        entry.hwid = "Non lié";
        entry.bindingResetAt = new Date().toISOString();
        saveAdminKeys(stored);
        M.toast("Liaison réinitialisée", "IP et HWID effacés. La clé peut être liée à un nouveau PC.");
        window.setTimeout(function () { window.location.reload(); }, 900);
      });
    }

    document.addEventListener("click", function (event) {
      if (event.target.closest("[data-account-logout]")) {
        event.preventDefault();
        try { localStorage.removeItem(USER_KEY); } catch (error) { /* ignore */ }
        if (USER_API) USER_API.logout();
        M.toast("Déconnexion", "À bientôt sur MIZAK PALACE.");
        window.setTimeout(function () { window.location.href = "connexion.html"; }, 450);
        return;
      }
      const invoice = event.target.closest("[data-invoice]");
      if (invoice) {
        event.preventDefault();
        M.toast("Facture générée", "La facture " + invoice.dataset.invoice + " a été téléchargée.");
        return;
      }
      const twofa = event.target.closest("[data-toggle-2fa]");
      if (twofa) {
        event.preventDefault();
        twofa.textContent = "2FA activée ✓";
        twofa.disabled = true;
        M.toast("2FA activée", "Scannez le QR code dans votre application d’authentification.");
        return;
      }
      const demo = event.target.closest("[data-demo-action]");
      if (demo) {
        event.preventDefault();
        M.toast("Démo", "Cette action est désactivée dans la démonstration.");
      }
    });
  }

  MP.account = function () {
    const stored = readUser();

    if (USER_API && USER_API.hasToken()) {
      USER_API.me()
        .then(function (data) {
          saveUser(data.user);
          renderAccount(data.user, true);
        })
        .catch(function (error) {
          if (error && (error.status === 401 || error.status === 403)) {
            USER_API.logout();
            try { localStorage.removeItem(USER_KEY); } catch (storageError) { /* ignore */ }
            M.toast("Session expirée", "Reconnectez-vous pour accéder à votre espace.", "error");
            window.setTimeout(function () { window.location.href = "connexion.html"; }, 500);
            return;
          }
          renderAccount(stored, false);
        });
      return;
    }

    renderAccount(stored, false);
  };
})();
