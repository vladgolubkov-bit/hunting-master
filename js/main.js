/* Hunting Master: starts everything, runs the frame loop, and moves between camp and hunts. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, Q = HM.rules, V = HM.view, R = HM.R, UI = HM.ui, S = HM.audio, PT = HM.party, I = HM.input, HD = HM.hud;
  const A = HM.app = { beat: 0, beat0: 0, looked: false, plain: false, mode: 'boot', touch: false, chest: null, hunt: null, paused: false };
  const tweens = []; let campWorld, camp, netReady, last = 0, slow = 0, frames = 0, sum = 0, hurt = 0, dim = 0, moodT = 0, fear = 0, calm = 0;
  /* what the music should know: 2 while something charges, 1 while a hunter of hunters creeps up, and the last minute of a hunt */
  const mood = (h, me, dt) => {
    if ((moodT -= dt) > 0) return; moodT = .25; let lv = 0; if (!(me.down > 0) && !A.paused) for (const a of h.animals) { if (a.state === 'dead' || a.state === 'flee') continue; const d = M.dist2(a.x, a.z, me.x, me.z); if (a.state === 'charge' && d < 5600) lv = 2; else if (a.kind.stalk && d < 2100 && lv < 1) lv = 1; }
    if (lv >= fear) { fear = lv; calm = 0; } else if ((calm += .25) > 3.5) { fear = lv; calm = 0; } S.mood(fear, h.left < 60 && !h.scout);
  };
  A.tween = (sec, fn, done) => { tweens.push({ t: 0, sec, fn, done }); };

  /* ---------- quality ---------- */
  const coarse = () => root.matchMedia && root.matchMedia('(pointer: coarse)').matches;
  /* iPhones and iPads report fewer cores than they have, so they are judged by name. pace() still steps down if one struggles */
  const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const autoTier = () => { if (A.plain) return 'low'; const c = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4; return coarse() ? (apple() || (c >= 6 && mem >= 4) ? 'medium' : 'low') : c >= 6 ? 'high' : 'medium'; };
  A.applySettings = again => { const s = HM.save.p.set; S.setVol(s.vol); S.setMusic(s.music); if (again || !A.tiered) { A.tiered = true; const t = s.quality === 'auto' ? autoTier() : s.quality; R.scale = 1; if (R.tier !== t) R.setTier(t); frames = sum = slow = was = 0; tried = ''; A.capped = false; } };
  /* On Auto, a slow device gives up pixels first and then detail for a steady frame rate. A step that does not
     help is taken back, because a phone in low-power mode is held at 30 frames a second whatever it draws */
  let was = 0, tried = '', best = null;
  function pace(ms) {
    if (!HM.save.p || HM.save.p.set.quality !== 'auto' || document.hidden || ms > 250 || A.capped) return; sum += ms; if (++frames < 80) return; const av = sum / frames; frames = sum = 0;
    if (av <= 23) { slow = was = 0; tried = ''; if (av < 13 && R.scale < 1) R.scale = Math.min(1, R.scale + .07); return; }
    if (was) {
      const helped = av < was * .93; was = 0;
      if (!helped) { R.scale = best.scale; if (R.tier !== best.tier) R.setTier(best.tier); if (tried === 'detail' || R.tier === 'low') { A.capped = true; return; } tried = 'pixels'; }
    }
    if (++slow < 2) return; slow = 0; best = { tier: R.tier, scale: R.scale }; was = av;
    if (tried !== 'pixels' && R.scale > .62) R.scale = Math.max(.6, R.scale - .13); else if (R.tier !== 'low') { tried = 'detail'; R.setTier(R.tier === 'high' ? 'medium' : 'low'); } else was = 0;
  }

  /* ---------- new versions ----------
     An open page goes on running the version it was loaded with. So on a website the game reads its own page again now and then.
     When that carries another version number, the new files are fetched in the background, and the next quiet moment in camp is
     used to move over: never in a hunt, and back into the same party. Inside Claude there is no number, because Claude reloads
     the page by itself */
  const MINE = root.HM_VERSION || '', HOME = root.location ? root.location.pathname : '', nap = ms => new Promise(r => setTimeout(r, ms));
  const late = (p, ms) => Promise.race([p, nap(ms).then(() => { throw new Error('too slow'); })]);
  let asked = 0, newer = '', moving = false;
  /* what the page before this one left behind when it moved over */
  const handed = () => { try { const t = root.sessionStorage, b = JSON.parse(t.getItem('hm.back') || 'null'); t.removeItem('hm.back'); return b && Date.now() - b.at < 12e4 ? b : null; } catch (e) { return null; } };
  const back = MINE ? handed() : null;
  /* twice is enough for one version: if the same old page keeps coming back, something else is wrong */
  const tries = v => { const t = HM.store.get('tried'), a = t && t.v === v && Date.now() - t.at < 36e5 ? t.n : 0; return Math.max(a, back && back.v === v ? back.n : 0); };
  A.look = async () => {
    if (!MINE || moving || newer || Date.now() - asked < 2e4) return; asked = Date.now();
    try {
      const a = await late(fetch(HOME + '?t=' + asked, { cache: 'no-store' }), 9000), m = a.ok && /HM_VERSION\s*=\s*'([\w-]+)'/.exec(await a.text()), v = m && m[1]; if (!v || v === MINE || tries(v) >= 2) return;
      /* have all of it at hand first, so that a weak connection cannot leave anyone in between */
      const b = await late(fetch(HOME + '?v=' + v, { cache: 'reload' }), 9000), html = await b.text(); if (!b.ok || !html.includes(`'${v}'`)) return;
      await late(Promise.all([...html.matchAll(/(?:src|href)="((?:js\/|css\/|firebase-config)[^"]+)"/g)].map(async q => { const r = await fetch(q[1]); if (!r.ok) throw new Error(q[1]); await r.arrayBuffer(); })), 3e4); newer = v;
    } catch (e) { /* offline or slow: ask again later */ }
  };
  const quiet = () => { const u = document.getElementById('user'); return A.mode === 'camp' ? !UI.panel && !UI.sheet && !A.chest : A.mode === 'login' && !HM.save.p && !A.signing && !(u && document.activeElement === u && u.value && u.value !== (HM.store.get('last') || '')); };
  /* join: the hunter was about to join a hunt that is under way */
  A.renew = async join => {
    if (moving || !newer) return; const p = HM.save.p, n = tries(newer) + 1, b = { at: Date.now(), v: newer, n, user: p ? HM.save.user : '', panel: p && UI.panel || '', code: p ? PT.code : '', j: PT.j, join: !!join };
    HM.store.set('tried', { v: newer, n, at: b.at }); try { root.sessionStorage.setItem('hm.back', JSON.stringify(b)); } catch (e) { newer = ''; asked = Date.now() + 36e5; if (p) UI.toast('A new version of the game is ready. Reload the page to get it.', 7000); return; }
    moving = true; A.mode = 'load'; UI.close(); ['panel', 'nav', 'top', 'open', 'res', 'login'].forEach(UI.drop); UI.loading('Updating', 'A new version of the game is ready.', p ? 'Your gold and weapons are saved. You will be back in camp in a moment.' : ''); await nap(1300);
    if (p) { for (let i = 0; i < 30 && (HM.save.busy || HM.save.dirty); i++) { await HM.save.flush(); await nap(100); } await Promise.race([PT.leave(), nap(1500)]); }
    try { root.sessionStorage.setItem('hm.back', JSON.stringify(Object.assign(b, { at: Date.now() }))); } catch (e) { /* the first one will do */ } root.location.replace(HOME + '?v=' + newer + root.location.hash);
  };

  /* ---------- signing in ---------- */
  A.signIn = async user => { A.signing = true; try { return await signIn(user); } finally { A.signing = false; } };
  const signIn = async user => { await netReady; const r = await HM.save.open(user); A.tiered = false; A.applySettings(); if (HM.save.where === 'device' && HM.net.kind !== 'local') UI.toast('Could not reach saved profiles. Playing from this device for now.', 5000); if (!r.fresh) HM.save.touch(); return r; };
  A.signOut = async () => { await HM.save.flush(); await PT.leave(); HM.save.close(); A.inParty = false; UI.closeSheet(); ['panel', 'nav', 'top'].forEach(UI.drop); UI.panel = ''; A.mode = 'login'; UI.login(); };
  const hashCode = () => { const m = /party-([a-z]{4})/i.exec(root.location.hash || ''); return m ? m[1] : ''; };
  A.toCamp = async code => {
    A.look(); A.mode = 'camp'; A.chest = null; if (V.at !== 'camp') { V.world(campWorld); V.at = 'camp'; } S.scene('camp'); UI.camp();
    if (!A.inParty) { A.inParty = true; const c = code || hashCode(); await A.enterParty(c, true); if (!code && HM.save.p.stats.hunts === 0 && HM.save.p.stats.chests === 0) UI.toast(`You start with ${HM.START_GOLD} gold. That buys your first chest.`, 5200); } else { PT.st = 'camp'; PT.w = HM.save.p.slots[0]; PT.share(); PT.advert(); UI.refresh(); }
    const p = HM.save.p; if (p && p.news) { const two = p.news === 2; p.news = 0; HM.save.touch(); setTimeout(() => { if (A.mode === 'camp') UI.toast(two ? 'Four new tours are here. You had already mastered Frostpeak, so Sunfire Savanna is open.' : 'Four new tours are here. You can scout them before they open.', 8000); }, 1600); }
  };
  A.enterParty = async (code, first) => { const want = PT.cleanCode(code), own = want && want === HM.store.get('party'), r = await PT.enter(code); if (r === 'full') { UI.toast('That party already has four hunters.'); await PT.enter(''); } else if (want && r === 'ok') { const l = PT.list(); if (l.length > 1) UI.toast(`You joined ${l[0].name}'s party`); else if (!own) UI.toast('Nobody is in that party right now. You are leading it.'); } if (!first && !want) UI.toast('You are in a party of your own.'); HM.net.link(PT.code); if (A.mode === 'camp') { UI.camp(); if (UI.panel === 'party') UI.open('party', true); } };

  /* ---------- hunts ---------- */
  const frame2 = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
  /* Shaping an animal takes a moment. Every kind that a tour can bring is made before the hunt begins, so that no pack that turns up later makes the picture stop:
     in the camp a little at a time, for the tour that was played last or opened last, and whatever is missing while the tour loads */
  const kindsOf = ix => HM.KINDS.filter(k => k.tour === ix).map(k => k.id); let ahead = null, aheadOf = -1, rest = 0;
  const prepare = dt => { const p = HM.save.p; if (!p || dt > .06) return; const ix = A.last === undefined ? p.open - 1 : A.last; if (ix !== aheadOf) { aheadOf = ix; ahead = HM.fauna.prepare(kindsOf(Math.min(7, ix))); rest = 2.5; } if (ahead && (rest -= dt) <= 0) { rest = .12; if (ahead.next().done) ahead = null; } };
  A.startHunt = ix => { if (A.mode !== 'camp' || !PT.leads() || PT.running() || HM.save.p.open <= ix) return; if (newer) { A.renew(); return; } A.launch(ix, Math.floor(Math.random() * 1e9), 'h' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), false); };
  /* a walk through a tour that is still shut: two minutes, alone, and nothing that happens there counts */
  A.scout = ix => { if (A.mode !== 'camp' || !HM.TOURS[ix] || HM.save.p.open > ix) return; if (newer) { A.renew(); return; } A.launch(ix, Math.floor(Math.random() * 1e9), '', false, true); };
  A.joinHunt = () => { const r = PT.running(); if (!r || A.mode !== 'camp') { UI.toast('That hunt is over.'); return; } if (newer) { A.renew(true); return; } A.launch(r.ix, +r.seed || 1, r.id, true); };
  A.launch = async (ix, seed, id, join, scout) => {
    A.mode = 'load'; UI.close(); ['panel', 'nav', 'top', 'open'].forEach(UI.drop); if (!A.touch) I.lock(); const T = HM.TOURS[ix]; S.wake(); S.horn(); UI.loading(T.name, T.place, T.story); await frame2(); A.last = ix;
    { let t = performance.now(); for (const g = HM.fauna.prepare(kindsOf(ix)); !g.next().done;) if (performance.now() - t > 400) { await new Promise(r => setTimeout(r, 0)); t = performance.now(); } }
    const p = HM.save.p, w = A.worlds[T.id] || (A.worlds[T.id] = new HM.World(T.id)); V.world(w); V.at = T.id;
    const mates = PT.list().length - 1, h = new HM.Hunt({ tour: T, ix, world: w, seed: (seed ^ (join ? Date.now() : 0)) >>> 0, host: !join, meId: PT.id(), size: 1, spot: join ? 1 + mates % 3 : 0, loadout: p.slots.map(s => s && { id: s, lv: p.level[s] || 1 }) });
    A.hunt = h; V.flag = null; h.stat.party = 1; V.watch(h); wire(h); if (scout) { h.scout = true; h.left = Math.min(h.left, 120); } else { PT.begun(h, ix, seed, id, join); PT.advert(); } S.scene(T.id); S.arm(h.me.guns.map(g => g.w)); I.reset(); A.paused = false; hurt = 0; HD.show(h, A.touch); A.mode = 'hunt'; last = 0; R.scale = Math.min(R.scale, 1);
    V.huntFrame(h, .016, h.others, {}); UI.loaded(); HD.say(scout ? 'Scouting. Two minutes to look around. Nothing you do here counts.' : `${T.name}. Main target: ${T.main.toLowerCase()}.`, scout ? 5600 : 3200);
    if (p.stats.hunts === 0) { const t = A.touch; [t ? 'Left thumb walks. Right thumb looks around.' : 'W A S D to walk, mouse to look, C to crouch.', t ? 'Hold the crosshair button to draw, slide to aim, let go to shoot.' : 'Hold the left mouse button to draw. Let go to shoot.', t ? 'To keep the arrow, slide to the small button in the bottom right corner and let go.' : 'The right mouse button puts a drawn arrow back.', 'Arrows drop. The farther the animal, the higher you aim.', 'Crouch to get closer. Animals see and hear you less.', 'Aim just behind the front leg. That is the heart.', t ? 'The map button shows where you are. Tap the map to mark a spot.' : 'M opens the map. F marks the spot you aim at.'].forEach(m => HD.say(m, 5200)); }
    { const k = A.touch ? 'gun' : 'mouse'; if (!p.seen[k] && h.me.guns.some(g => g.w.kind !== 'bow')) { p.seen[k] = 1; HM.save.touch(); HD.say(A.touch ? 'Guns and crossbows work like a bow. Hold the crosshair button to look down the sights, let go to shoot.' : 'With a gun or crossbow, hold the right mouse button to zoom in. Click the left button to shoot.', 6000); } }
  };
  const DIR = ['north', 'northwest', 'west', 'southwest', 'south', 'southeast', 'east', 'northeast'];
  const where = (h, x, z) => DIR[((Math.round(Math.atan2(x - h.me.x, z - h.me.z) / (Math.PI / 4)) % 8) + 8) % 8].replace('west', 'WEST').replace('east', 'west').replace('WEST', 'east');
  /* how heavy an animal is beside a deer */
  const heft = a => Math.cbrt(a.kind.hp / 105);
  /* sounds and messages for what happens in the hunt */
  function wire(h) {
    const e = h.ev, me = h.me;
    e.on('draw', g => S.draw(g.w)); e.on('full', () => S.full()); e.on('relax', () => S.relax()); e.on('reload', g => S.reload(g.w, g.lv)); e.on('empty', () => { S.empty(h.gun.w); HD.say(h.gun.w.kind === 'bow' ? 'Out of arrows. Walk over the glowing ones to pick them up.' : 'Out of ammo.', 2600); }); e.on('swap', () => S.swap()); e.on('pickup', () => S.pickup());
    e.on('fire', o => { S.fire(o.W, o.mine, o.x, o.z, o.g ? o.g.lv : 1); }); e.on('impact', o => S.impact(o.kind, o.x, o.z, o.W)); e.on('step', s => { S.step(s.surf, s.v, s.c); foot = -foot; if (s.v < 6) V.boot(s.x, s.z, A.hunt.me.yaw, foot, s.v); });
    e.on('brush', o => { S.brush(o.hard, o.v); const s = HM.save.p.seen; if (o.run && !s.brush) { s.brush = 1; HM.save.touch(); HD.say('Bushes and cacti slow you down. Go around them to keep your speed.', 4600); } });
    e.on('strike', o => { S.strike(o.res, o.kill, o.h.x, o.h.z); HD.hit(o.res.crit ? '#ffc64d' : o.res.vital ? '#9be7ff' : '#ffffff'); HD.pop(o.res.name, o.res.crit ? 'big' : o.res.vital ? 'mid' : '', `+${HM.fmt(o.pts)}${o.kill ? (o.clean ? ', one shot' : '') : o.res.vital ? ', it is badly hurt' : ''}`); HD.report(o); });
    e.on('bled', o => { HD.pop(`${o.a.kind.name} went down`, 'mid', `+${HM.fmt(o.pts)}`); S.strike({ vital: true }, true, me.x, me.z); });
    e.on('kill', o => { const l = PT.list().find(q => q.me); if (PT.mates().length) HD.feed('You', l ? l.color : '#ff6a1a', `took ${HM.one(o.a.kind)}, ${Math.round(o.dist)} m`); if (o.a.kind.role === 'rare' || o.a.kind.role === 'legend') { S.rare(); HD.say(`${o.a.kind.name} taken. That is a rare one.`, 3600, true); } });
    /* every animal calls the way its kind does: at ease, on seeing you, on running, on charging and when it is hit */
    e.on('voice', a => { const id = a.kind.id; if (!S.can(id, 'idle')) return; S.voice(a, id === 'buck' && Math.random() < .25 ? 'wheeze' : 'idle'); if (M.dist2(a.x, a.z, me.x, me.z) < 19000 && a.kind.role !== 'critter') HD.mark(a.x, a.z, '#ffe9a8', 3.4); });
    e.on('alert', a => { if (Math.random() < .6) S.voice(a, 'alert'); });
    e.on('react', a => { const id = a.kind.id; if (a.state === 'fly') S.voice(a, 'flush'); else if (a.state === 'charge') { S.voice(a, S.can(id, 'charge') ? 'charge' : 'alarm'); if (M.dist2(a.x, a.z, me.x, me.z) < 2500) HD.say(`${a.kind.name} is charging`, 1800, true); } else if (!a.hurt && Math.random() < .75) S.voice(a, 'alarm', Math.random() * .2); });
    e.on('strike', o => { if (!o.kill && o.a.state !== 'charge') S.voice(o.a, 'hurt', .09); }); e.on('lunge', a => S.voice(a, 'lunge'));
    e.on('fall', a => setTimeout(() => { if (A.hunt === h) S.fall(a.x, a.z, heft(a), h.w.surface(a.x, a.z)); }, a.alt > 1 ? 900 : 430));
    e.on('rare', a => { S.rare(); HD.say(`${HM.herd(a.kind)} spotted to the ${where(h, a.x, a.z)}`, 4600, true); HD.mark(a.x, a.z, a.kind.role === 'legend' ? '#ffb629' : '#4fa9ea', 16, true); });
    e.on('hurt', o => { hurt = 1; S.hurt(); }); e.on('down', o => { S.down(); HD.say(`Knocked out${o.loss ? `. You lose ${HM.fmt(o.loss)} points` : ''}. Waking up at the trailhead.`, 4600, true); }); e.on('up', () => HD.say('Back on your feet.', 1800));
    /* the land and what lives on it */
    const once = (k, text, ms) => { const s = HM.save.p.seen; if (s[k]) return; s[k] = 1; HM.save.touch(); HD.say(text, ms || 5200); };
    e.on('near', a => { S.voice(a, S.can(a.kind.id, 'growl') ? 'growl' : 'idle'); once('stalk', 'Something is following you. Turn around and it stops.', 5600); });
    e.on('bluff', a => { S.voice(a, 'charge'); if (M.dist2(a.x, a.z, me.x, me.z) < 3600) { V.shake = Math.max(V.shake, .55); HD.say('That was a warning. Back away.', 3000, true); } });
    e.on('roar', a => { S.voice(a, 'roar'); V.shake = 1; HD.say(`${a.kind.name} has found you`, 3600, true); HD.mark(a.x, a.z, '#ffb629', 12, true); });
    e.on('quake', () => { V.shake = 1; S.rumble(); once('quake', 'The ground shakes now and then, and the herds bolt. Be ready for it.'); });
    e.on('gust', () => { S.gust(); HD.say('A blizzard rolls in. You see little, and so do they.', 4200); });
    e.on('geyser', v => { if (M.dist2(v.x, v.z, me.x, me.z) < 8100) S.geyser(v.x, v.z); });
    e.on('burn', lava => { hurt = 1; S.sizzle(); HD.say(lava ? 'Lava! Get away from it.' : 'Boiling water! Step back.', 1800, true); });
    e.on('venom', () => HD.say('Poisoned. It wears off in a few seconds.', 3400, true));
    e.on('edge', () => HD.say('This is the edge of the hunting ground.', 2400)); e.on('out', () => { HD.say('You climb out between the rocks.', 2400); dim = 1; }); e.on('over', () => { S.horn(); setTimeout(() => { if (A.hunt === h) A.endHunt(false); }, 1500); });
  }
  A.pause = () => { if (A.mode !== 'hunt' || A.paused) return; A.paused = true; I.drop(); I.keys = {}; I.unlock(); UI.pause(PT.mates().length > 0); };
  A.resume = () => { A.paused = false; last = 0; I.drop(); if (!A.touch) I.lock(); };
  A.endHunt = () => {
    const h = A.hunt; if (!h || A.mode !== 'hunt') return; h.over = true; A.look(); I.unlock(); A.mode = 'results'; A.paused = false; UI.closeSheet();
    if (h.scout) { HD.hide(); A.hunt = null; V.world(campWorld); V.at = 'camp'; A.toCamp(); UI.open('tours'); UI.at('tours', h.ix); return; }
    const l = PT.list(), me = l.find(q => q.me), rows = [{ name: PT.name, color: me ? me.color : '#ff6a1a', score: h.stat.score }].concat(Object.values(h.others).map(o => ({ name: o.name, color: o.color, score: o.score }))).sort((a, b) => b.score - a.score);
    const pay = Q.bank(HM.save.p, h.ix, h.stat); HM.save.touch(); PT.ended(); HD.hide(); A.hunt = null; V.world(campWorld); V.at = 'camp'; S.scene('camp'); UI.results(h.tour, h.stat, pay, rows);
  };

  /* ---------- party news ---------- */
  function party() {
    let seen = '', names = {};
    PT.ev.on('peers', () => {
      const l = PT.list(), now = {}; l.forEach(q => { if (!q.me) now[q.id] = q.name; }); for (const id in now) if (!names[id] && !PT.moving && A.mode !== 'load' && HM.save.p) { if (A.mode === 'camp') { UI.toast(`${now[id]} joined the party`); S.pingS(); } } names = now;
      const r = PT.running(); if (r && r.id !== seen && A.mode === 'camp') { seen = r.id; const who = l.find(q => q.s && q.s.H && q.s.H.id === r.id), fresh = r.left > HM.TOURS[r.ix].time - 12; S.horn(); UI.toast(`${who ? who.name : 'Your party'} is hunting in ${HM.TOURS[r.ix].name}`); if (fresh) setTimeout(() => { if (A.mode === 'camp' && !UI.panel && !A.chest && !UI.sheet && PT.running()) A.joinHunt(); }, 2600); }
      const key = l.map(q => q.id + q.name + q.st + q.w).join() + (r ? r.id : ''); if (key !== A.pkey) { A.pkey = key; UI.refresh(); }
    });
    PT.ev.on('open', () => { const k = PT.open.map(o => o.code + o.c + o.st).join(); if (k !== A.okey) { A.okey = k; UI.refresh(); } });
    PT.ev.on('lost', () => { UI.toast('Lost touch with the party. Your hunt goes on alone.'); }); PT.ev.on('left', o => { if (A.mode === 'hunt') HD.feed(o.name || 'A hunter', o.color || '#fff', 'left the hunt'); });
    PT.ev.on('kill', o => { const q = PT.list().find(x => x.id === o.id); if (A.mode === 'hunt') HD.feed(o.name, q ? q.color : '#fff', `took ${HM.one(o.kind)}${o.shot ? ', ' + o.shot.toLowerCase() : ''}, ${Math.round(o.dist)} m`); });
    PT.ev.on('hit', o => { const a = o.a; if (a.state !== 'dead' && a.state !== 'charge') S.voice(a, 'hurt', .09); V.puff('fur', a.x, a.y + a.m.top * a.m.s * .6, a.z, { c: [.5, .4, .3], k: .9 }); }); PT.ev.on('ping', o => { const q = PT.list().find(x => x.id === o.id), c = q ? q.color : '#ffffff'; V.ping(o.x, o.y, o.z, c); HD.mark(o.x, o.z, c, 7, true); HD.spot(o.x, o.z, c); S.pingS(); HD.feed(o.name, c, 'marked a spot'); });
  }
  /* a mark stays until the hunter gets there or sets another. The party sees it too */
  function mark(h, x, z) { const y = h.w.ground(x, z), me = PT.list().find(q => q.me), c = me ? me.color : '#ff6a1a'; HD.flag = V.flag = { x, y, z, c }; V.ping(x, y, z, c); S.pingS(); PT.say('p', [+x.toFixed(1), +y.toFixed(1), +z.toFixed(1)]); }
  function ping(h) { const e = h.eye(), d = h.aimDir(), hit = h.w.trace(e, [e[0] + d[0] * 220, e[1] + d[1] * 220, e[2] + d[2] * 220]), p = hit || { x: e[0] + d[0] * 60, z: e[2] + d[2] * 60 }; mark(h, p.x, p.z); }

  /* which of the four hunters this one is, by the colour the party gave out */
  const mine = l => { const q = l.find(q => q.me); V.me = q ? Math.max(0, HM.PLAYER_COLORS.indexOf(q.color)) : 0; };
  let beat = 0, foot = 1;

  /* ---------- the loop ---------- */
  function loop(now) {
    requestAnimationFrame(loop); const ms = last ? now - last : 16; last = now; const real = Math.min(.25, ms / 1000), dt = Math.min(.05, real); pace(ms);
    for (let i = tweens.length - 1; i >= 0; i--) { const t = tweens[i]; t.t += real; t.fn(Math.min(1, t.t / t.sec)); if (t.t >= t.sec) { tweens.splice(i, 1); if (t.done) t.done(); } }
    if (HM.save.p) PT.update(real); if (newer && !moving && quiet()) A.renew(); hurt = Math.max(0, hurt - dt * 1.4);
    if (A.mode === 'hunt' && A.hunt) {
      const h = A.hunt, co = PT.mates().length > 0, inp = A.paused ? { mx: 0, mz: 0, dx: 0, dy: 0, crouch: I.crouch, cancel: true } : I.read(dt);
      if (inp.ping) ping(h); if (inp.mark) mark(h, inp.mark[0], inp.mark[1]); if (V.flag && M.dist2(V.flag.x, V.flag.z, h.me.x, h.me.z) < 16) HD.flag = V.flag = null;
      if (!A.paused || co) { let left = co ? real : dt; while (left > .0001) { const q = Math.min(.034, left); h.step(q, inp); left -= q; inp.dx = inp.dy = 0; inp.swap = inp.reload = inp.cancel = false; } }
      if (A.mode !== 'hunt') return; if (++beat % 40 === 1) mine(PT.list()); const me = h.me; S.ear = { x: me.x, z: me.z, yaw: me.yaw }; mood(h, me, dt); for (const a of h.animals) if ((a.state === 'flee' || a.state === 'charge' || (a.m.s > 2.3 && a.v > .6 && a.state !== 'dead')) && !a.m.bird && a.kind.role !== 'critter') { a.hf = (a.hf || 0) + a.v * dt; if (a.hf > (a.m.s > 2.3 ? 3.4 : 2.1)) { a.hf = 0; S.hooves(a.x, a.z, a.v, heft(a) * (a.kind.prowl && a.m.s < 2 ? .7 : 1), h.w.surface(a.x, a.z)); if (a.m.s > 1.8) V.shake = Math.max(V.shake, .42 * M.sat(1 - Math.sqrt(M.dist2(a.x, a.z, me.x, me.z)) / 42) * M.sat(a.m.s / 3)); } }
      dim = M.damp(dim, A.paused ? .45 : 0, 10, dt); V.huntFrame(h, dt, h.others, { hurt: Math.max(hurt * .8, me.down > 0 ? .7 : (1 - me.hp / 100) * .35), dim: dim + (me.down > 0 ? .3 : 0) }); HD.frame(h, dt, h.others);
    } else if (V.at === 'camp' && camp) {
      camp.step(dt); S.ear = { x: 0, z: -24, yaw: 0 }; const l = HM.save.p && A.mode !== 'login' ? PT.list().filter(q => q.st !== 'hunt').slice(0, 4) : []; if (HM.save.p && !l.length && A.mode === 'camp') l.push({ id: 'me', w: HM.save.p.slots[0], color: HM.PLAYER_COLORS[0] });
      dim = M.damp(dim, A.chest ? .1 : UI.panel ? .3 : 0, 7, dt); V.campFrame(camp, dt, l, A.chest ? 'chest' : A.mode, A.chest, { dim }); if (!A.looked && ++A.beat0 === 2) R.sick(); if (!A.looked && A.beat0 > 6) { A.looked = true; if (R.sick() && R.tier !== 'low') { A.plain = true; R.setTier('low'); } } if (A.mode === 'camp' && !A.chest && ++A.beat % 5 === 0) UI.idle(); if (A.mode === 'camp' && !A.chest) prepare(dt);
    }
  }

  /* ---------- start ---------- */
  /* after moving to a new version: the same hunter, in the same party, where they were */
  async function home() {
    await A.signIn(back.user); if (back.code) PT.keep = { code: back.code, j: +back.j || 0 }; await A.toCamp(back.code); if (MINE === back.v) UI.toast('The game is up to date.', 3600);
    if (back.join) { for (let i = 0; i < 30 && !PT.running(); i++) await nap(200); if (PT.running() && A.mode === 'camp') { A.joinHunt(); return; } }
    if (back.panel && A.mode === 'camp' && !UI.panel) UI.open(back.panel);
  }
  A.boot = async () => {
    const msg = document.getElementById('bootmsg'), bar = document.getElementById('bootbar'), say = (t, k) => { msg.textContent = t; bar.style.width = k + '%'; }; A.touch = !!coarse(); A.worlds = {};
    if (MINE && /[?&]v=/.test(root.location.search)) try { root.history.replaceState(null, '', HOME + root.location.hash); } catch (e) { /* only for looks */ }
    await frame2(); R.tier = autoTier(); let ok = false; try { ok = R.init(document.getElementById('gl')); } catch (e) { console.error(e); } if (!ok) { say('This browser cannot draw the 3D hunt. Try a current version of Chrome, Safari, Edge or Firefox.', 0); return; }
    R.gl.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); HM.save.flush(); document.body.insertAdjacentHTML('beforeend', '<div class="load"><h2>The picture was lost</h2><p>Your phone needed the memory. Your progress is saved.</p><button class="btn" onclick="location.reload()">Reload</button></div>'); });
    say('Lighting the campfire', 35); await frame2(); V.init(); campWorld = new HM.World('camp'); say('Waking the animals', 65); await frame2(); V.world(campWorld); V.at = 'camp'; camp = new HM.Hunt({ tour: V.CAMP_TOUR, world: campWorld, seed: 3, camp: true }); for (let i = 0; i < 240; i++) camp.step(1 / 20); HM.hunters.body(HM.hunters.LOOKS[0], true); say('Ready', 100);
    netReady = HM.makeNet().then(n => { PT.begin(); n.onLate = () => { if (A.inParty && PT.solo && A.mode === 'camp') A.enterParty(hashCode(), true); }; });
    HM.save.ev.on('found', () => { UI.toast('Found your saved profile'); A.applySettings(); PT.name = HM.save.p.name; PT.w = HM.save.p.slots[0]; UI.refresh(); }); UI.init(); I.init(document.getElementById('gl')); party(); UI.warm(); A.mode = 'login'; requestAnimationFrame(loop); S.scene('camp');
    const b = document.getElementById('boot'), lift = () => { b.style.opacity = 0; setTimeout(() => b.remove(), 520); }; if (back && back.user) { msg.textContent = 'Back to camp'; home().catch(e => { console.error(e); if (!HM.save.p) { A.mode = 'login'; UI.login(); } }).then(lift); } else { UI.login(); lift(); }
    addEventListener('pagehide', () => { HM.save.flush(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { HM.save.flush(); S.stop(); if (A.mode === 'hunt' && !PT.mates().length) A.pause(); } else { if (S.on) S.wake(); if (A.mode !== 'hunt') A.look(); } });
    A.look(); if (MINE) setInterval(() => { if (!document.hidden && A.mode !== 'hunt' && A.mode !== 'load') A.look(); }, 12e4);
    addEventListener('hashchange', () => { const c = hashCode(); if (c && HM.save.p && A.mode === 'camp' && PT.cleanCode(c) !== PT.code) A.enterParty(c); });
    /* a new version of a Claude artifact reloads the page: sign straight back in */
    const hot = root.claude && root.claude.hot; if (hot && hot.snapshot) { hot.snapshot(() => ({ user: HM.save.user || '' })); const back = async d => { if (d && d.user && A.mode === 'login' && !HM.save.p) { await A.signIn(d.user); A.toCamp(); } }; if (hot.ready) hot.ready(back); else back(hot.data); }
  };
  A.boot();
})(typeof window !== 'undefined' ? window : globalThis);
