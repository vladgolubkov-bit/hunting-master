/* Hunting Master: the hunt screen (score, compass, crosshair, shot reports) and the controls. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, Q = HM.rules, esc = HM.esc, fmt = HM.fmt, TAU = Math.PI * 2;
  const H = HM.hud = { on: false, target: null };
  const $ = s => document.querySelector(s), S = HM.audio;
  let el = {}, heard = [], sayQ = [], sayT = 0, reportT = 0, shown = {}, lastScore = -1, tags = {}, eyes = [], spots = [], mapT = 0;

  /* ================= building ================= */
  H.show = (h, touch) => {
    const UI = HM.ui; H.on = true; heard = []; sayQ = []; sayT = 0; shown = {}; lastScore = -1; tags = {}; eyes = [];
    UI.put('scope', '', 'hide');
    UI.put('hud', `<div class="tl"><div class="score" id="hScore">0</div><div class="bar" id="hBar"><i style="width:0"></i></div><div class="goal" id="hGoal"></div></div><canvas id="comp"></canvas><div class="tr"><div class="trow"><div class="time" id="hTime"></div><button class="icon pause" data-do="pause" aria-label="Pause">${UI.ic('pause')}</button></div><div id="hMates"></div></div><div id="feed"></div><div id="tags"></div><div id="cross"><u class="d"></u><u class="l"></u><u class="r"></u><u class="b"></u><span id="marks"></span></div><div id="range"></div><svg id="hitx" viewBox="0 0 46 46" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"><path d="M7 7l9 9M39 7l-9 9M7 39l9-9M39 39l-9-9"/></svg><div id="pop" role="status"></div><div id="rep"></div><div id="ammo"></div><div id="hp" class="hide"><div class="bar"><i></i></div></div><div id="say"></div><div id="map" class="hide"><canvas></canvas><b></b><span></span></div>`, touch ? 'touchy' : '');
    HM.ui.do.pause = () => HM.app.pause();
    ['hScore', 'hBar', 'hGoal', 'comp', 'hTime', 'hMates', 'feed', 'tags', 'cross', 'marks', 'range', 'hitx', 'pop', 'rep', 'ammo', 'hp', 'say', 'scope', 'map'].forEach(k => { el[k] = document.getElementById(k); });
    mapT = 0; H.flag = null; spots = []; H.touch(touch); el.cross.parts = [...el.cross.querySelectorAll('u')];
  };
  H.hide = () => { H.on = false;['hud', 'touch', 'scope'].forEach(k => HM.ui.drop(k)); I.reset(); };
  /* the shoot button is a sight: a ring that fills, four hairs that close in, and a dot */
  const RING = 2 * Math.PI * 44.5, around = (f, l) => l.map(r => `<g transform="rotate(${r} 48 48)">${f}</g>`).join('');
  const SIGHT = `<svg viewBox="0 0 96 96" aria-hidden="true"><circle class="a" cx="48" cy="48" r="44.5"/><circle class="p" cx="48" cy="48" r="44.5" transform="rotate(-90 48 48)" stroke-dasharray="${RING}" stroke-dashoffset="${RING}"/><g class="m">${around('<path d="M48 9v3.4"/>', [30, 60, 120, 150, 210, 240, 300, 330])}</g><circle class="c" cx="48" cy="48" r="23"/>${around('<path class="n" d="M45.3 10Q48 8.6 50.7 10L48.8 34Q48 35 47.2 34Z"/>', [0, 90, 180, 270])}<circle class="d" cx="48" cy="48" r="3.3"/></svg>`;
  function sight(p, g, W, bow) {
    const b = $('#bFire'), total = W.reload * Q.quick(W, g.lv), bolt = !bow && g.re <= 0 && g.mag > 0 && W.cycle && g.cool > 0, wait = bow ? p.draw <= 0 && g.cool > 0 && g.ammo > 0 : g.re > 0 || bolt, up = !wait && (bow ? p.draw > 0 : p.hold), ready = bow ? p.draw >= 1 : p.ads > .93, out = !up && !wait && g.ammo + (bow ? 0 : g.mag) <= 0;
    const fill = wait ? M.sat(1 - (bolt ? g.cool / (W.cycle * Q.quick(W, g.lv)) : (bow ? g.cool : g.re) / total)) : up ? ready ? 1 : bow ? p.draw : p.ads : 0, close = bow ? p.draw : p.ads - M.clamp(p.push * 1.1, 0, .5), state = I.over || out ? 'idle' : wait ? 'wait' : up ? ready ? 'on full' : 'on' : '';
    if (shown.f !== state) { shown.f = state; b.className = state; }
    const key = Math.round(fill * 300) + ',' + Math.round(close * 150); if (shown.g === key) return; shown.g = key; const e = b.sight || (b.sight = { p: b.querySelector('.p'), c: b.querySelector('.c'), d: b.querySelector('.d'), n: b.querySelectorAll('.n') });
    e.p.setAttribute('stroke-dashoffset', (RING * (1 - fill)).toFixed(1)); e.p.style.display = fill > .004 ? '' : 'none'; e.c.setAttribute('r', (23 - close * 10).toFixed(2)); e.d.setAttribute('r', (3.3 + Math.max(0, close) * 1.2).toFixed(2)); for (let i = 0; i < 4; i++) e.n[i].setAttribute('transform', `translate(0 ${(close * 8).toFixed(2)})`);
  }
  H.touch = on => {
    HM.ui.drop('touch'); I.touch = on; const hud = document.getElementById('hud'); if (hud) hud.classList.toggle('touchy', on); if (!on) return; const ic = HM.ui.ic;
    const t = HM.ui.put('touch', `<div id="stick"><i></i></div><button id="bMap" aria-label="Map">${ic('map')}</button><button id="bSwap" aria-label="Swap weapon">${ic('swap')}</button><button id="bCrouch" aria-label="Crouch">${ic('low')}</button><button id="bFire" aria-label="Hold to aim, let go to shoot">${SIGHT}</button><button id="bRecall" aria-label="Don't shoot">${ic('recall')}</button>`); shown.f = shown.g = null; I.bindTouch(t);
  };

  /* ================= messages ================= */
  H.say = (text, ms, hot) => { if (sayQ.some(q => q[0] === text) || (sayT > 0 && el.say && el.say.textContent === text)) return; sayQ.push([text, ms || 3600, hot]); if (sayQ.length > 8) sayQ.shift(); };
  H.pop = (text, cls, sub) => { const d = document.createElement('div'); d.className = cls || ''; d.textContent = text; if (sub) { const s = document.createElement('small'); s.textContent = sub; d.appendChild(s); } while (el.pop.children.length > 1) el.pop.firstChild.remove(); el.pop.appendChild(d); setTimeout(() => d.remove(), 1700); };
  H.feed = (who, color, text) => { if (!el.feed) return; const d = document.createElement('div'), b = document.createElement('b'); b.style.color = color; b.textContent = who + ' '; d.append(b, text); el.feed.appendChild(d); while (el.feed.children.length > 4) el.feed.firstChild.remove(); setTimeout(() => d.remove(), 6500); };
  H.mark = (x, z, color, life, big) => { heard.push({ x, z, color, t: life, life, big }); if (heard.length > 10) heard.shift(); };
  H.hit = (color) => { el.hitx.style.stroke = color; el.hitx.classList.remove('on'); void el.hitx.getBoundingClientRect(); el.hitx.classList.add('on'); };

  /* ================= map ================= */
  /* 336 m of ground seen from above, north up. East is -x in this world */
  const SPAN = 336, toMap = (x, z, S) => [(.5 - x / SPAN) * S, (.5 - z / SPAN) * S], paper = {};
  const TREE = { pine: ['#2c4f33', 2.6], pineB: ['#254530', 2.3], spruce: ['#31524d', 2.1], maple: ['#c25a26', 3], oak: ['#93822f', 3.5], birch: ['#d6ac3c', 2.2], cypress: ['#56703c', 3.4], dead: ['#7d7368', 1], swampDead: ['#6d6a55', 1.2], saguaro: ['#4f7040', 1.1], hoodoo: ['#8f4a2c', 2.4], boulder: ['#6d706b', 2.4], icerock: ['#8492a6', 1.8], redrock: ['#a9552f', 1.4],
    acacia: ['#8d9142', 4.6], acaciaB: ['#979a4c', 2.7], baobab: ['#a08672', 3], kopje: ['#a58d78', 3.2], termite: ['#b3673c', 1], jungle: ['#3f7033', 3.6], kapok: ['#2f5f2c', 6.6], palm: ['#7ba04a', 2.2], bamboo: ['#8fae4e', 1.8], crag: ['#8a8d78', 2.6], figruin: ['#7d9a55', 4.4],
    larch: ['#d9a23a', 1.9], serac: ['#cfeaf6', 1.6], berg: ['#e6f5fb', 3.2], icearch: ['#bfe3f2', 4.6], menhir: ['#8d8f92', 1.2], bonehut: ['#a5805a', 2.4], ribs: ['#e0d6bf', 1.8], erratic: ['#85888c', 1.9], basalt: ['#6a6772', 2.2], basaltTall: ['#7d7a86', 3], treefern: ['#4f8a45', 2.6], cycad: ['#5f9a50', 1.6], giant: ['#d8ccb2', 3.5], geyser: ['#e6dcc0', 3], charred: ['#201c1a', 1], cinderBig: ['#c2541e', 1.8] };
  /* ruins are square: how wide each one is, in meters */
  const WALLS = { prasat: 9.6, prasatS: 5.4, prasatB: 5.7, gate: 7, guardian: 2.2, tier: 3.4, stairs: 6, wallrun: 5 };
  function chart(w) {
    if (paper[w.id]) return paper[w.id];
    const S = 336, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S), d = im.data, e = w.env, col = e.ground.slice ? Array.from({ length: 7 }, (_, i) => e.ground.length === 21 ? [e.ground[i * 3], e.ground[i * 3 + 1], e.ground[i * 3 + 2]].map(v => Math.pow(v, .5)) : M.hex(e.ground[i])) : [], N = w.splatN, snow = e.terr[0], mix = M.mix3;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const X = (.5 - (i + .5) / S) * SPAN, Z = (.5 - (j + .5) / S) * SPAN, o = (M.clamp((Z + w.half) / w.size * N | 0, 0, N - 1) * N + M.clamp((X + w.half) / w.size * N | 0, 0, N - 1)) * 4, path = w.splat[o] / 255, rock = w.splat[o + 1] / 255, grass = w.splat[o + 3] / 255;
      let k = mix(col[1], col[0], .35 + grass * .5); k = mix(k, col[2], M.smooth(.25, .7, path)); k = mix(k, col[3], rock); if (snow) k = mix(k, col[6], snow * .8 * (1 - path * .4) * (1 - rock * .5));
      const g = w.grad(X, Z), sh = M.clamp(1 + (g[0] * .55 + g[1] * -.55), .62, 1.32), dep = w.depth(X, Z); k = k.map(v => v * sh);
      if (w.B.env.land && w.B.env.land[1] && Z > w.B.env.land[1] - 8 && w.h(X, Z) > 9) k = mix([.55, .76, .88], [.86, .93, .97], M.smooth(1.4, .5, Math.hypot(...g)));
      if (dep > 0 && w.lava) k = mix([1, .62, .14], [.86, .24, .04], M.sat(dep / 1.2)); else if (dep > 0 && e.spring && e.spring[3] && Math.hypot(X - e.spring[0], Z - e.spring[1]) < e.spring[2] + 2) k = mix([.9, .62, .2], [.1, .62, .66], M.sat(dep / 1.2));
      else if (dep > 0) k = mix([.32, .52, .58], [.12, .27, .36], M.sat(dep / 2.4)); else if (w.ice && w.h(X, Z) < w.water) k = [.68, .8, .88];
      const out = Math.hypot(X, Z) > w.R ? .42 : 1, q = (j * S + i) * 4; d[q] = k[0] * out * 255; d[q + 1] = k[1] * out * 255; d[q + 2] = k[2] * out * 255; d[q + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    for (const v of w.veg) { const t = WALLS[v.kind]; if (!t) continue; for (let i = 0; i < v.count; i++) { const q = v.data, m = toMap(q[i * 8], q[i * 8 + 2], S), e = t * q[i * 8 + 3]; x.save(); x.translate(m[0], m[1]); x.rotate(Math.atan2(q[i * 8 + 5], q[i * 8 + 4])); x.fillStyle = v.kind === 'tier' ? '#a39c86' : '#d2cab2'; x.strokeStyle = 'rgba(20,24,18,.5)'; x.lineWidth = .8; const h = v.kind === 'tier' ? 1.6 : v.kind === 'gate' || v.kind === 'wallrun' ? e * .4 : e; x.fillRect(-e / 2, -h / 2, e, h); if (v.kind !== 'tier') x.strokeRect(-e / 2, -h / 2, e, h); x.restore(); } }
    for (const v of w.veg) { const t = TREE[v.kind]; if (!t) continue; for (let i = 0; i < v.count; i++) { const q = v.data, X = q[i * 8], Z = q[i * 8 + 2]; if (Math.hypot(X, Z) > w.R + 6) continue; const m = toMap(X, Z, S); x.fillStyle = 'rgba(10,20,14,.35)'; x.beginPath(); x.arc(m[0] + .7, m[1] + .9, t[1] * q[i * 8 + 3], 0, TAU); x.fill(); x.fillStyle = t[0]; x.beginPath(); x.arc(m[0], m[1], t[1] * q[i * 8 + 3], 0, TAU); x.fill(); } }
    x.strokeStyle = 'rgba(244,236,216,.55)'; x.lineWidth = 1.4; x.setLineDash([5, 5]); x.beginPath(); x.arc(S / 2, S / 2, w.R / SPAN * S, 0, TAU); x.stroke();
    return paper[w.id] = c;
  }
  H.chart = chart;
  H.mapOpen = () => !!el.map && !el.map.classList.contains('hide');
  H.toggleMap = () => { if (!el.map) return; el.map.classList.toggle('hide'); mapT = 0; S.click(); };
  /* a tap on the open map: where in the world is it? */
  H.mapAt = (px, py) => { const r = el.map.querySelector('canvas').getBoundingClientRect(), u = (px - r.left) / r.width, v = (py - r.top) / r.height; if (u < 0 || v < 0 || u > 1 || v > 1) return null; const x = (.5 - u) * SPAN, z = (.5 - v) * SPAN, l = Math.hypot(x, z), R = HM.app.hunt.w.R - 3; return l > R ? [x / l * R, z / l * R] : [x, z]; };
  H.spot = (x, z, color) => { spots.push({ x, z, color, t: 40 }); if (spots.length > 6) spots.shift(); };
  function mapFrame(h, dt, mates) {
    for (let i = spots.length - 1; i >= 0; i--) if ((spots[i].t -= dt) <= 0) spots.splice(i, 1);
    if (!H.mapOpen() || (mapT -= dt) > 0) return; mapT = .08;
    const c = el.map.querySelector('canvas'), S = c.clientWidth, dp = Math.min(3, devicePixelRatio || 1); if (!S) return; if (c.width !== Math.round(S * dp)) c.width = c.height = Math.round(S * dp); const x = c.getContext('2d'); x.setTransform(dp, 0, 0, dp, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(chart(h.w), 0, 0, S, S);
    const at = (a, b) => toMap(a, b, S), dot = (p, r, col, a) => { x.globalAlpha = a; x.fillStyle = col; x.beginPath(); x.arc(p[0], p[1], r, 0, TAU); x.fill(); x.globalAlpha = 1; };
    for (const q of heard) { const p = at(q.x, q.z); x.globalAlpha = Math.min(1, q.t / q.life * 2) * .9; x.strokeStyle = q.color; x.lineWidth = 2; x.beginPath(); x.arc(p[0], p[1], 4 + (1 - q.t / q.life) * 7, 0, TAU); x.stroke(); x.globalAlpha = 1; }
    const pin = (a, b, col) => { const p = at(a, b); x.fillStyle = col; x.strokeStyle = '#10201a'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(p[0], p[1]); x.bezierCurveTo(p[0] - 9, p[1] - 11, p[0] - 7, p[1] - 19, p[0], p[1] - 19); x.bezierCurveTo(p[0] + 7, p[1] - 19, p[0] + 9, p[1] - 11, p[0], p[1]); x.fill(); x.stroke(); dot([p[0], p[1] - 12.5], 2.6, '#10201a', 1); };
    for (const q of spots) pin(q.x, q.z, q.color); if (H.flag) pin(H.flag.x, H.flag.z, H.flag.c);
    for (const id in mates) if (mates[id].live) { const p = at(mates[id].x, mates[id].z); dot(p, 6.4, '#10201a', 1); dot(p, 4.8, mates[id].color, 1); }
    const me = h.me, p = at(me.x, me.z); x.save(); x.translate(p[0], p[1]); x.rotate(-me.yaw); const gr = x.createRadialGradient(0, 0, 4, 0, 0, 42); gr.addColorStop(0, 'rgba(255,240,205,.6)'); gr.addColorStop(1, 'rgba(255,240,205,0)'); x.fillStyle = gr; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 42, -Math.PI / 2 - .52, -Math.PI / 2 + .52); x.fill();
    x.fillStyle = '#ff6a1a'; x.strokeStyle = '#fff6e4'; x.lineWidth = 2; x.lineJoin = 'round'; x.beginPath(); x.moveTo(0, -10); x.lineTo(7, 7); x.lineTo(0, 3.4); x.lineTo(-7, 7); x.closePath(); x.fill(); x.stroke(); x.restore();
    x.fillStyle = '#f4ecd8'; x.strokeStyle = 'rgba(10,20,14,.8)'; x.lineWidth = 3; x.font = '800 15px "National Park", sans-serif'; x.textAlign = 'center'; x.strokeText('N', S / 2, 16); x.fillText('N', S / 2, 16);
    const f = H.flag, note = f ? `Mark: ${Math.round(Math.hypot(f.x - me.x, f.z - me.z))} m away` : I.touch ? 'Tap to mark a spot' : 'F marks where you aim'; if (shown.m !== note) { shown.m = note; el.map.querySelector('b').textContent = h.tour.name; el.map.querySelector('span').textContent = note; }
  }

  /* x-ray card after a hit */
  H.report = o => {
    const w = 236, h = 140, p = HM.view.animalPic(o.k.id, w, h, 'xray'); el.rep.innerHTML = `<div id="report"><canvas width="${p.c.width}" height="${p.c.height}"></canvas><b></b><span></span></div>`;
    const c = el.rep.querySelector('canvas'), x = c.getContext('2d'); x.drawImage(p.c, 0, 0);
    const L = o.h.line.map(p.at).map(q => [q[0] * c.width, q[1] * c.height]), col = o.res.crit ? '#ffc64d' : o.res.vital ? '#9be7ff' : '#ff8a4a';
    x.lineCap = 'round'; x.strokeStyle = 'rgba(244,236,216,.55)'; x.lineWidth = 3; x.setLineDash([7, 8]); x.beginPath(); x.moveTo(...L[0]); x.lineTo(...L[1]); x.stroke(); x.setLineDash([]); x.strokeStyle = col; x.lineWidth = 6; x.beginPath(); x.moveTo(...L[1]); x.lineTo(...L[2]); x.stroke(); x.fillStyle = col; x.beginPath(); x.arc(L[1][0], L[1][1], 9, 0, TAU); x.fill();
    el.rep.querySelector('b').textContent = o.res.name; el.rep.querySelector('b').style.color = col; el.rep.querySelector('span').textContent = `Accuracy ${Math.round(o.h.acc * 100)}%, ${Math.round(o.dist)} m`; reportT = o.kill ? 5 : 3.2;
  };

  /* ================= every frame ================= */
  /* drop marks as [distance, pixels below the crosshair], for a screen with px pixels to a unit of slope. The farthest one
     counts most. One that would touch the crosshair or crowd another mark says nothing useful, so it is left out */
  H.marks = (W, lv, px) => { const out = []; for (const m of W.marks.slice().reverse()) { const y = Math.tan(HM.ballistics.drop(Q.vel(W, lv), W.zero, m)) * px; if (y >= 10 && (!out.length || out[out.length - 1][1] - y >= 18)) out.push([m, y]); } return out; };
  /* does the middle, the head or the rump of an animal show from here? */
  const inView = (h, e, a, y) => { const F = HM.fauna, m = a.m, P = h.pose(a), free = q => { const w = h.w.trace(e, q); return !w || w.t > .98; }; return free([a.x, y, a.z]) || free(F.toWorld(P, m.bird ? 2 : 3, [0, 0, 0])) || free(F.toWorld(P, 0, [0, 0, -.2 * m.len])); };
  H.frame = (h, dt, mates) => {
    if (!H.on) return; const p = h.me, g = h.gun, W = g.w, V = HM.view, R = HM.R, w = innerWidth, hh = innerHeight, cam = V.cam, st = h.stat, T = h.tour;
    if (st.score !== lastScore) { lastScore = st.score; el.hScore.textContent = fmt(st.score); const md = Q.medal(T, st.score), top = T.marks.master, nx = HM.MEDALS.slice().reverse().find(m => st.score < T.marks[m.id]); el.hBar.firstChild.style.width = Math.min(100, st.score / top * 100) + '%'; el.hBar.classList.toggle('full', st.score >= top); el.hGoal.textContent = h.scout ? 'Scouting only' : nx ? `${nx.name} at ${fmt(T.marks[nx.id])}` : `${md.name} medal`; }
    const tm = HM.clock(h.left); if (shown.t !== tm) { shown.t = tm; el.hTime.textContent = tm; el.hTime.classList.toggle('low', h.left < 30); if (h.left <= 10 && h.left > 0) S.tick(h.left <= 1); }
    /* ammo */
    const am = W.kind === 'bow' ? `${g.ammo}` : `${g.mag} / ${g.ammo}`, key = W.id + am + (g.re > 0); if (shown.a !== key) { shown.a = key; el.ammo.innerHTML = `<b>${am}</b><span>${g.re > 0 ? 'Reloading' : esc(W.name)}</span>`; }
    const hp = Math.round(p.hp); if (shown.hp !== hp) { shown.hp = hp; el.hp.classList.toggle('hide', hp >= 100); el.hp.querySelector('i').style.width = hp + '%'; }
    /* what is under the crosshair */
    const d = h.aimDir(), e = h.eye(); H.target = null; let bs = 1;
    if (p.down <= 0) for (const a of h.animals) { if (a.state === 'dead') continue; const cy = a.y + a.m.top * a.m.s * .55, dx = a.x - e[0], dy = cy - e[1], dz = a.z - e[2], ds = Math.hypot(dx, dy, dz); if (ds > (W.scope && p.ads > .5 ? 330 : W.vel > 200 ? 150 : 72) * (a.kind.role === 'critter' ? .65 : 1) || ds < 1) continue; const ang = Math.acos(M.clamp((dx * d[0] + dy * d[1] + dz * d[2]) / ds, -1, 1)), size = Math.atan(a.m.R * a.m.s * .85 / ds) + .012 + (W.kind === 'bow' ? .035 : 0), s = ang / size; if (s < bs && inView(h, e, a, cy)) { bs = s; H.target = { a, d: ds, k: 1 - s }; } }
    /* in a blizzard nothing tells the hunter about an animal he cannot see */
    const thick = h.haze > .3 ? 12 + 90 * (1 - h.haze) : 80, rt = H.target && (thick === 80 || H.target.d < thick) ? H.target : null; let txt = rt ? `${W.scope || W.marks.length ? Math.round(rt.d) : 'about ' + Math.max(5, Math.round(rt.d / 5) * 5)} m|${rt.a.kind.name}` : ''; if (I.over) txt = W.shaft ? `Let go|to keep the ${W.kind === 'bow' ? 'arrow' : 'bolt'}` : 'Let go|to hold your fire'; if (shown.r !== txt) { shown.r = txt; const s = txt.split('|'); el.range.innerHTML = txt ? `${s[0]}<small>${esc(s[1])}</small>` : ''; }
    /* crosshair */
    const bow = W.kind === 'bow', open = bow ? M.lerp(27, 8, p.draw) + (p.held > 3 ? (p.held - 3) * 4 : 0) + p.v * 2 : M.lerp(24 + p.v * 5, 9, p.ads) + p.push * 30, C = el.cross.parts, scoped = !!V.scope, full = bow && p.draw >= 1, vis = p.down > 0 ? 0 : 1, iron = !bow && !W.scope && p.ads > .8;
    C[0].style.opacity = vis * (scoped || iron ? 0 : 1); C[0].classList.toggle('full', full); const tk = vis * (scoped || iron ? 0 : .9); C[1].style.opacity = C[2].style.opacity = C[3].style.opacity = tk; C[1].style.left = -open - 13 + 'px'; C[2].style.left = open + 'px'; C[3].style.top = open + 'px';
    /* drop marks */
    const fk = Math.tan(cam.fov / 2), mk = p.ads > .6 ? H.marks(W, g.lv, hh / 2 / fk) : [], mkey = mk.map(m => m[1].toFixed(0)).join(); if (shown.m !== mkey) { shown.m = mkey; el.marks.innerHTML = mk.map(m => `<u class="mk" data-d="${m[0]}" style="top:${m[1]}px"></u>`).join(''); }
    if (mk.length) C[3].style.opacity = 0;      /* the marks take the place of the lower hair */
    scopeView(scoped ? W : null, w, hh); if (scoped) { const q = p.push > .004 ? `translate(-50%, -50%) translate(${(-p.side * 420).toFixed(1)}px, ${(-p.push * 30).toFixed(1)}px) scale(${(1 + p.push * .09).toFixed(3)})` : ''; if (shown.sc !== q) { shown.sc = q; el.scope.firstElementChild.style.transform = q; } } else shown.sc = '';
    compass(h, dt, cam, mates);
    /* names over friends, marks over nervous animals */
    const live = {}; for (const id in mates) { const m = mates[id]; if (!m.live) continue; live[id] = 1; let t = tags[id]; if (!t) { t = tags[id] = document.createElement('div'); t.className = 'tagn'; el.tags.appendChild(t); } const q = R.project(m.x, m.y + 2.05 - m.c * .5, m.z), far = Math.hypot(m.x - e[0], m.z - e[2]); if (q) { t.style.display = ''; t.style.left = q[0] * w + 'px'; t.style.top = q[1] * hh + 'px'; t.style.color = m.color; const s = m.name + (far > 25 ? ` ${Math.round(far)} m` : ''); if (t.textContent !== s) t.textContent = s; } else t.style.display = 'none'; } for (const id in tags) if (!live[id]) { tags[id].remove(); delete tags[id]; }
    let n = 0; if (!scoped) for (const a of h.animals) { if (n > 5) break; const al = a.state === 'alert', fl = (a.state === 'flee' || a.state === 'charge' || a.state === 'fly') && a.st < 1.5; if (!al && !fl) continue; if (M.dist2(a.x, a.z, e[0], e[2]) > thick * thick) continue; const q = R.project(a.x, a.y + a.m.top * a.m.s * 1.12 + .25, a.z); if (!q || q[0] < 0 || q[0] > 1) continue; let t = eyes[n]; if (!t) { t = eyes[n] = document.createElement('div'); t.className = 'eyeb'; el.tags.appendChild(t); } n++; t.style.display = ''; t.textContent = al ? '?' : '!'; t.style.color = al ? '#ffe08a' : '#ff6a3a'; t.style.left = q[0] * w + 'px'; t.style.top = q[1] * hh + 'px'; t.style.opacity = al ? .45 + a.aw * .55 : 1; } for (let i = n; i < eyes.length; i++) eyes[i].style.display = 'none';
    /* party scores */
    const ms = Object.values(mates).filter(m => m.live), mk2 = ms.map(m => m.name + m.score + m.color + (m.hp <= 0)).join(); if (shown.p !== mk2) { shown.p = mk2; el.hMates.innerHTML = ms.map(m => `<div class="mt"><i class="pip" style="background:${m.color}"></i>${esc(m.name)}${m.hp <= 0 ? ' (down)' : ''}<b>${fmt(m.score)}</b></div>`).join(''); }
    /* messages */
    sayT -= dt; if (sayT <= 0) { const q = sayQ.shift(); if (q) { el.say.innerHTML = '<div></div>'; el.say.firstChild.textContent = q[0]; if (q[2]) el.say.firstChild.className = 'hot'; sayT = q[1] / 1000; } else if (el.say.firstChild) el.say.innerHTML = ''; }
    if (reportT > 0) { reportT -= dt; if (reportT <= 0) el.rep.innerHTML = ''; }
    if (I.touch) { const s = $('#bSwap'); if (s) s.style.display = p.guns.length > 1 ? '' : 'none'; $('#bCrouch').classList.toggle('on', I.crouch); sight(p, g, W, bow); $('#bMap').classList.toggle('on', H.mapOpen()); const dr = I.fire && (bow ? p.draw > .05 : p.hold && g.re <= 0 && p.ads > .1); if (!dr) I.over = false; $('#touch').classList.toggle('drawn', dr); $('#bRecall').classList.toggle('on', I.over); }
    mapFrame(h, dt, mates);
  };
  let scopeKey = '';
  function scopeView(W, w, h) {
    const k = W ? w + 'x' + h + W.id : ''; if (k === scopeKey && !el.scope.classList.contains('hide') === !!W) return; scopeKey = k; el.scope.className = W ? '' : 'hide'; if (!W) { el.scope.innerHTML = ''; return; }
    const r = Math.min(w, h) / Math.max(w, h) * 470, big = W.zoom > 4; el.scope.innerHTML = `<svg viewBox="-500 -500 1000 1000"><defs><radialGradient id="sg" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${r}"><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient></defs><path fill="#050706" fill-rule="evenodd" d="M-900-900H900V900H-900zM0 ${-r}A${r} ${r} 0 1 0 0 ${r}A${r} ${r} 0 1 0 0 ${-r}z"/><circle r="${r}" fill="url(#sg)"/><g stroke="#0a0a0a" stroke-width="1.6" fill="none"><path d="M${-r} 0H-6M6 0H${r}M0 ${-r}V-6M0 6V${r}"/><path stroke-width="6" d="M${-r} 0H${-r * .45}M${r * .45} 0H${r}M0 ${r * .45}V${r}"/>${big ? [-3, -2, -1, 1, 2, 3].map(i => `<path d="M${i * r * .11}-5v10M-5 ${i * r * .11}h10"/>`).join('') : ''}</g><circle r="2.2" fill="#ff3b1a"/></svg>`;
  }
  function compass(h, dt, cam, mates) {
    const c = el.comp, w = c.clientWidth, dp = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * dp)) { c.width = Math.round(w * dp); c.height = 44 * dp; } const x = c.getContext('2d'); x.setTransform(dp, 0, 0, dp, 0, 0); x.clearRect(0, 0, w, 44);
    const span = 1.15, mid = w / 2, at = yaw => { const r = -M.wrap(yaw - cam.yaw); return Math.abs(r) > span ? null : mid + r / span * mid; }, fade = X => 1 - Math.pow(Math.abs(X - mid) / mid, 3);
    x.textAlign = 'center'; x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 3; x.fillStyle = '#f4ecd8';
    for (let i = 0; i < 24; i++) { const X = at(-i * TAU / 24); if (X === null) continue; x.globalAlpha = fade(X); if (i % 6 === 0) { x.font = '800 17px "National Park", sans-serif'; x.fillText('NESW'[i / 6], X, 17); } else x.fillRect(X - 1, i % 3 ? 9 : 6, 2, i % 3 ? 6 : 10); }
    const dot = (wx, wz, col, a, r) => { let X = at(Math.atan2(wx - cam.x, wz - cam.z)); if (X === null) { const q = -M.wrap(Math.atan2(wx - cam.x, wz - cam.z) - cam.yaw); X = q > 0 ? w - 5 : 5; } x.globalAlpha = a; x.fillStyle = col; x.beginPath(); x.arc(X, 29, r, 0, TAU); x.fill(); };
    for (let i = heard.length - 1; i >= 0; i--) { const q = heard[i]; q.t -= dt; if (q.t <= 0) { heard.splice(i, 1); continue; } dot(q.x, q.z, q.color, Math.min(1, q.t / q.life * 2) * (q.big ? .7 + .3 * Math.sin(q.t * 6) : .8), q.big ? 5.5 : 3.6); }
    for (const id in mates) if (mates[id].live) dot(mates[id].x, mates[id].z, mates[id].color, 1, 4.6);
    if (H.flag) dot(H.flag.x, H.flag.z, H.flag.c, 1, 5.5);
    x.globalAlpha = 1;
  }

  /* ================= controls ================= */
  const I = HM.input = { keys: {}, touch: false, fire: false, tap: false, crouch: false, dx: 0, dy: 0, mx: 0, mz: 0, run: false, swap: false, reload: false, cancel: false, over: false, ping: false, mark: null, locked: false, free: false, edge: [0, 0] };
  I.reset = () => { I.keys = {}; I.fire = I.tap = I.aim = I.crouch = I.run = I.swap = I.reload = I.cancel = I.over = I.ping = false; I.mark = null; I.dx = I.dy = I.mx = I.mz = 0; I.edge = [0, 0]; };
  /* let go without shooting */
  I.drop = () => { if (I.fire) I.cancel = true; I.fire = I.tap = I.aim = I.over = false; };
  const live = () => HM.app.mode === 'hunt' && !HM.app.paused;
  I.init = canvas => {
    addEventListener('keydown', e => { if (!live()) return; const k = e.code; if (/^(Key[WASDCRQFEZM]|Space|Arrow|Shift|Digit[12]|Tab|Escape|KeyP)/.test(k)) { if (k !== 'Escape') e.preventDefault(); } if (e.repeat) return; I.keys[k] = true; if (k === 'KeyC' || k === 'KeyZ') I.crouch = !I.crouch; if (k === 'KeyR') I.reload = true; if (k === 'KeyQ' || k === 'Tab') I.swap = true; if (k === 'Digit1' || k === 'Digit2') { const g = HM.app.hunt.me; if (g.slot !== +k.slice(5) - 1) I.swap = true; } if (k === 'KeyF') I.ping = true; if (k === 'KeyM') H.toggleMap(); if (k === 'KeyP' || k === 'Escape') HM.app.pause(); });
    addEventListener('keyup', e => { I.keys[e.code] = false; }); addEventListener('blur', () => { I.keys = {}; I.drop(); });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('mousedown', e => { if (!live() || I.touch) return; e.preventDefault(); if (!I.locked && !I.free) { I.lock(); return; } if (e.button === 0) I.fire = I.tap = true; if (e.button === 2) { I.aim = true; if (HM.app.hunt.me.draw > 0) I.cancel = true; } });
    addEventListener('mouseup', e => { if (e.button === 0) I.fire = false; if (e.button === 2) I.aim = false; });
    addEventListener('mousemove', e => { if (HM.app.mode !== 'hunt') { HM.view.pointer = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; return; } if (!live() || I.touch || !(I.locked || I.free)) return; const k = .0021 * sens(); I.dx += M.clamp(e.movementX, -220, 220) * k; I.dy += M.clamp(e.movementY, -220, 220) * k; if (I.free) { const X = e.clientX / innerWidth, Y = e.clientY / innerHeight; I.edge = [X < .08 ? -1 : X > .92 ? 1 : 0, Y < .06 ? -1 : Y > .94 ? 1 : 0]; } });
    addEventListener('wheel', e => { if (live() && Math.abs(e.deltaY) > 8 && HM.app.hunt.me.swapT <= 0) I.swap = true; }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const was = I.locked; I.locked = document.pointerLockElement === canvas; if (I.locked) I.free = false; if (was && !I.locked && live()) HM.app.pause(); });
    document.addEventListener('pointerlockerror', () => { I.free = true; }); I.canvas = canvas;
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !HM.app.touch) { HM.app.touch = true; if (HM.app.mode === 'hunt' && !HM.app.paused) H.touch(true); } else if (e.pointerType === 'mouse' && HM.app.touch && HM.app.mode === 'hunt') { HM.app.touch = false; H.touch(false); } }, true);
  };
  I.lock = () => { if (HM.app.touch) return; try { const r = I.canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { I.free = true; }); } catch (e) { I.free = true; } setTimeout(() => { if (!I.locked && HM.app.mode === 'hunt') I.free = true; }, 900); };
  I.unlock = () => { if (document.exitPointerLock && I.locked) document.exitPointerLock(); };
  const sens = () => { const s = HM.save.p.set, z = HM.view.cam ? HM.view.cam.fov / 1.05 : 1; return s.sens * M.clamp(z, .1, 1.2) * (s.invert ? 1 : 1); };
  /* One handler owns every finger. Buttons are found by where they are drawn, not by what the browser
     says was touched, so nothing on the screen can swallow a touch meant for them */
  I.bindTouch = t => {
    const stick = t.querySelector('#stick'), knob = stick.querySelector('i'), fingers = new Map();
    const button = (x, y) => { let best = null, bd = 13; for (const b of document.querySelectorAll('#touch button, #hud .pause')) { const r = b.getBoundingClientRect(); if (!r.width) continue; const d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) - r.width / 2; if (d < bd) { bd = d; best = b; } } return best; };
    const onMap = (x, y) => { if (!H.mapOpen()) return false; const r = el.map.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom; };
    /* how far a finger is from the recall button, which is only there while a weapon is drawn or raised */
    const recall = (x, y) => { if (!t.classList.contains('drawn')) return 99; const r = t.querySelector('#bRecall').getBoundingClientRect(); return Math.hypot(Math.min(0, x - r.left - r.width / 2), Math.min(0, y - r.top - r.height / 2)) - r.width / 2; };     /* past it, in the corner, counts as on it */
    const look = (f, x, y, now, slow) => { const d = Math.max(4, now - f.t), dx = x - f.x, dy = y - f.y, v = Math.hypot(dx, dy) / d, k = .0047 * sens() * M.lerp(.72, 1.75, M.sat(v / 1.7)) * (H.target && v < 1.2 ? .55 : 1) * (slow || 1); I.dx += dx * k; I.dy += dy * k; f.x = x; f.y = y; f.t = now; if (f.log) { f.log.push([now, dx, dy, dx * k, dy * k]); if (f.log.length > 40) f.log.shift(); } };
    /* a finger slips a little as it lifts. If it was resting until then, the shot goes where it rested */
    const settle = (f, now) => { const a = [0, 0, 0, 0], b = [0, 0]; for (const q of f.log) if (q[0] > now - 50) for (let i = 0; i < 4; i++) a[i] += q[i + 1]; else if (q[0] > now - 200) { b[0] += q[1]; b[1] += q[2]; } if (Math.hypot(a[0], a[1]) < 6 && Math.hypot(b[0], b[1]) < 5) { I.dx -= a[2]; I.dy -= a[3]; } };
    const rest = () => { I.mx = I.mz = 0; I.run = false; knob.style.transform = ''; stick.style.left = stick.style.bottom = ''; stick.classList.remove('on'); };
    const TAP = { bCrouch: () => { I.crouch = !I.crouch; }, bSwap: () => { I.swap = true; }, bMap: () => H.toggleMap(), bRecall: () => { I.cancel = true; } };
    const down = (id, x, y, now) => {
      if (fingers.has(id)) up(id, x, y, now, true); const b = button(x, y), f = { k: 'look', x, y, x0: x, y0: y, t: now };
      if (b && b.id === 'bFire') { f.k = 'fire'; f.log = []; I.fire = I.tap = true; } else if (b) { f.k = 'tap'; if (TAP[b.id]) TAP[b.id](); else { S.click(); HM.app.pause(); return; } } else if (onMap(x, y)) f.k = 'map';
      else if (x < innerWidth * .46 && y > innerHeight * .28 && ![...fingers.values()].some(q => q.k === 'move')) { f.k = 'move'; stick.style.left = x - 62 + 'px'; stick.style.bottom = innerHeight - y - 62 + 'px'; stick.classList.add('on'); }
      fingers.set(id, f);
    };
    const move = (id, x, y, now) => {
      const f = fingers.get(id); if (!f) return; if (f.k === 'look') { look(f, x, y, now); return; }
      if (f.k === 'fire') { const d = recall(x, y); I.over = d < 8; if (I.over) { f.x = x; f.y = y; f.t = now; } else look(f, x, y, now, M.clamp(d / 14, .4, 1)); return; } if (f.k !== 'move') return;
      const dx = x - f.x0, dy = y - f.y0, l = Math.hypot(dx, dy), m = Math.min(1, l / 46), a = l ? [dx / l, dy / l] : [0, 0]; knob.style.transform = `translate(${a[0] * m * 44}px,${a[1] * m * 44}px)`; I.mx = a[0] * m; I.mz = -a[1] * m; I.run = l > 72 && -a[1] > .6;
    };
    const up = (id, x, y, now, lost) => {
      const f = fingers.get(id); if (!f) return; fingers.delete(id);
      if (f.k === 'move') rest(); else if (f.k === 'fire') { if (lost || recall(x, y) < 8) I.drop(); else settle(f, now); I.fire = I.over = false; } else if (f.k === 'map' && !lost && Math.hypot(x - f.x0, y - f.y0) < 14) { const q = H.mapAt(x, y); if (q) I.mark = q; }
    };
    const each = (e, fn, lost) => { if (e.cancelable) e.preventDefault(); const l = e.changedTouches; for (let i = 0; i < l.length; i++) fn(l[i].identifier, l[i].clientX, l[i].clientY, e.timeStamp, lost); };
    if ('ontouchstart' in root) {
      const o = { passive: false }; t.addEventListener('touchstart', e => each(e, down), o); t.addEventListener('touchmove', e => each(e, move), o); t.addEventListener('touchend', e => each(e, up), o); t.addEventListener('touchcancel', e => each(e, up, true), o);
    } else {
      const go = (fn, lost) => e => { if (e.pointerType === 'mouse') return; if (fn === down) try { t.setPointerCapture(e.pointerId); } catch (x) { /* fine without */ } fn(e.pointerId, e.clientX, e.clientY, e.timeStamp, lost); };
      t.addEventListener('pointerdown', go(down)); t.addEventListener('pointermove', go(move)); t.addEventListener('pointerup', go(up)); t.addEventListener('pointercancel', go(up, true));
    }
  };
  /* one frame of input for the hunt */
  I.read = dt => {
    const k = I.keys, inv = HM.save.p.set.invert ? -1 : 1, kx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), kz = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), shift = !!(k.ShiftLeft || k.ShiftRight);
    const o = { mx: I.touch ? I.mx : kx, mz: I.touch ? I.mz : kz, dx: I.dx + I.edge[0] * dt * 1.7, dy: (I.dy + I.edge[1] * dt * .9) * inv, fire: I.fire || I.tap, two: !I.touch, aim: I.aim, crouch: I.crouch, run: shift || (I.run && !I.crouch), swap: I.swap, reload: I.reload, cancel: I.cancel, ping: I.ping, mark: I.mark };
    if (shift && o.mz > .3 && I.crouch) I.crouch = o.crouch = false;      /* on a phone only the crouch button changes this */
    I.dx = I.dy = 0; I.tap = I.swap = I.reload = I.cancel = I.ping = false; I.mark = null; return o;
  };
})(typeof window !== 'undefined' ? window : globalThis);
