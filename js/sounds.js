/* Hunting Master: the sounds themselves, worked out as plain numbers. No recordings and no browser needed here.
   A call is built the way an animal makes it: folds in the throat that open and snap shut, breath, and the tube of
   throat and mouth that colours both. A shot is built from its load: the blast, the crack of a fast bullet, and what
   the land sends back. audio.js turns the results into buffers and plays them. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, TAU = Math.PI * 2;
  const Y = HM.sounds = { rate: 32000 };
  let SR = 32000, R = M.rng(1);
  const rr = (a, b) => a + (b - a) * R();
  const gs = () => (R() + R() + R() + R() - 2) * 1.73;                 /* close to a normal distribution, spread 1 */
  const pick = l => l[Math.floor(R() * l.length) % l.length];

  /* ---------------- curves ---------------- */
  /* a smooth line through points [[0..1, value], ...], sampled m times; log for pitch */
  function curve(p, m, log) {
    const n = p.length, o = new Float32Array(m), x = p.map(q => q[0]), y = p.map(q => log ? Math.log(q[1]) : q[1]);
    if (n === 1) return o.fill(p[0][1]);
    const d = [], t = new Array(n); for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / Math.max(1e-6, x[i + 1] - x[i]));
    t[0] = d[0]; t[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) t[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
    let k = 0;
    for (let j = 0; j < m; j++) {
      const u = j / (m - 1); while (k < n - 2 && u > x[k + 1]) k++;
      const h = Math.max(1e-6, x[k + 1] - x[k]), s = M.sat((u - x[k]) / h), s2 = s * s, s3 = s2 * s;
      const v = (2 * s3 - 3 * s2 + 1) * y[k] + (s3 - 2 * s2 + s) * h * t[k] + (3 * s2 - 2 * s3) * y[k + 1] + (s3 - s2) * h * t[k + 1]; o[j] = log ? Math.exp(v) : v;
    }
    return o;
  }
  /* a wandering line around 0, about `hz` turns a second */
  function drift(m, sec, hz) { const o = new Float32Array(m), N = Math.max(2, Math.ceil(sec * hz) + 2), p = Array.from({ length: N + 1 }, gs); for (let j = 0; j < m; j++) { const u = j / (m - 1) * (N - 1), i = Math.floor(u), s = u - i, e = s * s * (3 - 2 * s); o[j] = p[i] * (1 - e) + p[i + 1] * e; } return o; }
  /* a rise, a hold and a fall */
  const swell = (a, h) => [[0, 0], [a, 1], [Math.max(a + .02, h), .82], [1, 0]];
  /* resonances of a tube L metres long, closed at the throat */
  const tube = (L, n, wide) => Array.from({ length: n || 4 }, (_, i) => { const f = (2 * i + 1) * 350 / (4 * L); return [f, (60 + f * .07) * (wide || 1)]; });

  /* ---------------- a throat ----------------
     t seconds, f pitch, a loudness, m how far the mouth opens (moves the resonances), form [[Hz, width]...]
     jit, shim: how uneven each pulse is; sub: every other pulse weaker; chaos: the voice breaking up
     br: brightness of the pulse, breath: air that leaks through, am [Hz, depth]: a rasp, vib [Hz, depth] */
  const C = 32;
  const full = l => { if (l.all) return l.all; const F = l.slice(), n = F.length, gap = n > 1 ? Math.max(420, F[n - 1][0] - F[n - 2][0]) : 1400; let f = F[n - 1][0], w = F[n - 1][1]; while (F.length < 13 && (f += gap) < 10500) F.push([f, w = Math.max(w * 1.12, f * .1)]); return l.all = F; };
  function vox(o) {
    const n = Math.round(o.t * SR), out = new Float32Array(n), m = Math.ceil(n / C) + 2, f = curve(o.f, m, 1), a = curve(o.a || swell(.08, .75), m), mo = o.m && curve(o.m, m), ch = o.chaos && curve(typeof o.chaos === 'number' ? [[0, o.chaos]] : o.chaos, m);
    const w1 = drift(m, o.t, 4.5), w2 = drift(m, o.t, 13), wob = o.wob === undefined ? .012 : o.wob, puff = drift(m, o.t, 16), uneven = o.puff === undefined ? .12 : o.puff, F = full(o.form || tube(.2)), K = F.length, B = new Float32Array(K), D = new Float32Array(K), A = new Float32Array(K), y1 = new Float32Array(K), y2 = new Float32Array(K);
    const oq = o.oq || .62, br = 1 - Math.exp(-TAU * (o.br || 2500) / SR), jit = o.jit === undefined ? .01 : o.jit, shim = o.shim === undefined ? .06 : o.shim, breath = o.breath === undefined ? .06 : o.breath, sub = o.sub || 0, am = o.am, vib = o.vib, hp = Math.exp(-TAU * (o.hp || 50) / SR);
    let ph = R(), per = 1, amp = 1, odd = 0, lp = 0, lp2 = 0, hx = 0, hy = 0, hx2 = 0, hy2 = 0, ap = R() * TAU, vp = R() * TAU, inc = 0, lv = 0, c = 0, ar = 1;
    for (let i = 0; i < n; i++) {
      if (i % C === 0) {
        const j = i / C; let hz = f[j] * (1 + wob * (w1[j] + .4 * w2[j])); if (vib) { vp += TAU * vib[0] * C / SR; hz *= 1 + vib[1] * Math.sin(vp); } inc = hz / SR; lv = a[j] * Math.max(0, 1 + uneven * puff[j]); c = ch ? ch[j] : 0; if (am) ar = am[0] * (1 + .12 * w2[j]);
        if (i === 0 || mo) for (let k = 0; k < K; k++) { const s = mo ? mo[j] : 1, w = Math.exp(-Math.PI * F[k][1] / SR), q = 2 * w * Math.cos(TAU * Math.min(F[k][0] * s, SR * .47) / SR); B[k] = q; D[k] = -w * w; A[k] = 1 - q + w * w; }
      }
      ph += inc * per;
      if (ph >= 1) { ph -= 1; odd ^= 1; per = Math.max(.35, 1 + jit * gs() + c * .22 * gs() + (odd ? sub * .05 : -sub * .05)); amp = Math.max(.05, 1 + shim * gs() + c * .45 * gs() - (odd ? sub * .75 : 0)); }
      const x = ph / oq, d = inc * per; let g = x < 1 ? 2 * x - 3 * x * x : 0;
      let e = ph - oq; if (e < 0) e += 1; if (e < d) { e /= d; g += .5 * (e + e - e * e - 1); } else if (e > 1 - d) { e = (e - 1) / d; g += .5 * (e * e + e + e + 1); }
      lp += (g * amp - lp) * br; const open = x < 1 ? 4 * x * (1 - x) : 0; let s = lp + (R() * 2 - 1) * (breath * (.25 + .75 * open) + c * .16);
      for (let k = 0; k < K; k++) { const v = A[k] * s + B[k] * y1[k] + D[k] * y2[k]; y2[k] = y1[k]; y1[k] = v; s = v; }
      if (am) { ap += TAU * ar / SR; s *= 1 - am[1] * (.5 + .5 * Math.sin(ap)); }
      hy = hp * (hy + s - hx); hx = s; hy2 = hp * (hy2 + hy - hx2); hx2 = hy; lp2 = hy2 * lv; out[i] = lp2;
    }
    return out;
  }
  /* ---------------- a whistle: one pure line with faint overtones h, and the rush of air around it ---------------- */
  function whistle(o) {
    const n = Math.round(o.t * SR), out = new Float32Array(n), m = Math.ceil(n / C) + 2, f = curve(o.f, m, 1), a = curve(o.a || swell(.12, .8), m), w1 = drift(m, o.t, 5), w2 = drift(m, o.t, 22), puff = drift(m, o.t, 14), wob = o.wob === undefined ? .006 : o.wob, h = o.h || [.1, .03], air = o.air === undefined ? .05 : o.air, vib = o.vib, am = o.am, q = o.q || 9;
    let ph = R() * TAU, vp = R() * TAU, ap = 0, inc = 0, lv = 0, g = 0, k = 1 / q, s1 = 0, s2 = 0, a1 = 0;
    for (let i = 0; i < n; i++) {
      if (i % C === 0) { const j = i / C; let hz = f[j] * (1 + wob * (w1[j] + .35 * w2[j])); if (vib) { vp += TAU * vib[0] * C / SR; hz *= 1 + vib[1] * Math.sin(vp); } hz = Math.min(hz, SR * .45); inc = TAU * hz / SR; lv = a[j] * Math.max(0, 1 + (o.puff === undefined ? .08 : o.puff) * puff[j]); g = Math.tan(Math.PI * hz / SR); a1 = 1 / (1 + g * (g + k)); }
      ph += inc; if (ph > TAU) ph -= TAU; let s = Math.sin(ph); for (let j = 0; j < h.length; j++) if (h[j] && inc * (j + 2) < 2.9) s += h[j] * Math.sin(ph * (j + 2));
      const x = (R() * 2 - 1) - s2, v1 = a1 * (s1 + g * x), v2 = s2 + g * v1; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; s += v1 * air * 3;
      if (am) { ap += TAU * am[0] / SR; s *= 1 - am[1] * (.5 + .5 * Math.sin(ap)); } out[i] = s * lv;
    }
    return out;
  }
  /* ---------------- rushing air: a snort, a huff or a hiss. band [[from Hz, to Hz, narrowness, strength]...] ---------------- */
  function air(o) {
    const n = Math.round(o.t * SR), out = new Float32Array(n), m = Math.ceil(n / C) + 2, a = curve(o.a || [[0, 0], [.05, 1], [.3, .7], [1, 0]], m), puff = drift(m, o.t, o.rough || 24), un = o.puff === undefined ? .22 : o.puff, P = o.band.map(b => ({ f: curve([[0, b[0]], [1, b[1]]], m, 1), k: 1.35 / b[2], v: b[3] * Math.pow(b[2], .5) * 1.5, g: 0, a: 0, s1: 0, s2: 0, s3: 0, s4: 0 })); let lv = 0;
    for (let i = 0; i < n; i++) {
      if (i % C === 0) { const j = i / C; lv = Math.max(0, a[j] * (1 + un * puff[j])); for (const p of P) { p.g = Math.tan(Math.PI * Math.min(p.f[j], SR * .45) / SR); p.a = 1 / (1 + p.g * (p.g + p.k)); } }
      const w = R() * 2 - 1; let s = 0;
      for (const p of P) { let x = w - p.s2, v1 = p.a * (p.s1 + p.g * x), v2 = p.s2 + p.g * v1; p.s1 = 2 * v1 - p.s1; p.s2 = 2 * v2 - p.s2; x = v1 * p.k - p.s4; v1 = p.a * (p.s3 + p.g * x); v2 = p.s4 + p.g * v1; p.s3 = 2 * v1 - p.s3; p.s4 = 2 * v2 - p.s4; s += v1 * p.k * p.v; }
      out[i] = s * lv;
    }
    return out;
  }
  /* ---------------- something struck: ringing parts [[Hz, seconds to fade, strength]...] and a click of noise ---------------- */
  function hit(o) {
    const n = Math.round((o.t || Math.max(...o.ring.map(r => r[1])) * 5) * SR), out = new Float32Array(n);
    for (const [f, d, v] of o.ring) { const w = TAU * f * rr(.985, 1.015) / SR, q = Math.exp(-1 / (d * SR)), drop = o.drop || 0; let e = v, p = 0; for (let i = 0; i < n; i++) { out[i] += Math.sin(p) * e; p += w * (1 + drop * Math.exp(-i / (SR * .012))); e *= q; } }
    if (o.click) { const [v, d, lpf] = o.click, q = Math.exp(-1 / (d * SR)), b = 1 - Math.exp(-TAU * (lpf || 9000) / SR); let e = v, y = 0; for (let i = 0; i < Math.min(n, d * SR * 7); i++) { y += ((R() * 2 - 1) - y) * b; out[i] += y * e; e *= q; } }
    return out;
  }

  /* ---------------- putting parts together ---------------- */
  const mix = l => { let n = 0; for (const [t, , x] of l) n = Math.max(n, Math.round(t * SR) + x.length); const o = new Float32Array(n); for (const [t, g, x] of l) { const s = Math.round(t * SR); for (let i = 0; i < x.length; i++) o[s + i] += x[i] * g; } return o; };
  /* how loud the loudest tenth of a second seems: deep sound counts for less */
  function loud(x) { const k = Math.exp(-TAU * 220 / SR), w = Math.round(SR * .1); let hx = 0, hy = 0, e = 0, best = 1e-12; const q = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { hy = k * (hy + x[i] - hx); hx = x[i]; const p = hy * hy + x[i] * x[i] * .06; q[i] = p; e += p; if (i >= w) e -= q[i - w]; if (e > best) best = e; } return Math.sqrt(best / Math.min(w, x.length)); }
  /* level everything to the same loudness, then round off peaks the way a microphone does */
  function level(x, db) { const g = .2 * Math.pow(10, (db || 0) / 20) / loud(x); for (let i = 0; i < x.length; i++) { const v = x[i] * g; x[i] = v > -.6 && v < .6 ? v : Math.sign(v) * (.6 + .38 * Math.tanh((Math.abs(v) - .6) / .38)); } return x; }
  Y.kit = { vox, whistle, air, hit, mix, level, loud, curve, drift, tube };

  /* ---------------- the animals ----------------
     Each call: n versions, db how loud it is beside the others, reach how many metres it carries,
     and make(v), a list of [start, strength, how to make the sound]. Pitches, lengths and rhythms follow published
     measurements and field descriptions of the real animals. */
  const DEER = tube(.21), ELK = tube(.62, 8, 1.15), WOLF = tube(.2), YOTE = tube(.165), FOX = tube(.12), BEAR = tube(.25, 5, 1.3), BIG = tube(.38, 6, 1.3), BOAR = [[290, 110], [870, 200], [1950, 320], [2800, 420]], HUGE = [[215, 90], [640, 170], [1420, 280], [2100, 380]], CAT = tube(.19), GATOR = [[170, 55], [508, 85], [846, 120], [1184, 170], [1523, 230]], DUCK = [[980, 190], [2150, 280], [3250, 380], [4600, 520]], HEN = [[1450, 300], [2900, 420], [4500, 650], [6400, 900]], BUN = [[1250, 260], [3700, 500], [6000, 800]];
  const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i, n));

  const K = {
    /* a blow through the nose: no voice in it, only air */
    blow: (t, hi, soft) => () => { const s = hi || 1; return mix([
      [0, soft ? .5 : 1, air({ t: t * .5, a: [[0, 0], [.03, 1], [.16, .6], [.5, .14], [1, 0]], band: [[3500 * s, 2700 * s, 1.5, 1], [6100 * s, 4600 * s, 1.5, .75]], puff: .3 })],
      [0, 1, air({ t, a: [[0, 0], [.05, 1], [.22, .8], [.55, .3], [1, 0]], band: [[1780 * s, 1120 * s, 3.2, 1.25], [2750 * s, 1950 * s, 4, .7], [900 * s, 620 * s, 2, .4]], puff: .22 })],
      [0, .8, air({ t: .07, a: [[0, 0], [.1, 1], [1, 0]], band: [[420, 300, 1.4, 1]] })]]); },
    /* breath pushed out hard from a big chest */
    huff: (t, f, v) => () => mix([[0, 1, air({ t, a: [[0, 0], [.08, 1], [.35, .62], [1, 0]], band: [[f, f * .8, 1.3, 1], [f * 2.9, f * 2.3, 1.2, .62], [f * 6.5, f * 5.4, 1, .3]], puff: .2 })], [0, v === undefined ? .3 : v, vox({ t: t * .8, f: [[0, 95], [.3, 120], [1, 70]], jit: .12, shim: .35, breath: .8, br: 900, form: BEAR })]]),
    /* teeth clapped together */
    pop: k => () => hit({ t: .07, ring: [[620 * k, .009, .8], [1180 * k, .007, 1], [2050 * k, .005, .7], [3400 * k, .003, .4], [150 * k, .018, .5]], click: [.8, .0016, 7000] }),
    growl: (t, f, form, o) => () => vox(Object.assign({ t, f: [[0, f * .92], [.35, f * 1.12], [.8, f], [1, f * .82]], a: [[0, 0], [.18, .8], [.6, 1], [1, 0]], jit: .1, shim: .32, sub: .35, br: 1900, breath: .42, puff: .3, wob: .04, form }, o)),
    /* a foot stamped on the forest floor: the ground, the knock of the hoof and the leaves under it */
    thump: (f, d) => () => mix([[0, 1, hit({ t: d * 5, ring: [[f, d, 1], [f * 1.9, d * .5, .4], [f * 4.4, d * .45, .6], [f * 8.6, d * .22, .35]], drop: .6, click: [.7, .004, 1900] })], [.004, .45, air({ t: .1, a: [[0, 0], [.1, 1], [.4, .4], [1, 0]], band: [[1900, 1400, .9, 1]] })]]),
    yelp: (t, f, form) => () => vox({ t, f: [[0, f * .75], [.22, f * 1.35], [.5, f * 1.15], [1, f * .6]], a: [[0, 0], [.1, 1], [.55, .7], [1, 0]], m: [[0, .8], [.3, 1.15], [1, .8]], br: 5200, breath: .12, chaos: [[0, .1], [.4, .25], [1, .05]], shim: .1, form }),
    wing: (f, v) => () => mix([[0, 1, air({ t: .055, a: [[0, 0], [.2, 1], [1, 0]], band: [[f, f * .7, 1, 1], [f * 3.4, f * 2.6, 1.2, .5]] })], [0, v, hit({ t: .06, ring: [[105, .013, 1]], drop: .5 })]])
  };
  /* wings beating away: n beats, how fast at the start and the end */
  const wings = (n, r0, r1, f, th) => { let t = 0; return seq(n, i => { const at = t; t += 1 / M.lerp(r0, r1, i / (n - 1)); return [at, Math.pow(1 - i / (n + 2), .8) * (i ? 1 : 1.25), K.wing(f * rr(.9, 1.1), th)]; }); };

  const quack = (t, f, v) => () => vox({ t, f: [[0, f * .82], [.12, f * 1.04], [.55, f], [1, f * .78]], a: [[0, 0], [.07, 1], [.6, .8], [1, 0]], br: 7000, breath: .16, jit: .02, shim: .14, oq: .4, form: DUCK, hp: 420, m: [[0, .82], [.25, 1.06], [1, .84]] });
  const bark = (t, f, form, c, o) => () => vox(Object.assign({ t, f: [[0, f * .8], [.2, f * 1.25], [.55, f], [1, f * .62]], a: [[0, 0], [.09, 1], [.45, .7], [1, 0]], m: [[0, .78], [.28, 1.2], [1, .8]], br: 4200, breath: .3, chaos: [[0, c], [.3, c * 1.2], [1, c * .6]], shim: .15, form }, o));
  const howl = (t, f, o) => () => vox(Object.assign({ t, f: [[0, f * .62], [.05, f * .72], [.14, f * .98], [.3, f * 1.06], [.55, f * rr(.98, 1.05)], [.8, f * .97], [.92, f * .82], [1, f * .6]], a: [[0, 0], [.07, .5], [.2, .95], [.6, 1], [.88, .6], [1, 0]], m: [[0, .8], [.2, 1], [1, .85]], br: 620, breath: .025, jit: .003, shim: .025, wob: .009, puff: .05, oq: .7, form: [[430, 130], [1180, 180], [2150, 260], [3000, 340]], vib: [rr(4.5, 6), .006] }, o));
  const grunt = (t, f, form, o) => () => vox(Object.assign({ t, f: [[0, f * 1.12], [.35, f], [1, f * .68]], a: [[0, 0], [.1, 1], [.55, .75], [1, 0]], jit: .06, shim: .28, sub: .25, br: 1500, breath: .3, form }, o));
  const squeal = (t, f, form, o) => () => vox(Object.assign({ t, f: [[0, f * .55], [.1, f], [.4, f * rr(.86, .98)], [.65, f * 1.08], [.85, f * .9], [1, f * .5]], a: [[0, 0], [.06, .9], [.5, 1], [.85, .8], [1, 0]], m: [[0, .8], [.2, 1.1], [1, .85]], br: 9000, breath: .18, chaos: [[0, .1], [.25, .4], [.45, .12], [.7, .5], [1, .2]], sub: .35, am: [68, .3], shim: .12, form }, o));

  Y.CALLS = {
    doe: {
      idle: { n: 3, db: -9, reach: 60, make: () => [[0, 1, () => vox({ t: rr(.42, .6), f: [[0, 300], [.18, 395], [.6, 375], [1, 285]], a: [[0, 0], [.1, .9], [.6, 1], [1, 0]], m: [[0, .72], [.35, 1.02], [1, .78]], br: 3300, breath: .07, vib: [7.5, .012], shim: .09, form: DEER })]] },
      alert: { n: 2, db: -7, reach: 45, make: () => [[0, 1, K.thump(74, .022)], [rr(.7, 1), .8, K.thump(70, .022)]] },
      alarm: { n: 3, db: -1, reach: 130, make: () => { const n = 1 + Math.floor(R() * 2.4); let t = 0; return seq(n, i => { const at = t; t += rr(.55, .95); return [at, 1 - i * .22, K.blow(rr(.24, .36), rr(.95, 1.08))]; }); } },
      hurt: { n: 2, db: 0, reach: 130, make: () => [[0, 1, () => vox({ t: rr(.7, .95), f: [[0, 390], [.12, 610], [.5, 585], [.8, 520], [1, 340]], a: [[0, 0], [.06, 1], [.7, .9], [1, 0]], m: [[0, .75], [.2, 1.12], [1, .8]], br: 6500, breath: .16, chaos: [[0, .1], [.3, .32], [.7, .22], [1, .1]], sub: .3, form: DEER })]] }
    },
    buck: {
      idle: { n: 3, db: -8, reach: 60, make: () => { let t = 0; return seq(3 + Math.floor(R() * 2), i => { const at = t; t += rr(.42, .62); return [at, rr(.75, 1), grunt(rr(.2, .32), rr(76, 90), DEER, { br: 1900, shim: .35, breath: .2, am: [29, .3] })]; }); } },
      wheeze: { n: 2, db: -4, reach: 80, make: () => [[0, .7, grunt(.22, 92, DEER, { am: [31, .3] })], [.34, .6, K.blow(.12, 1.05)], [.52, .7, K.blow(.12, 1.05)], [.7, .8, K.blow(.14, 1.1)], [.9, .55, () => air({ t: rr(1, 1.5), a: [[0, 0], [.1, .9], [.6, .7], [1, 0]], band: [[2700, 2100, 5, 1], [4400, 3700, 3, .5]], puff: .12 })]] }
    },
    ghost: {
      /* a stag's roar, half here and half not */
      idle: { n: 2, db: -2, reach: 240, echo: 2.6, make: () => { let t = 0; const l = seq(2 + Math.floor(R() * 2), i => { const T = i ? rr(1.1, 1.6) : rr(2, 2.5), at = t; t += T + rr(.3, .6); return [at, 1 - i * .18, () => vox({ t: T, f: [[0, 78], [.2, 118], [.65, 109], [1, 70]], a: [[0, 0], [.14, .9], [.7, 1], [1, 0]], m: [[0, 1.18], [.35, .92], [.8, .88], [1, 1.05]], br: 3800, breath: .4, jit: .025, shim: .16, chaos: [[0, .05], [.5, .2], [1, .05]], form: tube(.68, 8, 1.2) })]; }); l.push([.25, .22, () => whistle({ t: 3.4, f: [[0, 640], [.3, 980], [.6, 1240], [1, 700]], a: [[0, 0], [.35, .8], [.6, 1], [1, 0]], h: [.05], air: .5, q: 14, vib: [4.6, .012] })]); return l; } },
      alarm: { n: 1, db: 0, reach: 170, echo: 1.8, make: () => [[0, 1, K.blow(.4, .85)], [.5, .7, K.blow(.32, .85)]] },
      hurt: { n: 1, db: 0, reach: 190, echo: 2.2, make: () => [[0, 1, () => vox({ t: 1.5, f: [[0, 90], [.15, 165], [.6, 140], [1, 74]], br: 3200, breath: .3, chaos: .3, form: tube(.62, 8, 1.2) })]] }
    },
    bear: {
      idle: { n: 3, db: -9, reach: 60, make: () => pick([[[0, 1, K.huff(.3, 340)], [rr(.55, .8), .7, K.huff(.26, 320)]], [[0, 1, () => vox({ t: rr(.7, 1), f: [[0, 105], [.3, 138], [1, 88]], a: [[0, 0], [.2, 1], [.6, .8], [1, 0]], jit: .02, shim: .15, br: 1100, breath: .28, form: BEAR, m: [[0, .7], [.4, .92], [1, .7]] })]]]) },
      alarm: { n: 2, db: -2, reach: 110, make: () => [[0, 1, K.huff(.26, 380, .5)], [.38, .9, K.pop(1)], [.5, .8, K.pop(.96)], [.72, .9, K.huff(.24, 370, .5)], [1.02, .85, K.pop(1.03)]] },
      charge: { n: 2, db: 1, reach: 140, make: () => [[0, 1, K.huff(.2, 380, .6)], [.24, .7, K.pop(1)], [.32, 1.1, () => vox({ t: 1.35, f: [[0, 88], [.2, 142], [.6, 118], [1, 74]], a: [[0, 0], [.12, .9], [.6, 1], [1, 0]], m: [[0, .8], [.3, 1.08], [1, .82]], jit: .05, shim: .25, sub: .4, chaos: [[0, .2], [.4, .45], [1, .2]], am: [31, .3], br: 3000, breath: .35, form: BEAR })]] },
      lunge: { n: 2, db: 1, reach: 70, make: () => [[0, .8, K.pop(.9)], [.02, 1, K.growl(.45, 104, BEAR, { br: 3200, chaos: .4 })]] },
      hurt: { n: 2, db: 0, reach: 140, make: () => [[0, 1, () => vox({ t: rr(1, 1.3), f: [[0, 150], [.18, 262], [.55, 236], [1, 128]], a: [[0, 0], [.09, 1], [.6, .85], [1, 0]], m: [[0, .78], [.25, 1.1], [1, .8]], jit: .03, sub: .35, chaos: [[0, .2], [.4, .38], [1, .15]], br: 3600, breath: .25, form: BEAR })]] }
    },
    kodiak: {
      idle: { n: 2, db: -6, reach: 80, make: () => [[0, 1, K.huff(.42, 250, .5)], [rr(.7, .95), .85, K.growl(rr(.9, 1.2), 52, BIG, { br: 1300 })]] },
      alarm: { n: 2, db: 0, reach: 140, make: () => [[0, 1, K.huff(.34, 270, .6)], [.46, .9, K.pop(.78)], [.62, .8, K.pop(.75)], [.84, 1, K.huff(.32, 260, .6)], [1.24, .9, K.pop(.8)]] },
      charge: { n: 2, db: 2, reach: 190, make: () => [[0, .8, K.huff(.24, 270, .6)], [.2, 1.1, () => vox({ t: rr(1.8, 2.1), f: [[0, 62], [.16, 108], [.45, 98], [.7, 104], [1, 52]], a: [[0, 0], [.1, .9], [.6, 1], [1, 0]], m: [[0, .82], [.25, 1.12], [.7, 1.05], [1, .8]], jit: .06, shim: .3, sub: .45, chaos: [[0, .25], [.35, .55], [.8, .4], [1, .2]], am: [27, .32], br: 3400, breath: .4, puff: .25, form: BIG })]] },
      lunge: { n: 2, db: 2, reach: 80, make: () => [[0, .8, K.pop(.72)], [.02, 1, K.growl(.6, 78, BIG, { br: 3200, chaos: .45 })]] },
      hurt: { n: 2, db: 1, reach: 180, make: () => [[0, 1, () => vox({ t: 1.4, f: [[0, 95], [.15, 176], [.5, 160], [1, 82]], m: [[0, .8], [.25, 1.12], [1, .8]], jit: .04, sub: .4, chaos: .4, br: 3600, breath: .3, form: BIG })]] }
    },
    fox: {
      /* three to five hoarse barks, and now and then the long scream */
      idle: { n: 4, db: -4, reach: 120, make: v => v === 3 ? [[0, 1, () => vox({ t: rr(.75, .95), f: [[0, 640], [.15, 960], [.6, 900], [1, 610]], a: [[0, 0], [.12, 1], [.75, .9], [1, 0]], m: [[0, .8], [.3, 1.1], [1, .82]], br: 7500, breath: .3, chaos: [[0, .2], [.3, .42], [.8, .35], [1, .15]], sub: .3, am: [58, .25], form: FOX })]] : (() => { const g = rr(.21, .27); return seq(3 + Math.floor(R() * 3), i => [i * g + rr(-.01, .01), 1 - i * .07, bark(rr(.1, .14), rr(560, 660) * (1 - i * .025), FOX, .34)]); })() },
      alarm: { n: 2, db: -3, reach: 90, make: () => [[0, 1, bark(.13, 520, FOX, .5)], [.3, .8, bark(.12, 500, FOX, .5)]] },
      hurt: { n: 2, db: -3, reach: 90, make: () => seq(3, i => [i * .19, 1 - i * .2, K.yelp(.15, 820 - i * 60, FOX)]) }
    },
    snowfox: {
      /* a quick run of six to nine high barks */
      idle: { n: 3, db: -5, reach: 130, make: () => { let t = 0; const n = 6 + Math.floor(R() * 4), g = rr(.15, .18); return seq(n, i => { const at = t; t += g * (1 - .25 * i / n); return [at, .7 + .3 * Math.sin(Math.PI * (i + 1) / (n + 1)), bark(rr(.075, .1), (780 + 160 * Math.sin(Math.PI * i / n)) * rr(.97, 1.03), tube(.105), .2, { br: 5200 })]; }); } },
      alarm: { n: 2, db: -4, reach: 90, make: () => [[0, 1, bark(.11, 760, tube(.105), .35)], [.22, .8, bark(.1, 740, tube(.105), .35)]] },
      hurt: { n: 1, db: -3, reach: 90, make: () => seq(3, i => [i * .17, 1 - i * .2, K.yelp(.13, 980 - i * 70, tube(.105))]) }
    },
    pheasant: {
      /* kok-kack, then a drum of wings */
      idle: { n: 3, db: -2, reach: 140, make: () => { const f = rr(860, 960), k = (t, q) => () => vox({ t, f: [[0, q * .84], [.2, q * 1.06], [.6, q], [1, q * .72]], a: [[0, 0], [.08, 1], [.6, .85], [1, 0]], br: 9500, breath: .22, chaos: [[0, .25], [.4, .16], [1, .3]], shim: .12, oq: .45, form: HEN, hp: 500 }); return [[0, .85, k(.13, f)], [.2, 1, k(.25, f * 1.03)], ...wings(11, 15, 13, 420, .8).map(w => [w[0] + .62, w[1] * .5, w[2]])]; } },
      flush: { n: 2, db: 0, reach: 90, make: () => { const l = wings(20, 14, 11, 520, 1); let t = .1; for (let i = 0; i < 6; i++) { const f = 900 - i * 34; l.push([t, .95 - i * .1, (() => { const q = f; return () => vox({ t: .07, f: [[0, q * .9], [.3, q * 1.05], [1, q * .8]], br: 9000, breath: .25, chaos: .3, oq: .45, form: HEN, hp: 500 }); })()], [t + .1, .8 - i * .09, (() => { const q = f * .86; return () => vox({ t: .06, f: [[0, q], [1, q * .8]], br: 8000, breath: .3, chaos: .35, oq: .45, form: HEN, hp: 500 }); })()]); t += .24 + i * .022; } return l; } }
    },
    quail: {
      /* chi-CAA-go-go */
      idle: { n: 3, db: -5, reach: 110, make: () => { const f = rr(.96, 1.04), q = (t, p, g) => () => vox({ t, f: p.map(e => [e[0], e[1] * f]), a: [[0, 0], [.12, 1], [.65, .85], [1, 0]], br: 5200, breath: .2, chaos: .08, shim: .08, oq: .5, form: [[1750, 420], [3500, 620], [5600, 900]], hp: 700 }), l = [], o = R() < .6 ? 2 : 1; let t = 0; for (let i = 0; i < o; i++) { l.push([t, .6, q(.08, [[0, 1180], [.4, 1380], [1, 1250]])], [t + .12, 1, q(.26, [[0, 1380], [.3, 1880], [.65, 1980], [1, 1520]])], [t + .43, .75, q(.13, [[0, 1500], [.4, 1610], [1, 1330]])], [t + .6, .6, q(.11, [[0, 1430], [.4, 1500], [1, 1240]])]); t += rr(1.05, 1.25); } return l; } },
      flush: { n: 2, db: -2, reach: 70, make: () => { const l = wings(24, 21, 16, 760, .5); let t = .05; for (let i = 0; i < 7; i++) { l.push([t, .7 - i * .06, () => whistle({ t: .032, f: [[0, 3600], [.4, 4100], [1, 2700]], a: [[0, 0], [.15, 1], [1, 0]], h: [.25, .1], air: .5 })]); t += .12 + i * .012; } return l; } },
      alert: { n: 2, db: -9, reach: 50, make: () => seq(4, i => [i * .16, 1 - i * .1, () => whistle({ t: .034, f: [[0, 3300], [.4, 3900], [1, 2600]], a: [[0, 0], [.15, 1], [1, 0]], h: [.25, .1], air: .5 })]) }
    },
    ptarmigan: {
      /* a dry rattle that slows down, then go-back, go-back */
      idle: { n: 3, db: -4, reach: 110, make: () => { const l = [], P = [[980, 260], [1900, 360], [3100, 520]], n = 9 + Math.floor(R() * 4); let t = 0; for (let i = 0; i < n; i++) { l.push([t, .55 + .45 * i / n, () => vox({ t: .05, f: [[0, 340], [.4, 420], [1, 300]], a: [[0, 0], [.12, 1], [1, 0]], br: 5000, breath: .35, chaos: .25, form: P, hp: 350 })]); t += .062 + .0075 * i; } t += .14; for (let i = 0; i < 2 + Math.floor(R() * 2); i++) { l.push([t, .75, () => vox({ t: .11, f: [[0, 460], [.5, 520], [1, 480]], br: 4200, breath: .18, form: P, hp: 350 })], [t + .15, .9, () => vox({ t: .17, f: [[0, 600], [.25, 690], [1, 430]], br: 5200, breath: .2, chaos: .15, form: P, hp: 350 })]); t += .46; } return l; } },
      flush: { n: 2, db: -2, reach: 80, make: () => { const l = wings(20, 17, 13, 620, .6); let t = .08; for (let i = 0; i < 9; i++) { l.push([t, .75 - i * .05, () => vox({ t: .05, f: [[0, 380], [.4, 450], [1, 320]], br: 5000, breath: .35, chaos: .3, form: [[980, 260], [1900, 360], [3100, 520]], hp: 350 })]); t += .085 + i * .006; } return l; } }
    },
    duck: {
      /* a hen's falling string of quacks, a drake's soft rasp, or feeding chatter */
      idle: { n: 4, db: -4, reach: 110, make: v => v === 2 ? [[0, 1, () => vox({ t: .42, f: [[0, 150], [.5, 165], [1, 140]], a: [[0, 0], [.3, 1], [.7, .9], [1, 0]], jit: .12, shim: .3, br: 6000, breath: .9, form: DUCK, hp: 500, am: [44, .35] })]] : v === 3 ? seq(12, i => [i * .105 + rr(-.012, .012), rr(.5, .9), quack(.055, rr(255, 290))]) : (() => { let t = 0; const n = 5 + Math.floor(R() * 3), f = rr(222, 246); return seq(n, i => { const at = t, T = [.17, .27, .23, .2, .17, .15, .13, .12][i]; t += T + .075; return [at, [.8, 1, .88, .74, .6, .48, .38, .3][i], quack(T, f * (1 - i * .022))]; }); })() },
      flush: { n: 2, db: -1, reach: 110, make: () => { let t = .05; const l = [[0, .9, () => air({ t: .5, a: [[0, 0], [.08, 1], [.4, .5], [1, 0]], band: [[700, 1500, .8, 1], [2600, 3600, .9, .7]], puff: .5 })], ...wings(14, 10, 9, 640, .5)]; for (let i = 0; i < 6; i++) { l.push([t, 1 - i * .08, quack(rr(.13, .16), 262 - i * 4)]); t += rr(.21, .25); } return l; } }
    },
    pronghorn: {
      /* a sneeze of a snort, or a buck's run of fading chugs */
      idle: { n: 2, db: -7, reach: 80, make: () => { let t = .2; const l = [[0, 1, K.blow(.15, 1.1)]]; for (let i = 0; i < 6; i++) { l.push([t, .8 * Math.pow(.8, i), () => air({ t: .085, a: [[0, 0], [.15, 1], [1, 0]], band: [[1500, 950, 2.2, 1], [3000, 2100, 2, .5]] })]); t += .15 + i * .014; } return l; } },
      alarm: { n: 3, db: -1, reach: 140, make: () => { const s = () => mix([[0, 1, air({ t: .1, a: [[0, 0], [.06, 1], [.4, .6], [1, 0]], band: [[2300, 1900, 1.6, 1], [4600, 3900, 1.4, .8]] })], [.045, .5, whistle({ t: .2, f: [[0, 2150], [.35, 1650], [1, 980]], a: [[0, 0], [.15, 1], [.5, .6], [1, 0]], h: [.3, .12], air: 1.6, q: 5 })]]); return R() < .5 ? [[0, 1, s]] : [[0, 1, s], [rr(.5, .8), .75, s]]; } },
      hurt: { n: 1, db: -2, reach: 110, make: () => [[0, 1, () => vox({ t: .65, f: [[0, 260], [.15, 390], [.6, 350], [1, 220]], m: [[0, .8], [.25, 1.1], [1, .8]], br: 5000, breath: .25, chaos: .3, sub: .3, form: DEER })]] }
    },
    ram: {
      idle: { n: 3, db: -6, reach: 90, make: () => [[0, 1, () => vox({ t: rr(.6, .85), f: [[0, 118], [.2, 152], [.7, 142], [1, 108]], a: [[0, 0], [.1, 1], [.7, .8], [1, 0]], m: [[0, .75], [.3, 1.05], [1, .8]], vib: [9.5, .035], am: [9.5, .38], jit: .02, shim: .15, br: 3000, breath: .16, form: DEER })]] },
      alarm: { n: 2, db: -2, reach: 110, make: () => [[0, 1, K.blow(.26, .82)], [.42, .7, K.blow(.2, .84)]] },
      charge: { n: 1, db: -1, reach: 110, make: () => [[0, 1, K.blow(.24, .8)], [.3, 1, K.growl(.6, 78, DEER)]] },
      lunge: { n: 1, db: 1, reach: 90, make: () => [[0, 1, () => hit({ t: .2, ring: [[310, .02, 1], [720, .016, .9], [1480, .01, .7], [2650, .006, .4]], click: [.9, .002, 7000] })]] },
      hurt: { n: 1, db: -1, reach: 110, make: () => [[0, 1, () => vox({ t: .8, f: [[0, 160], [.15, 235], [.6, 210], [1, 130]], br: 4200, breath: .25, chaos: .3, sub: .35, am: [11, .3], form: DEER })]] }
    },
    cougar: {
      /* a rising yowl; a short whistle; and the scream */
      idle: { n: 3, db: -3, reach: 170, make: v => v === 1 ? seq(2, i => [i * .5, 1, () => whistle({ t: .2, f: [[0, 1900], [.4, 2500], [1, 1750]], h: [.22, .08], air: .25 })]) : v === 2 ? [[0, 1, () => vox({ t: 1.35, f: [[0, 430], [.14, 760], [.45, 880], [.75, 790], [1, 430]], a: [[0, 0], [.1, .8], [.4, 1], [.8, .85], [1, 0]], m: [[0, .78], [.3, 1.16], [.75, 1.08], [1, .76]], br: 7500, breath: .22, sub: .25, chaos: [[0, .1], [.35, .32], [.7, .45], [1, .15]], am: [70, .34], form: CAT })]] : [[0, 1, () => vox({ t: rr(1.3, 1.7), f: [[0, 260], [.25, 390], [.55, 520], [.8, 440], [1, 270]], a: [[0, 0], [.2, .6], [.55, 1], [.85, .75], [1, 0]], m: [[0, .62], [.4, 1], [.62, 1.14], [1, .66]], br: 4600, breath: .16, jit: .015, chaos: [[0, .05], [.5, .28], [1, .1]], am: [38, .2], form: CAT })]] },
      alarm: { n: 2, db: -4, reach: 90, make: () => [[0, 1, () => air({ t: .8, a: [[0, 0], [.12, 1], [.5, .8], [1, 0]], band: [[2600, 2100, 1, 1], [5200, 4600, 1, .8], [900, 800, 1, .3]] })], [.25, .8, K.growl(.9, 58, CAT)]] },
      charge: { n: 2, db: 1, reach: 150, make: () => [[0, .5, K.growl(.35, 66, CAT)], [.22, 1.1, () => vox({ t: 1, f: [[0, 150], [.15, 330], [.5, 300], [1, 140]], a: [[0, 0], [.08, 1], [.55, .9], [1, 0]], m: [[0, .8], [.25, 1.2], [1, .8]], br: 6500, breath: .45, jit: .06, sub: .45, chaos: [[0, .4], [.4, .7], [1, .35]], am: [46, .3], form: CAT })]] },
      lunge: { n: 1, db: 1, reach: 80, make: () => [[0, 1, K.growl(.4, 150, CAT, { br: 6000, chaos: .6 })]] },
      hurt: { n: 1, db: 0, reach: 140, make: () => [[0, 1, squeal(.8, 720, CAT, { chaos: .5 })]] }
    },
    coyote: {
      /* yips that climb into a wavering howl and break up again */
      idle: { n: 4, db: -3, reach: 230, make: () => { const l = [], y = (t, f, v) => l.push([t, v, () => vox({ t: rr(.08, .13), f: [[0, f * .72], [.35, f * 1.12], [1, f * .8]], a: [[0, 0], [.12, 1], [.6, .7], [1, 0]], br: 2600, breath: .06, chaos: .08, form: YOTE })]); let t = 0; for (let i = 0; i < 2 + Math.floor(R() * 3); i++) { y(t, rr(720, 980), .7); t += rr(.15, .24); } const T = rr(.95, 1.5), f = rr(980, 1180); l.push([t, 1, () => vox({ t: T, f: [[0, f * .42], [.12, f * .85], [.25, f], [.45, f * .93], [.62, f * 1.04], [.82, f * .92], [1, f * .5]], a: [[0, 0], [.12, .9], [.6, 1], [.88, .6], [1, 0]], br: 1300, breath: .03, jit: .004, shim: .04, wob: .014, vib: [6.5, .012], form: YOTE })]); t += T + .06; for (let i = 0; i < 3 + Math.floor(R() * 4); i++) { y(t, rr(860, 1320), .6); t += rr(.12, .2); } return l; } },
      alarm: { n: 2, db: -4, reach: 100, make: () => [[0, .6, K.huff(.12, 620, .3)], [.22, 1, bark(.14, 430, YOTE, .4)]] },
      hurt: { n: 2, db: -2, reach: 110, make: () => seq(4, i => [i * .2, 1 - i * .16, K.yelp(.15, 900 - i * 50, YOTE)]) }
    },
    boar: {
      idle: { n: 4, db: -7, reach: 60, make: () => { let t = 0; return seq(3 + Math.floor(R() * 4), i => { const T = rr(.12, .26), at = t; t += T + rr(.12, .34); return [at, rr(.6, 1), grunt(T, rr(56, 78), BOAR, { breath: .55, br: 1300, jit: .09 })]; }); } },
      alarm: { n: 2, db: -1, reach: 110, make: () => [[0, 1, () => vox({ t: .2, f: [[0, 120], [.2, 215], [1, 85]], a: [[0, 0], [.06, 1], [.4, .6], [1, 0]], br: 3200, breath: .6, chaos: .4, form: BOAR })], [.32, .7, grunt(.18, 82, BOAR, { breath: .6 })]] },
      charge: { n: 2, db: 0, reach: 110, make: () => { let t = 0; return seq(7, i => { const at = t; t += rr(.13, .19); return i % 3 === 2 ? [at, .8, K.pop(1.25)] : [at, 1, grunt(rr(.13, .18), rr(84, 104), BOAR, { breath: .6, br: 2600, chaos: .25 })]; }); } },
      lunge: { n: 2, db: 0, reach: 70, make: () => [[0, .8, K.pop(1.2)], [.03, 1, grunt(.24, 110, BOAR, { breath: .6, br: 3000, chaos: .4 })]] },
      hurt: { n: 3, db: 1, reach: 150, make: () => [[0, 1, squeal(rr(.65, 1), rr(1050, 1280), [[1000, 260], [2500, 360], [4000, 520], [5800, 800]])]] }
    },
    ironhide: {
      idle: { n: 3, db: -4, reach: 80, make: () => { let t = 0; return seq(3 + Math.floor(R() * 2), i => { const T = rr(.24, .42), at = t; t += T + rr(.2, .42); return [at, rr(.75, 1), grunt(T, rr(38, 50), HUGE, { breath: .5, br: 1300, jit: .1 })]; }); } },
      alarm: { n: 1, db: 0, reach: 130, make: () => [[0, 1, () => vox({ t: .3, f: [[0, 80], [.2, 150], [1, 58]], br: 2800, breath: .6, chaos: .45, form: HUGE })], [.44, .9, K.pop(.8)], [.58, .8, K.pop(.84)]] },
      charge: { n: 2, db: 2, reach: 160, make: () => [[0, .9, K.pop(.8)], [.12, 1.1, () => vox({ t: 1.3, f: [[0, 62], [.14, 128], [.5, 112], [1, 50]], a: [[0, 0], [.07, 1], [.6, .9], [1, 0]], m: [[0, .85], [.25, 1.12], [1, .85]], br: 4200, breath: .5, jit: .07, sub: .5, chaos: [[0, .4], [.4, .65], [1, .35]], am: [30, .3], form: HUGE })], [.2, .3, squeal(.9, 640, [[800, 240], [2000, 340], [3300, 500]])], [1.45, .8, grunt(.2, 62, HUGE, { breath: .6 })]] },
      lunge: { n: 2, db: 1, reach: 80, make: () => [[0, .8, K.pop(.85)], [.03, 1, grunt(.38, 78, HUGE, { breath: .6, br: 3200, chaos: .45 })]] },
      hurt: { n: 2, db: 2, reach: 170, make: () => [[0, 1, squeal(1.1, rr(620, 740), [[760, 240], [2000, 340], [3300, 500], [4800, 700]], { breath: .3 })], [0, .5, K.growl(1, 74, HUGE)]] }
    },
    gator: {
      /* the bellow: a drum roll of air more than a note, two or three in a row */
      idle: { n: 2, db: -2, reach: 170, make: () => { let t = 0; return seq(2 + Math.floor(R() * 2), i => { const T = rr(1.25, 1.7), at = t; t += T + rr(.35, .6); return [at, .8 + i * .1, () => vox({ t: T, f: [[0, 34], [.3, 55], [.75, 50], [1, 34]], a: [[0, 0], [.25, .7], [.7, 1], [.9, .75], [1, 0]], m: [[0, .82], [.5, 1.08], [1, .85]], jit: .16, shim: .38, sub: .3, br: 3600, breath: .95, am: [19, .5], puff: .25, form: GATOR, hp: 35 })]; }); } },
      alarm: { n: 2, db: -5, reach: 70, make: () => [[0, 1, () => air({ t: rr(1.2, 1.7), a: [[0, 0], [.2, .9], [.6, 1], [1, 0]], band: [[1250, 1100, 1.4, .45], [2900, 2500, 1.3, 1], [5200, 4700, 1.4, .6]], puff: .14, rough: 12 })]] },
      charge: { n: 2, db: 0, reach: 110, make: () => [[0, .8, () => air({ t: .7, a: [[0, 0], [.1, 1], [.5, .7], [1, 0]], band: [[1400, 1200, .9, 1], [3600, 3000, .9, .9]] })], [.1, 1.2, K.growl(1.1, 46, GATOR, { br: 1700, breath: .7, am: [22, .45] })]] },
      lunge: { n: 1, db: 0, reach: 90, make: () => [[0, 1, () => hit({ t: .16, ring: [[190, .022, 1], [430, .014, .9], [980, .008, .8], [2100, .004, .5]], click: [1, .003, 6000] })]] },
      hurt: { n: 1, db: 0, reach: 130, make: () => [[0, 1, K.growl(1.1, 62, GATOR, { br: 2600, breath: .7, chaos: .4 })], [.05, .5, () => air({ t: .9, band: [[1500, 1200, .9, 1], [3800, 3000, 1, .8]] })]] }
    },
    coon: {
      /* a fast trilled chitter */
      idle: { n: 3, db: -9, reach: 55, make: () => { let t = 0; const n = 11 + Math.floor(R() * 6), f = rr(920, 1080); return seq(n, i => { const at = t; t += .054 + rr(-.004, .004); return [at, .55 + .45 * Math.sin(Math.PI * (i + .5) / n), () => vox({ t: .044, f: [[0, f * 1.18], [.4, f * 1.05], [1, f * .72]], a: [[0, 0], [.2, 1], [1, 0]], br: 4200, breath: .2, chaos: .1, form: [[900, 220], [2600, 380], [4300, 560]] })]; }); } },
      alarm: { n: 2, db: -6, reach: 60, make: () => [[0, 1, K.huff(.16, 760, .3)], [.24, .9, K.growl(.6, 96, [[900, 220], [2600, 380], [4300, 560]], { breath: .5 })]] },
      hurt: { n: 1, db: -2, reach: 100, make: () => [[0, 1, squeal(.6, 920, [[950, 240], [2700, 380], [4400, 560]], { breath: .3 })]] }
    },
    elk: {
      /* a low roar and a high whistle at once. The whistle climbs in steps, peaks late, drops off, and a few chuckles follow */
      idle: { n: 3, db: 0, reach: 260, echo: 1.5, make: v => { const T = rr(2.5, 3.2), p = rr(.94, 1.1), h = v === 2 ? .7 : 1, l = [[0, 1, () => whistle({ t: T, f: [[0, 430 * p], [.05, 560 * p], [.1, 720 * p], [.14, 740 * p], [.18, 1040 * p], [.23, 1080 * p], [.28, 1440 * p], [.42, 1540 * p], [.62, 1700 * p * h], [.8, 1960 * p * h], [.87, 1900 * p * h], [.93, 1050 * p], [1, 520 * p]], a: [[0, 0], [.06, .3], [.18, .55], [.32, .9], [.8, 1], [.9, .7], [.96, .35], [1, 0]], h: [.13, .05, .02], air: .16, vib: [5.6, .007], wob: .006 })], [0, .55, () => vox({ t: T, f: [[0, 112], [.2, 146], [.75, 152], [1, 98]], a: [[0, 0], [.08, .8], [.3, .7], [.85, .9], [1, 0]], br: 2300, breath: .25, jit: .03, shim: .2, chaos: [[0, .1], [.6, .15], [1, .3]], form: ELK })]]; let t = T + rr(.05, .2); for (let i = 0; i < 3 + Math.floor(R() * 3); i++) { l.push([t, .75 - i * .07, () => vox({ t: rr(.13, .17), f: [[0, 190], [.3, 165], [1, 104]], br: 2600, breath: .35, chaos: .2, form: ELK })], [t, .14, () => whistle({ t: .1, f: [[0, 700], [1, 480]], air: .3 })]); t += rr(.25, .31); } return l; } },
      alarm: { n: 2, db: 0, reach: 170, make: () => { const b = () => mix([[0, 1, vox({ t: .21, f: [[0, 700], [.18, 1240], [.6, 980], [1, 560]], a: [[0, 0], [.07, 1], [.5, .7], [1, 0]], br: 6500, breath: .3, chaos: .4, sub: .3, form: [[620, 180], [1500, 260], [2600, 380], [3900, 520]] })], [0, .5, vox({ t: .2, f: [[0, 130], [.3, 175], [1, 100]], br: 2500, breath: .5, form: ELK })]]); return R() < .5 ? [[0, 1, b]] : [[0, 1, b], [rr(.6, 1), .8, b]]; } },
      charge: { n: 2, db: 0, reach: 120, make: () => [[0, .8, K.blow(.22, .72)], [.26, 1, () => vox({ t: .8, f: [[0, 120], [.2, 170], [1, 96]], br: 3000, breath: .4, chaos: .3, sub: .3, form: ELK })]] },
      hurt: { n: 2, db: -1, reach: 150, make: () => [[0, 1, () => vox({ t: rr(.9, 1.2), f: [[0, 120], [.2, 178], [.6, 156], [1, 92]], a: [[0, 0], [.12, 1], [.6, .8], [1, 0]], br: 2800, breath: .35, sub: .3, chaos: .22, form: ELK })]] }
    },
    wolf: {
      /* one long howl, sometimes joined by a second on another note: wolves in a pack avoid the same pitch */
      idle: { n: 4, db: -1, reach: 260, echo: 1.6, make: v => { const f = rr(410, 500), T = rr(3, 4.2), l = [[0, 1, howl(T, f)]]; if (v % 2) l.push([rr(.8, 1.4), .6, howl(T * rr(.8, 1), f * pick([.8, 1.19, 1.26]))]); return l; } },
      alarm: { n: 2, db: -3, reach: 110, make: () => [[0, 1, bark(.19, 300, WOLF, .4)], [rr(.45, .7), .7, K.huff(.18, 480, .5)]] },
      charge: { n: 3, db: 0, reach: 120, make: () => [[0, .9, K.growl(rr(.8, 1.1), rr(56, 68), WOLF, { br: 2700, chaos: .3 })], [rr(.65, .9), 1.1, bark(.2, 330, WOLF, .6)], [1.15, .7, K.growl(.55, 72, WOLF, { br: 3000, chaos: .35 })]] },
      lunge: { n: 2, db: 0, reach: 70, make: () => [[0, 1, bark(.16, 300, WOLF, .7)], [.13, .6, K.pop(1.35)]] },
      hurt: { n: 2, db: -1, reach: 120, make: () => seq(3, i => [i * .23, 1 - i * .18, K.yelp(.18, 780 - i * 60, WOLF)]) }
    },
    rabbit: {
      alert: { n: 2, db: -9, reach: 35, make: () => [[0, 1, K.thump(96, .016)], [.16, .8, K.thump(92, .016)]] },
      hurt: { n: 2, db: -7, reach: 60, make: () => seq(2, i => [i * .36, 1 - i * .25, () => vox({ t: rr(.24, .32), f: [[0, 640], [.2, 960], [.7, 900], [1, 600]], a: [[0, 0], [.12, 1], [.7, .8], [1, 0]], br: 6000, breath: .2, chaos: .22, am: [44, .22], form: BUN })]) }
    }
  };
  { const c = Y.CALLS; c.buck.alert = c.doe.alert; c.buck.alarm = c.doe.alarm; c.buck.hurt = c.doe.hurt; c.jack = c.marsh = c.hare = c.rabbit; }

  /* ---------------- life in the background of each place ---------------- */
  const coo = (t, f, v) => [t, v, () => whistle({ t: f[2] || .4, f: [[0, f[0]], [.4, f[1]], [1, f[0] * .97]], a: [[0, 0], [.25, 1], [.7, .85], [1, 0]], h: [.06, .03], air: .12, q: 6 })];
  Y.AIR = {
    chickadee: { n: 2, make: () => { const f = rr(.96, 1.04); return [[0, 1, () => whistle({ t: .38, f: [[0, 4020 * f], [.5, 3960 * f], [1, 3900 * f]], h: [.02], air: .03, wob: .002 })], [.47, .9, () => whistle({ t: .4, f: [[0, 3420 * f], [1, 3370 * f]], a: [[0, 0], [.1, 1], [.45, .9], [.5, .55], [.56, .9], [.85, .8], [1, 0]], h: [.02], air: .03, wob: .002 })]]; } },
    dee: { n: 2, make: () => [[0, .7, () => whistle({ t: .06, f: [[0, 6900], [1, 6200]], h: [0], air: .1 })], [.08, .7, () => whistle({ t: .06, f: [[0, 6500], [1, 5300]], h: [0], air: .1 })], ...seq(3 + Math.floor(R() * 2), i => [.19 + i * .17, 1, () => vox({ t: .14, f: [[0, 430], [1, 415]], br: 9000, breath: .15, jit: .02, oq: .35, form: [[3300, 500], [4200, 600]], hp: 2200 })])] },
    crow: { n: 3, make: () => { const f = rr(500, 570); return seq(2 + Math.floor(R() * 3), i => [i * rr(.5, .56), 1 - i * .06, () => vox({ t: rr(.26, .33), f: [[0, f * .86], [.2, f * 1.05], [.7, f], [1, f * .8]], a: [[0, 0], [.1, 1], [.75, .85], [1, 0]], br: 7000, breath: .35, chaos: .28, shim: .15, form: [[1450, 260], [2350, 380], [3700, 600]], hp: 600 })]); } },
    jay: { n: 2, make: () => seq(2 + Math.floor(R() * 2), i => [i * .42, 1, () => vox({ t: .3, f: [[0, 2100], [.15, 2700], [.7, 2450], [1, 1900]], br: 11000, breath: .35, chaos: .3, form: [[2800, 700], [5200, 1200]], hp: 1200 })]) },
    drum: { n: 3, make: () => { const g = rr(.058, .066), f = rr(.9, 1.15), n = 14 + Math.floor(R() * 8); return seq(n, i => [i * g, .5 + .5 * Math.min(1, i / 3) * (1 - .6 * i / n), () => hit({ t: .05, ring: [[820 * f, .007, 1], [1540 * f, .005, .7], [2700 * f, .003, .4]], click: [.5, .0012, 8000] })]); } },
    dove: { n: 2, make: () => { const f = rr(.95, 1.05); return [coo(0, [440 * f, 470 * f, .28], .55), coo(.26, [560 * f, 690 * f, .34], .9), coo(.9, [455 * f, 480 * f, .55], 1), coo(1.62, [450 * f, 475 * f, .55], .95), coo(2.34, [448 * f, 470 * f, .58], .85)]; } },
    loon: { n: 2, make: () => { const f = rr(.94, 1.06); return [[0, 1, () => whistle({ t: rr(2, 2.5), f: [[0, 640 * f], [.2, 700 * f], [.27, 1010 * f], [.68, 1060 * f], [.76, 760 * f], [1, 700 * f]], a: [[0, 0], [.12, .75], [.35, 1], [.7, .9], [.82, .55], [1, 0]], h: [.1, .04], air: .03, wob: .003 })]]; } },
    geese: { n: 2, make: () => { let t = 0; return seq(7 + Math.floor(R() * 4), i => { const at = t; t += rr(.18, .42); const f = rr(330, 420); return [at, rr(.5, 1), () => vox({ t: rr(.16, .28), f: [[0, f], [.35, f * 1.05], [.42, f * 1.5], [1, f * 1.38]], br: 5000, breath: .14, chaos: .1, form: [[1100, 260], [2100, 340], [3300, 480]], hp: 300 })]; }); } },
    hawk: { n: 2, make: () => [[0, 1, () => vox({ t: rr(1.5, 2), f: [[0, 1500], [.06, 2250], [.2, 2150], [.7, 1750], [1, 1350]], a: [[0, 0], [.05, 1], [.4, .8], [.8, .45], [1, 0]], br: 9000, breath: .4, chaos: [[0, .35], [.4, .22], [1, .3]], shim: .12, form: [[2500, 700], [4300, 900]], hp: 1000 })]] },
    wren: { n: 2, make: () => { let t = 0; const n = 14; return seq(n, i => { const u = i / (n - 1), at = t, T = .1 + .11 * u, f = 5200 * Math.pow(.33, u); t += T + .05 + .07 * u; return [at, .75 + .25 * u, () => whistle({ t: T, f: [[0, f * 1.18], [.35, f], [1, f * .82]], h: [.04], air: .05 })]; }); } },
    rattle: { n: 1, make: () => [[0, 1, () => air({ t: 1.8, a: [[0, 0], [.15, .8], [.8, 1], [1, 0]], band: [[7200, 7200, 2, 1], [10500, 10500, 2, .7]], puff: 0 }).map((v, i) => v * (.35 + .65 * Math.pow(.5 + .5 * Math.sin(TAU * 58 * i / SR), 3)))]] },
    bullfrog: { n: 3, make: () => { const f = rr(88, 104); return seq(3 + Math.floor(R() * 3), i => [i * rr(.78, .86), 1 - i * .05, () => vox({ t: rr(.5, .64), f: [[0, f * .9], [.3, f * 1.05], [1, f * .92]], a: [[0, 0], [.2, .9], [.7, 1], [1, 0]], br: 3400, breath: .06, jit: .006, shim: .05, form: [[205, 45], [420, 110], [1380, 190], [1900, 260]], m: [[0, .9], [.4, 1.03], [1, .95]] })]); } },
    treefrog: { n: 3, make: () => { const f = rr(.93, 1.07); return seq(4 + Math.floor(R() * 5), i => [i * rr(.4, .5), rr(.75, 1), () => vox({ t: .15, f: [[0, 300 * f], [1, 292 * f]], br: 5000, breath: .05, jit: .004, oq: .4, form: [[900 * f, 90], [2850 * f, 240], [4900 * f, 600]], hp: 400 })]); } },
    peeper: { n: 2, make: () => { const f = rr(.94, 1.06); return seq(5, i => [i * rr(.75, .95), rr(.7, 1), () => whistle({ t: .13, f: [[0, 2550 * f], [1, 2980 * f]], h: [.02], air: .02, wob: .002 })]); } },
    owl: { n: 2, make: () => { const f = rr(.95, 1.05), h = (t, T, a, b, v) => [t, v, () => vox({ t: T, f: [[0, a * f], [.4, b * f], [1, a * .86 * f]], a: [[0, 0], [.18, 1], [.7, .85], [1, 0]], br: 900, breath: .06, jit: .006, form: [[520, 150], [1300, 240], [2300, 360]] })]; return [h(0, .16, 420, 470, .7), h(.27, .2, 430, 500, .9), h(.62, .14, 400, 440, .7), h(.86, .34, 430, 520, 1), h(1.65, .16, 420, 470, .7), h(1.92, .2, 430, 500, .9), h(2.27, .14, 400, 440, .7), h(2.5, .62, 440, 540, 1)]; } },
    raven: { n: 3, make: () => { const f = rr(190, 240); return seq(2 + Math.floor(R() * 2), i => [i * rr(.5, .62), 1 - i * .08, () => vox({ t: rr(.28, .4), f: [[0, f * .9], [.3, f * 1.08], [1, f * .85]], a: [[0, 0], [.12, 1], [.7, .85], [1, 0]], br: 5000, breath: .4, chaos: .3, shim: .25, sub: .2, form: [[1050, 190], [1650, 260], [2700, 420]], hp: 350 })]); } },
    splash: { n: 2, make: () => [[0, 1, () => hit({ t: .16, ring: [[430, .03, 1]], drop: -.55 })], [.05, .6, () => air({ t: .3, band: [[900, 1900, .9, 1], [3000, 4200, .9, .5]] })]] }
  };

  /* ---------------- guns ----------------
     Every number follows from the load: how much powder, how heavy and fast the bullet, how wide the barrel */
  /* calls.js builds the animals of the far tours from the same parts */
  Y.parts = { K, seq, rr, pick, wings, bark, howl, grunt, squeal, rnd: () => R(), FORM: { DEER, ELK, WOLF, YOTE, FOX, BEAR, BIG, BOAR, HUGE, CAT, GATOR, DUCK, HEN, BUN } };
  Y.blast = W => {
    const L = W.load, gram = L[1], fast = L[2], bore = L[3], big = Math.cbrt(gram / 2.9), shot = W.kind === 'shotgun', tau = .0003 * Math.pow(big, 1.15) * (shot ? 1.6 : fast < 360 ? .8 : 1) * Math.pow(bore / 7.8, .4), n = Math.round(SR * (.34 + .72 * big)), hi = new Float32Array(n), lo = new Float32Array(n), out = new Float32Array(n);
    const deep = Math.pow(7.8 / bore, .45) / Math.pow(big, .55) * (shot ? .82 : 1), body = fast < 360 && !shot ? .45 : Math.min(1.2, .55 + .47 * big), room = .8 + .3 * big;
    /* the crack. The pressure wave: an instant rise, a fall through zero, and a weaker one as the hot gas flashes, then both again off the ground */
    const wave = (at, v, k, lpf) => { const s = Math.round(at * SR), T = tau * k * SR, b = lpf ? 1 - Math.exp(-TAU * lpf / SR) : 1; let y = 0; for (let i = 0; i < T * 9 && s + i < n; i++) { const u = i / T, p = v * (1 - u) * Math.exp(-u * .95); y += (p - y) * b; hi[s + i] += y; } };
    wave(0, 3.9, 1); wave(.0011 + .0009 * big, -1.3, 1.7); wave(.0024 + .0014 * big, 1.8, 2, 7000); wave(.0066, 1.8, 1.4, 3800); wave(.0094, .9, 2.1, 2200);
    /* gas roaring out of the barrel: bright at first, then the deep part rolls on by itself */
    const jet = (o, v, d, f, q, at, rise) => { const g = Math.tan(Math.PI * Math.min(f, SR * .42) / SR), k = 1 / q, a = 1 / (1 + g * (g + k)), dc = Math.exp(-1 / (d * SR)), s = Math.round((at || 0) * SR), ri = 1 - Math.exp(-1 / ((rise || .00035) * SR)); let s1 = 0, s2 = 0, e = v * Math.sqrt(1 / g), up = 0; for (let i = 0; i < n - s; i++) { up += (1 - up) * ri; const w = R() * 2 - 1, x = w - s2, v1 = a * (s1 + g * x), v2 = s2 + g * v1; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; o[s + i] += v2 * e * up; e *= dc; if (e < 1e-5) break; } };
    jet(hi, 2.6, .0055 * big + .0012, 12500, .7); jet(hi, 1.5 * Math.max(.7, body), .014 * big, 4200 * Math.sqrt(deep), .75);
    /* it swells a few thousandths after the crack, so that you hear both: a crack, and the boom behind it */
    jet(lo, 1.25 * body, .03 * room * big, 1700 * deep, .8, .0015, .0025); jet(lo, 1.35 * body, .05 * room * big, 680 * deep, .85, .002, .003); jet(lo, 1.4 * body, .075 * room * big, 300 * deep, .9, .003, .004); jet(lo, .9 * body, .125 * room * big, 135 * deep, .8, .005, .009);
    /* a fast bullet drags its own crack along, thrown back by whatever it passes */
    if (fast > 380) { const k = Math.min(1.25, (fast - 343) / 420); for (let i = 0; i < 12; i++) { const at = .008 + .075 * Math.pow(R(), 1.5), T = .0002 * SR * Math.pow(bore / 7.8, .75), s = Math.round(at * SR), v = k * 1.25 * (R() < .5 ? -1 : 1) * Math.exp(-at / .036); for (let j = 0; j < T * 2 && s + j < n; j++) hi[s + j] += v * (1 - j / T); } }
    /* the same blast once more off the ground, the nearest trunks and your own hat, duller each time: that is what gives it size */
    { const dry = new Float32Array(n), q = 1 - Math.exp(-TAU * 2600 * deep / SR); for (let i = 0; i < n; i++) dry[i] = lo[i] + hi[i] * .5; for (const [at, v] of [[.0138, .42], [.0221, -.34], [.0345, .3], [.0518, -.22], [.0762, .16]]) { const s = Math.round(at * (.9 + .25 * big) * SR); let y = 0, z = 0; for (let i = 0; i < n - s; i++) { y += (dry[i] - y) * q; z += (y - z) * q; lo[s + i] += z * v; } } }
    /* the push in the chest: a deep note that falls as the gas spreads, pressed hard enough that small speakers carry it too */
    const f0 = 50 * Math.pow(deep, .5) * rr(.94, 1.06), d = (.032 + .066 * big) * rr(.92, 1.08) * (shot ? 1.1 : 1) * (body < .5 ? .4 : 1), push = .62 * Math.min(1, .3 + .7 * big * big) * (body < .5 ? .5 : 1); let p = 0, hx = 0, hy = 0, wob = 0; const hp = Math.exp(-TAU * 30 / SR), wk = 1 - Math.exp(-TAU * 45 / SR);
    /* ears and microphones both flatten a sound this strong, and that is half of what makes it sound big */
    for (let i = 0; i < n; i++) {
      const t = i / SR, e = Math.exp(-t / d); wob += (R() * 2 - 1 - wob) * wk; p += TAU * f0 * (1 + 2.3 * Math.exp(-t / .016) + .5 * Math.exp(-t / .07) + wob * 5) / SR;   /* air is never as even as a drum */
     
      const v = .74 * Math.tanh(hi[i] * 1.25) + .6 * Math.tanh(lo[i] * 1.5) + Math.tanh(Math.sin(p) * (.6 + 2.4 * e)) * push * e * Math.min(1, t / .0015), f = i > n * .75 ? .5 + .5 * Math.cos(Math.PI * (i / n - .75) / .25) : 1;
      hy = hp * (hy + v - hx); hx = v; out[i] = .98 * Math.tanh(hy * f * 1.12);
    }
    return out;
  };
  /* ---------------- parts of a gun ----------------
     Metal on metal has three sides: the snap of the contact, the short ring of the small parts, and the dull knock of the whole
     gun around them. Real parts never meet just once either: each contact rattles for a few thousandths of a second. */
  const peak = (x, v) => { let p = 1e-9; for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i])); for (let i = 0; i < x.length; i++) x[i] *= v / p; return x; };
  /* v loudness. w weight: .5 a small catch, 1 a bolt handle, 3 a closing breech. b brightness, r ring, k knock, n bounces */
  const clack = (v, o) => () => {
    o = o || {}; const w = o.w || 1, br = o.b === undefined ? 1 : o.b, f = 1650 * Math.pow(w, -.4), l = [], part = [1, 1.47, 2.09, 2.76, 3.42, 4.71, 6.27].map(q => [q * rr(.95, 1.05), rr(.55, 1.1), rr(.75, 1.3)]), h = Math.pow(w, -.28), kn = (o.k === undefined ? 1 : o.k) * .85 * Math.pow(w, .5);
    const once = (at, s) => l.push([at, s, hit({ t: .09, ring: part.map(([q, a, d]) => [Math.min(f * q, SR * .44), .011 * (o.r || 1) * d * Math.pow(q, -.6), a * Math.pow(q, br - 1.75)]), click: [1.3 * br, .0009 + .0005 * w, 4500 + 6500 * br] })]);
    let at = 0; once(0, 1); for (let i = 0; i < (o.n === undefined ? 2 : o.n); i++) { at += rr(.0045, .012) * (1 + .25 * i); once(at, rr(.2, .45) / (1 + i * .8)); }
    l.push([0, kn, hit({ t: .15, ring: [[176 * h, .021, 1], [291 * h, .016, .85], [468 * h, .011, .65], [742 * h, .007, .45]], drop: .3, click: [.5, .0022, 1400] })]);
    return peak(mix(l), v);
  };
  /* sliding in a track: hundreds of tiny catches a second, each one ringing the part a little. It speeds up until it meets its stop. t seconds, f pitch */
  const scrape = (v, t, f, o) => () => {
    o = o || {}; const n = Math.round(t * SR), m = n + Math.round(.012 * SR), out = new Float32Array(m), dens = (o.dens || 900) / SR, P = [[f, .0013, 1], [f * 1.87, .0009, .9], [f * 3.2, .0006, .7], [f * .42, .003, o.low || .5]].map(([q, d, a]) => { const e = Math.exp(-1 / (d * SR)); return [2 * e * Math.cos(TAU * Math.min(q, SR * .45) / SR), -e * e, a, 0, 0]; }); let to = 1, grit = 1;
    for (let i = 0; i < m; i++) { const u = i / n, sp = u < 1 ? Math.pow(Math.sin(Math.PI * (u * .9 + .05)), .7) * (.35 + .65 * u) : 0; if (i % 96 === 0) to = rr(.3, 1.4); grit += (to - grit) * .01; const x = ((R() < dens * (.3 + sp) ? (R() * 2 - 1) * 2.4 : 0) + (R() * 2 - 1) * .1) * sp * grit; let y = 0; for (const p of P) { const z = x + p[0] * p[3] + p[1] * p[4]; p[4] = p[3]; p[3] = z; y += z * p[2]; } out[i] = y; }
    return peak(out, v);
  };
  /* wood, plastic or the heel of a hand */
  const thud = (v, f, top) => () => peak(hit({ t: .2, ring: [[f, .028, 1], [f * 1.63, .019, .65], [f * 2.4, .012, .4], [f * 3.9, .006, .2]], drop: .5, click: [.9, .003, top || 1800] }), v);
  const cloth = (v, t) => () => peak(air({ t, a: [[0, 0], [.3, 1], [.55, .45], [.75, .8], [1, 0]], band: [[650, 1300, .8, 1], [2400, 3300, .8, .45]], puff: .6, rough: 45 }), v);
  const tink = v => () => hit({ t: .3, ring: [[4180, .05, .6], [6920, .038, .5], [9150, .02, .35], [2730, .025, .25]], click: [.3, .0008, 12000] }).map(x => x * v);
  Y.clack = clack;
  const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat(), L = -.16, RT = .2;   /* which hand does it */
  /* working the action, as [share of the cycle, sound, side]; the same shares move the parts on screen. k: a light gun rings higher */
  Y.ACTION = {
    bolt: k => [[.02, clack(.62, { w: .95 / k, b: 1.15 }), RT], [.1, scrape(.42, .1, 1550 * k), RT], [.4, clack(.85, { w: 1.5 / k }), RT], [.47, tink(.22), .35], [.58, scrape(.42, .09, 1400 * k), RT], [.86, clack(1, { w: 2 / k, r: 1.2, k: 1.3 }), .12], [.96, clack(.85, { w: 1.1 / k, b: 1.25 }), RT]],
    lever: k => [[.02, clack(.75, { w: 1.2 / k }), RT], [.08, scrape(.42, .075, 1150 * k), .1], [.42, clack(.95, { w: 2 / k, b: .85, n: 3, k: 1.4 }), .1], [.46, tink(.2), .35], [.56, scrape(.4, .07, 1050 * k), .1], [.9, clack(1.05, { w: 2.3 / k, k: 1.5, r: 1.15 }), .1], [.93, thud(.45, 230), RT]],
    pump: k => [[.04, scrape(.6, .09, 780 * k, { low: 1.2 }), L], [.34, clack(1, { w: 2.5 / k, b: .75, n: 3, k: 1.6 }), 0], [.35, thud(.55, 170), L], [.45, thud(.16, 520, 5000), .35], [.52, scrape(.6, .09, 860 * k, { low: 1.2 }), L], [.86, clack(1.1, { w: 2.7 / k, b: .85, r: 1.2, n: 3, k: 1.7 }), 0], [.87, thud(.6, 200), L]]
  };
  /* loading, as [share of the time, sound, side] */
  const shut = (t, d) => [[t, scrape(.45, .09, 1400), RT], [t + d, clack(1.05, { w: 2.1, b: 1.05, r: 1.3, k: 1.3 }), .12], [t + d * 2, clack(.9, { w: 1.2, b: 1.25, r: 1.1 }), RT]], open = t => [[t, clack(.68, { w: .95, b: 1.15 }), RT], [t + .03, scrape(.45, .1, 1550), RT], [t + .085, clack(.85, { w: 1.6, b: .9 }), RT]];
  Y.LOAD = {
    /* the empty box comes out and goes in a pocket, a full one clicks home with a slap, then the bolt */
    mag: () => [[.03, clack(.5, { w: .6, b: 1.2, n: 1, k: .5 }), L], [.065, scrape(.34, .11, 1150, { low: .9 }), L], [.125, clack(.64, { w: 1.5, b: .6, n: 3, k: 1.5 }), L], [.2, cloth(.16, .3), L], [.31, thud(.26, 210, 900), L], [.39, clack(.26, { w: .7, b: .8 }), L], [.49, clack(.5, { w: .9, b: .8 }), L], [.51, scrape(.4, .09, 950, { low: .9 }), L], [.56, clack(1, { w: 2.4, r: 1.4, n: 3, k: 1.5 }), -.08], [.565, thud(.72, 150), -.08], ...open(.69), ...shut(.845, .05)],
    /* bolt back, rounds pressed in one by one, bolt shut */
    top: () => [...open(.03), ...each(3, i => [[.25 + i * .15, tink(.16), .05], [.265 + i * .15, scrape(.26, .05, 2100), .05], [.285 + i * .15, clack(.62, { w: .75, b: 1.1, n: 1, k: .9 }), .05]]), ...shut(.8, .055)],
    gate: n => [...each(n, i => { const t = .05 + i * .67 / n; return [[t, tink(.13), .12], [t + .012, scrape(.3, .05, 1700), .12], [t + .034, clack(.62, { w: .75 + (i % 3) * .06, b: 1.05, n: 1, k: 1 }), .12]]; }), [.78, clack(.75, { w: 1.3, b: .9 }), RT], [.8, scrape(.42, .075, 1100), .1], [.85, clack(.95, { w: 2, b: .85, n: 3, k: 1.4 }), .1], [.885, scrape(.4, .07, 1050), .1], [.93, clack(1.05, { w: 2.3, k: 1.5, r: 1.15 }), .1], [.938, thud(.45, 230), RT]],
    shells: n => [...each(n, i => { const t = .04 + i * .7 / n; return [[t, thud(.45, 300 + (i % 2) * 25), L], [t + .012, scrape(.34, .065, 620, { low: 1.2 }), L], [t + .045, clack(.66, { w: .95, b: .7, n: 1, k: 1.3 }), L]]; }), [.8, clack(.45, { w: 1 }), L], [.815, scrape(.6, .09, 780, { low: 1.2 }), L], [.855, clack(1, { w: 2.5, b: .75, n: 3, k: 1.6 }), 0], [.86, thud(.6, 170), L], [.885, scrape(.6, .085, 860, { low: 1.2 }), L], [.93, clack(1.1, { w: 2.7, b: .85, r: 1.2, n: 3, k: 1.7 }), 0], [.935, thud(.65, 200), L]],
    /* the barrels drop open, the cases jump out, new ones thump in, and it all shuts like a safe */
    hinge: n => [[.04, clack(.7, { w: 1.1, b: 1.1 }), .1], [.07, scrape(.34, .1, 520, { low: 1.4, dens: 500 }), 0], [.125, clack(.95, { w: 2.9, b: .6, k: 1.8 }), 0], [.13, thud(.6, 140), 0], ...each(n, i => [[.17 + i * .045, tink(.34), .3]]), [.24, cloth(.14, .28), RT], ...each(n, i => [[.43 + i * .14, thud(.42, 350 + i * 30, 2600), .1], [.445 + i * .14, scrape(.24, .05, 1500), .1], [.47 + i * .14, clack(.52, { w: .8, b: .9, n: 1 }), .1]]), [.82, scrape(.3, .09, 480, { low: 1.4, dens: 500 }), 0], [.87, clack(1.15, { w: 3.3, b: .8, r: 1.3, n: 3, k: 1.9 }), 0], [.875, thud(.8, 125), 0], [.94, clack(.6, { w: .8, b: 1.3, n: 1 }), .1]],
    /* a crossbow: the string creaks back over a ratchet until the catch takes it, then the bolt goes on the rail. The shares follow the string on screen */
    cross: () => [[.04, thud(.4, 240), 0], [.1, cloth(.14, .22), 0], [.18, scrape(.34, 1, 210, { low: 1.5, dens: 130 }), 0], ...each(10, i => [[.18 + i * .052 + rr(-.004, .004), clack(.34 + i * .02, { w: .55 + i * .03, b: 1.1, n: 1, k: .8 }), .08]]), [.715, clack(1, { w: 2, r: 1.2, k: 1.5 }), 0], [.72, thud(.5, 190), 0], [.82, thud(.26, 430, 3500), .1], [.845, scrape(.16, .09, 1900), .1], [.895, clack(.36, { w: .5, b: 1.2, n: 0, k: .6 }), .1]]
  };

  /* ---------------- what the land sends back: a stereo echo for each place ----------------
     db: how loud the general roar is a tenth of a second after a rifle shot, against the shot. last: seconds the deep,
     middle, high and top parts take to die. wall: something big to bounce off, as [seconds, dB, how dull, how long, side] */
  const LAND = Y.LAND = {
    camp: { sec: 2.8, db: -25, last: [1.7, 1.4, .7, .25], wall: [[.5, -29, 1700, .09, -.5], [.95, -27, 1000, .2, .4]] },
    forest: { sec: 2.8, db: -21, last: [2, 1.7, .95, .35], wall: [[.21, -25, 2500, .08, .5], [.46, -29, 1500, .15, -.6], [.9, -34, 950, .28, .3]] },
    canyon: { sec: 4.2, db: -29, last: [2.6, 2.2, 1.1, .4], wall: [[.3, -14, 4400, .03, -.7], [.52, -16, 3400, .04, .75], [.83, -20, 2500, .06, -.35], [1.22, -24, 1800, .085, .5], [1.78, -30, 1250, .13, -.6], [2.45, -36, 900, .2, .3]] },
    swamp: { sec: 2, db: -21, last: [1.3, 1.1, .5, .2], wall: [[.16, -27, 2000, .07, -.4], [.38, -34, 1100, .15, .5]] },
    peak: { sec: 4.6, db: -30, last: [3.2, 1.6, .5, .2], wall: [[.7, -30, 1300, .16, .6], [1.25, -29, 900, .28, -.5], [2.05, -34, 620, .42, .2], [3, -40, 450, .5, -.3]] }
  };
  Y.echo = place => {
    const L = LAND[place] || LAND.forest, n = Math.round(L.sec * SR), out = [new Float32Array(n), new Float32Array(n)]; R = M.rng(M.hash('echo' + place));
    const cut = [240, 1000, 4000].map(f => 1 - Math.exp(-TAU * f / SR)), roll = drift(Math.ceil(n / C) + 2, L.sec, 5), unit = .0145 * Math.sqrt(48000 / SR), g = unit * Math.pow(10, L.db / 20), part = [1, 1, .75, .4], size = [Math.sqrt(3 * (2 - cut[0]) / cut[0]), Math.sqrt(3 * (2 - cut[1]) / cut[1]), Math.sqrt(3 * (2 - cut[2]) / cut[2]), 1.9];
    for (let c = 0; c < 2; c++) {
      const o = out[c], y = [0, 0, 0], side = c ? 1 : -1, fade = L.last.concat(L.last.map(d => d * 2.3)).map(d => Math.exp(-6.91 / (d * SR))), e = L.last.map((d, k) => part[k] * .84 * Math.exp(6.91 * .1 / d)).concat(L.last.map((d, k) => part[k] * .16));
      for (let i = 0; i < n; i++) { const t = i / SR, w = R() * 2 - 1; for (let k = 0; k < 3; k++) y[k] += (w - y[k]) * cut[k]; const s = y[0] * (e[0] + e[4]) * size[0] + (y[1] - y[0]) * (e[1] + e[5]) * size[1] + (y[2] - y[1]) * (e[2] + e[6]) * size[2] + (w - y[2]) * (e[3] + e[7]) * size[3]; for (let k = 0; k < 8; k++) e[k] *= fade[k]; o[i] = s * g * .6 * Math.min(1, t / .014) * Math.max(.25, 1 + .4 * roll[i / C | 0]) * (t > L.sec - .3 ? (L.sec - t) / .3 : 1); }
      for (const [at, db, f, len, to] of L.wall) {
        const s = Math.round((at + side * to * .005) * SR), m = Math.min(n - s, Math.round(len * 3.2 * SR)), q = 1 - Math.exp(-TAU * f / SR), x = new Float32Array(m); let a = 0, d = 0, p = 0; for (let i = 0; i < m; i++) { a += ((R() * 2 - 1) - a) * q; d += (a - d) * q; x[i] = d; p += d * d; }
        const v = unit * Math.pow(10, db / 20) * (1 + side * to * .6) / Math.sqrt(p / m); for (let i = 0; i < m; i++) { const u = i / SR / len; o[s + i] += x[i] * v * M.smooth(0, .3, u) * Math.exp(-u * 1.7) * 1.25; }
      }
    }
    return out;
  };

  /* ---------------- making them. The same name always gives the same sound ---------------- */
  Y.make = (set, id, name, v, rate) => { const c = set === 'air' ? Y.AIR[id] : Y.CALLS[id] && Y.CALLS[id][name]; if (!c) return null; const seed = M.hash(set + id + name + v); SR = rate || Y.rate; R = M.rng(seed); const got = c.make(v).map((p, i) => { R = M.rng(seed + 77 * (i + 1)); return [p[0], p[1], p[2]()]; }), x = mix(got); return level(c.pitch ? slide(x, c.pitch) : x, c.db); };
  /* the same call from a smaller or a larger animal */
  const slide = (x, k) => { const n = Math.floor((x.length - 1) / k), o = new Float32Array(n); for (let i = 0; i < n; i++) { const u = i * k, j = u | 0; o[i] = x[j] + (x[j + 1] - x[j]) * (u - j); } return o; };
  Y.shot = (W, v, rate) => { SR = rate || 44100; R = M.rng(M.hash('shot' + W.id + (v || 0))); return Y.blast(W); };
  Y.piece = (f, seed, rate) => { SR = rate || 44100; R = M.rng(seed); return f(); };
  Y.land = (place, rate) => { SR = rate || 44100; return Y.echo(place); };
})(typeof window !== 'undefined' ? window : globalThis);
