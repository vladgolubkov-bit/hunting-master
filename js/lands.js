/* Hunting Master: the four far tours. Ground, plants, rocks, ruins and weather of the savanna, the drowned temple,
   the mammoth steppe and the caldera. world.js builds them, mesh.js lends its tools. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, TAU = Math.PI * 2, L = HM.lands, G = HM.grow, MB = HM.MB, hx = M.hex, mix = M.mix3, { BIOMES, SOLID, STONE, COVER, SNAG, HULL, BIG } = L, { VEG, LEAF, BARK, BLADE, shade, nrm, add, cross, three } = G;
  const ROCK = G.STONE, sm = M.smooth, hyp = Math.hypot;
  /* how far x, z is from the line between two points, and how far along (0 to 1) */
  const seg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = M.sat(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return [hyp(x - a[0] - dx * t, z - a[1] - dz * t), t]; };
  const way = (x, z, pts) => { let d = 1e9, t = 0; for (let i = 0; i < pts.length - 1; i++) { const q = seg(x, z, pts[i], pts[i + 1]); if (q[0] < d) { d = q[0]; t = (i + q[1]) / (pts.length - 1); } } return [d, t]; };

  /* ================= tools ================= */
  /* a column whose outline is f(angle, height 0..1): radius, and how far its middle has moved */
  function column(b, n, sg, y0, y1, f, col) {
    const mk = b.mark(), id = [];
    for (let k = 0; k <= n; k++) { const t = k / n, row = []; for (let j = 0; j < sg; j++) { const a = j / sg * TAU, q = f(a, t); row.push(b.v(Math.cos(a) * q[0] + (q[1] || 0), M.lerp(y0, y1, t), Math.sin(a) * q[0] + (q[2] || 0), col(a, t, q[0]))); } id.push(row); }
    for (let k = 0; k < n; k++) for (let j = 0; j < sg; j++) { const i = (j + 1) % sg; b.t(id[k][j], id[k + 1][j], id[k][i]); b.t(id[k][i], id[k + 1][j], id[k + 1][i]); }
    return b.smooth(mk[0], mk[1]);
  }
  /* a smooth boulder, worn round by weather */
  function granite(seed, s, det, a, b2, rough) {
    const n = new HM.Noise(seed), b = new MB(), A = hx(a), B = hx(b2);
    b.ico([0, s[1] * .42, 0], s, det, v => 1 + (rough || .2) * 2 * n.fbm(v[0] * 1.5 + 4, v[1] * 1.5 + v[2] * 1.3, 4) - .1 * sm(.12, .0, Math.abs(n.n2(v[0] * 1.9 + v[1], v[2] * 1.9 - v[1] * .7))) - (v[1] < -.5 ? .1 : 0), (v, p) => { const k = .5 + .5 * n.fbm(p[0] * .5 + p[1] * .2, p[2] * .5 + 7, 3) * 1.6 - Math.max(0, v[1]) * .12; return shade(mix(A, B, M.sat(k)), v[1] < -.3 ? .72 : .94 + .1 * v[1]); });
    return b.firm().done();
  }
  /* a curved bone, horn or root through points [x, y, z, r] */
  const bone = (b, pts, col, sg, o) => b.tube(pts.map(p => ({ p: p.slice(0, 3), r: p[3] })), sg || 6, col, Object.assign({ up: [.31, .2, .93] }, o));

  /* ================= 5. Sunfire Savanna ================= */
  /* an umbrella thorn: a short trunk that forks, and limbs that reach up into one wide, flat roof of feathery leaves */
  function acacia(seed, o, low) {
    const r = M.rng(seed), b = new MB(), no = new MB(), full = low ? no : b, h = o.h, W = o.w, bark = hx(o.bark), A = hx(o.dark), B = hx(o.lite), fork = [(r() - .5) * h * .16, h * (o.fork || .34), (r() - .5) * h * .16], pads = [], S = []; b.lite = low;
    b.w = 1; b.tube([{ p: [0, -.3, 0], r: h * .052 }, { p: [fork[0] * .1, h * .05, fork[2] * .1], r: h * .034 }, { p: [fork[0] * .55, fork[1] * .6, fork[2] * .55], r: h * .027 }, { p: fork, r: h * .026 }], low ? 6 : 9, (u, t, k, c) => shade(bark, .84 + .12 * c), { up: [0, 0, 1], open: true }).firm(); b.w = 0;
    for (let k = 0; k < o.arms; k++) { const a = k / o.arms * TAU + r() * .55, d = W * (.52 + r() * .16); pads.push([[fork[0] + Math.cos(a) * d, h * (.84 + r() * .07), fork[2] + Math.sin(a) * d], [W * (.4 + r() * .08), h * .078, W * (.4 + r() * .08)]]); }
    pads.push([[fork[0], h * .935, fork[2]], [W * .56, h * .075, W * .56]]);
    const H = [h * .76, h * 1.01];
    pads.forEach(([c, rad], k) => {
      const mid = [M.lerp(fork[0], c[0], .55), M.lerp(fork[1], c[1], .66), M.lerp(fork[2], c[2], .55)];
      full.w = 1; for (const g of [[{ p: fork, r: h * .02 }, { p: mid, r: h * .0125 }, { p: [M.lerp(mid[0], c[0], .7), c[1] - rad[1] * .7, M.lerp(mid[2], c[2], .7)], r: h * .006 }, { p: [c[0], c[1], c[2]], r: h * .0015 }], ...[1, -1].map(s => { const e = [c[0] - (c[2] - fork[2]) * .42 * s, c[1] - rad[1] * .2, c[2] + (c[0] - fork[0]) * .42 * s]; return [{ p: mid, r: h * .0085 }, { p: [M.lerp(mid[0], e[0], .6), M.lerp(mid[1], e[1], .75), M.lerp(mid[2], e[2], .6)], r: h * .005 }, { p: e, r: h * .0012 }]; })]) { const mk = full.mark(); full.tube(g, 5, shade(bark, .86), { up: [.3, .05, 1], open: true }); full.aim(mk, q => g[Math.min(g.length - 1, Math.floor(q / 5))].p); } full.w = 0;
      if (low > 1) G.heart(b, c, rad, A, 1.1);
      G.sprigs(r, c, rad, o.n, { cell: 'acacia', size: o.size, A, B, h: H, roll: .42, in: .3 }, [fork[0], h * .5, fork[2]], low, S);
    });
    S.sort((x, y) => y[0] - x[0]).forEach(q => q[1](b)); b.hid(); if (low < 2) pads.forEach(([c, rad]) => b.card(add(c, [0, 1, 0], -.05), [1, .1, .2], Math.min(1, rad[0] * .7), 'acacia', [shade(A, .62), shade(A, .74)], [.45, .45], [0, 1, 0], { same: 1 }));
    return b.done();
  }
  /* a baobab: a barrel of a trunk, folded like an elephant's skin, with stubby limbs that look like roots in the air */
  function baobab(seed, low) {
    const r = M.rng(seed), n = new HM.Noise(seed), b = new MB(), C = hx('#a08672'), D = hx('#6f5b50'), h = 8.6, A = hx('#6f7a35'), B = hx('#aeb35a'), S = []; b.lite = low;
    const fold = (a, t) => 1 + .06 * Math.sin(a * 7 + t * 2) + .035 * Math.sin(a * 13 + 1) + .1 * (1 - t) * Math.pow(Math.max(0, Math.sin(a * 3 + .6)), 2), R = t => 1.95 * (1 + .42 * Math.pow(1 - t, 7)) * (1 - .1 * Math.sin(t * 3) * t) * (t > .8 ? M.lerp(1, .52, sm(.8, 1, t)) : 1);
    column(b, low ? 6 : 11, low ? 10 : 22, -.4, h, (a, t) => [R(t) * fold(a, t) * (1 + .05 * n.n2(a * 2, t * 5)), t * t * .3, 0], (a, t, q) => shade(mix(D, C, M.sat((q / R(t) - .9) * 4)), .82 + .2 * t));
    b.ell([.3, h - .1, 0], [1.05, .5, 1.05], 9, 5, shade(C, .95)).firm();
    for (let k = 0; k < 9; k++) {
      const a = k * 2.39996 + r() * .5, t = k / 9, d = .55 + .35 * (1 - t), l = 2.1 + r() * 1.5, up = .5 + r() * .7 + t * .6, p = [.3 + Math.cos(a) * d, h - .55 + t * .4, Math.sin(a) * d], m = [p[0] + Math.cos(a) * l * .5, p[1] + up * .5, p[2] + Math.sin(a) * l * .5], e = [p[0] + Math.cos(a + .3) * l, p[1] + up * 1.25, p[2] + Math.sin(a + .3) * l], w = .42 * (1 - t * .35);
      bone(b, [[...p, w], [...m, w * .62], [...e, w * .3]], (u, q) => shade(C, .8 + .16 * u), low ? 5 : 7, { open: true });
      for (const s of [1, -1, .2]) { const q = l * (.4 + r() * .3), f = a + .3 + s * .75, z = [e[0] + Math.cos(f) * q, e[1] + q * (.35 + r() * .5), e[2] + Math.sin(f) * q]; if (!low) bone(b, [[...e, w * .28], [M.lerp(e[0], z[0], .55), M.lerp(e[1], z[1], .45), M.lerp(e[2], z[2], .55), w * .16], [...z, .012]], shade(C, .86), 5, { open: true }); G.sprigs(r, z, [.62, .4, .62], 5, { cell: 'acacia', size: .95, A, B, h: [h, h + 3], in: .3 }, [0, h - 1, 0], low, S); }
    }
    if (low > 1) { b.ico([.2, h + 1, 0], [3, 1, 3], 0, null, shade(C, .7)); return b.done(); }
    S.forEach(q => q[1](b)); return b.done();
  }
  /* a termite castle of baked red earth */
  function termite(seed) {
    const r = M.rng(seed), n = new HM.Noise(seed), b = new MB(), A = hx('#b3673c'), B = hx('#7d4325');
    for (const [x, z, R, h] of [[0, 0, .82, 2.9], [.62, .2, .46, 1.75], [-.35, .52, .5, 1.45], [-.3, -.55, .4, 1.1]]) column(b, 9, 11, -.2, h, (a, t) => { const q = R * Math.pow(1 - t, .62) * (1 + .3 * n.n2(a * 1.6 + x * 9, t * 4.5 + z * 7) + .12 * Math.sin(a * 4 + t * 9)) + .035 * (1 - t); return [q, x + t * .12, z]; }, (a, t) => shade(mix(B, A, M.sat(.35 + .5 * t + .5 * n.n2(a * 3, t * 9))), .8 + .25 * t));
    return b.firm().done();
  }
  /* what the lions left: ribs, a spine and a horned skull in the grass */
  function carcass(seed) {
    const r = M.rng(seed), b = new MB(), C = hx('#e3d7bd'), D = hx('#b6a582'), k1 = (u, t) => mix(D, C, .5 + .5 * u);
    bone(b, [[0, .16, -1, .05], [.03, .32, -.5, .06], [0, .36, .1, .06], [-.04, .22, .8, .045], [-.02, .1, 1.1, .035]], k1, 6);
    for (let i = 0; i < 7; i++) { const z = -.66 + i * .2, y = .34 - Math.abs(i - 3) * .02, l = .42 - Math.abs(i - 3) * .035; for (const s of [1, -1]) { if (i === 5 && s > 0) continue; bone(b, [[0, y, z, .02], [s * l * .8, y + .12, z + .02, .018], [s * l * 1.05, y - .12, z + .05, .015], [s * l * .7, -.04, z + .08, .01]], k1, 5); } }
    b.ell([.5, .14, 1.35], [.13, .12, .26], 8, 6, v => shade(C, .8 + .2 * v)); b.ell([.53, .1, 1.62], [.07, .07, .17], 7, 5, C); for (const s of [1, -1]) { b.ell([.5 + s * .09, .17, 1.45], [.035, .035, .045], 6, 4, hx('#3a3026')); bone(b, [[.5 + s * .1, .2, 1.22, .05], [.5 + s * .36, .16, 1.16, .042], [.5 + s * .52, .34, 1.22, .03], [.5 + s * .44, .54, 1.32, .008]], hx('#4a4038'), 6); }
    return b.done();
  }
  VEG.acacia = () => ({ lods: three(acacia, 301, { h: 6.6, w: 4.7, arms: 6, n: 30, size: 1.5, bark: '#6b5546', dark: '#56622c', lite: '#b0a552' }), r: 6.6, h: 6.9, near: 92, two: true, thin: [2, 4], mat: LEAF });
  VEG.acaciaB = () => ({ lods: three(acacia, 317, { h: 4.3, w: 2.7, arms: 5, n: 20, size: 1.2, fork: .28, bark: '#75604e', dark: '#606a30', lite: '#bcae5c' }), r: 4, h: 4.6, near: 80, two: true, thin: [1.6, 3.4], mat: LEAF });
  VEG.baobab = () => ({ lods: [baobab(331, 0), baobab(331, 1), baobab(331, 2)], r: 5.6, h: 11.5, near: 96, two: true, mat: LEAF });
  VEG.termite = () => ({ lods: [termite(337)], r: 1.3, h: 3, mat: ROCK });
  VEG.kopje = () => ({ lods: [granite(341, [3.4, 2.7, 3], 3, '#a58d78', '#77665c')], r: 3.9, h: 4, mat: ROCK });
  VEG.granite = () => ({ lods: [granite(347, [1.25, .95, 1.1], 2, '#a8917c', '#7b6a5f'), granite(347, [1.25, .95, 1.1], 1, '#a8917c', '#7b6a5f')], r: 1.5, h: 1.4, far: 175, mat: ROCK });
  VEG.thorn = () => ({ lods: three(G.shrub, 353, { w: .95, h: 1.15, n: 15, size: .68, cell: 'acacia', roll: .8, dark: '#5f6330', lite: '#b3a95e' }), near: 46, r: 1.35, h: 1.4, far: 190, two: true, thin: [.7, 1.7], mat: LEAF });
  VEG.tall = () => ({ lods: [G.wisp(359, { n: 34, w: 1.1, h: 1.28, arch: .4, bw: .015, droop: .2, dark: '#a07c3e', lite: '#ecd08a' })], r: 1, h: 1.35, far: 125, noCast: true, mat: BLADE });
  VEG.carcass = () => ({ lods: [carcass(367)], r: 1.8, h: .7, far: 150, mat: [.8, .06, .2, 0] });
  Object.assign(SOLID, { acacia: [.34, 2.6], acaciaB: [.24, 1.6], baobab: [2.15, 9], termite: [.85, 2.1], kopje: [3, 3.6], granite: [1.1, 1.2] }); Object.assign(STONE, { termite: 1, kopje: 1, granite: 1 }); Object.assign(COVER, { thorn: 1.3, tall: 1.05 }); Object.assign(SNAG, { thorn: [.9, 1, 0] }); Object.assign(BIG, { acacia: 5, acaciaB: 3, baobab: 4.4, kopje: 3.4, termite: 1 });

  const HOLE = [24, 6], RIVER = [[-176, 96], [-120, 74], [-70, 84], [-34, 52], [8, 40], [26, 22], [24, 6], [44, -22], [34, -58], [62, -92], [104, -104], [176, -150]], LOOK = [-60, 14], DEN = [82, 62];
  BIOMES.savanna = {
    draw: [[24, 6, 38]], seed: 6203, water: 0, spawn: [0, -126, 0],
    height(x, z, n) {
      let h = 3 + 3.2 * n.fbm(x * .0085, z * .0085, 4) + .45 * n.fbm(x * .045, z * .045, 3); h = Math.max(h, 1.3);
      /* a river that only runs in the wet season. Its bed is the quiet way to the water */
      const q = way(x + n.fbm(x * .02, z * .02, 2) * 16, z, RIVER); h -= sm(15, 6.5, q[0]) * Math.min(h - .55, 2.3);
      const w = hyp((x - HOLE[0]) * .82, z - HOLE[1]) + n.fbm(x * .045, z * .045, 3) * 9; h = M.lerp(-1.5, h, sm(11, 27, w));
      /* the lookout: a granite hill with one easy way up, from the south */
      const k = hyp(x - LOOK[0], z - LOOK[1]) + n.fbm(x * .07, z * .07, 3) * 4.5; h = Math.max(h, h + sm(16.5, 10, k) * (11.2 - h));
      const up = seg(x, z, [LOOK[0] + 1, LOOK[1] - 6], [LOOK[0] + 15, LOOK[1] - 37]); h = Math.max(h, M.lerp(h, M.lerp(11, h, sm(0, 1, up[1])), sm(6, 2.6, up[0])));
      const d = hyp(x - DEN[0], z - DEN[1]) + n.fbm(x * .06, z * .06, 3) * 7; h += sm(21, 9, d) * 4.6;
      return h + sm(147, 190, hyp(x, z)) * 7;
    },
    /* game trails all lead to the water */
    dirt(x, z, n) {
      const dx = x - HOLE[0], dz = z - HOLE[1], d = hyp(dx, dz), a = Math.atan2(dx, dz); let k = sm(33, 24, d + n.n2(x * .12, z * .12) * 5) + sm(7.5, 4.5, way(x + n.fbm(x * .02, z * .02, 2) * 16, z, RIVER)[0]);
      for (const t of [-2.75, -1.95, -.9, .35, 1.3, 2.35]) { const q = Math.abs(M.wrap(a - t - .28 * Math.sin(d * .043 + t * 3))) * d; k = Math.max(k, sm(1.9, .8, q) * sm(150, 120, d) * .95); }
      return k;
    },
    grass: (x, z, n) => .82 + .55 * n.fbm(x * .03, z * .03, 3) - .9 * sm(17, 10, hyp(x - LOOK[0], z - LOOK[1])),
    keep: (x, z) => hyp(x - LOOK[0], z - LOOK[1]) < 11 || seg(x, z, [LOOK[0] + 1, LOOK[1] - 6], [LOOK[0] + 15, LOOK[1] - 37])[0] < 4,
    trees: { gap: 15.5, dens: (x, z, n) => .36 + n.fbm(x * .014, z * .014, 3) * 1.15 - sm(40, 26, hyp(x - HOLE[0], z - HOLE[1])), kinds: [['acacia', 5], ['acaciaB', 4], ['dead', .7]] },
    marks: [
      { k: 'baobab', x: -26, z: -70, s: 1.1, yaw: .4, keep: 7 }, { k: 'baobab', x: 52, z: 34, s: 1, yaw: 2, keep: 7 }, { k: 'baobab', x: -96, z: -34, s: 1.2, yaw: 1, keep: 7 }, { k: 'baobab', x: 104, z: -28, s: .95, yaw: 4, keep: 7 }, { k: 'baobab', x: -8, z: 104, s: 1.15, yaw: 5, keep: 7 }, { k: 'baobab', x: -118, z: 70, s: .9, yaw: 3, keep: 7 },
      ...[[-72, 9, 1.05, -.4], [-69.5, 21, 1.2, .3], [-58, 26, 1.1, 0], [-48.5, 18, 1, .2], [-50, 7, .8, .9], [-71, 0, .75, 1.3], [-69.2, 20.7, .5, 4.3], [-58.3, 25.7, .55, 3.7], [-65.5, 24.5, .6, -.2]].map((q, i) => ({ k: 'kopje', x: q[0], z: q[1], s: q[2], y: q[3], yaw: i * 1.7, keep: 3.5 })),
      ...[[78, 52, 1], [88, 54, .85], [93, 64, 1.1], [86, 73, .95], [74, 70, 1.15], [70, 60, .7], [81, 57, .55], [89, 60, 1.25], [79, 66, .8]].map((q, i) => ({ k: 'kopje', x: q[0], z: q[1], s: q[2], y: -.3, yaw: i * 2.3, keep: 3.5 })),
      { k: 'carcass', x: 66, z: 50, s: 1.3, yaw: .8 }, { k: 'carcass', x: 47, z: 15, s: 1, yaw: 2.4 }, { k: 'carcass', x: -40, z: -104, s: 1.1, yaw: 4 }
    ],
    groves: [['acacia', 44, 30, 10, 3, .9, 1.1], ['thorn', 82, 62, 24, 26, .9, 1.4], ['thorn', -60, 14, 26, 22, .8, 1.3], ['reed', 24, 6, 27, 46, .8, 1.15, -.5]],
    plants: [['thorn', 170, .7, 1.35], ['tall', 1500, .75, 1.35, (x, z, n) => sm(-.02, .22, n.fbm(x * .022 + 7, z * .022, 3)) - (way(x, z, RIVER)[0] < 7 ? 1 : 0)], ['termite', 40, .6, 1.25], ['granite', 110, .4, 1.5], ['dry', 420, .8, 1.5], ['flowerRed', 130, .8, 1.2], ['log', 16, .8, 1.1]],
    shore: [],
    far: {
      rings: [{ d: 215, w: 90, h: 15, f: 2.6, a: '#8a7350', b: '#a98e62', haze: .42, pow: .9 }, { d: 400, w: 190, h: 46, f: 1.8, a: '#6f6a6e', b: '#94867e', haze: .58, pow: 1.1 }],
      /* one old volcano, alone on the plain, with snow on its flat top */
      extra(b, n) { const A = hx('#4a5878'), B = hx('#6d7390'), S = hx('#ffffff'), cx = -120, cz = 610, R = 300, H = 205, id = [], mk = b.mark(); for (let k = 0; k <= 14; k++) { const t = k / 14, row = []; for (let j = 0; j < 48; j++) { const a = j / 48 * TAU, e = R * (1 - t) * (1 + .12 * n.n2(Math.cos(a) * 3, Math.sin(a) * 3)) + 38 * t, y = H * Math.pow(t, 1.75) * (1 + .05 * n.n2(Math.cos(a) * 7 + t * 3, Math.sin(a) * 7)) - 8, s = sm(.63, .78, t + .13 * n.n2(Math.cos(a) * 9, Math.sin(a) * 9) + .05 * Math.sin(a * 11)); row.push(b.v(cx + Math.cos(a) * e, y, cz + Math.sin(a) * e * .8, mix(mix(A, B, t), S, s), .3)); } id.push(row); } const c = b.v(cx, H - 20, cz, S, .3); for (let k = 0; k < 14; k++) for (let j = 0; j < 48; j++) { const i = (j + 1) % 48; b.t(id[k][j], id[k + 1][j], id[k][i]); b.t(id[k][i], id[k + 1][j], id[k + 1][i]); } for (let j = 0; j < 48; j++) b.t(id[14][j], c, id[14][(j + 1) % 48]); b.smooth(mk[0], mk[1]); }
    },
    step: (x, z, h, w) => h < w.water ? 'water' : h < 1 || w.B.dirt(x, z, w.ns0) > .6 ? 'sand' : 'grass',
    env: {
      sun: [-.62, .27, .74], sunCol: [3.3, 1.95, .88], sky: [.33, .38, .55], gnd: [.34, .22, .1],
      fogCol: [.58, .42, .33], fogSun: [1.18, .66, .3], fog: [.0031, 0, .035, 1],
      skyTop: [.05, .17, .46], skyMid: [.36, .42, .52], skyP: [6.5, 9, 0, 0],
      cloud: [.53, .8, .11, .0012], cloudLit: [1.5, 1, .66], cloudDark: [.46, .36, .42],
      ground: ['#cfa858', '#b3873f', '#a97447', '#a08672', '#6f5d52', '#6e543c', '#ffffff'], terr: [0, 0, 0, .7], land: [0, 0, 0, 1],
      grass: [40, .58, .13], tip: '#ffe2a0', sway: [.9, .3, .6, 1],
      shallow: [.26, .2, .12], deep: [.07, .1, .09], clarity: 1.9,
      amb: [{ p: [28, .05, .016, 1], n: 420, a: [2, 1.3, .7], b: [1.7, 1.2, .7] }, { p: [34, .22, .03, 0], n: 60, a: [1.5, 1.1, .5], b: [1.3, 1, .5] }],
      grade: [1.02, 1.16, 1.1, .34], lift: [.016, .006, .004], gain: [1.04, 1, .93], rays: .28, bloom: .3, cut: 1.5
    }
  };

  /* ================= 6. the drowned temple ================= */
  const SAND = hx('#9c9580'), SAND2 = hx('#6f6c5b'), MOSSY = hx('#5f7038');
  /* one block of weathered stone. Moss grows where rain stays: on top */
  const block = (b, r, c, s, o) => { const t = .82 + r() * .26, A = shade(mix(SAND, SAND2, r()), t), g = mix(A, MOSSY, .35 + r() * .5); b.box(c, s, (p, i) => i === 2 ? g : p[1] < 0 ? shade(A, .78) : A, o); };
  const turned = (b, x, y, z, yaw, f) => { const c = Math.cos(yaw), n = Math.sin(yaw), old = b.xf; b.xf = new Float32Array([c, 0, -n, 0, 0, 1, 0, 0, n, 0, c, 0, x, y, z, 1]); f(); b.xf = old; };
  /* a tower of the old kingdom: a square chamber with four doors under a tall crown of ever smaller storeys, and a bud on top */
  function prasat(seed, o) {
    const r = M.rng(seed), b = new MB(), D = hx('#16150f'), w = o.w, H = o.h;
    block(b, r, [0, .3, 0], [w * 1.5, .6, w * 1.5]); block(b, r, [0, .8, 0], [w * 1.28, .5, w * 1.28]); block(b, r, [0, 1.05 + H * .5, 0], [w, H, w]);
    for (let k = 0; k < 4; k++) turned(b, 0, 1.05, 0, k * TAU / 4, () => { block(b, r, [0, H * .36, w * .53], [w * .52, H * .74, w * .16]); b.box([0, H * .31, w * .62], [w * .27, H * .6, .05], D); for (const x of [-1, 1]) block(b, r, [x * w * .2, H * .33, w * .64], [w * .09, H * .66, w * .1]); block(b, r, [0, H * .7, w * .64], [w * .58, H * .09, w * .14]);
      b.poly([[-w * .32, H * .74, w * .66], [w * .32, H * .74, w * .66], [w * .2, H * .97, w * .64], [0, H * 1.14, w * .62], [-w * .2, H * .97, w * .64]], shade(SAND, .96)); });
    block(b, r, [0, 1.05 + H * 1.03, 0], [w * 1.14, H * .1, w * 1.14]); let y = 1.05 + H * 1.08;
    for (let k = 0; k < o.n; k++) {
      const t = (k + 1) / (o.n + .6), q = w * .94 * Math.pow(1 - t, .62) + w * .12, hh = H * .3 * (1 - t * .4); if (o.broken && k > o.broken) break;
      block(b, r, [0, y + hh * .5, 0], [q, hh, q]); block(b, r, [0, y + hh, 0], [q * 1.13, hh * .2, q * 1.13]);
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0]]) { const e = x && z ? .17 : .22; if (r() < .1) continue; block(b, r, [x * q * .52, y + hh * 1.32, z * q * .52], [q * e, hh * .62, q * e], { taper: .3 }); }
      y += hh * 1.1;
    }
    if (!o.broken) { b.ell([0, y + w * .12, 0], [w * .2, w * .15, w * .2], 10, 5, shade(SAND, .9)); b.ell([0, y + w * .34, 0], [w * .13, w * .24, w * .13], 9, 6, shade(SAND, 1)); }
    return b.firm().done();
  }
  /* the gate: a passage under three small crowns */
  function gate(seed) {
    const r = M.rng(seed), b = new MB();
    for (const s of [-1, 1]) { block(b, r, [s * 3.1, .3, 0], [2.7, .7, 3.1]); block(b, r, [s * 3, 2.6, 0], [2, 4.2, 2.4]); block(b, r, [s * 3, 4.85, 0], [2.5, .4, 2.9]); for (let k = 0, y = 5.05, w = 1.9; k < 3; k++) { block(b, r, [s * 3, y + .36, 0], [w, .72, w]); block(b, r, [s * 3, y + .78, 0], [w * 1.15, .16, w * 1.15]); y += .86; w *= .72; } b.ell([s * 3, 7.85, 0], [.3, .5, .3], 8, 5, SAND); for (const z of [1.25, -1.25]) b.box([s * 3, 2.1, z], [.9, 2.6, .06], hx('#1b1a13')); }
    block(b, r, [0, 4.35, 0], [4.6, .9, 2]); block(b, r, [0, 5, 0], [4.2, .5, 2.4]); b.poly([[-1.9, 5.2, 1.1], [1.9, 5.2, 1.1], [1, 6.3, 1], [0, 7, .95], [-1, 6.3, 1]], SAND); b.poly([[-1.9, 5.2, -1.1], [1.9, 5.2, -1.1], [1, 6.3, -1], [0, 7, -.95], [-1, 6.3, -1]], SAND); block(b, r, [0, 5.7, 0], [2.3, 1, 1.5], { taper: .5 });
    return b.firm().done();
  }
  function pillar(seed, h, fallen) {
    const r = M.rng(seed), b = new MB(); block(b, r, [0, .2, 0], [1.1, .5, 1.1]); for (let k = 0, y = .45; y < h; k++) { const q = Math.min(h - y, .8 + r() * .5); block(b, r, [(r() - .5) * .05, y + q / 2, (r() - .5) * .05], [.68, q - .02, .68]); y += q; }
    if (!fallen) { block(b, r, [0, h + .14, 0], [.95, .28, .95]); block(b, r, [0, h + .38, 0], [1.2, .22, 1.2]); } else for (let k = 0; k < 3; k++) { const a = r() * TAU, d = 1.1 + r() * 1.4; turned(b, Math.cos(a) * d, .18, Math.sin(a) * d, r() * 3, () => block(b, r, [0, 0, 0], [.7, .62, 1 + r() * .6])); }
    return b.firm().done();
  }
  /* four meters of the steps that carry the terraces. Its back is buried in the hill */
  function tier(seed) { const r = M.rng(seed), b = new MB(); for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) { const w = 4 / 3; block(b, r, [(j - 1) * w + (r() - .5) * .04, k * .64 + .1, -k * .52 - .9 + (r() - .5) * .05], [w - .03, .68, 1.9]); } return b.firm().done(); }
  /* one flight, 5.5 m long and 1 high, with a wall on each side */
  function stairs(seed) { const r = M.rng(seed), b = new MB(); for (let k = 0; k < 9; k++) for (let j = 0; j < 3; j++) block(b, r, [(j - 1) * 1.83, (k + .6) / 9 - .32, k * .611 + .36], [1.81, .68, .74]); for (const s of [1, -1]) for (let k = 0; k < 3; k++) block(b, r, [s * 3.5, .12 + k * .3, .9 + k * 1.95], [1.5, 1.05 + k * .06, 1.93]); return b.firm().done(); }
  function rail(seed) { const r = M.rng(seed), b = new MB(); for (const x of [-1.6, 0, 1.6]) block(b, r, [x, .38, 0], [.36, .86, .36]); block(b, r, [0, .86, 0], [4, .26, .34]); block(b, r, [0, .1, 0], [4, .3, .5]); return b.firm().done(); }
  function wallrun(seed) { const r = M.rng(seed), b = new MB(); for (let j = 0; j < 5; j++) for (let k = 0; k < 4; k++) { if (k > 3.2 - Math.abs(j - 1.4) * .9 + r() * .8) continue; block(b, r, [(j - 2) * 1.25 + (k % 2) * .3, k * .7 + .3, (r() - .5) * .08], [1.22, .68, .9]); } for (let k = 0; k < 4; k++) turned(b, (r() - .3) * 5, .2, 1 + r() * 1.3, r() * 3, () => block(b, r, [0, 0, 0], [1, .6, .7])); return b.firm().done(); }
  /* the keepers of the place: tigers of stone, upright, with a paw on a ball */
  function guardian(seed) {
    const r = M.rng(seed), b = new MB(), c = (v, k) => mix(shade(SAND, .72 + .3 * Math.max(0, v)), MOSSY, M.sat(v * .7 - .35 + (k || 0))), cut = shade(SAND2, .42);
    const stripe = (x, y, z, w, h, t) => { for (const s of [1, -1]) bone(b, [[s * x, y, z, .01], [s * (x + w * .5), y + h * .6, z + t * .5, .045], [s * (x + w), y + h, z + t, .01]], cut, 5); };
    block(b, r, [0, .45, 0], [2.3, .9, 3]); block(b, r, [0, 1.02, 0], [2, .26, 2.7]);
    b.ell([0, 1.9, -.55], [.78, .85, .85], 12, 8, c); b.tube([{ p: [0, 1.8, -.5], r: [.72, .7] }, { p: [0, 2.6, -.1], r: [.66, .6] }, { p: [0, 3.25, .22], r: [.55, .5] }, { p: [0, 3.55, .34], r: [.42, .4] }], 12, u => c(u * .4)); b.ell([0, 3.75, .5], [.56, .5, .54], 12, 8, c); b.ell([0, 3.56, .98], [.31, .22, .3], 10, 6, c); b.ell([0, 3.38, .95], [.26, .14, .24], 8, 5, v => c(v * .5));
    for (const s of [1, -1]) { b.tube([{ p: [s * .42, 2.7, .25], r: .3 }, { p: [s * .46, 1.9, .55], r: .22 }, { p: [s * .46, 1.3, .68], r: .2 }, { p: [s * .46, 1.18, .74], r: .25 }], 9, u => c(.1)); b.ell([s * .47, 1.24, .92], [.24, .15, .34], 8, 5, c); b.ell([s * .72, 1.5, -.2], [.34, .5, .62], 9, 6, c); b.ell([s * .4, 4.18, .36], [.19, .24, .1], 8, 5, c); b.ell([s * .24, 3.86, .93], [.1, .085, .06], 7, 5, hx('#2b2a20')); b.ell([s * .35, 4, .72], [.16, .06, .16], 6, 4, c); b.ell([s * .3, 3.5, .9], [.2, .2, .22], 8, 5, c); bone(b, [[s * .13, 3.42, 1.24, .05], [s * .13, 3.22, 1.25, .012]], shade(SAND, 1.1), 5); b.ell([s * .46, 3.55, .5], [.22, .4, .3], 8, 5, c); }
    b.ell([0, 3.66, 1.26], [.13, .09, .08], 7, 5, cut); b.box([0, 3.34, 1.2], [.34, .05, .1], cut); stripe(.06, 4.08, .86, .2, .12, -.16); stripe(.06, 4.2, .62, .24, .02, -.1); stripe(.1, 3, .74, .42, .1, -.14); stripe(.1, 2.6, .58, .46, .1, -.16); stripe(.36, 2.95, -.02, .3, -.2, -.3); stripe(.45, 2.5, -.25, .28, -.24, -.24); stripe(.5, 2.1, -.5, .3, -.26, -.2); stripe(.5, 3.5, .82, .16, .1, -.28); stripe(.5, 3.3, .7, .18, 0, -.3);
    bone(b, [[.5, 1.3, -1.2, .16], [.95, 1.3, -.7, .15], [1, 1.4, .1, .13], [.94, 1.7, .4, .12]], c(.2), 7);
    return b.firm().done();
  }
  /* a giant of the forest, with roots like walls and a roof of its own. Lianas hang from it */
  function kapok(seed, o, low) {
    const r = M.rng(seed), b = new MB(), no = new MB(), full = low ? no : b, h = o.h, bark = hx(o.bark), A = hx(o.dark), B = hx(o.lite), S = [], LB = []; b.lite = low;
    b.w = 1; column(b, low ? 5 : 8, low ? 7 : 11, -.4, h * .8, (a, t) => [h * .034 * (1 - t * .45) * (1 + .5 * Math.pow(1 - t, 9)), 0, 0], (a, t) => shade(bark, .8 + .2 * t));
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + r() * .5, l = 1.9 + r() * 1.5, q = 2.4 + r() * 2.4, c = Math.cos(a), s = Math.sin(a), w = .11; for (const e of [1, -1]) { const mk = b.mark(), id = [[.3, q], [.55, q * .62], [1, q * .34], [l * .72, q * .13], [l, -.3], [.3, -.4]].map(p => b.v(c * p[0] - s * w * e * (1.3 - p[0] / l), p[1], s * p[0] + c * w * e * (1.3 - p[0] / l), shade(bark, .78 + .14 * p[1] / q))); for (let i = 1; i < 5; i++) if (e > 0) b.t(id[0], id[i], id[i + 1]); else b.t(id[0], id[i + 1], id[i]); b.smooth(mk[0], mk[1]); } }
    b.w = 0; b.firm(); const n = o.lobes; for (let k = 0; k < n; k++) { const a = k * 2.39996 + r() * .4, d = k ? o.w * (.34 + .3 * (k / n) + r() * .1) : 0, y = h * (k ? .84 + ((k * 3) % n) / n * .1 : .95), q = o.w * (k ? .36 + r() * .1 : .44); LB.push([[Math.cos(a) * d, y, Math.sin(a) * d], [q, q * .52, q]]); }
    const H = [h * .76, h * 1.02]; LB.forEach(([c, rad], k) => { G.bough(full, r, [0, h * (.6 + .12 * (k % 3) / 2), 0], c, h * .014, bark, 1); if (low > 1) G.heart(b, c, rad, A, 1.1); G.sprigs(r, c, rad, o.n, { cell: 'shrub', size: o.size, A, B, h: H, in: .5 }, [0, h * .74, 0], low, S); for (let m = 0; m < 3; m++) { const f = r() * TAU, e = rad[0] * (.3 + r() * .6), l = 3 + r() * 2; if (!low || m === 0) G.moss(b, r, c[0] + Math.cos(f) * e, c[1] - rad[1] * .4, c[2] + Math.sin(f) * e, l, hx('#4f6f35'), m > 0); } });
    S.sort((x, y) => y[0] - x[0]).forEach(q => q[1](b)); b.hid(); if (low < 2) LB.forEach(([c, rad]) => G.inside(b, c, rad, { A, cell: 'shrub' }));
    return b.done();
  }
  /* fronds: strips that arch out and droop, with a whole painted frond on each */
  function fronds(b, r, at, n, o) {
    for (let k = 0; k < n; k++) {
      const a = k * 2.39996 + r() * .4, t = k / n, l = o.l * (.82 + r() * .3), up = M.lerp(o.up[0], o.up[1], t) + (r() - .5) * .16, w = l * o.w, dx = Math.cos(a), dz = Math.sin(a), tone = r(), N = o.n || 5, g = [];
      for (let i = 0; i <= N; i++) { const s = i / N, q = l * s * Math.cos(up * (1 - s * .35)), y = l * (Math.sin(up) * s - (o.drop + .25 * (1 - t)) * s * s), ww = w * (i === 0 ? .35 : 1); g.push([-1, 0, 1].map(j => b.lv([at[0] + dx * q - dz * j * ww, at[1] + y - Math.abs(j) * ww * (o.fold || .25), at[2] + dz * q + dx * j * ww], shade(mix(o.A, o.B, M.sat(.15 + tone * .5 + s * .3)), .66 + .4 * s), .2 + s * .7, o.cell, j * .5 + .5, 1 - s * .99, nrm([dx * .3 - dz * j * .35, .9, dz * .3 + dx * j * .35])))); }
      for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { b.t(g[i][j], g[i][j + 1], g[i + 1][j + 1]); b.t(g[i][j], g[i + 1][j + 1], g[i + 1][j]); }
    }
  }
  function palm(seed, o) {
    const r = M.rng(seed), b = new MB(), h = o.h, lx = o.lean * h, c = hx(o.bark); b.w = 1;
    b.tube([0, .05, .25, .5, .75, 1].map(t => ({ p: [lx * t * t, t * h - (t ? 0 : .3), 0], r: o.r * (t ? 1 - t * .35 : 1.5) })), 8, (u, t, k, q) => shade(c, .82 + .14 * q), { up: [0, 0, 1], open: true }).firm(); b.w = 0;
    fronds(b, r, [lx, h - .05, 0], o.n, { l: o.l, w: .17, up: [-.25, 1.15], drop: .62, cell: 'palm', A: hx(o.dark), B: hx(o.lite) });
    return b.done();
  }
  function banana(seed) { const r = M.rng(seed), b = new MB(), c = hx('#7d8a4a'); b.tube([{ p: [0, -.1, 0], r: .17 }, { p: [0, .6, 0], r: .13 }, { p: [.03, 1.3, 0], r: .1 }], 7, (u, t) => shade(c, .7 + .3 * t), { up: [0, 0, 1], open: true }); fronds(b, r, [.03, 1.15, 0], 9, { l: 2.1, w: .165, up: [.1, 1.35], drop: .75, fold: .12, n: 4, cell: 'banana', A: hx('#3f7a30'), B: hx('#a5cf55') }); return b.done(); }
  /* a stand of bamboo: canes that lean apart, each with plumes of narrow leaves */
  function bamboo(seed, o, low) {
    const r = M.rng(seed), b = new MB(), A = hx('#3d6b2c'), B = hx('#a9c65a'), C = hx('#8fa552'), S = []; b.lite = low;
    for (let k = 0; k < o.n; k++) {
      const a = k * 2.39996, d = .16 * Math.sqrt(k) + r() * .1, h = o.h * (.68 + r() * .42), ln = .1 + r() * .16, P = t => [Math.cos(a) * (d + ln * h * t * t * (1 + t * .6)), h * (t - .07 * t * t * t), Math.sin(a) * (d + ln * h * t * t * (1 + t * .6))], col = mix(C, hx(r() < .25 ? '#b8a55a' : '#6f9440'), r() * .8);
      b.tube([0, .3, .6, .85, 1].map(t => ({ p: P(t), r: .052 * (1 - t * .8), a: t * .25 })), low ? 4 : 5, (u, t, i, q) => shade(col, .74 + .2 * t + .1 * q), { up: [.2, .1, 1], open: true });
      if (low < 2) for (let i = 0; i < 6; i++) { const t = .42 + i * .11, p = P(Math.min(1, t)), q = .55 * (1.25 - t); G.sprigs(r, [p[0], p[1] + .05, p[2]], [q, q * .6, q], 2, { cell: 'bamboo', size: 1.35, A, B, h: [0, o.h], roll: .5, in: .5 }, [0, h * .4, 0], low, S); } else b.ico(P(.8), [.7, 1.4, .7], 0, null, shade(A, .8), { a: .3 });
    }
    b.firm(); b.solid = 0; S.sort((x, y) => y[0] - x[0]).forEach(q => q[1](b)); return b.done();
  }
  function lotus(seed) {
    const r = M.rng(seed), b = new MB(), A = hx('#3f7a4a'), B = hx('#86b365'), P = hx('#f0a3bd'), Q = hx('#fde6ec');
    [[0, 0, .5, .03], [1, .35, .4, .03], [-.75, .7, .44, .03], [.3, -1, .36, .03], [-.9, -.5, .38, .03], [.55, .95, .34, .32], [-.15, .6, .3, .42], [-.45, -1.05, .28, .26]].forEach((q, k) => { const mk = b.mark(), c = b.v(q[0], q[3] - .03, q[1], A, q[3]), id = []; for (let j = 0; j < 11; j++) { const a = .2 + j / 10 * (TAU - .4) + k; id.push(b.v(q[0] + Math.cos(a) * q[2], q[3] + (q[3] > .1 ? .06 : .005), q[1] + Math.sin(a) * q[2], B, q[3])); } for (let j = 0; j < 10; j++) b.t(c, id[j + 1], id[j]); b.smooth(mk[0], mk[1]); if (q[3] > .1) b.cyl([q[0], -.4, q[1]], [q[0], q[3], q[1]], .012, .01, 4, shade(A, .8)); });
    for (const [x, z, y, s] of [[.1, .15, .46, 1], [-.55, .1, .34, .8], [.75, -.45, .52, .9]]) { b.cyl([x, -.4, z], [x, y, z], .012, .012, 4, shade(A, .8)); for (let g = 0; g < 2; g++) for (let j = 0; j < 7; j++) { const a = (j + g * .5) / 7 * TAU, e = g ? .55 : 1, T = (d, h, w) => [x + Math.cos(a) * d * s + Math.cos(a + 1.57) * w * s, y + h * s, z + Math.sin(a) * d * s + Math.sin(a + 1.57) * w * s]; b.poly([T(0, 0, 0), T(.1 * e, .05, -.055), T(.17 * e, .16, -.045), T(.2 * e, .25, 0), T(.17 * e, .16, .045), T(.1 * e, .05, .055)], p => mix(Q, P, M.sat((p[1] - y) * 4 / s))); } b.ell([x, y + .06 * s, z], [.04 * s, .05 * s, .04 * s], 6, 4, hx('#e9c64a')); }
    return b.done();
  }
  /* a ruin in the grip of a strangler fig: its roots pour over the walls like wax */
  function figruin(seed, low) {
    const r = M.rng(seed), b = new MB(), A = hx('#2f5527'), B = hx('#8bb04c'), R = hx('#9a8a72'), S = [], LB = [], h = 5; b.lite = low;
    const r2 = M.rng(seed + 1); block(b, r2, [0, .4, 0], [6.4, .8, 6.4]); for (const s of [1, -1]) { for (let k = 0; k < 5; k++) { block(b, r2, [s * 2.3, 1.3 + k * .85, 0], [1, .84, 5.2 - (k === 4 ? 1.4 : 0)]); if (s > 0 || k < 4) block(b, r2, [0, 1.3 + k * .85, s * 2.3], [5.4 - (s > 0 ? 0 : k * .5), .84, 1]); } } block(b, r2, [0, h + .5, 0], [5.8, .5, 5.8]); b.box([0, 1.9, 2.84], [1.3, 2.4, .06], hx('#14130e')); block(b, r2, [0, 3.35, 2.92], [2.2, .4, .5]);
    b.w = 1; for (let k = 0; k < (low ? 8 : 15); k++) { const a = k / (low ? 8 : 15) * TAU + r() * .25, c = Math.cos(a), s = Math.sin(a), q = Math.max(Math.abs(c), Math.abs(s)), e = 3.02 / q, w = .13 + r() * .16; bone(b, [[c * .5, h + 1.4, s * .5, w * 1.5], [c * e * .72, h + .95, s * e * .72, w * 1.25], [c * e, h + .2, s * e, w * 1.1], [c * e * 1.02 + (r() - .5) * .7, h * .5, s * e * 1.02 + (r() - .5) * .7, w], [c * e * 1.12, .9, s * e * 1.12, w * 1.15], [c * (e + 1.3 + r()), -.25, s * (e + 1.3 + r()), w * .6]], (u, t) => shade(R, .72 + .22 * u), 6, { open: true }); }
    column(b, 5, 8, h + .7, h + 4.6, (a, t) => [.95 * (1 - t * .45) * (1 + .5 * Math.pow(1 - t, 4)), 0, 0], (a, t) => shade(R, .8 + .1 * t)); b.w = 0; b.firm();
    for (let k = 0; k < 8; k++) { const a = k * 2.39996, d = k ? 1.9 + r() * 1.3 : 0, q = k ? 1.5 + r() * .5 : 1.9; LB.push([[Math.cos(a) * d, h + 5.3 + (k ? (k * 3 % 8) / 8 : 1.4), Math.sin(a) * d], [q, q * .68, q]]); }
    LB.forEach(([c, rad]) => { if (!low) G.bough(b, r, [0, h + 3.4, 0], c, .22, R, 1); if (low > 1) G.heart(b, c, rad, A, 1.1); G.sprigs(r, c, rad, 24, { cell: 'shrub', size: 1.2, A, B, h: [h + 3.6, h + 8], in: .5 }, [0, h + 3, 0], low, S); for (let m = 0; m < 3; m++) { const f = r() * TAU, e = rad[0] * .7; if (!low || m === 0) G.moss(b, r, c[0] + Math.cos(f) * e, c[1] - .6, c[2] + Math.sin(f) * e, 2 + r() * 1.8, hx('#55743a'), m > 0); } });
    S.sort((x, y) => y[0] - x[0]).forEach(q => q[1](b)); b.hid(); if (low < 2) LB.forEach(([c, rad]) => G.inside(b, c, rad, { A, cell: 'shrub' })); return b.done();
  }
  VEG.prasat = () => ({ lods: [prasat(401, { w: 6.4, h: 4.6, n: 6 })], r: 5.6, h: 17, mat: [.5, .05, .1, 0] });
  VEG.prasatS = () => ({ lods: [prasat(409, { w: 3.6, h: 3, n: 5 })], r: 3.2, h: 10, mat: [.5, .05, .1, 0] });
  VEG.prasatB = () => ({ lods: [prasat(419, { w: 3.8, h: 3, n: 5, broken: 1 })], r: 3.4, h: 7, mat: [.5, .05, .1, 0] });
  VEG.gate = () => ({ lods: [gate(421)], r: 5, h: 8.6, mat: [.5, .05, .1, 0] });
  VEG.pillar = () => ({ lods: [pillar(431, 3.6)], r: 1, h: 4.2, mat: [.5, .05, .1, 0] });
  VEG.pillarB = () => ({ lods: [pillar(433, 1.7, 1)], r: 2.6, h: 2, mat: [.5, .05, .1, 0] });
  VEG.tier = () => ({ lods: [tier(439)], r: 3, h: 2.4, mat: [.5, .05, .1, 0] });
  VEG.stairs = () => ({ lods: [stairs(441)], r: 6.4, h: 3, mat: [.5, .05, .1, 0] });
  VEG.rail = () => ({ lods: [rail(443)], r: 2.1, h: 1.1, far: 210, mat: [.5, .05, .1, 0] });
  VEG.wallrun = () => ({ lods: [wallrun(449)], r: 4, h: 3, mat: [.5, .05, .1, 0] });
  VEG.guardian = () => ({ lods: [guardian(457)], r: 2, h: 4.6, mat: [.5, .05, .1, 0] });
  VEG.kapok = () => ({ lods: three(kapok, 461, { h: 19, w: 7.2, lobes: 11, n: 30, size: 1.95, bark: '#8f826c', dark: '#2a5226', lite: '#7fa946' }), r: 7.6, h: 20, near: 96, two: true, thin: [2, 4], mat: LEAF });
  VEG.jungle = () => ({ lods: three(G.broadleaf, 463, { h: 10.5, w: 3.6, lobes: 9, n: 28, size: 1.3, cell: 'shrub', bark: '#6f6350', dark: '#2c5628', lite: '#8ab84c', thick: .024, squash: .7 }), r: 4.2, h: 10.5, near: 90, two: true, mat: LEAF });
  VEG.palm = () => ({ lods: [palm(467, { h: 8.6, r: .17, lean: .13, n: 17, l: 3.5, bark: '#8a7a64', dark: '#3c6a2c', lite: '#a6c455' })], r: 3.6, h: 10.5, two: true, mat: LEAF });
  VEG.palmS = () => ({ lods: [palm(479, { h: .9, r: .14, lean: .1, n: 13, l: 2.2, bark: '#7d6c56', dark: '#356628', lite: '#93bb4c' })], r: 2.1, h: 2.6, far: 190, two: true, mat: LEAF });
  VEG.banana = () => ({ lods: [banana(487)], r: 1.8, h: 2.9, far: 170, two: true, mat: LEAF });
  VEG.bamboo = () => ({ lods: three(bamboo, 491, { n: 13, h: 9.5 }), r: 3, h: 9.8, near: 70, two: true, thin: [1, 2.4], mat: LEAF });
  VEG.lotus = () => ({ lods: [lotus(499)], r: 1.4, h: .8, far: 130, two: true, noCast: true, mat: [.8, .25, .4, .5] });
  VEG.figruin = () => ({ lods: [figruin(503, 0), figruin(503, 1), figruin(503, 2)], r: 5.4, h: 13.5, near: 90, two: true, mat: LEAF });
  VEG.jfern = () => ({ lods: [G.fern(509, { n: 10, l: 1.05, h: .8, dark: '#24561f', lite: '#86bb45' })], r: 1.1, h: 1, far: 105, two: true, noCast: true, mat: BLADE });
  VEG.mossrock = () => ({ lods: [granite(521, [1.3, 1, 1.15], 2, '#7d8468', '#56633c'), granite(521, [1.3, 1, 1.15], 1, '#7d8468', '#56633c')], r: 1.6, h: 1.5, far: 175, mat: ROCK });
  VEG.crag = () => ({ lods: [G.rock(523, { s: [3.2, 4.6, 2.6], a: '#8a8d78', b: '#5f6a4a' }, 2)], r: 3.6, h: 6, mat: ROCK });
  VEG.orchid = () => ({ lods: [G.flowers(541, ['#e65a9b', '#f3b0d0', '#f7f0ff'])], r: .6, h: .5, far: 95, noCast: true, mat: BLADE });
  Object.assign(SOLID, { kapok: [.95, 14], jungle: [.3, 6], palm: [.24, 7], guardian: [1.5, 4.2], pillar: [.6, 4], pillarB: [.62, 1.7], mossrock: [1.15, 1.2], crag: [2.6, 5] });
  Object.assign(STONE, { prasat: 1, prasatS: 1, prasatB: 1, gate: 1, pillar: 1, pillarB: 1, tier: 1, stairs: 1, rail: 1, wallrun: 1, guardian: 1, mossrock: 1, crag: 1 });
  Object.assign(HULL, { prasat: [[0, 0, 3.9, 0, 15]], prasatS: [[0, 0, 2.2, 0, 9]], prasatB: [[0, 0, 2.3, 0, 6]], gate: [[-3.1, 0, 1.5, 0, 7], [3.1, 0, 1.5, 0, 7]], rail: [[-1.5, 0, .3, 0, .95], [-.5, 0, .3, 0, .95], [.5, 0, .3, 0, .95], [1.5, 0, .3, 0, .95]], wallrun: [[-2.2, 0, .6, 0, 1.6], [-1.1, 0, .6, 0, 2.6], [0, 0, .6, 0, 2.6], [1.1, 0, .6, 0, 2], [2.2, 0, .6, 0, 1]], figruin: [[0, 0, 3.5, 0, 6]], bamboo: [[0, 0, .42, 0, 6]] });
  Object.assign(COVER, { banana: 1.7, palmS: 1.7, jfern: .95, bamboo: 1.9 }); Object.assign(BIG, { kapok: 7.4, jungle: 4, palm: 2.6, bamboo: 2.4, prasat: 4.4, prasatS: 2.6, figruin: 5.6, gate: 3, guardian: 1.6 });

  const FALL = [-55.2, 73.6], BROOK = [[-50, 66], [-45, 44], [-49, 20], [-42, -6], [-26, -22]], SHRINE = [76, 24], ROAD = [[0, -150], [0, -126], [3, -98], [0, -62]], ROAD2 = [[6, -96], [38, -74], [70, -40], [76, 14]], ROAD3 = [[-2, -90], [-40, -74], [-82, -46], [-96, -8]];
  const box = (x, z, cx, cz, a, c) => Math.max(Math.abs(x - cx) - a, Math.abs(z - cz) - c);
  BIOMES.jungle = {
    draw: [[0, -24, 52], [-62, -92, 24], [52, -84, 24]], wade: .5, murmur: { pts: [[-52, 69]], reach: 95, white: 1, type: 'bandpass', f: 900, q: .35, v: .55 }, seed: 7331, water: 0, spawn: [0, -124, 0],
    height(x, z, n) {
      let h = 2.9 + 4 * n.fbm(x * .0095, z * .0095, 4) + .6 * n.fbm(x * .045, z * .045, 3); h = Math.max(h, 1 + .25 * n.n2(x * .05, z * .05));
      /* the cliff in the north-west, and the notch the river has cut into its edge */
      const c = -x * .6 + z * .8 - 92 + n.fbm(x * .03, z * .03, 3) * 9 * sm(8, 26, hyp(x - FALL[0], z - FALL[1])), side = Math.abs(x * .8 + z * .6 - (FALL[0] * .8 + FALL[1] * .6)); h += sm(0, 4.5, c) * (14.5 - 1.6 * sm(6, 3, side)) + sm(12, 40, c) * 4;
      /* ponds on both sides of the causeway */
      const p = box(x, z, 0, -24, 44, 15) + n.fbm(x * .05, z * .05, 3) * 9; h = M.lerp(-1.15 + .25 * n.n2(x * .08, z * .08), h, sm(0, 9, p));
      const pool = hyp(x + 49, z - 65) + n.fbm(x * .07, z * .07, 2) * 3; h = M.lerp(-1.7, h, sm(6, 13, pool)); const b = way(x + n.fbm(x * .03, z * .03, 2) * 7, z, BROOK); h = M.lerp(-.5, h, sm(2.6, 7.5, b[0]));
      /* the temple: flat ground, two terraces and the stairs */
      const t = box(x, z, 0, 28, 27, 24); h = M.lerp(1, h, sm(4, 15, t)); h = M.lerp(3.4, h, sm(0, 1.6, t)); h = M.lerp(6.1, h, sm(0, 1.6, box(x, z, 0, 30, 16, 14)));
      if (Math.abs(x) < 4.4 && z < 20) { const s = z < 7 ? M.lerp(1, 3.4, M.sat((z - .5) / 5.5)) : M.lerp(3.4, 6.1, M.sat((z - 11) / 6)); h = M.lerp(s, h, sm(2.6, 4.4, Math.abs(x))) * sm(21, 19, z) + h * (1 - sm(21, 19, z)); }
      const q0 = Math.hypot(x, Math.max(0, -60 - z, z - 2)); h = M.lerp(1, h, sm(2.9, z > -42 ? 4.6 : 24, q0)); { const d = way(x, z, ROAD); h = M.lerp(M.lerp(2.6, 1, sm(-118, -66, z)), h, sm(3, 26, d[0]) + sm(-58, -50, z) * (1 - sm(3, 26, d[0]))); }
      const q = hyp(x - SHRINE[0], z - SHRINE[1]); h = M.lerp(3.2, h, sm(10, 20, q));
      h = M.lerp(2.6, h, sm(8, 24, hyp(x, z + 124)));
      return h + sm(144, 186, hyp(x, z)) * 17;
    },
    dirt: (x, z, n) => { const w = n.n2(x * .16, z * .16) * .7; return Math.max(sm(3.1, 2.1, way(x, z, ROAD)[0] + w), sm(2, 1.2, way(x, z, ROAD2)[0] + w), sm(2, 1.2, way(x, z, ROAD3)[0] + w), Math.abs(x) < 3.4 && z > -62 && z < 6 ? 1 : 0, sm(.6, -.6, box(x, z, 0, 28, 26, 23)), sm(7, 5.6, hyp(x - SHRINE[0], z - SHRINE[1]))) * (1 - .35 * sm(.1, .3, n.fbm(x * .06, z * .06, 2))); },
    grass: (x, z, n) => .74 + .7 * n.fbm(x * .04, z * .04, 3),
    keep: (x, z, e) => Math.abs(x) < 4 + e && z > -64 && z < 20 || box(x, z, 0, 28, 24, 21) < 0 || Math.abs(box(x, z, 0, 28, 27, 24)) < 2.6 || way(x, z, ROAD)[0] < 2.4 + e,
    trees: { gap: 8.8, wade: .6, soil: 1, dens: (x, z, n) => .5 + n.fbm(x * .016, z * .016, 3) * 1.5 - sm(30, 20, hyp(x - 52, z + 84)) * 1.4 - sm(28, 18, hyp(x + 62, z + 92)) * 1.4 - sm(9, 2, box(x, z, 0, 28, 30, 27)) * .8 - sm(13, 7, hyp(x - SHRINE[0], z - SHRINE[1])), kinds: [['jungle', 5], ['kapok', 1.7], ['palm', 3]] },
    marks: [
      { k: 'prasat', x: 0, z: 32, s: 1, y: -.15, yaw: Math.PI }, ...[[-12, 20.5], [12, 20.5], [-12, 40], [12, 40]].map((q, i) => ({ k: i === 1 ? 'prasatB' : 'prasatS', x: q[0], z: q[1], s: 1, y: -.15, yaw: Math.PI })),
      { k: 'stairs', x: 0, z: .4, abs: 1.06, hs: 2.4 }, { k: 'stairs', x: 0, z: 11, abs: 3.44, hs: 2.7 }, { k: 'gate', x: 0, z: -61, s: 1, y: -.1 }, { k: 'guardian', x: -5.4, z: -65.5, s: .95, yaw: Math.PI }, { k: 'guardian', x: 5.4, z: -65.5, s: .95, yaw: Math.PI }, { k: 'guardian', x: -5.2, z: 9, s: .7, yaw: Math.PI, y: -.1 }, { k: 'guardian', x: 5.2, z: 9, s: .7, yaw: Math.PI, y: -.1 },
      ...Array.from({ length: 12 }, (_, i) => [-54 + i * 4.3]).flatMap(([z], i) => [-3.5, 3.5].filter((_, j) => (i * 2 + j) % 7 !== 3).map(x => ({ k: 'rail', x, z, yaw: Math.PI / 2, y: -.05 }))),
      ...[[-22, 8], [-15, 7.6], [15, 7.6], [22, 8], [-24, 16], [24, 16], [-24, 26], [24, 26], [-24, 36], [24, 36], [-22, 48], [-12, 48.4], [0, 48.4], [12, 48.4], [22, 48]].map((q, i) => ({ k: i % 3 === 1 ? 'pillarB' : 'pillar', x: q[0], z: q[1], yaw: i, y: -.1 })),
      ...[[1, 0, 28.9, 28, 48, 1], [-1, 0, -28.9, 28, 48, 1], [0, 1, 0, 53.9, 54, 1], [0, -1, 0, 2.1, 54, 1], [1, 0, 17.8, 30, 28, 2], [-1, 0, -17.8, 30, 28, 2], [0, 1, 0, 45.8, 32, 2], [0, -1, 0, 14.2, 32, 2]].flatMap(([nx, nz, cx, cz, len, lv]) => Array.from({ length: Math.round(len / 4) }, (_, i) => { const e = (i + .5) * 4 - Math.round(len / 4) * 2, x = nx ? cx : e, z = nz ? cz : cz + e; return { k: 'tier', x, z, yaw: Math.atan2(nx, nz), lv }; })).filter(q => !(Math.abs(q.x) < 4 && q.z < 16)).map(q => Object.assign(q, { abs: q.lv === 1 ? .95 : 3.6, hs: q.lv === 1 ? 1.08 : 1.13 })),
      { k: 'figruin', x: SHRINE[0], z: SHRINE[1], s: 1, yaw: -1.9, y: -.1, keep: 7 }, { k: 'wallrun', x: 66, z: 14, yaw: .8 }, { k: 'wallrun', x: 88, z: 30, yaw: 2.2 }, { k: 'pillarB', x: 69, z: 33 }, { k: 'prasatB', x: -97, z: 2, yaw: 1.4, keep: 6 }, { k: 'wallrun', x: -88, z: -6, yaw: 1.1 }, { k: 'guardian', x: -91, z: 6, s: .8, yaw: 2 },
      ...[[-64, 68, 1.1], [-46, 82, 1.2], [-72, 60, .9], [-38, 92, 1.1], [-60, 64, .6], [-42, 75, .55]].map((q, i) => ({ k: 'crag', x: q[0], z: q[1], s: q[2], yaw: i * 1.3, y: -.6 }))
    ],
    groves: [['bamboo', -84, -38, 24, 46, .8, 1.2], ['bamboo', 48, 66, 20, 30, .8, 1.2], ['bamboo', 30, -96, 12, 12, .8, 1.1], ['bamboo', -18, 82, 14, 14, .8, 1.1], ['banana', 0, -28, 56, 46, .8, 1.25], ['palmS', -50, 60, 22, 20, .8, 1.2], ['jfern', -50, 62, 20, 70, .9, 1.5]],
    plants: [['jfern', 1300, .7, 1.6], ['banana', 150, .7, 1.25], ['palmS', 170, .7, 1.3], ['bush', 230, .8, 1.5], ['mossrock', 150, .4, 1.5], ['orchid', 260, .8, 1.3], ['log', 34, .9, 1.3], ['pillarB', 9, .7, 1]],
    shore: [['reed', 120, .8, 1.2], ['lotus', 210, .8, 1.5], ['lily', 90, .8, 1.5]],
    far: {
      rings: [{ d: 210, w: 110, h: 46, f: 2.1, a: '#2f4a33', b: '#4a6747', haze: .5, pow: .8 }],
      /* limestone towers that stand in the mist */
      extra(b, n) { for (let k = 0; k < 17; k++) { const a = k * 2.39996 + 1, d = 250 + (k * 53 % 220), cx = Math.cos(a) * d, cz = Math.sin(a) * d, R = 26 + (k * 29 % 22), H = 95 + (k * 37 % 90), hz = M.clamp((d - 200) / 420 + .3, .3, .78), g = hx('#4c6b45'), w = hx('#8b9488'); column(b, 12, 18, -14, H, (q, t) => [R * (t < .62 ? 1 - t * .2 : (1 - .124) * Math.sqrt(Math.max(0, 1 - Math.pow((t - .62) / .38, 2.4)))) * (1 + .34 * n.n2(Math.cos(q) * 1.6 + k, Math.sin(q) * 1.6 + t * 3)), cx + 9 * n.n2(k, t * 2), cz], (q, t) => mix(w, g, M.sat(sm(.6, .8, t) + sm(.3, .0, t) + n.n2(q * 3, t * 9 + k) * .7))); for (let i = b.count - 13 * 18; i < b.count; i++) b.c[i * 4 + 3] = hz; } }
    },
    flow(w) { const o = [], X = .8, Z = .6, fx = FALL[0] + .6 * 3.2, fz = FALL[1] - .8 * 3.2, top = w.h(FALL[0] - .6 * 4, FALL[1] + .8 * 4) + .25;
      const sheet = (wd, off, y0, y1, k, sp, out) => { const P = (u, t) => { const s = (u - .5) * wd + off, f = out * Math.sqrt(t), y = M.lerp(y0, y1, t); return [fx + X * s + .6 * (f - 3.4), y, fz + Z * s - .8 * (f - 3.4), u * k * .999, (1 - t) * (y0 - y1), 0, sp]; }; for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { const a = P(j / 3, i / 8), b = P((j + 1) / 3, i / 8), c = P((j + 1) / 3, (i + 1) / 8), d = P(j / 3, (i + 1) / 8); o.push(...a, ...b, ...c, ...a, ...c, ...d); } };
      sheet(8.4, 0, top, -.1, 1, 5, 2.6); sheet(4.6, -1, top + .05, -.1, 1, 6.2, 3.1); sheet(1.3, 7.4, top + 1.2, .2, 1, 4, 1.4); sheet(.9, -8, top + 1, .2, 1, 4, 1.2);
      veil(o, [fx + .6 * 2.5, 0, fz - .8 * 2.5], 17, 7, 3, .5); veil(o, [fx + .6 * 5, 0, fz - .8 * 5], 22, 4.5, 3, .4); beams(o, w, [[-8, -14], [10, 8], [-30, 14], [24, -40], [-44, 56], [-62, 48], [34, 30], [70, 18], [-20, -52], [8, 52]], 20); return new Float32Array(o); },
    step: (x, z, h, w) => h < w.water ? 'water' : w.B.dirt(x, z, w.ns0) > .5 ? 'stone' : 'grass',
    hush: .72,
    env: {
      sun: [.5, .62, .34], sunCol: [2.3, 2.05, 1.35], sky: [.34, .44, .42], gnd: [.1, .15, .08],
      fogCol: [.37, .48, .45], fogSun: [1.05, 1, .66], fog: [.0078, 0, .05, 1],
      skyTop: [.3, .42, .47], skyMid: [.5, .6, .57], skyP: [4, 2.5, 0, 0],
      cloud: [.36, .8, .11, .0022], cloudLit: [1, 1, .9], cloudDark: [.38, .46, .46],
      ground: ['#566e38', '#3c5630', '#4e4532', '#97917d', '#6b6a5a', '#4c4a34', '#ffffff'], terr: [0, 0, 0, .64], land: [0, 0, 1, 0],
      grass: [38, .46, .13], tip: '#9fb86a', sway: [.6, .8, .32, .6],
      shallow: [.1, .2, .13], deep: [.015, .075, .06], clarity: 1.2,
      amb: [{ p: [22, 9.5, .3, 4], n: 620, a: [.62, .72, .74], b: [.5, .6, .62] }, { p: [26, -.03, .05, 2], n: 130, a: [1.6, 2.3, .6], b: [2.2, 2, .7] }],
      grade: [1, 1.06, 1.13, .36], lift: [.002, .014, .012], gain: [1, 1.02, .97], rays: .34, bloom: .4, cut: 1.25
    }
  };
  /* a standing veil of spray or steam that two crossed sheets give some depth. k: 3 mist, 2 smoke */
  function veil(o, c, w, h, k, sp) { for (const a of [0, 1.05, 2.1]) { const dx = Math.cos(a) * w / 2, dz = Math.sin(a) * w / 2, A = [c[0] - dx, c[1] - .4, c[2] - dz, .001, 0, k, sp], B = [c[0] + dx, c[1] - .4, c[2] + dz, .999, 0, k, sp], C = [c[0] + dx * 1.15, c[1] + h, c[2] + dz * 1.15, .999, 1, k, sp], D = [c[0] - dx * 1.15, c[1] + h, c[2] - dz * 1.15, .001, 1, k, sp]; o.push(...A, ...B, ...C, ...A, ...C, ...D); } }
  /* light that falls through gaps in the leaves, along the way the sun shines */
  function beams(o, w, at, h) { const s = w.env.sun, k = h / s[1]; at.forEach(([x, z], i) => { const y = w.h(x, z); for (let j = 0; j < 3; j++) { const a = i * 1.3 + j * 1.1, wd = 1.5 + (i * 7 + j * 3) % 4 * .6, dx = Math.cos(a) * wd, dz = Math.sin(a) * wd, X = x + (j - 1) * 1.7, Z = z + ((i + j) % 3 - 1) * 1.6, u = i * 3 + j, A = [X - dx, y - .3, Z - dz, u + .001, 0, 4, 0], B = [X + dx, y - .3, Z + dz, u + .999, 0, 4, 0], C = [X + dx * .7 + s[0] * k, y + h, Z + dz * .7 + s[2] * k, u + .999, 1, 4, 0], D = [X - dx * .7 + s[0] * k, y + h, Z - dz * .7 + s[2] * k, u + .001, 1, 4, 0]; o.push(...A, ...B, ...C, ...A, ...C, ...D); } }); }

  /* ================= 7. the mammoth steppe ================= */
  const ICE = hx('#dff1fa'), ICE2 = hx('#5fa6cf'), ICE3 = hx('#2a6a9c'), BONE = hx('#d9ccb0'), BONE2 = hx('#9c8a6c');
  /* a tooth of old ice, blue inside and white where the sun has been at it */
  function serac(seed, s, det, lean) { const n = new HM.Noise(seed), b = new MB(); b.ico([0, s[1] * .55, 0], s, det, v => (.72 + .6 * n.fbm(v[0] * 1.7 + 3, v[2] * 1.7 + v[1] * 1.2, 3) + .16 * Math.round(n.n2(v[0] * 3, v[1] * 2 + v[2] * 3) * 2)) * (v[1] < -.3 ? 1.05 : 1), (v, p) => mix(mix(ICE2, ICE3, M.sat(.5 - v[1] * .8 + n.n2(p[0] * 2, p[1] * 2) * .5)), ICE, sm(.05, .75, v[1] + .3 * n.n2(p[0], p[2] * 2))), { flat: true }); if (lean) for (let k = 0; k < b.count; k++) b.p[k * 3] += b.p[k * 3 + 1] * lean; return b.firm().done(); }
  /* an arch the wind has cut through the end of the glacier */
  function icearch(seed) {
    const n = new HM.Noise(seed), b = new MB(), N = 22, S = 10, id = [], W = 7.4, H = 9.5;
    for (let k = 0; k <= N; k++) { const t = k / N, a = Math.PI * t, cx = -Math.cos(a) * W, cy = Math.pow(Math.sin(a), .72) * H - .6, nx = -Math.cos(a), ny = Math.sin(a) + .12, R = 1.7 + 1.5 * Math.pow(Math.abs(Math.cos(a)), 3) + 1.1 * Math.pow(Math.sin(a), 6), row = []; for (let j = 0; j < S; j++) { const q = j / S * TAU, e = R * (1 + .42 * n.n2(k * .45 + Math.cos(q) * 1.3, Math.sin(q) * 1.3 + k * .2)), o = Math.cos(q) * e, z = Math.sin(q) * e * 1.05; row.push([cx + nx * o, cy + ny * o, z]); } id.push(row); }
    const mk = b.mark(); for (let k = 0; k < N; k++) for (let j = 0; j < S; j++) { const i = (j + 1) % S, q = [id[k][j], id[k][i], id[k + 1][i], id[k + 1][j]]; for (const t of [[0, 1, 2], [0, 2, 3]]) { const v = t.map(x => q[x]), m = add(add(v[0], v[1], 1), v[2], 1).map(x => x / 3), u = nrm(cross(add(v[1], v[0], -1), add(v[2], v[0], -1))), col = mix(mix(ICE2, ICE3, M.sat(.45 - u[1] * .7 + n.n2(m[0], m[1]) * .6)), ICE, sm(.25, .8, u[1])), w = v.map(x => b.v(x[0], x[1], x[2], col)); b.t(w[0], w[1], w[2]); } }
    b.smooth(mk[0], mk[1]); return b.firm().done();
  }
  const bcol = (u, t, k) => mix(BONE2, BONE, .45 + .5 * u);
  /* a mammoth's ribs, half sunk in the frozen ground */
  function ribs(seed) {
    const r = M.rng(seed), b = new MB(), sp = []; for (let k = 0; k <= 9; k++) { const t = k / 9; sp.push([(r() - .5) * .08, 1.25 + 1.15 * Math.sin(Math.PI * (.12 + t * .8)), (t - .5) * 4.6, .13 + .03 * (k % 2)]); } bone(b, sp, bcol, 7);
    for (let k = 1; k < 9; k++) { const p = sp[k], l = 1.15 + .5 * Math.sin(Math.PI * k / 9); for (const s of [1, -1]) { if ((k === 7 && s > 0) || (k === 3 && s < 0)) { bone(b, [[0, p[1], p[2], .07], [s * l * .6, p[1] + .15, p[2], .065], [s * l * .85, p[1] - .2, p[2] + .05, .03]], bcol, 6); continue; } bone(b, [[0, p[1], p[2], .07], [s * l * .72, p[1] + .12, p[2] + .05, .075], [s * l * 1.06, p[1] * .62, p[2] + .12, .07], [s * l * .96, p[1] * .22, p[2] + .18, .055], [s * l * .66, -.25, p[2] + .2, .035]], bcol, 7); } }
    return b.firm().done();
  }
  /* its skull, and the tusks that swing out and in again */
  function mskull(seed) {
    const b = new MB(), D = hx('#2a231b'); b.ell([0, 1.02, -.25], [.62, .78, .6], 12, 8, v => shade(mix(BONE2, BONE, .6 + .4 * v), .9 + .1 * v)); b.ell([0, .62, .28], [.46, .52, .5], 10, 7, v => shade(mix(BONE2, BONE, .5 + .4 * v), .95)); b.ell([0, 1.02, .36], [.2, .16, .14], 8, 5, D); for (const s of [1, -1]) { b.ell([s * .47, .78, .2], [.14, .17, .2], 8, 5, D); b.ell([s * .3, .36, .62], [.19, .22, .36], 8, 5, v => shade(BONE, .85 + .1 * v)); bone(b, [[s * .3, .34, .7, .15], [s * .52, .12, 1.3, .145], [s * .98, .16, 2, .13], [s * 1.28, .55, 2.55, .11], [s * 1.18, 1.05, 2.95, .085], [s * .82, 1.42, 3.08, .05], [s * .6, 1.55, 3.04, .012]], (u, t) => mix(hx('#c9b183'), hx('#efe2c0'), .5 + .4 * u - t * .2), 8); }
    return b.firm().done();
  }
  /* a house of the first hunters: a ring of jaws and skulls, tusks for rafters, hides over all of it */
  function bonehut(seed) {
    const r = M.rng(seed), n = new HM.Noise(seed), b = new MB(), A = hx('#7a5a3e'), B = hx('#a5805a');
    column(b, 7, 18, -.1, 2.35, (a, t) => [2.25 * Math.sqrt(Math.max(.02, 1 - Math.pow(t, 2.2))) * (1 + .07 * n.n2(a * 3, t * 3)) * (Math.abs(M.wrap(a - Math.PI / 2)) < .36 && t < .62 ? .72 : 1), 0, 0], (a, t) => Math.abs(M.wrap(a - Math.PI / 2)) < .36 && t < .6 ? hx('#1d1610') : shade(mix(A, B, M.sat(.5 + n.n2(a * 2.4, t * 4) * .9)), .8 + .25 * t)); b.ell([0, 2.3, 0], [.42, .12, .42], 8, 4, hx('#3a2a1e'));
    for (let k = 0; k < 15; k++) { const a = Math.PI / 2 + .55 + k / 14 * (TAU - 1.1), c = Math.cos(a), s = Math.sin(a), d = 2.32; b.ell([c * d, .22 + r() * .08, s * d], [.3, .3, .3], 7, 5, v => shade(mix(BONE2, BONE, r() * .5 + .5), .9 + .1 * v)); if (k % 2) b.ell([c * d * .97, .72, s * d * .97], [.24, .24, .24], 7, 5, v => shade(BONE, .85 + .1 * v)); }
    for (let k = 0; k < 9; k++) { const a = Math.PI / 2 + .75 + k / 8 * (TAU - 1.5), c = Math.cos(a), s = Math.sin(a); bone(b, [[c * 2.45, .1, s * 2.45, .085], [c * 2.3, 1.1, s * 2.3, .08], [c * 1.5, 2.05, s * 1.5, .06], [c * .3, 2.55, s * .3, .03]], bcol, 6); }
    for (const s of [1, -1]) bone(b, [[s * .8, -.1, 2.3, .13], [s * .95, 1, 2.5, .12], [s * .7, 1.9, 2.55, .1], [s * .08, 2.35, 2.45, .05]], (u, t) => mix(hx('#c9b183'), hx('#efe2c0'), .5 + .4 * u), 8);
    return b.firm().done();
  }
  /* a standing stone with the herds painted on it in red earth */
  function menhir(seed, h) {
    const n = new HM.Noise(seed), b = new MB(), A = hx('#85868a'), B = hx('#53585f'), P = hx('#9c3118'); b.ico([0, h * .44, 0], [.66, h * .6, .4], 2, v => (1 + .3 * n.fbm(v[0] * 1.8 + 2, v[1] * 1.4 + v[2] * 1.5, 3)) * (v[1] > .8 ? .93 : 1) * (1 + .22 * Math.pow(1 - Math.abs(v[1]), 2)), v => mix(B, A, M.sat(.5 + n.n2(v[0] * 3, v[1] * 4 + v[2] * 3) * .9)), { flat: true });
    const z = .5; bone(b, [[-.26, h * .56, z - .02, .03], [0, h * .6, z + .03, .06], [.22, h * .57, z, .06], [.34, h * .5, z - .08, .02]], P, 5); for (const x of [-.2, -.09, .1, .2]) bone(b, [[x, h * .56, z, .022], [x, h * .49, z - .01, .016]], P, 4); bone(b, [[-.18, h * .38, z + .02, .025], [0, h * .4, z + .06, .045], [.16, h * .385, z + .02, .025]], P, 5);
    return b.firm().done();
  }
  VEG.serac = () => ({ lods: [serac(601, [1.5, 3.1, 1.3], 2, .08)], r: 2.1, h: 5, mat: [.3, .5, .2, .25] });
  VEG.icelump = () => ({ lods: [serac(607, [.9, .8, .8], 1)], r: 1.2, h: 1.3, far: 170, mat: [.3, .5, .2, .25] });
  VEG.berg = () => ({ lods: [serac(613, [3.4, 2.4, 2.6], 2)], r: 4.2, h: 3.8, mat: [.3, .5, .2, .25] });
  VEG.icearch = () => ({ lods: [icearch(617)], r: 11, h: 13, mat: [.3, .5, .1, .25] });
  VEG.ribs = () => ({ lods: [ribs(619)], r: 2.9, h: 2.6, mat: [.8, .05, .1, 0] });
  VEG.mskull = () => ({ lods: [mskull(631)], r: 3.2, h: 1.9, mat: [.8, .08, .1, 0] });
  VEG.bonehut = () => ({ lods: [bonehut(641)], r: 2.9, h: 2.7, mat: [.8, .04, .1, 0] });
  VEG.menhir = () => ({ lods: [menhir(643, 3.4)], r: 1, h: 3.6, mat: ROCK });
  VEG.erratic = () => ({ lods: [granite(647, [1.9, 1.5, 1.6], 2, '#8b8d90', '#5f646b', .24)], r: 2.3, h: 2.2, mat: ROCK });
  VEG.greystone = () => ({ lods: [G.rock(653, { s: [1, .7, .9], a: '#8a8d92', b: '#63686f' }, 2), G.rock(653, { s: [1, .7, .9], a: '#8a8d92', b: '#63686f' }, 1)], r: 1.2, h: .9, far: 175, mat: ROCK });
  VEG.larch = () => ({ lods: three(G.conifer, 659, { h: 9.5, r: 2, rings: 19, per: 6.4, base: .14, lift: .22, droop: .4, len: .52, spray: 1, hang: .16, bark: '#5f4b3c', dark: '#a86a1c', lite: '#f0b944' }), r: 2.2, h: 9.5, near: 96, two: true, mat: LEAF });
  VEG.willow = () => ({ lods: three(G.shrub, 661, { w: .85, h: .75, n: 15, size: .5, cell: 'sage', roll: .6, dark: '#7a2f1f', lite: '#d4713a' }), near: 46, r: 1.15, h: 1, far: 165, two: true, thin: [.7, 1.7], mat: LEAF });
  VEG.sedge = () => ({ lods: [G.wisp(673, { n: 28, w: .75, h: .95, arch: .46, bw: .013, droop: .24, dark: '#93763f', lite: '#dcc283' })], r: .8, h: 1, far: 115, noCast: true, mat: BLADE });
  Object.assign(SOLID, { serac: [1.15, 4], icelump: [.75, .9], berg: [2.8, 3], menhir: [.55, 3.3], erratic: [1.65, 1.9], greystone: [.85, .7], larch: [.2, 6], mskull: [.7, 1.5] });
  Object.assign(STONE, { serac: 1, icelump: 1, berg: 1, icearch: 1, ribs: 1, mskull: 1, bonehut: 1, menhir: 1, erratic: 1, greystone: 1 });
  Object.assign(HULL, { icearch: [[-7.4, 0, 2.6, 0, 9], [7.4, 0, 2.6, 0, 9]], bonehut: [[0, 0, 2.3, 0, 2.6]] }); Object.assign(COVER, { willow: 1.15, sedge: .8 }); Object.assign(SNAG, { willow: [.85, 0, 0] }); Object.assign(BIG, { larch: 2, serac: 1.8, erratic: 1.8, bonehut: 2.4 });

  const SPRING = [64, 4, 15], MELT = [6, 92], RUN = [[60, 16], [52, 38], [40, 62], [30, 84]], GRAVES = [-78, 26], RING = [-56, -56], HUTS = [38, -72];
  const front = (x, n) => 104 + 13 * n.fbm(x * .016 + 3, 5, 3) + 5 * n.n2(x * .07, 9);
  BIOMES.steppe = {
    draw: [[64, 4, 34], [6, 68, 34]], gust: [66, 19, 22], murmur: { pts: [[64, 4]], reach: 34, f: 600, v: .16, blub: 1 }, seed: 8117, water: 0, spawn: [0, -126, 0],
    height(x, z, n) {
      let h = 3.4 + 6.5 * n.fbm(x * .0078, z * .0078, 4) + .8 * n.fbm(x * .035, z * .035, 3); h = Math.max(h, 1.1 + .2 * n.n2(x * .05, z * .05));
      const g = hyp(x - GRAVES[0], z - GRAVES[1]); h = M.lerp(1.7, h, sm(14, 34, g)); const k = hyp(x - RING[0], z - RING[1]); h = M.lerp(7.4, h, sm(11, 38, k)); h = M.lerp(3, h, sm(9, 24, hyp(x - HUTS[0], z - HUTS[1]))); h = M.lerp(3, h, sm(8, 24, hyp(x, z + 126)));
      /* the lake where the ice ends, and the warm stream that feeds it */
      const m = hyp((x - MELT[0]) / 3.3, z - MELT[1]) + n.fbm(x * .04, z * .04, 3) * 7; h = M.lerp(-2, h, sm(11, 21, m)); const s = hyp(x - SPRING[0], z - SPRING[1]); h = M.lerp(1.1 + .25 * n.n2(x * .2, z * .2), h, sm(18, 34, s)); h = M.lerp(.28, h, sm(14.5, 19, s)); h = M.lerp(-2.4, h, sm(5, 15.5, s)); h = M.lerp(-.35, h, sm(1.8, 6, way(x + n.fbm(x * .04, z * .04, 2) * 7, z, RUN)[0]));
      /* the glacier: a wall of ice from one end of the land to the other */
      const e = z - front(x, n); if (e > -3) h = Math.max(h, M.lerp(h, 25 + 7 * n.fbm(x * .03, z * .03, 3) + e * .22, sm(-1.5, 3.5, e)));
      return h + sm(146, 190, hyp(x, z)) * (z > 90 ? 6 : 16);
    },
    dirt: (x, z, n) => Math.max(sm(11, 8, hyp(x - RING[0], z - RING[1]) + n.n2(x * .2, z * .2) * 2), sm(8, 5, hyp(x - HUTS[0], z - HUTS[1]) + n.n2(x * .2, z * .2) * 2), sm(.05, .012, Math.abs(n.fbm(x * .0075 + 40, z * .0075, 2))) * .9 * sm(104, 96, z), sm(24, 18, hyp(x - SPRING[0], z - SPRING[1]) + n.n2(x * .15, z * .15) * 3)),
    grass: (x, z, n) => .42 + .85 * n.fbm(x * .035, z * .035, 3) + .5 * sm(44, 24, hyp(x - SPRING[0], z - SPRING[1])),
    keep: (x, z, e) => hyp(x - SPRING[0], z - SPRING[1]) < 17,
    trees: { gap: 10.5, dens: (x, z, n) => .1 + n.fbm(x * .013 + 5, z * .013, 3) * 1.9 - sm(85, 100, z) * 3 - sm(26, 14, hyp(x - GRAVES[0], z - GRAVES[1])) * 2 - sm(24, 12, hyp(x - RING[0], z - RING[1])) * 2, kinds: [['larch', 5], ['dead', .5]] },
    marks: [
      { k: 'icearch', x: -58, z: 88, s: 1.05, yaw: .25, y: -.3, keep: 12 }, { k: 'icearch', x: 84, z: 92, s: .8, yaw: -.5, y: -.3, keep: 9 },
      ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU + .2, d = 8.6; return { k: 'menhir', x: RING[0] + Math.sin(a) * d, z: RING[1] + Math.cos(a) * d, yaw: a + Math.PI, s: i === 4 ? .7 : .92 + (i * 37 % 20) * .01, hs: .85 + (i * 53 % 30) * .012, y: -.1 }; }), { k: 'erratic', x: RING[0], z: RING[1], s: .62, hs: .55, yaw: 1 },
      { k: 'bonehut', x: HUTS[0] - 3, z: HUTS[1] + 4, s: 1.05, yaw: 2.6, keep: 4 }, { k: 'bonehut', x: HUTS[0] + 6, z: HUTS[1] + 1, s: .9, yaw: 4, keep: 4 }, { k: 'mskull', x: HUTS[0] - 1.5, z: HUTS[1] - 5, s: .7, yaw: 3.1 },
      ...[[0, 0, 1.25, .4], [13, 7, 1, 1.9], [-12, 9, 1.1, 2.8], [6, -13, .9, 5]].map(q => ({ k: 'ribs', x: GRAVES[0] + q[0], z: GRAVES[1] + q[1], s: q[2], yaw: q[3], y: -.1, keep: 3 })), ...[[3, 7, 1, 2.4], [-7, -6, 1.15, .2], [16, -4, .9, 4.2], [-15, -2, .8, 1.2]].map(q => ({ k: 'mskull', x: GRAVES[0] + q[0], z: GRAVES[1] + q[1], s: q[2], yaw: q[3], y: -.18, keep: 2.5 })),
      ...[[-20, 92, 1], [-4, 84, .6], [14, 95, 1.25], [34, 88, .8], [24, 82, .45], [-34, 86, .5]].map((q, i) => ({ k: 'berg', x: q[0], z: q[1], s: q[2], yaw: i * 1.9, abs: -1.3 * q[2] }))
    ],
    groves: [['serac', -84, 92, 16, 9, .7, 1.35], ['serac', 70, 94, 16, 9, .7, 1.3], ['serac', -40, 94, 12, 5, .6, 1.1], ['icelump', 0, 92, 84, 70, .4, 1.3], ['willow', 64, 4, 34, 40, .8, 1.3], ['larch', -100, -46, 20, 16, .8, 1.15], ['larch', 96, -40, 24, 20, .8, 1.15], ['erratic', 0, -30, 120, 26, .6, 1.5]],
    plants: [['sedge', 1500, .7, 1.4, (x, z, n) => sm(-.05, .2, n.fbm(x * .024 + 3, z * .024, 3))], ['willow', 240, .7, 1.3], ['greystone', 190, .4, 1.5], ['flower', 200, .8, 1.2], ['straw', 400, .8, 1.5], ['log', 12, .8, 1]],
    shore: [],
    far: { rings: [{ d: 225, w: 200, h: 120, f: 2.6, a: '#3d4d63', b: '#63758b', top: '#e4edf5', line: .44, haze: .2, pow: 1.25 }, { d: 430, w: 320, h: 300, f: 2.3, a: '#4b5f7c', b: '#7389a5', top: '#eaf1f8', line: .42, haze: .4, pow: 1.3 }] },
    flow(w) { const o = [], [x, z] = SPRING; for (const q of [[0, 0, 24, 9], [-6, 5, 17, 6], [7, -4, 16, 7], [-5, 24, 12, 5], [-16, 44, 12, 4.5]]) veil(o, [x + q[0], 0, z + q[1]], q[2], q[3], 3, .8); return new Float32Array(o); },
    warm: SPRING,
    step: (x, z, h, w) => h < w.water ? 'water' : hyp(x - SPRING[0], z - SPRING[1]) < 24 ? 'sand' : w.ns0.fbm(x * .03 + 11, z * .03, 2) > -.05 ? 'snow' : 'grass',
    env: {
      sun: [.62, .44, -.52], sunCol: [2.15, 1.72, 1.3], sky: [.28, .4, .6], gnd: [.19, .21, .26],
      fogCol: [.47, .59, .74], fogSun: [.95, .82, .7], fog: [.0036, 0, .03, 1],
      skyTop: [.045, .16, .44], skyMid: [.27, .46, .72], skyP: [5, 7, 0, 0],
      cloud: [.5, .8, .09, .003], cloudLit: [1.25, 1.18, 1.12], cloudDark: [.5, .56, .66],
      ground: ['#9a8a50', '#7f7444', '#6e6354', '#82868c', '#5b626b', '#8f8a80', '#ffffff'], terr: [.52, 0, 0, .66], land: [0, 101, 0, 0], spring: [SPRING[0], SPRING[1], 15.5, 1], snowC: [.76, .82, .92],
      grass: [40, .46, .12], tip: '#e6cf92', sway: [1, -.2, .8, 1.3], grassK: .9,
      shallow: [.16, .36, .4], deep: [.02, .16, .24], clarity: .9,
      amb: [{ p: [26, .5, .022, 3], n: 620, a: [1.3, 1.35, 1.45], b: [1.1, 1.2, 1.35] }, { p: [34, .1, .03, 0], n: 50, a: [1.5, 1, .35], b: [1.4, .9, .3] }, { p: [20, .5, .046, 5], n: 0, a: [1.25, 1.3, 1.38], b: [1, 1.08, 1.2] }],
      grade: [1, 1.12, 1.1, .32], lift: [.004, .01, .022], gain: [1.02, 1, .99], rays: .1, bloom: .22, cut: 1.6
    }
  };

  /* ================= 8. Emberfall Caldera ================= */
  const BAS = hx('#3d3b40'), BAS2 = hx('#232226');
  /* basalt that cooled into pillars with six sides */
  function basalt(seed, rad, hmin, hmax) {
    const r = M.rng(seed), b = new MB(), q = .62, at = []; for (let i = -rad; i <= rad; i++) for (let j = -rad; j <= rad; j++) { const x = q * 1.732 * (i + j / 2), z = q * 1.5 * j, d = hyp(x, z); if (d > rad * q * 1.62) continue; at.push([x, z, d]); }
    for (const [x, z, d] of at) { const h = M.lerp(hmax, hmin, Math.pow(d / (rad * q * 1.62), 1.3)) * (.72 + r() * .5), t = .8 + r() * .4, C = []; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + Math.PI / 6; C.push([x + Math.cos(a) * q * .97, z + Math.sin(a) * q * .97]); }
      for (let k = 0; k < 6; k++) { const p = C[k], e = C[(k + 1) % 6], c = shade(mix(BAS2, BAS, r()), t), mk = b.mark(), id = [b.v(p[0], -.6, p[1], shade(c, .7)), b.v(p[0], h, p[1], c), b.v(e[0], h, e[1], c), b.v(e[0], -.6, e[1], shade(c, .7))]; b.t(id[0], id[1], id[2]); b.t(id[0], id[2], id[3]); b.smooth(mk[0], mk[1]); }
      const mk = b.mark(), c = shade(mix(BAS, hx('#6d675f'), .3 + r() * .4), t), id = C.map(p => b.v(p[0], h, p[1], c)); for (let k = 1; k < 5; k++) b.t(id[0], id[k + 1], id[k]); b.smooth(mk[0], mk[1]); }
    return b.firm().done();
  }
  /* black glass */
  function obsidian(seed) { const r = M.rng(seed), b = new MB(), A = hx('#17161c'), B = hx('#4b4658'); for (let k = 0; k < 6; k++) { const a = k * 2.4, d = k ? .35 + r() * .5 : 0, h = (k ? .7 : 1.5) * (.7 + r() * .7), s = .22 + r() * .16, lx = Math.cos(a) * (k ? .5 : .1), lz = Math.sin(a) * (k ? .5 : .1), x = Math.cos(a) * d, z = Math.sin(a) * d, R = []; for (let j = 0; j < 5; j++) { const f = j / 5 * TAU + r(); R.push([x + Math.cos(f) * s, z + Math.sin(f) * s]); } const top = [x + lx * h, h, z + lz * h]; for (let j = 0; j < 5; j++) { const p = R[j], e = R[(j + 1) % 5], c = mix(A, B, r() * r()), mk = b.mark(), m = .62, id = [b.v(p[0], -.2, p[1], c), b.v(M.lerp(p[0], top[0], m) + lx * .1, h * m, M.lerp(p[1], top[2], m), c), b.v(M.lerp(e[0], top[0], m) + lx * .1, h * m, M.lerp(e[1], top[2], m), c), b.v(e[0], -.2, e[1], c)]; b.t(id[0], id[1], id[2]); b.t(id[0], id[2], id[3]); b.smooth(mk[0], mk[1]); const m2 = b.mark(), i2 = [b.p.slice(id[1] * 3, id[1] * 3 + 3), top, b.p.slice(id[2] * 3, id[2] * 3 + 3)].map(v => b.v(v[0], v[1], v[2], shade(c, 1.2))); b.t(i2[0], i2[1], i2[2]); b.smooth(m2[0], m2[1]); } } return b.firm().done(); }
  /* a lump of lava that is still hot inside */
  function cinder(seed, s, det) { const n = new HM.Noise(seed), b = new MB(), A = hx('#2c2829'), B = hx('#191718'), H = hx('#ff5a12'); b.ico([0, s[1] * .35, 0], s, det, v => .82 + .5 * n.fbm(v[0] * 1.8, v[1] * 1.8 + v[2] * 1.4, 3), v => { const c = Math.abs(n.n2(v[0] * 2.3 + v[1], v[2] * 2.3 - v[1] * .8)), hot = c < .05 && v[1] < .6; b.w = hot ? -1 : 0; return hot ? shade(H, .34 + .3 * (1 - c / .05)) : mix(A, B, c * 2); }); b.w = 0; return b.firm().done(); }
  /* a tree that burned where it stood, with embers left in it */
  function charred(seed) { const r = M.rng(seed), b = new MB(), c = hx('#26221f'), E = hx('#ff6a18'), h = 5.6; b.w = 1; bone(b, [[0, -.2, 0, .3], [.06, h * .3, .02, .2], [.16, h * .62, .06, .14], [.1, h * .9, .02, .05], [.12, h, 0, .01]], (u, t) => shade(c, .9 + .3 * u), 7); for (let k = 0; k < 7; k++) { const t = .34 + k * .085, a = k * 2.4 + r(), l = (1.5 - t) * (.9 + r() * .7), p = [.14 * t, h * t, .04]; bone(b, [[...p, .075], [p[0] + Math.cos(a) * l * .5, p[1] + .18, p[2] + Math.sin(a) * l * .5, .045], [p[0] + Math.cos(a) * l, p[1] + .5 + r() * .4, p[2] + Math.sin(a) * l, .008]], shade(c, .95), 5); } b.w = -1; for (let k = 0; k < 9; k++) { const t = r() * .6, a = r() * TAU, R = M.lerp(.26, .15, t / .6); b.ell([Math.cos(a) * R * .86 + .12 * t, h * t + .2, Math.sin(a) * R * .86 + .03], [.03, .07 + r() * .12, .03], 5, 3, shade(E, .6)); } b.w = 0; return b.firm().done(); }
  function cycad(seed) { const r = M.rng(seed), b = new MB(), c = hx('#5b4a3a'); b.w = 1; b.tube([{ p: [0, -.2, 0], r: .3 }, { p: [0, .35, 0], r: .27 }, { p: [.03, .9, 0], r: .22 }, { p: [.04, 1.1, 0], r: .14 }], 9, (u, t, k, q) => shade(c, .8 + .2 * q), { up: [0, 0, 1], open: true }).firm(); b.w = 0; b.ell([.04, 1.2, 0], [.13, .26, .13], 7, 5, hx('#b87432')); fronds(b, r, [.04, 1.02, 0], 19, { l: 2, w: .125, up: [-.1, 1], drop: .55, cell: 'palm', n: 4, A: hx('#2f5c3a'), B: hx('#8fb45a') }); return b.done(); }
  function treefern(seed, h) { const r = M.rng(seed), b = new MB(), c = hx('#4b382c'), lx = .09 * h; b.w = 1; b.tube([0, .1, .4, .75, 1].map(t => ({ p: [lx * t * t, t * h - (t ? 0 : .2), 0], r: .2 * (t ? 1 - t * .25 : 1.4) })), 8, (u, t, k, q) => shade(c, .8 + .2 * q), { up: [0, 0, 1], open: true }).firm(); b.w = 0; fronds(b, r, [lx, h - .05, 0], 15, { l: 3.1, w: .2, up: [.05, 1.1], drop: .72, cell: 'needle', n: 5, A: hx('#2a6136'), B: hx('#9cc65a') }); return b.done(); }
  /* horsetails as tall as a house */
  function horsetail(seed) { const r = M.rng(seed), b = new MB(), A = hx('#4d7a3e'), B = hx('#a3c25f'); for (let k = 0; k < 7; k++) { const a = k * 2.4, d = .18 + .2 * Math.sqrt(k), h = 2.6 + r() * 1.9, x = Math.cos(a) * d, z = Math.sin(a) * d, lx = Math.cos(a) * .12, lz = Math.sin(a) * .12, P = t => [x + lx * h * t * t, h * t, z + lz * h * t * t]; b.tube([0, .25, .5, .75, 1].map(t => ({ p: P(t), r: .05 * (1 - t * .75), a: t * .4 })), 5, (u, t, i) => shade(i % 2 ? A : B, .85), { up: [.2, .1, 1], open: true }); for (let i = 1; i < 6; i++) { const t = i / 6, p = P(t), l = .62 * (1.15 - t) * (.9 + r() * .3); for (let j = 0; j < 6; j++) { const f = j / 6 * TAU + i, e = [p[0] + Math.cos(f) * l, p[1] + l * .5, p[2] + Math.sin(f) * l]; b.poly([[p[0], p[1] - .025, p[2], t * .4], [p[0], p[1] + .025, p[2], t * .4], [...e, t * .4 + .2]], shade(mix(A, B, r()), .95)); } } } return b.done(); }
  /* the ribs of something far larger than anything alive. Tall enough to walk through */
  function giant(seed) {
    const b = new MB(), A = hx('#c9bda3'), B = hx('#8a7d68'), C = (u, t) => mix(B, A, .45 + .5 * u), sp = []; for (let k = 0; k <= 16; k++) { const t = k / 16; sp.push([Math.sin(t * 3) * .5, 1.2 + 4.6 * Math.pow(Math.sin(Math.PI * Math.min(1, .1 + t * .92)), .8) - (t > .9 ? (t - .9) * 8 : 0), (t - .45) * 17, .36 - .22 * Math.abs(t - .4)]); } bone(b, sp, C, 8);
    for (let k = 0; k < 16; k++) { const p = sp[k]; bone(b, [[p[0], p[1] + .2, p[2], .16], [p[0], p[1] + .75 - Math.abs(k - 7) * .04, p[2] - .2, .07]], C, 5); }
    for (let k = 2; k < 11; k++) { const p = sp[k], l = 1.5 + 1.5 * Math.sin(Math.PI * (k - 1) / 11); for (const s of [1, -1]) { if (k === 8 && s > 0) { bone(b, [[p[0], p[1], p[2], .2], [p[0] + s * l * .7, p[1] + .1, p[2], .19], [p[0] + s * l, p[1] * .72, p[2] + .1, .08]], C, 7); continue; } bone(b, [[p[0], p[1], p[2], .2], [p[0] + s * l * .75, p[1] + .15, p[2] + .1, .2], [p[0] + s * l * 1.12, p[1] * .66, p[2] + .25, .18], [p[0] + s * l * 1.02, p[1] * .3, p[2] + .4, .14], [p[0] + s * l * .72, -.5, p[2] + .5, .09]], C, 7); } }
    return b.firm().done();
  }
  /* its head: a skull with teeth as long as a hand */
  function jaws(seed) {
    const b = new MB(), A = hx('#cdc1a6'), B = hx('#8d806a'), D = hx('#1f1a16'), c = v => shade(mix(B, A, .5 + .45 * v), .95), T = hx('#e9dfc6');
    b.tube([{ p: [0, 1.5, -1.2], r: [.62, .5] }, { p: [0, 1.62, -.7], r: [.86, .74] }, { p: [0, 1.58, .1], r: [.8, .72] }, { p: [0, 1.42, 1], r: [.56, .56] }, { p: [0, 1.28, 1.8], r: [.46, .46] }, { p: [0, 1.12, 2.3], r: [.34, .34] }, { p: [0, 1.04, 2.5], r: [.1, .12] }], 12, u => c(u)); for (const s of [1, -1]) { b.ell([s * .68, 1.72, -.05], [.2, .25, .28], 8, 5, D); b.ell([s * .56, 1.46, .72], [.16, .19, .3], 8, 5, D); b.ell([s * .24, 1.38, 2.2], [.1, .08, .13], 7, 4, D); b.tube([{ p: [s * .66, .95, -1], r: .16 }, { p: [s * .7, .48, -.5], r: [.1, .24] }, { p: [s * .52, .24, .6], r: [.1, .2] }, { p: [s * .36, .2, 1.6], r: [.1, .18] }, { p: [s * .12, .24, 2.2], r: [.1, .14] }], 7, u => c(u)); for (let k = 0; k < 9; k++) { const t = k / 8, z = M.lerp(.1, 2.25, t), x = s * M.lerp(.6, .22, t), l = .3 + .1 * Math.sin(k * 2.2) + (k > 2 && k < 6 ? .1 : 0); bone(b, [[x, 1 - t * .1, z, .07], [x * .98, 1 - t * .1 - l * .6, z - .03, .05], [x * .94, 1 - t * .1 - l, z - .1, .006]], T, 5); if (k < 8) bone(b, [[x * .9, .38, z - .1, .055], [x * .9, .38 + l * .7, z - .12, .006]], T, 5); } }
    return b.firm().done();
  }
  /* the mouth of a hot spring that throws its water into the air: a cone of pale crust with a pool in it */
  function geyser(seed) { const n = new HM.Noise(seed), b = new MB(), A = hx('#e6dcc0'), B = hx('#cf9a4a'), C = hx('#8c6b3a'); column(b, 9, 20, -.25, .62, (a, t) => [M.lerp(3.7, .5, Math.pow(t, .5)) * (1 + .14 * n.n2(Math.cos(a) * 2.4, Math.sin(a) * 2.4 + t)) + .1 * Math.sin(t * 22), 0, 0], (a, t) => mix(mix(C, B, M.sat(t * 3)), A, sm(.3, .8, t + .2 * n.n2(a * 3, t * 4)))); b.ell([0, .6, 0], [.48, .05, .48], 12, 3, hx('#7fc4c4')); return b.done(); }
  VEG.basalt = () => ({ lods: [basalt(701, 2, .7, 3.4)], r: 2.6, h: 4, mat: ROCK });
  VEG.basaltTall = () => ({ lods: [basalt(709, 3, 3.5, 9.5)], r: 3.6, h: 12, mat: ROCK });
  VEG.obsidian = () => ({ lods: [obsidian(719)], r: 1.2, h: 1.7, far: 200, mat: [.3, 1.3, .1, 0] });
  VEG.cinder = () => ({ lods: [cinder(727, [1, .8, .9], 3), cinder(727, [1, .8, .9], 2)], r: 1.3, h: 1.1, far: 185, mat: ROCK });
  VEG.cinderBig = () => ({ lods: [cinder(733, [2.4, 2, 2.1], 3)], r: 3, h: 2.8, mat: ROCK });
  VEG.charred = () => ({ lods: [charred(739)], r: 1.9, h: 5.8, mat: BARK });
  VEG.cycad = () => ({ lods: [cycad(743)], r: 2, h: 2.9, far: 200, two: true, mat: LEAF });
  VEG.treefern = () => ({ lods: [treefern(751, 4.6)], r: 3.2, h: 6.4, two: true, mat: LEAF });
  VEG.horsetail = () => ({ lods: [horsetail(757)], r: 1.2, h: 4.4, far: 180, two: true, mat: BLADE });
  VEG.gfern = () => ({ lods: [G.fern(761, { n: 11, l: 1.5, h: 1.15, dark: '#1f5a34', lite: '#8cc253' })], r: 1.6, h: 1.5, far: 130, two: true, noCast: true, mat: BLADE });
  VEG.ashgrass = () => ({ lods: [G.wisp(769, { n: 24, w: .55, h: .7, arch: .4, bw: .013, droop: .2, dark: '#7a2c18', lite: '#dc6a2c' })], r: .6, h: .75, far: 105, noCast: true, mat: BLADE });
  VEG.giant = () => ({ lods: [giant(773)], r: 9.6, h: 7, mat: [.8, .05, .1, 0] });
  VEG.jaws = () => ({ lods: [jaws(787)], r: 2.9, h: 2.4, mat: [.8, .05, .1, 0] });
  VEG.geyser = () => ({ lods: [geyser(797)], r: 4, h: .8, mat: [.5, .2, .1, 0] });
  Object.assign(SOLID, { basalt: [1.9, 2.4], basaltTall: [3, 8], obsidian: [.6, 1.1], cinder: [.85, .8], cinderBig: [2, 2.3], charred: [.26, 5], cycad: [.3, 1], treefern: [.24, 4.4] });
  Object.assign(STONE, { basalt: 1, basaltTall: 1, obsidian: 1, cinder: 1, cinderBig: 1, giant: 1, jaws: 1 }); Object.assign(HULL, { jaws: [[0, -.6, .8, 0, 2.2], [0, .4, .75, 0, 2.1], [0, 1.4, .55, 0, 1.8]], giant: [...Array.from({ length: 9 }, (_, i) => i + 2).flatMap(k => [1, -1].map(s => [Math.sin(k / 16 * 3) * .5 + s * (1.5 + 1.5 * Math.sin(Math.PI * (k - 1) / 11)) * .9, (k / 16 - .45) * 17 + .4, .22, 0, 3]))] });
  Object.assign(COVER, { gfern: 1.45, cycad: 1.7, horsetail: 1.2 }); Object.assign(SNAG, { horsetail: [.6, 0, 0] }); Object.assign(BIG, { basalt: 2.2, basaltTall: 3.4, charred: .8, treefern: 2.8, giant: 4 });

  const LAVA = [[10, 150], [12, 118], [4, 92], [-18, 72], [-24, 48], [-6, 28], [22, 20], [42, 2], [44, -24], [22, -46], [-8, -56], [-44, -54]], POOL = [-58, -48], OASIS = [-86, 62], OASIS2 = [70, 88], FIELD = [84, -44], BONES = [-58, 8];
  const BRIDGE = [[[-34, 62], [-8, 60]], [[4, 12], [12, 36]], [[30, -10], [58, -14]], [[4, -66], [0, -42]], [[-6, 106], [26, 104]]];
  BIOMES.caldera = {
    draw: [[-86, 62, 32], [70, 88, 28]], murmur: { pts: LAVA.concat([POOL]), reach: 30, f: 210, v: .5, blub: 1 }, seed: 9241, water: 0, spawn: [0, -122, 0],
    height(x, z, n) {
      let h = 3.1 + 4.6 * n.fbm(x * .009, z * .009, 4) + .7 * n.fbm(x * .05, z * .05, 3); h = Math.max(h, 2.7 + .4 * n.n2(x * .05, z * .05));
      const R = hyp(x, z), u = x + n.fbm(x * .03, z * .03, 2) * 8;
      for (const [a, top, w] of [[OASIS, 2.9, 34], [OASIS2, 3.1, 28], [FIELD, 3, 30], [BONES, 3.2, 22], [[0, -122], 3.6, 22]]) h = M.lerp(top + .3 * n.n2(x * .09, z * .09), h, sm(w * .45, w, hyp(x - a[0], z - a[1])));
      /* the river of lava, its lake, and the places where the crust has held: five ways across */
      let d = way(u, z, LAVA)[0] - 1.5 * n.n2(x * .05, z * .05), k = sm(4, 12.5, d); const p = hyp(x - POOL[0], z - POOL[1]) + n.fbm(x * .05, z * .05, 3) * 9; k = Math.min(k, sm(13, 23, p));
      let g = 0; for (const q of BRIDGE) g = Math.max(g, sm(5.4, 2.6, seg(x, z, q[0], q[1])[0])); h = M.lerp(M.lerp(-1.6, 1.25, g), h, k);
      /* walls all round */
      const e = R + n.fbm(x * .022, z * .022, 3) * 22; return h + sm(139, 147, e) * 15 * (1 - .0) + sm(154, 163, e) * 13 + sm(165, 190, e) * 9 - (z > 90 ? sm(9, 5, Math.abs(x - 11)) * sm(139, 147, e) * 6 : 0);
    },
    dirt: (x, z, n) => 1 - Math.max(sm(36, 22, hyp(x - OASIS[0], z - OASIS[1]) + n.fbm(x * .05, z * .05, 3) * 12), sm(30, 18, hyp(x - OASIS2[0], z - OASIS2[1]) + n.fbm(x * .05, z * .05, 3) * 12), sm(.2, .42, n.fbm(x * .02 + 9, z * .02, 3)) * .8),
    grass: (x, z, n) => .7 + .5 * n.fbm(x * .05, z * .05, 3),
    keep: (x, z, e) => BRIDGE.some(q => seg(x, z, q[0], q[1])[0] < 3.4 + e) || hyp(x - FIELD[0], z - FIELD[1]) < 17,
    trees: { gap: 11.5, soil: 1, wade: 1.3, dens: (x, z, n) => .26 + n.fbm(x * .018, z * .018, 3) * .9 - sm(14, 8, hyp(x - BONES[0], z - BONES[1])) * 2, kinds: [['charred', 3], ['basalt', 2.2], ['cinderBig', .6]] },
    bare: 1,
    marks: [
      { k: 'giant', x: BONES[0], z: BONES[1], s: 1, yaw: .5, y: -.15, keep: 8 }, { k: 'jaws', x: BONES[0] + 7.4, z: BONES[1] + 13, s: 1.25, yaw: .7, y: -.2, keep: 3 }, { k: 'jaws', x: 52, z: 46, s: .8, yaw: 3.4, y: -.25, keep: 3 },
      ...[[0, 0], [13, 8], [-12, 10], [9, -14], [-9, -11]].map((q, i) => ({ k: 'geyser', x: FIELD[0] + q[0], z: FIELD[1] + q[1], s: [1.2, .8, .9, 1, .75][i], yaw: i * 2, y: .02, keep: 3.5 })),
      ...Array.from({ length: 52 }, (_, i) => { const a = i / 52 * TAU + .1 * Math.sin(i * 7), d = 142 + 6 * Math.sin(i * 2.3); return { k: 'basaltTall', x: Math.sin(a) * d, z: Math.cos(a) * d, s: 1.05 + (i * 37 % 60) * .012, hs: .9 + (i * 23 % 50) * .012, yaw: i, y: -1.4, keep: 3 }; }).filter(q => hyp(q.x - 11, q.z - 141) > 16 && hyp(q.x, q.z + 122) > 30)
    ],
    groves: [['treefern', -86, 62, 30, 26, .8, 1.3], ['treefern', 70, 88, 24, 17, .8, 1.25], ['cycad', -86, 62, 32, 34, .8, 1.3], ['cycad', 70, 88, 26, 22, .8, 1.2], ['horsetail', -86, 62, 30, 60, .8, 1.3], ['horsetail', 70, 88, 24, 40, .8, 1.3], ['gfern', -86, 62, 34, 190, .7, 1.3], ['gfern', 70, 88, 28, 130, .7, 1.3], ['basaltTall', -30, 96, 16, 5, .5, .8], ['basalt', 96, 20, 18, 14, .8, 1.5]],
    plants: [['ashgrass', 800, .7, 1.5, (x, z, n) => sm(-.05, .2, n.fbm(x * .024 + 3, z * .024, 3))], ['cinder', 180, .4, 1.5], ['obsidian', 130, .6, 1.5], ['gfern', 160, .6, 1.1, (x, z, n) => n.fbm(x * .02 + 9, z * .02, 3) > .2 ? 1 : .05], ['charred', 20, .5, .9]],
    shore: [],
    far: {
      rings: [{ d: 225, w: 170, h: 95, f: 1.9, a: '#2c2528', b: '#433638', haze: .36, pow: 1.1 }, { d: 420, w: 250, h: 120, f: 2.2, a: '#3a2a2e', b: '#56393a', haze: .6, pow: 1 }],
      /* the mountain that made all this is still awake */
      extra(b, n) { const A = hx('#33282b'), B = hx('#4d3a3a'), F2 = hx('#ff6a1a'), cx = -60, cz = 520, R = 290, H = 235, id = [], mk = b.mark(), S = 64, N = 18; for (let k = 0; k <= N; k++) { const t = k / N, row = []; for (let j = 0; j < S; j++) { const a = j / S * TAU, e = R * Math.pow(1 - t, 1.25) * (1 + .1 * n.n2(Math.cos(a) * 3, Math.sin(a) * 3)) + 36, y = H * t * (1 + .06 * n.n2(Math.cos(a) * 6 + t * 3, Math.sin(a) * 6)) - 8, v = Math.abs(n.n2(Math.cos(a) * 4.4 + 3 + t * .5, Math.sin(a) * 4.4 + .25 * Math.sin(t * 7))), hot = Math.max(t > .96 ? 1 : 0, sm(.085, .0, v) * sm(.1, .4, t)); b.w = -hot; row.push(b.v(cx + Math.cos(a) * e, y, cz + Math.sin(a) * e * .8, hot > .05 ? shade(F2, .5 + .4 * hot) : mix(A, B, t), .16)); } id.push(row); } b.w = -1; const c = b.v(cx, H - 22, cz, F2, .2); b.w = 0; for (let k = 0; k < N; k++) for (let j = 0; j < S; j++) { const i = (j + 1) % S; b.t(id[k][j], id[k + 1][j], id[k][i]); b.t(id[k][i], id[k + 1][j], id[k + 1][i]); } for (let j = 0; j < S; j++) b.t(id[N][j], c, id[N][(j + 1) % S]); b.smooth(mk[0], mk[1]); }
    },
    flow(w) {
      const o = [], x0 = 11, z0 = 147, top = w.h(x0, z0 + 10) + .2, fall = (X, w0, w1, y) => { const P = (u, t) => [X + (u - .5) * M.lerp(w0, w1, t * t), M.lerp(y, -.1, t), z0 + 4 - 5.2 * Math.sqrt(t), u * .999, (1 - t) * y, 1, 5]; for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { const a = P(j / 3, i / 8), b = P((j + 1) / 3, i / 8), c = P((j + 1) / 3, (i + 1) / 8), d = P(j / 3, (i + 1) / 8); o.push(...a, ...b, ...c, ...a, ...c, ...d); } }; fall(x0, 5, 11, top); fall(x0 - 11, 1, 2.4, top + 1.5); fall(x0 + 12, 1.4, 3.2, top + 1);
      /* the plume over the mountain. It moves along with the far hills, see S.flow */
      for (let k = 0; k < 3; k++) { const wd = 150 + k * 55, A = [-60 - wd * .28 + k * 22, 214, 520 + k * 8, .001 + k, 0, 2, 1 + k * .2], B = [-60 + wd * .28 + k * 22, 214, 520 + k * 8, .999 + k, 0, 2, 1 + k * .2], C = [150 + wd * 1.1, 470 + k * 30, 560, .999 + k, 1, 2, 1 + k * .2], D = [150 - wd * .9, 470 + k * 30, 560, .001 + k, 1, 2, 1 + k * .2]; o.push(...A, ...B, ...C, ...A, ...C, ...D); }
      return new Float32Array(o);
    },
    vents: [[0, 0, 1.2, 31, 0], [13, 8, .8, 23, 9], [-12, 10, .9, 27, 16], [9, -14, 1, 37, 24], [-9, -11, .75, 19, 5]].map(q => ({ x: FIELD[0] + q[0], z: FIELD[1] + q[1], s: q[2], every: q[3], at: q[4] })),
    quake: 74,
    step: (x, z, h, w) => h < w.water ? 'lava' : w.B.dirt(x, z, w.ns0) > .55 ? 'sand' : 'grass',
    env: {
      sun: [-.42, .3, .8], sunCol: [2.5, 1.2, .66], sky: [.25, .24, .36], gnd: [.26, .12, .08],
      fogCol: [.22, .125, .135], fogSun: [.78, .28, .1], fog: [.0035, 0, .03, 1],
      skyTop: [.045, .035, .09], skyMid: [.3, .14, .15], skyP: [4.4, 5, .25, 0],
      cloud: [.4, .92, .1, .003], cloudLit: [1.05, .42, .2], cloudDark: [.1, .07, .1],
      ground: ['#47693a', '#33552f', '#3b3536', '#45424a', '#26252a', '#2b2525', '#ffffff'], terr: [0, 0, 0, .7], land: [1, 0, 0, 0], lava: true,
      grass: [38, .55, .13], tip: '#a9b85a', sway: [.8, .3, .5, 1],
      shallow: [.6, .1, .02], deep: [.3, .03, .01], clarity: 1,
      amb: [{ p: [28, .42, .03, 3], n: 520, a: [.34, .31, .32], b: [.24, .21, .22] }, { p: [30, -.55, .034, 2], n: 300, a: [5, 1.7, .3], b: [4, 1, .15] }],
      grade: [1.1, 1.14, 1.14, .4], lift: [.016, .004, .016], gain: [1.05, .99, .96], rays: .24, bloom: .5, cut: 1.25
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
