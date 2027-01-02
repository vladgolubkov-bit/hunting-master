/* Hunting Master: the workbench for weapons, hunters and their kit. Everything is turned, bent, carved or cut out of a sheet
   in code; shaders.js (S.gear) then gives it wood, steel, leather or cloth. Also the scrolls and emblems that are let into the better weapons. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, MB = HM.MB, TAU = Math.PI * 2, hyp = Math.hypot, sm = M.smooth;
  const G = HM.gear = {};
  /* the numbers the shader knows its materials by */
  const MAT = G.MAT = { cloth: 0, wood: 1, glow: 2, steel: 3, poly: 4, party: 5, leather: 6, skin: 7, brass: 8, ice: 9, scroll: 10, glass: 11, rubber: 12, knit: 13, plaid: 14, camo: 15, hair: 16, horn: 17, carbon: 18, feather: 19 };

  /* ---------------- curves ---------------- */
  /* a smooth line through points, n steps between two of them. Works for any number of coordinates */
  const smooth = G.smooth = (pts, n, loop) => {
    const q = [], L = pts.length, m = loop ? L : L - 1, at = i => loop ? pts[(i + L) % L] : pts[M.clamp(i, 0, L - 1)];
    for (let i = 0; i < m; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); for (let k = 0; k < n; k++) { const t = k / n; q.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } }
    if (!loop) q.push(pts[L - 1].slice()); return q;
  };
  /* a value that runs through given points without ever shooting past one: xs rising, ys */
  const ease = G.ease = (xs, ys) => {
    const n = xs.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i])); m.push(d[0]); for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); m.push(d[n - 2]);
    return x => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (x > xs[i + 1]) i++; const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * ys[i] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * ys[i + 1] + (b - a) * h * m[i + 1]; };
  };
  /* an outline [[z, y, radius of the corner], …] with its corners rounded off */
  const round = G.round = (pts, more) => {
    const o = [], n = pts.length; for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], r = p[2] || 0; if (!r) { o.push([p[0], p[1]]); continue; }
      let ux = a[0] - p[0], uy = a[1] - p[1], vx = b[0] - p[0], vy = b[1] - p[1]; const lu = hyp(ux, uy), lv = hyp(vx, vy); ux /= lu; uy /= lu; vx /= lv; vy /= lv;
      const half = Math.acos(M.clamp(ux * vx + uy * vy, -1, 1)) / 2, d = Math.min(r / Math.tan(half), lu * .49, lv * .49), R = d * Math.tan(half), bx = ux + vx, by = uy + vy, bl = hyp(bx, by) || 1, cx = p[0] + bx / bl * R / Math.sin(half), cy = p[1] + by / bl * R / Math.sin(half);
      const s0 = Math.atan2(p[1] + uy * d - cy, p[0] + ux * d - cx), da = M.wrap(Math.atan2(p[1] + vy * d - cy, p[0] + vx * d - cx) - s0), k = Math.max(1, Math.round(Math.abs(da) / (more || .5))); for (let j = 0; j <= k; j++) o.push([cx + Math.cos(s0 + da * j / k) * R, cy + Math.sin(s0 + da * j / k) * R]);
    } return o;
  };
  const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  /* cuts an outline with holes into triangles: first every hole is opened towards the outline by the shortest cut that crosses nothing, then one ear after another is clipped off, the fattest first */
  function fill(outer, holes) {
    const P = outer.slice(), cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), same = (a, b) => a[0] === b[0] && a[1] === b[1], far = L => Math.max(...L.map(i => P[i][0])), T = [];
    let ring = outer.map((_, i) => i); const H = (holes || []).map(h => { const n = P.length; P.push(...h); return h.map((_, i) => n + i); }).sort((a, b) => far(b) - far(a));
    const meet = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
    for (const h of H) {
      let best = null, bd = 1e9; for (let i = 0; i < ring.length; i++) for (let j = 0; j < h.length; j++) { const a = P[ring[i]], b = P[h[j]], d = hyp(a[0] - b[0], a[1] - b[1]); if (d < bd && ![ring, ...H].some(r => r.some((e, k) => { const c = P[e], f = P[r[(k + 1) % r.length]]; return !same(c, a) && !same(f, a) && !same(c, b) && !same(f, b) && meet(a, b, c, f); }))) { bd = d; best = [i, j]; } }
      if (best) { const [i, j] = best; ring = [...ring.slice(0, i + 1), ...h.slice(j), ...h.slice(0, j + 1), ...ring.slice(i)]; }
    }
    while (ring.length > 3) {
      const n = ring.length, at = i => P[ring[(i + n) % n]]; let cut = -1, good = -1, flat = 0;
      for (let i = 0; i < n; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), k = cross(a, b, c); if (k <= 1e-12) { if (k > -1e-12) flat = i; continue; } const q = k / (hyp(c[0] - a[0], c[1] - a[1]) ** 2 + hyp(b[0] - a[0], b[1] - a[1]) ** 2 + hyp(c[0] - b[0], c[1] - b[1]) ** 2); if (q <= good) continue; if (ring.some(e => { const p = P[e]; return !same(p, a) && !same(p, b) && !same(p, c) && cross(a, b, p) >= -1e-12 && cross(b, c, p) >= -1e-12 && cross(c, a, p) >= -1e-12; })) continue; good = q; cut = i; }
      if (cut < 0) cut = flat; else T.push([ring[(cut + n - 1) % n], ring[cut], ring[(cut + 1) % n]]); ring.splice(cut, 1);
    }
    if (ring.length === 3) T.push(ring); return T;
  }

  /* ---------------- the bench ----------------
     Options that all tools take: col (a colour, or a function of the point), mat, b (the bone, or a function of the point), deg (edges sharper than this stay sharp) */
  class GB extends MB {
    constructor() { super(); this.tw = []; this.edge = 0; this.thin = []; this.caps = []; }
    t(a, b, c) { this.i.push(a, b, c); this.tw.push(this.edge); }
    put(p, o, i, j) { const c = typeof o.col === 'function' ? o.col(p, i, j) : o.col || [.6, .6, .6], b = typeof o.b === 'function' ? o.b(p) : o.b; return this.v(p[0], p[1], p[2], c, 1, b, o.mat); }
    /* whichever way round it was built, a closed thing looks outwards */
    out(mk) { let v = 0; const P = this.p, I = this.i; for (let k = mk[1]; k < I.length; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3; v += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); } if (v < 0) for (let k = mk[1]; k < I.length; k += 3) { const q = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = q; } return this; }
    /* smooth where faces meet gently, a crisp edge where they don't */
    sharp(mk, deg) {
      const P = this.p, I = this.i, v0 = mk[0], lim = Math.cos((deg === undefined ? 38 : deg) * Math.PI / 180), inc = new Map();
      for (let k = mk[1]; k < I.length; k += 3) {
        const q = [I[k], I[k + 1], I[k + 2]], [a, b, c] = q.map(i => i * 3), ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = hyp(x, y, z); if (l < 1e-14) continue; x /= l; y /= l; z /= l;
        for (let e = 0; e < 3; e++) { const o = q[e] * 3, f = q[(e + 1) % 3] * 3, g = q[(e + 2) % 3] * 3, ax = P[f] - P[o], ay = P[f + 1] - P[o + 1], az = P[f + 2] - P[o + 2], bx = P[g] - P[o], by = P[g + 1] - P[o + 1], bz = P[g + 2] - P[o + 2], w = Math.acos(M.clamp((ax * bx + ay * by + az * bz) / ((hyp(ax, ay, az) * hyp(bx, by, bz)) || 1), -1, 1)); let L = inc.get(q[e]); if (!L) inc.set(q[e], L = []); L.push([x, y, z, w * l, k + e, this.tw[k / 3] || 0]); }
      }
      for (const [q, L] of inc) {
        if (q < v0) continue; const C = []; for (const f of L) { const hit = C.filter(c => c.some(g => g[0] * f[0] + g[1] * f[1] + g[2] * f[2] > lim)); if (!hit.length) C.push([f]); else { hit[0].push(f); for (const c of hit.slice(1)) { hit[0].push(...c); C.splice(C.indexOf(c), 1); } } }
        C.forEach((c, i) => { let k = q; if (i) { k = this.count; for (let j = 0; j < 3; j++) { this.p.push(P[q * 3 + j]); this.n.push(0); } for (let j = 0; j < 4; j++) { this.c.push(this.c[q * 4 + j]); this.b.push(this.b[q * 4 + j]); } this.wn.push(0); } let x = 0, y = 0, z = 0, w = 0, e = 0; for (const f of c) { x += f[0] * f[3]; y += f[1] * f[3]; z += f[2] * f[3]; w += f[3]; e += f[5] * f[3]; if (i) I[f[4]] = k; } this.n[k * 3] = x; this.n[k * 3 + 1] = y; this.n[k * 3 + 2] = z; this.wn[k] = w ? e / w : 0; });
      } return this;
    }
    /* a skin over rings of points, closed at both ends unless o.open */
    rows(R, o) {
      o = o || {}; const mk = this.mark(), id = R.map((r, i) => r.map((p, j) => this.put(p, o, i, j))), n = R[0].length, wear = o.wear || [];
      for (let i = 0; i < R.length - 1; i++) { this.edge = wear[i] || 0; for (let j = 0; j < (o.strip ? n - 1 : n); j++) { const e = (j + 1) % n; this.t(id[i][j], id[i][e], id[i + 1][e]); this.t(id[i][j], id[i + 1][e], id[i + 1][j]); } } this.edge = 0;
      if (!o.open && !o.strip) for (const e of [0, R.length - 1]) { const r = R[e], c = [0, 1, 2].map(k => r.reduce((s, p) => s + p[k], 0) / n), m = this.put(c, o, e, -1); for (let j = 0; j < n; j++) { const a = id[e][j], b = id[e][(j + 1) % n]; if (e) this.t(m, a, b); else this.t(m, b, a); } }
      if (!o.strip && !o.asis) this.out(mk); return this.sharp(mk, o.deg);
    }
    /* turned on a lathe: [[along, radius, 1 if the cut that starts here is a worn edge], …] round an axis from o.at along o.dir (z if not said). o.sides: 8 for an eight-sided barrel, o.oval: how much taller than wide */
    lathe(prof, o) {
      o = o || {}; const at = o.at || [0, 0, 0], n = o.sides || o.seg || 14, d = o.dir || [0, 0, 1], l = hyp(...d), z = d.map(v => v / l), up = o.up || (Math.abs(z[1]) > .9 ? [0, 0, 1] : [0, 1, 0]), x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]], xl = hyp(...x); for (let i = 0; i < 3; i++) x[i] /= xl; const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], ov = o.oval || 1, ph = o.sides ? Math.PI / o.sides : 0, big = o.sides ? 1 / Math.cos(Math.PI / o.sides) : 1;
      const R = prof.map(p => Array.from({ length: n }, (_, j) => { const a = j / n * TAU + ph, c = Math.cos(a) * p[1] * big, s = Math.sin(a) * p[1] * big * ov; return [0, 1, 2].map(i => at[i] + z[i] * p[0] + x[i] * c + y[i] * s); }));
      return this.rows(R, Object.assign({ deg: o.sides ? 20 : 34, wear: prof.map(p => p[2] || 0) }, o));
    }
    /* cut out of a plate that stands upright along the barrel: outline [[z, y], …], hw half its thickness (or a function of z and y), o.x: how far to the side,
       o.bev: how wide its edges are broken, o.soft: in how many steps, so that it looks cast, o.holes: outlines cut out of it. o.to turns (z, y, x) into a place */
    plate(pts, hw, o) {
      o = o || {}; const X = o.x || 0, bev = o.bev === undefined ? .0014 : o.bev, soft = o.soft || 1, ccw = p => area(p) < 0 ? p.slice().reverse() : p.slice(), cw = p => ccw(p).reverse(), loops = [ccw(pts), ...(o.holes || []).map(cw)], w = typeof hw === 'function' ? hw : () => hw, to = o.to || ((z, y, x) => [x, y, z]);
      /* how far each corner moves in when the outline shrinks by one */
      const inset = L => L.map((p, i) => { const a = L[(i + L.length - 1) % L.length], b = L[(i + 1) % L.length], n = (u, v) => { const x = v[1] - u[1], y = u[0] - v[0], l = hyp(x, y) || 1; return [x / l, y / l]; }, e = n(a, p), f = n(p, b), k = 1 + e[0] * f[0] + e[1] * f[1], s = Math.min(1 / Math.max(k, .2), 2.2); return [-(e[0] + f[0]) * s, -(e[1] + f[1]) * s]; }),
        /* where a corner is rounder than the edge is wide its points would pass each other: they meet instead */
        meet = (L, D) => { const n = L.length, Q = L.map((p, i) => [p[0] + D[i][0] * bev, p[1] + D[i][1] * bev]); for (let r = 0, any = bev > 0; r < 10 && any; r++) { any = false; for (let i = 0; i < n; i++) { const j = (i + 1) % n; if ((Q[j][0] - Q[i][0]) * (L[j][0] - L[i][0]) + (Q[j][1] - Q[i][1]) * (L[j][1] - L[i][1]) < -1e-12) { const m = [(Q[i][0] + Q[j][0]) / 2, (Q[i][1] + Q[j][1]) / 2]; Q[i] = m; Q[j] = m.slice(); any = true; } } } return bev > 0 ? Q.map((q, i) => [(q[0] - L[i][0]) / bev, (q[1] - L[i][1]) / bev]) : D; }, In = loops.map(L => meet(L, inset(L)));
      const mk = this.mark(), face = [], flats = [], S = []; for (let k = 0; k <= soft; k++) { const a = k / soft * Math.PI / 2; S.push(soft === 1 ? [k, k] : [1 - Math.cos(a), Math.sin(a)]); }
      for (const s of [1, -1]) { const ids = loops.map((L, q) => S.map(([d, h]) => L.map((p, i) => { const z = p[0] + In[q][i][0] * bev * d, y = p[1] + In[q][i][1] * bev * d; return this.put(to(z, y, X + s * (w(z, y) - bev * (1 - h)), s), o, k2(s), i); }))); face.push(ids);
        const flat = loops.map((L, q) => L.map((p, i) => [p[0] + In[q][i][0] * bev, p[1] + In[q][i][1] * bev])), T = fill(flat[0], flat.slice(1)), list = ids.flatMap(r => r[soft]); flats.push([this.i.length, this.i.length + T.length * 3]); for (const t of T) if (s > 0) this.t(list[t[0]], list[t[2]], list[t[1]]); else this.t(list[t[0]], list[t[1]], list[t[2]]);
        if (bev > 0) { this.edge = o.wear === undefined ? 1 : o.wear; ids.forEach(r => { for (let k = 0; k < soft; k++) { const a = r[k], b = r[k + 1], n = a.length; for (let i = 0; i < n; i++) { const e = (i + 1) % n; if (s > 0) { this.t(a[i], b[e], a[e]); this.t(a[i], b[i], b[e]); } else { this.t(a[i], a[e], b[e]); this.t(a[i], b[e], b[i]); } } } }); this.edge = 0; } }
      loops.forEach((L, q) => { const a = face[0][q][0], b = face[1][q][0], n = L.length; for (let i = 0; i < n; i++) { const e = (i + 1) % n; this.t(a[i], a[e], b[e]); this.t(a[i], b[e], b[i]); } });
      this.out(mk); this.sharp(mk, o.deg === undefined ? soft > 1 ? 40 : 32 : o.deg);
      /* a flat side stays flat to the eye right up to where its edge begins to round off */
      this.caps.push(...flats); if (soft > 1) for (const [i0, i1] of flats) { const P = this.p, I = this.i, N = [0, 0, 0], L = []; for (let k = i0; k < i1; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, u = [0, 1, 2].map(j => P[b + j] - P[a + j]), v = [0, 1, 2].map(j => P[c + j] - P[a + j]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hyp(...n); if (l < 1e-10) continue; for (let j = 0; j < 3; j++) N[j] += n[j]; L.push([...n, l]); } const l = hyp(...N) || 1; let all = 0, flat = 0; for (const n of L) { all += n[3]; if ((n[0] * N[0] + n[1] * N[1] + n[2] * N[2]) / l / n[3] > .996) flat += n[3]; } if (flat > all * .98) for (let k = i0; k < i1; k++) { this.wn[I[k]] = 0; for (let j = 0; j < 3; j++) this.n[I[k] * 3 + j] = N[j] / l; } }
      return this;
    }
    /* bent from a rod or a strap: through points [x, y, z], r its thickness (a number, or [across, up], or a function of how far along). o.up: which way the strap's flat side faces.
       o.n: steps between two points, o.loop: closed, o.box: how square it is (2 round, 6 nearly flat sides) */
    pipe(pts, r, o) {
      o = o || {}; const C = o.n ? smooth(pts, o.n, o.loop) : pts, L = C.length, seg = o.seg || 8, e = 2 / (o.box || 2), R = []; let up = (o.up || [0, 1, 0]).slice();
      for (let i = 0; i < L; i++) {
        const a = C[o.loop ? (i + L - 1) % L : Math.max(0, i - 1)], b = C[o.loop ? (i + 1) % L : Math.min(L - 1, i + 1)], t = [0, 1, 2].map(k => b[k] - a[k]), l = hyp(...t) || 1; for (let k = 0; k < 3; k++) t[k] /= l; if (typeof o.face === 'function') up = o.face(C[i], i / (L - 1));
        const d = up[0] * t[0] + up[1] * t[1] + up[2] * t[2], u = up.map((v, k) => v - t[k] * d), ul = hyp(...u) || 1; for (let k = 0; k < 3; k++) u[k] /= ul; if (!o.face && !o.keep) up = u; const s = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]], q = typeof r === 'function' ? r(i / (L - 1), C[i]) : r, rx = Array.isArray(q) ? q[0] : q, ry = Array.isArray(q) ? q[1] : q;
        R.push(Array.from({ length: seg }, (_, j) => { const A = (j + (o.box > 2 ? .5 : 0)) / seg * TAU, c = Math.cos(A), n = Math.sin(A), x = Math.sign(c) * Math.pow(Math.abs(c), e) * rx, y = Math.sign(n) * Math.pow(Math.abs(n), e) * ry; return [0, 1, 2].map(k => C[i][k] + s[k] * x + u[k] * y); }));
      }
      if (o.loop) R.push(R[0].map(p => p.slice())); return this.rows(R, Object.assign({ deg: o.box > 2 ? 50 : 60, open: o.loop }, o));
    }
    ball(c, r, o) { o = o || {}; const R = Array.isArray(r) ? r : [r, r, r], n = o.seg || 12, m = o.ring || 8, L = []; for (let i = 1; i < m; i++) { const f = i / m * Math.PI, y = Math.cos(f), s = Math.sin(f); L.push(Array.from({ length: n }, (_, j) => { const a = j / n * TAU, p = [Math.cos(a) * s * R[0], y * R[1], Math.sin(a) * s * R[2]]; return [c[0] + p[0], c[1] + p[1], c[2] + p[2]]; })); } const mk = this.mark(), id = L.map((r0, i) => r0.map((p, j) => this.put(p, o, i, j))), T = this.put([c[0], c[1] + R[1], c[2]], o, 0, 0), B = this.put([c[0], c[1] - R[1], c[2]], o, m, 0); for (let i = 0; i < id.length - 1; i++) for (let j = 0; j < n; j++) { const e = (j + 1) % n; this.t(id[i][j], id[i][e], id[i + 1][e]); this.t(id[i][j], id[i + 1][e], id[i + 1][j]); } for (let j = 0; j < n; j++) { const e = (j + 1) % n; this.t(T, id[0][e], id[0][j]); this.t(B, id[id.length - 1][j], id[id.length - 1][e]); } this.out(mk); return this.sharp(mk, 80); }
    /* a block with broken edges */
    block(c, s, o) { o = o || {}; const a = s[2] / 2, b = s[1] / 2; return this.plate(round([[c[2] - a, c[1] - b, o.r], [c[2] + a, c[1] - b, o.r], [c[2] + a, c[1] + b, o.r], [c[2] - a, c[1] + b, o.r]]), s[0] / 2, Object.assign({ x: c[0], bev: Math.min(.0016, s[0] * .2, s[1] * .2, s[2] * .2) }, o)); }
    /* how much of the sky each spot sees: deep corners stay dark. o.h: how fine, in meters */
    shade(o) {
      o = o || {}; const P = this.p, N = this.n, I = this.i, h = o.h || .008, n = this.count; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = P[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
      const pad = 2, D = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / h) + pad * 2 + 1), g = new Uint8Array(D[0] * D[1] * D[2]), at = (x, y, z) => { const i = Math.floor((x - lo[0]) / h) + pad, j = Math.floor((y - lo[1]) / h) + pad, k = Math.floor((z - lo[2]) / h) + pad; return i < 0 || j < 0 || k < 0 || i >= D[0] || j >= D[1] || k >= D[2] ? -1 : (k * D[1] + j) * D[0] + i; };
      for (let t = 0; t < I.length; t += 3) { if (this.thin.some(r => t >= r[0] && t < r[1])) continue; const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, m = Math.min(40, Math.ceil(Math.max(hyp(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]), hyp(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]), hyp(P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2])) / h / .7)); for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { const p = u / m, q = v / m, r = 1 - p - q, i = at(P[a] * r + P[b] * p + P[c] * q, P[a + 1] * r + P[b + 1] * p + P[c + 1] * q, P[a + 2] * r + P[b + 2] * p + P[c + 2] * q); if (i >= 0) g[i] = 1; } }
      const S = []; for (let i = 0; i < 14; i++) { const y = 1 - (i + .5) / 14 * .92, a = i * 2.39996, s = Math.sqrt(1 - y * y); S.push([Math.cos(a) * s, y, Math.sin(a) * s]); } const far = [1.5, 2.8, 4.6, 7.2, 11];
      for (let i = 0; i < n; i++) {
        let x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2]; const l = hyp(x, y, z) || 1; x /= l; y /= l; z /= l; let ux = Math.abs(y) < .9 ? z : 1, uy = 0, uz = Math.abs(y) < .9 ? -x : 0; const q = ux * x + uy * y + uz * z; ux -= q * x; uy -= q * y; uz -= q * z; const ul = hyp(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul; const vx = y * uz - z * uy, vy = z * ux - x * uz, vz = x * uy - y * ux, px = P[i * 3] + x * h * 1.3, py = P[i * 3 + 1] + y * h * 1.3, pz = P[i * 3 + 2] + z * h * 1.3; let sum = 0, all = 0;
        for (const s of S) { const dx = ux * s[0] + x * s[1] + vx * s[2], dy = uy * s[0] + y * s[1] + vy * s[2], dz = uz * s[0] + z * s[1] + vz * s[2], w = .35 + s[1]; all += w; for (let k = 0; k < 5; k++) { const d = far[k] * h, c = at(px + dx * d, py + dy * d, pz + dz * d); if (c < 0) break; if (g[c]) { sum += w * (1 - far[k] / 15); break; } } }
        this.c[i * 4 + 3] *= M.clamp(1 - sum / all * (o.k || 1.25), .08, 1);
      } /* a flat side has corners only along its rim: it takes one shade all over, or long streaks would run across it */
      for (const [i0, i1] of this.caps) { const V = new Set(); for (let k = i0; k < i1; k++) V.add(I[k]); let a = 0; for (const v of V) a += this.c[v * 4 + 3]; a /= V.size || 1; for (const v of V) this.c[v * 4 + 3] = a; } return this;
    }
  }
  const k2 = s => s > 0 ? 0 : 1;
  G.GB = GB; G.fill = fill;
  /* a body whose outline is given from the side and from above: keys [[z, top, bottom, half its width, how boxy (2 oval … 5), how much wider below than above], …] */
  G.form = keys => {
    const z = keys.map(k => k[0]), f = [1, 2, 3, 4, 5].map(i => ease(z, keys.map(k => k[i] === undefined ? i === 4 ? 2.5 : 0 : k[i])));
    const at = (Z, a, off) => { const t = f[0](Z), b = f[1](Z), w = f[2](Z), e = 2 / f[3](Z), k = f[4](Z), c = Math.cos(a), s = Math.sin(a), h = (t - b) / 2, v = Math.sign(s) * Math.pow(Math.abs(s), e), q = off || 0; return [(w * (1 - k * v) + q) * Math.sign(c) * Math.pow(Math.abs(c), e), (t + b) / 2 + (h + q) * v, Z]; };
    return { z0: z[0], z1: z[z.length - 1], top: f[0], bot: f[1], wide: f[2], at, ring: (Z, n, off) => Array.from({ length: n }, (_, j) => at(Z, j / n * TAU, off)) };
  };
  /* the skin of such a body, or a sleeve that lies off above it between two places */
  G.skin = (b, F, o) => { o = o || {}; const z0 = o.z0 === undefined ? F.z0 : o.z0, z1 = o.z1 === undefined ? F.z1 : o.z1, step = o.step || .012, n = Math.max(1, Math.round((z1 - z0) / step)), R = []; for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n; const r = F.ring(z, o.seg || 20, typeof o.off === 'function' ? o.off(z, i / n) : o.off); R.push(o.warp ? r.map(o.warp) : r); } return b.rows(R, o); };

  /* ---------------- scrolls and emblems, drawn with a pen ---------------- */
  /* scrolls that repeat on all sides, as an engraver cuts them: raised leaves on a ground that is sunk and dark */
  function scrolls(n) {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, n, n); const k = n / 512, r = M.rng(41);
    const all = f => { for (const x of [-512, 0, 512]) for (const y of [-512, 0, 512]) { g.save(); g.scale(k, k); g.translate(x, y); f(); g.restore(); } };
    for (let i = 0; i < 1400; i++) { const x = r() * n, y = r() * n; g.fillStyle = r() < .5 ? '#1b1b1b' : '#3a3a3a'; g.fillRect(x, y, 1.6 * k, 1.6 * k); }
    /* an acanthus leaf: three lobes that curl over to one side, with a vein */
    const leaf = (x, y, a, l, w, d) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(1, d); for (const [q, k, t] of [[0, 1, 0], [.3, .74, .5], [.12, .6, -.62]]) { g.save(); g.translate(l * q * .5, 0); g.rotate(t); const L = l * k, W = w * k; g.fillStyle = k === 1 ? '#dadada' : '#c2c2c2'; g.beginPath(); g.moveTo(0, W * .3); g.bezierCurveTo(L * .1, -W * .9, L * .62, -W * 1.05, L, -W * .25); g.bezierCurveTo(L * .74, -W * .2, L * .5, W * .75, 0, W * .3); g.fill(); g.strokeStyle = '#5a5a5a'; g.lineWidth = Math.max(1.3, w * .1); g.beginPath(); g.moveTo(L * .08, W * .02); g.quadraticCurveTo(L * .5, -W * .42, L * .84, -W * .34); g.stroke(); g.restore(); } g.restore(); };
    const curl = (x, y, R, d, a0) => all(() => { const P = []; for (let i = 0; i <= 64; i++) { const t = i / 64, q = R * Math.pow(1 - t, .8) * .8 + 3, a = a0 + d * t * TAU * 1.42; P.push([x + Math.cos(a) * q, y + Math.sin(a) * q, a]); } for (let i = 1; i < 50; i += 4) { const p = P[i], t = i / 64; leaf(p[0], p[1], p[2] + d * .95, R * .5 * (1 - t * .78), R * .19 * (1 - t * .6), -d); } for (let i = 0; i < 64; i++) { g.strokeStyle = '#f4f4f4'; g.lineCap = 'round'; g.lineWidth = R * .12 * (1 - i / 64 * .5); g.beginPath(); g.moveTo(P[i][0], P[i][1]); g.lineTo(P[i + 1][0], P[i + 1][1]); g.stroke(); } const e = P[64]; g.fillStyle = '#f4f4f4'; for (let k = 0; k < 5; k++) { const b = a0 + k / 5 * TAU; g.beginPath(); g.ellipse(e[0] + Math.cos(b) * R * .1, e[1] + Math.sin(b) * R * .1, R * .085, R * .055, b, 0, TAU); g.fill(); } g.fillStyle = '#777'; g.beginPath(); g.arc(e[0], e[1], R * .045, 0, TAU); g.fill(); });
    /* sprigs fill what the big curls leave over, and stems join them */
    const stem = (x0, y0, x1, y1, x2, y2, w) => all(() => { g.strokeStyle = '#efefef'; g.lineCap = 'round'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); g.stroke(); });
    stem(222, 168, 262, 236, 290, 346, 11); stem(312, 168, 256, 210, 200, 322, 10); stem(470, 330, 520, 300, 560, 180, 10); stem(40, 340, 0, 300, -44, 180, 10); stem(180, 470, 250, 520, 330, 560, 9); for (const [x, y, a, l, d] of [[256, 30, .6, 46, 1], [256, 480, 2.4, 44, -1], [22, 250, 3.6, 46, 1], [490, 262, .2, 44, -1], [250, 250, 1.2, 52, 1], [262, 262, 4.2, 52, 1], [30, 20, 1.9, 42, -1], [482, 496, 5, 42, 1]]) all(() => leaf(x, y, a, l, l * .36, d));
    curl(124, 124, 118, 1, .4); curl(388, 388, 118, -1, 2.2); curl(388, 124, 104, -1, 3.5); curl(124, 388, 104, 1, 5.3);
    const d = g.getImageData(0, 0, n, n).data, h = new Float32Array(n * n); for (let i = 0; i < n * n; i++) h[i] = d[i * 4] / 255; const out = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += h[((y + j + n) % n) * n + (x + i + n) % n] * (i || j ? i && j ? 1 : 2 : 4); s = Math.min(.9999, s / 16) * 255; const q = (y * n + x) * 4; out[q] = Math.floor(s); out[q + 1] = (s % 1) * 255; out[q + 2] = 128; out[q + 3] = 255; } return { n, data: out };
  }
  /* sixteen emblems, each in a square of its own, white where metal is let in */
  const MARKS = G.MARKS = ['sun', 'crown', 'stag', 'bird', 'mammoth', 'bolt', 'horns', 'rex', 'peak', 'flame', 'fox', 'shoe', 'kudu', 'wave', 'owl', 'claw'];
  function emblems(n) {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); const S = n / 4; g.lineJoin = g.lineCap = 'round';
    const path = (d, o) => { const p = new Path2D(d); if (o && o.line) { g.lineWidth = o.line; g.strokeStyle = o.cut ? '#000' : '#fff'; g.stroke(p); } else { g.fillStyle = o && o.cut ? '#000' : '#fff'; g.fill(p); } }, dot = (x, y, r, cut) => { g.fillStyle = cut ? '#000' : '#fff'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    const D = {
      sun: () => { dot(50, 50, 15); g.lineWidth = 2.4; g.strokeStyle = '#000'; g.beginPath(); g.arc(50, 50, 10, 0, TAU); g.stroke(); for (let k = 0; k < 16; k++) { g.save(); g.translate(50, 50); g.rotate(k / 16 * TAU); path(k % 2 ? 'M-3 -19 L0 -33 L3 -19 Z' : 'M-4.6 -18.5 Q-3 -32 0 -46 Q3 -32 4.6 -18.5 Z'); g.restore(); } },
      crown: () => { path('M14 72 L10 32 L29 52 L39 22 L50 47 L61 22 L71 52 L90 32 L86 72 Q50 64 14 72 Z'); for (const [x, y] of [[10, 27], [39, 17], [61, 17], [90, 27]]) dot(x, y, 5); path('M16 78 Q50 70 84 78 L83 86 Q50 78 17 86 Z'); path('M26 68 Q50 62 74 68', { line: 2.6, cut: 1 }); dot(50, 57, 3.6, 1); dot(33, 60, 2.6, 1); dot(67, 60, 2.6, 1); },
      stag: () => { path('M50 52 C40 50 38 58 41 68 C43 76 46 84 50 92 C54 84 57 76 59 68 C62 58 60 50 50 52 Z'); path('M40 57 C32 52 26 53 22 57 C28 62 34 64 41 62 Z M60 57 C68 52 74 53 78 57 C72 62 66 64 59 62 Z'); for (const s of [1, -1]) { g.save(); g.translate(50, 0); g.scale(s, 1); path('M4 52 C14 46 26 42 30 28 C31 20 29 12 25 6 M12 47 C8 38 9 30 13 24 M22 41 C18 30 20 20 20 14 M28 34 C36 32 41 26 42 17 M30 24 C36 21 38 15 37 9', { line: 4.2 }); g.restore(); } dot(45, 62, 1.8, 1); dot(55, 62, 1.8, 1); path('M46 84 L54 84', { line: 2, cut: 1 }); },
      bird: () => { path('M94 40 L66 33 C60 24 48 22 41 29 C34 36 30 44 22 50 L6 70 L16 68 L12 78 L24 70 L26 80 C40 76 54 70 60 58 C64 50 65 44 66 40 Z'); path('M34 46 C44 46 50 52 50 62 M28 54 C37 54 42 60 41 69 M40 39 C50 39 56 45 57 54', { line: 2.4, cut: 1 }); dot(57, 33, 2.4, 1); path('M48 74 L50 84 M42 76 L43 86', { line: 2.6 }); },
      mammoth: () => { path('M14 46 C18 30 32 24 46 24 C52 14 66 13 72 22 C78 28 80 36 79 46 C79 58 82 66 88 72 C92 76 90 82 84 80 C76 76 72 66 71 56 L68 60 C66 68 67 76 66 86 L57 86 L56 70 C50 73 42 73 36 71 L35 86 L26 86 L25 68 C20 64 16 60 14 52 L10 62 Z'); path('M73 50 C82 62 94 60 96 44', { line: 4 }); dot(70, 32, 2, 1); path('M56 30 C62 36 62 44 57 50', { line: 2.4, cut: 1 }); path('M30 40 L29 50 M40 36 L39 48 M49 40 L48 50', { line: 2, cut: 1 }); },
      bolt: () => { path('M58 6 L24 54 L44 54 L34 94 L76 40 L54 40 L68 6 Z'); path('M20 24 Q12 36 14 50 M80 52 Q88 66 82 80', { line: 3 }); },
      horns: () => { path('M50 92 C40 86 36 74 34 60 C30 52 24 46 22 38 C30 42 38 42 44 40 L50 34 L56 40 C62 42 70 42 78 38 C76 46 70 52 66 60 C64 74 60 86 50 92 Z'); for (const s of [1, -1]) { g.save(); g.translate(50, 0); g.scale(s, 1); path('M9 43 C22 40 32 28 33 8 C44 24 40 46 18 53 Z'); g.restore(); } path('M44 66 L40 62 M56 66 L60 62', { line: 3.4, cut: 1 }); path('M50 62 L46 78 L54 78 Z', { cut: 1 }); },
      rex: () => { path('M6 42 C10 28 26 20 44 20 C62 18 82 24 92 38 C96 46 94 56 86 58 L74 56 L70 64 L62 56 L58 65 L50 56 L46 65 L38 56 L34 64 L28 57 C18 56 8 52 6 42 Z'); path('M22 68 L32 74 L38 66 L44 75 L50 67 L56 75 L62 67 L70 74 L80 66 C84 76 74 86 58 88 L34 86 C26 84 22 76 22 68 Z'); g.fillStyle = '#000'; g.beginPath(); g.ellipse(64, 34, 7, 5.5, .2, 0, TAU); g.fill(); g.beginPath(); g.ellipse(42, 38, 6, 7.5, .5, 0, TAU); g.fill(); g.beginPath(); g.ellipse(17, 36, 3, 2.2, 0, 0, TAU); g.fill(); },
      peak: () => { path('M6 84 L36 24 L52 54 L62 38 L94 84 Z'); path('M36 24 L27 43 L33 48 L37 42 L43 50 L46 43 Z M62 38 L54 50 L60 56 L64 51 L70 57 L71 51 Z', { cut: 1 }); for (let k = 0; k < 6; k++) { g.save(); g.translate(78, 20); g.rotate(k / 6 * TAU); path('M0 0 L0 -13 M0 -8 L-4 -12 M0 -8 L4 -12', { line: 2.2 }); g.restore(); } },
      flame: () => { path('M50 94 C26 94 16 76 24 58 C28 48 36 44 36 30 C46 36 48 44 47 52 C54 44 56 26 48 8 C68 20 74 38 70 52 C74 50 76 44 76 38 C88 56 86 92 50 94 Z'); path('M50 88 C38 88 34 78 40 68 C43 63 48 61 49 53 C60 62 66 74 62 81 C59 86 55 88 50 88 Z', { cut: 1 }); path('M50 84 C45 84 43 79 46 74 C50 70 51 68 51 65 C57 71 58 78 55 82 Z'); },
      fox: () => { path('M50 90 L36 70 L14 54 L16 12 L38 30 Q50 26 62 30 L84 12 L86 54 L64 70 Z'); path('M22 24 L24 40 L34 33 Z M78 24 L76 40 L66 33 Z', { cut: 1 }); path('M50 84 L41 69 L24 56 C34 54 42 58 50 66 C58 58 66 54 76 56 L59 69 Z', { cut: 1 }); path('M45 80 L55 80 L50 88 Z'); path('M32 47 L42 51 M68 47 L58 51', { line: 4, cut: 1 }); },
      shoe: () => { path('M24 14 C4 50 20 92 50 92 C80 92 96 50 76 14 L62 18 C76 46 68 76 50 76 C32 76 24 46 38 18 Z'); for (const [x, y] of [[27, 30], [24, 46], [28, 62], [38, 77], [62, 77], [72, 62], [76, 46], [73, 30]]) dot(x, y, 2.6, 1); },
      kudu: () => { path('M50 58 C43 58 42 64 44 72 L50 92 L56 72 C58 64 57 58 50 58 Z'); path('M43 64 L26 58 L38 70 Z M57 64 L74 58 L62 70 Z'); for (const s of [1, -1]) { g.save(); g.translate(50, 0); g.scale(s, 1); path('M4 58 C20 54 24 46 14 40 C6 34 12 26 22 24 C32 21 32 12 24 4', { line: 6 }); g.restore(); } dot(47, 68, 1.4, 1); dot(53, 68, 1.4, 1); },
      wave: () => { for (let k = 0; k < 3; k++) path(`M8 ${54 + k * 14} C18 ${42 + k * 14} 28 ${42 + k * 14} 36 ${54 + k * 14} C44 ${66 + k * 14} 54 ${66 + k * 14} 62 ${54 + k * 14} C70 ${42 + k * 14} 82 ${42 + k * 14} 92 ${54 + k * 14}`, { line: 5 }); for (const [x, y] of [[26, 12], [44, 22], [62, 10], [78, 24]]) path(`M${x} ${y} C${x - 7} ${y + 12} ${x - 5} ${y + 18} ${x} ${y + 18} C${x + 5} ${y + 18} ${x + 7} ${y + 12} ${x} ${y} Z`); },
      owl: () => { path('M20 14 L34 24 Q50 18 66 24 L80 14 C84 34 86 52 78 70 C72 84 60 92 50 94 C40 92 28 84 22 70 C14 52 16 34 20 14 Z'); dot(36, 42, 13, 1); dot(64, 42, 13, 1); dot(36, 42, 9); dot(64, 42, 9); dot(37, 42, 4, 1); dot(63, 42, 4, 1); path('M45 52 L55 52 L50 64 Z', { cut: 1 }); path('M34 70 Q38 76 42 70 Q46 76 50 70 Q54 76 58 70 Q62 76 66 70 M38 80 Q42 86 46 80 Q50 86 54 80 Q58 86 62 80', { line: 2.4, cut: 1 }); },
      claw: () => { for (let k = 0; k < 4; k++) { const x = 20 + k * 20, y = Math.abs(k - 1.5) * 5; path(`M${x + 6} ${8 + y} C${x - 2} ${34 + y} ${x - 8} ${58 + y} ${x - 12} ${86 + y * .4} C${x} ${66 + y} ${x + 10} ${40 + y} ${x + 6} ${8 + y} Z`); } }
    };
    MARKS.forEach((k, i) => { g.save(); g.translate((i % 4) * S, Math.floor(i / 4) * S); g.beginPath(); g.rect(0, 0, S, S); g.clip(); g.translate(S * .07, S * .07); g.scale(S / 100 * .86, S / 100 * .86); D[k](); g.restore(); });
    const d = g.getImageData(0, 0, n, n).data, out = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, w = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = M.clamp(x + i, 0, n - 1), Y = M.clamp(y + j, 0, n - 1), q = i || j ? i && j ? 1 : 2 : 4; s += d[(Y * n + X) * 4] * q; w += q; } out[y * n + x] = s / w; } return { n, data: out };
  }
  G.paint = low => ({ scrolls: scrolls(low ? 256 : 512), marks: emblems(low ? 512 : 1024) });
  G.mark = k => MARKS.indexOf(k);
})(typeof window !== 'undefined' ? window : globalThis);
