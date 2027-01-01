/* Hunting Master: paints the leaves. Every twig of leaves, spray of needles and strand of moss on the trees is drawn
   here at start-up into one picture, two numbers a pixel: how light it is, and whether there is any leaf at all.
   mesh.js decides where the pieces go (HM.leafCells), gl.js puts them on screen. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, TAU = Math.PI * 2;

  /* outlines of single leaves, right half only: [across, along], stem at 0,0 and tip at 0,1 */
  const MAPLE = [[.03, 0], [.13, -.05], [.33, -.09], [.3, .04], [.46, .1], [.66, .2], [.54, .28], [.68, .46], [.5, .45], [.4, .5], [.3, .47], [.25, .58], [.3, .72], [.17, .74], [.1, .88]];
  const OAK = [[.05, .02], [.1, .12], [.2, .17], [.15, .26], [.29, .36], [.19, .45], [.33, .57], [.21, .66], [.27, .79], [.13, .86], [.08, .97]];
  const BIRCH = [[.1, 0], [.29, .1], [.37, .25], [.3, .47], [.17, .72], [.05, .92]];
  const OVAL = [[.1, .03], [.23, .18], [.28, .4], [.23, .64], [.12, .85]];
  const NARROW = [[.05, .05], [.1, .3], [.11, .6], [.06, .85]];
  const LANCE = [[.04, .03], [.085, .18], [.09, .42], [.05, .76]];
  const PADDLE = [[.03, .0], [.15, .07], [.235, .24], [.25, .5], [.2, .76], [.09, .94]];

  /* two canvases side by side in step: S holds light and shade, A holds where there is leaf */
  function painter(S, A, r) {
    const both = f => { f(S, false); f(A, true); }, grey = v => { const q = Math.round(M.sat(v) * 255); return `rgb(${q},${q},${q})`; };
    const o = {
      r, rr: (a, b) => a + (b - a) * r(),
      /* one leaf: its two halves catch the light differently, and it darkens towards the stem */
      leaf(shape, x, y, len, ang, v, wide, round) {
        const c = Math.cos(ang), s = Math.sin(ang), P = (a, b) => [x + (a * wide * c - b * s) * len, y + (a * wide * s + b * c) * len], tip = P(0, 1), base = P(0, 0);
        const side = (g, k) => { g.beginPath(); g.moveTo(base[0], base[1]); const q = shape.map(p => P(p[0] * k, p[1])); if (round) { let a = base; for (let i = 0; i < q.length; i++) { const n = q[i + 1] || tip; g.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + n[0]) / 2, (q[i][1] + n[1]) / 2); a = q[i]; } } else for (const p of q) g.lineTo(p[0], p[1]); g.lineTo(tip[0], tip[1]); g.closePath(); };
        for (const k of [1, -1]) {
          side(S, k); const g = S.createLinearGradient(base[0], base[1], tip[0], tip[1]), l = v + k * .055; g.addColorStop(0, grey(l - .16)); g.addColorStop(.55, grey(l)); g.addColorStop(1, grey(l + .1)); S.fillStyle = S.strokeStyle = g; S.lineWidth = 7; S.lineJoin = 'round'; S.stroke(); S.fill();
          side(A, k); A.fillStyle = A.strokeStyle = '#fff'; A.lineWidth = 1.2; A.stroke(); A.fill();
        }
        /* clean up the light picture where the wide edge ran over the other half, then the vein */
        for (const k of [1, -1]) { side(S, k); const g = S.createLinearGradient(base[0], base[1], tip[0], tip[1]), l = v + k * .055; g.addColorStop(0, grey(l - .16)); g.addColorStop(.55, grey(l)); g.addColorStop(1, grey(l + .1)); S.fillStyle = g; S.fill(); }
        S.strokeStyle = grey(v + .2); S.lineWidth = Math.max(1, len * .02); S.beginPath(); S.moveTo(base[0], base[1]); S.lineTo(tip[0], tip[1]); S.stroke();
      },
      /* cut a piece out of whatever is there */
      tear(pts) { A.fillStyle = '#000'; A.beginPath(); pts.forEach((q, i) => i ? A.lineTo(q[0], q[1]) : A.moveTo(q[0], q[1])); A.closePath(); A.fill(); },
      /* a twig, needle or strand through points */
      line(pts, w, v, flat) { both((g, a) => { if (a && flat) return; g.strokeStyle = a ? '#fff' : grey(v); g.lineWidth = a ? w : w + 5; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); if (pts.length === 3) g.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); else for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.stroke(); if (!a) { g.lineWidth = w; g.stroke(); } }); },
      needles(l, w, v) { const q = grey(v); S.strokeStyle = q; S.lineWidth = w + 3; S.lineCap = A.lineCap = 'round'; A.strokeStyle = '#fff'; A.lineWidth = w; for (const g of [S, A]) { g.beginPath(); for (const n of l) { g.moveTo(n[0], n[1]); g.lineTo(n[2], n[3]); } g.stroke(); } S.lineWidth = w; S.stroke(); }
    };
    return o;
  }

  /* a rounded spray of leaves: back ones dark and first, front ones light and last */
  function cluster(p, o) {
    const l = [], c = 256; for (let i = 0; i < o.n; i++) { const t = i / o.n, a = i * 2.39996 + p.rr(-.4, .4), d = Math.sqrt((i * 7 % o.n + .5) / o.n) * o.R * (t < .45 ? 1 : .93); l.push([c + Math.cos(a) * d, c + Math.sin(a) * d * (o.flat || 1), a, t, d / o.R]); }
    if (o.twig) for (let k = 0; k < o.twig; k++) { const a = k / o.twig * TAU + p.rr(-.3, .3), d = o.R * p.rr(.7, .95); p.line([[c, c + 20], [c + Math.cos(a) * d * .5 + p.rr(-15, 15), c + Math.sin(a) * d * .5 - 12], [c + Math.cos(a) * d, c + Math.sin(a) * d]], 5, .2); }
    for (const [x, y, a, t, e] of l) {
      const dir = Math.atan2(Math.sin(a) * e + (o.hang === undefined ? .55 : o.hang), Math.cos(a) * e) - Math.PI / 2 + p.rr(-.65, .65), len = o.len * p.rr(.8, 1.18), bx = x + Math.sin(dir) * len * .5, by = y - Math.cos(dir) * len * .5;
      p.leaf(o.shape, bx, by, len, dir, .2 + t * .46 + p.rr(-.09, .09) + (e - .5) * .1, (o.wide || 1) * p.rr(.75, 1.05), o.round);
    }
  }
  /* a spray of needles: a stem from the bottom to the top, and side twigs that get shorter towards the tip. Every twig is a
     round brush of short needles, so there is air between them and the outline is made of many soft tips */
  function spray(p, o) {
    const brush = (P, L, w, v) => { const g = [[], [], []], m = Math.max(3, Math.ceil(L / o.step)); for (let j = 0; j <= m; j++) { const u = j / m, q = P(u), e = P(Math.min(1, u + .04)), f = P(Math.max(0, u - .04)), b = Math.atan2(e[0] - f[0], f[1] - e[1]), n = w * (1 - .3 * u * u) * p.rr(.8, 1.15); for (const z of u > .97 ? [0, .5, -.5] : [o.open, -o.open, p.rr(-.4, .4)]) { const c = b + z + p.rr(-.16, .16), l = Math.abs(z) < .45 ? .8 : 1; g[Math.min(2, Math.floor(u * 2.2 + p.rr(0, .9)))].push([q[0], q[1], q[0] + Math.sin(c) * n * l, q[1] - Math.cos(c) * n * l]); } } g.forEach((l, k) => { if (l.length) p.needles(l, o.w, v + k * .13 + p.rr(-.04, .04)); }); };
    for (const back of [1, 0]) {
      const top = back ? 96 : 62, tw = []; for (let i = 0; i < o.pairs; i++) for (const s of [1, -1]) { const t = M.clamp((i + .3 + (s > 0 ? .25 : 0) + p.rr(-.16, .16) + (back ? .5 : 0)) / o.pairs, 0, .97); tw.push([t, s, o.span * (back ? .8 : 1) * Math.pow(Math.sin(Math.PI * Math.min(1, .24 + t * .74)), .8) * (1 - t * t * .45) * p.rr(.8, 1.14) + 16, M.lerp(o.lean, .42, t) + p.rr(-.12, .12)]); }
      const S = u => [256 + Math.sin(u * 2.4) * 7, M.lerp(504, top, u)];
      if (!back) p.line([S(0), S(.5), S(.94)], 5, .1);
      tw.sort((x, y) => x[0] - y[0]);
      for (const [t, s, L, a] of tw) { const q = S(t), dx = Math.sin(a) * s, dy = -Math.cos(a), P = u => [q[0] + dx * L * u, q[1] + dy * L * u - o.lift * L * u * u]; p.line([P(0), P(.5), P(.97)], 3.4, back ? .04 : .16); brush(P, L, o.needle, (back ? .02 : .3) + t * .1 + p.rr(-.05, .05)); }
      if (!back) brush(u => S(.12 + u * .96), 410, o.needle * .95, .32);
    }
  }
  const PAINT = {
    maple: p => cluster(p, { n: 74, R: 210, len: 68, shape: MAPLE, twig: 8, wide: 1.05 }),
    oak: p => cluster(p, { n: 96, R: 212, len: 67, shape: OAK, round: 1, twig: 8, wide: 1.15, hang: .35 }),
    birch: p => { for (let k = 0; k < 10; k++) { const x = 256 + (k - 4.5) * 46 + p.rr(-10, 10), e = Math.abs(k - 4.5); p.line([[256 + (k - 4.5) * 14, 44 + e * 12], [x, 150], [x + p.rr(-16, 16), 440 - e * 26]], 2.6, .22); } cluster(p, { n: 118, R: 212, len: 52, shape: BIRCH, round: 1, wide: 1.1, hang: .9 }); },
    shrub: p => cluster(p, { n: 124, R: 212, len: 58, shape: OVAL, round: 1, twig: 8, wide: 1.2, hang: -.25 }),
    needle: p => spray(p, { pairs: 7, span: 156, lean: .95, lift: .12, step: 4.6, needle: 19, open: .85, w: 2.6 }),
    /* soft feathers, hanging every which way */
    cypress: p => { const l = []; for (let k = 0; k < 66; k++) { const a = k * 2.39996, d = Math.sqrt((k * 13 % 66 + .5) / 66) * 192; l.push([256 + Math.cos(a) * d, 240 + Math.sin(a) * d * .95, a, d / 192, k / 66]); }
      p.line([[256, 230], [180, 190], [90, 210]], 4, .16); p.line([[256, 230], [330, 180], [420, 220]], 4, .16); p.line([[256, 230], [262, 320], [230, 420]], 4, .16);
      for (const [x0, y0, a, e, f] of l) { const an = Math.atan2(Math.sin(a) * e + .85, Math.cos(a) * e) + p.rr(-.5, .5), L = p.rr(66, 100), dx = Math.cos(an), dy = Math.sin(an), x = x0 - dx * L * .5, y = y0 - dy * L * .5, bend = p.rr(-16, 16), E = u => [x + dx * L * u - dy * bend * u * u, y + dy * L * u + dx * bend * u * u], g = [[], []], m = Math.ceil(L / 4.4); p.line([E(0), E(.5), E(1)], 2.4, .12 + f * .2); for (let j = 1; j <= m; j++) { const u = j / m, q = E(u), n = 15 * Math.min(1, u * 3) * (1.1 - .6 * u) * p.rr(.8, 1.15); for (const z of [1, -1]) { const b = an + z * p.rr(.75, 1.05); g[u > .55 ? 1 : 0].push([q[0], q[1], q[0] + Math.cos(b) * n, q[1] + Math.sin(b) * n]); } } g.forEach((q, w) => { if (q.length) p.needles(q, 2.7, .14 + f * .5 + w * .1 + p.rr(-.05, .05)); }); } },
    moss: p => { for (let k = 0; k < 96; k++) { const x = 256 + p.rr(-1, 1) * p.rr(90, 226), L = p.rr(170, 500) * (1 - Math.abs(x - 256) / 360), f = k / 96, y0 = 4 + p.r() * p.r() * 150 + Math.abs(x - 256) * .3, q = [[x, y0]]; let y = y0, u = x, v = 0; while (y < L) { y += 13; v = v * .8 + p.rr(-2.6, 2.6); u += v; q.push([u, y]); if (p.r() < .2) p.line([[u, y], [u + p.rr(-10, 10), y + 12], [u + p.rr(-22, 22), y + p.rr(18, 40)]], 2, .3 + f * .4); } p.line(q, p.rr(2.2, 4.2), .24 + f * .5 + p.rr(-.08, .08)); } },
    /* thorn tree: feathers of tiny leaflets along thin stalks */
    acacia: p => { const R = []; for (let k = 0; k < 92; k++) { const a = k * 2.39996, d = Math.sqrt((k * 37 % 92 + .5) / 92); R.push([256 + Math.cos(a) * d * 196, 258 + Math.sin(a) * d * 184, a, d, k / 92]); }
      for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + p.rr(-.3, .3); p.line([[256, 420], [256 + Math.cos(a) * 80, 300 + Math.sin(a) * 50], [256 + Math.cos(a) * 190, 256 + Math.sin(a) * 160]], 4, .14); }
      for (const [x, y, a, d, f] of R) { const b = Math.atan2(Math.sin(a) * d - .25, Math.cos(a) * d) + p.rr(-.6, .6), L = p.rr(58, 88), dx = Math.cos(b), dy = Math.sin(b), v = .2 + f * .46, x0 = x - dx * L * .4, y0 = y - dy * L * .4; p.line([[x0, y0], [x0 + dx * L, y0 + dy * L]], 2, v * .7); for (let j = 1; j < 10; j++) for (const s of [1, -1]) p.leaf(OVAL, x0 + dx * L * j / 9, y0 + dy * L * j / 9, p.rr(12, 17) * (1.15 - j * .045), b - Math.PI / 2 + s * p.rr(.85, 1.15), v + p.rr(-.07, .07), 1.05, 1); } },
    bamboo: p => { for (let k = 0; k < 9; k++) { const a = (k / 8 - .5) * 2.7; p.line([[256, 300], [256 + Math.sin(a) * 90, 190], [256 + Math.sin(a) * 200, 150 + Math.abs(a) * 120]], 3.4, .2); } cluster(p, { n: 74, R: 196, len: 128, shape: LANCE, round: 1, wide: 1.25, hang: 1.05 }); },
    /* one whole frond from its stalk at the bottom to its tip at the top */
    palm: p => { for (const back of [1, 0]) for (let i = 0; i < 34; i++) for (const s of [1, -1]) { const t = (i + .5 + (s > 0 ? .25 : 0)) / 34, y = M.lerp(470, 78, t), L = (back ? 190 : 208) * Math.pow(Math.sin(Math.PI * Math.min(1, .17 + t * .77)), .62) * p.rr(.86, 1.08), a = M.lerp(1.28, .42, t) + p.rr(-.07, .07) + back * .12; p.leaf(LANCE, 256, y, L, Math.PI - s * a - (s > 0 ? 0 : 0), (back ? .16 : .4) + p.rr(-.08, .08) + t * .1, .62, 1); } p.line([[256, 510], [256, 250], [256, 74]], 7, .62); },
    /* one leaf as large as a door, torn by the wind */
    banana: p => { p.leaf(PADDLE, 256, 508, 500, Math.PI, .42, 1.6, 1); for (let i = 0; i < 30; i++) for (const s of [1, -1]) { const y = M.lerp(470, 40, i / 30); p.line([[256, y], [256 + s * 90, y - 26], [256 + s * 210, y - 34]], 2.4, .3 + (i % 3) * .07, 1); } p.line([[256, 510], [256, 250], [256, 14]], 9, .74); for (let i = 0; i < 9; i++) { const s = p.r() < .5 ? 1 : -1, y = p.rr(90, 430), d = p.rr(60, 130), w = p.rr(5, 15); p.tear([[256 + s * 245, y - 42 - w], [256 + s * (245 - d), y - 34 + d * .1], [256 + s * 245, y - 42 + w]]); }
      for (const s of [1, -1]) for (const y of [0]) p.tear([[256 + s * 250, y], [256 + s * 250, 512], [256 + s * 249, 512], [256 + s * 249, y]]); },
    sage: p => { for (let k = 0; k < 13; k++) { const a = (k / 12 - .5) * 2.3; p.line([[256, 500], [256 + Math.sin(a) * 90, 470 - Math.cos(a) * 140], [256 + Math.sin(a) * 195, 440 - Math.cos(a) * 370]], 4, .22); } cluster(p, { n: 230, R: 216, len: 50, shape: NARROW, round: 1, wide: 1.5, hang: -.9 }); }
  };

  /* returns {w, h, levels}: one byte array per size, light and leaf in turn */
  HM.paintLeaves = k => {
    const C = HM.leafCells, K = 512 * k, w = C.cols * K, h = C.rows * K, mk = () => { const c = root.document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); }, S = mk(), A = mk();
    S.fillStyle = '#6e6e6e'; S.fillRect(0, 0, w, h); A.fillStyle = '#000'; A.fillRect(0, 0, w, h);
    C.names.forEach((n, i) => { const x = i % C.cols, y = Math.floor(i / C.cols); for (const g of [S, A]) { g.save(); g.beginPath(); g.rect(x * K, y * K, K, K); g.clip(); g.translate(x * K, y * K); g.scale(k, k); } PAINT[n](painter(S, A, M.rng(500 + i))); S.restore(); A.restore(); });
    /* the spot that trunks and branches use: all there, neither light nor dark */
    const e = 26 * k; S.fillStyle = '#808080'; S.fillRect(w - e, h - e, e, e); A.fillStyle = '#fff'; A.fillRect(w - e, h - e, e, e);
    const s = S.getImageData(0, 0, w, h).data, a = A.getImageData(0, 0, w, h).data; let W = w, H = h, cur = new Uint8Array(w * h * 2); for (let i = 0, n = w * h; i < n; i++) { cur[i * 2] = s[i * 4]; cur[i * 2 + 1] = a[i * 4]; }
    /* smaller copies for far away. Leaves would thin out as they blur together, so each cell is topped up until it covers as much as it did at full size */
    const cover = (d, W, H, i, k) => { const cw = W / C.cols, ch = H / C.rows, x0 = Math.floor(i % C.cols * cw), y0 = Math.floor(Math.floor(i / C.cols) * ch), x1 = Math.max(x0 + 1, Math.floor(x0 + cw)), y1 = Math.max(y0 + 1, Math.floor(y0 + ch)); let n = 0, q = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { q++; if (d[(y * W + x) * 2 + 1] * k >= 127.5) n++; } return n / q; };
    const full = C.names.map((n, i) => cover(cur, w, h, i, 1)), levels = [cur];
    let raw = cur; while (W > 1 || H > 1) {
      const W2 = Math.max(1, W >> 1), H2 = Math.max(1, H >> 1), nx = new Uint8Array(W2 * H2 * 2), sx = W > 1 ? 1 : 0, sy = H > 1 ? 1 : 0;
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { let l = 0, c = 0, g = 0; for (let j = 0; j <= sy; j++) for (let i = 0; i <= sx; i++) { const o = ((y * 2 * (H > 1 ? 1 : 0) + j) * W + x * 2 * (W > 1 ? 1 : 0) + i) * 2, q = raw[o + 1]; l += raw[o] * (q + 1); g += q + 1; c += q; } nx[(y * W2 + x) * 2] = l / g; nx[(y * W2 + x) * 2 + 1] = c / ((1 + sx) * (1 + sy)); }
      const out = new Uint8Array(nx); if (W2 >= C.cols * 4) C.names.forEach((n, i) => { let lo = .4, hi = 6; for (let q = 0; q < 12; q++) { const m = (lo + hi) / 2; if (cover(nx, W2, H2, i, m) < full[i]) lo = m; else hi = m; } const cw = W2 / C.cols, ch = H2 / C.rows, x0 = i % C.cols * cw, y0 = Math.floor(i / C.cols) * ch; for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) { const o = (y * W2 + x) * 2 + 1; out[o] = Math.min(255, nx[o] * hi); } });
      levels.push(out); raw = nx; W = W2; H = H2;
    }
    return { w, h, levels, cover: full };
  };
})(typeof window !== 'undefined' ? window : globalThis);
