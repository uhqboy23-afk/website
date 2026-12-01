/* ============================================================
   MIZAK — console d'administration (API uniquement)
   ============================================================ */

(function () {
  "use strict";

  const M = window.MZK;
  const MP = window.MIZAK_PAGES;
  const API = window.MZK_API;
  if (!M || !MP) return;

  const D = M.D;
  const esc = M.esc;
  const icon = M.icon;
  const money = M.money;
  const num = M.num;
  const H = MP.helpers;

  const SESSION_KEY = "mizak_admin_session_v1";
  const SETTINGS_KEY = "mizak_admin_settings_v1";

  const ROUTES = ["dashboard", "products", "orders", "users", "keys", "logs", "files", "settings"];
  const ORDER_STATUSES = ["Payée", "En attente", "Remboursée", "Annulée"];
  const ORDER_STATUS_API = { "Payée": "paid", "En attente": "pending", "Remboursée": "refunded", "Annulée": "cancelled" };
  const PRODUCT_STATUSES = ["undetected", "updating", "maintenance", "offline"];
  const BADGE_TONES = ["accent", "blue", "green", "yellow", "orange", "red"];

  let pendingConfirm = null;
  let productQuery = "";
  let productFilter = "all";
  let orderQuery = "";
  let orderFilter = "all";
  let userQuery = "";
  let userFilter = "all";
  let keyQuery = "";
  let keyFilter = "all";
  let fileQuery = "";
  let lookupQuery = "";
  let lookupLoading = false;
  let lookupError = "";
  let lookupResult = null;
  let lookupProfile = null;
  let lookupProfileLoading = false;

  /* Console connectée au serveur MIZAK PALACE. Aucune donnée locale n'est utilisée. */
  let apiMode = false;
  let apiProducts = null;
  let apiKeys = null;
  let apiActivity = null;
  let apiUsers = null;
  let apiUserStats = null;
  let apiFiles = null;
  let apiFileStats = null;
  let apiOrders = null;
  let apiOrderStats = null;
  let apiLogs = null;
  let apiLogStats = null;
  let loaderConfigured = false;
  let logQuery = "";
  let logCategory = "all";

  /* ============================================================
     Session et stockage local
     ============================================================ */
  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      const value = JSON.parse(raw);
      return value == null ? fallback : value;
    } catch (error) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      M.toast("Stockage saturé", "Impossible d’enregistrer la session administrateur.", "error");
      return false;
    }
  }

  function readSession() {
    const session = readJSON(SESSION_KEY, null);
    return session && session.email ? session : null;
  }

  function readOrders() {
    return apiOrders || [];
  }

  function readUsers() {
    return apiUsers || [];
  }

  function userStats() {
    return apiUserStats || {
      total: 0,
      active: 0,
      banned: 0,
      today: 0,
      week: 0,
      onlineToday: 0,
    };
  }

  function readKeys() {
    return apiKeys || [];
  }

  function readActivity() {
    return apiActivity || [];
  }

  function readSettings() {
    const value = readJSON(SETTINGS_KEY, null);
    return value && typeof value === "object" ? value : defaultSettings();
  }

  function defaultSettings() {
    return {
      storeName: "MIZAK PALACE",
      supportEmail: "support@mizak.gg",
      discord: "discord.gg/mizak",
      promoCode: "MIZAK10",
    };
  }

  function logActivity(iconName, title, text) {
    if (!apiActivity) apiActivity = [];
    apiActivity.unshift({
      icon: iconName || "activity",
      title: title || "Activité",
      text: text || "",
      at: new Date().toISOString(),
    });
    apiActivity = apiActivity.slice(0, 40);
  }

  /* ============================================================
     Utilitaires d'affichage
     ============================================================ */
  function normalize(value) {
    return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function prettyDate(value) {
    const date = value ? new Date(value) : new Date();
    if (isNaN(date.getTime())) return String(value || "—");
    return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
  }

  function prettyDateTime(value) {
    const date = value ? new Date(value) : new Date();
    if (isNaN(date.getTime())) return String(value || "—");
    return prettyDate(value) + " · " + date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  }

  function relativeTime(value) {
    const date = new Date(value);
    if (isNaN(date.getTime())) return "";
    const diff = Date.now() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "à l’instant";
    if (minutes < 60) return "il y a " + minutes + " min";
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return "il y a " + hours + " h";
    const days = Math.floor(hours / 24);
    if (days < 7) return "il y a " + days + " j";
    return prettyDate(value);
  }

  function initials(name) {
    return H.initials(name || "Admin");
  }

  function paymentLabel(value) {
    return { card: "Carte bancaire", paypal: "PayPal", crypto: "Crypto", sepa: "Virement SEPA" }[value] || value || "—";
  }

  function orderStatusTone(status) {
    return {
      "Payée": "is-green",
      "En attente": "is-yellow",
      "Remboursée": "is-blue",
      "Annulée": "is-red",
    }[status] || "";
  }

  function productStatusTone(status) {
    return { undetected: "is-green", updating: "is-yellow", maintenance: "is-red", offline: "" }[status] || "";
  }

  function keyStatusTone(status) {
    return { active: "is-green", revoked: "is-red", expired: "is-yellow" }[status] || "";
  }

  function keyStatusLabel(status) {
    return { active: "Active", revoked: "Révoquée", expired: "Expirée" }[status] || "Active";
  }

  function productPriceLabel(product) {
    const plans = M.availablePlans(product);
    if (!plans.length) return "—";
    if (plans.length === 1) return money(product.prices[plans[0]]) + " · " + M.planLabel(plans[0]);
    return "dès " + money(M.fromPrice(product)) + " · " + plans.length + " formules";
  }

  function productLabel(slug) {
    const product = M.productBySlug(slug);
    return product ? product.name + " " + product.edition : slug || "Produit supprimé";
  }

  function option(value, current, label) {
    return '<option value="' + esc(value) + '"' + (String(value) === String(current) ? " selected" : "") + ">" + esc(label) + "</option>";
  }

  function emptyRow(colspan, title, text) {
    return (
      '<tr><td colspan="' + colspan + '">' +
        '<div class="admin-empty">' +
          '<span class="admin-empty-icon">' + icon("search") + "</span>" +
          "<strong>" + esc(title) + "</strong>" +
          "<p>" + esc(text) + "</p>" +
        "</div>" +
      "</td></tr>"
    );
  }

  function pageHead(eyebrow, title, desc, actions) {
    return (
      '<div class="admin-page-head">' +
        "<div>" +
          '<span class="admin-eyebrow">' + icon("sparkles") + esc(eyebrow) + "</span>" +
          "<h2>" + esc(title) + "</h2>" +
          "<p>" + esc(desc) + "</p>" +
        "</div>" +
        (actions ? '<div class="admin-actions">' + actions + "</div>" : "") +
      "</div>"
    );
  }

  function currentRoute() {
    const hash = window.location.hash.replace(/^#\/?/, "").split("?")[0];
    return ROUTES.indexOf(hash) !== -1 ? hash : "dashboard";
  }

  /* ============================================================
     Authentification
     ============================================================ */
  function loginHTML() {
    return (
      '<div class="admin-login">' +
        '<div class="admin-login-art">' +
          '<div class="admin-login-brand">' + M.logoMark +
            "<div><strong>MIZAK <span>PALACE</span></strong><small>Console d’administration</small></div>" +
          "</div>" +
          '<div class="admin-login-copy">' +
            '<span class="admin-eyebrow">' + icon("lock") + " Espace réservé</span>" +
            "<h1>Pilotez votre <span>Palace</span>.</h1>" +
            "<p>Produits, prix, commandes et licences : tout ce qui fait tourner la boutique depuis une seule console.</p>" +
          "</div>" +
          '<div class="admin-login-features">' +
            "<span>" + icon("shield-check") + " Connexion sécurisée au serveur</span>" +
            "<span>" + icon("package") + " Catalogue et visibilité en temps réel</span>" +
            "<span>" + icon("key") + " Génération de clés en un clic</span>" +
          "</div>" +
        "</div>" +
        '<div class="admin-login-panel">' +
          "<h2>Connexion admin</h2>" +
          "<p>Connectez-vous avec les identifiants administrateur du serveur.</p>" +
          '<form class="admin-login-form" data-admin-form="login">' +
            '<div class="field"><label for="adminEmail">Adresse e-mail</label><div class="input-icon">' + icon("mail") + '<input class="input" id="adminEmail" name="email" type="email" placeholder="admin@mizak.gg" autocomplete="username" required></div></div>' +
            '<div class="field"><label for="adminPassword">Mot de passe</label><div class="input-icon has-action">' + icon("lock") + '<input class="input" id="adminPassword" name="password" type="password" placeholder="Votre mot de passe" autocomplete="current-password" required><button class="input-action" type="button" data-toggle-password aria-label="Afficher le mot de passe">' + icon("eye") + "</button></div></div>" +
            '<div class="admin-login-error" id="adminLoginError" hidden>' + icon("alert") + "<span>Identifiants incorrects. Vérifiez l’e-mail et le mot de passe.</span></div>" +
            '<button class="btn btn-primary btn-full" type="submit">Se connecter ' + icon("arrow-right") + "</button>" +
          "</form>" +
          '<div class="admin-access-card"><span>Accès serveur</span><code>ADMIN_EMAIL</code><code>ADMIN_PASSWORD</code><small>Définis dans les variables Railway.</small></div>' +
          '<div class="admin-login-foot"><a href="index.html">← Retour au site</a><span>Session sécurisée · API</span></div>' +
        "</div>" +
      "</div>"
    );
  }

  function renderLogin() {
    H.render(loginHTML());
    document.title = "Connexion admin — MIZAK PALACE";
    const error = document.getElementById("adminLoginError");
    if (error) error.hidden = true;
  }

  function apiUnavailableHTML() {
    return (
      '<div class="admin-login">' +
        '<div class="admin-login-panel" style="margin:auto">' +
          '<div class="admin-login-brand" style="margin-bottom:24px">' + M.logoMark +
            "<div><strong>MIZAK <span>PALACE</span></strong><small>Console d’administration</small></div>" +
          "</div>" +
          "<h2>Serveur indisponible</h2>" +
          "<p>La console fonctionne uniquement avec l’API MIZAK PALACE. Vérifiez que le serveur est démarré et que <code>/api/v1/health</code> répond.</p>" +
          '<div class="admin-form-actions" style="margin-top:18px">' +
            '<button class="btn btn-primary" type="button" data-admin-retry-api>' + icon("refresh-cw") + " Réessayer</button>" +
            '<a class="btn btn-secondary" href="index.html">Retour au site</a>' +
          "</div>" +
        "</div>" +
      "</div>"
    );
  }

  function renderApiUnavailable() {
    H.render(apiUnavailableHTML());
    document.title = "Serveur indisponible — MIZAK PALACE";
  }

  async function handleLogin(form) {
    const data = new FormData(form);
    const email = String(data.get("email") || "").trim().toLowerCase();
    const password = String(data.get("password") || "");
    const error = document.getElementById("adminLoginError");
    const submit = form.querySelector('button[type="submit"]');
    if (error) error.hidden = true;
    if (submit) submit.disabled = true;

    try {
      if (!apiMode || !API) throw new Error("Serveur MIZAK PALACE indisponible.");
      const result = await API.login(email, password);
      writeJSON(SESSION_KEY, { email: result.email || email, name: result.name || "Administrateur", at: new Date().toISOString() });
      await loadApiData();
      logActivity("shield", "Connexion administrateur", "Session ouverte depuis ce navigateur.");
      if (window.location.hash !== "#dashboard") window.history.replaceState({}, "", "#dashboard");
      renderAdmin();
      M.toast("Bienvenue", "Session administrateur ouverte.");
    } catch (err) {
      if (API && API.hasToken() === false) {
        try { localStorage.removeItem(SESSION_KEY); } catch (errorStorage) { /* ignore */ }
      }
      if (error) {
        error.textContent = err && err.message ? err.message : "Connexion impossible.";
        error.hidden = false;
      }
      const passwordInput = form.querySelector("#adminPassword");
      if (passwordInput) passwordInput.focus();
    } finally {
      if (submit) submit.disabled = false;
    }
  }

  function logout() {
    try { localStorage.removeItem(SESSION_KEY); } catch (error) { /* ignore */ }
    if (API) API.logout();
    window.history.replaceState({}, "", window.location.pathname);
    renderLogin();
    M.toast("Déconnexion", "Session administrateur fermée.");
  }

  /* ============================================================
     Coquille admin
     ============================================================ */
  function navLink(route, label, iconName, count) {
    return (
      '<a href="#' + route + '" data-admin-nav="' + route + '" class="' + (currentRoute() === route ? "active" : "") + '">' +
        icon(iconName) + "<span>" + esc(label) + "</span>" +
        (count != null ? '<span class="admin-nav-count">' + esc(count) + "</span>" : "") +
      "</a>"
    );
  }

  function shellHTML() {
    const session = readSession() || { name: "Administrateur", email: "" };
    const orders = readOrders();
    const keys = readKeys();
    const users = readUsers();
    const activeKeys = keys.filter(function (entry) { return entry.status === "active"; });
    const route = currentRoute();

    return (
      '<div class="admin-shell">' +
        '<aside class="admin-sidebar" id="adminSidebar">' +
          '<div class="admin-brand">' +
            '<a href="#dashboard" aria-label="Tableau de bord">' + M.logoMark + "</a>" +
            '<div class="admin-brand-text"><strong>MIZAK <span>PALACE</span></strong><small>Console admin</small></div>' +
            '<button class="admin-sidebar-close" type="button" data-admin-close aria-label="Fermer le menu">' + icon("x") + "</button>" +
          "</div>" +
          '<span class="admin-side-label">Pilotage</span>' +
          '<nav class="admin-nav" aria-label="Navigation administration">' +
            navLink("dashboard", "Tableau de bord", "dashboard", null) +
            navLink("products", "Produits", "package", D.products.length) +
            navLink("orders", "Commandes", "receipt", orders.length) +
            navLink("users", "Utilisateurs", "user", users.length) +
            navLink("keys", "Clés", "key", activeKeys.length) +
          "</nav>" +
          '<span class="admin-side-label">Système</span>' +
          '<nav class="admin-nav" aria-label="Navigation système">' +
            navLink("logs", "Logs", "activity", (apiLogStats ? apiLogStats.total : null)) +
            navLink("files", "Héberger un fichier", "upload-cloud", (apiFileStats ? apiFileStats.active : null)) +
            navLink("settings", "Paramètres", "settings", null) +
            '<a href="index.html" target="_blank" rel="noopener">' + icon("external") + "<span>Voir le site</span></a>" +
          "</nav>" +
          '<div class="admin-sidebar-foot">' +
            '<div class="admin-user">' +
              '<span class="admin-avatar">' + esc(initials(session.name)) + "</span>" +
              '<div class="admin-user-copy"><strong>' + esc(session.name) + "</strong><span>" + esc(session.email) + "</span></div>" +
            "</div>" +
            '<button class="admin-sidebar-link" type="button" data-admin-logout>' + icon("log-out") + " Déconnexion</button>" +
          "</div>" +
        "</aside>" +
        '<div class="admin-backdrop" data-admin-close></div>' +
        '<div class="admin-main">' +
          '<header class="admin-topbar">' +
            '<div class="admin-topbar-left">' +
              '<button class="admin-menu-toggle" type="button" data-admin-menu aria-label="Ouvrir le menu">' + icon("menu") + "</button>" +
              "<div><span class=\"admin-crumb\">MIZAK PALACE · Console</span><h1>Administration</h1></div>" +
            "</div>" +
            '<div class="admin-topbar-actions">' +
              '<span class="admin-live"><i></i> En ligne</span>' +
              '<a class="btn btn-secondary btn-sm" href="index.html" target="_blank" rel="noopener">' + icon("external") + " <span>Voir le site</span></a>" +
            "</div>" +
          "</header>" +
          '<div class="admin-content" id="adminView"></div>' +
        "</div>" +
      "</div>"
    );
  }

  function renderAdmin() {
    if (!readSession()) { renderLogin(); return; }
    H.render(shellHTML());
    renderView(currentRoute());
    document.title = "Administration — MIZAK PALACE";
  }

  function renderView(route) {
    const host = document.getElementById("adminView");
    if (!host) return;
    let html = "";
    if (route === "dashboard") html = dashboardView();
    else if (route === "products") html = productsView();
    else if (route === "orders") html = ordersView();
    else if (route === "users") html = usersView();
    else if (route === "keys") html = keysView();
    else if (route === "logs") html = logsView();
    else if (route === "files") html = filesView();
    else html = settingsView();
    host.innerHTML = html;
    animateChart();
  }

  function animateChart() {
    const bars = document.querySelectorAll("[data-chart-height]");
    bars.forEach(function (bar) {
      const target = bar.getAttribute("data-chart-height") || "0";
      bar.style.height = "0%";
      bar.getBoundingClientRect();
      bar.style.height = target + "%";
    });
  }

  function closeMobileMenu() {
    const sidebar = document.getElementById("adminSidebar");
    const backdrop = document.querySelector(".admin-backdrop");
    if (sidebar) sidebar.classList.remove("open");
    if (backdrop) backdrop.classList.remove("open");
  }

  /* ============================================================
     Tableau de bord
     ============================================================ */
  function chartDays() {
    const orders = readOrders().filter(function (order) { return order.status === "Payée"; });
    const build = function (endDate) {
      const days = [];
      for (let i = 6; i >= 0; i--) {
        const date = new Date(endDate);
        date.setHours(0, 0, 0, 0);
        date.setDate(date.getDate() - i);
        const key = date.toISOString().slice(0, 10);
        const total = orders.reduce(function (sum, order) {
          return String(order.date || "").slice(0, 10) === key ? sum + (Number(order.total) || 0) : sum;
        }, 0);
        days.push({
          key: key,
          label: date.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", ""),
          total: total,
          today: i === 0,
        });
      }
      return days;
    };

    let days = build(new Date());
    if (!days.some(function (day) { return day.total > 0; })) {
      const dates = orders.map(function (order) { return new Date(order.date); }).filter(function (date) { return !isNaN(date.getTime()); });
      if (dates.length) {
        const latest = new Date(Math.max.apply(null, dates));
        days = build(latest);
        days[days.length - 1].today = true;
      }
    }
    return days;
  }

  function statCard(label, value, iconName, foot) {
    return (
      '<div class="admin-stat">' +
        '<div class="admin-stat-top"><span class="admin-stat-label">' + esc(label) + '</span><span class="admin-stat-icon">' + icon(iconName) + "</span></div>" +
        '<div class="admin-stat-value">' + value + "</div>" +
        '<div class="admin-stat-foot">' + foot + "</div>" +
      "</div>"
    );
  }

  function activityItem(entry) {
    return (
      '<div class="admin-activity-item">' +
        '<span class="admin-activity-dot">' + icon(entry.icon || "activity") + "</span>" +
        '<div class="admin-activity-copy"><strong>' + esc(entry.title) + "</strong><span>" + esc(entry.text) + "</span></div>" +
        '<span class="admin-activity-time">' + esc(relativeTime(entry.at)) + "</span>" +
      "</div>"
    );
  }

  function dashboardView() {
    const orders = readOrders();
    const keys = readKeys();
    const users = readUsers();
    const usersStats = userStats();
    const products = D.products;
    const paid = orders.filter(function (order) { return order.status === "Payée"; });
    const revenue = paid.reduce(function (sum, order) { return sum + (Number(order.total) || 0); }, 0);
    const visible = products.filter(function (product) { return product.visible !== false; });
    const activeKeys = keys.filter(function (entry) { return entry.status === "active"; });
    const days = chartDays();
    const max = Math.max.apply(null, days.map(function (day) { return day.total; }).concat([1]));
    const weekTotal = days.reduce(function (sum, day) { return sum + day.total; }, 0);
    const weekOrders = paid.filter(function (order) {
      return days.some(function (day) { return String(order.date || "").slice(0, 10) === day.key; });
    }).length;

    const statusRows = PRODUCT_STATUSES.map(function (status) {
      const count = products.filter(function (product) { return product.status === status; }).length;
      return { status: status, count: count, pct: products.length ? Math.round((count / products.length) * 100) : 0 };
    });

    const recent = orders.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); }).slice(0, 5);
    const activities = readActivity().slice(0, 6);

    return (
      pageHead(
        "Vue d’ensemble",
        "Tableau de bord",
        "Suivez les ventes, les licences et l’état du catalogue en un coup d’œil.",
        '<button class="btn btn-primary btn-sm" type="button" data-admin-generate>' + icon("key") + " Générer une clé</button>" +
        '<a class="btn btn-secondary btn-sm" href="#orders">' + icon("receipt") + " Commandes</a>"
      ) +
      '<div class="admin-stat-grid">' +
        statCard("Chiffre d’affaires", money(revenue), "wallet", '<span class="up">' + paid.length + " commandes payées</span>") +
        statCard("Commandes", num(orders.length), "receipt", orders.length - paid.length + " en attente ou remboursées") +
        statCard("Clés actives", num(activeKeys.length), "key", keys.length + " clés émises au total") +
        statCard("Produits visibles", visible.length + '<small> / ' + products.length + "</small>", "package", (products.length - visible.length) + " produit(s) masqué(s)") +
        statCard("Utilisateurs", num(users.length), "users", (usersStats.today || 0) + " aujourd’hui · " + (usersStats.onlineToday || 0) + " connecté(s)") +
      "</div>" +
      '<div class="admin-grid">' +
        '<div class="admin-panel">' +
          '<div class="admin-panel-head"><div><h3>Revenus</h3><p>7 derniers jours</p></div><span class="admin-badge-soft is-blue">' + weekOrders + " commandes</span></div>" +
          '<div class="admin-panel-body">' +
            '<div class="admin-chart">' +
              days.map(function (day) {
                const height = Math.max(3, Math.round((day.total / max) * 100));
                return (
                  '<div class="admin-chart-col' + (day.today ? " is-today" : "") + '">' +
                    '<div class="admin-chart-track"><span class="admin-chart-bar" data-chart-height="' + height + '"></span></div>' +
                    '<span class="admin-chart-label">' + esc(day.label) + "</span>" +
                  "</div>"
                );
              }).join("") +
            "</div>" +
            '<div class="admin-chart-total"><strong>' + money(weekTotal) + "</strong><span>sur la période</span></div>" +
          "</div>" +
        "</div>" +
        '<div class="admin-panel">' +
          '<div class="admin-panel-head"><div><h3>État du catalogue</h3><p>Répartition des produits</p></div><a href="#products">Gérer</a></div>' +
          '<div class="admin-panel-body"><div class="admin-status-list">' +
            statusRows.map(function (row) {
              const color = { undetected: "var(--green)", updating: "var(--yellow)", maintenance: "var(--red)", offline: "var(--muted-2)" }[row.status];
              return (
                '<div class="admin-status-row"><span>' + esc(M.statusLabel(row.status)) + "</span>" +
                  '<span class="admin-status-track"><i style="--w:' + row.pct + "%;--c:" + color + '"></i></span>' +
                  "<strong>" + row.count + "</strong></div>"
              );
            }).join("") +
          "</div></div>" +
        "</div>" +
      "</div>" +
      '<div class="admin-grid">' +
        '<div class="admin-panel">' +
          '<div class="admin-panel-head"><div><h3>Dernières commandes</h3><p>Les 5 plus récentes</p></div><a href="#orders">Tout voir</a></div>' +
          '<div class="admin-panel-body admin-panel-body--flush"><div class="admin-table-wrap"><table class="admin-table admin-table--recent"><thead><tr><th>Commande</th><th>Client</th><th>Total</th><th>Statut</th></tr></thead><tbody>' +
            (recent.length
              ? recent.map(function (order) {
                  return (
                    "<tr>" +
                      '<td><strong>' + esc(order.id) + '</strong><br><span class="muted">' + esc(prettyDate(order.date)) + "</span></td>" +
                      "<td>" + esc(order.name || "Client") + '<br><span class="muted">' + esc(order.email || "—") + "</span></td>" +
                      '<td class="num">' + money(Number(order.total) || 0) + "</td>" +
                      '<td><span class="admin-badge-soft ' + orderStatusTone(order.status) + '">' + esc(order.status || "—") + "</span></td>" +
                    "</tr>"
                  );
                }).join("")
              : emptyRow(4, "Aucune commande", "Les commandes passées sur le site apparaîtront ici.")) +
          "</tbody></table></div></div>" +
        "</div>" +
        '<div class="admin-panel">' +
          '<div class="admin-panel-head"><div><h3>Activité</h3><p>Journal de la console</p></div><span class="admin-badge-soft">' + activities.length + "</span></div>" +
          '<div class="admin-panel-body"><div class="admin-activity">' +
            (activities.length ? activities.map(activityItem).join("") : '<p class="muted">Aucune activité pour le moment.</p>') +
          "</div></div>" +
        "</div>" +
      "</div>" +
      '<div class="admin-notice">' + icon("info") + "<div><strong>Données serveur.</strong> Les produits, commandes, licences et utilisateurs sont synchronisés avec l’API MIZAK PALACE. Les changements de statut, de prix et de visibilité sont appliqués au site public en temps réel.</div></div>"
    );
  }

  /* ============================================================
     Produits
     ============================================================ */
  function filteredProducts() {
    const query = normalize(productQuery);
    return D.products.filter(function (product) {
      if (productFilter !== "all" && product.status !== productFilter) return false;
      if (!query) return true;
      const game = M.gameBySlug(product.game);
      return normalize(product.name + " " + product.edition + " " + (game ? game.name : "")).indexOf(query) !== -1;
    });
  }

  function productRow(product) {
    const game = M.gameBySlug(product.game);
    const hidden = product.visible === false;
    return (
      "<tr>" +
        '<td><div class="admin-product-cell">' +
          '<span class="cover-mini" style="--art:url(' + M.asset("assets/img/covers/" + (game ? game.slug : product.game) + ".svg") + ')"></span>' +
          "<div><strong>" + esc(product.name) + "</strong><span>" + esc(product.edition) + "</span></div>" +
        "</div></td>" +
        '<td><span class="muted">' + esc(game ? game.name : product.game) + "</span></td>" +
        '<td><span class="admin-badge-soft ' + productStatusTone(product.status) + '">' + esc(M.statusLabel(product.status)) + "</span></td>" +
        '<td class="num">' + esc(productPriceLabel(product)) + "</td>" +
        "<td>" + (product.badge ? '<span class="admin-badge-soft is-blue">' + esc(product.badge) + "</span>" : '<span class="muted">—</span>') + "</td>" +
        "<td>" + (hidden ? '<span class="admin-badge-soft is-red">Masqué</span>' : '<span class="admin-badge-soft is-green">Visible</span>') + "</td>" +
        '<td><div class="actions">' +
          '<button class="admin-icon-btn" type="button" data-admin-product-edit="' + esc(product.slug) + '" title="Modifier" aria-label="Modifier ' + esc(product.name) + '">' + icon("sliders") + "</button>" +
          '<button class="admin-icon-btn" type="button" data-admin-product-toggle="' + esc(product.slug) + '" title="' + (hidden ? "Afficher" : "Masquer") + '" aria-label="' + (hidden ? "Afficher" : "Masquer") + ' ' + esc(product.name) + '">' + icon(hidden ? "eye-off" : "eye") + "</button>" +
          '<button class="admin-icon-btn" type="button" data-admin-key-for="' + esc(product.slug) + '" title="Générer une clé" aria-label="Générer une clé pour ' + esc(product.name) + '">' + icon("key") + "</button>" +
        "</div></td>" +
      "</tr>"
    );
  }

  function productsView() {
    const list = filteredProducts();
    return (
      pageHead(
        "Catalogue",
        "Produits",
        "Modifiez le statut, les prix, le badge et la visibilité. Chaque changement est répercuté sur le site public.",
        '<button class="btn btn-secondary btn-sm" type="button" data-admin-reset-products>' + icon("refresh-cw") + " Réinitialiser</button>"
      ) +
      '<div class="admin-toolbar">' +
        '<div class="admin-search">' + icon("search") + '<input type="search" placeholder="Rechercher un produit…" data-admin-product-search value="' + esc(productQuery) + '"></div>' +
        '<select class="admin-select" data-admin-product-filter>' +
          option("all", productFilter, "Tous les statuts") +
          PRODUCT_STATUSES.map(function (status) { return option(status, productFilter, M.statusLabel(status)); }).join("") +
        "</select>" +
        '<span class="admin-toolbar-meta" id="adminProductCount">' + list.length + " sur " + D.products.length + " produits</span>" +
      "</div>" +
      '<div class="admin-panel"><div class="admin-panel-body admin-panel-body--flush"><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Produit</th><th>Jeu</th><th>Statut</th><th>Prix</th><th>Badge</th><th>Visibilité</th><th></th></tr></thead><tbody id="adminProductRows">' +
        (list.length ? list.map(productRow).join("") : emptyRow(7, "Aucun produit", "Modifiez votre recherche ou le filtre de statut.")) +
      "</tbody></table></div></div></div>" +
      '<div class="admin-notice">' + icon("info") + "<div><strong>Répercussion immédiate.</strong> Un produit masqué disparaît du catalogue, de la recherche, des pages jeu et des suggestions. Les prix modifiés sont utilisés au prochain chargement du site.</div></div>"
    );
  }

  function updateProductTable() {
    const body = document.getElementById("adminProductRows");
    if (!body) return;
    const list = filteredProducts();
    body.innerHTML = list.length ? list.map(productRow).join("") : emptyRow(7, "Aucun produit", "Modifiez votre recherche ou le filtre de statut.");
    const count = document.getElementById("adminProductCount");
    if (count) count.textContent = list.length + " sur " + D.products.length + " produits";
  }

  function applyApiProducts(list) {
    if (!Array.isArray(list)) return;
    const bySlug = {};
    list.forEach(function (item) {
      if (item && item.slug) bySlug[item.slug] = item;
    });
    D.products.forEach(function (product) {
      const live = bySlug[product.slug];
      if (!live) return;
      if (live.status) product.status = live.status;
      if (typeof live.visible === "boolean") product.visible = live.visible;
      if (typeof live.badge === "string") product.badge = live.badge || null;
      if (typeof live.badgeTone === "string") product.badgeTone = live.badgeTone || null;
      if (live.prices && typeof live.prices === "object") {
        Object.keys(live.prices).forEach(function (plan) {
          const value = Number(live.prices[plan]);
          if (isFinite(value) && value > 0) product.prices[plan] = value;
        });
      }
    });
    D.games.forEach(function (game) {
      game.products = D.products.filter(function (product) {
        return product.game === game.slug && product.visible !== false;
      }).length;
    });
  }

  async function loadApiData() {
    if (!API) throw new Error("Client API indisponible.");
    const data = await API.loadDashboard();
    apiProducts = data.products;
    apiKeys = data.licenses;
    apiActivity = data.activity;
    apiUsers = data.users;
    apiUserStats = data.userStats;
    apiFiles = data.files;
    apiFileStats = data.fileStats;
    apiOrders = data.orders;
    apiOrderStats = data.orderStats;
    apiLogs = data.logs;
    apiLogStats = data.logStats;
    loaderConfigured = !!data.loaderConfigured;
    applyApiProducts(apiProducts);
    return data;
  }

  async function refreshApiSection(section) {
    if (!API) {
      M.toast("Serveur indisponible", "Impossible de recharger les données.", "error");
      return;
    }
    try {
      if (section === "users") {
        const data = await API.loadUsers();
        apiUsers = data.users;
        apiUserStats = data.stats;
      } else if (section === "files") {
        const data = await API.loadFiles();
        apiFiles = data.files;
        apiFileStats = data.stats;
        loaderConfigured = data.loaderConfigured;
      } else if (section === "logs") {
        const data = await API.loadLogs({ limit: 500 });
        apiLogs = data.events;
        apiLogStats = data.stats;
      } else if (section === "orders") {
        const data = await API.loadOrders();
        apiOrders = data.orders;
        apiOrderStats = data.stats;
      } else {
        await loadApiData();
      }
      renderAdmin();
      M.toast("Actualisé", "Les données ont été rechargées depuis le serveur.");
    } catch (error) {
      M.toast("Actualisation impossible", error.message || "L’API n’a pas répondu.", "error");
    }
  }

  function openProductModal(slug) {
    const product = M.productBySlug(slug);
    if (!product) return;
    const game = M.gameBySlug(product.game);
    const plans = M.availablePlans(product);
    const priceFields = plans.map(function (plan) {
      return (
        '<div class="field"><label for="price-' + plan + '">' + esc(M.planLabel(plan)) + "</label>" +
        '<input class="input" id="price-' + plan + '" name="price_' + plan + '" type="number" min="0.01" step="0.01" value="' + Number(product.prices[plan]).toFixed(2) + '"></div>'
      );
    }).join("");

    M.openModal({
      title: "Modifier " + product.name,
      subtitle: product.edition + (game ? " · " + game.name : ""),
      body:
        '<form class="admin-form" data-admin-form="product" data-slug="' + esc(product.slug) + '">' +
          '<div class="admin-form-grid">' +
            '<div class="field"><label for="productStatus">Statut public</label><select class="select" id="productStatus" name="status">' +
              PRODUCT_STATUSES.map(function (status) { return option(status, product.status, M.statusLabel(status)); }).join("") +
            "</select></div>" +
            '<div class="field"><label for="productBadgeTone">Ton du badge</label><select class="select" id="productBadgeTone" name="badgeTone">' +
              option("", product.badgeTone || "", "Aucun") +
              BADGE_TONES.map(function (tone) { return option(tone, product.badgeTone || "", tone); }).join("") +
            "</select></div>" +
            '<div class="field span-2"><label for="productBadge">Texte du badge</label><input class="input" id="productBadge" name="badge" value="' + esc(product.badge || "") + '" placeholder="Best-seller, Nouveau, Populaire…"></div>' +
            '<div class="span-2"><label style="display:block;margin-bottom:6px;color:var(--muted-2);font-size:9px;font-weight:700;letter-spacing:.1em;text-transform:uppercase">Prix par formule</label><div class="admin-price-grid">' + priceFields + "</div></div>" +
            '<label class="admin-check span-2"><input type="checkbox" name="visible"' + (product.visible === false ? "" : " checked") + "> Produit visible sur le site public</label>" +
          "</div>" +
          '<div class="admin-form-actions">' +
            '<button class="btn btn-secondary" type="button" data-modal-close>Annuler</button>' +
            '<button class="btn btn-primary" type="submit">Enregistrer ' + icon("check") + "</button>" +
          "</div>" +
        "</form>",
    });
  }

  async function saveProduct(form) {
    const slug = form.getAttribute("data-slug");
    const product = M.productBySlug(slug);
    if (!product || !API) return;
    const data = new FormData(form);
    const plans = M.availablePlans(product);

    const status = String(data.get("status") || product.status);
    const badge = String(data.get("badge") || "").trim();
    const badgeTone = String(data.get("badgeTone") || "");
    const visible = data.get("visible") === "on";

    const prices = {};
    plans.forEach(function (plan) {
      const value = Number(data.get("price_" + plan));
      if (isFinite(value) && value > 0) prices[plan] = value;
    });

    const submit = form.querySelector('button[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      const updated = await API.saveProduct(slug, {
        status: status,
        badge: badge,
        badgeTone: badgeTone,
        visible: visible,
        prices: prices,
      });
      applyApiProducts([updated]);
      logActivity("sliders", "Produit mis à jour", product.name + " " + product.edition + " · " + productPriceLabel(product));
      M.closeModal();
      renderAdmin();
      M.toast("Produit enregistré", "Les modifications sont appliquées en temps réel sur le site public.");
    } catch (error) {
      M.toast("Enregistrement impossible", error.message || "L’API n’a pas accepté la modification.", "error");
    } finally {
      if (submit) submit.disabled = false;
    }
  }

  async function toggleProduct(slug) {
    const product = M.productBySlug(slug);
    if (!product || !API) return;
    const nextVisible = product.visible === false;

    try {
      const updated = await API.saveProduct(slug, { visible: nextVisible });
      applyApiProducts([updated]);
      logActivity(nextVisible ? "eye" : "eye-off", nextVisible ? "Produit affiché" : "Produit masqué", product.name + " " + product.edition);
      renderAdmin();
      M.toast(nextVisible ? "Produit affiché" : "Produit masqué", product.name + " " + product.edition + (nextVisible ? " est de nouveau visible." : " n’apparaît plus sur le site public."));
    } catch (error) {
      M.toast("Modification impossible", error.message || "L’API n’a pas répondu.", "error");
    }
  }

  function resetProducts() {
    askConfirm({
      title: "Réinitialiser les produits",
      text: "Les statuts, prix, badges et visibilités personnalisés seront supprimés. Le catalogue retrouvera ses valeurs d’origine.",
      confirmLabel: "Réinitialiser",
      onConfirm: async function () {
        if (!API) return;
        try {
          const products = await API.resetProducts();
          apiProducts = products;
          applyApiProducts(products);
          logActivity("refresh-cw", "Catalogue réinitialisé", "Les personnalisations produits ont été supprimées sur le serveur.");
          renderAdmin();
          M.toast("Catalogue réinitialisé", "Les valeurs d’origine sont de nouveau en ligne.");
        } catch (error) {
          M.toast("Réinitialisation impossible", error.message || "L’API n’a pas répondu.", "error");
        }
      },
    });
  }

  /* ============================================================
     Commandes
     ============================================================ */
  function filteredOrders() {
    const query = normalize(orderQuery);
    return readOrders().filter(function (order) {
      if (orderFilter !== "all" && order.status !== orderFilter) return false;
      if (!query) return true;
      return normalize((order.id || "") + " " + (order.name || "") + " " + (order.email || "")).indexOf(query) !== -1;
    }).sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
  }

  function orderRow(order) {
    const items = Array.isArray(order.items) ? order.items : [];
    const count = items.reduce(function (sum, item) { return sum + (Number(item.qty) || 1); }, 0);
    return (
      "<tr>" +
        "<td><strong>" + esc(order.id) + '</strong><br><span class="muted">' + esc(prettyDateTime(order.date)) + "</span></td>" +
        "<td>" + esc(order.name || "Client") + '<br><span class="muted">' + esc(order.email || "—") + "</span></td>" +
        '<td class="num">' + count + " article" + (count > 1 ? "s" : "") + "</td>" +
        '<td class="num">' + money(Number(order.total) || 0) + "</td>" +
        '<td><span class="muted">' + esc(paymentLabel(order.payment)) + "</span></td>" +
        "<td><select class=\"admin-status-select\" data-admin-order-status=\"" + esc(order.id) + '">' +
          ORDER_STATUSES.map(function (status) { return option(status, order.status, status); }).join("") +
        "</select></td>" +
        '<td><div class="actions"><button class="admin-icon-btn" type="button" data-admin-order-view="' + esc(order.id) + '" title="Voir la commande" aria-label="Voir la commande ' + esc(order.id) + '">' + icon("eye") + "</button></div></td>" +
      "</tr>"
    );
  }

  function ordersView() {
    const list = filteredOrders();
    return (
      pageHead(
        "Ventes",
        "Commandes",
        "Suivez les paiements, changez le statut des commandes et exportez l’historique.",
        '<button class="btn btn-secondary btn-sm" type="button" data-admin-export>' + icon("download") + " Exporter CSV</button>" +
        '<button class="btn btn-primary btn-sm" type="button" data-admin-refresh>' + icon("refresh-cw") + " Actualiser</button>"
      ) +
      '<div class="admin-toolbar">' +
        '<div class="admin-search">' + icon("search") + '<input type="search" placeholder="Rechercher une commande, un client…" data-admin-order-search value="' + esc(orderQuery) + '"></div>' +
        '<select class="admin-select" data-admin-order-filter>' +
          option("all", orderFilter, "Tous les statuts") +
          ORDER_STATUSES.map(function (status) { return option(status, orderFilter, status); }).join("") +
        "</select>" +
        '<span class="admin-toolbar-meta" id="adminOrderCount">' + list.length + " commande" + (list.length > 1 ? "s" : "") + "</span>" +
      "</div>" +
      '<div class="admin-panel"><div class="admin-panel-body admin-panel-body--flush"><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Commande</th><th>Client</th><th>Articles</th><th>Total</th><th>Paiement</th><th>Statut</th><th></th></tr></thead><tbody id="adminOrderRows">' +
        (list.length ? list.map(orderRow).join("") : emptyRow(7, "Aucune commande", "Les commandes passées sur le site apparaîtront ici.")) +
      "</tbody></table></div></div></div>" +
      '<div class="admin-notice">' + icon("info") + "<div><strong>Statuts synchronisés.</strong> Le statut choisi est affiché dans l’espace client du client et dans l’historique de la console.</div></div>"
    );
  }

  function updateOrderTable() {
    const body = document.getElementById("adminOrderRows");
    if (!body) return;
    const list = filteredOrders();
    body.innerHTML = list.length ? list.map(orderRow).join("") : emptyRow(7, "Aucune commande", "Modifiez votre recherche ou le filtre de statut.");
    const count = document.getElementById("adminOrderCount");
    if (count) count.textContent = list.length + " commande" + (list.length > 1 ? "s" : "");
  }

  async function updateOrderStatus(id, status) {
    const orders = readOrders();
    const order = orders.find(function (entry) { return entry.id === id; });
    if (!order || !API) return;

    try {
      const updated = await API.updateOrderStatus(order.dbId || order.id, ORDER_STATUS_API[status] || status);
      apiOrders = (apiOrders || []).map(function (entry) { return entry.id === updated.id ? updated : entry; });
      logActivity("receipt", "Statut de commande mis à jour", id + " → " + status);
      M.toast("Commande mise à jour", id + " est maintenant « " + status + " ».");
      if (currentRoute() === "orders") renderAdmin();
    } catch (error) {
      M.toast("Mise à jour impossible", error.message || "L’API n’a pas répondu.", "error");
    }
  }

  function openOrderModal(id) {
    const order = readOrders().find(function (entry) { return entry.id === id; });
    if (!order) return;
    const items = Array.isArray(order.items) ? order.items : [];
    const subtotal = Number(order.subtotal != null ? order.subtotal : order.total) || 0;
    const discount = Number(order.discount) || 0;
    const total = Number(order.total) || 0;

    const body =
      '<div class="admin-order-meta">' +
        "<div><span>Client</span><strong>" + esc(order.name || "—") + "</strong></div>" +
        "<div><span>E-mail</span><strong>" + esc(order.email || "—") + "</strong></div>" +
        "<div><span>Paiement</span><strong>" + esc(paymentLabel(order.payment)) + "</strong></div>" +
        "<div><span>Statut</span><strong>" + esc(order.status || "—") + "</strong></div>" +
      "</div>" +
      '<table class="admin-order-items"><tbody>' +
        (items.length
          ? items.map(function (item) {
              return "<tr><td>" + esc(item.name || "Produit") + " — " + esc(item.edition || "") + '<br><span class="muted">' + esc(item.plan || "") + " × " + (item.qty || 1) + "</span></td><td>" + money(Number(item.total) || 0) + "</td></tr>";
            }).join("")
          : '<tr><td>Commande sans détail produit</td><td>' + money(total) + "</td></tr>") +
      "</tbody></table>" +
      '<div class="admin-order-totals">' +
        "<div><span>Sous-total</span><span>" + money(subtotal) + "</span></div>" +
        (discount > 0 ? "<div><span>Remise</span><span>−" + money(discount) + "</span></div>" : "") +
        "<div><span>Total</span><span>" + money(total) + "</span></div>" +
      "</div>" +
      '<div class="admin-form-actions" style="margin-top:16px"><button class="btn btn-secondary" type="button" data-modal-close>Fermer</button></div>';

    M.openModal({
      title: "Commande " + order.id,
      subtitle: prettyDateTime(order.date),
      body: body,
    });
  }

  function exportOrders() {
    const rows = [["Commande", "Date", "Client", "E-mail", "Paiement", "Articles", "Total", "Statut"]];
    readOrders().forEach(function (order) {
      const items = Array.isArray(order.items) ? order.items : [];
      rows.push([
        order.id || "",
        order.date || "",
        order.name || "",
        order.email || "",
        paymentLabel(order.payment),
        items.map(function (item) { return (item.name || "") + " (" + (item.plan || "") + ")"; }).join(" + "),
        String(Number(order.total) || 0).replace(".", ","),
        order.status || "",
      ]);
    });
    const csv = "\uFEFF" + rows.map(function (row) {
      return row.map(function (cell) { return '"' + String(cell).replace(/"/g, '""') + '"'; }).join(";");
    }).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mizak-commandes.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    M.toast("Export prêt", "Le fichier CSV des commandes a été téléchargé.");
  }

  /* ============================================================
     Utilisateurs
     ============================================================ */
  function filteredUsers() {
    const query = normalize(userQuery);
    return readUsers().filter(function (user) {
      const status = user.status === "banned" ? "banned" : "active";
      if (userFilter !== "all" && status !== userFilter) return false;
      if (!query) return true;
      return normalize((user.name || "") + " " + (user.email || "") + " " + (user.lastIp || "") + " " + (user.registerIp || "")).indexOf(query) !== -1;
    }).sort(function (a, b) { return new Date(b.createdAt || 0) - new Date(a.createdAt || 0); });
  }

  function userRow(user) {
    const banned = user.status === "banned";
    return (
      "<tr>" +
        '<td data-label="Utilisateur"><div class="admin-product-cell">' +
          '<span class="review-avatar">' + esc(initials(user.name || user.email)) + "</span>" +
          "<div><strong>" + esc(user.name || "Joueur") + "</strong><span>" + esc(user.email || "—") + "</span></div>" +
        "</div></td>" +
        '<td data-label="Inscription"><span class="muted">' + esc(prettyDate(user.createdAt)) + "</span></td>" +
        '<td data-label="Dernière connexion"><span class="muted">' + esc(user.lastLoginAt ? prettyDateTime(user.lastLoginAt) : "Jamais") + "</span></td>" +
        '<td data-label="IP"><span class="mono">' + esc(user.lastIp || user.registerIp || "—") + "</span></td>" +
        '<td data-label="Statut"><span class="admin-badge-soft ' + (banned ? "is-red" : "is-green") + '">' + (banned ? "Suspendu" : "Actif") + "</span></td>" +
        '<td data-label="Actions"><div class="actions">' +
          '<button class="admin-icon-btn" type="button" data-admin-user-lookup="' + esc(user.id) + '" title="Fiche complète" aria-label="Ouvrir la fiche complète de ' + esc(user.email || user.name || "ce compte") + '">' + icon("eye") + "</button>" +
          '<button class="admin-icon-btn' + (banned ? "" : " admin-icon-btn--danger") + '" type="button" data-admin-user-toggle="' + esc(user.id) + '" title="' + (banned ? "Réactiver" : "Suspendre") + '" aria-label="' + (banned ? "Réactiver" : "Suspendre") + ' le compte">' + icon(banned ? "unlock" : "ban") + "</button>" +
          '<button class="admin-icon-btn admin-icon-btn--danger" type="button" data-admin-user-delete="' + esc(user.id) + '" title="Supprimer" aria-label="Supprimer le compte">' + icon("trash") + "</button>" +
        "</div></td>" +
      "</tr>"
    );
  }

  /* ---------- Lookup : compte, IP, HWID, clés, loader ---------- */
  function lookupTag(text, tone) {
    return '<span class="admin-lookup-tag' + (tone ? " " + tone : "") + '">' + esc(text) + "</span>";
  }

  function lookupSourceTags(sources) {
    return (sources || []).map(function (source) {
      const tone = String(source).indexOf("échec") !== -1 ? " is-red" : String(source).indexOf("ok") !== -1 ? " is-green" : "";
      return lookupTag(source, tone);
    }).join("");
  }

  function lookupUserCard(entry) {
    const count = Number(entry.licenseCount) || 0;
    return (
      '<button type="button" class="admin-lookup-user" data-admin-user-lookup="' + esc(entry.id) + '">' +
        '<span class="review-avatar">' + esc(initials(entry.name || entry.email)) + "</span>" +
        '<span class="admin-lookup-user-copy"><strong>' + esc(entry.name || "Joueur") + "</strong><span>" + esc(entry.email || "—") + "</span></span>" +
        '<span class="admin-lookup-tags">' +
          (entry.matches || []).map(function (match) { return lookupTag(match, "is-blue"); }).join("") +
          lookupTag(count + " clé" + (count > 1 ? "s" : ""), count ? "is-green" : "") +
        "</span>" +
        '<span class="admin-lookup-user-meta">' + esc(entry.lastSeenAt ? "Vu " + prettyDateTime(entry.lastSeenAt) : "Jamais connecté") + "</span>" +
        '<span class="admin-lookup-arrow">' + icon("arrow-right") + "</span>" +
      "</button>"
    );
  }

  function lookupLicenseTable(list) {
    if (!list || !list.length) return '<p class="admin-lookup-empty">Aucune clé associée pour le moment.</p>';
    return (
      '<div class="admin-table-wrap"><table class="admin-table admin-table--lookup"><thead><tr><th>Clé</th><th>Produit</th><th>Compte</th><th>Machine</th><th>Activité</th><th>Statut</th><th></th></tr></thead><tbody>' +
        list.map(function (entry) {
          const linkedHere = lookupProfile && entry.siteUserId && String(entry.siteUserId) === String(lookupProfile.user.id);
          return (
            "<tr>" +
              '<td data-label="Clé"><span class="mono">' + esc(entry.key) + "</span>" +
                (entry.matches && entry.matches.length ? '<div class="admin-lookup-matches">' + entry.matches.map(function (match) { return lookupTag(match); }).join("") + "</div>" : "") +
              "</td>" +
              '<td data-label="Produit"><strong>' + esc(entry.productName || "—") + '</strong><span class="admin-lookup-sub">' + esc(entry.planLabel || "") + "</span></td>" +
              '<td data-label="Compte">' + (entry.siteUserEmail ? esc(entry.siteUserEmail) : '<span class="muted">Non lié</span>') + "</td>" +
              '<td data-label="Machine"><span class="admin-lookup-machine"><span>IP <b class="mono">' + esc(entry.ip || "—") + '</b></span><span>HWID <b class="mono">' + esc(entry.hwid || "—") + "</b></span></span></td>" +
              '<td data-label="Activité"><span class="muted">' + esc(entry.lastLoginAt ? prettyDateTime(entry.lastLoginAt) : entry.activatedAt ? prettyDateTime(entry.activatedAt) : "—") + "</span></td>" +
              '<td data-label="Statut"><span class="admin-badge-soft ' + (entry.status === "active" ? "is-green" : entry.status === "expired" ? "is-yellow" : "is-red") + '">' + esc(entry.label || entry.status || "—") + "</span></td>" +
              '<td data-label="Actions"><div class="actions">' +
                '<button class="admin-icon-btn" type="button" data-copy="' + esc(entry.key) + '" title="Copier la clé" aria-label="Copier la clé">' + icon("copy") + "</button>" +
                (lookupProfile
                  ? linkedHere
                    ? '<button class="admin-icon-btn admin-icon-btn--danger" type="button" data-admin-lookup-unlink="' + esc(entry.key) + '" title="Délier du compte" aria-label="Délier la clé du compte">' + icon("x") + "</button>"
                    : '<button class="admin-icon-btn" type="button" data-admin-lookup-link="' + esc(entry.key) + '" title="Lier à ce compte" aria-label="Lier la clé à ce compte">' + icon("link") + "</button>"
                  : "") +
              "</div></td>" +
            "</tr>"
          );
        }).join("") +
      "</tbody></table></div>"
    );
  }

  function lookupAttemptTable(list, emptyText) {
    if (!list || !list.length) return '<p class="admin-lookup-empty">' + esc(emptyText || "Aucune connexion loader enregistrée.") + "</p>";
    return (
      '<div class="admin-table-wrap"><table class="admin-table admin-table--lookup"><thead><tr><th>Date</th><th>Clé</th><th>Produit</th><th>IP</th><th>HWID</th><th>Résultat</th><th></th></tr></thead><tbody>' +
        list.map(function (attempt) {
          return (
            "<tr>" +
              '<td data-label="Date"><span class="muted">' + esc(attempt.ts ? prettyDateTime(attempt.ts) : "—") + "</span></td>" +
              '<td data-label="Clé"><span class="mono">' + esc(attempt.key || "—") + "</span></td>" +
              '<td data-label="Produit">' + esc(attempt.productName || "—") + "</td>" +
              '<td data-label="IP"><span class="mono">' + esc(attempt.ip || "—") + "</span></td>" +
              '<td data-label="HWID"><span class="mono">' + esc(attempt.hwid || "—") + "</span></td>" +
              '<td data-label="Résultat"><span class="admin-badge-soft ' + (attempt.success ? "is-green" : "is-red") + '">' + (attempt.success ? "Succès" : "Échec") + "</span></td>" +
              '<td data-label="Actions">' + (attempt.siteUserId ? '<button class="admin-icon-btn" type="button" data-admin-user-lookup="' + esc(attempt.siteUserId) + '" title="Ouvrir la fiche du compte" aria-label="Ouvrir la fiche du compte">' + icon("user") + "</button>" : "") + "</td>" +
            "</tr>"
          );
        }).join("") +
      "</tbody></table></div>"
    );
  }

  function lookupIpTable(rows, kind) {
    const isHwid = kind === "hwid";
    if (!rows || !rows.length) {
      return '<p class="admin-lookup-empty">' + (isHwid ? "Aucun HWID enregistré." : "Aucune adresse IP enregistrée.") + "</p>";
    }
    return (
      '<div class="admin-table-wrap"><table class="admin-table admin-table--lookup"><thead><tr><th>' + (isHwid ? "HWID" : "Adresse IP") + '</th><th>Sources</th><th>Première vue</th><th>Dernière vue</th><th>Loader</th><th>Clés</th></tr></thead><tbody>' +
        rows.map(function (row) {
          return (
            "<tr>" +
              '<td data-label="' + (isHwid ? "HWID" : "IP") + '"><span class="mono">' + esc(isHwid ? row.hwid : row.ip) + "</span></td>" +
              '<td data-label="Sources"><div class="admin-lookup-tags">' + lookupSourceTags(row.sources) + "</div></td>" +
              '<td data-label="Première vue"><span class="muted">' + esc(row.firstSeen ? prettyDateTime(row.firstSeen) : "—") + "</span></td>" +
              '<td data-label="Dernière vue"><span class="muted">' + esc(row.lastSeen ? prettyDateTime(row.lastSeen) : "—") + "</span></td>" +
              '<td data-label="Loader"><span class="admin-lookup-ok">' + (Number(row.success) || 0) + '</span> / <span class="admin-lookup-fail">' + (Number(row.failed) || 0) + "</span></td>" +
              '<td data-label="Clés">' + (Number(row.licenses) || 0) + "</td>" +
            "</tr>"
          );
        }).join("") +
      "</tbody></table></div>"
    );
  }

  function lookupProductTable(products) {
    if (!products || !products.length) return '<p class="admin-lookup-empty">Aucun produit associé.</p>';
    return (
      '<div class="admin-table-wrap"><table class="admin-table admin-table--lookup"><thead><tr><th>Produit</th><th>Clés</th><th>Actives</th><th>Dernière activité</th></tr></thead><tbody>' +
        products.map(function (product) {
          return (
            "<tr>" +
              '<td data-label="Produit"><strong>' + esc(product.name || "—") + "</strong></td>" +
              '<td data-label="Clés">' + (Number(product.keys) || 0) + "</td>" +
              '<td data-label="Actives"><span class="admin-badge-soft is-green">' + (Number(product.activeKeys) || 0) + "</span></td>" +
              '<td data-label="Dernière activité"><span class="muted">' + esc(product.lastLoginAt ? prettyDateTime(product.lastLoginAt) : "—") + "</span></td>" +
            "</tr>"
          );
        }).join("") +
      "</tbody></table></div>"
    );
  }

  function lookupSiteLoginTable(events) {
    if (!events || !events.length) return '<p class="admin-lookup-empty">Aucune connexion au site enregistrée.</p>';
    return (
      '<div class="admin-table-wrap"><table class="admin-table admin-table--lookup"><thead><tr><th>Date</th><th>Adresse IP</th><th>Navigateur</th></tr></thead><tbody>' +
        events.map(function (event) {
          return (
            "<tr>" +
              '<td data-label="Date"><span class="muted">' + esc(event.ts ? prettyDateTime(event.ts) : "—") + "</span></td>" +
              '<td data-label="IP"><span class="mono">' + esc(event.ip || "—") + "</span></td>" +
              '<td data-label="Navigateur"><span class="admin-lookup-ua" title="' + esc(event.userAgent || "") + '">' + esc(event.userAgent || "—") + "</span></td>" +
            "</tr>"
          );
        }).join("") +
      "</tbody></table></div>"
    );
  }

  function lookupSection(title, iconName, body, meta) {
    return (
      '<section class="admin-lookup-section">' +
        '<div class="admin-lookup-section-head"><h3>' + icon(iconName) + esc(title) + "</h3>" +
          (meta ? '<span class="admin-lookup-section-meta">' + esc(meta) + "</span>" : "") +
        "</div>" + body +
      "</section>"
    );
  }

  function lookupProfileStat(label, value, hint) {
    return (
      '<div class="admin-lookup-stat"><span>' + esc(label) + "</span><strong>" + esc(value) + "</strong>" +
        (hint ? "<small>" + esc(hint) + "</small>" : "") +
      "</div>"
    );
  }

  function lookupProfileHTML(profile) {
    const user = profile.user || {};
    const stats = profile.stats || {};
    const banned = user.status === "banned";
    return (
      '<div class="admin-lookup-profile">' +
        '<div class="admin-lookup-profile-head">' +
          '<button class="btn btn-secondary btn-sm" type="button" data-admin-lookup-back>' + icon("arrow-left") + " Retour</button>" +
          '<div class="admin-lookup-profile-id">' +
            '<span class="review-avatar">' + esc(initials(user.name || user.email)) + "</span>" +
            "<div><strong>" + esc(user.name || "Joueur") + "</strong><span>" + esc(user.email || "—") + "</span></div>" +
            '<span class="admin-badge-soft ' + (banned ? "is-red" : "is-green") + '">' + (banned ? "Suspendu" : "Actif") + "</span>" +
          "</div>" +
          '<div class="actions">' +
            '<button class="admin-icon-btn" type="button" data-admin-lookup-refresh title="Actualiser la fiche" aria-label="Actualiser la fiche">' + icon("refresh-cw") + "</button>" +
            '<button class="admin-icon-btn' + (banned ? "" : " admin-icon-btn--danger") + '" type="button" data-admin-user-toggle="' + esc(user.id) + '" title="' + (banned ? "Réactiver" : "Suspendre") + '" aria-label="' + (banned ? "Réactiver" : "Suspendre") + ' le compte">' + icon(banned ? "unlock" : "ban") + "</button>" +
          "</div>" +
        "</div>" +
        '<div class="admin-lookup-stat-grid">' +
          lookupProfileStat("Clés", num(stats.totalLicenses || 0), (stats.assignedLicenses || 0) + " liées au compte") +
          lookupProfileStat("Clés actives", num(stats.activeLicenses || 0), "Toutes clés confondues") +
          lookupProfileStat("Connexions loader", num(stats.totalAttempts || 0), (stats.successfulAttempts || 0) + " succès · " + (stats.failedAttempts || 0) + " échecs") +
          lookupProfileStat("IP vues", num(stats.uniqueIps || 0), "Compte + licences + loader") +
          lookupProfileStat("HWID vus", num(stats.uniqueHwids || 0), "Machines détectées") +
          lookupProfileStat("Dernière activité", stats.lastSeenAt ? prettyDateTime(stats.lastSeenAt) : "—", "Compte ou loader") +
        "</div>" +
        '<div class="admin-lookup-account">' +
          '<span><small>Inscription</small><strong>' + esc(user.createdAt ? prettyDateTime(user.createdAt) : "—") + "</strong></span>" +
          '<span><small>Dernière connexion site</small><strong>' + esc(user.lastLoginAt ? prettyDateTime(user.lastLoginAt) : "Jamais") + "</strong></span>" +
          '<span><small>IP inscription</small><strong class="mono">' + esc(user.registerIp || "—") + "</strong></span>" +
          '<span><small>Dernière IP site</small><strong class="mono">' + esc(user.lastIp || "—") + "</strong></span>" +
        "</div>" +
        '<form class="admin-lookup-link-form" data-admin-lookup-link-form>' +
          icon("link") +
          '<input class="input" type="text" name="key" placeholder="MIZAK-PALACE-XXXX-XXXX-XXXX" autocomplete="off" aria-label="Clé à lier au compte">' +
          '<button class="btn btn-primary btn-sm" type="submit">Lier une clé</button>' +
          '<span class="admin-lookup-link-hint">La clé sera rattachée à ce compte et visible dans sa fiche.</span>' +
        "</form>" +
        lookupSection("Produits", "package", lookupProductTable(profile.products), (profile.products || []).length + " produit(s)") +
        lookupSection("Clés de licence", "key", lookupLicenseTable(profile.licenses), (profile.licenses || []).length + " clé(s)") +
        lookupSection("Adresses IP", "globe", lookupIpTable(profile.ips, "ip"), (profile.ips || []).length + " IP") +
        lookupSection("HWID / machines", "fingerprint", lookupIpTable(profile.hwids, "hwid"), (profile.hwids || []).length + " HWID") +
        lookupSection("Connexions loader", "shield-check", lookupAttemptTable(profile.attempts), (profile.attempts || []).length + " tentative(s)") +
        lookupSection("Connexions au site", "activity", lookupSiteLoginTable(profile.siteLogins), (profile.siteLogins || []).length + " connexion(s)") +
      "</div>"
    );
  }

  function lookupResultsHTML() {
    if (lookupProfileLoading) {
      return '<div class="admin-lookup-loading">' + icon("refresh-cw") + " Chargement de la fiche…</div>";
    }
    if (lookupProfile) return lookupProfileHTML(lookupProfile);
    if (lookupLoading) {
      return '<div class="admin-lookup-loading">' + icon("refresh-cw") + " Recherche dans les comptes, clés et connexions loader…</div>";
    }
    if (lookupError) {
      return '<div class="admin-lookup-alert">' + icon("shield-alert") + "<div><strong>Recherche impossible</strong><p>" + esc(lookupError) + "</p></div></div>";
    }
    if (!lookupResult) {
      return '<div class="admin-lookup-idle">' + icon("search") + "<div><strong>Recherche globale</strong><p>E-mail, pseudo, adresse IP, HWID, clé de licence ou identifiant Discord. Cliquez sur un compte pour ouvrir sa fiche complète.</p></div></div>";
    }

    const users = lookupResult.users || [];
    const licenses = lookupResult.licenses || [];
    const attempts = lookupResult.attempts || [];
    const total = users.length + licenses.length + attempts.length;

    if (!total) {
      return '<div class="admin-lookup-empty-state">' + icon("search") + "<strong>Aucun résultat</strong><p>Aucun compte, clé ou connexion loader ne correspond à « " + esc(lookupResult.query || lookupQuery) + " ».</p></div>";
    }

    return (
      '<div class="admin-lookup-summary"><strong>' + total + "</strong> résultat" + (total > 1 ? "s" : "") + " pour <span class=\"mono\">" + esc(lookupResult.query || lookupQuery) + "</span>" +
        '<button class="btn btn-secondary btn-sm" type="button" data-admin-lookup-clear>Effacer</button></div>' +
      (users.length ? lookupSection("Comptes", "users", '<div class="admin-lookup-user-list">' + users.map(lookupUserCard).join("") + "</div>", users.length + " compte(s)") : "") +
      (licenses.length ? lookupSection("Clés de licence", "key", lookupLicenseTable(licenses), licenses.length + " clé(s)") : "") +
      (attempts.length ? lookupSection("Connexions loader", "shield-check", lookupAttemptTable(attempts), attempts.length + " tentative(s)") : "")
    );
  }

  function lookupPanelHTML() {
    return (
      '<div class="admin-lookup">' +
        '<div class="admin-lookup-head">' +
          '<div><span class="admin-lookup-eyebrow">' + icon("fingerprint") + " Lookup utilisateur</span>" +
            "<h2>Retrouver un compte, une clé, une IP ou un HWID</h2>" +
            "<p>Croise automatiquement le compte site, les licences, les adresses IP, les HWID et l’historique de connexion au loader.</p></div>" +
        "</div>" +
        '<form class="admin-lookup-form" data-admin-lookup-form>' +
          '<div class="admin-search admin-search--lookup">' + icon("search") +
            '<input type="search" name="q" placeholder="E-mail, pseudo, IP, HWID, clé MIZAK-PALACE-… ou Discord" autocomplete="off" data-admin-lookup-input value="' + esc(lookupQuery) + '">' +
          "</div>" +
          '<button class="btn btn-primary" type="submit">' + icon("search") + " Rechercher</button>" +
        "</form>" +
        '<div class="admin-lookup-results" id="adminLookupResults">' + lookupResultsHTML() + "</div>" +
      "</div>"
    );
  }

  function renderLookupResults() {
    const host = document.getElementById("adminLookupResults");
    if (host) host.innerHTML = lookupResultsHTML();
  }

  async function runLookup() {
    const input = document.querySelector("[data-admin-lookup-input]");
    const query = String(input ? input.value : lookupQuery).trim();
    lookupQuery = query;
    lookupProfile = null;
    lookupError = "";
    if (!query) {
      lookupResult = null;
      renderLookupResults();
      return;
    }
    lookupLoading = true;
    renderLookupResults();
    try {
      if (!API) throw new Error("Serveur MIZAK PALACE indisponible.");
      lookupResult = await API.lookup(query);
    } catch (error) {
      lookupResult = null;
      lookupError = error.message || "L’API n’a pas répondu.";
    }
    lookupLoading = false;
    renderLookupResults();
  }

  async function openUserLookup(id, silent) {
    lookupProfile = null;
    lookupProfileLoading = true;
    renderLookupResults();
    try {
      if (!API) throw new Error("Serveur MIZAK PALACE indisponible.");
      lookupProfile = await API.userLookup(id);
      if (!lookupProfile) throw new Error("Utilisateur introuvable.");
    } catch (error) {
      lookupProfileLoading = false;
      renderLookupResults();
      M.toast("Fiche indisponible", error.message || "L’API n’a pas répondu.", "error");
      return;
    }
    lookupProfileLoading = false;
    renderLookupResults();
    const host = document.getElementById("adminLookupResults");
    if (host && !silent) host.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function linkLicenseToProfile(key) {
    if (!lookupProfile) return;
    if (!API) {
      M.toast("Serveur indisponible", "Le rattachement des clés nécessite le serveur.", "error");
      return;
    }
    try {
      const updated = await API.assignLicense(key, lookupProfile.user.id);
      apiKeys = (apiKeys || []).map(function (item) { return item.key === updated.key ? updated : item; });
      logActivity("link", "Clé liée au compte", key + " · " + lookupProfile.user.email);
      M.toast("Clé liée", key + " est maintenant rattachée à " + lookupProfile.user.email + ".");
      await openUserLookup(lookupProfile.user.id, true);
    } catch (error) {
      M.toast("Liaison impossible", error.message || "L’API n’a pas répondu.", "error");
    }
  }

  async function unlinkLicenseFromProfile(key) {
    if (!lookupProfile) return;
    if (!API) {
      M.toast("Serveur indisponible", "Le détachement des clés nécessite le serveur.", "error");
      return;
    }
    try {
      const updated = await API.assignLicense(key, null);
      apiKeys = (apiKeys || []).map(function (item) { return item.key === updated.key ? updated : item; });
      logActivity("unlink", "Clé déliée du compte", key + " · " + lookupProfile.user.email);
      M.toast("Clé déliée", key + " n’est plus rattachée à ce compte.");
      await openUserLookup(lookupProfile.user.id, true);
    } catch (error) {
      M.toast("Détachement impossible", error.message || "L’API n’a pas répondu.", "error");
    }
  }

  function usersView() {
    const list = filteredUsers();
    const stats = userStats();
    return (
      pageHead(
        "Communauté",
        "Utilisateurs",
        "Retrouvez les comptes créés depuis le site, leur dernière connexion et les adresses IP associées.",
        '<button class="btn btn-secondary btn-sm" type="button" data-admin-users-refresh>' + icon("refresh-cw") + " Actualiser</button>"
      ) +
      lookupPanelHTML() +
      '<div class="admin-stat-grid">' +
        statCard("Comptes", num(stats.total || 0), "users", (stats.active || 0) + " actifs · " + (stats.banned || 0) + " suspendus") +
        statCard("Nouveaux aujourd’hui", num(stats.today || 0), "user-check", (stats.week || 0) + " cette semaine") +
        statCard("Connexions du jour", num(stats.onlineToday || 0), "activity", "Dernière activité enregistrée") +
        statCard("Nouveaux (7 j)", num(stats.week || 0), "user-plus", "Inscriptions cette semaine") +
      "</div>" +
      '<div class="admin-toolbar">' +
        '<div class="admin-search">' + icon("search") + '<input type="search" placeholder="Rechercher un pseudo, un e-mail, une IP…" data-admin-user-search value="' + esc(userQuery) + '"></div>' +
        '<select class="admin-select" data-admin-user-filter>' +
          option("all", userFilter, "Tous les comptes") +
          option("active", userFilter, "Actifs") +
          option("banned", userFilter, "Suspendus") +
        "</select>" +
        '<span class="admin-toolbar-meta" id="adminUserCount">' + list.length + " compte" + (list.length > 1 ? "s" : "") + "</span>" +
      "</div>" +
      '<div class="admin-panel"><div class="admin-panel-body admin-panel-body--flush"><div class="admin-table-wrap"><table class="admin-table admin-table--users"><thead><tr><th>Utilisateur</th><th>Inscription</th><th>Dernière connexion</th><th>IP</th><th>Statut</th><th></th></tr></thead><tbody id="adminUserRows">' +
        (list.length ? list.map(userRow).join("") : emptyRow(6, "Aucun utilisateur", "Les comptes créés depuis inscription.html apparaîtront ici.")) +
      "</tbody></table></div></div></div>" +
      '<div class="admin-notice">' + icon("info") + "<div><strong>Comptes du site.</strong> Les inscriptions sont enregistrées dans la base Railway et visibles ici en temps réel. La suspension bloque la connexion sans supprimer l’historique.</div></div>"
    );
  }

  function updateUserTable() {
    const body = document.getElementById("adminUserRows");
    if (!body) return;
    const list = filteredUsers();
    body.innerHTML = list.length ? list.map(userRow).join("") : emptyRow(6, "Aucun utilisateur", "Modifiez votre recherche ou le filtre de statut.");
    const count = document.getElementById("adminUserCount");
    if (count) count.textContent = list.length + " compte" + (list.length > 1 ? "s" : "");
  }

  async function toggleUser(id) {
    const user = readUsers().find(function (item) { return String(item.id) === String(id); });
    if (!user || !API) return;
    const nextStatus = user.status === "banned" ? "active" : "banned";

    try {
      const updated = await API.setUserStatus(id, nextStatus);
      apiUsers = (apiUsers || []).map(function (item) { return String(item.id) === String(id) ? updated : item; });
      logActivity(nextStatus === "banned" ? "ban" : "unlock", nextStatus === "banned" ? "Compte suspendu" : "Compte réactivé", user.email);
      renderAdmin();
      M.toast(nextStatus === "banned" ? "Compte suspendu" : "Compte réactivé", user.email);
    } catch (error) {
      M.toast("Modification impossible", error.message || "L’API n’a pas répondu.", "error");
    }
  }

  function deleteUser(id) {
    const user = readUsers().find(function (item) { return String(item.id) === String(id); });
    if (!user) return;
    askConfirm({
      title: "Supprimer le compte",
      text: "Le compte " + user.email + " sera définitivement supprimé. Les licences et commandes déjà émises ne sont pas supprimées.",
      confirmLabel: "Supprimer",
      onConfirm: async function () {
        if (!API) return;
        try {
          await API.deleteUser(id);
          apiUsers = (apiUsers || []).filter(function (item) { return String(item.id) !== String(id); });
          logActivity("trash", "Compte supprimé", user.email);
          renderAdmin();
          M.toast("Compte supprimé", user.email + " a été retiré.");
        } catch (error) {
          M.toast("Suppression impossible", error.message || "L’API n’a pas répondu.", "error");
        }
      },
    });
  }

  /* ============================================================
     Clés
     ============================================================ */
  function filteredKeys() {
    const query = normalize(keyQuery);
    return readKeys().filter(function (entry) {
      if (keyFilter !== "all" && entry.status !== keyFilter) return false;
      if (!query) return true;
      return normalize((entry.key || "") + " " + productLabel(entry.productSlug) + " " + (entry.planLabel || "") + " " + (entry.ip || "") + " " + (entry.hwid || "")).indexOf(query) !== -1;
    }).sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
  }

  function keyRow(entry) {
    const hasIp = entry.ip && entry.ip !== "Non liée";
    const hasHwid = entry.hwid && entry.hwid !== "Non lié";
    const linked = hasIp || hasHwid;
    return (
      "<tr>" +
        '<td data-label="Clé"><span class="mono">' + esc(entry.key) + "</span></td>" +
        '<td data-label="Produit"><strong>' + esc(productLabel(entry.productSlug)) + "</strong></td>" +
        '<td data-label="Formule"><span class="muted">' + esc(entry.planLabel || M.planLabel(entry.plan)) + "</span></td>" +
        '<td data-label="Machine"><div class="admin-key-machine">' +
          '<span><span class="admin-key-label">IP</span><span class="mono' + (hasIp ? "" : " is-unbound") + '">' + esc(entry.ip || "Non liée") + "</span></span>" +
          '<span><span class="admin-key-label">HWID</span><span class="mono' + (hasHwid ? "" : " is-unbound") + '">' + esc(entry.hwid || "Non lié") + "</span></span>" +
          '<div class="admin-key-links">' +
            '<button type="button" data-admin-key-bind="' + esc(entry.key) + '">Modifier</button>' +
            (linked
              ? '<button type="button" data-admin-key-reset="' + esc(entry.key) + '">Reset HWID + IP</button>'
              : '<span class="admin-key-unbound">Aucune liaison</span>') +
          "</div>" +
        "</div></td>" +
        '<td data-label="Créée"><span class="muted">' + esc(prettyDate(entry.createdAt)) + "</span></td>" +
        '<td data-label="Expire"><span class="muted">' + esc(entry.expires || "—") + "</span></td>" +
        '<td data-label="Statut"><span class="admin-badge-soft ' + keyStatusTone(entry.status) + '">' + esc(keyStatusLabel(entry.status)) + "</span></td>" +
        '<td data-label="Actions"><div class="actions">' +
          '<button class="admin-icon-btn" type="button" data-copy="' + esc(entry.key) + '" title="Copier la clé" aria-label="Copier la clé">' + icon("copy") + "</button>" +
          (entry.status === "expired"
            ? ""
            : '<button class="admin-icon-btn" type="button" data-admin-key-toggle="' + esc(entry.key) + '" title="' + (entry.status === "active" ? "Révoquer" : "Réactiver") + '" aria-label="' + (entry.status === "active" ? "Révoquer" : "Réactiver") + ' la clé">' + icon(entry.status === "active" ? "ban" : "unlock") + "</button>") +
          '<button class="admin-icon-btn admin-icon-btn--danger" type="button" data-admin-key-delete="' + esc(entry.key) + '" title="Supprimer" aria-label="Supprimer la clé">' + icon("trash") + "</button>" +
        "</div></td>" +
      "</tr>"
    );
  }

  function keysView() {
    const list = filteredKeys();
    return (
      pageHead(
        "Licences",
        "Clés",
        "Générez, copiez et révoquez les clés de licence. Chaque clé conserve l’IP et le HWID de la machine qui l’utilise.",
        '<button class="btn btn-primary btn-sm" type="button" data-admin-generate>' + icon("plus") + " Générer des clés</button>"
      ) +
      '<div class="admin-toolbar">' +
        '<div class="admin-search">' + icon("search") + '<input type="search" placeholder="Rechercher une clé, une IP, un HWID…" data-admin-key-search value="' + esc(keyQuery) + '"></div>' +
        '<select class="admin-select" data-admin-key-filter>' +
          option("all", keyFilter, "Tous les statuts") +
          option("active", keyFilter, "Actives") +
          option("revoked", keyFilter, "Révoquées") +
          option("expired", keyFilter, "Expirées") +
        "</select>" +
        '<span class="admin-toolbar-meta" id="adminKeyCount">' + list.length + " clé" + (list.length > 1 ? "s" : "") + "</span>" +
      "</div>" +
      '<div class="admin-panel"><div class="admin-panel-body admin-panel-body--flush"><div class="admin-table-wrap"><table class="admin-table admin-table--keys"><thead><tr><th>Clé</th><th>Produit</th><th>Formule</th><th>Machine</th><th>Créée</th><th>Expire</th><th>Statut</th><th></th></tr></thead><tbody id="adminKeyRows">' +
        (list.length ? list.map(keyRow).join("") : emptyRow(8, "Aucune clé", "Générez une première clé pour la voir apparaître ici.")) +
      "</tbody></table></div></div></div>" +
      '<div class="admin-notice">' + icon("info") + "<div><strong>Liaison IP / HWID.</strong> « Modifier » permet de renseigner ou corriger l’IP et le HWID. « Reset HWID + IP » efface les deux valeurs sans supprimer la licence : le client peut ensuite lier un nouveau PC et une nouvelle connexion.</div></div>"
    );
  }

  function updateKeyTable() {
    const body = document.getElementById("adminKeyRows");
    if (!body) return;
    const list = filteredKeys();
    body.innerHTML = list.length ? list.map(keyRow).join("") : emptyRow(8, "Aucune clé", "Modifiez votre recherche ou le filtre de statut.");
    const count = document.getElementById("adminKeyCount");
    if (count) count.textContent = list.length + " clé" + (list.length > 1 ? "s" : "");
  }

  function planOptionsHTML(product, selectedPlan) {
    return M.availablePlans(product).map(function (plan) {
      return option(plan, selectedPlan, M.planLabel(plan) + " — " + money(product.prices[plan]));
    }).join("");
  }

  function openKeyModal(preselectSlug) {
    const products = D.products.slice();
    if (!products.length) {
      M.toast("Aucun produit", "Le catalogue est vide.", "error");
      return;
    }
    const selected = M.productBySlug(preselectSlug) || products[0];
    const defaultPlan = M.defaultPlan(selected);

    M.openModal({
      title: "Générer des clés",
      subtitle: "Les clés sont ajoutées immédiatement à l’espace client. Elles sont créées non liées : renseignez l’IP et le HWID depuis la colonne Machine.",
      body:
        '<form class="admin-form" data-admin-form="keys">' +
          '<div class="admin-form-grid">' +
            '<div class="field span-2"><label for="keyProduct">Produit</label><select class="select" id="keyProduct" name="product" data-admin-key-product>' +
              products.map(function (product) { return option(product.slug, selected.slug, product.name + " — " + product.edition); }).join("") +
            "</select></div>" +
            '<div class="field"><label for="keyPlan">Formule</label><select class="select" id="keyPlan" name="plan" data-admin-key-plan>' + planOptionsHTML(selected, defaultPlan) + "</select></div>" +
            '<div class="field"><label for="keyQty">Quantité</label><input class="input" id="keyQty" name="qty" type="number" min="1" max="20" value="1"></div>' +
          "</div>" +
          '<div class="admin-form-actions">' +
            '<button class="btn btn-secondary" type="button" data-modal-close>Annuler</button>' +
            '<button class="btn btn-primary" type="submit">' + icon("key") + " Générer</button>" +
          "</div>" +
        "</form>",
    });
  }

  async function generateKeys(form) {
    const data = new FormData(form);
    const product = M.productBySlug(String(data.get("product") || ""));
    const plan = String(data.get("plan") || "");
    if (!product || !product.prices[plan] || !API) {
      M.toast("Formule invalide", "Choisissez un produit et une formule valides.", "error");
      return;
    }
    const qty = Math.min(20, Math.max(1, parseInt(data.get("qty"), 10) || 1));
    const submit = form.querySelector('button[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      const generated = await API.generateLicenses({ productSlug: product.slug, plan: plan, quantity: qty });
      apiKeys = generated.concat(apiKeys || []);
      logActivity("key", qty + " clé" + (qty > 1 ? "s" : "") + " générée" + (qty > 1 ? "s" : ""), product.name + " " + product.edition + " · " + M.planLabel(plan));
      M.closeModal();
      if (currentRoute() === "keys") renderAdmin();
      else window.location.hash = "keys";
      showGeneratedKeys(generated);
      M.toast("Clés générées", qty + " clé" + (qty > 1 ? "s" : "") + " enregistrée" + (qty > 1 ? "s" : "") + " sur le serveur.");
    } catch (error) {
      M.toast("Génération impossible", error.message || "L’API n’a pas répondu.", "error");
    } finally {
      if (submit) submit.disabled = false;
    }
  }

  function showGeneratedKeys(generated) {
    M.openModal({
      title: "Clés générées",
      subtitle: generated.length + " licence" + (generated.length > 1 ? "s" : "") + " prête" + (generated.length > 1 ? "s" : "") + " à être livrée" + (generated.length > 1 ? "s" : "") + ".",
      body:
        '<div class="admin-key-result">' +
          generated.map(function (entry) { return "<code>" + esc(entry.key) + "</code>"; }).join("") +
        "</div>" +
        '<div class="admin-form-actions" style="margin-top:14px">' +
          '<button class="btn btn-secondary" type="button" data-modal-close>Fermer</button>' +
          '<button class="btn btn-primary" type="button" data-admin-copy-generated>' + icon("copy") + " Copier tout</button>" +
        "</div>",
    });
  }

  async function toggleKey(code) {
    const entry = readKeys().find(function (item) { return item.key === code; });
    if (!entry || entry.status === "expired" || !API) return;
    const nextStatus = entry.status === "active" ? "revoked" : "active";

    try {
      const updated = await API.setLicenseStatus(code, nextStatus);
      apiKeys = (apiKeys || []).map(function (item) { return item.key === code ? updated : item; });
      logActivity(updated.status === "active" ? "unlock" : "ban", updated.status === "active" ? "Clé réactivée" : "Clé révoquée", code + " · " + productLabel(updated.productSlug));
      renderAdmin();
      M.toast(updated.status === "active" ? "Clé réactivée" : "Clé révoquée", code);
    } catch (error) {
      M.toast("Modification impossible", error.message || "L’API n’a pas répondu.", "error");
    }
  }

  function openKeyBindModal(code) {
    const entry = readKeys().find(function (item) { return item.key === code; });
    if (!entry) return;
    const hasIp = entry.ip && entry.ip !== "Non liée";
    const hasHwid = entry.hwid && entry.hwid !== "Non lié";
    M.openModal({
      title: "Liaison de la clé",
      subtitle: code + " · " + productLabel(entry.productSlug),
      body:
        '<form class="admin-form" data-admin-form="key-bind">' +
          '<input type="hidden" name="key" value="' + esc(code) + '">' +
          '<div class="admin-form-grid">' +
            '<div class="field span-2"><label for="keyIp">Adresse IP</label><input class="input" id="keyIp" name="ip" value="' + esc(hasIp ? entry.ip : "") + '" placeholder="203.0.113.42" autocomplete="off" required></div>' +
            '<div class="field span-2"><label for="keyHwid">HWID de la machine</label><input class="input" id="keyHwid" name="hwid" value="' + esc(hasHwid ? entry.hwid : "") + '" placeholder="A4F2-9C1B-7E3D-2F80" autocomplete="off" required></div>' +
          "</div>" +
          '<p class="admin-form-hint">L’IP et le HWID sont enregistrés dans la console et affichés dans l’espace client. Le bouton Reset HWID + IP efface les deux valeurs.</p>' +
          '<div class="admin-form-actions">' +
            '<button class="btn btn-secondary" type="button" data-modal-close>Annuler</button>' +
            '<button class="btn btn-primary" type="submit">' + icon("check") + " Enregistrer</button>" +
          "</div>" +
        "</form>",
    });
  }

  async function bindKey(form) {
    const data = new FormData(form);
    const code = String(data.get("key") || "");
    const ip = String(data.get("ip") || "").trim();
    const hwid = String(data.get("hwid") || "").trim().toUpperCase();
    const validIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) && ip.split(".").every(function (part) { return Number(part) <= 255; });
    if (!validIp) {
      M.toast("IP invalide", "Utilisez une adresse IPv4, par exemple 203.0.113.42.", "error");
      return;
    }
    if (!/^[A-Z0-9-]{8,40}$/.test(hwid)) {
      M.toast("HWID invalide", "Le HWID doit contenir au moins 8 caractères (lettres, chiffres et tirets).", "error");
      return;
    }

    if (!API) {
      M.toast("Serveur indisponible", "La liaison nécessite le serveur MIZAK PALACE.", "error");
      return;
    }
    const submit = form.querySelector('button[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      const updated = await API.bindLicense(code, ip, hwid);
      apiKeys = (apiKeys || []).map(function (item) { return item.key === code ? updated : item; });
      logActivity("monitor", "Machine liée", code + " · " + ip + " · " + hwid);
      M.closeModal();
      renderAdmin();
      M.toast("Liaison enregistrée", code + " est maintenant liée à " + hwid + ".");
    } catch (error) {
      M.toast("Liaison impossible", error.message || "L’API n’a pas accepté ces valeurs.", "error");
    } finally {
      if (submit) submit.disabled = false;
    }
  }

  function resetKeyBinding(code) {
    const keys = readKeys();
    const entry = keys.find(function (item) { return item.key === code; });
    if (!entry) return;
    const hasIp = entry.ip && entry.ip !== "Non liée";
    const hasHwid = entry.hwid && entry.hwid !== "Non lié";
    if (!hasIp && !hasHwid) {
      M.toast("Aucune liaison", "Cette clé n’est liée à aucune IP ni aucun HWID.");
      return;
    }
    askConfirm({
      title: "Reset HWID + IP",
      text: "La clé " + code + " sera détachée de la machine " + (hasHwid ? entry.hwid : "—") + " et l’adresse IP " + (hasIp ? entry.ip : "—") + " sera effacée. La licence reste active et pourra être liée à un nouveau PC.",
      confirmLabel: "Reset HWID + IP",
      onConfirm: async function () {
        if (!API) return;
        try {
          const updated = await API.resetLicense(code);
          apiKeys = (apiKeys || []).map(function (item) { return item.key === code ? updated : item; });
          logActivity("refresh-cw", "HWID + IP réinitialisés", code + " · " + productLabel(entry.productSlug));
          renderAdmin();
          M.toast("Liaison réinitialisée", "IP et HWID effacés. La clé peut être liée à une nouvelle machine.");
        } catch (error) {
          M.toast("Reset impossible", error.message || "L’API n’a pas répondu.", "error");
        }
      },
    });
  }

  function deleteKey(code) {
    const entry = readKeys().find(function (item) { return item.key === code; });
    if (!entry) return;
    askConfirm({
      title: "Supprimer la clé",
      text: "La clé " + code + " sera définitivement supprimée de la console et de l’espace client.",
      confirmLabel: "Supprimer",
      onConfirm: async function () {
        if (!API) return;
        try {
          await API.deleteLicense(code);
          apiKeys = (apiKeys || []).filter(function (item) { return item.key !== code; });
          logActivity("trash", "Clé supprimée", code + " · " + productLabel(entry.productSlug));
          renderAdmin();
          M.toast("Clé supprimée", code + " a été retirée du serveur.");
        } catch (error) {
          M.toast("Suppression impossible", error.message || "L’API n’a pas répondu.", "error");
        }
      },
    });
  }

  /* ============================================================
     Hébergement de fichiers (loader)
     ============================================================ */
  function formatBytes(bytes) {
    const value = Number(bytes) || 0;
    if (value < 1024) return value + " o";
    if (value < 1024 * 1024) return (value / 1024).toFixed(1).replace(".", ",") + " Ko";
    if (value < 1024 * 1024 * 1024) return (value / 1024 / 1024).toFixed(2).replace(".", ",") + " Mo";
    return (value / 1024 / 1024 / 1024).toFixed(2).replace(".", ",") + " Go";
  }

  const BUNDLE_FORMAT = "mizak-bundle";
  const BUNDLE_MANIFEST = "mizak-bundle.json";
  const BUNDLE_MAX_BYTES = 240 * 1024 * 1024;
  const BUNDLE_MAX_FILES = 5000;
  const BUNDLE_ENTRY_EXTENSIONS = [".exe", ".bat", ".cmd", ".ps1", ".msi"];

  let zipCrcTable = null;

  function zipCrc32(bytes) {
    if (!zipCrcTable) {
      zipCrcTable = new Uint32Array(256);
      for (let n = 0; n < 256; n += 1) {
        let value = n;
        for (let bit = 0; bit < 8; bit += 1) {
          value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
        }
        zipCrcTable[n] = value >>> 0;
      }
    }
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
      crc = zipCrcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function zipDosDateTime(date) {
    const year = Math.max(1980, date.getFullYear());
    return {
      time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
      date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
    };
  }

  function buildStoredZip(entries) {
    const encoder = new TextEncoder();
    const list = entries.map(function (entry) {
      return {
        path: entry.path,
        data: entry.data,
        crc: zipCrc32(entry.data),
        name: encoder.encode(entry.path),
      };
    });
    let localSize = 0;
    let centralSize = 0;
    list.forEach(function (entry) {
      localSize += 30 + entry.name.length + entry.data.length;
      centralSize += 46 + entry.name.length;
    });
    const output = new Uint8Array(localSize + centralSize + 22);
    const view = new DataView(output.buffer);
    const dos = zipDosDateTime(new Date());
    let offset = 0;

    list.forEach(function (entry) {
      entry.localOffset = offset;
      view.setUint32(offset, 0x04034b50, true); offset += 4;
      view.setUint16(offset, 20, true); offset += 2;
      view.setUint16(offset, 0x0800, true); offset += 2;
      view.setUint16(offset, 0, true); offset += 2;
      view.setUint16(offset, dos.time, true); offset += 2;
      view.setUint16(offset, dos.date, true); offset += 2;
      view.setUint32(offset, entry.crc, true); offset += 4;
      view.setUint32(offset, entry.data.length, true); offset += 4;
      view.setUint32(offset, entry.data.length, true); offset += 4;
      view.setUint16(offset, entry.name.length, true); offset += 2;
      view.setUint16(offset, 0, true); offset += 2;
      output.set(entry.name, offset); offset += entry.name.length;
      output.set(entry.data, offset); offset += entry.data.length;
    });

    const centralStart = offset;
    list.forEach(function (entry) {
      view.setUint32(offset, 0x02014b50, true); offset += 4;
      view.setUint16(offset, 20, true); offset += 2;
      view.setUint16(offset, 20, true); offset += 2;
      view.setUint16(offset, 0x0800, true); offset += 2;
      view.setUint16(offset, 0, true); offset += 2;
      view.setUint16(offset, dos.time, true); offset += 2;
      view.setUint16(offset, dos.date, true); offset += 2;
      view.setUint32(offset, entry.crc, true); offset += 4;
      view.setUint32(offset, entry.data.length, true); offset += 4;
      view.setUint32(offset, entry.data.length, true); offset += 4;
      view.setUint16(offset, entry.name.length, true); offset += 2;
      view.setUint16(offset, 0, true); offset += 2;
      view.setUint16(offset, 0, true); offset += 2;
      view.setUint16(offset, 0, true); offset += 2;
      view.setUint16(offset, 0, true); offset += 2;
      view.setUint32(offset, 0, true); offset += 4;
      view.setUint32(offset, entry.localOffset, true); offset += 4;
      output.set(entry.name, offset); offset += entry.name.length;
    });

    const centralEnd = offset;
    view.setUint32(offset, 0x06054b50, true); offset += 4;
    view.setUint16(offset, 0, true); offset += 2;
    view.setUint16(offset, 0, true); offset += 2;
    view.setUint16(offset, list.length, true); offset += 2;
    view.setUint16(offset, list.length, true); offset += 2;
    view.setUint32(offset, centralEnd - centralStart, true); offset += 4;
    view.setUint32(offset, centralStart, true); offset += 4;
    view.setUint16(offset, 0, true); offset += 2;
    return output;
  }

  function sanitizeBundlePath(value) {
    const cleaned = String(value || "")
      .replace(/\\/g, "/")
      .split("/")
      .map(function (part) {
        return part
          .replace(/[\u0000-\u001f<>:"|?*]/g, "-")
          .trim()
          .replace(/[. ]+$/g, "");
      })
      .filter(function (part) { return part && part !== "." && part !== ".."; })
      .join("/")
      .replace(/^\/+/, "")
      .slice(0, 300);
    return cleaned || "fichier";
  }

  function uniqueBundlePath(value, used) {
    const clean = sanitizeBundlePath(value);
    const slash = clean.lastIndexOf("/");
    const dot = clean.lastIndexOf(".");
    const base = dot > slash ? clean.slice(0, dot) : clean;
    const ext = dot > slash ? clean.slice(dot) : "";
    let candidate = clean;
    let index = 2;
    while (used[candidate.toLowerCase()]) {
      candidate = base + "-" + index + ext;
      index += 1;
    }
    used[candidate.toLowerCase()] = true;
    return candidate;
  }

  function collectBundleFiles(form) {
    if (!form) return [];
    const fileInput = form.querySelector("#fileInput");
    const folderInput = form.querySelector("#folderInput");
    const used = {};
    const entries = [];

    function add(file, fromFolder) {
      if (!file) return;
      const relative = String((fromFolder && file.webkitRelativePath) || file.name || "fichier").replace(/\\/g, "/");
      let parts = relative.split("/").filter(function (part) { return part && part !== "." && part !== ".."; });
      if (fromFolder && parts.length > 1) parts = parts.slice(1);
      let path = sanitizeBundlePath(parts.join("/"));
      if (path.toLowerCase() === BUNDLE_MANIFEST) path = "mizak-bundle.user.json";
      path = uniqueBundlePath(path, used);
      entries.push({ file: file, path: path });
    }

    if (fileInput && fileInput.files) {
      Array.prototype.forEach.call(fileInput.files, function (file) { add(file, false); });
    }
    if (folderInput && folderInput.files) {
      Array.prototype.forEach.call(folderInput.files, function (file) { add(file, true); });
    }
    return entries;
  }

  function bundleExecutables(entries) {
    return entries.filter(function (entry) {
      const lower = entry.path.toLowerCase();
      return BUNDLE_ENTRY_EXTENSIONS.some(function (ext) { return lower.endsWith(ext); });
    });
  }

  function autoBundleEntry(entries) {
    const executables = bundleExecutables(entries);
    for (let i = 0; i < BUNDLE_ENTRY_EXTENSIONS.length; i += 1) {
      const ext = BUNDLE_ENTRY_EXTENSIONS[i];
      const found = executables.find(function (entry) { return entry.path.toLowerCase().endsWith(ext); });
      if (found) return found.path;
    }
    return "";
  }

  function bundleEntryOptions(entries, selected) {
    const executables = bundleExecutables(entries);
    const auto = autoBundleEntry(entries);
    return (
      '<option value="">Automatique — ' + esc(auto || "aucun exécutable") + "</option>" +
      executables.map(function (entry) {
        return '<option value="' + esc(entry.path) + '"' + (entry.path === selected ? " selected" : "") + ">" + esc(entry.path) + "</option>";
      }).join("")
    );
  }

  function usesBundleUpload(form, entries) {
    const folderInput = form ? form.querySelector("#folderInput") : null;
    const hasFolder = !!(folderInput && folderInput.files && folderInput.files.length);
    return entries.length > 1 || hasFolder;
  }

  function suggestBundleName(form, entries) {
    const folderInput = form ? form.querySelector("#folderInput") : null;
    const firstFolder = folderInput && folderInput.files ? folderInput.files[0] : null;
    if (firstFolder && firstFolder.webkitRelativePath) {
      const root = firstFolder.webkitRelativePath.replace(/\\/g, "/").split("/")[0];
      if (root) return root;
    }
    if (!entries.length) return "";
    const name = entries[0].path.split("/").pop() || "pack";
    return name.replace(/\.[^.]+$/, "") || name;
  }

  function bundleFileName(value) {
    const clean = String(value || "pack")
      .replace(/[\\/:*?"<>|]/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\.zip$/i, "")
      .slice(0, 110)
      .trim();
    return (clean || "pack") + ".zip";
  }

  async function buildBundleZip(entries, meta) {
    const zipEntries = [];
    const manifestFiles = [];
    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      const data = new Uint8Array(await entry.file.arrayBuffer());
      zipEntries.push({ path: entry.path, data: data });
      manifestFiles.push({
        path: entry.path,
        size: data.length,
        crc32: ("00000000" + zipCrc32(data).toString(16)).slice(-8),
      });
    }
    const manifest = {
      format: BUNDLE_FORMAT,
      formatVersion: 1,
      name: meta.name,
      version: meta.version,
      channel: meta.channel,
      entry: meta.entry || "",
      install: {
        mode: "extract",
        root: ".",
        launch: meta.entry ? "entry" : "none",
      },
      files: manifestFiles,
      createdAt: new Date().toISOString(),
    };
    if (meta.notes) manifest.notes = meta.notes;
    zipEntries.unshift({
      path: BUNDLE_MANIFEST,
      data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
    });
    return buildStoredZip(zipEntries);
  }

  function updateBundleSummary(form) {
    if (!form) return;
    const entries = collectBundleFiles(form);
    const summary = form.querySelector("#bundleSummary");
    const title = form.querySelector("#bundleTitle");
    const meta = form.querySelector("#bundleMeta");
    const count = form.querySelector("#bundleCount");
    const list = form.querySelector("#bundleList");
    const hint = form.querySelector("#bundleHint");
    const entrySelect = form.querySelector("#fileEntry");
    const nameInput = form.querySelector("#fileName");
    const submit = form.querySelector('button[type="submit"]');
    const archive = usesBundleUpload(form, entries);
    const total = entries.reduce(function (sum, entry) { return sum + (entry.file.size || 0); }, 0);
    const executables = bundleExecutables(entries);
    const auto = autoBundleEntry(entries);
    const selected = entrySelect ? entrySelect.value : "";
    const resolved = selected || auto;

    if (entrySelect) {
      entrySelect.innerHTML = bundleEntryOptions(entries, selected);
      if (selected && !executables.some(function (entry) { return entry.path === selected; })) entrySelect.value = "";
      entrySelect.disabled = !archive;
    }

    const suggestion = suggestBundleName(form, entries);
    if (nameInput && (!nameInput.value.trim() || nameInput.dataset.auto === "1")) {
      nameInput.value = suggestion;
      nameInput.dataset.auto = "1";
    }

    if (summary) summary.dataset.state = entries.length ? "ready" : "empty";
    if (submit && !submit.disabled) {
      submit.innerHTML = icon("upload-cloud") + (archive ? " Créer le pack et l’envoyer" : entries.length ? " Envoyer le fichier" : " Créer le pack et l’envoyer");
    }
    if (title) {
      title.textContent = entries.length
        ? entries.length + (entries.length > 1 ? " fichiers" : " fichier") + (archive ? " dans le pack" : " sélectionné")
        : "Aucun fichier sélectionné";
    }
    if (count) count.textContent = entries.length + (entries.length > 1 ? " fichiers" : " fichier");
    if (meta) {
      meta.textContent = entries.length
        ? formatBytes(total) + (archive
          ? " · archive ZIP · " + (executables.length ? "entrée : " + (resolved || auto) : "aucun exécutable")
          : " · envoi direct, sans ZIP")
        : "Ajoutez des fichiers ou un dossier pour préparer le pack.";
    }
    if (list) {
      list.innerHTML = entries.length
        ? entries.slice(0, 6).map(function (entry) {
            return '<li><span>' + icon("file-text") + "</span><code>" + esc(entry.path) + "</code><small>" + esc(formatBytes(entry.file.size)) + "</small></li>";
          }).join("") +
          (entries.length > 6 ? '<li class="admin-bundle-more">+ ' + (entries.length - 6) + " autre" + (entries.length - 6 > 1 ? "s" : "") + " fichier" + (entries.length - 6 > 1 ? "s" : "") + "…</li>" : "")
        : "";
    }
    if (hint) {
      if (!entries.length) {
        hint.innerHTML = "Le ZIP contiendra un manifeste <code>mizak-bundle.json</code>, la liste des fichiers et leur empreinte CRC32.";
      } else if (!archive) {
        hint.innerHTML = "Un seul fichier : envoi direct, sans ZIP. Sélectionnez au moins deux fichiers ou un dossier pour créer un pack.";
      } else if (!executables.length) {
        hint.innerHTML = "Aucun exécutable détecté : le loader extraira tous les fichiers sans lancer de programme.";
      } else {
        hint.innerHTML = "Entrée du pack : <code>" + esc(resolved || auto) + "</code>. Le loader extrait le ZIP puis lance ce fichier.";
      }
    }
    if (total > BUNDLE_MAX_BYTES) {
      amountWarning(form, total);
    } else {
      clearAmountWarning(form);
    }
  }

  function amountWarning(form, total) {
    const hint = form.querySelector("#bundleHint");
    if (!hint) return;
    hint.innerHTML = "<strong>Pack trop lourd :</strong> " + esc(formatBytes(total)) + " sélectionnés. La limite est de 240 Mo pour un seul envoi.";
    hint.classList.add("is-error");
  }

  function clearAmountWarning(form) {
    const hint = form.querySelector("#bundleHint");
    if (hint) hint.classList.remove("is-error");
  }

  function fileList() {
    return apiFiles || [];
  }

  function filteredFiles() {
    const query = normalize(fileQuery);
    return fileList().filter(function (file) {
      if (!query) return true;
      return normalize((file.name || "") + " " + (file.version || "") + " " + (file.channel || "") + " " + (file.sha256 || "") + " " + (file.kind || "") + " " + (file.entry || "") + " " + (file.fileCount || "")).indexOf(query) !== -1;
    });
  }

  function fileRow(file) {
    const active = file.active !== false;
    const bundle = file.kind === "bundle";
    const fileCount = Number(file.fileCount) || 1;
    const metaLine = bundle
      ? "PACK · " + num(fileCount) + " fichier" + (fileCount > 1 ? "s" : "") + " · v" + (file.version || "1.0.0")
      : (file.channel || "stable") + " · v" + (file.version || "1.0.0");
    return (
      "<tr>" +
        '<td data-label="Fichier"><div class="admin-file-cell">' +
          '<span class="admin-file-icon">' + icon(bundle ? "package" : "file-text") + "</span>" +
          "<div><strong>" + esc(file.name) + "</strong><span>" + esc(metaLine) + "</span>" +
            (bundle ? '<span class="admin-file-sub">Entrée : ' + esc(file.entry || "aucune (extraction seule)") + "</span>" : "") +
          "</div>" +
        "</div></td>" +
        '<td data-label="Taille"><span class="muted">' + esc(formatBytes(file.size)) + "</span></td>" +
        '<td data-label="SHA-256"><span class="mono admin-hash" title="' + esc(file.sha256 || "") + '">' + esc((file.sha256 || "").slice(0, 16) || "—") + "…</span></td>" +
        '<td data-label="Téléchargements"><span class="muted">' + num(file.downloads || 0) + "</span></td>" +
        '<td data-label="Statut"><span class="admin-badge-soft ' + (active ? "is-green" : "is-red") + '">' + (active ? "En ligne" : "Désactivé") + "</span></td>" +
        '<td data-label="Actions"><div class="actions">' +
          '<button class="admin-icon-btn" type="button" data-admin-file-copy="' + esc(file.id) + '" title="Copier le lien loader" aria-label="Copier le lien loader">' + icon("link") + "</button>" +
          '<button class="admin-icon-btn" type="button" data-admin-file-download="' + esc(file.id) + '" title="Télécharger (admin)" aria-label="Télécharger le fichier">' + icon("download") + "</button>" +
          '<button class="admin-icon-btn" type="button" data-admin-file-toggle="' + esc(file.id) + '" title="' + (active ? "Désactiver" : "Activer") + '" aria-label="' + (active ? "Désactiver" : "Activer") + ' le fichier">' + icon(active ? "eye-off" : "eye") + "</button>" +
          '<button class="admin-icon-btn admin-icon-btn--danger" type="button" data-admin-file-delete="' + esc(file.id) + '" title="Supprimer" aria-label="Supprimer le fichier">' + icon("trash") + "</button>" +
        "</div></td>" +
      "</tr>"
    );
  }

  /* ============================================================
     Logs
     ============================================================ */
  const LOG_CATEGORIES = [
    ["all", "Tout"],
    ["purchases", "Achats"],
    ["keys", "Clés & licences"],
    ["loader", "Connexions loader"],
    ["accounts", "Connexions comptes"],
    ["admin", "Actions admin"],
    ["security", "Sécurité"],
    ["files", "Fichiers"],
    ["products", "Produits"],
  ];

  const LOG_CATEGORY_LABELS = {
    purchases: "Achat",
    keys: "Licence",
    loader: "Loader",
    accounts: "Compte",
    admin: "Admin",
    security: "Sécurité",
    files: "Fichier",
    products: "Produit",
  };

  const LOG_CATEGORY_ICONS = {
    purchases: "receipt",
    keys: "key",
    loader: "shield-check",
    accounts: "user-check",
    admin: "settings",
    security: "shield-alert",
    files: "hard-drive",
    products: "package",
  };

  function logSeverityLabel(value) {
    if (value === "success") return "Succès";
    if (value === "warning") return "Alerte";
    if (value === "error") return "Erreur";
    return "Info";
  }

  function logSeverityTone(value) {
    if (value === "success") return "is-green";
    if (value === "warning") return "is-yellow";
    if (value === "error") return "is-red";
    return "is-blue";
  }

  function readLogs() {
    return apiLogs || [];
  }

  function logStats() {
    return apiLogStats || {
      total: 0,
      purchases: 0,
      keys: 0,
      loader: 0,
      accounts: 0,
      admin: 0,
      security: 0,
      files: 0,
      products: 0,
    };
  }

  function filteredLogs() {
    const query = normalize(logQuery);
    return readLogs().filter(function (event) {
      if (logCategory !== "all" && (event.categories || [event.category]).indexOf(logCategory) === -1) return false;
      if (!query) return true;
      return normalize([
        event.label,
        event.action,
        event.actor,
        event.target,
        event.details,
        event.ip,
        event.hwid,
      ].join(" ")).indexOf(query) !== -1;
    });
  }

  function logRow(event) {
    const category = event.category || "admin";
    const tone = logSeverityTone(event.severity);
    return (
      '<div class="admin-log-row">' +
        '<span class="admin-log-icon ' + tone + '">' + icon(LOG_CATEGORY_ICONS[category] || "activity") + "</span>" +
        '<div class="admin-log-body">' +
          '<div class="admin-log-title">' +
            "<strong>" + esc(event.label || event.action || "Événement") + "</strong>" +
            '<span class="admin-log-cat">' + esc(LOG_CATEGORY_LABELS[category] || category) + "</span>" +
            '<span class="admin-log-sev ' + tone + '">' + esc(logSeverityLabel(event.severity)) + "</span>" +
          "</div>" +
          (event.details ? '<p class="admin-log-details">' + esc(event.details) + "</p>" : "") +
          '<div class="admin-log-meta">' +
            (event.actor ? "<span>" + icon("user") + esc(event.actor) + "</span>" : "") +
            (event.target ? "<span>" + icon("target") + esc(event.target) + "</span>" : "") +
            (event.ip ? '<span class="mono">' + esc(event.ip) + "</span>" : "") +
            (event.hwid ? '<span class="mono">HWID ' + esc(event.hwid) + "</span>" : "") +
            '<span class="admin-log-time">' + esc(event.ts ? prettyDateTime(event.ts) : "—") + "</span>" +
          "</div>" +
        "</div>" +
      "</div>"
    );
  }

  function logRowsHTML(list) {
    if (!list.length) {
      return '<div class="admin-empty"><span class="admin-empty-icon">' + icon("activity") + "</span><strong>Aucun événement</strong><p>Modifiez le filtre ou la recherche pour afficher d’autres lignes du journal.</p></div>";
    }
    return list.map(logRow).join("");
  }

  function logsView() {
    const list = filteredLogs();
    const stats = logStats();
    return (
      pageHead(
        "Système",
        "Logs",
        "Journal consolidé : achats, générations de clés, connexions loader, connexions au site et actions de l’administration.",
        '<button class="btn btn-secondary btn-sm" type="button" data-admin-logs-refresh>' + icon("refresh-cw") + " Actualiser</button>"
      ) +
      '<div class="admin-stat-grid">' +
        statCard("Événements", num(stats.total || 0), "activity", "Toutes sources confondues") +
        statCard("Achats", num(stats.purchases || 0), "receipt", "Commandes enregistrées") +
        statCard("Clés & licences", num(stats.keys || 0), "key", "Générations, resets, révocations") +
        statCard("Connexions loader", num(stats.loader || 0), "shield-check", (stats.security || 0) + " alerte(s) sécurité") +
        statCard("Connexions comptes", num(stats.accounts || 0), "user-check", "Historique des connexions site") +
        statCard("Actions admin", num(stats.admin || 0), "settings", "Clés, bans, produits, fichiers") +
        statCard("Sécurité", num(stats.security || 0), "shield-alert", "Échecs loader et alertes") +
      "</div>" +
      '<div class="admin-toolbar">' +
        '<div class="admin-search">' + icon("search") + '<input type="search" placeholder="Rechercher un client, une clé, une IP, un HWID, une action…" data-admin-log-search value="' + esc(logQuery) + '"></div>' +
        '<select class="admin-select" data-admin-log-filter>' +
          LOG_CATEGORIES.map(function (entry) { return option(entry[0], logCategory, entry[1]); }).join("") +
        "</select>" +
        '<span class="admin-toolbar-meta" id="adminLogCount">' + list.length + " événement" + (list.length > 1 ? "s" : "") + "</span>" +
      "</div>" +
      '<div class="admin-panel"><div class="admin-panel-head"><div><h3>Journal complet</h3><p>Les 500 derniers événements chargés depuis le serveur.</p></div><span class="admin-badge-soft is-blue">Serveur</span></div>' +
        '<div class="admin-panel-body admin-log-list" id="adminLogRows">' + logRowsHTML(list) + "</div>" +
      "</div>" +
      '<div class="admin-notice">' + icon("info") + "<div><strong>Lecture seule.</strong> Chaque achat, génération de clé, connexion loader, connexion compte et action administrateur est conservé avec son auteur, sa cible, l’IP et le HWID lorsqu’ils sont disponibles.</div></div>"
    );
  }

  function updateLogList() {
    const host = document.getElementById("adminLogRows");
    if (!host) return;
    const list = filteredLogs();
    host.innerHTML = logRowsHTML(list);
    const count = document.getElementById("adminLogCount");
    if (count) count.textContent = list.length + " événement" + (list.length > 1 ? "s" : "");
  }

  function filesView() {
    const stats = apiFileStats || { total: 0, active: 0, packs: 0, downloads: 0, bytes: 0 };
    const list = filteredFiles();
    return (
      pageHead(
        "Système",
        "Héberger un fichier",
        "Réunissez plusieurs fichiers ou un dossier complet dans un seul pack ZIP, puis partagez un unique lien loader qui installe tout.",
        '<button class="btn btn-secondary btn-sm" type="button" data-admin-files-refresh>' + icon("refresh-cw") + " Actualiser</button>"
      ) +
      (!loaderConfigured ? '<div class="notice notice--yellow mb-24">' + icon("key") + "<div><strong>LOADER_KEY manquante.</strong> Ajoutez une clé secrète dans les variables Railway pour autoriser le téléchargement par le loader. Sans elle, les liens renvoient « Loader requis ».</div></div>" : "") +
      '<div class="admin-stat-grid">' +
        statCard("Fichiers", num(stats.total || 0), "hard-drive", (stats.active || 0) + " en ligne · " + num(stats.packs || 0) + " pack" + (Number(stats.packs) > 1 ? "s" : "")) +
        statCard("Téléchargements", num(stats.downloads || 0), "download", "Compteur loader cumulé") +
        statCard("Stockage", formatBytes(stats.bytes), "database", "Volume Railway /data") +
        statCard("Accès", loaderConfigured ? "Privé" : "À configurer", "shield", "Clé loader obligatoire") +
      "</div>" +
      '<div class="admin-grid admin-grid--even">' +
        '<div class="admin-panel">' +
          '<div class="admin-panel-head"><div><h3>Créer un pack d’installation</h3><p>Plusieurs fichiers → un ZIP → un seul lien</p></div></div>' +
          '<div class="admin-panel-body">' +
            '<form class="admin-form" data-admin-form="file-upload">' +
              '<div class="admin-form-grid">' +
                '<div class="field"><label for="fileInput">Fichiers</label><input class="input admin-file-input" id="fileInput" name="files" type="file" multiple><span class="field-hint">Sélectionnez un ou plusieurs fichiers. Dès 2 fichiers, ils sont réunis dans un seul ZIP.</span></div>' +
                '<div class="field"><label for="folderInput">Dossier complet</label><input class="input admin-file-input" id="folderInput" name="folder" type="file" webkitdirectory directory multiple><span class="field-hint">Le contenu du dossier est ajouté au pack. Les sous-dossiers sont conservés, le dossier racine est retiré.</span></div>' +
              "</div>" +
              '<div class="admin-bundle" id="bundleSummary" data-state="empty">' +
                '<div class="admin-bundle-head">' +
                  '<span class="admin-bundle-icon">' + icon("package") + "</span>" +
                  '<div class="admin-bundle-copy"><strong id="bundleTitle">Aucun fichier sélectionné</strong><span id="bundleMeta">Ajoutez des fichiers ou un dossier pour préparer le pack.</span></div>' +
                  '<span class="admin-badge-soft is-blue" id="bundleCount">0 fichier</span>' +
                "</div>" +
                '<ul class="admin-bundle-list" id="bundleList"></ul>' +
                '<p class="admin-bundle-hint" id="bundleHint">Le ZIP contiendra un manifeste <code>mizak-bundle.json</code>, la liste des fichiers et leur empreinte CRC32.</p>' +
              "</div>" +
              '<div class="admin-form-grid">' +
                '<div class="field"><label for="fileName">Nom du pack</label><input class="input" id="fileName" name="name" placeholder="RobRun" maxlength="100"></div>' +
                '<div class="field"><label for="fileVersion">Version</label><input class="input" id="fileVersion" name="version" value="1.0.0" maxlength="40"></div>' +
              "</div>" +
              '<div class="admin-form-grid">' +
                '<div class="field"><label for="fileChannel">Canal</label><select class="select" id="fileChannel" name="channel"><option value="stable">Stable</option><option value="beta">Bêta</option><option value="dev">Dev</option></select></div>' +
                '<div class="field"><label for="fileEntry">Fichier à lancer</label><select class="select" id="fileEntry" name="entry"><option value="">Automatique — aucun exécutable</option></select><span class="field-hint">Détecté parmi les .exe, .bat, .cmd, .ps1 et .msi.</span></div>' +
              "</div>" +
              '<div class="field"><label for="fileNotes">Notes <span class="muted-2">(optionnel)</span></label><input class="input" id="fileNotes" name="notes" placeholder="Build du 01/12, correctif VAC…" maxlength="500"></div>' +
              '<div class="admin-form-actions">' +
                '<button class="btn btn-primary" type="submit">' + icon("upload-cloud") + " Créer le pack et l’envoyer</button>" +
              "</div>" +
            "</form>" +
          "</div>" +
        "</div>" +
        '<div class="admin-panel">' +
          '<div class="admin-panel-head"><div><h3>Un lien, tout le pack</h3><p>Installation complète en un téléchargement</p></div></div>' +
          '<div class="admin-panel-body">' +
            '<ol class="admin-bundle-steps">' +
              "<li><strong>Préparez le pack.</strong> Ajoutez plusieurs fichiers ou un dossier complet.</li>" +
              "<li><strong>Envoyez une archive.</strong> Le navigateur crée un ZIP avec le manifeste <code>mizak-bundle.json</code>.</li>" +
              "<li><strong>Partagez le lien.</strong> Le loader télécharge le ZIP, extrait tous les fichiers puis lance l’entrée choisie.</li>" +
            "</ol>" +
            '<div class="admin-code-block"><code>{ "format": "mizak-bundle", "formatVersion": 1, "entry": "RobRun.exe", "files": 12 }</code><code>GET /api/v1/loader/files/{id}/download</code><code>x-loader-key: ••••••••</code></div>' +
            '<p class="admin-form-hint">Le manifeste liste chaque fichier avec sa taille et son CRC32. Sans exécutable, le loader extrait simplement l’archive. Les fichiers restent privés dans le volume Railway (<code>/data/uploads</code>) et ne sont jamais exposés sur le site public.</p>' +
          "</div>" +
        "</div>" +
      "</div>" +
      '<div class="admin-toolbar" style="margin-top:22px">' +
        '<div class="admin-search">' + icon("search") + '<input type="search" placeholder="Rechercher un pack, un fichier, une version…" data-admin-file-search value="' + esc(fileQuery) + '"></div>' +
        '<span class="admin-toolbar-meta" id="adminFileCount">' + list.length + " fichier" + (list.length > 1 ? "s" : "") + "</span>" +
      "</div>" +
      '<div class="admin-panel"><div class="admin-panel-body admin-panel-body--flush"><div class="admin-table-wrap"><table class="admin-table admin-table--files"><thead><tr><th>Fichier</th><th>Taille</th><th>SHA-256</th><th>DL</th><th>Statut</th><th></th></tr></thead><tbody id="adminFileRows">' +
        (list.length ? list.map(fileRow).join("") : emptyRow(6, "Aucun fichier hébergé", "Créez votre premier pack pour générer un lien privé.")) +
      "</tbody></table></div></div></div>" +
      '<div class="admin-notice">' + icon("shield-check") + "<div><strong>Packs privés.</strong> L’archive complète est stockée hors du dossier public. Le loader doit envoyer l’en-tête <code>x-loader-key</code>, lire <code>mizak-bundle.json</code>, extraire les fichiers puis lancer l’entrée déclarée.</div></div>"
    );
  }

  function updateFileTable() {
    const body = document.getElementById("adminFileRows");
    if (!body) return;
    const list = filteredFiles();
    body.innerHTML = list.length ? list.map(fileRow).join("") : emptyRow(6, "Aucun fichier hébergé", "Modifiez votre recherche ou envoyez un nouveau fichier.");
    const count = document.getElementById("adminFileCount");
    if (count) count.textContent = list.length + " fichier" + (list.length > 1 ? "s" : "");
  }

  async function uploadFile(form) {
    if (!API) {
      M.toast("Serveur indisponible", "L’hébergement nécessite le serveur MIZAK PALACE.", "error");
      return;
    }
    const entries = collectBundleFiles(form);
    if (!entries.length) {
      M.toast("Aucun fichier", "Sélectionnez au moins un fichier ou un dossier à envoyer.", "error");
      return;
    }
    if (entries.length > BUNDLE_MAX_FILES) {
      M.toast("Trop de fichiers", "Un pack est limité à " + num(BUNDLE_MAX_FILES) + " fichiers.", "error");
      return;
    }
    const total = entries.reduce(function (sum, entry) { return sum + (entry.file.size || 0); }, 0);
    if (total > BUNDLE_MAX_BYTES) {
      M.toast("Pack trop lourd", "La limite est de 240 Mo pour un seul envoi. Retirez des fichiers ou créez plusieurs packs.", "error");
      return;
    }

    const data = new FormData(form);
    const archive = usesBundleUpload(form, entries);
    const packName = String(data.get("name") || "").trim() || suggestBundleName(form, entries) || "pack";
    const version = String(data.get("version") || "1.0.0");
    const channel = String(data.get("channel") || "stable");
    const notes = String(data.get("notes") || "");
    const entrySelect = form.querySelector("#fileEntry");
    const chosenEntry = archive && entrySelect ? entrySelect.value : "";
    const entry = chosenEntry || (archive ? autoBundleEntry(entries) : "");

    const submit = form.querySelector('button[type="submit"]');
    const label = icon("upload-cloud") + (archive ? " Créer le pack et l’envoyer" : " Envoyer le fichier");
    if (submit) {
      submit.disabled = true;
      submit.innerHTML = icon("upload-cloud") + (archive ? " Préparation du ZIP…" : " Envoi en cours…");
    }
    try {
      let uploaded;
      if (archive) {
        const bytes = await buildBundleZip(entries, {
          name: packName,
          version: version,
          channel: channel,
          notes: notes,
          entry: entry,
        });
        if (submit) submit.innerHTML = icon("upload-cloud") + " Envoi en cours…";
        const blob = new Blob([bytes], { type: "application/zip" });
        uploaded = await API.uploadFile(blob, {
          name: bundleFileName(packName),
          version: version,
          channel: channel,
          notes: notes,
          kind: "bundle",
          files: entries.length,
          entry: entry,
        });
      } else {
        uploaded = await API.uploadFile(entries[0].file, {
          name: entries[0].file.name,
          version: version,
          channel: channel,
          notes: notes,
          kind: "file",
          files: 1,
          entry: "",
        });
      }
      apiFiles = [uploaded].concat(apiFiles || []);
      const previousStats = apiFileStats || { total: 0, active: 0, packs: 0, downloads: 0, bytes: 0 };
      apiFileStats = {
        total: (previousStats.total || 0) + 1,
        active: (previousStats.active || 0) + (uploaded.active ? 1 : 0),
        packs: (previousStats.packs || 0) + (uploaded.kind === "bundle" ? 1 : 0),
        downloads: previousStats.downloads || 0,
        bytes: (previousStats.bytes || 0) + (uploaded.size || 0),
      };
      const details = archive
        ? entries.length + " fichier" + (entries.length > 1 ? "s" : "") + " · " + formatBytes(uploaded.size)
        : uploaded.name + " · " + formatBytes(uploaded.size);
      logActivity("upload-cloud", archive ? "Pack hébergé" : "Fichier hébergé", uploaded.name + " · " + details);
      renderAdmin();
      M.toast(
        archive ? "Pack hébergé" : "Fichier hébergé",
        archive
          ? entries.length + " fichiers réunis dans une seule archive. Le lien loader installe tout."
          : uploaded.name + " est en ligne. Le lien loader est prêt."
      );
    } catch (error) {
      M.toast("Envoi impossible", error.message || "Le serveur n’a pas accepté le fichier.", "error");
      if (submit) {
        submit.disabled = false;
        submit.innerHTML = label;
      }
    }
  }

  function copyFileLink(file) {
    const origin = window.MIZAK_API_ORIGIN || window.location.origin;
    const url = origin + (file.downloadUrl || "/api/v1/loader/files/" + file.id + "/download");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        M.toast("Lien copié", "Collez-le dans le loader. Le navigateur seul ne peut pas télécharger ce fichier.");
      }).catch(function () {
        M.toast("Copie impossible", url, "error");
      });
    } else {
      M.toast("Lien loader", url);
    }
  }

  async function downloadAdminFile(file) {
    if (!API) return;
    try {
      const blob = await API.downloadFile(file.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name || "fichier";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    } catch (error) {
      M.toast("Téléchargement impossible", error.message || "Fichier absent du volume.", "error");
    }
  }

  async function toggleFile(file) {
    if (!API) return;
    try {
      const updated = await API.updateFile(file.id, { active: file.active === false });
      apiFiles = (apiFiles || []).map(function (item) { return item.id === updated.id ? updated : item; });
      logActivity(updated.active ? "eye" : "eye-off", updated.active ? "Fichier activé" : "Fichier désactivé", updated.name);
      renderAdmin();
      M.toast(updated.active ? "Fichier activé" : "Fichier désactivé", updated.name);
    } catch (error) {
      M.toast("Modification impossible", error.message || "L’API n’a pas répondu.", "error");
    }
  }

  function deleteFileEntry(file) {
    if (!API) return;
    askConfirm({
      title: "Supprimer le fichier",
      text: "Le fichier " + file.name + " sera retiré du serveur et son lien ne fonctionnera plus. Cette action est définitive.",
      confirmLabel: "Supprimer",
      onConfirm: async function () {
        try {
          await API.deleteFile(file.id);
          apiFiles = (apiFiles || []).filter(function (item) { return item.id !== file.id; });
          logActivity("trash", "Fichier supprimé", file.name);
          renderAdmin();
          M.toast("Fichier supprimé", file.name + " a été retiré du serveur.");
        } catch (error) {
          M.toast("Suppression impossible", error.message || "L’API n’a pas répondu.", "error");
        }
      },
    });
  }

  /* ============================================================
     Paramètres
     ============================================================ */
  function settingsView() {
    const settings = readSettings();
    return (
      pageHead(
        "Configuration",
        "Paramètres",
        "Personnalisez les informations de la boutique et vérifiez l’état de la connexion serveur.",
        ""
      ) +
      '<div class="admin-grid admin-grid--even">' +
        '<div class="admin-panel">' +
          '<div class="admin-panel-head"><div><h3>Identité de la boutique</h3><p>Coordonnées utilisées dans la console</p></div></div>' +
          '<div class="admin-panel-body">' +
            '<form class="admin-form" data-admin-form="settings">' +
              '<div class="field"><label for="settingStore">Nom de la boutique</label><input class="input" id="settingStore" name="storeName" value="' + esc(settings.storeName) + '" required></div>' +
              '<div class="field"><label for="settingEmail">E-mail de support</label><input class="input" id="settingEmail" name="supportEmail" type="email" value="' + esc(settings.supportEmail) + '" required></div>' +
              '<div class="field"><label for="settingDiscord">Discord</label><input class="input" id="settingDiscord" name="discord" value="' + esc(settings.discord) + '"></div>' +
              '<div class="field"><label for="settingPromo">Code promo actif</label><input class="input" id="settingPromo" name="promoCode" value="' + esc(settings.promoCode) + '"></div>' +
              '<div class="admin-form-actions"><button class="btn btn-primary" type="submit">Enregistrer ' + icon("check") + "</button></div>" +
            "</form>" +
          "</div>" +
        "</div>" +
        '<div class="admin-panel">' +
          '<div class="admin-panel-head"><div><h3>Serveur MIZAK PALACE</h3><p>Base de données Railway</p></div><span class="admin-badge-soft is-green">API connectée</span></div>' +
          '<div class="admin-panel-body">' +
            '<div class="admin-mini-stats">' +
              '<div class="admin-mini-stat"><span>Produits</span><strong>' + D.products.length + "</strong></div>" +
              '<div class="admin-mini-stat"><span>Commandes</span><strong>' + readOrders().length + "</strong></div>" +
              '<div class="admin-mini-stat"><span>Clés</span><strong>' + readKeys().length + "</strong></div>" +
            "</div>" +
            '<p style="color:var(--muted);font-size:11px;line-height:1.6">Les produits, commandes, clés et utilisateurs sont stockés sur le serveur. Les identifiants administrateur sont définis par <code>ADMIN_EMAIL</code> et <code>ADMIN_PASSWORD</code> dans les variables Railway.</p>' +
            '<div class="admin-form-actions" style="justify-content:flex-start;margin-top:14px">' +
              '<button class="btn btn-secondary btn-sm" type="button" data-admin-reset-products>' + icon("refresh-cw") + " Réinitialiser les produits</button>" +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>" +
      '<div class="admin-notice">' + icon("shield-check") + "<div><strong>Console connectée.</strong> Toutes les actions sont envoyées au serveur MIZAK PALACE et enregistrées dans le journal d’administration.</div></div>"
    );
  }

  function saveSettings(form) {
    const data = new FormData(form);
    const settings = {
      storeName: String(data.get("storeName") || "").trim(),
      supportEmail: String(data.get("supportEmail") || "").trim(),
      discord: String(data.get("discord") || "").trim(),
      promoCode: String(data.get("promoCode") || "").trim(),
    };
    writeJSON(SETTINGS_KEY, settings);
    logActivity("settings", "Paramètres enregistrés", settings.storeName + " · " + settings.supportEmail);
    M.toast("Paramètres enregistrés", "La configuration de la console a été mise à jour.");
  }

  /* ============================================================
     Confirmation
     ============================================================ */
  function askConfirm(opts) {
    pendingConfirm = opts.onConfirm || null;
    M.openModal({
      title: opts.title,
      subtitle: opts.subtitle || "Confirmation requise",
      body:
        '<p style="color:var(--muted);font-size:12px;line-height:1.65">' + esc(opts.text) + "</p>" +
        '<div class="admin-form-actions" style="margin-top:18px">' +
          '<button class="btn btn-secondary" type="button" data-modal-close>Annuler</button>' +
          '<button class="btn btn-primary" type="button" data-admin-confirm>' + esc(opts.confirmLabel || "Confirmer") + "</button>" +
        "</div>",
    });
  }

  /* ============================================================
     Événements
     ============================================================ */
  document.addEventListener("submit", function (event) {
    const lookupForm = event.target.closest("[data-admin-lookup-form]");
    if (lookupForm) {
      event.preventDefault();
      runLookup();
      return;
    }
    const linkForm = event.target.closest("[data-admin-lookup-link-form]");
    if (linkForm) {
      event.preventDefault();
      const data = new FormData(linkForm);
      const key = String(data.get("key") || "").trim();
      if (!key) {
        M.toast("Clé manquante", "Saisissez une clé de licence à rattacher.", "error");
        return;
      }
      linkLicenseToProfile(key);
      return;
    }
  });

  document.addEventListener("submit", function (event) {
    const form = event.target.closest("[data-admin-form]");
    if (!form) return;
    const kind = form.getAttribute("data-admin-form");
    if (kind === "login") {
      event.preventDefault();
      handleLogin(form);
      return;
    }
    event.preventDefault();
    if (kind === "product") saveProduct(form);
    else if (kind === "keys") generateKeys(form);
    else if (kind === "key-bind") bindKey(form);
    else if (kind === "file-upload") uploadFile(form);
    else if (kind === "settings") saveSettings(form);
  });

  document.addEventListener("click", function (event) {
    const target = event.target.closest("button, a, [data-admin-confirm], [data-admin-close]");
    if (!target) return;

    if (target.matches("[data-admin-menu]")) {
      event.preventDefault();
      const sidebar = document.getElementById("adminSidebar");
      const backdrop = document.querySelector(".admin-backdrop");
      if (sidebar) sidebar.classList.add("open");
      if (backdrop) backdrop.classList.add("open");
      return;
    }
    if (target.matches("[data-admin-close]")) {
      event.preventDefault();
      closeMobileMenu();
      return;
    }
    if (target.matches("[data-admin-nav]")) {
      closeMobileMenu();
      return;
    }
    if (target.matches("[data-admin-logout]")) {
      event.preventDefault();
      logout();
      return;
    }
    if (target.matches("[data-admin-retry-api]")) {
      event.preventDefault();
      retryApi();
      return;
    }
    if (target.matches("[data-admin-generate]")) {
      event.preventDefault();
      openKeyModal();
      return;
    }
    if (target.matches("[data-admin-product-edit]")) {
      event.preventDefault();
      openProductModal(target.getAttribute("data-admin-product-edit"));
      return;
    }
    if (target.matches("[data-admin-product-toggle]")) {
      event.preventDefault();
      toggleProduct(target.getAttribute("data-admin-product-toggle"));
      return;
    }
    if (target.matches("[data-admin-key-for]")) {
      event.preventDefault();
      openKeyModal(target.getAttribute("data-admin-key-for"));
      return;
    }
    if (target.matches("[data-admin-order-view]")) {
      event.preventDefault();
      openOrderModal(target.getAttribute("data-admin-order-view"));
      return;
    }
    if (target.matches("[data-admin-key-toggle]")) {
      event.preventDefault();
      toggleKey(target.getAttribute("data-admin-key-toggle"));
      return;
    }
    if (target.matches("[data-admin-key-bind]")) {
      event.preventDefault();
      openKeyBindModal(target.getAttribute("data-admin-key-bind"));
      return;
    }
    if (target.matches("[data-admin-key-reset]")) {
      event.preventDefault();
      resetKeyBinding(target.getAttribute("data-admin-key-reset"));
      return;
    }
    if (target.matches("[data-admin-key-delete]")) {
      event.preventDefault();
      deleteKey(target.getAttribute("data-admin-key-delete"));
      return;
    }
    if (target.matches("[data-admin-user-lookup]")) {
      event.preventDefault();
      openUserLookup(target.getAttribute("data-admin-user-lookup"));
      return;
    }
    if (target.matches("[data-admin-lookup-back]")) {
      event.preventDefault();
      lookupProfile = null;
      lookupProfileLoading = false;
      renderLookupResults();
      return;
    }
    if (target.matches("[data-admin-lookup-refresh]")) {
      event.preventDefault();
      if (lookupProfile) openUserLookup(lookupProfile.user.id, true);
      return;
    }
    if (target.matches("[data-admin-lookup-clear]")) {
      event.preventDefault();
      lookupResult = null;
      lookupProfile = null;
      lookupError = "";
      lookupQuery = "";
      const lookupInput = document.querySelector("[data-admin-lookup-input]");
      if (lookupInput) lookupInput.value = "";
      renderLookupResults();
      return;
    }
    if (target.matches("[data-admin-lookup-link]")) {
      event.preventDefault();
      linkLicenseToProfile(target.getAttribute("data-admin-lookup-link"));
      return;
    }
    if (target.matches("[data-admin-lookup-unlink]")) {
      event.preventDefault();
      unlinkLicenseFromProfile(target.getAttribute("data-admin-lookup-unlink"));
      return;
    }
    if (target.matches("[data-admin-user-toggle]")) {
      event.preventDefault();
      toggleUser(target.getAttribute("data-admin-user-toggle"));
      return;
    }
    if (target.matches("[data-admin-user-delete]")) {
      event.preventDefault();
      deleteUser(target.getAttribute("data-admin-user-delete"));
      return;
    }
    if (target.matches("[data-admin-users-refresh]")) {
      event.preventDefault();
      refreshApiSection("users");
      return;
    }
    if (target.matches("[data-admin-file-copy]")) {
      event.preventDefault();
      const file = fileList().find(function (item) { return String(item.id) === String(target.getAttribute("data-admin-file-copy")); });
      if (file) copyFileLink(file);
      return;
    }
    if (target.matches("[data-admin-file-download]")) {
      event.preventDefault();
      const file = fileList().find(function (item) { return String(item.id) === String(target.getAttribute("data-admin-file-download")); });
      if (file) downloadAdminFile(file);
      return;
    }
    if (target.matches("[data-admin-file-toggle]")) {
      event.preventDefault();
      const file = fileList().find(function (item) { return String(item.id) === String(target.getAttribute("data-admin-file-toggle")); });
      if (file) toggleFile(file);
      return;
    }
    if (target.matches("[data-admin-file-delete]")) {
      event.preventDefault();
      const file = fileList().find(function (item) { return String(item.id) === String(target.getAttribute("data-admin-file-delete")); });
      if (file) deleteFileEntry(file);
      return;
    }
    if (target.matches("[data-admin-files-refresh]")) {
      event.preventDefault();
      refreshApiSection("files");
      return;
    }
    if (target.matches("[data-admin-logs-refresh]")) {
      event.preventDefault();
      refreshApiSection("logs");
      return;
    }
    if (target.matches("[data-admin-export]")) {
      event.preventDefault();
      exportOrders();
      return;
    }
    if (target.matches("[data-admin-refresh]")) {
      event.preventDefault();
      if (apiMode) {
        refreshApiSection("orders");
      } else {
        renderAdmin();
        M.toast("Actualisé", "Les commandes ont été rechargées.");
      }
      return;
    }
    if (target.matches("[data-admin-reset-products]")) {
      event.preventDefault();
      resetProducts();
      return;
    }
    if (target.matches("[data-admin-confirm]")) {
      event.preventDefault();
      const action = pendingConfirm;
      pendingConfirm = null;
      M.closeModal();
      if (typeof action === "function") action();
      return;
    }
    if (target.matches("[data-admin-copy-generated]")) {
      event.preventDefault();
      const codes = Array.prototype.map.call(document.querySelectorAll(".admin-key-result code"), function (code) {
        return code.textContent.trim();
      });
      if (!codes.length) return;
      const text = codes.join("\n");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          M.toast("Clés copiées", codes.length + " clé(s) dans le presse-papiers.");
        }).catch(function () {
          M.toast("Copie impossible", "Sélectionnez les clés manuellement.", "error");
        });
      } else {
        M.toast("Copie impossible", "Sélectionnez les clés manuellement.", "error");
      }
      return;
    }
  });

  document.addEventListener("change", function (event) {
    const target = event.target;

    if (target.matches("#fileInput, #folderInput, #fileEntry")) {
      updateBundleSummary(target.closest("form"));
      return;
    }
    if (target.matches("[data-admin-order-status]")) {
      updateOrderStatus(target.getAttribute("data-admin-order-status"), target.value);
      return;
    }
    if (target.matches("[data-admin-product-filter]")) {
      productFilter = target.value;
      updateProductTable();
      return;
    }
    if (target.matches("[data-admin-order-filter]")) {
      orderFilter = target.value;
      updateOrderTable();
      return;
    }
    if (target.matches("[data-admin-key-filter]")) {
      keyFilter = target.value;
      updateKeyTable();
      return;
    }
    if (target.matches("[data-admin-user-filter]")) {
      userFilter = target.value;
      updateUserTable();
      return;
    }
    if (target.matches("[data-admin-log-filter]")) {
      logCategory = target.value;
      updateLogList();
      return;
    }
    if (target.matches("[data-admin-key-product]")) {
      const product = M.productBySlug(target.value);
      const planSelect = document.querySelector("[data-admin-key-plan]");
      if (product && planSelect) planSelect.innerHTML = planOptionsHTML(product, M.defaultPlan(product));
    }
  });

  document.addEventListener("input", function (event) {
    const target = event.target;
    if (target.matches("#fileName")) {
      target.dataset.auto = "0";
      return;
    }
    if (target.matches("[data-admin-product-search]")) {
      productQuery = target.value;
      updateProductTable();
      return;
    }
    if (target.matches("[data-admin-order-search]")) {
      orderQuery = target.value;
      updateOrderTable();
      return;
    }
    if (target.matches("[data-admin-key-search]")) {
      keyQuery = target.value;
      updateKeyTable();
      return;
    }
    if (target.matches("[data-admin-lookup-input]")) {
      lookupQuery = target.value;
      return;
    }
    if (target.matches("[data-admin-user-search]")) {
      userQuery = target.value;
      updateUserTable();
      return;
    }
    if (target.matches("[data-admin-file-search]")) {
      fileQuery = target.value;
      updateFileTable();
      return;
    }
    if (target.matches("[data-admin-log-search]")) {
      logQuery = target.value;
      updateLogList();
      return;
    }
    if (target.closest("[data-admin-form='login']")) {
      const error = document.getElementById("adminLoginError");
      if (error) error.hidden = true;
    }
  });

  window.addEventListener("hashchange", function () {
    if (!readSession()) return;
    closeMobileMenu();
    renderAdmin();
  });

  document.addEventListener("mizak:live", function () {
    if (!apiMode || !readSession()) return;
    if (currentRoute() === "products" && document.getElementById("adminProductRows")) updateProductTable();
  });

  /* ============================================================
     Route
     ============================================================ */
  async function retryApi() {
    if (!API) { renderApiUnavailable(); return; }
    M.toast("Connexion…", "Vérification du serveur MIZAK PALACE.");
    await MP.admin();
  }

  MP.admin = async function () {
    if (!API) {
      renderApiUnavailable();
      return;
    }

    apiMode = await API.detect();
    if (!apiMode) {
      renderApiUnavailable();
      return;
    }

    if (API.hasToken()) {
      try {
        await loadApiData();
        if (!readSession()) {
          writeJSON(SESSION_KEY, { email: "Administrateur", name: "Administrateur", at: new Date().toISOString() });
        }
        renderAdmin();
        return;
      } catch (error) {
        API.logout();
        try { localStorage.removeItem(SESSION_KEY); } catch (storageError) { /* ignore */ }
        renderLogin();
        M.toast(
          error && error.status === 401 ? "Session expirée" : "Connexion au serveur impossible",
          error && error.message ? error.message : "Reconnectez-vous pour accéder à la console.",
          "error"
        );
        return;
      }
    }

    try { localStorage.removeItem(SESSION_KEY); } catch (error) { /* ignore */ }
    renderLogin();
  };
})();
