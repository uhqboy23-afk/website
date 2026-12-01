/* ============================================================
   MIZAK — client API de la console d'administration
   ============================================================ */

(function () {
  "use strict";

  const API_ORIGIN =
    typeof window.MIZAK_API_ORIGIN === "string" ? window.MIZAK_API_ORIGIN : "";
  const BASE = API_ORIGIN + "/api/v1";
  const TOKEN_KEY = "mizak_admin_token_v1";
  let available = false;

  function readToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || "";
    } catch (error) {
      return "";
    }
  }

  function writeToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (error) {
      /* stockage indisponible */
    }
  }

  async function request(path, options) {
    const opts = options || {};
    const headers = Object.assign({ Accept: "application/json" }, opts.headers || {});
    if (opts.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
    const token = readToken();
    if (token) headers.Authorization = "Bearer " + token;

    const response = await fetch(BASE + path, Object.assign({}, opts, { headers: headers }));
    let data = null;
    const type = response.headers.get("content-type") || "";
    if (type.indexOf("application/json") !== -1) {
      data = await response.json().catch(function () { return null; });
    }

    if (response.status === 401) {
      writeToken("");
    }
    if (!response.ok) {
      const message = data && data.error ? data.error : "Erreur API (" + response.status + ")";
      const error = new Error(message);
      error.status = response.status;
      throw error;
    }
    return data || {};
  }

  async function detect() {
    try {
      const response = await fetch(BASE + "/health", { cache: "no-store", headers: { Accept: "application/json" } });
      if (!response.ok) return false;
      const type = response.headers.get("content-type") || "";
      if (type.indexOf("application/json") === -1) return false;
      const data = await response.json();
      available = !!data && data.ok === true && data.service === "mizak-palace";
      return available;
    } catch (error) {
      available = false;
      return false;
    }
  }

  async function login(email, password) {
    const data = await request("/admin/login", {
      method: "POST",
      body: JSON.stringify({ email: email, password: password }),
    });
    if (!data.token) throw new Error("Réponse de connexion invalide.");
    writeToken(data.token);
    return data;
  }

  function logout() {
    writeToken("");
  }

  function hasToken() {
    return !!readToken();
  }

  function isAvailable() {
    return available;
  }

  async function loadDashboard() {
    const results = await Promise.all([
      request("/admin/products"),
      request("/admin/licenses"),
      request("/admin/activity?limit=40"),
      request("/admin/stats"),
      request("/admin/users"),
      request("/admin/files"),
      request("/admin/orders"),
      request("/admin/logs?limit=300"),
    ]);
    return {
      products: results[0].products || [],
      licenses: results[1].licenses || [],
      activity: results[2].activity || [],
      stats: results[3].stats || {},
      users: results[4].users || [],
      userStats: results[4].stats || {},
      files: results[5].files || [],
      fileStats: results[5].stats || {},
      loaderConfigured: !!results[5].loaderConfigured,
      orders: results[6].orders || [],
      orderStats: results[6].stats || {},
      logs: results[7].events || [],
      logStats: results[7].stats || {},
    };
  }

  async function loadLicenses() {
    const data = await request("/admin/licenses");
    return data.licenses || [];
  }

  async function loadProducts() {
    const data = await request("/admin/products");
    return data.products || [];
  }

  async function saveProduct(slug, patch) {
    const data = await request("/admin/products/" + encodeURIComponent(slug), {
      method: "PUT",
      body: JSON.stringify(patch),
    });
    return data.product;
  }

  async function resetProducts() {
    const data = await request("/admin/products/reset", { method: "POST" });
    return data.products || [];
  }

  async function generateLicenses(payload) {
    const data = await request("/admin/licenses", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return data.licenses || [];
  }

  async function bindLicense(key, ip, hwid) {
    const data = await request("/admin/licenses/" + encodeURIComponent(key) + "/bind", {
      method: "PATCH",
      body: JSON.stringify({ ip: ip, hwid: hwid }),
    });
    return data.license;
  }

  async function resetLicense(key) {
    const data = await request("/admin/licenses/" + encodeURIComponent(key) + "/reset", { method: "POST" });
    return data.license;
  }

  async function setLicenseStatus(key, status) {
    const data = await request("/admin/licenses/" + encodeURIComponent(key) + "/status", {
      method: "PATCH",
      body: JSON.stringify({ status: status }),
    });
    return data.license;
  }

  async function deleteLicense(key) {
    return request("/admin/licenses/" + encodeURIComponent(key), { method: "DELETE" });
  }

  async function loadUsers() {
    const data = await request("/admin/users");
    return { users: data.users || [], stats: data.stats || {} };
  }

  async function setUserStatus(id, status) {
    const data = await request("/admin/users/" + encodeURIComponent(id) + "/status", {
      method: "PATCH",
      body: JSON.stringify({ status: status }),
    });
    return data.user;
  }

  async function deleteUser(id) {
    return request("/admin/users/" + encodeURIComponent(id), { method: "DELETE" });
  }

  async function lookup(query) {
    const data = await request("/admin/lookup?q=" + encodeURIComponent(String(query || "").trim()));
    return {
      users: data.users || [],
      licenses: data.licenses || [],
      attempts: data.attempts || [],
      totals: data.totals || {},
    };
  }

  async function userLookup(id) {
    return request("/admin/users/" + encodeURIComponent(id) + "/lookup");
  }

  async function assignLicense(key, siteUserId) {
    const data = await request("/admin/licenses/" + encodeURIComponent(key) + "/assign", {
      method: "POST",
      body: JSON.stringify({ siteUserId: siteUserId == null ? null : Number(siteUserId) }),
    });
    return data.license;
  }

  async function loadOrders() {
    const data = await request("/admin/orders");
    return { orders: data.orders || [], stats: data.stats || {} };
  }

  async function updateOrderStatus(id, status) {
    const data = await request("/admin/orders/" + encodeURIComponent(id) + "/status", {
      method: "PATCH",
      body: JSON.stringify({ status: status }),
    });
    return data.order;
  }

  async function loadLogs(params) {
    const query = new URLSearchParams();
    if (params && params.category && params.category !== "all") query.set("category", params.category);
    if (params && params.q) query.set("q", params.q);
    query.set("limit", String((params && params.limit) || 300));
    if (params && params.offset) query.set("offset", String(params.offset));
    const data = await request("/admin/logs?" + query.toString());
    return {
      events: data.events || [],
      stats: data.stats || {},
      total: Number(data.total) || 0,
    };
  }

  async function loadFiles() {
    const data = await request("/admin/files");
    return { files: data.files || [], stats: data.stats || {}, loaderConfigured: !!data.loaderConfigured };
  }

  async function uploadFile(file, meta) {
    const params = new URLSearchParams();
    params.set("name", (meta && meta.name) || file.name || "fichier");
    if (meta && meta.version) params.set("version", meta.version);
    if (meta && meta.channel) params.set("channel", meta.channel);
    if (meta && meta.notes) params.set("notes", meta.notes);
    if (meta && meta.kind) params.set("kind", meta.kind);
    if (meta && meta.files != null) params.set("files", String(meta.files));
    if (meta && meta.entry) params.set("entry", meta.entry);
    const data = await request("/admin/files?" + params.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: file,
    });
    return data.file;
  }

  async function updateFile(id, patch) {
    const data = await request("/admin/files/" + encodeURIComponent(id), {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    return data.file;
  }

  async function deleteFile(id) {
    return request("/admin/files/" + encodeURIComponent(id), { method: "DELETE" });
  }

  async function downloadFile(id) {
    const token = readToken();
    const response = await fetch(BASE + "/admin/files/" + encodeURIComponent(id) + "/download", {
      headers: token ? { Authorization: "Bearer " + token } : {},
    });
    if (!response.ok) throw new Error("Téléchargement impossible (" + response.status + ").");
    return response.blob();
  }

  window.MZK_API = {
    detect: detect,
    login: login,
    logout: logout,
    hasToken: hasToken,
    isAvailable: isAvailable,
    loadDashboard: loadDashboard,
    loadProducts: loadProducts,
    loadLicenses: loadLicenses,
    saveProduct: saveProduct,
    resetProducts: resetProducts,
    generateLicenses: generateLicenses,
    bindLicense: bindLicense,
    resetLicense: resetLicense,
    setLicenseStatus: setLicenseStatus,
    deleteLicense: deleteLicense,
    loadUsers: loadUsers,
    setUserStatus: setUserStatus,
    deleteUser: deleteUser,
    lookup: lookup,
    userLookup: userLookup,
    assignLicense: assignLicense,
    loadOrders: loadOrders,
    updateOrderStatus: updateOrderStatus,
    loadLogs: loadLogs,
    loadFiles: loadFiles,
    uploadFile: uploadFile,
    updateFile: updateFile,
    deleteFile: deleteFile,
    downloadFile: downloadFile,
  };
})();
