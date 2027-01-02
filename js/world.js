/* Hunting Master: the hunting grounds. Builds terrain, plants, light and weather for
   the camp and the first four tours (lands.js has the others), and answers "what is at x, z?" for everything else.
   No drawing code here, so the same file runs in tests without a screen. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M;
  const TAU = Math.PI * 2;
  const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
  const F = a => new Float32Array(a);

  /* ---------------- the five places ---------------- */
  const BIOMES = {
    camp: {
      seed: 4021, water: 0, spawn: [0, -30, 0],
      height(x, z, n) {
        let h = 3.2 + 5.5 * n.fbm(x * .008, z * .008, 4) + 1.1 * n.fbm(x * .035, z * .035, 3);
        const lake = Math.hypot(x * .72 - 6, z - 46) + n.fbm(x * .03, z * .03, 3) * 12;
        h = M.lerp(-3.4, h, M.smooth(30, 52, lake));
        const site = Math.hypot(x, z + 17);
        h = M.lerp(1.55 + .12 * n.n2(x * .2, z * .2), h, M.smooth(10, 26, site));
        h += M.smooth(95, 190, Math.hypot(x, z)) * 17 * (.6 + .5 * n.n2(x * .012, z * .012));
        return h;
      },
      dirt: (x, z, n) => M.smooth(9, 4.5, Math.hypot(x, z + 16) + n.n2(x * .5, z * .5) * 2.5),
      grass: (x, z, n) => .82 + .5 * n.fbm(x * .05, z * .05, 3) - .95 * M.smooth(9, 5, Math.hypot(x, z + 16)),
      /* three trunks to sit on round the fire, and the block for the chest */
      marks: [{ k: 'log', shape: 'log', x: 1.1, z: -12.45, s: .82, yaw: 1.571 }, { k: 'log', shape: 'log', x: -1.15, z: -14.9, s: .76, yaw: 3.071 }, { k: 'log', shape: 'log', x: 3.35, z: -14.9, s: .76, yaw: .071 }, { k: 'block', x: 2.55, z: -18.4 }],
      trees: { gap: 6.4, dens: (x, z, n) => .5 + n.fbm(x * .018, z * .018, 3) * 1.3 - M.smooth(25, 13, Math.hypot(x, z + 17)) * 3 - M.smooth(16, 4, Math.abs(x - 2)) * M.smooth(-30, 10, z) * 2, kinds: [['pine', 4], ['pineB', 4], ['birch', 2.2], ['maple', 2.4], ['oak', 1]] },
      plants: [['bush', 130, .7, 1.2], ['bushRed', 90, .7, 1.2], ['fern', 500, .7, 1.4], ['fernGold', 380, .7, 1.4], ['flower', 260, .8, 1.3], ['rock', 90, .4, 1.3], ['boulder', 16, .6, 1.2], ['log', 12, .8, 1.1], ['stump', 16, .8, 1.1]],
      shore: [['reed', 110, .8, 1.25]],
      far: { rings: [{ d: 230, w: 190, h: 62, f: 1.3, a: '#2c3f36', b: '#3f5444', haze: .3, pow: 1.3 }, { d: 420, w: 330, h: 235, f: 1.9, a: '#48505e', b: '#6f7684', top: '#e9e4e4', line: .5, haze: .44, pow: 1.5 }], gap: .12 },
      env: {
        sun: [.16, .17, .97], sunCol: [2.7, 1.3, .55], sky: [.3, .33, .5], gnd: [.15, .12, .1],
        fogCol: [.29, .22, .27], fogSun: [1.0, .46, .22], fog: [.0046, 0, .06, 1],
        skyTop: [.06, .11, .3], skyMid: [.4, .24, .3], skyP: [5.5, 5, .2, 0],
        cloud: [.45, .9, .12, .0016], cloudLit: [1.25, .6, .36], cloudDark: [.26, .2, .33],
        ground: ['#728440', '#a08c48', '#6d543c', '#7b7a72', '#5a5a55', '#6a5b45', '#ffffff'], terr: [0, 0, 0, .7],
        grass: [40, .5, .13], tip: '#e2bd58', sway: [.8, .6, .5, .8],
        shallow: [.13, .16, .13], deep: [.02, .045, .055], clarity: .8,
        amb: [{ p: [26, .12, .05, 2], n: 150, a: [2.6, 1.7, .55], b: [2, 1.8, .7] }, { p: [30, .5, .055, 0], n: 80, a: [1.6, .55, .14], b: [1.5, .95, .25] }],
        grade: [1.08, 1.18, 1.12, .34], lift: [.012, .006, .03], gain: [1.03, 1, .97], rays: .26, bloom: .26, cut: 1.25
      }
    },
    forest: {
      seed: 1187, water: 0, spawn: [0, -128, 0],
      height(x, z, n) {
        let h = 4.2 + 9 * n.fbm(x * .0068, z * .0068, 4) + 1.5 * n.fbm(x * .03, z * .03, 3);
        h = Math.max(h, .7 + .4 * n.n2(x * .02, z * .02));
        for (const l of [[46, 24, 31, 2.6], [-74, -34, 22, 2.2]]) { const d = Math.hypot(x - l[0], z - l[1]) + n.fbm(x * .04, z * .04, 3) * 11; h = M.lerp(-l[3], h, M.smooth(l[2] * .62, l[2] * 1.35, d)); }
        const p = M.smooth(.09, .02, Math.abs(n.fbm(x * .0085 + 40, z * .0085, 2)));
        h -= p * .28;
        return h + M.smooth(145, 190, Math.hypot(x, z)) * 20;
      },
      dirt: (x, z, n) => M.smooth(.052, .014, Math.abs(n.fbm(x * .0085 + 40, z * .0085, 2))),
      grass: (x, z, n) => .78 + .75 * n.fbm(x * .04, z * .04, 3),
      trees: { gap: 7.2, dens: (x, z, n) => .5 + n.fbm(x * .014, z * .014, 3) * 1.75, kinds: [['pine', 3.6], ['pineB', 3], ['maple', 2.8], ['oak', 1.8], ['birch', 2.6]] },
      plants: [['bush', 260, .7, 1.3], ['bushRed', 180, .7, 1.3], ['fern', 950, .7, 1.5], ['fernGold', 700, .7, 1.5], ['flower', 300, .8, 1.3], ['rock', 170, .4, 1.4], ['boulder', 34, .5, 1.3], ['log', 38, .8, 1.15], ['stump', 34, .8, 1.15]],
      shore: [['reed', 130, .8, 1.25], ['lily', 46, .8, 1.5]],
      far: { rings: [{ d: 215, w: 170, h: 70, f: 1.5, a: '#4a5b3b', b: '#76703c', haze: .36, pow: 1.2 }, { d: 390, w: 330, h: 175, f: 1.7, a: '#5a6b70', b: '#7f8b8c', top: '#dfe3e4', line: .62, haze: .52, pow: 1.5 }] },
      env: {
        sun: [.52, .4, .76], sunCol: [2.95, 2.05, 1.15], sky: [.29, .37, .5], gnd: [.15, .13, .08],
        fogCol: [.33, .4, .4], fogSun: [1.15, .78, .42], fog: [.0062, 0, .05, 1],
        skyTop: [.07, .18, .42], skyMid: [.32, .45, .56], skyP: [5, 8, 0, 0],
        cloud: [.47, .85, .13, .002], cloudLit: [1.1, .93, .75], cloudDark: [.34, .4, .5],
        ground: ['#6a8440', '#93904a', '#765c42', '#8a897f', '#62635c', '#6b5c43', '#ffffff'], terr: [0, 0, 0, .7],
        grass: [40, .5, .13], tip: '#ead07a', sway: [.8, .6, .55, .9],
        shallow: [.12, .18, .13], deep: [.02, .06, .06], clarity: .9,
        amb: [{ p: [34, .75, .06, 0], n: 190, a: [1.7, .62, .14], b: [1.6, 1.05, .25] }, { p: [16, .03, .018, 1], n: 160, a: [1.2, 1, .7], b: [1.1, .95, .7] }],
        grade: [1.05, 1.14, 1.09, .34], lift: [.006, .01, .02], gain: [1.02, 1, .96], rays: .36, bloom: .34, cut: 1.35
      }
    },
    canyon: {
      seed: 2210, water: 0, spawn: [0, -124, 0],
      height(x, z, n) {
        let h = 2.2 + 3 * n.fbm(x * .012, z * .012, 3) + .7 * n.fbm(x * .05, z * .05, 3);
        h = Math.max(h, .8);
        const s = M.smooth(16, 36, Math.hypot(x, z + 124)) * M.smooth(12, 34, Math.hypot(x - 18, z - 6));
        const m = n.fbm(x * .0105 + 9, z * .0105 + 3, 4) + .05 * n.n2(x * .07, z * .07);
        h += (M.smooth(.14, .185, m) * 8.5 + M.smooth(.27, .31, m) * 8 + M.smooth(.38, .41, m) * 6) * s;
        const d = Math.hypot(x - 18, z - 6) + n.fbm(x * .05, z * .05, 3) * 8;
        h = M.lerp(-1.7, h, M.smooth(9, 21, d));
        const e = Math.hypot(x, z) + n.fbm(x * .03, z * .03, 3) * 18;
        return h + M.smooth(148, 158, e) * 13 + M.smooth(166, 174, e) * 12;
      },
      dirt: (x, z, n) => .25 + .9 * n.fbm(x * .02, z * .02, 3) + M.smooth(.05, .012, Math.abs(n.fbm(x * .009 + 40, z * .009, 2))),
      grass: (x, z, n) => .12 + .9 * n.fbm(x * .035, z * .035, 3) + .7 * M.smooth(34, 18, Math.hypot(x - 18, z - 6)),
      trees: { gap: 11, dens: (x, z, n) => .32 + n.fbm(x * .02, z * .02, 3) * .9, kinds: [['saguaro', 5], ['dead', 1.3], ['hoodoo', .8]] },
      plants: [['pear', 230, .7, 1.4], ['sage', 520, .7, 1.4], ['dry', 900, .8, 1.5], ['flowerRed', 240, .8, 1.3], ['redrock', 330, .35, 1.7], ['redrock', 40, 1.6, 2.8], ['hoodoo', 14, .7, 1.1]],
      shore: [['reed', 46, .7, 1.1]],
      far: { rings: [{ d: 225, w: 90, h: 78, f: 2.2, a: '#9a4a2c', b: '#c97a4a', haze: .24, mesa: true, pow: 1 }, { d: 400, w: 160, h: 140, f: 1.7, a: '#9d5a3e', b: '#d19a70', haze: .46, mesa: true, pow: 1 }] },
      env: {
        sun: [-.62, .5, .6], sunCol: [3.1, 2.15, 1.25], sky: [.3, .38, .56], gnd: [.32, .18, .1],
        fogCol: [.6, .42, .3], fogSun: [1.2, .78, .46], fog: [.0034, 0, .03, 1],
        skyTop: [.04, .15, .42], skyMid: [.27, .44, .62], skyP: [6, 9, 0, 0],
        cloud: [.56, .75, .1, .0014], cloudLit: [1.3, 1.1, .92], cloudDark: [.5, .44, .48],
        ground: ['#d0ac72', '#bf8c5a', '#bd7a50', '#cf7f50', '#9a4e34', '#8d6a48', '#ffffff'], terr: [0, 1, 0, .74], cliff: [2, .3, 1.4, .6],
        grass: [44, .36, .12], tip: '#f0d58c', sway: [1, .2, .6, 1], grassK: .6,
        shallow: [.16, .22, .17], deep: [.03, .1, .1], clarity: 1.1,
        amb: [{ p: [30, .02, .03, 1], n: 300, a: [1.5, 1, .6], b: [1.2, .8, .5] }],
        grade: [1, 1.14, 1.1, .32], lift: [.015, .006, .0], gain: [1.03, 1, .95], rays: .26, bloom: .3, cut: 1.5
      }
    },
    swamp: {
      seed: 3377, water: 0, spawn: [0, -122, 0],
      height(x, z, n) {
        let h = .55 + 3.3 * n.fbm(x * .0135, z * .0135, 4) + .55 * n.fbm(x * .06, z * .06, 3);
        h = h < 0 ? Math.max(h * 1.1, -.72 + .1 * n.n2(x * .1, z * .1)) : h;
        for (const l of [[34, -18, 19], [-52, 38, 24], [58, 74, 20]]) { const d = Math.hypot(x - l[0], z - l[1]) + n.fbm(x * .05, z * .05, 3) * 10; h = M.lerp(-2.4, h, M.smooth(l[2] * .5, l[2] * 1.15, d)); }
        h = M.lerp(1.1, h, M.smooth(8, 22, Math.hypot(x, z + 122)));
        return h + M.smooth(146, 190, Math.hypot(x, z)) * 7;
      },
      dirt: (x, z, n) => .5 + .8 * n.fbm(x * .03, z * .03, 3),
      grass: (x, z, n, h) => .62 + .7 * n.fbm(x * .05, z * .05, 3) + M.smooth(1.2, .1, h) * .3,
      trees: { gap: 8.2, wade: -1.5, dens: (x, z, n) => .52 + n.fbm(x * .017, z * .017, 3) * 1.5, kinds: [['cypress', 6], ['swampDead', 2]] },
      plants: [['bush', 300, .7, 1.4], ['fern', 1300, .8, 1.7], ['log', 48, .8, 1.2], ['stump', 36, .8, 1.2], ['rock', 60, .4, 1], ['flower', 120, .8, 1.2]],
      shore: [['reed', 620, .8, 1.35], ['lily', 230, .8, 1.7]],
      far: { rings: [{ d: 205, w: 60, h: 26, f: 6, a: '#23302c', b: '#3a4a3e', haze: .42, pow: .5 }, { d: 330, w: 80, h: 34, f: 4, a: '#38444a', b: '#53606a', haze: .66, pow: .5 }] },
      env: {
        sun: [.7, .19, .68], sunCol: [2.5, 1.05, .44], sky: [.24, .3, .42], gnd: [.07, .1, .09],
        fogCol: [.13, .19, .235], fogSun: [1.05, .48, .25], fog: [.0105, 0, .16, 1],
        skyTop: [.03, .05, .15], skyMid: [.2, .17, .29], skyP: [5, 6, .5, 0],
        cloud: [.44, .8, .12, .0012], cloudLit: [.85, .38, .3], cloudDark: [.12, .12, .22],
        ground: ['#6c8242', '#807a40', '#594a37', '#66665c', '#46473f', '#3b3527', '#ffffff'], terr: [0, 0, 0, .62],
        grass: [38, .7, .13], tip: '#a9ad5c', sway: [.5, .85, .3, .5],
        shallow: [.1, .13, .09], deep: [.012, .03, .028], clarity: 1.8,
        amb: [{ p: [30, -.02, .075, 2], n: 420, a: [1.4, 2.4, .5], b: [2.4, 2, .5] }, { p: [18, .02, .02, 1], n: 120, a: [.6, .6, .6], b: [.8, .6, .5] }],
        grade: [1.15, 1.12, 1.08, .4], lift: [.005, .018, .035], gain: [1.02, 1, .98], rays: .4, bloom: .5, cut: 1.0
      }
    },
    peak: {
      seed: 5150, water: 0, spawn: [0, -126, 0],
      height(x, z, n) {
        let h = 5.5 + 15 * n.fbm(x * .0072, z * .0072, 4) + 9 * Math.pow(n.ridge(x * .0062 + 3, z * .0062, 3), 2.2) - 2.5 + 1.1 * n.fbm(x * .035, z * .035, 3);
        h = Math.max(h, .8 + .3 * n.n2(x * .03, z * .03));
        const d = Math.hypot((x + 12) * .8, z - 12) + n.fbm(x * .03, z * .03, 3) * 14;
        h = M.lerp(-2, h, M.smooth(26, 50, d));
        h = M.lerp(4.5, h, M.smooth(8, 30, Math.hypot(x, z + 126)));
        return h + M.smooth(142, 190, Math.hypot(x, z)) * 34;
      },
      dirt: () => 0,
      grass: (x, z, n) => -.12 + .7 * n.fbm(x * .05, z * .05, 3),
      trees: { gap: 7.6, dens: (x, z, n) => .4 + n.fbm(x * .015, z * .015, 3) * 1.75, kinds: [['spruce', 6], ['pineB', 3], ['dead', .8]] },
      plants: [['snowbush', 300, .7, 1.3], ['straw', 520, .8, 1.4], ['rock', 220, .5, 1.7], ['icerock', 56, .5, 1.5], ['log', 26, .8, 1.1], ['stump', 26, .8, 1.1]],
      shore: [],
      far: { rings: [{ d: 215, w: 200, h: 120, f: 1.7, a: '#5a6a86', b: '#8fa1bd', top: '#dfe9f6', line: .2, haze: .18, pow: 1.3 }, { d: 420, w: 330, h: 310, f: 1.9, a: '#55627c', b: '#7e8dab', top: '#e6effa', line: .28, haze: .36, pow: 1.4 }] },
      env: {
        sun: [-.5, .36, .72], sunCol: [.95, .9, 1.12], sky: [.17, .25, .46], gnd: [.12, .16, .27],
        fogCol: [.1, .17, .3], fogSun: [.42, .38, .46], fog: [.0056, 0, .035, 1],
        skyTop: [.008, .018, .065], skyMid: [.05, .1, .21], skyP: [4.2, 5, .95, .85],
        cloud: [.55, .5, .1, .002], cloudLit: [.24, .27, .36], cloudDark: [.05, .07, .14],
        ground: ['#8a8f86', '#767d78', '#6e6a62', '#707a88', '#4e5866', '#8794a6', '#ffffff'], terr: [1, 0, 0, .66],
        grass: [40, .34, .12], tip: '#d8cfae', sway: [.9, -.4, .7, 1.2], grassK: .4,
        shallow: [.32, .5, .64], deep: [.1, .22, .34], ice: true,
        amb: [{ p: [24, 1.15, .035, 3], n: 900, a: [.95, 1.02, 1.2], b: [.8, .9, 1.15] }],
        grade: [1.14, 1.08, 1.08, .36], lift: [.004, .012, .035], gain: [.99, 1, 1.03], rays: .22, bloom: .5, cut: 1.1
      }
    }
  };
  /* for walking and for what animals can see past: trunk radius and solid height as a plain upright cylinder, and the
     hiding value of each plant. Shots don't use these. They meet the shapes on screen, see trace() */
  const SOLID = { pine: [.26, 8], pineB: [.3, 10], spruce: [.22, 6.5], maple: [.3, 5], oak: [.42, 6], birch: [.17, 6], dead: [.24, 5], swampDead: [.27, 5.5], cypress: [.76, 11], saguaro: [.33, 5], hoodoo: [1.55, 8.3], rock: [.85, .8], boulder: [2.1, 2.5], redrock: [1.05, .95], icerock: [1.3, 2.4], stump: [.4, .5] };
  const STONE = { rock: 1, boulder: 1, redrock: 1, icerock: 1, hoodoo: 1 };
  const COVER = { bush: 1.35, bushRed: 1.3, sage: 1, snowbush: 1.1, reed: 1.3, fern: .8, fernGold: .8, pear: .9, dry: .7 };

  /* plants that catch at a hunter's legs: how far each one reaches at its usual size, whether it is
     a cactus, and whether it is too solid to push through */
  /* landmarks are too large for one cylinder: a list of them, each [x, z, radius, foot, top] in the model's own space */
  const HULL = {};
  /* how wide a shadow each one bakes into the ground */
  const BIG = { pine: 2.6, pineB: 2.3, spruce: 1.9, maple: 3.3, oak: 4, birch: 2.2, cypress: 3.4, hoodoo: 2, boulder: 2.3, saguaro: .5, dead: .9, swampDead: 1 };
  /* floors made of stone: everyone walks on top of them */
  const DECK = {};
  /* stones whose posts are found from their shape, see posts() */
  const FIT = { boulder: 1, hoodoo: 1, icerock: 1 };
  /* where a log touches the ground, along its underside */
  const LIES = [-1.55, -.8, 0, .8, 1.6].map(z => [0, -.06, z]);
  HM.lands = { BIOMES, SOLID, STONE, COVER, HULL, BIG, DECK, FIT };
  const SNAG = HM.lands.SNAG = { bush: [.95, 0, 0], bushRed: [.9, 0, 0], sage: [.72, 0, 0], snowbush: [.8, 0, 0], pear: [.6, 1, 0], saguaro: [.42, 1, 1] };

  /* ---------------- feet and shoulders against stone ---------------- */
  const STEP = .5, CLIMB = .76;      /* how high a stone one can step onto, and how high a block of a terrace one can climb */
  /* the faces of a model sorted into small squares seen from above, so that a foot only meets the few beside it */
  function squares(m) {
    if (m.sq) return m.sq;
    const T = m.t, K = M.clamp(Math.ceil(m.r * 4), 4, 44), c = m.r * 2.002 / K, L = Array.from({ length: K * K }, () => []), at = v => M.clamp(Math.floor((v + m.r) / c), 0, K - 1);
    for (let k = 0; k < T.length; k += 9) {
      const i0 = at(Math.min(T[k], T[k + 3], T[k + 6])), i1 = at(Math.max(T[k], T[k + 3], T[k + 6])), j0 = at(Math.min(T[k + 2], T[k + 5], T[k + 8])), j1 = at(Math.max(T[k + 2], T[k + 5], T[k + 8]));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) L[j * K + i].push(k);
    }
    return m.sq = { K, c, L };
  }
  /* the part of a face between two heights, seen from above: its corners go to AX, AZ */
  const AX = new Float64Array(8), AZ = new Float64Array(8);
  function slice(T, k, lo, hi) {
    let n = 0;
    for (let e = 0; e < 9; e += 3) {
      const a = k + e, b = k + (e + 3) % 9, ya = T[a + 1], dy = T[b + 1] - ya; let t0 = 0, t1 = 1;
      if (dy > -1e-9 && dy < 1e-9) { if (ya < lo || ya > hi) continue; } else { const u = (lo - ya) / dy, v = (hi - ya) / dy; t0 = Math.max(0, Math.min(u, v)); t1 = Math.min(1, Math.max(u, v)); if (t0 > t1) continue; }
      AX[n] = T[a] + (T[b] - T[a]) * t0; AZ[n++] = T[a + 2] + (T[b + 2] - T[a + 2]) * t0; AX[n] = T[a] + (T[b] - T[a]) * t1; AZ[n++] = T[a + 2] + (T[b + 2] - T[a + 2]) * t1;
    }
    return n;
  }

  /* Animals are kept out of a large stone by a handful of upright posts, which are quicker to ask than its faces. They are found from its real outline
     between the knee and the chest: again and again the largest circle that still fits into what is left. Each is [x, z, radius, foot, top].
     base: how high on the stone the ground reaches, for those that lie deep in it */
  function posts(m, base) {
    base = M.clamp(Math.round(base || 0), 0, 3); const had = m.posts || (m.posts = {}); if (had[base]) return had[base];
    const c = M.clamp(m.r / 26, .09, .26), R = m.r + c * 2, K = Math.ceil(2 * R / c), full = new Uint8Array(K * K), high = new Float32Array(K * K).fill(-9), T = m.t, at = v => Math.floor((v + R) / c);
    for (let k = 0; k < T.length; k += 9) {
      const e = (a, b) => Math.hypot(T[k + a] - T[k + b], T[k + a + 1] - T[k + b + 1], T[k + a + 2] - T[k + b + 2]), n = Math.ceil(Math.max(e(0, 3), e(3, 6), e(6, 0)) / c * 1.5) + 1;
      for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) { const u = a / n, v = b / n, w = 1 - u - v, y = T[k + 1] * w + T[k + 4] * u + T[k + 7] * v, o = at(T[k + 2] * w + T[k + 5] * u + T[k + 8] * v) * K + at(T[k] * w + T[k + 3] * u + T[k + 6] * v); if (y > high[o]) high[o] = y; if (y > base + .42 && y < base + 1.5) full[o] = 1; }
    }
    /* whatever can't be reached from outside is inside */
    const open = new Uint8Array(K * K), q = [0]; open[0] = 1; while (q.length) { const o = q.pop(), i = o % K, j = (o - i) / K; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b, t = y * K + x; if (x >= 0 && y >= 0 && x < K && y < K && !full[t] && !open[t]) { open[t] = 1; q.push(t); } } }
    /* how far each spot inside is from the outside */
    const d = new Float32Array(K * K); for (let o = 0; o < K * K; o++) d[o] = open[o] ? 0 : 1e9; const low = (o, i, j, a, b, w) => { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < K && y < K) { const v = d[y * K + x] + w; if (v < d[o]) d[o] = v; } };
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const o = j * K + i; low(o, i, j, -1, 0, 1); low(o, i, j, 0, -1, 1); low(o, i, j, -1, -1, 1.414); low(o, i, j, 1, -1, 1.414); } for (let j = K - 1; j >= 0; j--) for (let i = K - 1; i >= 0; i--) { const o = j * K + i; low(o, i, j, 1, 0, 1); low(o, i, j, 0, 1, 1); low(o, i, j, 1, 1, 1.414); low(o, i, j, -1, 1, 1.414); }
    const out = [], left = new Uint8Array(K * K); let n = 0; for (let o = 0; o < K * K; o++) if (!open[o]) { left[o] = 1; n++; } const all = n;
    while (out.length < 30 && n > all * .03) {
      let b = -1, v = 0; for (let o = 0; o < K * K; o++) if (left[o]) { const e = Math.min(d[o], 2.3 / c); if (e > v) { v = e; b = o; } } if (b < 0 || v * c < .1) break;
      const i = b % K, j = (b - i) / K, r = v * c + c * .2, w = Math.ceil(r / c) + 1; let top = 0; for (let y = Math.max(0, j - w); y <= Math.min(K - 1, j + w); y++) for (let x = Math.max(0, i - w); x <= Math.min(K - 1, i + w); x++) { const o = y * K + x, e = Math.hypot(x - i, y - j) * c; if (e > r + c * .5) continue; if (left[o]) { left[o] = 0; n--; } if (e < r * .8 && high[o] > top) top = high[o]; }
      out.push([(i + .5) * c - R, (j + .5) * c - R, r, 0, top]);
    }
    return had[base] = out;
  }

  function prepEnv(e) {
    const o = Object.assign({}, e);
    o.sun = F(norm(e.sun)); o.swayDir = norm([e.sway[0], e.sway[1]]);
    ['sunCol', 'sky', 'gnd', 'fogCol', 'fogSun', 'skyTop', 'skyMid', 'cloudLit', 'cloudDark', 'shallow', 'deep', 'lift', 'gain'].forEach(k => { o[k] = F(e[k]); });
    ['fog', 'skyP', 'cloud', 'terr', 'grade'].forEach(k => { o[k] = F(e[k]); });
    o.sway = F([o.swayDir[0], o.swayDir[1], e.sway[2], e.sway[3]]);
    o.grass = F([e.grass[0], e.grass[1], e.grass[2], 0]);
    o.tip = F(M.lin(e.tip)); o.snowC = F(e.snowC || [.84, .88, .96]); o.land = F(e.land || [0, 0, 0, 0]); o.cliff = F(e.cliff || [1, .33, 1.15, 0]); o.spring = F(e.spring || [0, 0, 0, 0]);
    o.ground = F(e.ground.flatMap(h => h === '#ffffff' ? [.84, .88, .96] : M.lin(h)));
    o.amb = e.amb.map(a => ({ p: F(a.p), n: a.n, a: F(a.a), b: F(a.b) }));
    return o;
  }

  class World {
    constructor(id, opts) {
      opts = opts || {};
      const B = BIOMES[id], seed = B.seed;
      this.id = id; this.size = 384; this.n = 192; this.R = 158; this.water = B.water;
      this.env = prepEnv(B.env); this.ice = !!B.env.ice; this.lava = !!B.env.lava; this.B = B; this.taken = []; this.vents = B.vents || [];
      const N = this.n, V = N + 1, st = this.size / N, half = this.size / 2, ns = new HM.Noise(seed);
      this.st = st; this.half = half;
      this.ns0 = ns;
      const hs = this.heights = new Float32Array(V * V);
      let wet = 0;
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const y = B.height(i * st - half, j * st - half, ns); hs[j * V + i] = y; if (y < B.water) wet++; }
      this.hasWater = wet > 40;
      this.spawn = { x: B.spawn[0], z: B.spawn[1], yaw: B.spawn[2] };
      this.solids = []; this.covers = [];
      this.G = 48; this.gc = this.size / this.G;
      this.gs = Array.from({ length: this.G * this.G }, () => []);
      this.gv = Array.from({ length: this.G * this.G }, () => []);
      this.gf = Array.from({ length: this.G * this.G }, () => []); this.asked = 0;
      this.gb = Array.from({ length: this.G * this.G }, () => []); this.paved = new Uint8Array(this.G * this.G);
      this.plant(B, ns, M.rng(seed + 9));
      this.splatN = 256;
      this.paint(B, ns);
      if (!opts.bare && HM.models && HM.models.mountains) this.back = HM.models.mountains(seed + 3, B.far);
      if (!opts.bare && B.flow) this.flow = B.flow(this, ns);
    }
    /* ---------- terrain queries ---------- */
    h(x, z) {
      const N = this.n, V = N + 1, gx = M.clamp((x + this.half) / this.st, 0, N - .001), gz = M.clamp((z + this.half) / this.st, 0, N - .001);
      const i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, o = j * V + i, H = this.heights;
      return (H[o] * (1 - u) + H[o + 1] * u) * (1 - v) + (H[o + V] * (1 - u) + H[o + V + 1] * u) * v;
    }
    /* where feet stand: ice counts as ground */
    bare(x, z) { const y = this.h(x, z); return this.ice && y < this.water ? this.water : y; }
    /* where feet stand: the ground, or the stone steps and terraces laid over it */
    ground(x, z) {
      const y = this.bare(x, z), c = this.cell(x, z); if (c < 0 || !this.paved[c]) return y;
      let t = this.slab(x, z, 1e9, true); if (t < -1e8) for (const [a, b] of [[.2, 0], [0, .2]]) { const p = this.slab(x - a, z - b, 1e9, true), q = this.slab(x + a, z + b, 1e9, true); if (p > -1e8 && q > -1e8) t = Math.max(t, p, q); }      /* the joint between two blocks is no hole */
      return Math.max(y, t);
    }
    slope(x, z) { const e = 1.2, a = this.bare(x + e, z) - this.bare(x - e, z), b = this.bare(x, z + e) - this.bare(x, z - e); return Math.hypot(a, b) / (2 * e); }
    grad(x, z) { const e = 1, a = (this.bare(x + e, z) - this.bare(x - e, z)) / 2, b = (this.bare(x, z + e) - this.bare(x, z - e)) / 2; return [a, b]; }
    depth(x, z) { return this.ice ? 0 : Math.max(0, this.water - this.h(x, z)); }
    surface(x, z) {
      const h = this.h(x, z);
      if (this.B.step) return this.B.step(x, z, h, this);
      if (h < this.water) return this.ice ? 'ice' : 'water';
      if (this.id === 'peak') return 'snow';
      if (this.id === 'canyon') return 'sand';
      return 'grass';
    }
    /* ---------- planting ---------- */
    cell(x, z) { const i = Math.floor((x + this.half) / this.gc), j = Math.floor((z + this.half) / this.gc); return i < 0 || j < 0 || i >= this.G || j >= this.G ? -1 : j * this.G + i; }
    /* listed in every map cell it reaches into, so that whoever asks about a cell finds even the widest */
    addSolid(x, z, r, y0, y1) { const s = { x, z, r, y0, y1 }, at = q => M.clamp(Math.floor((q + this.half) / this.gc), 0, this.G - 1); this.solids.push(s); for (let j = at(z - r); j <= at(z + r); j++) for (let i = at(x - r); i <= at(x + r); i++) this.gs[j * this.G + i].push(s); return s; }
    /* what a shot can hit: the same triangles that are drawn, listed in every map cell they reach into */
    addFirm(shape, l, k, kind) {
      const m = HM.models && HM.models.firm && HM.models.firm(shape); if (!m) return false;
      const x = l[k], y = l[k + 1], z = l[k + 2], s = l[k + 3], v = s * l[k + 7], R = m.r * s, f = { m, x, y, z, s, v, c: l[k + 4], n: l[k + 5], R, y0: y + m.y0 * v, y1: y + m.y1 * v, kind: STONE[kind] ? 'rock' : 'wood', deck: !!DECK[kind], q: 0 };
      const at = q => M.clamp(Math.floor((q + this.half) / this.gc), 0, this.G - 1);
      for (let j = at(z - R); j <= at(z + R); j++) for (let i = at(x - R); i <= at(x + R); i++) { this.gf[j * this.G + i].push(f); if (f.deck) this.paved[j * this.G + i] = 1; }
      return true;
    }
    plant(B, ns, r) {
      const out = {}, sp = this.spawn, st = this, VARY = HM.stone ? HM.stone.vary : {}, SOLO = HM.stone ? HM.stone.solo : {}, base = {}; for (const Q of [VARY, SOLO]) for (const k in Q) Q[k].forEach(n => { base[n] = k.replace(/^(log|stump)(Moss|Dry)$/, '$1'); });
      /* o: a landmark put there on purpose. yaw which way it faces, y how far above the ground, hs its height */
      const put = (kind, x, z, s, hs, o) => {
        /* rocks come in a few shapes: the place decides which one lies there */
        const V = SOLO[kind] && this.slope(x, z) > .2 ? SOLO[kind] : (kind === 'log' || kind === 'stump') && VARY[kind + (B.wood || '')] || VARY[kind], shape = o && o.shape ? o.shape : V ? V[((Math.imul(Math.round(x * 8), 73856093) ^ Math.imul(Math.round(z * 8), 19349663)) >>> 5) % V.length] : kind;
        const y = this.h(x, z), l = out[shape] || (out[shape] = []); let a = o && o.yaw !== undefined ? o.yaw : r() * TAU;
        let sink = o ? -(o.y || 0) : SOLID[kind] ? Math.min(.35, this.slope(x, z) * .4 * s) : .03; const tone = o && o.tone !== undefined ? o.tone : r() * 2 - 1; if (!hs) hs = .88 + r() * .26;
        /* no tree stands in the middle of a rock, and no rock lies around a tree */
        if (!o && SOLID[kind]) { const R = SOLID[kind][0] * s; if (this.near(x, z, R + 3.4, q => { const e = (R + q.r) * .82; return M.dist2(x, z, q.x, q.z) < e * e; })) return; }
        /* a fallen log lies along a hillside, not up it */
        if (kind === 'log' && !o) { const g = this.grad(x, z), k = Math.hypot(g[0], g[1]); if (k > .04) a = Math.atan2(-g[1], g[0]) + (a / TAU - .5) * M.clamp(.12 / k, .08, 1.5); }
        /* Whatever stands here is let down until all of its rim is in the ground. A stone that would sink too far into a hillside, or a tree whose roots would hang, is left out */
        if (o && o.on) { const m = HM.models && HM.models.firm && HM.models.firm(shape); if (m) sink += m.y0 * s * hs; }
        if (o && o.bury && HM.models && HM.models.skinOf) {      /* let down until that share of it is in the ground */
          const P = HM.models.skinOf(shape), c = Math.cos(a), n = Math.sin(a), G = P.map(p => this.h(x + (p[0] * c + p[2] * n) * s, z + (-p[0] * n + p[2] * c) * s) - p[1] * s * hs).sort((a, b) => b - a); sink = y - G[Math.floor(P.length * o.bury)];
        }
        const foot = o && o.bury ? null : kind === 'log' ? LIES : (base[shape] && !(o && o.on) || !o && SOLID[kind]) && HM.models && HM.models.foot ? HM.models.foot(shape) : null;
        if (foot) {
          const c = Math.cos(a), n = Math.sin(a); let need = 0; for (const p of foot) { const X = p[0] * s, Z = p[2] * s; need = Math.max(need, y - sink + p[1] * s * hs + .06 - Math.max(this.h(x + X * c + Z * n, z - X * n + Z * c), this.water - .3)); }
          const top = HM.models && HM.models.veg ? HM.models.veg(shape).h * s * hs : 1; if (!o && need > (base[shape] ? top * .42 : kind === 'log' ? .5 : .8)) return; sink += Math.min(need, top * .6);
        }
        l.push(x, y - sink, z, s, Math.cos(a), Math.sin(a), tone, hs);
        const q = SOLID[kind], firm = (q || HULL[kind] || DECK[kind] || kind === 'log') && this.addFirm(shape, l, l.length - 8, kind), post = (...v) => { this.addSolid(...v).lone = !firm; };
        const own = firm && FIT[kind] ? posts(HM.models.firm(shape), o && o.bury ? sink / (s * hs) : 0) : HULL[kind];
        if (own) { const c = Math.cos(a), n = Math.sin(a), b = y - sink, v = firm && FIT[kind] ? s * hs : s; for (const q of own) post(x + (q[0] * c + q[1] * n) * s, z + (-q[0] * n + q[1] * c) * s, q[2] * s, b + (q[3] || 0) * v - .6, b + q[4] * v); }
        if (q && !(firm && FIT[kind])) post(x, z, q[0] * s, y - 1, y + q[1] * s);
        if (kind === 'log') { const cx = Math.sin(a), cz = Math.cos(a); for (const t of [-1.2, -.4, .4, 1.2]) post(x + cx * t * s, z + cz * t * s, .3 * s, y - 1, y + .5 * s); }
        const c = COVER[kind];
        if (c) { const v = { x, z, r: c * s, k: kind }, g = this.cell(x, z); this.covers.push(v); if (g >= 0) this.gv[g].push(v); }
        const b = SNAG[kind], g = b ? this.cell(x, z) : -1; if (g >= 0) this.gb[g].push({ x, z, r: b[0] * s + (b[1] ? .34 : .15), k: kind, hard: b[1], firm: b[2] });
      };
      const free = (x, z, e) => { for (const t of this.taken) if (M.dist2(x, z, t[0], t[1]) < (t[2] + e) * (t[2] + e)) return false; return !B.keep || !B.keep(x, z, e); };
      for (const q of B.marks || []) { put(q.k, q.x, q.z, q.s || 1, q.hs || 1, { yaw: q.yaw || 0, y: q.on ? this.slab(q.x, q.z, 1e9, false) - q.on - this.h(q.x, q.z) : q.abs === undefined ? q.y || 0 : q.abs - this.h(q.x, q.z), on: q.on, bury: q.bury, shape: q.shape, tone: q.tone || 0 }); if (q.keep) this.taken.push([q.x, q.z, q.keep]); }
      /* clumps in a certain place: [kind, x, z, how far, how many, smallest, largest] */
      for (const q of B.groves || []) for (let k = 0, tries = 0; k < q[4] && tries < q[4] * 12; tries++) { const a = r() * TAU, d = Math.sqrt(r()) * q[3], x = q[1] + Math.cos(a) * d, z = q[2] + Math.sin(a) * d; if (this.h(x, z) < (q[7] === undefined ? .35 : q[7]) || this.slope(x, z) > 1 || !free(x, z, .4)) continue; put(q[0], x, z, q[5] + r() * (q[6] - q[5])); k++; }
      const T = B.trees, lim = this.half - 8;
      for (let z = -lim; z < lim; z += T.gap) for (let x = -lim; x < lim; x += T.gap) {
        const px = x + (r() - .5) * T.gap * .95, pz = z + (r() - .5) * T.gap * .95, h = this.h(px, pz);
        const edge = M.smooth(150, 172, Math.hypot(px, pz));
        if (r() > T.dens(px, pz, ns) * (1 - edge * .2) + edge * .35) continue;
        if (h < (T.wade !== undefined ? T.wade : .5)) continue;
        if (this.slope(px, pz) > .95) continue;
        if (M.dist2(px, pz, sp.x, sp.z) < 60) continue;
        if (B.dirt(px, pz, ns) > .55 && this.id !== 'swamp' && this.id !== 'canyon' && !T.soil) continue;
        if (!free(px, pz, 1.6)) continue;
        put(M.weighted(r, T.kinds), px, pz, .78 + r() * .5);
      }
      for (const p of B.plants) for (let k = 0, tries = 0; k < p[1] && tries < p[1] * 6; tries++) {
        const a = r() * TAU, d = Math.sqrt(r()) * 176, x = Math.cos(a) * d, z = Math.sin(a) * d, h = this.h(x, z);
        if (h < .35 || this.slope(x, z) > (SOLID[p[0]] ? 1.1 : .8)) continue;
        if (M.dist2(x, z, sp.x, sp.z) < 20 || !free(x, z, .3)) continue;
        if (p[4] && r() > p[4](x, z, ns, h)) continue;
        if (COVER[p[0]] && B.dirt(x, z, ns) > .6 && this.id === 'forest') continue;
        if (this.id === 'camp' && Math.hypot(x, z + 17) < (SOLID[p[0]] || p[0] === 'log' ? 13 : 8)) continue;
        put(p[0], x, z, p[2] + r() * (p[3] - p[2])); k++;
      }
      for (const p of B.shore) for (let k = 0, tries = 0; k < p[1] && tries < p[1] * 60; tries++) {
        const x = (r() - .5) * 330, z = (r() - .5) * 330, h = this.h(x, z), lily = p[0] === 'lily' || p[0] === 'lotus';
        if (lily ? h > -.25 || h < -1.6 : h > .3 || h < -.6) continue;
        if (!free(x, z, .2)) continue;
        put(p[0], x, z, p[2] + r() * (p[3] - p[2]));
        if (lily) { const l = out[p[0]]; l[l.length - 7] = this.water; }
        k++;
      }
      /* nothing grows through a stone: what would, is taken out again */
      for (const k in out) { if (base[k] || SOLID[k] || HULL[k] || DECK[k] || k === 'log') continue; const l = out[k], o = []; for (let i = 0; i < l.length; i += 8) if (this.slab(l[i], l[i + 2], 1e9, false) < l[i + 1] + .1) for (let j = 0; j < 8; j++) o.push(l[i + j]); out[k] = o; }
      st.veg = Object.keys(out).map(k => ({ kind: k, base: base[k] || k, data: new Float32Array(out[k]), count: out[k].length / 8 }));
    }
    /* ground texture: path, rock, baked shade, grass density */
    paint(B, ns) {
      const S = this.splatN, d = this.splat = new Uint8Array(S * S * 4), L = this.env.sun, px = this.size / S;
      const shade = new Float32Array(S * S).fill(1), crowd = new Float32Array(S * S);
      for (const v of this.veg) {
        const w = BIG[v.base]; if (!w) continue;
        const D = HM.models && HM.models.veg ? 0 : 0, tall = (SOLID[v.base] || [0, 6])[1] * 1.1 + D;
        for (let i = 0; i < v.count; i++) {
          const x = v.data[i * 8], z = v.data[i * 8 + 2], s = v.data[i * 8 + 3];
          const len = Math.min(15, tall * s / Math.max(.12, L[1]) * .5), l = Math.hypot(L[0], L[2]) || 1, dx = -L[0] / l, dz = -L[2] / l;
          this.stamp(shade, S, px, x + dx * len, z + dz * len, w * s, Math.max(w * s, len), dx, dz, .6);
          this.stamp(crowd, S, px, x, z, w * s * 1.1, w * s * 1.1, 1, 0, -.6);
        }
      }
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const x = (i + .5) * px - this.half, z = (j + .5) * px - this.half, o = j * S + i, h = this.h(x, z), sl = this.slope(x, z);
        const dirt = M.sat(B.dirt(x, z, ns));
        let g = B.grass(x, z, ns, h) * (1 - dirt * (B.bare || .9)) * M.smooth(.95, .6, sl) * M.smooth(this.id === 'swamp' ? -.25 : .12, .45, h);
        g *= 1 - M.sat(-Math.min(0, crowd[o] - 0)) * .5;
        d[o * 4] = dirt * 255; d[o * 4 + 1] = Math.max(M.smooth(.85, 1.3, sl), B.rock ? M.sat(B.rock(x, z, ns, h)) : 0) * 255; d[o * 4 + 2] = M.sat(shade[o]) * 255; d[o * 4 + 3] = M.sat(g) * 255;
      }
    }
    stamp(f, S, px, x, z, rx, rz, dx, dz, amt) {
      const r = Math.max(rx, rz) * 1.25, i0 = Math.floor((x - r + this.half) / px), i1 = Math.ceil((x + r + this.half) / px), j0 = Math.floor((z - r + this.half) / px), j1 = Math.ceil((z + r + this.half) / px);
      for (let j = Math.max(0, j0); j <= Math.min(S - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(S - 1, i1); i++) {
        const ex = (i + .5) * px - this.half - x, ez = (j + .5) * px - this.half - z, a = (ex * dx + ez * dz) / rz, b = (ex * dz - ez * dx) / rx, q = a * a + b * b;
        if (q < 1.5) { const k = M.smooth(1.5, .2, q); if (amt > 0) f[j * S + i] *= 1 - amt * k; else f[j * S + i] = Math.min(f[j * S + i], amt * k); }
      }
    }
    /* ---------- collisions ---------- */
    near(x, z, r, fn) {
      const i0 = Math.max(0, Math.floor((x - r + this.half) / this.gc)), i1 = Math.min(this.G - 1, Math.floor((x + r + this.half) / this.gc));
      const j0 = Math.max(0, Math.floor((z - r + this.half) / this.gc)), j1 = Math.min(this.G - 1, Math.floor((z + r + this.half) / this.gc));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const s of this.gs[j * this.G + i]) if (fn(s) === true) return true;
      return false;
    }
    /* the highest stone under x, z that reaches no higher than `top`, or -1e9. deck: steps and terraces only. Faces steeper than 60 degrees give no foothold */
    slab(x, z, top, deck) {
      const c = this.cell(x, z); let best = -1e9; if (c < 0) return best;
      for (const f of this.gf[c]) {
        const X = x - f.x, Z = z - f.z; if ((deck && !f.deck) || X * X + Z * Z > f.R * f.R || f.y0 > top || f.y1 < best) continue;
        const m = f.m, q = squares(m), px = (X * f.c - Z * f.n) / f.s, pz = (X * f.n + Z * f.c) / f.s, i = Math.floor((px + m.r) / q.c), j = Math.floor((pz + m.r) / q.c), T = m.t; if (i < 0 || j < 0 || i >= q.K || j >= q.K) continue;
        for (const k of q.L[j * q.K + i]) {
          const ax = T[k] - px, az = T[k + 2] - pz, bx = T[k + 3] - px, bz = T[k + 5] - pz, cx = T[k + 6] - px, cz = T[k + 8] - pz, u = bx * cz - bz * cx, v = cx * az - cz * ax, w = ax * bz - az * bx; if (u > 0 || v > 0 || w > 0) continue;
          const d = u + v + w; if (d > -1e-9) continue;
          const ey = T[k + 4] - T[k + 1], gy = T[k + 7] - T[k + 1], nx = (ey * (cz - az) - (bz - az) * gy) * f.v, nz = ((bx - ax) * gy - ey * (cx - ax)) * f.v; if (3 * d * d * f.s * f.s < nx * nx + nz * nz) continue;
          const y = f.y + (u * T[k + 1] + v * T[k + 4] + w * T[k + 7]) / d * f.v; if (y <= top && y > best) best = y;
        }
      }
      return best;
    }
    /* where a hunter's feet come to rest at x, z, if they were at the height `at` before: on the ground or the steps laid over it,
       or on a stone that lies low enough to step onto. A foot is not a point, so what it touches next to the middle counts too */
    stand(x, z, at) {
      let y = this.bare(x, z), c = this.cell(x, z); const e = .15;
      if (c >= 0 && this.paved[c]) { const top = Math.max(at, y) + CLIMB + .04; for (let k = 0; k < 9; k++) { const a = k * Math.PI / 4, d = k ? .23 : 0; y = Math.max(y, this.slab(x + Math.cos(a) * d, z + Math.sin(a) * d, top, true)); } }
      const top = Math.max(y + STEP + .04, Math.min(at + .08, y + 1.1)); let t = y;      /* a stone that is underfoot already goes on carrying, up a gentle slope too */
      for (let k = 0; k < 5; k++) t = Math.max(t, this.slab(x + (k === 1 ? e : k === 2 ? -e : 0), z + (k === 3 ? e : k === 4 ? -e : 0), top, false));
      return t;
    }
    /* Move a hunter's body, an upright cylinder, out of everything solid: p = {x, z}, r its radius, at the height of its feet, tall its own height.
       It meets the very faces that are drawn, and nothing else. False when there is no room for it */
    fit(p, r, at, tall) {
      const G = this.G, cell = q => M.clamp(Math.floor((q + this.half) / this.gc), 0, G - 1);
      for (let n = 0; n < 8; n++) {
        const ask = ++this.asked, low = Math.max(this.ground(p.x, p.z), at - STEP); let best = r - .004, qx = 0, qz = 0;
        for (let j = cell(p.z - r); j <= cell(p.z + r); j++) for (let i = cell(p.x - r); i <= cell(p.x + r); i++) for (const f of this.gf[j * G + i]) {
          if (f.q === ask) continue; f.q = ask;
          const X = p.x - f.x, Z = p.z - f.z, lo = f.deck ? at + CLIMB : low + STEP, hi = at + (f.kind === 'wood' ? Math.min(1.3, tall) : tall); if (X * X + Z * Z > (f.R + r) * (f.R + r) || f.y0 > hi || f.y1 < lo) continue;
          const m = f.m, T = m.t, q = squares(m), px = (X * f.c - Z * f.n) / f.s, pz = (X * f.n + Z * f.c) / f.s, R = r / f.s, yl = (lo - f.y) / f.v, yh = (hi - f.y) / f.v, at2 = v => M.clamp(Math.floor((v + m.r) / q.c), 0, q.K - 1), i1 = at2(px + R), j1 = at2(pz + R);
          for (let b = at2(pz - R); b <= j1; b++) for (let a = at2(px - R); a <= i1; a++) for (const k of q.L[b * q.K + a]) {
            const ya = T[k + 1], yb = T[k + 4], yc = T[k + 7]; if ((ya < yl && yb < yl && yc < yl) || (ya > yh && yb > yh && yc > yh)) continue;
            /* which way the face looks, in plan */
            const ex = T[k + 3] - T[k], ez = T[k + 5] - T[k + 2], gx = T[k + 6] - T[k], gz = T[k + 8] - T[k + 2], nx = ((yb - ya) * gz - ez * (yc - ya)) * f.v, nz = (ex * (yc - ya) - (yb - ya) * gx) * f.v, ny = (ez * gx - ex * gz) * f.s, nh = Math.hypot(nx, nz); if (nh < .1 * Math.abs(ny) || nh < 1e-9) continue;
            const c = slice(T, k, yl, yh); if (c < 2) continue;
            let d = 1e9, sx = 0, sz = 0, pos = 0, neg = 0;
            for (let h = 0; h < c; h++) {
              const g = (h + 1) % c, ux = AX[h] - px, uz = AZ[h] - pz, vx = AX[g] - AX[h], vz = AZ[g] - AZ[h], L = vx * vx + vz * vz; if (L < 1e-12) { const e = ux * ux + uz * uz; if (e < d) { d = e; sx = ux; sz = uz; } continue; }
              const t = M.clamp(-(ux * vx + uz * vz) / L, 0, 1), wx = ux + vx * t, wz = uz + vz * t, e = wx * wx + wz * wz; if (e < d) { d = e; sx = wx; sz = wz; }
              const o = ux * vz - uz * vx; if (o > 1e-9) pos++; else if (o < -1e-9) neg++;
            }
            let D = Math.sqrt(d) * f.s, dx, dz;
            if ((pos > 2 && !neg) || (neg > 2 && !pos) || D < 1e-4) { D = 0; dx = nx / nh; dz = nz / nh; }      /* the axis of the body runs through it */
            else { if (nx * sx + nz * sz > 0) continue; dx = -sx * f.s / D; dz = -sz * f.s / D; }      /* from behind it isn't there */
            if (D < best) { best = D; qx = dx * f.c + dz * f.n; qz = -dx * f.n + dz * f.c; }
          }
        }
        /* plants without a shape of their own, like a clump of bamboo */
        this.near(p.x, p.z, r + 1.5, s => { if (!s.lone || s.y1 < at + STEP) return; const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), D = Math.max(0, d - s.r); if (d > 1e-4 && D < best) { best = D; if (d < s.r) best = d - s.r; qx = dx / d; qz = dz / d; } });
        if (!qx && !qz) return true;
        p.x += qx * (r - best); p.z += qz * (r - best);
      }
      return false;
    }
    /* walk p = {x, z, at} by dx, dz around and over whatever stands in the way */
    walk(p, dx, dz, r, tall) {
      const L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / .14)), far = L / n * 1.7 + .04;
      for (let k = 0; k < n; k++) {
        const X = p.x + dx / n, Z = p.z + dz / n, o = { x: X, z: Z };
        /* a wall gives way by no more than he came too close to it: being pushed farther would mean to slip through something thin */
        if (!this.fit(o, r, p.at, tall) || Math.hypot(o.x - X, o.z - Z) > far) {
          const q = { x: p.x, z: p.z }; if (this.fit(q, r, p.at, tall)) { p.x = q.x; p.z = q.z; break; }      /* no way through here */
          /* no room where he stands either: someone who got up under a ledge only hits his head, and someone stuck may still walk out */
          if (tall > 1.1 && this.fit(q, r, p.at, 1.1)) { o.x = X; o.z = Z; if (!this.fit(o, r, p.at, 1.1)) { p.x = q.x; p.z = q.z; break; } }
        }
        p.x = o.x; p.z = o.z; p.at = this.stand(o.x, o.z, p.at);
      }
      return p;
    }
    /* has he dropped into a hole between stones that he can't walk out of? */
    boxed(p) {
      const g = .5, L = [{ x: p.x, z: p.z, at: p.at }], had = new Set(['0,0']);
      for (let i = 0; i < L.length; i++) for (let k = 0; k < 8; k++) { const a = L[i], q = { x: a.x, z: a.z, at: a.at }; this.walk(q, Math.sin(k * Math.PI / 4) * g, Math.cos(k * Math.PI / 4) * g, .34, 1.75); const id = Math.round((q.x - p.x) / g) + ',' + Math.round((q.z - p.z) / g); if (had.has(id)) continue; had.add(id); L.push(q); if (L.length > 90) return false; }
      return true;
    }
    /* the nearest place outside such a hole */
    exit(p) {
      for (let d = 1; d < 18; d += .75) for (let k = 0; k < 20; k++) {
        const a = k / 20 * TAU + d, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (Math.hypot(x, z) > this.R - 1 || this.depth(x, z) > .2 || (this.lava && this.h(x, z) < this.water + .5)) continue;
        const q = { x, z, at: this.stand(x, z, this.bare(x, z)) }; if (this.fit(q, .36, q.at, 1.75) && Math.hypot(q.x - x, q.z - z) < .01 && !this.boxed(q)) return q;
      }
      return null;
    }
    /* push a walking animal out of trunks and rocks; mutates p = {x, z} */
    push(p, r, feet) {
      this.near(p.x, p.z, r + 3, s => {
        if (s.y1 < feet + .45) return;
        const dx = p.x - s.x, dz = p.z - s.z, q = r + s.r, d2 = dx * dx + dz * dz;
        if (d2 < q * q && d2 > 1e-6) { const d = Math.sqrt(d2), k = (q - d) / d; p.x += dx * k; p.z += dz * k; }
      });
    }
    /* the height of the ground exactly as it is drawn, two flat triangles to a square */
    top(x, z) {
      const N = this.n, V = N + 1, gx = M.clamp((x + this.half) / this.st, 0, N - .001), gz = M.clamp((z + this.half) / this.st, 0, N - .001);
      const i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, o = j * V + i, H = this.heights, a = H[o + 1], b = H[o + V];
      const y = u + v <= 1 ? H[o] + u * (a - H[o]) + v * (b - H[o]) : H[o + V + 1] + (1 - u) * (b - H[o + V + 1]) + (1 - v) * (a - H[o + V + 1]);
      return this.ice && y < this.water ? this.water : y;
    }
    /* where the segment a + d * t first enters a rock or trunk before t = best, or best */
    pierce(f, a, d, best) {
      const x = a[0] - f.x, z = a[2] - f.z, L = d[0] * d[0] + d[2] * d[2], B = x * d[0] + z * d[2], C = x * x + z * z - f.R * f.R;
      let t0 = 0, t1 = best;
      if (L > 1e-12) { const D = B * B - L * C; if (D < 0) return best; const q = Math.sqrt(D); t0 = Math.max(0, (-B - q) / L); t1 = Math.min(best, (-B + q) / L); if (t0 > t1) return best; } else if (C > 0) return best;
      const p = a[1] + d[1] * t0, q = a[1] + d[1] * t1; if ((p < q ? p : q) > f.y1 || (p > q ? p : q) < f.y0) return best;
      /* into the model's own space: turned back and scaled down. t stays the same */
      const s = 1 / f.s, w = 1 / f.v, ox = (x * f.c - z * f.n) * s, oy = (a[1] - f.y) * w, oz = (x * f.n + z * f.c) * s, dx = (d[0] * f.c - d[2] * f.n) * s, dy = d[1] * w, dz = (d[0] * f.n + d[2] * f.c) * s, T = f.m.t;
      for (let i = 0, k = 0; i < f.m.n; i++, k += 9) {
        const ax = T[k], ay = T[k + 1], az = T[k + 2], ex = T[k + 3] - ax, ey = T[k + 4] - ay, ez = T[k + 5] - az, gx = T[k + 6] - ax, gy = T[k + 7] - ay, gz = T[k + 8] - az;
        const px = dy * gz - dz * gy, py = dz * gx - dx * gz, pz = dx * gy - dy * gx, det = ex * px + ey * py + ez * pz; if (det < 1e-12) continue;      /* from behind, a face is not there: nor is it drawn */
        const sx = ox - ax, sy = oy - ay, sz = oz - az, u = sx * px + sy * py + sz * pz; if (u < 0 || u > det) continue;
        const cx = sy * ez - sz * ey, cy = sz * ex - sx * ez, cz = sx * ey - sy * ex, v = dx * cx + dy * cy + dz * cz; if (v < 0 || u + v > det) continue;
        const h = (gx * cx + gy * cy + gz * cz) / det; if (h >= 0 && h < best) best = h;
      }
      return best;
    }
    /* first trunk, rock or ground hit along a segment; returns {t, kind, x, y, z} or null. A shot stops where it touches
       something on screen and nowhere else, so whatever sticks out from behind a rock can be hit */
    trace(a, b) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], G = this.G, gc = this.gc, ask = ++this.asked;
      let best = 2, kind = '', i = Math.floor((a[0] + this.half) / gc), j = Math.floor((a[2] + this.half) / gc);
      const si = d[0] > 0 ? 1 : -1, sj = d[2] > 0 ? 1 : -1, wi = Math.abs(d[0]) > 1e-9 ? gc / Math.abs(d[0]) : 1e9, wj = Math.abs(d[2]) > 1e-9 ? gc / Math.abs(d[2]) : 1e9;
      let ti = Math.abs(d[0]) > 1e-9 ? ((i + (si > 0 ? 1 : 0)) * gc - this.half - a[0]) / d[0] : 1e9, tj = Math.abs(d[2]) > 1e-9 ? ((j + (sj > 0 ? 1 : 0)) * gc - this.half - a[2]) / d[2] : 1e9;
      for (let n = 0; n < 200; n++) {      /* cell by cell along the way */
        if (i >= 0 && j >= 0 && i < G && j < G) for (const f of this.gf[j * G + i]) { if (f.q === ask) continue; f.q = ask; const t = this.pierce(f, a, d, Math.min(1, best)); if (t < Math.min(1, best)) { best = t; kind = f.kind; } }
        const t = Math.min(ti, tj); if (t > 1 || best <= t) break;
        if (ti < tj) { i += si; ti += wi; } else { j += sj; tj += wj; }
      }
      const m = Math.max(1, Math.ceil(Math.hypot(d[0], d[1], d[2]) / .8)), wet = !this.ice, low = (x, z) => { const g = this.top(x, z); return wet && this.water > g ? this.water : g; };
      let pt = 0;
      for (let k = 1; k <= m; k++) {
        const t = k / m, end = Math.min(t, best);
        if (a[1] + d[1] * end < low(a[0] + d[0] * end, a[2] + d[2] * end)) {
          let lo = pt, hi = end;
          for (let q = 0; q < 8; q++) { const c = (lo + hi) / 2; if (a[1] + d[1] * c < low(a[0] + d[0] * c, a[2] + d[2] * c)) hi = c; else lo = c; }
          if (hi < best) { best = hi; kind = wet && this.water > this.top(a[0] + d[0] * hi, a[2] + d[2] * hi) ? 'water' : 'ground'; }
          break;
        }
        if (t >= best) break;
        pt = t;
      }
      if (best > 1) return null;
      return { t: best, kind, x: a[0] + d[0] * best, y: a[1] + d[1] * best, z: a[2] + d[2] * best };
    }
    /* can an animal at a see a hunter at b? trunks and hills block the view */
    clear(ax, ay, az, bx, by, bz) {
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
      if (len < 2) return true;
      for (let k = 1; k < 7; k++) { const t = k / 7; if (this.h(ax + dx * t, az + dz * t) > ay + (by - ay) * t + .1) return false; }
      const L2 = dx * dx + dz * dz, n = Math.ceil(len / 8);
      for (let k = 0; k < n; k++) {
        const hit = this.near(ax + dx * (k + .5) / n, az + dz * (k + .5) / n, 4.5, s => {
          if (s.r < .24) return;
          const t = ((s.x - ax) * dx + (s.z - az) * dz) / L2;
          if (t < .06 || t > .97 || ay + (by - ay) * t > s.y1) return;
          const ex = ax + dx * t - s.x, ez = az + dz * t - s.z;
          return ex * ex + ez * ez < s.r * s.r;
        });
        if (hit) return false;
      }
      return true;
    }
    /* the bush or cactus a hunter at x, z is pushing through, or null. A tall cactus only counts while walking into it */
    brush(x, z, vx, vz) {
      const R = 1.6, G = this.G, at = q => M.clamp(Math.floor((q + this.half) / this.gc), 0, G - 1);
      for (let j = at(z - R); j <= at(z + R); j++) for (let i = at(x - R); i <= at(x + R); i++) for (const b of this.gb[j * G + i]) { const dx = b.x - x, dz = b.z - z; if (dx * dx + dz * dz < b.r * b.r && (!b.firm || dx * vx + dz * vz > 0)) return b; }
      return null;
    }
    /* 0 in the open, 1 inside thick plants */
    cover(x, z) {
      const c = this.cell(x, z); let k = 0;
      if (c < 0) return 0;
      const ci = c % this.G, cj = (c / this.G) | 0;
      for (let j = Math.max(0, cj - 1); j <= Math.min(this.G - 1, cj + 1); j++) for (let i = Math.max(0, ci - 1); i <= Math.min(this.G - 1, ci + 1); i++)
        for (const v of this.gv[j * this.G + i]) { const d2 = M.dist2(x, z, v.x, v.z), r = v.r + .5; if (d2 < r * r) k = Math.max(k, 1 - d2 / (r * r)); }
      const S = this.splatN, a = this.splat[(M.clamp((z + this.half) / this.size * S | 0, 0, S - 1) * S + M.clamp((x + this.half) / this.size * S | 0, 0, S - 1)) * 4 + 3] / 255;
      return M.sat(k * .8 + a * .35);
    }
    /* a walkable random point; o: {from:[x,z] list, min, max, wet, dry} */
    spot(r, o) {
      o = o || {};
      let best = null, bs = -1e9;
      for (let k = 0; k < 40; k++) {
        const a = r() * TAU, d = Math.sqrt(r()) * (o.R || this.R - 14), x = (o.cx || 0) + Math.cos(a) * d, z = (o.cz || 0) + Math.sin(a) * d;
        if (Math.hypot(x, z) > this.R - 8) continue;
        const dep = this.depth(x, z), sl = this.slope(x, z);
        let s = 0;
        if (o.wet) { if (dep < o.wet) s -= 50; } else if (dep > (this.lava ? 0 : o.wade || .25) || (this.lava && this.h(x, z) < this.water + .5)) s -= 50;
        if (sl > .7) s -= 30 * sl;
        if (this.near(x, z, 1.2, q => (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z) < (q.r + .8) * (q.r + .8))) s -= 25;
        if (o.from) for (const f of o.from) { const e = Math.sqrt(M.dist2(x, z, f[0], f[1])); if (o.min && e < o.min) s -= (o.min - e); if (o.max && e > o.max) s -= (e - o.max) * .3; }
        if (s > bs) { bs = s; best = [x, z]; if (s >= 0) break; }
      }
      return best;
    }
  }
  HM.World = World; HM.postsOf = posts;
  HM.BIOMES = BIOMES;
})(typeof window !== 'undefined' ? window : globalThis);
