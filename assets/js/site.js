/* ============================================================
   MIZAK — core UI, shell, cart, search, global interactions
   ============================================================ */

(function () {
  "use strict";

  const D = window.MIZAK;
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  const page = document.body.dataset.page || "";
  const money = (n) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(n);
  const num = (n) => new Intl.NumberFormat("fr-FR").format(n);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const ICONS = {
    search: '<circle cx="11" cy="11" r="7.5"/><path d="M21 21l-4.35-4.35"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
    "chevron-down": '<polyline points="6 9 12 15 18 9"/>',
    "chevron-up": '<polyline points="18 15 12 9 6 15"/>',
    "chevron-left": '<polyline points="15 18 9 12 15 6"/>',
    "chevron-right": '<polyline points="9 18 15 12 9 6"/>',
    "arrow-right": '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
    "arrow-left": '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    "arrow-up": '<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>',
    "arrow-up-right": '<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    "shield-check": '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    headset: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    "check-circle": '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    "credit-card": '<rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    "refresh-cw": '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    gamepad: '<line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="15" y1="13" x2="15.01" y2="13"/><line x1="18" y1="11" x2="18.01" y2="11"/><rect x="2" y="6" width="20" height="12" rx="4"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    award: '<circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>',
    play: '<polygon points="5 3 19 12 5 21 5 3"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    "eye-off": '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
    sparkles: '<path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22 6 12 13 2 6"/>',
    message: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    wifi: '<path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
    cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/>',
    "mouse-pointer": '<path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z"/><path d="M13 13l6 6"/>',
    key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
    package: '<line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
    "shopping-bag": '<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
    "badge-check": '<path d="M12 2l2.4 2.4 3.4-.6.6 3.4L21 9.6 19.4 12 21 14.4l-2.6 2.4-.6 3.4-3.4-.6L12 22l-2.4-2.4-3.4.6-.6-3.4L3 14.4 4.6 12 3 9.6l2.6-2.4.6-3.4 3.4.6L12 2z"/><polyline points="8.5 12 11 14.5 15.5 9.5"/>',
    "trending-up": '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
    "trending-down": '<polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/>',
    "circle-dot": '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none"/>',
    "life-buoy": '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="4.93" y1="4.93" x2="9.17" y2="9.17"/><line x1="14.83" y1="14.83" x2="19.07" y2="19.07"/><line x1="14.83" y1="9.17" x2="19.07" y2="4.93"/><line x1="4.93" y1="19.07" x2="9.17" y2="14.83"/>',
    "book-open": '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    "file-text": '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    "hard-drive": '<line x1="22" y1="12" x2="2" y2="12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" y1="16" x2="6.01" y2="16"/><line x1="10" y1="16" x2="10.01" y2="16"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
    scale: '<path d="M12 3v18M7 21h10M5 7l7-4 7 4M3 13l4-6 4 6a4 4 0 0 1-8 0zM13 13l4-6 4 6a4 4 0 0 1-8 0z"/>',
    cookie: '<path d="M21.9 12.4A10 10 0 1 1 11.6 2.1a5 5 0 0 0 6.2 6.2 5 5 0 0 0 4.1 4.1z"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="9" cy="15" r="1"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    "log-out": '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    dashboard: '<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
    percent: '<line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    gift: '<polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>',
    truck: '<rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    rocket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
    radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><line x1="12" y1="12" x2="19" y2="5"/>',
    crosshair: '<circle cx="12" cy="12" r="8"/><line x1="12" y1="1" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="1" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="23" y2="12"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    crown: '<path d="M3 7l4 4 5-7 5 7 4-4-2 12H5L3 7z"/><path d="M5 19h14"/>',
    server: '<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/>',
    activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    fingerprint: '<path d="M12 11a4 4 0 0 1 4 4v2M8 15a4 4 0 0 1 4-4M5.5 19a9 9 0 0 1 13-13M3 12a9 9 0 0 1 18 0M12 15v4"/>',
    ban: '<circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>',
    unlock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
    map: '<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>',
    "user-check": '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/>',
    "user-plus": '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="17" y1="11" x2="23" y2="11"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="8" y1="16" x2="12" y2="16"/>',
    ticket: '<path d="M2 9a3 3 0 0 1 0 6v4a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-4a3 3 0 0 1 0-6V5a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z"/><line x1="13" y1="5" x2="13" y2="19"/>',
    "shield-alert": '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
    "download-cloud": '<polyline points="8 17 12 21 16 17"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.88 18.09A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.29"/>',
    "upload-cloud": '<polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/>',
    "qr-code": '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><line x1="14" y1="14" x2="14" y2="17"/><line x1="17" y1="14" x2="21" y2="14"/><line x1="14" y1="21" x2="21" y2="21"/><line x1="21" y1="17" x2="21" y2="18"/>',
    code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
    compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    discord: '<path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.2a18 18 0 0 0-5.6 0L8.6 3a19.8 19.8 0 0 0-4.9 1.5C.6 9.1-.3 13.6.2 18a19.9 19.9 0 0 0 6 3l1.2-1.9c-.7-.3-1.3-.6-1.9-1l.5-.4a14.2 14.2 0 0 0 12 0l.5.4c-.6.4-1.2.7-1.9 1L17.8 21a19.9 19.9 0 0 0 6-3c.6-5.1-.7-9.6-3.5-13.6zM8.7 15.3c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.1 1.1 2.1 2.4-.9 2.4-2.1 2.4zm6.6 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.1 1.1 2.1 2.4-.9 2.4-2.1 2.4z"/>',
    "x-social": '<path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L2.7 2h6.4l4.4 5.8L18.9 2zm-1.1 18h1.7L7.1 3.9H5.3L17.8 20z"/>',
    youtube: '<path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 23.5 12 31 31 0 0 0 23 7.2zM9.5 15.5v-7l6 3.5-6 3.5z"/>',
    instagram: '<path d="M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.3 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.3 1 .4 2.2.1 1.2.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.3 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .3-2.2.4-1.2.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.3-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.3-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.3-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.3 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 3.8a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 9.9a3.9 3.9 0 1 1 0-7.8 3.9 3.9 0 0 1 0 7.8zm6.2-10.1a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 0 1 2.8 0z"/>',
    twitch: '<path d="M4.3 2 2 6.4v14.2h4.9V24h4.4l3.3-3.4h4.9L24 16V2H4.3zm17.5 13.2-3.2 3.2h-5.4L10 21.6v-3.2H5.5V4.2h16.3v11z"/><path d="M12.5 7.5h2v6h-2zM18 7.5h2v6h-2z"/>',
    telegram: '<path d="M22 3 2 11l6 2 2 6 3-3 5 4 4-17zM9.5 13.5 18 7l-6.5 7.5L11 18l-1.5-4.5z"/>',
  };

  function icon(name, cls) {
    return '<svg class="ico ' + (cls || "") + '" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }
  function brandIcon(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }

  function injectSprite() {
    const symbols = Object.keys(ICONS).map(function (k) {
      return '<symbol id="i-' + k + '" viewBox="0 0 24 24">' + ICONS[k] + "</symbol>";
    }).join("");
    document.body.insertAdjacentHTML("afterbegin", '<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">' + symbols + "</svg>");
  }

  const gameBySlug = (slug) => D.games.find((g) => g.slug === slug);
  const productBySlug = (slug) => D.products.find((p) => p.slug === slug);
  const planLabel = (key) => (D.config.plans[key] || D.config.plans.week).label;
  const planOrder = ["day", "week", "month", "life"];
  const availablePlans = (p) => planOrder.filter((key) => typeof p.prices[key] === "number");
  const fromPrice = (p) => Math.min.apply(null, availablePlans(p).map((key) => p.prices[key]));
  const defaultPlan = (p) => {
    const plans = availablePlans(p);
    if (p.slug === "robrun-lifetime" && plans.indexOf("life") !== -1) return "life";
    return plans.indexOf("week") !== -1 ? "week" : plans[0];
  };
  const productUrl = (p) => "produit.html?slug=" + encodeURIComponent(p.slug);
  const gameUrl = (g) => "catalogue.html?jeu=" + encodeURIComponent(g.slug);

  const planDays = { day: 1, week: 7, month: 30 };

  function licenseExpiry(plan) {
    if (plan === "life") return "À vie";
    const date = new Date();
    date.setDate(date.getDate() + (planDays[plan] || 7));
    return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
  }

  function licenseKey(product) {
    const base = String((product && product.game) || "mzk")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 4)
      .padEnd(4, "X");
    const chunk = function () {
      return Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, "X");
    };
    return "MIZAK-" + base + "-" + chunk() + "-" + chunk();
  }

  function asset(path) {
    try {
      return new URL(path, document.baseURI).href;
    } catch (error) {
      return path;
    }
  }

  function stars(rating) {
    const r = Math.round(rating);
    let out = '<span class="stars" aria-label="' + rating + ' sur 5">';
    for (let i = 1; i <= 5; i++) out += '<svg class="ico' + (i > r ? " off" : "") + '" aria-hidden="true"><use href="#i-star"></use></svg>';
    return out + "</span>";
  }

  function emblemSvg(name) {
    return '<svg viewBox="0 0 48 48" aria-hidden="true">' + (D.emblems[name] || D.emblems.crosshair) + "</svg>";
  }

  function gameLogo(g, cls) {
    if (!g || !g.logo) return "";
    return (
      '<img class="' + (cls || "cover-logo") + (g.logoInvert ? " is-inverted" : "") + '" src="' +
      asset("assets/img/logos/" + g.logo) + '" alt="" loading="lazy" decoding="async">'
    );
  }

  function statusLabel(status) {
    return { undetected: "Indétecté", updating: "Mise à jour", maintenance: "Maintenance", offline: "Hors ligne" }[status] || "Indétecté";
  }

  function badgeToneClass(tone) {
    return { accent: "badge-accent", blue: "badge-blue", yellow: "badge-yellow", red: "badge-red", green: "badge-green", orange: "badge-orange" }[tone] || "badge-accent";
  }

  function coverArt(game, opts) {
    opts = opts || {};
    const g = typeof game === "string" ? gameBySlug(game) : game;
    if (!g) return "";
    const badge = opts.badge
      ? '<span class="cover-badge badge ' + badgeToneClass(opts.badgeTone) + '">' + esc(opts.badge) + "</span>"
      : "";
    const logo = gameLogo(g, "cover-logo");
    return (
      '<div class="cover ' + (opts.className || "") + '" style="--c1:' + g.accent + ";--c2:" + g.accent2 + ";--art:url('" + asset("assets/img/covers/" + g.slug + ".svg") + "')" + '">' +
        '<div class="cover-art"></div>' +
        '<div class="cover-top"><span class="cover-brand">MIZAK PALACE</span><span class="cover-tag">' + esc(g.tag) + "</span></div>" +
        (logo
          ? '<div class="cover-logo-wrap">' + logo + "</div>"
          : '<div class="cover-emblem ' + (D.filledEmblems.has(g.emblem) ? "is-filled" : "") + '">' + emblemSvg(g.emblem) + "</div>") +
        '<div class="cover-bottom">' +
          '<span class="cover-kicker">GET</span>' +
          '<strong class="cover-title">' + esc(opts.title || g.name) + "</strong>" +
          '<span class="cover-cheats">CHEATS</span>' +
        "</div>" +
        badge +
        '<div class="cover-scan"></div>' +
      "</div>"
    );
  }

  function productCard(p) {
    const g = gameBySlug(p.game);
    const badge = p.badge ? '<span class="badge ' + badgeToneClass(p.badgeTone) + '">' + esc(p.badge) + "</span>" : '<span class="badge">' + esc(g.tag) + "</span>";
    return (
      '<article class="product-card reveal" data-product="' + p.slug + '">' +
        '<a href="' + productUrl(p) + '" class="product-cover" aria-label="' + esc(p.name + " " + p.edition) + '">' +
          coverArt(g, { title: p.name, badge: p.badge, badgeTone: p.badgeTone }) +
        "</a>" +
        '<div class="product-card-body">' +
          '<div class="product-card-title">' +
            "<h3>" + esc(p.name) + "<span>" + esc(p.edition) + "</span></h3>" +
            '<button class="quick-add" data-add-to-cart="' + p.slug + '" data-plan="' + defaultPlan(p) + '" aria-label="Ajouter ' + esc(p.name) + ' au panier">' + icon("plus") + "</button>" +
          "</div>" +
          '<div class="product-card-meta">' + stars(p.rating) + "<span>" + p.rating.toFixed(1).replace(".", ",") + "</span><span class=\"rating-sep\"></span><span>" + p.reviewCount + " avis</span></div>" +
          '<div class="product-card-foot">' +
            '<div class="product-price"><small>' + (p.priceNote || "À partir de") + '</small><strong data-product-price="' + p.slug + '">' + money(fromPrice(p)) + "</strong></div>" +
            '<span class="status status--' + p.status + '" data-product-status="' + p.slug + '">' + statusLabel(p.status) + "</span>" +
          "</div>" +
          '<div class="product-status-row"><span class="product-sales">' + num(p.sales) + " ventes</span>" + badge + "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function gameCard(g) {
    return (
      '<a class="game-card" href="' + gameUrl(g) + '" data-game-card aria-label="' + esc(g.name) + '">' +
        coverArt(g, { title: g.name }) +
        '<div class="game-card-foot"><span>' + esc(g.players) + ' joueurs</span><span class="view">Voir ' + icon("arrow-right") + "</span></div>" +
      "</a>"
    );
  }

  function scoreRing(score) {
    const r = 27;
    const c = 2 * Math.PI * r;
    const off = c * (1 - score / 100);
    return (
      '<div class="score-ring">' +
        '<svg viewBox="0 0 64 64" aria-hidden="true">' +
          '<circle class="ring-bg" cx="32" cy="32" r="' + r + '"/>' +
          '<circle class="ring-fill" cx="32" cy="32" r="' + r + '" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/>' +
        "</svg>" +
        "<strong>" + score + "</strong>" +
      "</div>"
    );
  }

  const logoMark =
    '<span class="brand-mark" aria-hidden="true"><img src="' + asset("assets/img/logo.png") + '" alt="" width="48" height="48" decoding="async"></span>';

  const brandName = 'MIZAK <span class="brand-palace">PALACE</span>';

  const navPages = {
    home: ["index.html", "Accueil"],
    catalog: ["catalogue.html", "Catalogue"],
    blog: ["blog.html", "Blog"],
    reviews: ["avis.html", "Avis"],
    leaderboard: ["classement.html", "Classement"],
    support: ["support.html", "Support"],
  };

  function isActive(key) {
    if (key === "catalog") return page === "catalog" || page === "product";
    if (key === "blog") return page === "blog" || page === "article";
    return page === key;
  }

  function headerHTML() {
    const games = D.games.filter((g) => g.featured).slice(0, 5);
    const tags = ["FPS tactique", "Battle royale", "Survie", "Extraction", "Monde ouvert"];
    const featured = D.products[0];
    const g = gameBySlug(featured.game);
    const online = D.config.stats.online || 423;
    return (
      '<header class="site-header" id="siteHeader">' +
        '<div class="header-top">' +
          '<div class="container header-top-inner">' +
            '<a class="brand" href="index.html" aria-label="Mizak Palace — accueil">' + logoMark +
              '<span class="brand-text">' + brandName + '<small>Dominate the game</small></span>' +
            "</a>" +
            '<div class="header-actions">' +
              '<a class="header-online" href="statut.html"><span class="online-dot"></span><strong>' + num(online) + "</strong> en ligne</a>" +
              '<a class="header-discord" href="https://' + D.config.discord + '" target="_blank" rel="noopener">' + icon("discord") + "<span>Discord</span></a>" +
              '<span class="header-sep" aria-hidden="true"></span>' +
              '<a class="login-link" href="connexion.html">' + icon("user") + "<span>Connexion</span></a>" +
              '<a class="btn btn-primary btn-sm header-cta" href="catalogue.html">Catalogue</a>' +
              '<button class="icon-btn header-search-btn" data-search-open aria-label="Rechercher">' + icon("search") + "</button>" +
              '<a class="icon-btn cart-btn" href="panier.html" aria-label="Panier">' + icon("cart") + '<span class="cart-count" data-cart-count>0</span></a>' +
              '<button class="icon-btn menu-btn" data-menu-toggle aria-label="Ouvrir le menu">' + icon("menu") + "</button>" +
            "</div>" +
          "</div>" +
        "</div>" +
        '<div class="header-nav">' +
          '<div class="container header-nav-inner">' +
            '<nav class="main-nav" aria-label="Navigation principale">' +
              '<a class="nav-link ' + (isActive("home") ? "active" : "") + '" href="index.html"><span class="nav-ico">' + icon("home") + '</span><span class="nav-label">Accueil</span></a>' +
              '<div class="nav-item" data-nav-dropdown>' +
                '<button class="nav-link ' + (isActive("catalog") ? "active" : "") + '" aria-expanded="false" aria-haspopup="true"><span class="nav-ico">' + icon("grid") + '</span><span class="nav-label">Catalogue <span class="nav-caret">' + icon("chevron-down") + "</span></span></button>" +
                '<div class="dropdown">' +
                  '<div class="dropdown-grid">' +
                    '<div class="dropdown-col"><h5>Jeux populaires</h5>' +
                      games.map(function (gm) {
                        return '<a class="dropdown-link" href="' + gameUrl(gm) + '"><span class="game-mini game-mini--logo" style="--c:' + gm.accent + '">' + (gm.logo ? gameLogo(gm, "game-mini-logo") : emblemSvg(gm.emblem)) + "</span><span>" + esc(gm.name) + "<small>" + esc(gm.tag) + "</small></span></a>";
                      }).join("") +
                      '<a class="dropdown-link" href="catalogue.html"><span class="game-mini game-mini--logo" style="--c:#3b82f6">' + icon("grid") + "</span><span>Tout le catalogue<small>" + D.products.length + " produits</small></span></a>" +
                    "</div>" +
                    '<div class="dropdown-col"><h5>Catégories</h5>' +
                      tags.map(function (t) {
                        return '<a class="dropdown-link" href="catalogue.html?tag=' + encodeURIComponent(t) + '"><span class="game-mini" style="--c:#3b82f6">' + icon("tag") + "</span><span>" + t + "</span></a>";
                      }).join("") +
                      '<div class="dropdown-feature" style="background-image:linear-gradient(180deg,rgba(7,10,18,.1),rgba(7,10,18,.92)),url(' + asset("assets/img/covers/" + g.slug + ".svg") + ')">' +
                        '<span class="eyebrow no-line">Nouveau</span>' +
                        "<h4>" + esc(featured.name) + " " + esc(featured.edition) + "</h4>" +
                        "<p>" + esc(featured.tagline) + "</p>" +
                        '<a class="btn btn-primary btn-xs" href="' + productUrl(featured) + '">Découvrir ' + icon("arrow-right") + "</a>" +
                      "</div>" +
                    "</div>" +
                  "</div>" +
                "</div>" +
              "</div>" +
              '<a class="nav-link ' + (isActive("blog") ? "active" : "") + '" href="blog.html"><span class="nav-ico">' + icon("book-open") + '</span><span class="nav-label">Blog</span></a>' +
              '<a class="nav-link ' + (isActive("reviews") ? "active" : "") + '" href="avis.html"><span class="nav-ico">' + icon("star") + '</span><span class="nav-label">Avis</span></a>' +
              '<a class="nav-link ' + (isActive("leaderboard") ? "active" : "") + '" href="classement.html"><span class="nav-ico">' + icon("award") + '</span><span class="nav-label">Classement</span></a>' +
              '<a class="nav-link ' + (isActive("support") ? "active" : "") + '" href="support.html"><span class="nav-ico">' + icon("headset") + '</span><span class="nav-label">Support</span></a>' +
            "</nav>" +
            '<button class="header-search" type="button" data-search-open aria-label="Rechercher dans le site">' +
              icon("search") + '<span>Rechercher…</span><kbd>Ctrl K</kbd>' +
            "</button>" +
          "</div>" +
        "</div>" +
      "</header>" +
      '<div class="mobile-menu" id="mobileMenu" aria-hidden="true">' +
        '<div class="mobile-menu-top">' +
          '<a class="brand" href="index.html">' + logoMark + '<span class="brand-text">' + brandName + '</span></a>' +
          '<button class="icon-btn" data-menu-close aria-label="Fermer le menu">' + icon("x") + "</button>" +
        "</div>" +
        '<div class="mobile-menu-body">' +
          '<nav class="mobile-nav" aria-label="Navigation mobile">' +
            '<a href="index.html">Accueil</a>' +
            '<button class="mobile-nav-toggle" data-mobile-sub aria-expanded="false">Catalogue ' + icon("chevron-down") + "</button>" +
            '<div class="mobile-sub"><div>' +
              D.games.slice(0, 8).map(function (gm) {
                return '<a href="' + gameUrl(gm) + '"><span class="game-mini game-mini--logo" style="--c:' + gm.accent + '">' + (gm.logo ? gameLogo(gm, "game-mini-logo") : emblemSvg(gm.emblem)) + "</span>" + esc(gm.name) + "</a>";
              }).join("") +
              '<a href="catalogue.html"><span class="game-mini game-mini--logo" style="--c:#3b82f6">' + icon("grid") + "</span>Tout le catalogue</a>" +
            "</div></div>" +
            '<a href="blog.html">Blog</a>' +
            '<a href="avis.html">Avis</a>' +
            '<a href="classement.html">Classement</a>' +
            '<a href="support.html">Support</a>' +
            '<a href="statut.html">Statut des produits</a>' +
            '<a href="a-propos.html">À propos</a>' +
          "</nav>" +
        "</div>" +
        '<div class="mobile-menu-foot">' +
          '<a class="btn btn-primary" href="connexion.html">' + icon("user") + " Connexion</a>" +
          '<a class="btn btn-secondary" href="catalogue.html">Explorer le catalogue</a>' +
          '<div class="mobile-socials">' +
            '<a class="social-btn" href="#" aria-label="Discord">' + brandIcon("discord") + "</a>" +
            '<a class="social-btn" href="#" aria-label="X">' + brandIcon("x-social") + "</a>" +
            '<a class="social-btn" href="#" aria-label="YouTube">' + brandIcon("youtube") + "</a>" +
          "</div>" +
        "</div>" +
      "</div>"
    );
  }

  function footerHTML() {
    const year = new Date().getFullYear();
    return (
      '<footer class="site-footer">' +
        '<div class="container">' +
          '<div class="footer-top">' +
            '<div class="footer-brand">' +
              '<a class="brand" href="index.html">' + logoMark + '<span class="brand-text">' + brandName + '</span></a>' +
              "<p>Des cheats privés, indétectés et mis à jour en continu pour plus de 120 jeux PC. Rejoignez la communauté Mizak Palace et dominez chaque partie.</p>" +
              '<div class="footer-socials">' +
                '<a class="social-btn" href="#" aria-label="Discord">' + brandIcon("discord") + "</a>" +
                '<a class="social-btn" href="#" aria-label="X (Twitter)">' + brandIcon("x-social") + "</a>" +
                '<a class="social-btn" href="#" aria-label="YouTube">' + brandIcon("youtube") + "</a>" +
                '<a class="social-btn" href="#" aria-label="Instagram">' + brandIcon("instagram") + "</a>" +
                '<a class="social-btn" href="#" aria-label="Twitch">' + brandIcon("twitch") + "</a>" +
              "</div>" +
              '<div class="footer-badges"><span class="badge badge-green">' + icon("shield-check") + " Paiement sécurisé</span><span class=\"badge\">" + icon("headset") + " Support 24/7</span><span class=\"badge\">18+</span></div>" +
            "</div>" +
            '<div class="footer-col"><h4>Produits</h4>' +
              '<a href="catalogue.html">Tous les cheats</a>' +
              '<a href="catalogue.html?jeu=cs2">CS2</a>' +
              '<a href="catalogue.html?jeu=valorant">Valorant</a>' +
              '<a href="catalogue.html?jeu=fortnite">Fortnite</a>' +
              '<a href="catalogue.html?jeu=warzone">Warzone</a>' +
              '<a href="catalogue.html?jeu=rust">Rust</a>' +
              '<a href="catalogue.html">Voir le catalogue</a>' +
            "</div>" +
            '<div class="footer-col"><h4>Entreprise</h4>' +
              '<a href="a-propos.html">À propos</a>' +
              '<a href="classement.html">Classement</a>' +
              '<a href="blog.html">Blog</a>' +
              '<a href="avis.html">Avis clients</a>' +
              '<a href="statut.html">Statut des produits</a>' +
              '<a href="support.html">Devenir partenaire</a>' +
            "</div>" +
            '<div class="footer-col"><h4>Support</h4>' +
              '<a href="support.html">Centre d’aide</a>' +
              '<a href="support.html#contact">Contact</a>' +
              '<a href="support.html#faq">FAQ</a>' +
              '<a href="support.html">Manuel d’installation</a>' +
              '<a href="statut.html">État des services</a>' +
              '<a href="#">Signaler un bug</a>' +
            "</div>" +
            '<div class="footer-col"><h4>Légal</h4>' +
              '<a href="cgv.html">Conditions de vente</a>' +
              '<a href="confidentialite.html">Confidentialité</a>' +
              '<a href="mentions-legales.html">Mentions légales</a>' +
              '<a href="cgv.html#remboursement">Remboursements</a>' +
              '<a href="confidentialite.html#cookies">Cookies</a>' +
            "</div>" +
          "</div>" +
          '<div class="footer-bottom">' +
            "<p>© " + year + " Mizak Palace. Tous droits réservés. Site de démonstration.</p>" +
            '<div class="payment-pills"><span class="payment-pill">VISA</span><span class="payment-pill">MASTERCARD</span><span class="payment-pill">PAYPAL</span><span class="payment-pill">BTC</span><span class="payment-pill">ETH</span></div>' +
            '<a class="footer-admin-link" href="admin.html">Administration</a>' +
            '<span class="footer-lang">' + icon("globe") + " FR</span>" +
          "</div>" +
          '<p class="footer-disclaimer">Mizak Palace est une boutique indépendante. Nous ne sommes affiliés ni à Valve, ni à Riot Games, ni à Epic Games, ni à Activision, ni à aucun autre éditeur. Tous les noms de jeux et marques cités appartiennent à leurs propriétaires respectifs. Ce site est une démonstration front-end : aucun produit réel n’est vendu et aucun paiement n’est traité. L’utilisation de logiciels tiers peut entraîner des sanctions ; jouez de manière responsable.</p>' +
        "</div>" +
      "</footer>"
    );
  }

  function renderShell() {
    const header = $("#site-header");
    const footer = $("#site-footer");
    if (header) header.innerHTML = headerHTML();
    if (footer) footer.innerHTML = footerHTML();
  }

  window.MZK = {
    D: D,
    $: $,
    $$: $$,
    page: page,
    money: money,
    num: num,
    esc: esc,
    icon: icon,
    brandIcon: brandIcon,
    stars: stars,
    emblemSvg: emblemSvg,
    coverArt: coverArt,
    productCard: productCard,
    gameCard: gameCard,
    gameBySlug: gameBySlug,
    productBySlug: productBySlug,
    productUrl: productUrl,
    gameUrl: gameUrl,
    asset: asset,
    planLabel: planLabel,
    availablePlans: availablePlans,
    fromPrice: fromPrice,
    defaultPlan: defaultPlan,
    licenseExpiry: licenseExpiry,
    licenseKey: licenseKey,
    statusLabel: statusLabel,
    badgeToneClass: badgeToneClass,
    scoreRing: scoreRing,
    logoMark: logoMark,
    toast: null,
    openModal: null,
    closeModal: null,
    addToCart: null,
    openCart: null,
    closeCart: null,
    cartDetails: null,
    cartTotals: null,
    initReveal: null,
    initAccordions: null,
    initTabs: null,
    initForms: null,
    refreshCartPage: null,
  };

  /* ==========================================================
     Overlays
     ========================================================== */
  function overlaysHTML() {
    return (
      '<div class="search-modal" id="searchModal" aria-hidden="true">' +
        '<div class="search-panel" role="dialog" aria-modal="true" aria-label="Recherche globale">' +
          '<div class="search-head">' + icon("search") +
            '<input id="globalSearch" type="search" placeholder="Rechercher un jeu, un cheat, un article…" autocomplete="off" aria-label="Rechercher">' +
            '<kbd>ESC</kbd>' +
            '<button class="icon-btn" data-search-close aria-label="Fermer la recherche" style="width:32px;height:32px">' + icon("x") + "</button>" +
          "</div>" +
          '<div class="search-body" id="searchResults"></div>' +
          '<div class="search-foot"><span><kbd>↵</kbd> ouvrir</span><span><kbd>ctrl</kbd> + <kbd>k</kbd> rechercher</span><span><kbd>esc</kbd> fermer</span></div>' +
        "</div>" +
      "</div>" +
      '<div class="drawer-backdrop" id="drawerBackdrop" data-cart-close></div>' +
      '<aside class="cart-drawer" id="cartDrawer" aria-hidden="true" aria-label="Panier">' +
        '<div class="cart-drawer-head">' +
          "<h3>" + icon("cart") + " Panier <span class=\"badge\" data-cart-count>0</span></h3>" +
          '<button class="icon-btn" data-cart-close aria-label="Fermer le panier">' + icon("x") + "</button>" +
        "</div>" +
        '<div class="cart-drawer-body" id="cartDrawerBody"></div>' +
        '<div class="cart-drawer-foot" id="cartDrawerFoot"></div>' +
      "</aside>" +
      '<div class="modal" id="appModal" aria-hidden="true">' +
        '<div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="appModalTitle">' +
          '<div class="modal-head"><div><h3 id="appModalTitle"></h3><p id="appModalSubtitle"></p></div><button class="modal-close" data-modal-close aria-label="Fermer">' + icon("x") + "</button></div>" +
          '<div id="appModalBody"></div>' +
        "</div>" +
      "</div>" +
      '<div class="cookie-banner" id="cookieBanner" role="dialog" aria-label="Préférences de cookies">' +
        '<div class="cookie-icon">' + icon("cookie") + "</div>" +
        "<p>Nous utilisons des cookies pour améliorer les performances du site et personnaliser votre expérience. En continuant, vous acceptez notre <a href=\"confidentialite.html#cookies\">politique de confidentialité</a>.</p>" +
        '<div class="cookie-actions"><button class="btn btn-secondary btn-sm" data-cookie="reject">Refuser</button><button class="btn btn-primary btn-sm" data-cookie="accept">Accepter</button></div>' +
      "</div>" +
      '<button class="back-top" id="backTop" aria-label="Retour en haut">' + icon("arrow-up") + "</button>" +
      '<div class="toast-stack" id="toastStack" aria-live="polite" aria-atomic="true"></div>'
    );
  }

  function renderOverlays() {
    const host = $("#site-overlays") || document.body;
    host.insertAdjacentHTML("beforeend", overlaysHTML());
  }

  function syncScrollLock() {
    const isOpen = $(".search-modal.open") || $(".cart-drawer.open") || $(".mobile-menu.open") || $(".modal.open") || $(".filters-panel.open");
    document.body.classList.toggle("no-scroll", !!isOpen);
  }

  /* ----------------------------------------------------------
     Toast
     ---------------------------------------------------------- */
  function toast(title, text, type) {
    const stack = $("#toastStack");
    if (!stack) return;
    const el = document.createElement("div");
    el.className = "toast" + (type === "error" ? " error" : "");
    el.innerHTML =
      '<div class="toast-icon">' + icon(type === "error" ? "alert" : "check") + "</div>" +
      '<div><strong>' + esc(title) + "</strong>" + (text ? "<span>" + esc(text) + "</span>" : "") + "</div>" +
      '<button class="toast-close" aria-label="Fermer">' + icon("x") + "</button>";
    stack.appendChild(el);
    const remove = function () {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "opacity .2s, transform .2s";
      setTimeout(function () { el.remove(); }, 220);
    };
    el.querySelector(".toast-close").addEventListener("click", remove);
    setTimeout(remove, 4200);
  }

  /* ----------------------------------------------------------
     Modal
     ---------------------------------------------------------- */
  function openModal(opts) {
    opts = opts || {};
    const modal = $("#appModal");
    if (!modal) return;
    $("#appModalTitle").textContent = opts.title || "";
    $("#appModalSubtitle").textContent = opts.subtitle || "";
    $("#appModalBody").innerHTML = opts.body || "";
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    syncScrollLock();
    setTimeout(function () {
      const focusable = modal.querySelector("input, textarea, select, button:not([data-modal-close])");
      if (focusable) focusable.focus();
    }, 60);
  }

  function closeModal() {
    const modal = $("#appModal");
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    syncScrollLock();
  }

  /* ==========================================================
     Cart
     ========================================================== */
  const CART_KEY = "mizak_cart_v1";
  const PROMO_KEY = "mizak_promo_v1";

  function getCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return arr.filter(function (item) { return item && item.slug && productBySlug(item.slug) && item.qty > 0; });
    } catch (e) {
      return [];
    }
  }

  function saveCart(cart) {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) { /* ignore */ }
    updateCartBadges();
    renderCartDrawer();
    window.dispatchEvent(new CustomEvent("cart:updated"));
  }

  function getPromo() {
    try {
      const code = localStorage.getItem(PROMO_KEY);
      if (code && code.toUpperCase() === "MIZAK10") return { code: "MIZAK10", pct: 10 };
    } catch (e) { /* ignore */ }
    return null;
  }

  function setPromo(code) {
    const clean = String(code || "").trim().toUpperCase();
    if (clean === "MIZAK10") {
      try { localStorage.setItem(PROMO_KEY, clean); } catch (e) { /* ignore */ }
      return true;
    }
    return false;
  }

  function clearPromo() {
    try { localStorage.removeItem(PROMO_KEY); } catch (e) { /* ignore */ }
  }

  function cartDetails() {
    return getCart().map(function (item) {
      const p = productBySlug(item.slug);
      if (!p) return null;
      const g = gameBySlug(p.game);
      const plan = p.prices[item.plan] ? item.plan : "week";
      const price = p.prices[plan];
      return {
        slug: item.slug,
        plan: plan,
        qty: item.qty,
        product: p,
        game: g,
        planLabel: planLabel(plan),
        price: price,
        total: price * item.qty,
      };
    }).filter(Boolean);
  }

  function cartTotals() {
    const items = cartDetails();
    const subtotal = items.reduce(function (n, i) { return n + i.total; }, 0);
    const promo = getPromo();
    const discount = promo ? subtotal * (promo.pct / 100) : 0;
    return { items: items, subtotal: subtotal, discount: discount, total: Math.max(0, subtotal - discount), promo: promo, count: items.reduce(function (n, i) { return n + i.qty; }, 0) };
  }

  function updateCartBadges() {
    const count = getCart().reduce(function (n, i) { return n + i.qty; }, 0);
    $$("[data-cart-count]").forEach(function (el) {
      el.textContent = count;
      el.dataset.count = count;
    });
  }

  function cartLineHTML(item) {
    return (
      '<div class="cart-line">' +
        '<a class="cart-line-art" href="' + productUrl(item.product) + '" style="--art:url(' + asset("assets/img/covers/" + item.game.slug + ".svg") + ')" aria-label="' + esc(item.product.name) + '"></a>' +
        '<div class="cart-line-main">' +
          "<strong>" + esc(item.product.name) + " — " + esc(item.product.edition) + "</strong>" +
          "<small>" + esc(item.planLabel) + " · " + esc(item.game.name) + "</small>" +
          '<div class="cart-line-bottom">' +
            '<div class="qty"><button data-qty="dec" data-slug="' + item.slug + '" data-plan="' + item.plan + '" aria-label="Diminuer">' + icon("minus") + '</button><span>' + item.qty + '</span><button data-qty="inc" data-slug="' + item.slug + '" data-plan="' + item.plan + '" aria-label="Augmenter">' + icon("plus") + "</button></div>" +
            '<span class="cart-line-price">' + money(item.total) + "</span>" +
            '<button class="cart-remove" data-remove="' + item.slug + '" data-plan="' + item.plan + '" aria-label="Retirer">' + icon("trash") + "</button>" +
          "</div>" +
        "</div>" +
      "</div>"
    );
  }

  function renderCartDrawer() {
    const body = $("#cartDrawerBody");
    const foot = $("#cartDrawerFoot");
    if (!body || !foot) return;
    const totals = cartTotals();
    if (!totals.items.length) {
      body.innerHTML =
        '<div class="cart-empty"><div class="empty-icon">' + icon("shopping-bag") + "</div>" +
        "<h4>Votre panier est vide</h4><p>Ajoutez un produit pour commencer. La livraison de la clé est instantanée.</p>" +
        '<a class="btn btn-primary btn-sm" href="catalogue.html" data-cart-close>Explorer le catalogue</a></div>';
      foot.innerHTML = "";
      return;
    }
    body.innerHTML = totals.items.map(cartLineHTML).join("");
    foot.innerHTML =
      '<div class="cart-total-row"><span>Sous-total</span><strong>' + money(totals.total) + "</strong></div>" +
      '<div style="display:grid;gap:8px"><a class="btn btn-primary btn-full" href="commande.html">Passer commande ' + icon("arrow-right") + "</a>" +
      '<a class="btn btn-secondary btn-full" href="panier.html">Voir le panier</a></div>' +
      '<div class="summary-trust"><span>' + icon("lock") + " Paiement sécurisé</span><span>" + icon("zap") + " Livraison instantanée</span></div>";
  }

  function openCart() {
    const drawer = $("#cartDrawer");
    const backdrop = $("#drawerBackdrop");
    if (!drawer || !backdrop) return;
    renderCartDrawer();
    drawer.classList.add("open");
    backdrop.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    syncScrollLock();
  }

  function closeCart() {
    const drawer = $("#cartDrawer");
    const backdrop = $("#drawerBackdrop");
    if (!drawer || !backdrop) return;
    drawer.classList.remove("open");
    backdrop.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    syncScrollLock();
  }

  function addToCart(slug, plan, qty) {
    const p = productBySlug(slug);
    if (!p) return false;
    plan = p.prices[plan] ? plan : "week";
    qty = Math.max(1, parseInt(qty || 1, 10) || 1);
    const cart = getCart();
    const existing = cart.find(function (i) { return i.slug === slug && i.plan === plan; });
    if (existing) existing.qty += qty;
    else cart.push({ slug: slug, plan: plan, qty: qty });
    saveCart(cart);
    toast("Ajouté au panier", p.name + " — " + p.edition + " (" + planLabel(plan) + ")");
    openCart();
    return true;
  }

  function changeQty(slug, plan, delta) {
    const cart = getCart();
    const item = cart.find(function (i) { return i.slug === slug && i.plan === plan; });
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) {
      const idx = cart.indexOf(item);
      cart.splice(idx, 1);
    }
    saveCart(cart);
  }

  function removeItem(slug, plan) {
    const cart = getCart().filter(function (i) { return !(i.slug === slug && i.plan === plan); });
    saveCart(cart);
    toast("Produit retiré", "Votre panier a été mis à jour.");
  }

  /* ==========================================================
     Search
     ========================================================== */
  function searchResultProduct(p) {
    const g = gameBySlug(p.game);
    return '<a class="search-result" href="' + productUrl(p) + '">' +
      '<span class="sr-art" style="--art:url(' + asset("assets/img/covers/" + g.slug + ".svg") + ')"></span>' +
      '<span><strong>' + esc(p.name) + " — " + esc(p.edition) + "</strong><small>" + esc(g.name) + " · à partir de " + money(fromPrice(p)) + "</small></span>" +
      icon("arrow-up-right") + "</a>";
  }

  function searchResultGame(g) {
    return '<a class="search-result" href="' + gameUrl(g) + '">' +
      '<span class="sr-art" style="--art:url(' + asset("assets/img/covers/" + g.slug + ".svg") + ')"></span>' +
      '<span><strong>' + esc(g.name) + "</strong><small>" + esc(g.tag) + " · " + g.products + " produit(s)</small></span>" +
      icon("arrow-up-right") + "</a>";
  }

  function searchResultPost(p) {
    return '<a class="search-result" href="article.html?slug=' + encodeURIComponent(p.slug) + '">' +
      '<span class="sr-art" style="--art:url(' + asset("assets/img/blog/" + p.slug + ".svg") + ')"></span>' +
      '<span><strong>' + esc(p.title) + "</strong><small>" + esc(p.category) + " · " + esc(p.read) + " de lecture</small></span>" +
      icon("arrow-up-right") + "</a>";
  }

  function renderSearchResults(query) {
    const body = $("#searchResults");
    if (!body) return;
    const q = String(query || "").trim().toLowerCase();
    if (!q) {
      body.innerHTML =
        '<div class="search-group-title">Recherches populaires</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;padding:4px 10px 14px">' +
          ["CS2", "Valorant", "Warzone", "Fortnite", "Rust", "Tarkov"].map(function (t) {
            return '<button class="filter-chip" data-search-suggest="' + t + '">' + t + "</button>";
          }).join("") +
        "</div>" +
        '<div class="search-group-title">Produits en vedette</div>' +
        D.products.slice(0, 3).map(searchResultProduct).join("");
      return;
    }
    const products = D.products.filter(function (p) {
      if (p.visible === false) return false;
      const g = gameBySlug(p.game);
      return (p.name + " " + p.edition + " " + p.tagline + " " + g.name + " " + g.tag).toLowerCase().indexOf(q) !== -1;
    }).slice(0, 5);
    const games = D.games.filter(function (g) {
      return (g.name + " " + g.tag + " " + g.short).toLowerCase().indexOf(q) !== -1;
    }).slice(0, 3);
    const posts = D.posts.filter(function (p) {
      return (p.title + " " + p.excerpt + " " + p.category).toLowerCase().indexOf(q) !== -1;
    }).slice(0, 3);
    if (!products.length && !games.length && !posts.length) {
      body.innerHTML = '<div class="search-empty">' + icon("search") + "<p>Aucun résultat pour « " + esc(query) + " ».</p><p style=\"margin-top:4px\">Essayez « CS2 », « Valorant » ou « installation ».</p></div>";
      return;
    }
    body.innerHTML =
      (products.length ? '<div class="search-group-title">Produits</div>' + products.map(searchResultProduct).join("") : "") +
      (games.length ? '<div class="search-group-title">Jeux</div>' + games.map(searchResultGame).join("") : "") +
      (posts.length ? '<div class="search-group-title">Articles</div>' + posts.map(searchResultPost).join("") : "");
  }

  function openSearch() {
    const modal = $("#searchModal");
    if (!modal) return;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    renderSearchResults("");
    syncScrollLock();
    setTimeout(function () { const input = $("#globalSearch"); if (input) input.focus(); }, 80);
  }

  function closeSearch() {
    const modal = $("#searchModal");
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    syncScrollLock();
  }

  /* ==========================================================
     Global init
     ========================================================== */
  let revealObserver = null;

  function initReveal() {
    const els = $$(".reveal:not(.in), .reveal-left:not(.in), .reveal-right:not(.in)");
    if (!els.length) return;
    if (!("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });
    }
    els.forEach(function (el) { revealObserver.observe(el); });
  }

  function initCounters() {
    const els = $$("[data-count]");
    if (!els.length) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const parts = function (el) {
      return {
        target: parseFloat(el.dataset.count) || 0,
        decimals: parseInt(el.dataset.decimals || "0", 10),
        prefix: el.dataset.prefix || "",
        suffix: el.dataset.suffix || "",
      };
    };
    const format = function (data, value) {
      return data.prefix + value.toLocaleString("fr-FR", { minimumFractionDigits: data.decimals, maximumFractionDigits: data.decimals }) + data.suffix;
    };

    /* Affiche la valeur finale tant que l’animation n’a pas démarré.
       Évite les « 0 » si l’observateur ou requestAnimationFrame est bloqué. */
    els.forEach(function (el) {
      if (el.dataset.done) return;
      const data = parts(el);
      el.textContent = format(data, data.target);
    });

    const animate = function (el) {
      if (el.dataset.done) return;
      el.dataset.done = "1";
      const data = parts(el);
      if (reduced) { el.textContent = format(data, data.target); return; }
      const duration = 1250;
      let start = null;
      let finished = false;
      const finish = function () {
        if (finished) return;
        finished = true;
        el.textContent = format(data, data.target);
      };
      const timer = setTimeout(finish, duration + 200);
      const tick = function (now) {
        if (finished) return;
        if (start === null) {
          start = now;
          el.textContent = format(data, 0);
        }
        const p = Math.max(0, Math.min(1, (now - start) / duration));
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = format(data, data.target * eased);
        if (p < 1) requestAnimationFrame(tick);
        else { clearTimeout(timer); finish(); }
      };
      requestAnimationFrame(tick);
    };
    if (!("IntersectionObserver" in window)) { els.forEach(animate); return; }
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          animate(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.4 });
    els.forEach(function (el) { io.observe(el); });
  }

  function initAccordions() {
    document.addEventListener("click", function (e) {
      const trigger = e.target.closest(".accordion-trigger");
      if (!trigger) return;
      const item = trigger.closest(".accordion-item");
      if (!item) return;
      const wrapper = item.closest(".accordion");
      const isOpen = item.classList.contains("open");
      if (wrapper && wrapper.hasAttribute("data-single")) {
        $$(".accordion-item.open", wrapper).forEach(function (other) {
          if (other !== item) {
            other.classList.remove("open");
            const btn = $(".accordion-trigger", other);
            if (btn) btn.setAttribute("aria-expanded", "false");
            const panel = $(".accordion-panel", other);
            if (panel) panel.setAttribute("aria-hidden", "true");
          }
        });
      }
      item.classList.toggle("open", !isOpen);
      trigger.setAttribute("aria-expanded", String(!isOpen));
      const panel = $(".accordion-panel", item);
      if (panel) panel.setAttribute("aria-hidden", String(isOpen));
    });
  }

  function initTabs() {
    document.addEventListener("click", function (e) {
      const btn = e.target.closest(".tab-btn");
      if (!btn) return;
      const tabs = btn.closest("[data-tabs]");
      if (!tabs) return;
      const name = btn.dataset.tab;
      $$(".tab-btn", tabs).forEach(function (b) { b.classList.toggle("active", b === btn); });
      $$(".tab-panel", tabs).forEach(function (p) { p.classList.toggle("active", p.dataset.panel === name); });
      if (history.replaceState) history.replaceState(null, "", "#" + name);
    });
  }

  function activateTab(tabs, name) {
    if (!tabs) return;
    $$(".tab-btn", tabs).forEach(function (b) { b.classList.toggle("active", b.dataset.tab === name); });
    $$(".tab-panel", tabs).forEach(function (p) { p.classList.toggle("active", p.dataset.panel === name); });
  }

  function initForms() {
    document.addEventListener("submit", function (e) {
      const form = e.target;
      if (form.matches("[data-newsletter]")) {
        e.preventDefault();
        const input = form.querySelector("input[type=email]");
        if (!input || !input.value || input.value.indexOf("@") === -1) {
          toast("Adresse invalide", "Entrez une adresse e-mail valide.", "error");
          if (input) input.focus();
          return;
        }
        toast("Bienvenue dans le cercle", "Votre inscription à la newsletter est confirmée.");
        form.reset();
        return;
      }
      if (form.matches("[data-demo-form]")) {
        e.preventDefault();
        if (!form.checkValidity()) { form.reportValidity(); return; }
        const message = form.dataset.success || "Votre message a bien été envoyé. L’équipe vous répond sous 15 minutes.";
        toast("Message envoyé", message);
        form.reset();
      }
    });

    document.addEventListener("click", function (e) {
      const copy = e.target.closest("[data-copy]");
      if (copy) {
        e.preventDefault();
        const text = copy.dataset.copy || (copy.closest(".key-value") ? copy.closest(".key-value").textContent.trim() : "");
        if (!text) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { toast("Copié", "Le contenu est dans votre presse-papiers."); }).catch(function () { toast("Copie impossible", "Sélectionnez le texte manuellement.", "error"); });
        } else {
          toast("Copie impossible", "Sélectionnez le texte manuellement.", "error");
        }
        return;
      }
      const toggle = e.target.closest("[data-toggle-password]");
      if (toggle) {
        e.preventDefault();
        const input = toggle.closest(".input-icon") ? toggle.closest(".input-icon").querySelector("input") : toggle.parentElement.querySelector("input");
        if (!input) return;
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        toggle.innerHTML = icon(show ? "eye-off" : "eye");
        toggle.setAttribute("aria-label", show ? "Masquer le mot de passe" : "Afficher le mot de passe");
        return;
      }
      const social = e.target.closest("[data-demo-social]");
      if (social) {
        e.preventDefault();
        toast("Démo", "La connexion sociale est désactivée dans cette démonstration.");
      }
    });
  }

  function initHeader() {
    const header = $("#siteHeader");
    if (!header) return;
    const onScroll = function () {
      header.classList.toggle("scrolled", window.scrollY > 10);
      const top = $("#backTop");
      if (top) top.classList.toggle("show", window.scrollY > 600);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const navItem = $("[data-nav-dropdown]");
    if (navItem) {
      const link = $(".nav-link", navItem);
      let hoverTimer = null;
      const open = function () {
        navItem.classList.add("open");
        if (link) link.setAttribute("aria-expanded", "true");
      };
      const close = function () {
        navItem.classList.remove("open");
        if (link) link.setAttribute("aria-expanded", "false");
      };
      navItem.addEventListener("mouseenter", function () {
        if (window.matchMedia("(min-width: 941px)").matches) {
          clearTimeout(hoverTimer);
          open();
        }
      });
      navItem.addEventListener("mouseleave", function () {
        if (window.matchMedia("(min-width: 941px)").matches) {
          hoverTimer = setTimeout(close, 120);
        }
      });
      if (link) {
        link.addEventListener("click", function (e) {
          e.preventDefault();
          navItem.classList.contains("open") ? close() : open();
        });
      }
      document.addEventListener("click", function (e) {
        if (!navItem.contains(e.target)) close();
      });
    }

    const mobile = $("#mobileMenu");
    const openMobile = function () {
      if (!mobile) return;
      mobile.classList.add("open");
      mobile.setAttribute("aria-hidden", "false");
      syncScrollLock();
    };
    const closeMobile = function () {
      if (!mobile) return;
      mobile.classList.remove("open");
      mobile.setAttribute("aria-hidden", "true");
      syncScrollLock();
    };
    $$("[data-menu-toggle]").forEach(function (b) { b.addEventListener("click", openMobile); });
    $$("[data-menu-close]").forEach(function (b) { b.addEventListener("click", closeMobile); });
    if (mobile) {
      $$("a", mobile).forEach(function (a) { a.addEventListener("click", closeMobile); });
      const subBtn = $("[data-mobile-sub]", mobile);
      const sub = $(".mobile-sub", mobile);
      if (subBtn && sub) {
        subBtn.addEventListener("click", function () {
          const isOpen = sub.classList.toggle("open");
          subBtn.classList.toggle("open", isOpen);
          subBtn.setAttribute("aria-expanded", String(isOpen));
        });
      }
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeSearch();
        closeCart();
        closeModal();
        closeMobile();
        const nav = $("[data-nav-dropdown]");
        if (nav) nav.classList.remove("open");
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearch();
      }
    });

    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-search-open]")) { e.preventDefault(); openSearch(); }
      if (e.target.closest("[data-search-close]")) { e.preventDefault(); closeSearch(); }
      if (e.target.closest("[data-cart-open]")) { e.preventDefault(); openCart(); }
      if (e.target.closest("[data-cart-close]")) { e.preventDefault(); closeCart(); }
      if (e.target.closest("[data-modal-close]")) { e.preventDefault(); closeModal(); }
    });

    const searchModal = $("#searchModal");
    if (searchModal) {
      searchModal.addEventListener("click", function (e) { if (e.target === searchModal) closeSearch(); });
      const input = $("#globalSearch");
      if (input) {
        input.addEventListener("input", function () { renderSearchResults(input.value); });
        input.addEventListener("keydown", function (e) {
          if (e.key === "ArrowDown") {
            const first = $(".search-result", $("#searchResults"));
            if (first) { e.preventDefault(); first.focus(); }
          }
        });
      }
      const results = $("#searchResults");
      if (results) {
        results.addEventListener("click", function (e) {
          const suggest = e.target.closest("[data-search-suggest]");
          if (suggest) {
            const inputEl = $("#globalSearch");
            if (inputEl) { inputEl.value = suggest.dataset.searchSuggest; renderSearchResults(inputEl.value); inputEl.focus(); }
          }
        });
      }
    }

    const appModal = $("#appModal");
    if (appModal) appModal.addEventListener("click", function (e) { if (e.target === appModal) closeModal(); });
    const backdrop = $("#drawerBackdrop");
    if (backdrop) backdrop.addEventListener("click", closeCart);
  }

  function initCart() {
    updateCartBadges();
    renderCartDrawer();
    document.addEventListener("click", function (e) {
      const add = e.target.closest("[data-add-to-cart]");
      if (add) {
        e.preventDefault();
        addToCart(add.dataset.addToCart, add.dataset.plan || "week", 1);
        return;
      }
      const buy = e.target.closest("[data-buy-now]");
      if (buy) {
        e.preventDefault();
        const ok = addToCart(buy.dataset.buyNow, buy.dataset.plan || "week", 1);
        if (ok) { closeCart(); window.location.href = "commande.html"; }
        return;
      }
      const qty = e.target.closest("[data-qty]");
      if (qty) {
        e.preventDefault();
        changeQty(qty.dataset.slug, qty.dataset.plan, qty.dataset.qty === "inc" ? 1 : -1);
        return;
      }
      const remove = e.target.closest("[data-remove]");
      if (remove) {
        e.preventDefault();
        removeItem(remove.dataset.remove, remove.dataset.plan);
        return;
      }
    });
    window.addEventListener("storage", function (e) {
      if (e.key === CART_KEY) { updateCartBadges(); renderCartDrawer(); window.dispatchEvent(new CustomEvent("cart:updated")); }
    });
  }

  function initCookie() {
    const banner = $("#cookieBanner");
    if (!banner) return;
    let stored = null;
    try { stored = localStorage.getItem("mizak_cookie_consent"); } catch (e) { /* ignore */ }
    if (!stored) {
      setTimeout(function () { banner.classList.add("show"); }, 1100);
    }
    banner.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-cookie]");
      if (!btn) return;
      try { localStorage.setItem("mizak_cookie_consent", btn.dataset.cookie); } catch (err) { /* ignore */ }
      banner.classList.remove("show");
      toast(btn.dataset.cookie === "accept" ? "Cookies acceptés" : "Cookies refusés", "Vous pouvez modifier ce choix à tout moment.");
    });
  }

  function initBackTop() {
    const btn = $("#backTop");
    if (!btn) return;
    btn.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
  }

  function initReadingProgress() {
    if (page !== "article") return;
    const bar = document.createElement("div");
    bar.className = "reading-progress";
    bar.innerHTML = "<span></span>";
    document.body.appendChild(bar);
    const fill = bar.firstElementChild;
    const update = function () {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      fill.style.width = (h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0) + "%";
    };
    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  document.addEventListener("DOMContentLoaded", function () {
    injectSprite();
    renderShell();
    renderOverlays();
    initHeader();
    initCart();
    initCookie();
    initBackTop();
    initForms();
    initAccordions();
    initTabs();
    initReveal();
    initCounters();
    initReadingProgress();
    window.MZK.initReveal = initReveal;
    window.MZK.initAccordions = initAccordions;
    window.MZK.initTabs = initTabs;
    window.MZK.initForms = initForms;
    window.MZK.initCounters = initCounters;
    window.MZK.toast = toast;
    window.MZK.openModal = openModal;
    window.MZK.closeModal = closeModal;
    window.MZK.addToCart = addToCart;
    window.MZK.openCart = openCart;
    window.MZK.closeCart = closeCart;
    window.MZK.cartDetails = cartDetails;
    window.MZK.cartTotals = cartTotals;
    window.MZK.getCart = getCart;
    window.MZK.saveCart = saveCart;
    window.MZK.updateCartBadges = updateCartBadges;
    window.MZK.renderCartDrawer = renderCartDrawer;
    window.MZK.setPromo = setPromo;
    window.MZK.clearPromo = clearPromo;
    window.MZK.activateTab = activateTab;
    window.__MIZAK_CORE_READY__ = true;
  });
})();
