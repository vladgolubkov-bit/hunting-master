/* Hunting Master: one hunt. Moves the hunter, flies arrows and bullets, runs the animals
   and keeps score. In co-op the first hunter's copy runs the animals; the others follow it.
   No drawing or sound here: listeners on hunt.ev do that. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, F = HM.fauna, Q = HM.rules;
  const TAU = Math.PI * 2, G = 9.81;
  const ST = { graze: 0, walk: 1, alert: 2, flee: 3, charge: 4, dead: 5, fly: 6, swim: 7, idle: 8 }, SN = Object.keys(ST);
  const CALM = { graze: 1, walk: 1, idle: 1, swim: 1 };
  const list = k => Array.isArray(k) ? k : [k];
  /* how deep an animal will wade */
  const wades = (k, w) => k.water ? 3 : k.float ? 9 : w.lava ? 0 : k.wade || w.B.wade || (w.id === 'swamp' ? .62 : .3);
  const enc = n => Math.round(n).toString(36), dec = s => parseInt(s, 36) || 0;

  HM.ballistics = {
    /* launch angle above the line of sight so that the shot crosses it at the zero distance */
    lift: (v, zero) => Math.atan(.5 * G * zero / (v * v)),
    /* how far below the crosshair the shot lands at distance d, in radians */
    drop: (v, zero, d) => Math.atan(.5 * G * d / (v * v)) - Math.atan(.5 * G * zero / (v * v))
  };

  class Hunt {
    constructor(o) {
      this.tour = o.tour; this.ix = o.ix || 0; this.w = o.world; this.ev = HM.hub();
      this.r = M.rng(o.seed || 1); this.host = o.host !== false; this.camp = !!o.camp;
      this.t = 0; this.left = o.tour ? o.tour.time : 1e9; this.over = false;
      this.animals = []; this.byId = {}; this.nextId = 1; this.groups = []; this.want = [];
      this.shots = []; this.stuck = []; this.others = {}; this.marks = [];
      this.size = o.size || 1; this.frame = 0; this.grace = {};
      this.stat = { score: 0, kills: 0, shots: 0, hits: 0, vitals: 0, hearts: 0, brains: 0, far: 0, bag: [], party: 1, downs: 0 };
      this.meId = o.meId || 'me';
      if (o.loadout) this.me = this.hunter(o.loadout, o.spot || 0);
      if (this.host) this.populate();
    }

    /* ================= the hunter ================= */
    hunter(load, spot) {
      const s = this.w.spawn, off = [0, 2.4, -2.4, 4.8][spot % 4], x = s.x + off, z = s.z + Math.abs(off) * -.3;
      return {
        x, z, y: this.w.ground(x, z), at: this.w.ground(x, z), fall: 0, shut: 0, ax: 0, az: 0, yaw: s.yaw, pitch: 0, vx: 0, vz: 0, v: 0, crouch: false, c: 0, ph: 0, hp: 100, down: 0, safe: 0, hurtT: 0,
        slot: 0, guns: load.filter(Boolean).map(l => { const w = HM.W[l.id]; return { w, lv: l.lv, mag: w.mag || 1, ammo: w.ammo - (w.mag || (w.kind === 'crossbow' ? 1 : 0)), cool: .4, re: 0, act: 0 }; }),
        draw: 0, held: 0, ads: 0, fire0: false, hold: false, late: 0, stay: 0, sway: [0, 0], rise: 0, side: 0, up: 0, off: 0, calm: 9, jolt: 0, push: 0, noise: 2, snag: 0, rub: 0, twang: 0, swapT: .35
      };
    }
    get gun() { return this.me.guns[this.me.slot]; }
    /* inp: {mx, mz, dx, dy, fire, crouch, run, reload, swap, cancel}. One button does it all: while fire is held a bow
       draws and a gun comes up to the eye, letting go shoots, and cancel puts the shot off */
    control(dt, inp) {
      const p = this.me, w = this.w, g = this.gun, W = g.w, bow = W.kind === 'bow';
      p.safe = Math.max(0, p.safe - dt); p.hurtT = Math.max(0, p.hurtT - dt);
      /* a kick throws the muzzle up in an instant, then the hunter brings it back down */
      p.up = M.damp(p.up, 0, p.calm, dt); p.off = M.damp(p.off, 0, p.calm, dt); p.rise = M.damp(p.rise, p.up, 30, dt); p.side = M.damp(p.side, p.off, 30, dt);
      p.jolt = M.damp(p.jolt, 0, 3 + p.calm, dt); p.push = M.damp(p.push, p.jolt, 48, dt);
      if (p.down > 0) {
        p.down -= dt; p.draw = p.late = p.stay = 0; p.hold = false; p.ads = M.damp(p.ads, 0, 10, dt); p.c = M.damp(p.c, 1, 4, dt); p.v = 0;
        if (p.down <= 0) { const s = w.spawn; p.x = s.x; p.z = s.z; p.y = p.at = w.ground(p.x, p.z); p.fall = p.shut = 0; p.yaw = s.yaw; p.pitch = 0; p.hp = 100; p.safe = 4; this.ev.emit('up'); }
        return;
      }
      if (p.hp < 100 && this.t - (p.hitAt || -9) > 7) p.hp = Math.min(100, p.hp + dt * 5);
      p.yaw = M.wrap(p.yaw - inp.dx); p.pitch = M.clamp(p.pitch - inp.dy, -1.35, 1.35);
      p.crouch = !!inp.crouch; p.c = M.damp(p.c, p.crouch ? 1 : 0, 11, dt);
      /* walking */
      const len = Math.hypot(inp.mx, inp.mz), k = len > 1 ? 1 / len : 1, aiming = p.draw > .05 || p.ads > .3;
      const dep = w.depth(p.x, p.z), run = inp.run && inp.mz > .3 && !p.crouch && !aiming;
      /* bushes and cacti catch at the legs: a run is cut to less than half until the hunter is through and has found his stride again */
      const snag = w.brush(p.x, p.z, p.vx, p.vz); p.snag = M.damp(p.snag, snag ? 1 : 0, snag ? 16 : 3.5, dt);
      let sp = (run ? 5.9 : p.crouch ? 1.65 : 3.3) * (p.at - p.y > .3 ? .5 : 1) * (aiming ? .55 : 1) * (1 - .5 * Math.min(1, dep / .9)) * (1 - p.snag * (run ? .58 : p.crouch ? .15 : .3));
      const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), tx = (sy * inp.mz - cy * inp.mx) * k * sp, tz = (cy * inp.mz + sy * inp.mx) * k * sp;
      p.vx = M.damp(p.vx, tx, 10, dt); p.vz = M.damp(p.vz, tz, 10, dt);
      const gr = w.grad(p.x, p.z), up = gr[0] * p.vx + gr[1] * p.vz, spd = Math.hypot(p.vx, p.vz) || 1, steep = up / spd, paved = p.at > w.bare(p.x, p.z) + .04;
      const q = paved ? (steep > .2 ? .86 : 1) : steep > .35 ? M.clamp(1 - (steep - .35) * 1.15, .04, 1) : 1;      /* a hillside slows him down, steps hardly do */
      let nx = p.x + p.vx * dt * q, nz = p.z + p.vz * dt * q;
      if (w.depth(nx, nz) > (w.lava ? .3 : 1.15) && w.depth(nx, nz) > dep) { nx = p.x; nz = p.z; p.vx *= .2; p.vz *= .2; }
      const r = Math.hypot(nx, nz), was = p.edge; p.edge = r > w.R - 3;
      if (p.edge && !was) this.ev.emit('edge');
      if (r > w.R) { nx *= w.R / r; nz *= w.R / r; }
      /* whoever walks and walks and gets nowhere may have dropped into a hole between rocks. Then he climbs out */
      if (len < .5 || M.dist2(p.x, p.z, p.ax, p.az) > 6) { p.shut = 0; p.ax = p.x; p.az = p.z; } else p.shut += dt; if (p.shut > 3) { p.shut = 0; const q = w.boxed(p) && w.exit(p); if (q) { p.x = q.x; p.z = q.z; p.y = p.at = q.at; p.fall = p.vx = p.vz = 0; this.ev.emit('out'); return; } }
      const o = w.walk({ x: p.x, z: p.z, at: p.at }, nx - p.x, nz - p.z, .34, M.lerp(1.75, 1.1, p.c));
      p.v = Math.hypot(o.x - p.x, o.z - p.z) / Math.max(dt, 1e-4); p.x = o.x; p.z = o.z;
      if (!p.safe) this.harm(p, dt);
      const surf = o.at > w.bare(p.x, p.z) + .04 ? 'stone' : w.surface(p.x, p.z);
      /* the feet stand at p.at. The eyes follow softly over every step, and whoever walks off the edge of a wall falls */
      p.at = o.at; if (p.fall || p.y - p.at > .8) { p.fall += 15 * dt; p.y -= p.fall * dt; if (p.y <= p.at) { p.y = p.at; if (p.fall > 3.5) this.ev.emit('step', { surf, v: 6, c: false, x: p.x, z: p.z }); p.fall = 0; } } else p.y = M.damp(p.y, p.at, p.at - p.y > .4 ? 9 : 16, dt);
      const st0 = Math.floor(p.ph * 2); p.ph += p.v * dt / (p.crouch ? 1.35 : run ? 2.5 : 1.75);
      if (p.v > .4 && Math.floor(p.ph * 2) !== st0) this.ev.emit('step', { surf, v: p.v, c: p.crouch, x: p.x, z: p.z });
      if (snag && p.v > .5) { if ((p.rub -= p.v * dt) <= 0) { p.rub = 1.1; this.ev.emit('brush', { k: snag.k, hard: snag.hard, x: snag.x, z: snag.z, v: p.v, run }); } } else p.rub = 0;
      const loud = { water: 1.5, snow: 1.05, ice: .9, sand: .8, grass: 1, stone: .95, lava: 1 }[surf];
      p.noise = Math.max(1.5, (p.crouch ? p.v * 2.5 : p.v < 4 ? p.v * 3.9 : p.v * 5) * loud * (1 + p.snag * .35));
      /* weapon */
      p.swapT = Math.max(0, p.swapT - dt); p.twang = M.damp(p.twang, 0, 6, dt);
      if (inp.swap && p.guns.length > 1 && p.swapT <= 0) { p.slot = (p.slot + 1) % p.guns.length; p.draw = p.held = p.late = p.stay = 0; p.hold = false; p.swapT = .45; this.gun.re = this.gun.re > 0 ? Q.quick(this.gun.w, this.gun.lv) * this.gun.w.reload : 0; this.ev.emit('swap', this.gun); return; }
      g.cool = Math.max(0, g.cool - dt);
      if (g.act > 0) g.act = Math.max(0, g.act - dt / ((W.cycle || .5) * Q.quick(W, g.lv)));
      const press = inp.fire && !p.fire0; p.fire0 = inp.fire;
      if (p.swapT > 0) { p.ads = M.damp(p.ads, 0, 12, dt); return; }
      if (bow) {
        if (inp.cancel && p.draw > 0) { p.draw = 0; p.held = 0; p.block = true; this.ev.emit('relax'); }
        if (!inp.fire) p.block = false;
        if (inp.fire && !p.block && g.cool <= 0) {
          if (g.ammo <= 0) { if (press) this.ev.emit('empty'); } else {
            if (p.draw === 0) this.ev.emit('draw', g);
            const before = p.draw; p.draw = Math.min(1, p.draw + dt / (W.draw * Q.quick(W, g.lv)));
            if (p.draw >= 1) { p.held += dt; if (before < 1) this.ev.emit('full', g); }
          }
        } else if (p.draw > 0) { const d = p.draw, h = p.held; p.draw = 0; p.held = 0; if (d > .22 && !p.block) this.fire(g, d, h); else this.ev.emit('relax'); }
        p.ads = M.damp(p.ads, p.draw > .3 ? 1 : 0, 9, dt);
      } else {
        const magn = W.mag || 1, dry = g.mag <= 0 && g.ammo <= 0; p.stay = Math.max(0, p.stay - dt);
        if (inp.cancel && !inp.two && (p.hold || p.late > 0)) { p.hold = false; p.late = 0; p.block = true; this.ev.emit('relax'); }
        if (press && dry) this.ev.emit('empty');
        /* a mouse has a button for each: right looks down the sights, left shoots. With one thumb, holding aims and letting go shoots */
        if (inp.two) { p.hold = !!inp.aim; if (press && g.mag > 0 && g.re <= 0) p.late = .3; }
        else if (inp.fire) p.hold = !p.block && !dry; else { p.block = false; if (p.hold) { p.hold = false; if (g.re <= 0 && g.mag > 0) p.late = .3; } }
        if (g.re > 0) { g.re -= dt; if (g.re <= 0) { const n = Math.min(magn - g.mag, g.ammo); g.mag += n; g.ammo -= n; g.re = 0; this.ev.emit('loaded', g); } } else if ((inp.reload && g.mag < magn && g.ammo > 0) || (g.mag <= 0 && g.ammo > 0 && g.cool <= 0 && g.act <= 0)) { g.re = W.reload * Q.quick(W, g.lv); p.late = 0; this.ev.emit('reload', g); }
        /* let go while the bolt is still moving, and the shot leaves as soon as it is shut */
        if (p.late > 0) { p.late -= dt; if (g.mag > 0 && g.cool <= 0 && g.re <= 0) { p.late = 0; p.stay = inp.two || p.ads < .9 ? 0 : W.scope ? .7 : .35; g.mag--; g.cool = W.cycle ? W.cycle * Q.quick(W, g.lv) : .25; g.act = W.act && W.act !== 'hinge' ? 1 : 0; this.fire(g, 1, 0); } }
        /* after a shot the sights stay up for a moment, to see where it went */
        p.ads = M.damp(p.ads, p.stay > 0 || (inp.two ? p.hold && (g.re <= 0 || W.mag) : g.re <= 0 && (p.hold || p.late > 0)) ? 1 : 0, 11, dt);
      }
      /* the sway of a tired arm */
      const tired = bow ? M.smooth(3, 7, p.held) * 2.4 : 0, move = Math.min(1, p.v / 3);
      const amp = (bow ? .0032 : .0034 / Math.sqrt(W.zoom || 1)) * (1 + tired + move * 2.2) * (1 - .5 * p.c) * p.ads;
      p.sway[0] = (Math.sin(this.t * 1.13) + .5 * Math.sin(this.t * 2.7 + 1)) * amp; p.sway[1] = (Math.sin(this.t * 1.51 + 2) + .5 * Math.sin(this.t * 3.1)) * amp;
      /* pick arrows back up */
      for (let i = this.stuck.length - 1; i >= 0; i--) {
        const a = this.stuck[i]; if (!a.mine || a.gone) continue;
        if (M.dist2(a.x, a.z, p.x, p.z) < 2.4 && Math.abs(a.y - p.y) < 2.4) { const gg = p.guns.find(x => x.w.id === a.wid); if (gg && gg.ammo < gg.w.ammo) { gg.ammo++; this.stuck.splice(i, 1); this.ev.emit('pickup', gg); } }
      }
    }
    eye() { const p = this.me; return [p.x, p.y + M.lerp(1.68, 1.02, p.c) + Math.sin(p.ph * TAU * 2) * .028 * Math.min(1, p.v / 3) * (1 - p.ads * .7) - (p.down > 0 ? .7 : 0), p.z]; }
    aimDir(extraP) { const p = this.me, y = p.yaw + p.sway[0] + p.side, a = p.pitch + p.sway[1] + p.rise + (extraP || 0), c = Math.cos(a); return [Math.sin(y) * c, Math.sin(a), Math.cos(y) * c]; }

    fire(g, power, held) {
      const p = this.me, W = g.w, v = Q.vel(W, g.lv), bow = W.kind === 'bow';
      if (bow) { g.ammo--; g.cool = W.reload * Q.quick(W, g.lv); p.twang = 1; }
      this.stat.shots++;
      const e = this.eye(), lift = HM.ballistics.lift(v, W.zero), hip = bow ? 0 : (1 - p.ads) * 1.6, sp = (Q.spread(W, g.lv) + hip + Math.min(1, p.v / 3) * .7 + (bow ? (1 - power) * .8 + M.smooth(3, 7, held) * .5 : 0)) * M.DEG;
      const n = W.pellets || 1, y0 = p.yaw + p.sway[0] + p.side, a0 = p.pitch + p.sway[1] + p.rise + lift, sv = v * (bow ? .42 + .58 * power : 1);
      const shot = { id: this.stat.shots, t: this.t, hitAny: false, w: W, lv: g.lv, power, from: [p.x, p.z], pts: 0, killed: [] };
      for (let i = 0; i < n; i++) {
        const rr = Math.sqrt(Math.random()) * sp, ra = Math.random() * TAU, y = y0 + Math.cos(ra) * rr, a = a0 + Math.sin(ra) * rr, c = Math.cos(a);
        this.launch({ x: e[0], y: e[1], z: e[2], vx: Math.sin(y) * c * sv, vy: Math.sin(a) * sv, vz: Math.cos(y) * c * sv, W, lv: g.lv, power, shot, mine: true, pen: W.pen });
      }
      this.recoil(W);
      this.noise(p.x, p.z, W.noise);
      this.ev.emit('fire', { g, W, power, x: e[0], y: e[1], z: e[2], yaw: y0, pitch: a0, sv, mine: true });
      if (this.onSend) this.onSend('s', [W.i, g.lv, +e[0].toFixed(2), +e[1].toFixed(2), +e[2].toFixed(2), +y0.toFixed(4), +a0.toFixed(4), +power.toFixed(2)]);
    }
    /* How far a gun climbs, how long it takes to settle and how hard it shoves all follow from its recoil in foot-pounds:
       a .22 hardly stirs, a .308 jumps, and a .470 takes most of a second to bring back down. Until then the next shot goes
       where the gun points. Glass shows a climb many times over, so a scoped rifle is held to less of it */
    recoil(W) {
      const p = this.me, E = Q.recoil(W), deg = E ? .42 * Math.pow(E, .72) * Math.pow(W.zoom || 1, -.6 * p.ads) * (1.25 - .25 * p.ads) * (1 - .18 * p.c) : W.kind === 'bow' ? -.2 : .4;
      const c = p.calm = 15 / (1 + .115 * Math.pow(E, .88)), q = c / 30, top = (Math.pow(q, q / (1 - q)) - Math.pow(q, 1 / (1 - q))) / (1 - q), up = deg * M.DEG / top;
      p.up += up; p.off -= up * (.16 + (Math.random() - .5) * .42); p.pitch += up * .06; p.jolt = Math.max(p.jolt, E ? M.sat(Math.sqrt(E) / 8.1) : .1);
      p.vx -= Math.sin(p.yaw) * E * .009; p.vz -= Math.cos(p.yaw) * E * .009;
    }
    /* another hunter's shot, for show */
    remoteShot(d, from) {
      const W = HM.WEAPONS[d[0]]; if (!W) return;
      const v = Q.vel(W, d[1]) * (W.kind === 'bow' ? .42 + .58 * d[7] : 1), n = W.pellets ? 5 : 1;
      for (let i = 0; i < n; i++) { const s = W.pellets ? W.spread * M.DEG : 0, y = d[5] + (Math.random() - .5) * 2 * s, a = d[6] + (Math.random() - .5) * 2 * s, c = Math.cos(a); this.launch({ x: d[2], y: d[3], z: d[4], vx: Math.sin(y) * c * v, vy: Math.sin(a) * v, vz: Math.cos(y) * c * v, W, lv: d[1], power: d[7], mine: false, pen: W.pen, shot: { killed: [] } }); }
      if (this.host) this.noise(d[2], d[4], W.noise);
      this.ev.emit('fire', { W, power: d[7], x: d[2], y: d[3], z: d[4], yaw: d[5], pitch: d[6], sv: v, mine: false, from });
    }
    launch(s) { s.age = 0; s.dist = 0; s.trail = [[s.x, s.y, s.z]]; s.sx = s.x; s.sy = s.y; s.sz = s.z; s.arrow = s.W.kind === 'bow' || s.W.kind === 'crossbow'; s.hit = new Set(); this.shots.push(s); if (this.shots.length > 90) this.shots.shift(); }

    flyShots(dt) {
      for (let i = this.shots.length - 1; i >= 0; i--) {
        const s = this.shots[i]; s.age += dt;
        const p0 = [s.x, s.y, s.z], p1 = [s.x + s.vx * dt, s.y + s.vy * dt - .5 * G * dt * dt, s.z + s.vz * dt];
        s.vy -= G * dt;
        const done = this.advance(s, p0, p1);
        if (done || s.age > 6 || Math.abs(s.x) > 260 || Math.abs(s.z) > 260) { if (!done) this.finishShot(s); this.shots.splice(i, 1); }
      }
    }
    /* move a shot along one straight step; true when it stopped */
    advance(s, p0, p1) {
      const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], L = Math.hypot(...d) || 1e-6, dir = d.map(v => v / L);
      const wall = this.w.trace(p0, p1); let lim = wall ? wall.t : 1;
      if (s.mine) for (; ;) {
        let best = null, who = null;
        for (const a of this.animals) {
          if (a.state === 'dead' || s.hit.has(a.id)) continue;
          const m = a.m, k = m.s * a.k, R = Math.max(m.R * k + .35, m.far * k + .2), cy = a.y + m.top * k * .5;
          const t = M.sat(((a.x - p0[0]) * d[0] + (cy - p0[1]) * d[1] + (a.z - p0[2]) * d[2]) / (L * L));
          const ex = p0[0] + d[0] * t - a.x, ey = p0[1] + d[1] * t - cy, ez = p0[2] + d[2] * t - a.z;
          if (ex * ex + ey * ey + ez * ez > R * R) continue;
          this.pose(a);
          const small = a.kind.role === 'critter', h = F.hit(m, a.P, k, p0, p1, dir, s.pen, small ? 1.3 : 1.05, lim); if (h && h.zone === 'horn') h.part = m.hornName; else if (h && h.bone > 19 && m.outer) h.part = m.outer;
          if (h && (!best || h.t < best.t)) { best = h; who = a; }
        }
        if (!best) break;
        s.hit.add(who.id);
        this.strike(s, who, best, dir);
        const thick = who.m.lie * who.m.s * who.k * 2;
        if (s.arrow) { this.pin(s, who, best, dir); s.x = best.x; s.y = best.y; s.z = best.z; this.finishShot(s); return true; }
        s.pen -= thick; if (s.pen < .25) { s.x = best.x; s.y = best.y; s.z = best.z; this.finishShot(s); return true; }
      }
      if (wall) {
        s.x = wall.x; s.y = wall.y; s.z = wall.z; s.dist += L * wall.t; s.trail.push([s.x, s.y, s.z]);
        this.ev.emit('impact', { x: s.x, y: s.y, z: s.z, kind: wall.kind, W: s.W, arrow: s.arrow, dir, mine: s.mine });
        if (s.arrow && wall.kind !== 'water' && wall.kind !== 'rock') { this.stuck.push({ x: s.x, y: s.y, z: s.z, dir, wid: s.W.id, shaft: s.W.shaft, mine: s.mine && wall.kind !== 'rock', t: this.t }); if (this.stuck.length > 40) this.stuck.shift(); }
        if (this.host) this.startle(s.x, s.z, s.arrow ? 6 : 14, s.sx, s.sz);
        this.finishShot(s); return true;
      }
      s.x = p1[0]; s.y = p1[1]; s.z = p1[2]; s.dist += L; s.trail.push(p1); if (s.trail.length > 26) s.trail.shift();
      return false;
    }
    finishShot(s) { if (s.mine && !s.shot.done) { s.shot.live = (s.shot.live || 0) + 1; if (s.shot.live >= (s.W.pellets || 1)) { s.shot.done = true; if (!s.shot.hitAny) this.ev.emit('miss', s.shot); } } }
    /* leave the arrow standing in the animal */
    pin(s, a, h, dir) {
      const m4 = HM.m4, bone = h.zone === 'wing' ? 0 : h.bone;
      const mt = m4.basis(m4.id(), h.x - dir[0] * .5, h.y - dir[1] * .5, h.z - dir[2] * .5, dir[0], dir[1], dir[2], 0, 1);
      const iw = m4.inv(m4.id(), a.P.w.subarray(bone * 16, bone * 16 + 16));
      a.pins = a.pins || []; a.pins.push({ bone, m: m4.mul(m4.id(), iw, mt), shaft: s.W.shaft }); if (a.pins.length > 4) a.pins.shift();
    }
    strike(s, a, h, dir) {
      const W = s.W, k = a.kind, res = Q.shot(W, s.lv, h, s.power), p = this.me, dist = Math.hypot(h.x - s.shot.from[0], h.z - s.shot.from[1]), S = this.stat;
      const calm = !!CALM[a.state] && a.aw < .55, dealt = Math.min(res.dmg, a.hp), kill = res.dmg >= a.hp, clean = kill && !a.touched;
      const pts = Q.points(k, res, dealt / a.max, W, dist, kill, clean, calm);
      if (!s.shot.hitAny) { s.shot.hitAny = true; S.hits++; if (res.vital) S.vitals++; if (h.organ === 'heart') S.hearts++; if (h.organ === 'brain') S.brains++; }
      S.score += pts; S.far = Math.max(S.far, dist); a.touched = true; a.hp -= res.dmg; a.lastQ = Math.max(a.lastQ || 0, res.q); a.lastAcc = Math.max(a.lastAcc || 0, h.acc); a.lastD = dist; a.flinch = 1; a.earned = (a.earned || 0) + pts; a.side = (dir[0] * Math.cos(a.yaw) - dir[2] * Math.sin(a.yaw)) > 0 ? -1 : 1;
      a.lastHit = { line: h.line, near: h.near, organ: h.organ, name: res.name, acc: h.acc, zone: h.zone };
      a.push = !kill ? null : { b: h.bone, x: h.x, y: h.y, z: h.z, d: dir, k: ({ bow: .5, crossbow: .8, shotgun: 1.9 })[W.kind] || 1.4 };
      const bl = res.bleed && !kill ? Q.dmg(W, s.lv) * res.bleed / 4 : 0;
      if (this.host) this.wound(a, res.dmg, bl, this.meId, p.x, p.z); else if (this.onSend) this.onSend('h', [a.id, Math.round(res.dmg), +bl.toFixed(1), Math.round(p.x), Math.round(p.z)]);
      if (kill) this.kill(a, clean, calm, dist);
      this.ev.emit('strike', { a, k, res, h, pts, kill, clean, calm, dist, W, dir, shot: s.shot });
    }
    /* my kill, credited once */
    kill(a, clean, calm, dist) {
      if (a.mineDead) return; a.mineDead = true; this.fell(a, this.meId);
      this.stat.kills++; this.stat.bag.push({ id: a.kind.id, pts: a.earned || 0, dist, acc: a.lastAcc || 0, clean });
      if (this.onSend) this.onSend('k', [a.id, a.kind.i, a.lastHit ? a.lastHit.name : '', Math.round(dist), a.earned || 0]);
      this.ev.emit('kill', { a, clean, calm, dist, mine: true, name: a.lastHit && a.lastHit.name, pts: a.earned || 0 });
    }
    fell(a, by) { if (a.state === 'dead') return; a.was = a.state; a.state = 'dead'; a.st = 0; a.hp = 0; a.by = by; a.side = a.side || (Math.random() < .5 ? 1 : -1); this.ev.emit('fall', a); }

    /* ================= animals (run by the host) ================= */
    populate() {
      const T = this.tour; if (!T) return;
      T.groups.forEach((g, i) => { const n = Math.round(g[1] + g[3] * (this.size - 1)); this.want.push({ g, n, i, wait: 0 }); let left = n, k = 0; while (left > 0 && k++ < 40) { const c = Math.min(left, Math.max(1, Math.round(g[2] * (.7 + this.r() * .6)))); this.herd(g, i, c, 34); left -= c; } });
      const luck = 1 + .35 * (this.size - 1);
      this.rares = (T.rare || []).map(x => ({ x, at: this.r() < 1 - Math.pow(1 - x[1], luck) ? this.r() * T.time * .5 : -1, done: false }));
    }
    grow(n) { if (n <= this.size) { this.size = n; } else { this.size = n; this.want.forEach(w => { w.n = Math.round(w.g[1] + w.g[3] * (n - 1)); w.wait = Math.min(w.wait, 1); }); } this.want.forEach(w => { w.n = Math.round(w.g[1] + w.g[3] * (n - 1)); }); this.stat.party = Math.max(this.stat.party, n); }
    hunters() { const l = this.me && this.me.down <= 0 ? [this.me] : []; for (const k in this.others) { const o = this.others[k]; if (o.live && !(o.hp <= 0)) l.push(o); } return l; }
    herd(g, i, n, min, far) {
      const kinds = g[0], K = HM.K[kinds[0]], from = this.hunters().map(h => [h.x, h.z]); if (!from.length) from.push([this.w.spawn.x, this.w.spawn.z]);
      const s = g[4] ? this.w.spot(this.r, { cx: g[4][0], cz: g[4][1], R: g[4][2], wet: K.float ? .3 : 0 }) : this.w.spot(this.r, { from, min: min || 60, max: far, wet: K.float ? .3 : K.water ? .15 : 0, wade: this.tour && this.tour.id === 'swamp' ? .4 : K.wade ? .6 : .2 });
      const h = { id: this.groups.length, x: s[0], z: s[1], next: 10 + this.r() * 25, home: g[4] || null, gi: i }; this.groups.push(h);
      const out = [];
      for (let j = 0; j < n; j++) { const a = this.r() * TAU, d = j ? 2 + this.r() * 5 : 0; let x = s[0] + Math.cos(a) * d, z = s[1] + Math.sin(a) * d; if ((this.w.depth(x, z) > .5) !== !!K.float && !K.water) { x = s[0]; z = s[1]; } out.push(this.add(kinds[j % kinds.length === 0 && kinds.length > 2 && n < 3 ? 2 : j % kinds.length], x, z, h, i)); }
      return out;
    }
    add(kid, x, z, herd, gi, id) {
      const kind = HM.K[kid], m = F.model(kid), r = this.r, a = { id: id || this.nextId++, kind, m, x, z, y: 0, yaw: r() * TAU - Math.PI, v: 0, state: kind.float ? 'swim' : 'graze', st: r() * 6, wait: 3 + r() * 8, aw: 0, herd, gi, hp: kind.hp, max: kind.hp, k: .94 + r() * .12, seed: r() * 9, ph: r(), alt: 0, side: 1, tick: r() * .2, cd: 0, vt: 6 + r() * 24, graze: 0, alert: 0, look: 0 };
      a.max = a.hp = kind.hp * (kind.role === 'main' ? .94 + r() * .12 : 1); a.want = a.yaw; a.y = this.footing(a); a.P = F.newPose(m); a.pf = -1;
      this.animals.push(a); this.byId[a.id] = a; return a;
    }
    footing(a) { const g = this.w.ground(a.x, a.z); if (a.kind.float && !this.w.ice && g < this.w.water) return this.w.water; if (a.kind.water && !this.w.ice && g < this.w.water - .16) return this.w.water - .16 * a.m.s; return g; }
    noise(x, z, r) { if (!this.host) return; for (const a of this.animals) { if (a.state === 'dead') continue; const d = Math.sqrt(M.dist2(a.x, a.z, x, z)), R = r * a.kind.hear; if (d < R) { a.aw = Math.min(1.4, a.aw + 1.5 * (1 - d / R) * (R > 80 ? 1.2 : 1)); a.tx = x; a.tz = z; a.seen = this.t; } } }
    startle(x, z, r, fx, fz) { for (const a of this.animals) if (a.state !== 'dead' && M.dist2(a.x, a.z, x, z) < r * r) { a.aw = Math.max(a.aw, .85); a.tx = fx; a.tz = fz; a.seen = this.t; } }
    wound(a, dmg, bleed, by, fx, fz) {
      if (a.state === 'dead') return;
      if (by !== this.meId) { a.hp -= dmg; a.flinch = 1; }
      a.hurt = true; a.by = by; if (bleed) a.bleed = { d: bleed, t: 4.2, by };
      if (a.hp <= 0) { this.fell(a, by); return; }
      a.tx = fx; a.tz = fz; a.seen = this.t; a.aw = 1.4; a.foe = by;
      const d = Math.sqrt(M.dist2(a.x, a.z, fx, fz)), mad = a.bites ? .2 : a.kind.brave >= 1 ? .9 : a.kind.brave * 1.3;
      this.react(a, a.kind.hit && this.r() < mad && d < 60 ? 'charge' : 'flee'); this.alarm(a, .06);
    }
    alarm(a, wait) { for (const b of this.animals) if (b !== a && b.herd === a.herd && b.state !== 'dead' && b.state !== 'flee' && b.state !== 'fly' && b.state !== 'charge' && M.dist2(a.x, a.z, b.x, b.z) < 1100) { b.panic = this.t + wait + this.r() * .55; b.tx = a.tx; b.tz = a.tz; b.foe = a.foe; } }
    react(a, st) {
      if (a.kind.bird && st === 'flee') st = 'fly';
      if (a.kind.water && st === 'flee') st = this.r() < .6 ? 'charge' : 'flee';
      if (a.kind.stalk && st === 'flee') { a.tries = (a.tries || 0) + 1; a.rest = this.t + 15 + a.tries * 6 + this.r() * 12; }
      a.state = st; a.st = 0; a.wait = st === 'charge' ? 14 : 6 + this.r() * 4; a.burst = 0; a.cd = Math.max(a.cd, .3);
      if (st !== 'charge') { const dx = a.x - (a.tx === undefined ? a.x + 1 : a.tx), dz = a.z - (a.tz === undefined ? a.z : a.tz); a.want = Math.atan2(dx, dz) + (this.r() - .5) * 1; if (st === 'fly') { a.up = 2.6 + this.r() * 2; a.wait = 3.5 + this.r() * 2.5; } }
      this.ev.emit('react', a);
    }
    think(a, dt) {
      const k = a.kind, hs = this.hunters(); let stim = 0, top = 0;
      for (const h of hs) {
        const dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz); if (d > 95) continue;
        const ang = Math.abs(M.wrap(Math.atan2(dx, dz) - a.yaw)), front = ang < 1.1 ? 1 : ang < 2.1 ? .8 : .3, c = h.c === undefined ? 0 : h.c;
        const see = k.sight * M.lerp(1, .5, c) * (h.v > .5 ? 1 : .68) * (1 - .55 * (h.hide || 0)) * (1 - .6 * (this.haze || 0)) * front * (a.state === 'graze' ? .82 : 1);
        let s = 0;
        if (d < see && this.w.clear(a.x, a.y + a.m.top * a.m.s * .8, a.z, h.x, h.y + M.lerp(1.5, .9, c), h.z)) s += (1 - d / see) * 1.75;
        const N = (h.noise || 2) * k.hear * (this.hush || 1); if (d < N) s += (1 - d / N) * 1.9;
        if (d < 3.2) s += 4;
        s *= h.safe > 0 ? .2 : 1;
        if (s > top) { top = s; if (s > .1) { a.tx = h.x; a.tz = h.z; a.foe = h.id || this.meId; a.seen = this.t; a.dist = d; } }
        stim += s;
      }
      a.aw = M.clamp(a.aw + (stim - (stim > .05 ? .1 : .24)) * dt, 0, 1.4);
      /* mood */
      if (a.panic && this.t > a.panic) { a.panic = 0; a.aw = 1.2; if (a.state !== 'charge') this.react(a, k.brave >= .8 && a.herd && this.r() < k.brave && a.dist < 45 ? 'charge' : 'flee'); return; }
      if (k.stalk && a.state !== 'flee' && a.state !== 'charge' && this.stalk(a, hs, dt)) return;
      if (CALM[a.state]) {
        if (a.aw > .42) { a.back = a.state; a.state = 'alert'; a.st = 0; a.v *= .3; this.ev.emit('alert', a); return; }
        if (k.brave >= .6 && a.dist < k.near && this.t - a.seen < .6 && a.aw > .2) { this.react(a, 'charge'); return; }
        if (a.st > a.wait) this.nextCalm(a);
      } else if (a.state === 'alert') {
        if (a.aw >= 1) { const d = a.dist || 99; this.react(a, k.hit && (d < k.near || (k.brave >= .8 && d < k.near * 1.6)) && this.r() < k.brave + .15 ? 'charge' : 'flee'); this.alarm(a, .1); } else if (a.st > 2.6 && a.aw < .24) { a.state = k.float ? 'swim' : 'walk'; this.nextCalm(a); }
      } else if (a.state === 'flee') {
        const near = hs.reduce((m, h) => Math.min(m, Math.sqrt(M.dist2(h.x, h.z, a.x, a.z))), 999);
        if (near < 30 && a.st > .6) a.want = Math.atan2(a.x - a.tx, a.z - a.tz) + Math.sin(this.t * .8 + a.seed) * .5;
        if ((a.st > a.wait && near > 34) || (near > 92 && a.st > 2.5) || (!hs.length && a.st > 3)) { a.state = 'walk'; a.st = 0; a.wait = 3 + this.r() * 4; a.aw = .3; if (a.herd) { a.herd.x = a.x; a.herd.z = a.z; a.herd.next = 14 + this.r() * 14; } a.want = a.yaw; }
        if (k.zig) a.want += Math.sin(this.t * 6 + a.seed * 9) * .55;
      } else if (a.state === 'charge') this.attack(a, hs);
    }
    /* A predator picks a hunter and comes for him: round to his back while he looks elsewhere, stock-still while he looks its
       way. Close enough, or found out, it goes for him */
    stalk(a, hs, dt) {
      const k = a.kind; if (this.t < (a.rest || 0) || this.camp) return false;
      let h = null, bd = k.stalk * k.stalk; for (const q of hs) { const d = M.dist2(q.x, q.z, a.x, a.z) * (q.id === a.foe ? .7 : 1); if (d < bd && !(q.safe > 0) && !(this.grace[q.id || this.meId] > this.t && d > 200)) { bd = d; h = q; } }
      if (!h) return false;
      const dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz) || 1, sy = Math.sin(h.yaw), cy = Math.cos(h.yaw), seen = -(dx * sy + dz * cy) / d > .84 && d < 60 && this.w.clear(h.x, h.y + 1.5, h.z, a.x, a.y + a.m.top * a.m.s * .6, a.z);
      a.tx = h.x; a.tz = h.z; a.foe = h.id || this.meId; a.dist = d; a.seen = this.t; a.aw = Math.max(a.aw, .3);
      if (k.roar && !a.roared && d < 75) { a.roared = true; a.roar = 1; a.hold = this.t + 2.8; a.state = 'alert'; a.st = 0; a.v *= .3; this.ev.emit('roar', a); for (const b of this.animals) if (!b.kind.stalk && b.state !== 'dead' && M.dist2(a.x, a.z, b.x, b.z) < 7200) { b.panic = this.t + .3 + this.r(); b.tx = a.x; b.tz = a.z; b.dist = 99; } }
      if (this.t < (a.hold || 0)) return true;
      a.eyed = M.clamp((a.eyed || 0) + (seen ? dt : -dt * .4), 0, 8);
      if (d < k.near * .6 || (seen && d < k.near * 1.2 && a.eyed > .9) || a.aw > 1.3 && d < k.near * 1.5) { this.react(a, 'charge'); this.alarm(a, .15); return true; }
      if (seen && a.eyed < 5) { if (a.state !== 'alert') { a.state = 'alert'; a.st = 0; } a.v *= .8; return true; }
      const back = Math.max(3, d * .42), side = k.pack ? ((a.id % 2 ? 1 : -1) * (5 + a.id % 3 * 4)) * Math.min(1, d / 30) : 0;
      if (a.state !== 'walk') { a.state = 'walk'; } a.st = 0; a.wait = 3; a.go = Math.max(1.5, k.walk * (d > 45 ? 2.4 : 1.6)); a.want = Math.atan2(h.x - sy * back + cy * side - a.x, h.z - cy * back - sy * side - a.z); return true;
    }
    attack(a, hs) {
      const k = a.kind; let h = hs.find(q => (q.id || this.meId) === a.foe), bd = 1e9;
      if (!h) for (const q of hs) { const d = M.dist2(q.x, q.z, a.x, a.z); if (d < bd) { bd = d; h = q; } }
      if (!h) { a.state = 'walk'; a.st = 0; a.wait = 4; return; }
      const dx = h.x - a.x, dz = h.z - a.z, d = Math.hypot(dx, dz), reach = a.m.len * a.m.s * .5 + .9;
      a.tx = h.x; a.tz = h.z;
      if (d > 62 || a.st > a.wait + 8 || (h.safe > 0 && d < 20)) { this.react(a, 'flee'); return; }
      /* giants try to scare a hunter off first. Whoever is still there after that is in trouble */
      if (k.mock && !a.hurt && !a.bluff && d < reach + 7) { a.bluff = this.t; a.state = 'alert'; a.st = 0; a.aw = .7; a.v *= .25; a.cd = 2.2; this.ev.emit('bluff', a); return; }
      if (k.water && this.w.depth(a.x, a.z) < .05 && this.w.depth(h.x, h.z) < .05 && d > 5) { this.react(a, 'flee'); a.state = 'walk'; return; }
      if (a.cd > 0) { /* wheel round for another run */ a.want = Math.atan2(dx, dz) + (a.id % 2 ? 1 : -1) * M.lerp(.4, 2.2, M.sat((9 - d) / 9)); a.slow = .75; } else { a.want = Math.atan2(dx, dz); a.slow = 1; }
      if (d < reach && a.cd <= 0 && Math.abs(M.wrap(Math.atan2(dx, dz) - a.yaw)) < .9) {
        a.cd = 2.1 + this.r() * .9; a.lunge = 1; const id = h.id || this.meId;
        if (id === this.meId) this.hurt(k.hit, a); else if (this.onSend) this.onSend('a', [id, k.hit, a.id]);
        this.ev.emit('lunge', a);
        /* a couple of blows and it has made its point */
        a.bites = (a.bites || 0) + 1; if (a.bites >= (k.role === 'legend' ? 3 : 2)) { a.bites = 0; a.aw = .5; this.react(a, 'flee'); a.wait += 4; }
      }
    }
    hurt(dmg, a) {
      const p = this.me; if (!p || p.down > 0 || p.safe > 0 || this.over) return;
      p.hp -= dmg; p.hitAt = this.t; p.hurtT = 1; p.draw = 0; p.held = 0; p.up += .05; p.jolt = 1;
      const dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz) || 1; p.vx += dx / d * 7; p.vz += dz / d * 7;
      this.ev.emit('hurt', { dmg, a });
      if (a.kind.venom) { if (!(p.venom > 0)) this.ev.emit('venom', a); p.venom = a.kind.venom; }
      if (p.hp <= 0) this.faint(a);
    }
    faint(a) { const p = this.me; p.hp = 0; p.down = 5; p.venom = 0; const loss = Math.min(this.stat.score, Math.round(this.stat.score * .12)); this.stat.score -= loss; this.stat.downs++; this.ev.emit('down', { a, loss }); }
    /* what the land and a poisoned bite do to a hunter. Poison alone never knocks anyone out */
    harm(p, dt) {
      const w = this.w; if (p.venom > 0) { p.venom -= dt; p.hp = Math.max(1, p.hp - 2.6 * dt); p.hitAt = this.t; }
      let burn = w.lava && w.h(p.x, p.z) < w.water + .14 ? 46 : 0; for (const v of w.vents) if (v.on > .4 && M.dist2(p.x, p.z, v.x, v.z) < 2.6 * v.s * v.s) burn = Math.max(burn, 30);
      if (burn) { p.hp -= burn * dt; p.hitAt = this.t; p.hurtT = Math.max(p.hurtT, .5); if (!(p.burnt > this.t)) { p.burnt = this.t + .5; this.ev.emit('burn', burn > 40); } if (p.hp <= 0) this.faint(null); }
    }
    /* steam over hot water and blowing snow hide a hunter as well as a bush does */
    mist(x, z) { let k = (this.haze || 0) * .7; const q = this.w.B.warm; if (q) k = Math.max(k, .75 * M.smooth(q[2] + 9, q[2] + 1, Math.hypot(x - q[0], z - q[1]))); for (const v of this.w.vents) if (v.on) k = Math.max(k, v.on * .85 * M.smooth(8 * v.s, 4 * v.s, Math.hypot(x - v.x, z - v.z))); return k; }

    /* ================= the land takes part =================
       Everything here follows the clock of the hunt, so it happens at the same moment for the whole party */
    land() {
      const B = this.w.B, c = this.tour.time - this.left; this.hush = B.hush || 1;
      if (B.gust) { const q = (c + B.gust[2]) % B.gust[0], k = M.smooth(0, 4, q) * M.smooth(B.gust[1], B.gust[1] - 4, q); if (k > .02 && !(this.haze > .02)) this.ev.emit('gust'); this.haze = k; }
      for (const v of this.w.vents) { const q = (c + v.at) % v.every, on = q < 6.5 ? M.smooth(0, .5, q) * M.smooth(6.5, 4.5, q) : 0; if (on > 0 && !v.on) this.ev.emit('geyser', v); v.on = on; }
      if (B.quake) { const n = Math.floor(c / B.quake); if (this.quakes === undefined) this.quakes = n; if (n > this.quakes) { this.quakes = n; this.ev.emit('quake'); if (this.host) for (const a of this.animals) if (!a.kind.stalk && a.state !== 'dead' && a.state !== 'charge' && this.r() < .8) { const y = this.r() * TAU; a.tx = a.x + Math.sin(y) * 20; a.tz = a.z + Math.cos(y) * 20; a.panic = this.t + .2 + this.r() * 1.4; a.dist = 99; } } }
    }
    /* something that eats hunters is close, and not in front of them */
    sense() {
      const p = this.me; if (!p || p.down > 0) return; const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
      for (const a of this.animals) { if (!a.kind.stalk || !CALM[a.state] || this.t - (a.told || -99) < 17) continue; const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz); if (d < 42 && d > 6 && (dx * sy + dz * cy) / d < .45) { a.told = this.t; this.ev.emit('near', a); return; } }
    }
    nextCalm(a) {
      const k = a.kind, r = this.r, g = a.herd; a.st = 0;
      if (k.float) { a.state = 'swim'; a.wait = 3 + r() * 6; if (r() < .6) { a.want = Math.atan2(g.x - a.x, g.z - a.z) + (r() - .5) * 2.4; a.go = k.walk; } else a.go = 0; return; }
      if (a.state === 'walk' || a.state === 'alert') { a.state = r() < (k.prowl ? .5 : .22) ? 'idle' : 'graze'; a.wait = (a.state === 'idle' ? 2 : 5) + r() * 7; return; }
      a.state = 'walk'; a.wait = 2.5 + r() * 5; a.go = k.walk * (.85 + r() * .4) * (k.prowl ? 1.2 : 1);
      const d = Math.sqrt(M.dist2(g.x, g.z, a.x, a.z)); a.want = d > 7 ? Math.atan2(g.x - a.x, g.z - a.z) + (r() - .5) * .8 : a.yaw + (r() - .5) * 2.6;
      if (d > 14) a.wait = Math.min(12, d / a.go);
    }
    /* choose a heading that avoids trunks, cliffs, deep water and the edge */
    steer(a, want, v) {
      const w = this.w, k = a.kind, wade = wades(k, w), look = v > 3 ? [2.5, 6, 11] : [1.5, 4], cl = k.climb ? 1.25 : .85; let best = want, bc = 1e9;
      for (const o of [0, .35, -.35, .8, -.8, 1.4, -1.4, 2.2, -2.2, 3.1]) {
        const y = want + o, sx = Math.sin(y), sz = Math.cos(y); let c = Math.abs(o) * 1.1 + Math.abs(M.wrap(y - a.yaw)) * .25, h0 = w.ground(a.x, a.z), l0 = 0;
        for (const l of look) {
          const x = a.x + sx * l, z = a.z + sz * l, r = Math.hypot(x, z), dep = w.lava ? (w.h(x, z) < w.water + .45 ? 2 : 0) : w.depth(x, z), h = w.ground(x, z), s = (h - h0) / (l - l0); h0 = h; l0 = l;
          if (r > w.R - 6) c += (r - w.R + 6) * .8 + 2;
          if (dep > wade) c += w.lava ? 16 : 7; else if (k.float && dep < .12) c += 8;
          if (Math.abs(s) > cl) c += 5 * Math.min(2, Math.abs(s));
          if (a.herd && a.herd.home && M.dist2(x, z, a.herd.home[0], a.herd.home[1]) > a.herd.home[2] * a.herd.home[2]) c += 3;
          if (w.near(x, z, 1.4, q => { const e = q.r + .45 * a.m.s; return M.dist2(q.x, q.z, x, z) < e * e; })) c += 4 - l * .15;
        }
        if (c < bc) { bc = c; best = y; }
        if (o === 0 && c < .6) break;
      }
      return best;
    }
    runAnimal(a, dt) {
      const k = a.kind; a.st += dt; a.cd = Math.max(0, a.cd - dt);
      if (a.state === 'dead') { this.corpse(a, dt); return; }
      if (a.bleed) { a.bleed.t -= dt; a.hp -= a.bleed.d * dt; const by = a.bleed.by; if (a.hp <= 0) { a.bleed = null; if (by === this.meId) this.bledOut(a); else this.fell(a, by); return; } if (a.bleed.t <= 0) a.bleed = null; }
      a.tick -= dt;
      if (a.tick <= 0) { const n = a.state === 'flee' || a.state === 'charge' ? .1 : .22; a.tick += n; this.think(a, n); if (a.state === 'dead') return; if (a.state !== 'fly') a.head = this.steer(a, a.want, a.v); }
      let tv = 0, turn = 1.6;
      if (a.state === 'walk') tv = a.go || k.walk; else if (a.state === 'swim') tv = a.go || 0; else if (a.state === 'flee') { tv = k.run * (a.hurt ? .82 : 1) * M.smooth(-.15, .5, a.st) * (a.st > 6 ? .8 : 1); turn = 4.2; } else if (a.state === 'charge') { tv = k.run * (a.slow || 1) * (k.water && this.w.depth(a.x, a.z) < .1 ? .55 : 1); turn = 3.4; } else if (a.state === 'fly') { tv = k.run; turn = 2; }
      if (a.state === 'alert') { a.head = Math.atan2(a.tx - a.x, a.tz - a.z); const off = Math.abs(M.wrap(a.head - a.yaw)); turn = off > 1 ? 1.4 : 0; }
      /* turning builds up and dies down, so nothing swings round like a weathervane */
      const to = a.state === 'graze' || a.state === 'idle' ? 0 : M.wrap((a.state === 'fly' ? a.want : a.head === undefined ? a.yaw : a.head) - a.yaw); a.spin = M.damp(a.spin || 0, M.clamp(to * 5, -turn, turn), 11, dt); a.yaw = M.wrap(a.yaw + a.spin * dt);
      const off = Math.abs(M.wrap((a.head || a.yaw) - a.yaw)); if (a.state !== 'fly' && tv > 2) tv *= M.lerp(1, .45, M.sat(off / 1.6));
      a.v = M.damp(a.v, tv, a.state === 'flee' || a.state === 'charge' ? 3.4 : 4, dt);
      const o = { x: a.x + Math.sin(a.yaw) * a.v * dt, z: a.z + Math.cos(a.yaw) * a.v * dt };
      if (this.w.lava && a.state !== 'fly' && this.w.h(o.x, o.z) < this.w.water + .1 && this.w.h(o.x, o.z) < this.w.h(a.x, a.z)) { o.x = a.x; o.z = a.z; a.v *= .5; a.want = a.yaw + 2.4; a.tick = 0; }
      if (a.state === 'fly') this.flight(a, o, dt); else { this.w.push(o, .3 * a.m.s, a.y); const r = Math.hypot(o.x, o.z); if (r > this.w.R + 6) { o.x *= (this.w.R + 6) / r; o.z *= (this.w.R + 6) / r; } }
      a.x = o.x; a.z = o.z;
      if (a.state !== 'fly') { a.alt = 0; const y = this.footing(a); a.y = Math.abs(y - a.y) > 2 ? y : M.damp(a.y, y, 14, dt); }
      this.look(a, dt);
    }
    flight(a, o, dt) {
      const g = this.footing({ kind: a.kind, m: a.m, x: o.x, z: o.z }), land = a.st > a.wait;
      if (!land) a.alt = Math.min(15, a.alt + a.up * dt * (a.alt < 3 ? 1.5 : 1)); else a.alt -= dt * 3.4;
      const r = Math.hypot(o.x, o.z); if (r > this.w.R - 6) { a.want = Math.atan2(-o.x, -o.z); a.wait = Math.max(a.wait, a.st + 1.5); }
      a.y = M.damp(a.y, g + Math.max(0, a.alt), 5, dt);
      if (land && a.alt <= 0) {
        const wet = this.w.depth(o.x, o.z) > .15;
        if (a.kind.float !== undefined ? !wet && a.st < a.wait + 14 : wet && a.st < a.wait + 14) { a.alt = 1.2; a.wait = a.st + 1.2; a.up = 2; if (a.kind.float && a.herd) a.want = Math.atan2(a.herd.x - o.x, a.herd.z - o.z); return; }
        a.alt = 0; a.state = a.kind.float && wet ? 'swim' : 'walk'; a.st = 0; a.wait = 3; a.aw = .25; if (a.herd && !a.kind.float) { a.herd.x = o.x; a.herd.z = o.z; }
      }
    }
    /* shared by host and followers: head, ears, gait, marks */
    look(a, dt) {
      const s = a.state;
      a.graze = M.damp(a.graze, s === 'graze' && a.st > .4 && a.v < .4 ? 1 : 0, 2.6, dt); a.alert = M.damp(a.alert, s === 'alert' ? 1 : s === 'idle' ? .5 : 0, 5, dt);
      let lk = 0; if (s === 'alert' && a.tx !== undefined) lk = M.wrap(Math.atan2(a.tx - a.x, a.tz - a.z) - a.yaw); else if (s === 'idle') lk = Math.sin(this.t * .5 + a.seed * 5) * .9;
      a.look = M.damp(a.look, M.clamp(lk, -1.4, 1.4), 4, dt); a.tail = M.damp(a.tail || 0, s === 'flee' || (s === 'alert' && a.aw > .7) ? 1 : 0, 5, dt);
      a.flinch = Math.max(0, (a.flinch || 0) - dt * 3.2); a.lunge = Math.max(0, (a.lunge || 0) - dt * 1.9); if (a.roar) a.roar = Math.max(0, a.roar - dt * .36);
      a.fly = M.damp(a.fly || 0, s === 'fly' ? 1 : 0, 9, dt);
      const gr = !a.m.bird && s !== 'fly' ? this.w.grad(a.x, a.z) : [0, 0], tl = -Math.atan((gr[0] * Math.sin(a.yaw) + gr[1] * Math.cos(a.yaw)) * .85), sl = Math.atan(gr[0] * Math.cos(a.yaw) - gr[1] * Math.sin(a.yaw)); a.tilt = M.damp(a.tilt || 0, M.clamp(tl, -.6, .6), 7, dt); a.bank = M.damp(a.bank || 0, M.clamp(sl * .5, -.3, .3), 6, dt);
      F.move(a, dt, this.w);
      if ((a.hurt || a.bleed) && s !== 'dead') { a.mk = (a.mk || 0) + a.v * dt; if (a.mk > 1.7) { a.mk = 0; this.marks.push({ x: a.x, y: a.y, z: a.z, t: this.t, yaw: a.yaw }); if (this.marks.length > 160) this.marks.shift(); } }
      a.vt -= dt; if (a.vt < 0) { a.vt = 16 + Math.random() * 40; if (CALM[s]) this.ev.emit('voice', a); }
    }
    /* limp and falling; see motion.js */
    corpse(a, dt) {
      F.limp(a, dt, this.w); a.v = a.graze = a.alert = a.look = a.flinch = 0; a.y = this.footing(a);
      a.fade = a.st > 17 ? M.sat((a.st - 17) / 2) : 0; a.sink = a.fade * .9 * a.m.s * (a.m.bird ? .4 : 1);
    }
    bledOut(a) { a.hp = 0; const pts = Math.max(1, Math.round(a.kind.pts * .5 * (a.lastQ || .8))); this.stat.score += pts; a.earned = (a.earned || 0) + pts; this.kill(a, false, false, a.lastD || 0); this.ev.emit('bled', { a, pts }); }
    pose(a) { if (a.pf !== this.frame) { a.pf = this.frame; F.pose(a.m, a, a.P); } return a.P; }

    keepStock(dt) {
      const D = this.w.B.draw;
      for (const h of this.groups) { h.next -= dt; if (h.next < 0) { h.next = 18 + this.r() * 26; const q = D && !h.home && this.r() < .45 ? D[Math.floor(this.r() * D.length)] : null, s = q ? this.w.spot(this.r, { cx: q[0], cz: q[1], R: q[2], wade: .3 }) : this.w.spot(this.r, h.home ? { cx: h.home[0], cz: h.home[1], R: h.home[2] } : { cx: h.x, cz: h.z, R: 38, wade: .3 }); h.x = s[0]; h.z = s[1]; } }
      for (const w of this.want) {
        const n = this.animals.reduce((c, a) => c + (a.gi === w.i && a.state !== 'dead' ? 1 : 0), 0);
        if (n < w.n) { w.wait += dt; const need = Math.min(w.n - n, w.g[2]); if (w.wait > 7 && (need >= Math.min(2, w.g[2]) || w.wait > 16)) { w.wait = 0; this.herd(w.g, w.i, Math.max(1, need), 62, 130); } } else w.wait = 0;
      }
      if (this.rares) for (const q of this.rares) if (!q.done && q.at >= 0 && this.t >= q.at) { q.done = true; const as = this.herd([list(q.x[0]), q.x[2], q.x[2], 0], 50 + this.rares.indexOf(q), q.x[2], 58, 105); this.ev.emit('rare', as[0]); if (this.onSend) this.onSend('n', [as[0].kind.i, Math.round(as[0].x), Math.round(as[0].z)]); }
      /* whoever was knocked out is left in peace for a while */
      if (this.me && this.me.down > 0) this.grace[this.meId] = this.t + 40; for (const k in this.others) if (this.others[k].hp <= 0) this.grace[k] = this.t + 40;
      /* herds know who hunts them. Where they bolt for no reason, something is in the grass */
      if ((this.fear = (this.fear || 0) - dt) < 0) { this.fear = .7; for (const a of this.animals) if (a.kind.stalk && a.state !== 'dead' && !this.camp) for (const b of this.animals) if (!b.kind.stalk && !b.kind.mock && CALM[b.state] && M.dist2(a.x, a.z, b.x, b.z) < 420) { b.aw = Math.min(1.3, b.aw + .55); b.tx = a.x; b.tz = a.z; b.dist = 99; b.seen = this.t; } }
    }

    /* ================= followers: animals come from the host ================= */
    pack() {
      const out = [];
      for (const a of this.animals) {
        if (a.state === 'dead' && a.st > 5) continue;
        out.push([a.id, a.kind.i, a.x * 10, a.z * 10, (M.wrap(a.yaw) + Math.PI) * 40, ST[a.state], M.sat(a.hp / a.max) * 99, a.v * 4, a.alt * 10, (a.hurt ? 1 : 0) + (a.lunge > .6 ? 2 : 0), a.aw * 20].map(enc).join(' ') + (a.state === 'dead' ? ' ' + (a.by || '') : ''));
      }
      return out;
    }
    unpack(list) {
      const seen = new Set();
      for (const s of list) {
        const f = String(s).split(' '), id = dec(f[0]), K = HM.KINDS[dec(f[1])]; if (!K || !id) continue; seen.add(id);
        const x = dec(f[2]) / 10, z = dec(f[3]) / 10, st = SN[dec(f[5])] || 'graze'; let a = this.byId[id];
        if (!a) { if (st === 'dead') continue; a = this.add(K.id, x, z, null, 0, id); this.nextId = Math.max(this.nextId, id + 1); a.yaw = dec(f[4]) / 40 - Math.PI; }
        a.nx = x; a.nz = z; a.nyaw = dec(f[4]) / 40 - Math.PI; a.nv = dec(f[7]) / 4; a.nalt = dec(f[8]) / 10; a.nt = this.t; a.aw = dec(f[10]) / 20; const fl = dec(f[9]); if (fl & 1) a.hurt = true; if (fl & 2 && !(a.lunge > 0)) a.lunge = 1;
        if (a.state === 'dead') continue;
        if (st === 'dead') { const by = f.slice(11).join(' '); if (by === this.meId && !a.mineDead) this.bledOut(a); else this.fell(a, by); continue; }
        a.hp = Math.min(a.touched ? a.hp : 1e9, dec(f[6]) / 99 * a.max); if (a.touched && a.hp <= 0) a.hp = 1;
        if (st !== a.state) { a.state = st; a.st = 0; if (st === 'flee' || st === 'fly' || st === 'charge') this.ev.emit('react', a); else if (st === 'alert') this.ev.emit('alert', a); if (st === 'alert' && this.me) { a.tx = this.me.x; a.tz = this.me.z; } }
      }
      for (const a of this.animals) if (!seen.has(a.id) && a.state !== 'dead') { a.gone = (a.gone || 0) + 1; if (a.gone > 6) a.drop = true; } else a.gone = 0;
    }
    follow(a, dt) {
      a.st += dt; if (a.state === 'dead') { this.corpse(a, dt); return; }
      if (a.nx === undefined) return;
      const age = Math.min(.35, this.t - a.nt), px = a.nx + Math.sin(a.nyaw) * a.nv * age, pz = a.nz + Math.cos(a.nyaw) * a.nv * age, far = M.dist2(px, pz, a.x, a.z) > 144;
      a.x = far ? px : M.damp(a.x, px, 9, dt); a.z = far ? pz : M.damp(a.z, pz, 9, dt); a.yaw = M.wrap(M.dampAng(a.yaw, a.nyaw, 9, dt)); a.v = M.damp(a.v, a.nv, 8, dt); a.alt = M.damp(a.alt, a.nalt, 6, dt);
      const g = this.footing(a) + (a.state === 'fly' ? a.alt : 0); a.y = Math.abs(g - a.y) > 3 ? g : M.damp(a.y, g, 12, dt); if (a.state === 'fly') a.wait = 3;
      this.look(a, dt);
    }
    /* the host left: carry on from what this copy last saw */
    takeOver() {
      if (this.host) return; this.host = true; const T = this.tour; this.want = T.groups.map((g, i) => ({ g, n: Math.round(g[1] + g[3] * (this.size - 1)), i, wait: 0 })); this.rares = null;
      const herds = {};
      for (const a of this.animals) { const i = T.groups.findIndex(g => g[0].includes(a.kind.id)); a.gi = i < 0 ? 50 : i; const key = a.gi + '_' + Math.round(a.x / 30) + '_' + Math.round(a.z / 30); a.herd = herds[key] || (herds[key] = { id: this.groups.length, x: a.x, z: a.z, next: 10, home: null }); if (!this.groups.includes(a.herd)) this.groups.push(a.herd); a.want = a.head = a.yaw; a.wait = 5; if (!a.go) a.go = a.kind.walk; }
      this.ev.emit('host');
    }

    /* ================= every frame ================= */
    step(dt, inp) {
      this.frame++; this.t += dt;
      if (!this.camp && !this.over) { this.left -= dt; if (this.left <= 0) { this.left = 0; this.over = true; this.ev.emit('over'); } }
      if (this.me && inp && !this.over) { this.control(dt, inp); this.me.hide = Math.max(this.w.cover(this.me.x, this.me.z) * M.lerp(.35, 1, this.me.c), this.mist(this.me.x, this.me.z)); }
      if (!this.camp && !this.over) { this.land(); if ((this.feel = (this.feel || 0) - dt) < 0) { this.feel = .4; this.sense(); } }
      this.flyShots(dt);
      for (const a of this.animals) { if (this.host) this.runAnimal(a, dt); else this.follow(a, dt); }
      if (this.host) this.keepStock(dt);
      for (let i = this.animals.length - 1; i >= 0; i--) { const a = this.animals[i]; if ((a.state === 'dead' && a.st > 19) || a.drop) { this.animals.splice(i, 1); delete this.byId[a.id]; } }
      while (this.marks.length && this.t - this.marks[0].t > 45) this.marks.shift();
    }
  }
  HM.Hunt = Hunt;
})(typeof window !== 'undefined' ? window : globalThis);
