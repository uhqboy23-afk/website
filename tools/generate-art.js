/* Generates the low-poly artwork used across the Mizak site.
   Run: node tools/generate-art.js */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const IMG = path.join(ROOT, 'assets', 'img');
fs.mkdirSync(path.join(IMG, 'covers'), { recursive: true });
fs.mkdirSync(path.join(IMG, 'blog'), { recursive: true });

function rng(seed) {
  let s = seed >>> 0;
  return function () {
    s += 0x6D2B79F5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}
function rgbToHex({ r, g, b }) {
  return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex({ r: A.r + (B.r - A.r) * t, g: A.g + (B.g - A.g) * t, b: A.b + (B.b - A.b) * t });
}
function shade(hex, t) { return mix(hex, '#050a14', t); }
function light(hex, t) { return mix(hex, '#ffffff', t); }

function buildShards(opts) {
  const {
    w, h, cx, cy, seed = 7,
    palette = ['#3b82f6', '#22d3ee', '#0c1a30'],
    rings = [
      { r: 100, n: 7, jitter: 0.2 },
      { r: 240, n: 12, jitter: 0.26 },
      { r: 430, n: 18, jitter: 0.3 },
      { r: 700, n: 24, jitter: 0.34 },
    ],
    spikes = 0,
    glow = '#2563eb',
    bg = 'transparent',
    grid = false,
    vignette = true,
  } = opts;
  const rand = rng(seed);
  const aspect = 0.82;
  const ringPts = [];
  // center
  ringPts.push([{ x: cx + (rand() - 0.5) * 14, y: cy + (rand() - 0.5) * 14 }]);
  for (const ring of rings) {
    const pts = [];
    const offset = rand() * Math.PI * 2;
    for (let i = 0; i < ring.n; i++) {
      const a = offset + (i / ring.n) * Math.PI * 2 + (rand() - 0.5) * (Math.PI / ring.n) * 0.9;
      const r = ring.r * (1 + (rand() - 0.5) * ring.jitter * 2);
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * aspect });
    }
    ringPts.push(pts);
  }
  const triangles = [];
  for (let ri = 0; ri < ringPts.length - 1; ri++) {
    const inner = ringPts[ri];
    const outer = ringPts[ri + 1];
    if (ri === 0) {
      for (let i = 0; i < outer.length; i++) {
        triangles.push([inner[0], outer[i], outer[(i + 1) % outer.length]]);
      }
    } else {
      for (let i = 0; i < outer.length; i++) {
        const a = inner[Math.floor(i * inner.length / outer.length)];
        const b = inner[Math.floor(((i + 1) * inner.length / outer.length)) % inner.length];
        const c = outer[i];
        const d = outer[(i + 1) % outer.length];
        triangles.push([a, c, d]);
        triangles.push([a, d, b]);
      }
    }
  }
  // large wing spikes
  for (let s = 0; s < spikes; s++) {
    const angle = rand() * Math.PI * 2;
    const innerR = rings[rings.length - 1].r * 0.55;
    const outerR = rings[rings.length - 1].r * (1.15 + rand() * 0.6);
    const width = 0.04 + rand() * 0.08;
    const p1 = { x: cx + Math.cos(angle - width) * innerR, y: cy + Math.sin(angle - width) * innerR * aspect };
    const p2 = { x: cx + Math.cos(angle + width) * innerR, y: cy + Math.sin(angle + width) * innerR * aspect };
    const p3 = { x: cx + Math.cos(angle) * outerR, y: cy + Math.sin(angle) * outerR * aspect };
    triangles.push([p1, p2, p3]);
  }

  const triEls = triangles.map((t, i) => {
    const dist = Math.hypot(t[0].x - cx, (t[0].y - cy) / aspect);
    const angle = Math.atan2((t[0].y - cy) / aspect, t[0].x - cx);
    const hueShift = (Math.sin(angle * 1.7) + 1) / 2;
    const colorIdx = Math.floor((hueShift * 0.55 + rand() * 0.55) * palette.length) % palette.length;
    let color = palette[colorIdx];
    color = rand() > 0.8 ? light(color, 0.08) : shade(color, 0.22 + rand() * 0.38);
    const opacity = (0.18 + rand() * 0.42).toFixed(2);
    return `<polygon points="${t.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}" fill="${color}" opacity="${opacity}"/>`;
  }).join('');

  const glowEls = `
    <ellipse cx="${cx}" cy="${cy}" rx="${rings[0].r * 2.4}" ry="${rings[0].r * 2.4 * aspect}" fill="url(#glow)" opacity=".5"/>
    <ellipse cx="${cx + w * 0.2}" cy="${cy - h * 0.12}" rx="${w * 0.24}" ry="${h * 0.18}" fill="${glow}" opacity=".1" filter="url(#blur)"/>`;

  const gridEl = grid ? `<rect width="${w}" height="${h}" fill="url(#grid)" opacity=".35"/>` : '';
  const vig = vignette ? `<rect width="${w}" height="${h}" fill="url(#vig)"/>` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">
  <defs>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${glow}" stop-opacity=".55"/>
      <stop offset=".55" stop-color="${glow}" stop-opacity=".12"/>
      <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="vig" cx="50%" cy="48%" r="72%">
      <stop offset=".45" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#040308" stop-opacity=".9"/>
    </radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#040308" stop-opacity=".25"/>
      <stop offset=".55" stop-color="#040308" stop-opacity="0"/>
      <stop offset="1" stop-color="#040308" stop-opacity=".95"/>
    </linearGradient>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M48 0H0V48" fill="none" stroke="#fff" stroke-opacity=".045" stroke-width="1"/>
    </pattern>
    <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="48"/></filter>
    <filter id="grain">
      <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer><feFuncA type="linear" slope=".12"/></feComponentTransfer>
    </filter>
  </defs>
  ${bg !== 'transparent' ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : ''}
  ${glowEls}
  <g>${triEls}</g>
  ${gridEl}
  ${vig}
  <rect width="${w}" height="${h}" fill="url(#fade)"/>
  <rect width="${w}" height="${h}" filter="url(#grain)" opacity=".16"/>
</svg>`;
}

/* ------------------------------------------------------------------ */
/* Hero — low-poly operative bust                                      */
/* ------------------------------------------------------------------ */
const hero = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000" preserveAspectRatio="xMaxYMid slice">
  <defs>
    <radialGradient id="backGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#2563eb" stop-opacity=".38"/>
      <stop offset=".45" stop-color="#1d4ed8" stop-opacity=".14"/>
      <stop offset="1" stop-color="#1d4ed8" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="visor" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#0ea5e9"/>
      <stop offset=".42" stop-color="#60a5fa"/>
      <stop offset=".7" stop-color="#3b82f6"/>
      <stop offset="1" stop-color="#1d4ed8"/>
    </linearGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#93c5fd"/>
      <stop offset="1" stop-color="#3b82f6" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="bottomFade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#070a12" stop-opacity="0"/>
      <stop offset=".7" stop-color="#070a12" stop-opacity=".7"/>
      <stop offset="1" stop-color="#070a12"/>
    </linearGradient>
    <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3b82f6" stop-opacity=".14"/>
      <stop offset="1" stop-color="#3b82f6" stop-opacity="0"/>
    </linearGradient>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="26"/>
    </filter>
    <filter id="visorGlow" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="10" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="grainHero">
      <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer><feFuncA type="linear" slope=".1"/></feComponentTransfer>
    </filter>
  </defs>

  <!-- atmosphere -->
  <ellipse cx="1130" cy="430" rx="620" ry="520" fill="url(#backGlow)"/>
  <path d="M760 0h230L700 1000H470z" fill="url(#beam)"/>
  <path d="M1010 0h120L930 1000H810z" fill="#3b82f6" opacity=".04"/>
  <circle cx="1160" cy="330" r="300" fill="none" stroke="#60a5fa" stroke-opacity=".1" stroke-width="1.5" stroke-dasharray="3 14"/>
  <circle cx="1160" cy="330" r="390" fill="none" stroke="#3b82f6" stroke-opacity=".06" stroke-width="1"/>

  <!-- operative -->
  <g transform="translate(64 -42) scale(1.13)">
  <!-- torso silhouette -->
  <path d="M858 1000l26-196 58-126 86-100 90-66 150-18 100 44 72 92 36 130 8 240z" fill="#0a1424"/>
  <path d="M908 1000l20-170 62-120 94-92 108-58 138-12 92 48 66 96 30 128 6 180z" fill="#0c192b"/>
  <path d="M1004 1000l14-138 70-114 96-74 122-40 120 22 88 76 52 116 16 152z" fill="#0e1e35"/>

  <!-- left shoulder / arm -->
  <path d="M936 730l74-104 92-72 30 66-84 92-42 90-66 48z" fill="#132a47"/>
  <path d="M936 730l74-104 32 34-70 92z" fill="#1b3a60"/>
  <path d="M900 1000l14-196 54-90 68 52 26 108-24 126z" fill="#0b1728"/>
  <path d="M918 804l52-90 30 28-48 96z" fill="#16304f"/>

  <!-- right shoulder / arm -->
  <path d="M1338 566l64 92 34 128-58 34-52-102-52-96z" fill="#132a47"/>
  <path d="M1338 566l42 54-40 78-50-60z" fill="#1b3a60"/>
  <path d="M1380 816l56-30 10 214h-112l-14-90z" fill="#0b1728"/>
  <path d="M1384 820l48-26 6 92-56 18z" fill="#16304f"/>

  <!-- chest plate -->
  <path d="M1028 640l252-18 40 198-262 32z" fill="#10233d"/>
  <path d="M1028 640l122-8 20 88-142 16z" fill="#16304f"/>
  <path d="M1150 632l130-10 20 100-130 0z" fill="#132a47"/>
  <path d="M1050 736l142-16 18 92-148 18z" fill="#0e1e35"/>
  <path d="M1192 720l108 2 12 88-120 4z" fill="#112641"/>
  <path d="M1096 552l46 90-34 22-44-88z" fill="#1b3a60"/>
  <path d="M1246 528l-34 92 38 18 34-84z" fill="#1b3a60"/>
  <path d="M1096 552l18 36-12 8-20-36z" fill="#2a5285"/>
  <path d="M1246 528l-14 38 12 6 16-36z" fill="#2a5285"/>

  <!-- belt / pouches -->
  <path d="M1044 826l258-30 8 44-254 36z" fill="#08121f"/>
  <path d="M1088 842l46-6 8 54-48 8z" fill="#132a47"/>
  <path d="M1200 828l42-6 6 50-44 6z" fill="#132a47"/>

  <!-- head -->
  <path d="M1072 300l12-48 36-38 48-16 50 10 38 32 20 52-8 44-32 36-148 6z" fill="#10233d"/>
  <path d="M1084 252l36-38 48-16 50 10-10 38-76 12z" fill="#1b3a60"/>
  <path d="M1208 246l50 10 38 32 20 52-36 8z" fill="#16304f"/>
  <path d="M1072 300l12-48 48 6-12 60-34 24z" fill="#0d1b30"/>
  <path d="M1120 258l-12 60-34 24-2-42z" fill="#0b1728"/>

  <!-- visor -->
  <path d="M1086 342l182-12-4 38-172 12z" fill="url(#visor)" filter="url(#visorGlow)"/>
  <path d="M1086 342l182-12-1 12-180 12z" fill="#bfdbfe" opacity=".85"/>
  <path d="M1094 360l164-10-2 10-161 10z" fill="#1e3a8a" opacity=".55"/>
  <path d="M1120 346l8 0-4 28-8 0z" fill="#0b1728" opacity=".55"/>
  <path d="M1180 344l8 0-4 28-8 0z" fill="#0b1728" opacity=".55"/>
  <path d="M1240 342l8 0-4 26-8 0z" fill="#0b1728" opacity=".55"/>

  <!-- mask -->
  <path d="M1092 380l172-12-14 62-68 32-78-28z" fill="#0c192b"/>
  <path d="M1110 434l72 28-6 30-54-18z" fill="#08121f"/>
  <path d="M1128 404l72-6" stroke="#3b82f6" stroke-width="3" opacity=".55"/>
  <path d="M1124 416l78-6" stroke="#3b82f6" stroke-width="3" opacity=".35"/>
  <path d="M1120 428l84-6" stroke="#3b82f6" stroke-width="3" opacity=".2"/>
  <path d="M1246 382l10-2-8 44-10 2z" fill="#16304f"/>

  <!-- neck -->
  <path d="M1120 474l120-24 10 70-122 20z" fill="#0b1728"/>
  <path d="M1146 482l68-14 4 38-70 14z" fill="#132a47"/>

  <!-- rifle -->
  <path d="M846 938l44-58 440-288 22 38-440 292z" fill="#08121f"/>
  <path d="M900 870l440-280 10 16-440 282z" fill="#1b3a60"/>
  <path d="M1300 620l100-64 14 22-102 64z" fill="#0a1424"/>
  <path d="M1330 600l70-44 14 22-72 42z" fill="#16304f"/>
  <path d="M1392 562l38-22 10 18-38 22z" fill="#16304f"/>
  <path d="M836 952l34-50 40 26-32 50z" fill="#0c192b"/>
  <path d="M816 970l26-42 40 26-24 42z" fill="#132a47"/>
  <path d="M1110 792l38-24 24 56-40 24z" fill="#0a1424"/>
  <path d="M1030 850l26-16 22 44-28 18z" fill="#0a1424"/>
  <path d="M1048 842l34-20 18 30-36 22z" fill="#1b3a60"/>
  <path d="M1200 712l26-16 10 22-26 16z" fill="#132a47"/>
  <path d="M1148 704l74-48 16 24-74 48z" fill="#0a1424"/>
  <path d="M1158 696l56-36 7 11-56 36z" fill="#1b3a60"/>
  <path d="M1178 682l10-7 9 13-10 7z" fill="#60a5fa" opacity=".55"/>
  <path d="M1326 590l18-12 8 14-18 12z" fill="#60a5fa" opacity=".5"/>

  <!-- rim light -->
  <path d="M1072 300l12-48 36-38 48-16" fill="none" stroke="url(#rim)" stroke-width="3.5"/>
  <path d="M892 830l48-100 76-114 90-70" fill="none" stroke="#3b82f6" stroke-width="3" opacity=".4"/>
  <path d="M900 870l440-280" fill="none" stroke="#60a5fa" stroke-width="2" opacity=".38"/>
  <path d="M1380 620l34 92" fill="none" stroke="#3b82f6" stroke-width="2" opacity=".35"/>
  <path d="M1086 342l182-12" fill="none" stroke="#93c5fd" stroke-width="1.5" opacity=".8"/>
  </g>

  <!-- HUD accents -->
  <g stroke="#60a5fa" stroke-opacity=".35" stroke-width="1.5">
    <path d="M1010 186h-26v26M1310 186h26v26M1010 486h-26v-26M1310 486h26v-26"/>
  </g>
  <g fill="#60a5fa">
    <circle cx="968" cy="250" r="2" opacity=".5"/>
    <circle cx="1408" cy="330" r="2.5" opacity=".4"/>
    <circle cx="1330" cy="210" r="1.6" opacity=".6"/>
    <circle cx="1030" cy="530" r="1.8" opacity=".45"/>
    <circle cx="1462" cy="520" r="1.6" opacity=".35"/>
  </g>
  <path d="M960 560h46M983 537v46" stroke="#60a5fa" stroke-opacity=".25" stroke-width="1.5"/>

  <rect y="820" width="1600" height="180" fill="url(#bottomFade)"/>
  <rect width="1600" height="1000" filter="url(#grainHero)" opacity=".14"/>
</svg>`;
fs.writeFileSync(path.join(IMG, 'hero.svg'), hero);

/* ------------------------------------------------------------------ */
/* Game covers                                                         */
/* ------------------------------------------------------------------ */
const games = [
  { slug: 'robrun', a: '#b6ff3b', b: '#8b5cf6', seed: 144 },
  { slug: 'cs2', a: '#3b82f6', b: '#22d3ee', seed: 11 },
  { slug: 'valorant', a: '#ff4655', b: '#ff8a5c', seed: 22 },
  { slug: 'fortnite', a: '#4f9dff', b: '#b16cff', seed: 33 },
  { slug: 'warzone', a: '#7dd3fc', b: '#f59e0b', seed: 44 },
  { slug: 'rust', a: '#f97316', b: '#ef4444', seed: 55 },
  { slug: 'gta', a: '#f472b6', b: '#22d3ee', seed: 66 },
  { slug: 'apex', a: '#f43f5e', b: '#fb923c', seed: 77 },
  { slug: 'tarkov', a: '#b4b48c', b: '#f59e0b', seed: 88 },
  { slug: 'r6', a: '#38bdf8', b: '#facc15', seed: 99 },
  { slug: 'pubg', a: '#f59e0b', b: '#f97316', seed: 111 },
  { slug: 'finals', a: '#ec4899', b: '#38bdf8', seed: 122 },
  { slug: 'dbd', a: '#dc2626', b: '#7c3aed', seed: 133 },
];

for (const g of games) {
  const svg = buildShards({
    w: 600, h: 800, cx: 300, cy: 330, seed: g.seed,
    palette: [g.a, g.b, shade(g.a, .6), shade(g.b, .65), shade(g.a, .3), '#0b1526'],
    rings: [
      { r: 110, n: 7, jitter: 0.28 },
      { r: 260, n: 12, jitter: 0.32 },
      { r: 440, n: 17, jitter: 0.34 },
      { r: 700, n: 22, jitter: 0.38 },
    ],
    spikes: 6,
    glow: g.a,
    bg: '#060d19',
    grid: true,
  });
  fs.writeFileSync(path.join(IMG, 'covers', `${g.slug}.svg`), svg);
}

/* ------------------------------------------------------------------ */
/* Blog covers                                                         */
/* ------------------------------------------------------------------ */
const posts = [
  { slug: 'cs2-config-2026', a: '#3b82f6', b: '#22d3ee', seed: 201 },
  { slug: 'anti-cheat-2026', a: '#38bdf8', b: '#3b82f6', seed: 202 },
  { slug: 'mise-a-jour-cs2', a: '#60a5fa', b: '#f472b6', seed: 203 },
  { slug: 'closet-cheating', a: '#22d3ee', b: '#34d399', seed: 204 },
  { slug: 'warzone-saison-4', a: '#f59e0b', b: '#7dd3fc', seed: 205 },
  { slug: 'installation-5-minutes', a: '#ec4899', b: '#3b82f6', seed: 206 },
];
for (const p of posts) {
  const svg = buildShards({
    w: 900, h: 560, cx: 450, cy: 280, seed: p.seed,
    palette: [p.a, p.b, shade(p.a, .55), shade(p.b, .6), shade(p.a, .3), '#0b1526'],
    rings: [
      { r: 90, n: 7, jitter: 0.26 },
      { r: 230, n: 12, jitter: 0.3 },
      { r: 420, n: 18, jitter: 0.34 },
      { r: 680, n: 24, jitter: 0.38 },
    ],
    spikes: 7,
    glow: p.a,
    bg: '#060d19',
    grid: true,
  });
  fs.writeFileSync(path.join(IMG, 'blog', `${p.slug}.svg`), svg);
}

/* ------------------------------------------------------------------ */
/* Generic auth / cta art                                              */
/* ------------------------------------------------------------------ */
const auth = buildShards({
  w: 900, h: 1200, cx: 450, cy: 520, seed: 909,
  palette: ['#3b82f6', '#22d3ee', '#1d4ed8', '#0f766e', '#93c5fd', '#0c1a30'],
  rings: [
    { r: 130, n: 8, jitter: 0.28 },
    { r: 320, n: 13, jitter: 0.32 },
    { r: 560, n: 19, jitter: 0.35 },
    { r: 900, n: 26, jitter: 0.4 },
  ],
  spikes: 9,
  glow: '#2563eb',
  bg: '#060d19',
  grid: true,
});
fs.writeFileSync(path.join(IMG, 'auth.svg'), auth);

console.log('Artwork generated in', IMG);
