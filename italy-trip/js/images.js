/*
 * images.js — every card gets a picture, always.
 *
 * Two layers:
 *  1. A hand-built SVG "poster" illustration per scene type. No network, no
 *     broken-image icons, works offline and on a plane.
 *  2. A real photograph fetched at runtime from Wikipedia's public REST API
 *     (CORS-enabled, no key) and faded in over the poster when it arrives.
 *     Cached in localStorage for 30 days. If it fails, the poster stays.
 */

/* ── palette helpers ────────────────────────────────────────────── */
const P = {
  dusk:   ['#2a1b4d', '#c2456b'], sunset: ['#3a1f57', '#f0803c'],
  day:    ['#2f7fc4', '#a8dcf0'], gold:   ['#7a3b12', '#f2b544'],
  sea:    ['#0d4d6b', '#4fc3d9'], night:  ['#141033', '#4a3f8f'],
  warm:   ['#6b2415', '#e8873c'], green:  ['#1d4a2b', '#8dc26f'],
  stone:  ['#4a3428', '#d9a86c'], rose:   ['#5c1f3d', '#e88ba0'],
  plate:  ['#3a2a1e', '#c98a4b'], fresh:  ['#1e4d3a', '#9dd67d'],
};

const svg = (sky, ink, accent, body, sun = { x: 320, y: 58, r: 26 }) => `
<svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" role="img">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${sky[0]}"/><stop offset="100%" stop-color="${sky[1]}"/>
    </linearGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${ink}" stop-opacity=".25"/>
      <stop offset="100%" stop-color="${ink}" stop-opacity=".75"/>
    </linearGradient>
  </defs>
  <rect width="400" height="260" fill="url(#sky)"/>
  <circle cx="${sun.x}" cy="${sun.y}" r="${sun.r}" fill="${accent}" opacity=".9"/>
  <circle cx="${sun.x}" cy="${sun.y}" r="${sun.r + 16}" fill="${accent}" opacity=".18"/>
  ${body}
  <rect width="400" height="260" fill="url(#fade)" opacity=".28"/>
</svg>`;

/* shorthand shape builders */
const r = (x, y, w, h, f, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${extra}/>`;
const c = (x, y, rad, f, o = 1) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${f}" opacity="${o}"/>`;
const p = (d, f, o = 1) => `<path d="${d}" fill="${f}" opacity="${o}"/>`;
const el = (x, y, rx, ry, f, o = 1) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" opacity="${o}"/>`;

/* repeated furniture */
const ground = (ink, y = 210) => r(0, y, 400, 260 - y, ink);
const water = (col, y = 190) => `${r(0, y, 400, 260 - y, col)}
  ${[0, 1, 2, 3, 4].map(i => r(30 + i * 74, y + 14 + i * 8, 46, 3, '#ffffff', 'opacity=".28" rx="2"')).join('')}`;
const columns = (x, y, n, w, h, gap, ink) =>
  Array.from({ length: n }, (_, i) => r(x + i * (w + gap), y, w, h, ink)).join('');
const tree = (x, y, s, ink) =>
  `${r(x - 2 * s, y, 4 * s, 14 * s, ink)}${c(x, y - 4 * s, 12 * s, ink)}${c(x - 9 * s, y + 2 * s, 8 * s, ink)}${c(x + 9 * s, y + 2 * s, 8 * s, ink)}`;
const cypress = (x, y, s, ink) => p(`M${x} ${y - 46 * s} q${9 * s} ${24 * s} ${6 * s} ${46 * s} h${-12 * s} q${-3 * s} ${-22 * s} ${6 * s} ${-46 * s}z`, ink);
const plate = (ink, rim) => `${el(200, 196, 128, 34, ink, .5)}${el(200, 188, 120, 30, rim)}${el(200, 188, 96, 22, ink, .25)}`;
const table = ink => r(0, 214, 400, 46, ink);

/* ── the scenes ─────────────────────────────────────────────────── */
const SCENES = {

  /* ---------- architecture ---------- */
  duomo: () => svg(P.sunset, '#2b1630', '#ffd98a', `
    ${columns(96, 150, 9, 5, 62, 17, '#2b1630')}
    ${p('M200 22 L212 92 H188 Z', '#2b1630')}
    ${[60, 96, 132, 168, 232, 268, 304, 340].map((x, i) => p(`M${x} ${72 + (i % 3) * 16} L${x + 9} ${150} H${x - 9} Z`, '#2b1630')).join('')}
    ${p('M56 150 H344 V212 H56 Z', '#2b1630')}
    ${p('M170 168 q30 -34 60 0 v44 h-60 z', '#f0b45c', .85)}
    ${ground('#1b0e20')}`),

  colosseum: () => svg(P.gold, '#3a1d10', '#ffe3a3', `
    ${p('M60 96 q140 -34 280 0 v116 H60 Z', '#3a1d10')}
    ${[0, 1, 2].map(row => Array.from({ length: 9 }, (_, i) =>
      p(`M${78 + i * 28} ${112 + row * 34} q9 -13 18 0 v22 h-18 z`, '#ffe3a3', .22)).join('')).join('')}
    ${p('M60 96 q70 -20 140 -22 v138 H60 Z', '#2c1409', .45)}
    ${ground('#241007')}`),

  pantheon: () => svg(P.day, '#2f2a3d', '#fff3c4', `
    ${p('M126 128 q74 -78 148 0 z', '#2f2a3d')}
    ${c(200, 96, 9, '#fff3c4', .5)}
    ${p('M112 128 H288 V142 H112 Z', '#2f2a3d')}
    ${columns(124, 142, 8, 12, 70, 10, '#2f2a3d')}
    ${p('M104 116 L200 74 L296 116 Z', '#2f2a3d')}
    ${ground('#241f30')}`),

  basilica: () => svg(P.dusk, '#241536', '#ffd2e0', `
    ${p('M150 120 q50 -76 100 0 z', '#241536')}
    ${r(196, 60, 8, 22, '#241536')}${c(200, 56, 7, '#241536')}
    ${p('M96 132 H304 V212 H96 Z', '#241536')}
    ${columns(40, 152, 5, 11, 60, 13, '#241536')}${columns(304, 152, 5, 11, 60, 13, '#241536')}
    ${p('M172 170 q28 -32 56 0 v42 h-56 z', '#ffd2e0', .3)}
    ${ground('#170c24')}`),

  vatican: () => svg(P.day, '#2b2740', '#fff6d0', `
    ${p('M144 116 q56 -80 112 0 z', '#2b2740')}
    ${r(94, 150, 212, 62, '#2b2740')}
    ${[124, 160, 200, 240, 276].map(x => p(`M${x - 14} 170 q14 -20 28 0 v42 h-28 z`, '#fff6d0', .25)).join('')}
    ${el(200, 232, 190, 26, '#2b2740', .6)}
    ${ground('#1f1c30')}`),

  church: () => svg(P.gold, '#3d2a18', '#ffe9b0', `
    ${r(92, 128, 150, 84, '#3d2a18')}
    ${p('M92 128 L167 82 L242 128 Z', '#3d2a18')}
    ${r(258, 82, 42, 130, '#3d2a18')}${p('M258 82 L279 54 L300 82 Z', '#3d2a18')}
    ${c(279, 112, 9, '#ffe9b0', .45)}
    ${p('M152 162 q15 -22 30 0 v50 h-30 z', '#ffe9b0', .35)}
    ${ground('#2c1d10')}`),

  castle: () => svg(P.dusk, '#241a33', '#ffcf9a', `
    ${r(70, 140, 260, 72, '#241a33')}
    ${[70, 140, 260, 306].map(x => r(x, 106, 34, 106, '#241a33')).join('')}
    ${Array.from({ length: 13 }, (_, i) => r(70 + i * 20, 132, 11, 12, '#241a33')).join('')}
    ${[84, 154, 274, 320].map(x => r(x, 128, 8, 16, '#ffcf9a', .3)).join('')}
    ${p('M186 168 q14 -20 28 0 v44 h-28 z', '#ffcf9a', .32)}
    ${ground('#180f24')}`),

  tower: () => svg(P.day, '#3b3225', '#fff0c6', `
    ${p('M168 60 l70 6 l-8 150 l-70 -6 z', '#3b3225')}
    ${[0, 1, 2, 3, 4, 5].map(i => p(`M${167 - i * 1} ${76 + i * 24} l70 6 v5 l-70 -6 z`, '#fff0c6', .25)).join('')}
    ${r(96, 150, 60, 62, '#3b3225')}${p('M96 150 q30 -40 60 0 z', '#3b3225')}
    ${ground('#6f8f4a')}`),

  gallery: () => svg(P.night, '#1b1638', '#ffe6a8', `
    ${p('M60 118 q140 -66 280 0 v94 H60 Z', '#1b1638')}
    ${Array.from({ length: 11 }, (_, i) => r(62 + i * 27, 84, 2, 44, '#ffe6a8', 'opacity=".3"')).join('')}
    ${p('M60 118 q140 -66 280 0', 'none')}
    ${columns(70, 150, 8, 14, 62, 26, '#120e2a')}
    ${[86, 126, 166, 246, 286, 326].map(x => c(x, 166, 7, '#ffe6a8', .6)).join('')}
    ${ground('#0e0a22')}`),

  museum: () => svg(P.day, '#2e2a3a', '#fff4cd', `
    ${p('M76 118 L200 60 L324 118 Z', '#2e2a3a')}
    ${r(76, 118, 248, 12, '#2e2a3a')}
    ${columns(92, 130, 7, 16, 82, 16, '#2e2a3a')}
    ${r(76, 200, 248, 12, '#2e2a3a')}
    ${ground('#232030')}`),

  artgallery: () => svg(P.rose, '#2a1626', '#ffd9c2', `
    ${r(0, 150, 400, 62, '#2a1626')}
    ${[[52, 60], [140, 96], [252, 78], [330, 54]].map(([x, w], i) =>
      `${r(x, 70 + i % 2 * 10, w, w * 0.72, '#2a1626')}${r(x + 7, 77 + i % 2 * 10, w - 14, w * 0.72 - 14, '#ffd9c2', 'opacity=".35"')}`).join('')}
    ${c(96, 190, 12, '#2a1626')}${c(300, 190, 12, '#2a1626')}
    ${ground('#1c0e1a')}`),

  statue: () => svg(P.stone, '#33241a', '#ffeec4', `
    ${r(148, 190, 104, 22, '#33241a')}
    ${p('M196 62 q16 0 15 18 q-2 16 -12 20 q22 8 24 40 l6 50 h-70 l8 -52 q4 -30 22 -38 q-11 -6 -12 -21 q-1 -17 19 -17 z', '#33241a')}
    ${p('M166 118 q-14 30 -8 62', 'none')}
    ${el(200, 216, 120, 16, '#33241a', .4)}
    ${ground('#25190f')}`),

  ruins: () => svg(P.gold, '#3a2617', '#ffe2a0', `
    ${[54, 108, 162, 250, 306].map((x, i) => r(x, 96 + (i % 3) * 22, 26, 116 - (i % 3) * 22, '#3a2617')).join('')}
    ${r(48, 84, 92, 14, '#3a2617')}
    ${p('M244 96 h74 v14 h-74 z', '#3a2617')}
    ${[60, 114, 168, 256, 312].map(x => r(x, 96, 14, 6, '#ffe2a0', 'opacity=".2"')).join('')}
    ${ground('#2a1a0f')}`),

  stadium: () => svg(P.night, '#141b34', '#dff3ff', `
    ${el(200, 190, 176, 62, '#141b34')}
    ${el(200, 188, 132, 42, '#2f8f4e')}
    ${el(200, 188, 60, 18, '#dff3ff', .2)}
    ${[70, 330].map(x => `${r(x - 3, 62, 6, 76, '#141b34')}${r(x - 26, 50, 52, 18, '#dff3ff')}`).join('')}
    ${ground('#0d1226', 232)}`),

  underground: () => svg(['#1a1424', '#3a2b4a'], '#0e0a16', '#ffcf7a', `
    ${p('M80 220 q120 -190 240 0 z', '#0e0a16')}
    ${p('M120 220 q80 -128 160 0 z', '#3a2b4a')}
    ${p('M158 220 q42 -70 84 0 z', '#6b5687')}
    ${c(200, 150, 6, '#ffcf7a')}${c(200, 150, 16, '#ffcf7a', .25)}
    ${r(196, 156, 8, 26, '#0e0a16')}
    ${ground('#0a0712', 220)}`, { x: 60, y: 46, r: 0 }),

  bridge: () => svg(P.sunset, '#2e1a20', '#ffce7d', `
    ${r(56, 124, 288, 52, '#2e1a20')}
    ${[76, 148, 220, 292].map(x => r(x, 104, 40, 24, '#2e1a20')).join('')}
    ${p('M56 176 q34 34 68 0 z', '#2e1a20')}${p('M156 176 q34 34 68 0 z', '#2e1a20')}${p('M256 176 q34 34 68 0 z', '#2e1a20')}
    ${[86, 158, 230, 302].map(x => r(x, 136, 18, 16, '#ffce7d', 'opacity=".5"')).join('')}
    ${water('#8a4f43', 186)}`),

  fountain: () => svg(P.day, '#2c2b3d', '#fff8dc', `
    ${el(200, 214, 130, 26, '#2c2b3d')}
    ${el(200, 208, 118, 20, '#6fc8de')}
    ${p('M172 200 q28 -104 56 0 z', '#2c2b3d')}
    ${p('M200 92 q-9 30 0 60 q9 -30 0 -60z', '#ffffff', .7)}
    ${[164, 236].map(x => p(`M${x} 118 q-6 24 0 44 q6 -20 0 -44z`, '#ffffff', .5)).join('')}
    ${r(96, 100, 40, 100, '#2c2b3d')}${r(264, 100, 40, 100, '#2c2b3d')}
    ${ground('#232232')}`),

  viewpoint: () => svg(P.sunset, '#301c2c', '#ffd18a', `
    ${[40, 80, 120, 170, 220, 268, 320, 360].map((x, i) =>
      r(x, 130 + (i % 3) * 18, 30, 82 - (i % 3) * 18, '#5b3550')).join('')}
    ${p('M150 118 q26 -40 52 0 v44 h-52z', '#5b3550')}
    ${r(0, 196, 400, 10, '#301c2c')}
    ${Array.from({ length: 15 }, (_, i) => r(10 + i * 27, 196, 5, 34, '#301c2c')).join('')}
    ${ground('#22132038', 230)}`),

  volcano: () => svg(P.warm, '#2b1409', '#ffd07a', `
    ${p('M40 220 L162 74 h76 L360 220 Z', '#2b1409')}
    ${p('M162 74 h76 l-14 16 h-48 z', '#ff7a3d')}
    ${el(200, 72, 40, 12, '#4d2110')}
    ${p('M186 60 q-18 -34 6 -52 q-8 30 16 40 q14 -14 8 -34 q22 34 -2 46 z', '#d8d2cf', .55)}
    ${p('M40 220 L162 74 l10 0 L96 220 Z', '#1c0c05', .5)}
    ${ground('#180a04')}`),

  island: () => svg(P.sea, '#123243', '#fff0b8', `
    ${p('M96 196 q34 -122 92 -128 q54 6 84 128 z', '#123243')}
    ${p('M96 196 q34 -122 92 -128 q10 42 -22 128 z', '#0b2431', .5)}
    ${c(214, 116, 10, '#fff0b8', .35)}
    ${water('#2a8fa8', 196)}`),

  beach: () => svg(P.sea, '#0f3a4d', '#ffe6a1', `
    ${water('#31a8c4', 150)}
    ${r(0, 196, 400, 64, '#f0d29a')}
    ${p('M300 196 v-64', 'none')}
    ${r(298, 132, 5, 66, '#7a4a2a')}
    ${p('M240 138 q60 -46 120 0 z', '#e05a4e')}
    ${p('M240 138 q30 -23 60 -23 v23 z', '#f2f2f2', .55)}
    ${el(120, 214, 34, 9, '#e0bd85')}${el(160, 224, 26, 7, '#e0bd85')}`),

  seafront: () => svg(P.sunset, '#2c1a2e', '#ffd192', `
    ${water('#7a4a63', 172)}
    ${r(0, 160, 400, 14, '#2c1a2e')}
    ${[36, 74].map(x => `${r(x, 108, 5, 54, '#2c1a2e')}${p(`M${x + 2} 106 q-24 -12 -30 6 q22 -6 30 4 q8 -22 32 -12 q-20 -12 -32 2z`, '#2c1a2e')}`).join('')}
    ${p('M280 160 q30 -66 60 0 z', '#3f2440')}
    ${Array.from({ length: 9 }, (_, i) => c(120 + i * 26, 150, 3, '#ffd192', .8)).join('')}
    ${ground('#1d1120', 172)}`),

  street: () => svg(P.warm, '#33190f', '#ffd9a0', `
    ${r(0, 40, 116, 172, '#33190f')}${r(284, 40, 116, 172, '#33190f')}
    ${[[24, 70], [64, 110], [300, 70], [340, 110]].map(([x, y]) => r(x, y, 26, 34, '#ffd9a0', 'opacity=".35"')).join('')}
    ${Array.from({ length: 6 }, (_, i) => `<line x1="116" y1="${64 + i * 26}" x2="284" y2="${56 + i * 26}" stroke="#33190f" stroke-width="2"/>` +
      [0, 1, 2].map(j => r(134 + j * 52, 64 + i * 26, 16, 20, ['#e8e3d8', '#d9738a', '#8fc2d9'][j], 'opacity=".8"')).join('')).join('')}
    ${p('M116 212 L160 120 h80 l44 92 z', '#5c2c19')}
    ${ground('#241009')}`, { x: 200, y: 30, r: 18 }),

  chic: () => svg(P.rose, '#2b1424', '#ffdcc4', `
    ${r(0, 60, 400, 152, '#2b1424')}
    ${[30, 150, 270].map((x, i) => `${p(`M${x} 132 h100 l-10 26 h-80 z`, ['#e0d0c8', '#d99a8a', '#c4b8d9'][i])}
      ${r(x + 14, 158, 72, 54, '#ffdcc4', 'opacity=".28"')}`).join('')}
    ${c(80, 186, 10, '#2b1424')}${c(200, 186, 10, '#2b1424')}${c(320, 186, 10, '#2b1424')}
    ${ground('#1d0d18')}`),

  market: () => svg(P.gold, '#39240f', '#ffe6a8', `
    ${r(0, 176, 400, 36, '#39240f')}
    ${[10, 110, 210, 310].map((x, i) => `
      ${p(`M${x} 130 h84 v14 h-84 z`, '#39240f')}
      ${Array.from({ length: 6 }, (_, j) => p(`M${x + j * 14} 144 q7 14 14 0 z`, ['#e05a4e', '#f2f2f2'][j % 2])).join('')}
      ${r(x + 6, 158, 72, 22, ['#c4693a', '#7a9b4a', '#c9a227', '#a4553a'][i])}
      ${[0, 1, 2, 3].map(k => c(x + 16 + k * 17, 156, 6, ['#e05a4e', '#f2c744', '#7fb069', '#e08a3c'][k])).join('')}`).join('')}
    ${ground('#2a1a0a')}`),

  park: () => svg(P.green, '#1a3320', '#fff3b8', `
    ${r(0, 176, 400, 84, '#3f7a45')}
    ${p('M150 260 q50 -90 100 -84 v84 z', '#356b3b')}
    ${tree(70, 150, 1.5, '#1a3320')}${tree(330, 158, 1.3, '#1a3320')}${tree(200, 138, 1.1, '#1a3320')}
    ${r(0, 200, 400, 6, '#c9a86c', 'opacity=".6"')}
    ${[60, 140, 250, 340].map(x => c(x, 220, 5, '#1a3320', .35)).join('')}`),

  garden: () => svg(P.green, '#1c3a26', '#ffeeb0', `
    ${r(0, 168, 400, 92, '#4a8450')}
    ${cypress(70, 174, 1.6, '#1c3a26')}${cypress(120, 178, 1.3, '#1c3a26')}
    ${cypress(300, 176, 1.5, '#1c3a26')}${cypress(348, 180, 1.2, '#1c3a26')}
    ${[0, 1, 2].map(i => el(200, 190 + i * 22, 120 - i * 28, 10, '#2f5e37')).join('')}
    ${el(200, 168, 26, 10, '#dfe6d0')}${r(196, 140, 8, 30, '#dfe6d0')}`),

  canal: () => svg(P.night, '#181334', '#ffdf9c', `
    ${[10, 60, 110, 250, 300, 350].map((x, i) => `${r(x, 90 + (i % 3) * 16, 44, 92, '#181334')}
      ${[0, 1].map(j => r(x + 8 + j * 20, 104 + (i % 3) * 16, 12, 16, '#ffdf9c', 'opacity=".55"')).join('')}`).join('')}
    ${p('M150 182 q50 -34 100 0 z', '#181334')}
    ${water('#2b2f6b', 182)}
    ${Array.from({ length: 12 }, (_, i) => c(20 + i * 34, 176, 3, '#ffdf9c', .9)).join('')}`),

  lake: () => svg(P.day, '#274a5c', '#fff6cf', `
    ${p('M0 150 L90 62 L160 150 Z', '#3c5f70')}
    ${p('M110 150 L210 46 L310 150 Z', '#274a5c')}
    ${p('M260 150 L340 76 L400 150 Z', '#3c5f70')}
    ${p('M180 78 L210 46 L240 78 Z', '#f2f5f7')}
    ${water('#4a9cbd', 150)}
    ${p('M300 178 h44 l-6 10 h-32 z', '#2a1a12')}`),

  pool: () => svg(P.day, '#1d5f7a', '#fff6cf', `
    ${r(0, 120, 400, 140, '#7ecbe0')}
    ${r(0, 120, 400, 10, '#e8ede6')}
    ${Array.from({ length: 5 }, (_, i) => r(0, 148 + i * 22, 400, 4, '#ffffff', 'opacity=".45"')).join('')}
    ${[70, 200, 330].map(x => `${r(x - 2, 120, 4, 26, '#e8ede6')}${p(`M${x - 12} 146 h24 v5 h-24z`, '#e8ede6')}`).join('')}
    ${r(0, 92, 400, 28, '#2f7a4e')}
    ${[40, 360].map(x => `${r(x - 3, 60, 6, 34, '#8a5a2a')}${c(x, 56, 14, '#3f8f52')}`).join('')}`),

  aquarium: () => svg(P.sea, '#08303f', '#a8f0ff', `
    ${r(0, 0, 400, 260, '#0d5c78', .0)}
    ${[[90, 90, 22], [200, 140, 30], [300, 80, 18], [140, 190, 24], [320, 190, 20]].map(([x, y, s]) =>
      `${p(`M${x} ${y} q${s} ${-s * .6} ${s * 2} 0 q${-s} ${s * .6} ${-s * 2} 0z`, '#ffce6b')}
       ${p(`M${x} ${y} l${-s * .7} ${-s * .5} v${s} z`, '#ffce6b')}`).join('')}
    ${[50, 120, 250, 350].map((x, i) => p(`M${x} 260 q${10 + i * 4} -80 -4 -120 q22 46 12 120z`, '#0b4a3f')).join('')}
    ${Array.from({ length: 14 }, (_, i) => c(30 + i * 27, 40 + (i % 5) * 34, 3 + i % 3, '#a8f0ff', .35)).join('')}
    ${r(0, 236, 400, 24, '#c9b98a')}`, { x: 340, y: 30, r: 0 }),

  festival: () => svg(P.night, '#150f30', '#ffe38a', `
    ${[[90, 70], [220, 50], [310, 92]].map(([x, y]) =>
      `${c(x, y, 4, '#ffe38a')}${Array.from({ length: 12 }, (_, i) => {
        const a = i * Math.PI / 6; const L = 30 + (i % 3) * 10;
        return `<line x1="${x}" y1="${y}" x2="${(x + Math.cos(a) * L).toFixed(1)}" y2="${(y + Math.sin(a) * L).toFixed(1)}" stroke="#ffe38a" stroke-width="2" opacity=".75"/>`;
      }).join('')}`).join('')}
    ${Array.from({ length: 14 }, (_, i) => p(`M${i * 30} 132 l14 0 l-7 16 z`, ['#e05a4e', '#f2c744', '#4ea8c9'][i % 3])).join('')}
    <path d="M0 130 Q200 152 400 130" stroke="#ffe38a" stroke-width="2" fill="none" opacity=".7"/>
    ${[20, 90, 170, 250, 330].map((x, i) => r(x, 170, 54, 42, '#241a45')).join('')}
    ${ground('#0e0922')}`, { x: 360, y: 216, r: 0 }),

  /* ---------- rentals ---------- */
  bike: () => svg(P.fresh, '#12331f', '#fff3b0', `
    ${r(0, 196, 400, 64, '#12331f')}
    <g stroke="#12331f" stroke-width="7" fill="none">
      <circle cx="118" cy="166" r="42"/><circle cx="286" cy="166" r="42"/>
      <path d="M118 166 L176 106 L246 106 L286 166 M176 106 L212 166 L286 166"/>
      <path d="M168 100 h34" stroke-width="6"/><path d="M246 106 l14 -18 h22" stroke-width="6"/>
    </g>
    ${c(118, 166, 7, '#12331f')}${c(286, 166, 7, '#12331f')}
    ${r(0, 208, 400, 4, '#ffffff', 'opacity=".3"')}`),

  boat: () => svg(P.sea, '#0e3346', '#fff2b8', `
    ${p('M96 176 h190 l-24 34 h-142 z', '#f2ece0')}
    ${r(150, 142, 92, 34, '#e6ddcc')}
    ${[160, 186, 212].map(x => r(x, 150, 18, 16, '#4aa8c4')).join('')}
    ${r(238, 116, 5, 60, '#0e3346')}${p('M243 118 h34 l-34 22 z', '#e05a4e')}
    ${water('#2f95b0', 200)}`),

  car: () => svg(P.day, '#2a2a38', '#fff4c8', `
    ${r(0, 200, 400, 60, '#2a2a38')}
    ${p('M62 176 v-42 q0 -34 40 -34 h130 q26 0 40 26 l24 44 h30 q14 0 14 14 v20 h-278z', '#e05a4e')}
    ${[[104, 116], [160, 116], [216, 122]].map(([x, y]) => r(x, y - 4, 44, 34, '#bfe3f0')).join('')}
    ${c(120, 196, 24, '#1b1b26')}${c(120, 196, 10, '#8d8d9c')}
    ${c(280, 196, 24, '#1b1b26')}${c(280, 196, 10, '#8d8d9c')}
    ${r(0, 212, 400, 4, '#ffffff', 'opacity=".3"')}`),

  /* ---------- food ---------- */
  pizza: () => svg(P.plate, '#2e1c10', '#ffd98a', `
    ${table('#5c3a22')}
    ${plate('#2e1c10', '#f4efe4')}
    ${el(200, 186, 88, 21, '#e8c98a')}
    ${el(200, 186, 78, 17, '#d94f3d')}
    ${[[160, 180], [200, 174], [240, 186], [180, 194], [224, 178], [200, 196]].map(([x, y]) => el(x, y, 12, 7, '#f7f3e6')).join('')}
    ${[[172, 190], [214, 182], [196, 178], [230, 192]].map(([x, y]) => el(x, y, 5, 3, '#3f7a35')).join('')}
    ${Array.from({ length: 8 }, (_, i) => `<line x1="200" y1="186" x2="${(200 + Math.cos(i * .785) * 78).toFixed(0)}" y2="${(186 + Math.sin(i * .785) * 17).toFixed(0)}" stroke="#b8442f" stroke-width="1.5" opacity=".5"/>`).join('')}`),

  kebab: () => svg(P.warm, '#33190c', '#ffd08a', `
    ${table('#5c3418')}
    ${r(194, 44, 12, 22, '#33190c')}
    ${p('M170 66 q30 -8 60 0 l14 108 q-44 14 -88 0 z', '#a85e2a')}
    ${[80, 100, 120, 140, 160].map(y => p(`M${172 + (y - 80) * .12} ${y} q28 -6 56 0 q-28 8 -56 0z`, '#8a4820', .55)).join('')}
    ${p('M244 150 l40 12 l-6 14 l-38 -16z', '#e0d3b8')}
    ${plate('#2a1409', '#f4efe4')}
    ${[[160, 190], [200, 194], [240, 190]].map(([x, y]) => el(x, y, 18, 7, '#c47a34')).join('')}
    ${[[176, 184], [222, 186]].map(([x, y]) => el(x, y, 12, 5, '#7fa84a')).join('')}`),

  shawarma: () => svg(P.warm, '#3a2110', '#ffd9a0', `
    ${table('#63401f')}
    ${plate('#2e1809', '#f4efe4')}
    ${p('M136 200 q22 -84 56 -92 q40 -8 62 20 q22 30 -8 74 z', '#e8cf9a')}
    ${p('M160 178 q26 -58 50 -62 q30 -4 40 18', 'none')}
    ${[[176, 156], [200, 148], [224, 160], [190, 172], [214, 178]].map(([x, y]) => el(x, y, 13, 6, '#b5642c')).join('')}
    ${[[168, 168], [206, 160], [230, 172]].map(([x, y]) => el(x, y, 10, 4, '#6f9c46')).join('')}
    ${el(258, 194, 24, 10, '#f0e2c0')}`),

  falafel: () => svg(P.fresh, '#1b3d22', '#ffeaa0', `
    ${table('#3f6b3a')}
    ${plate('#16301b', '#f4efe4')}
    ${p('M130 196 q-6 -70 70 -70 q76 0 70 70 z', '#e8cf9a')}
    ${p('M148 190 q-4 -54 52 -54 q56 0 52 54 z', '#d9b57e')}
    ${[[172, 162], [200, 150], [228, 162], [186, 178], [214, 178]].map(([x, y]) => `${c(x, y, 13, '#6b4a1e')}${c(x - 3, y - 3, 4, '#8a6530', .8)}`).join('')}
    ${[[158, 176], [242, 176], [200, 188]].map(([x, y]) => el(x, y, 12, 5, '#5f9c42')).join('')}
    ${p('M126 150 q-16 30 4 46', 'none')}`),

  curry: () => svg(P.plate, '#2c1a0d', '#ffcf7a', `
    ${table('#5e3a1c')}
    ${p('M112 158 h176 q-8 58 -88 58 q-80 0 -88 -58z', '#f4efe4')}
    ${el(200, 158, 88, 16, '#e8e0d0')}
    ${el(200, 158, 76, 12, '#c4622a')}
    ${[[176, 156], [216, 160], [198, 152]].map(([x, y]) => el(x, y, 12, 5, '#8a3f18')).join('')}
    ${p('M62 178 q34 -34 76 -10 q-30 30 -76 10z', '#e0bd7e')}
    ${p('M296 186 q22 -40 66 -22 q-16 34 -66 22z', '#e0bd7e')}
    ${c(322, 148, 16, '#f2f0e6')}${c(322, 148, 10, '#e8e2d0')}`),

  veg: () => svg(P.fresh, '#153a26', '#ffeeaa', `
    ${table('#2f6b45')}
    ${p('M110 156 h180 q-10 62 -90 62 q-80 0 -90 -62z', '#f4efe4')}
    ${el(200, 156, 90, 16, '#e6e0d2')}
    ${[[168, 150, '#3f8f45'], [200, 144, '#5faa4a'], [232, 152, '#3f8f45'], [184, 158, '#7fbf55'], [216, 158, '#7fbf55']].map(([x, y, f]) => el(x, y, 20, 9, f)).join('')}
    ${[[176, 148], [222, 146], [200, 156]].map(([x, y]) => c(x, y, 7, '#e0523f')).join('')}
    ${[[190, 140], [212, 152]].map(([x, y]) => c(x, y, 5, '#f2b93c')).join('')}
    ${p('M96 138 q-20 24 -6 44 q22 -14 24 -44z', '#4a9c52')}`),

  gelato: () => svg(P.rose, '#3a1626', '#ffe0c4', `
    ${p('M178 152 h44 l-22 84 z', '#d9a25c')}
    ${Array.from({ length: 4 }, (_, i) => `<line x1="${180 + i * 10}" y1="154" x2="${172 + i * 10}" y2="230" stroke="#b8823f" stroke-width="1.5"/>`).join('')}
    ${c(182, 138, 22, '#f2a0b8')}${c(218, 140, 20, '#f7e3a0')}${c(200, 116, 22, '#a8d9c0')}
    ${c(200, 96, 8, '#e0523f')}
    ${el(200, 246, 60, 10, '#3a1626', .35)}`),

  streetfood: () => svg(P.warm, '#341b0c', '#ffd08a', `
    ${table('#5e3618')}
    ${p('M148 120 h104 l-30 106 h-44 z', '#f0e6d2')}
    ${p('M148 120 h104 l-6 20 h-92 z', '#e0d2b8')}
    ${[[176, 112], [200, 104], [224, 114], [188, 124], [212, 122], [200, 132]].map(([x, y]) => el(x, y, 15, 9, '#d9973f')).join('')}
    ${[[182, 118], [216, 110]].map(([x, y]) => el(x, y, 10, 6, '#c47a2a')).join('')}
    ${el(200, 240, 66, 10, '#341b0c', .35)}`),

  /* ---------- added in the expansion ---------- */

  skyline: () => svg(P.dusk, '#1b1338', '#ffd6a8', `
    ${[[40,120],[92,86],[150,110],[250,70],[312,100],[360,130]].map(([x,y],i)=>
      `${r(x,y,44,212-y,'#1b1338')}${Array.from({length:5},(_,k)=>
        [0,1].map(j=>r(x+8+j*20,y+12+k*22,11,13,'#ffd6a8','opacity=".45"')).join('')).join('')}`).join('')}
    ${p('M198 62 h56 v150 h-56z','#14331f')}
    ${Array.from({length:9},(_,i)=>c(204+(i%3)*22,74+Math.floor(i/3)*44,11,'#2f7a45',.9)).join('')}
    ${ground('#120c26')}`),

  cemetery: () => svg(P.stone, '#2e2419', '#ffeccb', `
    ${[36,300].map(x=>cypress(x,168,1.7,'#2e2419')).join('')}
    ${[[96,132],[168,116],[248,128]].map(([x,y])=>
      `${r(x,y,42,80,'#e8e0d0')}${p(`M${x} ${y} q21 -22 42 0 z`,'#e8e0d0')}${r(x+14,y+18,14,18,'#2e2419','opacity=".35"')}`).join('')}
    ${p('M196 84 q14 0 13 15 q-2 13 -10 17 q18 7 20 33 l4 63 h-58 l6 -64 q3 -25 19 -32 q-9 -5 -10 -17 q-1 -15 16 -15z','#d9cfba')}
    ${ground('#241b12')}`),

  steps: () => svg(P.sunset, '#2d1a26', '#ffce8c', `
    ${water('#8a5566',176)}
    ${r(0,150,400,26,'#4a2c40')}
    ${Array.from({length:9},(_,i)=>r(0+i*8,176+i*10,400-i*16,10,i%2?'#3a2130':'#472a3c')).join('')}
    ${[26,360].map(x=>`${r(x,120,18,90,'#2d1a26')}${r(x+3,132,12,16,'#ffce8c','opacity=".4"')}`).join('')}
    ${p('M60 260 q40 -70 80 -96','none')}
    ${el(200,254,150,12,'#241420',.5)}`),

  rooftop: () => svg(P.gold, '#33220f', '#ffe6ae', `
    ${p('M140 116 q60 -74 120 0 z','#33220f')}
    ${c(200,84,8,'#ffe6ae',.5)}
    ${r(132,116,136,54,'#33220f')}
    ${[70,300].map(x=>r(x,140,54,32,'#4a3218')).join('')}
    ${r(0,186,400,74,'#241706')}
    ${[[54,196],[150,196],[250,196],[330,196]].map(([x,y])=>`${r(x,y,54,6,'#6b4a24')}${r(x+22,y+6,10,22,'#6b4a24')}`).join('')}
    ${[[70,178],[266,178]].map(([x,y])=>c(x,y,11,'#f4efe4')).join('')}`),

  metro: () => svg(['#08203f','#1f6fa8'], '#061831', '#9fe6ff', `
    ${p('M60 260 q140 -240 280 0 z','#0d3f70',.85)}
    ${Array.from({length:7},(_,i)=>p(`M${86+i*4} 260 q${114-i*8} ${-196+i*22} ${228-i*8} 0 z`,i%2?'#12558f':'#1a6fae',.55)).join('')}
    ${Array.from({length:26},(_,i)=>c(40+(i*53)%330,40+(i*67)%180,3+(i%3),'#9fe6ff',.5)).join('')}
    ${r(150,196,100,64,'#061831')}
    ${Array.from({length:6},(_,i)=>r(160,202+i*10,80,4,'#9fe6ff','opacity=".35"')).join('')}`, {x:200,y:26,r:0}),

  mural: () => svg(P.warm, '#301709', '#ffd9a0', `
    ${r(0,40,400,172,'#5c3a20')}
    ${r(46,56,150,150,'#2f5f9c')}
    ${c(121,102,30,'#e8c9a0')}${p('M121 132 q-34 8 -40 74 h80 q-6 -66 -40 -74z','#f2f2f2')}
    ${r(106,140,30,26,'#3ba05e')}
    ${[[236,70],[236,124],[236,178]].map(([x,y])=>r(x,y,120,40,'#7a4a28')).join('')}
    ${[[248,78],[300,78],[248,132],[300,132],[248,186],[300,186]].map(([x,y])=>r(x,y,34,24,'#ffd9a0','opacity=".55"')).join('')}
    ${ground('#241105')}`, {x:360,y:30,r:14}),

  kayak: () => svg(P.sea, '#0d3648', '#fff0b4', `
    ${water('#2f9cba',162)}
    ${p('M86 200 q114 -34 228 0 q-114 26 -228 0z','#ff7a3d')}
    ${p('M120 196 q80 -20 160 0 q-80 14 -160 0z','#d95a24')}
    ${c(200,164,15,'#f2d9b8')}${p('M186 178 q14 -8 28 0 l6 22 h-40z','#2f6f8f')}
    <line x1="140" y1="150" x2="262" y2="188" stroke="#e8e0cc" stroke-width="6" stroke-linecap="round"/>
    ${p('M132 142 l18 6 l-6 16 l-18 -8z','#e8e0cc')}${p('M270 194 l-18 -6 l6 -16 l18 8z','#e8e0cc')}
    ${[40,330].map((x,i)=>el(x,214+i*10,40,7,'#ffffff',.25)).join('')}`),

  pedalboat: () => svg(P.sea, '#10404f', '#fff2b8', `
    ${water('#3aa8c4',176)}
    ${p('M96 190 q104 -22 208 0 q-104 22 -208 0z','#f2f0e6')}
    ${r(140,150,120,40,'#ffd45c')}
    ${p('M136 150 h128 l-12 -22 h-104z','#e05a4e')}
    ${[168,232].map(x=>c(x,168,13,'#2f6f8f')).join('')}
    ${c(200,206,16,'#d9d2c4',.8)}
    ${Array.from({length:6},(_,i)=>`<line x1="${186+i*6}" y1="196" x2="${186+i*6}" y2="216" stroke="#b8b0a0" stroke-width="2"/>`).join('')}`),

  sailboat: () => svg(P.sunset, '#2a1730', '#ffce7d', `
    ${water('#7a4a63',186)}
    ${r(206,44,5,140,'#2a1730')}
    ${p('M202 52 q-64 96 -74 128 h74z','#f4efe4')}
    ${p('M214 62 q52 78 62 118 h-62z','#e8dcc8')}
    ${p('M104 184 h198 l-26 30 h-146z','#2a1730')}
    ${Array.from({length:5},(_,i)=>r(30+i*80,226+(i%2)*10,50,3,'#ffffff','opacity=".3" rx="2"')).join('')}`),

  ferry: () => svg(P.day, '#20384a', '#fff6cf', `
    ${p('M0 150 L70 96 L140 150 Z','#3f6478',.8)}
    ${p('M250 150 L320 88 L400 150 Z','#3f6478',.8)}
    ${water('#4aa8c4',166)}
    ${p('M70 176 h250 l-30 40 h-196z','#f2f0e6')}
    ${r(110,140,170,36,'#e6e0d2')}
    ${Array.from({length:8},(_,i)=>r(120+i*19,148,12,16,'#3aa0c0')).join('')}
    ${r(150,116,70,24,'#f2f0e6')}${r(262,110,10,30,'#e05a4e')}
    ${Array.from({length:5},(_,i)=>r(24+i*74,232+(i%2)*8,52,3,'#ffffff','opacity=".28" rx="2"')).join('')}`),

  grotto: () => svg(['#04141f','#0a3350'], '#020c14', '#5fe8ff', `
    ${r(0,0,400,260,'#062338')}
    ${p('M0 0 h400 v96 q-100 46 -200 30 q-100 -16 -200 26z','#020c14')}
    ${p('M0 260 h400 v-70 q-100 -40 -200 -22 q-100 18 -200 -14z','#020c14')}
    ${el(200,150,150,54,'#1fd0ff',.35)}${el(200,150,96,34,'#7ff2ff',.45)}
    ${Array.from({length:10},(_,i)=>r(20+i*38,146+(i%3)*10,26,3,'#bff8ff','opacity=".5" rx="2"')).join('')}
    ${p('M132 138 q68 -16 136 0 q-68 12 -136 0z','#f2efe4')}`, {x:200,y:150,r:0}),

  thermal: () => svg(P.fresh, '#17402c', '#ffeeb2', `
    ${r(0,120,400,140,'#2f6b4a')}
    ${[[200,178,110,34],[120,138,64,20],[300,142,58,18]].map(([x,y,rx,ry])=>
      `${el(x,y,rx+8,ry+7,'#e8e0cc')}${el(x,y,rx,ry,'#4fc8d0')}${el(x,y,rx*.6,ry*.55,'#8fe8e4',.7)}`).join('')}
    ${[150,200,250].map((x,i)=>p(`M${x} 150 q-10 -26 4 -44 q-12 24 6 40z`,'#ffffff',.4)).join('')}
    ${[40,360].map(x=>`${r(x-3,80,6,44,'#7a5a2a')}${c(x,72,18,'#3f8f52')}`).join('')}
    ${cypress(70,132,1.1,'#17402c')}${cypress(330,136,1,'#17402c')}`),

  vespa: () => svg(P.warm, '#3a2312', '#ffdca0', `
    ${r(0,196,400,64,'#3a2312')}
    ${c(112,178,34,'#1c1c22')}${c(112,178,13,'#c8c4b8')}
    ${c(292,178,34,'#1c1c22')}${c(292,178,13,'#c8c4b8')}
    ${p('M96 178 q-6 -54 34 -60 q22 -4 30 -22 h44 q10 30 46 34 q48 6 56 48 h-58 q-12 -26 -40 -26 q-30 0 -40 26z','#e0dcd0')}
    ${p('M160 96 h46 q10 24 34 30 l-8 20 q-38 -8 -50 -32 h-22z','#c8c2b4')}
    ${r(150,88,60,14,'#5c3a1c')}
    <line x1="176" y1="96" x2="150" y2="66" stroke="#3a2312" stroke-width="7" stroke-linecap="round"/>
    <line x1="126" y1="60" x2="176" y2="66" stroke="#3a2312" stroke-width="7" stroke-linecap="round"/>
    ${r(0,208,400,4,'#ffffff','opacity=".25"')}`),
};

/* fallback for any scene key that has no drawing */
SCENES.default = SCENES.museum;

const posterCache = new Map();
function posterFor(scene) {
  const key = SCENES[scene] ? scene : 'default';
  if (!posterCache.has(key)) posterCache.set(key, SCENES[key]());
  return posterCache.get(key);
}

/* ── real photos, fetched at runtime ───────────────────────────── */
const PHOTO_TTL = 30 * 24 * 3600 * 1000;
const photoMem = new Map();

function cachedPhoto(title) {
  if (photoMem.has(title)) return photoMem.get(title);
  try {
    const raw = localStorage.getItem('wikiphoto:' + title);
    if (!raw) return undefined;
    const { src, ts } = JSON.parse(raw);
    if (Date.now() - ts > PHOTO_TTL) return undefined;
    photoMem.set(title, src);
    return src;
  } catch { return undefined; }
}

async function fetchPhoto(title) {
  const hit = cachedPhoto(title);
  if (hit !== undefined) return hit;
  try {
    const res = await fetch(
      'https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title),
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) throw new Error(res.status);
    const json = await res.json();
    let src = json.thumbnail && json.thumbnail.source;
    if (src) src = src.replace(/\/\d+px-/, '/960px-');       // ask for a bigger render
    else if (json.originalimage) src = json.originalimage.source;
    const value = src || null;
    photoMem.set(title, value);
    try { localStorage.setItem('wikiphoto:' + title, JSON.stringify({ src: value, ts: Date.now() })); } catch {}
    return value;
  } catch {
    photoMem.set(title, null);                                // offline / blocked — keep the poster
    return null;
  }
}

/*
 * Attach to a .thumb element: draws the poster immediately, then lazily
 * upgrades to a photograph when the card scrolls into view.
 */
const lazyObserver = new IntersectionObserver(entries => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    lazyObserver.unobserve(e.target);
    upgradeToPhoto(e.target);
  }
}, { rootMargin: '400px' });

async function upgradeToPhoto(node) {
  const title = node.dataset.wiki;
  if (!title || node.dataset.loaded) return;
  node.dataset.loaded = '1';
  const src = await fetchPhoto(title);
  if (!src) return;
  const img = new Image();
  img.decoding = 'async';
  img.alt = node.dataset.alt || '';
  img.className = 'thumb-photo';
  img.onload = () => { node.appendChild(img); requestAnimationFrame(() => img.classList.add('in')); };
  img.onerror = () => {};
  img.src = src;
}

function mountThumb(node, { scene, wiki, alt }) {
  // insert, never replace — the thumb already holds badges and the save button
  node.insertAdjacentHTML('afterbegin', posterFor(scene));
  node.dataset.alt = alt || '';
  if (wiki) { node.dataset.wiki = wiki; lazyObserver.observe(node); }
}
