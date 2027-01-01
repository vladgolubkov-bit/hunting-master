/* Hunting Master: where profiles are saved and how hunters find each other.
   Three ways to run, chosen by itself:
     claude    inside a Claude artifact: its database and live room
     firebase  on GitHub Pages or any site, once firebase-config.js is filled in
     local     neither: saves on this device, co-op only between tabs of one browser */
(function (root) {
  'use strict';
  const HM = root.HM;
  const FB = 'https://www.gstatic.com/firebasejs/12.11.0/';
  const wait = (p, ms, or) => Promise.race([p, new Promise(r => setTimeout(() => r(or), ms))]);
  const clone = o => JSON.parse(JSON.stringify(o));
  const store = {
    get(k) { try { return JSON.parse(root.localStorage.getItem('hm.' + k)); } catch (e) { return null; } },
    set(k, v) { try { root.localStorage.setItem('hm.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  HM.store = store;

  /* ---------------- inside Claude ----------------
     Everyone with the page open shares one live room. Each hunter's presence there holds
     ad (the open party they lead), pc (the party they are in) and s (their shared state). */
  class ClaudeNet {
    constructor() { this.kind = 'claude'; this.id = null; this.room = null; this.db = null; this.code = null; this.cb = () => { }; this.lob = () => { }; this.ro = false; }
    async start() {
      const use = n => root.claude.use(n).catch(() => null), late = (p, f) => p.then(v => { if (v) f(v); return v; });
      const a = late(use('db'), v => { this.db = v; }), b = late(use('room'), v => { this.room = v; this.watch(); if (this.onLate) this.onLate(); });
      await wait(a, 7000, null); this.roomReady = b; return this;
    }
    async load(user) {
      if (!this.db) return { ok: false };
      try { const s = await wait(this.db.doc('profiles/' + user).get(), 9000, null); if (!s) return { ok: false }; if (s.exists) return { ok: true, data: clone(s.data()) }; return { ok: !s.metadata.fromCache, data: null }; } catch (e) { return { ok: false }; }
    }
    async save(user, data) { if (!this.db || this.ro) return false; try { await this.db.doc('profiles/' + user).set(data); return true; } catch (e) { if (e && e.code === 'invalid_argument') this.ro = true; return false; } }
    canPlay() { return !!this.room; }
    watch() {
      this.room.onPeers(c => { this.lob(c.peers.filter(p => !p.sameTab && p.presence && p.presence.ad && p.presence.ad.code).map(p => p.presence.ad)); this.feed(c.peers); }, () => { this.room = null; this.lob([]); if (this.code) { this.code = null; this.cb(null); } });
      if (this.ad) this.advertise(this.ad);
    }
    feed(peers) { if (!this.code) return; const m = {}; for (const p of peers) { if (p.sameTab) this.id = p.peer; if (p.kind !== 'viewer' || (!p.sameTab && p.presence.pc !== this.code)) continue; m[p.peer] = { s: p.presence.s, at: p.updatedAt, me: p.sameTab }; } this.cb(m); }
    put(o) { if (this.room) this.room.presence(o).catch(() => { }); }
    advertise(info) { this.ad = info; this.put({ ad: info || null }); }
    async join(code) {
      if (!this.room) await wait(this.roomReady || Promise.resolve(), 6000); if (!this.room) return false;
      this.code = code; this.put({ pc: code, s: null }); for (let i = 0; i < 60; i++) { const me = this.room && this.room.peers().find(p => p.sameTab); if (me) { this.id = me.peer; break; } await new Promise(r => setTimeout(r, 50)); }
      await new Promise(r => setTimeout(r, 900)); if (!this.room) return false; this.feed(this.room.peers()); return true;
    }
    async leave() { this.code = null; this.put({ pc: null, s: null }); }
    /* presence holds 4 KiB: drop the oldest news first, then the farthest-listed animals */
    send(s) { if (!this.room || !this.code) return; const size = () => new TextEncoder().encode(JSON.stringify(s)).length; for (let i = 0; i < 12 && size() > 3800; i++) { if (s.e.length > 4) s.e = s.e.slice(4); else if (s.H) s.H.a = s.H.a.slice(0, Math.floor(s.H.a.length * .85)); else break; } this.put({ s }); }
    get rate() { return 12; }
    link(code) { try { root.location.hash = 'party-' + code.toLowerCase(); } catch (e) { /* fine without */ } return null; }
  }

  /* ---------------- Firebase Realtime Database ---------------- */
  const RULES = 'Firebase refused access. Turn on Anonymous sign-in and publish the rules from database.rules.json.';
  class FireNet {
    constructor(cfg) { this.kind = 'firebase'; this.cfg = cfg; this.id = null; this.cb = () => { }; this.lob = () => { }; this.peers = {}; this.off = []; this.problem = ''; }
    async start() {
      try {
        const [app, auth, d] = await Promise.all(['app', 'auth', 'database'].map(n => import(FB + 'firebase-' + n + '.js')));
        const a = app.initializeApp(this.cfg); let uid = '';
        try { uid = (await auth.signInAnonymously(auth.getAuth(a))).user.uid; } catch (e) { this.problem = 'Turn on Anonymous sign-in in Firebase Authentication.'; }
        this.d = d; this.db = d.getDatabase(a); this.id = (uid || 'x' + Math.random().toString(36).slice(2, 12)) + '_' + Math.random().toString(36).slice(2, 6);
        this.skew = 0; d.onValue(d.ref(this.db, '.info/serverTimeOffset'), s => { this.skew = +s.val() || 0; });
        d.onValue(d.ref(this.db, 'hm/lobby'), s => { const v = s.val() || {}, now = Date.now() + this.skew; this.lob(Object.values(v).filter(x => x && x.code && Math.abs(now - (x.at || 0)) < 9e4)); }, e => { this.problem = this.problem || RULES; this.lob([]); });
        /* after a dropped connection the server has already cleared this hunter: ask it to do so again next time */
        d.onValue(d.ref(this.db, '.info/connected'), s => { if (!s.val()) return; if (this.mine) d.onDisconnect(this.mine).remove(); if (this.adCode) d.onDisconnect(this.ref('lobby/' + this.adCode)).remove(); });
      } catch (e) { this.problem = 'Firebase did not load: ' + (e && e.message || e); this.db = null; }
      if (this.problem && root.console) console.warn('Hunting Master: ' + this.problem);
      return this;
    }
    ref(p) { return this.d.ref(this.db, 'hm/' + p); }
    /* a refused write means that the rules or the sign-in method are not set up yet: the party panel says so */
    refused(e) { if (!this.problem && /permission/i.test((e && (e.code || e.message)) || '')) { this.problem = RULES; if (root.console) console.warn('Hunting Master: ' + RULES); } return false; }
    async load(user) { if (!this.db) return { ok: false }; try { const s = await wait(this.d.get(this.ref('profiles/' + user)), 9000, null); if (!s) return { ok: false }; const v = s.val(); return { ok: true, data: v && v.json ? JSON.parse(v.json) : null }; } catch (e) { this.problem = this.problem || RULES; return { ok: false }; } }
    async save(user, data) { if (!this.db) return false; try { await this.d.set(this.ref('profiles/' + user), { json: JSON.stringify(data), at: this.d.serverTimestamp() }); return true; } catch (e) { return this.refused(e); } }
    canPlay() { return !!this.db; }
    advertise(info) { if (!this.db) return; const c = this.adCode; if (c && (!info || info.code !== c)) { this.d.remove(this.ref('lobby/' + c)).catch(() => { }); this.adCode = null; } if (info) { const r = this.ref('lobby/' + info.code); if (this.adCode !== info.code) { this.d.onDisconnect(r).remove(); this.adCode = info.code; } this.d.set(r, Object.assign({}, info, { at: this.d.serverTimestamp() })).catch(e => this.refused(e)); } }
    async join(code) {
      if (!this.db) return false; await this.leave(); const d = this.d, path = 'rooms/' + code, base = this.ref(path); this.path = path; this.peers = {};
      const put = s => { const v = s.val(), id = s.key; if (!v || !v.s) return; const old = this.peers[id]; if (old && old.raw === v.s) return; if (!old && Math.abs(Date.now() + this.skew - v.t) > 25000) return; try { this.peers[id] = { s: JSON.parse(v.s), raw: v.s, at: Date.now(), me: id === this.id }; } catch (e) { return; } this.push(); };
      this.off = [d.onChildAdded(base, put), d.onChildChanged(base, put), d.onChildRemoved(base, s => { delete this.peers[s.key]; this.push(); })];
      this.mine = this.ref(path + '/' + this.id); d.onDisconnect(this.mine).remove(); await new Promise(r => setTimeout(r, 900)); this.push(); return true;
    }
    push() { this.cb(this.peers); }
    async leave() { this.off.forEach(f => f()); this.off = []; const m = this.mine; this.mine = null; this.peers = {}; if (m) { try { await this.d.remove(m); } catch (e) { /* offline */ } } }
    send(s) { if (!this.mine) return; const j = JSON.stringify(s); if (this.busy) { this.next = j; return; } this.busy = true; const go = x => this.d.set(this.mine, { s: x, t: this.d.serverTimestamp() }).catch(e => this.refused(e)).then(() => { const n = this.next; this.next = null; if (n && this.mine) go(n); else this.busy = false; }); go(j); }
    get rate() { return 9; }
    link(code) { return root.location.origin + root.location.pathname + '#party-' + code.toLowerCase(); }
  }

  /* ---------------- this browser only ---------------- */
  class LocalNet {
    constructor() { this.kind = 'local'; this.id = 'p' + Math.random().toString(36).slice(2, 10); this.cb = () => { }; this.lob = () => { }; this.peers = {}; this.ads = {}; this.ch = null; }
    async start() {
      if (typeof root.BroadcastChannel === 'function') try { this.ch = new root.BroadcastChannel('hunting-master'); this.ch.onmessage = e => this.hear(e.data); } catch (e) { /* no channel */ }
      setInterval(() => { const now = Date.now(); let a = false; for (const k in this.ads) if (now - this.ads[k].t > 6000) { delete this.ads[k]; a = true; } for (const k in this.peers) if (!this.peers[k].me && now - this.peers[k].at > 9000) { delete this.peers[k]; this.cb(this.peers); } if (a) this.tell(); if (this.ad) this.say({ k: 'ad', ad: this.ad }); }, 2000);
      if (root.addEventListener) root.addEventListener('pagehide', () => this.say({ k: 'bye' })); return this;
    }
    say(m) { m.id = this.id; m.code = m.code || this.code; if (this.ch) this.ch.postMessage(m); }
    tell() { this.lob(Object.values(this.ads).map(a => a.ad)); }
    hear(m) { if (!m || m.id === this.id) return; if (m.k === 'ad') { if (m.ad) this.ads[m.id] = { ad: m.ad, t: Date.now() }; else delete this.ads[m.id]; this.tell(); } else if (m.k === 'bye') { delete this.ads[m.id]; this.tell(); if (this.peers[m.id]) { delete this.peers[m.id]; this.cb(this.peers); } } else if (m.k === 's' && m.code === this.code) { this.peers[m.id] = { s: m.s, at: Date.now() }; this.cb(this.peers); } else if (m.k === 'hi' && m.code === this.code && this.last) this.say({ k: 's', s: this.last }); }
    async load(user) { return { ok: false }; }
    async save() { return false; }
    canPlay() { return !!this.ch; }
    advertise(info) { this.ad = info; this.say({ k: 'ad', ad: info }); }
    async join(code) { await this.leave(); this.code = code; this.peers = {}; this.say({ k: 'hi' }); await new Promise(r => setTimeout(r, 250)); this.cb(this.peers); return !!this.ch; }
    async leave() { if (this.code) this.say({ k: 'bye' }); this.code = null; this.peers = {}; }
    send(s) { this.last = s; if (!this.code) return; this.peers[this.id] = { s, at: Date.now(), me: true }; this.say({ k: 's', s }); }
    get rate() { return 14; }
    link(code) { return root.location.href.split('#')[0] + '#party-' + code.toLowerCase(); }
  }

  HM.makeNet = async () => {
    const cfg = root.HM_FIREBASE; let n;
    if (root.claude && typeof root.claude.use === 'function') n = new ClaudeNet(); else if (cfg && cfg.databaseURL && !/YOUR/.test(cfg.databaseURL)) n = new FireNet(cfg); else n = new LocalNet();
    await n.start(); return HM.net = n;
  };

  /* ---------------- profiles ---------------- */
  const SV = HM.save = { p: null, user: '', where: 'device', timer: 0, busy: false, dirty: false, ev: HM.hub() };
  /* returns {p, fresh}: the newer of the cloud copy and this device's copy */
  SV.open = async user => {
    const mine = store.get('profile.' + user), r = await HM.net.load(user); let p = null, fresh = false;
    SV.where = r.ok ? 'cloud' : 'device'; SV.read = r.ok;
    if (r.ok && r.data) p = mine && (mine.rev || 0) > (r.data.rev || 0) && mine.made === r.data.made ? mine : r.data; else if (mine) p = mine; else { p = HM.rules.newProfile(user); fresh = true; }
    p.user = user; SV.user = user; SV.p = HM.rules.fixProfile(p); store.set('last', user); if (r.ok && !fresh && p === mine) SV.touch(); return { p: SV.p, fresh };
  };
  SV.touch = () => { if (!SV.p) return; SV.p.rev = (SV.p.rev || 0) + 1; SV.p.savedAt = Date.now(); store.set('profile.' + SV.user, SV.p); SV.dirty = true; clearTimeout(SV.timer); SV.timer = setTimeout(SV.flush, 600); };
  /* never write over an online profile that this visit has not read: if one turns up late, the richer of the two wins */
  SV.meet = async () => {
    const p = SV.p, r = await HM.net.load(SV.user); if (!r.ok || SV.p !== p) return false; SV.read = true;
    if (r.data && r.data.made !== p.made && ((r.data.stats || {}).earned || 0) >= p.stats.earned) { const q = HM.rules.fixProfile(Object.assign(r.data, { user: SV.user })); for (const k in p) delete p[k]; Object.assign(p, q); store.set('profile.' + SV.user, p); SV.ev.emit('found'); } return true;
  };
  SV.flush = async () => { if (SV.busy || !SV.dirty || !SV.p) return; SV.busy = true; SV.dirty = false; const ok = (SV.read || await SV.meet()) && !!SV.p && await HM.net.save(SV.user, clone(SV.p)); SV.busy = false; const w = ok ? 'cloud' : 'device'; if (w !== SV.where) { SV.where = w; } SV.ev.emit('saved', w); if (SV.dirty) SV.timer = setTimeout(SV.flush, 400); };
  SV.close = () => { clearTimeout(SV.timer); SV.p = null; SV.user = ''; SV.dirty = false; };
})(typeof window !== 'undefined' ? window : globalThis);
