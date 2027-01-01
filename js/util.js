/* Hunting Master: shared maths, random numbers, noise and small helpers.
   Every file adds to one global object, HM. No build step, no libraries. */
(function (root) {
  'use strict';
  const HM = root.HM = root.HM || {};
  const M = HM.M = {};
  const PI = Math.PI, TAU = PI * 2;
  M.PI = PI; M.TAU = TAU; M.DEG = PI / 180;

  /* ---------- scalars ---------- */
  M.clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  M.sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
  M.lerp = (a, b, t) => a + (b - a) * t;
  M.smooth = (a, b, x) => { const t = M.sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  M.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  M.wrap = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
  M.dampAng = (a, b, k, dt) => a + M.wrap(b - a) * (1 - Math.exp(-k * dt));
  M.turn = (a, b, max) => a + M.clamp(M.wrap(b - a), -max, max);
  M.dist2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);

  /* ---------- random ---------- */
  M.rng = seed => {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };
  M.hash = str => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return h >>> 0;
  };
  M.pick = (r, list) => list[Math.floor(r() * list.length) % list.length];
  M.range = (r, a, b) => a + (b - a) * r();
  M.weighted = (r, pairs) => {
    let sum = 0;
    for (const p of pairs) sum += p[1];
    let x = r() * sum;
    for (const p of pairs) { x -= p[1]; if (x <= 0) return p[0]; }
    return pairs[pairs.length - 1][0];
  };

  /* ---------- gradient noise ---------- */
  class Noise {
    constructor(seed) {
      const r = M.rng(seed), p = new Uint8Array(256);
      for (let i = 0; i < 256; i++) p[i] = i;
      for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
      this.p = new Uint8Array(512);
      for (let i = 0; i < 512; i++) this.p[i] = p[i & 255];
    }
    n2(x, y) {
      const p = this.p, xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
      const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
      const g = (h, a, b) => { h &= 7; const q = h < 4 ? a : b, w = h < 4 ? b : a; return ((h & 1) ? -q : q) + ((h & 2) ? -w : w) * 0.7; };
      const aa = p[p[X] + Y], ab = p[p[X] + Y + 1], ba = p[p[X + 1] + Y], bb = p[p[X + 1] + Y + 1];
      const x1 = M.lerp(g(aa, xf, yf), g(ba, xf - 1, yf), u);
      const x2 = M.lerp(g(ab, xf, yf - 1), g(bb, xf - 1, yf - 1), u);
      return M.lerp(x1, x2, v) * 1.15;
    }
    fbm(x, y, o) {
      let a = 0.5, f = 1, s = 0;
      for (let i = 0; i < o; i++) { s += a * this.n2(x * f, y * f); f *= 2.03; a *= 0.5; }
      return s;
    }
    ridge(x, y, o) {
      let a = 0.5, f = 1, s = 0;
      for (let i = 0; i < o; i++) { const n = 1 - Math.abs(this.n2(x * f, y * f)); s += a * n * n; f *= 2.07; a *= 0.5; }
      return s;
    }
  }
  HM.Noise = Noise;

  /* ---------- 4x4 matrices, column major ---------- */
  const m4 = HM.m4 = {};
  m4.id = () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
  m4.copy = (o, a) => { o.set(a); return o; };
  m4.mul = (o, a, b) => {
    const a0 = a[0], a1 = a[1], a2 = a[2], a3 = a[3], a4 = a[4], a5 = a[5], a6 = a[6], a7 = a[7],
      a8 = a[8], a9 = a[9], a10 = a[10], a11 = a[11], a12 = a[12], a13 = a[13], a14 = a[14], a15 = a[15];
    for (let i = 0; i < 16; i += 4) {
      const x = b[i], y = b[i + 1], z = b[i + 2], w = b[i + 3];
      o[i] = a0 * x + a4 * y + a8 * z + a12 * w;
      o[i + 1] = a1 * x + a5 * y + a9 * z + a13 * w;
      o[i + 2] = a2 * x + a6 * y + a10 * z + a14 * w;
      o[i + 3] = a3 * x + a7 * y + a11 * z + a15 * w;
    }
    return o;
  };
  m4.persp = (o, fovy, asp, n, f) => {
    const t = 1 / Math.tan(fovy / 2);
    o.fill(0);
    o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f);
    return o;
  };
  m4.ortho = (o, l, r, b, t, n, f) => {
    o.fill(0);
    o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n);
    o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1;
    return o;
  };
  /* view matrix from an eye point and a forward direction */
  m4.view = (o, ex, ey, ez, fx, fy, fz, roll) => {
    let l = Math.hypot(fx, fy, fz) || 1;
    fx /= l; fy /= l; fz /= l;
    let sx = -fz, sy = 0, sz = fx;               // f x (0,1,0)
    l = Math.hypot(sx, sz) || 1; sx /= l; sz /= l;
    let ux = sy * fz - sz * fy, uy = sz * fx - sx * fz, uz = sx * fy - sy * fx;
    if (roll) {
      const c = Math.cos(roll), s = Math.sin(roll);
      const rx = sx * c + ux * s, ry = sy * c + uy * s, rz = sz * c + uz * s;
      ux = ux * c - sx * s; uy = uy * c - sy * s; uz = uz * c - sz * s;
      sx = rx; sy = ry; sz = rz;
    }
    o[0] = sx; o[4] = sy; o[8] = sz; o[12] = -(sx * ex + sy * ey + sz * ez);
    o[1] = ux; o[5] = uy; o[9] = uz; o[13] = -(ux * ex + uy * ey + uz * ez);
    o[2] = -fx; o[6] = -fy; o[10] = -fz; o[14] = fx * ex + fy * ey + fz * ez;
    o[3] = 0; o[7] = 0; o[11] = 0; o[15] = 1;
    return o;
  };
  m4.inv = (o, a) => {
    const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4],
      b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6],
      b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12],
      b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
    let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!d) return o;
    d = 1 / d;
    const r0 = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d, r1 = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d,
      r2 = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d, r3 = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d,
      r4 = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d, r5 = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d,
      r6 = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d, r7 = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d,
      r8 = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d, r9 = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d,
      r10 = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d, r11 = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d,
      r12 = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d, r13 = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d,
      r14 = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d, r15 = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
    o[0] = r0; o[1] = r1; o[2] = r2; o[3] = r3; o[4] = r4; o[5] = r5; o[6] = r6; o[7] = r7;
    o[8] = r8; o[9] = r9; o[10] = r10; o[11] = r11; o[12] = r12; o[13] = r13; o[14] = r14; o[15] = r15;
    return o;
  };
  /* translate * rotY * rotX * rotZ * scale */
  m4.trs = (o, x, y, z, rx, ry, rz, s) => {
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    if (s === undefined) s = 1;
    o[0] = (cy * cz + sy * sx * sz) * s; o[1] = cx * sz * s; o[2] = (-sy * cz + cy * sx * sz) * s; o[3] = 0;
    o[4] = (-cy * sz + sy * sx * cz) * s; o[5] = cx * cz * s; o[6] = (sy * sz + cy * sx * cz) * s; o[7] = 0;
    o[8] = sy * cx * s; o[9] = -sx * s; o[10] = cy * cx * s; o[11] = 0;
    o[12] = x; o[13] = y; o[14] = z; o[15] = 1;
    return o;
  };
  /* object-to-world basis from forward + position (z axis = forward) */
  m4.basis = (o, x, y, z, fx, fy, fz, roll, s) => {
    const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
    let rx = fz, rz = -fx, k = Math.hypot(rx, rz);   // up x forward = left (+x)
    if (k < 1e-5) { rx = 1; rz = 0; k = 1; }
    rx /= k; rz /= k;
    let ux = fy * rz, uy = fz * rx - fx * rz, uz = -fy * rx;
    let ry = 0;
    if (roll) {
      const c = Math.cos(roll), q = Math.sin(roll);
      const ax = rx * c + ux * q, ay = ry * c + uy * q, az = rz * c + uz * q;
      ux = ux * c - rx * q; uy = uy * c - ry * q; uz = uz * c - rz * q;
      rx = ax; ry = ay; rz = az;
    }
    s = s || 1;
    o[0] = rx * s; o[1] = ry * s; o[2] = rz * s; o[3] = 0;
    o[4] = ux * s; o[5] = uy * s; o[6] = uz * s; o[7] = 0;
    o[8] = fx * s; o[9] = fy * s; o[10] = fz * s; o[11] = 0;
    o[12] = x; o[13] = y; o[14] = z; o[15] = 1;
    return o;
  };
  m4.pt = (o, m, x, y, z) => {
    o[0] = m[0] * x + m[4] * y + m[8] * z + m[12];
    o[1] = m[1] * x + m[5] * y + m[9] * z + m[13];
    o[2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    return o;
  };
  m4.dir = (o, m, x, y, z) => {
    o[0] = m[0] * x + m[4] * y + m[8] * z;
    o[1] = m[1] * x + m[5] * y + m[9] * z;
    o[2] = m[2] * x + m[6] * y + m[10] * z;
    return o;
  };
  /* frustum planes as 24 floats */
  m4.planes = (o, m) => {
    for (let i = 0; i < 6; i++) {
      const s = i & 1 ? -1 : 1, r = i >> 1;
      const a = m[3] + s * m[r], b = m[7] + s * m[4 + r], c = m[11] + s * m[8 + r], d = m[15] + s * m[12 + r];
      const l = Math.hypot(a, b, c) || 1;
      o[i * 4] = a / l; o[i * 4 + 1] = b / l; o[i * 4 + 2] = c / l; o[i * 4 + 3] = d / l;
    }
    return o;
  };
  m4.inside = (p, x, y, z, r) => {
    for (let i = 0; i < 24; i += 4) if (p[i] * x + p[i + 1] * y + p[i + 2] * z + p[i + 3] < -r) return false;
    return true;
  };

  /* ---------- segment geometry for hit tests ---------- */
  const G = HM.geo = {};
  /* closest distance between segment P(p0..p1) and segment Q(q0..q1); returns [dist, s on P, t on Q] */
  G.segSeg = (p0, p1, q0, q1, out) => {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = q1[0] - q0[0], vy = q1[1] - q0[1], vz = q1[2] - q0[2];
    const wx = p0[0] - q0[0], wy = p0[1] - q0[1], wz = p0[2] - q0[2];
    const a = ux * ux + uy * uy + uz * uz, e = vx * vx + vy * vy + vz * vz, f = vx * wx + vy * wy + vz * wz;
    let s, t;
    if (a < 1e-9 && e < 1e-9) { s = t = 0; } else if (a < 1e-9) { s = 0; t = M.sat(f / e); } else {
      const c = ux * wx + uy * wy + uz * wz;
      if (e < 1e-9) { t = 0; s = M.sat(-c / a); } else {
        const b = ux * vx + uy * vy + uz * vz, d = a * e - b * b;
        s = d > 1e-9 ? M.sat((b * f - c * e) / d) : 0;
        t = (b * s + f) / e;
        if (t < 0) { t = 0; s = M.sat(-c / a); } else if (t > 1) { t = 1; s = M.sat((b - c) / a); }
      }
    }
    const dx = wx + ux * s - vx * t, dy = wy + uy * s - vy * t, dz = wz + uz * s - vz * t;
    out[0] = Math.hypot(dx, dy, dz); out[1] = s; out[2] = t;
    return out;
  };
  /* distance from a point to a segment */
  G.ptSeg = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const l = dx * dx + dy * dy + dz * dz;
    const t = l > 1e-9 ? M.sat(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy + (p[2] - a[2]) * dz) / l) : 0;
    return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1], a[2] + dz * t - p[2]);
  };

  /* ---------- colour and text ---------- */
  M.hex = h => {
    if (Array.isArray(h)) return h;
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  };
  M.lin = h => M.hex(h).map(v => Math.pow(v, 2.2));
  M.mix3 = (a, b, t) => [M.lerp(a[0], b[0], t), M.lerp(a[1], b[1], t), M.lerp(a[2], b[2], t)];
  HM.fmt = n => Math.round(n).toLocaleString('en-US');
  HM.clock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  HM.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* a tiny event hub */
  HM.hub = () => {
    const f = {};
    return {
      on(k, fn) { (f[k] = f[k] || []).push(fn); return () => { f[k] = f[k].filter(x => x !== fn); }; },
      emit(k, a, b) { (f[k] || []).forEach(fn => fn(a, b)); }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
