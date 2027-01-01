/* Hunting Master: plays everything you hear with Web Audio. No sound files: animals, guns and echoes are worked out in
   sounds.js, and the small sounds of menus, steps and bows are made here from tones and noise. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, Q = HM.rules, Y = HM.sounds;
  const S = HM.audio = { on: false, vol: .8, music: .5 };
  let ac = null, out, hot, sfx, wet, amb, mus, con, white, pink, ambNodes = [], timers = [], place = '';
  const r = (a, b) => a + Math.random() * (b - a), LOUD = 1.5;      /* the music at full, beside everything else */

  /* browsers start audio only from a tap or key press */
  S.wake = () => {
    if (ac) { if (ac.state !== 'running') ac.resume(); return; }
    const C = root.AudioContext || root.webkitAudioContext; if (!C) return;
    try { ac = new C(); } catch (e) { return; }
    /* a gentle squeeze for the whole mix, then a hard stop so that a big gun never crackles */
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .24; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 1; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .08;
    out = ac.createGain(); out.gain.value = S.vol; out.connect(comp); comp.connect(lim); lim.connect(ac.destination);
    /* your own gun goes around the squeeze, straight to the stop: squeezed, it would lose its weight after the first instant */
    hot = ac.createGain(); hot.gain.value = S.vol; hot.connect(lim);
    sfx = ac.createGain(); sfx.connect(out); amb = ac.createGain(); amb.gain.value = .5; amb.connect(out); mus = ac.createGain(); mus.gain.value = S.music * LOUD; mus.connect(out); hall = null;
    white = buf(2, () => Math.random() * 2 - 1); let b0 = 0, b1 = 0, b2 = 0; pink = buf(4, () => { const w = Math.random() * 2 - 1; b0 = .997 * b0 + w * .029; b1 = .985 * b1 + w * .032; b2 = .95 * b2 + w * .048; return (b0 + b1 + b2 + w * .05) * 1.6; });
    wet = ac.createGain(); land('camp'); S.on = true; if (place) { const p = place; place = ''; S.scene(p); }
  };
  function buf(sec, fn) { const b = ac.createBuffer(1, ac.sampleRate * sec | 0, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = fn(i); return b; }
  const wrap = (x, rate) => { const l = Array.isArray(x) ? x : [x], b = ac.createBuffer(l.length, l[0].length, rate); l.forEach((d, i) => b.getChannelData(i).set(d)); return b; };
  /* the echo of the place you are in. The old one fades while the new one takes over */
  const lands = {};
  function land(id) { const old = con; con = ac.createConvolver(); con.normalize = false; con.buffer = lands[id] || (lands[id] = wrap(Y.land(id, ac.sampleRate), ac.sampleRate)); wet.connect(con); con.connect(out); if (old) { wet.disconnect(old); setTimeout(() => old.disconnect(), 5000); } }
  S.setVol = v => { S.vol = v; if (out) for (const g of [out, hot]) g.gain.setTargetAtTime(v, ac.currentTime, .05); };
  S.setMusic = v => { S.music = v; if (mus) mus.gain.setTargetAtTime(v * LOUD, ac.currentTime, .1); };

  /* a place to send sound: volume, stereo position, echo */
  function bus(v, pan, echo, dest) {
    const g = ac.createGain(); g.gain.value = v; let e = g;
    if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = M.clamp(pan, -1, 1); g.connect(p); e = p; }
    e.connect(dest || sfx); if (echo) { const w = ac.createGain(); w.gain.value = echo; e.connect(w); w.connect(wet); } return g;
  }
  const env = (p, t, a, pk, d, end) => { p.setValueAtTime(.0001, t); p.linearRampToValueAtTime(pk, t + a); p.exponentialRampToValueAtTime(Math.max(.0001, end || .0001), t + a + d); };
  function noise(b, t, o) { const s = ac.createBufferSource(); s.buffer = o.pink ? pink : white; s.loop = true; const f = ac.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.ft || o.d)); f.Q.value = o.q || 1; const g = ac.createGain(); env(g.gain, t, o.a || .002, o.v, o.d); s.connect(f); f.connect(g); g.connect(b); s.start(t, Math.random() * 1.5); s.stop(t + (o.a || .002) + o.d + .05); return g; }
  function tone(b, t, o) { const s = ac.createOscillator(); s.type = o.w || 'sine'; s.frequency.setValueAtTime(o.f, t); if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + (o.ft || o.d)); if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(s.frequency); l.start(t); l.stop(t + o.d + .3); } const g = ac.createGain(); env(g.gain, t, o.a || .003, o.v, o.d); let e = s; if (o.lp) { const f = ac.createBiquadFilter(); f.type = o.bp ? 'bandpass' : 'lowpass'; f.frequency.setValueAtTime(o.lp, t); if (o.lp2) f.frequency.exponentialRampToValueAtTime(o.lp2, t + o.d); f.Q.value = o.lq || 1; s.connect(f); e = f; } e.connect(g); g.connect(b); s.start(t); s.stop(t + (o.a || .003) + o.d + .05); return s; }

  /* where a sound at x, z sits for the listener: how loud, which side, how much of its top is lost on the way, and echo */
  S.ear = { x: 0, z: 0, yaw: 0 };
  function at(x, z, reach) {
    const e = S.ear, dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz) - e.yaw, near = Math.min(1, d / 6), back = Math.max(0, -Math.cos(a)) * near;
    return { d, v: Math.pow(M.sat(1 - d / reach), 1.3) / (1 + d / 60) * (1 - .15 * back), pan: -Math.sin(a) * near * .85, cut: 15000 / (1 + Math.pow(d / 38, 1.3)) * (1 - .35 * back), echo: .22 + M.sat(d / 110) * .95 };
  }
  /* play a finished sound. o: when, v, pan, cut, echo, rate, bus */
  function sound(b, t, o) {
    const s = ac.createBufferSource(); s.buffer = b; if (o.rate) s.playbackRate.value = o.rate; let e = s;
    if (o.cut && o.cut < 14000) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(300, o.cut); f.Q.value = .5; e.connect(f); e = f; }
    const g = ac.createGain(); g.gain.value = o.v; e.connect(g); e = g; if (o.echo) { const w = ac.createGain(); w.gain.value = o.echo; g.connect(w); w.connect(wet); }
    if (o.pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = M.clamp(o.pan, -1, 1); g.connect(p); e = p; } e.connect(o.bus || sfx); s.start(Math.max(t, ac.currentTime)); return s;
  }

  const pick = l => l[Math.random() * l.length | 0];
  const play = f => (...a) => { if (S.on && ac.state === 'running') { try { f(ac.currentTime + .001, ...a); } catch (e) { if (S.debug) throw e; /* a sound never stops the game */ } } };
  S.nodes = () => ({ ac, out, amb });

  /* ---------- weapons ---------- */
  S.draw = play((t, W) => { const b = bus(2.2), d = W.draw; for (let i = 0; i < 6; i++) noise(b, t + d * (i / 6) + r(0, .05), { f: r(500, 900) * (1 + i * .1), q: 9, v: .16, d: .05 }); noise(b, t, { f: 260, f2: 620, q: 4, v: .1, a: d * .5, d: d * .6 }); });
  S.full = play(t => { const b = bus(.85); tone(b, t, { f: 1500, f2: 900, v: .12, d: .03 }); noise(b, t, { f: 2600, q: 3, v: .12, d: .03 }); });
  S.relax = play(t => { noise(bus(1.4), t, { f: 620, f2: 240, q: 4, v: .16, d: .3 }); });
  /* guns: the shot itself in three takes, and the parts of its action, made once and kept */
  const kit = {};
  S.gun = W => {
    if ((!W.load && W.kind !== 'crossbow') || !ac) return null; if (kit[W.id]) return kit[W.id]; const R = ac.sampleRate, set = (l, n) => (l || []).map(([u, f, side], i) => [u, wrap(Y.piece(f, M.hash(W.id + n + i), R), R), side || 0]); if (!W.load) return kit[W.id] = { load: set(Y.LOAD.cross(), 'load') };
    const k = Math.sqrt(3.5 / W.load[4]) * Math.pow(7.8 / W.load[3], .35);
    const load = W.act === 'lever' ? Y.LOAD.gate(Math.min(5, W.mag)) : W.act === 'pump' ? Y.LOAD.shells(W.mag) : W.act === 'hinge' ? Y.LOAD.hinge(W.mag) : W.clip ? Y.LOAD.mag() : Y.LOAD.top();
    return kit[W.id] = { shot: [0, 1, 2].map(i => wrap(Y.shot(W, i, R), R)), act: set(Y.ACTION[W.act] && Y.ACTION[W.act](k), 'act'), load: set(load, 'load'), dry: wrap(Y.piece(Y.clack(1, { w: .7 / k, b: 1.25, n: 1, k: .8 }), 5, R), R) };
  };
  S.arm = list => { if (S.on) list.forEach(W => S.gun(W)); };
  /* how loud each one is beside the others, in dB: a .22 only snaps, an elephant gun fills the valley */
  const punch = W => Math.pow(10, M.clamp((W.kind === 'shotgun' ? .3 : -1.2) + 7.5 * Math.log10(W.load[1] / 2.9), -3.2, 1.6) / 20);
  let handling = [];
  const hush = () => { handling.forEach(s => { try { s.stop(); } catch (e) { /* over already */ } }); handling = []; };
  S.fire = play((t, W, mine, x, z, lv) => {
    if (W.load) {
      const K = S.gun(W), big = punch(W), b = K.shot[Math.random() * 3 | 0]; still = t + 3 + 6 * big;
      if (mine) {
        sound(b, t, { v: 1.16 * big * r(.96, 1.04), rate: r(.985, 1.015), echo: 1.2, bus: hot });
        /* your ears close for a moment after a big one */
        amb.gain.cancelScheduledValues(t); amb.gain.setTargetAtTime(.5 * (1 - .8 * Math.min(1, big)), t, .012); amb.gain.setTargetAtTime(.5, t + .18 + .3 * big, .55);
        hush(); const T = W.cycle * Q.quick(W, lv || 1); K.act.forEach(([u, q, side]) => handling.push(sound(q, t + T * (.2 + .8 * u), { v: .4 + .14 * big, rate: r(.97, 1.03), pan: side, echo: .1 })));
      } else { const p = at(x, z, 520); if (p.v > .004) sound(b, t + p.d / 343, { v: .85 * big * p.v, rate: r(.985, 1.015), pan: p.pan, cut: 11000 / (1 + p.d / 32), echo: 1.4 + p.d / 45 }); }
      return;
    }
    const p = mine ? { v: 1, pan: 0, d: 0 } : at(x, z, 70); if (p.v < .01) return;
    const b = bus(.8 * p.v, p.pan, .2), x1 = W.kind === 'crossbow', lo = x1 ? 118 : W.id === 'longbow' ? 96 : W.id === 'warbow' ? 84 : 128;
    noise(b, t, { f: 3400, f2: 700, q: .8, v: .5, d: .13 }); tone(b, t, { w: 'triangle', f: lo * 1.5, f2: lo, ft: .05, v: .55, d: .2 }); tone(b, t, { w: 'sawtooth', f: lo * 3.02, f2: lo * 2.6, v: .13, d: .16, lp: 1300 }); if (x1) noise(b, t, { f: 1500, q: 2, v: .5, d: .035 }); if (W.shaft === 'storm') { tone(b, t, { f: 1800, f2: 420, v: .14, d: .5 }); noise(b, t, { type: 'highpass', f: 5200, v: .12, d: .5 }); }
  });
  S.reload = play((t, W, lv) => {
    const d = W.reload * Q.quick(W, lv || 1), K = S.gun(W); hush(); if (K) K.load.forEach(([u, q, side]) => handling.push(sound(q, t + d * u, { v: .62, rate: r(.96, 1.04), pan: side, echo: .12 })));
  });
  S.empty = play((t, W) => { if (W && W.load) { sound(S.gun(W).dry, t, { v: .4 }); return; } const b = bus(3); noise(b, t, { f: 2300, q: 6, v: .35, d: .025 }); });
  S.swap = play(t => { hush(); const b = bus(1.5); noise(b, t, { f: 700, f2: 1500, q: 1.4, v: .25, a: .05, d: .16 }); });
  S.impact = play((t0, kind, x, z, W) => {
    const gun = W && W.load, p = at(x, z, gun ? 130 : 75); if (p.v < .02) return; const t = t0 + p.d / 343, b = bus((gun ? 1.25 : .9) * p.v, p.pan, .3);
    if (kind === 'wood') { tone(b, t, { f: gun ? 330 : 410, f2: 190, v: .5, d: .07 }); noise(b, t, { f: gun ? 1700 : 1100, q: gun ? 1.2 : 3, v: gun ? .9 : .6, d: .05 }); if (gun) for (let i = 0; i < 3; i++) noise(b, t + r(.02, .09), { f: r(1800, 3600), q: 4, v: .25, d: .015 }); else tone(b, t + .01, { w: 'triangle', f: 72, v: .2, d: .28, vib: [34, 24] }); } else if (kind === 'rock') {
      noise(b, t, { f: gun ? 3200 : 4200, q: gun ? .9 : 2, v: gun ? 1 : .5, d: .045 }); tone(b, t, { f: 2900, f2: 2100, v: gun ? .1 : .22, d: .18 });
      /* now and then a bullet glances off and whines away, tumbling */
      if (gun && Math.random() < .45) { const f = r(1500, 2600), d = r(.35, .7); tone(b, t + .012, { w: 'triangle', f, f2: f * .42, v: .3, a: .01, d, vib: [r(26, 48), f * .05] }); noise(b, t + .012, { f, f2: f * .42, q: 14, v: .5, a: .01, d }); }
    } else if (kind === 'water') { noise(b, t, { f: 900, f2: 2600, q: 1.2, v: gun ? .9 : .5, d: .25 }); tone(b, t, { f: 320, f2: 780, v: .15, d: .1 }); } else { tone(b, t, { f: 120, f2: 60, v: .5, d: .09 }); noise(b, t, { type: 'lowpass', f: gun ? 1500 : 900, f2: 260, v: gun ? .8 : .55, d: gun ? .16 : .12 }); }
  });
  S.strike = play((t, res, kill, x, z) => {
    const p = at(x, z, 170), b = bus(.6 * Math.max(.25, p.v), p.pan * .6, .08); tone(b, t, { f: 170, f2: 62, v: .8, d: .1 }); noise(b, t, { type: 'lowpass', f: 1300, f2: 300, v: .7, d: .09 });
    const u = bus(.34, 0, .12), k = t + .03; if (res.crit) { [523, 784, 1047].forEach((f, i) => { tone(u, k + i * .045, { w: 'triangle', f, v: .4, d: .34 }); tone(u, k + i * .045, { f: f * 2.01, v: .13, d: .5 }); }); } else if (res.vital) { [523, 659].forEach((f, i) => tone(u, k + i * .05, { w: 'triangle', f, v: .32, d: .24 })); } else tone(u, k, { w: 'triangle', f: 392, v: .26, d: .12 });
    if (kill) { const c = k + .16; [392, 523, 659, 784].forEach((f, i) => tone(u, c + i * .055, { w: 'triangle', f, v: .3, d: .42 })); }
  });
  S.pickup = play(t => { const b = bus(1.2); noise(b, t, { f: 1500, f2: 2600, q: 3, v: .3, d: .07 }); tone(b, t + .02, { f: 880, v: .1, d: .08 }); });

  /* ---------- hunter ---------- */
  S.step = play((t, surf, v, crouch) => { const b = bus((crouch ? .2 : v > 4 ? .72 : .44) * r(.8, 1.15), r(-.12, .12)), f = { grass: [620, 1.1], snow: [2300, 1.6], sand: [1050, .9], water: [780, .8], ice: [3100, 3], stone: [1700, 1.8], lava: [500, .8] }[surf] || [700, 1]; noise(b, t, { f: f[0] * r(.85, 1.15), q: f[1], v: .8, a: .008, d: surf === 'water' ? .22 : .09, pink: surf !== 'snow' }); if (surf === 'snow') noise(b, t + .03, { f: 3400, q: 2.5, v: .35, d: .05 }); tone(b, t, { f: 92, f2: 55, v: .38, d: .06 }); });
  /* pushing through leaves, or knocking into a cactus */
  S.brush = play((t, hard, v) => {
    const k = Math.min(1, .35 + v * .14), b = bus(k * r(.8, 1.1), r(-.25, .25), .08);
    if (hard) { tone(b, t, { f: 170, f2: 92, v: .5, d: .07 }); noise(b, t, { f: 760, q: 1.1, v: .7, d: .07 }); for (let i = 0; i < 4; i++) noise(b, t + .02 + i * r(.02, .04), { f: r(2600, 4600), q: 3, v: .22, d: .03 }); return; }
    for (let i = 0; i < 5; i++) noise(b, t + i * r(.045, .08), { f: r(2100, 3400), f2: r(3600, 5600), q: .9, v: r(.2, .4), a: .02, d: r(.06, .14) }); noise(b, t, { f: 900, f2: 1500, q: .8, v: .28, a: .03, d: .3, pink: true }); for (let i = 0; i < 3; i++) if (Math.random() < .6) noise(b, t + r(.03, .28), { f: r(1500, 2600), q: 5, v: .35, d: .012 });
  });
  S.hurt = play(t => { const b = bus(.8); tone(b, t, { f: 130, f2: 44, v: .95, d: .2 }); noise(b, t, { type: 'lowpass', f: 1100, f2: 200, v: .7, d: .2 }); });
  S.down = play(t => { const b = bus(.6, 0, .4); tone(b, t, { w: 'triangle', f: 220, f2: 62, v: .6, d: 1.1 }); });

  /* ---------- animals ----------
     calls: idle, alert, alarm, flush, charge, lunge, hurt. The animals of a place are made in small steps when you arrive,
     several takes of each, so that no two calls in a row are the same */
  let bank = {}, queue = [], making = 0, alarms = [], calling = [], still = 0;
  const key = (set, id, name) => set + id + name;
  const make = (set, id, name, want) => { const k = key(set, id, name), c = set === 'air' ? Y.AIR[id] : Y.CALLS[id] && Y.CALLS[id][name]; if (!c) return null; const l = bank[k] || (bank[k] = []), n = want || Math.max(1, l.length); while (l.length < n) l.push(wrap(Y.make(set, id, name, l.length), Y.rate)); return l; };
  const stock = () => { clearTimeout(making); const t0 = performance.now(); while (queue.length && performance.now() - t0 < 6) { const q = queue.shift(); try { make(...q); } catch (e) { if (S.debug) throw e; } } if (queue.length) making = setTimeout(stock, 24); };
  S.stock = (kinds, air) => { bank = {}; queue = []; const add = (set, id, name, n) => { for (let i = 1; i <= n; i++) queue.push([set, id, name, i]); }; for (const k of kinds) for (const c in Y.CALLS[k] || {}) add('call', k, c, Y.CALLS[k][c].n); for (const a of air) add('air', a, '', Y.AIR[a].n); stock(); };
  S.can = (kind, call) => !!(Y.CALLS[kind] && Y.CALLS[kind][call]);
  /* a: the animal, or {kind: {id}, x, z}. Big ones sound a little deeper than small ones of their kind, and each keeps its own pitch */
  S.voice = play((t, a, call, wait) => {
    const id = a.kind.id, c = Y.CALLS[id] && Y.CALLS[id][call]; if (!c) return; const p = at(a.x, a.z, c.reach); calling = calling.filter(x => x > t); if (p.v < .012 || calling.length > 8) return;
    /* a whole herd does not blow at the same instant */
    if (call === 'alarm') { alarms = alarms.filter(x => t - x < 1.1); if (alarms.length > 1) return; alarms.push(t); }
    const l = make('call', id, call), b = l[Math.random() * l.length | 0]; calling.push(t + b.duration); sound(b, t + (wait || 0) + Math.min(.35, p.d / 343), { v: 1.1 * p.v, pan: p.pan, cut: p.cut, echo: p.echo * (c.echo || 1), rate: (1 + ((a.seed || 4.5) / 9 - .5) * .09) / Math.pow(a.k || 1, 1.2) * r(.985, 1.015) });
  });
  /* something alive out of sight, near or far. After a shot the woods hold their breath for a while */
  const wild = (set, id, name, v, near, far) => { if (ac.currentTime < still) return; const l = make(set, id, name); if (!l) return; const d = r(near || 25, far || 110), a = r(0, 6.28), p = at(S.ear.x + Math.sin(a) * d, S.ear.z + Math.cos(a) * d, 400); sound(l[Math.random() * l.length | 0], ac.currentTime + .02, { v: v * p.v, pan: p.pan, cut: p.cut, echo: p.echo * 1.3, rate: r(.96, 1.04), bus: amb }); };
  /* hooves and paws: heavier animals land deeper, and each ground answers in its own way */
  S.hooves = play((t, x, z, v, mass, surf) => { const p = at(x, z, mass > 2.2 ? 85 : 48); if (p.v < .04) return; const h = M.clamp(mass || 1, .5, 4.2), b = bus(1.05 * p.v * Math.min(2.1, .7 + h * .3), p.pan, .15), f = 118 / Math.pow(h, .45), G = { grass: [620, 1.1, .4], snow: [1900, 1.4, .5], sand: [900, .9, .45], water: [1300, .8, .8], ice: [2500, 2, .5], stone: [1500, 1.6, .5] }[surf] || [700, 1, .4]; for (const k of h > 2.2 ? [0] : [0, r(.055, .085)]) { tone(b, t + k, { f: f * r(.92, 1.08), f2: f * .5, v: .62, d: .045 + h * .012 }); noise(b, t + k, { f: G[0] * r(.85, 1.15), q: G[1], v: G[2], d: surf === 'water' ? .14 : .05, pink: surf !== 'snow' }); } });
  S.fall = play((t, x, z, mass, surf) => { const p = at(x, z, 90); if (p.v < .03) return; const h = M.clamp(mass || 1, .2, 3), b = bus(1.2 * p.v * Math.min(1.6, h), p.pan, .2), f = 84 / Math.pow(h, .4); tone(b, t, { f, f2: f * .45, v: .9, d: .09 + .05 * h }); noise(b, t, { type: 'lowpass', f: 700, f2: 180, v: .7, d: .16 + .05 * h }); noise(b, t + .03, { f: surf === 'snow' ? 2100 : surf === 'water' ? 1500 : 1100, q: .8, v: .4, a: .02, d: surf === 'water' ? .5 : .2, pink: true }); if (h > .8) tone(b, t + .13, { f: f * .9, f2: f * .5, v: .4, d: .08 }); });

  /* ---------- menus ---------- */
  S.click = play(t => { const b = bus(.26); tone(b, t, { f: 640, f2: 410, v: .5, d: .035 }); noise(b, t, { f: 1700, q: 2, v: .35, d: .02 }); });
  S.nope = play(t => { const b = bus(.3); tone(b, t, { w: 'triangle', f: 208, v: .4, d: .09 }); tone(b, t + .1, { w: 'triangle', f: 165, v: .4, d: .14 }); });
  S.coin = play((t, n) => { const b = bus(.42, 0, .06); for (let i = 0; i < Math.min(6, n || 2); i++) { const k = t + i * .055; tone(b, k, { f: 1760 * r(.97, 1.04), v: .32, d: .12 }); tone(b, k + .02, { f: 2640 * r(.98, 1.03), v: .22, d: .2 }); } });
  S.shake = play(t => { const b = bus(.45); for (let i = 0; i < 5; i++) { noise(b, t + i * .085, { f: r(300, 520), q: 2.4, v: .55, d: .05 }); tone(b, t + i * .085, { f: 105, f2: 72, v: .3, d: .05 }); } });
  S.open = play((t, rank) => { const b = bus(.5, 0, .4); noise(b, t, { f: 320, f2: 720, q: 6, v: .4, a: .05, d: .36 }); tone(b, t + .18, { f: 86, f2: 46, v: .6, d: .3 }); noise(b, t + .16, { type: 'highpass', f: 3200, v: .15, a: .22, d: 1.1 }); const c = [[392, 523, 659], [440, 554, 659, 880], [466, 587, 698, 932, 1175], [523, 659, 784, 1047, 1319, 1568]][rank || 0]; c.forEach((f, i) => { tone(b, t + .2 + i * .075, { w: 'triangle', f, v: .26, d: .9 }); }); });
  S.flip = play((t, rank) => { const b = bus(.4, 0, .25); noise(b, t, { f: 900, f2: 3200, q: 1, v: .45, a: .02, d: .11 }); const c = [[587], [659, 880], [698, 932, 1175], [784, 1047, 1319, 1568, 2093]][rank || 0]; c.forEach((f, i) => { tone(b, t + .09 + i * .06, { w: 'triangle', f, v: .3, d: .35 + rank * .2 }); if (rank > 1) tone(b, t + .09 + i * .06, { f: f * 2, v: .1, d: .7 }); }); });
  S.level = play(t => { const b = bus(.42, 0, .35); [392, 494, 587, 784, 988].forEach((f, i) => { tone(b, t + i * .085, { w: 'triangle', f, v: .36, d: .5 }); tone(b, t + i * .085, { w: 'sawtooth', f: f / 2, v: .07, d: .4, lp: 1200 }); }); });
  S.fanfare = play(t => { const b = bus(.42, 0, .45); [[0, 392], [.14, 523], [.28, 659], [.42, 784], [.72, 659], [.86, 1047]].forEach(([k, f]) => { tone(b, t + k, { w: 'sawtooth', f, v: .2, a: .02, d: k > .8 ? 1.3 : .28, lp: 2100 }); tone(b, t + k, { w: 'triangle', f: f / 2, v: .25, a: .02, d: k > .8 ? 1.3 : .28 }); }); });
  S.tick = play((t, last) => { tone(bus(.3), t, { w: 'triangle', f: last ? 1047 : 698, v: .45, d: last ? .4 : .09 }); });
  S.horn = play(t => { const b = bus(.5, 0, .6); [[0, 196, .5], [.42, 294, 1.3]].forEach(([k, f, d]) => { tone(b, t + k, { w: 'sawtooth', f, v: .34, a: .07, d, lp: 900 }); tone(b, t + k, { w: 'sawtooth', f: f * 1.004, v: .22, a: .07, d, lp: 1300 }); }); });
  S.rare = play(t => { const b = bus(.34, 0, .5); [440, 659, 587, 880].forEach((f, i) => tone(b, t + i * .15, { w: 'triangle', f, v: .36, a: .01, d: .7 })); });
  S.pingS = play(t => { const b = bus(.3, 0, .3); [988, 1319].forEach((f, i) => tone(b, t + i * .09, { f, v: .4, d: .4 })); });

  /* ---------- the land ---------- */
  /* the ground shakes: a long roll from below, and stones that let go of the walls */
  S.rumble = play(t => { const b = bus(1.5, 0, .5), g = noise(b, t, { type: 'lowpass', f: 95, f2: 60, v: 1.3, a: .5, d: 3.6, pink: true }); void g; noise(b, t + .2, { type: 'lowpass', f: 260, f2: 120, v: .5, a: .4, d: 2.6, pink: true }); for (let i = 0; i < 22; i++) { const k = t + r(.2, 3); tone(b, k, { f: r(58, 84), f2: r(34, 46), v: r(.15, .45), d: r(.06, .14) }); } const c = bus(.5, r(-.6, .6), .9); for (let i = 0; i < 12; i++) noise(c, t + r(.7, 3.6), { f: r(700, 2100), q: 2.5, v: r(.1, .35), d: r(.02, .07) }); });
  S.gust = play(t => { const b = bus(.7, 0, .2); noise(b, t, { f: 420, f2: 980, q: 1.3, v: .6, a: 1.6, d: 2.6, ft: 2.4 }); noise(b, t + .3, { f: 1300, f2: 2100, q: 5, v: .16, a: 1.8, d: 2.2, ft: 2.4 }); });
  S.geyser = play((t, x, z) => { const p = at(x, z, 110); if (p.v < .02) return; const b = bus(1.1 * p.v, p.pan, .25); tone(b, t, { f: 64, f2: 42, v: .9, d: .35 }); noise(b, t, { f: 700, f2: 1900, q: .7, v: .9, a: .35, d: 5, ft: 1.2 }); noise(b, t + .2, { f: 3600, f2: 2600, q: .8, v: .4, a: .5, d: 4.6 }); noise(b, t + 1.4, { f: 1100, q: .8, v: .4, a: .6, d: 4.6, pink: true }); });
  S.sizzle = play(t => { const b = bus(.8); noise(b, t, { f: 5200, f2: 3000, q: .8, v: .6, a: .01, d: .4 }); noise(b, t, { f: 1500, f2: 700, q: 1, v: .5, d: .25 }); });

  /* ---------- air, birds, insects, music ---------- */
  function loop(src, o) { const s = ac.createBufferSource(); s.buffer = src; s.loop = true; const f = ac.createBiquadFilter(); f.type = o.type || 'lowpass'; f.frequency.value = o.f; f.Q.value = o.q || .6; const g = ac.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(o.v, ac.currentTime, 1.4); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.rate || .09; lg.gain.value = o.v * (o.depth || .5); l.connect(lg); lg.connect(g.gain); const l2 = ac.createOscillator(), l2g = ac.createGain(); l2.frequency.value = (o.rate || .09) * .63; l2g.gain.value = o.f * .35; l2.connect(l2g); l2g.connect(f.frequency); s.connect(f); f.connect(g); g.connect(amb); s.start(0, Math.random() * 2); l.start(); l2.start(); ambNodes.push({ g, all: [s, l, l2] }); }
  function every(a, b, fn) { let id; const go = () => { id.t = setTimeout(() => { if (S.on && ac.state === 'running' && !document.hidden) { try { fn(ac.currentTime + .02); } catch (e) { /* skip */ } } go(); }, r(a, b) * 1000); }; id = {}; go(); timers.push(id); }
  const chirp = (t, lo, hi, n, v) => { if (t < still) return; const b = bus(v * r(.4, 1), r(-.9, .9), .5, amb), f = r(lo, hi); for (let i = 0; i < n; i++) tone(b, t + i * r(.09, .13), { f: f * r(.92, 1.1), f2: f * r(.8, 1.3), v: .5, a: .01, d: .07 }); };
  const LIFE = { camp: ['loon', 'geese', 'owl'], forest: ['chickadee', 'dee', 'crow', 'jay', 'drum', 'dove'], canyon: ['hawk', 'wren', 'rattle', 'raven'], swamp: ['bullfrog', 'treefrog', 'peeper', 'owl', 'splash'], peak: ['raven', 'dee'], savanna: ['lark', 'dove', 'hornbill', 'cicada'], jungle: ['gibbon', 'barbet', 'koel', 'cicada', 'treefrog', 'drip'], steppe: ['raven', 'hawk', 'lark', 'crack'], caldera: ['blub', 'far'] };
  /* a sound that never stops and stays where it is: falling water, lava, a hot spring. how(k): louder or softer from moment to moment */
  function spot(src, o, pts, reach, how) { const s = ac.createBufferSource(); s.buffer = src; s.loop = true; const f = ac.createBiquadFilter(); f.type = o.type || 'lowpass'; f.frequency.value = o.f; f.Q.value = o.q || .6; const g = ac.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(amb); s.start(0, Math.random() * 2); ambNodes.push({ g, all: [s] }); every(.25, .32, t => { let d = 1e9; for (const p of pts || []) d = Math.min(d, Math.hypot(S.ear.x - p[0], S.ear.z - p[1])); g.gain.setTargetAtTime(o.v * (pts ? Math.pow(M.sat(1 - d / reach), 1.7) : 1) * (how ? how() : 1), t, .3); }); }
  S.scene = id => {
    if (id === place) return; place = id; if (!S.on) return; const T = HM.TOURS.find(x => x.id === id);
    timers.forEach(x => clearTimeout(x.t)); timers = []; const old = ambNodes; ambNodes = []; old.forEach(n => { n.g.gain.cancelScheduledValues(ac.currentTime); n.g.gain.setTargetAtTime(0, ac.currentTime, .5); setTimeout(() => n.all.forEach(x => { try { x.stop(); } catch (e) { /* done */ } }), 2600); });
    land(id); tuneIn(id); S.stock(T ? HM.KINDS.filter(k => k.tour === T.n - 1).map(k => k.id) : ['elk', 'wolf', 'coyote', 'duck'], LIFE[id] || []);
    const air = (a, b, name, v, near, far) => every(a, b, () => wild('air', name, '', v, near, far));
    if (id === 'camp') { loop(pink, { f: 420, v: .09 }); loop(white, { type: 'bandpass', f: 900, q: .5, v: .012, rate: .3 }); every(.05, .3, t => { const b = bus(.16, r(-.25, .25), 0, amb); noise(b, t, { f: r(1200, 3800), q: 3, v: .8, d: r(.008, .03) }); }); every(5, 12, t => chirp(t, 2100, 3600, 3 + Math.random() * 3 | 0, .05)); air(22, 48, 'loon', .8, 60, 130); air(34, 80, 'owl', .5, 70, 140); every(17, 40, () => { const u = Math.random(); wild('call', u < .45 ? 'elk' : u < .8 ? 'wolf' : 'coyote', 'idle', .8, 130, 230); }); every(3, 6, () => { if (HM.view && HM.view.t % 46 < 24) wild('air', 'geese', '', .5, 70, 110); }); } else if (id === 'forest') { loop(pink, { f: 480, v: .1 }); loop(white, { type: 'bandpass', f: 3000, q: .4, v: .014, rate: .16, depth: .8 }); every(2, 6, t => chirp(t, 2300, 4600, 2 + Math.random() * 5 | 0, .08)); air(7, 18, 'chickadee', .55); air(12, 30, 'dee', .4, 20, 70); air(16, 40, 'crow', .7, 60, 150); air(24, 60, 'jay', .5, 40, 100); air(14, 34, 'drum', .6, 40, 120); air(18, 44, 'dove', .6, 30, 90); } else if (id === 'canyon') { loop(pink, { f: 360, v: .12, rate: .07, depth: .7 }); loop(white, { type: 'bandpass', f: 1500, q: 1.6, v: .016, rate: .05, depth: .9 }); air(16, 40, 'hawk', .7, 70, 170); air(12, 32, 'wren', .55, 30, 110); air(30, 80, 'raven', .5, 60, 140); air(40, 100, 'rattle', .16, 20, 40); every(2, 6, t => { const b = bus(.03, r(-.9, .9), 0, amb); for (let i = 0; i < 16; i++) noise(b, t + i * .032, { f: 6200, q: 6, v: .6, d: .014 }); }); } else if (id === 'swamp') { loop(pink, { f: 260, v: .12 }); loop(white, { type: 'bandpass', f: 4700, q: 9, v: .03, rate: 7, depth: .95 }); loop(white, { type: 'bandpass', f: 5600, q: 12, v: .02, rate: 11, depth: .95 }); air(4, 11, 'bullfrog', .8, 20, 80); air(2.5, 7, 'treefrog', .3, 20, 80); air(4, 12, 'peeper', .22, 20, 90); air(22, 55, 'owl', .7, 50, 130); air(7, 18, 'splash', .4, 15, 50); } else if (id === 'peak') { loop(pink, { f: 540, v: .14, rate: .08, depth: .75 }); loop(white, { type: 'bandpass', f: 820, q: 5, v: .035, rate: .045, depth: .95 }); air(14, 36, 'raven', .7, 60, 160); air(22, 50, 'dee', .35, 25, 80); every(30, 70, () => wild('call', 'wolf', 'idle', .7, 170, 240)); }
    else if (id === 'savanna') { loop(pink, { f: 400, v: .09, rate: .06, depth: .7 }); loop(white, { type: 'bandpass', f: 5300, q: 8, v: .022, rate: 9, depth: .9 }); loop(white, { type: 'bandpass', f: 1300, q: 1, v: .012, rate: .05, depth: .9 }); air(6, 15, 'lark', .32, 20, 80); air(9, 24, 'dove', .55, 30, 110); air(20, 46, 'hornbill', .5, 50, 130); air(14, 34, 'cicada', .14, 15, 50); every(45, 95, () => wild('call', Math.random() < .5 ? 'lion' : 'hyena', 'idle', .6, 190, 260)); every(16, 38, () => wild('call', Math.random() < .5 ? 'zebra' : 'guinea', 'idle', .35, 90, 170)); }
    else if (id === 'jungle') { loop(white, { type: 'bandpass', f: 3400, q: .35, v: .05, rate: .05, depth: .3 }); loop(pink, { f: 520, v: .07, rate: .07 }); loop(white, { type: 'bandpass', f: 6100, q: 10, v: .02, rate: 13, depth: .9 }); every(.14, .5, t => { const b = bus(r(.03, .09), r(-.9, .9), 0, amb); noise(b, t, { f: r(1500, 4200), q: 4, v: .8, d: r(.008, .03) }); }); air(1.5, 5, 'drip', .3, 4, 24); air(16, 40, 'gibbon', .6, 90, 190); air(12, 30, 'barbet', .4, 40, 120); air(20, 50, 'koel', .45, 50, 130); air(9, 26, 'treefrog', .22, 15, 70); air(22, 50, 'cicada', .16, 20, 60); every(20, 50, () => wild('call', 'peacock', 'idle', .5, 90, 180)); }
    else if (id === 'steppe') { loop(pink, { f: 600, v: .13, rate: .07, depth: .75 }); loop(white, { type: 'bandpass', f: 900, q: 4, v: .03, rate: .045, depth: .95 }); const storm = () => { const h = HM.app && HM.app.hunt; return h && h.haze || 0; }; spot(white, { type: 'bandpass', f: 620, q: .9, v: .34 }, null, 1, storm); spot(white, { type: 'bandpass', f: 1500, q: 6, v: .12 }, null, 1, storm); air(18, 44, 'raven', .55, 60, 160); air(24, 60, 'hawk', .5, 80, 170); air(14, 34, 'lark', .22, 30, 90); air(18, 50, 'crack', .55, 90, 200); every(34, 80, () => wild('call', Math.random() < .55 ? 'mammoth' : 'direwolf', 'idle', .6, 170, 250)); }
    else if (id === 'caldera') { loop(pink, { f: 120, v: .2, rate: .05, depth: .6 }); loop(pink, { f: 420, v: .06, rate: .08, depth: .7 }); air(14, 36, 'far', .8, 120, 220); every(24, 60, () => wild('call', pick(['ptero', 'parasaur', 'compy']), 'idle', .45, 100, 200)); every(60, 130, () => wild('call', 'rex', 'idle', .5, 220, 280)); }
    const M2 = HM.lands && HM.lands.BIOMES[id] && HM.lands.BIOMES[id].murmur; if (M2) { spot(M2.white ? white : pink, M2, M2.pts, M2.reach); if (M2.blub) every(.5, 1.6, () => { const q = M2.pts.map(p => [Math.hypot(S.ear.x - p[0], S.ear.z - p[1]), p]).sort((a, b) => a[0] - b[0])[0]; if (q[0] < M2.reach) { const l = make('air', 'blub', ''), p = at(q[1][0] + r(-6, 6), q[1][1] + r(-6, 6), M2.reach); sound(l[Math.random() * l.length | 0], ac.currentTime + .02, { v: .5 * p.v, pan: p.pan, cut: p.cut, echo: .2, rate: r(.8, 1.2), bus: amb }); } }); }
  };
  /* ---------- music ----------
     music.js writes the notes and builds the instruments; here they are played. Between two rounds of a piece the land has a while for itself */
  const N = HM.music; let hall = null, band = null, feel = 0, late = false;
  const room = B => { const o = { dry: ac.createGain(), wet: ac.createGain(), send: {} }; o.dry.connect(mus); o.wet.connect(hall); return o; }, quiet = (o, v, s) => { for (const g of [o.dry.gain, o.wet.gain]) { g.cancelScheduledValues(ac.currentTime); g.setTargetAtTime(v, ac.currentTime, s); } }, leave = o => { quiet(o, 0, .35); setTimeout(() => { o.dry.disconnect(); o.wet.disconnect(); }, 9000); };
  function note(B, e, t, o) {
    const b = B.bank.get(e.k), I = N.I[e.i]; if (!b) return; const s = ac.createBufferSource(), g = ac.createGain(), p = g.gain, v = e.v * I.v, d = Math.max(.03, Math.min(e.d, b.duration / e.q - .04)), at = I.slow ? Math.min(I.slow, d * .7) : 0; s.buffer = b; s.playbackRate.value = e.q;
    if (at) { p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + at); } else p.setValueAtTime(v, t); p.setTargetAtTime(0, t + d, I.fade / 3); s.connect(g); let n = g; if (e.p && b.numberOfChannels < 2 && ac.createStereoPanner) { n = ac.createStereoPanner(); n.pan.value = M.clamp(e.p, -1, 1); g.connect(n); }
    let w = o.send[e.i]; if (!w) { w = o.send[e.i] = ac.createGain(); w.gain.value = I.far * .9; w.connect(o.wet); } n.connect(o.dry); n.connect(w); s.start(t); s.stop(t + d + I.fade * 1.7);
  }
  /* what a list of notes still lacks goes onto the workbench. sec: only what it needs in its first seconds */
  const order = (B, E, sec) => { for (const [k, a] of N.needs(sec ? E.filter(e => e.t < sec) : E)) if (!B.bank.has(k) && !B.asked.has(k)) { B.asked.add(k); B.work.push([k, a]); } };
  const fears = B => { N.needs(B.E); for (const n of [0, 2]) order(B, N.danger(B.id, 2, n)); };
  const has = (B, E, sec) => { for (const e of E) { if (e.t > sec) break; if (!B.bank.has(e.k)) return false; } return true; };
  function build() {
    const B = band; if (!B) return; const t = performance.now();
    while (performance.now() - t < (B.id === 'camp' ? 8 : 4)) { if (!B.job) { const w = B.work.shift(); if (!w) break; B.job = [w[0], N.build(...w[1])]; } const q = B.job[1].next(); if (q.done) { B.bank.set(B.job[0], wrap(q.value, N.rate)); B.job = null; } }
    B.bench = setTimeout(build, B.job || B.work.length ? 18 : 400);
  }
  const round = (B, wait, E) => { B.E = E || N.compose(B.id, B.round++); B.n = 0; B.t0 = 0; B.from = ac.currentTime + wait; order(B, B.E, 14); fears(B); order(B, B.E); };
  function pump() {
    const B = band; if (!B) return; B.beat = setTimeout(pump, 170); if (!S.on || ac.state !== 'running' || S.music < .01) return; const now = ac.currentTime;
    if (late && !B.late) { B.late = true; const E = N.hurry(B.id); leave(B.calm); B.calm = room(B); quiet(B.calm, B.lv ? .12 : B.E.gain * 1.1, .01); round(B, .6, E); }
    if (!B.t0 && now >= B.from && has(B, B.E, 14)) B.t0 = now + .15;
    if (B.t0) {
      const e = B.E[B.n]; if (e && B.t0 + e.t < now - .5) B.t0 = now + .1 - e.t;      /* the sound stood still for a while: go on where it stopped */
      while (B.n < B.E.length && B.t0 + B.E[B.n].t < now + 1.4) { const e = B.E[B.n++]; note(B, e, Math.max(now, B.t0 + e.t), B.calm); }
      if (B.n >= B.E.length && now > B.t0 + B.E.end) { round(B, B.late ? 0 : r(...B.E.rest)); if (B.late) B.E.length = 0; }
    }
    /* something is out there: the tune sinks away, and what is left is low strings and a heart */
    const lv = feel; if (lv !== B.lv) { quiet(B.calm, lv ? .12 : B.gain, lv ? .45 : 1.9); if (B.bed) leave(B.bed); B.bed = null; if (lv) { B.bed = room(B); quiet(B.bed, lv > 1 ? 1 : .8, .2); B.dt = now + .05; B.dn = lv > 1 || !B.lv ? 0 : B.dn; } B.lv = lv; }
    if (lv && B.bed) while (B.dt < now + 1) { const E = N.danger(B.id, lv, B.dn++); order(B, E); for (const e of E) note(B, e, B.dt + e.t, B.bed); B.dt += E.end; }
  }
  function tuneIn(id) {
    const old = band; band = null; if (old) { clearTimeout(old.beat); clearTimeout(old.bench); leave(old.calm); if (old.bed) leave(old.bed); } if (!N || !N.PIECE[id]) return;
    if (!hall) { hall = ac.createGain(); const c = ac.createConvolver(); c.normalize = false; c.buffer = wrap(N.hall(ac.sampleRate), ac.sampleRate); hall.connect(c); c.connect(mus); }
    feel = 0; late = false; const B = band = { id, round: Math.random() * 3 | 0, bank: new Map(), asked: new Set(), work: [], lv: 0, dn: 0, dt: 0 }; B.calm = room(B); round(B, id === 'camp' ? .4 : r(5, 9)); B.gain = B.E.gain; quiet(B.calm, B.gain, .01); build(); pump();
  }
  /* 0 nothing near, 1 something watches you, 2 it is coming. last: the final minute of a hunt */
  S.mood = (lv, last) => { feel = lv; late = !!last; };
  S.band = () => band;
  S.stop = () => { if (ac && ac.state === 'running') ac.suspend(); };
})(typeof window !== 'undefined' ? window : globalThis);
