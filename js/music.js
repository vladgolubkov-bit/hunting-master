/* Hunting Master: the music. Nine pieces, one for the camp and one for each hunting ground, all grown from the same short
   call: up a fourth, a step, and another. The notes are written out below; the instruments are worked out here from how a
   string, a reed or a bar of bronze swings. audio.js plays what compose() hands it. The makers of sound are generators:
   they stop for a moment every few thousand steps, so that a game can go on drawing while an orchestra is being built. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, TAU = Math.PI * 2, R = 32000;
  const U = HM.music = { rate: R };

  /* ================= how things sound ================= */
  const REST = 8191;      /* how many steps between two such stops, less one */
  const len = s => Math.max(1, s * R | 0), hz = m => 440 * Math.pow(2, (m - 69) / 12), clamp = M.clamp;
  /* bring a note to an even loudness: the strongest quarter of a second counts. all: its left and right */
  function level(all, v) { const w = Math.min(all[0].length, R / 4 | 0); let top = 0; for (const y of all) { let e = 0; for (let i = 0; i < y.length; i++) { e += y[i] * y[i]; if (i >= w) e -= y[i - w] * y[i - w]; if (e > top) top = e; } } const k = v / Math.sqrt(top / w || 1); for (const y of all) for (let i = 0; i < y.length; i++) y[i] *= k; }
  function tail(y, s) { const n = Math.min(y.length, len(s)); for (let i = 0; i < n; i++) y[y.length - 1 - i] *= i / n; return y; }
  const low = (y, f, q) => { let a = 0; const k = 1 - Math.exp(-TAU * f / R); for (let n = 0; n < (q || 1); n++) { a = 0; for (let i = 0; i < y.length; i++) y[i] = a += (y[i] - a) * k; } return y; };
  /* a hollow body answers at a few pitches of its own */
  function body(y, list, mix) { const o = new Float32Array(y.length); for (const [f, q, g] of list) { const w = TAU * f / R, r = Math.exp(-w / (2 * q)), a = 2 * r * Math.cos(w), b = r * r, k = (1 - b) * g; let p = 0, s = 0; for (let i = 0; i < y.length; i++) { const v = k * y[i] + a * p - b * s; s = p; p = v; o[i] += v; } } for (let i = 0; i < y.length; i++) y[i] = y[i] * (1 - mix) + o[i] * mix; return y; }
  /* things that are struck ring in many pitches at once, each dying away on its own. list: [times the pitch, how strong, seconds until it is gone] */
  function* ring(f, sec, list, o) {
    o = o || {}; const y = new Float32Array(len(sec)), r = M.rng(o.seed || 7), at = o.soft ? len(o.soft) : 0;
    for (const [m, g, d] of list) { const w = TAU * f * m / R; if (w > 2.8) continue; const k = Math.exp(-6.9 / (d * R)), a = 2 * k * Math.cos(w), b = k * k, ph = r() * (o.phase || 0); let p = g * Math.sin(ph - w) / k, s = g * Math.sin(ph - 2 * w) / b; for (let i = 0; i < y.length; i++) { const v = a * p - b * s; s = p; p = v; y[i] += v; } yield; }
    if (at) for (let i = 0; i < at; i++) y[i] *= .5 - .5 * Math.cos(Math.PI * i / at);
    if (o.knock) { let a = 0; const c = 1 - Math.exp(-TAU * (o.knock[1] || 2000) / R), n = len(.06); for (let i = 0; i < n && i < y.length; i++) { a += (r() * 2 - 1 - a) * c; y[i] += a * o.knock[0] * Math.exp(-i / (R * (o.knock[2] || .006))); } }
    return tail(y, .03);
  }
  /* a plucked string. Its shape at the moment it is let go runs back and forth and loses a little of its edge each time.
     o.edge: how sharp it is plucked (1 steel, 2 soft thumb), o.at: where along the string, o.ring: seconds, o.dull: how fast the edge goes, o.nail: the sound of the finger itself */
  function* pluck(f, sec, o) {
    const y = new Float32Array(len(sec)), r = M.rng(o.seed || (f * 7 | 0));
    for (const [det, amp, dk] of [[1, .6, 1], [1 + (o.beat || .0011), .4, .8]]) {
      const P = R / (f * det), s = clamp((o.dull || .3) * (.7 + .3 * f / 220), .02, .5), N = Math.floor(P - s - .2), d = P - s - N, C = (1 - d) / (1 + d), L = new Float32Array(N), g = Math.pow(10, -3 * P / (R * (o.ring || 3) * dk * Math.pow(220 / f, .35))), H = Math.min(40, Math.floor(R * .42 / f));
      for (let h = 1; h <= H; h++) { const a = Math.sin(h * Math.PI * (o.at || .17)) / Math.pow(h, o.edge || 1.5), ph = r() * .6; for (let i = 0; i < N; i++) L[i] += a * Math.cos(TAU * h * i / N + ph); }
      let e = 0; for (let i = 0; i < N; i++) { e += ((r() * 2 - 1) - e) * .35; L[i] += e * (o.nail || .12); }
      let k = 0, x1 = 0, a1 = 0, b1 = 0; for (let i = 0; i < y.length; i++) { const v = L[k], q = g * ((1 - s) * v + s * x1); x1 = v; const u = C * q + a1 - C * b1; a1 = q; b1 = u; L[k] = u; if (++k === N) k = 0; y[i] += v * amp; }
      yield;
    }
    for (let i = 0, n = len(.004); i < n; i++) y[i] *= i / n;
    if (o.box) body(y, o.box, o.boxy || .4); return tail(y, .08);
  }
  /* one swing of a wave made of overtones. g(h, hz): how strong overtone number h is */
  const WT = 2048; function wave(f, g, top) { const t = new Float32Array(WT + 1), H = Math.min(60, Math.floor((top || 9000) / f)); let e = 0; for (let h = 1; h <= H; h++) { const a = g(h, h * f); e += a * a; const p = h * h * .7; for (let i = 0; i < WT; i++) t[i] += a * Math.sin(TAU * h * i / WT + p); } const k = 1 / Math.sqrt(e / 2 || 1); for (let i = 0; i < WT; i++) t[i] *= k; t[WT] = t[0]; return t; }
  const bump = (x, c, w) => Math.exp(-Math.pow(Math.log(x / c) / w, 2));
  /* something that is blown or bowed. o.in: seconds until it speaks fully, o.vib: [times a second, how wide in cents, when it starts], o.air: breath or hair of the bow, o.scoop: cents it starts below the note */
  function* blow(f, sec, t, o) {
    const y = new Float32Array(len(sec)), r = M.rng(f * 3 | 0), t2 = o.soft || t, at = o.in || .08; let ph = r(), a = 0, b = 0, c = 0, d = 0, sway = 0, sw = 0; const wf = TAU * clamp(f * (o.airAt || 2), 200, 7000) / R, rr = Math.exp(-wf / (2 * (o.airQ || 3))), aa = 2 * rr * Math.cos(wf), bb = rr * rr;
    for (let i = 0; i < y.length; i++) {
      const s = i / R; if (i % 64 === 0) { sw = r() * 2 - 1; if (!(i & REST)) yield; } sway += (sw - sway) * .0006;
      const on = 1 - Math.exp(-s / at * 3), vb = M.smooth(o.vib[2], o.vib[2] + .6, s), vi = Math.sin(TAU * o.vib[0] * s + sway * 3), cents = vb * vi * o.vib[1] - (o.scoop || 0) * Math.exp(-s / .07) + sway * 9; ph += f * (1 + cents * .000578) / R; ph -= Math.floor(ph);
      const k = ph * WT, j = k | 0, u = k - j, w1 = t[j] + (t[j + 1] - t[j]) * u, w2 = t2[j] + (t2[j + 1] - t2[j]) * u, loud = on * (1 + .16 * vb * vi + .5 * sway);
      const n = r() * 2 - 1, v = n * (1 - bb) + aa * a - bb * b; b = a; a = v; c += (n - c) * .2;
      y[i] = (w2 + (w1 - w2) * clamp(loud, 0, 1)) * loud * .5 + v * (o.air || 0) * (on + 1.6 * Math.exp(-s / .035)) + (d = c) * (o.hiss || 0) * on;
    }
    return tail(y, .05);
  }
  /* many of them together, each a little off and swaying in its own time. Comes back as left and right */
  function* choir(f, sec, t, o) {
    const n = len(sec), L = new Float32Array(n), Q = new Float32Array(n), r = M.rng(f * 5 | 0), V = o.n || 7;
    for (let v = 0; v < V; v++) { let ph = r(); const det = (r() * 2 - 1) * (o.wide || 9), vr = 4.6 + r() * 1.4, vp = r() * 7, pan = V > 1 ? v / (V - 1) : .5, a = Math.cos(pan * 1.57), b = Math.sin(pan * 1.57), late = r() * .25; for (let i = 0; i < n; i++) { const s = i / R; if (!(i & REST * 4 + 3)) yield; ph += f * (1 + (det + Math.sin(TAU * vr * s + vp) * (o.vib || 5)) * .000578) / R; if (ph >= 1) ph -= 1; const k = ph * WT, j = k | 0, w = (t[j] + (t[j + 1] - t[j]) * (k - j)) * (s < late + .5 ? clamp((s - late) * 2, 0, 1) : 1); L[i] += w * a; Q[i] += w * b; } }
    return [tail(L, .3), tail(Q, .3)];
  }

  const NYLON = [[104, 9, 1.5], [205, 12, 1.1], [392, 9, .5], [610, 8, .3]], STEEL = [[98, 8, 1.1], [188, 12, .9], [420, 8, .5], [1150, 5, .25]], DOBRO = [[150, 6, .8], [560, 7, 1.1], [1180, 6, .9], [2300, 5, .5]];
  const fl = (a, b, c) => (h, f) => [0, 1, a, b, c, c * .4, c * .2, c * .12][h] || .01 * Math.pow(.6, h);
  /* ================= the instruments =================
     play(pitch, seconds): one sound, or left and right. then: what is done to it afterwards. keep: how long a note is made at most, v: how loud beside the others, fade: seconds it takes to stop, far: how much hall, step: how many
     half tones may share one sound */
  const I = U.I = {
    nylon: { v: .5, keep: 3.6, fade: .5, far: .3, play: (f, s) => pluck(f, s, { edge: 1.75, at: .21, ring: 4.8, dull: .3, nail: .1, box: NYLON, boxy: .45 }) },
    steel: { v: .46, keep: 4, fade: .6, far: .3, play: (f, s) => pluck(f, s, { edge: 1.35, at: .15, ring: 7, dull: .2, nail: .2, box: STEEL, boxy: .35 }) },
    twang: { v: .5, keep: 4.4, fade: .4, far: .5, play: (f, s) => pluck(f, s, { edge: 1.1, at: .1, ring: 8, dull: .12, nail: .08, beat: .0006, box: [[240, 3, .6], [1800, 2, .5]], boxy: .3 }), then: y => { for (let i = 0; i < y.length; i++) y[i] *= 1 - .3 * (.5 + .5 * Math.sin(TAU * 5.4 * i / R)) * clamp(i / R * 3, 0, 1); return y; } },
    dobro: { v: .48, keep: 3.4, fade: .35, far: .34, play: (f, s) => pluck(f, s, { edge: 1.15, at: .13, ring: 4.6, dull: .17, nail: .24, box: DOBRO, boxy: .55 }) },
    koto: { v: .5, keep: 3, fade: .5, far: .45, play: (f, s) => pluck(f, s, { edge: 1.2, at: .08, ring: 3.8, dull: .26, nail: .3, box: [[320, 5, .7], [900, 4, .5]], boxy: .35 }) },
    bass: { v: .62, keep: 2.6, fade: .25, far: .08, play: (f, s) => pluck(f, s, { edge: 1.9, at: .24, ring: 3, dull: .36, nail: .12, box: [[88, 5, 1.2], [170, 6, .8]], boxy: .4 }), then: y => low(y, 1500) },
    felt: { v: .5, keep: 4.6, fade: .7, far: .5, play: (f, s) => { const l = [], B = .00042; for (let h = 1; h < 15 && f * h < 5200; h++) { const q = h * Math.sqrt(1 + B * h * h), g = Math.pow(h, -1.55) * Math.exp(-h * f / 3600), d = 5.2 * Math.pow(262 / f, .5) / (1 + .42 * (h - 1)); l.push([q, g * .7, d], [q * 1.0007, g * .3, d * 1.6]); } return ring(f, s, l, { soft: .006, knock: [.05, 900, .018], phase: 1 }); } },
    celesta: { v: .3, keep: 3, fade: .6, far: .7, play: (f, s) => ring(f, s, [[1, 1, 2.4], [2, .12, 1.4], [4.02, .3, .7], [9.8, .06, .15]], { soft: .002, knock: [.05, 5000, .003] }) },
    glass: { v: .26, keep: 7, fade: 1.6, far: .8, step: 2, play: (f, s) => blow(f, s, wave(f, fl(.1, .05, .02), 6000), { in: .9, vib: [3.1, 4, .8], air: .004 }) },
    kalimba: { v: .46, keep: 2.2, fade: .4, far: .3, play: (f, s) => ring(f, s, [[1, 1, 1.5], [1.003, .25, 1.1], [5.42, .2, .22], [12.1, .07, .08], [2, .07, .8]], { soft: .0015, knock: [.25, 1500, .006] }) },
    marimba: { v: .5, keep: 1.6, fade: .3, far: .25, play: (f, s) => ring(f, s, [[1, 1, .95 * Math.pow(220 / f, .4)], [3.98, .28, .24], [9.9, .09, .08]], { soft: .002, knock: [.2, 800, .008] }) },
    bronze: { v: .32, keep: 3.4, fade: .8, far: .5, play: (f, s) => ring(f, s, [[1, 1, 2.6], [1 + 3.2 / f, .75, 2.5], [2.76, .34, 1.1], [2.76 + 4 / f, .2, 1], [5.4, .2, .5], [8.93, .09, .2]], { soft: .0012, knock: [.12, 4200, .004] }) },
    gong: { v: .55, keep: 8, fade: 2, far: .5, play: (f, s) => ring(f, s, [[1, 1, 12], [1.012, .6, 11], [1.52, .5, 8], [2.03, .42, 6.5], [2.62, .26, 4.4], [3.21, .2, 3], [4.3, .14, 1.9], [5.8, .09, 1.1]], { soft: .03, knock: [.16, 500, .03], phase: 3 }) },
    flute: { v: .42, keep: 4.2, fade: .14, far: .55, play: (f, s) => blow(f, s, wave(f, fl(.42, .2, .07)), { soft: wave(f, fl(.15, .05, .01)), in: .11, vib: [4.9, 15, .35], air: .05, airAt: 2, airQ: 2.5, scoop: 14 }) },
    whistle: { v: .3, keep: 4.2, fade: .16, far: .75, play: (f, s) => blow(f, s, wave(f, fl(.06, .02, .005)), { in: .09, vib: [5.3, 24, .25], air: .03, airAt: 1, airQ: 9, scoop: 45 }) },
    bamboo: { v: .42, keep: 4.4, fade: .2, far: .65, play: (f, s) => blow(f, s, wave(f, fl(.3, .34, .1)), { soft: wave(f, fl(.1, .1, .02)), in: .13, vib: [4.3, 26, .5], air: .11, airAt: 1.5, airQ: 1.6, scoop: 70 }) },
    bonepipe: { v: .4, keep: 4.4, fade: .2, far: .75, play: (f, s) => blow(f, s, wave(f, fl(.55, .24, .2)), { soft: wave(f, fl(.3, .1, .05)), in: .07, vib: [5.6, 20, .6], air: .09, airAt: 1, airQ: 3, scoop: 90 }) },
    cello: { v: .44, keep: 4.6, fade: .22, far: .45, play: (f, s) => { const g = b => (h, q) => Math.pow(h, -b) * (.35 + 1.1 * bump(q, 260, .6) + .9 * bump(q, 620, .4) + .55 * bump(q, 1500, .5)); return blow(f, s, wave(f, g(.85), 6500), { soft: wave(f, g(1.5), 6500), in: .2, vib: [5.2, 15, .4], air: .012, airAt: 5, airQ: 1, hiss: .012, scoop: 10 }); } },
    horn: { v: .42, keep: 4.6, fade: .22, far: .7, play: (f, s) => { const g = c => (h, q) => Math.exp(-q / c) * (h === 1 ? .8 : 1); return blow(f, s, wave(f, g(900), 5000), { soft: wave(f, g(260), 5000), in: .17, vib: [4.5, 5, .7], air: .006, scoop: 20 }); } },
    strings: { v: .2, keep: 9, fade: 1.6, far: .6, wide: 1, step: 3, slow: 1.3, play: (f, s) => choir(f, s, wave(f, (h, q) => Math.pow(h, -1.15) * (.4 + bump(q, 420, .7) + .6 * bump(q, 1300, .5)) * Math.exp(-q / 4200), 7000), { n: 7, wide: 11, vib: 6 }) },
    high: { v: .15, keep: 9, fade: 2, far: .85, wide: 1, step: 3, slow: 2, play: (f, s) => choir(f, s, wave(f, (h, q) => Math.pow(h, -1.5) * Math.exp(-q / 5200), 8000), { n: 6, wide: 8, vib: 7 }) },
    voices: { v: .22, solo: 1.7, keep: 9, fade: 1.5, far: .75, wide: 1, step: 3, slow: 1.1, play: (f, s) => choir(f, s, wave(f, (h, q) => .03 + 1.2 * bump(q, 330, .45) + .5 * bump(q, 800, .3) + .1 * bump(q, 2500, .3), 4200), { n: 8, wide: 13, vib: 9 }) },
    brass: { v: .3, keep: 7, fade: 1.2, far: .6, wide: 1, step: 3, slow: 1.4, play: (f, s) => choir(f, s, wave(f, (h, q) => Math.exp(-q / 620) * (h === 1 ? .7 : 1), 4000), { n: 4, wide: 7, vib: 3 }) },
    /* a voice from deep in the chest. One of its overtones is held up so far that it sings a tune of its own */
    throat: { v: .3, keep: 7.5, fade: 1.2, far: .4, slow: .6, play: (f, s, k) => { const o = k || 8, t = wave(f, (h, q) => .5 * bump(q, 190, .5) + .28 * bump(q, 520, .35) + (h === o ? .85 : Math.abs(h - o) === 1 ? .12 : 0) + .04, 3600); return blow(f, s, t, { in: .5, vib: [5.1, 5, 1], air: .02, airAt: 9, airQ: 2 }); } },
    /* skins, seeds and sticks. The pitch says which stroke it is */
    frame: { v: .6, keep: 1.3, fade: .3, far: .3, play: f => ring(f, 1.3, [[1, 1, 1.5], [1.03, .4, 1.3], [1.59, .5, .6], [2.14, .3, .4], [2.65, .16, .26]], { soft: .002, knock: [.5, 1100, .007] }) },
    hand: { v: .5, keep: .6, fade: .1, far: .22, play: f => ring(f, .6, f < 130 ? [[1, 1, .38], [1.6, .2, .15]] : f < 420 ? [[1, .9, .2], [1.52, .5, .14], [2.1, .3, .1]] : [[1, .5, .1], [1.47, .5, .08], [2.3, .4, .06], [3.4, .3, .05]], { soft: .001, knock: [f < 130 ? .25 : f < 420 ? .5 : 1.2, f < 420 ? 1600 : 5200, .005] }) },
    taiko: { v: .8, keep: 2, fade: .4, far: .4, play: f => ring(f, 2, [[1, 1, 2], [1.012, .5, 2.2], [1.59, .5, .8], [2.3, .22, .45], [3.1, .12, .22]], { soft: .0015, knock: [.7, 900, .01] }) },
    heart: { v: .7, keep: .7, fade: .2, far: .12, play: f => ring(f, .7, [[1, 1, .42], [1.5, .25, .16]], { soft: .006 }), then: y => low(y, 260, 2) },
    shaker: { v: .2, keep: .3, fade: .05, far: .18, play: (f, s) => { const y = new Float32Array(len(.22)), r = M.rng(91); let a = 0, b = 0; for (let i = 0; i < y.length; i++) { const t = i / R, n = r() * 2 - 1; a += (n - a) * .62; b += (n - b) * .22; y[i] = (a - b) * (Math.exp(-Math.pow((t - .03) / .016, 2)) * .5 + (t > .045 ? Math.exp(-(t - .045) / .028) : 0)); } return y; } },
    stick: { v: .24, keep: .2, fade: .04, far: .3, play: f => ring(f, .2, [[1, 1, .07], [2.7, .5, .04]], { soft: .0008, knock: [.5, 4000, .002] }) },
    tremble: { v: .2, keep: 8, fade: 1.4, far: .5, wide: 1, step: 3, slow: 1.2, play: (f, s) => choir(f, s, wave(f, (h, q) => Math.pow(h, -1.1) * (.3 + bump(q, 700, .7)) * Math.exp(-q / 3600), 6000), { n: 6, wide: 12, vib: 4 }), then: c => { const r = M.rng(33); const n = len(1 / 13.5), w = new Float32Array(n); for (let i = 0; i < n; i++) w[i] = .35 + .65 * Math.pow(Math.abs(Math.cos(Math.PI * i / n)), .7); for (const y of c) for (let i = 0, j = 0, g = 1; i < y.length; i++) { if (!j) g = .75 + r() * .5; y[i] *= g * w[j]; if (++j === n) j = 0; } return c; } }
  };
  /* one finished sound of an instrument. extra: see throat */
  U.build = function* (id, m, extra) { const q = I[id]; let y = q.play(hz(m), q.keep, extra); if (y.next) y = yield* y; if (q.then) { yield; y = q.then(y); } const all = Array.isArray(y) ? y : [y]; yield; level(all, .2); return all; };
  U.make = (...a) => { const g = U.build(...a); let q; do q = g.next(); while (!q.done); return q.value; };
  /* the hall: a soft cloud of echoes that loses its brightness as it dies */
  U.hall = (rate, sec) => { const n = (sec || 3.4) * rate | 0, r = M.rng(505), o = [0, 1].map(() => { const y = new Float32Array(n); let a = 0, b = 0, e = 0; const pre = .022 * rate; for (let i = 0; i < n; i++) { const t = i / rate, g = Math.exp(-6.9 * t / (sec || 3.4)) * Math.min(1, Math.max(0, i - pre) / (.05 * rate)), c = 1 - Math.exp(-TAU * (900 + 6200 * Math.exp(-t * 1.9)) / rate); a += ((r() * 2 - 1) - a) * c; b += (a - b) * .014; y[i] = (a - b) * g; e += y[i] * y[i]; } const k = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) y[i] *= k; return y; }); return o; };

  /* ================= what is played ================= */
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, pitch = s => { const q = /^([A-G])([#b]?)(-?\d)$/.exec(s); return PC[q[1]] + (q[2] === '#' ? 1 : q[2] === 'b' ? -1 : 0) + 12 * (+q[3] + 1); };
  /* "A3 D4:2 r:.5 | …": notes and how many beats each lasts */
  const tune = s => { let t = 0; const o = []; for (const w of s.split(/\s+/)) { if (!w || w === '|') continue; const [n, d] = w.split(':'), b = d ? +d : 1; if (n !== 'r') o.push([t, pitch(n), b]); t += b; } o.beats = t; return o; };
  const KIND = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], s4: [0, 5, 7], s2: [0, 2, 7], 9: [0, 4, 7, 2], m9: [0, 3, 7, 10, 2], 5: [0, 7], ph: [0, 1, 7] };
  const chord = s => { const [a, b] = s.split('/'), q = /^([A-G][#b]?)(.*)$/.exec(a), n = x => (PC[x[0]] + (x[1] === '#' ? 1 : x[1] === 'b' ? -1 : 0) + 12) % 12, r0 = n(q[1]); return { root: r0, bass: b ? n(b) : r0, pc: KIND[q[2]].map(x => (r0 + x) % 12), third: (r0 + KIND[q[2]][1]) % 12, fifth: (r0 + 7) % 12 }; };
  const above = (pc, from) => from + (((pc - from) % 12) + 12) % 12;
  /* the notes of a chord between two limits, each as near as possible to where the last chord had one, so that the harmony moves like a slow breath */
  function spread(c, lo, hi, last) { const o = []; for (const p of c.pc) { let b = null, s = 1e9; for (let n = above(p, lo); n <= hi; n += 12) { if (o.includes(n)) continue; const d = last && last.length ? Math.min(...last.map(x => Math.abs(x - n))) : Math.abs(n - (lo + hi) / 2); if (d < s) { s = d; b = n; } } if (b !== null) o.push(b); } return o.sort((a, b) => a - b); }

  /* a: the first tune, b: the second. ch: one chord a bar (two with a comma between them). See arrange() for the rest */
  const PIECE = U.PIECE = {
    /* by the fire: the call as it was meant to be */
    camp: { bpm: 74, bar: 4, gain: .72, rest: [5, 9], lead: [['flute', 'cello', 'horn'], ['cello', 'flute', 'flute'], ['steel', 'cello', 'flute']], pad: 'strings', arp: 'steel', bass: 'bass',
      pick: [[0, 2, 3, 4, 3, 2, 3, 2], [0, 3, 2, 4, 1, 3, 2, 3], [0, 2, 4, 3, 1, 2, 3, 2]], low: 'x...x...', form: 'i4 A a l2 B A o4',
      a: ['D Bm7 G A G D/F# Em7,A D', 'A3 D4 E4:.5 F#4:1.5 | E4:.5 D4:.5 B3 A3:2 | A3 D4 E4:.5 G4:1.5 | F#4:.5 E4:2.5 r | D4 G4 A4:.5 B4:1.5 | A4 F#4:.5 E4:.5 D4:2 | E4 F#4:.5 G4:.5 F#4 E4 | D4:3 r'],
      b: ['Bm F#m7 G D Em7 Bm G A', 'F#4:1.5 B4:.5 B4 A4 | A4 E4:.5 F#4:.5 C#4:2 | D4:1.5 E4:.5 G4 B4 | A4:3 F#4 | G4:1.5 F#4:.5 E4 D4 | F#4 E4:.5 D4:.5 B3:2 | B3 D4 E4 G4 | A4:2 G4:.5 F#4:.5 E4'], i: 'D G/D D G/D', o: 'D G/D D D', l: 'D G/D' },
    /* autumn woods: a slow waltz for two */
    forest: { bpm: 88, bar: 3, gain: .52, rest: [20, 34], lead: [['cello', 'flute', 'nylon'], ['flute', 'cello', 'cello'], ['nylon', 'flute', 'cello']], pad: 'strings', arp: 'nylon', bass: 'bass',
      pick: [[0, 2, 3, 4, 3, 2], [0, 3, 2, 4, 2, 3]], low: 'x.....', form: 'i8 A l4 B A o6',
      a: ['Em C G D Em C Am7 Bm', 'B3 E4 F#4 | G4:2 E4 | D4:1.5 E4:.5 B3 | A3:2 r | B3 E4 G4 | A4 G4 E4 | C4 E4 D4 | B3:3'],
      b: ['G D/F# Em Bm C G/B Am7 D', 'D4 G4 A4 | A4:2 F#4 | G4:1.5 F#4:.5 E4 | D4:2 B3 | C4 E4 G4 | F#4:.5 G4:.5 D4:2 | E4 D4 C4 | D4:3'], i: 'Em Em C C Em Em D D', o: 'Em C Em C Em Em', l: 'Em C Em D' },
    /* red rock and a long shadow: someone whistles, someone answers on a low guitar */
    canyon: { bpm: 78, bar: 4, gain: .51, rest: [20, 34], lead: [['whistle', 'twang', 'whistle'], ['twang', 'whistle', 'twang'], ['whistle', 'nylon', 'twang']], pad: 'strings', arp: 'nylon', bass: 'bass',
      pick: [[0, -1, 2, 3, -1, 4, 3, 2], [0, -1, 2, 4, 3, -1, 2, 3]], low: 'x.....x.', drum: { shaker: '..x...x...x...x.', hand1: 'x.......x.x.....' }, form: 'i4 A l2 B A o4',
      a: ['Am Am F E Am G F E', 'E4 A4 B4:.5 C5:1.5 | B4:.5 A4:.5 E4:3 | F4 A4 B4:.5 C5:1.5 | B4:1.5 G#4:.5 E4:2 | E4 A4 C5:.5 E5:1.5 | D5:.5 B4:.5 G4 D5:2 | C5 A4 F4 A4 | G#4 B4 E4:2'],
      b: ['C G Dm Am F C/E E E', 'C4:.5 E4:.5 G4:2 E4 | D4 B3 G3:2 | D4:.5 F4:.5 A4:2 F4 | E4:3 r | F4 E4:.5 D4:.5 C4:2 | E4 D4:.5 C4:.5 G3:2 | G#3 B3 D4 E4 | E4:3 r'], i: 'Am Am Am E', o: 'Am F Am Am', l: 'Am E' },
    /* black water at dusk */
    swamp: { bpm: 60, bar: 4, gain: .7, rest: [22, 36], lead: [['dobro', 'cello', 'dobro'], ['dobro', 'flute', 'cello']], pad: 'strings', arp: 'marimba', bass: 'bass', three: 1,
      pick: [[0, -1, 2, 3, -1, 2, 0, -1, 3, 2, -1, 3], [0, -1, 3, 2, -1, 3, 1, -1, 2, 3, -1, 2]], low: 'x....xx.....', drum: { shaker: 'x..x..x..x..' }, form: 'i4 A l2 B A o4',
      a: ['Cm7 Cm7 Fm7 Cm7 Ab G7 Cm7 Cm7', 'G3 C4 D4:.67 Eb4:1.33 | D4:.33 C4:.67 Bb3 G3:2 | C4 Eb4:.67 F4:1.33 Eb4 | C4:3 r | Eb4 C4 Ab3 C4 | B3:1.33 D4:.67 F4 D4 | Eb4:.67 D4:.33 C4 Bb3:.67 G3:1.33 | C4:3 r'],
      b: ['Ab Eb Fm7 Cm Ab Eb/G Fm7 G7', 'C4:1.33 Eb4:.67 C5:2 | Bb4 G4 Eb4:2 | Ab4:1.33 G4:.67 F4 C4 | Eb4:3 r | C5:1.33 Bb4:.67 Ab4 Eb4 | G4:2 Bb3:2 | Ab3 C4 Eb4 F4 | D4:3 r'], i: 'Cm7 Cm7 Cm7 Cm7', o: 'Cm7 Fm7 Cm7 Cm7', l: 'Cm7 G7' },
    /* under the northern lights */
    peak: { bpm: 56, bar: 4, gain: .3, rest: [20, 34], lead: [['felt', 'celesta', 'felt'], ['felt', 'cello', 'celesta']], pad: 'glass', pad2: 'high', arp: 'felt', bass: null,
      pick: [[0, 2, 3, 4, 3, 2, 3, 2], [0, 2, 4, 3, 2, 4, 3, 2]], low: '', soft: .55, form: 'i4 A l2 B A o4',
      a: ['Bm9 GM7 D/F# A Em9 GM7 Bm F#m7', 'F#4 B4 C#5:.5 D5:1.5 | C#5:.5 B4:.5 A4 F#4:2 | A4 D5 E5:.5 F#5:1.5 | E5 C#5 A4:2 | G4 B4 D5:.5 F#5:1.5 | D5:.5 B4:.5 A4 B4:2 | C#5 D5:.5 C#5:.5 B4:2 | A4 F#4:2 r'],
      b: ['G A Bm D G A F#m7 Bm', 'B4:1.5 D5:.5 G5:2 | E5 C#5 A4:2 | D5:1.5 C#5:.5 B4 F#4 | A4:3 r | B4:1.5 D5:.5 G5 F#5 | E5:2 C#5:2 | A4 C#5 E5 C#5 | B4:3 r'], i: 'Bm9 GM7 Bm9 GM7', o: 'Bm9 GM7 Bm9 Bm', l: 'GM7 A' },
    /* wide grass and a big sky: thumbs on a kalimba, hands on a drum */
    savanna: { bpm: 80, bar: 4, gain: .48, rest: [20, 32], lead: [['flute', 'voices', 'flute'], ['kalimba', 'flute', 'voices']], pad: 'voices', arp: 'kalimba', bass: 'marimba', three: 1,
      pick: [[2, 4, 3, 5, 3, 4, 2, 5, 3, 4, 3, 5], [2, 3, 5, 4, 3, 5, 2, 4, 5, 3, 4, 3]], low: 'x..x.x...x.x', drum: { shaker: 'x.xx.xx.xx.x', hand1: 'x.....x..x..', hand2: '...x.x....xx' }, form: 'i4 A l2 B A o4',
      a: ['F Bb F C Dm Bb C F', 'C4 F4 G4:.67 A4:1.33 | G4:.67 F4:.33 D4 C4:2 | C4 F4 A4:.67 C5:1.33 | D5:.67 C5:.33 G4:3 | A4 C5 D5:.67 F5:1.33 | D5:.67 C5:.33 A4 F4:2 | G4 A4:.67 G4:.33 D4 C4 | F4:3 r'],
      b: ['Bb F Gm C Bb F Gm C', 'D5:1.33 C5:.67 Bb4:2 | A4 C5 F4:2 | G4 Bb4 D5:1.33 C5:.67 | C5:3 r | D5:1.33 F5:.67 D5 C5 | A4:1.33 G4:.67 F4:2 | Bb4 A4 G4 D4 | G4:3 r'], i: 'F F Bb F', o: 'F Bb F F', l: 'F C' },
    /* the drowned temple: bars of bronze, a bamboo flute, and a gong that is heard from far away */
    jungle: { bpm: 66, bar: 4, gain: .5, rest: [20, 34], lead: [['bamboo', 'koto', 'bamboo'], ['koto', 'bamboo', 'bamboo']], pad: 'high', arp: 'bronze', bass: null, gong: 38,
      pick: [[2, -1, 4, 3, -1, 2, 4, -1], [3, 4, -1, 2, 4, -1, 3, 2]], arpAt: [57, 75], mode: [2, 3, 7, 9, 10], drum: { hand1: 'x.........x.....', hand2: '....x.x.....x...' }, form: 'i4 A l2 B A o4',
      a: ['D5 D5 Gm D5 Eb Gm Eb D5', 'A4 D5 Eb5:.5 D5:1.5 | Bb4:.5 A4:.5 G4 A4:2 | G4 A4 Bb4:.5 D5:1.5 | A4:3 r | D5 Eb5:.5 G5:1.5 Eb5 | D5:.5 Bb4:.5 A4 G4:2 | Eb4 G4 A4 Bb4 | A4:3 r'],
      b: ['Gm D5 Eb D5 Gm Eb D5 D5', 'G4:1.5 A4:.5 Bb4:2 | A4 G4:.5 Eb4:.5 D4:2 | G4 Bb4 Eb5:1.5 D5:.5 | D5:3 r | Bb4:1.5 A4:.5 G4 D4 | Eb4 G4 Bb4:2 | A4:.5 Bb4:.5 A4:.5 G4:.5 Eb4 G4 | D4:3 r'], i: 'D5 D5 D5 D5', o: 'D5 Gm D5 D5', l: 'D5 Eb' },
    /* before the ice: a drum, a pipe made of bone, and a voice that sings two notes at once */
    steppe: { bpm: 70, bar: 4, gain: .42, rest: [20, 34], lead: [['bonepipe', 'cello', 'bonepipe'], ['cello', 'bonepipe', 'horn']], pad: 'strings', arp: null, bass: null, throat: 38, drum: { frame: 'x.....x.x.......', frame2: '............x.x.' }, form: 'i4 A l2 B A o4',
      a: ['Dm C Dm Am F C Gm Dm', 'A4 D5 E5:.5 F5:1.5 | E5:.5 D5:.5 C5 G4:2 | A4 D5 F5:.5 A5:1.5 | G5:.5 E5:.5 C5 E5:2 | F5:1.5 E5:.5 C5 A4 | G4 C5 E5 D5 | D5:.5 C5:.5 Bb4 G4 Bb4 | A4 D5:2 r'],
      b: ['Bb F C Dm Bb F Am Dm', 'D4:1.5 F4:.5 Bb4:2 | A4 F4 C4:2 | E4 G4 C5:1.5 Bb4:.5 | A4:3 r | D5:1.5 C5:.5 Bb4 F4 | A4:2 C5:2 | E4 A4 C5 A4 | D4:3 r'], i: 'Dm Dm Dm Dm', o: 'Dm C Dm Dm', l: 'Dm Am' },
    /* the mountain that is still awake */
    caldera: { bpm: 80, bar: 4, gain: .42, rest: [18, 30], lead: [['horn', 'cello', 'horn'], ['cello', 'horn', 'horn']], pad: 'brass', arp: 'cello2', bass: null,
      pick: [[0, 0, 1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 0, 1, 0]], arpAt: [37, 50], drum: { taiko: 'x.......x..x....', taiko2: '....x.......x.x.' }, form: 'i4 A l2 B A o4',
      a: ['C#m C#m D C#m A G#m D C#m', 'G#3 C#4 D4:.5 E4:1.5 | D4:.5 C#4:.5 B3 G#3:2 | A3 D4 E4:.5 F#4:1.5 | E4 C#4:3 | C#4 E4 F#4:.5 A4:1.5 | G#4 B3 D#4:2 | D4:1.5 E4:.5 F#4 D4 | C#4:3 r'],
      b: ['F#m C#m D A F#m C#m D C#m', 'A3:1.5 C#4:.5 F#4:2 | E4 C#4 G#3:2 | F#3 A3 D4:1.5 E4:.5 | C#4:3 r | F#4:1.5 E4:.5 C#4 A3 | G#3 C#4 E4:2 | D4:1.5 C#4:.5 A3 F#3 | C#4:3 r'], i: 'C#m C#m D C#m', o: 'C#m D C#m C#m', l: 'C#m D' }
  };
  I.cello2 = Object.assign({}, I.cello, { v: .3, keep: .9, fade: .12, then: y => { for (let i = 0; i < y.length; i++) y[i] *= Math.exp(-i / R * 3.4); return y; } });
  /* strokes of a drum: which instrument, which pitch, how hard, which side */
  const HIT = { shaker: ['shaker', 60, .5, .3], hand1: ['hand', 42, .8, -.15], hand2: ['hand', 62, .5, .2], frame: ['frame', 41, .8, -.1], frame2: ['frame', 48, .45, .15], taiko: ['taiko', 33, .8, 0], taiko2: ['taiko', 40, .42, .25] };

  /* Turns a piece into a list of sounds: {t: seconds from the start, i: instrument, m: pitch, v: how hard, d: seconds, p: side, x: extra}. round: how often it was played before;
     no two rounds are quite the same. Comes with .end, its length in seconds. over: what to do differently this time */
  U.compose = (id, round, over) => {
    const P = Object.assign({}, PIECE[id], over), r = M.rng(M.hash(id) + round * 977), beat = 60 / P.bpm, E = [], lead = P.lead[round % P.lead.length], rr = (a, b) => a + (b - a) * r(); let bar = 0, last = null, last2 = null, turn = 0;
    const add = (b, i, m, v, d, p, x) => { if (i) E.push({ t: Math.max(0, b * beat + rr(-.008, .012)), i, m, v: v * rr(.9, 1.08), d: d * beat, p: p || 0, x }); };
    /* the tune. It leans on the first beat and on high notes, and breathes before it goes on */
    const sing = (from, T, ins, v, shift, harm) => { const wide = I[ins].wide; v *= I[ins].solo || 1; for (let k = 0; k < T.length; k++) { const [b, m, d] = T[k], nx = T[k + 1], hold = nx && nx[0] - b - d < .01; add(from + b, ins, m + (shift || 0), v * (b % P.bar === 0 ? 1.08 : .94) * (1 + (m - 69) * .006), d * (hold ? 1.04 : .96), wide ? 0 : -.08); if (harm && d >= 1) { const c = harm(b, m); if (c) add(from + b + .02, harm.ins, c + (harm.shift || 0), v * .5, d, .22); } } };
    const LO = { flute: 12, whistle: 0, cello: 0, horn: 0, twang: -12, nylon: 0, steel: 12, celesta: 12, bamboo: 0, bonepipe: 0, koto: 0, voices: 0, kalimba: 12, dobro: 0, felt: 0 };
    for (const w of P.form.split(' ')) {
      const k = w[0], sec = k === 'A' || k === 'a' ? P.a : k === 'B' ? P.b : null, ch = (sec ? sec[0] : P[k]).split(' ').map(c => c.split(',').map(chord)), n = sec ? ch.length : Math.max(ch.length, +w.slice(1) || 0), from = bar * P.bar, open = k === 'i', shut = k === 'o', full = !!sec, pat = P.pick && P.pick[turn % P.pick.length]; if (sec) turn++;
      for (let b = 0; b < n; b++) {
        const C = ch[b % ch.length], at = from + b * P.bar, g = open ? .55 + .45 * b / n : shut ? 1 - .55 * b / n : 1;
        C.forEach((c, h) => {
          const t0 = at + h * P.bar / C.length, L = P.bar / C.length, v = spread(c, 50, 67, last); last = v;
          /* a soft bed of harmony, except where the tune is alone for a moment */
          if (P.pad && !(open && b < n / 2)) for (const m of v) add(t0 - .1, P.pad, m + (P.pad === 'high' || P.pad === 'glass' ? 12 : 0), .62 * g * (full ? 1 : .8), L + .35);
          if (P.pad2 && full) { const u = spread(c, 72, 86, last2); last2 = u; add(t0 - .1, P.pad2, u[u.length - 1], .55 * g, L + .4); }
          if (P.bass && P.low) { const S = P.low.length / C.length, st = P.bar / P.low.length, root0 = above(c.bass, 36), at5 = above(c.fifth, root0); for (let q = 0; q < S; q++) if (P.low[q + h * S] === 'x' && (q === 0 || full || r() < .5)) add(t0 + q * st, P.bass, q && r() < .5 && c.pc.length > 1 ? at5 : root0, (q ? .52 : .7) * g, Math.min(L, 1.6)); }
          if (P.arp && pat) {
            const S = pat.length / C.length, st = P.bar / pat.length, A = P.arpAt || [50, 76], base = P.arpAt ? [] : [above(c.bass, 38)]; let V; if (P.mode) { V = []; for (let m = A[0]; m <= A[1]; m++) if (P.mode.includes(m % 12) && (c.pc.includes(m % 12) || r() < .3)) V.push(m); } else { V = base.slice(); for (let m = A[0]; m <= A[1]; m++) if (c.pc.includes(m % 12)) V.push(m); }
            for (let q = 0; q < S; q++) { const x = pat[q + h * S]; if (x < 0 || (full && r() < .07) || !V.length) continue; add(t0 + q * st, P.arp, V[Math.min(x, V.length - 1)], (q % 2 ? .4 : .52) * (q ? 1 : 1.16) * g * (P.soft || 1) * (full ? .9 : 1), st * (P.arp === 'cello2' ? 1 : 3.4), .16 * Math.sin(q * 1.7 + b)); }
          }
        });
        if (P.drum && !(open && b < 2) && !shut) for (const d in P.drum) { const s = P.drum[d], [ins, m, v, p] = HIT[d]; for (let q = 0; q < s.length; q++) if (s[q] === 'x' && !(q && r() < .1)) add(at + q * P.bar / s.length, ins, m, v * g * (full ? 1 : .8) * (q ? .86 : 1), 1, p); else if (s[q] === '.' && q > s.length * .6 && b % 4 === 3 && r() < .16) add(at + q * P.bar / s.length, ins, m, v * .5 * g, 1, p); }
        if (P.gong && (b === 0 || (full && b === 4))) add(at, 'gong', P.gong - (b ? -5 : 0), .5 * g, 7, 0);
        if (P.throat && b % 2 === 0) add(at, 'throat', P.throat, .7 * g, P.bar * 2, 0, [8, 9, 10, 12, 8, 6][Math.floor(r() * 6)]);
      }
      if (sec && !P.mute) {
        const T = tune(sec[1]), i = k === 'B' ? lead[1] : bar < 14 || k === 'a' ? lead[0] : lead[2], twin = k === 'a' || (k === 'A' && bar > 14);
        /* the second time around another joins in, a third or a sixth below */
        let harm = null; if (twin) { const second = i === 'cello' ? 'flute' : 'cello', all = ch.map(c => c.map(x => x)); harm = (b, m) => { const c = all[Math.min(all.length - 1, Math.floor(b / P.bar))], x = c[Math.min(c.length - 1, Math.floor(b % P.bar / P.bar * c.length))]; let best = 0; for (let q = m - 3; q >= m - 9; q--) if (x.pc.includes(((q % 12) + 12) % 12)) { best = q; break; } return best; }; harm.ins = second; harm.shift = second === 'flute' ? 12 : 0; }
        sing(from, T, i, .8, LO[i] || 0, harm);
      }
      bar += n;
    }
    E.sort((a, b) => a.t - b.t); E.end = bar * P.bar * beat; E.gain = P.gain; E.rest = P.rest; return E;
  };
  /* the last minute: the same harmony without its tune, on a quick and steady beat */
  U.hurry = id => { const t = PIECE[id].bar === 3; return U.compose(id, 50, { bpm: t ? 120 : 104, form: t ? 'A B A B A' : 'A B A', mute: 1, bass: 'bass', low: t ? 'x.x.x.' : 'x.x.x.x.', throat: 0, gong: 0, drum: t ? { frame: 'x..x..', shaker: 'x.xxx.' } : { frame: 'x..x..x.x..x..x.', shaker: 'x.x.x.x.x.x.x.x.' }, soft: 1.1 }); };
  /* Danger. level 1: something is watching, 2: it is coming. One bar at a time, in the key of the place */
  const HOME = { camp: 38, forest: 40, canyon: 33, swamp: 36, peak: 35, savanna: 41, jungle: 38, steppe: 38, caldera: 37 };
  U.danger = (id, lv, n) => { const k = HOME[id] || 38, beat = lv > 1 ? .44 : .78, E = [], add = (t, i, m, v, d, p) => E.push({ t: t * beat, i, m, v, d: d * beat, p: p || 0 }); if (n % 2 === 0) { add(0, 'tremble', k + 12, .8, 8.6); add(0, 'tremble', k + (n % 4 ? 13 : 19), .55, 8.6); if (n % 4 === 2) add(0, 'high', k + 37, .6, 8); } add(0, 'heart', 31, lv > 1 ? 1 : .8, 1); add(.38, 'heart', 29, lv > 1 ? .7 : .5, 1); add(2, 'heart', 31, lv > 1 ? 1 : .7, 1); add(2.38, 'heart', 29, lv > 1 ? .7 : .45, 1); if (lv > 1) { for (const [t, v, m] of [[0, .9, 33], [.75, .4, 40], [1.5, .6, 33], [2, .8, 33], [2.75, .45, 40], [3, .5, 40], [3.5, .6, 40]]) add(t, 'taiko', m, v * .8, 1, m > 35 ? .25 : -.1); for (let q = 0; q < 8; q++) add(q / 2, 'cello2', k + (q % 4 === 3 ? 13 : 12), q % 2 ? .5 : .75, .5); } E.end = 4 * beat; return E; };
  /* which sounds a list needs: instrument, pitch of the sound that is made, extra. Notes close to each other may share one */
  U.needs = E => { const o = new Map(); for (const e of E) { const s = I[e.i].step || 1, m = Math.round(e.m / s) * s, k = e.i + ':' + m + (e.x ? ':' + e.x : ''); e.k = k; e.q = Math.pow(2, (e.m - m) / 12); if (!o.has(k)) o.set(k, [e.i, m, e.x]); } return o; };
})(typeof window !== 'undefined' ? window : globalThis);
