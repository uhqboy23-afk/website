/* ============================================================
   MIZAK — données de démonstration
   Tous les produits, prix et avis sont fictifs.
   ============================================================ */

(function () {
  "use strict";

  // Sur GitHub Pages, le site statique reste servi par GitHub mais l'API
  // (produits live, comptes, admin, loader) reste hebergee sur Railway.
  const GITHUB_PAGES = /(^|\.)github\.io$/i.test(window.location.hostname);
  const API_ORIGIN =
    typeof window.MIZAK_API_ORIGIN === "string"
      ? window.MIZAK_API_ORIGIN
      : GITHUB_PAGES
        ? "https://mizak.up.railway.app"
        : "";
  window.MIZAK_API_ORIGIN = API_ORIGIN;

  function apiUrl(path) {
    return API_ORIGIN + path;
  }

  const emblems = {
    crosshair:
      '<circle cx="24" cy="24" r="10"/><path d="M24 3v9M24 36v9M3 24h9M36 24h9"/><circle cx="24" cy="24" r="2.4" fill="currentColor" stroke="none"/>',
    v: '<path d="M7 9l17 30L41 9M17 9l7 13 7-13"/>',
    bolt: '<path d="M28 3L9 27h12l-2 18 19-25H26l2-17z"/>',
    skull:
      '<path d="M24 4C14 4 7 11 7 21c0 5 2 9 6 12v6c0 3 2 5 5 5h1v-6h4v6h2v-6h4v6h1c3 0 5-2 5-5v-6c4-3 6-7 6-12C41 11 34 4 24 4z"/><circle cx="17" cy="22" r="3.2"/><circle cx="31" cy="22" r="3.2"/><path d="M21 32h6"/>',
    hammer:
      '<path d="M13 35L27 21"/><path d="M22 6l20 20-7 7L15 13z"/><path d="M9 39l6-6"/>',
    palm:
      '<path d="M24 44V22"/><path d="M24 22C18 12 9 12 4 17c7 0 12 2 15 6"/><path d="M24 22c6-10 15-10 20-5-7 0-12 2-15 6"/><path d="M24 22c-1-10 4-16 11-17-3 6-4 11-6 15"/><path d="M24 22c1-10-4-16-11-17 3 6 4 11 6 15"/><path d="M15 44h18"/>',
    wing:
      '<path d="M4 37c13 3 24-4 32-16 3-5 5-10 7-16C32 7 22 12 15 20S7 31 4 37z"/><path d="M12 39c9 0 17-5 23-13"/><path d="M20 30c3-5 6-9 10-12"/>',
    bear:
      '<path d="M11 17c0-5 4-8 8-6M37 17c0-5-4-8-8-6"/><path d="M8 28c0-8 7-14 16-14s16 6 16 14-7 15-16 15S8 36 8 28z"/><circle cx="18" cy="27" r="2"/><circle cx="30" cy="27" r="2"/><path d="M24 31v4M20 36h8"/>',
    shield:
      '<path d="M24 4l16 6v12c0 10-7 18-16 22C15 40 8 32 8 22V10l16-6z"/><path d="M17 24l5 5 10-11"/>',
    helmet:
      '<path d="M8 28c0-10 7-18 16-18s16 8 16 18v7H8v-7z"/><path d="M8 35h32M18 16v19M30 16v19"/>',
    trophy:
      '<path d="M16 7h16v9c0 7-4 12-8 12s-8-5-8-12V7z"/><path d="M16 11H8v4c0 5 4 8 8 8M32 11h8v4c0 5-4 8-8 8M24 28v8M16 41h16"/>',
    hook:
      '<path d="M24 4v16c0 8 4 12 10 12s10-4 10-10c0-4-3-6-6-6s-6 2-6 6"/><path d="M24 20c0 8-4 12-10 12s-10-4-10-10c0-4 3-6 6-6s6 2 6 6"/>',
  };

  const filledEmblems = new Set(["bolt", "skull"]);

  const games = [
    {
      slug: "robrun",
      name: "ROB RUN",
      short: "ROB RUN",
      tag: "Monde ouvert",
      accent: "#b6ff3b",
      accent2: "#8b5cf6",
      emblem: "bolt",
      players: "340 K",
      products: 1,
      featured: true,
    },
    {
      slug: "cs2",
      name: "Counter-Strike 2",
      short: "CS2",
      tag: "FPS tactique",
      accent: "#3b82f6",
      accent2: "#22d3ee",
      emblem: "crosshair",
      players: "1,2 M",
      products: 3,
      featured: true,
    },
    {
      slug: "valorant",
      name: "Valorant",
      short: "VAL",
      tag: "FPS héroïque",
      accent: "#ff4655",
      accent2: "#ff8a5c",
      emblem: "v",
      players: "890 K",
      products: 2,
      featured: true,
    },
    {
      slug: "fortnite",
      name: "Fortnite",
      short: "FN",
      tag: "Battle royale",
      accent: "#4f9dff",
      accent2: "#b16cff",
      emblem: "bolt",
      players: "1,5 M",
      products: 2,
      featured: true,
    },
    {
      slug: "warzone",
      name: "Call of Duty: Warzone",
      short: "WZ",
      tag: "Battle royale",
      accent: "#7dd3fc",
      accent2: "#f59e0b",
      emblem: "skull",
      players: "760 K",
      products: 3,
      featured: true,
    },
    {
      slug: "rust",
      name: "Rust",
      short: "RUST",
      tag: "Survie",
      accent: "#f97316",
      accent2: "#ef4444",
      emblem: "hammer",
      players: "410 K",
      products: 2,
      featured: true,
    },
    {
      slug: "gta",
      name: "GTA V Online",
      short: "GTA",
      tag: "Monde ouvert",
      accent: "#f472b6",
      accent2: "#22d3ee",
      emblem: "palm",
      players: "680 K",
      products: 2,
      featured: true,
    },
    {
      slug: "apex",
      name: "Apex Legends",
      short: "APEX",
      tag: "Battle royale",
      accent: "#f43f5e",
      accent2: "#fb923c",
      emblem: "wing",
      players: "350 K",
      products: 2,
      featured: true,
    },
    {
      slug: "tarkov",
      name: "Escape from Tarkov",
      short: "EFT",
      tag: "Extraction",
      accent: "#b4b48c",
      accent2: "#f59e0b",
      emblem: "bear",
      players: "290 K",
      products: 2,
      featured: true,
    },
    {
      slug: "r6",
      name: "Rainbow Six Siege",
      short: "R6",
      tag: "FPS tactique",
      accent: "#38bdf8",
      accent2: "#facc15",
      emblem: "shield",
      players: "240 K",
      products: 1,
      featured: false,
    },
    {
      slug: "pubg",
      name: "PUBG: Battlegrounds",
      short: "PUBG",
      tag: "Battle royale",
      accent: "#f59e0b",
      accent2: "#f97316",
      emblem: "helmet",
      players: "220 K",
      products: 1,
      featured: false,
    },
    {
      slug: "finals",
      name: "The Finals",
      short: "TF",
      tag: "FPS",
      accent: "#ec4899",
      accent2: "#38bdf8",
      emblem: "trophy",
      players: "180 K",
      products: 1,
      featured: false,
    },
    {
      slug: "dbd",
      name: "Dead by Daylight",
      short: "DBD",
      tag: "Horreur",
      accent: "#dc2626",
      accent2: "#7c3aed",
      emblem: "hook",
      players: "150 K",
      products: 1,
      featured: false,
    },
  ];

  /* Logos fournis pour le catalogue (assets/img/logos). */
  const gameLogos = {
    robrun: "robrun.png",
    cs2: "cs2.svg",
    valorant: "valorant.png",
    fortnite: "fortnite.webp",
    warzone: "warzone.png",
    rust: "rust.webp",
    gta: "gta.svg",
    apex: "apex.png",
    tarkov: "tarkov.webp",
    r6: "r6.webp",
    pubg: "pubg.webp",
    finals: "finals.svg",
    dbd: "dbd.png",
  };
  const invertedLogos = new Set(["cs2", "warzone"]);
  games.forEach(function (game) {
    game.logo = gameLogos[game.slug] || "";
    game.logoInvert = invertedLogos.has(game.slug);
  });

  const baseFeatureList = [
    "Aimbot avec FOV, smoothing et sélection d’os",
    "ESP joueurs, santé, distance et armes",
    "Radar 2D et alertes de proximité",
    "Triggerbot et contrôle du recul",
    "Loader privé, chiffré et signé",
    "Mises à jour automatiques via le loader",
  ];

  function featureGroups(overrides) {
    const o = overrides || {};
    return [
      {
        icon: "crosshair",
        title: o.aim || "Aimbot avancé",
        desc: o.aimDesc || "FOV, smoothing, sélection d’os et vérification de visibilité pour un jeu naturel.",
      },
      {
        icon: "eye",
        title: o.esp || "ESP & wallhack",
        desc: o.espDesc || "Joueurs, santé, distance, armes et loot à travers les murs, entièrement personnalisable.",
      },
      {
        icon: "radar",
        title: o.radar || "Radar 2D",
        desc: o.radarDesc || "Les ennemis proches apparaissent sur une mini-carte discrète, sans surcharger l’écran.",
      },
      {
        icon: "zap",
        title: o.trigger || "Triggerbot",
        desc: o.triggerDesc || "Tir automatique dès que la cible passe sous le réticule, avec délai réglable.",
      },
      {
        icon: "target",
        title: o.recoil || "Contrôle du recul",
        desc: o.recoilDesc || "Compensation précise des patterns d’armes pour garder un tir stable.",
      },
      {
        icon: "settings",
        title: o.config || "Profils personnalisés",
        desc: o.configDesc || "Sauvegardez vos réglages, créez des profils par arme et rechargez-les en un clic.",
      },
    ];
  }

  const baseRequirements = [
    ["Système", "Windows 10 / 11 (64-bit)"],
    ["Processeur", "Intel / AMD, 4 cœurs"],
    ["Mémoire", "8 Go de RAM minimum"],
    ["Carte graphique", "DirectX 11 compatible"],
    ["Espace disque", "250 Mo disponibles"],
    ["Plateforme", "PC uniquement — pas de console"],
  ];

  const baseConfig = [
    ["Mode d’affichage", "Fenêtré sans bordure"],
    ["Résolution", "1920 × 1080 recommandé"],
    ["Anti-cheat", "Bypass dédié, mis à jour"],
    ["Mises à jour", "Automatiques via le loader"],
  ];

  const products = [
    {
      slug: "robrun-lifetime",
      game: "robrun",
      name: "Mizak RobRun",
      edition: "Édition Lifetime",
      tagline: "L’ESP externe complet pour ROB RUN. Un paiement, accès à vie.",
      description:
        "ESP joueurs, squelettes, loot, véhicules et distances dans un overlay externe, sans clé et sans abonnement. Le build le plus vendu de Mizak Palace, mis à jour à chaque patch de ROB RUN.",
      longDescription:
        "RobRun est notre build externe dédié à ROB RUN. Il lit les joueurs, les véhicules et le loot directement en mémoire, puis les affiche dans un overlay discret : boîtes, squelettes, santé, distance, noms et alertes de proximité. Aucune injection dans le jeu, aucun fichier modifié.",
      longDescription2:
        "La licence Lifetime inclut toutes les mises à jour, le loader sans clé et l’accès au salon Discord dédié. Le loader vérifie automatiquement la version du jeu et applique les derniers offsets avant chaque session.",
      badge: "Best-seller",
      badgeTone: "accent",
      status: "undetected",
      rating: 4.9,
      reviewCount: 412,
      sales: 18640,
      prices: { life: 9.99 },
      priceNote: "Licence à vie",
      oldPrice: 19.99,
      features: [
        "ESP joueurs, squelettes et distances",
        "Loot, véhicules et planques à travers les murs",
        "Aimbot et triggerbot discrets",
        "Overlay externe, sans injection",
        "Loader sans clé, mises à jour automatiques",
        "Licence Lifetime, accès à vie",
      ],
      featureGroups: featureGroups({
        aim: "Aimbot discret",
        aimDesc: "Aim assist avec FOV, smoothing et priorité tête, désactivable à tout moment.",
        esp: "ESP complet",
        espDesc: "Joueurs, squelettes, santé, distance, loot, véhicules et planques.",
        radar: "Radar & alertes",
        radarDesc: "Radar de zone et alertes de proximité pour anticiper les arrivées.",
        trigger: "Triggerbot",
        triggerDesc: "Tir automatique avec délai et portée réglables.",
      }),
      requirements: [
        ["Système", "Windows 10/11 64 bits"],
        ["Jeu", "ROB RUN via Steam"],
        ["Droits", "Administrateur requis"],
        ["Runtime", "WebView2 (inclus Windows 11)"],
      ],
      config: [
        ["Mode d’affichage", "Fenêtré sans bordure"],
        ["Résolution", "1920 × 1080 recommandé"],
        ["Overlay", "Externe, sans injection"],
        ["Mises à jour", "Automatiques via le loader"],
      ],
      accent: "#b6ff3b",
    },
    {
      slug: "cs2-pro",
      game: "cs2",
      name: "Mizak CS2",
      edition: "Édition Pro",
      tagline: "Le pack complet pour dominer le matchmaking, sans compromis.",
      description:
        "Aimbot, ESP, radar et triggerbot réunis dans un loader privé optimisé pour VAC. Une configuration pensée pour le jeu compétitif, avec un rendu visuel discret et des réglages fins.",
      longDescription:
        "L’Édition Pro est notre build le plus complet pour Counter-Strike 2. Elle combine un aimbot configurable au pixel près, un ESP complet et un radar 2D lisible sans être envahissant. Chaque module peut être activé indépendamment, et les profils se chargent automatiquement selon l’arme équipée.",
      longDescription2:
        "Le loader est privé, chiffré et signé. Notre équipe surveille les mises à jour de VAC et publie un correctif avant chaque patch compétitif. Le statut du produit est visible en temps réel sur la page Statut.",
      badge: "Top ventes",
      badgeTone: "blue",
      status: "undetected",
      rating: 4.9,
      reviewCount: 324,
      sales: 12480,
      prices: { day: 9.99, week: 24.99, month: 49.99, life: 89.99 },
      oldPrice: 69.99,
      features: baseFeatureList,
      featureGroups: featureGroups({
        aimDesc: "FOV réglable, smoothing, sélection d’os et vis-check pour un aimbot crédible en spectateur.",
        espDesc: "Boîtes, squelettes, santé, distance, armes et loot. Filtres par équipe et par visibilité.",
        radarDesc: "Radar circulaire ou rectangulaire, avec portée et opacité réglables.",
      }),
      requirements: baseRequirements,
      config: baseConfig,
      accent: "#3b82f6",
    },
    {
      slug: "cs2-lite",
      game: "cs2",
      name: "Mizak CS2",
      edition: "Édition Lite",
      tagline: "L’essentiel pour progresser, à prix léger.",
      description:
        "Une version allégée de notre build CS2 : ESP, radar et triggerbot, sans aimbot. Idéale pour découvrir le produit ou jouer avec un maximum de discrétion.",
      longDescription:
        "L’Édition Lite conserve les modules les plus utiles pour la lecture de jeu : ESP, radar et triggerbot. L’aimbot est volontairement absent pour offrir un profil plus discret et un prix plus accessible.",
      longDescription2:
        "Le produit est actuellement en cours de mise à jour après le dernier patch de Counter-Strike 2. Les licences existantes sont prolongées automatiquement.",
      badge: null,
      badgeTone: null,
      status: "updating",
      rating: 4.7,
      reviewCount: 186,
      sales: 8210,
      prices: { day: 6.99, week: 17.99, month: 34.99, life: 59.99 },
      oldPrice: null,
      features: [
        "ESP joueurs, santé et distance",
        "Radar 2D avec alertes de proximité",
        "Triggerbot réglable",
        "Loader privé et chiffré",
        "Mises à jour automatiques",
        "Support prioritaire",
      ],
      featureGroups: featureGroups({
        aim: "Pas d’aimbot",
        aimDesc: "L’Édition Lite se concentre sur la lecture de jeu. Aucun aimbot n’est inclus.",
        triggerDesc: "Triggerbot avec délai, portée et filtres de cible.",
      }),
      requirements: baseRequirements,
      config: baseConfig,
      accent: "#60a5fa",
    },
    {
      slug: "valorant-vanguard",
      game: "valorant",
      name: "Mizak Valorant",
      edition: "Vanguard Safe",
      tagline: "Un build dédié à Vanguard, pensé pour le classé.",
      description:
        "ESP, radar et aimbot finement réglables, avec un bypass Vanguard mis à jour en continu. Une approche discrète pour le jeu en équipe.",
      longDescription:
        "Vanguard est l’un des anti-cheats les plus agressifs du marché. Notre build Valorant est développé spécifiquement pour lui, avec un bypass kernel-level et des routines de chargement uniques. L’ESP est épuré, l’aimbot se règle au degré près.",
      longDescription2:
        "Nous recommandons un compte secondaire et des réglages conservateurs. Le produit est livré avec un manuel de configuration détaillé et un accès au salon Discord dédié.",
      badge: "Nouveau",
      badgeTone: "blue",
      status: "undetected",
      rating: 4.8,
      reviewCount: 211,
      sales: 9360,
      prices: { day: 14.99, week: 34.99, month: 69.99, life: 119.99 },
      oldPrice: null,
      features: baseFeatureList,
      featureGroups: featureGroups({
        aimDesc: "Aimbot avec FOV circulaire, smoothing, priorité tête/corps et vis-check.",
        espDesc: "ESP joueurs, agents, santé, distance et statut de spike.",
        radarDesc: "Radar minimaliste, parfait pour le jeu en équipe.",
        recoilDesc: "Contrôle du recul adapté aux armes principales de Valorant.",
      }),
      requirements: baseRequirements,
      config: [
        ["Mode d’affichage", "Plein écran ou fenêtré sans bordure"],
        ["Résolution", "1920 × 1080 recommandé"],
        ["Anti-cheat", "Vanguard — bypass dédié"],
        ["Compte", "Compte secondaire recommandé"],
      ],
      accent: "#ff4655",
    },
    {
      slug: "fortnite-ch7",
      game: "fortnite",
      name: "Mizak Fortnite",
      edition: "Chapter 7",
      tagline: "ESP, aimbot et radar pour le chapitre en cours.",
      description:
        "Un build Fortnite maintenu à jour pour le chapitre 7 : ESP complet, aimbot réglable et radar, avec un loader simple à utiliser.",
      longDescription:
        "Fortnite évolue vite. Notre build est mis à jour à chaque saison et à chaque patch majeur. L’ESP affiche les joueurs, le loot et les véhicules ; l’aimbot dispose d’un mode « humanisé » pour un rendu naturel.",
      longDescription2:
        "Le loader inclut un installateur automatique et un manuel illustré. Le support répond en moins de 15 minutes en moyenne, 24/7.",
      badge: "Populaire",
      badgeTone: "yellow",
      status: "undetected",
      rating: 4.7,
      reviewCount: 189,
      sales: 11020,
      prices: { day: 9.99, week: 22.99, month: 44.99, life: 79.99 },
      oldPrice: 54.99,
      features: baseFeatureList,
      featureGroups: featureGroups({
        aimDesc: "Aimbot avec FOV, smoothing et priorité tête. Mode humanisé inclus.",
        espDesc: "Joueurs, loot, véhicules, coffres et distance à travers les murs.",
        radarDesc: "Radar de zone avec indication des ennemis proches.",
        triggerDesc: "Triggerbot avec portée et délai réglables.",
      }),
      requirements: baseRequirements,
      config: baseConfig,
      accent: "#4f9dff",
    },
    {
      slug: "warzone-ricochet",
      game: "warzone",
      name: "Mizak Warzone",
      edition: "Ricochet",
      tagline: "La lecture de jeu ultime pour Warzone.",
      description:
        "ESP, radar, aimbot et contrôle du recul, avec un bypass Ricochet dédié. Conçu pour les parties en escouade et le grind des camos.",
      longDescription:
        "Warzone demande une lecture rapide des rotations et des positions ennemies. Notre build Ricochet affiche les joueurs, le loot et les loadouts à travers les murs, avec un radar lisible et un aimbot réglable.",
      longDescription2:
        "Le produit est mis à jour à chaque saison. Les correctifs sont généralement déployés sous 24 h et annoncés sur notre Discord.",
      badge: "Populaire",
      badgeTone: "yellow",
      status: "undetected",
      rating: 4.8,
      reviewCount: 267,
      sales: 10540,
      prices: { day: 11.99, week: 27.99, month: 54.99, life: 94.99 },
      oldPrice: null,
      features: baseFeatureList,
      featureGroups: featureGroups({
        aimDesc: "Aimbot avec FOV, smoothing et priorité tête pour les duels à moyenne portée.",
        espDesc: "Joueurs, loadout, loot, véhicules et distance. Filtres par visibilité.",
        radarDesc: "Radar de zone avec portée réglable et alerte de proximité.",
        recoilDesc: "Contrôle du recul pour les fusils d’assaut et les SMG.",
      }),
      requirements: baseRequirements,
      config: baseConfig,
      accent: "#7dd3fc",
    },
    {
      slug: "warzone-lite",
      game: "warzone",
      name: "Mizak Warzone",
      edition: "Lite",
      tagline: "ESP et radar, sans aimbot.",
      description:
        "Une version allégée pour ceux qui veulent uniquement la lecture de jeu : ESP, radar et alertes de proximité, sans aimbot.",
      longDescription:
        "L’Édition Lite se concentre sur l’information : positions, distances, loot et rotations. Aucun aimbot n’est inclus, ce qui en fait un choix plus discret pour les joueurs expérimentés.",
      longDescription2:
        "Le loader reste le même que celui de l’Édition Ricochet, avec un accès aux mises à jour automatiques.",
      badge: null,
      badgeTone: null,
      status: "undetected",
      rating: 4.5,
      reviewCount: 98,
      sales: 4300,
      prices: { day: 7.99, week: 19.99, month: 39.99, life: 69.99 },
      oldPrice: null,
      features: [
        "ESP joueurs, loot et véhicules",
        "Radar 2D avec alertes",
        "Filtres de distance et de visibilité",
        "Loader privé et chiffré",
        "Mises à jour automatiques",
        "Support 24/7",
      ],
      featureGroups: featureGroups({
        aim: "Pas d’aimbot",
        aimDesc: "L’Édition Lite est dédiée à la lecture de jeu, sans assistance de visée.",
      }),
      requirements: baseRequirements,
      config: baseConfig,
      accent: "#93c5fd",
    },
    {
      slug: "rust-legacy",
      game: "rust",
      name: "Mizak Rust",
      edition: "Legacy",
      tagline: "Loot ESP, raid assist et PvP sans limites.",
      description:
        "ESP loot, conteneurs, joueurs et véhicules, avec un aimbot et un contrôle du recul adaptés à Rust. Un build pensé pour les wipes compétitifs.",
      longDescription:
        "Rust est un jeu de survie où l’information vaut de l’or. Notre build Legacy affiche le loot, les conteneurs, les joueurs et les véhicules à travers les murs, avec un aimbot réglable et un contrôle du recul pour les armes à feu.",
      longDescription2:
        "Le produit est mis à jour à chaque patch de Rust. Les wipes forcés sont annoncés sur notre Discord avec les instructions de mise à jour.",
      badge: "Demande explosive",
      badgeTone: "red",
      status: "undetected",
      rating: 4.6,
      reviewCount: 143,
      sales: 6780,
      prices: { day: 12.99, week: 29.99, month: 59.99, life: 99.99 },
      oldPrice: null,
      features: baseFeatureList,
      featureGroups: featureGroups({
        aimDesc: "Aimbot avec FOV, smoothing et sélection d’os, adapté aux armes de Rust.",
        espDesc: "Loot, conteneurs, joueurs, véhicules et structures à travers les murs.",
        radarDesc: "Radar de zone avec portée réglable et filtres de loot.",
        recoilDesc: "Contrôle du recul pour les armes automatiques et les armes à lunette.",
      }),
      requirements: baseRequirements,
      config: baseConfig,
      accent: "#f97316",
    },
    {
      slug: "gta-online",
      game: "gta",
      name: "Mizak GTA V",
      edition: "Online",
      tagline: "Le menu complet pour Los Santos.",
      description:
        "Un menu riche pour GTA Online : ESP, télépagination, véhicules, protection et bien plus. Une expérience solo avant tout.",
      longDescription:
        "Le menu Online regroupe les fonctions essentielles pour explorer Los Santos : ESP joueurs et véhicules, télépagination, apparition de véhicules, récupération de santé et protections basiques.",
      longDescription2:
        "Nous recommandons de jouer en session privée ou entre amis. Le produit est mis à jour après chaque patch majeur de GTA Online.",
      badge: null,
      badgeTone: null,
      status: "undetected",
      rating: 4.7,
      reviewCount: 176,
      sales: 7840,
      prices: { day: 9.99, week: 19.99, month: 39.99, life: 69.99 },
      oldPrice: null,
      features: baseFeatureList,
      featureGroups: featureGroups({
        aim: "Aimbot PvE / PvP",
        aimDesc: "Aimbot optionnel pour les sessions entre amis, avec FOV et smoothing.",
        esp: "ESP joueurs & véhicules",
        espDesc: "Affiche les joueurs, véhicules et points d’intérêt à travers les murs.",
        radar: "Radar & télépagination",
        radarDesc: "Radar de zone et télépagination vers les points d’intérêt de la carte.",
        trigger: "Protections",
        triggerDesc: "Protections basiques contre les explosions et les attaques de joueurs.",
      }),
      requirements: baseRequirements,
      config: baseConfig,
      accent: "#f472b6",
    },
    {
      slug: "apex-eac",
      game: "apex",
      name: "Mizak Apex",
      edition: "EAC",
      tagline: "Un aimbot fluide pour les Legends.",
      description:
        "ESP, radar et aimbot avec un bypass Easy Anti-Cheat dédié. Réglages pensés pour le mouvement rapide d’Apex Legends.",
      longDescription:
        "Apex récompense le mouvement et la précision. Notre build EAC propose un aimbot fluide avec FOV et smoothing, un ESP complet et un radar lisible, le tout dans un loader privé.",
      longDescription2:
        "Le produit est mis à jour à chaque saison et à chaque patch d’EAC. Un manuel de configuration est inclus.",
      badge: null,
      badgeTone: null,
      status: "undetected",
      rating: 4.6,
      reviewCount: 98,
      sales: 5120,
      prices: { day: 10.99, week: 24.99, month: 49.99, life: 84.99 },
      oldPrice: null,
      features: baseFeatureList,
      featureGroups: featureGroups({
        aimDesc: "Aimbot fluide avec FOV, smoothing et priorité tête, adapté aux mouvements rapides.",
        espDesc: "Joueurs, santé, boucliers, distance et loot à travers les murs.",
        radarDesc: "Radar de zone avec portée réglable.",
      }),
      requirements: baseRequirements,
      config: baseConfig,
      accent: "#f43f5e",
    },
    {
      slug: "tarkov-eft",
      game: "tarkov",
      name: "Mizak Tarkov",
      edition: "EFT",
      tagline: "Loot ESP, extraction et raids rentables.",
      description:
        "ESP loot, conteneurs, joueurs et extracts pour Escape from Tarkov. Un build pensé pour les raids et le grind.",
      longDescription:
        "Tarkov est un jeu d’extraction où chaque information compte. Notre build EFT affiche le loot, les conteneurs, les joueurs et les points d’extraction, avec un aimbot réglable et un radar.",
      longDescription2:
        "Le produit est mis à jour après chaque patch majeur. Les fonctions de loot et d’extraction sont configurables par carte.",
      badge: "Demande explosive",
      badgeTone: "red",
      status: "undetected",
      rating: 4.9,
      reviewCount: 132,
      sales: 5980,
      prices: { day: 14.99, week: 32.99, month: 64.99, life: 109.99 },
      oldPrice: null,
      features: baseFeatureList,
      featureGroups: featureGroups({
        aimDesc: "Aimbot avec FOV, smoothing et sélection d’os, adapté aux distances de Tarkov.",
        espDesc: "Joueurs, loot, conteneurs, extraits et distances à travers les murs.",
        radarDesc: "Radar de raid avec portée réglable et filtres de loot.",
      }),
      requirements: baseRequirements,
      config: baseConfig,
      accent: "#b4b48c",
    },
    {
      slug: "r6-battleye",
      game: "r6",
      name: "Mizak R6",
      edition: "BattlEye",
      tagline: "ESP et aimbot pour la défense et l’attaque.",
      description:
        "Un build Rainbow Six Siege avec ESP, radar et aimbot, conçu pour les rounds rapides et les duels de précision.",
      longDescription:
        "Notre build R6 affiche les opérateurs, les gadgets et les renforts à travers les murs, avec un aimbot réglable et un radar. Le bypass BattlEye est dédié à Rainbow Six Siege.",
      longDescription2:
        "Le produit est actuellement en maintenance après une mise à jour de BattlEye. Les licences existantes sont prolongées.",
      badge: null,
      badgeTone: null,
      status: "maintenance",
      rating: 4.5,
      reviewCount: 87,
      sales: 3970,
      prices: { day: 10.99, week: 25.99, month: 49.99, life: 84.99 },
      oldPrice: null,
      features: baseFeatureList,
      featureGroups: featureGroups({
        aimDesc: "Aimbot avec FOV et smoothing, adapté aux duels à courte et moyenne portée.",
        espDesc: "Opérateurs, gadgets, renforts et distance à travers les murs.",
        radarDesc: "Radar de zone avec portée réglable.",
      }),
      requirements: baseRequirements,
      config: baseConfig,
      accent: "#38bdf8",
    },
    {
      slug: "finals-embark",
      game: "finals",
      name: "Mizak The Finals",
      edition: "Embark",
      tagline: "ESP et aimbot pour le chaos des arènes.",
      description:
        "Un build pour The Finals avec ESP, radar et aimbot, pensé pour les parties rapides et les objectifs.",
      longDescription:
        "The Finals mise sur la destruction et le mouvement. Notre build Embark propose un ESP lisible, un radar et un aimbot réglable, avec un loader simple.",
      longDescription2:
        "Le produit est nouveau sur la plateforme. Les retours de la communauté sont intégrés à chaque mise à jour.",
      badge: "Nouveau",
      badgeTone: "blue",
      status: "undetected",
      rating: 4.6,
      reviewCount: 64,
      sales: 2810,
      prices: { day: 9.99, week: 22.99, month: 44.99, life: 79.99 },
      oldPrice: null,
      features: baseFeatureList,
      featureGroups: featureGroups({
        aimDesc: "Aimbot avec FOV et smoothing, adapté aux combats rapprochés.",
        espDesc: "Joueurs, classes, santé et objectifs à travers les murs.",
        radarDesc: "Radar de zone avec portée réglable.",
      }),
      requirements: baseRequirements,
      config: baseConfig,
      accent: "#ec4899",
    },
    {
      slug: "pubg-battlegrounds",
      game: "pubg",
      name: "Mizak PUBG",
      edition: "Battlegrounds",
      tagline: "ESP et radar pour survivre plus longtemps.",
      description:
        "ESP joueurs, loot et véhicules, radar et aimbot pour PUBG: Battlegrounds. Un build stable et discret.",
      longDescription:
        "Notre build PUBG affiche les joueurs, le loot et les véhicules, avec un radar et un aimbot réglable. Le loader est privé et les mises à jour sont automatiques.",
      longDescription2:
        "Le produit est mis à jour à chaque patch majeur. Le support est disponible 24/7.",
      badge: null,
      badgeTone: null,
      status: "undetected",
      rating: 4.4,
      reviewCount: 76,
      sales: 3120,
      prices: { day: 8.99, week: 19.99, month: 39.99, life: 69.99 },
      oldPrice: null,
      features: baseFeatureList,
      featureGroups: featureGroups({
        aimDesc: "Aimbot avec FOV et smoothing, adapté aux distances moyennes.",
        espDesc: "Joueurs, loot, véhicules et distance à travers les murs.",
        radarDesc: "Radar de zone avec portée réglable.",
      }),
      requirements: baseRequirements,
      config: baseConfig,
      accent: "#f59e0b",
    },
    {
      slug: "dbd-unlock",
      game: "dbd",
      name: "Mizak DBD",
      edition: "Unlock All",
      tagline: "Débloquez tout, sans grind.",
      description:
        "Unlock all, ESP et informations utiles pour Dead by Daylight. Un build simple pour profiter du contenu.",
      longDescription:
        "Le build Unlock All débloque les personnages, les perks et les cosmétiques côté client, avec un ESP pour les survivants et les générateurs. Une option confortable pour découvrir le jeu autrement.",
      longDescription2:
        "Le produit est en cours de mise à jour après le dernier patch. Les licences existantes sont prolongées.",
      badge: "Nouveau",
      badgeTone: "blue",
      status: "updating",
      rating: 4.3,
      reviewCount: 52,
      sales: 1840,
      prices: { day: 7.99, week: 17.99, month: 34.99, life: 59.99 },
      oldPrice: null,
      features: baseFeatureList,
      featureGroups: featureGroups({
        aim: "Unlock All",
        aimDesc: "Débloque les personnages, perks et cosmétiques côté client.",
        esp: "ESP survivants & générateurs",
        espDesc: "Affiche les survivants, les générateurs et les totems à travers les murs.",
        radar: "Informations de partie",
        radarDesc: "Affiche les informations utiles de la partie en temps réel.",
        trigger: "Pas de triggerbot",
        triggerDesc: "Le build est orienté confort et déblocage, sans assistance de tir.",
      }),
      requirements: baseRequirements,
      config: baseConfig,
      accent: "#dc2626",
    },
  ];

  /* Synchronisation avec l'API (statuts, prix, badges, visibilité). */
  function mergeLiveProduct(product, live) {
    if (!product || !live || typeof live !== "object") return;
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
  }

  function applyLiveProducts(list) {
    if (!Array.isArray(list)) return;
    const bySlug = {};
    list.forEach(function (item) {
      if (item && item.slug) bySlug[item.slug] = item;
    });
    products.forEach(function (product) {
      if (bySlug[product.slug]) mergeLiveProduct(product, bySlug[product.slug]);
    });
    games.forEach(function (game) {
      game.products = products.filter(function (product) {
        return product.game === game.slug && product.visible !== false;
      }).length;
    });
  }

  /* Dernier instantané reçu de l'API, appliqué immédiatement au chargement. */
  try {
    const rawLive = typeof sessionStorage !== "undefined" ? sessionStorage.getItem("mizak_live_products_v1") : null;
    if (rawLive) applyLiveProducts(JSON.parse(rawLive));
  } catch (error) {
    /* cache indisponible */
  }

  games.forEach(function (game) {
    game.products = products.filter(function (product) {
      return product.game === game.slug && product.visible !== false;
    }).length;
  });

  const reviews = [
    {
      game: "robrun",
      author: "Enzo P.",
      rating: 5,
      title: "Le meilleur rapport qualité-prix",
      text: "Franchement imbattable à 10 € à vie. L’ESP est propre, le loader se lance en deux clics et j’ai eu zéro crash en trois semaines. Le support répond vite sur Discord.",
      date: "29 novembre 2026",
      verified: true,
      helpful: 58,
    },
    {
      game: "robrun",
      author: "Malik B.",
      rating: 5,
      title: "Simple et efficace",
      text: "Je cherchais juste un ESP pour jouer tranquillement avec des amis. Tout est déjà réglé, l’overlay est lisible et on peut tout désactiver à chaud. La licence à vie vaut clairement le coup.",
      date: "28 novembre 2026",
      verified: true,
      helpful: 44,
    },
    {
      game: "cs2",
      author: "Lucas M.",
      rating: 5,
      title: "Super easy, one of the best.",
      text: "C’est l’un des produits les moins chers de la boutique, et pourtant l’un des meilleurs. Installation simple, tout fonctionne dès le premier lancement. Le support m’a répondu en moins de dix minutes.",
      date: "29 novembre 2026",
      verified: true,
      helpful: 42,
    },
    {
      game: "cs2",
      author: "Théo R.",
      rating: 4,
      title: "Toujours aussi solide",
      text: "Pas le meilleur pour le PvP à très haut niveau, mais pour grind les ranked c’est parfait. Aucun ban après trois semaines et les réglages sont faciles à comprendre.",
      date: "27 novembre 2026",
      verified: true,
      helpful: 31,
    },
    {
      game: "valorant",
      author: "Inès B.",
      rating: 5,
      title: "Enfin un build stable",
      text: "Je joue en diamant et personne n’a rien remarqué. L’ESP est propre, l’aimbot est réglable au pixel près. Franchement top, je recommande.",
      date: "26 novembre 2026",
      verified: true,
      helpful: 28,
    },
    {
      game: "fortnite",
      author: "Maxime D.",
      rating: 5,
      title: "Livraison instantanée",
      text: "Clé reçue dans la seconde. Le loader est simple, les réglages sont bien expliqués. Je recommande pour débuter, même sans être un expert.",
      date: "24 novembre 2026",
      verified: true,
      helpful: 19,
    },
    {
      game: "warzone",
      author: "Sofiane K.",
      rating: 4,
      title: "Très bon rapport qualité-prix",
      text: "Le radar et l’ESP sont excellents. Petit bémol sur le temps de mise à jour après le patch de la saison, mais l’équipe avait prévenu sur Discord.",
      date: "22 novembre 2026",
      verified: true,
      helpful: 24,
    },
    {
      game: "rust",
      author: "Antoine P.",
      rating: 5,
      title: "Le meilleur pour Rust",
      text: "Je l’utilise depuis deux mois. Le loot ESP change complètement les raids. Mises à jour rapides, jamais pris un ban. Le support est au top.",
      date: "20 novembre 2026",
      verified: true,
      helpful: 17,
    },
    {
      game: "gta",
      author: "Camille L.",
      rating: 4,
      title: "Parfait pour l’online",
      text: "Fonctionne très bien, même avec les dernières mises à jour. Le menu est un peu dense au début mais on s’y habitue vite.",
      date: "18 novembre 2026",
      verified: true,
      helpful: 12,
    },
    {
      game: "apex",
      author: "Yanis T.",
      rating: 4,
      title: "Bon produit",
      text: "L’aimbot est très naturel avec les bons réglages. Le support est réactif. Je retire une étoile pour le prix, un peu élevé à mon goût.",
      date: "16 novembre 2026",
      verified: true,
      helpful: 9,
    },
    {
      game: "tarkov",
      author: "Romain V.",
      rating: 5,
      title: "Un game changer",
      text: "L’ESP loot et extract est incroyable. Je fais des raids beaucoup plus rentables. Installation en 10 minutes, tout est expliqué.",
      date: "14 novembre 2026",
      verified: true,
      helpful: 21,
    },
    {
      game: "r6",
      author: "Nadia S.",
      rating: 3,
      title: "Correct mais perfectible",
      text: "Le cheat fonctionne, mais j’ai eu quelques crashs au début. Le support a aidé à corriger ça. À suivre sur la durée.",
      date: "12 novembre 2026",
      verified: true,
      helpful: 7,
    },
    {
      game: "cs2",
      author: "Julien F.",
      rating: 5,
      title: "Rien à dire",
      text: "Trois mois d’utilisation, zéro souci. Les mises à jour sont annoncées sur Discord avant chaque patch. C’est du sérieux.",
      date: "10 novembre 2026",
      verified: true,
      helpful: 33,
    },
    {
      game: "fortnite",
      author: "Emma G.",
      rating: 5,
      title: "Support au top",
      text: "J’avais un souci de loader, le support m’a accompagnée pas à pas. Tout fonctionne maintenant. Merci !",
      date: "8 novembre 2026",
      verified: true,
      helpful: 15,
    },
    {
      game: "warzone",
      author: "Karim A.",
      rating: 4,
      title: "Efficace",
      text: "Bon cheat, bonne équipe. Le prix mensuel reste raisonnable pour la qualité et les mises à jour régulières.",
      date: "5 novembre 2026",
      verified: true,
      helpful: 8,
    },
    {
      game: "valorant",
      author: "Léa C.",
      rating: 5,
      title: "Je recommande",
      text: "Setup facile, interface claire, et surtout aucun problème depuis un mois. Le top du top pour Valorant.",
      date: "2 novembre 2026",
      verified: true,
      helpful: 11,
    },
  ];

  const posts = [
    {
      slug: "cs2-config-2026",
      title: "CS2 : notre configuration 2026 pour un jeu indétectable",
      category: "Guides",
      date: "12 novembre 2026",
      read: "8 min",
      author: "L’équipe Mizak Palace",
      excerpt:
        "FOV, smoothing, sélection d’os : les réglages exacts utilisés par notre équipe pour rester discret en ranked.",
      art: "cs2-config-2026",
      featured: true,
      content: `
        <p>La saison 2026 de Counter-Strike 2 a changé la donne : les serveurs sont plus rapides, les spectateurs plus attentifs et les outils de détection plus agressifs. Un bon cheat ne suffit plus, il faut aussi une configuration crédible. Voici les réglages que notre équipe utilise au quotidien.</p>
        <h2 id="fov">1. Le FOV, votre premier réglage</h2>
        <p>Le FOV détermine la zone dans laquelle l’aimbot peut accrocher une cible. En compétitif, un FOV large est le meilleur moyen de se faire repérer. Nous recommandons un FOV de <strong>2 à 4 degrés</strong> pour les duels rapprochés, et jusqu’à 8 degrés pour les phases de spray à moyenne portée.</p>
        <p>Un FOV trop petit rend l’assistance inutile ; un FOV trop grand donne l’impression que votre réticule « saute » sur les ennemis. La bonne valeur est celle que vous ne remarquez pas vous-même.</p>
        <h2 id="smoothing">2. Smoothing : la clé du naturel</h2>
        <p>Le smoothing étale le déplacement de la souris sur plusieurs frames. Plus il est élevé, plus le mouvement paraît humain. Sur CS2, commencez autour de <strong>18 à 25</strong>, puis ajustez selon votre sensibilité. Les joueurs qui utilisent un aimbot « instantané » se font spectater en quelques rounds.</p>
        <blockquote>Un bon réglage ne se voit pas dans un killcam. Il se voit dans la régularité de vos performances.</blockquote>
        <h2 id="bones">3. Sélection d’os et vis-check</h2>
        <p>Privilégiez la tête en priorité, puis le torse en fallback. Activez le <strong>vis-check</strong> pour éviter de verrouiller un ennemi à travers un mur : c’est la principale source de clips compromettants. Sur les armes à faible cadence, un délai de 40 à 80 ms avant le tir rend le tout beaucoup plus crédible.</p>
        <h2 id="esp">4. ESP : moins, c’est mieux</h2>
        <p>Un ESP complet est tentant, mais chaque information affichée est une distraction. Gardez les boîtes, la santé et la distance. Désactivez les squelettes, les noms et les armes si vous jouez en solo. Un écran propre améliore vos performances autant qu’il réduit les soupçons.</p>
        <div class="callout"><svg class="ico"><use href="#i-info"></use></svg><div><strong>À retenir</strong>Un FOV de 2 à 4°, un smoothing de 18 à 25, le vis-check activé et un ESP minimaliste constituent une base solide pour le matchmaking.</div></div>
        <h2 id="profils">5. Créez des profils par arme</h2>
        <p>Le recul et la portée effective changent selon l’arme. Créez un profil pour l’AK-47, un pour le M4 et un pour l’AWP. Le loader Mizak permet de charger un profil automatiquement selon l’arme équipée, ce qui évite les ajustements manuels en pleine partie.</p>
        <p>Enfin, testez toujours vos réglages en deathmatch avant de les emmener en ranked. Une configuration se règle en plusieurs sessions, pas en une seule.</p>
      `,
    },
    {
      slug: "anti-cheat-2026",
      title: "Vanguard, Ricochet, BattlEye : comprendre les anti-cheats en 2026",
      category: "Sécurité",
      date: "8 novembre 2026",
      read: "10 min",
      author: "L’équipe Mizak Palace",
      excerpt:
        "Comment fonctionnent les anti-cheats modernes, et pourquoi un bypass dédié change tout. Le point sans jargon.",
      art: "anti-cheat-2026",
      featured: false,
      content: `
        <p>Les anti-cheats ne sont plus de simples scans de mémoire. En 2026, ils combinent surveillance kernel, heuristiques comportementales et télémétrie côté serveur. Comprendre leur fonctionnement aide à choisir un produit adapté et à éviter les erreurs qui coûtent un compte.</p>
        <h2 id="kernel">1. Le niveau kernel n’est plus un avantage</h2>
        <p>Vanguard, BattlEye, Easy Anti-Cheat et Ricochet opèrent tous au niveau du noyau. Cela leur permet de voir les pilotes chargés, les handles ouverts et certaines manipulations mémoire. Un cheat « user-mode » classique est donc immédiatement visible.</p>
        <p>Les builds privés modernes utilisent leurs propres pilotes signés et des techniques de chargement uniques. C’est exactement ce que nous faisons chez Mizak Palace : un bypass dédié à chaque anti-cheat, pas un pilote recyclé d’un autre jeu.</p>
        <h2 id="heuristique">2. Les heuristiques comportementales</h2>
        <p>Un anti-cheat peut détecter un comportement sans détecter le logiciel : précision anormale, réaction à des cibles non visibles, mouvements de souris impossibles. C’est pourquoi les réglages comptent autant que le build.</p>
        <ul>
          <li>Évitez les FOV larges et les snapshots instantanés.</li>
          <li>Activez le vis-check et le délai de tir.</li>
          <li>Variez vos performances : ne gagnez pas chaque duel.</li>
        </ul>
        <h2 id="banwaves">3. Les ban waves et la télémétrie</h2>
        <p>Les éditeurs collectent des données pendant des semaines avant de bannir. Un compte peut sembler sûr puis tomber lors d’une vague. C’est pourquoi nous recommandons un compte secondaire pour tester un nouveau build, et pourquoi nous affichons un statut en temps réel pour chaque produit.</p>
        <div class="callout"><svg class="ico"><use href="#i-shield"></use></svg><div><strong>Le réflexe Mizak Palace</strong>Consultez la page Statut avant chaque session. Un produit en « Mise à jour » ne doit pas être lancé, même s’il fonctionnait la veille.</div></div>
        <h2 id="bypass">4. Pourquoi un bypass dédié est essentiel</h2>
        <p>Un bypass générique partagé par des centaines d’utilisateurs est une cible facile : dès qu’il est fingerprinté, tous les comptes qui l’utilisent sont exposés. Un build privé, chiffré et mis à jour par une équipe restreinte réduit considérablement cette surface.</p>
        <p>Chez Mizak, chaque jeu dispose de son propre loader et de son propre bypass. Quand un anti-cheat change, seul le produit concerné passe en maintenance — le reste de la plateforme continue de fonctionner.</p>
        <h2 id="conclusion">5. La sécurité est un processus</h2>
        <p>Aucun logiciel ne peut promettre un risque zéro. Ce que nous pouvons promettre, c’est de la transparence : des statuts publics, des notes de mise à jour, un support joignable et des remboursements quand un produit ne fonctionne pas. C’est cette rigueur qui fait la différence sur le long terme.</p>
      `,
    },
    {
      slug: "mise-a-jour-cs2",
      title: "Mise à jour CS2 1.42 : ce qui change pour nos builds",
      category: "Mises à jour",
      date: "5 novembre 2026",
      read: "4 min",
      author: "L’équipe Mizak Palace",
      excerpt:
        "Le patch 1.42 de Counter-Strike 2 est arrivé. Voici l’état de nos produits et les changements à prévoir.",
      art: "mise-a-jour-cs2",
      featured: false,
      content: `
        <p>Valve a déployé le patch 1.42 de Counter-Strike 2 cette nuit. Comme à chaque mise à jour majeure, nos équipes ont suspendu les lancements le temps de vérifier la compatibilité des builds.</p>
        <h2 id="statut">1. État des produits</h2>
        <p>L’Édition Pro est déjà repassée en <strong>Indétecté</strong> après validation. L’Édition Lite reste en <strong>Mise à jour</strong> : le patch a modifié les offsets utilisés par le module ESP, et un correctif est en cours de test.</p>
        <ul>
          <li>Mizak CS2 — Édition Pro : disponible.</li>
          <li>Mizak CS2 — Édition Lite : mise à jour en cours, licences prolongées.</li>
          <li>Loader : version 4.2.1 disponible.</li>
        </ul>
        <h2 id="changements">2. Ce qui change</h2>
        <p>Le patch corrige plusieurs bugs de hitbox et ajuste le comportement du matchmaking. Côté anti-cheat, aucune modification majeure n’a été détectée, mais nous continuons de surveiller les serveurs pendant 48 heures.</p>
        <h2 id="recommandations">3. Nos recommandations</h2>
        <p>Mettez à jour votre loader avant votre prochaine session. Si vous utilisez un profil personnalisé, vérifiez que vos réglages de FOV et de smoothing sont toujours adaptés. En cas de doute, le support est disponible 24/7 sur Discord.</p>
        <div class="callout"><svg class="ico"><use href="#i-refresh"></use></svg><div><strong>Mise à jour automatique</strong>Le loader télécharge la dernière version au démarrage. Aucune manipulation supplémentaire n’est nécessaire.</div></div>
        <p>Merci pour votre patience. Nous publierons un nouveau message dès que l’Édition Lite sera de retour.</p>
      `,
    },
    {
      slug: "closet-cheating",
      title: "Les 7 règles d’or du closet cheating",
      category: "Guides",
      date: "1 novembre 2026",
      read: "6 min",
      author: "L’équipe Mizak Palace",
      excerpt:
        "Rester discret ne s’improvise pas. Les sept principes que nous recommandons à tous les nouveaux utilisateurs.",
      art: "closet-cheating",
      featured: false,
      content: `
        <p>Le « closet cheating » consiste à utiliser une assistance sans que cela se voie. Ce n’est pas seulement une question de réglages : c’est une discipline de jeu. Voici les sept règles que nous rappelons à chaque nouvel utilisateur.</p>
        <h2 id="regle-1">1. Ne gagnez pas chaque duel</h2>
        <p>Un joueur qui gagne 100 % de ses duels est suspect, même avec un cheat parfait. Laissez passer des duels, ratez des tirs faciles, acceptez de perdre des rounds. La crédibilité se construit sur la variance.</p>
        <h2 id="regle-2">2. Utilisez un compte secondaire</h2>
        <p>Ne liez jamais votre compte principal à un nouveau build. Testez pendant plusieurs jours sur un compte secondaire avant de décider. C’est la règle la plus importante de cette liste.</p>
        <h2 id="regle-3">3. Un ESP minimaliste</h2>
        <p>Les boîtes et la distance suffisent. Désactivez les squelettes, les noms, les armes et les lignes de visée. Moins d’informations à l’écran, moins de comportements étranges.</p>
        <h2 id="regle-4">4. Un FOV discret</h2>
        <p>Un FOV de 2 à 5 degrés est largement suffisant pour compenser un manque de précision. Au-delà, vous vous exposez aux spectateurs et aux replays.</p>
        <h2 id="regle-5">5. Pas de rage, jamais</h2>
        <p>Le rage cheating est amusant cinq minutes et coûte un compte. Gardez les réglages les plus agressifs pour les serveurs privés ou les sessions entre amis.</p>
        <h2 id="regle-6">6. Surveillez le statut</h2>
        <p>Un produit en « Mise à jour » ne doit pas être lancé. Consultez la page Statut et notre Discord avant chaque session. Une détection évitable est une faute d’utilisateur, pas de produit.</p>
        <h2 id="regle-7">7. Restez cohérent</h2>
        <p>Votre progression doit rester plausible. Si vous passez de Silver à Global en une semaine, vous attirerez l’attention. Jouez comme vous joueriez sans assistance, avec les mêmes habitudes et les mêmes erreurs.</p>
        <div class="callout"><svg class="ico"><use href="#i-alert"></use></svg><div><strong>Rappel</strong>Aucun cheat n’est indétectable à 100 %. Utilisez toujours un compte secondaire et acceptez le risque.</div></div>
      `,
    },
    {
      slug: "warzone-saison-4",
      title: "Warzone saison 4 : les meilleurs réglages ESP",
      category: "Guides",
      date: "28 octobre 2026",
      read: "7 min",
      author: "L’équipe Mizak Palace",
      excerpt:
        "Nouvelles cartes, nouveaux modes : comment adapter votre ESP et votre radar pour la saison 4 de Warzone.",
      art: "warzone-saison-4",
      featured: false,
      content: `
        <p>La saison 4 de Warzone a introduit une nouvelle zone de contrat et modifié la visibilité sur plusieurs cartes. Voici comment adapter vos réglages pour garder un avantage sans surcharger votre écran.</p>
        <h2 id="carte">1. Connaître la carte avant de configurer</h2>
        <p>Chaque zone a ses distances de duel typiques. En zone urbaine, un ESP à courte portée suffit ; en terrain ouvert, la distance et le radar deviennent prioritaires. Notre build permet de sauvegarder un profil par carte.</p>
        <h2 id="esp">2. ESP : les informations essentielles</h2>
        <ul>
          <li>Boîtes et distance pour anticiper les rotations.</li>
          <li>Santé et boucliers pour choisir vos engagements.</li>
          <li>Loadout et loot pour repérer les ressources.</li>
          <li>Désactivez les squelettes : trop visibles en killcam.</li>
        </ul>
        <h2 id="radar">3. Le radar, votre meilleur allié</h2>
        <p>En escouade, le radar est souvent plus utile que l’ESP. Réglez une portée de 80 à 120 mètres et activez les alertes de proximité. Vous garderez une vision globale sans regarder constamment à travers les murs.</p>
        <h2 id="aim">4. Aimbot : privilégiez le naturel</h2>
        <p>Warzone récompense le tracking. Un smoothing élevé et un FOV modéré donnent de meilleurs résultats qu’un aimbot instantané, surtout à moyenne portée. Activez le contrôle du recul pour les fusils d’assaut.</p>
        <div class="callout"><svg class="ico"><use href="#i-crosshair"></use></svg><div><strong>Réglage recommandé</strong>FOV 4°, smoothing 22, priorité tête, vis-check activé, radar 100 m. Testez en partie privée avant de lancer une ranked.</div></div>
        <h2 id="maj">5. Après chaque patch</h2>
        <p>Les mises à jour de Warzone peuvent modifier les offsets et les points de spawn. Vérifiez le statut du produit et mettez à jour votre loader avant de jouer. En cas de doute, le support est là.</p>
      `,
    },
    {
      slug: "installation-5-minutes",
      title: "Installer votre première clé en 5 minutes",
      category: "Tutoriels",
      date: "22 octobre 2026",
      read: "5 min",
      author: "L’équipe Mizak Palace",
      excerpt:
        "De l’achat au premier lancement : le guide pas à pas pour installer un produit Mizak Palace sans stress.",
      art: "installation-5-minutes",
      featured: false,
      content: `
        <p>Vous venez d’acheter votre première clé Mizak Palace ? Bonne nouvelle : l’installation prend moins de cinq minutes. Voici le processus complet, du paiement au premier lancement.</p>
        <h2 id="cle">1. Récupérer votre clé</h2>
        <p>Dès que le paiement est validé, votre clé apparaît dans <strong>Mon compte → Mes clés</strong>. Vous recevez également un e-mail de confirmation. Copiez la clé, elle vous sera demandée par le loader.</p>
        <h2 id="loader">2. Télécharger le loader</h2>
        <p>Rendez-vous dans la section Téléchargements de votre compte et récupérez la dernière version du loader. Désactivez temporairement votre antivirus si celui-ci bloque le fichier : les loaders privés sont souvent signalés à tort.</p>
        <h2 id="lancement">3. Lancer le loader</h2>
        <p>Exécutez le loader en tant qu’administrateur, collez votre clé et attendez la validation. Le loader vérifie la version du produit et télécharge les derniers fichiers. Ne fermez pas la fenêtre pendant cette étape.</p>
        <h2 id="jeu">4. Configurer le jeu</h2>
        <p>Passez le jeu en mode fenêtré sans bordure, puis lancez-le. Le menu du cheat s’ouvre avec la touche <strong>Inser</strong> par défaut. Vous pouvez modifier ce raccourci dans les paramètres.</p>
        <div class="callout"><svg class="ico"><use href="#i-check"></use></svg><div><strong>Checklist</strong>Clé copiée · Loader à jour · Antivirus configuré · Jeu en fenêtré sans bordure · Statut du produit vérifié.</div></div>
        <h2 id="support">5. Besoin d’aide ?</h2>
        <p>Si un message d’erreur apparaît, ouvrez un ticket depuis la page Support ou passez sur notre Discord. L’équipe répond en moyenne en moins de 15 minutes, 24 heures sur 24.</p>
      `,
    },
  ];

  const providers = [
    {
      slug: "mizak",
      name: "Mizak Palace",
      desc: "Cheats pour CS2, Valorant, Warzone et plus",
      rating: 4.8,
      reviews: 1888,
      products: 14,
      score: 98,
      trend: "up",
      tags: ["EXCELLENT"],
    },
    {
      slug: "nova",
      name: "NovaCheats",
      desc: "Cheats pour Fortnite, Apex et Rust",
      rating: 4.6,
      reviews: 342,
      products: 8,
      score: 94,
      trend: "up",
      tags: ["EXCELLENT"],
    },
    {
      slug: "ethereal",
      name: "Ethereal",
      desc: "Cheats pour CoD, Delta Force et DayZ",
      rating: 4.5,
      reviews: 210,
      products: 9,
      score: 91,
      trend: "flat",
      tags: ["EXCELLENT"],
    },
    {
      slug: "pulse",
      name: "Pulse",
      desc: "Cheats pour GTA V, R6 et PUBG",
      rating: 4.3,
      reviews: 187,
      products: 6,
      score: 87,
      trend: "down",
      tags: ["TRÈS BIEN"],
    },
    {
      slug: "vanta",
      name: "Vanta",
      desc: "Cheats pour Tarkov, DBD et The Finals",
      rating: 4.2,
      reviews: 154,
      products: 5,
      score: 84,
      trend: "up",
      tags: ["TRÈS BIEN"],
    },
    {
      slug: "aegis",
      name: "Aegis",
      desc: "Cheats pour Valorant et CS2",
      rating: 4.1,
      reviews: 132,
      products: 4,
      score: 81,
      trend: "flat",
      tags: ["BIEN"],
    },
    {
      slug: "kryptik",
      name: "Kryptik",
      desc: "Cheats pour Apex et Warzone",
      rating: 4.0,
      reviews: 98,
      products: 4,
      score: 78,
      trend: "down",
      tags: ["BIEN"],
    },
    {
      slug: "zenith",
      name: "Zenith",
      desc: "Cheats pour Rust et DayZ",
      rating: 3.9,
      reviews: 76,
      products: 3,
      score: 74,
      trend: "flat",
      tags: ["BIEN"],
    },
  ];

  const statusInfo = {
    "cs2-pro": { lastUpdate: "Il y a 2 h", uptime: 99.9 },
    "cs2-lite": { lastUpdate: "Il y a 6 h", uptime: 99.6 },
    "valorant-vanguard": { lastUpdate: "Il y a 1 h", uptime: 99.8 },
    "fortnite-ch7": { lastUpdate: "Il y a 3 h", uptime: 99.7 },
    "warzone-ricochet": { lastUpdate: "Il y a 4 h", uptime: 99.8 },
    "warzone-lite": { lastUpdate: "Il y a 4 h", uptime: 99.8 },
    "rust-legacy": { lastUpdate: "Il y a 5 h", uptime: 99.5 },
    "gta-online": { lastUpdate: "Il y a 8 h", uptime: 99.4 },
    "apex-eac": { lastUpdate: "Il y a 3 h", uptime: 99.6 },
    "tarkov-eft": { lastUpdate: "Il y a 2 h", uptime: 99.9 },
    "r6-battleye": { lastUpdate: "Il y a 1 j", uptime: 98.7 },
    "finals-embark": { lastUpdate: "Il y a 5 h", uptime: 99.3 },
    "pubg-battlegrounds": { lastUpdate: "Il y a 7 h", uptime: 99.2 },
    "dbd-unlock": { lastUpdate: "Il y a 9 h", uptime: 99.1 },
  };

  const faqs = [
    {
      q: "Vos cheats sont-ils vraiment indétectés ?",
      a: "Nos builds sont privés, chiffrés et compilés au niveau kernel avec un bypass dédié à chaque anti-cheat. Aucun logiciel ne peut garantir un risque zéro, mais chaque produit affiche son statut en temps réel sur la page Statut. Nous déconseillons de lancer un produit en « Mise à jour ».",
    },
    {
      q: "Comment recevoir ma clé après l’achat ?",
      a: "Immédiatement. La clé apparaît dans votre espace client dès que le paiement est validé, et un e-mail de confirmation vous est envoyé. Aucune attente, aucun intermédiaire.",
    },
    {
      q: "Quels sont les moyens de paiement acceptés ?",
      a: "Cartes bancaires (Visa, Mastercard), PayPal et principales cryptomonnaies (BTC, ETH, USDT, LTC). Tous les paiements sont traités par un prestataire sécurisé ; nous ne stockons aucune donnée bancaire.",
    },
    {
      q: "Puis-je utiliser le cheat sur plusieurs PC ?",
      a: "Une licence est liée à une seule machine à la fois. Si vous changez de configuration, notre HWID Spoofer est disponible séparément. Le support peut également réinitialiser votre licence une fois par mois.",
    },
    {
      q: "Que se passe-t-il si le jeu est mis à jour ?",
      a: "Nos développeurs déploient un correctif généralement sous 24 h. Le produit passe en statut « Mise à jour » et vous êtes notifié sur Discord. Les licences existantes sont prolongées automatiquement pendant l’indisponibilité.",
    },
    {
      q: "Proposez-vous un remboursement ?",
      a: "Les clés numériques ne sont pas remboursables une fois activées, sauf si le produit ne fonctionne pas et que notre support ne parvient pas à le résoudre sous 48 h. Consultez nos CGV pour les détails.",
    },
    {
      q: "Le cheat fonctionne-t-il sur console ?",
      a: "Non. Tous nos produits sont exclusivement conçus pour PC Windows 10 et 11. Ils ne fonctionnent ni sur PlayStation, ni sur Xbox, ni sur mobile.",
    },
    {
      q: "Comment contacter le support ?",
      a: "Via un ticket depuis la page Support, par e-mail à support@mizak.gg ou sur notre Discord. Réponse moyenne : moins de 15 minutes, 24/7.",
    },
  ];

  const supportCats = [
    {
      icon: "rocket",
      title: "Démarrer",
      desc: "Choisir un produit, créer un compte et passer votre première commande.",
      count: "8 articles",
    },
    {
      icon: "credit-card",
      title: "Paiement & commandes",
      desc: "Moyens de paiement, factures, clés et remboursements.",
      count: "12 articles",
    },
    {
      icon: "download",
      title: "Installation & configuration",
      desc: "Loader, réglages, erreurs courantes et performances.",
      count: "15 articles",
    },
    {
      icon: "shield",
      title: "Compte & sécurité",
      desc: "Mot de passe, double authentification, HWID et confidentialité.",
      count: "9 articles",
    },
  ];

  const config = {
    brand: "Mizak Palace",
    email: "support@mizak.gg",
    discord: "discord.gg/mizak",
    stats: {
      years: 8,
      games: 161,
      products: 798,
      purchases: 100578,
      reviews: 1888,
      users: 68,
      online: 423,
    },
    rating: {
      average: 4.4,
      count: 1888,
      fiveStars: 72,
      distribution: [
        { stars: 5, pct: 72 },
        { stars: 4, pct: 17 },
        { stars: 3, pct: 6 },
        { stars: 2, pct: 3 },
        { stars: 1, pct: 2 },
      ],
    },
    plans: {
      day: { label: "1 jour", short: "24 h" },
      week: { label: "7 jours", short: "7 j" },
      month: { label: "30 jours", short: "30 j" },
      life: { label: "À vie", short: "∞" },
    },
  };

  window.MIZAK = {
    emblems,
    filledEmblems,
    games,
    products,
    reviews,
    posts,
    providers,
    statusInfo,
    faqs,
    supportCats,
    config,
  };

  /* ============================================================
     Synchronisation temps réel avec l'API MIZAK PALACE
     ============================================================ */
  const LIVE_CACHE_KEY = "mizak_live_products_v1";
  let liveEnabled = false;
  let liveStream = null;
  let liveRefreshTimer = null;

  function liveStatusLabel(status) {
    return { undetected: "Indétecté", updating: "Mise à jour", maintenance: "Maintenance", offline: "Hors ligne" }[status] || "Indétecté";
  }

  function updateLiveDom() {
    if (typeof document === "undefined") return;

    document.querySelectorAll("[data-product-status]").forEach(function (node) {
      const slug = node.getAttribute("data-product-status");
      const product = products.find(function (item) { return item.slug === slug; });
      if (!product) return;
      node.className = "status status--" + product.status;
      node.textContent = liveStatusLabel(product.status);
    });

    document.querySelectorAll("[data-product-price]").forEach(function (node) {
      const slug = node.getAttribute("data-product-price");
      const product = products.find(function (item) { return item.slug === slug; });
      if (!product) return;
      const plan = node.getAttribute("data-price-plan");
      let value = plan ? Number(product.prices[plan]) : NaN;
      if (!isFinite(value) || value <= 0) {
        const values = Object.keys(product.prices || {})
          .map(function (key) { return Number(product.prices[key]); })
          .filter(function (number) { return isFinite(number) && number > 0; });
        value = values.length ? Math.min.apply(null, values) : NaN;
      }
      if (isFinite(value) && value > 0) {
        node.textContent = value.toFixed(2).replace(".", ",") + " €";
      }
    });

    products.forEach(function (product) {
      document.querySelectorAll('.product-card[data-product="' + product.slug + '"]').forEach(function (card) {
        card.hidden = product.visible === false;
      });
    });

    document.dispatchEvent(new CustomEvent("mizak:live", { detail: { products: products } }));
  }

  function applyLiveSnapshot(list) {
    applyLiveProducts(list);
    try {
      if (typeof sessionStorage !== "undefined") {
        sessionStorage.setItem(LIVE_CACHE_KEY, JSON.stringify(list));
      }
    } catch (error) {
      /* quota ou navigation privée */
    }
    updateLiveDom();
  }

  function connectLiveStream() {
    if (!liveEnabled || liveStream || typeof EventSource === "undefined") return;
    try {
      liveStream = new EventSource(apiUrl("/api/v1/products/stream"));
      liveStream.addEventListener("products", function (event) {
        try {
          const data = JSON.parse(event.data);
          if (data && data.ok && Array.isArray(data.products)) applyLiveSnapshot(data.products);
        } catch (error) {
          /* message SSE incomplet */
        }
      });
      liveStream.onerror = function () {
        if (liveStream && liveStream.readyState === 2) {
          liveStream = null;
          if (liveRefreshTimer) clearTimeout(liveRefreshTimer);
          liveRefreshTimer = window.setTimeout(refreshLive, 15000);
        }
      };
    } catch (error) {
      liveStream = null;
    }
  }

  function refreshLive() {
    if (typeof window.fetch !== "function") return Promise.resolve(false);
    return window
      .fetch(apiUrl("/api/v1/products"), { cache: "no-store", headers: { Accept: "application/json" } })
      .then(function (response) {
        if (!response.ok) return null;
        const type = response.headers.get("content-type") || "";
        if (type.indexOf("application/json") === -1) return null;
        return response.json();
      })
      .then(function (data) {
        if (!data || data.ok !== true || !Array.isArray(data.products)) return false;
        liveEnabled = true;
        applyLiveSnapshot(data.products);
        connectLiveStream();
        return true;
      })
      .catch(function () {
        return false;
      });
  }

  window.MIZAK.live = {
    get enabled() {
      return liveEnabled;
    },
    refresh: refreshLive,
    apply: applyLiveSnapshot,
    products: function () {
      return products;
    },
  };

  if (typeof document !== "undefined" && typeof window.fetch === "function") {
    window.setTimeout(refreshLive, 0);
  }
})();
