/* Hunting Master: scoring, gold, cards, chests, the daily market and profiles.
   Plain functions on plain data, so tests can run them without a browser. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M;
  const Q = HM.rules = {};

  /* ---------- shots ---------- */
  const ZONE = { head: 1.35, neck: 1.25, chest: 1, gut: .65, leg: .35, wing: .6, ear: .25, tail: .25, horn: .12 };
  const NAME = { head: 'Head hit', neck: 'Neck hit', chest: 'Body shot', gut: 'Gut shot', leg: 'Leg hit', wing: 'Wing hit', ear: 'Ear hit', tail: 'Tail hit', horn: 'Antler hit' };
  const EDGE = { leg: 1, ear: 1, tail: 1, horn: 1 };      /* hits that do little and score little */
  const ORGAN = { brain: [4.2, 'Brain shot'], heart: [3.4, 'Heart shot'], lung: [1.9, 'Lung shot'] };
  /* hit comes from fauna.hit; power is the draw strength 0..1 */
  Q.shot = (w, lv, hit, power) => {
    const o = ORGAN[hit.organ], mul = o ? o[0] : ZONE[hit.zone] || .5;
    /* quality 0.4 for a leg up to 3 for the exact centre of the heart or brain */
    const q = .4 + 2.6 * Math.pow(hit.acc, 1.4) * (EDGE[hit.zone] && !o ? .3 : 1);
    return { dmg: Q.dmg(w, lv) * mul * (.35 + .65 * power), q, crit: !!o && hit.organ !== 'lung', vital: !!o, name: o ? o[1] : hit.part ? hit.part + ' hit' : NAME[hit.zone], bleed: hit.organ === 'lung' ? .55 : 0, acc: hit.acc };
  };
  Q.dmg = (w, lv) => w.dmg * (1 + .14 * (lv - 1));
  Q.vel = (w, lv) => w.vel * (1 + .035 * (lv - 1));
  Q.quick = (w, lv) => 1 - .05 * (lv - 1);
  Q.spread = (w, lv) => w.spread * (1 - .1 * (lv - 1));
  /* seconds from one shot to the next: nock and draw, wind and load, or work the bolt */
  Q.pace = (w, lv) => (w.kind === 'bow' ? w.draw + w.reload : w.kind === 'crossbow' ? w.reload : w.mag > 1 ? w.cycle : w.cycle + w.reload) * Q.quick(w, lv) + (w.kind === 'crossbow' ? .25 : 0);
  /* the kick of a gun, worked out from its load: bullet and powder gas go forward, so the gun comes back just as hard.
     In foot-pounds, the way recoil charts give it. A heavier bullet, more powder or a lighter gun all kick harder */
  Q.recoil = w => { if (!w.load) return 0; const [b, p, v, , kg] = w.load, back = (b * v + p * v * (w.kind === 'shotgun' ? 1.25 : 1.75)) / 1000 / kg; return .5 * kg * back * back * .7376; };
  /* how far a shot lands below the crosshair at a distance, in meters */
  Q.fall = (w, lv, d) => d * Math.tan(HM.ballistics.drop(Q.vel(w, lv), w.zero, d));
  /* the numbers on a weapon's page. up: 1 when more is better, -1 when less is. bar: 0 to 1, longer is better.
     cut: rounded the way it is shown, so that differences add up on screen */
  Q.STATS = [
    { id: 'dmg', name: 'Damage', up: 1, get: (w, l) => Q.dmg(w, l) * (w.pellets || 1), bar: v => .05 + .95 * Math.log(v / 26) / Math.log(84), cut: Math.round, txt: v => String(Math.round(v)) },
    { id: 'vel', name: 'Speed', up: 1, get: (w, l) => Q.vel(w, l), bar: v => .07 + .93 * Math.log(v / 30) / Math.log(34), cut: Math.round, txt: v => Math.round(v) + ' m/s' },
    { id: 'fall', name: 'Drop at 40 m', up: -1, get: (w, l) => Math.max(0, Q.fall(w, l, 40)), bar: v => 1 - Math.sqrt(v / 4.2), cut: v => v < .995 ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10, txt: v => v < .995 ? Math.round(v * 100) + ' cm' : v.toFixed(1) + ' m' },
    { id: 'pace', name: 'Time per shot', up: -1, get: (w, l) => Q.pace(w, l), bar: v => 1 - v / 3.1, cut: v => Math.round(v * 100) / 100, txt: v => v.toFixed(2) + ' s' },
    { id: 'aim', name: 'Steadiness', up: -1, get: (w, l) => Q.spread(w, l), bar: v => 1 - Math.sqrt(v / 2.6), cut: v => Math.round(v * 100) / 100, txt: v => v.toFixed(2) + '°' },
    { id: 'kick', name: 'Recoil', up: -1, get: w => Q.recoil(w), bar: v => 1 - Math.sqrt(v / 190), cut: v => v < 1 ? Math.round(v * 10) / 10 : Math.round(v), txt: v => v ? (v < 1 ? v.toFixed(1) : Math.round(v)) + ' ft-lb' : 'None' },
    { id: 'noise', name: 'Heard from', up: -1, get: w => w.noise, bar: v => 1 - Math.sqrt(v / 212), cut: Math.round, txt: v => Math.round(v) + ' m' }
  ];
  Q.reach = (w, d) => 1 + Math.min(1, d / (w.kind === 'bow' || w.kind === 'crossbow' ? 90 : 220));
  /* points for one hit: the share of health it took, times how close it was to the heart or brain */
  Q.points = (kind, res, share, w, dist, kill, clean, calm) => {
    let p = kind.pts * res.q * Q.reach(w, dist) * Math.min(1, share);
    if (kill) p += kind.pts * .5 * res.q;
    if (kill && clean) p *= 1.25;
    if (kill && calm) p *= 1.1;
    return Math.max(1, Math.round(p));
  };

  /* ---------- end of a hunt ---------- */
  Q.medal = (tour, score) => HM.MEDALS.find(m => score >= tour.marks[m.id]) || null;
  /* hunts with a Master score in a tour, and how many are still missing before the next one opens */
  Q.masters = (p, ix) => p.ranks[HM.TOURS[ix].id].master;
  Q.missing = (p, ix) => Math.max(0, HM.MASTERS - Q.masters(p, ix));
  /* points past the Master score are worth a quarter, so that one huge hunt does not pay for everything */
  Q.payout = (tour, r) => {
    const top = tour.marks.master, base = Math.round((Math.min(r.score, top) + Math.max(0, r.score - top) * .25) * tour.gold), md = Q.medal(tour, r.score), k = 1 + (tour.n - 1) * .75;
    const medal = md ? Math.round(md.bonus * k) : 0, acc = r.shots >= 4 ? Math.round(base * .2 * Math.pow(r.hits / r.shots, 1.5)) : 0;
    const vital = Math.round(r.vitals * 2 * k), party = r.party > 1 ? Math.round((base + medal) * .08 * (r.party - 1)) : 0;
    return { base, medal, acc, vital, party, total: base + medal + acc + vital + party, md };
  };

  /* ---------- cards ---------- */
  /* how many hunts ended with each medal, by tour. Saves from before this was kept only know the best medal of a tour,
     which counts as the first one */
  Q.ranks = (had, medals) => Object.fromEntries(HM.TOURS.map((t, i) => { const q = Object.assign({ bronze: 0, silver: 0, gold: 0, master: 0 }, had && had[t.id]), m = medals && medals[i]; if (!(had && had[t.id]) && m in q) q[m] = 1; return [t.id, q]; }));
  Q.newProfile = (user, name) => ({
    v: 1, user, name: name || 'Hunter ' + (100 + M.hash(user) % 900), made: Date.now(), gold: HM.START_GOLD,
    cards: {}, level: { longbow: 1 }, slots: ['longbow', null], open: 1, best: HM.TOURS.map(() => 0), medals: HM.TOURS.map(() => null), ranks: Q.ranks(),
    stats: { hunts: 0, kills: 0, shots: 0, hits: 0, vitals: 0, hearts: 0, brains: 0, earned: 0, chests: 0, far: 0 },
    book: {}, day: { d: 0, got: [0, 0, 0] }, seen: {}, more: { open: 1, ranks: {} }, set: { sens: 1, vol: .8, music: .5, invert: false, quality: 'auto' }
  });
  /* what a hunter reached in tours 5 to 8, kept a second time. A copy of the game from before those tours knows only four
     and would cut the rest off when it saves, but it leaves this alone */
  Q.keep = p => { p.more = { open: p.open, ranks: Object.fromEntries(HM.TOURS.slice(4).map(t => [t.id, Object.assign({}, p.ranks[t.id])])) }; };
  /* fill gaps so that older saves keep working */
  Q.fixProfile = p => {
    const old = !p.more, far = p.more && typeof p.more === 'object' ? p.more : { open: 1, ranks: {} }, d = Q.newProfile(p.user || 'hunter', p.name), had = Object.assign({}, p.ranks);
    for (const t of HM.TOURS.slice(4)) { const a = had[t.id], b = far.ranks && far.ranks[t.id]; if (b && (!a || (+b.master || 0) > (+a.master || 0))) had[t.id] = b; } p.open = Math.max(p.open | 0, far.open | 0);
    for (const k in d) if (p[k] === undefined || p[k] === null) p[k] = d[k];
    for (const k of ['stats', 'set', 'day']) p[k] = Object.assign({}, d[k], p[k]);
    p.level.longbow = p.level.longbow || 1;
    p.slots = [0, 1].map(i => { const w = p.slots[i]; return w && HM.W[w] && p.level[w] ? w : null; });
    if (!p.slots[0]) { p.slots[0] = p.slots[1] || 'longbow'; if (p.slots[1] === p.slots[0]) p.slots[1] = null; }
    p.open = M.clamp(p.open | 0, 1, HM.TOURS.length);
    p.gold = Math.max(0, Math.round(+p.gold || 0));
    while (p.best.length < HM.TOURS.length) { p.best.push(0); p.medals.push(null); }
    p.ranks = Q.ranks(had, p.medals);
    /* whoever had already mastered Frostpeak when it was the last tour goes straight on to the next one. news: told once, in camp */
    if (old) { p.news = p.stats.hunts ? 1 : 0; if (p.open === 4 && p.ranks.peak.master) { p.open = 5; p.news = 2; } }
    Q.keep(p); return p;
  };
  Q.need = (p, id) => { const lv = p.level[id] || 0; return lv >= HM.MAX_LEVEL ? 0 : HM.RARITY[HM.W[id].rarity].need[lv]; };
  /* gold for the next step: unlocking is free, every upgrade after it costs more than the last */
  Q.cost = (p, id) => { const lv = p.level[id] || 0; return lv >= HM.MAX_LEVEL ? 0 : HM.RARITY[HM.W[id].rarity].gold[lv]; };
  /* a weapon belongs to a tour: it can be found and unlocked once that tour is open */
  Q.found = (p, id) => HM.W[id].tour < p.open;
  Q.carded = (p, id) => { const n = Q.need(p, id); return n > 0 && (p.cards[id] || 0) >= n; };
  Q.ready = (p, id) => Q.found(p, id) && Q.carded(p, id) && p.gold >= Q.cost(p, id);
  /* cards still useful before the weapon is maxed */
  Q.room = (p, id) => { const need = HM.RARITY[HM.W[id].rarity].need, lv = p.level[id] || 0; let n = 0; for (let k = lv; k < HM.MAX_LEVEL; k++) n += need[k]; return Math.max(0, n - (p.cards[id] || 0)); };
  Q.addCards = (p, id, n) => {
    const room = Q.room(p, id), keep = Math.min(room, n), extra = n - keep, gold = extra * HM.RARITY[HM.W[id].rarity].sell;
    p.cards[id] = (p.cards[id] || 0) + keep; p.gold += gold;
    return { id, n, keep, gold };
  };
  Q.levelUp = (p, id) => {
    if (!Q.ready(p, id)) return 0;
    p.cards[id] -= Q.need(p, id); p.gold -= Q.cost(p, id); p.level[id] = (p.level[id] || 0) + 1;
    if (p.level[id] === 1 && !p.slots[1]) p.slots[1] = id;
    return p.level[id];
  };

  /* ---------- chests ---------- */
  /* weapons of one rarity that a hunter with this many open tours can find */
  Q.pool = (rarity, open) => HM.WEAPONS.filter(w => w.rarity === rarity && w.tour < (open || 1));
  Q.rollChest = (chest, rnd, open) => {
    open = open || 1;
    /* each card is its own roll, so a chest can come out all common, or all legendary */
    const ks = ['common', 'rare', 'epic', 'legendary'], n = { common: 0, rare: 0, epic: 0, legendary: 0 }, odds = ks.map(k => [k, chest.odds[k]]);
    for (let i = 0; i < chest.cards; i++) n[M.weighted(rnd, odds)]++;
    /* spread the cards over stacks of different weapons */
    const got = ks.filter(k => n[k] > 0), piles = got.map(() => 1);
    let left = chest.stacks - got.length;
    while (left-- > 0) { let b = -1, bv = 0; got.forEach((k, i) => { const v = n[k] / piles[i], pool = Q.pool(k, open).length; if (piles[i] < Math.min(n[k], pool) && v > bv) { bv = v; b = i; } }); if (b < 0) break; piles[b]++; }
    const out = [];
    got.forEach((k, i) => {
      /* a random order in which weapons from the newest tour tend to come first. Deep into the far tours the old ones step back */
      const fresh = w => { const q = open - 1 - w.tour; return open <= 4 ? q ? 1 : 2.6 : [5, 2.4, 1.3][q] || .6; }, pool = Q.pool(k, open).map(w => ({ id: w.id, o: Math.pow(rnd(), 1 / fresh(w)) })).sort((a, b) => b.o - a.o).map(q => q.id);
      let rest = n[k];
      for (let j = 0; j < piles[i]; j++) { const last = j === piles[i] - 1, c = last ? rest : Math.max(1, Math.min(rest - (piles[i] - 1 - j), Math.round(rest / (piles[i] - j) * (.7 + rnd() * .6)))); out.push({ id: pool[j], n: c }); rest -= c; }
    });
    return out;       /* common first, legendary last */
  };
  Q.openChest = (p, id, rnd) => {
    const c = HM.CHESTS.find(x => x.id === id);
    if (!c || p.gold < c.price) return null;
    p.gold -= c.price; p.stats.chests++;
    return Q.rollChest(c, rnd || Math.random, p.open).map(s => Object.assign(Q.addCards(p, s.id, s.n), { fresh: !p.level[s.id] && (p.cards[s.id] || 0) === s.n }));
  };

  /* ---------- the daily market ---------- */
  Q.day = now => Math.floor((now === undefined ? Date.now() : now) / 864e5);
  Q.nextDay = now => { now = now === undefined ? Date.now() : now; return 864e5 - now % 864e5; };
  /* each slot walks through the weapons of its rarity from the open tours, one a day, so a card never
     shows twice in a row. After the first purchase the day's set stays, even if a new tour opens */
  Q.market = (day, p) => {
    const open = p.day.d === day && p.day.open ? p.day.open : p.open;
    return HM.MARKET.map((m, i) => { const pool = Q.pool(m.rarity, open).filter(w => open <= 4 || w.tour >= open - 3), n = pool.length; return Object.assign({ slot: i, id: pool[(day + i) % n].id }, m); });
  };
  Q.marketLeft = (p, slot, day) => HM.MARKET[slot].stock - (p.day.d === day ? p.day.got[slot] : 0);
  Q.buyMarket = (p, slot, day) => {
    const o = Q.market(day, p)[slot];
    if (p.gold < o.price || Q.marketLeft(p, slot, day) < 1) return null;
    if (p.day.d !== day) p.day = { d: day, got: [0, 0, 0], open: p.open };
    p.gold -= o.price; p.day.got[slot]++;
    return Q.addCards(p, o.id, o.n);
  };

  /* ---------- bank a finished hunt ---------- */
  Q.bank = (p, tourIx, r) => {
    const t = HM.TOURS[tourIx], pay = Q.payout(t, r), s = p.stats, out = Object.assign({}, pay, { unlocked: null, best: false });
    p.gold += pay.total; s.earned += pay.total; s.hunts++; s.kills += r.kills; s.shots += r.shots; s.hits += r.hits; s.vitals += r.vitals; s.hearts += r.hearts; s.brains += r.brains; s.far = Math.max(s.far, Math.round(r.far || 0));
    for (const k of r.bag) { const b = p.book[k.id] = p.book[k.id] || { n: 0, best: 0, far: 0, acc: 0 }; b.n++; b.best = Math.max(b.best, k.pts); b.far = Math.max(b.far, Math.round(k.dist)); b.acc = Math.max(b.acc, Math.round(k.acc * 100)); }
    if (r.score > p.best[tourIx]) { p.best[tourIx] = r.score; out.best = true; }
    const rank = m => m ? HM.MEDALS.length - HM.MEDALS.findIndex(x => x.id === m) : 0;
    if (pay.md) p.ranks[t.id][pay.md.id]++;
    if (pay.md && rank(pay.md.id) > rank(p.medals[tourIx])) p.medals[tourIx] = pay.md.id;
    /* the next tour opens with the last Master hunt it takes, and only for hunters who had this one open themselves */
    if (pay.md && pay.md.id === 'master' && !Q.missing(p, tourIx) && p.open === tourIx + 1 && p.open < HM.TOURS.length) { p.open++; out.unlocked = HM.TOURS[p.open - 1]; }
    Q.keep(p); return out;
  };

  /* ---------- names ---------- */
  Q.cleanUser = s => String(s || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 16);
  Q.cleanName = s => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18);
})(typeof window !== 'undefined' ? window : globalThis);
