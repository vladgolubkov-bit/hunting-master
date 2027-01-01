/* Hunting Master: turns the state of a hunt, the camp or a chest into things to draw.
   Particles, arrow trails, first-person weapons, other hunters and the camera live here. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, m4 = HM.m4, F = HM.fauna, A = HM.arms, TAU = Math.PI * 2;
  const V = HM.view = { t: 0, portrait: false };
  let R, world = null, hunt = null;
  const gpu = {};
  const mesh = (key, m) => gpu[key] || (gpu[key] = R.mesh(m.mesh));
  V.init = () => { R = HM.R; };
  V.world = w => { world = w; R.loadWorld(w); parts.length = 0; trails.length = 0; pings.length = 0; };

  /* ---------------- CPU particles ---------------- */
  const dyn = { a: new Float32Array(11 * 6 * 1400), n: 0 }, parts = [], trails = [], pings = [];
  const right = [1, 0, 0], up = [0, 1, 0], eye = [0, 0, 0];
  function vert(x, y, z, c, a, u, v, s, ad) { const d = dyn.a, o = dyn.n * 11; if (o + 11 > d.length) return; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = c[0]; d[o + 4] = c[1]; d[o + 5] = c[2]; d[o + 6] = a; d[o + 7] = u; d[o + 8] = v; d[o + 9] = s; d[o + 10] = ad; dyn.n++; }
  function quad(x, y, z, w, h, rot, c, a, s, ad) {
    const co = Math.cos(rot || 0), si = Math.sin(rot || 0), ax = (right[0] * co + up[0] * si) * w, ay = (right[1] * co + up[1] * si) * w, az = (right[2] * co + up[2] * si) * w, bx = (up[0] * co - right[0] * si) * h, by = (up[1] * co - right[1] * si) * h, bz = (up[2] * co - right[2] * si) * h;
    vert(x - ax - bx, y - ay - by, z - az - bz, c, a, -1, -1, s, ad); vert(x + ax - bx, y + ay - by, z + az - bz, c, a, 1, -1, s, ad); vert(x + ax + bx, y + ay + by, z + az + bz, c, a, 1, 1, s, ad);
    vert(x - ax - bx, y - ay - by, z - az - bz, c, a, -1, -1, s, ad); vert(x + ax + bx, y + ay + by, z + az + bz, c, a, 1, 1, s, ad); vert(x - ax + bx, y - ay + by, z - az + bz, c, a, -1, 1, s, ad);
  }
  function flat(x, y, z, w, h, yaw, c, a, s, ad) {
    const co = Math.cos(yaw) * w, si = Math.sin(yaw) * w, c2 = Math.cos(yaw) * h, s2 = Math.sin(yaw) * h, P = [[-co - s2, si - c2, -1, -1], [co - s2, -si - c2, 1, -1], [co + s2, -si + c2, 1, 1], [-co + s2, si + c2, -1, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) vert(x + P[i][0], y, z + P[i][1], c, a, P[i][2], P[i][3], s, ad);
  }
  function ribbon(p, q, w0, w1, c, a0, a1, ad) {
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], ex = p[0] - eye[0], ey = p[1] - eye[1], ez = p[2] - eye[2];
    let nx = dy * ez - dz * ey, ny = dz * ex - dx * ez, nz = dx * ey - dy * ex; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const v = (P, w, s, a) => vert(P[0] + nx * w * s, P[1] + ny * w * s, P[2] + nz * w * s, c, a, s, 0, 2, ad);
    v(p, w0, -1, a0); v(p, w0, 1, a0); v(q, w1, 1, a1); v(p, w0, -1, a0); v(q, w1, 1, a1); v(q, w1, -1, a1);
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function spawn(o) { if (parts.length > 420) parts.shift(); o.age = 0; o.life = o.life || .6; o.drag = o.drag === undefined ? 2 : o.drag; o.grav = o.grav || 0; o.rot = o.rot === undefined ? Math.random() * TAU : o.rot; o.vr = o.vr || 0; parts.push(o); return o; }
  const amb = () => { const e = world.env; return [e.sunCol[0] * .22 + e.sky[0], e.sunCol[1] * .22 + e.sky[1], e.sunCol[2] * .22 + e.sky[2]]; };
  const lit = (c, k) => { const a = amb(); return [c[0] * a[0] * (k || 1), c[1] * a[1] * (k || 1), c[2] * a[2] * (k || 1)]; };
  const LN = M.lin;
  const SOIL = { forest: '#8a6e4a', camp: '#8a6e4a', canyon: '#d49a62', swamp: '#5b4a36', peak: '#f2f7ff', savanna: '#c9935a', jungle: '#5b4a36', steppe: '#c9cdd0', caldera: '#4a4244' };
  V.puff = (type, x, y, z, o) => {
    o = o || {}; const n = k => Math.round(k * (R.tier === 'low' ? .5 : 1));
    if (type === 'splash' && world.lava) type = 'ember';
    if (type === 'ember') { for (let i = 0; i < n(o.n || 16); i++) spawn({ x: x + rnd(-.3, .3), y, z: z + rnd(-.3, .3), vx: rnd(-1.4, 1.4), vy: rnd(1.5, 4.6), vz: rnd(-1.4, 1.4), s: rnd(.02, .06), life: rnd(.5, 1.3), c: i % 3 ? [5, 1.6, .2] : [3, .6, .06], a: 1, sh: 0, ad: 1, grav: 7, drag: .5 }); return; }
    /* leaves torn off a bush, or bits of a cactus */
    if (type === 'leaf') { const c = [o.c, o.c2 || o.c].map(q => lit(LN(q), 1.15)); for (let i = 0; i < n(o.n || 9); i++) spawn({ x: x + rnd(-.3, .3), y: y + rnd(-.25, .3), z: z + rnd(-.3, .3), vx: rnd(-1, 1) + (o.vx || 0) * .3, vy: rnd(.3, 1.7), vz: rnd(-1, 1) + (o.vz || 0) * .3, s: rnd(.016, .032), w: .55, life: rnd(.7, 1.5), c: c[i % 2], a: 1, sh: 1, grav: 2.6, drag: 1.6, vr: rnd(-7, 7) }); return; }
    if (type === 'dust') { const c = lit(LN(o.c || SOIL[world.id]), 1.1); for (let i = 0; i < n(o.n || 9); i++) spawn({ x, y: y + .03, z, vx: rnd(-1, 1) * 1.1, vy: rnd(.3, 1.7), vz: rnd(-1, 1) * 1.1, s: rnd(.05, .13), g: .5, life: rnd(.45, .95), c, a: .5, sh: 0, drag: 3 }); for (let i = 0; i < n(6); i++) spawn({ x, y: y + .03, z, vx: rnd(-1.6, 1.6), vy: rnd(1.2, 3), vz: rnd(-1.6, 1.6), s: rnd(.008, .022), life: rnd(.4, .8), c: lit(LN(o.c || SOIL[world.id]), .8), a: 1, sh: 1, grav: 9, drag: .4, vr: rnd(-9, 9) }); } else if (type === 'chips') { for (let i = 0; i < n(12); i++) spawn({ x, y, z, vx: rnd(-1.6, 1.6) - (o.dir ? o.dir[0] * 1.6 : 0), vy: rnd(.2, 2.4), vz: rnd(-1.6, 1.6) - (o.dir ? o.dir[2] * 1.6 : 0), s: rnd(.01, .028), life: rnd(.4, .9), c: lit(LN(i % 2 ? '#b98d5c' : '#7a5636')), a: 1, sh: 1, grav: 9, drag: .6, vr: rnd(-12, 12) }); V.puff('dust', x, y, z, { n: 3, c: '#a98763' }); } else if (type === 'stone') { for (let i = 0; i < n(9); i++) spawn({ x, y, z, vx: rnd(-2, 2), vy: rnd(.4, 2.6), vz: rnd(-2, 2), s: .012, life: rnd(.15, .4), c: [3, 2.1, 1], a: 1, sh: 0, ad: 1, grav: 7 }); V.puff('dust', x, y, z, { n: 4, c: '#a9a59c' }); } else if (type === 'splash') { for (let i = 0; i < n(14); i++) spawn({ x, y, z, vx: rnd(-1.3, 1.3), vy: rnd(1.4, 3.6), vz: rnd(-1.3, 1.3), s: rnd(.014, .035), life: rnd(.45, .8), c: lit([.75, .85, .9]), a: .8, sh: 0, grav: 9, drag: .3 }); spawn({ x, y: y + .02, z, s: .15, g: 1.6, life: 1, c: lit([.7, .8, .85]), a: .5, sh: 3, flat: true, drag: 0 }); } else if (type === 'fur') { const c = lit(o.c || [.4, .3, .2], 1.15); for (let i = 0; i < n(o.n || 12); i++) spawn({ x, y, z, vx: rnd(-1.2, 1.2) + (o.dir ? o.dir[0] : 0), vy: rnd(-.2, 1.5), vz: rnd(-1.2, 1.2) + (o.dir ? o.dir[2] : 0), s: rnd(.03, .09) * (o.k || 1), g: .35, life: rnd(.4, .9), c, a: .6, sh: 0, drag: 3.4, grav: .6 }); if (o.feather) for (let i = 0; i < n(13); i++) spawn({ x, y, z, vx: rnd(-1.6, 1.6), vy: rnd(.4, 2.4), vz: rnd(-1.6, 1.6), s: rnd(.018, .036), w: 2.2, life: rnd(1.1, 2.4), c, a: .95, sh: 0, grav: 1.1, drag: 1.9, vr: rnd(-4, 4) }); } else if (type === 'vital') { const c = o.c || [3.2, 1.9, .5]; spawn({ x, y, z, s: .16, g: 2.3, life: .42, c, a: .95, sh: 3, ad: 1, drag: 0 }); spawn({ x, y, z, s: .55, g: -.8, life: .28, c, a: .6, sh: 0, ad: 1, drag: 0 }); for (let i = 0; i < n(12); i++) { const a = i / 12 * TAU; spawn({ x, y, z, vx: right[0] * Math.cos(a) * 2.6, vy: Math.sin(a) * 2.6, vz: right[2] * Math.cos(a) * 2.6, s: .022, life: .38, c, a: 1, sh: 0, ad: 1, drag: 2.5 }); } } else if (type === 'muzzle') { const d = o.dir; spawn({ x, y, z, s: .16 * (o.k || 1), g: 1.4, life: .06, c: [7, 4.4, 1.8], a: .95, sh: 0, ad: 1, drag: 0 }); spawn({ x: x + d[0] * .15, y: y + d[1] * .15, z: z + d[2] * .15, s: .09 * (o.k || 1), g: 2, life: .05, c: [9, 7, 4], a: 1, sh: 0, ad: 1, drag: 0 }); for (let i = 0; i < n(9); i++) spawn({ x: x + d[0] * i * .05, y: y + d[1] * i * .05, z: z + d[2] * i * .05, vx: d[0] * rnd(1, 4) + rnd(-.3, .3), vy: d[1] * 2 + rnd(0, .6), vz: d[2] * rnd(1, 4) + rnd(-.3, .3), s: rnd(.05, .1) * (o.k || 1), g: .55, life: rnd(.5, 1.2), c: lit([.7, .7, .7]), a: .28 * (o.thin || 1), sh: 0, drag: 3 }); } else if (type === 'step') { for (let i = 0; i < n(3); i++) spawn({ x: x + rnd(-.1, .1), y: y + .04, z: z + rnd(-.1, .1), vx: rnd(-.4, .4), vy: rnd(.1, .6), vz: rnd(-.4, .4), s: rnd(.04, .08), g: .3, life: rnd(.3, .6), c: lit(LN(SOIL[world.id]), 1.1), a: .3, sh: 0, drag: 3 }); }
  };
  V.ping = (x, y, z, c) => { pings.push({ x, y, z, c: LN(c).map(v => v * 2.4 + .05), t: V.t }); if (pings.length > 6) pings.shift(); };
  function drawParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.age += dt; if (p.age >= p.life) { parts.splice(i, 1); continue; }
      const k = Math.exp(-p.drag * dt), q = p.age / p.life; if (p.vx !== undefined) { p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      p.rot += p.vr * dt; const s = Math.max(.001, p.s + (p.g || 0) * p.age), a = p.a * (p.sh === 1 ? 1 - q * q * q : (1 - q) * Math.min(1, p.age / p.life * 12 + .3));
      if (p.flat) flat(p.x, p.y, p.z, s, s, 0, p.c, a, p.sh, p.ad || 0); else quad(p.x, p.y, p.z, s * (p.w || 1), s, p.rot, p.c, a, p.sh, p.ad || 0);
    }
    if (V.flag) { const p = V.flag, d = Math.hypot(p.x - eye[0], p.z - eye[2]), c = LN(p.c).map(v => v * 1.7 + .04), a = .34 + .1 * Math.sin(V.t * 2.6); ribbon([p.x, p.y, p.z], [p.x, p.y + 5 + d * .05, p.z], .04 + d * .002, .008, c, a, 0, 1); flat(p.x, p.y + .07, p.z, .62, .62, 0, c, a, 3, 1); }
    for (let i = pings.length - 1; i >= 0; i--) { const p = pings[i], a = V.t - p.t; if (a > 7) { pings.splice(i, 1); continue; } const f = Math.min(1, a * 5) * M.smooth(7, 6, a), k = .5 + .5 * Math.sin(a * 5), d = Math.hypot(p.x - eye[0], p.z - eye[2]); ribbon([p.x, p.y, p.z], [p.x, p.y + 6 + d * .06, p.z], .05 + d * .0025, .01, p.c, .7 * f, 0, 1); flat(p.x, p.y + .08, p.z, .5 + a % 1.2, .5 + a % 1.2, 0, p.c, .7 * f * (1 - a % 1.2 / 1.2), 3, 1); quad(p.x, p.y + .4, p.z, .12 + d * .002, .12 + d * .002, .78, p.c, .8 * f * (.6 + .4 * k), 1, 1); }
  }
  function camAxes(c) { const cp = Math.cos(c.pitch), f = [Math.sin(c.yaw) * cp, Math.sin(c.pitch), Math.cos(c.yaw) * cp], b = m4.basis(tmp, 0, 0, 0, f[0], f[1], f[2], 0, 1); right[0] = -b[0]; right[1] = -b[1]; right[2] = -b[2]; up[0] = b[4]; up[1] = b[5]; up[2] = b[6]; eye[0] = c.x; eye[1] = c.y; eye[2] = c.z; return f; }
  const tmp = m4.id(), t2 = m4.id(), t3 = m4.id();

  /* ---------------- objects ---------------- */
  const pool = [];
  let used = 0;
  function rigid(key, m, mat, x, y, z, r, ex) { const o = pool[used] || (pool[used] = { b: new Float32Array(12) }); used++; if (o.b.length !== 12) o.b = new Float32Array(12); A.rigid(mat, o.b); o.mesh = mesh(key, m); o.nb = 1; o.x = x; o.y = y; o.z = z; o.r = r; o.tint = null; o.glow = ex && ex.glow || null; o.noCast = ex && ex.noCast; o.fade = undefined; return o; }
  function animalObjs(h, out) {
    for (const a of h.animals) {
      const d2 = M.dist2(a.x, a.z, eye[0], eye[2]); if (d2 > 62500) continue;
      h.pose(a);
      const look = F.looks[a.kind.id], o = a.obj || (a.obj = { mesh: mesh('a_' + a.kind.id, a.m), b: a.P.b, nb: a.m.n, r: a.m.R * a.m.s + .4, tint: [1, 1, 1, 0], glow: look && look.glow });
      o.x = a.x; o.y = a.y + a.m.top * a.m.s * .5; o.z = a.z; o.tint[3] = (a.flinch || 0) * .22; o.noCast = d2 > 14000; out.push(o);
      if (a.pins && d2 < 3600) for (const p of a.pins) { m4.mul(tmp, a.P.w.subarray(p.bone * 16, p.bone * 16 + 16), p.m); m4.mul(t2, tmp, SHIFT); out.push(rigid('s_' + p.shaft, A.shaft(p.shaft), t2, a.x, a.y + 1, a.z, 2, { glow: p.shaft === 'storm' ? STORM : null })); }
    }
  }
  const SHIFT = m4.trs(m4.id(), 0, 0, -.12, 0, 0, 0, 1), STORM = [.5, 1.7, 2.4, 1];

  /* other hunters: s = {x,y,z,yaw,pitch,ph,v,c,aim,draw,w,color,sit} */
  const HP = {}, add3 = (o, a, k) => [o[0] + a[0] * k, o[1] + a[1] * k, o[2] + a[2] * k], mix3 = (a, b, k) => [M.lerp(a[0], b[0], k), M.lerp(a[1], b[1], k), M.lerp(a[2], b[2], k)], off3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function hunterObjs(id, s, out, dt) {
    const m = F.model('hunter'), H = HP[id] || (HP[id] = { P: F.newPose(m), g: LN(s.color).concat([0]), wp: {}, c: s.color, pull: 0, rest: 0, shot: -9 }); if (H.c !== s.color) { H.c = s.color; H.g = LN(s.color).concat([0]); }
    const W = HM.W[s.w] || HM.W.longbow, wm = A.model(W.model), gun = !wm.bow, aim = s.sit ? 0 : M.smooth(0, 1, s.aim || 0), pitch = s.pitch || 0;
    /* the string hand stays on the string while the bow is up, lets go with the arrow, drops and comes back with the next one */
    if (wm.bow) { const d = s.draw || 0; if (H.on === undefined) { H.on = aim; H.at = d; } if (d > .03) { H.rest = 0; H.pull = d; } else { if (H.pull > .25) { H.rest = .8; H.shot = V.t; } H.pull = 0; } H.rest = Math.max(0, H.rest - dt); H.on = M.damp(H.on, H.rest > .66 ? 1 : H.rest > 0 ? 0 : aim, H.rest > 0 ? 6 : d > .03 ? 20 : V.t - H.shot < 2.5 ? 6 : 16, dt); H.at = d > .03 ? d : H.rest > 0 ? H.at : M.damp(H.at, 0, 8, dt); }
    F.poseHunter(m, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch, ph: s.ph || 0, v: s.v || 0, crouch: s.c || 0, aim, draw: H.at, turn: wm.bow ? M.clamp(.72 + (wm.pull - wm.nz - .57) * 3.4, .72, 1.12) : 0, gun, t: V.t, sit: s.sit || 0, look: s.look }, H.P);
    out.push({ mesh: mesh('hunter', m), b: H.P.b, nb: m.n, x: s.x, y: s.y + .9, z: s.z, r: 1.3, glow: H.g });
    if (s.sit && !s.show) return;
    const P = H.wp[W.id] || (H.wp[W.id] = A.newPose(wm)), pose = H.P, cp = Math.cos(pitch), D = [Math.sin(s.yaw) * cp, Math.sin(pitch), Math.cos(s.yaw) * cp], L = [Math.cos(s.yaw), 0, -Math.sin(s.yaw)], U = [D[1] * L[2], D[2] * L[0] - D[0] * L[2], -D[1] * L[0]];
    const way = (l, u, d) => [L[0] * l + U[0] * u + D[0] * d, L[1] * l + U[1] * u + D[1] * d, L[2] * l + U[2] * u + D[2] * d], SL = [pose.w[60], pose.w[61], pose.w[62]], SR = [pose.w[92], pose.w[93], pose.w[94]], in3 = (x, y, z) => m4.pt([0, 0, 0], tmp, x, y, z), dir3 = (x, y, z) => [tmp[0] * x + tmp[4] * y + tmp[8] * z, tmp[1] * x + tmp[5] * y + tmp[9] * z, tmp[2] * x + tmp[6] * y + tmp[10] * z];
    /* puts the weapon at p, turned between how it is carried and how it is aimed */
    const hold = (p, yaw, pt, roll, cant) => { const y = s.yaw + yaw * (1 - aim), t = M.lerp(pt, pitch, aim), c = Math.cos(t); m4.basis(tmp, p[0], p[1], p[2], Math.sin(y) * c, Math.sin(t), Math.cos(y) * c, M.lerp(roll, cant, aim), 1); };
    if (wm.bow) {
      /* at full draw the nock comes to the corner of the jaw, or as far past it as the bow arm is short; the arm pushes out as the string comes back */
      const palm = [.008, -.012, -.022]; let G = add3(F.toWorld(pose, 2, [-.07, .034, .085]), D, wm.pull - wm.nz + (wm.compound ? .025 : 0) - .1 * (1 - H.at)); const v = off3(add3(add3(G, U, palm[1]), D, palm[2]), SL), y = dot3(v, D), over = y - Math.sqrt(Math.max(0, y * y - dot3(v, v) + F.REACH * F.REACH)); if (over > 0) G = add3(G, D, -over);
      hold(mix3(F.palm(m, pose, 1), G, aim), .1, M.lerp(-.55, -1.15, s.c || 0), .25, wm.compound ? 0 : .1);
      F.reach(m, pose, 1, in3(palm[0] * aim, palm[1] * aim, palm[2] * aim), way(.55, -.8, 0), dir3(0, 1, 0), 1, aim);
      F.reach(m, pose, -1, in3(-.022, .006, wm.nz - wm.pull * H.at - .03), way(-.8, M.lerp(-.5, .3, H.at), M.lerp(0, -.55, H.at)), dir3(0, 1, 0), H.on);
    } else {
      /* butt in the shoulder and sights at the eye; or carried across the body. The left hand goes as far along as the arm allows */
      const eye = F.toWorld(pose, 2, [-.033, .125, .098]), G = add3(add3(eye, D, dot3(off3(SR, eye), D) + .09 + (wm.cross ? .36 : .42)), U, -wm.eye[1]), k = aim;
      hold(mix3(F.toWorld(pose, 1, [-.15, -.12, .23]), G, k), .95, .35, .25, 0);
      let z = wm.cross ? .22 : wm.pump ? .39 : .3, p; do { p = in3(.012, wm.pump ? -.014 : -.012, z); z -= .015; } while (z > .1 && Math.hypot(p[0] - SL[0], p[1] - SL[1], p[2] - SL[2]) > F.REACH);
      F.reach(m, pose, -1, in3(-.014, -.05, -.07), way(-.8, M.lerp(-.5, -.45, k), M.lerp(-.5, -.1, k)), dir3(0, .84, .54), 1); F.reach(m, pose, 1, p, way(M.lerp(.7, .3, k), -.9, 0), dir3(.9, .2, .3), 1);
      H.muz = in3(wm.muz[0], wm.muz[1], wm.muz[2]); H.seen = V.t;
    }
    A.pose(wm, { draw: s.draw || 0, loaded: true }, tmp, P);
    const x = tmp[12], y = tmp[13], z = tmp[14]; out.push({ mesh: mesh('w_' + W.id, wm), b: P.b, nb: wm.n, x, y, z, r: 1.2, glow: wm.glow });
    if (wm.bow && (s.draw > .05 || aim > .6 && H.on > .8 && !H.rest)) { m4.mul(t2, tmp, m4.trs(t3, -.014, .012, wm.nz - wm.pull * (s.draw || 0), 0, 0, 0, 1)); out.push(rigid('s_' + W.shaft, A.shaft(W.shaft), t2, x, y, z, 1.2)); }
  }

  /* ---------------- first-person weapon ---------------- */
  const vmP = {}, lag = [0, 0], last = [0, 0];
  let bob = 0;
  const POSE = {      /* left, up, forward, yaw, pitch, roll: carried, then aimed */
    bow: [[-.2, -.23, .56, .1, -.05, .42], [-.062, -.1, .5, .012, 0, .2]],
    compound: [[-.19, -.2, .52, .1, -.03, .3], [-.052, -.112, .46, .0, 0, .04]],
    gun: [[-.135, -.165, .27, .035, .0, .02], null], cross: [[-.13, -.175, .26, .04, 0, .02], null]
  };
  /* the kick comes first, then the hand works the action */
  const work = g => g.act > 0 ? M.sat((.8 - g.act) / .8) : 0;
  function weaponObjs(h, dt, out) {
    const p = h.me, g = h.gun, W = g.w, m = A.model(W.model), kind = m.bow ? (m.compound ? 'compound' : 'bow') : m.cross ? 'cross' : 'gun';
    const scoped = W.scope && p.ads > .72; V.scope = scoped ? W : null; if (p.down > 0 || scoped) return;
    const P = vmP[W.id] || (vmP[W.id] = A.newPose(m)), a = M.smooth(0, 1, p.ads), idle = POSE[kind][0], aim = POSE[kind][1] || [0, -m.eye[1], -m.eye[2] + (W.scope ? .05 : m.cross ? .1 : .17), 0, 0, 0];
    const dy = M.wrap(p.yaw - last[0]), dp = p.pitch - last[1]; last[0] = p.yaw; last[1] = p.pitch; lag[0] = M.clamp(M.damp(lag[0], 0, 9, dt) + dy * .5, -.12, .12); lag[1] = M.clamp(M.damp(lag[1], 0, 9, dt) + dp * .4, -.1, .1);
    bob = M.damp(bob, Math.min(1, p.v / 3.3), 8, dt); const b = bob * (1 - a * .85), sx = Math.sin(p.ph * TAU) * .013 * b, sy = -Math.abs(Math.cos(p.ph * TAU)) * .013 * b + Math.sin(V.t * 1.4) * .0025 * (1 - a), run = M.sat((p.v - 4) / 1.5) * (1 - a);
    const sw = p.swapT > 0 ? Math.sin(Math.min(1, p.swapT / .45) * Math.PI / 2) : 0, re = g.re > 0 ? Math.sin(M.sat(1 - g.re / (W.reload * HM.rules.quick(W, g.lv))) * Math.PI) : 0;
    const k = i => M.lerp(idle[i], aim[i], a), narrow = V.portrait ? .55 : 1;
    let l = M.lerp(idle[0] * narrow, aim[0] * (V.portrait ? 1.35 : 1), a) + sx - lag[0] * .22, u = k(1) + sy - lag[1] * .2 - sw * .45 - re * .07 - run * .05 - p.c * .012 * (1 - a) + (m.bow ? 0 : p.push * .018), f = k(2) - p.push * (m.bow ? 0 : .115);
    const yw = k(3) - lag[0] * .5 + run * .5, pt = k(4) - lag[1] * .4 - sw * .7 - run * .35 + (m.bow ? 0 : re * -.32) + (m.bow ? 0 : p.rise + p.push * .09), rl = k(5) + (m.bow ? 0 : re * .35) + run * .25;
    const D = h.aimDir(), cb = m4.basis(m4.id(), 0, 0, 0, D[0], D[1], D[2], 0, 1), E = eye, X = E[0] + cb[0] * l + cb[4] * u + cb[8] * f, Y = E[1] + cb[1] * l + cb[5] * u + cb[9] * f, Z = E[2] + cb[2] * l + cb[6] * u + cb[10] * f;
    cb[12] = X; cb[13] = Y; cb[14] = Z;
    const base = m4.mul(m4.id(), cb, m4.trs(t3, 0, 0, 0, -pt, yw, rl, 1));
    const loaded = g.mag > 0 && !(g.re > 0), draw = p.draw * (V.portrait ? .8 : .86);
    A.pose(m, { draw: draw, act: work(g), loaded, cock: m.cross ? (g.re > 0 ? M.sat((1 - g.re / (W.reload * HM.rules.quick(W, g.lv))) * 1.8 - .3) : g.mag > 0 ? 1 : 0) : 0, twang: p.twang * Math.sin(V.t * 95) }, base, P);
    out.push({ mesh: mesh('w_' + W.id, m), b: P.b, nb: m.n, x: X, y: Y, z: Z, r: 9, glow: m.glow });
    /* arrow or bolt */
    const ex = { glow: STORM };
    if (m.bow && g.ammo > 0 && g.cool <= W.reload * .35) { const q = g.cool > 0 ? g.cool / (W.reload * .35) : 0; m4.mul(t2, base, m4.trs(t3, -.013, .018 - q * .1, m.nz - m.pull * draw - q * .16, q * .5, 0, 0, 1)); out.push(rigid('s_' + W.shaft, A.shaft(W.shaft), t2, X, Y, Z, 9, ex)); }
    if (m.cross && g.mag > 0) { m4.mul(t2, base, m4.trs(t3, 0, .069, .06, 0, 0, 0, 1)); out.push(rigid('s_' + W.shaft, A.shaft(W.shaft), t2, X, Y, Z, 9)); }
    /* hands */
    const hand = (side, x, y, z, rx, ry, rz) => { m4.mul(t2, base, m4.trs(t3, x, y, z, rx, ry, rz, 1)); out.push(rigid('hand' + side, A.hand(side), t2, X, Y, Z, 9)); };
    if (m.bow) { hand(1, 0, -.012, .004, 0, .15, 0); const nz = m.nz - m.pull * draw; if (p.draw > .01) hand(-1, .004, -.006, nz + .012, .1, -.25, .15); else if (g.cool > 0) { const q = M.sat(g.cool / W.reload); hand(-1, -.05 - q * .1, -.05 - q * .22, m.nz - .05 - q * .1, .3, -.2, .3); } } else { 
      /* the right hand leaves the grip to work the bolt, or stays in the lever and swings it */
      const u = work(g), [turn, back] = A.stroke(m, u), hold = m.cross || m.pump || W.act === 'hinge' || !(g.act > 0) ? 0 : m.lever ? 1 : M.smooth(.95, .82, g.act) * M.smooth(1, .93, u), q = m.lever ? 0 : hold, bx = -.055 * Math.cos(turn) - .022 * Math.sin(turn), by = .055 * Math.sin(turn) - .022 * Math.cos(turn), s = m.lever ? turn : 0;
      hand(-1, (bx - .01) * q, M.lerp(-.036, m.eye[1] - .052 + by, q) - Math.sin(s) * .062, M.lerp(-.055, -.032 - back, q) + (1 - Math.cos(s)) * .1, -.35 - s * .8, -.05 + q * .45, .05 - q * .5);
      hand(1, -.004, m.cross ? -.004 : -.006, (m.cross ? .22 : m.pump ? .39 : .3) - (m.pump ? back : 0), -.35, .35, 1.15);
    }
    V.muzzle = m.muz ? m4.pt([0, 0, 0], base, m.muz[0], m.muz[1], m.muz[2]) : [X, Y, Z];
  }

  /* ---------------- arrows in the air and in the ground ---------------- */
  function shotObjs(h, out) {
    for (const s of h.shots) {
      const v = Math.hypot(s.vx, s.vy, s.vz) || 1, dx = s.vx / v, dy = s.vy / v, dz = s.vz / v;
      let ox = 0, oy = 0, oz = 0; if (s.mine) { const k = Math.pow(M.sat(1 - s.dist / 11), 2); ox = (right[0] * .07 - up[0] * .09) * k; oy = (right[1] * .07 - up[1] * .09) * k; oz = (right[2] * .07 - up[2] * .09) * k; } else { const k = M.sat(1 - s.dist / 6); oy = -.2 * k; }
      if (s.arrow) { const L = s.W.kind === 'bow' ? .74 : .42; m4.basis(tmp, s.x - dx * L + ox, s.y - dy * L + oy, s.z - dz * L + oz, dx, dy, dz, s.age * 18, 1.15); if (!s.mine || s.dist > .9) out.push(rigid('s_' + s.W.shaft, A.shaft(s.W.shaft), tmp, s.x, s.y, s.z, 1.5, { glow: s.W.shaft === 'storm' ? STORM : null })); }
      trail(s.trail, s.W, s.mine, 1, [ox, oy, oz]);
    }
    for (const a of h.stuck) { if (M.dist2(a.x, a.z, eye[0], eye[2]) > 4900) continue; const L = HM.W[a.wid].kind === 'bow' ? .74 : .42, b = L - .1, wob = V.t && h.t - a.t < .5 ? Math.sin((h.t - a.t) * 70) * .05 * (1 - (h.t - a.t) * 2) : 0; m4.basis(tmp, a.x - a.dir[0] * b, a.y - a.dir[1] * b, a.z - a.dir[2] * b, a.dir[0] + wob, a.dir[1] + wob, a.dir[2], 0, 1.1); out.push(rigid('s_' + a.shaft, A.shaft(a.shaft), tmp, a.x, a.y, a.z, 1.5, { glow: a.shaft === 'storm' ? STORM : null })); if (a.mine && !a.gone) { const g = .5 + .5 * Math.sin(V.t * 3); quad(a.x - a.dir[0] * L, a.y - a.dir[1] * L, a.z - a.dir[2] * L, .035, .035, .78, [2.4, 1.1, .3], .35 + .35 * g, 0, 1); } }
    for (let i = trails.length - 1; i >= 0; i--) { const q = trails[i], a = V.t - q.t; if (a > q.life) { trails.splice(i, 1); continue; } trail(q.pts, q.W, q.mine, 1 - a / q.life, [0, 0, 0]); }
  }
  function trail(p, W, mine, k, o) {
    const n = p.length; if (n < 2) return; const bul = W.kind === 'rifle' || W.kind === 'shotgun', c = W.shaft === 'storm' ? [.5, 1.9, 2.6] : bul ? [2.6, 1.9, 1] : [1.5, 1.35, 1.1];
    for (let i = 1; i < n; i++) { const a0 = (i - 1) / n, a1 = i / n, d = Math.hypot(p[i][0] - eye[0], p[i][1] - eye[1], p[i][2] - eye[2]), w = (bul ? .006 : .008) + d * (bul ? .0005 : .0009), z = i === 1 ? 1 : 0; ribbon([p[i - 1][0] + o[0] * z, p[i - 1][1] + o[1] * z, p[i - 1][2] + o[2] * z], p[i], w * a0, w * a1, c, (mine ? .42 : .3) * a0 * k, (mine ? .42 : .3) * a1 * k, 1); }
  }
  function markQuads(h) { const c = [2, .95, .25]; for (const q of h.marks) { const d2 = M.dist2(q.x, q.z, eye[0], eye[2]); if (d2 > 1600) continue; const a = .5 * M.sat((45 - (h.t - q.t)) / 12) * (.6 + .4 * Math.sin(V.t * 2 + q.x)); const sx = Math.cos(q.yaw) * .09, sz = -Math.sin(q.yaw) * .09; flat(q.x + sx, q.y + .05, q.z + sz, .045, .075, q.yaw, c, a, 0, 1); flat(q.x - sx, q.y + .05, q.z - sz, .045, .075, q.yaw, c, a, 0, 1); } }

  const TORN = { bush: ['#5d8038', '#9cb857'], bushRed: ['#a8401f', '#e39a3c'], sage: ['#7f8c6c', '#bcc295'], snowbush: ['#e6eefc', '#84917f'], pear: ['#6f8d52', '#93a765'], saguaro: ['#5f7c48', '#8aa05a'], thorn: ['#6f7238', '#b3a95e'], willow: ['#8a3a22', '#d4713a'], horsetail: ['#4d7a3e', '#a3c25f'] };
  /* listeners that turn hunt events into particles */
  V.watch = h => {
    hunt = h; const e = h.ev;
    e.on('fire', o => { const s = h.shots[h.shots.length - 1]; if (s) s.fx = true; if (o.W.kind === 'rifle' || o.W.kind === 'shotgun') { const c = Math.cos(o.pitch), d = [Math.sin(o.yaw) * c, Math.sin(o.pitch), Math.cos(o.yaw) * c], q = !o.mine && HP[o.from], p = o.mine && V.muzzle && !V.scope ? V.muzzle : q && q.muz && V.t - q.seen < .3 ? q.muz : [o.x + d[0] * .9, o.y - (o.mine ? .1 : .15) + d[1] * .9, o.z + d[2] * .9]; V.puff('muzzle', p[0], p[1], p[2], { dir: d, k: .3 + .7 * Math.cbrt(o.W.load[1]), thin: o.mine && V.scope ? .35 : 1 }); } });
    e.on('impact', o => { V.puff(o.kind === 'wood' ? 'chips' : o.kind === 'rock' ? 'stone' : o.kind === 'water' ? 'splash' : 'dust', o.x, o.y, o.z, { dir: o.dir }); });
    e.on('strike', o => { const L = F.looks[o.k.id], c = LN(L ? '#' + L.c.side.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('') : '#b08a5a'); V.puff('fur', o.h.x, o.h.y, o.h.z, { c, dir: o.dir, feather: !!o.a.m.bird, k: Math.min(1.5, .7 + o.a.m.s * .5) }); if (o.res.vital) V.puff('vital', o.h.x, o.h.y, o.h.z, { c: o.res.crit ? [3.4, 1.7, .35] : [1.6, 2.2, 2.4] }); });
    e.on('fall', a => { const y = h.w.ground(a.x, a.z); setTimeout(() => { if (hunt === h) V.puff(h.w.depth(a.x, a.z) > .1 ? 'splash' : 'dust', a.x, Math.max(y, h.w.depth(a.x, a.z) > .1 ? h.w.water : y), a.z, { n: 14 }); }, 520); });
    e.on('step', s => { if (s.surf === 'water') V.puff('splash', s.x, h.w.water, s.z); else if (s.v > 3.6 || s.surf === 'snow') V.puff('step', s.x, h.w.ground(s.x, s.z), s.z); });
    e.on('lunge', a => V.puff('dust', a.x, a.y, a.z, { n: 8 }));
    e.on('brush', o => { const p = h.me, k = o.hard ? .8 : .45, c = TORN[o.k] || TORN.bush; V.puff('leaf', p.x + (o.x - p.x) * k, h.w.ground(p.x, p.z) + (o.hard ? .8 : .65), p.z + (o.z - p.z) * k, { c: c[0], c2: c[1], n: o.run ? 11 : 6, vx: p.vx, vz: p.vz }); });
  };
  /* ---------------- what a place does by itself: geysers, steam, embers, blowing snow, birds far up ---------------- */
  const SOAR = { savanna: ['vulture', 5, 82, 62, 44], jungle: ['heron', 6, -20, 40, 40], steppe: ['eagle', 2, -40, 30, 48], caldera: ['ptero', 3, 20, 70, 56] }, WIDE = {};
  let calm0 = null; V.shake = 0;
  function scenery(h, dt, objs) {
    const w = h.w, e = w.env, k = h.haze || 0, near = (x, z, r) => M.dist2(x, z, eye[0], eye[2]) < r * r, few = R.tier === 'low' ? .5 : 1;
    /* a blizzard: the same air, much thicker and whiter */
    if (w.B.gust) { if (!calm0 || calm0.w !== w) calm0 = { w, fog: e.fog[0], col: e.fogCol.slice(), sun: e.sunCol.slice(), sway: e.sway[2], n: e.amb[0].n, fall: e.amb[0].p[1] }; e.fog[0] = calm0.fog * (1 + 7.5 * k); for (let i = 0; i < 3; i++) { e.fogCol[i] = M.lerp(calm0.col[i], [.66, .72, .8][i], k * .8); e.sunCol[i] = calm0.sun[i] * (1 - .5 * k); } e.sway[2] = calm0.sway * (1 + 1.8 * k); e.amb[0].n = calm0.n + (1300 - calm0.n) * k; e.amb[2].n = 1500 * k; e.veil = k * .94; }
    for (const v of w.vents) {
      if (!near(v.x, v.z, 110)) continue; const y = w.h(v.x, v.z) + .6 * v.s, white = lit([.95, .97, 1], 1.25);
      if (v.on) { for (let i = dt * 34 * v.on * few; i > Math.random(); i--) spawn({ x: v.x + rnd(-.2, .2) * v.s, y, z: v.z + rnd(-.2, .2) * v.s, vx: rnd(-.8, .8), vy: rnd(8.5, 13.5) * Math.sqrt(v.s) * (.5 + .5 * v.on), vz: rnd(-.8, .8), s: rnd(.2, .42) * v.s, g: .55, life: rnd(1.3, 2.1), c: white, a: .62, sh: 0, grav: 9, drag: .12 }); }
      for (let i = dt * (v.on ? 7 : 1.3) * few; i > Math.random(); i--) spawn({ x: v.x + rnd(-.5, .5), y: y + (v.on ? rnd(0, 4) : 0), z: v.z + rnd(-.5, .5), vx: rnd(.1, .9), vy: rnd(.6, 1.8), vz: rnd(-.2, .7), s: (v.on ? 1.5 : .5) * v.s, g: v.on ? 1.5 : .7, life: v.on ? 4.2 : 2.6, c: white, a: v.on ? .2 : .13, sh: 0, drag: .25 });
    }
    if (w.B.warm && near(w.B.warm[0], w.B.warm[1], 90)) { const q = w.B.warm; for (let i = dt * 5 * few; i > Math.random(); i--) { const a = rnd(0, TAU), d = Math.sqrt(Math.random()) * q[2]; spawn({ x: q[0] + Math.cos(a) * d, y: .2, z: q[1] + Math.sin(a) * d, vx: rnd(.1, .8), vy: rnd(.3, .9), vz: rnd(-.3, .3), s: 1, g: .9, life: 4.5, c: lit([.95, .97, 1], 1.15), a: .13, sh: 0, drag: .1 }); } }
    if (w.lava) for (let i = dt * 9 * few; i > Math.random(); i--) { const a = rnd(0, TAU), d = rnd(4, 30), x = eye[0] + Math.cos(a) * d, z = eye[2] + Math.sin(a) * d; if (w.h(x, z) < w.water - .2) { if (Math.random() < .22) V.puff('ember', x, w.water + .05, z, { n: 7 }); else spawn({ x, y: w.water + .1, z, vx: rnd(-.3, .5), vy: rnd(.8, 2.4), vz: rnd(-.3, .5), s: rnd(.015, .04), life: rnd(1, 2.6), c: [5, 1.5, .2], a: 1, sh: 0, ad: 1, drag: .3 }); } }
    /* birds that only ride the warm air, high above */
    const S = SOAR[w.id]; if (S && R.tier !== 'low') { const m = F.model(S[0]); for (let i = 0; i < S[1]; i++) { const q = WIDE[w.id + i] || (WIDE[w.id + i] = { P: F.newPose(m), a: { k: 1, v: 5, fly: 1, seed: i, mo: { wp: i, am: .05, ws: 1, ph: 0, v: new Float32Array(12) } } }), line = w.id === 'jungle', T = V.t * (.1 + i * .008) + i * 1.9, r = 13 + i * 4.5, x = line ? 130 - (V.t * 4.2 + 30) % 300 + Math.abs(i - 2.5) * 2.6 : S[2] + Math.cos(T) * r, z = line ? S[3] + (i - 2.5) * 3.4 : S[3] + Math.sin(T) * r, y = S[4] + i * 2.2 + Math.sin(V.t * .3 + i) * 1.2; q.a.x = x; q.a.y = y; q.a.z = z; q.a.yaw = line ? -Math.PI / 2 : Math.atan2(-Math.sin(T), Math.cos(T)); q.a.mo.v[0] = line ? 0 : .42; q.a.mo.am = line ? .8 : .05 + .5 * M.sat(Math.sin(V.t * .37 + i * 2) * 6 - 5); q.a.mo.wp += dt * (line ? 15 : 9); F.pose(m, q.a, q.P); objs.push({ mesh: mesh('a_' + S[0], m), b: q.P.b, nb: m.n, x, y, z, r: 4, noCast: true }); } }
    V.shake = Math.max(0, V.shake - dt * .3);
  }
  const seenShots = new WeakSet();
  function keepTrails(h) { for (const s of h.shots) seenShots.add(s); }

  /* ---------------- camera and frames ---------------- */
  V.fov = () => { const asp = R.asp || root.innerWidth / root.innerHeight; V.portrait = asp < .85; const v = asp < 1 ? 1.24 : asp < 1.5 ? 1.12 : 1.02; return v; };
  const prev = new Map();
  V.huntFrame = (h, dt, peers, post) => {
    V.t += dt; used = 0; dyn.n = 0;
    const p = h.me, e = h.eye(), W = h.gun.w, z = M.lerp(1, W.zoom || 1, M.smooth(.1, 1, p.ads)), f0 = V.fov();
    /* recoil: the view climbs with the gun, is shoved back, jars and settles */
    const J = p.push, big = J * J, glass = W.scope ? 1 - .6 * p.ads : 1, back = J * .07 * glass, sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), jar = Math.sin(V.t * 83) * .006 * big * glass;
    const cam = { x: e[0] - sy * back, y: e[1] + J * .012, z: e[2] - cy * back, yaw: p.yaw + p.sway[0] + p.side + Math.sin(V.t * 67) * .003 * big * glass, pitch: M.clamp(p.pitch + p.sway[1] + p.rise + jar, -1.5, 1.5), fov: 2 * Math.atan(Math.tan(f0 / 2) / z * (1 + .055 * J * glass)), roll: (p.down > 0 ? Math.min(.9, (5 - p.down) * 1.6) : p.hurtT > 0 ? Math.sin(p.hurtT * 22) * .03 * p.hurtT : 0) + p.side * .55 };
    if (V.shake > 0) { const q = V.shake * V.shake * (1 - .4 * p.ads); cam.yaw += Math.sin(V.t * 39) * .006 * q + Math.sin(V.t * 61) * .003 * q; cam.pitch += Math.sin(V.t * 47 + 1) * .007 * q; cam.y += Math.sin(V.t * 33) * .025 * q; cam.roll += Math.sin(V.t * 29) * .008 * q; }
    V.cam = cam; camAxes(cam);
    const objs = [], vm = [];
    animalObjs(h, objs); shotObjs(h, objs); markQuads(h); scenery(h, dt, objs);
    for (const id in peers || {}) { const q = peers[id]; if (q.live) hunterObjs(id, q, objs, dt); }
    if (!h.over) weaponObjs(h, dt, vm);
    /* finished shots leave their path hanging for a moment */
    for (const s of h.shots) prev.set(s, s.trail); for (const [s, tr] of prev) if (!h.shots.includes(s)) { trails.push({ pts: tr.slice(), W: s.W, mine: s.mine, t: V.t, life: s.arrow ? 1.3 : .35 }); if (trails.length > 14) trails.shift(); prev.delete(s); }
    drawParts(dt);
    R.render({ t: V.t, cam, objs, vm, dyn, vmFov: V.portrait ? 1.0 : .82, post });
  };

  /* ---------------- the camp ---------------- */
  const CAMP = { fire: [1.1, -14.6], tent: [-4.1, -12.6, .62], boat: [6.2, 3.4, .9], lantern: [-1.75, -13.4, .4], rack: [4.6, -13.2, -.5], chest: [2.55, -18.4], seats: [[1.1, -12.55, 0], [-.95, -15.0, 1.45], [3.15, -15.0, -1.45], [2.6, -16.3, -.9]] };
  V.campSpots = CAMP.seats;
  /* animals that wander round the lake: kinds, count, group, extra, [x, z, radius] */
  V.CAMP_TOUR = { id: 'camp', time: 1e9, rare: [], groups: [[['doe', 'buck', 'doe'], 4, 4, 0, [6.5, -1, 5.5]], [['elk'], 2, 2, 0, [-13, 4, 6]], [['duck'], 5, 5, 0, [3, 17, 7]], [['fox'], 1, 1, 0, [-7, -8, 5]], [['rabbit'], 3, 3, 0, [-6.5, -17, 3.5]], [['bear'], 1, 1, 0, [-27, 16, 7]], [['wolf'], 2, 2, 0, [25, 6, 7]], [['doe'], 3, 3, 0, [-4, 82, 12]]] };
  let props = null;
  function campProps(w) {
    if (props && props.w === w) return props.list;
    const L = [], put = (k, x, z, yaw, s, dy, r) => { const m = A.prop(k), o = { mesh: mesh('p_' + k, m), b: A.rigid(m4.trs(m4.id(), x, w.ground(x, z) + (dy || 0), z, 0, yaw, 0, s || 1)), nb: 1, x, y: w.ground(x, z) + .8, z, r: r || 2.6 }; L.push(o); return o; };
    put('tent', CAMP.tent[0], CAMP.tent[1], CAMP.tent[2] + 3.14, 1.08); put('fire', CAMP.fire[0], CAMP.fire[1], 0, 1).glow = [3.4, 1.2, .25, 1];
    put('seat', 1.1, -12.45, 0); put('seat', -1.15, -14.9, 1.5, .9); put('seat', 3.35, -14.9, -1.5, .9);
    put('lantern', CAMP.lantern[0], CAMP.lantern[1], .3).glow = [4, 2.2, .7, 1]; put('rack', CAMP.rack[0], CAMP.rack[1], CAMP.rack[2]);
    put('boat', CAMP.boat[0], CAMP.boat[1], CAMP.boat[2], 1.05, .06);
    /* bows and a crossbow leaning on the rack */
    [['longbow', -.42], ['recurve', 0], ['crossbow', .42]].forEach(([k, x]) => { const m = A.model(k), P = A.newPose(m), rx = CAMP.rack[0], rz = CAMP.rack[1], ry = CAMP.rack[2], X = rx + Math.cos(ry) * x, Z = rz - Math.sin(ry) * x, y = w.ground(X, Z); const b = k === 'crossbow' ? m4.trs(m4.id(), X, y + .5, Z, -1.35, ry, 0, 1) : m4.trs(m4.id(), X, y + .86, Z, .16, ry + 3.14, 0, 1); A.pose(m, { loaded: 0 }, b, P); L.push({ mesh: mesh('w_' + k, m), b: P.b, nb: m.n, x: X, y: y + .8, z: Z, r: 1.4, glow: m.glow }); });
    props = { w, list: L }; return L;
  }
  function flames(w, dt) {
    const x = CAMP.fire[0], z = CAMP.fire[1], y = w.ground(x, z);
    for (let i = 0; i < 9; i++) { const q = (V.t * (.9 + i * .07) + i * .37) % 1, a = i * 2.4 + V.t * .6, r = .17 * (1 - q); quad(x + Math.cos(a) * r, y + .16 + q * .78, z + Math.sin(a) * r, .2 * (1 - q) + .03, .3 * (1 - q * .75) + .04, Math.sin(V.t * 5 + i) * .22, q < .4 ? [3.4, 1.9, .5] : [2.7, .75, .12], .52 * (1 - q) * Math.min(1, q * 6), 0, 1); }
    quad(x, y + .4, z, 1.6 + Math.sin(V.t * 9) * .06, 1.3, 0, [1.7, .62, .14], .17, 0, 1); flat(x, y + .05, z, 2.7, 2.7, 0, [1.6, .55, .12], .2 + .02 * Math.sin(V.t * 11), 0, 1);
    if (Math.random() < dt * 9) spawn({ x: x + rnd(-.15, .15), y: y + .4, z: z + rnd(-.15, .15), vx: rnd(-.2, .3), vy: rnd(.9, 1.8), vz: rnd(-.1, .3), s: .012, life: rnd(.8, 1.9), c: [4, 1.7, .4], a: 1, sh: 0, ad: 1, drag: .3 });
    if (Math.random() < dt * 5) spawn({ x, y: y + .9, z, vx: .15, vy: rnd(.5, .8), vz: .1, s: .16, g: .3, life: 2.6, c: lit([.55, .55, .6], .8), a: .09, sh: 0, drag: .1 });
    const lx = CAMP.lantern[0] + .38 * Math.cos(.3), lz = CAMP.lantern[1] - .38 * Math.sin(.3), ly = w.ground(CAMP.lantern[0], CAMP.lantern[1]) + 1.45; quad(lx, ly, lz, .42, .42, 0, [2, 1.1, .35], .32, 0, 1);
  }
  /* a line of geese crossing the sunset */
  function geese(out, m) { const T = 46, q = V.t % T; if (q > 30) return; for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, k = Math.ceil(i / 2), x = 70 - q * 5.2 + k * 2.4, y = 27 + Math.sin(V.t * .4 + i) * .4 + k * .2, z = 62 + s * k * 2.1, P = GP[i] || (GP[i] = F.newPose(m)); F.pose(m, { x, y, z, yaw: -1.5, fly: 1, t: V.t * .32 + i * .11, v: 5, ph: 0, k: 1 }, P); out.push({ mesh: mesh('a_duck', m), b: P.b, nb: m.n, x, y, z, r: 2, noCast: true }); } }
  const GP = [];
  let look = [0, 0];
  V.pointer = [0, 0];
  V.camSpot = { k: 0 };
  /* mode: 'login' | 'camp' | 'chest'; members: list of hunters around the fire */
  V.campFrame = (h, dt, members, mode, chest, post) => {
    V.t += dt; used = 0; dyn.n = 0; const w = h.w; V.fov(); V.scope = null;
    look[0] = M.damp(look[0], V.pointer[0], 2.5, dt); look[1] = M.damp(look[1], V.pointer[1], 2.5, dt);
    const P = V.portrait, t = V.t, k = V.camSpot.k = M.damp(V.camSpot.k, mode === 'chest' ? 1 : 0, 3.2, dt), sw = Math.sin(t * .11) * .5, asp = R.asp || 1;
    const c0 = P ? { x: .7 + sw * .5, z: -23.9, h: 2.75, yaw: .02, pitch: .0, fov: 1.0 } : { x: -1.2 + sw, z: -23.8, h: 2.85, yaw: .0, pitch: -.015, fov: .84 };
    const cx = CAMP.chest[0], cz = CAMP.chest[1], c1 = { x: cx, z: cz + (P ? 4.1 : 2.75), h: P ? 1.75 : 1.4, yaw: Math.PI, pitch: P ? -.2 : -.22, fov: P ? .84 : .7 }, L = (a, b) => M.lerp(a, b, M.smooth(0, 1, k));
    const y0 = w.ground(c0.x, c0.z) + c0.h, y1 = w.ground(cx, cz) + c1.h, cam = { x: L(c0.x, c1.x) + look[0] * -.25, y: L(y0, y1) + look[1] * .1, z: L(c0.z, c1.z), yaw: L(c0.yaw, c1.yaw) - look[0] * .05, pitch: L(c0.pitch, c1.pitch) - look[1] * .03 + Math.sin(t * .17) * .006, fov: L(c0.fov, c1.fov) };
    if (k < .001) cam.yaw = c0.yaw - look[0] * .05; V.cam = cam; camAxes(cam);
    const objs = []; for (const o of campProps(w)) objs.push(o); animalObjs(h, objs); geese(objs, F.model('duck'));
    if (k < .35) (members || []).forEach((q, i) => { const s = CAMP.seats[i % 4], X = s[0], Z = s[1], yaw = Math.atan2(CAMP.fire[0] - X, CAMP.fire[1] - Z); hunterObjs(q.id, { x: X, y: w.ground(X, Z) - .02, z: Z, yaw, pitch: 0, sit: 1, w: q.w, color: q.color, look: Math.sin(t * .4 + i * 2) * .5 }, objs, dt); });
    if (chest) chestObj(w, chest, objs, dt);
    flames(w, dt); drawParts(dt);
    R.render({ t, cam, objs, vm: [], dyn, sh0: mode === 'chest' ? 6 : 17, sh1: 80, post });
  };

  /* ---------------- chest on its stump. c: {id, shake, open, glow, color} ---------------- */
  const CP = {};
  function chestObj(w, c, out, dt) {
    const m = A.chest(c.id), P = CP[c.id] || (CP[c.id] = A.newPose(m)), x = CAMP.chest[0], z = CAMP.chest[1], y = w.ground(x, z) + .3;
    const st = V.stump || (V.stump = { mesh: R.mesh(HM.models.veg('stump').lods[0]), parent: [-1], pos: [[0, 0, 0]] }), o = pool[used] || (pool[used] = { b: new Float32Array(12) }); used++; A.rigid(m4.trs(tmp, x, y - .5, z, 0, .4, 0, 1), o.b); o.b[0] *= 1.75; o.b[2] *= 1.75; o.b[8] *= 1.75; o.b[10] *= 1.75; o.mesh = st.mesh; o.nb = 1; o.x = x; o.y = y; o.z = z; o.r = 1.5; o.tint = o.glow = null; o.noCast = false; out.push(o);
    const s = c.shake || 0, op = c.open || 0, jump = c.drop || 0;
    P.r.fill(0); P.r[3] = -M.smooth(0, 1, op) * 1.95 - s * Math.abs(Math.sin(V.t * 31)) * .07;
    m4.trs(tmp, x + Math.sin(V.t * 47) * .012 * s, y + jump * 1.4 + Math.abs(Math.sin(V.t * 23)) * .02 * s, z, Math.sin(V.t * 39) * .02 * s, .32 + (1 - Math.min(1, jump + 0)) * 0 + Math.sin(V.t * 43) * .025 * s, Math.sin(V.t * 51) * .02 * s, 1);
    F.finish(m, P, tmp); out.push({ mesh: mesh('c_' + c.id, m), b: P.b, nb: m.n, x, y: y + .4, z, r: 1.5, glow: m.glow });
    const g = (c.glow || 0) * op; if (g > .01) { const col = c.color || [2.4, 1.6, .5]; for (let i = 0; i < 7; i++) { const a = -1 + i / 3, sway = Math.sin(V.t * .9 + i * 1.7) * .13; ribbon([x + a * .28, y + .3, z], [x + a * .95 + sway, y + 1.9, z + .1], .05, .24, col, .3 * g, 0, 1); } quad(x, y + .42, z + .05, .75, .4, 0, col, .5 * g, 0, 1); if (Math.random() < dt * 32 * g) spawn({ x: x + rnd(-.35, .35), y: y + .4, z: z + rnd(-.2, .2), vx: rnd(-.25, .25), vy: rnd(.5, 1.5), vz: rnd(-.1, .25), s: rnd(.008, .02), life: rnd(.7, 1.5), c: col, a: 1, sh: 0, ad: 1, drag: .7 }); }
    c.y = y;
  }
  V.burst = c => { const x = CAMP.chest[0], z = CAMP.chest[1], y = world.ground(x, z) + .75; spawn({ x, y, z, s: .3, g: 1.7, life: .5, c, a: .8, sh: 3, ad: 1, drag: 0 }); for (let i = 0; i < 46; i++) { const a = rnd(0, TAU), v = rnd(.8, 3.2); spawn({ x, y, z, vx: Math.cos(a) * v, vy: rnd(1.4, 4.6), vz: Math.sin(a) * v * .6, s: rnd(.01, .028), life: rnd(.6, 1.5), c, a: 1, sh: i % 3 ? 0 : 1, ad: 1, grav: 5, drag: .8, vr: rnd(-8, 8) }); } };

  /* ---------------- pictures for cards ---------------- */
  const pics = {};
  V.weaponPic = (id, w, h) => {
    const key = id + w + 'x' + h; if (pics[key]) return pics[key];
    const W = HM.W[id], m = A.model(W.model), P = A.newPose(m), tall = m.tall, base = m4.id();
    if (tall) m4.trs(base, 0, 0, 0, 0, -1.02, 0, 1); else m4.trs(base, 0, 0, 0, 0, -1.3, 0, 1);
    A.pose(m, { loaded: 1, draw: 0 }, base, P);
    const c = R.icon(w, h, (draw, set, asp) => {
      const Vm = m4.id(), Q = m4.id(), VP = m4.id(), rot = tall ? .62 : -.36, ext = tall ? m.len * .5 : m.len * .47, hh = tall ? Math.max(ext * .9, ext * .72 / asp) : Math.max(ext * .52, ext * 1.02 / asp), cx = tall ? .07 : (m.gun ? -(m.len / 2 - .42) : -.02) * Math.sin(1.3), cy = tall ? 0 : m.gun ? .02 : .01;
      m4.ortho(Q, -hh * asp, hh * asp, -hh, hh, .1, 30); m4.view(Vm, 0, 1.4, -9, 0, -1.4 / 9, 1, 0);
      const Z = m4.trs(m4.id(), 0, 0, 0, 0, 0, rot, 1), Tm = m4.trs(m4.id(), -cx, -cy, 0, 0, 0, 0, 1); m4.mul(VP, Q, m4.mul(m4.id(), Vm, m4.mul(m4.id(), Z, Tm))); set(VP, [0, 1.4, -9]);
      draw({ mesh: mesh('w_' + id, m), b: P.b, nb: m.n, glow: m.glow });
      if (tall) { const S = A.shaft(W.shaft), mt = m4.mul(m4.id(), base, m4.trs(m4.id(), -.014, .015, m.nz, 0, 0, 0, 1)); draw({ mesh: mesh('s_' + W.shaft, S), b: A.rigid(mt), nb: 1, glow: STORM }); }
      if (m.cross) { const S = A.shaft(W.shaft), mt = m4.mul(m4.id(), base, m4.trs(m4.id(), 0, .069, .06, 0, 0, 0, 1)); draw({ mesh: mesh('s_' + W.shaft, S), b: A.rigid(mt), nb: 1 }); }
    });
    return pics[key] = c;
  };
  V.chestPic = (id, w, h) => {
    const key = 'c' + id + w; if (pics[key]) return pics[key]; const m = A.chest(id), P = A.newPose(m), b = m4.trs(m4.id(), 0, 0, 0, 0, 3.62, 0, 1); F.finish(m, P, b);
    return pics[key] = R.icon(w, h, (draw, set, asp) => { const Vm = m4.id(), Q = m4.id(), VP = m4.id(), hh = Math.max(.56, .68 / asp); m4.ortho(Q, -hh * asp, hh * asp, -hh, hh, .1, 30); m4.view(Vm, 0, 3.6 + (m.top > .8 ? .42 : .33), -9, 0, -.4, 1, 0); m4.mul(VP, Q, Vm); set(VP, [0, 4, -9]); draw({ mesh: mesh('c_' + id, m), b: P.b, nb: m.n, glow: m.glow }); });
  };
  /* side view of an animal. mode 'body' or 'xray'; line marks a shot. Returns {c, at(point)} */
  let organs = null;
  V.animalPic = (kid, w, h, mode) => {
    const key = 'k' + kid + w + 'x' + h + mode; if (pics[key]) return pics[key];
    const m = F.model(kid), P = F.bind(m, 0, 0, 0, -Math.PI / 2, 1), L = F.looks[kid], horn = L && L.horn && L.horn !== 'tusk' && L.horn !== 'tuskBig' ? 1.32 : 1.06, top = m.top * horn, len = m.len, asp = w / h, hh = Math.max(top / 2 * 1.12, len / 2 / asp * 1.1), cx = -m.mid[2], cy = top / 2;
    if (!organs) organs = {
      heart: { mesh: (() => { const b = new HM.MB(); b.ell([.12, .12, 0], [.62, .6, .5], 12, 9, [1, 1, 1]); b.ell([-.12, .1, 0], [.62, .62, .5], 12, 9, [1, 1, 1]); b.tube([{ p: [.45, .1, 0], r: .5 }, { p: [0, -.45, 0], r: .42 }, { p: [-.25, -.95, 0], r: .1 }], 12, [1, 1, 1], { up: [0, 0, 1] }); b.tube([{ p: [.1, .5, 0], r: .2 }, { p: [.15, .95, 0], r: .17 }, { p: [-.2, 1.2, 0], r: .13 }], 8, [1, 1, 1], { up: [0, 0, 1] }); return b.done(); })() },
      ball: { mesh: (() => { const b = new HM.MB(); b.ell([0, 0, 0], [1, .86, .8], 14, 10, [1, 1, 1]); return b.done(); })() }
    };
    const organ = (draw, g, o, s, tint, mode) => { const q = F.toWorld(P, o.b, F.rel(m, o.b, o.p)); draw({ mesh: mesh('o_' + g, organs[g]), b: A.rigid(m4.trs(m4.id(), q[0], q[1], q[2], 0, Math.PI, 0, o.r * s)), nb: 1, tint }, mode || 'organ'); };
    const c = R.icon(w, h, (draw, set) => {
      const Vm = m4.id(), Q = m4.id(), VP = m4.id(); m4.ortho(Q, -hh * asp, hh * asp, -hh, hh, .1, 60); m4.view(Vm, cx, cy, -20, 0, 0, 1, 0); m4.mul(VP, Q, Vm); set(VP, [cx, cy, -20]);
      const body = { mesh: mesh('a_' + kid, m), b: P.b, nb: m.n, glow: L && L.glow };
      if (mode === 'body') { draw(body); return; }
      body.tint = [.95, .9, .8, 0]; draw(body, 'xray'); organ(draw, 'ball', m.lung, .92, [.13, .43, 1.05, 0], 'lung'); organ(draw, 'heart', m.heart, 1, [1, .2, .14, 0]); organ(draw, 'ball', m.brain, 1, [1, .74, .22, 0]);
    });
    /* rest-pose model point (x sideways, y up, z forward) to picture fraction; the animal faces right */
    const at = p => [.5 + (p[2] + cx) / (hh * asp * 2), .5 - (p[1] - cy) / (hh * 2)];
    return pics[key] = { c, at, w, h, m };
  };
})(typeof window !== 'undefined' ? window : globalThis);
