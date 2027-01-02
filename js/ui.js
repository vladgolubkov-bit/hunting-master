/* Hunting Master: menus. Sign-in, camp, hunts, armory, store, chests, field guide, party, settings, results. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, Q = HM.rules, esc = HM.esc, fmt = HM.fmt;
  const UI = HM.ui = { panel: '', sheet: null };
  const $ = (s, e) => (e || document).querySelector(s);
  const P = () => HM.save.p, A = () => HM.app, S = HM.audio;

  const ICON = {
    pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>', gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
    bow: '<path d="M5 3c11 0 16 5 16 16M5 3l16 16M3 21L16 8M12 7.500h4.500V12"/>', chest: '<path d="M4 10a4 4 0 014-4h8a4 4 0 014 4v9H4zM4 12h16M10.500 11v3.500h3V11"/>', book: '<path d="M12 6c-2-1.600-5-2-8-1.500V18c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V4.500C17 4 14 4.400 12 6zM12 6v13.500"/>',
    group: '<circle cx="9" cy="8" r="3.200"/><path d="M3 20c0-4 2.500-6 6-6s6 2 6 6M15.500 5.200a3.200 3.200 0 010 5.600M17.500 14.500c2.300.8 3.500 2.700 3.500 5.500"/>', x: '<path d="M5 5l14 14M19 5L5 19"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="1"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    target: '<circle cx="12" cy="12" r="8"/><path d="M12 1.500v6M12 16.500v6M1.500 12h6M16.500 12h6"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="1.500"/><path d="M16 8V4H4v12h4"/>', pause: '<path d="M8 5v14M16 5v14"/>',
    low: '<path d="M5 9l7 7 7-7"/><path d="M5 20h14"/>', swap: '<path d="M4 9h14l-4-4M20 15H6l4 4"/>', map: '<path d="M3 6.500l6-2.500 6 2.500 6-2.500v13.500l-6 2.500-6-2.500-6 2.500zM9 4v13.500M15 6.500V20"/>', to: '<path d="M4 12h15M13 6l6 6-6 6"/>', recall: '<path d="M9 4.500L4 9.500l5 5"/><path d="M4 9.500h10.500a5 5 0 0 1 0 10H9"/>', arrow: '<path d="M4 20L20 4M20 4h-6.500M20 4v6.500M7.500 16.500l-4-.5M7.500 16.500l.5 4M10.500 13.500l-4-.5M10.500 13.500l.5 4"/>', left: '<path d="M14 5l-7 7 7 7"/>',
    hear: '<path d="M4 9.500v5h3.500L12.500 19V5L7.500 9.500z"/><path d="M16 9.200a4 4 0 010 5.600M18.600 6.500a7.800 7.800 0 010 11"/>'
  };
  const ic = UI.ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
  const coin = '<span class="coin"></span>', gold = n => `<span class="gold">${coin} ${fmt(n)}</span>`;
  const LOGO = `<svg viewBox="0 0 160 118" fill="none" stroke="currentColor" stroke-width="7.500" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g id="lga"><path d="M71 92C58 82 40 78 30 60 22 45 25 26 35 9"/><path d="M27 54C15 48 9 37 10 24"/><path d="M36 69c-6-16 2-29 11-41"/><path d="M55 82c-4-12 1-23 9-32"/></g><g transform="translate(160 0) scale(-1 1)"><path d="M71 92C58 82 40 78 30 60 22 45 25 26 35 9"/><path d="M27 54C15 48 9 37 10 24"/><path d="M36 69c-6-16 2-29 11-41"/><path d="M55 82c-4-12 1-23 9-32"/></g><circle cx="80" cy="100" r="12" stroke="#ff6a1a" stroke-width="6"/><path d="M80 82v8M80 110v7M62 100h7M91 100h7" stroke="#ff6a1a" stroke-width="5"/></svg>`;

  /* ---------- mounting and clicks ---------- */
  const put = (id, html, cls) => { let e = document.getElementById(id); if (!e) { e = document.createElement('div'); e.id = id; $('#ui').appendChild(e); } e.className = cls || ''; e.innerHTML = html; return e; };
  const drop = id => { const e = document.getElementById(id); if (e) e.remove(); };
  UI.put = put; UI.drop = drop;
  const DO = UI.do = {};
  UI.init = () => {
    $('#ui').addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; S.wake(); if (b.dataset.quiet === undefined) S.click(); DO[b.dataset.do](b.dataset.arg, b, e); });
    $('#ui').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.enter) { e.preventDefault(); DO[e.target.dataset.enter](); } });
    document.addEventListener('pointerdown', () => S.wake(), true);
    document.addEventListener('keydown', e => { S.wake(); if (e.key === 'Escape' && A().mode === 'camp') { if (UI.sheet) UI.closeSheet(); else if (UI.panel) UI.close(); } });
  };
  UI.toast = (msg, ms) => { let t = $('#toast'); if (!t) t = put('toast', ''); t.setAttribute('role', 'status'); const d = document.createElement('div'); d.textContent = msg; t.appendChild(d); while (t.children.length > 3) t.firstChild.remove(); setTimeout(() => d.remove(), ms || 3200); };
  UI.loading = (title, text, story) => { const e = document.createElement('div'); e.className = 'load'; e.id = 'load'; e.innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p><i><b style="width:12%"></b></i>${story ? `<em>${esc(story)}</em>` : ''}`; drop('load'); document.body.appendChild(e); requestAnimationFrame(() => { const b = $('b', e); if (b) b.style.width = '80%'; }); };
  UI.loaded = () => { const e = $('#load'); if (e) { e.style.opacity = 0; setTimeout(() => e.remove(), 500); } };

  /* ---------- pictures ---------- */
  const url = {}, jobs = [];
  UI.pic = id => url[id] || (url[id] = HM.view.weaponPic(id, 264, 264).toDataURL());
  /* the picture over its numbers: a long strip where the page is low, as on a phone held sideways */
  UI.wide = id => { const low = innerHeight < 560 && innerWidth > innerHeight, k = (low ? 'l' : 'w') + id; return url[k] || (url[k] = HM.view.weaponPic(id, low ? 980 : 756, low ? 236 : 360).toDataURL()); };
  UI.chestPic = id => url['c' + id] || (url['c' + id] = HM.view.chestPic(id, 230, 212).toDataURL());
  UI.warm = () => { HM.WEAPONS.forEach(w => jobs.push(() => UI.pic(w.id))); HM.CHESTS.forEach(c => jobs.push(() => UI.chestPic(c.id))); };
  UI.idle = () => { const j = jobs.shift(); if (j) j(); };
  const bg = u => `style="background-image:url(${u})"`;

  /* ---------- sign in ---------- */
  UI.login = () => {
    const last = HM.store.get('last') || '';
    put('login', `<div class="logo">${LOGO}<h1>Hunting<br>Master</h1></div><div class="sign" id="signbox"><label for="user">Username</label><input id="user" data-enter="enter" maxlength="16" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="ridge_runner" value="${esc(last)}"><p class="err" id="uerr" role="alert"></p><button class="btn big" data-do="enter" id="enter">Enter camp</button><p>This is your permanent login. Type it again on any visit to get your weapons and gold back.</p></div>`);
  };
  DO.enter = async () => {
    const raw = $('#user').value, u = Q.cleanUser(raw), e = $('#uerr');
    if (u.length < 3) { e.textContent = 'Use at least 3 letters or numbers.'; S.nope(); return; }
    if (u !== raw.trim().toLowerCase()) { $('#user').value = u; e.textContent = 'Only letters, numbers, - and _ work. Is this one OK?'; return; }
    $('#enter').disabled = true; $('#enter').textContent = 'Opening your profile'; e.textContent = '';
    const r = await A().signIn(u);
    if (r.fresh) { put('login', `<div class="logo">${LOGO}<h1>Hunting<br>Master</h1></div><div class="sign"><label for="hname">Pick your hunter name</label><input id="hname" data-enter="named" maxlength="18" autocomplete="off" spellcheck="false" value="${esc(r.p.name)}"><button class="btn big" data-do="named">Start hunting</button><p>Other hunters see this name. You can change it any time. Your login stays ${esc(u)}.</p></div>`); $('#hname').select(); } else A().toCamp();
  };
  DO.named = () => { const n = Q.cleanName($('#hname').value); if (n) P().name = n; HM.save.touch(); A().toCamp(); };

  /* ---------- camp ---------- */
  const readyCount = () => HM.WEAPONS.filter(w => Q.ready(P(), w.id)).length;
  UI.camp = () => {
    drop('login'); const p = P();
    put('top', `<button class="who" data-do="rename" aria-label="Change hunter name"><span>${esc(p.name)}</span>${ic('pen')}</button><div class="purse">${gold(p.gold)}</div><button class="icon" data-do="open" data-arg="settings" aria-label="Settings">${ic('gear')}</button>`);
    const n = readyCount(), run = HM.party.running(), lead = HM.party.leads(), l = HM.party.list(), boss = l[0];
    const go = run ? `<button class="btn big go" data-do="joinHunt">Join the hunt</button>` : lead ? `<button class="btn big go" data-do="open" data-arg="tours">${ic('target')} Hunt</button>` : `<button class="btn big go" data-do="open" data-arg="tours">Waiting for ${esc(boss.name)}</button>`;
    put('nav', `<div id="mates">${mates(l)}</div>${go}<button class="n" data-do="open" data-arg="armory">${ic('bow')}Armory${n ? `<span class="dot">${n}</span>` : ''}</button><button class="n" data-do="open" data-arg="store">${ic('chest')}Store</button><button class="n" data-do="open" data-arg="guide">${ic('book')}Field guide</button><button class="n" data-do="open" data-arg="party">${ic('group')}Party${HM.party.open.length && l.length < 2 ? `<span class="dot">${HM.party.open.length}</span>` : ''}</button>`);
  };
  const mates = l => l.length > 1 ? l.map(q => `<span class="mate"><i style="background:${q.color}"></i>${esc(q.name)}${q.st === 'hunt' ? ', hunting' : ''}</span>`).join('') : HM.party.open.filter(o => o.c < HM.MAX_PARTY).slice(0, 2).map(o => `<button class="mate join" data-do="joinParty" data-arg="${esc(HM.party.cleanCode(o.code))}">${ic('group')} Join ${esc(Q.cleanName(o.n) || 'Hunter')}</button>`).join('');
  UI.refresh = () => { if (A().mode !== 'camp' || $('#login')) return; if (!$('#open')) { UI.camp(); if (UI.panel) veil(true); } if (UI.panel === 'party' || UI.panel === 'tours') { const b = $('#panel .body, #tours'), y = b ? b.scrollTop : 0, x = b ? b.scrollLeft : 0, f = document.activeElement; if (f && f.tagName === 'INPUT') return; UI.open(UI.panel, true); const c = $('#panel .body, #tours'); if (c) { c.scrollTop = y; c.scrollLeft = x; } } };
  DO.rename = () => { UI.sheetHtml(`<h2>Hunter name</h2><p class="note">This is what other hunters see. Your login stays <b>${esc(P().user)}</b>.</p><input id="hn2" data-enter="renamed" maxlength="18" autocomplete="off" spellcheck="false" aria-label="Hunter name" value="${esc(P().name)}"><button class="btn" data-do="renamed">Save name</button>`); if (A().mode === 'hunt') { UI.sheet.onclick = null; $('.x', UI.sheet).dataset.do = 'backToPause'; } setTimeout(() => $('#hn2') && $('#hn2').select(), 50); };
  DO.backToPause = () => UI.pause(HM.party.mates().length > 0);
  DO.renamed = () => { const n = Q.cleanName($('#hn2').value); if (!n) { S.nope(); return; } P().name = n; HM.party.name = n; HM.save.touch(); HM.party.share(); UI.closeSheet(); if (A().mode === 'hunt') { UI.pause(HM.party.mates().length > 0); return; } UI.camp(); if (UI.panel) veil(true); };

  UI.sheetHtml = (h, cls) => { UI.closeSheet(); const e = put('sheet', `<div class="box ${cls || ''}"><button class="icon x" data-do="closeSheet" aria-label="Close">${ic('x')}</button><div class="scroll">${h}</div></div>`, 'sheet'); const sc = $('.scroll', e), row = sc.lastElementChild; if (row && row.classList.contains('row')) { row.classList.add('acts'); sc.parentNode.appendChild(row); } UI.sheet = e; e.onclick = v => { if (v.target === e) UI.closeSheet(); }; return e; };
  UI.closeSheet = DO.closeSheet = () => { drop('sheet'); UI.sheet = null; };

  /* ---------- panels ---------- */
  const TITLE = { tours: 'Choose a hunt', armory: 'Armory', store: 'Store', guide: 'Field guide', party: 'Party', settings: 'Settings' };
  const veil = on => ['top', 'nav'].forEach(i => { const e = document.getElementById(i); if (e) e.classList.toggle('hide', on); });
  UI.open = (k, still) => { UI.closeSheet(); UI.panel = k; veil(true); const e = put('panel', `<header><h2>${TITLE[k]}</h2>${k === 'armory' || k === 'store' ? gold(P().gold) : ''}<button class="icon" data-do="close" aria-label="Back to camp">${ic('x')}</button></header>${PANEL[k]()}`, 'panel'); if (still) e.style.animation = 'none'; if (AFTER[k]) AFTER[k](e); };
  DO.open = k => UI.open(k);
  UI.close = DO.close = () => { drop('panel'); UI.closeSheet(); UI.panel = ''; clearInterval(UI.clock); veil(false); if (A().mode === 'camp') UI.camp(); };
  const PANEL = {}, AFTER = {};

  /* tours */
  /* how many hunts here ended with each medal, bronze first. There is room for 999 */
  const medals = r => `<div class="medals">${HM.MEDALS.slice().reverse().map(m => { const n = r[m.id] || 0; return `<span class="medal ${m.id} ${n ? '' : 'none'}" role="img" aria-label="${m.name}: ${n}" title="${m.name}: ${fmt(n)}">${Math.min(n, 999)}</span>`; }).join('')}</div>`;
  /* ten steps to the next tour, one for each hunt with a Master score */
  const climb = n => `<div class="ten" role="img" aria-label="Master ${n} of ${HM.MASTERS}">${Array.from({ length: HM.MASTERS }, (_, k) => `<i${k < n ? ' class="on"' : ''}></i>`).join('')}</div>`;
  PANEL.tours = () => {
    const p = P(), lead = HM.party.leads(), l = HM.party.list(), run = HM.party.running();
    return `${!lead || run ? `<p class="note" style="padding:0 16px 10px;max-width:1240px;margin:0 auto;width:100%">${run ? `Your party is in ${esc(HM.TOURS[run.ix].name)} with ${HM.clock(run.left)} left. <button class="btn" data-do="joinHunt" style="margin-left:8px">Join the hunt</button>` : `${esc(l[0].name)} leads this party and picks the hunt. To hunt on your own, leave the party first.`}</p>` : ''}<div id="tours">${HM.TOURS.map((t, i) => {
      const open = p.open > i, best = p.best[i] || 0, top = t.marks.master, won = Q.masters(p, i), names = l => l.map((n, j) => j ? n.toLowerCase() : n).join(', '), big = t.rare.map(r => HM.K[[].concat(r[0]).pop()].name), prev = HM.TOURS[i - 1], small = names(t.groups.filter(g => HM.K[g[0][0]].role === 'critter').map(g => HM.K[g[0][0]].name));
      return `<article class="tour ${open ? '' : 'shut'}" style="background-image:url(img/${t.id}.jpg)"><div class="in">${open ? medals(p.ranks[t.id]) : ''}<h3><small>Tour ${i + 1}</small>${esc(t.name)}</h3><p>${esc(t.story)}</p><div class="t"><b>Target</b><span>${esc(t.main)}</span><b>Rare</b><span>${esc(big.join(', '))}</span><b>Small game</b><span>${esc(small)}</span><b>Weapons</b><span>${esc(t.arms)}</span></div>${open ? `<div>${p.open === i + 1 && i < HM.TOURS.length - 1 ? `${climb(Math.min(won, HM.MASTERS))}<div class="row" style="justify-content:space-between;gap:4px 12px;font-size:15px;margin-top:5px"><span>Master ${won} of ${HM.MASTERS}</span><span>Best ${fmt(best)} of ${fmt(top)}</span></div>` : `<div class="bar"><i style="width:${Math.min(100, best / top * 100)}%"></i></div><div class="row" style="justify-content:space-between;gap:4px 12px;font-size:15px;margin-top:5px"><span>Best ${fmt(best)}</span><span>Master at ${fmt(top)}</span></div>`}</div><button class="btn" data-do="hunt" data-arg="${i}" ${lead && !run ? '' : 'disabled'}>Hunt here</button>` : `<div class="row">${ic('lock')}<span style="flex:1;font-weight:600">Reach Master ${HM.MASTERS} times in ${esc(prev.name)} to open.${p.open === i && Q.masters(p, i - 1) ? ` ${Q.masters(p, i - 1)} done.` : ''}</span></div><button class="btn alt" data-do="scout" data-arg="${i}">Scout for 2 minutes</button>`}</div></article>`;
    }).join('')}</div>`;
  };
  AFTER.tours = e => { const t = $('#tours', e), c = t.children[Math.min(P().open, HM.TOURS.length) - 1]; if (c && t.scrollWidth > t.clientWidth) t.scrollLeft = c.offsetLeft - (t.clientWidth - c.clientWidth) / 2; };
  /* bring one card into view */
  UI.at = (panel, i) => { const t = panel === 'tours' && $('#tours'), c = t && t.children[i]; if (!c) return; if (t.scrollWidth > t.clientWidth) t.scrollLeft = c.offsetLeft - (t.clientWidth - c.clientWidth) / 2; else t.scrollTop = c.offsetTop - t.offsetTop - 8; };
  DO.scout = i => A().scout(+i);
  DO.hunt = i => A().startHunt(+i); DO.joinHunt = () => A().joinHunt();

  /* weapon cards */
  const pips = lv => `<div class="lv">${Array.from({ length: HM.MAX_LEVEL }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>`;
  const card = (id, o) => {
    o = o || {}; const p = P(), w = HM.W[id], lv = p.level[id] || 0, n = p.cards[id] || 0, need = Q.need(p, id), slot = p.slots.indexOf(id), rd = !o.plain && Q.ready(p, id), shut = !o.plain && !lv && !Q.found(p, id), short = !o.plain && !shut && !rd && Q.carded(p, id);
    return `<button class="card ${w.rarity} ${lv ? '' : 'off'} ${rd ? 'ready' : ''} ${shut ? 'shut' : ''}" data-do="weapon" data-arg="${id}" aria-label="${esc(w.name)}">${slot >= 0 && !o.plain ? `<span class="eq">${slot + 1}</span>` : ''}<div class="pic" ${bg(UI.pic(id))}></div><b>${esc(w.name)}</b>${pips(lv)}<div class="n">${need && !shut ? `<i style="width:${Math.min(100, n / need * 100)}%"></i>` : ''}<span>${o.label || (shut ? `${ic('lock')} Tour ${w.tour + 1}` : rd ? (lv ? 'Upgrade' : 'Unlock') : short ? gold(Q.cost(p, id)) : need ? `${n} / ${need}` : 'Top level')}</span></div></button>`;
  };
  PANEL.armory = () => {
    const p = P(), own = HM.WEAPONS.filter(w => p.level[w.id]).length;
    return `<div class="body"><p class="note">You own ${own} of ${HM.WEAPONS.length} weapons and carry two on a hunt. Every tour brings its own weapons. Cards unlock a weapon, then more cards and gold upgrade it.</p><div class="tabs jump">${HM.TOURS.map((t, i) => `<button data-do="jump" data-arg="${i}" aria-label="Go to the weapons of tour ${i + 1}">${p.open > i ? '' : ic('lock')}Tour ${i + 1}</button>`).join('')}</div>${HM.TOURS.map((t, i) => { const open = p.open > i, prev = HM.TOURS[i - 1]; return `<div class="thead"><h3>Tour ${i + 1}, ${esc(t.name)}</h3>${open ? '' : `<span>${ic('lock')} Reach Master ${HM.MASTERS} times in ${esc(prev.name)} to open</span>`}</div><div class="cards">${HM.WEAPONS.filter(w => w.tour === i).map(w => card(w.id)).join('')}</div>`; }).join('')}</div>`;
  };
  DO.jump = i => { const b = $('#panel .body'), h = b && b.querySelectorAll('.thead')[+i]; if (h) b.scrollTo({ top: b.scrollTop + h.getBoundingClientRect().top - b.getBoundingClientRect().top - 6, behavior: 'smooth' }); };
  const KIND = { bow: 'Bow', crossbow: 'Crossbow', rifle: 'Rifle', shotgun: 'Shotgun' };
  /* the weapon page: its numbers, how they compare with a weapon you carry, and what an upgrade would change */
  let against = 0;
  const same = (s, a, b) => s.txt(a) === s.txt(b), diff = (s, a, b) => { const d = s.cut(a) - s.cut(b); return (d > 0 ? '+' : '\u2212') + s.txt(Math.abs(d)); }, pc = v => (v * 100).toFixed(1) + '%';
  DO.weapon = id => {
    const p = P(), w = HM.W[id], lv = p.level[id] || 0, L = Math.max(1, lv), need = Q.need(p, id), n = p.cards[id] || 0, slot = p.slots.indexOf(id), cost = Q.cost(p, id), found = Q.found(p, id), carded = Q.carded(p, id), ready = Q.ready(p, id);
    const mine = p.slots.filter(Boolean); if (against >= mine.length) against = 0; const eq = slot < 0 ? mine[against] : null, E = eq && HM.W[eq], EL = eq ? p.level[eq] || 1 : 1;
    /* pale bar up to the weaker of the two, then green for what this weapon gains or red for what it lacks */
    const row = s => {
      const v = s.get(w, L), b = M.sat(s.bar(v)); let bar = `<i style="width:${pc(b)}"></i>`, em = '<em></em>';
      if (E) { const o = s.get(E, EL), c = M.sat(s.bar(o)), up = (v - o) * s.up > 0; if (same(s, v, o)) em = '<em class="same">same</em>'; else { bar = `<i style="width:${pc(Math.min(b, c))}"></i><u class="${up ? 'up' : 'down'}" style="left:${pc(Math.min(b, c))};width:${pc(Math.max(.014, Math.abs(b - c)))}"></u>`; em = `<em class="${up ? 'up' : 'down'}">${diff(s, v, o)}</em>`; } }
      return `<span>${s.name}</span><div class="bar">${bar}</div><b>${s.txt(v)}</b>${em}`;
    };
    const vs = E ? `<div class="vs${mine.length > 1 ? ' two' : ''}"><p><span>Compared with your <b>${esc(E.name)}</b>. </span>Green is better, red is worse.</p>${mine.length > 1 ? `<div class="seg">${mine.map((m, i) => `<button class="${i === against ? 'on' : ''}" data-do="against" data-arg="${id},${i}">${esc(HM.W[m].name)}</button>`).join('')}</div>` : ''}</div>` : '<div class="vs"><p>You carry this one. Open any other weapon to compare the two.</p></div>';
    /* the next level stays hidden until it can be bought */
    const gain = ready && lv ? Q.STATS.filter(s => !same(s, s.get(w, lv), s.get(w, lv + 1))) : [], upg = gain.length ? `<div class="upg"><h3>Upgrade to level ${lv + 1}</h3><div class="ug">${gain.map(s => { const a = s.get(w, lv), b = s.get(w, lv + 1); return `<span>${s.name}</span><b>${s.txt(a)}</b><i>${ic('to')}</i><b class="new">${s.txt(b)}</b><em class="up">${diff(s, b, a)}</em>`; }).join('')}</div></div>` : '';
    const T = HM.TOURS[w.tour], state = !found ? `<p class="note">${ic('lock')} Cards for this weapon turn up once you open tour ${w.tour + 1}, ${esc(T.name)}.${n ? ` You already hold ${n} of the ${need} you need.` : ''}</p>` : !need ? '<p class="note">Top level reached. Extra cards turn into gold.</p>' : `<div><div class="bar" style="height:13px"><i style="width:${Math.min(100, n / need * 100)}%"></i></div><p class="note" style="margin-top:5px">${!carded ? `${n} of ${need} cards ${lv ? `for level ${lv + 1}` : 'to unlock'}` : ready ? (lv ? `You have the ${need} cards for level ${lv + 1}.` : `You have the ${need} cards to unlock it.`) : `You have the ${need} cards. ${fmt(cost - p.gold)} more gold and you can upgrade.`}</p></div>`;
    const acts = (found && need ? `<button class="btn price" data-do="levelUp" data-arg="${id}" ${ready ? '' : 'disabled'}>${lv ? `Upgrade ${gold(cost)}` : 'Unlock'}</button>` : '') + (!lv ? '' : slot < 0 ? `<button class="btn alt" data-do="equip" data-arg="${id},0">Carry 1st</button><button class="btn alt" data-do="equip" data-arg="${id},1">Carry 2nd</button>` : slot === 1 ? `<button class="btn alt" data-do="equip" data-arg="${id},0">Carry 1st</button>` : p.slots[1] ? `<button class="btn alt" data-do="equip" data-arg="${id},1">Carry 2nd</button>` : '');
    const old = $('.weapon .scroll'), y = old && UI.sheetId === id ? old.scrollTop : 0;
    const e = UI.sheetHtml(`<div class="wl"><div class="hero ${w.rarity}"><div ${bg(UI.wide(id))}></div><button class="hear" data-do="hear" data-arg="${id}" data-quiet aria-label="Hear it fire">${ic('hear')}</button></div><div><span class="tag ${w.rarity}">${HM.RARITY[w.rarity].name} ${KIND[w.kind].toLowerCase()}, tour ${w.tour + 1}${lv ? `, level ${lv}` : ''}${slot >= 0 ? `, carried ${slot ? 'second' : 'first'}` : ''}</span><h2>${esc(w.name)}</h2><p>${esc(w.text)}</p></div><div><canvas id="fall" height="132"></canvas><p class="note" style="margin-top:5px">How far the shot falls below your aim at each distance.${E ? ` The pale line is your ${esc(E.name)}.` : ''}</p></div></div><div class="wr">${vs}<div class="stats">${Q.STATS.map(row).join('')}</div>${upg}${state}</div>${acts ? `<div class="row">${acts}</div>` : ''}`, 'weapon');
    UI.sheetId = id; $('.scroll', e).scrollTop = y; if (old) e.style.animation = 'none'; fall($('#fall'), w, L, E, EL);
  };
  DO.against = a => { const [id, i] = a.split(','); against = +i; DO.weapon(id); };
  function fall(c, w, lv, E, EL) {
    const W = c.width = c.clientWidth * 2, H = c.height = 264, x = c.getContext('2d'), far = w.kind === 'bow' || w.kind === 'crossbow' ? 80 : 300, dy = d => Q.fall(w, lv, d), low = Math.max(1.2, dy(far)), Y = q => 46 + q / low * (H - 104), X = d => 26 + d / far * (W - 70);
    x.strokeStyle = 'rgba(244,236,216,.4)'; x.lineWidth = 2; x.setLineDash([8, 8]); x.beginPath(); x.moveTo(X(0), Y(0)); x.lineTo(X(far), Y(0)); x.stroke(); x.setLineDash([]); x.lineCap = 'round';
    if (E) { x.strokeStyle = 'rgba(244,236,216,.5)'; x.lineWidth = 4; x.beginPath(); for (let i = 0; i <= 80; i++) { const d = far * i / 80, q = Y(Q.fall(E, EL, d)); if (q > H + 60) break; x.lineTo(X(d), q); } x.stroke(); }
    x.strokeStyle = '#ff6a1a'; x.lineWidth = 6; x.beginPath(); for (let i = 0; i <= 60; i++) { const d = far * i / 60; x.lineTo(X(d), Y(dy(d))); } x.stroke();
    x.font = '600 26px "National Park", sans-serif'; x.textAlign = 'center'; x.lineWidth = 7; x.lineJoin = 'round'; x.strokeStyle = '#101f19';
    for (let i = 1; i <= 4; i++) { const d = far * i / 4, q = dy(d), t = q < .05 ? 'on aim' : q < 1 ? Math.round(q * 100) + ' cm' : q.toFixed(1) + ' m', a = M.clamp(X(d), 50, W - 60); x.fillStyle = '#f4ecd8'; x.beginPath(); x.arc(X(d), Y(q), 8, 0, 7); x.fill(); x.strokeText(t, a, Y(q) + 38); x.fillText(t, a, Y(q) + 38); x.fillStyle = '#b3bdab'; x.fillText(d + ' m', M.clamp(X(d), 50, W - 44), 30); }
  }
  /* redraw the shelves behind the open weapon page without losing the place */
  const shelf = id => { const b = $('#panel .body'), y = b ? b.scrollTop : 0; if (UI.panel === 'armory') { const keep = $('#sheet'); if (keep) keep.id = 'was'; UI.open('armory', true); $('#panel .body').scrollTop = y; if (keep) keep.id = 'sheet'; } DO.weapon(id); };
  DO.equip = a => { const [id, s] = a.split(','), p = P(), i = +s, o = p.slots.indexOf(id); if (o >= 0) p.slots[o] = p.slots[i]; p.slots[i] = id; if (!p.slots[0]) { p.slots[0] = p.slots[1]; p.slots[1] = null; } HM.save.touch(); HM.party.w = p.slots[0]; HM.party.share(); S.swap(); shelf(id); };
  DO.levelUp = id => { const p = P(), lv = Q.levelUp(p, id); if (!lv) return; HM.save.touch(); S.level(); shelf(id); UI.toast(lv === 1 ? `${HM.W[id].name} unlocked` : `${HM.W[id].name} is now level ${lv}`); };

  /* store */
  const RC = { common: 'var(--common)', rare: 'var(--rare)', epic: 'var(--epic)', legendary: 'var(--legendary)' };
  const pct = v => +(v * 100).toFixed(1) + '%';
  PANEL.store = () => {
    const p = P(), day = Q.day(), m = Q.market(day, p);
    return `<div class="body"><h3 style="margin-top:4px">Chests</h3><p class="note" style="margin-bottom:12px">Cards come from the tours you have opened${p.open < HM.TOURS.length ? `, so far ${p.open < 3 ? ['tour 1', 'tours 1 and 2'][p.open - 1] : `tours 1 to ${p.open}`}` : ''}${p.open < HM.TOURS.length ? '. Open the next one to find its weapons.' : '.'}</p><div class="chests">${HM.CHESTS.map(c => `<div class="chest"><div class="pic" ${bg(UI.chestPic(c.id))}></div><div><h4>${c.name}</h4><p>${c.cards} cards. Odds for each card:</p></div><div><div class="odds" aria-hidden="true">${Object.keys(c.odds).map(k => `<i style="width:${c.odds[k] * 100}%;background:${RC[k]}"></i>`).join('')}</div><div class="oddt">${Object.keys(c.odds).filter(k => c.odds[k]).map(k => `<span style="color:${k === 'epic' ? '#cda0ff' : RC[k]}">${HM.RARITY[k].name} ${pct(c.odds[k])}</span>`).join('')}</div></div><button class="btn price" data-do="buy" data-arg="${c.id}" ${p.gold < c.price ? 'disabled' : ''}>${gold(c.price)}</button></div>`).join('')}</div>
    <h3>Daily market</h3><p class="note">Three cards a day, one of each rarity, from the tours you have opened. Each card costs more here than in a chest. New cards in <b id="mclock" style="color:var(--bone)"></b>.</p><div class="market" style="margin-top:12px">${m.map((o, i) => { const w = HM.W[o.id], left = Q.marketLeft(p, i, day), lv = p.level[o.id] || 0, need = Q.need(p, o.id), room = Q.room(p, o.id) > 0; return `<div class="card ${w.rarity}"><div class="pic" ${bg(UI.pic(o.id))} data-do="weapon" data-arg="${o.id}" role="button" tabindex="0" aria-label="About ${esc(w.name)}"></div><b>${esc(w.name)}</b>${pips(lv)}<small>${o.n} ${o.n > 1 ? 'cards' : 'card'}. ${need ? `You have ${p.cards[o.id] || 0} of ${need}.` : 'Top level.'}<br>${left} of ${o.stock} left today</small><button class="btn price" data-do="market" data-arg="${i}" ${p.gold < o.price || !left || !room ? 'disabled' : ''}>${left ? gold(o.price) : 'Sold out'}</button></div>`; }).join('')}</div></div>`;
  };
  AFTER.store = () => { clearInterval(UI.clock); const day = Q.day(), f = () => { const e = $('#mclock'); if (!e) { clearInterval(UI.clock); return; } if (Q.day() !== day) { UI.open('store', true); return; } const s = Math.floor(Q.nextDay() / 1000); e.textContent = `${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, '0')} min ${String(s % 60).padStart(2, '0')} s`; }; f(); UI.clock = setInterval(f, 1000); };
  DO.market = i => { const p = P(), day = Q.day(), o = Q.market(day, p)[+i], y = $('#panel .body').scrollTop, r = Q.buyMarket(p, +i, day); if (!r) { S.nope(); return; } HM.save.touch(); S.coin(4); UI.open('store', true); $('#panel .body').scrollTop = y; UI.toast(`+${o.n} ${HM.W[o.id].name}${Q.ready(p, o.id) ? '. Ready in the armory' : ''}`); };
  /* a chest is only paid for on the second tap. The first shows its price and what that leaves. A quick double tap doesn't count */
  let asked = 0;
  DO.buy = id => {
    const c = HM.CHESTS.find(x => x.id === id), p = P(); if (p.gold < c.price) { S.nope(); return; } asked = performance.now();
    UI.sheetHtml(`<div class="ask"><div class="pic" ${bg(UI.chestPic(c.id))}></div><div><h2>Buy the ${c.name.toLowerCase()}?</h2><p>${c.cards} cards</p></div></div><dl class="bill"><dt>Your gold</dt><dd>${gold(p.gold)}</dd><dt>Price</dt><dd>${gold(c.price)}</dd><dt>Left after</dt><dd>${gold(p.gold - c.price)}</dd></dl><div class="row"><button class="btn price" data-do="bought" data-arg="${id}">Buy for ${gold(c.price)}</button><button class="btn alt" data-do="closeSheet">Cancel</button></div>`, 'small');
  };
  DO.bought = id => { if (performance.now() - asked < 350) return; const c = HM.CHESTS.find(x => x.id === id), items = P().gold >= c.price ? Q.openChest(P(), id) : null; if (!items) { UI.closeSheet(); S.nope(); return; } drop('open'); A().chest = null; HM.save.touch(); S.coin(5); UI.chest(c, items); };

  /* ---------- opening a chest ---------- */
  const RCOL = { common: [1.7, 1.9, 1.5], rare: [.6, 1.7, 3], epic: [1.9, .9, 3.2], legendary: [3.4, 1.9, .4] };
  UI.chest = (c, items) => {
    UI.closeSheet(); drop('panel'); drop('nav'); drop('top'); UI.panel = ''; clearInterval(UI.clock); UI.pic(items[0].id);
    const top = items[items.length - 1], rank = HM.RARITY[HM.W[top.id].rarity].rank, G = A().chest = { id: c.id, shake: 0, open: 0, glow: 0, drop: 1, color: RCOL[HM.W[top.id].rarity] }; let step = -1, busy = false;
    const e = put('open', `<h2>${c.name}</h2><div class="reveal"></div><span class="hint">Tap to open</span>`); e.setAttribute('role', 'button'); e.tabIndex = 0; A().tween(.42, k => { G.drop = 1 - k * k; }, () => { S.impact('wood', S.ear.x, S.ear.z); G.shake = 1; setTimeout(() => { G.shake = 0; }, 160); });
    const next = () => {
      if (busy) return;
      if (step < 0) { busy = true; $('.hint', e).textContent = ''; S.shake(); G.shake = 1; setTimeout(() => { G.shake = 0; S.open(rank); G.glow = 1; HM.view.burst(G.color); A().tween(.5, k => { G.open = k; }, () => { busy = false; step = 0; show(); }); }, 460); return; }
      step++; if (step < items.length) show(); else done();
    };
    const show = () => {
      const it = items[step], w = HM.W[it.id], p = P(), lv = p.level[it.id] || 0, need = Q.need(p, it.id), n = p.cards[it.id] || 0, was = Math.max(0, n - it.keep), rk = HM.RARITY[w.rarity].rank; G.color = RCOL[w.rarity]; S.flip(rk); if (rk > 1) HM.view.burst(G.color);
      $('.reveal', e).innerHTML = `<div class="flip"><div class="card ${w.rarity}">${it.fresh ? '<span class="new">New</span>' : ''}<div class="pic" ${bg(UI.pic(it.id))}></div><b>${esc(w.name)}</b><div class="plus">+${it.n}</div>${need ? `<div class="n"><i style="width:${Math.min(100, was / need * 100)}%"></i><span>${n} / ${need}</span></div>` : `<div class="n"><span>${it.gold ? `+${fmt(it.gold)} gold` : 'Top level'}</span></div>`}</div></div>`;
      const b = $('.n i', e); if (b) requestAnimationFrame(() => requestAnimationFrame(() => { b.style.width = Math.min(100, n / need * 100) + '%'; })); $('.hint', e).textContent = step < items.length - 1 ? `Tap for the next card (${items.length - 1 - step} left)` : 'Tap to finish'; busy = true; setTimeout(() => { busy = false; }, 260);
      if (lv === 0 && Q.ready(p, it.id)) $('.plus', e).textContent = `+${it.n}, ready to unlock`; if ($('.plus', e).textContent.length > 6) $('.plus', e).style.fontSize = '21px';
    };
    const done = () => { e.onclick = null; e.onkeydown = null; const p = P(), rd = items.some(i => Q.ready(p, i.id)); e.innerHTML = `<div class="sum"><h2>From the ${c.name.toLowerCase()}</h2><div class="cards">${items.map(i => card(i.id, { plain: true, label: '+' + i.n }).replace('<button', '<div').replace('</button>', '</div>').replace(/data-do="weapon"/, '')).join('')}</div>${items.some(i => i.gold) ? `<p style="text-align:center">Extra cards became ${gold(items.reduce((a, i) => a + i.gold, 0))}.</p>` : ''}<div class="row">${rd ? '<button class="btn" data-do="chestDone" data-arg="armory">Unlock in the armory</button>' : ''}<button class="btn ${rd ? 'alt' : ''}" data-do="chestDone" data-arg="store">Back to the store</button>${p.gold >= c.price ? `<button class="btn alt price" data-do="again" data-arg="${c.id}">Open another ${gold(c.price)}</button>` : ''}</div></div>`; e.removeAttribute('role'); };
    e.onclick = next; e.onkeydown = v => { if (v.key === 'Enter' || v.key === ' ') { v.preventDefault(); next(); } }; e.focus({ preventScroll: true });
  };
  DO.chestDone = k => { drop('open'); A().chest = null; UI.camp(); UI.open(k); }; DO.again = id => DO.buy(id);

  /* ---------- field guide ---------- */
  const ROLE = { main: 'Main target', rare: 'Rare', legend: 'Very rare', critter: 'Small game' };
  let gtab = -1;
  PANEL.guide = () => { if (gtab < 0) gtab = P().open - 1; const ks = HM.KINDS.filter(k => k.tour === gtab), p = P(); return `<div class="body"><p class="note" style="margin-bottom:12px">Red is the heart, gold is the brain, blue is the lungs. The closer your shot passes to the center of the heart or brain, the more points it earns, and the harder it hits.</p><div class="tabs">${HM.TOURS.map((t, i) => `<button class="${i === gtab ? 'on' : ''}" data-do="gtab" data-arg="${i}">${esc(t.name)}</button>`).join('')}</div><div class="beasts">${ks.map(k => { const b = p.book[k.id]; return `<div class="beast"><div class="pic" data-k="${k.id}"><button class="hear" data-do="hear" data-arg="${k.id}" data-quiet aria-label="Hear the ${esc(k.name.toLowerCase())}">${ic('hear')}</button></div><div class="row" style="justify-content:space-between"><h4>${esc(k.name)}</h4><span class="role ${k.role}">${ROLE[k.role]}</span></div><p>${k.pts} base points, ${k.hp} health${k.hit ? '. Can attack' : ''}${k.note ? `. ${esc(k.note)}` : ''}</p><p style="color:var(--bone)">${b ? `${b.n} taken. Best ${fmt(b.best)}, farthest ${b.far} m, closest shot ${b.acc}%` : 'None taken yet'}</p></div>`; }).join('')}</div></div>`; };
  AFTER.guide = e => { const tb = e.querySelector('.tabs'), on = tb && tb.children[gtab]; if (on) tb.scrollLeft = on.offsetLeft - tb.offsetLeft - (tb.clientWidth - on.offsetWidth) / 2; const l = [...e.querySelectorAll('[data-k]')]; let g = null; const go = () => { const d = l[0]; if (!d || !d.isConnected) return; const k = d.dataset.k; if (!url['x' + k]) { /* an animal nobody has met yet is made first, a little in every picture */ g = g || HM.fauna.prepare([k]); const t = performance.now(); let done = false; while (!done && performance.now() - t < 24) done = g.next().done; if (!done) { requestAnimationFrame(go); return; } g = null; } l.shift(); const u = url['x' + k] || (url['x' + k] = HM.view.animalPic(k, 290, 187, 'xray').c.toDataURL()); d.style.backgroundImage = `url(${u})`; requestAnimationFrame(go); }; go(); };
  /* each tap plays the animal's next call, close by. On the weapon page it fires the weapon */
  let nth = {};
  DO.hear = id => { if (HM.W[id]) { S.fire(HM.W[id], true, 0, 0, P().level[id] || 1); return; } const l = ['idle', 'alarm', 'wheeze', 'flush', 'growl', 'charge', 'roar', 'alert'].filter(c => S.can(id, c)), e = S.ear; nth[id] = (nth[id] || 0) + 1; S.voice({ kind: { id }, x: e.x + Math.sin(e.yaw) * 9, z: e.z + Math.cos(e.yaw) * 9 }, l[(nth[id] - 1) % l.length]); };
  DO.gtab = i => { gtab = +i; UI.open('guide', true); };

  /* ---------- party ---------- */
  PANEL.party = () => {
    const l = HM.party.list(), n = HM.net, open = HM.party.open.filter(o => o.c < HM.MAX_PARTY), can = n.canPlay(), inA = n.kind === 'claude';
    const how = inA ? 'Friends open this page, sign in, and tap your party in their list. They can also type the code. Use Share to give them access.' : n.kind === 'firebase' ? 'Send the link. Anyone who opens it lands in this party after signing in.' : 'Playing together needs Firebase on this site. Until then, only tabs in this browser can join. The README has the steps.';
    return `<div class="body"><div class="two"><div><h3>Your party</h3>${can ? `<div class="code">${esc(HM.party.code || '....')}</div>${n.kind === 'firebase' && n.problem ? `<p class="err">${esc(n.problem)}</p>` : `<p class="note">${how}</p>`}<div class="row" style="margin:12px 0"><button class="btn" data-do="invite">${ic('copy')} ${inA ? 'Copy code' : 'Copy invite link'}</button>${inA ? '<claude-share><button class="btn alt">Share</button></claude-share>' : ''}${l.length > 1 ? '<button class="btn alt" data-do="leaveParty">Leave party</button>' : ''}</div>` : `<p class="note">${inA ? 'Co-op needs you to be signed in to Claude with access to this page. You can still hunt alone.' : esc(n.problem || how)}</p>`}<div class="plist">${l.map((q, i) => `<div><i class="pip" style="background:${q.color}"></i><span>${esc(q.name)}${q.me ? ' (you)' : ''}</span>${i === 0 ? '<b class="tag">Leader</b>' : ''}</div>`).join('')}</div></div>
    <div>${can ? `<h3>Open parties</h3><div class="plist">${open.length ? open.map(o => `<div><span>${esc(Q.cleanName(o.n) || 'Hunter')}, ${o.c | 0} of 4${o.st === 'hunt' && HM.TOURS[o.t] ? `, in ${esc(HM.TOURS[o.t].name)}` : ''}</span><button class="btn" data-do="joinParty" data-arg="${esc(HM.party.cleanCode(o.code))}">Join</button></div>`).join('') : '<p class="note">Nobody else is in camp right now.</p>'}</div><h3>Join by code</h3><div class="row"><input id="pcode" data-enter="byCode" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD" aria-label="Party code" style="width:130px;text-transform:uppercase"><button class="btn" data-do="byCode">Join</button></div>` : ''}<h3>How a party works</h3><p class="note">Up to four hunters share one hunt and see each other's shots and kills. More hunters bring more animals, and each extra hunter adds 8% gold. The leader picks the hunt. Late friends can drop in while it runs.</p></div></div></div>`;
  };
  DO.invite = async () => { const link = HM.net.link(HM.party.code), t = link || HM.party.code; try { await navigator.clipboard.writeText(t); UI.toast(link ? 'Invite link copied' : 'Code copied'); } catch (e) { UI.toast(t, 9000); } };
  DO.joinParty = c => A().enterParty(c); DO.byCode = () => { const c = HM.party.cleanCode($('#pcode').value); if (c.length < 4) { UI.toast('A party code has four letters.'); S.nope(); return; } A().enterParty(c); }; DO.leaveParty = () => A().enterParty('');

  /* ---------- settings ---------- */
  const seg = (k, v, list) => `<div class="seg">${list.map(([a, b]) => `<button data-do="setSeg" data-arg="${k},${a}" class="${String(v) === String(a) ? 'on' : ''}">${b}</button>`).join('')}</div>`;
  const controls = () => A().touch ? 'Left thumb walks: push the stick all the way up to run. Right thumb looks. Hold the crosshair button to draw a bow or look down the sights of a gun, slide to aim, let go to shoot. To call off the shot, slide to the small button in the bottom right corner and let go there. The other buttons crouch, swap weapons and open the map. You stay crouched until you tap crouch again. Tap the map to mark a spot for you and your party.' : 'W A S D to walk, Shift to run, C to crouch. Bows: hold the left mouse button to draw, let go to shoot. The right button puts the arrow back. Guns and crossbows: hold the right button to zoom in, click the left to shoot. R reloads, Q swaps weapons, M opens the map, F marks a spot, P pauses.';
  const setRows = () => { const s = P().set, fs = document.fullscreenEnabled; return `<div class="set"><label for="ss">Look speed</label><input id="ss" type="range" min="0.3" max="2.5" step="0.05" value="${s.sens}" data-set="sens"></div><div class="set"><label for="sv">Sound</label><input id="sv" type="range" min="0" max="1" step="0.02" value="${s.vol}" data-set="vol"></div><div class="set"><label for="sm">Music</label><input id="sm" type="range" min="0" max="1" step="0.02" value="${s.music}" data-set="music"></div><div class="set"><span>Look up and down</span>${seg('invert', s.invert, [['false', 'Normal'], ['true', 'Flipped']])}</div><div class="set wide"><span>Graphics</span>${seg('quality', s.quality, [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}</div>${fs ? `<div class="set"><span>Full screen</span><div class="seg"><button data-do="full">${document.fullscreenElement ? 'Leave full screen' : 'Go full screen'}</button></div></div>` : ''}`; };
  DO.full = (a, b) => { try { const r = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => UI.toast('Full screen is blocked here.')); b.textContent = document.fullscreenElement ? 'Go full screen' : 'Leave full screen'; } catch (e) { UI.toast('Full screen is blocked here.'); } };
  PANEL.settings = () => { const p = P(), s = p.stats; return `<div class="body"><div class="two"><div>${setRows()}<h3>Controls</h3><p class="note">${controls()}</p></div><div><h3>Your record</h3><div class="stats" style="grid-template-columns:1fr auto">${[['Hunts', s.hunts], ['Animals taken', s.kills], ['Shots that hit', s.shots ? Math.round(s.hits / s.shots * 100) + '%' : '0%'], ['Heart shots', s.hearts], ['Brain shots', s.brains], ['Longest hit', s.far + ' m'], ['Gold earned', fmt(s.earned)], ['Chests opened', s.chests]].map(r => `<span>${r[0]}</span><b>${typeof r[1] === 'number' ? fmt(r[1]) : r[1]}</b>`).join('')}</div><h3>Login</h3><p class="note">Signed in as <b style="color:var(--bone)">${esc(p.user)}</b>. ${HM.save.where === 'cloud' ? 'Your profile is saved online.' : 'Your profile is saved on this device only.'}</p><button class="btn alt" data-do="signOut" style="margin-top:12px">Sign out</button></div></div></div>`; };
  AFTER.settings = e => e.querySelectorAll('[data-set]').forEach(i => { i.oninput = () => { P().set[i.dataset.set] = +i.value; A().applySettings(); HM.save.touch(); }; });
  DO.setSeg = (a, b) => { const [k, v] = a.split(','); P().set[k] = v === 'true' ? true : v === 'false' ? false : v; A().applySettings(true); HM.save.touch(); b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
  DO.signOut = () => A().signOut();

  /* ---------- pause ---------- */
  UI.pause = co => { UI.sheetHtml(`<h2>Paused</h2>${co ? '<p class="note">The hunt goes on for your party.</p>' : ''}<div class="set"><span>Hunter name</span><div class="seg"><button data-do="rename">${esc(P().name)}</button></div></div>${setRows()}<p class="note">${controls()}</p><div class="row"><button class="btn" data-do="resume">Keep hunting</button><button class="btn alt" data-do="quit">End hunt</button></div>`); AFTER.settings(UI.sheet); UI.sheet.onclick = null; $('.x', UI.sheet).dataset.do = 'resume'; };
  DO.resume = () => { UI.closeSheet(); A().resume(); }; DO.quit = () => { UI.closeSheet(); A().endHunt(true); };

  /* ---------- results ---------- */
  UI.results = (t, st, pay, party) => {
    const p = P(), top = t.marks.master, ix = t.n - 1, next = p.open === t.n && HM.TOURS[t.n], won = Q.masters(p, ix), bag = {}; for (const b of st.bag) { const k = bag[b.id] = bag[b.id] || { n: 0, best: 0 }; k.n++; k.best = Math.max(k.best, b.pts); }
    const head = pay.unlocked ? `${esc(pay.unlocked.name)} is open` : pay.md ? `${pay.md.name} medal` : st.kills ? 'Back in camp' : 'They got away this time';
    const row = (a, b) => b ? `<tr><td>${a}</td><td>${gold(b)}</td></tr>` : '';
    put('res', `<div class="w"><div><h2>${head}</h2><p class="note">${esc(t.name)}${pay.best ? '. Your best score here' : `. Your best here is ${fmt(p.best[t.n - 1])}`}</p></div><div><div class="total" id="tot">0</div><div class="bar" style="margin-top:14px"><i id="gbar" style="width:0"></i></div><div class="tick">${HM.MEDALS.slice().reverse().map(m => `<span class="${st.score >= t.marks[m.id] ? 'on' : ''}" style="left:${Math.min(94, t.marks[m.id] / top * 100)}%">${m.name}<br>${fmt(t.marks[m.id])}</span>`).join('')}</div></div>${next ? `<div class="climb">${climb(Math.min(won, HM.MASTERS))}<p>Master ${won} of ${HM.MASTERS} to open ${esc(next.name)}</p></div>` : ''}${pay.unlocked ? `<div class="won">Tour ${pay.unlocked.n} unlocked: ${esc(pay.unlocked.name)}. New in chests and the market: ${esc(pay.unlocked.arms.charAt(0).toLowerCase() + pay.unlocked.arms.slice(1))}.</div>` : ''}<div class="two"><div><h3>Gold</h3><table>${row('Score', pay.base)}${row(pay.md ? pay.md.name + ' medal' : '', pay.medal)}${row('Aim', pay.acc)}${row('Vital shots', pay.vital)}${row('Hunting together', pay.party)}<tr><td>Earned</td><td>${gold(pay.total)}</td></tr></table></div><div><h3>Your bag</h3>${Object.keys(bag).length ? `<table>${Object.keys(bag).map(k => `<tr style="font-size:16px"><td style="font-size:16px;font-weight:600;border-bottom:1px solid var(--pine3);padding:7px 0">${bag[k].n} x ${esc(HM.K[k].name)}</td><td style="font-size:16px;font-weight:600;border-bottom:1px solid var(--pine3);padding:7px 0">best ${fmt(bag[k].best)}</td></tr>`).join('')}</table>` : '<p class="note">Nothing this time. Crouch when you are close, and aim just behind the front leg.</p>'}<p class="note" style="margin-top:10px">${st.shots} ${st.shots === 1 ? 'shot' : 'shots'}, ${st.hits} on target: ${st.hearts} heart, ${st.brains} brain.${st.far ? ` Longest hit ${Math.round(st.far)} m.` : ''}</p>${party && party.length > 1 ? `<h3>Party</h3><div class="plist">${party.map(q => `<div><i class="pip" style="background:${q.color}"></i><span>${esc(q.name)}</span><b>${fmt(q.score)}</b></div>`).join('')}</div>` : ''}</div></div><div class="row"><button class="btn big" data-do="toCamp">Back to camp</button><button class="btn big alt" data-do="toStore">Open the store</button></div></div>`);
    A().tween(1.5, k => { const e = $('#tot'); if (e) e.textContent = fmt(st.score * (1 - Math.pow(1 - k, 3))); }); requestAnimationFrame(() => requestAnimationFrame(() => { const b = $('#gbar'); if (b) b.style.width = Math.min(100, st.score / top * 100) + '%'; })); if (pay.unlocked) S.fanfare(); else if (pay.md) S.level(); else S.horn();
  };
  DO.toCamp = () => { drop('res'); A().toCamp(); }; DO.toStore = () => { drop('res'); A().toCamp(); UI.open('store'); };
})(typeof window !== 'undefined' ? window : globalThis);
