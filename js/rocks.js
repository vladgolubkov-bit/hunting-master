/* Hunting Master: stone. Rocks are cut in code the way weather and hammers cut them: a lump is given as a distance
   function (planes that split it, layers, joints, worn places), and mould() turns that into a mesh. Also the blocks of the
   old temple, pillars of basalt, standing stones and the stone tigers. shaders.js gives all of them their grain. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, TAU = Math.PI * 2, G = HM.grow, MB = HM.MB, hx = M.hex, mix = M.mix3, { VEG, shade } = G, sm = M.smooth, hyp = Math.hypot;
  const K = HM.stone = {};

  /* ---------------- noise in three dimensions, -1 to 1 ---------------- */
  const TB = new Float32Array(4096); { const r = M.rng(9173); for (let i = 0; i < 4096; i++) TB[i] = r() * 2 - 1; }
  const at3 = (a, b, c) => TB[(Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & 4095];
  function n3(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w);
    const a = at3(i, j, k), b = at3(i, j + 1, k), c = at3(i, j, k + 1), d = at3(i, j + 1, k + 1), p = a + (at3(i + 1, j, k) - a) * u, q = b + (at3(i + 1, j + 1, k) - b) * u, s = c + (at3(i + 1, j, k + 1) - c) * u, t = d + (at3(i + 1, j + 1, k + 1) - d) * u, e = p + (q - p) * v, f = s + (t - s) * v;
    return e + (f - e) * w;
  }
  const fbm3 = (x, y, z, o) => { let a = .55, s = 0; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.3; z = z * 2.03 + 5.7; a *= .5; } return s; };
  const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; }, smin = (a, b, k) => -smax(-a, -b, k);

  /* ---------------- from a distance function to a mesh ----------------
     One corner goes into every small cube the surface runs through, to the spot where the faces that pass through it meet, so that
     edges stay crisp (dual contouring). f(x, y, z) is below zero inside. lo, hi: the box, h: the size of a cube, o.cut: nothing is drawn below that height (or where it says yes),
     o.col(p, n, open, edge): the colour there; open 1 to 0 in a cleft, edge above zero on a ridge and below it in a groove. o.uv(p, n): where on the picture of signs. o.even: nobody asks for edge.
     Comes back as two meshes, the second with cubes twice as large. Each corner of the first knows where it goes as one turns into the other */
  const DY = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], EDGE = [[0, 1, 0], [2, 3, 0], [4, 5, 0], [6, 7, 0], [0, 2, 1], [1, 3, 1], [4, 6, 1], [5, 7, 1], [0, 4, 2], [1, 5, 2], [2, 6, 2], [3, 7, 2]];
  function mould(f, lo, hi, h, o) {
    const B = 4, [nx, ny, nz] = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h / B) * B), X = nx + 1, Y = ny + 1, V = new Float32Array(X * Y * (nz + 1)), had = new Uint8Array(V.length), R = h * 2 * Math.sqrt(3) * (o.slack || 1.35), on = [];
    const at = (i, j, k) => (k * Y + j) * X + i;
    for (let c = 0; c < nz; c += B) for (let b = 0; b < ny; b += B) for (let a = 0; a < nx; a += B) {
      const d = f(lo[0] + (a + 2) * h, lo[1] + (b + 2) * h, lo[2] + (c + 2) * h), far = Math.abs(d) > R; if (!far) on.push([a, b, c]);
      for (let k = c; k <= c + B; k++) for (let j = b; j <= b + B; j++) for (let i = a; i <= a + B; i++) { const q = at(i, j, k); if (far) { if (!had[q]) V[q] = d < 0 ? -1 : 1; } else if (!had[q]) { had[q] = 1; V[q] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); } }
    }
    const S = [1, X, X * Y];
    const level = s => {
      const cx = nx / s, cy = ny / s, cz = nz / s, id = new Int32Array(cx * cy * cz).fill(-1), P = [], N = [], I = [], E = new Map(), e = h * s * .22, A = new Float64Array(6), b = new Float64Array(3);
      const meet = (i, j, k, a) => {      /* where the surface crosses the edge that leaves a grid point along an axis, and which way it faces there */
        const key = at(i, j, k) * 3 + a; let c = E.get(key); if (c) return c; const q = at(i, j, k), v0 = V[q], v1 = V[q + S[a] * s], p = [lo[0] + i * h, lo[1] + j * h, lo[2] + k * h]; p[a] += M.clamp(v0 / (v0 - v1), 0, 1) * h * s;
        const [x, y, z] = p, k0 = f(x + e, y - e, z - e), k1 = f(x - e, y - e, z + e), k2 = f(x - e, y + e, z - e), k3 = f(x + e, y + e, z + e), gx = k0 - k1 - k2 + k3, gy = -k0 - k1 + k2 + k3, gz = -k0 + k1 - k2 + k3, l = hyp(gx, gy, gz) || 1;
        c = [x, y, z, gx / l, gy / l, gz / l, v0 < 0]; E.set(key, c); return c;
      };
      for (const [a0, b0, c0] of on) for (let k = c0; k < c0 + B; k += s) for (let j = b0; j < b0 + B; j += s) for (let i = a0; i < a0 + B; i += s) {
        let m = 0; for (let q = 0; q < 8; q++) if (V[at(i + DY[q][0] * s, j + DY[q][1] * s, k + DY[q][2] * s)] < 0) m |= 1 << q; if (!m || m === 255) continue;
        let n = 0, x = 0, y = 0, z = 0, u = 0, v = 0, w = 0; const L = []; for (const [p, q, a] of EDGE) if ((m >> p & 1) !== (m >> q & 1)) { const d = DY[p], c = meet(i + d[0] * s, j + d[1] * s, k + d[2] * s, a); L.push(c); n++; x += c[0]; y += c[1]; z += c[2]; u += c[3]; v += c[4]; w += c[5]; }
        x /= n; y /= n; z /= n; A.fill(0); b.fill(0); for (const c of L) { const d = c[3] * (c[0] - x) + c[4] * (c[1] - y) + c[5] * (c[2] - z); A[0] += c[3] * c[3]; A[1] += c[3] * c[4]; A[2] += c[3] * c[5]; A[3] += c[4] * c[4]; A[4] += c[4] * c[5]; A[5] += c[5] * c[5]; b[0] += c[3] * d; b[1] += c[4] * d; b[2] += c[5] * d; }
        const t = .12 * n * .5; A[0] += t; A[3] += t; A[5] += t; const c00 = A[3] * A[5] - A[4] * A[4], c01 = A[2] * A[4] - A[1] * A[5], c02 = A[1] * A[4] - A[2] * A[3], D = A[0] * c00 + A[1] * c01 + A[2] * c02, lim = h * s * .62, cl = (g, q, o) => M.clamp(g + q, o - lim * .2, o + h * s + lim * .2);
        x = cl(x, (c00 * b[0] + c01 * b[1] + c02 * b[2]) / D, lo[0] + i * h); y = cl(y, (c01 * b[0] + (A[0] * A[5] - A[2] * A[2]) * b[1] + (A[1] * A[2] - A[0] * A[4]) * b[2]) / D, lo[1] + j * h); z = cl(z, (c02 * b[0] + (A[1] * A[2] - A[0] * A[4]) * b[1] + (A[0] * A[3] - A[1] * A[1]) * b[2]) / D, lo[2] + k * h);
        const l = hyp(u, v, w) || 1; id[(k / s * cy + j / s) * cx + i / s] = P.length / 3; P.push(x, y, z); N.push(u / l, v / l, w / l);
      }
      const c0 = o.cut === undefined ? -1e9 : o.cut, cut = typeof c0 === 'function' ? q => c0(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]) : q => P[q * 3 + 1] < c0;
      for (const [key, c] of E) {
        const a = key % 3, q = (key - a) / 3, i = q % X / s, j = Math.floor(q / X) % Y / s, k = Math.floor(q / X / Y) / s, u = a === 0 ? [0, 1, 0] : a === 1 ? [0, 0, 1] : [1, 0, 0], v = a === 0 ? [0, 0, 1] : a === 1 ? [1, 0, 0] : [0, 1, 0], g = [];
        for (const [d, e] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const x = i - u[0] * d - v[0] * e, y = j - u[1] * d - v[1] * e, z = k - u[2] * d - v[2] * e; g.push(x < 0 || y < 0 || z < 0 || x >= cx || y >= cy || z >= cz ? -1 : id[(z * cy + y) * cx + x]); }
        if (g.some(x => x < 0) || g.every(cut)) continue; if (!c[6]) g.reverse();
        /* the shorter diagonal */
        const d2 = (p, q) => (P[p * 3] - P[q * 3]) ** 2 + (P[p * 3 + 1] - P[q * 3 + 1]) ** 2 + (P[p * 3 + 2] - P[q * 3 + 2]) ** 2; if (d2(g[0], g[2]) <= d2(g[1], g[3])) I.push(g[0], g[1], g[2], g[0], g[2], g[3]); else I.push(g[1], g[2], g[3], g[1], g[3], g[0]);
      }
      return { id, cx, cy, cz, P, N, I };
    };
    const fine = level(1), low = o.one ? null : level(2), g = (x, y, z) => Math.min(f(x, y, z), y - (o.floor === undefined ? 0 : o.floor) + .03);
    const finish = (m, size, to) => {
      const used = new Int32Array(m.P.length / 3).fill(-1); let n = 0; for (const i of m.I) if (used[i] < 0) used[i] = n++;
      const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), mor = to ? new Float32Array(n * 3) : null, uv = o.uv ? new Uint16Array(n * 2) : null, e = size * .8;
      for (let q = 0; q < used.length; q++) {
        const k = used[q]; if (k < 0) continue; const x = m.P[q * 3], y = m.P[q * 3 + 1], z = m.P[q * 3 + 2], a = m.N[q * 3], b = m.N[q * 3 + 1], c = m.N[q * 3 + 2];
        let shut = 0; for (let i = 1, w = .5; i < 5; i++, w *= .62) { const d = i * (o.reach || .11); shut += Math.max(0, d - Math.max(0, g(x + a * d, y + b * d, z + c * d))) / d * w; }
        const edge = o.even ? 0 : (f(x + e, y, z) + f(x - e, y, z) + f(x, y + e, z) + f(x, y - e, z) + f(x, y, z + e) + f(x, y, z - e)) / 6 / e - f(x, y, z) / e, p = [x, y, z], r = o.col(p, [a, b, c], 1 - M.sat(shut * .8), edge);
        pos.set(p, k * 3); nor[k * 4] = a * 127; nor[k * 4 + 1] = b * 127; nor[k * 4 + 2] = c * 127; nor[k * 4 + 3] = (r[3] || 0) * 63; for (let i = 0; i < 3; i++) col[k * 4 + i] = M.sat(r[i]) * 255;
        if (uv) { const t = o.uv(p, [a, b, c]); uv[k * 2] = M.sat(t[0]) * 65535; uv[k * 2 + 1] = M.sat(t[1]) * 65535; }
        if (to) mor.set(p, k * 3);
      }
      if (to) for (let k = 0; k < m.cz; k++) for (let j = 0; j < m.cy; j++) for (let i = 0; i < m.cx; i++) { const q = m.id[(k * m.cy + j) * m.cx + i], v = q < 0 ? -1 : used[q]; if (v < 0) continue; const t = to.id[((k >> 1) * to.cy + (j >> 1)) * to.cx + (i >> 1)]; if (t >= 0) mor.set([to.P[t * 3], to.P[t * 3 + 1], to.P[t * 3 + 2]], v * 3); }
      const idx = n > 65535 ? new Uint32Array(m.I.length) : new Uint16Array(m.I.length); m.I.forEach((v, i) => { idx[i] = used[v]; });
      return { pos, nor, col, bon: null, mor, uv, idx, solid: idx.length, shade: idx.length };
    };
    return o.one ? [finish(fine, h, null)] : [finish(fine, h, low), finish(low, h * 2, null)];
  }
  K.mould = mould; K.n3 = n3; K.fbm3 = fbm3; K.smax = smax; K.smin = smin;

  /* ---------------- what a rock is made of ---------------- */
  /* A lump split along n flat faces. s: half its width, height and depth, o.soft: how round its edges are worn, o.deep: how far the faces cut in,
     o.foot: how much its sides may draw in towards the ground (-1 all the way round, 0 not at all). o.top: a flat face on top, at that share of its height */
  function split(r, s, o) {
    const n = o.n || 15, P = new Float64Array(n * 4);
    const low = o.foot === undefined ? -.22 : o.foot; for (let k = 0; k < n; k++) { const u = M.clamp(1 - (1 - low) * (k + .5) / n + (r() - .5) * .3, low, 1), a = k * 2.39996 + (r() - .5) * 1.1, q = Math.sqrt(1 - u * u), d = [Math.cos(a) * q, u, Math.sin(a) * q]; P.set([...d, hyp(d[0] * s[0], d[1] * s[1], d[2] * s[2]) * (1 - (o.deep || .3) * r())], k * 4); }
    if (o.top) { const a = r() * TAU, t = .1 * r(); P.set([Math.cos(a) * t, Math.sqrt(1 - t * t), Math.sin(a) * t, s[1] * o.top], 0); }
    const k0 = o.soft || .08, c = o.at || [0, 0, 0], tone = Array.from({ length: n }, () => .9 + r() * .2);
    const f = (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; let m = -1e9; for (let i = 0; i < P.length; i += 4) { const v = P[i] * x + P[i + 1] * y + P[i + 2] * z - P[i + 3]; if (v > m - k0) m = m > v - k0 ? smax(m, v, k0) : v; } return m; };
    /* every face has its own shade, as if each had split at another time */
    f.tone = (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; let m = -1e9, q = 0; for (let i = 0; i < P.length; i += 4) { const v = P[i] * x + P[i + 1] * y + P[i + 2] * z - P[i + 3]; if (v > m) { m = v; q = i / 4; } } return tone[q]; };
    return f;
  }
  /* A natural stone, or a few that lie together. o.parts: [x, z, width, height, depth, how deep it sits, faces, how far off the ground] of each, o.a, o.b: its light and dark colour,
     o.rough: how uneven, o.wave: how many bumps to a meter, o.strata: [thickness of a layer, how far layers stick out], o.joint: how many clefts run through it, o.cell: size of the cubes */
  let alone = false;
  function rock(seed, o) {
    /* on a slope: only the large one of a group, grown on below so that the hillside can close around it */
    if (alone) { const p = o.parts[0]; o = Object.assign({}, o, { parts: [p], cut: Math.min(o.cut === undefined ? -.3 : o.cut, -p[3] * 1.15) }); }
    const r = M.rng(seed), A = hx(o.a), B = hx(o.b), mid = p => p[3] * (1 - 2 * (p[5] === undefined ? .22 : p[5])) + (p[7] || 0), T = o.parts.map(p => split(r, [p[2], p[3], p[4]], Object.assign({}, o, { at: [p[0], mid(p), p[1]], soft: (o.soft || .1) * Math.min(1, p[2] * 1.2), n: p[6] || o.n, foot: p[7] ? -1 : o.foot }))), C = o.parts.map(p => [p[0], mid(p), p[1], hyp(p[2], p[3], p[4]) * 1.05]);
    const J = Array.from({ length: o.joint || 0 }, (_, i) => { const a = i * 2.1 + r() * 1.2, u = i % 2 ? .15 + r() * .3 : 1.2 + r() * .4, q = o.parts[0]; return [Math.cos(a) * Math.cos(u), Math.sin(u), Math.sin(a) * Math.cos(u), (r() - .5) * q[2] * .7, C[0][1] + (r() - .5) * q[3] * .5]; });
    const am = o.rough === undefined ? .07 : o.rough, fr = o.wave || 1.1, st = o.strata, jw = o.cell * .9, off = seed * 1.37;
    const f = (x, y, z) => {
      let sx = x, sz = z; if (st) { const q = y / st[0] + .35 * n3(x * .5 + off, y * .2, z * .5), i = Math.floor(q), t = q - i, k = TB[(i * 7919 + seed) & 4095] * st[1], k2 = TB[((i + 1) * 7919 + seed) & 4095] * st[1], e = 1 + k + (k2 - k) * sm(.74, 1, t) - st[1] * .5 * sm(.86, 1, t) * sm(1.2, 1, t); sx /= e; sz /= e; }
      let d = 1e9; for (let i = 0; i < T.length; i++) { const c = C[i], far = hyp(x - c[0], y - c[1], z - c[2]) - c[3]; if (far > d) continue; d = far > .6 ? Math.min(d, far) : smin(d, T[i](sx, y, sz), .04); }
      if (d > .7 || d < -.9) return d;
      for (const j of J) { const q = Math.abs(j[0] * (x - j[3]) + j[1] * (y - j[4]) + j[2] * z + .12 * n3(x * 1.3, y * 1.3 + 9, z * 1.3)); if (q < jw) d += (1 - q / jw) * o.cell * .85; }
      return d - am * (fbm3(x * fr + off, y * fr, z * fr, 3) + (o.bite ? o.bite * Math.min(0, n3(x * fr * .6 + 3, y * fr * .6 + off, z * fr * .6) + .25) : 0));
    };
    let w = 0, hh = 0, dd = 0; /* its corners reach further out than the egg it was split from: the box has to hold them all, or a side would be left open */
    o.parts.forEach(p => { w = Math.max(w, Math.abs(p[0]) + p[2] * 1.35); dd = Math.max(dd, Math.abs(p[1]) + p[4] * 1.35); hh = Math.max(hh, mid(p) + p[3] * (p[7] ? 1.25 : 1.08)); }); const e = am * 1.6 + .1 + (st ? st[1] * w : 0), cut = o.cut === undefined ? -.3 : o.cut;
    return mould(f, [-w - e, Math.max(cut - o.cell * 2, o.parts.every(p => p[7]) ? Math.min(...o.parts.map(p => mid(p) - p[3] * 1.4)) - e : -99), -dd - e], [w + e, hh + e, dd + e], o.cell, { cut, reach: o.reach || o.cell * .9, col(p, n, open, edge) {
      let t = 1; for (let i = 0, m = 1e9; i < T.length; i++) { const v = T[i](p[0], p[1], p[2]); if (v < m) { m = v; t = T[i].tone(p[0], p[1], p[2]); } }
      const k = M.sat(.5 + .75 * fbm3(p[0] * .9 + off, p[1] * .9, p[2] * .9, 2) + (o.band ? o.band * Math.sin(p[1] * 5.3 + 1.4 * n3(p[0] * .6, p[1], p[2] * .6)) : 0));
      return o.paint ? o.paint(p, n, open, edge, mix(B, A, k), t) : shade(mix(B, A, k), t * (.5 + .5 * open) * (1 + M.clamp(edge * 1.1, -.22, .2)));
    } });
  }
  K.split = split; K.rock = rock;
  /* how far a mesh reaches, for deciding whether it is in sight */
  K.size = l => { let r = 0, h = 0; for (let i = 0; i < l.pos.length; i += 3) { r = Math.max(r, hyp(l.pos[i], l.pos[i + 2])); h = Math.max(h, l.pos[i + 1]); } return { r: r + .05, h: h + .05 }; };
  /* an entry for the list of plants and rocks. skin: [which grain, tiles a meter, depth of the grain, how much grows or lies on top], over: its colour, wear: [spots of lichen, bands, streaks of rain, damp foot] */
  K.entry = (lods, skin, over, wear, more) => Object.assign({ lods }, K.size(lods[0]), { mat: [.35, .05, .25, 0], skin: new Float32Array(skin), over: new Float32Array(M.lin(over || '#808080')), wear: new Float32Array(wear || [0, 0, 0, .5]) }, more);

  /* A stone is open below, where nobody looks. On a slope one would look: there its open rim goes on, straight down and a little inwards, so that it stands
     in the hillside instead of over it. deep: how far. world.js then sinks each stone until all of its rim is in the ground, see foot() in mesh.js */
  function hem(l, deep) {
    const n = l.pos.length / 3, E = new Map(), at = new Map(), I = Array.from(l.idx);
    for (let i = 0; i < l.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = l.idx[i + k], b = l.idx[i + (k + 1) % 3]; if (!E.delete(b * n + a)) E.set(a * n + b, [a, b]); }
    const down = v => { if (!at.has(v)) at.set(v, n + at.size); return at.get(v); };
    for (const [a, b] of E.values()) { const c = down(a), d = down(b); I.push(b, a, c, b, c, d); }
    const m = n + at.size, grow = (a, w) => { if (!a) return a; const o = new a.constructor(m * w); o.set(a); return o; }, pos = grow(l.pos, 3), nor = grow(l.nor, 4), col = grow(l.col, 4), mor = grow(l.mor, 3), uv = grow(l.uv, 2);
    for (const [v, w] of at) {
      let x = l.nor[v * 4], z = l.nor[v * 4 + 2]; const q = hyp(x, z) || 1, t = deep * .12; x /= q; z /= q;
      for (const a of [pos, mor]) if (a) { a[w * 3] = a[v * 3] - x * t; a[w * 3 + 1] = a[v * 3 + 1] - deep; a[w * 3 + 2] = a[v * 3 + 2] - z * t; }
      nor[w * 4] = x * 126; nor[w * 4 + 1] = -15; nor[w * 4 + 2] = z * 126; nor[w * 4 + 3] = l.nor[v * 4 + 3]; for (let i = 0; i < 3; i++) col[w * 4 + i] = l.col[v * 4 + i] * .86; if (uv) { uv[w * 2] = uv[v * 2]; uv[w * 2 + 1] = uv[v * 2 + 1]; }
    }
    const idx = m > 65535 ? new Uint32Array(I) : new Uint16Array(I); return Object.assign({}, l, { pos, nor, col, mor, uv, idx, solid: idx.length, shade: idx.length });
  }
  K.hem = (d, deep) => { d.lods = d.lods.map(l => hem(l, deep)); return d; };

  /* ---------------- rocks that lie about ---------------- */
  /* Some kinds come in several shapes. world.js hands them out by place */
  const vary = K.vary = {}, solo = K.solo = {};
  /* Most come in groups, a large one with small ones at its foot. Those suit flat ground. one: for a hillside there are also shapes that stand alone, see world.js */
  const set = (kind, list, make, one) => {
    if (one) solo[kind] = list.slice(0, 2).map((q, i) => { const name = kind + 'S' + (i ? i + 1 : ''); VEG[name] = () => { alone = true; try { const d = make(...q); return K.hem(d, d.r * .36); } finally { alone = false; } }; return name; });
    vary[kind] = list.map((q, i) => { const name = kind + (i ? i + 1 : ''); VEG[name] = () => { const d = make(...q); return d.hem === 0 ? d : K.hem(d, d.hem || .25 + d.r * .3); }; return name; }); };
  /* fieldstones: one large and one or two small ones beside it. k: [width, height, depth, side and side of the small ones, how many] */
  const few = (seed, k, o) => rock(seed, Object.assign({ cell: .17, n: 14, deep: .34, soft: .09, rough: .07, wave: 1.5, parts: [[0, 0, .95 * k[0], .6 * k[1], .8 * k[2], .16], [1.12 * k[3], .5 * k[4], .34, .25, .3, .2, 10], [-.72 * k[4], 1.02 * k[3], .24, .18, .26, .2, 9]].slice(0, k[5]) }, o));
  const SETS = [[1, 1, 1, 1, 1, 3], [1.12, .78, 1, -1, 1, 2], [.82, 1.28, .95, 1, -1, 2]], GREY = { a: '#92958d', b: '#6a6e69' };
  set('rock', SETS.map((k, i) => [131 + i * 3, k]), (seed, k) => K.entry(few(seed, k, GREY), [0, .42, 1, .3], '#5d6b36', [.75, 0, .3, .8], { near: 40, far: 175 }), 1);
  /* a boulder the ice left behind: split faces, and the pieces that came off it at its foot */
  const lone = (seed, k, o) => rock(seed, Object.assign({ cell: .25, n: 20, deep: .34, soft: .11, rough: .14, wave: .8, bite: .9, cut: -.9, parts: [[0, 0, 2.3 * k[0], 1.55 * k[1], 2 * k[2], .12], [2.3 * k[3], 1.05 * k[4], .74, .54, .6, .18, 11], [-1.9 * k[4], 1.75 * k[3], .5, .36, .52, .18, 10], [1.3 * k[4], -2.1 * k[3], .42, .3, .38, .2, 9]] }, o));
  const BIG = [[1, 1, 1, 1, 1], [.92, 1.16, 1.05, -1, 1]];
  set('boulder', BIG.map((k, i) => [137 + i * 4, k]), (seed, k) => K.entry(lone(seed, k, GREY), [0, .3, 1.15, .42], '#57672f', [.8, 0, .45, .7], { near: 74 }), 1);
  /* the canyon: sandstone that breaks along its layers */
  const RED = { a: '#e0996a', b: '#b56a45' };
  set('redrock', [[139, [1.25, .95, 1, 1, 1, 3]], [145, [1.1, 1.3, .95, -1, 1, 2]], [148, [1.3, .8, 1.15, 1, -1, 2]]], (seed, k) => K.entry(few(seed, k, Object.assign({ strata: [.23, .13], soft: .06, deep: .26, n: 12, top: .72 }, RED)), [2, .4, 1, .16], '#d9aa78', [.1, .6, .2, .3], { near: 44, far: 190 }), 1);
  function hoodoo(seed, k) {
    const r = M.rng(seed), A = hx(RED.a), B = hx('#a5583a'), C = hx('#ecb98a'), cap = split(r, [1.55 * k, .8, 1.4 * k], { n: 16, deep: .22, soft: .12, at: [.12, 7.6, 0], foot: -1, top: .62 }), R = t => M.lerp(1.75, .7, Math.pow(M.sat(t), .6)) * k, o1 = seed * 1.3;
    const wide = y => { const q = y / .52 + .2 * n3(y * .3, seed, 0), i = Math.floor(q), t = q - i, a = TB[(i * 7919 + seed) & 4095], b = TB[((i + 1) * 7919 + seed) & 4095]; return 1 + .17 * (a + (b - a) * sm(.7, 1, t)) - .09 * sm(.84, 1, t) * sm(1.16, 1, t); };
    const f = (x, y, z) => { const t = y / 7.2, X = x - Math.sin(y * 1.1 + seed) * .12, Z = z - Math.cos(y * .9) * .12, a = hyp(X, Z), e = R(t) * wide(y); return smin(Math.max(a - e - .16 * k * n3(X / (a + .3) * 1.7 + o1, y * .35, Z / (a + .3) * 1.7), y - 7.2), cap(x, y, z), .18) - .1 * fbm3(x * 1.1 + o1, y * 1.3, z * 1.1, 3); };
    return mould(f, [-2.5, -.9, -2.5], [2.5, 8.9, 2.5], .3, { cut: -.5, reach: .3, col: (p, n, open, edge) => shade(mix(mix(B, A, M.sat(.5 + .5 * Math.sin(p[1] * 2.9 + 1.2 * n3(p[0] * .5, p[1] * .6, p[2] * .5)))), C, .5 * sm(.3, .8, n3(3, p[1] * 1.7, seed))), (.52 + .5 * open) * (1 + M.clamp(edge, -.25, .2)) * (p[1] > 7.2 ? .86 : 1)) });
  }
  set('hoodoo', [[149, 1], [152, .86]], (seed, k) => K.entry(hoodoo(seed, k), [2, .3, 1.1, .1], '#d09a68', [.06, .9, .4, .3], { near: 84 }));
  /* the mountain tour: dark splintered rock that stands on end */
  set('icerock', [[151, [1.45, 1.55, 1.25, 1, 1]], [155, [1.2, 1.95, 1.3, -1, 1]]], (seed, k) => K.entry(rock(seed, { a: '#8793a1', b: '#566170', cell: .21, n: 15, deep: .42, soft: .06, rough: .1, wave: 1, parts: [[0, 0, k[0], k[1], k[2], .2], [1.25 * k[3], .6, .62, .8, .55, .2, 11], [-.9 * k[3], .95, .42, .42, .4, .2, 9]] }), [1, .34, 1.15, 0], '#808080', [.25, 0, .3, .5], { near: 62 }), 1);

  /* ---------------- savanna: old granite, rounded by sun and rain ---------------- */
  const SUN = { a: '#ab8f77', b: '#7c6755' };
  /* Great round boulders, whole all the way round: they lie half in the hillside, and where the hill falls away one sees their underside. world.js lets each of them
     down until a given share of it is in the ground */
  set('kopje', [[341, [1, 1, 1]], [343, [.84, 1.2, .9]], [346, [1.2, .82, 1.04]], [349, [.94, 1.04, 1.14]]], (seed, k) => K.entry(rock(seed, Object.assign({ cell: .36, n: 15, deep: .24, soft: .7, rough: .2, wave: .55, cut: -9, parts: [[0, 0, 3.4 * k[0], 2.45 * k[1], 3 * k[2], 0, 15, .02]] }, SUN)), [0, .26, 1.05, .1], '#c9ac80', [.95, 0, .8, 0], { near: 84, hem: 0 }));
  /* a round boulder that rests on others: whole, with an underside. world.js lays it on top of whatever stands there */
  set('tor', [[361, [1, 1, 1]], [364, [1.15, .82, .95]], [367, [.86, 1.12, .9]]], (seed, k) => K.entry(rock(seed, Object.assign({ cell: .24, n: 13, deep: .2, soft: .5, rough: .15, wave: .7, cut: -1, parts: [[0, 0, 1.85 * k[0], 1.25 * k[1], 1.65 * k[2], 0, 13, .02]] }, SUN)), [0, .3, 1.05, .1], '#c9ac80', [.95, 0, .6, 0], { near: 66, hem: 0 }));
  set('granite', [[347, SETS[0]], [350, SETS[1]], [353, SETS[2]]], (seed, k) => K.entry(few(seed, k, Object.assign({ soft: .3, n: 10, deep: .22, rough: .08, wave: 1.1 }, SUN)), [0, .4, 1, .1], '#c9ac80', [.85, 0, .5, .5], { near: 42, far: 185 }), 1);
  /* ---------------- jungle: limestone under moss ---------------- */
  const LIME = { a: '#a3a88f', b: '#6f7760' }, MOSS = '#56702a';
  set('mossrock', [[521, SETS[0]], [524, SETS[1]], [527, SETS[2]]], (seed, k) => K.entry(few(seed, k, Object.assign({ soft: .16, rough: .1, wave: 1.3 }, LIME)), [3, .42, 1.1, .74], MOSS, [.3, 0, .5, .9], { near: 42, far: 185 }), 1);
  /* a cliff tooth the rain has cut flutes into */
  function crag(seed, k) {
    const r = M.rng(seed), A = hx(LIME.a), B = hx(LIME.b), T = [[0, 0, 2.1, 3.3, 1.9], [1.75 * k, .7, 1.3, 2.1, 1.25], [-1.6 * k, -.5, 1.15, 1.6, 1.2], [.3, 1.8 * k, 1, 1.15, .9]].map(q => split(r, [q[2], q[3], q[4]], { n: 17, deep: .36, soft: .14, at: [q[0], q[3] * .55, q[1]] })), o1 = seed * .77;
    const f = (x, y, z) => { let d = 1e9; for (const t of T) d = smin(d, t(x, y, z), .12); if (d > .9 || d < -1) return d; const a = Math.atan2(z, x), fl = Math.abs(Math.sin(a * 7 + 1.6 * n3(x * .5 + o1, y * .22, z * .5))); return d - .13 * fbm3(x * .9 + o1, y * .8, z * .9, 3) + .13 * sm(.45, .0, fl) * sm(4.4, 1.5, Math.abs(y - 2.2)); };
    return mould(f, [-3.6, -1.1, -3.2], [3.7, 5.7, 3.4], .3, { cut: -.9, reach: .28, col: (p, n, open, edge) => shade(mix(B, A, M.sat(.5 + .8 * fbm3(p[0] * .7 + o1, p[1] * .5, p[2] * .7, 2))), (.45 + .55 * open) * (1 + M.clamp(edge, -.25, .2))) });
  }
  set('crag', [[523, 1], [529, -1]], (seed, k) => K.entry(crag(seed, k), [1, .28, 1.2, .62], MOSS, [.3, 0, .9, .6], { near: 84 }));
  /* ---------------- steppe: what the glacier carried here ---------------- */
  const COLD = { a: '#9a9da1', b: '#666b73' };
  set('erratic', [[647, [.8, .92, .82, 1, 1]], [650, [.84, .8, .9, -1, 1]]], (seed, k) => K.entry(lone(seed, k, Object.assign({ cell: .23, soft: .2, deep: .26, rough: .11 }, COLD)), [0, .32, 1.1, .2], '#8a8350', [.95, 0, .35, .55], { near: 66 }), 1);
  set('greystone', [[653, SETS[0]], [656, SETS[1]], [659, SETS[2]]], (seed, k) => K.entry(few(seed, k, COLD), [1, .42, 1, .18], '#8a8350', [.8, 0, .2, .6], { near: 40, far: 175 }), 1);
  /* ---------------- caldera: lava that has cooled ---------------- */
  const BAS = hx('#68646a'), BAS2 = hx('#45434a'), ASH = hx('#8f867f');
  /* Basalt shrank into pillars with six sides as it cooled. rad: how many stand around the middle one. Where a side stands against the next
     pillar it is plain and dark: one only sees it through the joints. low: no worn edges, for far away */
  function basalt(seed, rad, hmin, hmax, low) {
    const DOWN = -.9 * rad, r = M.rng(seed), b = new MB(), q = .62, at = new Map(), key = (i, j) => i * 100 + j, side = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
    for (let i = -rad; i <= rad; i++) for (let j = -rad; j <= rad; j++) { const x = q * 1.732 * (i + j / 2), z = q * 1.5 * j, d = hyp(x, z); if (d > rad * q * 1.62) continue; at.set(key(i, j), { i, j, x, z, h: M.lerp(hmax, hmin, Math.pow(d / (rad * q * 1.62), 1.3)) * (.72 + r() * .5), t: .82 + r() * .36, c: r(), tx: (r() - .5) * .13, tz: (r() - .5) * .13, s: .975 + r() * .022 }); }
    for (const p of at.values()) {
      const R = q * p.s, w = low ? 0 : .06, e = low ? 0 : .055, col = shade(mix(BAS2, BAS, p.c), p.t), top = shade(mix(BAS, ASH, .35 + p.c * .5), p.t), y = (x, z) => p.h + p.tx * (x - p.x) + p.tz * (z - p.z), C = Array.from({ length: 6 }, (_, k) => { const a = k / 6 * TAU + Math.PI / 6; return [p.x + Math.cos(a) * R, p.z + Math.sin(a) * R]; }), cap = [];
      for (let k = 0; k < 6; k++) {
        const a = C[k], c = C[(k + 1) % 6], m = [(a[0] + c[0]) / 2 - p.x, (a[1] + c[1]) / 2 - p.z], l = hyp(m[0], m[1]), N = [m[0] / l, m[1] / l], P = t => [M.lerp(a[0], c[0], t), M.lerp(a[1], c[1], t)], A = P(w / .62), B = P(1 - w / .62), g = side.reduce((g, d) => { const o = at.get(key(p.i + d[0], p.j + d[1])); return o && (o.x - p.x) * N[0] + (o.z - p.z) * N[1] > q * 1.6 ? o : g; }, null), foot = g ? Math.min(g.h - .12, p.h) : DOWN;
        const mk = (v, yy, c, n) => { const i = b.v(v[0], yy, v[1], c); b.n[i * 3] = n[0]; b.n[i * 3 + 1] = n[1]; b.n[i * 3 + 2] = n[2]; return i; }, sn = [N[0], 0, N[1]], dark = shade(col, g ? .62 : .7), va = [mk(A, foot, dark, sn), mk(A, y(...A) - e, col, sn), mk(B, y(...B) - e, col, sn), mk(B, foot, dark, sn)];
        if (foot < p.h - .1) { b.t(va[0], va[1], va[2]); b.t(va[0], va[2], va[3]); }
        if (g) { const h = [mk(a, DOWN, shade(col, .3), sn), mk(a, foot, shade(col, .45), sn), mk(c, foot, shade(col, .45), sn), mk(c, DOWN, shade(col, .3), sn)]; b.t(h[0], h[1], h[2]); b.t(h[0], h[2], h[3]); }
        const I = v => [p.x + (v[0] - p.x) * (1 - e / .54), p.z + (v[1] - p.z) * (1 - e / .54)], tn = [-p.tx, 1, -p.tz], ia = I(A), ib = I(B), ta = mk(ia, y(...ia), top, tn), tb = mk(ib, y(...ib), top, tn); cap.push({ va, ta, tb });
      }
      if (!low) for (let k = 0; k < 6; k++) { const a = cap[k], c = cap[(k + 1) % 6]; b.t(a.va[1], a.ta, a.tb); b.t(a.va[1], a.tb, a.va[2]); /* the worn corner between two sides */ b.t(a.va[3], a.va[2], c.va[1]); b.t(a.va[3], c.va[1], c.va[0]); b.t(a.va[2], a.tb, c.ta); b.t(a.va[2], c.ta, c.va[1]); }
      const ring = cap.flatMap(c => low ? [c.ta] : [c.ta, c.tb]); for (let k = 1; k < ring.length - 1; k++) b.t(ring[0], ring[k + 1], ring[k]);
    }
    return b.firm().done();
  }
  const column = [3, .36, .95, .28], ash = '#7d736d', worn = [0, 0, .5, .45];
  set('basalt', [[701, 2, .7, 3.4], [704, 2, .5, 2.6], [706, 2, .9, 4.2]], (seed, n, a, c) => K.entry([basalt(seed, n, a, c), basalt(seed, n, a, c, 1)], column, ash, worn, { near: 60, hem: 0 }));
  set('basaltTall', [[709, 3, 3.5, 9.5], [712, 3, 2.6, 10.5]], (seed, n, a, c) => K.entry([basalt(seed, n, a, c), basalt(seed, n, a, c, 1)], column, ash, worn, { near: 78, hem: 0 }));
  /* lumps of lava that are still hot inside: the glow comes through the cracks (a minus sign in wear) */
  const HOT = { a: '#5a5254', b: '#383436' };
  set('cinder', [[727, SETS[0]], [730, SETS[1]], [733, SETS[2]]], (seed, k) => K.entry(few(seed, k, Object.assign({ rough: .16, wave: 2, soft: .05, deep: .4, cell: .16 }, HOT)), [1, .5, 1.3, .1], ash, [0, -1, 0, .2], { near: 42, far: 185 }), 1);
  set('cinderBig', [[736, [1, 1.1, 1, 1, 1]], [739, [.9, 1.3, 1.05, -1, 1]]], (seed, k) => K.entry(lone(seed, k, Object.assign({ rough: .26, wave: 1.1, soft: .06, deep: .42 }, HOT)), [1, .36, 1.35, .1], ash, [0, -1, 0, .2], { near: 70 }), 1);
  /* ---------------- hewn stone ---------------- */
  /* One block with worn edges: its faces are flat, its edges and corners bend the light from one face to the next. c: its middle, s: its size, o.taper: narrower on top,
     o.open: faces nobody can see (x X y Y z Z), o.tall: how much taller it will be drawn than it is here, o.joint: sides that stand close to the next block, where it is dark. It sits a little askew and no two have the same corners. low: a plain box for far away, cut from the same random numbers */
  const FACE = 'xXyYzZ';
  K.block = (b, r, c, s, col, o, low) => {
    o = o || {}; const open = o.open || '', e = Math.min(.055 + r() * .05, Math.min(s[0], s[1], s[2]) * .2), tp = o.taper || 1, j = Math.min(.03, Math.min(s[0], s[2]) * .04), q = b.xf, turn = n => q ? [q[0] * n[0] + q[4] * n[1] + q[8] * n[2], q[1] * n[0] + q[5] * n[1] + q[9] * n[2], q[2] * n[0] + q[6] * n[1] + q[10] * n[2]] : n, V = [], t = r(), w = low ? 0 : e;
    const dim = (a, g) => (o.joint || '').includes(FACE[a * 2 + (g > 0 ? 1 : 0)]) ? .3 : 1, mk = (p, n, k) => { const i = b.v(p[0], p[1], p[2], shade(col, k)), m = turn(n); b.n[i * 3] = m[0]; b.n[i * 3 + 1] = m[1]; b.n[i * 3 + 2] = m[2]; return i; };
    for (let i = 0; i < 8; i++) {
      const g = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1], u = g[1] > 0 ? tp : 1, P = [c[0] + g[0] * s[0] / 2 * u + (r() - .5) * j, c[1] + g[1] * s[1] / 2 + (r() - .5) * j * .5, c[2] + g[2] * s[2] / 2 * u + (r() - .5) * j], z = r() < .2 ? 1.9 : 1, h = w * z, H = h / (o.tall || 1), k = .94 + .08 * t;
      V.push([[P[0], P[1] - g[1] * H, P[2] - g[2] * h], [P[0] - g[0] * h, P[1], P[2] - g[2] * h], [P[0] - g[0] * h, P[1] - g[1] * H, P[2]]].map((p, a) => low ? null : mk(p, [0, 1, 2].map(x => x === a ? g[a] : 0), (g[1] < 0 ? k * .8 : k) * dim(a, g[a]))).concat([P]));
    }
    /* whichever way round its corners were named, a face looks outwards */
    const mid = b.xf ? HM.m4.pt([0, 0, 0], b.xf, c[0], c[1], c[2]) : c, out = f => { const P = f.map(i => b.p.slice(i * 3, i * 3 + 3)), u = G.add(P[1], P[0], -1), v = G.add(P[2], P[0], -1), n = G.cross(u, v); if (G.dot(n, G.add(P[0], mid, -1)) < 0) f.reverse(); b.t(f[0], f[1], f[2]); if (f.length > 3) b.t(f[0], f[2], f[3]); }, quad = (...f) => out(f);
    for (let a = 0; a < 3; a++) for (const g of [0, 1]) {
      if (open.includes(FACE[a * 2 + g])) continue; const u = (a + 1) % 3, v = (a + 2) % 3, at = (x, y) => (g << a) | (x << u) | (y << v), id = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)], n = [0, 0, 0]; n[a] = g ? 1 : -1;
      const f = low ? id.map(i => mk(V[i][3], n, (i & 2 ? 1 : .8) * dim(a, n[a]))) : id.map(i => V[i][a]); if (g) quad(f[0], f[1], f[2], f[3]); else quad(f[3], f[2], f[1], f[0]);
    }
    if (low) return b;
    for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3; for (const x of [0, 1]) for (const y of [0, 1]) { if (open.includes(FACE[u * 2 + x]) || open.includes(FACE[v * 2 + y])) continue; const i = (x << u) | (y << v), k = i | (1 << a); quad(V[i][u], V[i][v], V[k][v], V[k][u]); } }
    for (let i = 0; i < 8; i++) { const g = [i & 1, i >> 1 & 1, i >> 2 & 1]; if ([0, 1, 2].some(a => open.includes(FACE[a * 2 + g[a]]))) continue; out([V[i][0], V[i][1], V[i][2]]); }
    return b;
  };
  /* a flat carved piece with this outline, from z0 to z1, like the gable over a door */
  K.gable = (b, pts, z0, z1, col) => {
    for (const z of [z1, z0]) { const mk = b.mark(), id = pts.map(p => b.v(p[0], p[1], z, col)); for (let k = 1; k < id.length - 1; k++) if (z === Math.max(z0, z1)) b.t(id[0], id[k], id[k + 1]); else b.t(id[0], id[k + 1], id[k]); b.smooth(mk[0], mk[1]); }
    const a = Math.min(z0, z1), c = Math.max(z0, z1); pts.forEach((p, k) => { const q = pts[(k + 1) % pts.length], mk = b.mark(), id = [b.v(p[0], p[1], a, col), b.v(q[0], q[1], a, col), b.v(q[0], q[1], c, col), b.v(p[0], p[1], c, col)]; b.t(id[0], id[1], id[2]); b.t(id[0], id[2], id[3]); b.smooth(mk[0], mk[1]); });
    return b;
  };
  /* ---------------- signs cut into stone ----------------
     One picture for all of them, two numbers a point: how deep the stone is cut away, and how much red earth is left in the cut. Four tall fields with what
     the first hunters saw (upper half), and the stripes of the stone tigers (lower half: flank, then half a face). shaders.js puts them on, see sign() */
  const line = pts => { const o = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; for (let k = 1; k <= 6; k++) { const t = k / 6, u = t * t, w = u * t, q = (a, b, c, d) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * u + (3 * b - a - 3 * c + d) * w); o.push([q(a[0], b[0], c[0], d[0]), q(a[1], b[1], c[1], d[1])]); } } return o; };
  const BEAST = {
    mammoth: { body: [[8, 62], [3, 50], [6, 37], [12, 23], [20, 9], [27, 13], [32, 15], [42, 5], [58, 11], [76, 22], [89, 34], [93, 46], [92, 60], [92, 73], [82, 73], [80, 60], [70, 55], [56, 57], [47, 58], [46, 73], [35, 73], [33, 57], [27, 50], [21, 45], [16, 47], [15, 57], [13, 65], [8, 62]], more: [[[20, 42], [12, 56], [2, 61], [-7, 54], [-8, 43]], [[54, 57], [53, 63]], [[62, 56], [61, 62]], [[69, 55], [69, 60]], [[93, 42], [97, 52]]], eye: [19, 29] },
    elk: { body: [[92, 35], [84, 24], [79, 21], [71, 29], [60, 36], [42, 38], [24, 37], [17, 42], [20, 56], [15, 67], [19, 87], [24, 87], [23, 69], [31, 59], [46, 61], [57, 61], [61, 71], [61, 87], [66, 87], [67, 69], [73, 54], [80, 43], [88, 41], [92, 35]], more: [[[79, 21], [75, 8], [64, -5], [47, -12], [34, -11]], [[71, 2], [75, -13]], [[61, -7], [62, -24]], [[49, -12], [46, -28]], [[38, -11], [30, -23]], [[83, 21], [92, 7], [105, -4], [120, -8], [130, -4]], [[94, 4], [90, -11]], [[105, -4], [104, -20]], [[117, -8], [120, -24]], [[127, -5], [135, -15]]], eye: [84, 30] },
    bison: { body: [[4, 45], [7, 31], [13, 25], [23, 12], [35, 5], [50, 12], [66, 19], [84, 23], [91, 35], [88, 50], [89, 67], [81, 67], [78, 52], [62, 51], [46, 54], [43, 67], [34, 67], [31, 56], [20, 61], [12, 53], [4, 45]], more: [[[13, 25], [7, 19], [9, 11]], [[18, 21], [20, 12], [15, 6]], [[91, 32], [97, 45]], [[20, 61], [19, 67]], [[26, 58], [26, 65]]], eye: [14, 35] },
    cat: { body: [[93, 27], [87, 19], [83, 12], [78, 19], [69, 22], [59, 19], [40, 24], [24, 23], [17, 31], [20, 43], [14, 53], [18, 66], [25, 66], [25, 53], [34, 44], [49, 45], [58, 49], [58, 66], [66, 66], [67, 48], [74, 39], [82, 36], [91, 39], [85, 32], [93, 27]], more: [[[89, 31], [89, 47]], [[84, 33], [83, 46]], [[20, 26], [11, 29], [6, 22]], [[40, 24], [43, 33]], [[50, 22], [52, 33]], [[31, 24], [33, 33]]], eye: [85, 24] },
    horse: { body: [[92, 20], [86, 9], [80, 4], [72, 15], [60, 24], [40, 26], [24, 25], [17, 33], [20, 45], [12, 60], [17, 62], [27, 47], [44, 47], [58, 46], [70, 62], [75, 59], [68, 43], [78, 27], [86, 25], [92, 20]], more: [[[20, 27], [8, 38]], [[80, 5], [70, 11], [63, 21]], [[27, 47], [30, 62]], [[60, 46], [56, 63]]] }
  };
  HM.paintSigns = () => {
    const W = 1024, mk = () => { const c = root.document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, W, W); g.lineCap = g.lineJoin = 'round'; return g; }, D = mk(), P = mk(), r = M.rng(4711), grey = v => { const q = Math.round(255 * v); return `rgb(${q},${q},${q})`; };
    const trace = (g, pts, shut) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (shut) g.closePath(); };
    /* a cut with a stone chisel: it wanders a little. wash: how much red is rubbed into what it surrounds */
    const cut = (pts, w, wash) => { const q = line(pts).map(p => [p[0] + (r() - .5) * 1.6, p[1] + (r() - .5) * 1.6]); if (wash) { trace(P, q, true); P.fillStyle = grey(wash); P.fill(); } for (const [g, k, v] of [[D, 1, 1], [P, 1.5, .95]]) { trace(g, q); g.lineWidth = w * k; g.strokeStyle = grey(v); g.stroke(); } };
    const dot = (x, y, R) => { for (const [g, k] of [[D, 1], [P, 1.15]]) { g.beginPath(); g.arc(x, y, R * k, 0, 7); g.fillStyle = '#fff'; g.fill(); } };
    const beast = (k, x, y, s, flip, w, wash) => { const B = BEAST[k], T = p => [x + (flip ? -1 : 1) * p[0] * s, y + p[1] * s]; cut(B.body.map(T), w, wash); B.more.forEach(l => cut(l.map(T), w * .85)); if (B.eye) dot(...T(B.eye), w * .55); };
    const man = (x, y, s, f, bow) => { const T = (a, b) => [x + a * s * f, y + b * s], w = 7; cut([T(0, -19), T(.5, -12), T(0, -5)], w * 1.2); cut([T(0, -5), T(-4, 2), T(-7, 10)], w); cut([T(0, -5), T(5, 2), T(6, 10)], w); dot(...T(0, -25), 4.4 * s); if (bow) { cut([T(0, -16), T(9, -17)], w * .8); cut([T(7, -28), T(13, -22), T(13, -12), T(7, -6)], w * .8); cut([T(-3, -17), T(21, -17)], w * .6); } else { cut([T(0, -16), T(7, -13), T(11, -18)], w * .8); cut([T(-13, -10), T(27, -27)], w * .75); } };
    const sun = (x, y, R) => { cut(Array.from({ length: 13 }, (_, i) => [x + Math.cos(i / 12 * TAU) * R, y + Math.sin(i / 12 * TAU) * R]), 8, .55); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .2; cut([[x + Math.cos(a) * R * 1.45, y + Math.sin(a) * R * 1.45], [x + Math.cos(a) * R * 2, y + Math.sin(a) * R * 2]], 7); } };
    const curl = (x, y, R, f) => cut(Array.from({ length: 30 }, (_, i) => { const t = i / 29, a = t * 17 * f; return [x + Math.cos(a) * R * (.1 + .9 * t), y + Math.sin(a) * R * (.1 + .9 * t)]; }), 7.5);
    const hand = (x, y, s, f, tilt) => { const c = Math.cos(tilt), n = Math.sin(tilt), T = (a, b) => [x + (a * c - b * n) * s * f, y + (a * n + b * c) * s]; for (const [g, k, v] of [[D, 1, .8], [P, 1.12, 1]]) { g.strokeStyle = g.fillStyle = grey(v); trace(g, line([T(-11, 14), T(-13, 0), T(-10, -10), T(0, -13), T(11, -9), T(13, 2), T(10, 14), T(0, 17), T(-11, 14)]), 1); g.fill(); for (const [a, b, e, d, w] of [[-9, -8, -14, -30, 6.6], [-3, -11, -5, -38, 6.8], [4, -11, 5, -37, 6.8], [9, -8, 15, -29, 6.2], [11, 4, 25, -8, 7]]) { trace(g, [T(a, b), T(e, d)]); g.lineWidth = w * s * k; g.stroke(); } } };
    const field = (i, f) => { for (const g of [D, P]) { g.save(); g.beginPath(); g.rect(i * 256, 0, 256, 512); g.clip(); g.translate(i * 256, 0); } f(); D.restore(); P.restore(); };
    field(0, () => { sun(190, 74, 19); beast('mammoth', 36, 132, 1.95, 0, 7.5, .5); man(70, 372, 1.7, 1); man(132, 384, 1.55, 1); man(190, 368, 1.6, 1); for (let i = 0; i < 9; i++) dot(40 + i * 22, 440 + Math.sin(i) * 3, 4.5); });
    field(1, () => { beast('elk', 22, 118, 1.5, 0, 7, .5); beast('horse', 30, 300, 1, 0, 7.5, .45); beast('horse', 128, 336, .95, 0, 7.5, .3); curl(74, 434, 30, 1); cut([[126, 440], [142, 420], [158, 440], [174, 420], [190, 440], [206, 420]], 7.5); });
    field(2, () => { hand(84, 108, 1.35, 1, -.15); hand(170, 128, 1.3, -1, .2); beast('bison', 226, 196, 1.95, 1, 7.5, .5); man(74, 400, 1.6, 1, 1); curl(176, 404, 32, -1); for (let i = 0; i < 4; i++) cut([[52 + i * 13, 440], [50 + i * 13, 470]], 7); });
    field(3, () => { cut([[176, 46], [150, 58], [146, 86], [168, 106], [158, 82], [164, 60], [176, 46]], 8, .8); beast('cat', 30, 132, 1.95, 0, 7.5, .5); man(182, 358, 1.7, -1, 1); man(92, 372, 1.55, 1); beast('horse', 62, 398, .95, 0, 7, .3); });
    /* stripes: wedges that run out into a point */
    const wedge = (x, y, L, dy, w, b) => { const q = []; for (const s of [1, -1]) for (let i = 0; i <= 8; i++) { const t = s > 0 ? i / 8 : 1 - i / 8, k = Math.sin(Math.PI * Math.min(1, t * .78 + .22)) * w * (1 - t * .3); q.push([x + L * t, y + dy * t * t + b * Math.sin(t * 3) + s * k]); } trace(D, q, 1); D.fillStyle = '#fff'; D.fill(); };
    for (const g of [D]) { g.save(); g.beginPath(); g.rect(0, 512, 384, 512); g.clip(); g.translate(0, 512); }
    for (let i = 0; i < 12; i++) { const y = 26 + i * 39 + (r() - .5) * 8, L = 200 + r() * 90 - (i % 2) * 70; wedge(-16, y, L, 30 + r() * 26, 7.5 + r() * 3.5, 6 - r() * 12); if (i % 2) wedge(150 + r() * 30, y + 16, 110 + r() * 40, 22, 5.5, 4); } for (let i = 0; i < 9; i++) wedge(400, 118 + i * 40 + (r() - .5) * 8, -(74 + r() * 46), 12, 7, 3); D.restore();
    D.save(); D.beginPath(); D.rect(384, 512, 256, 256); D.clip(); D.translate(384, 512); for (const [x, y, L, dy, w, b] of [[-10, 26, 84, 22, 7, 2], [-10, 52, 66, 16, 6.5, 2], [-10, 78, 46, 10, 6, 1], [250, 40, -92, 34, 7, 4], [262, 96, -96, 18, 7.5, 4], [262, 134, -104, 2, 7.5, 3], [262, 172, -96, -14, 7, 2], [262, 206, -70, -18, 6, 1]]) wedge(x, y, L, dy, w, b); D.restore();
    /* soften: a cut has sloping sides */
    const n = W * W, a = D.getImageData(0, 0, W, W).data, c = P.getImageData(0, 0, W, W).data, soft = (src, R) => { let f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = src[i * 4]; for (let pass = 0; pass < 2; pass++) for (const [dx, dy] of [[1, W], [W, 1]]) { const g = new Float32Array(n); for (let j = 0; j < W; j++) { let s = 0; for (let i = -R; i <= R; i++) s += f[j * dy + M.clamp(i, 0, W - 1) * dx]; for (let i = 0; i < W; i++) { g[j * dy + i * dx] = s / (2 * R + 1); s += f[j * dy + Math.min(W - 1, i + R + 1) * dx] - f[j * dy + Math.max(0, i - R) * dx]; } } f = g; } return f; };
    const d = soft(a, 3), q = soft(c, 1), out = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { out[i * 2] = d[i]; out[i * 2 + 1] = q[i]; } return { n: W, data: out };
  };
  /* a standing stone: a slab with a broad face to the middle of the ring and another to the outside */
  function menhir(seed, h, k) {
    const r = M.rng(seed), A = hx('#a2a5a8'), B = hx('#71767d'), N = [], put = (x, y, z, d) => { const l = hyp(x, y, z); N.push([x / l, y / l, z / l, d / l]); }, o1 = seed * .71;
    put(.03 * k, .05, 1, .35); put(-.05, .04, -1, .35); put(1, .1 + .05 * r(), .1, .66 + h * .05); put(-1, .07 + .05 * r(), -.08, .64 + h * .05); put(.9 * k, .75, .05, .9 * .36 + .75 * h * .86); put(-.55 * k, 1, 0, h * .955); put(1, -.06, .75, .78); put(-1, .1, .8, .82); put(1, .12, -.85, .84); put(-1, -.04, -.7, .78); put(.7, .5, .8, .55 + h * .5); put(-.8, .3, -.8, .7 + h * .32); put(0, 1, .9, .32 + h * .93); put(0, 1, -.8, .3 + h * .92);
    const f = (x, y, z) => { let m = -1e9; for (const p of N) { const v = p[0] * x + p[1] * y + p[2] * z - p[3]; m = m > -1e8 ? smax(m, v, .05) : v; } if (m > .6 || m < -.5) return m; return m - .05 * fbm3(x * 1.3 + o1, y * 1.1, z * 1.3, 3) * (Math.abs(z) > .2 && Math.abs(x) < .5 ? .6 : 1.5); };
    return mould(f, [-1.05, -.8, -.75], [1.05, h + .2, .75], .15, { cut: -.6, reach: .16, col: (p, n, open, edge) => shade(mix(B, A, M.sat(.5 + .8 * fbm3(p[0] * 1.1 + o1, p[1] * .8, p[2], 2))), (.55 + .45 * open) * (1 + M.clamp(edge * 1.2, -.2, .24))) });
  }
  set('menhir', [[643, 3.4, 1], [646, 3.3, -1], [649, 3.5, 1]], (seed, h, k) => K.entry(menhir(seed, h, k), [0, .46, .85, .16], '#8a8350', [.55, 0, .5, .7], { near: 62, sign: new Float32Array([1, .036, h, 0]) }));
  /* two meshes made into one */
  K.join = (a, b) => { const n = a.pos.length / 3, two = k => { const A = a[k], B = b[k]; if (!A && !B) return null; const C = (A || B).constructor, w = k === 'mor' ? 'pos' : k, p = A || (k === 'mor' ? a.pos : new C(0)), q = B || (k === 'mor' ? b.pos : new C(0)), o = new C(p.length + q.length); o.set(p); o.set(q, p.length); return o; }, m = n + b.pos.length / 3, idx = m > 65535 ? new Uint32Array(a.idx.length + b.idx.length) : new Uint16Array(a.idx.length + b.idx.length); idx.set(a.idx); b.idx.forEach((v, i) => { idx[a.idx.length + i] = v + n; }); return { pos: two('pos'), nor: two('nor'), col: two('col'), bon: null, mor: a.mor || b.mor ? two('mor') : null, uv: null, idx, solid: idx.length, shade: idx.length }; };
  /* ---------------- the keepers of the temple ----------------
     A tiger that sits upright, cut from one stone together with what it wears: a collar with a bell. Everything is measured from the middle line, so that left and right match;
     only the tail lies to one side. Its stripes are cuts, see paintSigns */
  function tiger(h, c1, c2) {
    const ell = (x, y, z, a, b, c, p, q, r) => { x -= a; y -= b; z -= c; const u = x / p, v = y / q, w = z / r, k = Math.sqrt(u * u + v * v + w * w); if (k < 1e-4) return -Math.min(p, q, r); const d = u / p, e = v / q, f = w / r; return k * (k - 1) / Math.sqrt(d * d + e * e + f * f); };
    const rod = (x, y, z, a, b, c, d, e, f, r0, r1) => { const ux = d - a, uy = e - b, uz = f - c; x -= a; y -= b; z -= c; const t = M.clamp((x * ux + y * uy + z * uz) / (ux * ux + uy * uy + uz * uz), 0, 1); x -= ux * t; y -= uy * t; z -= uz * t; return Math.sqrt(x * x + y * y + z * z) - r0 - (r1 - r0) * t; };
    const body = (x, y, z) => {
      let d = ell(x, y, z, 0, 1.94, -.74, .72, .84, .84); d = smin(d, rod(x, y, z, 0, 2.1, -.62, 0, 2.95, .06, .66, .52), .2); d = smin(d, ell(x, y, z, 0, 2.62, .32, .5, .72, .46), .14); d = smin(d, ell(x, y, z, .44, 2.8, .16, .29, .52, .42), .1);
      d = smin(d, ell(x, y, z, .55, 1.8, -.36, .36, .64, .76), .09); d = smin(d, rod(x, y, z, .66, 1.32, -.7, .69, 1.29, .26, .17, .15), .07); d = smin(d, ell(x, y, z, .69, 1.29, .36, .21, .165, .25), .06);
      let l = rod(x, y, z, .44, 2.6, .36, .42, 1.5, .68, .25, .175); l = smin(l, ell(x, y, z, .42, 1.95, .6, .19, .34, .2), .1); l = smin(l, ell(x, y, z, .42, 1.34, .84, .23, .19, .36), .08); d = smin(d, l, .08);
      /* four toes on every foot */
      for (let i = 0; i < 4; i++) { const t = (i - 1.5) * .105, c = Math.abs(i - 1.5) < 1; d = smin(d, ell(x, y, z, .42 + t, 1.3, 1.1 + (c ? .07 : 0), .066, .13, .17), .018); d = smin(d, ell(x, y, z, .69 + t * .85, 1.27, .56 + (c ? .05 : 0), .058, .105, .14), .02); }
      return smin(d, rod(x, y, z, 0, 3.05, .12, 0, 3.62, .34, .42, .4), .12);
    };
    const CH = Math.cos(.3), SH = Math.sin(.3), cut = (d, e, k) => smax(d, -e, k), head = (x, Y, Z) => {
      /* it looks down at whoever stands before it */
      const v = Y - 3.72, w = Z - .36, y = 3.72 + v * CH + w * SH, z = .36 - v * SH + w * CH, E = (a, b, c, p, q, r) => ell(x, y, z, a, b, c, p, q, r), R = (...a) => rod(x, y, z, ...a);
      let d = E(0, 3.98, .44, .55, .49, .53); d = smin(d, E(.35, 3.66, .56, .23, .22, .28), .09); d = smin(d, E(.53, 3.7, .32, .15, .5, .25), .06); d = smin(d, E(.47, 3.42, .5, .12, .2, .15), .03); d = smin(d, R(0, 4.12, .82, 0, 3.93, 1.04, .12, .135), .07);
      d = smin(d, E(.115, 3.71, 1.02, .165, .135, .2), .035); d = smin(d, E(0, 3.4, .85, .215, .115, .31), .05);
      d = smin(d, E(.38, 4.42, .28, .18, .22, .1), .05); d = cut(d, E(.385, 4.42, .39, .11, .145, .08), .025);
      if (z > .6 && y > 3.8) {
        /* eyes: a ball that bulges between two lids, with a drilled pupil, under a brow that slants to the nose */
        d = Math.min(d, E(.27, 3.985, .858, .145, .112, .125));
        d = smin(d, Math.min(R(.118, 3.92, .955, .25, 4.095, .92, .028, .036), R(.25, 4.095, .92, .435, 4.045, .785, .036, .028)), .015); d = smin(d, Math.min(R(.118, 3.92, .955, .27, 3.875, .915, .026, .03), R(.27, 3.875, .915, .435, 4.045, .785, .03, .024)), .015);
        d = smin(d, R(.07, 4.13, .95, .26, 4.23, .86, .05, .066), .07); d = smin(d, R(.26, 4.23, .86, .46, 4.19, .66, .066, .045), .07); d = cut(d, R(.258, 3.98, .965, .25, 3.975, 1.2, .042, .042), .008);
      }
      if (z > .7 && y < 4.05) {
        /* the nose, wide above and pointed below, and the open mouth with its teeth and tongue. Its corners are closed by the lips */
        d = smin(d, E(0, 3.93, 1.1, .15, .07, .11), .03); d = smin(d, E(0, 3.865, 1.145, .085, .07, .085), .03); d = cut(d, R(.07, 3.9, 1.14, .125, 3.875, 1.28, .026, .03), .01); d = cut(d, R(0, 3.8, 1.25, 0, 3.6, 1.235, .02, .024), .014);
        d = smin(d, R(.235, 3.62, .9, .2, 3.43, .88, .06, .055), .03); d = cut(d, E(0, 3.545, 1.1, .168, .1, .27), .02); d = Math.min(d, E(0, 3.455, 1.0, .1, .04, .19)); d = Math.min(d, R(.118, 3.64, 1.13, .112, 3.415, 1.14, .05, .014), R(.1, 3.46, 1.09, .098, 3.585, 1.105, .034, .012)); d = Math.min(d, R(0, 3.625, 1.17, .07, 3.625, 1.155, .026, .026));
      }
      return d;
    };
    const TAIL = [[0, 1.5, -1.42], [.48, 1.34, -1.56], [.95, 1.3, -1.12], [1.03, 1.29, -.45], [1.02, 1.3, .18], [.94, 1.34, .58], [.84, 1.42, .78]];
    const f = (X, y, z) => {
      const x = Math.abs(X); let d = 1e9; const hb = hyp(x, y - 2.1, z + .15) - 1.72, hh = hyp(x, y - 3.9, z - .6) - 1.1;
      if (hb < .5) d = body(x, y, z); else d = hb; if (hh < .4) d = smin(d, head(x, y, z), .05); else d = Math.min(d, hh);
      /* the collar lies round the neck at a slant */
      const ay = .9, az = .44, v = y - 3.16, w = z - .22, t = v * ay + w * az, q = hyp(x, v - t * ay, w - t * az); d = Math.min(d, hyp(Math.max(0, Math.abs(t) - .06), Math.max(0, Math.abs(q - .5) - .04)) - .035); d = Math.min(d, hyp(x, y - 2.78, z - .8) - .125); d = Math.min(d, rod(x, y, z, 0, 2.98, .72, 0, 2.86, .79, .05, .05));
      if (X > -.3 && y < 1.9) for (let i = 0; i < TAIL.length - 1; i++) { const a = TAIL[i], b = TAIL[i + 1]; d = smin(d, rod(X, y, z, a[0], a[1], a[2], b[0], b[1], b[2], .15 - i * .008, .142 - i * .008 + (i === 5 ? .02 : 0)), .03); }
      return d - .016 * n3(X * 2.3, y * 2.3, z * 2.3) - .01 * n3(X * 6, y * 6, z * 6);
    };
    /* the head gets smaller cubes than the body. The two meet under the collar, where the body ends in a lid that nobody sees */
    const o = { cut: 1.1, floor: 1.15, reach: .07, slack: 1.5, col: (p, n, open, edge) => [...shade(mix(c2, c1, M.sat(.5 + .6 * fbm3(p[0] * 1.4, p[1] * 1.1, p[2] * 1.4 + 3, 2))), (.26 + .76 * open) * (1 + M.clamp(edge * 1.3, -.3, .26))), p[2] > .62 && p[1] > 3.05 ? (p[1] < 3.46 ? 1 : sm(.8, .5, open)) : 0] };
    const lid = (y, z) => (y - 3.16) * .9 + (z - .22) * .44, A = mould((x, y, z) => { const d = f(x, y, z), t = lid(y, z) - .03; return t > -.2 ? smax(d, t, .02) : d; }, [-1.3, 1.02, -1.85], [1.3, 3.62, 1.55], h, o), B = mould(f, [-.86, 2.62, -.38], [.86, 4.8, 1.5], h * .58, Object.assign({}, o, { cut: (x, y, z) => lid(y, z) < -.045, reach: .055 }));
    return A.map((a, i) => K.join(a, B[i]));
  }
  K.tiger = tiger;
  /* ---------------- ice, cut the same way. Blue where one looks deep into it, white where the sun has been at it ---------------- */
  const ICE = hx('#e6f4fb'), ICE2 = hx('#7db8da'), ICE3 = hx('#3a7cae'), ice = (p, n, open, edge, base, t) => mix(mix(ICE2, ICE3, M.sat(.5 - n[1] * .5 - edge * .5 + .5 * n3(p[0] * 1.1, p[1] * .8, p[2] * 1.1))), ICE, M.sat(sm(.0, .8, n[1] + .35 * n3(p[0] * .7, p[1] * .5, p[2] * .7)) + M.clamp(edge, 0, .5) + (t - 1) * 1.5)).map(v => v * (.72 + .28 * open));
  const frozen = { mat: [.35, .55, .2, .3] }, ICY = [1, .24, .75, 0], calm = [0, 0, 0, .1];
  set('serac', [[601, [1.25, 2.5, 1.05, 1]], [604, [1.1, 2.9, 1.2, -1]]], (seed, k) => K.entry(rock(seed, { a: '#ffffff', b: '#ffffff', paint: ice, cell: .28, n: 15, deep: .46, soft: .05, rough: .12, wave: .8, foot: -.1, parts: [[0, 0, k[0], k[1], k[2], .22], [1 * k[3], .5, .62, 1.35, .6, .22, 12], [-.85 * k[3], -.5, .55, .85, .5, .22, 11]] }), ICY, '#ffffff', calm, Object.assign({ near: 74 }, frozen)), 1);
  set('icelump', [[607, SETS[0]], [610, SETS[1]]], (seed, k) => K.entry(few(seed, k.map((v, i) => i < 3 ? v * .84 : v), { a: '#ffffff', b: '#ffffff', paint: ice, soft: .05, deep: .4 }), ICY, '#ffffff', calm, Object.assign({ near: 42, far: 170 }, frozen)), 1);
  set('berg', [[613, [1, 1, 1, 1]], [616, [.9, 1.3, 1.1, -1]]], (seed, k) => K.entry(rock(seed, { a: '#ffffff', b: '#ffffff', paint: ice, cell: .36, n: 16, deep: .42, soft: .06, rough: .2, wave: .5, parts: [[0, 0, 3.1 * k[0], 1.95 * k[1], 2.4 * k[2], .22], [2.3 * k[3], 1, 1.3, 1.2, 1.2, .2, 12]] }), ICY, '#ffffff', calm, Object.assign({ near: 84 }, frozen)), 1);
  /* an arch the wind has cut through the end of the glacier */
  set('icearch', [[617]], () => {
    const W = 7.4, H = 9.5, N = 20, C = []; for (let k = 0; k <= N; k++) { const a = Math.PI * k / N; C.push([-Math.cos(a) * W, Math.pow(Math.sin(a), .72) * H - .6, 1.7 + 1.5 * Math.pow(Math.abs(Math.cos(a)), 3) + 1.1 * Math.pow(Math.sin(a), 6)]); }
    const f = (x, y, z) => { let d = 1e9; for (let k = 0; k < N; k++) { const a = C[k], b = C[k + 1], ux = b[0] - a[0], uy = b[1] - a[1], t = M.clamp(((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy), 0, 1), e = hyp(x - a[0] - ux * t, y - a[1] - uy * t, z * .94) - a[2] - (b[2] - a[2]) * t; if (e < d) d = e; } if (d > 1.6 || d < -2) return d; const q = n3(x * .42, y * .3, z * .42), g = n3(x * .95 + 5, y * .5, z * .95); return d - .85 * q - .42 * Math.round(g * 2.2) / 2.2 - .16 * fbm3(x * .9, y * .9, z * .9, 2); };
    return K.entry(mould(f, [-11.4, -1.6, -5], [11.4, 12.8, 5], .62, { cut: -1, reach: .5, slack: 1.7, col: (p, n, open, edge) => ice(p, n, open, edge * .6, 0, 1) }), [1, .2, .8, 0], '#ffffff', calm, Object.assign({ near: 110, hem: 1.5 }, frozen));
  });

  /* ---------------- fallen trunks and stumps, cut out of the same stuff ----------------
     Bark and the fibres of the wood come from the shader, which is told how the trunk lies (wood). The fourth number of a colour says where the bark is gone: 1 bare wood,
     and on a face that looks along the trunk the rings of the years. o.a, o.b: bark, light and dark, o.wood: wood without bark, o.end: a cut, o.bald: how much of the bark has come off */
  const ring = (a, n, s) => .5 * n3(Math.cos(a) * n + s, Math.sin(a) * n, s * 1.7), worn2 = (o, seed) => { const A = hx(o.a), B = hx(o.b), W = hx(o.wood), E = hx(o.end); return (p, n, open, edge, bald, cut, deep) => {
    const k = M.sat(.5 + .8 * fbm3(p[0] * 2.3 + seed, p[1] * 2.3, p[2] * 1.1, 2)), c = mix(mix(B, A, k), mix(W, E, cut), bald), q = (.5 + .5 * open) * (1 + M.clamp(edge * .5, -.15, .15)) * (1 - .55 * deep); return [c[0] * q, c[1] * q, c[2] * q, bald]; }; };
  /* A trunk along z, its middle .25 above the ground. o.ends: how it ends at the back and in front: 0 sawn, above 0 torn, and how far the splinters reach; o.roots: the plate of roots it was torn out with;
     o.stubs: what is left of its branches [where, which way up, length, thickness]; o.hollow: how deep it is hollow in front; o.bend: how crooked */
  function trunk(seed, o, h) {
    const r = M.rng(seed), L0 = -1.62, L1 = 1.7, o1 = seed * .37, R = z => M.lerp(.29, .225, (z - L0) / (L1 - L0)) + (o.roots ? .2 * Math.exp(-Math.max(0, z - L0) * 5) : .02 * Math.exp(-Math.max(0, z - L0) * 4)), cx = z => o.bend * Math.sin((z + .4) * 1.1) * .12, cy = z => .25 + .03 * Math.sin(z * 1.7 + seed), paint = worn2(o, seed);
    const arms = []; if (o.roots) for (let k = 0; k < 7; k++) { const a = k * .9 + r() * .5, l = .3 + r() * .24; arms.push([Math.sin(a) * .2, .25 + Math.cos(a) * .2, L0 + .16, Math.sin(a) * (.2 + l), Math.max(.03, .25 + Math.cos(a) * (.2 + l)), L0 - .02 - r() * .22, .1, .028]); }
    for (const [z, a, l, t] of o.stubs || []) { const s = Math.sin(a), c = Math.cos(a); arms.push([cx(z) + s * .12, cy(z) + c * .12, z, cx(z) + s * (.2 + l), cy(z) + c * (.2 + l), z + .1 + l * .35, t, t * .72]); }
    const rod = (x, y, z, a) => { const ux = a[3] - a[0], uy = a[4] - a[1], uz = a[5] - a[2], X = x - a[0], Y = y - a[1], Z = z - a[2], t = M.clamp((X * ux + Y * uy + Z * uz) / (ux * ux + uy * uy + uz * uz), 0, 1); return hyp(X - ux * t, Y - uy * t, Z - uz * t) - a[6] - (a[7] - a[6]) * t; };
    /* how much of the bark is gone at a spot. It comes off in long strips */
    const bald = (a, z) => o.bald > .98 ? 1 : M.sat((.5 + .9 * ring(a, 1.3, o1 + z * .55) + .35 * n3(a * 2, z * 2.2, o1) - (1 - o.bald)) * 9);
    const tear = (a, q, e, s) => e ? e * (.55 + .9 * ring(a, 2.2, s) + .5 * ring(a, 5, s + 3) - .6 * q) : 0;
    const f = (x, y, z) => {
      const X = x - cx(z), Y = y - cy(z), q = hyp(X, Y); if (q > 1.35 || z < L0 - .6 || z > L1 + .5) return Math.max(q - 1.2, .2); const a = Math.atan2(X, Y), b = bald(a, z), R0 = R(z); let d = q - R0 * (1 + .1 * ring(a, 1, o1)) + .018 * b - .02 * n3(X * 4 + o1, Y * 4, z * 1.3);
      const u = q / R0, z0 = L0 + (o.roots ? .06 - .12 * u * u : tear(a, u, o.ends[0], o1)) + .03 * X, z1 = L1 - tear(a, u, o.ends[1], o1 + 5) - .05 * X; d = smax(d, z0 - z, o.roots ? .12 : o.ends[0] ? .01 : .02); d = smax(d, (z - z1) * (o.ends[1] ? .55 : 1), o.ends[1] ? .01 : .02);
      if (q < R0 * 1.1 + .62 && (q > R0 * .8 || o.roots)) for (const k of arms) d = smin(d, rod(x, y, z, k), .07);
      if (o.hollow) { const i = R0 * (.7 + .16 * ring(a, 2, o1 + 9)), e = z - (L1 - o.hollow); if (e > -.3) d = smax(d, -Math.max(q - i, -e), .03); }
      return d;
    };
    return mould(f, o.roots ? [-1.1, -.3, L0 - .5] : [-.75, -.2, L0 - .5], o.roots ? [1.1, 1.3, L1 + .2] : [.75, .95, L1 + .2], h, { cut: -9, floor: -.05, reach: .05, slack: 1.6, col(p, n, open, edge) {
      const [x, y, z] = p, X = x - cx(z), Y = y - cy(z), q = hyp(X, Y), a = Math.atan2(X, Y), R0 = R(z), out = q > R0 * .8, face = M.sat((Math.abs(n[2]) - .62) * 5), end = !o.roots && z < L0 + .5 || z > L1 - .8 ? face : 0, inn = out ? 0 : 1, stub = q > R0 * 1.25 ? sm(.55, .9, hyp(n[0], n[1])) * 0 + M.sat((q - R0 - .1) * 6) * M.sat(((n[0] * X + n[1] * Y) / (q || 1) - .8) * 6) : 0, b = Math.max(bald(a, z), end, inn * (o.hollow || end), stub);
      return paint(p, n, open, edge, b, Math.max(end, stub), o.hollow && inn && z > L1 - o.hollow - .1 && !end ? .8 : 0); } });
  }
  /* A stump. o.top: 0 sawn (in two steps, with the torn strip between them where the tree broke off), above 0 a jagged crown, and how high; o.h: its height, o.roots: how many, o.hollow */
  function stump(seed, o, h) {
    const r = M.rng(seed), o1 = seed * .53, paint = worn2(o, seed), lean = r() * TAU, lx = Math.sin(lean), lz = Math.cos(lean), arms = []; for (let k = 0; k < o.roots; k++) { const a = k / o.roots * TAU + (r() - .5) * .6, l = .5 + r() * .34, b = a + (r() - .5) * .5; arms.push([Math.sin(a) * .2 * (o.wide || 1), .17, Math.cos(a) * .2 * (o.wide || 1), Math.sin(b) * l * (o.wide ? 1.25 : 1), -.1 - r() * .06, Math.cos(b) * l * (o.wide ? 1.25 : 1), .12, .045]); }
    const rod = (x, y, z, a) => { const ux = a[3] - a[0], uy = a[4] - a[1], uz = a[5] - a[2], X = x - a[0], Y = y - a[1], Z = z - a[2], t = M.clamp((X * ux + Y * uy + Z * uz) / (ux * ux + uy * uy + uz * uz), 0, 1); return hyp(X - ux * t, Y - uy * t, Z - uz * t) - a[6] - (a[7] - a[6]) * t; };
    const W = o.wide || 1, R = y => W * (.315 + .2 * Math.pow(M.sat(1 - y / .42), 2.2)), bald = (a, y) => o.bald > .98 ? 1 : M.sat((.5 + .9 * ring(a, 1.5, o1 + y * .8) + .3 * n3(a * 2, y * 3, o1) + .5 * sm(.25, o.h, y) - .25 - (1 - o.bald)) * 9), top = (x, z, a, q) => { const k = x * lx + z * lz; if (o.top) return o.h + o.top * (.5 + 1.1 * ring(a, 2.4, o1) + .55 * ring(a, 6, o1 + 2)) * (.35 + .65 * sm(.05, .28, q)); if (o.flat) return o.h + .012 * ring(a, 1.3, o1); return o.h + (k > .03 ? 0 : -.055) + .05 * k + (Math.abs(k - .03) < .035 ? .05 + .09 * Math.max(0, n3(x * 22, z * 22, o1)) : 0); };
    const f = (x, y, z) => { const q = hyp(x, z); if (q > 1.05 * (o.wide ? 1.5 : 1) || y > o.h + o.top * 1.9 + .3) return Math.max(q - .95 * (o.wide ? 1.5 : 1), .2); const a = Math.atan2(x, z), b = bald(a, y); let d = q - R(y) * (1 + .11 * ring(a, 1.2, o1)) + .018 * b - .02 * n3(x * 4 + o1, y * 1.6, z * 4); for (const k of arms) d = smin(d, rod(x, y, z, k), .1); d = smax(d, (y - top(x, z, a, q)) * (o.top ? .5 : 1), .012); if (o.hollow && q < .35) { const i = .17 + .05 * ring(a, 2, o1 + 4); d = smax(d, -Math.max(q - i, o.h - o.hollow - y), .03); } return d; };
    const B = o.wide ? 1.55 : 1; return mould(f, [-B, -.5, -B], [B, o.h + o.top * 1.9 + .25, B], h, { cut: -.3, reach: .05, slack: 1.7, col(p, n, open, edge) { const [x, y, z] = p, q = hyp(x, z), a = Math.atan2(x, z), face = M.sat((n[1] - .6) * 5) * sm(.34 * W, .29 * W, q) * sm(o.h - .25, o.h - .12, y), inn = o.top || o.hollow ? sm(.27, .22, q) * sm(.1, .2, y) : 0, b = Math.max(y > .02 && q < .42 * W ? bald(a, y) : 0, face, inn); return paint(p, n, open, edge, b, face, o.hollow && q < .2 && y < o.h - .06 ? .75 : o.top && inn ? .25 : 0); } });
  }
  /* shelves of fungus on the side of a trunk, and a few mushrooms. at: [x, y, z, which way it faces, size] */
  const shelf = (b, [x, y, z, a, s], c, c2) => { const mk = b.mark(), s0 = Math.sin(a), c0 = Math.cos(a), n = 6, rim = [], low = []; for (let k = 0; k <= n; k++) { const t = -1.45 + 2.9 * k / n, X = Math.sin(a + t), Z = Math.cos(a + t); rim.push(b.v(x + X * s, y, z + Z * s, c2)); low.push(b.v(x + X * s * .9, y - s * .16, z + Z * s * .9, shade(c2, .7))); } const top = b.v(x - s0 * s * .2, y + s * .26, z - c0 * s * .2, c), bot = b.v(x - s0 * s * .2, y - s * .3, z - c0 * s * .2, shade(c, .5)); for (let k = 0; k < n; k++) { b.t(top, rim[k], rim[k + 1]); b.t(rim[k], low[k], low[k + 1]); b.t(rim[k], low[k + 1], rim[k + 1]); b.t(bot, low[k + 1], low[k]); } b.smooth(mk[0], mk[1]); };
  const grown = (l, list, c, c2) => { if (!list) return l; const b = new MB(), A = hx(c), B = hx(c2); for (const q of list) shelf(b, q, A, B); const m = b.firm().done(); for (let i = 3; i < m.nor.length; i += 4) m.nor[i] = 63; return l.map(k => K.join(k, Object.assign({}, m, { mor: null, uv: null }))); };
  const OAK = { a: '#7a6654', b: '#4c3d31', wood: '#a58867', end: '#c8a677' }, GREY2 = { a: '#a39a8c', b: '#7c7367', wood: '#aaa294', end: '#b5a78e' }, WET = { a: '#5f5343', b: '#39312a', wood: '#7f6a50', end: '#9a7d57' };
  const LIES = { near: 30, hem: 0, r: 1.95, h: .66, wood: new Float32Array([1, .25, .27, 1.9]), mat: [.35, .03, .3, 0] }, STANDS = { near: 30, hem: 0, wood: new Float32Array([2, 0, .34, 1.9]), mat: [.35, .03, .3, 0] };
  const wooden = (style, tint, skin, over, wear, bald, fungus) => {
    const T = (o) => Object.assign({}, tint, o), lay = (seed, o, sh) => K.entry(grown(trunk(seed, T(o), .076), fungus && sh, ...(fungus || [])), skin, over, wear, LIES), stand = (seed, o, sh) => { const d = K.hem(K.entry(stump(seed, T(o), .066), skin, over, wear, STANDS), .35); d.lods = grown(d.lods, fungus && sh, ...(fungus || [])); return d; };
    set('log' + style, [[811, { bald: bald[0], bend: .5, ends: [0, 0], stubs: [[-.5, .9, .1, .06], [.35, -1, .24, .05], [1.05, .25, .07, .045]] }, [[-.26, .3, -.2, -1.5, .1], [-.27, .36, .02, -1.5, .07], [.25, .32, .6, 1.5, .08]]], [815, { bald: bald[1], bend: -1, roots: 1, ends: [0, .5], stubs: [[.1, -.75, .3, .055], [.75, 1.2, .1, .05]] }, [[.27, .34, -.5, 1.5, .09], [.25, .26, .3, 1.55, .07]]], [819, { bald: bald[2], bend: .3, ends: [.3, .22], hollow: .9, stubs: [[-.8, .3, .16, .06]] }, [[-.27, .34, .1, -1.55, .09], [.27, .4, -.6, 1.4, .07], [.28, .3, -.48, 1.5, .1]]]], lay);
    set('stump' + style, [[831, { bald: bald[0], h: .5, top: 0, roots: 5 }, [[.3, .28, .1, 1.3, .1], [.31, .36, 0, 1.55, .075]]], [835, { bald: bald[1], h: .42, top: .42, roots: 6, hollow: .12 }, [[-.32, .3, 0, -1.5, .1]]], [839, { bald: bald[2], h: .36, top: 0, roots: 6, hollow: .2 }, [[0, .24, .34, 0, .09], [.1, .3, .32, .3, .06]]]], stand);
  };
  wooden('', OAK, [4, .4, 1, .34], '#566b2e', [.55, 0, 0, .7], [.16, .3, .42], ['#c98a4a', '#eadcc0']);
  /* the block the chest stands on in camp */
  set('block', [[843, { h: .31, top: 0, flat: 1, roots: 7, bald: .06, wide: 2.15 }]], (seed, o) => K.hem(K.entry(stump(seed, Object.assign({}, OAK, o), .06), [4, .4, 1, .3], '#566b2e', [.5, 0, 0, .7], Object.assign({}, STANDS, { wood: new Float32Array([2, 0, .72, 1.6]) })), .35));
  wooden('Moss', WET, [4, .4, 1, .62], '#37551f', [.35, 0, 0, .9], [.1, .2, .3], ['#b9702f', '#e6c996']);
  wooden('Dry', GREY2, [4, .4, 1, 0], '#808080', [.1, 0, 0, .35], [.86, .95, 1]);
})(typeof window !== 'undefined' ? window : globalThis);
