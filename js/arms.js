/* Hunting Master: weapons, arrows, hands, chests and camp props, all built in code.
   Weapon space: +z is where it points, +y up, the origin is the grip. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, m4 = HM.m4, MB = HM.MB, F = HM.fauna;
  const A = HM.arms = {}, hx = M.hex, mix = M.mix3, TAU = Math.PI * 2;
  const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const Z = [0, 0, 1], cache = {};
  const WOOD = 1, METAL = 3, POLY = 4, GLOW = 2;

  /* ---------- parts ---------- */
  const grain = (a, b) => (u, t, k, c) => mix(a, b, M.sat(.5 + .35 * u + .15 * Math.sin(t * 40)));
  function limb(b, s, o, B) {      /* s = 1 upper, -1 lower; o.curve(t) gives z */
    const n = 15, R = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, y = M.lerp(o.y0, o.y1, t), w = M.lerp(o.w0, o.w1, t), th = M.lerp(o.t0, o.t1, t);
      R.push({ p: [0, y * s, o.curve(t)], r: [w, th], b: t < .12 ? [0, B, t / .12 * .5 + .3] : t < .4 ? [B, B, 0] : [B, B + 1, M.smooth(.4, .7, t)] });
    }
    b.tube(R, 8, o.col, { up: Z, mat: o.mat === undefined ? WOOD : o.mat });
    return [0, o.y1 * s, o.curve(1)];
  }
  function stringLine(b, pts, r, col, mat) { b.tube(pts.map(p => ({ p: p.p, r, b: p.b })), 5, col, { up: [1, 0, 0], mat: mat === undefined ? 0 : mat, open: true }); }
  const wrap = (a, c) => (u, t, k) => k % 2 ? a : c;

  function bowModel(o) {
    const b = new MB(), pos = [[0, 0, 0], [0, o.y0, 0], [0, M.lerp(o.y0, o.y1, .5), o.curve(.5)], [0, -o.y0, 0], [0, -M.lerp(o.y0, o.y1, .5), o.curve(.5)], [0, 0, o.nz]], parent = [-1, 0, 1, 0, 3, 0];
    const L = Object.assign({}, o), up = limb(b, 1, L, 1), dn = limb(b, -1, L, 3);
    /* riser and grip */
    const g = o.grip || '#3a2519', gh = o.gh || .075, R = [];
    for (let k = 0; k <= 10; k++) { const t = k / 10 * 2 - 1; R.push({ p: [0, t * gh, o.gz ? o.gz(t) : 0], r: [.019 + .003 * (1 - t * t), .024 + .005 * (1 - t * t)] }); }
    b.tube(R, 9, wrap(hx(g), mul(hx(g), .72)), { up: Z, mat: 0 });
    if (o.riser) for (const s of [1, -1]) b.tube([{ p: [0, gh * s, 0], r: [.018, .026] }, { p: [0, (gh + (o.y0 - gh) * .5) * s, .012], r: [.02, .024] }, { p: [0, o.y0 * 1.04 * s, .004], r: [.02, .018] }], 8, o.riser, { up: Z, mat: o.mat === undefined ? WOOD : o.mat });
    for (const s of [1, -1]) {
      if (o.band) b.tube([{ p: [0, (o.y0 + .02) * s, .001], r: [o.w0 * 1.15, o.t0 * 1.35] }, { p: [0, (o.y0 + .05) * s, 0], r: [o.w0 * 1.12, o.t0 * 1.3] }], 8, hx(o.band), { up: Z, mat: o.bandMat || METAL, b: 0 });
      if (o.tip) { const e = s > 0 ? up : dn; b.ell([e[0], e[1], e[2]], [o.w1 * 1.35, .016, o.t1 * 1.8], 7, 5, hx(o.tip), { b: [s > 0 ? 2 : 4, 0, 0], mat: o.tipMat || WOOD }); }
      if (o.jewel) for (let k = 0; k < 4; k++) { const t = .18 + k * .19, y = M.lerp(o.y0, o.y1, t) * s; b.ell([0, y, o.curve(t) + M.lerp(o.t0, o.t1, t)], [.008, .022, .005], 6, 4, hx(o.jewel), { b: s > 0 ? [1, 2, M.smooth(.4, .7, t)] : [3, 4, M.smooth(.4, .7, t)], mat: GLOW }); }
    }
    stringLine(b, [{ p: up, b: [2, 2, 0] }, { p: [0, 0, o.nz], b: [5, 5, 0] }, { p: dn, b: [4, 4, 0] }], .0014, hx(o.string || '#e8dfca'), o.stringMat);
    b.box([-.024, .012, .012], [.02, .012, .03], hx('#2a1d14'), { mat: 0 });
    if (o.extra) o.extra(b, o);
    return { mesh: b.done(), parent, pos, n: 6, bow: true, nz: o.nz, pull: o.pull || .5, flex: o.flex || .17, len: o.y1 * 2, eye: null, scope: o.scope || 0, glow: o.glow, tall: true };
  }
  function compoundModel(o) {
    const b = new MB(), H = o.h || .4, body = hx(o.body), acc = hx(o.acc), dark = hx('#1a1c1e');
    /* 0 riser, 1 upper limb, 2 upper cam, 3 lower limb, 4 lower cam, 5 nock */
    const pos = [[0, 0, 0], [0, .26, .05], [0, H, -.06], [0, -.26, .05], [0, -H, -.06], [0, 0, -.13]], parent = [-1, 0, 1, 0, 3, 0];
    const col = (u, t) => mix(mul(body, .8), body, .5 + .5 * u);
    b.tube([[-.28, .055], [-.2, .045], [-.12, .03], [-.05, .012], [.05, .012], [.12, .03], [.2, .045], [.28, .055]].map((q, i) => ({ p: [i > 4 && i < 7 ? .014 : 0, q[0], q[1]], r: [.0165, i === 3 || i === 4 ? .02 : .025] })), 8, col, { up: Z, mat: METAL });
    b.tube([[-.06, -.004], [0, -.01], [.055, -.002]].map(q => ({ p: [0, q[0], q[1]], r: [.02, .025] })), 8, hx('#22201e'), { up: Z, mat: 0 });
    for (const s of [1, -1]) {
      for (const x of [.013, -.013]) b.tube([{ p: [x, .24 * s, .06], r: [.008, .007], b: [0, s > 0 ? 1 : 3, .4] }, { p: [x, .33 * s, .015], r: [.0085, .006], b: [s > 0 ? 1 : 3, 0, 0] }, { p: [x, H * s, -.06], r: [.007, .005], b: [s > 0 ? 1 : 3, 0, 0] }], 6, dark, { up: Z, mat: POLY });
      const C = [s > 0 ? 2 : 4, 0, 0];
      b.cyl([-.008, H * s, -.06], [.008, H * s, -.06], .042, .042, 14, dark, { b: C, mat: METAL });
      b.cyl([-.011, H * s, -.06], [.011, H * s, -.06], .02, .02, 10, acc, { b: C, mat: METAL });
      b.box([0, (H + .018) * s, -.075], [.014, .034, .03], acc, { b: C, mat: METAL });
      b.box([0, .262 * s, .064], [.036, .036, .026], acc, { mat: METAL });
      stringLine(b, [{ p: [.012, H * s, -.03], b: [s > 0 ? 1 : 3, 0, 0] }, { p: [.016, 0, -.075], b: [0, 0, 0] }], .002, dark);
    }
    stringLine(b, [{ p: [0, H + .02, -.1], b: [2, 0, 0] }, { p: [0, 0, -.13], b: [5, 0, 0] }, { p: [0, -H - .02, -.1], b: [4, 0, 0] }], .0014, acc);
    b.box([.02, .0, -.05], [.006, .012, .09], dark, { mat: METAL });
    /* sight ring with pins */
    b.box([.03, .1, .06], [.05, .012, .02], dark, { mat: METAL });
    const ring = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * TAU; ring.push({ p: [Math.cos(a) * .026, .11 + Math.sin(a) * .026, .1], r: .0032 }); }
    b.tube(ring, 5, dark, { up: Z, mat: METAL, open: true });
    (o.pins || [['#6dff7a', 0]]).forEach(p => { b.cyl([.026, .11 + p[1], .1], [0, .11 + p[1], .1], .0014, .0014, 4, dark, { mat: METAL }); b.ell([0, .11 + p[1], .1], .0028, 6, 4, hx(p[0]), { mat: GLOW }); });
    /* stabiliser and rest */
    b.cyl([0, -.09, .06], [0, -.1, .06 + (o.stab || .2)], .009, .009, 8, dark, { mat: POLY }); b.cyl([0, -.1, .06 + (o.stab || .2)], [0, -.1, .1 + (o.stab || .2)], .016, .016, 9, acc, { mat: METAL });
    b.box([0, .012, .015], [.03, .008, .02], dark, { mat: METAL });
    return { mesh: b.done(), parent, pos, n: 6, bow: true, compound: true, nz: -.13, pull: .44, flex: .13, len: H * 2, scope: o.scope || 0, glow: [.6, 1.6, .5, 1], tall: true };
  }
  function crossModel(o) {
    const b = new MB(), wd = o.wood ? hx(o.wood) : hx(o.body), W = o.w || .32, metal = hx(o.metal || '#4a4d50'), mt = o.wood ? WOOD : POLY, dark = hx('#1b1c1e'), g = grain(mul(wd, .75), wd);
    /* 0 stock 1 left limb 2 right limb 3 nock */
    const fz = .36, pos = [[0, 0, 0], [.03, .035, fz], [-.03, .035, fz], [0, .062, .16]], parent = [-1, 0, 0, 0];
    b.tube([[-.36, -.035, .02, .062], [-.33, -.035, .021, .064], [-.2, -.012, .018, .036], [-.08, .012, .019, .033], [.05, .02, .021, .036], [.24, .028, .02, .028], [fz, .034, .022, .022], [fz + .05, .034, .018, .018]].map(q => ({ p: [0, q[1], q[0]], r: [q[2], q[3]] })), 9, g, { mat: mt });
    b.tube([{ p: [0, .0, -.04], r: [.017, .022] }, { p: [0, -.06, -.06], r: [.017, .021] }, { p: [0, -.105, -.085], r: [.018, .023] }], 8, g, { up: Z, mat: mt });
    b.box([0, .058, .13], [.022, .012, .46], metal, { mat: METAL }); b.box([0, .066, .13], [.006, .006, .44], dark, { mat: METAL });
    const tg = []; for (let k = 0; k <= 8; k++) { const a = Math.PI + k / 8 * Math.PI; tg.push({ p: [0, -.012 + Math.sin(a) * .032, .015 + Math.cos(a) * .042], r: .0035 }); }
    b.tube(tg, 5, metal, { up: [1, 0, 0], mat: METAL, open: true }); b.cyl([0, -.008, .012], [0, -.032, .018], .003, .002, 5, metal, { mat: METAL });
    for (const s of [1, -1]) b.tube([0, .3, .65, 1].map((t, i) => ({ p: [s * (.02 + W * t), .035, fz + .01 - .11 * t * t * (o.sweep || 1)], r: [M.lerp(.012, .006, t), M.lerp(.021, .011, t)], b: [s > 0 ? 1 : 2, 0, 0] })), 7, o.limb ? hx(o.limb) : metal, { mat: o.limbMat === undefined ? METAL : o.limbMat });
    const e = [.02 + W, .035, fz + .01 - .11 * (o.sweep || 1)];
    if (o.cams) for (const s of [1, -1]) b.cyl([e[0] * s, .022, e[2]], [e[0] * s, .048, e[2]], .024, .024, 12, hx(o.acc), { b: [s > 0 ? 1 : 2, 0, 0], mat: METAL });
    stringLine(b, [{ p: [e[0], .046, e[2]], b: [1, 0, 0] }, { p: [0, .062, .16], b: [3, 0, 0] }, { p: [-e[0], .046, e[2]], b: [2, 0, 0] }], .0018, hx(o.string || '#e7dfcc'));
    const st = []; for (let k = 0; k <= 8; k++) { const a = -Math.PI / 2 + k / 8 * Math.PI; st.push({ p: [Math.sin(a) * .042, .03, fz + .05 + Math.cos(a) * .06], r: .005 }); }
    b.tube(st, 6, metal, { mat: METAL, open: true });
    if (o.scope) scope(b, .125, .0, .17, o.acc ? hx(o.acc) : metal, .8);
    else { b.box([0, .08, -.06], [.012, .03, .008], metal, { mat: METAL }); b.box([0, .078, fz], [.004, .03, .004], hx('#ff6a1a'), { mat: POLY }); }
    if (o.acc) { b.box([0, .036, fz - .06], [.047, .02, .05], hx(o.acc), { mat: METAL }); }
    if (o.extra) o.extra(b, o);
    return { mesh: b.done(), parent, pos, n: 4, cross: true, len: .8, muz: [0, .072, .42], eye: [0, o.scope ? .125 : .096, -.2], scope: o.scope || 0, glow: o.glow };
  }
  function scope(b, y, z0, len, col, k) {
    k = k || 1; const d = hx('#17181a');
    b.tube([[-.5, .019], [-.36, .021], [-.3, .0145], [.2, .0145], [.3, .024], [.5, .0255]].map(q => ({ p: [0, y, z0 + q[0] * len * 1.7], r: q[1] * k })), 12, d, { mat: METAL });
    for (const e of [-.5, .5]) b.cyl([0, y, z0 + e * len * 1.7], [0, y, z0 + e * len * 1.702], .0175 * k * (e > 0 ? 1.3 : 1), .0175 * k * (e > 0 ? 1.3 : 1), 12, hx('#3f6d8c'), { mat: METAL });
    b.cyl([0, y, z0 - .005], [0, y + .032 * k, z0 - .005], .011, .011, 8, d, { mat: METAL }); b.cyl([0, y, z0 - .005], [.032 * k, y, z0 - .005], .011, .011, 8, d, { mat: METAL });
    for (const q of [-.2, .16]) b.box([0, y - .018 * k, z0 + q * len * 1.7], [.02, .03 * k, .018], col, { mat: METAL });
  }
  function gunModel(o) {
    const b = new MB(), wd = hx(o.wood), mt = o.poly ? POLY : WOOD, g = o.stock || (o.poly ? wd : grain(mul(wd, .68), wd)), mc = hx(o.metal || '#3b3e42'), d = hx('#1c1d1f'), BL = o.barrel, by = o.by || .045;
    const pos = [[0, 0, 0], o.lever ? [0, -.005, .06] : o.pump ? [0, .015, .4] : [0, by, .02]], parent = [-1, 0];
    /* stock */
    b.tube([[-.4, -.075, .019, .068], [-.385, -.074, .0215, .07], [-.26, -.052, .021, .055], [-.13, -.018, .0185, .03], [-.05, .004, .019, .03], [.06, .014, .022, .031], [.2, .02, .022, .026], [o.fore || .42, .026, .019, .02], [(o.fore || .42) + .01, .026, .012, .013]].map(q => ({ p: [0, q[1], q[0]], r: [q[2], q[3]] })), 10, g, { mat: mt });
    b.tube([[-.402, -.075], [-.42, -.075]].map(q => ({ p: [0, q[1], q[0]], r: [.021, .069] })), 9, hx('#2a1712'), { mat: 0 });
    if (!o.straight) b.tube([{ p: [0, -.004, -.03], r: [.018, .026] }, { p: [0, -.052, -.062], r: [.018, .024] }, { p: [0, -.088, -.085], r: [.0185, .024] }], 8, g, { up: Z, mat: mt });
    /* receiver and barrel */
    b.tube([[-.07, .02, .017, .022], [-.055, by - .003, .02, .03], [.12, by - .003, .02, .03], [.15, by, .018, .02]].map(q => ({ p: [0, q[1], q[0]], r: [q[2], q[3]] })), 8, o.recv ? hx(o.recv) : mc, { mat: METAL });
    const bar = (x, y, r0, r1) => { b.tube([[.12, r0 * 1.25], [.2, r0], [BL, r1]].map(q => ({ p: [x, y, q[0]], r: q[1] })), 10, mc, { mat: METAL }); b.cyl([x, y, BL], [x, y, BL + .002], r1 * .62, r1 * .62, 8, hx('#050505'), { mat: POLY }); };
    if (o.double) { const q = o.dr || .0135; bar(q, by, q, q * .875); bar(-q, by, q, q * .875); b.box([0, by + .012, .4], [.008, .006, BL - .2], mc, { mat: METAL }); } else bar(0, by, o.r0 || .0125, o.r1 || .0088);
    if (o.tube) b.tube([[.16, .0098], [BL - .09, .0098]].map(q => ({ p: [0, by - .025, q[0]], r: q[1] })), 8, mc, { mat: METAL });
    if (o.brake) b.cyl([0, by, BL - .005], [0, by, BL + .06], .0155, .0155, 10, d, { mat: METAL });
    if (o.fluted) for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; b.box([Math.cos(a) * .011, by + Math.sin(a) * .011, .42], [.003, .003, .3], d, { mat: METAL }); }
    if (o.mag) b.box([0, -.035, .06], [.026, .07, .07], d, { mat: POLY });
    /* trigger guard */
    const tg = []; for (let k = 0; k <= 8; k++) { const a = Math.PI + k / 8 * Math.PI; tg.push({ p: [0, -.012 + Math.sin(a) * .03, .012 + Math.cos(a) * .04], r: .0032 }); }
    b.tube(tg, 5, o.trim ? hx(o.trim) : mc, { up: [1, 0, 0], mat: METAL, open: true }); b.cyl([0, -.006, .008], [0, -.03, .014], .003, .002, 5, d, { mat: METAL });
    const Q = [1, 1, 0];
    if (o.lever) { const lv = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * TAU; lv.push({ p: [0, -.052 + Math.sin(a) * .024, -.035 + Math.cos(a) * .052], r: .0048, b: Q }); } b.tube(lv, 6, hx(o.trim || '#b08a4a'), { up: [1, 0, 0], mat: METAL, open: true }); b.cyl([0, -.03, .015], [0, -.004, .06], .005, .005, 6, hx(o.trim || '#b08a4a'), { b: Q, mat: METAL }); } else if (o.pump) b.tube([[.3, .021], [.32, .025], [.46, .025], [.48, .021]].map(q => ({ p: [0, by - .025, q[0]], r: [q[1], q[1] * 1.05], b: Q })), 9, (u, t, k) => mul(wd, .75 + .25 * u), { mat: mt }); else if (!o.double) { b.cyl([-.015, by + .004, .0], [-.05, by - .018, -.012], .0045, .0045, 6, mul(mc, 1.5), { b: Q, mat: METAL }); b.ell([-.055, by - .022, -.014], .0095, 7, 5, mul(mc, 1.5), { b: Q, mat: METAL }); b.cyl([0, by, -.06], [0, by, .02], .0085, .0085, 8, mul(mc, 1.5), { b: Q, mat: METAL }); }
    if (o.trim) { b.box([0, by - .003, .03], [.0415, .034, .07], hx(o.trim), { mat: METAL }); }
    if (o.scope) scope(b, by + .052, .03, o.scopeLen || .2, mc, o.scopeK || 1);
    else { b.box([0, by + .026, .13], [.013, .012, .006], d, { mat: METAL }); b.box([.0045, by + .034, .13], [.004, .008, .005], d, { mat: METAL }); b.box([-.0045, by + .034, .13], [.004, .008, .005], d, { mat: METAL }); b.box([0, by + (o.r1 || .009) + .012, BL - .02], [.003, .02, .006], d, { mat: METAL }); b.ell([0, by + (o.r1 || .009) + .023, BL - .02], .0032, 6, 4, hx('#ff6a1a'), { mat: GLOW }); }
    if (o.bipod) { const f = o.fore || .42; for (const s of [1, -1]) b.cyl([.012 * s, by - .03, f - .03], [.03 * s, by - .038, f - .22], .005, .005, 6, d, { mat: POLY }); }
    if (o.extra) o.extra(b, { by, BL, mc });
    return { mesh: b.done(), parent, pos, n: 2, gun: true, lever: o.lever, pump: o.pump, len: BL + .42, muz: [0, by, BL + .03], eye: [0, o.scope ? by + .052 : by + .0385, -.13], scope: o.scope || 0, glow: o.glow || [2, .7, .1, 1] };
  }
  const CV = {
    long: t => -.17 * Math.pow(t, 1.7),
    recurve: t => -.24 * Math.pow(t, 1.5) + .135 * Math.pow(M.sat((t - .62) / .38), 1.9),
    short: t => -.15 * Math.pow(t, 1.5),
    horn: t => .045 * Math.sin(Math.min(1, t / .6) * 3.14) - .26 * Math.pow(t, 1.35) + .2 * Math.pow(M.sat((t - .52) / .48), 1.5)
  };
  const BUILD = {
    longbow: () => bowModel({ y0: .07, y1: .86, w0: .017, w1: .0085, t0: .0145, t1: .0075, curve: CV.long, nz: -.17, col: grain(hx('#a67b4a'), hx('#d0a566')), grip: '#5a3a24', tip: '#e6dcc6', flex: .13 }),
    recurve: () => bowModel({ y0: .13, y1: .78, w0: .022, w1: .011, t0: .0125, t1: .006, curve: CV.recurve, nz: -.13, col: grain(hx('#6d3b20'), hx('#a8642f')), riser: grain(hx('#4e2817'), hx('#8a4a26')), grip: '#2b1b12', tip: '#f0e4cb', band: '#c9b27a', flex: .15 }),
    shortbow: () => bowModel({ y0: .07, y1: .6, w0: .018, w1: .009, t0: .013, t1: .007, curve: CV.short, nz: -.15, col: grain(hx('#5f6b3c'), hx('#8c9a58')), grip: '#3d2a1a', tip: '#cdbf8e', band: '#7d5a34', bandMat: 0, flex: .16, pull: .42 }),
    composite: () => bowModel({ y0: .1, y1: .68, w0: .021, w1: .011, t0: .015, t1: .0085, curve: CV.horn, nz: -.09, col: (u, t) => u > .1 ? mix(hx('#2c1d14'), hx('#59391f'), t) : mix(hx('#d9c48f'), hx('#f1e4bd'), t), riser: grain(hx('#6a2f1c'), hx('#9c4a28')), grip: '#7d1f1a', tip: '#f3ead2', band: '#d6a742', flex: .19 }),
    compound: () => compoundModel({ body: '#4f5f3d', acc: '#ff6a1a', h: .4, pins: [['#6dff7a', 0]], stab: .16 }),
    viper: () => compoundModel({ body: '#24272d', acc: '#a45cf0', h: .43, pins: [['#6dff7a', .006], ['#ffe14d', -.002], ['#ff5a4a', -.01]], stab: .26 }),
    stormbow: () => bowModel({ y0: .12, y1: .84, w0: .026, w1: .01, t0: .017, t1: .008, curve: CV.recurve, nz: -.13, col: grain(hx('#26344a'), hx('#4a6a8c')), riser: hx('#d9a441'), grip: '#1c2433', tip: '#7fe6ff', tipMat: GLOW, band: '#e8b64c', jewel: '#7fe6ff', string: '#bff4ff', stringMat: GLOW, glow: [.5, 1.7, 2.4, 1], mat: WOOD, flex: .17 }),
    crossbow: () => crossModel({ wood: '#8a5f38', metal: '#5b5d5e', limb: '#6e4526', limbMat: WOOD, w: .3 }),
    timber: () => crossModel({ wood: '#5b3a22', metal: '#3c4045', w: .29, sweep: 1.3, scope: 2, acc: '#4a8fd0' }),
    nightfall: () => crossModel({ body: '#1f2126', metal: '#2c2f36', w: .22, sweep: 1.7, cams: true, scope: 3, acc: '#a45cf0', string: '#cda8ff' }),
    varmint: () => gunModel({ straight: true, wood: '#a9713d', barrel: .62, r0: .0105, r1: .008, scope: 3, scopeLen: .16, scopeK: .82 }),
    fowler: () => gunModel({ straight: true, wood: '#6b3f22', barrel: .7, r0: .0145, r1: .0132, pump: true, tube: true, by: .046, fore: .28 }),
    drover: () => gunModel({ wood: '#74411f', barrel: .62, lever: true, tube: true, straight: true, trim: '#c79a4b', recv: '#c79a4b', fore: .38 }),
    backcountry: () => gunModel({ straight: true, wood: '#4a5240', poly: true, barrel: .72, scope: 4, r0: .0125, mag: true }),
    longwatch: () => gunModel({ wood: '#23272c', poly: true, barrel: .82, scope: 7, scopeLen: .25, scopeK: 1.2, brake: true, fluted: true, mag: true, bipod: true, trim: '#ffb02e', r0: .0145, r1: .011 }),
    thunder: () => gunModel({ straight: true, wood: '#4f1f14', barrel: .68, double: true, trim: '#e6b34a', recv: '#cfd3d6', fore: .36, by: .043 }),
    flatbow: () => bowModel({ y0: .09, y1: .74, w0: .031, w1: .013, t0: .0115, t1: .006, curve: CV.short, nz: -.145, col: grain(hx('#8f4d35'), hx('#d39a66')), grip: '#30473a', tip: '#efe3c6', band: '#30473a', bandMat: 0, flex: .16, pull: .46 }),
    kestrel: () => bowModel({ y0: .085, y1: .58, w0: .023, w1: .0105, t0: .0145, t1: .0075, curve: CV.horn, nz: -.085, col: (u, t) => u > .1 ? mix(hx('#7c1f1c'), hx('#b4402a'), t) : mix(hx('#e2c98c'), hx('#f6e9c2'), t), riser: grain(hx('#3a2416'), hx('#6a4527')), grip: '#1f2f33', tip: '#f3d27a', tipMat: METAL, band: '#e0b04a', flex: .2, pull: .44 }),
    warbow: () => bowModel({ y0: .11, y1: .93, w0: .029, w1: .014, t0: .021, t1: .0105, curve: CV.long, nz: -.165, col: grain(hx('#3a2a20'), hx('#6f5138')), riser: grain(hx('#1f1712'), hx('#43301f')), grip: '#5b2f22', tip: '#efe6d0', band: '#8b9196', flex: .12, pull: .54 }),
    whisper: () => bowModel({ y0: .11, y1: .87, w0: .022, w1: .009, t0: .0155, t1: .007, curve: CV.recurve, nz: -.135, col: grain(hx('#cfc5ac'), hx('#f3eedd')), riser: grain(hx('#6b5a43'), hx('#a48b63')), grip: '#3d5546', tip: '#e8b64c', tipMat: METAL, band: '#e8b64c', jewel: '#ffdf8a', glow: [1.5, 1.2, .5, .6], flex: .16 }),
    single: () => gunModel({ straight: true, wood: '#7d5230', barrel: .6, r0: .0132, r1: .0118, fore: .3, recv: '#8c8f90', by: .044 }),
    queen: () => gunModel({ wood: '#5b2416', barrel: .6, lever: true, tube: true, straight: true, trim: '#ffcf5a', recv: '#d8a63a', fore: .34, r0: .0152, r1: .0138, by: .047 }),
    trapline: () => gunModel({ straight: true, wood: '#8f673c', barrel: .67, r0: .0118, r1: .0085, scope: 3, scopeLen: .17, scopeK: .84 }),
    ridgerunner: () => gunModel({ wood: '#46545c', poly: true, barrel: .74, r0: .012, scope: 4, scopeLen: .19, mag: true, fluted: true }),
    /* Sunfire Savanna */
    bushveld: () => gunModel({ straight: true, wood: '#7d4b27', barrel: .7, r0: .0128, r1: .0098, fore: .6, mag: true, extra: (b, q) => { ring(b, .3, q.by - .012, .0265, .03, '#b9a67c', 0); ring(b, .34, q.by - .012, .026, .03, '#a8946a', 0); ring(b, .585, q.by - .008, .0215, .016, '#c9a24c'); plate(b, '#c9a24c'); } }),
    sundrum: () => bowModel({ y0: .11, y1: .88, w0: .028, w1: .011, t0: .018, t1: .0085, curve: CV.recurve, nz: -.135, col: grain(hx('#8a4a1c'), hx('#d8923f')), riser: grain(hx('#3a2414'), hx('#6a4426')), grip: '#c9962f', tip: '#f2ddb0', band: '#ffcc55', flex: .16, extra: b => { for (const s of [1, -1]) { for (let k = 0; k < 4; k++) cord(b, s * (.2 + k * .016), k % 2 ? '#ffcc55' : '#a8481c', CV.recurve, .11, .88, .025, .017); for (let k = 0; k < 3; k++) b.poly([[.02 + k * .006, s * .29, -.01], [.034 + k * .008, s * .29 - .09, -.01 - k * .012], [.02 + k * .01, s * .29 - .12, -.014 - k * .012]], hx(['#f3ead2', '#c98a2e', '#2b1c12'][k]), { mat: 0 }); } } }),
    thornveld: () => crossModel({ wood: '#93703f', metal: '#5f5638', limb: '#6f5d2f', limbMat: WOOD, w: .31, sweep: 1.35, scope: 3, acc: '#d9a441', string: '#f0e2b8' }),
    longgrass: () => gunModel({ straight: true, wood: '#74421f', barrel: .76, scope: 4, scopeLen: .2, r0: .0142, r1: .0108, fore: .44, recv: '#4a4d50', extra: (b, q) => { ring(b, .425, .026, .0205, .04, '#17130f', WOOD); plate(b, '#17130f'); ring(b, .4, .025, .021, .006, '#e9dcc0', POLY); } }),
    sunking: () => gunModel({ straight: true, wood: '#7f4318', barrel: .76, scope: 3, scopeLen: .18, r0: .0162, r1: .013, fore: .44, trim: '#e0b04a', recv: '#8f6c2c', extra: (b, q) => { plate(b, '#e8b64c'); for (const z of [.2, .55, .74]) ring(b, z, q.by, .0178, .01, '#ffcf5a'); for (const s of [1, -1]) { b.ell([s * .0215, -.05, -.27], [.004, .02, .02], 12, 6, hx('#ffcf5a'), { mat: METAL }); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; b.poly([[s * .0235, -.05 + Math.cos(a - .14) * .022, -.27 + Math.sin(a - .14) * .022], [s * .0235, -.05 + Math.cos(a + .14) * .022, -.27 + Math.sin(a + .14) * .022], [s * .0235, -.05 + Math.cos(a) * .036, -.27 + Math.sin(a) * .036]], hx('#ffdf8a'), { mat: METAL }); } } } }),
    /* Tigerfall */
    monsoon: () => gunModel({ straight: true, wood: '#56603a', barrel: .56, lever: true, tube: true, trim: '#8f9c88', recv: '#3b4641', fore: .36, r0: .0138, r1: .0122, extra: (b, q) => { ring(b, .36, q.by - .018, .024, .022, '#3a4028', 0); for (let k = 0; k < 5; k++) ring(b, -.21 + k * .02, -.037, .0235, .016, k % 2 ? '#3a4028' : '#2b301d', 0, .05); } }),
    lotus: () => crossModel({ wood: '#7a3324', metal: '#8d7a3a', limb: '#9fb35a', limbMat: WOOD, w: .28, sweep: .9, acc: '#e98fae', string: '#f6efd8', extra: b => { const c = hx('#6e2c20'), d = hx('#471b13'); /* the box of bolts hangs on the left side, out of the line of sight */ b.box([.046, .04, .15], [.044, .078, .2], (p, i) => i === 2 ? d : c, { mat: WOOD }); b.box([.046, .083, .15], [.05, .008, .212], hx('#8d6d2e'), { mat: METAL }); b.box([.046, -.003, .15], [.05, .008, .212], hx('#8d6d2e'), { mat: METAL }); for (const [z, k] of [[.15, 1], [.215, .6], [.085, .6]]) for (let i = 0; i < 5; i++) { const a = (i - 2) * .62; b.ell([.069, .03 + Math.cos(a) * .012 * k, z + Math.sin(a) * .013 * k], [.003, .011 * k, .0055 * k], 7, 4, hx(i === 2 ? '#f7c3d5' : '#e98fae'), { mat: POLY }); } b.tube([{ p: [-.02, .04, .03], r: .006 }, { p: [-.032, .046, -.01], r: .0062 }, { p: [-.04, .052, -.05], r: .0066 }, { p: [-.041, .053, -.066], r: .0082 }], 7, d, { mat: WOOD }); } }),
    kingfisher: () => gunModel({ straight: true, wood: '#1d6178', barrel: .7, r0: .0158, r1: .0145, pump: true, tube: true, by: .047, fore: .28, trim: '#ff8a3a', recv: '#26343c', extra: b => { plate(b, '#ff8a3a'); for (const s of [1, -1]) b.poly([[s * .0235, -.03, -.16], [s * .0235, -.045, -.3], [s * .0235, -.075, -.34], [s * .0235, -.06, -.22]], hx('#e8f4f6'), { mat: POLY }); } }),
    jadebow: () => bowModel({ y0: .1, y1: .84, w0: .025, w1: .009, t0: .0165, t1: .0075, curve: CV.horn, nz: -.09, col: grain(hx('#1f6b4a'), hx('#74d6a0')), riser: hx('#c9a24a'), grip: '#7a1f24', tip: '#f0d27a', tipMat: METAL, band: '#f0d27a', jewel: '#8dffc4', glow: [.4, 1.7, .9, .8], flex: .19, mat: POLY, extra: b => { for (const s of [1, -1]) { for (let k = 0; k < 9; k++) { const t = .16 + k * .085, y = M.lerp(.1, .84, t) * s, z = CV.horn(t) + .014 * (1 - t * .5); b.poly([[-.006, y - .012, z], [.006, y - .012, z], [0, y + .004 * s, z + .016]], hx('#2f8f62'), { mat: POLY, b: s > 0 ? [1, 2, M.smooth(.4, .7, t)] : [3, 4, M.smooth(.4, .7, t)] }); } } } }),
    tigereye: () => gunModel({ straight: true, wood: '#c0691d', barrel: .8, scope: 6, scopeLen: .23, scopeK: 1.1, r0: .0132, r1: .0102, fluted: true, mag: true, trim: '#1c1c1e', recv: '#202124', glow: [2.4, 1.2, .1, 1], stock: (u, t, k, c) => { const n = Math.sin(t * 74 + u * 2.2 + Math.sin(c * 5) * 1.3); return n > .5 ? hx('#1d130c') : mix(hx('#a8561a'), hx('#e0913a'), M.sat(.5 + .4 * u)); }, extra: b => { for (const s of [1, -1]) { b.ell([s * .0225, .004, -.055], [.004, .0085, .013], 9, 6, hx('#ffb31a'), { mat: GLOW }); b.ell([s * .0262, .004, -.055], [.0015, .0078, .0025], 6, 4, hx('#0d0a08'), { mat: POLY }); } } }),
    /* Mammoth Steppe */
    bonebreaker: () => gunModel({ straight: true, wood: '#63503c', barrel: .74, r0: .0195, r1: .017, fore: .36, recv: '#5b6165', by: .05, extra: b => { plate(b, '#e3d7bd'); for (const s of [1, -1]) b.ell([s * .0205, -.045, -.24], [.005, .018, .07], 9, 6, hx('#e9dec4'), { mat: WOOD }); for (let k = 0; k < 6; k++) ring(b, .25 + k * .016, .021, .0235, .012, k % 2 ? '#4a3222' : '#6b4a32', 0, .03); } }),
    tuskbow: () => bowModel({ y0: .08, y1: .94, w0: .026, w1: .01, t0: .027, t1: .01, curve: CV.long, nz: -.17, col: grain(hx('#c9b486'), hx('#f7edd6')), grip: '#4a2f1e', tip: '#8d7a5a', band: '#7a3f24', bandMat: 0, flex: .13, pull: .52, extra: b => { for (const s of [1, -1]) { for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; b.poly([[Math.cos(a) * .024, s * .1, Math.sin(a) * .03], [Math.cos(a + .6) * .024, s * .1, Math.sin(a + .6) * .03], [Math.cos(a + .3) * .036, s * .15, Math.sin(a + .3) * .042]], hx(k % 2 ? '#5f412a' : '#8a6038'), { mat: 0 }); } for (let k = 0; k < 3; k++) cord(b, s * (.34 + k * .11), '#7a3f24', CV.long, .08, .94, .025, .026); } } }),
    whiteout: () => gunModel({ straight: true, wood: '#b3bcc4', poly: true, barrel: .76, scope: 5, scopeLen: .21, r0: .0128, mag: true, fluted: true, recv: '#5a646c', stock: (u, t, k, c) => { const n = Math.sin(t * 31 + c * 3) + Math.sin(t * 17 - u * 4 + 1); return n > .9 ? hx('#5f707d') : n < -1.1 ? hx('#8b9ba6') : hx('#bfc8cf'); } }),
    glacier: () => gunModel({ straight: true, wood: '#4f86a8', poly: true, barrel: .88, scope: 7, scopeLen: .26, scopeK: 1.22, brake: true, fluted: true, mag: true, bipod: true, trim: '#a9c9d8', recv: '#3c5666', r0: .0165, r1: .0128, glow: [.4, 1.3, 2, .8], extra: (b, q) => { for (const s of [1, -1]) b.box([s * .0225, .006, .2], [.002, .006, .16], hx('#a9ecff'), { mat: GLOW }); } }),
    frostcall: () => crossModel({ body: '#8fb0c2', metal: '#4a7c98', limb: '#bdf1ff', limbMat: GLOW, w: .27, sweep: 1.65, cams: true, scope: 4, acc: '#7fe6ff', string: '#dffaff', glow: [.5, 1.7, 2.4, 1], extra: b => { for (const s of [1, -1]) for (let k = 0; k < 4; k++) { const x = s * (.06 + k * .055), z = .36 - .11 * 1.65 * Math.pow((.04 + k * .055) / .27, 2); b.poly([[x - .014, .046, z], [x + .014, .046, z], [x + s * .008, .088 - k * .006, z + .03]], hx('#e6fbff'), { mat: GLOW, b: [s > 0 ? 1 : 2, 0, 0] }); } } }),
    /* Emberfall Caldera */
    ashfall: () => gunModel({ straight: true, wood: '#3d2f27', barrel: .74, scope: 3, scopeLen: .18, r0: .0145, r1: .0112, fore: .42, recv: '#2b2a2c', trim: '#d9541e', extra: b => { plate(b, '#8c8f92'); ring(b, .4, .026, .0212, .012, '#d9541e'); } }),
    scorcher: () => gunModel({ straight: true, wood: '#6a2416', barrel: .56, double: true, dr: .0172, trim: '#ff7a2a', recv: '#3a3436', fore: .34, by: .047, extra: (b, q) => { plate(b, '#ff7a2a'); ring(b, .2, .018, .0245, .01, '#ff7a2a'); for (const s of [1, -1]) for (let k = 0; k < 4; k++) b.poly([[s * .0235, -.05 + k * .008, -.34 + k * .05], [s * .0235, -.066 + k * .008, -.31 + k * .05], [s * .0235, -.036 + k * .008, -.27 + k * .05]], hx(k % 2 ? '#ffb02e' : '#ff6a1a'), { mat: GLOW }); }, glow: [2.6, .9, .12, 1] }),
    obsidian: () => bowModel({ y0: .11, y1: .86, w0: .027, w1: .009, t0: .018, t1: .007, curve: CV.recurve, nz: -.135, col: grain(hx('#100f16'), hx('#454060')), riser: hx('#1b1822'), mat: METAL, grip: '#5a1a12', tip: '#ff7a2a', tipMat: GLOW, band: '#ff8a3a', jewel: '#ff7a2a', string: '#ffd0a0', stringMat: GLOW, glow: [2.6, .8, .12, 1], flex: .17, extra: b => { for (const s of [1, -1]) for (let k = 0; k < 6; k++) { const t = .2 + k * .11, y = M.lerp(.11, .86, t) * s, z = CV.recurve(t) + .012, B = s > 0 ? [1, 2, M.smooth(.4, .7, t)] : [3, 4, M.smooth(.4, .7, t)]; b.poly([[-.012, y - .018, z], [.012, y - .018, z], [.002, y + .016 * s, z + .045 - k * .003]], hx('#2a2636'), { mat: METAL, b: B }); } } }),
    stampede: () => gunModel({ straight: true, wood: '#553019', barrel: .72, double: true, dr: .0165, trim: '#c9a24a', recv: '#585d61', fore: .38, by: .047, extra: (b, q) => { plate(b, '#1f1813'); ring(b, .36, .024, .0228, .01, '#c9a24a'); for (const s of [1, -1]) b.tube([[-.33, -.07], [-.28, -.045], [-.23, -.05], [-.2, -.035]].map((p, i) => ({ p: [s * .0222, p[1], p[0]], r: .0022 })), 4, hx('#d8b65e'), { mat: METAL }); } }),
    lastword: () => gunModel({ straight: true, wood: '#2f1a13', barrel: .74, double: true, dr: .0192, trim: '#e0b04a', recv: '#6f7375', fore: .4, by: .05, glow: [3, 1, .1, 1], extra: (b, q) => { plate(b, '#ffcf5a'); for (const z of [.22, .48, .72]) { ring(b, z, q.by, .0405, .009, '#ffcf5a', METAL, .021); } ring(b, .375, .025, .0235, .014, '#ffcf5a'); for (const s of [1, -1]) { b.ell([s * .0222, .016, .02], [.003, .01, .026], 9, 5, hx('#ff8a2a'), { mat: GLOW }); b.tube([[-.35, -.085], [-.31, -.05], [-.25, -.06], [-.2, -.035], [-.15, -.03]].map(p => ({ p: [s * .0225, p[1], p[0]], r: .0024 })), 4, hx('#ffdf8a'), { mat: METAL }); } } })
  };
  /* ornaments: a band round a barrel or a stock, a plate on its butt, and cord wound round the limb of a bow */
  function ring(b, z, y, r, w, col, mat, ry) { b.tube([{ p: [0, y, z - w / 2], r: [r, ry || r] }, { p: [0, y, z + w / 2], r: [r, ry || r] }], 12, hx(col), { mat: mat === undefined ? METAL : mat }); }
  function plate(b, col) { b.tube([[-.412, -.075], [-.424, -.075]].map(q => ({ p: [0, q[1], q[0]], r: [.0222, .0705] })), 9, hx(col), { mat: METAL }); }
  function cord(b, y, col, cv, y0, y1, w, t) { const s = Math.sign(y), q = M.sat((Math.abs(y) - y0) / (y1 - y0)), B = q < .12 ? [0, s > 0 ? 1 : 3, .5] : [s > 0 ? 1 : 3, s > 0 ? 2 : 4, M.smooth(.4, .7, q)], k = 1 - q * .55; b.tube([{ p: [0, y - .006, cv(q)], r: [w * k * 1.1, t * k * 1.2], b: B }, { p: [0, y + .006, cv(q)], r: [w * k * 1.1, t * k * 1.2], b: B }], 9, hx(col), { up: Z, mat: 0 }); }
  A.model = k => cache[k] || (cache[k] = BUILD[k]());

  /* arrows and bolts: nock at the origin, tip at +z */
  function shaft(len, r, col, vane, tip, mat) {
    const b = new MB(), c = hx(col);
    b.cyl([0, 0, .01], [0, 0, len], r, r, 6, c, { mat: mat || WOOD });
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + Math.PI / 2, x = Math.cos(a), y = Math.sin(a), h = .017; b.poly([[x * r, y * r, .02], [x * h, y * h, .035], [x * h, y * h, .085], [x * r, y * r, .115]], hx(k ? vane[0] : vane[1]), { mat: 0 }); }
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU, x = Math.cos(a), y = Math.sin(a); b.poly([[0, 0, len + .035], [x * .0125, y * .0125, len + .004], [x * r, y * r, len - .012], [0, 0, len - .01]], hx(tip), { mat: METAL }); }
    b.cyl([0, 0, 0], [0, 0, .014], r * 1.25, r * 1.25, 6, hx(vane[1]), { mat: POLY });
    return { mesh: b.done(), parent: [-1], pos: [[0, 0, 0]], n: 1 };
  }
  const SH = { arrow: () => shaft(.74, .0042, '#caa56b', ['#f3ead7', '#ff6a1a'], '#aab0b5'), carbon: () => shaft(.7, .0036, '#1c1e21', ['#e9eef2', '#ff6a1a'], '#d5dade', POLY), storm: () => shaft(.74, .0046, '#8ff0ff', ['#d9fbff', '#58dcff'], '#e8fdff', GLOW), bolt: () => shaft(.42, .0048, '#3a2a1e', ['#f3ead7', '#ff6a1a'], '#aab0b5'), nightbolt: () => shaft(.42, .0046, '#17181c', ['#d9c4ff', '#a45cf0'], '#e8e2f5', POLY) };
  A.shaft = k => cache['s_' + k] || (cache['s_' + k] = SH[k]());

  /* gloved hands with a length of sleeve; side 1 = left, -1 = right */
  A.hand = side => cache['h' + side] || (cache['h' + side] = (() => {
    const b = new MB(), gl = hx('#5b4632'), gd = hx('#46351f'), cuff = hx('#7a5f3c'), sl = hx('#4b5a3a'), s = side;
    b.ell([.012 * s, -.004, -.032], [.024, .043, .032], 9, 7, gl);
    for (let k = 0; k < 4; k++) { const y = .032 - k * .0205, r = .0104 - Math.abs(k - 1.2) * .0006; b.tube([{ p: [.022 * s, y, -.022], r }, { p: [.026 * s, y, .006], r: r * 1.04 }, { p: [.012 * s, y - .001, .027], r }, { p: [-.012 * s, y - .002, .026], r: r * .92 }, { p: [-.021 * s, y - .002, .01], r: r * .72 }], 7, k % 2 ? gl : mul(gl, .92), { up: [0, 1, 0] }); }
    b.tube([{ p: [.006 * s, .028, -.045], r: .013 }, { p: [-.012 * s, .043, -.028], r: .0118 }, { p: [-.022 * s, .042, -.002], r: .0098 }, { p: [-.022 * s, .038, .014], r: .006 }], 7, gd, { up: [0, 1, 0] });
    b.tube([{ p: [.012 * s, -.012, -.045], r: [.026, .032] }, { p: [.018 * s, -.03, -.085], r: [.026, .03] }, { p: [.02 * s, -.04, -.1], r: [.034, .037] }, { p: [.026 * s, -.062, -.14], r: [.037, .04] }], 9, (u, t, k) => k < 2 ? gl : cuff);
    b.tube([{ p: [.025 * s, -.058, -.135], r: [.034, .037] }, { p: [.045 * s, -.13, -.26], r: [.042, .046] }, { p: [.075 * s, -.24, -.44], r: [.052, .056] }], 9, u => mul(sl, .85 + .2 * u));
    return { mesh: b.done(), parent: [-1], pos: [[0, 0, 0]], n: 1 };
  })());

  /* how far the action has turned and slid back at a share of its stroke, in step with its clicks in sounds.js.
     A lever swings down and home, a pump slides, a bolt lifts, slides back, goes forward and turns shut */
  A.stroke = (m, a) => { const s = (x, y) => M.smooth(x, y, a); return m.lever ? [s(.02, .42) * (1 - s(.52, .92)) * 1.05, 0] : m.pump ? [0, s(.03, .35) * (1 - s(.48, .87)) * .11] : [s(0, .08) * (1 - s(.86, .97)), s(.08, .4) * (1 - s(.56, .86)) * .078]; };
  /* weapon pose. st: {draw 0..1, act 0..1 (bolt, lever or pump), loaded} */
  A.newPose = m => { const P = F.newPose(m); P.o = new Float32Array(m.n * 3); return P; };
  A.pose = (m, st, base, P) => {
    P.r.fill(0); P.o.fill(0);
    const d = st.draw || 0, a = st.act || 0;
    if (m.bow) {
      if (m.compound) { P.r[3] = -m.flex * d; P.r[9] = m.flex * d; P.r[6] = -2.6 * d; P.r[12] = 2.6 * d; } else { P.r[3] = -m.flex * d; P.r[6] = -m.flex * 1.35 * d; P.r[9] = m.flex * d; P.r[12] = m.flex * 1.35 * d; }
      P.o[17] = -m.pull * d + (st.twang || 0) * .02;
    } else if (m.cross) { const q = st.loaded ? 1 : 0, f = st.cock === undefined ? q : st.cock; P.r[4] = f * .16; P.r[7] = -f * .16; P.o[11] = M.lerp(.12, -.1, f); } else if (m.gun) {
const [turn, back] = A.stroke(m, a); if (m.lever) P.r[3] = -turn; else { P.o[5] = -back; P.r[5] = -turn; }
    }
    return F.finish(m, P, base);
  };

  /* ---------------- chests: 0 base, 1 lid ---------------- */
  const CHESTS = {
    pack: { a: '#b98a52', b: '#8f6538', band: '#cbb48a', bandMat: 0, lock: '#5a5f62', flat: true, rope: true },
    trapper: { a: '#6d432a', b: '#4b2c1b', band: '#6f7478', lock: '#c9a24c', round: true },
    ranger: { a: '#3f5b45', b: '#2f4636', band: '#f0b429', lock: '#d8dde0', flat: true, metal: true, stripe: true },
    warden: { a: '#3a4a66', b: '#28344b', band: '#9fb2c9', lock: '#b984ff', round: true, metal: true, glow: '#b984ff' },
    master: { a: '#6e1f1c', b: '#4a1312', band: '#f0bd4b', lock: '#ffe08a', round: true, antler: true, glow: '#ffd56b', gold: true }
  };
  A.chest = k => cache['c_' + k] || (cache['c_' + k] = (() => {
    const o = CHESTS[k], b = new MB(), W = .5, D = .32, H = .36, a = hx(o.a), c = hx(o.b), bd = hx(o.band), bm = o.bandMat === undefined ? METAL : o.bandMat, mt = o.metal ? POLY : WOOD, L = [1, 1, 0], hinge = [0, H, -D];
    const pl = 5;
    for (let i = 0; i < pl; i++) { const y = H * (i + .5) / pl, col = i % 2 ? a : mix(a, c, .45); for (const z of [D, -D]) b.box([0, y, z - Math.sign(z) * .015], [W * 2, H / pl - .006, .03], col, { mat: mt }); for (const x of [W, -W]) b.box([x - Math.sign(x) * .015, y, 0], [.03, H / pl - .006, D * 2 - .03], mul(col, .9), { mat: mt }); }
    b.box([0, .012, 0], [W * 2, .024, D * 2], mul(c, .7), { mat: mt }); b.box([0, H * .5, 0], [W * 2 - .06, H * .98, D * 2 - .06], hx('#120c0a'), { mat: 0 });
    for (const x of [-.34, .34]) { b.box([x, H / 2, D + .008], [.07, H + .01, .018], bd, { mat: bm }); b.box([x, H / 2, -D - .008], [.07, H + .01, .018], bd, { mat: bm }); }
    for (const x of [W, -W]) for (const z of [D, -D]) { b.box([x, H / 2, z], [.05, H + .015, .05], mul(bd, .92), { mat: bm }); b.box([x * 1.01, .02, z * 1.01], [.085, .05, .085], mul(bd, .8), { mat: bm }); }
    b.box([0, H - .012, 0], [W * 2 + .02, .024, D * 2 + .02], mul(bd, .95), { mat: bm }); b.box([0, H - .01, 0], [W * 2 - .07, .03, D * 2 - .07], hx('#120c0a'), { mat: 0 });
    /* lid */
    if (o.round) {
      const n = 9; for (let i = 0; i < n; i++) { const q0 = i / n * Math.PI, q1 = (i + 1) / n * Math.PI, P = (q, r, x) => [x, H + .015 + Math.sin(q) * r * .72, Math.cos(q) * r], R = D + .005, col = i % 2 ? a : mix(a, c, .4); const seg = (x0, x1, r, cc, m2) => { const mk = b.mark(), v = [P(q0, r, x0), P(q0, r, x1), P(q1, r, x1), P(q1, r, x0)].map(p => b.v(p[0], p[1], p[2], cc, 0, L, m2)); b.t(v[0], v[1], v[2]); b.t(v[0], v[2], v[3]); b.smooth(mk[0], mk[1]); }; seg(-W, W, R, col, mt); for (const x of [-.34, .34]) seg(x - .036, x + .036, R + .012, bd, bm); for (const x of [-W + .02, W - .02]) seg(x - .03, x + .03, R + .014, mul(bd, .92), bm); }
      for (const x of [W, -W]) { const pts = []; for (let i = 0; i <= 10; i++) { const q = i / 10 * Math.PI; pts.push([x, H + .015 + Math.sin(q) * D * .72, Math.cos(q) * D]); } b.poly(pts, c, { b: L, mat: mt }); }
    } else {
      b.box([0, H + .065, 0], [W * 2, .1, D * 2], a, { b: L, mat: mt }); for (let i = 0; i < 4; i++) b.box([0, H + .118, -D + .08 + i * .16], [W * 2 - .02, .012, .145], i % 2 ? a : mix(a, c, .4), { b: L, mat: mt });
      for (const x of [-.34, .34]) b.box([x, H + .068, 0], [.074, .125, D * 2 + .03], bd, { b: L, mat: bm });
      if (o.stripe) b.box([0, H + .07, D + .006], [W * 2 - .06, .03, .014], hx('#f0b429'), { b: L, mat: POLY });
    }
    b.box([0, H + .02, D + .02], [.13, .14, .03], bd, { b: L, mat: bm }); b.box([0, H - .055, D + .028], [.1, .11, .036], hx(o.lock), { mat: o.glow ? GLOW : METAL }); b.cyl([0, H - .045, D + .046], [0, H - .045, D + .05], .013, .013, 8, hx('#0d0b0a'), { mat: POLY });
    for (const x of [W + .02, -W - .02]) { const h = []; for (let i = 0; i <= 6; i++) { const q = i / 6 * Math.PI; h.push({ p: [x + Math.sign(x) * Math.sin(q) * .05, H * .6 - Math.sin(q) * .05, Math.cos(q) * .09], r: .011 }); } b.tube(h, 6, o.rope ? hx('#cbb48a') : mul(bd, .8), { mat: o.rope ? 0 : METAL }); }
    if (o.rope) for (const x of [-.12, .12]) b.box([x, H / 2, D + .012], [.03, H, .02], hx('#cbb48a'), { mat: 0 });
    if (o.glow) for (const x of [-.17, .17]) b.ell([x, H * .5, D + .012], [.03, .045, .014], 8, 6, hx(o.glow), { mat: GLOW });
    if (o.antler) for (const s of [1, -1]) { const T = (p, r0, r1) => b.tube(p.map((q, i) => ({ p: [q[0] * s, H + q[1], q[2] + .1], r: M.lerp(r0, r1, i / (p.length - 1)), b: L })), 7, hx('#f0dba6'), { up: [.2, .3, 1], mat: WOOD }); T([[.03, .2, .1], [.13, .3, .12], [.25, .36, .15], [.32, .47, .2]], .022, .006); T([[.12, .29, .12], [.14, .39, .16], [.12, .47, .19]], .014, .004); T([[.22, .345, .14], [.235, .45, .2], [.22, .53, .22]], .013, .004); }
    if (o.gold) for (let i = 0; i < 7; i++) b.ell([-.36 + i * .12, H - .012, D + .014], .014, 7, 5, hx('#ffe9a8'), { mat: METAL });
    return { mesh: b.done(), parent: [-1, 0], pos: [[0, 0, 0], hinge], n: 2, glow: o.glow ? M.hex(o.glow).map(v => v * 2.2).concat([1]) : [0, 0, 0, 0], len: 1.1, top: o.antler ? .95 : .68 };
  })());

  /* ---------------- camp props ---------------- */
  const PROP = {
    tent: () => {
      const b = new MB(), A1 = hx('#c9b58c'), B1 = hx('#8d7a55'), w = 1.35, h = 1.75, l = 1.7;
      const side = s => { const g = (u, v) => [s * M.lerp(0, w, u) + s * Math.sin(u * 3.14) * -.07, h * (1 - u) + .02, M.lerp(-l, l, v)], mk = b.mark(), id = []; for (let i = 0; i <= 5; i++) { const r = []; for (let j = 0; j <= 4; j++) { const p = g(i / 5, j / 4); r.push(b.v(p[0], p[1], p[2], mix(A1, B1, i / 5 * .5 + (j % 2) * .06))); } id.push(r); } for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { b.t(id[i][j], id[i + 1][j], id[i + 1][j + 1]); b.t(id[i][j], id[i + 1][j + 1], id[i][j + 1]); } b.smooth(mk[0], mk[1]); };
      side(1); side(-1);
      b.poly([[0, h, -l], [w, 0, -l], [-w, 0, -l]], mul(B1, .8)); b.poly([[0, h, l], [w * .98, 0, l], [.42, 0, l + .06], [.05, h * .9, l]], A1); b.poly([[0, h, l], [-w * .98, 0, l], [-.55, 0, l + .14], [-.05, h * .9, l]], mul(A1, .92));
      b.cyl([0, h, -l - .15], [0, h, l + .2], .028, .028, 7, hx('#6b4a2e'), { mat: WOOD }); b.cyl([0, 0, l + .02], [0, h + .05, l + .02], .03, .026, 7, hx('#6b4a2e'), { mat: WOOD });
      for (const s of [1, -1]) for (const z of [l, -l]) { b.cyl([s * w * .55, h * .5, z], [s * (w + .7), 0, z * 1.08], .007, .007, 4, hx('#e8dcc0')); b.cyl([s * (w + .7), -.1, z * 1.08], [s * (w + .76), .16, z * 1.08], .017, .012, 5, hx('#7a5a3a'), { mat: WOOD }); }
      b.box([0, .03, .1], [1.5, .05, 2.9], hx('#6d5a3e')); b.box([-.45, .12, -.2], [.62, .14, 1.9], hx('#8c3a26')); b.box([-.45, .21, -1], [.5, .1, .32], hx('#e8dcc0'));
      return b.done();
    },
    fire: () => {
      const b = new MB(), r = M.rng(3);
      for (let k = 0; k < 11; k++) { const a = k / 11 * TAU, q = .12 + r() * .05; b.ico([Math.cos(a) * .56, .05, Math.sin(a) * .56], [q, q * .8, q], 1, () => .8 + r() * .35, mix(hx('#7d7a75'), hx('#4d4b49'), r()), { flat: true }); }
      for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + .3; b.cyl([Math.cos(a) * .42, .05, Math.sin(a) * .42], [Math.cos(a + .2) * .04, .4, Math.sin(a + .2) * .04], .055, .04, 7, (u, t) => mix(hx('#5b3a22'), hx('#17100c'), t), { mat: WOOD }); }
      b.ell([0, .05, 0], [.34, .07, .34], 10, 5, hx('#ff7a1f'), { mat: GLOW });
      return b.done();
    },
    seat: () => { const b = new MB(), c = hx('#6f5239'); b.tube([{ p: [-1, .22, 0], r: .2 }, { p: [-.3, .23, .02], r: .215 }, { p: [.4, .22, -.02], r: .21 }, { p: [1, .22, 0], r: .19 }], 10, (u, t, k, q) => mul(c, .75 + .25 * u), { open: true, mat: WOOD }); for (const x of [-1, 1]) b.cyl([x, .22, 0], [x * 1.004, .22, 0], x < 0 ? .2 : .19, x < 0 ? .2 : .19, 10, hx('#d2b184'), { mat: WOOD }); b.box([0, .425, 0], [1.75, .02, .24], hx('#a5794f'), { mat: WOOD }); return b.done(); },
    lantern: () => { const b = new MB(); b.cyl([0, 0, 0], [.05, 1.75, 0], .045, .035, 7, hx('#6b4a2e'), { mat: WOOD }); b.cyl([.04, 1.68, 0], [.42, 1.74, 0], .024, .018, 6, hx('#6b4a2e'), { mat: WOOD }); b.cyl([.38, 1.72, 0], [.38, 1.6, 0], .006, .006, 4, hx('#33302d'), { mat: METAL }); b.cyl([.38, 1.58, 0], [.38, 1.54, 0], .03, .07, 8, hx('#33302d'), { mat: METAL }); b.ell([.38, 1.45, 0], [.05, .085, .05], 9, 6, hx('#ffc96b'), { mat: GLOW }); b.cyl([.38, 1.37, 0], [.38, 1.33, 0], .07, .07, 8, hx('#33302d'), { mat: METAL }); return b.done(); },
    rack: () => { const b = new MB(), c = hx('#7a5a3a'); for (const x of [-.65, .65]) { b.cyl([x, 0, -.18], [x, 1.35, .06], .04, .034, 7, c, { mat: WOOD }); b.cyl([x, 0, .3], [x, 1.3, .04], .036, .03, 7, c, { mat: WOOD }); } b.cyl([-.8, 1.22, .06], [.8, 1.22, .06], .036, .036, 7, c, { mat: WOOD }); b.cyl([-.75, .5, .16], [.75, .5, .16], .03, .03, 7, c, { mat: WOOD }); return b.done(); },
    boat: () => { const b = new MB(), A1 = hx('#8a4a2c'), B1 = hx('#d9c9a6'); const S = [[-1.9, .16, .3], [-1.5, .38, .2], [-.6, .52, .12], [.5, .52, .12], [1.4, .36, .2], [1.95, .06, .36]]; for (const s of [1, -1]) { const mk = b.mark(), id = S.map(q => [b.v(0, q[2] - .06, q[0], A1, 0), b.v(s * q[1] * .72, q[2], q[0], A1, 0), b.v(s * q[1], q[2] + .32, q[0], mix(A1, B1, .15), 0)]); for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < 2; j++) { b.t(id[i][j], id[i][j + 1], id[i + 1][j + 1]); b.t(id[i][j], id[i + 1][j + 1], id[i + 1][j]); } b.smooth(mk[0], mk[1]); b.tube(S.map(q => ({ p: [s * q[1], q[2] + .33, q[0]], r: .028 })), 6, B1, { mat: WOOD }); } for (const z of [-.7, .5]) b.box([0, .36, z], [.98, .035, .24], B1, { mat: WOOD }); b.cyl([-.35, .46, -1.1], [.42, .56, 1.3], .02, .02, 6, B1, { mat: WOOD }); return b.done(); }
  };
  A.prop = k => cache['p_' + k] || (cache['p_' + k] = { mesh: PROP[k](), parent: [-1], pos: [[0, 0, 0]], n: 1 });
  /* skin rows for a rigid, one-bone object */
  A.rigid = (m, o) => { const b = o || new Float32Array(12); for (let r = 0; r < 3; r++) { b[r * 4] = m[r]; b[r * 4 + 1] = m[4 + r]; b[r * 4 + 2] = m[8 + r]; b[r * 4 + 3] = m[12 + r]; } return b; };
})(typeof window !== 'undefined' ? window : globalThis);
