/* ============================================================
   MIZAK — client API de l'espace client
   ============================================================ */

(function () {
  "use strict";

  const API_ORIGIN =
    typeof window.MIZAK_API_ORIGIN === "string" ? window.MIZAK_API_ORIGIN : "";
  const BASE = API_ORIGIN + "/api/v1";
  const TOKEN_KEY = "mizak_user_token_v1";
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
    if (response.status === 401) writeToken("");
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

  async function register(payload) {
    const data = await request("/account/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (!data.token) throw new Error("Réponse d’inscription invalide.");
    writeToken(data.token);
    return data;
  }

  async function login(email, password) {
    const data = await request("/account/login", {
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

  async function me() {
    return request("/account/me");
  }

  async function createOrder(payload) {
    const data = await request("/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return data.order;
  }

  window.MZK_USER = {
    detect: detect,
    register: register,
    login: login,
    logout: logout,
    hasToken: hasToken,
    isAvailable: isAvailable,
    me: me,
    createOrder: createOrder,
  };
})();
