/* Hunting Master: a party of up to four. Each hunter shares one small state object;
   shots, hits and kills travel in it as a short numbered list, so none is lost. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M;
  const ABC = 'BCDFGHJKLMNPQRSTVWXZ';
  const PT = HM.party = { code: '', peers: {}, open: [], j: 0, hj: 0, seq: 0, out: [], seen: {}, st: 'camp', tick: 0, ev: HM.hub(), solo: true };
  const net = () => HM.net;
  PT.newCode = () => Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
  PT.cleanCode = s => String(s || '').toUpperCase().replace(/^.*PARTY-/, '').replace(/[^A-Z]/g, '').slice(0, 4);
  PT.id = () => net() && net().id || 'me';

  /* hunters in the party in joining order: the first one leads */
  PT.list = () => {
    const now = Date.now(), l = [];
    for (const id in PT.peers) { const q = PT.peers[id]; if (!q.s || q.s.v !== 1 || q.me) continue; if (now - q.at > (q.s.st === 'hunt' ? 7000 : 14000)) continue; l.push({ id, j: +q.s.j || 0, name: HM.rules.cleanName(q.s.n) || 'Hunter', w: HM.W[q.s.w] ? q.s.w : 'longbow', st: q.s.st, s: q.s, at: q.at }); }
    if (PT.code) l.push({ id: PT.id(), me: true, j: PT.j, name: PT.name, w: PT.w || 'longbow', st: PT.st, s: null, at: now });
    l.sort((a, b) => a.j - b.j || (a.id < b.id ? -1 : 1)); l.forEach((q, i) => { q.color = HM.PLAYER_COLORS[i % 4]; }); return l;
  };
  PT.leader = () => PT.list()[0] || null;
  PT.leads = () => { const l = PT.leader(); return !l || !!l.me; };

  PT.begin = () => { const n = net(); n.cb = m => { if (m === null) { PT.peers = {}; PT.ev.emit('lost'); return; } PT.peers = m; PT.read(); PT.ev.emit('peers'); }; n.lob = l => { PT.open = l.filter(a => a && typeof a.code === 'string' && a.code !== PT.code).slice(0, 12); PT.ev.emit('open'); }; };
  /* returns 'ok', 'full' or 'off' */
  PT.enter = async code => {
    PT.moving = true; try { return await go(code); } finally { PT.moving = false; }
  };
  const go = async code => {
    code = PT.cleanCode(code) || PT.newCode(); const n = net(); PT.name = HM.save.p.name; PT.w = HM.save.p.slots[0]; PT.out = []; PT.seen = {}; PT.peers = {}; PT.code = '';
    const ok = await n.join(code); PT.solo = !ok; PT.code = code; const others = PT.list().filter(q => !q.me);
    if (others.length >= HM.MAX_PARTY) { await n.leave(); PT.code = ''; return 'full'; }
    /* a hunter who only moved to a new version of the game keeps the place in line, and so the lead */
    const kept = PT.keep && PT.keep.code === code ? PT.keep.j : 0; PT.keep = null; PT.j = kept || others.reduce((m, q) => Math.max(m, q.j + 1), Date.now()); PT.st = 'camp'; PT.share(); PT.advert(); PT.ev.emit('peers'); HM.store.set('party', code); return ok ? 'ok' : 'off';
  };
  PT.advert = () => { const n = net(); if (!n || !n.canPlay()) return; const l = PT.list(); if (PT.leads() && PT.code && !PT.hidden) n.advertise({ code: PT.code, n: PT.name, c: l.length, st: l.some(q => q.st === 'hunt') ? 'hunt' : 'camp', t: PT.hunt ? PT.hunt.ix : -1 }); else n.advertise(null); };
  PT.leave = async () => { const n = net(); PT.hunt = null; PT.code = ''; PT.peers = {}; if (n) { n.advertise(null); await n.leave(); } };

  /* ---------------- what this hunter shares ---------------- */
  PT.say = (type, data) => { PT.out.push([++PT.seq, type, Date.now()].concat(data)); while (PT.out.length > 16) PT.out.shift(); PT.due = 0; };
  const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  PT.share = () => {
    const n = net(); if (!n || !PT.code) return; const now = Date.now(), h = PT.hunt; PT.out = PT.out.filter(e => now - e[2] < 3800);
    const s = { v: 1, n: PT.name, w: PT.w, j: PT.j, st: PT.st, hb: ++PT.tick, e: PT.out };
    if (h) {
      const p = h.H.me, g = h.H.gun; s.h = h.id; s.hj = PT.hj; s.w = g.w.id; s.sc = h.H.stat.score; s.k = h.H.stat.kills; s.p = [r2(p.x), r2(p.y), r2(p.z), r3(p.yaw), r3(p.pitch), r2(p.c), r2(p.v), r2(Math.max(p.ads, p.draw > .05 ? 1 : 0)), r2(p.draw), p.down > 0 ? 0 : Math.round(p.hp), p.safe > 0 ? 1 : 0];
      if (h.H.host) s.H = { id: h.id, ix: h.ix, seed: h.seed, left: Math.round(h.H.left * 10) / 10, a: h.H.pack() };
    }
    n.send(s);
  };
  /* called every frame */
  PT.update = dt => {
    const n = net(); if (!n || !PT.code) return; PT.due = (PT.due === undefined ? 0 : PT.due) - dt; PT.adT = (PT.adT || 0) - dt; if (PT.adT < 0) { PT.adT = 5; PT.advert(); }
    const alone = !PT.list().some(q => !q.me); if (PT.due <= 0) { PT.due = PT.hunt ? (alone ? 1.2 : 1 / n.rate) : 2.2; PT.share(); } if (PT.hunt) PT.sync(dt);
  };

  /* ---------------- hunts ---------------- */
  PT.begun = (h, ix, seed, id, joined) => { const l = PT.mates(id); PT.hunt = { H: h, ix, seed, id }; PT.st = 'hunt'; PT.hj = l.reduce((m, q) => Math.max(m, (+q.s.hj || 0) + 1), Date.now()); PT.due = 0; h.onSend = (t, d) => PT.say(t, d); h.others = {}; PT.seen = {}; for (const id2 in PT.peers) { const s = PT.peers[id2].s; if (s && s.e) PT.seen[id2] = s.e.reduce((m, e) => Math.max(m, e[0]), 0); } if (joined) { const o = PT.running(); if (o && o.a) { h.left = o.left; h.unpack(o.a); } } };
  PT.ended = () => { PT.hunt = null; PT.st = 'camp'; PT.due = 0; PT.advert(); };
  PT.mates = id => PT.list().filter(q => !q.me && q.s && q.s.h === (id || (PT.hunt && PT.hunt.id)) && q.st === 'hunt');
  /* the hunt that the rest of the party is on, if any */
  PT.running = () => { for (const q of PT.list()) if (!q.me && q.s && q.s.H && q.st === 'hunt' && HM.TOURS[q.s.H.ix] && Array.isArray(q.s.H.a) && q.s.H.left > 1) return q.s.H; return null; };
  /* who runs the animals: the longest-serving hunter still answering */
  PT.sync = dt => {
    const h = PT.hunt, H = h.H, now = Date.now(), mates = PT.mates(), gap = now - (h.last || now); h.last = now;
    if (gap > 2600 && mates.length) { PT.hj = mates.reduce((m, q) => Math.max(m, (+q.s.hj || 0) + 1), now); H.host = false; }
    const fresh = mates.filter(q => now - q.at < 2600), first = fresh.reduce((b, q) => (+q.s.hj < b.hj || (+q.s.hj === b.hj && q.id < b.id)) ? { hj: +q.s.hj, id: q.id } : b, { hj: PT.hj, id: PT.id() });
    const mine = first.id === PT.id(); if (mine && !H.host && H.animals.length) H.takeOver(); else if (!mine && H.host) H.host = false;
    h.hostId = first.id; const size = 1 + mates.length; if (size !== H.size) H.grow(size);
    /* move the others smoothly */
    const live = {};
    for (const q of mates) {
      const p = q.s.p; if (!Array.isArray(p)) continue; live[q.id] = 1; let o = H.others[q.id]; const T = { x: +p[0] || 0, y: +p[1] || 0, z: +p[2] || 0, yaw: +p[3] || 0, pitch: +p[4] || 0, c: +p[5] || 0, v: +p[6] || 0, aim: +p[7] || 0, draw: +p[8] || 0 };
      if (!o) o = H.others[q.id] = Object.assign({ id: q.id, ph: 0 }, T); const f = M.dist2(o.x, o.z, T.x, T.z) > 90; o.live = true; o.name = q.name; o.color = q.color; o.w = q.w; o.hp = +p[9] || 0; o.safe = p[10] ? 1 : 0; o.score = +q.s.sc || 0; o.kills = +q.s.k || 0;
      o.x = f ? T.x : M.damp(o.x, T.x, 11, dt); o.z = f ? T.z : M.damp(o.z, T.z, 11, dt); o.y = f ? T.y : M.damp(o.y, T.y, 11, dt); o.yaw = M.wrap(M.dampAng(o.yaw, T.yaw, 13, dt)); o.pitch = M.damp(o.pitch, T.pitch, 13, dt); o.c = M.damp(o.c, T.c, 9, dt); o.v = M.damp(o.v, T.v, 9, dt); o.aim = M.damp(o.aim, T.aim, 11, dt); o.draw = T.draw < o.draw - .3 ? T.draw : M.damp(o.draw, T.draw, 14, dt); o.ph = (o.ph + o.v * dt / (o.c > .5 ? 1.35 : o.v > 4 ? 2.5 : 1.75)) % 1; o.noise = Math.max(1.5, o.c > .5 ? o.v * 2.5 : o.v * 4); o.hide = H.w.cover(o.x, o.z) * M.lerp(.35, 1, o.c); if (o.hp <= 0) o.c = 1;
    }
    for (const id in H.others) if (!live[id]) { const o = H.others[id]; delete H.others[id]; PT.ev.emit('left', o); }
    if (!H.host) { const q = fresh.find(x => x.id === first.id), W = q && q.s.H; if (W && W.id === h.id) { if (h.got !== q.s.hb) { h.got = q.s.hb; if (Array.isArray(W.a)) H.unpack(W.a.slice(0, 90)); if (Math.abs(H.left - W.left) > 1.2) H.left = +W.left || 0; } } }
  };
  /* act on news from the others */
  PT.read = () => {
    const h = PT.hunt; for (const id in PT.peers) {
      const q = PT.peers[id], s = q.s; if (!s || q.me || !Array.isArray(s.e)) continue; if (PT.seen[id] === undefined) { PT.seen[id] = s.e.reduce((m, e) => Math.max(m, +e[0] || 0), 0); continue; }
      for (const e of s.e) { if (!Array.isArray(e) || !(e[0] > PT.seen[id])) continue; PT.seen[id] = e[0]; if (h && s.h === h.id) PT.hear(id, e[1], e.slice(3), h.H, HM.rules.cleanName(s.n) || 'Hunter'); }
    }
  };
  const ok = d => d.every(v => typeof v !== 'number' || isFinite(v));
  PT.hear = (id, t, d, H, name) => {
    if (!ok(d)) return; const a = H.byId[d[0]];
    if (t === 's') { if (HM.WEAPONS[d[0]]) H.remoteShot(d.map(Number), id); } else if (t === 'h') { if (!a) return; if (H.host) H.wound(a, M.clamp(+d[1], 0, 30000), M.clamp(+d[2], 0, 400), id, +d[3], +d[4]); a.flinch = 1; a.hurt = true; PT.ev.emit('hit', { a, id }); } else if (t === 'k') { if (a && a.state !== 'dead') H.fell(a, id); const K = HM.KINDS[d[1]]; if (K) PT.ev.emit('kill', { id, name, kind: K, shot: String(d[2] || '').slice(0, 20), dist: +d[3] || 0, pts: +d[4] || 0 }); } else if (t === 'a') { if (d[0] === PT.id()) { const b = H.byId[d[2]]; H.hurt(M.clamp(+d[1], 0, 80), b || { x: H.me.x + 1, z: H.me.z, kind: HM.KINDS[0] }); } } else if (t === 'n') { const K = HM.KINDS[d[0]]; if (K) H.ev.emit('rare', { kind: K, x: +d[1], z: +d[2] }); } else if (t === 'p') PT.ev.emit('ping', { id, name, x: +d[0], y: +d[1], z: +d[2] });
  };
})(typeof window !== 'undefined' ? window : globalThis);
