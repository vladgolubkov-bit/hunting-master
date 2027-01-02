/* Hunting Master: mesh builder and the plant, rock and mountain models.
   Every shape in the game is generated here in code; there are no model files. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M;
  const models = HM.models = HM.models || {};
  const TAU = Math.PI * 2;

  /* the picture of leaves painted by leaves.js: four cells across, three down. solid: a spot with leaf everywhere, for bark and stone */
  const CELL = HM.leafCells = { cols: 4, rows: 3, names: ['maple', 'oak', 'birch', 'shrub', 'needle', 'cypress', 'moss', 'sage', 'acacia', 'bamboo', 'palm', 'banana'], solid: [1 - 13 / 2048, 1 - 13 / 1536] };

  class MB {
    constructor() { this.p = []; this.n = []; this.c = []; this.b = []; this.i = []; this.bone = [0, 0, 0]; this.mat = 0; this.xf = null; this.m = null; this.w = 0; this.wn = []; this.uv = null; this.lite = 0; }
    /* where the vertices since a mark go when the plant is far away, so that detail can melt away instead of switching */
    aim(mk, to) { const m = this.m = this.m || []; for (let q = mk[0]; q < this.count; q++) m[q] = to(q - mk[0], [this.p[q * 3], this.p[q * 3 + 1], this.p[q * 3 + 2]]); return this; }
    get count() { return this.p.length / 3; }
    /* everything built so far stops a shot. What comes after it, leaves and twigs, lets one through */
    firm() { this.solid = this.i.length; return this; }
    /* what comes after this lies hidden inside: it needs no shadow of its own */
    hid() { this.inner = this.i.length; return this; }
    v(x, y, z, col, a, bone, mat) {
      if (this.xf) { const o = HM.m4.pt([0, 0, 0], this.xf, x, y, z); x = o[0]; y = o[1]; z = o[2]; }
      const k = this.count, b = bone || this.bone;
      this.p.push(x, y, z); this.n.push(0, 0, 0);
      this.c.push(col[0], col[1], col[2], a || 0);
      this.b.push(b[0], b[1], b[2], mat === undefined ? this.mat : mat); this.wn.push(this.w);
      return k;
    }
    t(a, b, c) { this.i.push(a, b, c); }
    /* a vertex that shows the point u, v of a leaf picture (0, 0 is its top left), with its normal given */
    lv(p, col, a, cell, u, v, n) {
      const k = this.v(p[0], p[1], p[2], col, a), i = CELL.names.indexOf(cell), e = .004;
      (this.uv = this.uv || [])[k] = [(i % CELL.cols + M.lerp(e, 1 - e, u)) / CELL.cols, (Math.floor(i / CELL.cols) + M.lerp(e, 1 - e, v)) / CELL.rows];
      this.n[k * 3] = n[0]; this.n[k * 3 + 1] = n[1]; this.n[k * 3 + 2] = n[2]; return k;
    }
    /* A card with a leaf picture on it that turns to face whoever looks (card() in shaders.js), so that nobody ever sees its edge.
       c: its middle, up: which way its top points, e: half its size, n: the way the crown faces there, col: colours at the foot and the top.
       o.long: a spray of needles or a strand of moss, which keeps its own direction and only rolls about it. o.half: how much of the picture's width to use.
       o.gone: not there in the light copy far away. o.same: there, but no larger than up close */
    card(c, up, e, cell, col, a, n, o) {
      const l = Math.hypot(up[0], up[1], up[2]) || 1, w = o.half || 1, q = [...up.map(x => Math.round((x / l + 1) * 127.5)), Math.min(255, Math.round(e * 100))], id = []; q[0] = Math.min(255, q[0] & 254 | (o.long ? 1 : 0));
      for (const [u, v] of [[.5 - w / 2, 1], [.5 + w / 2, 1], [.5 + w / 2, 0], [.5 - w / 2, 0]]) { const k = this.lv(c, col[1 - v], a[1 - v], cell, u, v, n); this.wn[k] = o.gone || this.lite ? -2 : o.same ? -.6 : -1; (this.ax = this.ax || [])[k] = q; id.push(k); }
      this.t(id[0], id[1], id[2]); this.t(id[0], id[2], id[3]);
    }
    /* smooth normals for everything added since index marks */
    smooth(iv, ii) {
      const p = this.p, n = this.n;
      for (let k = ii; k < this.i.length; k += 3) {
        const a = this.i[k] * 3, b = this.i[k + 1] * 3, c = this.i[k + 2] * 3;
        const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
        for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; }
      }
      return this;
    }
    mark() { return [this.count, this.i.length]; }
    /* bend normals towards "away from a centre", for soft leafy shading */
    puff(mk, cx, cy, cz, k, up) {
      for (let q = mk[0]; q < this.count; q++) {
        const o = q * 3;
        let x = this.p[o] - cx, y = this.p[o + 1] - cy + (up || 0), z = this.p[o + 2] - cz, l = Math.hypot(x, y, z) || 1;
        const m = Math.hypot(this.n[o], this.n[o + 1], this.n[o + 2]) || 1;
        this.n[o] = M.lerp(this.n[o] / m, x / l, k); this.n[o + 1] = M.lerp(this.n[o + 1] / m, y / l, k); this.n[o + 2] = M.lerp(this.n[o + 2] / m, z / l, k);
      }
      return this;
    }
    /* loft: rings = [{p:[x,y,z], r:[rx,ry], b:[bone,bone,weight], a}], col(u, t, ring) gives the colour; u is -1 under to 1 on top */
    tube(rings, seg, col, o) {
      o = o || {};
      const mk = this.mark(), up = o.up || [0, 1, 0], L = rings.length, id = [];
      for (let k = 0; k < L; k++) {
        const g = rings[k], A = rings[Math.max(0, k - 1)].p, B = rings[Math.min(L - 1, k + 1)].p;
        let tx = B[0] - A[0], ty = B[1] - A[1], tz = B[2] - A[2], l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
        let sx = up[1] * tz - up[2] * ty, sy = up[2] * tx - up[0] * tz, sz = up[0] * ty - up[1] * tx; l = Math.hypot(sx, sy, sz);
        if (l < 1e-4) { sx = 1; sy = 0; sz = 0; l = 1; }
        sx /= l; sy /= l; sz /= l;
        const ux = ty * sz - tz * sy, uy = tz * sx - tx * sz, uz = tx * sy - ty * sx;
        const rx = Array.isArray(g.r) ? g.r[0] : g.r, ry = Array.isArray(g.r) ? g.r[1] : g.r, row = [];
        for (let j = 0; j < seg; j++) {
          const a = j / seg * TAU + (o.phase || 0), c = Math.cos(a), s = Math.sin(a);
          const e = g.low && s < 0 ? g.low : 1, f = o.rib && j % 2 ? 1 - o.rib : 1;
          const x = g.p[0] + (sx * c * rx + ux * s * ry * e) * f, y = g.p[1] + (sy * c * rx + uy * s * ry * e) * f, z = g.p[2] + (sz * c * rx + uz * s * ry * e) * f;
          row.push(this.v(x, y, z, typeof col === 'function' ? col(s, k / (L - 1), k, c) : col, g.a, g.b, o.mat));
        }
        id.push(row);
      }
      for (let k = 0; k < L - 1; k++) for (let j = 0; j < seg; j++) {
        const a = id[k][j], b = id[k][(j + 1) % seg], c = id[k + 1][(j + 1) % seg], d = id[k + 1][j];
        this.t(a, b, c); this.t(a, c, d);
      }
      const cap = (row, g, flip) => {
        const m = this.v(g.p[0], g.p[1], g.p[2], typeof col === 'function' ? col(0, flip ? 0 : 1, flip ? 0 : L - 1, 0) : col, g.a, g.b, o.mat);
        for (let j = 0; j < seg; j++) { const a = row[j], b = row[(j + 1) % seg]; if (flip) this.t(m, b, a); else this.t(m, a, b); }
      };
      if (!o.open) { cap(id[0], rings[0], true); cap(id[L - 1], rings[L - 1], false); }
      return this.smooth(mk[0], mk[1]);
    }
    /* straight cylinder or cone with crisp ends */
    cyl(a, b, r0, r1, seg, col, o) {
      const f = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], up = Math.abs(f[1]) > Math.hypot(f[0], f[2]) * 3 ? [0, 0, 1] : [0, 1, 0];
      return this.tube([{ p: a, r: r0 * .001 }, { p: a, r: r0 }, { p: a, r: r0 }, { p: b, r: r1 }, { p: b, r: r1 }, { p: b, r: r1 * .001 }].map((g, i) => {
        /* nudge duplicates apart so directions stay defined */
        const k = [-.0006, -.0004, 0, 1, 1.0004, 1.0006][i];
        return { p: [a[0] + f[0] * k, a[1] + f[1] * k, a[2] + f[2] * k], r: g.r, b: o && o.b, a: o && o.a };
      }), seg, col, Object.assign({ up, open: true }, o));
    }
    ell(c, r, seg, ring, col, o) {
      const mk = this.mark(), id = [], R = Array.isArray(r) ? r : [r, r, r];
      for (let k = 0; k <= ring; k++) {
        const f = k / ring * Math.PI, y = Math.cos(f), s = Math.sin(f), row = [];
        for (let j = 0; j < seg; j++) {
          const a = j / seg * TAU;
          row.push(this.v(c[0] + Math.cos(a) * s * R[0], c[1] + y * R[1], c[2] + Math.sin(a) * s * R[2], typeof col === 'function' ? col(y, Math.sin(a) * s) : col, o && o.a, o && o.b, o && o.mat));
        }
        id.push(row);
      }
      for (let k = 0; k < ring; k++) for (let j = 0; j < seg; j++) {
        const a = id[k][j], b = id[k][(j + 1) % seg], d = id[k + 1][j], e = id[k + 1][(j + 1) % seg];
        if (k) this.t(a, b, e); if (k < ring - 1) this.t(a, e, d);
      }
      return this.smooth(mk[0], mk[1]);
    }
    /* box with flat faces; m is an optional matrix */
    box(c, s, col, o) {
      const x = s[0] / 2, y = s[1] / 2, z = s[2] / 2, tp = o && o.taper || 1;
      const mk = this.mark();
      const f = [[[x, -y, -z], [x, y, -z], [x, y, z], [x, -y, z]], [[-x, -y, z], [-x, y, z], [-x, y, -z], [-x, -y, -z]],
        [[-x, y, -z], [-x, y, z], [x, y, z], [x, y, -z]], [[-x, -y, z], [-x, -y, -z], [x, -y, -z], [x, -y, z]],
        [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]], [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]]];
      f.forEach((q, i) => {
        const id = q.map(p => this.v(c[0] + p[0] * (p[1] > 0 ? tp : 1), c[1] + p[1], c[2] + p[2] * (p[1] > 0 ? tp : 1), typeof col === 'function' ? col(p, i) : col, o && o.a, o && o.b, o && o.mat));
        this.t(id[0], id[1], id[2]); this.t(id[0], id[2], id[3]);
      });
      return this.smooth(mk[0], mk[1]);
    }
    /* flat-shaded polygon, both sides */
    /* a thin blade that may curve: rows of two points from the root up, then its tip. Seen from both sides */
    blade(rows, tip, col) {
      for (const s of [1, -1]) {
        const mk = this.mark(), V = p => this.v(p[0], p[1], p[2], col(p), p[3]), T = (a, b, c) => s > 0 ? this.t(a, b, c) : this.t(a, c, b), id = rows.map(w => w.map(V)), e = V(tip), n = id.length - 1;
        for (let k = 0; k < n; k++) { T(id[k][0], id[k][1], id[k + 1][1]); T(id[k][0], id[k + 1][1], id[k + 1][0]); } T(id[n][0], id[n][1], e); this.smooth(mk[0], mk[1]);
      }
      return this;
    }
    poly(pts, col, o) {
      for (const s of [1, -1]) {
        const mk = this.mark(), id = pts.map(p => this.v(p[0], p[1], p[2], typeof col === 'function' ? col(p) : col, p[3] !== undefined ? p[3] : o && o.a, o && o.b, o && o.mat));
        for (let k = 1; k < id.length - 1; k++) if (s > 0) this.t(id[0], id[k], id[k + 1]); else this.t(id[0], id[k + 1], id[k]);
        this.smooth(mk[0], mk[1]);
      }
      return this;
    }
    /* subdivided icosahedron; push(dir) returns a radius factor */
    ico(c, r, det, push, col, o) {
      o = o || {};
      const t = (1 + Math.sqrt(5)) / 2, R = Array.isArray(r) ? r : [r, r, r];
      let vs = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v => { const l = Math.hypot(...v); return v.map(x => x / l); });
      let fs = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
      const par = [];
      for (let d = 0; d < det; d++) {
        const mid = {}, nf = [], m = (a, b) => {
          const k = a < b ? a + '_' + b : b + '_' + a;
          if (mid[k] === undefined) { const q = [0, 1, 2].map(i => vs[a][i] + vs[b][i]), l = Math.hypot(...q); mid[k] = vs.push(q.map(x => x / l)) - 1; par[mid[k]] = [a, b]; }
          return mid[k];
        };
        for (const f of fs) { const a = m(f[0], f[1]), b = m(f[1], f[2]), e = m(f[2], f[0]); nf.push([f[0], a, e], [f[1], b, a], [f[2], e, b], [a, b, e]); }
        fs = nf;
      }
      const k = vs.map(v => push ? push(v) : 1), at = i => [c[0] + vs[i][0] * R[0] * k[i], c[1] + vs[i][1] * R[1] * k[i], c[2] + vs[i][2] * R[2] * k[i]];
      const mk = this.mark();
      if (o.flat) for (const f of fs) {
        const q = f.map(at), id = q.map((p, i) => this.v(p[0], p[1], p[2], typeof col === 'function' ? col(vs[f[i]], p) : col, o.a, o.b, o.mat));
        this.t(id[0], id[1], id[2]);
      } else {
        const id = vs.map((v, i) => { const p = at(i); return this.v(p[0], p[1], p[2], typeof col === 'function' ? col(v, p) : col, o.a, o.b, o.mat); });
        for (const f of fs) this.t(id[f[0]], id[f[1]], id[f[2]]);
        /* far away it settles into the plain 20-sided ball */
        if (o.far) { const to = []; vs.forEach((v, i) => { to[i] = par[i] ? to[par[i][0]].map((x, k) => (x + to[par[i][1]][k]) / 2) : [0, 1, 2].map(k => c[k] + v[k] * R[k] * o.far); }); this.aim(mk, q => to[q]); }
      }
      return this.smooth(mk[0], mk[1]);
    }
    done() {
      const n = this.count, nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), bon = new Uint8Array(n * 4);
      for (let k = 0; k < n; k++) {
        const a = this.n[k * 3], b = this.n[k * 3 + 1], c = this.n[k * 3 + 2], l = Math.hypot(a, b, c) || 1;
        nor[k * 4] = a / l * 127; nor[k * 4 + 1] = b / l * 127; nor[k * 4 + 2] = c / l * 127; nor[k * 4 + 3] = this.wn[k] * 63;
        for (let j = 0; j < 4; j++) col[k * 4 + j] = M.sat(this.c[k * 4 + j]) * 255;
        bon[k * 4] = this.b[k * 4]; bon[k * 4 + 1] = this.b[k * 4 + 1]; bon[k * 4 + 2] = M.sat(this.b[k * 4 + 2]) * 255; bon[k * 4 + 3] = this.b[k * 4 + 3];
      }
      if (this.ax) this.ax.forEach((q, k) => bon.set(q, k * 4));
      /* the far shape: a full plant keeps its place while its sprigs melt. A light copy has none, so it sinks into its root at the end of sight */
      let mor = null; if (this.m || (this.ax && !this.lite)) { mor = new Float32Array(this.p); if (this.m) this.m.forEach((t, q) => { mor.set(t, q * 3); }); }
      let uv = null; if (this.uv) { uv = new Uint16Array(n * 2); for (let k = 0; k < n; k++) { const q = this.uv[k] || CELL.solid; uv[k * 2] = q[0] * 65535; uv[k * 2 + 1] = q[1] * 65535; } }
      return { pos: new Float32Array(this.p), nor, col, bon, mor, uv, idx: n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), solid: this.solid || 0, shade: this.inner || this.i.length };
    }
  }
  HM.MB = MB;

  const hx = M.hex, mix = M.mix3;
  const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

  /* ---------- plants ---------- */
  /* skin: 1 rough bark, 2 birch */
  function trunk(b, r, h, r0, col, lean, seg, skin, thin) {
    const lx = (r() - .5) * lean, lz = (r() - .5) * lean, g = [];
    for (let k = 0; k <= 4; k++) { const t = k / 4; g.push({ p: [lx * t * t * h, t * h - .25 * (k === 0), lz * t * t * h], r: r0 * (k === 0 ? 1.55 : 1 - t * (thin || .72)), a: t * .1 }); }
    b.w = skin || 1; b.tube(g, seg || 6, (u, t, k, c) => shade(col, .86 + .1 * c + .1 * t), { up: [0, 0, 1], open: true }).firm(); b.w = 0;
    return [lx * h, h, lz * h];
  }
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /* Trees keep three versions: 0 the full one, 1 a light copy with every fourth sprig of leaves, but larger, which the
     full one melts into exactly with distance, and 2 plain shapes that only cast wide, soft shadows */
  const FEW = 4, BIG = Math.pow(FEW, .44);   /* the same number stands in card() in shaders.js */
  /* sprigs of leaves all over a rounded mass: small cards with a picture of a twig on them. The light falls on them as if the
     mass were smooth, so the crown looks round and soft. They come out as a list, so that a whole crown can be drawn from the outside in.
     o: cell, size, A dark, B light, roll how far a sprig may tip over */
  function sprigs(r, c, rad, n, o, cc, low, out) {
    const off = r() * TAU, H = o.h || [c[1] - rad[1], c[1] + rad[1]];
    for (let k = 0; k < n; k++) {
      const u = M.clamp(1 - 2 * (k + .5) / n + (r() - .5) * .16, -1, 1), a = off + k * 2.39996 + (r() - .5) * .5, s = Math.sqrt(1 - u * u), d = [Math.cos(a) * s, u, Math.sin(a) * s], q = M.lerp(o.in || .5, 1, Math.sqrt(r())), m = [c[0] + d[0] * rad[0] * q, c[1] + d[1] * rad[1] * q, c[2] + d[2] * rad[2] * q];
      const tip = (r() - .5) * 2 * (o.roll === undefined ? 1 : o.roll), f = r() * TAU, up = [Math.cos(f) * Math.sin(tip), Math.cos(tip), Math.sin(f) * Math.sin(tip)], e = o.size * (.78 + r() * .44) * .5 * (low ? BIG : 1), tone = r(), hue = r();
      if (low && (low > 1 || k % FEW)) continue;
      /* lighter high up and outside, darker underneath and inside */
      const hi = M.sat((m[1] - H[0]) / (H[1] - H[0])), col = shade(mix(o.A, o.B, M.sat(.08 + hi * .42 + tone * .55)), (.6 + .4 * M.smooth(.5, .95, q)) * (.76 + .28 * hi)), hc = [col[0] * (1 + (hue - .5) * .14), col[1] * (1 - (hue - .5) * .1), col[2]], w = nrm(add(m, cc, -1));
      out.push([q, b => b.card(m, up, e, o.cell, [shade(hc, .88), shade(hc, 1.1)], [.5 + .25 * hi, .5 + .25 * hi], nrm([w[0] * .62 + d[0] * .4, w[1] * .62 + d[1] * .4 + .2, w[2] * .62 + d[2] * .4]), { gone: k % FEW > 0 }), m]);
    }
  }
  /* the shade inside a crown: a large, dark sprig in the middle of every mass of leaves, so that little sky shows through */
  function inside(b, c, rad, o, k) { const e = Math.min(1.35, rad[0] * (k || .8)); b.card(c, [.2, 1, .1], e, o.cell, [shade(o.A, .66), shade(o.A, .8)], [.45, .45], [0, 1, 0], { same: 1 }); }
  /* a plain ball of shade for the soft shadows */
  function heart(b, c, rad, col, k) { b.ico(c, rad.map(x => x * k), 0, null, v => shade(col, .8 + .3 * v[1]), { a: .24 }); }
  /* a bough: from the trunk out into a mass of leaves, with two smaller ones leaving it */
  function bough(b, r, p, c, w, col, skin) {
    const mid = [M.lerp(p[0], c[0], .45), M.lerp(p[1], c[1], .34), M.lerp(p[2], c[2], .45)], g = [{ p, r: w }, { p: mid, r: w * .74 }, { p: add(mid, add(c, mid, -1), .62), r: w * .4 }, { p: add(c, add(c, mid, -1), .1), r: w * .06 }], one = (g, n) => { const mk = b.mark(); b.tube(g, n, shade(col, .92), { up: [.3, .05, 1], open: true }); b.aim(mk, q => g[Math.min(g.length - 1, Math.floor(q / n))].p); };
    b.w = skin || 1; one(g, 5);
    for (const s of [1, -1]) { const q = .35 + r() * .3, st = [M.lerp(mid[0], c[0], q * .6), M.lerp(mid[1], c[1], q * .6), M.lerp(mid[2], c[2], q * .6)], dx = c[0] - p[0], dz = c[2] - p[2], l = .55 + r() * .3; one([{ p: st, r: w * .4 }, { p: [st[0] + (dx * .35 - dz * s * .4) * l, st[1] + (c[1] - p[1]) * .3 * l + .12, st[2] + (dz * .35 + dx * s * .4) * l], r: w * .16 }], 4); }
    b.w = 0;
  }
  function broadleaf(seed, o, low) {
    const r = M.rng(seed), b = new MB(), h = o.h, bark = hx(o.bark), A = hx(o.dark), B = hx(o.lite), skin = o.birch ? 2 : 1; b.lite = low;
    const top = trunk(b, r, h * .6, h * (o.thick || .026), bark, .1, 8, skin), no = new MB(), full = low ? no : b;   /* parts the far version leaves out still use up their random numbers */
    const cy = h * (o.mid || .7), n = o.lobes, cc = [top[0], cy - h * .12, top[2]], L = [];
    for (let k = 0; k < n; k++) {
      const a = k * 2.39996 + r() * .5, t = k / n, d = k ? o.w * (.36 + r() * .24) * (o.birch ? 1 - t * .35 : 1) : o.w * .06, y = k ? cy + h * M.lerp(-.12, .13, (k * 3 % n) / n) + (r() - .5) * h * .05 : cy + h * .17, q = o.w * (k ? .43 + r() * .13 : .52); L.push([[top[0] + Math.cos(a) * d, y, top[2] + Math.sin(a) * d], [q, q * (o.squash || .8), q]]);
    }
    const H = [Math.min(...L.map(l => l[0][1] - l[1][1])), Math.max(...L.map(l => l[0][1] + l[1][1]))];
    const S = []; L.forEach(([c, rad], k) => {
      const f = M.clamp(.34 + (c[1] - H[0]) / (H[1] - H[0]) * .22, .34, .58) / .6, p = [top[0] * f * f, h * .6 * f, top[2] * f * f]; bough(full, r, p, c, h * (o.thick || .026) * (k ? .44 : .5), bark, skin);
      if (low > 1) heart(b, c, rad, A, 1.1);
      sprigs(r, c, rad, o.n || 16, { cell: o.cell, size: o.size, A, B, h: H, roll: o.roll, in: o.in }, cc, low, S);
    });
    S.sort((x, y) => y[0] - x[0]).forEach(q => q[1](b));
    b.hid(); if (low < 2) L.forEach(([c, rad]) => inside(b, c, rad, { A, cell: o.cell }));
    return b.done();
  }
  /* pines and spruces: rings of boughs, longest at the bottom, drooping under their own weight. Each bough is a row of sprays of
     needles: one at its tip, and others that leave it to the left and the right */
  function conifer(seed, o, low) {
    const r = M.rng(seed), b = new MB(), h = o.h, A = hx(o.dark), B = hx(o.lite), W = o.rings, S = []; b.lite = low;
    trunk(b, r, h * .95, h * .019, hx(o.bark), .015, low ? 5 : 7, 1, .9);
    if (low > 1) { for (let k = 0; k < 6; k++) { const t = k / 5, y = M.lerp(h * o.base, h * .8, t), q = M.lerp(o.r, o.r * .25, t), hh = h * .26, id = [], ap = b.v(0, y + hh, 0, A, .2); for (let j = 0; j < 9; j++) { const a = j / 9 * TAU + k; id.push(b.v(Math.cos(a) * q, y - hh * .1, Math.sin(a) * q, A, .4)); } id.forEach((v, j) => b.t(ap, id[(j + 1) % 9], v)); } return b.done(); }
    let id = 0; for (let i = 0; i < W; i++) {
      const t = i / (W - 1), y0 = M.lerp(h * o.base, h * .955, Math.pow(t, .93)), n = Math.round(M.lerp(o.per, 4.6, Math.pow(t, 1.3))), R = M.lerp(o.r, .3, Math.pow(t, .86)), off = i * 2.39996;
      for (let k = 0; k < n; k++) {
        const a = off + (k + (r() - .5) * .36) / n * TAU, l = R * (.8 + r() * .34), lift = M.lerp(o.lift, .95, Math.pow(t, 2.2)) + (r() - .5) * .16, droop = M.lerp(o.droop, .1, t), y = y0 + (r() - .5) * h * .03, tone = r(), dx = Math.cos(a), dz = Math.sin(a);
        const L = M.clamp(l * o.len, .5, o.spray), m = Math.max(1, Math.round((l - L * .5) / (L * .36))), P = s => [dx * l * s, y + l * (lift * s - droop * s * s), dz * l * s], T = s => nrm([dx, lift - 2 * droop * s, dz]);
        for (let j = 0; j < m; j++, id++) {
          const s = m > 1 ? M.lerp(Math.max(.05, 1 - L * .62 / l), .06, j / (m - 1)) : .05, side = j ? (j % 2 ? 1 : -1) * M.lerp(.62, 1.05, j / m) : (r() - .5) * .3, c = Math.cos(side), q = Math.sin(side), d = T(s), up = nrm([d[0] * c - d[2] * q, d[1] - .12 - o.hang * Math.abs(side) * (.6 + r() * .8), d[2] * c + d[0] * q]), e = L * .5 * (.86 + r() * .3) * (j ? 1 - .14 * j / m : 1), hue = r(), keep = !(id % FEW), out = s + e * 1.2 / l;
          if (low && !keep) continue;
          const f = P(s), g = low ? BIG : 1, lit = M.sat(.25 + tone * .45 + t * .2 + hue * .2), foot = shade(mix(A, B, lit * .45), M.lerp(.4, .8, M.sat(s * 1.2)) * (.8 + t * .2)), top = shade(mix(A, B, lit), M.lerp(.66, 1.08, M.sat(out))), mid = add(f, up, e);
          S.push([out * l / o.r, b => b.card(mid, up, e * g, 'needle', [foot, top], [.12 + s * .4 + t * .2, .3 + s * .4 + t * .2], nrm([up[0] * .3 + dx * .5, .66, up[2] * .3 + dz * .5]), { long: 1, half: .66, gone: !keep })]);
        }
      }
    }
    /* the shoot at the very top */
    for (const [y, e] of [[h * .985, .36], [h * .945, .34]]) S.push([.1, b => b.card([.02, y, .01], [r() * .2 - .1, 1, r() * .2 - .1], e, 'needle', [shade(A, .8), mix(A, B, .7)], [.4, .5], [0, 1, 0], { long: 1, half: .6, same: 1 })]);
    S.sort((x, y) => y[0] - x[0]).forEach(q => q[1](b));
    return b.done();
  }
  function deadTree(seed, o) {
    const r = M.rng(seed), b = new MB(), col = hx(o.bark), top = trunk(b, r, o.h, o.h * .03, col, .18, 7, 1, .95); b.lite = 1;
    for (let k = 0; k < 9; k++) {   /* z: no branch is thicker than the trunk it grows from */
      const t = .32 + r() * .62, a = k * 2.39996 + r() * .6, l = o.h * (.16 + r() * .22) * (1.25 - t * .7), z = Math.min(1, .026 * (1 - t * .95) / .0125), p = [top[0] * t * t, o.h * t, top[2] * t * t], at = (q, u, s) => [p[0] + Math.cos(a + s) * l * q, p[1] + l * u, p[2] + Math.sin(a + s) * l * q], bend = (r() - .5) * .5, up = .35 + r() * .4, m = at(.5, .24, bend * .4), w = at(.8, up * .72, bend * .8), e = at(1, up, bend);
      b.w = 1; b.tube([{ p, r: o.h * .0125 * z }, { p: m, r: o.h * .008 * z }, { p: w, r: o.h * .005 * z }, { p: e, r: .005 }], 5, shade(col, .95), { up: [.2, .1, 1], open: true });
      for (const s of [1, -1]) { const q = .15 + r() * .8, f = [M.lerp(m[0], w[0], q), M.lerp(m[1], w[1], q), M.lerp(m[2], w[2], q)], g = l * (.22 + r() * .2); b.tube([{ p: f, r: o.h * .0042 * z }, { p: [f[0] + Math.cos(a + s * .9) * g, f[1] + g * (.5 + r() * .5), f[2] + Math.sin(a + s * .9) * g], r: .005 }], 4, shade(col, .92), { up: [.2, .1, 1], open: true }); }
      b.w = 0;
      if (o.moss) for (let q = 0; q < 3; q++) { const u = r() * .95; moss(b, r, M.lerp(m[0], w[0], u), M.lerp(m[1], w[1], u) + .04, M.lerp(m[2], w[2], u), 1 + r() * 1.5, hx(o.moss)); }
    }
    return b.done();
  }
  /* grey strands that hang from the boughs of the swamp */
  function moss(b, r, x, y, z, l, col, gone) { const g = .85 + r() * .25, w = .3 + r() * .24, a = r() * TAU; b.card([x, y - l / 2, z], [0, 1, 0], l / 2, 'moss', [shade(col, g * .8), shade(col, g * 1.05)], [.9, 0], nrm([Math.cos(a) * .5, .8, Math.sin(a) * .5]), { long: 1, half: w, gone, same: 1 }); }
  function cypress(seed, low) {
    const r = M.rng(seed), b = new MB(), no = new MB(), full = low ? no : b, h = 13, col = hx('#76675a'); b.lite = low;
    const g = [[0, 1.05], [.05, .72], [.12, .42], [.3, .28], [.6, .2], [.95, .06]].map(q => ({ p: [0, q[0] * h - (q[0] ? 0 : .5), 0], r: q[1], a: q[0] * .06 }));
    b.w = 1; b.tube(g, low ? 8 : 12, (u, t, k, c) => shade(col, .74 + .26 * t + (k < 3 ? (Math.sin(Math.atan2(u, c) * 5) * .14) : 0)), { up: [0, 0, 1], open: true }).firm();
    for (let k = 0; k < 5; k++) { const a = r() * TAU, d = 1.2 + r() * 1.3, q = .3 + r() * .6, mk = full.mark(); full.w = 1; full.cyl([Math.cos(a) * d, -.4, Math.sin(a) * d], [Math.cos(a) * d * 1.02, q, Math.sin(a) * d * 1.02], .15, .05, 6, shade(col, .8)); full.w = 0; full.aim(mk, () => [Math.cos(a) * d, -.4, Math.sin(a) * d]); }
    b.w = 0; const A = hx('#40582f'), B = hx('#97ab58'), n = 10, H = [h * .44, h * 1.02], pads = [], S = [];
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), a = k * 2.4 + r(), d = M.lerp(2.5, .2, t) * (.75 + r() * .35), y = h * M.lerp(.52, .96, t), q = M.lerp(1.8, 1.05, t), c = [Math.cos(a) * d, y, Math.sin(a) * d], rad = [q, q * .46, q];
      bough(full, r, [0, y - .75, 0], c, .085, col);
      if (low > 1) heart(b, c, rad, A, 1.1); else pads.push([c, rad]);
      sprigs(r, c, rad.map(x => x * .9), 30, { cell: 'cypress', size: 1.15, A, B, h: H, roll: .7, in: .35 }, [0, y - 1.6, 0], low, S);
      for (let m = 0; m < 5; m++) { const f = r() * TAU, e = q * (.35 + r() * .6); moss(low > 1 || (low && m % 3) ? no : b, r, c[0] + Math.cos(f) * e, y - .1, c[2] + Math.sin(f) * e, 1.3 + r() * 2, hx('#76815f'), m % 3 > 0); }
    }
    S.sort((x, y) => y[0] - x[0]).forEach(q => q[1](b)); b.hid(); pads.forEach(([c, rad]) => inside(b, c, rad, { A, cell: 'cypress' }, .7));
    return b.done();
  }
  /* ribs: how many. The full one is grooved like a real saguaro; a plain one with the same outline stops shots and stands far away */
  function saguaro(seed, seg) {
    const r = M.rng(seed), b = new MB(), A = hx('#3f5c33'), B = hx('#93a963'), h = 5.2, deep = seg > 12;
    const col = (u, t, k, c) => { const a = Math.atan2(u, c); return deep ? shade(mix(A, B, .5 + .5 * Math.cos(a * seg / 2)), .82 + .22 * t) : mix(A, B, .5 + .5 * Math.cos(a * 6)); };
    const col1 = (q, w) => b.tube(q.map(p => ({ p: p.slice(0, 3), r: p[3] })), seg, col, { up: w || [0, 0, 1], rib: deep ? .13 : 0 });
    col1([[0, -.2, 0, .22], [0, h * .12, 0, .27], [0, h * .3, 0, .3], [0, h * .75, 0, .28], [0, h * .93, 0, .22], [0, h * .985, 0, .12], [0, h, 0, .03]]);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.3 + r(), y = h * (.36 + r() * .2), l = .75 + r() * .25, u = 1.1 + r() * 1.3, cx = Math.cos(a), cz = Math.sin(a);
      col1([[cx * .2, y, cz * .2, .12], [cx * l * .62, y + .02, cz * l * .62, .16], [cx * l * .9, y + .13, cz * l * .9, .175], [cx * l, y + .4, cz * l, .18], [cx * l, y + u, cz * l, .16], [cx * l, y + u + .12, cz * l, .1], [cx * l, y + u + .17, cz * l, .02]], [-cz, 0, cx]);
    }
    return b.firm().done();
  }
  /* prickly pear: flat pads that grow out of each other's rims, with fruit on the top ones */
  function pear(seed) {
    const r = M.rng(seed), b = new MB(), A = hx('#567240'), B = hx('#93a765');
    const pad = (p, up, n, s, gen) => {
      const rt = cross(up, n), at = f => [0, 1, 2].map(k => p[k] + rt[k] * Math.sin(f) * .215 * s + up[k] * (.29 + Math.cos(f) * .285) * s), tone = .85 + r() * .3;
      b.xf = new Float32Array([...rt, 0, ...up, 0, ...n, 0, ...p, 1]); b.ell([0, .29 * s, 0], [.22 * s, .31 * s, .05 * s], 8, 5, v => shade(mix(A, B, v * .5 + .5), tone)); b.xf = null;
      const kids = gen > 1 ? 0 : gen ? (r() < .45 ? 1 : 0) : 2; for (let k = 0; k < kids; k++) { const f = (kids > 1 ? (k ? .75 : -.7) : (r() - .5)) + (r() - .5) * .35, u2 = nrm([0, 1, 2].map(k => up[k] * Math.cos(f * .8) + rt[k] * Math.sin(f * .8) + n[k] * (r() - .5) * .5)), q = (r() - .5) * 1.6, n1 = [0, 1, 2].map(k => n[k] * Math.cos(q) + rt[k] * Math.sin(q)), n2 = nrm(add(n1, u2, -dot(n1, u2))); pad(at(f), u2, n2, s * (.8 + r() * .14), gen + 1); }
      if (!kids) for (const f of [-.55, .05, .6]) if (r() < .62) { const c = at(f), d = nrm([0, 1, 2].map(k => up[k] * Math.cos(f) + rt[k] * Math.sin(f))); b.ell(add(c, d, .025 * s), [.034, .046, .034], 5, 3, hx(r() < .5 ? '#b83b55' : '#d8683f')); }
    };
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + r() * .8, d = .1 + r() * .16, y = a + 1.57 + (r() - .5) * 1.3, up = nrm([Math.cos(a) * .3, 1, Math.sin(a) * .3]), n0 = [Math.cos(y), 0, Math.sin(y)]; pad([Math.cos(a) * d, -.05, Math.sin(a) * d], up, nrm(add(n0, up, -dot(n0, up))), 1 + r() * .25, 0); }
    return b.done();
  }
  function shrub(seed, o, low) {
    const r = M.rng(seed), b = new MB(), A = hx(o.dark), B = hx(o.lite), n = o.lobes || 4, H = [0, o.h], L = [], S = []; b.lite = low;
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU + r() * .9, d = n > 1 ? o.w * (.3 + r() * .2) : 0, q = o.w * (.44 + r() * .16), c = [Math.cos(a) * d, o.h * (.36 + r() * .2), Math.sin(a) * d], rad = [q, o.h * .46, q];
      if (low > 1) heart(b, c, rad, A, 1.05); else L.push([c, rad]);
      sprigs(r, c, rad, o.n || 13, { cell: o.cell || 'shrub', size: o.size, A, B, h: H, roll: o.roll, in: .66 }, [0, -o.h * .1, 0], low, S);
    }
    S.sort((x, y) => y[0] - x[0]).forEach(q => q[1](b)); b.hid(); L.forEach(([c, rad]) => inside(b, c, rad, { A, cell: o.cell || 'shrub' }));
    if (o.berry && !low) for (let k = 0; k < 18; k++) { const at = add(S[k * 2][2], [r() - .5, r() - .5, r() - .5], .1), mk = b.mark(); b.ell(at, .032, 5, 3, hx(o.berry)); b.aim(mk, () => at); }
    return b.done();
  }
  /* thin blades: reeds and dry brush. lite: the copy for far away, a third of the blades, twice as wide. The full one turns into it little by little */
  function wisp(seed, o, lite) {
    const r = M.rng(seed), b = new MB(), A = hx(o.dark), B = hx(o.lite);
    for (let k = 0; k < o.n; k++) {
      const a = k / o.n * TAU + r() * .6, d = o.w * r() * .4, l = o.h * (.6 + r() * .5), ln = o.arch * (.6 + r() * .7), w = o.bw * (.7 + r() * .5);
      const cx = Math.cos(a), cz = Math.sin(a), px = -cz * w, pz = cx * w, col = mix(A, B, r());
      const reed = o.head && k % 6 === 0, stay = k % 3 === 0 || reed, fat = 1.9; if (lite && !stay) continue;
      /* a cattail: one straight stem that carries its own brown head */
      if (reed) { const S = (t, q) => ({ p: [cx * (d + ln * .45 * t), l * t * 1.06, cz * (d + ln * .45 * t)], r: q, a: t * .85 }), hd = hx(o.head); const pts = lite ? [S(0, .01), S(.8, .008), S(.82, .025), S(.95, .025), S(1.08, .003)] : [S(0, .009), S(.5, .0075), S(.8, .0065), S(.805, .018), S(.82, .024), S(.945, .025), S(.957, .018), S(.963, .0045), S(1.08, .0025)], h0 = lite ? 2 : 3, h1 = lite ? 3 : 6; b.tube(pts, lite ? 3 : 6, (u, t, n) => n >= h0 && n <= h1 ? shade(hd, n === h0 || n === h1 ? .84 : 1.06) : shade(mix(A, B, .6), .7 + .3 * t), { up: [0, 0, 1], open: true }); continue; }
      const at = (t, k2) => [cx * (d + ln * t * t) + px * k2, l * (t - o.droop * t * t), cz * (d + ln * t * t) + pz * k2, t * .9];
      /* some carry an ear: a thin stalk that ends in a plume */
      const plume = o.ear && k % 4 === 1, T = plume ? [0, .62, .8] : [0, .4, .74], Q = plume ? [.5, .42, 1.25] : [.75, 1, .62], ear = plume && hx(o.ear);
      const mk = b.mark(); const wide = lite ? fat : 1, top = plume ? 1.12 : 1; b.blade(T.map((t, i) => [at(t, Q[i] * wide), at(t, -Q[i] * wide)]), at(top, 0), p => { const t = M.sat(p[1] / l); return ear ? mix(shade(col, .55 + .5 * t), shade(ear, .8 + .3 * t), M.smooth(.5, .66, t)) : shade(col, .5 + .62 * M.sat(t + .1)); }); b.puff(mk, 0, -.4, 0, .6, .5);
      if (!lite) b.aim(mk, q => { const i = q % 7; return (!stay ? at(0, 0) : i === 6 ? at(top, 0) : at(T[i >> 1], Q[i >> 1] * (i & 1 ? -fat : fat))).slice(0, 3); });
    }
    return b.done();
  }
  /* a fern: feathery fronds that rise from one spot, arch over and hang at the tips */
  function fern(seed, o) {
    const r = M.rng(seed), b = new MB(), A = hx(o.dark), B = hx(o.lite);
    for (let k = 0; k < o.n; k++) {
      const a = k * 2.39996 + r() * .5, up = k / o.n, L = o.l * (.75 + r() * .4), H = o.h * M.lerp(.75, 1.25, up) * (.85 + r() * .3), re = L * M.lerp(1, .6, up), w = L * .24 * (.9 + r() * .3), dx = Math.cos(a), dz = Math.sin(a), tone = r(), row = [0, .34, .68, 1].map(s => { const y = H * (2.1 * s - 1.45 * s * s), q = re * (.12 * s + .88 * s * s * .6 + .35 * s); return [-1, 0, 1].map(j => b.lv([dx * q - dz * j * w, y + (j ? w * .3 : 0), dz * q + dx * j * w], shade(mix(A, B, M.sat(.15 + s * .5 + tone * .4)), .6 + .45 * s), .12 + s * .8, 'needle', j * .5 + .5, 1 - s * .985, nrm([dx * .35 - dz * j * .3, .85, dz * .35 + dx * j * .3]))); });
      for (let m = 0; m < 3; m++) for (let j = 0; j < 2; j++) { b.t(row[m][j], row[m][j + 1], row[m + 1][j + 1]); b.t(row[m][j], row[m + 1][j + 1], row[m + 1][j]); }
    }
    return b.done();
  }
  function flowers(seed, cols) {
    const r = M.rng(seed), b = new MB();
    for (let k = 0; k < 9; k++) {
      const a = r() * TAU, d = .1 + r() * .5, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .25 + r() * .25, c = hx(M.pick(r, cols));
      b.poly([[x - .008, 0, z, 0], [x + .008, 0, z, 0], [x, h, z, .5]], hx('#58743a'));
      /* each head looks its own way, and its petals make a small cup */
      const f = r() * TAU, N = nrm([Math.cos(f) * .55, 1, Math.sin(f) * .55]), U = nrm(cross(N, [0, 0, 1])), W = cross(N, U), P = (q, d, y) => [...add(add(add([x, h, z], U, Math.cos(q) * d), W, Math.sin(q) * d), N, y), .5];
      for (let j = 0; j < 5; j++) { const q = j / 5 * TAU; b.poly([P(q, .004, 0), P(q - .5, .045, .016), P(q - .22, .078, .04), P(q + .22, .078, .04), P(q + .5, .045, .016)], c); }
      b.ell(P(0, 0, .012).slice(0, 3), .016, 5, 3, hx('#e8b63a'), { a: .5 });
    }
    return b.done();
  }
  function rock(seed, o, det) {
    const r = M.rng(seed), n = new HM.Noise(seed), b = new MB(), A = hx(o.a), B = hx(o.b);
    b.ico([0, o.s[1] * .3, 0], o.s, det, v => (.78 + .34 * n.fbm(v[0] * 1.6 + 5, v[1] * 1.6 + v[2] * 1.3, 3) + .16 * Math.round(n.n2(v[0] * 2.2, v[2] * 2.2 + v[1]) * 2) * .5) * (v[1] < -.4 ? .8 : 1),
      (v, p) => { const s = o.strata ? .5 + .5 * Math.sin(p[1] * o.strata + v[0]) : r(); return mix(A, B, s); }, { flat: true });
    return b.firm().done();
  }
  function log(seed, bark, cut) {
    const b = new MB(), c = hx(bark);
    b.tube([{ p: [0, .24, -1.6], r: .27 }, { p: [.05, .25, -.4], r: .29 }, { p: [0, .24, .8], r: .26 }, { p: [.08, .23, 1.7], r: .23 }], 8, (u, t, k, q) => shade(c, .75 + .2 * u + .1 * q), { open: true });
    for (const z of [-1.6, 1.7]) b.tube([{ p: [z > 0 ? .08 : 0, .24, z], r: z > 0 ? .23 : .27 }, { p: [z > 0 ? .08 : 0, .24, z + Math.sign(z) * .01], r: .001 }], 8, hx(cut), { open: true });
    b.cyl([.1, .4, .2], [.5, .85, .45], .06, .03, 5, c);
    return b.firm().done();
  }
  function stump(bark, cut) {
    const b = new MB(), c = hx(bark); b.w = 1;
    b.tube([{ p: [0, -.1, 0], r: .52 }, { p: [0, .12, 0], r: .4 }, { p: [0, .5, 0], r: .36 }], 9, (u, t, k, q) => shade(c, .7 + .25 * q), { up: [0, 0, 1], open: true });
    b.w = 0; b.tube([{ p: [0, .5, 0], r: .36 }, { p: [0, .51, 0], r: .2 }, { p: [0, .512, 0], r: .001 }], 9, (u, t) => shade(hx(cut), .8 + .25 * t), { up: [0, 0, 1], open: true });
    return b.firm().done();
  }
  function lily() {
    const b = new MB(), A = hx('#4d7a3a'), B = hx('#7fa552');
    [[0, 0, .42], [.75, .3, .3], [-.5, .6, .34], [.2, -.75, .27]].forEach((q, k) => {
      const pts = []; for (let j = 0; j < 10; j++) { const a = .25 + j / 9 * (TAU - .5) + k; pts.push([q[0] + Math.cos(a) * q[2], .02, q[1] + Math.sin(a) * q[2]]); }
      const mk = b.mark(), c = b.v(q[0], .02, q[1], A), id = pts.map(p => b.v(p[0], .03, p[2], B));
      for (let j = 0; j < id.length - 1; j++) b.t(c, id[j + 1], id[j]);
      b.smooth(mk[0], mk[1]);
    });
    for (let j = 0; j < 8; j++) { const a = j / 8 * TAU; b.poly([[0, .05, 0], [Math.cos(a - .3) * .1, .12, Math.sin(a - .3) * .1], [Math.cos(a) * .16, .2, Math.sin(a) * .16], [Math.cos(a + .3) * .1, .12, Math.sin(a + .3) * .1]], hx('#f3d6e4')); }
    return b.done();
  }

  /* material: noise scale, shine, tint strength, light through leaves */
  const LEAF = [.5, .02, 1, 1], STONE = [.35, .05, .25, 0], BARK = [.6, .03, .3, 0], BLADE = [.4, .02, .8, .9];
  /* lods: the full tree, a light copy with the same outline, and a leafless one that only casts the wide, soft shadows. `near`: the distance at which the full tree has melted
     into its copy (without it, the copies only cast shadows). `far`: where a small plant has shrunk away */
  const wisps = (seed, o) => [wisp(seed, o), wisp(seed, o, true)];
  const three = (f, seed, o) => [f(seed, o, 0), f(seed, o, 1), f(seed, o, 2)];
  const VEG = {
    pine: () => ({ lods: three(conifer, 11, { h: 11, r: 2.7, rings: 21, per: 7.6, base: .12, lift: .1, droop: .42, len: .5, spray: 1.15, hang: .1, bark: '#6d5746', dark: '#26472b', lite: '#5a8543' }), r: 2.9, h: 11, near: 96, two: true, mat: LEAF }),
    pineB: () => ({ lods: three(conifer, 23, { h: 13.5, r: 2.2, rings: 26, per: 6.6, base: .17, lift: .24, droop: .44, len: .54, spray: 1.1, hang: .14, bark: '#604b3c', dark: '#23422f', lite: '#4f7a4c' }), r: 2.4, h: 13.5, near: 96, two: true, mat: LEAF }),
    spruce: () => ({ lods: three(conifer, 31, { h: 9, r: 1.9, rings: 20, per: 7.6, base: .045, lift: .04, droop: .52, len: .52, spray: .95, hang: .16, bark: '#56463b', dark: '#1f3f3a', lite: '#578273' }), r: 2.1, h: 9, near: 96, two: true, mat: LEAF }),
    maple: () => ({ lods: three(broadleaf, 41, { h: 9, w: 3.1, lobes: 9, n: 27, size: 1.12, cell: 'maple', bark: '#77604c', dark: '#b03a18', lite: '#f7a436' }), r: 3.7, h: 9, near: 92, two: true, mat: LEAF }),
    oak: () => ({ lods: three(broadleaf, 47, { h: 10.5, w: 3.8, lobes: 10, n: 29, size: 1.25, cell: 'oak', bark: '#665646', dark: '#5a7029', lite: '#c6ad3d', thick: .034, squash: .74 }), r: 4.5, h: 10.5, near: 92, two: true, mat: LEAF }),
    birch: () => ({ lods: three(broadleaf, 53, { h: 9.5, w: 2.15, lobes: 9, n: 21, size: .98, cell: 'birch', roll: .35, bark: '#e9e3d6', dark: '#c98f1c', lite: '#fbdf62', birch: true, thick: .016, squash: .95, mid: .68 }), r: 2.7, h: 9.6, near: 92, two: true, mat: LEAF }),
    dead: () => ({ lods: [deadTree(61, { h: 7, bark: '#8a7f73' })], r: 2.4, h: 7.5, mat: BARK }),
    swampDead: () => ({ lods: [deadTree(67, { h: 8, bark: '#6d6359', moss: '#76815f' })], r: 2.8, h: 8.5, two: true, mat: BLADE }),
    cypress: () => ({ lods: [cypress(71, 0), cypress(71, 1), cypress(71, 2)], r: 4.2, h: 13.6, near: 74, two: true, mat: LEAF }),
    saguaro: () => ({ lods: [saguaro(81, 26), saguaro(81, 6)], body: saguaro(81, 12), r: 1.3, h: 5.3, mat: [.8, .04, .3, .05] }),
    pear: () => ({ lods: [pear(83)], r: 1.3, h: 1.35, far: 170, mat: [.8, .04, .4, .1] }),
    bush: () => ({ lods: three(shrub, 91, { w: .95, h: 1.15, n: 17, size: .58, dark: '#3f6030', lite: '#93b04f', berry: '#b3382c' }), near: 46, r: 1.35, h: 1.4, far: 190, two: true, thin: [.7, 1.7], mat: LEAF }),
    bushRed: () => ({ lods: three(shrub, 93, { w: .9, h: 1, n: 17, size: .55, dark: '#8e3520', lite: '#e0913a' }), near: 46, r: 1.25, h: 1.3, far: 190, two: true, thin: [.7, 1.7], mat: LEAF }),
    sage: () => ({ lods: three(shrub, 97, { w: .7, h: .72, size: .56, cell: 'sage', roll: .5, n: 12, dark: '#6d7b5f', lite: '#bcc295' }), near: 46, r: 1, h: 1, far: 150, two: true, thin: [.7, 1.7], mat: LEAF }),
    snowbush: () => ({ lods: three(shrub, 99, { w: .8, h: .8, n: 16, size: .5, dark: '#4a5148', lite: '#84917f' }), near: 46, r: 1.1, h: 1.1, far: 160, two: true, thin: [.7, 1.7], mat: LEAF }),
    fern: () => ({ lods: [fern(101, { n: 9, l: .82, h: .62, dark: '#38662c', lite: '#8fb850' })], r: .9, h: .8, far: 105, two: true, noCast: true, mat: BLADE }),
    fernGold: () => ({ lods: [fern(103, { n: 8, l: .78, h: .55, dark: '#8a6526', lite: '#e0b047' })], r: .9, h: .75, far: 105, two: true, noCast: true, mat: BLADE }),
    reed: () => ({ lods: wisps(107, { n: 27, w: .9, h: 1.9, arch: .34, bw: .0165, droop: .07, dark: '#4f6a34', lite: '#9fa85c', head: '#5c3d24' }), near: 34, r: .8, h: 2, far: 120, mat: BLADE }),
    dry: () => ({ lods: wisps(109, { n: 48, w: .5, h: .85, arch: .44, bw: .0078, droop: .2, dark: '#a98a4a', lite: '#e0c67c', ear: '#ead7a4' }), near: 24, r: .6, h: .9, far: 110, noCast: true, mat: BLADE }),
    straw: () => ({ lods: wisps(113, { n: 38, w: .4, h: .6, arch: .36, bw: .0068, droop: .18, dark: '#9a8a62', lite: '#cdbf95', ear: '#ddd2b2' }), near: 22, r: .5, h: .6, far: 95, noCast: true, mat: BLADE }),
    flower: () => ({ lods: [flowers(117, ['#f4f1e6', '#d3a7e6', '#f0c445'])], r: .6, h: .5, far: 95, noCast: true, mat: BLADE }),
    flowerRed: () => ({ lods: [flowers(119, ['#e8523a', '#f3a03c', '#f6e3a4'])], r: .6, h: .5, far: 95, noCast: true, mat: BLADE }),
    lily: () => ({ lods: [lily()], r: 1.1, h: .2, far: 120, two: true, noCast: true, mat: [.8, .3, .4, .2] }),
    log: () => ({ lods: [log(157, '#6b5442', '#c9a878')], r: 1.9, h: .6, mat: BARK }),
    stump: () => ({ lods: [stump('#6b5442', '#cda97a')], r: .6, h: .5, mat: BARK })
  };
  /* lands.js grows the plants, rocks and ruins of the later tours with the same tools */
  HM.grow = { VEG, LEAF, STONE, BARK, BLADE, trunk, sprigs, inside, heart, bough, broadleaf, conifer, deadTree, moss, shrub, wisp, wisps, fern, flowers, rock, log, lily, three, shade, nrm, add, cross, dot };
  const made = {}, firm = {}, feet = {};
  models.veg = k => { if (made[k]) return made[k]; const d = made[k] = VEG[k](); d.leafy = d.mat === LEAF; d.mat = new Float32Array(d.mat); return d; };
  /* the part of a plant or rock that stops a shot, as the very triangles on screen: t holds nine numbers for each,
     r is how far it reaches sideways, y0 and y1 are its lowest and highest point. null when a shot flies through */
  models.firm = k => {
    if (firm[k] !== undefined) return firm[k];
    const l = models.veg(k).body || models.veg(k).lods[0], n = l.solid; if (!n) return firm[k] = null;
    const o = firm[k] = { t: new Float32Array(n * 3), n: n / 3, r: 0, y0: 1e9, y1: -1e9 };
    for (let i = 0; i < n; i++) { const v = l.idx[i] * 3, x = l.pos[v], y = l.pos[v + 1], z = l.pos[v + 2]; o.t.set([x, y, z], i * 3); o.r = Math.max(o.r, Math.hypot(x, z)); o.y0 = Math.min(o.y0, y); o.y1 = Math.max(o.y1, y); }
    return o;
  };

  /* the open rim a trunk or a stone ends in below: [x, y, z] of its widest point in each of 40 directions. All of it belongs under the ground, see put() in world.js */
  models.foot = k => {
    if (feet[k]) return feet[k]; const l = models.veg(k).lods[0], n = l.solid || l.idx.length, E = new Map(), key = v => `${Math.round(l.pos[v * 3] * 500)},${Math.round(l.pos[v * 3 + 1] * 500)},${Math.round(l.pos[v * 3 + 2] * 500)}`; let y0 = 1e9; for (let i = 0; i < n; i++) y0 = Math.min(y0, l.pos[l.idx[i] * 3 + 1]);
    for (let i = 0; i < n; i += 3) for (let j = 0; j < 3; j++) { const a = l.idx[i + j], b = l.idx[i + (j + 1) % 3]; if (l.pos[a * 3 + 1] > y0 + .6 || l.pos[b * 3 + 1] > y0 + .6) continue; const A = key(a), B = key(b); if (A !== B && !E.delete(B + '|' + A)) E.set(A + '|' + B, a); }
    const far = []; for (const v of E.values()) { const x = l.pos[v * 3], y = l.pos[v * 3 + 1], z = l.pos[v * 3 + 2], i = Math.floor((Math.atan2(z, x) / TAU + 1) * 40) % 40, d = Math.hypot(x, z); if (!far[i] || d > far[i][3]) far[i] = [x, y, z, d]; }
    return feet[k] = far.filter(Boolean);
  };

  /* a handful of points spread over a stone, to tell how much of it is in the ground */
  models.skinOf = k => { const d = models.veg(k), l = d.lods[1] || d.lods[0]; if (!d.pts) { d.pts = []; const n = l.pos.length / 3, e = Math.max(1, Math.floor(n / 160)); for (let i = 0; i < n; i += e) d.pts.push([l.pos[i * 3], l.pos[i * 3 + 1], l.pos[i * 3 + 2]]); } return d.pts; };

  /* ---------- a ring of far mountains ---------- */
  models.mountains = (seed, o) => {
    const b = new MB(), n = new HM.Noise(seed), seg = 128;
    o.rings.forEach((g, gi) => {
      const mk = b.mark(), rows = [], A = hx(g.a), B = hx(g.b), S = hx(g.top || g.b);
      for (let k = 0; k <= 5; k++) {
        const t = k / 5, row = [];
        for (let j = 0; j < seg; j++) {
          const a = j / seg * TAU, cx = Math.cos(a), cz = Math.sin(a);
          let hh = n.ridge(cx * g.f + gi * 7, cz * g.f + gi * 3, 4) * 1.05;
          if (g.mesa) hh = M.smooth(.42, .56, hh) * (.75 + .25 * n.n2(cx * 9, cz * 9)) + .08;
          hh = Math.pow(M.sat(hh), g.pow || 1.6);
          const near = o.gap ? 1 - .72 * Math.exp(-Math.pow(M.wrap(a - o.gap) / .55, 2)) : 1;
          const H = g.h * hh * near, rad = g.d + t * g.w + n.n2(cx * 6 + k, cz * 6) * 14;
          const y = (g.mesa ? M.smooth(0, .45, t) : Math.pow(t, .82)) * H * (1 + n.n2(cx * 14 + k * .6, cz * 14) * .16 * t) - 6;
          const c = mix(A, B, M.sat(t * 1.1 + n.n2(cx * 20, k * 1.4) * .4));
          const top = g.line !== undefined ? M.smooth(g.line, g.line + .16, y / g.h + n.n2(cx * 26, k * 2) * .1) : 0;
          row.push(b.v(cx * rad, y, cz * rad, mix(c, S, top), g.haze));
        }
        rows.push(row);
      }
      for (let k = 0; k < 5; k++) for (let j = 0; j < seg; j++) { const q = (j + 1) % seg; b.t(rows[k][j], rows[k + 1][q], rows[k][q]); b.t(rows[k][j], rows[k + 1][j], rows[k + 1][q]); }
      b.smooth(mk[0], mk[1]);
      /* make sure they face the middle */
      for (let q = mk[0]; q < b.count; q++) if (b.n[q * 3 + 1] < 0) { b.n[q * 3] *= -1; b.n[q * 3 + 1] *= -1; b.n[q * 3 + 2] *= -1; }
    });
    if (o.extra) o.extra(b, n);
    return b.done();
  };
})(typeof window !== 'undefined' ? window : globalThis);
