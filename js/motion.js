/* Hunting Master: how animals move.
   Living animals plant each foot on the ground and step from one spot to the next. The legs bend to
   reach those spots, and backs, necks, ears and tails follow a moment later on springs.
   Fallen animals become loose parts joined at the joints: they fold, roll and settle by themselves. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, m4 = HM.m4, F = HM.fauna, TAU = Math.PI * 2, GR = 9.81;
  const sm = M.smooth, lerp = M.lerp, clamp = M.clamp, sat = M.sat, sin = Math.sin, cos = Math.cos, sqrt = Math.sqrt, abs = Math.abs;

  /* how each build carries itself: spine bend at a gallop, hip roll, side sway, nod, bounce, neck reach at a run */
  const WAY = F.way = {
    deer: { flex: .3, roll: .035, sway: .05, nod: .06, bounce: 1.15, neck: .34, leap: 1 },
    pronghorn: { flex: .26, roll: .03, sway: .04, nod: .05, bounce: .9, neck: .38 },
    elk: { flex: .18, roll: .035, sway: .045, nod: .07, bounce: .9, neck: .2 },
    ram: { flex: .2, roll: .035, sway: .045, nod: .05, bounce: 1.1, neck: .25 },
    boar: { flex: .16, roll: .04, sway: .05, nod: .04, bounce: .9, neck: .05 },
    bear: { flex: .24, roll: .075, sway: .1, nod: .06, bounce: .8, neck: .08, swing: .1 },
    fox: { flex: .32, roll: .03, sway: .055, nod: .045, bounce: .85, neck: .3 }, wolf: { flex: .32, roll: .03, sway: .055, nod: .045, bounce: .85, neck: .3 },
    cougar: { flex: .4, roll: .04, sway: .08, nod: .035, bounce: .8, neck: .16 },
    rabbit: { flex: .62, roll: .02, sway: 0, nod: .03, bounce: 1.5, neck: .1 },
    coon: { flex: .34, roll: .085, sway: .11, nod: .05, bounce: 1, neck: .1 },
    gator: { flex: 0, roll: .05, sway: .24, nod: .02, bounce: .3, neck: 0 }
  };
  /* moment in the stride when each foot comes down: front left, front right, back left, back right */
  const WALK = [.25, .75, 0, .5], TROT = [.5, 1, 0, .5], GALLOP = [.53, .64, 0, .11], HOP = [.5, .58, 0, .03];

  /* ---------------- measurements the legs need, once per kind ---------------- */
  function rig(m) {
    const S = m.S, P = m.pos, legs = [];
    for (let i = 0; i < 4; i++) {
      const front = i < 2, l = front ? S.fl : S.hl, side = i % 2 ? -1 : 1, k = 8 + i * 3, A = P[k], B = P[k + 1], C = P[k + 2], D = [(l.x + (l.splay || 0)) * side, S.biped && front ? l.j[4][1] : 0, l.j[4][0]];
      const seg = (p, q) => [Math.hypot(q[1] - p[1], q[2] - p[2]), Math.atan2(q[2] - p[2], q[1] - p[1])], a = seg(A, B), b = seg(B, C), c = seg(C, D);
      legs.push({ k, front, side, long: Math.abs(D[2] - C[2]) > 2 * C[1], low: !!S.gator || M.wrap(c[1] - seg(A, D)[1]) < -.4, A, B, C, D, L1: a[0], L2: b[0], L3: c[0], p1: a[1], p2: b[1], p3: c[1], q: D[0] - A[0], bend: M.wrap(a[1] - seg(A, C)[1]) > 0 ? 1 : -1, reach: (a[0] + b[0] + c[0]) * .972, near: Math.min(.52 * (a[0] + b[0]), .96 * seg(A, C)[0]) });
    }
    const H = m.hipY, room = g => { const h = g.A[1] * .87; return sqrt(Math.max(.02 * H * H, g.reach * g.reach - h * h)) + .07 * H; };
    return { legs, way: WAY[m.L.shape] || WAY.deer, span: 2 * (S.biped ? room(legs[2]) * 1.1 : Math.min(room(legs[0]), room(legs[2]))), half: (legs[0].A[2] - legs[2].A[2]) * .5, d0: P[1][2] - P[0][2], d1: legs[0].A[2] - P[1][2], top: S.top !== undefined ? S.top : S.gator || S.biped ? 1 : 2, hop: !!S.hop, two: !!S.biped };
  }

  /* spring number i in the list v = [value, speed, value, speed...] */
  function spring(v, i, to, w, z, dt, push) {
    let x = v[i * 2], q = v[i * 2 + 1]; const n = dt * w > .5 ? 2 : 1, h = dt / n;
    for (let k = 0; k < n; k++) { q += (w * w * (to - x) - 2 * z * w * q + (push || 0)) * h; x += q * h; }
    v[i * 2] = x; v[i * 2 + 1] = q; return x;
  }
  const near = (from, to, k, dt) => from + (to - from) * (1 - Math.exp(-k * dt));

  /* ground under a foot. An animal that floats or wades deep treads at its own height instead */
  let wd = null, fy = 0, lo = 0, hi = 0, afloat = false;
  const foot = (x, z) => afloat ? fy : clamp(wd.ground(x, z), lo, hi);
  function level(a, w, H) { wd = w; fy = a.y; if (!w) { afloat = true; return; } lo = a.y - .55 * H; hi = a.y + .5 * H; afloat = a.y - w.ground(a.x, a.z) > .3 * H; }

  function fresh(a, w) {
    const m = a.m, r = m.rig || (m.rig = rig(m)), s = m.s * a.k, sy = sin(a.yaw), cy = cos(a.yaw); level(a, w, m.hipY * s);
    return a.mo = {
      x: a.x, z: a.z, yaw: a.yaw, vx: 0, vz: 0, vf: 0, wy: 0, ac: 0, ph: a.ph, g: r.hop ? 2 : 0, go: 0, need: false, D: .64, up: 0, hh: 0, th: 0, fx: 0, sx: 0, r0: [0, 0], r1: [0, 0], cy: 0, cv: 0, hurt: 0, fold: 0, knee: 0, lean: 0,
      on: false, rush: 0, lead: a.seed * 7.3 % 1 < .5 ? 1 : -1, v: new Float32Array(48), leg: r.legs.map(g => { const nx = g.D[0] * s, nz = g.D[2] * s, x = a.x + cy * nx + sy * nz, z = a.z - sy * nx + cy * nz, y = foot(x, z); return { x, y, z, sx: x, sy: y, sz: z, up: 0, u: 0, T: 1, n: -1, b: 0 }; })
    };
  }

  /* ---------------- one step of time for a living animal ---------------- */
  F.move = (a, dt, w) => {
    const m = a.m; if (m.bird) return birdMove(a, dt); if (!(dt > 0)) return;
    const r = m.rig || (m.rig = rig(m)), S = m.S, way = r.way, s = m.s * a.k, H = m.hipY * s, t = (a.t0 = (a.t0 || a.seed * 3) + dt), sd = a.seed; let o = a.mo || fresh(a, w);
    let vx = (a.x - o.x) / dt, vz = (a.z - o.z) / dt; if (vx * vx + vz * vz > 1600) { o = fresh(a, w); vx = vz = 0; }
    level(a, w, H);
    const sy = sin(a.yaw), cy = cos(a.yaw), tl = a.tilt || 0, st = sin(tl), ct = cos(tl);
    o.vx = near(o.vx, vx, 16, dt); o.vz = near(o.vz, vz, 16, dt); o.wy = near(o.wy, M.wrap(a.yaw - o.yaw) / dt, 12, dt); o.x = a.x; o.z = a.z; o.yaw = a.yaw;
    const vf = o.vx * sy + o.vz * cy, tn = o.wy * r.half * s, ve = sqrt(o.vx * o.vx + o.vz * o.vz + tn * tn); o.ac = near(o.ac, clamp((vf - o.vf) / dt, -16, 16), 8, dt); o.vf = vf;
    /* walk, trot or gallop, and how fast the feet go round */
    const fr = ve * ve / (GR * H), root9 = sqrt(GR * H), moving = ve > .085 * root9, quick = sqrt(.84 / H), idle = 1.25 * quick;
    o.g = near(o.g, r.hop ? 2 : Math.min(r.top, sm(.3, .8, fr) + sm(1.9, 3.7, fr)), 5, dt); o.go = near(o.go, moving ? Math.min(1, ve / (.3 * root9)) : 0, 7, dt);
    const g1 = Math.min(1, o.g), g2 = Math.max(0, o.g - 1); let rate = moving ? Math.max(.45 * quick, Math.min(ve / (2.3 * H * Math.pow(fr, .3)), 3.4 / Math.pow(H, .25))) : o.need ? idle : 0;
    let D = g2 > 0 ? lerp(.47, .27, g2) : lerp(.64, .47, g1); if (moving) D = Math.max(.11, Math.min(D, r.span * s * rate / ve)); o.D = D;
    /* setting off: one foot goes at once and the others follow in quick, short steps */
    const G = r.hop ? HOP : GALLOP, off = i => g2 > 0 ? lerp(TROT[i], G[i], g2) : lerp(WALK[i], TROT[i], g1), slot = j => o.lead > 0 ? j : j ^ 1;
    if (moving && !o.on) { o.on = true; o.rush = 1; o.ph = Math.floor(o.ph) + 1 + D; for (let j = 0; j < 4; j++) { const c = o.ph - off(slot(j)), n = Math.floor(c); o.leg[j].n = slot(j) === 2 ? n - 1 : c - n >= D ? n : n - 1; } } else if (!moving && !o.need) o.on = false;
    if (o.rush > 0) { rate *= 1 + o.rush; o.rush = Math.max(0, o.rush - rate * dt * .8); } o.ph += rate * dt;
    const beat = Math.max(rate, idle * .8), wait = moving ? .5 * D / rate : 0, far = moving ? .5 * D * ve / rate + .2 * H : .34 * H, slim = 1 - .4 * g2 * o.go, A = moving ? clamp((.25 * D + .1 * H * rate / ve) * TAU, .3, 1) : 1;
    let need = false, df = .015 * H, dh = .015 * H;
    for (let j = r.two ? 2 : 0; j < 4; j++) {     /* on two legs, the front ones are arms and never touch the ground */
      const g = r.legs[j], q = o.leg[j], c = o.ph - off(slot(j)), n = Math.floor(c), p = c - n, nx = g.D[0] * s * slim, nz = (g.D[2] - (g.long ? .085 * o.go : 0)) * s;     /* hoppers push off far behind */
      if (!q.up) {
        const ex = q.x - a.x - cy * nx - sy * nz, ez = q.z - a.z + sy * nx - cy * nz, er = sqrt(ex * ex + ez * ez); let lift = false;
        if (p >= D && q.n !== n) { q.n = n; lift = moving || er > .07 * H; } else if (er > far) lift = true;
        if (er > .1 * H) need = true;
        if (lift) { q.up = 1; q.u = 0; q.sx = q.x; q.sy = q.y; q.sz = q.z; q.T = moving ? Math.max(.4 * (1 - D), 1 - p) : 1 - D; }     /* lands on its own beat again, even after an early start */
      }
      if (q.up) {
        /* swing towards the place where this foot will be needed next */
        q.u += dt * beat / q.T; need = true; if (p >= D) q.n = n;
        const u = Math.min(1, q.u), T = (1 - u) * q.T / beat + wait, yw = a.yaw + o.wy * Math.min(.3, T), cn = cos(yw), sn = sin(yw), tx = a.x + o.vx * T + cn * nx + sn * nz, tz = a.z + o.vz * T - sn * nx + cn * nz, e = u - A / TAU * sin(TAU * u);
        q.x = q.sx + (tx - q.sx) * e; q.z = q.sz + (tz - q.sz) * e; q.y = q.sy + (foot(tx, tz) - q.sy) * e;
        if (u >= 1) { q.up = 0; q.u = 0; if (F.step) F.step(a, q.x, q.z); }
      }
      const dx = q.x - a.x, dz = q.z - a.z, fw = dx * sy + dz * cy, dy = q.y - a.y; q.b = fw * ct - dy * st - nz;
      if (!q.up) {      /* the body sinks when a planted foot is far away */
        const R = g.reach * s, sl = clamp(q.b * .3, -.07 * H, .07 * H) * (g.front ? 1 : .5), z = q.b + nz - g.A[2] * s - sl, d = g.A[1] * s - dy * ct - fw * st - sqrt(Math.max(.2 * R * R, R * R - z * z));
        if (g.front) { if (d > df) df = d; } else if (d > dh) dh = d;
      }
    }
    o.need = need;
    /* running animals stay low between strides */
    if (g1 > 0 && moving) { const S2 = .5 * D * ve / rate; for (let j = r.two ? 2 : 0; j < 4; j += 2) { const g = r.legs[j], R = g.reach * s, z = Math.max(0, S2 + abs(g.D[2] - g.A[2]) * s * .5 - .07 * H), d = lerp(j ? dh : df, Math.max(.03 * H, g.A[1] * s - sqrt(Math.max(.2 * R * R, R * R - z * z))), g1); if (j) dh = d; else df = d; } }
    const v = o.v, stiff = clamp(15 * quick, 10, 32); df = spring(v, 0, Math.min(df, .22 * H), stiff, 1, dt); dh = spring(v, 1, Math.min(dh, .22 * H), stiff, 1, dt);

    /* the trunk: bounce, back bend, roll and sway through the stride */
    const ph = o.ph, w2 = g2 * o.go, w1 = g1 * (1 - g2) * o.go, w0 = (1 - g1) * o.go, L = o.lead, oL = off(0), oR = off(1), oH = off(3);
    let hw = .028 * H * way.bounce * w1 * (cos(TAU * D) - cos(2 * TAU * (ph - D / 2))), hh = hw, bend = 0, up = 0;
    if (w2 > .001) {
      const cH = (oH + D) / 2, cF = (oL + oR + D) / 2, cE = (oH + D + oL) / 2, cG = (oR + D + 1) / 2, A = .05 * H * way.bounce * w2, big = way.leap && fr > 4 && sin(Math.floor(ph) * 12.9898 + sd * 78.2) * 43758.5 % 1 > .3 ? 2.1 : 1, leap = q => { const c = cos(TAU * (ph - q)); return c > 0 ? c * c : 0; };
      hh += A * (cos(TAU * cH) - cos(TAU * (ph - cH))); hw += A * (cos(TAU * (oR - oL + D) / 2) - cos(TAU * (ph - cF)));
      up = .075 * H * way.bounce * w2 * (leap(cE) * big + leap(cG) * .5); hh += up; hw += up; bend = way.flex * w2 * (.24 + .76 * cos(TAU * (ph - cG)));
    }
    if (w0 > .001) { hw += .008 * H * w0 * cos(2 * TAU * (ph - oL - D / 2)); hh += .008 * H * w0 * cos(2 * TAU * (ph - D / 2)); }
    const brace = spring(v, 2, -clamp(o.ac * .011, -.11, .11), 9 * sqrt(quick), .45, dt), gap = r.two ? 0 : hw - df - hh + dh, idl = 1 - o.go;
    o.up = up; o.fx = bend; o.hh = hh - dh; o.th = -(gap + r.d1 * s * bend) / ((r.d0 + r.d1) * s) + brace;
    o.lean = spring(v, 3, -clamp(vf * o.wy / GR * .6, -.34, .34) + (a.bank || 0), 8, .7, dt);
    const twist = spring(v, 4, clamp(o.wy * .13, -.3, .3), 8, .75, dt), sw = way.sway * (w0 + .6 * w1) * L, ro = way.roll * (w0 + .5 * w1) * L, mid = (1 + D) / 2;
    o.sx = L * .012 * H * w0 * cos(TAU * (ph - D / 2)) + .013 * H * idl * sin(t * .55 + sd * 4);
    o.r0[0] = -sw * cos(TAU * ph) - twist * .4; o.r0[1] = -ro * cos(TAU * (ph - mid)) + L * .03 * w2 * sin(TAU * ph) + .014 * idl * sin(t * .55 + sd * 4 + .6);
    o.r1[0] = -sw * cos(TAU * (ph - oL)) + twist - o.r0[0]; o.r1[1] = -ro * cos(TAU * (ph - oL - mid)) - o.r0[1];

    /* neck, head, ears and tail trail behind the trunk */
    const top = r.two ? hh - dh : hw - df, nv = (top - o.cy) / dt, jolt = clamp((nv - o.cv) / dt, -40, 40) * .7; o.cy = top; o.cv = nv;
    const gz = a.graze || 0, al = a.alert || 0, lk = clamp(a.look || 0, -1.5, 1.5), kn = clamp(11 * sqrt(quick), 9, 20), hit = (a.flinch || 0) > o.hurt + .2; o.hurt = a.flinch || 0;
    if (hit) { v[5] -= 2.2; v[7] += 2.6 * a.side; v[11] -= 9; v[15] += 5; v[13] += 5 * a.side; }
    const chew = gz * (.05 * sin(t * 2.3 + sd) + .06 * sat(sin(t * .7 + sd * 5) * 4 - 2.6)), breath = .012 * sin(t * 1.7 + sd), calm = 1 - .55 * gz, fast = r.hop ? sm(3, 14, fr) * o.go : w2;
    spring(v, 5, S.gz[0] * gz - .16 * al + way.neck * fast + .1 * w1 * calm + way.nod * w0 * sin(2 * TAU * (ph - .1)) + chew - breath * 2, kn, lerp(.55, .85, gz), dt, jolt * .32 / H);
    spring(v, 6, lk * .55 + clamp(o.wy * .16, -.45, .45) + (way.swing || 0) * w0 * L * sin(TAU * ph), kn * .9, .65, dt);
    spring(v, 7, S.gz[1] * gz + .1 * al - way.neck * .75 * fast - chew * .6, kn * 1.25, .6, dt, jolt * .22 / H);
    spring(v, 8, lk * .5 + clamp(o.wy * .12, -.35, .35), kn * 1.1, .6, dt);
    if (S.ear) {
      const flick = sin(t * .9 + sd * 3) > .93 ? sin(t * 34) * .4 : 0, flop = S.ear.long ? 1.6 : 1, ke = clamp(20 * sqrt(quick), 16, 32), back = -fast * (S.ear.long ? 1.15 : .75) - .1 * al;
      spring(v, 9, back, ke, .3, dt, -jolt * 1.1 * flop / sqrt(H)); spring(v, 10, back, ke * 1.06, .3, dt, -jolt * 1.1 * flop / sqrt(H)); spring(v, 11 + 4, -al * .5 + flick, 26, .5, dt); spring(v, 12 + 4, al * .5 + flick * .5, 26, .5, dt);
    }
    const T = S.tail, kt = clamp(9 * sqrt(quick), 7, 16);
    if (T.flag) { const flag = sat((a.tail || 0) + w2), wag = sin(t * .43 + sd * 8) > .8 ? sin(t * 21) * .5 : 0; spring(v, 11, flag * 2.45, 13, .4, dt, jolt * .8); spring(v, 12, sin(TAU * ph) * .3 * flag * o.go + wag * (1 - flag) * .7 - o.wy * .1, 15, .4, dt); spring(v, 13, 0, 12, .3, dt, -jolt * 1.2); spring(v, 14, 0, 12, .3, dt, -v[25] * 3); }
    else if (T.fin) { spring(v, 12, sin(t * 1.4 + sd) * .1 + L * sin(TAU * ph + .6) * .26 * o.go - o.wy * .2, 8, .7, dt); spring(v, 14, sin(t * 1.4 - 1 + sd) * .18 + L * sin(TAU * ph - .5) * .36 * o.go - o.wy * .3, 7, .6, dt); spring(v, 11, 0, 8, .6, dt); spring(v, 13, 0, 8, .6, dt); }
    else {
      const full = T.bushy || T.long ? 1 : .35, out = (w2 * 1.05 + w1 * .45) * full;
      spring(v, 11, out + .08 * w1 * sin(2 * TAU * ph), kt, .45, dt, jolt * .5); spring(v, 12, sin(t * 1.3 + sd) * .16 * (1 - w2) - clamp(o.wy * .22, -.6, .6) + L * .1 * w0 * sin(TAU * ph), kt, .5, dt);
      spring(v, 13, (T.long ? .25 : .1) * w2 + .22 * w2 * sin(TAU * (ph - .35)), kt * .8, .35, dt, -v[23] * 9); spring(v, 14, sin(t * 1.3 - .9 + sd) * .25 * (1 - w2) - clamp(o.wy * .3, -.7, .7), kt * .8, .4, dt, -v[25] * 7);
    }
    o.fold = lerp(lerp(.75, 1.15, g1), 1.85, g2); o.knee = H * lerp(lerp(.035, .085, g1), .15, g2) * (S.gator ? 1.3 : 1); a.ph = ph;
  };

  /* ---------------- turn that state into bones ---------------- */
  const base = m4.id(), loc = m4.id(), IK = [0, 0, 0, 0], bones = P => P.m || (P.m = Array.from({ length: P.w.length >> 4 }, (_, i) => P.w.subarray(i * 16, i * 16 + 16)));
  function skin(m, P) {
    const W = bones(P), B = P.b;
    for (let i = 0; i < m.n; i++) { const w = W[i], q = m.pos[i], k = i * 12; for (let r = 0; r < 3; r++) { const a = w[r], b = w[4 + r], c = w[8 + r]; B[k + r * 4] = a; B[k + r * 4 + 1] = b; B[k + r * 4 + 2] = c; B[k + r * 4 + 3] = w[12 + r] - a * q[0] - b * q[1] - c * q[2]; } }
    return P;
  }
  function join(m, W, i, p, rx, ry, rz, dx, dy, dz) { const q = m.pos[i], o = m.pos[p]; m4.trs(loc, q[0] - o[0] + (dx || 0), q[1] - o[1] + (dy || 0), q[2] - o[2] + (dz || 0), rx, ry, rz, 1); m4.mul(W[i], W[p], loc); }
  /* angles that put a foot at (x, y, z), measured from the top joint in the space of the bone that carries it.
     f is the wanted slope of the lowest part. Fills IK: out to the side, upper, lower, foot */
  function reach(g, x, y, z, f) {
    let Y = -sqrt(Math.max(1e-6, x * x + y * y - g.q * g.q)); IK[0] = M.wrap(Math.atan2(y, x) - Math.atan2(Y, g.q));
    /* joints ease into their limits: a leg never snaps straight and a knee never folds right up. The lowest part swings to make up the difference */
    const R = (g.L1 + g.L2) * .999, top = R + g.L3; let e = sqrt(Y * Y + z * z); if (e > top * .955) { const k = top * .045, q = (top - k * Math.exp((top * .955 - e) / k)) / e; Y *= q; z *= q; e *= q; }
    let cy = Y - g.L3 * cos(f), cz = z - g.L3 * sin(f), d = sqrt(cy * cy + cz * cz), want = d; const hi1 = R * .94, lo1 = g.near * 1.25;
    if (d > hi1) want = R - (R - hi1) * Math.exp((hi1 - d) / (R - hi1)); else if (d < lo1) want = g.near + (lo1 - g.near) * Math.exp((d - lo1) / (lo1 - g.near));
    if (want !== d) {
      const b = Math.acos(clamp((g.L3 * g.L3 + e * e - want * want) / (2 * g.L3 * e + 1e-6), -1, 1)), al = Math.atan2(z, Y), side = g.low ? -1 : abs(M.wrap(al + b - f)) < abs(M.wrap(al - b - f)) ? 1 : -1; f = al + side * b;
      cy = Y - g.L3 * cos(f); cz = z - g.L3 * sin(f); d = Math.min(R, sqrt(cy * cy + cz * cz));
    }
    d = Math.max(d, abs(g.L1 - g.L2) + 1e-4);
    const a1 = Math.atan2(cz, cy) + g.bend * Math.acos(clamp((g.L1 * g.L1 + d * d - g.L2 * g.L2) / (2 * g.L1 * d), -1, 1)), a2 = Math.atan2(cz - g.L1 * sin(a1), cy - g.L1 * cos(a1));
    IK[1] = M.wrap(a1 - g.p1); IK[2] = M.wrap(a2 - g.p2 - IK[1]); IK[3] = M.wrap(f - g.p3 - IK[1] - IK[2]);
  }
  /* 0 at both ends of a step, 1 in the middle, soft at the ends */
  const hump = q => { const k = Math.max(0, sin(Math.PI * q)); return k * sqrt(k); };
  F.pose = (m, a, P) => {
    if (a.limp) return limpPose(m, a, P);
    if (m.bird) return birdPose(m, a, P);
    const r = m.rig || (m.rig = rig(m)), o = a.mo || fresh(a), S = m.S, s = m.s * a.k, H = m.hipY * s, W = bones(P), v = o.v, g2 = Math.max(0, o.g - 1), lu = a.lunge ? sin(a.lunge * Math.PI) : 0, br = .012 * sin((a.t0 || 0) * 1.7 + a.seed);
    m4.trs(base, a.x, a.y, a.z, a.tilt || 0, a.yaw, o.lean, s);
    const th = o.th - lu * .4, tc = th + o.fx + br, q0 = m.pos[0];
    m4.trs(loc, q0[0] + o.sx / s, q0[1] + (o.hh + lu * .05 * H) / s, q0[2] + lu * .12 * m.hipY, th, o.r0[0], o.r0[1], 1); m4.mul(W[0], base, loc);
    join(m, W, 1, 0, o.fx + br, o.r1[0], o.r1[1]);
    const dip = th + o.fx; join(m, W, 2, 1, v[10] - dip * .5 + lu * .1, v[12], -o.lean * .6 - o.r1[1]); join(m, W, 3, 2, v[14] - dip * .35, v[16], -o.lean * .3);
    join(m, W, 4, 3, v[18], v[30], 0); join(m, W, 5, 3, v[20], v[32], 0);
    if (S.tail.flag || !S.tail.fin) { join(m, W, 6, 0, v[22], v[24], S.tail.flag ? v[24] * .8 : 0); join(m, W, 7, 6, v[26], v[28], 0); } else { join(m, W, 6, 0, v[22] - th, v[24], 0); join(m, W, 7, 6, v[26], v[28], 0); }
    if (S.rig) S.rig(m, W, a, v, join, { th, lu, up: al => a.alert * al, go: o.go, ph: o.ph, g1: Math.min(1, o.g), t: a.t0 || 0 });
    /* arms of a two-legged beast: folded to the chest, and reaching out when it strikes */
    if (r.two) for (let j = 0; j < 2; j++) { const g = r.legs[j], sw = o.go * .12 * sin(TAU * o.ph + (j ? Math.PI : 0)); join(m, W, g.k, 1, sw - lu * .9 - th * .5, 0, g.side * .08); join(m, W, g.k + 1, g.k, -lu * .5 + sw * .6, 0, 0); join(m, W, g.k + 2, g.k + 1, lu * .5, 0, 0); }
    /* legs: from the planted feet back up to the trunk */
    const is = 1 / (s * s), h0 = m.hipY * s;
    for (let j = r.two ? 2 : 0; j < 4; j++) {
      const g = r.legs[j], q = o.leg[j], p = g.front ? 1 : 0, w = W[p], u = q.up ? Math.min(1, q.u) : 0, arc = u ? hump(u) : 0, bf = u ? hump(Math.pow(u, g.front ? .85 : .78)) : 0, fold = g.low ? 0 : o.fold * bf * (g.front ? r.hop ? .6 : 1 : lerp(.34, .62, g2));
      let x = q.x, y = q.y, z = q.z, d;
      if (g.long) { d = clamp((.085 * o.go * s - q.b) / h0 * 1.6, 0, 1.6); if (u) y += .2 * H * arc + o.up * bf; }
      else {
        const e = Math.max(-.65, Math.min(0, q.b) / H); d = -Math.atan2(q.b, h0) * (g.low ? .45 : g.front ? 1 : .9) + fold + (g.low ? 0 : e * e * lerp(.5, 1.1, Math.min(1, o.g)));     /* the heel comes up as the foot trails */
        if (u) y += (g.front ? o.knee : lerp(.055, .06, g2) * H) * arc + g.L3 * s * (1 - cos(fold)) + o.up * bf;
      }
      if (lu && g.front) { const k = lu * H; x += sin(a.yaw) * k * (.5 + .1 * g.side); z += cos(a.yaw) * k * (.5 + .1 * g.side); y += k * (.62 + .08 * g.side); d += lu * .3; }
      x -= w[12]; y -= w[13]; z -= w[14];
      const sl = clamp(q.b * .3, -.07 * H, .07 * H) * (g.front ? 1 : .5) / s, c = m.pos[p], ax = g.A[0] - c[0], ay = g.A[1] - c[1] - sl * sl * 2.5 / m.hipY, az = g.A[2] - c[2] + sl;
      reach(g, (x * w[0] + y * w[1] + z * w[2]) * is - ax, (x * w[4] + y * w[5] + z * w[6]) * is - ay, (x * w[8] + y * w[9] + z * w[10]) * is - az, g.p3 + d - (g.front ? tc : th));
      const ca = cos(IK[1]), sa = sin(IK[1]), cg = cos(IK[0]), sg2 = sin(IK[0]);
      loc[0] = cg; loc[1] = sg2; loc[2] = 0; loc[3] = 0; loc[4] = -sg2 * ca; loc[5] = cg * ca; loc[6] = sa; loc[7] = 0; loc[8] = sg2 * sa; loc[9] = -cg * sa; loc[10] = ca; loc[11] = 0; loc[12] = ax; loc[13] = ay; loc[14] = az; loc[15] = 1;
      m4.mul(W[g.k], w, loc); join(m, W, g.k + 1, g.k, IK[2], 0, 0); join(m, W, g.k + 2, g.k + 1, IK[3], 0, 0);
    }
    return skin(m, P);
  };

  /* ---------------- birds ---------------- */
  function birdMove(a, dt) {
    if (!(dt > 0)) return; const m = a.m, H = m.hipY * m.s, air = a.state === 'fly', glide = air && a.st > a.wait, fly = a.fly || 0;
    const o = a.mo || (a.mo = { yaw: a.yaw, wy: 0, y: a.y, vy: 0, ph: a.ph, wp: a.seed * 6, am: 0, ws: 0, v: new Float32Array(12) }), v = o.v;
    a.t0 = (a.t0 || a.seed * 3) + dt; o.wy = near(o.wy, M.wrap(a.yaw - o.yaw) / dt, 8, dt); o.yaw = a.yaw; o.vy = near(o.vy, clamp((a.y - o.y) / dt, -20, 20), 9, dt); o.y = a.y;
    a.ph = o.ph = (o.ph + a.v * dt / (H * 1.5)) % 1024; o.am = near(o.am, fly > .3 ? glide ? .17 : 1 : 0, 6, dt); o.ws = near(o.ws, fly > .2 ? 1 : 0, 13, dt); o.wp += dt * TAU * (glide ? 1.3 : 4.3 + (a.seed % 1) * .5);
    spring(v, 0, -clamp(a.v * o.wy / GR * .8, -.85, .85) * fly, 7, .6, dt); const flare = glide && a.alt < 2.2 ? 1 : 0;
    spring(v, 1, air ? flare ? -.6 : -clamp(o.vy * .05, -.3, .4) : 0, 7, .55, dt); spring(v, 2, flare, 9, .8, dt); spring(v, 3, clamp(o.wy * .25, -.5, .5) + (a.look || 0) * .5, 10, .6, dt);
  }
  /* birds that are only scenery have no state of their own */
  const DRIFT = { wp: 0, am: 1, ws: 1, ph: 0, v: new Float32Array(12) };
  function birdPose(m, a, P) {
    let o = a.mo; if (!o) { o = DRIFT; o.wp = (a.t || 0) * 26; }
    const r = P.r, s = m.s, t = a.t0 || a.t || 0, fly = sat(a.fly || 0), L = m.B, swim = (a.state === 'dead' ? a.was : a.state) === 'swim' ? 1 : 0, ph = o.ph, sd = a.seed || 0, v = o.v, walk = sat((a.v || 0) * 2) * (1 - fly) * (1 - swim), step = sin(ph * TAU), am = o.am, w = o.wp + .35 * sin(o.wp), al = a.alert || 0;
    r.fill(0); P.s.fill(1); P.s[3] = P.s[5] = Math.max(.001, sm(.05, .9, o.ws));
    /* wings: quick down, slower up, the tips a beat behind */
    const up = sin(w), late = sin(w - .95), tw = cos(w); r[11] = am * (.92 * up + .1) + .06 * fly; r[14] = am * (.8 * late - .22); r[9] = r[15] = am * tw * -.28; r[10] = am * tw * .2; r[17] = -r[11]; r[20] = -r[14]; r[16] = -r[10];
    const gz = (a.graze || 0) * (1 - fly), peck = gz * (.62 + .38 * Math.max(0, sin(t * 5 + sd)) * (sin(t * 1.1 + sd * 3) > -.3 ? 1 : -.6));
    /* walking birds hold the head still, then push it forward */
    const q = ph * 2 - Math.floor(ph * 2), hb = walk * (1 - gz) * (q < .68 ? 1 - 2 * q / .68 : -1 + 2 * sm(.68, 1, q));
    r[3] = peck * 1.7 + hb * -.3 - al * .14 + fly * .5; r[6] = -peck * .5 + hb * .3 - fly * .4 - v[2] * .7; r[4] = v[6] * .9; r[7] = v[6] * .9 + .25 * sin(t * .8 + sd * 4) * (1 - fly) * (1 - gz);
    r[2] = step * walk * (L.swim ? .16 : .07); r[1] = step * walk * (L.swim ? .12 : .06); r[0] = -al * .1 * (1 - fly);
    const leg = (i, c) => { const f = sin(c * TAU), lift = Math.max(0, cos(c * TAU)); r[i] = f * .55 * walk - lift * .3 * walk + fly * lerp(1.3, -.5, v[4]) + swim * .9; r[i + 3] = lift * .95 * walk; }; leg(24, ph); leg(30, ph + .5);
    r[21] = fly * .1 - al * .15 + v[4] * .5 + am * up * .06; r[22] = -v[6] * .3;
    const y = a.y - swim * (L.y * s * .62 - .012 * s * sin(t * 1.6 + sd)) + abs(step) * .014 * walk * s - am * up * L.h * .3 * s;
    m4.trs(base, a.x, y, a.z, (a.tilt || 0) + v[2], a.yaw, (a.bank || 0) * (1 - fly) + v[0], s); return F.finish(m, P, base);
  }

  /* ---------------- fallen animals ----------------
     Every bone is a loose part with weight. Each tiny step the parts move freely, then joints pull
     them back together, stop at the angles a joint can reach, and rest on the ground. */
  const TINE = F.tine = { whitetail: [[.225, 1.75, .95], [.135, 1.9, .73], [.185, 1.92, .83]], ghost: [[.3, 1.98, .98], [.22, 2.05, .72], [.27, 2.1, .84]], elk: [[.22, 2.24, .02], [.36, 2.17, .57], [.17, 1.68, .98]], prong: [[.055, 1.77, .75]], curl: [[.15, 1.3, .66], [.17, 1.05, .75]], tusk: [], tuskBig: [] };
  function doll(m) {
    const n = m.n, P = m.pos, d = { n, use: [], im: new Float64Array(n), ii: new Float64Array(n * 3), com: new Float64Array(n * 3), air: new Float64Array(n).fill(.25), joints: [], spots: [], barrels: [], sticks: [] };
    /* a part: centre, weight, half sizes along x, y, z */
    const part = (i, c, w, x, y, z) => { d.use.push(i); d.im[i] = 1 / w; for (let k = 0; k < 3; k++) d.com[i * 3 + k] = c[k] - P[i][k]; const f = w / 4, I = [f * (y * y + z * z), f * (x * x + z * z), f * (x * x + y * y)], big = Math.max(...I) * .3; for (let k = 0; k < 3; k++) d.ii[i * 3 + k] = 1 / Math.max(I[k], big); };
    const joint = (c, lo, hi, rest, wild, hold) => d.joints.push({ p: m.parent[c], c, lo, hi, rest, wild, hold: hold || .3 });
    const spot = (b, p, r, grip) => d.spots.push({ b, grip: grip || .8, p: [p[0] - P[b][0] - d.com[b * 3], p[1] - P[b][1] - d.com[b * 3 + 1], p[2] - P[b][2] - d.com[b * 3 + 2]], r });
    const barrel = (b, c, x, y, z) => d.barrels.push({ b, c: [c[0] - P[b][0] - d.com[b * 3], c[1] - P[b][1] - d.com[b * 3 + 1], c[2] - P[b][2] - d.com[b * 3 + 2]], x, y, z });
    const mid = (a, b, q) => [0, 1, 2].map(k => lerp(a[k], b[k], q === undefined ? .5 : q)), flip = (s, a, b) => s > 0 ? [a, b] : [-b, -a];
    if (m.bird) {
      const B = m.B, l = B.l, W = B.w, h = B.h, q = l * (B.span || .62), x0 = W * .7, Y = B.y + h * .45, hr = W * .42; d.air[0] = .4;
      part(0, [0, B.y, 0], .6, W, h, l * .5); part(1, mid(P[1], P[2]), .05, W * .4, W * .4, W * .6); part(2, P[2], .08, hr, hr, hr * 1.4); const te = [0, P[7][1] + B.tail * .05, P[7][2] - B.tail]; part(7, mid(P[7], te), .025, .04, .01, B.tail * .5); d.air[7] = 3; joint(7, [-.6, -.5, -.4], [.6, .5, .4], [.05, 0, 0], .3); spot(7, te, .01);
      barrel(0, [0, B.y, -.02 * l], W * 1.02, h * .98, l * .5); spot(2, [0, P[2][1] + hr * .2, P[2][2] + hr * .1], hr); spot(2, [0, P[2][1], P[2][2] + hr * 1.9], hr * .2); spot(1, mid(P[1], P[2]), W * .4);
      joint(1, [-1.2, -1, -.8], [1.5, 1, .8], [.5, 0, 0], .7); joint(2, [-1, -.8, -.7], [.9, .8, .7], [.1, 0, 0], .6);
      for (const s of [1, -1]) {
        const a = s > 0 ? 3 : 5, k = s > 0 ? 8 : 10, tip = [(x0 + q * 1.8) * s, Y, l * .02], el = [(x0 + q) * s, Y, .06 * l]; part(a, mid(P[a], el), .06, q * .5, .02, l * .3); part(a + 1, mid(el, tip), .035, q * .4, .02, l * .22); d.air[a] = 5; d.air[a + 1] = 8;
        const y1 = flip(s, -.35, 1.5), z1 = flip(s, -1.25, 1.3), y2 = flip(s, -.1, 1.9), z2 = flip(s, -1.1, .5); joint(a, [-.7, y1[0], z1[0]], [.7, y1[1], z1[1]], [0, .75 * s, -.1 * s], .5); joint(a + 1, [-.3, y2[0], z2[0]], [.3, y2[1], z2[1]], [0, .8 * s, -.2 * s], .5);
        spot(a, el, .012); spot(a + 1, tip, .008); part(k, mid(P[k], P[k + 1]), .03, .015, h * .3, .015); part(k + 1, [P[k + 1][0], P[k + 1][1] * .5, .01], .02, .012, P[k + 1][1] * .5, .02);
        joint(k, [-1.6, -.4, -1], [1.7, .4, 1], [1, 0, .3 * s], .7); joint(k + 1, [-.4, -.15, -.15], [2, .15, .15], [.6, 0, 0], .6); spot(k, P[k + 1], .012, .15); spot(k + 1, [P[k + 1][0], .008, .02], .01, .15);
      }
      d.H = B.y; d.lone = true; return d;
    }
    const S = m.S, R = S.body, zm = P[1][2], z0 = R[0][0], z1 = R[R.length - 1][0], gator = !!S.gator, r = m.rig || (m.rig = rig(m));
    const cut = f => { const q = R.filter(f); return { y: q.reduce((a, e) => a + e[1], 0) / q.length, w: Math.max(...q.map(e => e[2])), h: Math.max(...q.map(e => e[3])) }; }, a = cut(e => e[0] < zm), b = cut(e => e[0] > zm - .12 * (z1 - z0));
    part(0, [0, a.y, (z0 + zm) / 2], .27, a.w, a.h, (zm - z0) * .5); part(1, [0, b.y, (zm + z1) / 2], .33, b.w, b.h, (z1 - zm) * .62);
    barrel(0, [0, a.y, (z0 + zm) / 2 + .04 * (z1 - z0)], a.w * .98, a.h * .97, (zm - z0) * .6); barrel(1, [0, b.y, (zm + z1) / 2 - .06 * (z1 - z0)], b.w * .98, b.h * .97, (z1 - zm) * .85);
    joint(1, [-.32, -.4, -.3], [.4, .4, .3], [.06, 0, 0], .12, .8);
    const N = S.neck, K = S.head, e = K.length - 3, nl = Math.hypot(P[3][1] - P[2][1], P[3][2] - P[2][2]) * .5, nr = (N[1][2] + N[1][3]) * .5; part(2, mid(P[2], P[3]), .085, nr * .7, nl, nl);
    part(3, [0, K[2][1], K[2][0]], .06, K[2][2], K[2][3], (K[K.length - 1][0] - K[0][0]) * .4); joint(2, gator ? [-.3, -.4, -.2] : [-.7, -.7, -.45], gator ? [.3, .4, .2] : [S.gz[0] > 1 ? 1.1 : .55, .7, .45], [gator ? 0 : .35, 0, 0], .5, .45); joint(3, gator ? [-.2, -.3, -.2] : [-.8, -.6, -.45], gator ? [.15, .3, .2] : [.5, .6, .45], [0, 0, 0], .45, .35);
    spot(2, [0, N[2][1], N[2][0]], (N[2][2] + N[2][3]) * .46); spot(3, [0, K[2][1], K[2][0]], (K[2][2] + K[2][3]) * .47); spot(3, [0, K[e][1], K[e][0]], (K[e][2] + K[e][3]) * .5);
    for (const q of TINE[m.L.horn] || []) for (const s of [1, -1]) spot(3, [q[0] * s, q[1] + (m.L.horn === 'curl' || m.L.horn === 'tusk' ? 0 : S.hd || 0), q[2]], .012);
    const T = S.tail, tp = [0, T.p[1] + T.d[1], T.p[2] + T.d[2]], tl = Math.hypot(T.d[1], T.d[2]) * .25 + .01, fin = !!T.fin; part(6, mid(P[6], P[7]), fin ? .06 : .008, T.r[0], tl, tl); part(7, mid(P[7], tp), fin ? .04 : .006, T.r[0], tl, tl); d.air[6] = d.air[7] = 1.5;
    joint(6, [-1, -.9, -.4], [1.3, .9, .4], [fin ? 0 : .15, 0, 0], .5, .02); joint(7, [-.9, -.9, -.4], [.9, .9, .4], [0, 0, 0], .5, .01); spot(6, P[7], T.r[0] * .8); spot(7, tp, T.r[0] * .5);
    for (let j = 0; j < 4; j++) {
      const g = r.legs[j], l = g.front ? S.fl : S.hl, k = g.k, J = l.j, s = g.side; part(k, mid(g.A, g.B), g.front ? .034 : .044, J[0][2] * .6, g.L1 * .5, J[0][2] * .7); part(k + 1, mid(g.B, g.C), .014, J[1][2], g.L2 * .5, J[1][2]); part(k + 2, mid(g.C, g.D), .009, J[2][2], g.L3 * .5, J[2][2] * 1.2);
      const out = gator ? flip(s, -.2, 1.35) : flip(s, -.62, .75), tw = .22, h = gator ? .45 : 1, side = gator ? 1.05 * s : 0;
      if (g.front) { joint(k, [-1.25 * h, -tw, out[0]], [1.05 * h, tw, out[1]], [0, 0, side], gator ? .3 : .55, .55); joint(k + 1, [-1.9, -.06, -.06], [.1, .06, .06], [-.45, 0, 0], .35, .5); joint(k + 2, [-.12, -.06, -.06], [2.1, .06, .06], [.6, 0, 0], .4, .4); }
      else { joint(k, [-1.15 * h, -tw, out[0]], [.95 * h, tw, out[1]], [gator ? 0 : .12, 0, side], gator ? .3 : .5, .6); joint(k + 1, [-.65, -.06, -.06], [1.15, .06, .06], [.1, 0, 0], .32, .55); joint(k + 2, [-1.1, -.06, -.06], [.6, .06, .06], [-.05, 0, 0], .3, .45); }
      spot(k, [g.A[0], g.A[1] - J[0][2] * .2, g.A[2]], J[0][2] * .74); spot(k, g.B, J[1][2] * .82); spot(k + 1, g.C, J[2][2]); spot(k + 2, [g.D[0], g.D[1] + J[4][2] * .9, g.D[2]], J[4][2] * .9);
      /* lower legs keep clear of the belly and of the leg beside them */
      d.sticks.push({ a: k + 1, b: k + 2, t: g.front ? 1 : 0, u: g.front ? 0 : 1, C: g.C.map((q, i) => q - P[k + 1][i] - d.com[(k + 1) * 3 + i]), D: g.D.map((q, i) => (i === 1 ? q + J[4][2] : q) - P[k + 2][i] - d.com[(k + 2) * 3 + i]), r: J[2][2] * .95, r2: J[4][2] * .9 });
    }
    d.H = m.hipY; d.flat = gator; return d;
  }

  /* the fallen animal being worked on */
  let X, Q, V, O, XP, QP, IM, II, ON, tx = 0, ty = 0, tz = 0, kx = 0, ky = 0, kz = 0;
  const turn = (q, i, x, y, z) => { const j = i * 4, a = q[j], b = q[j + 1], c = q[j + 2], w = q[j + 3], ux = 2 * (b * z - c * y), uy = 2 * (c * x - a * z), uz = 2 * (a * y - b * x); tx = x + w * ux + b * uz - c * uy; ty = y + w * uy + c * ux - a * uz; tz = z + w * uz + a * uy - b * ux; };
  const back = (q, i, x, y, z) => { const j = i * 4, a = -q[j], b = -q[j + 1], c = -q[j + 2], w = q[j + 3], ux = 2 * (b * z - c * y), uy = 2 * (c * x - a * z), uz = 2 * (a * y - b * x); tx = x + w * ux + b * uz - c * uy; ty = y + w * uy + c * ux - a * uz; tz = z + w * uz + a * uy - b * ux; };
  /* how readily part i turns when twisted along (x, y, z), left in kx, ky, kz */
  const yieldTo = (i, x, y, z) => { back(Q, i, x, y, z); const k = i * 3; turn(Q, i, tx * II[k], ty * II[k + 1], tz * II[k + 2]); kx = tx; ky = ty; kz = tz; };
  const spin = (i, x, y, z) => { const j = i * 4, a = Q[j], b = Q[j + 1], c = Q[j + 2], w = Q[j + 3]; let A = a + .5 * (x * w + y * c - z * b), B = b + .5 * (y * w + z * a - x * c), C = c + .5 * (z * w + x * b - y * a), E = w - .5 * (x * a + y * b + z * c); const l = 1 / sqrt(A * A + B * B + C * C + E * E); Q[j] = A * l; Q[j + 1] = B * l; Q[j + 2] = C * l; Q[j + 3] = E * l; };
  /* bring point (ax..) of part p and point (bx..) of part c closer by (dx, dy, dz); points are offsets from each part's centre */
  function pull(p, c, ax, ay, az, bx, by, bz, dx, dy, dz) {
    const l = sqrt(dx * dx + dy * dy + dz * dz); if (l < 1e-8) return; const x = dx / l, y = dy / l, z = dz / l;
    const ux = ay * z - az * y, uy = az * x - ax * z, uz = ax * y - ay * x; yieldTo(p, ux, uy, uz); const px = kx, py = ky, pz = kz, wp = IM[p] + ux * px + uy * py + uz * pz;
    const vx = by * z - bz * y, vy = bz * x - bx * z, vz = bx * y - by * x; yieldTo(c, vx, vy, vz); const wc = IM[c] + vx * kx + vy * ky + vz * kz, f = l / (wp + wc), P = p * 3, C = c * 3, fp = f * IM[p], fc = f * IM[c];
    X[P] += x * fp; X[P + 1] += y * fp; X[P + 2] += z * fp; X[C] -= x * fc; X[C + 1] -= y * fc; X[C + 2] -= z * fc; spin(c, -kx * f, -ky * f, -kz * f); spin(p, px * f, py * f, pz * f);
  }
  /* turn part c against part p by the vector (ex, ey, ez), given in p's space. give > 0 makes it a soft push */
  function wring(p, c, ex, ey, ez, give) {
    const l = sqrt(ex * ex + ey * ey + ez * ez); if (l < 1e-7) return; turn(Q, p, ex / l, ey / l, ez / l); const x = tx, y = ty, z = tz;
    yieldTo(p, x, y, z); const px = kx, py = ky, pz = kz, wp = x * px + y * py + z * pz; yieldTo(c, x, y, z); const f = l / (wp + x * kx + y * ky + z * kz + give); spin(c, -kx * f, -ky * f, -kz * f); spin(p, px * f, py * f, pz * f);
  }

  F.drop = (a, w) => {
    const m = a.m, d = m.doll || (m.doll = doll(m)), n = m.n, k = a.k, s = m.s * (m.bird ? 1 : k), h = 1 / 60, mo = a.mo;
    if (!mo) F.move(a, 1e-3, w);
    /* the pose at this instant and a moment later give every part its speed */
    F.pose(m, a, a.P); const A = a.P.w.slice(), px = a.x, pz = a.z, sp = a.v; a.x += sin(a.yaw) * sp * h; a.z += cos(a.yaw) * sp * h; F.move(a, h, w); F.pose(m, a, a.P); const B = a.P.w; a.x = px; a.z = pz;
    const l = a.limp = { d, s, n, X: new Float64Array(n * 3), Q: new Float64Array(n * 4), V: new Float64Array(n * 3), O: new Float64Array(n * 3), XP: new Float64Array(n * 3), QP: new Float64Array(n * 4), im: d.im, ii: d.ii.map(q => q / (s * s)), gh: new Float64Array(n * 3), gp: new Float64Array(n * 3), on: new Uint8Array(n), hold: new Float64Array(d.joints.length * 3), rest: new Float64Array(d.joints.length * 3), t: 0, still: 0, low: 0, done: false, tip: 21 / sqrt(d.H * s / .84 + .1) * (.9 + .3 * Math.random()), slip: a.v > 3 ? .45 : 1, side: a.side || 1, big: m.bird ? Math.max(.001, a.P.s[3]) : 1, ear: mo ? [a.mo.v[18] || 0, a.mo.v[20] || 0] : [0, 0] };
    const q0 = [0, 0, 0, 1], q1 = [0, 0, 0, 1], rnd = Math.random, quat = (W, i, q) => {
      const j = i * 16, e = 1 / Math.max(1e-9, sqrt(W[j] * W[j] + W[j + 1] * W[j + 1] + W[j + 2] * W[j + 2])), a0 = W[j] * e, a1 = W[j + 1] * e, a2 = W[j + 2] * e, b0 = W[j + 4] * e, b1 = W[j + 5] * e, b2 = W[j + 6] * e, c0 = W[j + 8] * e, c1 = W[j + 9] * e, c2 = W[j + 10] * e, t = a0 + b1 + c2; let S;
      if (t > 0) { S = 2 * sqrt(t + 1); q[3] = S / 4; q[0] = (b2 - c1) / S; q[1] = (c0 - a2) / S; q[2] = (a1 - b0) / S; } else if (a0 > b1 && a0 > c2) { S = 2 * sqrt(1 + a0 - b1 - c2); q[3] = (b2 - c1) / S; q[0] = S / 4; q[1] = (b0 + a1) / S; q[2] = (c0 + a2) / S; } else if (b1 > c2) { S = 2 * sqrt(1 + b1 - a0 - c2); q[3] = (c0 - a2) / S; q[0] = (b0 + a1) / S; q[1] = S / 4; q[2] = (c1 + b2) / S; } else { S = 2 * sqrt(1 + c2 - a0 - b1); q[3] = (a1 - b0) / S; q[0] = (c0 + a2) / S; q[1] = (c1 + b2) / S; q[2] = S / 4; }
    };
    const sx = sin(a.yaw) * sp, sz = cos(a.yaw) * sp, vy = m.bird && mo ? clamp(mo.vy, -6, 6) : 0;
    for (const i of d.use) {
      const j = i * 3, c = d.com, at = (W, o) => { const e = i * 16, x = c[j] * s, y = c[j + 1] * s, z = c[j + 2] * s; turn(o, 0, x, y, z); return [W[e + 12] + tx, W[e + 13] + ty, W[e + 14] + tz]; };
      quat(A, i, q0); quat(B, i, q1); const p0 = at(A, q0), p1 = at(B, q1), lim = 5; for (let r = 0; r < 3; r++) { l.X[j + r] = p0[r]; const g = r === 0 ? sx : r === 1 ? vy : sz; l.V[j + r] = g + clamp((p1[r] - p0[r]) / h - g, -lim, lim); } for (let r = 0; r < 4; r++) l.Q[i * 4 + r] = q0[r];
      const f = q1[0] * q0[0] + q1[1] * q0[1] + q1[2] * q0[2] + q1[3] * q0[3] < 0 ? -2 / h : 2 / h; l.O[j] = clamp(f * (q0[3] * q1[0] - q1[3] * q0[0] + q0[1] * q1[2] - q0[2] * q1[1]), -9, 9); l.O[j + 1] = clamp(f * (q0[3] * q1[1] - q1[3] * q0[1] + q0[2] * q1[0] - q0[0] * q1[2]), -9, 9); l.O[j + 2] = clamp(f * (q0[3] * q1[2] - q1[3] * q0[2] + q0[0] * q1[1] - q0[1] * q1[0]), -9, 9);
    }
    /* joints start as they are, lose their hold within moments, and drift to a slack bend that differs each time */
    Q = l.Q; d.joints.forEach((q, i) => { bent(q.p, q.c); l.hold[i * 3] = tx; l.hold[i * 3 + 1] = ty; l.hold[i * 3 + 2] = tz; for (let r = 0; r < 3; r++) l.rest[i * 3 + r] = q.rest[r] + (rnd() - .5) * 2 * q.wild * (r ? .35 : 1); });
    const quick = sp > 3 || m.bird; l.fold = [quick ? .1 : .16 + rnd() * .22, quick ? .12 : .2 + rnd() * .24];
    /* the shot pushes the part it hit */
    const u = a.push, H0 = d.H * s; if (u && d.im[u.b]) { const i = u.b, j = i * 3, f = u.k / sqrt(Math.max(.25, H0)); X = l.X; Q = l.Q; II = l.ii; l.V[j] += u.d[0] * f; l.V[j + 1] += u.d[1] * f * .5; l.V[j + 2] += u.d[2] * f; const rx = u.x - X[j], ry = u.y - X[j + 1], rz = u.z - X[j + 2], g = f * .4 / d.im[i]; yieldTo(i, ry * u.d[2] - rz * u.d[1], rz * u.d[0] - rx * u.d[2], rx * u.d[1] - ry * u.d[0]); l.O[j] += clamp(kx * g, -4, 4); l.O[j + 1] += clamp(ky * g, -4, 4); l.O[j + 2] += clamp(kz * g, -4, 4); }
    if (m.bird) for (const i of [0, 3, 5]) for (let r = 0; r < 3; r++) l.O[i * 3 + r] += (rnd() - .5) * (i ? 10 : 7);
    l.x0 = a.x; l.z0 = a.z; return l;
  };
  /* bend of the joint between p and c as a turning vector in p's space, left in tx, ty, tz */
  function bent(p, c) {
    const i = p * 4, j = c * 4, a = -Q[i], b = -Q[i + 1], e = -Q[i + 2], w = Q[i + 3], x = Q[j], y = Q[j + 1], z = Q[j + 2], v = Q[j + 3]; let W = w * v - a * x - b * y - e * z, A = w * x + a * v + b * z - e * y, B = w * y + b * v + e * x - a * z, C = w * z + e * v + a * y - b * x; if (W < 0) { W = -W; A = -A; B = -B; C = -C; }
    const s = sqrt(A * A + B * B + C * C), k = s > 1e-6 ? 2 * Math.atan2(s, W) / s : 2; tx = A * k; ty = B * k; tz = C * k;
  }

  let GH = 0, GX = 0, GZ = 0, CX = 0, CZ = 0, NX = 0, NY = 1, NZ = 0, HS = 0;
  /* rest one point of part i on the ground: (x, y, z) is its offset from the centre, r its thickness */
  function touch(i, x, y, z, r, grip) {
    const j = i * 3; turn(Q, i, x, y, z); const ox = tx, oy = ty, oz = tz, wx = X[j] + ox, wy = X[j + 1] + oy, wz = X[j + 2] + oz, deep = (GH + GX * (wx - CX) + GZ * (wz - CZ) - wy) * NY + r; if (deep <= 0) return;
    turn(QP, i, x, y, z); const mx = wx - XP[j] - tx, my = wy - XP[j + 1] - ty, mz = wz - XP[j + 2] - tz, into = -(mx * NX + my * NY + mz * NZ), go = Math.min(deep, Math.max(0, into) + .9 * HS);
    const rx = ox - NX * r, ry = oy - NY * r, rz = oz - NZ * r; let cx = ry * NZ - rz * NY, cy = rz * NX - rx * NZ, cz = rx * NY - ry * NX; yieldTo(i, cx, cy, cz); const f = go / (IM[i] + cx * kx + cy * ky + cz * kz), g = f * IM[i];
    X[j] += NX * g; X[j + 1] += NY * g; X[j + 2] += NZ * g; spin(i, kx * f, ky * f, kz * f); ON[i] = 1;
    const sx = mx + NX * into, sy = my + NY * into, sz = mz + NZ * into, L = sqrt(sx * sx + sy * sy + sz * sz); if (L < 1e-8) return; const ax = sx / L, ay = sy / L, az = sz / L;
    cx = ry * az - rz * ay; cy = rz * ax - rx * az; cz = rx * ay - ry * ax; yieldTo(i, cx, cy, cz); const q = Math.min(L / (IM[i] + cx * kx + cy * ky + cz * kz), grip * f), e = q * IM[i]; X[j] -= ax * e; X[j + 1] -= ay * e; X[j + 2] -= az * e; spin(i, -kx * q, -ky * q, -kz * q);
  }
  const pt = new Float64Array(24);
  const place = (o, i, p, s) => { turn(Q, i, p[0] * s, p[1] * s, p[2] * s); pt[o] = X[i * 3] + tx; pt[o + 1] = X[i * 3 + 1] + ty; pt[o + 2] = X[i * 3 + 2] + tz; };
  /* push a point of a leg out of the trunk */
  function clear(i, o, r, b, s) {
    const t = b.b * 3, x = pt[o] - X[t], y = pt[o + 1] - X[t + 1], z = pt[o + 2] - X[t + 2]; back(Q, b.b, x, y, z); const px = tx - b.c[0] * s, py = ty - b.c[1] * s, pz = tz - b.c[2] * s, A = b.x * s * .9 + r, B = b.y * s * .9 + r, C = b.z * s * .85 + r, e = (px * px) / (A * A) + (py * py) / (B * B) + (pz * pz) / (C * C); if (e >= 1 || e < 1e-6) return;
    const q = sqrt(e), gx = px / (A * A), gy = py / (B * B), gz = pz / (C * C), g = sqrt(gx * gx + gy * gy + gz * gz), far = Math.min((1 - q) * q / g, 1.6 * HS); turn(Q, b.b, gx / g * far, gy / g * far, gz / g * far);
    const j = i * 3; pull(b.b, i, x, y, z, pt[o] - X[j], pt[o + 1] - X[j + 1], pt[o + 2] - X[j + 2], -tx, -ty, -tz);
  }
  /* keep two lower legs from passing through each other */
  function apart(i, o, k, u, r) {
    const ax = pt[o], ay = pt[o + 1], az = pt[o + 2], d1x = pt[o + 3] - ax, d1y = pt[o + 4] - ay, d1z = pt[o + 5] - az, bx = pt[u], by = pt[u + 1], bz = pt[u + 2], d2x = pt[u + 3] - bx, d2y = pt[u + 4] - by, d2z = pt[u + 5] - bz, rx = ax - bx, ry = ay - by, rz = az - bz, A = d1x * d1x + d1y * d1y + d1z * d1z, E = d2x * d2x + d2y * d2y + d2z * d2z, f = d2x * rx + d2y * ry + d2z * rz, c = d1x * rx + d1y * ry + d1z * rz, b = d1x * d2x + d1y * d2y + d1z * d2z, dn = A * E - b * b;
    let p = dn > 1e-12 ? sat((b * f - c * E) / dn) : .5, q = (b * p + f) / E; if (q < 0) { q = 0; p = sat(-c / A); } else if (q > 1) { q = 1; p = sat((b - c) / A); }
    const x = ax + d1x * p, y = ay + d1y * p, z = az + d1z * p, X2 = bx + d2x * q, Y2 = by + d2y * q, Z2 = bz + d2z * q; let nx = x - X2, ny = y - Y2, nz = z - Z2; const l = sqrt(nx * nx + ny * ny + nz * nz); if (l >= r || l < 1e-6) return; const far = Math.min((r - l) * .5, 1.2 * HS) / l; nx *= far; ny *= far; nz *= far;
    const I = i * 3, K = k * 3; pull(i, k, x - X[I], y - X[I + 1], z - X[I + 2], X2 - X[K], Y2 - X[K + 1], Z2 - X[K + 2], nx, ny, nz);
  }

  F.limp = (a, dt, w) => {
    const l = a.limp || F.drop(a, w); if (l.done || !(dt > 0)) return; const d = l.d, m = a.m, s = l.s, use = d.use, J = d.joints, H = d.H * s;
    X = l.X; Q = l.Q; V = l.V; O = l.O; XP = l.XP; QP = l.QP; IM = l.im; II = l.ii; ON = l.on;
    for (const i of use) { const j = i * 3, x = X[j], z = X[j + 2], e = .25, g = w.ground(x, z); l.gh[j] = g; l.gp[j] = x; l.gp[j + 2] = z; l.gh[j + 1] = (w.ground(x + e, z) - g) / e; l.gh[j + 2] = (w.ground(x, z + e) - g) / e; }
    const wet = w.ice || w.depth(X[0], X[2]) <= 0 ? -1e9 : w.water, N = Math.max(3, Math.min(16, Math.ceil(dt * 480))), h = dt / N; HS = h; let fast = 0;
    for (let q = 0; q < N; q++) {
      l.t += h; const t = l.t, tf = sat(1 - t / l.fold[0]), th = sat(1 - t / l.fold[1]), gr = lerp(l.slip, 1, sat(t * 2.2 - .4));
      for (const i of use) {
        const j = i * 3, k = i * 4, c = d.air[i], v = Math.max(0, 1 - c * h * (m.bird ? .5 + .12 * sqrt(V[j] * V[j] + V[j + 1] * V[j + 1] + V[j + 2] * V[j + 2]) : 1)), o = Math.max(0, 1 - (.8 + c) * h); V[j] *= v; V[j + 1] = V[j + 1] * v - GR * h; V[j + 2] *= v; O[j] *= o; O[j + 1] *= o; O[j + 2] *= o;
        const u = wet - X[j + 1]; if (u > 0) { const b = sat(u / (.16 * H + .02)), f = Math.max(0, 1 - 3.2 * b * h); V[j + 1] += b * GR * 1.18 * h; V[j] *= f; V[j + 1] *= f; V[j + 2] *= f; O[j] *= f; O[j + 1] *= f; O[j + 2] *= f; }
        XP[j] = X[j]; XP[j + 1] = X[j + 1]; XP[j + 2] = X[j + 2]; QP[k] = Q[k]; QP[k + 1] = Q[k + 1]; QP[k + 2] = Q[k + 2]; QP[k + 3] = Q[k + 3]; X[j] += V[j] * h; X[j + 1] += V[j + 1] * h; X[j + 2] += V[j + 2] * h; spin(i, O[j] * h, O[j + 1] * h, O[j + 2] * h); ON[i] = 0;
      }
      /* the trunk sways off its feet, tips over, and comes to lie on one side rather than rolling on */
      if (!d.flat && (d.lone ? l.low > 0 && l.low < 1.2 : t < 2.4)) for (let i = 0; i < (d.lone ? 1 : 2); i++) {
        turn(Q, i, 0, 1, 0); const uy = ty; if (uy > .2 && t < .45 && !d.lone) { turn(Q, i, 1, 0, 0); const k = -l.side * 5 * sqrt(H / .84) * h * h, n = sqrt(tx * tx + tz * tz) || 1; X[i * 3] += tx / n * k; X[i * 3 + 2] += tz / n * k; }
        turn(Q, i, 0, 0, 1); const fx = tx, fy2 = ty, fz = tz, w = (O[i * 3] * fx + O[i * 3 + 1] * fy2 + O[i * 3 + 2] * fz) * l.side, top = 3.2 / sqrt(H / .84 + .1);
        const k = l.side * h * h * (l.tip * sat(t * 4) * clamp((uy - .06) * 2.2, -1, 1) - 16 * Math.max(0, w - top) - (uy < .45 ? 9 * w : 0));
        spin(i, fx * k, fy2 * k, fz * k);
      }
      const ih = 1 / (h * h);
      for (let i = 0; i < J.length; i++) {
        const g = J[i], p = g.p, c = g.c, P = p * 3, C = c * 3, R = m.pos[c], S = m.pos[p];
        turn(Q, p, (R[0] - S[0] - d.com[P]) * s, (R[1] - S[1] - d.com[P + 1]) * s, (R[2] - S[2] - d.com[P + 2]) * s); const ax = tx, ay = ty, az = tz; turn(Q, c, -d.com[C] * s, -d.com[C + 1] * s, -d.com[C + 2] * s); const bx = tx, by = ty, bz = tz;
        pull(p, c, ax, ay, az, bx, by, bz, X[C] + bx - X[P] - ax, X[C + 1] + by - X[P + 1] - ay, X[C + 2] + bz - X[P + 2] - az);
        bent(p, c); let x = tx, y = ty, z = tz; const ex = x - clamp(x, g.lo[0], g.hi[0]), ey = y - clamp(y, g.lo[1], g.hi[1]), ez = z - clamp(z, g.lo[2], g.hi[2]); if (ex || ey || ez) { wring(p, c, ex, ey, ez, 0); x -= ex; y -= ey; z -= ez; }
        const tone = (p === 1 && c > 7 || c > 7 && c < 14 ? tf : th), K = g.hold * GR * H * tone * tone, k = i * 3; if (K > .0004) wring(p, c, x - l.hold[k], y - l.hold[k + 1], z - l.hold[k + 2], ih / K);
        const slack = (c === 1 ? .3 : .011 * Math.min(1, t * 2)) * GR * H * (d.lone ? .02 : 1) * (g.hold < .05 ? .06 : 1) * (d.flat && c > 7 ? 5 : 1); wring(p, c, x - l.rest[k], y - l.rest[k + 1], z - l.rest[k + 2], ih / slack);
      }
      for (let i = 0; i < d.sticks.length; i++) { const k = d.sticks[i], o = i * 6; place(o, k.a, k.C, s); place(o + 3, k.b, k.D, s); clear(k.a, o, k.r * s, d.barrels[k.t], s); clear(k.b, o + 3, k.r2 * s, d.barrels[k.t], s); clear(k.b, o + 3, k.r2 * s, d.barrels[k.u], s); }
      if (d.sticks.length) { apart(d.sticks[0].b, 0, d.sticks[1].b, 6, (d.sticks[0].r + d.sticks[1].r) * s); apart(d.sticks[2].b, 12, d.sticks[3].b, 18, (d.sticks[2].r + d.sticks[3].r) * s); }
      const ground = i => { const j = i * 3; GH = l.gh[j]; GX = l.gh[j + 1]; GZ = l.gh[j + 2]; CX = l.gp[j]; CZ = l.gp[j + 2]; const e = 1 / sqrt(1 + GX * GX + GZ * GZ); NX = -GX * e; NY = e; NZ = -GZ * e; };
      for (const b of d.barrels) { ground(b.b); back(Q, b.b, -NX, -NY, -NZ); const A = b.x * s, B = b.y * s, C = b.z * s, e = 1 / sqrt(A * A * tx * tx + B * B * ty * ty + C * C * tz * tz); touch(b.b, b.c[0] * s + A * A * tx * e, b.c[1] * s + B * B * ty * e, b.c[2] * s + C * C * tz * e, 0, .7 * gr); }
      for (const b of d.spots) { ground(b.b); touch(b.b, b.p[0] * s, b.p[1] * s, b.p[2] * s, b.r * s, b.grip * gr); }
      fast = 0; if (X[1] - l.gh[0] < d.barrels[0].y * s * 1.3) l.low += h; const lw = l.low - (d.lone ? .5 : .8), calm = lw > 0 ? Math.max(0, 1 - Math.min(lw > 1.7 ? 24 : 7, lw * 5) * h) : 1;
      for (const i of use) {
        const j = i * 3, k = i * 4, a = -QP[k], b = -QP[k + 1], c = -QP[k + 2], e = QP[k + 3], x = Q[k], y = Q[k + 1], z = Q[k + 2], u = Q[k + 3], W = u * e - x * a - y * b - z * c, f = (W < 0 ? -2 : 2) / h; V[j] = (X[j] - XP[j]) / h; V[j + 1] = (X[j + 1] - XP[j + 1]) / h; V[j + 2] = (X[j + 2] - XP[j + 2]) / h; O[j] = f * (u * a + x * e + y * c - z * b); O[j + 1] = f * (u * b + y * e + z * a - x * c); O[j + 2] = f * (u * c + z * e + x * b - y * a);
        if (ON[i]) { const g = Math.max(0, 1 - 3.5 * h); O[j] *= g; O[j + 1] *= g; O[j + 2] *= g; } if (calm < 1) for (let r = 0; r < 3; r++) { V[j + r] *= calm; O[j + r] *= calm; }
        const v = V[j] * V[j] + V[j + 1] * V[j + 1] + V[j + 2] * V[j + 2], o = O[j] * O[j] + O[j + 1] * O[j + 1] + O[j + 2] * O[j + 2]; if (v > 900) { const g = 30 / sqrt(v); V[j] *= g; V[j + 1] *= g; V[j + 2] *= g; } if (o > 900) { const g = 30 / sqrt(o); O[j] *= g; O[j + 1] *= g; O[j + 2] *= g; } if (d.lone ? i < 1 : IM[i] < 40) fast = Math.max(fast, v + o * H * H * .04);
      }
      /* flesh soaks up the swinging of the joints */
      const kd = Math.min(1, (d.lone ? 5 : 7) * h); for (const g of J) { const P = g.p * 3, C = g.c * 3, f = IM[g.c] / (IM[g.p] + IM[g.c]) * kd, e = kd - f; for (let r = 0; r < 3; r++) { const u = O[C + r] - O[P + r]; O[C + r] -= u * f; O[P + r] += u * e; } }
    }
    /* trunks and rocks stop a sliding body */
    for (let i = 0; i < 2 && !d.lone; i++) { const p = { x: X[i * 3], z: X[i * 3 + 2] }, x = p.x, z = p.z; w.push(p, d.barrels[i].x * s * .9, X[i * 3 + 1]); if (p.x !== x || p.z !== z) for (const k of use) { X[k * 3] += (p.x - x) * .5; X[k * 3 + 2] += (p.z - z) * .5; } }
    if (l.big < 1) l.big = Math.min(1, l.big + dt * 7);
    if (!(Math.abs(X[0] - l.x0) + Math.abs(X[2] - l.z0) < 90)) { a.limp = null; F.drop(a, w).done = true; return; }
    a.x = d.lone ? X[0] : (X[0] + X[3]) / 2; a.z = d.lone ? X[2] : (X[2] + X[5]) / 2; l.still = fast < .0035 * (1 + H) && l.t > .8 ? l.still + dt : 0; if (l.still > .4 && l.low > .9 || l.low > 2.8 || (l.t > 9 && wet < -1e8)) l.done = true;
  };
  function limpPose(m, a, P) {
    const l = a.limp, d = l.d, W = bones(P), s = l.s, dy = a.sink || 0; Q = l.Q; X = l.X;
    for (const i of d.use) {
      const j = i * 4, q = l.Q, x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3], o = W[i], g = s * (m.bird && i > 2 && i < 7 ? l.big : 1), k = i * 3; turn(l.Q, i, d.com[k] * s, d.com[k + 1] * s, d.com[k + 2] * s);
      o[0] = (1 - 2 * (y * y + z * z)) * g; o[1] = 2 * (x * y + z * w) * g; o[2] = 2 * (x * z - y * w) * g; o[3] = 0; o[4] = 2 * (x * y - z * w) * g; o[5] = (1 - 2 * (x * x + z * z)) * g; o[6] = 2 * (y * z + x * w) * g; o[7] = 0; o[8] = 2 * (x * z + y * w) * g; o[9] = 2 * (y * z - x * w) * g; o[10] = (1 - 2 * (x * x + y * y)) * g; o[11] = 0; o[12] = l.X[k] - tx; o[13] = l.X[k + 1] - ty - dy; o[14] = l.X[k + 2] - tz; o[15] = 1;
    }
    if (!m.bird) { const e = sat(l.t * 2), k = Math.exp(-l.t * 5); join(m, W, 4, 3, l.ear[0] * k - .25 * e, 0, .3 * e); join(m, W, 5, 3, l.ear[1] * k - .35 * e, 0, -.15 * e); if (m.S.limp) m.S.limp(m, W, l, join); }
    return skin(m, P);
  }
})(typeof window !== 'undefined' ? window : globalThis);
