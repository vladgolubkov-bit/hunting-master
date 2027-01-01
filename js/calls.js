/* Hunting Master: the voices of the four far tours, and what else can be heard there. Made with the throats, whistles and
   breaths of sounds.js. Living animals follow recordings and field descriptions; the extinct ones are built from what
   their skulls, crests and closest relatives allow. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, Y = HM.sounds, { vox, whistle, air, hit, mix, tube } = Y.kit, { K, seq, rr, pick, wings, bark, howl, grunt, squeal, rnd, FORM } = Y.parts, C = Y.CALLS, A = Y.AIR;
  const { DEER, ELK, WOLF, BEAR, BIG, BOAR, CAT, GATOR, HEN } = FORM;
  /* throats: a gnu talks through its nose, a lion's is half a metre long, a trunk is two metres of brass */
  const GNU = [[390, 110], [980, 200], [2150, 340], [3200, 480]], LION = tube(.37, 6, 1.35), ROAR = [[260, 120], [620, 190], [1150, 280], [2000, 420], [3100, 620]], BRASS = [[520, 170], [1150, 230], [1900, 320], [3100, 480], [4700, 760]], CHEST = [[85, 60], [210, 95], [400, 150], [760, 260]], OX = [[300, 110], [760, 190], [1500, 300], [2400, 420]], HYENA = tube(.2, 5, 1.15), DUCKBILL = [[165, 40], [330, 60], [520, 90], [860, 150], [1400, 260]], KING = [[120, 70], [310, 120], [640, 200], [1250, 330], [2300, 560]];
  /* one roar of a great cat: opened mouth, folds that flap rather than ring */
  const roar = (t, f, o) => () => vox(Object.assign({ t, f: [[0, f * .55], [.14, f * 1.15], [.45, f * 1.05], [.8, f * .8], [1, f * .45]], a: [[0, 0], [.08, .9], [.35, 1], [.75, .8], [1, 0]], m: [[0, .66], [.22, 1.12], [.6, 1.02], [1, .68]], jit: .05, shim: .3, sub: .45, chaos: [[0, .25], [.3, .62], [.75, .45], [1, .2]], am: [25, .28], br: 3600, breath: .42, puff: .2, form: ROAR }, o)), rumble = (t, f, o) => () => vox(Object.assign({ t, f: [[0, f * .85], [.4, f * 1.1], [1, f * .85]], a: [[0, 0], [.25, .9], [.7, 1], [1, 0]], jit: .08, shim: .3, sub: .3, br: 900, breath: .25, am: [f * .9, .3], puff: .25, form: CHEST, hp: 28 }, o));
  const trumpet = (t, f, o) => () => vox(Object.assign({ t, f: [[0, f * .55], [.1, f * 1.02], [.35, f * 1.18], [.7, f * 1.1], [1, f * .62]], a: [[0, 0], [.05, 1], [.6, .95], [.88, .6], [1, 0]], m: [[0, .78], [.2, 1.1], [1, .85]], br: 9500, breath: .28, jit: .02, shim: .12, chaos: [[0, .15], [.25, .38], [.7, .5], [1, .2]], sub: .25, vib: [19, .02], oq: .42, form: BRASS, hp: 180 }, o)), hiss = (t, hi, lo) => () => air({ t, a: [[0, 0], [.15, .9], [.6, 1], [1, 0]], band: [[hi, hi * .85, 1.2, 1], [hi * 2, hi * 1.7, 1.2, .7], [lo || 700, (lo || 700) * .8, 1, .35]], puff: .16, rough: 13 });
  const gnu = (t, f, o) => grunt(t, f, GNU, Object.assign({ br: 2200, breath: .25, shim: .2, jit: .04 }, o)), moo = (t, f, o) => () => vox(Object.assign({ t, f: [[0, f * .8], [.2, f * 1.12], [.6, f * 1.05], [1, f * .7]], a: [[0, 0], [.14, .9], [.6, 1], [1, 0]], m: [[0, .74], [.35, 1.04], [1, .76]], jit: .025, shim: .16, br: 2300, breath: .2, chaos: .12, form: OX }, o));
  const snap = k => () => hit({ t: .16, ring: [[190 * k, .022, 1], [430 * k, .014, .9], [980 * k, .008, .8], [2100 * k, .004, .5]], click: [1, .003, 6000] });

  Object.assign(C, {
    /* ---------- savanna ---------- */
    wildebeest: {
      idle: { n: 4, db: -6, reach: 90, make: () => { let t = 0; return seq(1 + Math.floor(rnd() * 3), i => { const T = rr(.24, .42), at = t; t += T + rr(.2, .5); return [at, 1 - i * .15, gnu(T, rr(112, 150))]; }); } },
      alarm: { n: 3, db: -2, reach: 130, make: () => [[0, 1, K.blow(rr(.2, .3), .82)], [rr(.4, .6), .7, gnu(.2, 160, { chaos: .2 })]] },
      charge: { n: 2, db: -1, reach: 110, make: () => [[0, .9, K.blow(.22, .78)], [.26, 1, gnu(.6, 120, { chaos: .35, sub: .4 })]] },
      hurt: { n: 2, db: -1, reach: 130, make: () => [[0, 1, moo(rr(.7, .95), 170, { chaos: .35, sub: .3, form: GNU })]] }
    },
    zebra: {
      /* kwa-ha, kwa-ha: a bark going out, a wheeze coming in */
      idle: { n: 3, db: -3, reach: 190, make: () => { const g = rr(.36, .42), f = rr(.94, 1.08); return seq(6 + Math.floor(rnd() * 4), i => [i * g / 2 + rr(-.01, .01), (i % 2 ? .55 : 1) * (1 - i * .04), () => vox(i % 2 ? { t: .15, f: [[0, 520 * f], [.5, 760 * f], [1, 610 * f]], br: 4200, breath: .9, chaos: .2, form: HYENA } : { t: .17, f: [[0, 620 * f], [.25, 1080 * f], [1, 700 * f]], a: [[0, 0], [.1, 1], [.5, .8], [1, 0]], m: [[0, .8], [.3, 1.16], [1, .82]], br: 7000, breath: .22, chaos: .16, form: HYENA })]); } },
      alarm: { n: 2, db: -2, reach: 140, make: () => [[0, 1, K.blow(.2, 1)], [.34, .8, bark(.15, 620, HYENA, .2)]] },
      hurt: { n: 1, db: -1, reach: 140, make: () => [[0, 1, squeal(.8, 820, HYENA)]] }
    },
    gazelle: {
      alert: { n: 2, db: -8, reach: 40, make: () => [[0, 1, K.thump(92, .016)], [.2, .7, K.thump(90, .016)]] },
      alarm: { n: 2, db: -4, reach: 90, make: () => [[0, 1, K.blow(.13, 1.25)]] },
      hurt: { n: 1, db: -3, reach: 100, make: () => [[0, 1, () => vox({ t: .55, f: [[0, 420], [.2, 640], [1, 380]], br: 5200, breath: .2, chaos: .28, form: DEER })]] }
    },
    guinea: {
      /* a rasping kek-kek-kek that gives every hunter away */
      idle: { n: 3, db: -5, reach: 110, make: v => v === 2 ? seq(4, i => [i * .42, 1, () => vox({ t: .2, f: [[0, 950], [.45, 1050], [.55, 1500], [1, 1650]], br: 8000, breath: .15, chaos: .12, form: HEN })]) : seq(9 + Math.floor(rnd() * 6), i => [i * .135 + rr(-.01, .01), .6 + .4 * (i % 2), () => vox({ t: .07, f: [[0, 1150], [.4, 1350], [1, 900]], br: 8000, breath: .35, chaos: .35, form: HEN })]) },
      flush: { n: 2, db: -1, reach: 120, make: () => [...wings(12, 12, 10, 680, .5), ...seq(8, i => [.1 + i * .12, .8, () => vox({ t: .07, f: [[0, 1250], [.4, 1500], [1, 950]], br: 8000, breath: .35, chaos: .4, form: HEN })])] }
    },
    hyena: {
      /* the whoop that starts deep and swings up, and the giggle */
      idle: { n: 3, db: -2, reach: 260, echo: 1.3, make: v => v === 2 ? seq(9 + Math.floor(rnd() * 5), i => [i * .125 + rr(-.012, .012), .6 + .4 * Math.sin(i), () => vox({ t: .1, f: [[0, 620 + 120 * (i % 2)], [.4, 900 + 140 * (i % 3)], [1, 560]], br: 4600, breath: .1, form: HYENA })]) : (() => { let t = 0; const f = rr(.9, 1.1); return seq(3 + Math.floor(rnd() * 3), i => { const T = rr(1, 1.35), at = t; t += T + rr(.5, .9); return [at, 1 - i * .1, () => vox({ t: T, f: [[0, 250 * f], [.45, 330 * f], [.68, 480 * f], [.84, 880 * f], [1, 640 * f]], a: [[0, 0], [.15, .7], [.6, .9], [.84, 1], [1, 0]], m: [[0, .82], [.84, 1.16], [1, .95]], br: 1700, breath: .07, jit: .006, form: HYENA })]; }); })() },
      alarm: { n: 2, db: -3, reach: 110, make: () => [[0, 1, bark(.2, 300, HYENA, .35)], [.35, .8, K.growl(.5, 90, HYENA)]] },
      growl: { n: 3, db: -6, reach: 80, make: () => [[0, 1, K.growl(rr(1, 1.4), 74, HYENA, { am: [24, .3] })], ...seq(4, i => [1.1 + i * .13, .6, () => vox({ t: .1, f: [[0, 560], [.4, 820], [1, 520]], br: 4200, breath: .12, form: HYENA })])] },
      charge: { n: 3, db: 0, reach: 150, make: () => [[0, .8, K.growl(.6, 90, HYENA, { br: 3200, chaos: .4 })], ...seq(9, i => [.1 + i * .1, .8, () => vox({ t: .085, f: [[0, 700], [.4, 1050 + 160 * (i % 2)], [1, 640]], br: 5200, breath: .15, chaos: .12, form: HYENA })])] },
      lunge: { n: 2, db: 0, reach: 70, make: () => [[0, .8, K.pop(1.1)], [.02, 1, K.growl(.35, 130, HYENA, { br: 4200, chaos: .5 })]] },
      hurt: { n: 2, db: -1, reach: 130, make: () => seq(5, i => [i * .15, 1 - i * .13, K.yelp(.14, 980 - i * 60, HYENA)]) }
    },
    lion: {
      /* a few moans, the full roars, and a run of grunts that fades away. On a still night it carries eight kilometres */
      idle: { n: 2, db: 1, reach: 260, echo: 1.9, make: () => { let t = 0; const f = rr(.92, 1.08), l = []; for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) { const T = rr(1.3, 1.8); l.push([t, .7 + .15 * i, roar(T, 132 * f, { form: LION })]); t += T + rr(.25, .5); } for (let i = 0; i < 5; i++) { l.push([t, .85 - i * .12, roar(rr(.38, .46), (118 - i * 5) * f, { form: LION, m: [[0, .8], [.3, 1], [1, .75]] })]); t += rr(.72, .86); } return l; } },
      alarm: { n: 2, db: -2, reach: 120, make: () => [[0, .8, hiss(.6, 2300)], [.1, 1, K.growl(1, 58, LION, { am: [23, .35] })]] },
      growl: { n: 3, db: -4, reach: 90, make: () => [[0, 1, K.growl(rr(1.5, 2.1), rr(46, 54), LION, { am: [22, .4], br: 1500, breath: .5 })]] },
      charge: { n: 2, db: 2, reach: 190, make: () => [[0, .8, K.growl(.35, 70, LION, { chaos: .5 })], [.2, 1.1, roar(1.15, 165, { chaos: [[0, .4], [.4, .75], [1, .4]] })], [1.4, .8, roar(.5, 150)]] },
      lunge: { n: 2, db: 1, reach: 90, make: () => [[0, 1, roar(.55, 185, { chaos: .7, br: 5200 })]] },
      hurt: { n: 2, db: 1, reach: 170, make: () => [[0, 1, roar(rr(.8, 1), 210, { chaos: .6, br: 5200 })]] }
    },
    elephant: {
      /* most of the time only a rumble that you feel more than hear */
      idle: { n: 3, db: -3, reach: 170, make: v => v === 2 ? [[0, .7, trumpet(.7, 380)], [.8, 1, rumble(1.8, 31)]] : [[0, 1, rumble(rr(2.2, 3), rr(27, 33))]] },
      alarm: { n: 2, db: 1, reach: 260, echo: 1.3, make: () => [[0, 1, trumpet(rr(.9, 1.2), 430)], [.2, .4, rumble(1.6, 34)]] },
      charge: { n: 3, db: 3, reach: 260, echo: 1.5, make: () => [[0, 1, trumpet(rr(1.2, 1.6), rr(440, 500), { chaos: [[0, .2], [.3, .55], [.7, .65], [1, .3]] })], [.1, .6, rumble(1.8, 36, { chaos: .4 })], [1.7, .7, trumpet(.6, 470)]] },
      lunge: { n: 2, db: 2, reach: 120, make: () => [[0, 1, trumpet(.5, 540, { chaos: .6 })], [0, .7, K.huff(.4, 260, .4)]] },
      hurt: { n: 2, db: 2, reach: 220, make: () => [[0, 1, trumpet(1, 600, { chaos: .6, sub: .5 })], [.1, .5, rumble(1.4, 38, { chaos: .5 })]] }
    },
    /* ---------- drowned temple ---------- */
    sambar: {
      idle: { n: 2, db: -8, reach: 60, make: () => [[0, 1, grunt(.3, 105, ELK, { br: 1700 })]] },
      /* the honk that tells the whole forest a tiger is about */
      alarm: { n: 3, db: 0, reach: 190, echo: .8, make: () => { let t = 0; return seq(1 + Math.floor(rnd() * 3), i => { const at = t; t += rr(.9, 1.4); return [at, 1 - i * .12, () => vox({ t: .2, f: [[0, 330], [.18, 640], [.55, 560], [1, 300]], a: [[0, 0], [.05, 1], [.5, .8], [1, 0]], br: 6000, breath: .2, chaos: .2, sub: .2, form: [[620, 150], [1350, 230], [2500, 380]] })]; }); } },
      charge: { n: 1, db: -1, reach: 110, make: () => [[0, 1, K.blow(.25, .74)], [.3, .8, grunt(.5, 96, ELK)]] },
      hurt: { n: 1, db: -1, reach: 140, make: () => [[0, 1, moo(.9, 190, { chaos: .35, form: ELK })]] }
    },
    buffalo: {
      idle: { n: 3, db: -6, reach: 90, make: () => [[0, 1, moo(rr(.8, 1.2), rr(92, 112))]] },
      alarm: { n: 2, db: -2, reach: 120, make: () => [[0, 1, K.huff(.3, 300, .5)], [.45, .8, K.blow(.24, .7)]] },
      charge: { n: 2, db: 1, reach: 140, make: () => [[0, .9, K.huff(.24, 290, .6)], [.26, 1, moo(.9, 105, { chaos: .45, sub: .4, br: 3200 })]] },
      lunge: { n: 1, db: 0, reach: 80, make: () => [[0, 1, K.huff(.3, 320, .7)], [.02, .8, () => hit({ t: .2, ring: [[240, .03, 1], [560, .02, .8], [1200, .01, .5]], click: [.8, .002, 6000] })]] },
      hurt: { n: 2, db: 0, reach: 150, make: () => [[0, 1, moo(1, 155, { chaos: .4, sub: .35 })]] }
    },
    muntjac: {
      /* the barking deer: one hard bark after another, for minutes */
      idle: { n: 2, db: -3, reach: 170, make: () => seq(3 + Math.floor(rnd() * 3), i => [i * rr(.95, 1.15), 1 - i * .08, bark(.2, 400, FORM.YOTE, .28)]) },
      alarm: { n: 2, db: -2, reach: 150, make: () => seq(2, i => [i * .5, 1, bark(.19, 440, FORM.YOTE, .35)]) },
      hurt: { n: 1, db: -2, reach: 110, make: () => [[0, 1, squeal(.5, 900, FORM.FOX)]] }
    },
    peacock: {
      idle: { n: 3, db: -1, reach: 220, echo: .8, make: () => { const f = rr(.95, 1.05); return seq(3 + Math.floor(rnd() * 3), i => [i * rr(.72, .8), 1 - i * .06, () => vox({ t: rr(.5, .6), f: [[0, 560 * f], [.3, 900 * f], [.5, 1180 * f], [.75, 1080 * f], [1, 620 * f]], a: [[0, 0], [.1, .7], [.5, 1], [.8, .8], [1, 0]], m: [[0, .75], [.5, 1.18], [1, .8]], br: 9000, breath: .12, chaos: .14, sub: .15, form: [[900, 180], [2100, 300], [3400, 450]] })]); } },
      flush: { n: 2, db: -1, reach: 130, make: () => [...wings(12, 8, 7, 520, .7), [.1, .9, () => vox({ t: .3, f: [[0, 700], [.3, 1150], [1, 700]], br: 9000, chaos: .3, form: HEN })]] }
    },
    monitor: { idle: { n: 2, db: -10, reach: 40, make: () => [[0, 1, hiss(.8, 2600)]] }, alarm: { n: 2, db: -5, reach: 70, make: () => [[0, 1, hiss(rr(1.1, 1.5), 2300)]] }, charge: { n: 2, db: -1, reach: 90, make: () => [[0, 1, hiss(1.1, 1800, 520)], [.1, .5, K.growl(.8, 60, GATOR)]] }, lunge: { n: 1, db: 0, reach: 70, make: () => [[0, 1, snap(1.2)]] }, hurt: { n: 1, db: -2, reach: 90, make: () => [[0, 1, hiss(.9, 2000, 480)]] } },
    panther: {
      /* a leopard's rasp: a saw going through wood, out and back */
      idle: { n: 3, db: -3, reach: 180, make: () => seq(10 + Math.floor(rnd() * 5), i => [i * .44, (i % 2 ? .6 : 1) * (1 - i * .025), () => mix([[0, 1, vox({ t: .3, f: [[0, i % 2 ? 72 : 88], [.5, i % 2 ? 80 : 104], [1, 66]], a: [[0, 0], [.2, 1], [.7, .9], [1, 0]], br: 2600, breath: .9, chaos: .45, am: [26, .35], form: LION })], [0, .5, air({ t: .3, a: [[0, 0], [.3, 1], [1, 0]], band: [[i % 2 ? 1500 : 1100, 900, 1, 1], [2900, 2300, 1, .5]] })]])]) },
      growl: { n: 2, db: -5, reach: 80, make: () => [[0, 1, K.growl(rr(1.2, 1.6), 62, CAT, { am: [25, .4], breath: .5 })]] },
      alarm: { n: 1, db: -4, reach: 90, make: () => [[0, 1, hiss(.8, 2700)], [.2, .8, K.growl(.8, 64, CAT)]] },
      charge: { n: 2, db: 1, reach: 150, make: () => [[0, 1, roar(.8, 230, { form: CAT, br: 6500, chaos: .6 })], [.8, .7, K.growl(.5, 90, CAT, { chaos: .5 })]] },
      lunge: { n: 1, db: 1, reach: 80, make: () => [[0, 1, roar(.4, 260, { form: CAT, br: 6500, chaos: .7 })]] }, hurt: { n: 1, db: 0, reach: 140, make: () => [[0, 1, squeal(.8, 640, CAT, { chaos: .5 })]] }
    },
    tiger: {
      /* aaa-oom: one long moan that opens and shuts again */
      idle: { n: 3, db: 1, reach: 260, echo: 1.3, make: () => { let t = 0; const f = rr(.92, 1.08); return seq(2 + Math.floor(rnd() * 2), i => { const T = rr(1.5, 2), at = t; t += T + rr(.7, 1.2); return [at, 1 - i * .15, () => vox({ t: T, f: [[0, 92 * f], [.25, 205 * f], [.55, 190 * f], [.8, 118 * f], [1, 74 * f]], a: [[0, 0], [.15, .8], [.4, 1], [.75, .7], [1, 0]], m: [[0, .68], [.3, 1.14], [.6, 1.02], [.85, .66], [1, .6]], jit: .025, shim: .2, sub: .3, chaos: [[0, .1], [.4, .36], [1, .12]], br: 2900, breath: .3, form: LION })]; }); } },
      growl: { n: 3, db: -3, reach: 90, make: () => [[0, 1, K.growl(rr(1.5, 2.2), rr(42, 50), LION, { am: [19, .45], br: 1600, breath: .55 })]] },
      alarm: { n: 2, db: -3, reach: 100, make: () => [[0, 1, () => mix(seq(3, i => [i * .09, 1, air({ t: .07, a: [[0, 0], [.2, 1], [1, 0]], band: [[900, 700, 1, 1], [2200, 1700, 1, .5]] })]))], [.4, .9, K.growl(1, 50, LION)]] },
      charge: { n: 2, db: 3, reach: 210, make: () => [[0, .7, K.growl(.25, 66, LION, { chaos: .6 })], [.1, 1.2, roar(1.2, 190, { chaos: [[0, .5], [.35, .8], [1, .4]], br: 4600 })]] },
      lunge: { n: 2, db: 2, reach: 100, make: () => [[0, 1, roar(.6, 215, { chaos: .75, br: 5600 })]] },
      hurt: { n: 2, db: 1, reach: 180, make: () => [[0, 1, roar(rr(.8, 1.05), 235, { chaos: .6, br: 5600 })]] }
    },
    /* ---------- mammoth steppe ---------- */
    bison: {
      idle: { n: 3, db: -5, reach: 90, make: () => { let t = 0; return seq(1 + Math.floor(rnd() * 3), i => { const T = rr(.35, .6), at = t; t += T + rr(.25, .6); return [at, rr(.75, 1), grunt(T, rr(50, 64), BIG, { breath: .5, br: 1400, am: [21, .3] })]; }); } },
      alarm: { n: 2, db: -1, reach: 130, make: () => [[0, 1, K.huff(.32, 260, .5)], [.5, .8, K.huff(.26, 280, .5)]] },
      charge: { n: 2, db: 1, reach: 160, make: () => [[0, .9, K.huff(.24, 280, .6)], [.24, 1.1, roar(1.1, 78, { form: BIG, br: 2800 })]] },
      hurt: { n: 2, db: 1, reach: 170, make: () => [[0, 1, roar(1, 118, { form: BIG, br: 3200, chaos: .5 })]] }
    },
    giantelk: {
      idle: { n: 3, db: 0, reach: 240, echo: 1.4, make: () => { let t = 0; return seq(2 + Math.floor(rnd() * 2), i => { const T = i ? rr(1, 1.4) : rr(1.9, 2.4), at = t; t += T + rr(.3, .6); return [at, 1 - i * .16, () => vox({ t: T, f: [[0, 66], [.2, 104], [.65, 96], [1, 60]], a: [[0, 0], [.14, .9], [.7, 1], [1, 0]], m: [[0, 1.16], [.35, .92], [.8, .88], [1, 1.05]], br: 3200, breath: .35, jit: .025, shim: .18, chaos: [[0, .05], [.5, .24], [1, .05]], form: tube(.74, 8, 1.2) })]; }); } },
      alarm: { n: 2, db: 0, reach: 170, make: () => [[0, 1, K.blow(.34, .7)], [.6, .8, grunt(.3, 120, ELK, { chaos: .3 })]] },
      charge: { n: 1, db: 0, reach: 130, make: () => [[0, .9, K.blow(.26, .68)], [.3, 1, roar(.8, 96, { form: ELK })]] }, hurt: { n: 1, db: 0, reach: 160, make: () => [[0, 1, moo(1, 140, { chaos: .35, form: ELK })]] }
    },
    saiga: {
      /* through that nose everything sounds like a horn under a blanket */
      idle: { n: 2, db: -7, reach: 70, make: () => [[0, 1, () => vox({ t: rr(.4, .6), f: [[0, 150], [.3, 190], [1, 130]], br: 1500, breath: .3, am: [34, .3], form: [[250, 90], [700, 180], [1500, 300]] })]] },
      alarm: { n: 2, db: -4, reach: 90, make: () => [[0, 1, K.blow(.18, .9)]] }, hurt: { n: 1, db: -3, reach: 100, make: () => [[0, 1, () => vox({ t: .6, f: [[0, 300], [.2, 460], [1, 280]], br: 4200, chaos: .3, form: GNU })]] }
    },
    grouse: {
      idle: { n: 2, db: -6, reach: 80, make: () => seq(7, i => [i * .17 + (i > 4 ? .2 : 0), 1 - i * .07, () => vox({ t: .11, f: [[0, 520], [.4, 760], [1, 480]], br: 5200, breath: .3, chaos: .2, form: HEN })]) },
      flush: { n: 2, db: -2, reach: 100, make: () => [...wings(16, 13, 11, 620, .55), ...seq(5, i => [.1 + i * .17, .7, () => vox({ t: .1, f: [[0, 560], [.4, 840], [1, 500]], br: 5200, breath: .3, chaos: .25, form: HEN })])] }
    },
    direwolf: {
      idle: { n: 4, db: 0, reach: 260, echo: 1.8, make: v => { const f = rr(270, 340), T = rr(3.2, 4.4), l = [[0, 1, howl(T, f)]]; l.push([rr(.8, 1.4), .6, howl(T * rr(.8, 1), f * pick([.8, 1.19, 1.26]))]); if (v % 2) l.push([rr(1.6, 2.2), .5, howl(T * .8, f * pick([.67, 1.5]))]); return l; } },
      alarm: { n: 2, db: -2, reach: 120, make: () => [[0, 1, bark(.24, 205, BEAR, .4)], [.5, .7, K.huff(.22, 380, .5)]] },
      growl: { n: 3, db: -4, reach: 85, make: () => [[0, 1, K.growl(rr(1.2, 1.7), rr(44, 52), BEAR, { am: [23, .4], breath: .5 })]] },
      charge: { n: 3, db: 1, reach: 150, make: () => [[0, .9, K.growl(1, 52, BEAR, { br: 2700, chaos: .35 })], [rr(.6, .9), 1.1, bark(.25, 225, BEAR, .6)], [1.2, .9, bark(.22, 235, BEAR, .6)]] },
      lunge: { n: 2, db: 1, reach: 80, make: () => [[0, 1, bark(.2, 210, BEAR, .7)], [.15, .7, K.pop(1)]] }, hurt: { n: 2, db: 0, reach: 130, make: () => seq(3, i => [i * .26, 1 - i * .18, K.yelp(.22, 560 - i * 50, BEAR)]) }
    },
    woollyrhino: {
      idle: { n: 2, db: -5, reach: 80, make: () => [[0, 1, K.huff(.5, 220, .4)], [.9, .8, grunt(.5, 46, BIG, { br: 1200, breath: .6 })]] },
      alarm: { n: 2, db: 0, reach: 140, make: () => seq(3, i => [i * .36, 1 - i * .1, K.huff(.24, 300 + i * 20, .4)]) },
      /* it comes like a steam engine */
      charge: { n: 2, db: 2, reach: 170, make: () => [...seq(9, i => [i * .19, 1, K.huff(.15, 330, .5)]), [.2, .7, roar(1.1, 84, { form: BIG })]] },
      lunge: { n: 1, db: 1, reach: 90, make: () => [[0, 1, K.huff(.4, 280, .8)], [.02, .8, snap(.8)]] }, hurt: { n: 1, db: 1, reach: 170, make: () => [[0, 1, squeal(1, 480, BOAR, { chaos: .5 })], [0, .6, roar(1, 96, { form: BIG })]] }
    },
    sabertooth: {
      idle: { n: 3, db: 1, reach: 240, echo: 1.6, make: () => { let t = 0; return seq(3, i => { const T = rr(.8, 1.2), at = t; t += T + rr(.25, .5); return [at, .8 + i * .1, roar(T, rr(100, 118), { form: BEAR, br: 3900 })]; }); } },
      growl: { n: 3, db: -3, reach: 90, make: () => [[0, 1, K.growl(rr(1.4, 2), rr(40, 48), BEAR, { am: [18, .5], br: 1800, breath: .6 })]] },
      alarm: { n: 2, db: -2, reach: 110, make: () => [[0, .8, hiss(.7, 2000)], [.1, 1, K.growl(1.1, 50, BEAR)]] },
      charge: { n: 2, db: 3, reach: 200, make: () => [[0, .8, K.growl(.3, 62, BEAR, { chaos: .6 })], [.18, 1.2, roar(1.3, 142, { form: BEAR, chaos: [[0, .5], [.4, .8], [1, .4]], br: 4600 })]] },
      lunge: { n: 2, db: 2, reach: 100, make: () => [[0, 1, roar(.6, 170, { form: BEAR, chaos: .7, br: 5000 })]] }, hurt: { n: 2, db: 1, reach: 170, make: () => [[0, 1, roar(.95, 190, { form: BEAR, chaos: .6, br: 5000 })]] }
    },
    mammoth: {
      idle: { n: 3, db: -2, reach: 220, echo: 1, make: v => v === 2 ? [[0, .8, trumpet(1.1, 260, { vib: [14, .02] })], [1, 1, rumble(2.2, 25)]] : [[0, 1, rumble(rr(2.6, 3.4), rr(22, 27))]] },
      alarm: { n: 2, db: 2, reach: 260, echo: 1.8, make: () => [[0, 1, trumpet(rr(1.3, 1.6), 300)], [.2, .6, rumble(2, 28)]] },
      charge: { n: 2, db: 3, reach: 260, echo: 2, make: () => [[0, 1, trumpet(rr(1.6, 2), 330, { chaos: [[0, .2], [.3, .5], [.7, .65], [1, .3]] })], [.1, .8, rumble(2.2, 30, { chaos: .45 })]] },
      lunge: { n: 1, db: 2, reach: 130, make: () => [[0, 1, trumpet(.6, 390, { chaos: .6 })], [0, .8, K.huff(.5, 210, .4)]] }, hurt: { n: 2, db: 2, reach: 230, make: () => [[0, 1, trumpet(1.3, 430, { chaos: .6, sub: .5 })], [.1, .6, rumble(1.8, 32, { chaos: .5 })]] }
    },
    /* ---------- caldera ---------- */
    parasaur: {
      /* the crest is a trombone: two metres of bent pipe with a low, round note */
      idle: { n: 3, db: 0, reach: 260, echo: 1.8, make: v => { const f = rr(.94, 1.08), T = rr(1.6, 2.2), n = (t, T, a, b) => [t, 1, () => vox({ t: T, f: [[0, a * .9], [.12, a], [.5, a * 1.01], [.62, b], [.9, b * .99], [1, b * .85]], a: [[0, 0], [.12, .9], [.5, 1], [.85, .9], [1, 0]], br: 1500, breath: .1, jit: .004, shim: .05, vib: [5, .008], oq: .55, form: DUCKBILL })]; return v === 1 ? [n(0, T, 98 * f, 147 * f), n(T + .4, T * .8, 110 * f, 82 * f)] : [n(0, T, 82 * f, 123 * f)]; } },
      alarm: { n: 2, db: 1, reach: 220, echo: 1, make: () => seq(3, i => [i * .32, 1, () => vox({ t: .26, f: [[0, 130], [.3, 196 + i * 14], [1, 165]], br: 2600, breath: .12, chaos: .15, form: DUCKBILL })]) },
      charge: { n: 1, db: 1, reach: 170, make: () => [[0, 1, () => vox({ t: 1, f: [[0, 90], [.3, 165], [1, 80]], br: 3000, chaos: .4, sub: .3, form: DUCKBILL })]] },
      hurt: { n: 2, db: 1, reach: 190, make: () => [[0, 1, () => vox({ t: 1.1, f: [[0, 140], [.2, 262], [.6, 220], [1, 110]], br: 4200, chaos: .4, sub: .35, form: DUCKBILL })]] }
    },
    compy: {
      idle: { n: 3, db: -7, reach: 60, make: () => { let t = 0; return seq(4 + Math.floor(rnd() * 5), () => { const at = t; t += rr(.09, .22); return [at, rr(.6, 1), () => whistle({ t: rr(.05, .09), f: [[0, 2100], [.4, 3000], [1, 1900]], h: [.3, .12], air: .6, q: 5 })]; }); } },
      alarm: { n: 2, db: -5, reach: 80, make: () => seq(4, i => [i * .1, 1, () => whistle({ t: .08, f: [[0, 2600], [.3, 3500], [1, 2300]], h: [.35, .15], air: .6, q: 5 })]) }, hurt: { n: 1, db: -4, reach: 80, make: () => [[0, 1, () => whistle({ t: .4, f: [[0, 2400], [.2, 3600], [1, 1700]], h: [.4, .2], air: 1, q: 4, am: [60, .4] })]] }
    },
    ptero: {
      idle: { n: 2, db: -2, reach: 200, echo: .9, make: () => seq(2, i => [i * .9, 1 - i * .2, () => vox({ t: .7, f: [[0, 1050], [.15, 1900], [.6, 1600], [1, 900]], a: [[0, 0], [.08, 1], [.6, .8], [1, 0]], br: 10000, breath: .3, chaos: .5, sub: .3, form: [[1300, 250], [2900, 420], [4700, 650]] })]) },
      flush: { n: 2, db: 0, reach: 160, make: () => [...wings(9, 4.6, 4, 330, 1), [.1, .9, () => vox({ t: .6, f: [[0, 1100], [.2, 2100], [1, 950]], br: 10000, breath: .3, chaos: .55, form: [[1300, 250], [2900, 420], [4700, 650]] })]] }
    },
    raptor: {
      idle: { n: 3, db: -3, reach: 170, make: v => v === 2 ? [[0, 1, () => vox({ t: 1.3, f: [[0, 62], [.5, 74], [1, 58]], br: 2400, breath: .5, am: [17, .85], form: HYENA })]] : seq(3, i => [i * rr(.28, .36), 1 - i * .1, () => vox({ t: .2, f: [[0, 380], [.2, 720], [1, 420]], a: [[0, 0], [.08, 1], [.5, .6], [1, 0]], br: 5200, breath: .3, chaos: .3, form: HYENA })]) },
      growl: { n: 3, db: -4, reach: 90, make: () => [[0, 1, () => vox({ t: rr(1, 1.5), f: [[0, 54], [.5, 66], [1, 50]], br: 2100, breath: .6, am: [14, .9], chaos: .3, form: BEAR })], [rr(.3, .7), .5, hiss(.7, 2400)]] },
      alarm: { n: 2, db: -2, reach: 130, make: () => seq(2, i => [i * .26, 1, () => vox({ t: .2, f: [[0, 480], [.2, 900], [1, 500]], br: 6000, chaos: .35, form: HYENA })]) },
      charge: { n: 3, db: 1, reach: 180, make: () => [[0, 1, () => vox({ t: rr(.8, 1), f: [[0, 520], [.14, 1180], [.55, 1020], [1, 480]], a: [[0, 0], [.06, 1], [.6, .9], [1, 0]], br: 8500, breath: .35, chaos: [[0, .3], [.4, .7], [1, .3]], sub: .4, am: [48, .3], form: HYENA })], [.1, .6, K.growl(.9, 84, BEAR, { chaos: .5 })]] },
      lunge: { n: 2, db: 1, reach: 90, make: () => [[0, 1, () => vox({ t: .4, f: [[0, 620], [.2, 1350], [1, 560]], br: 8500, breath: .4, chaos: .7, form: HYENA })], [.05, .7, snap(1.5)]] }, hurt: { n: 2, db: 0, reach: 150, make: () => [[0, 1, squeal(.7, 1050, HYENA, { chaos: .5 })]] }
    },
    triceratops: {
      idle: { n: 3, db: -2, reach: 190, echo: .8, make: () => [[0, 1, moo(rr(1.4, 2), rr(54, 66), { form: BIG, chaos: .2, sub: .25, br: 1900 })]] },
      alarm: { n: 2, db: 1, reach: 170, make: () => [[0, 1, K.huff(.5, 220, .5)], [.6, .9, moo(.8, 74, { form: BIG, chaos: .35 })]] },
      charge: { n: 2, db: 3, reach: 220, make: () => [[0, .9, K.huff(.3, 240, .6)], [.2, 1.2, roar(1.7, 74, { form: BIG, br: 3200, chaos: .55 })]] },
      lunge: { n: 1, db: 2, reach: 110, make: () => [[0, 1, K.huff(.45, 240, .8)], [.02, .9, () => hit({ t: .3, ring: [[130, .05, 1], [310, .03, .8], [760, .012, .5]], click: [.9, .003, 5000] })]] }, hurt: { n: 2, db: 2, reach: 210, make: () => [[0, 1, roar(1.3, 112, { form: BIG, br: 3600, chaos: .55 })]] }
    },
    rex: (() => {
      /* a throat you could stand in: a floor of thunder, a scream on top of it, and all that breath */
      const king = (t, f, v) => [[0, 1, () => vox({ t, f: [[0, 30 * f], [.14, 62 * f], [.5, 56 * f], [.8, 44 * f], [1, 26 * f]], a: [[0, 0], [.08, .9], [.45, 1], [.8, .7], [1, 0]], m: [[0, .7], [.25, 1.14], [.7, 1], [1, .7]], jit: .08, shim: .35, sub: .5, chaos: [[0, .4], [.4, .8], [1, .3]], am: [19, .35], br: 3800, breath: .55, form: KING, hp: 26 })], [.06, .55 * v, () => vox({ t: t * .8, f: [[0, 150 * f], [.18, 390 * f], [.5, 330 * f], [1, 120 * f]], a: [[0, 0], [.1, 1], [.6, .8], [1, 0]], m: [[0, .8], [.3, 1.15], [1, .8]], br: 6500, breath: .4, sub: .5, chaos: .75, am: [33, .35], form: ROAR })], [.1, .5, () => air({ t: t * .9, a: [[0, 0], [.2, 1], [.6, .6], [1, 0]], band: [[700, 420, .8, 1], [1900, 1200, .8, .6]] })]];
      return { roar: { n: 2, db: 5, reach: 260, echo: 2.8, make: () => king(rr(3, 3.5), 1, 1) }, idle: { n: 2, db: 1, reach: 240, echo: 1.4, make: () => [[0, 1, rumble(3, 21, { chaos: .4, am: [11, .6] })], [.4, .5, () => king(2, .8, .2)[0][2]()]] }, growl: { n: 2, db: 1, reach: 130, make: () => [[0, 1, rumble(2.6, 20, { chaos: .5, am: [9, .7], form: KING })]] }, alarm: { n: 1, db: 2, reach: 200, make: () => king(1.4, 1.05, .6) }, charge: { n: 2, db: 4, reach: 260, echo: 1.8, make: () => king(rr(2, 2.4), 1.12, 1.2) }, lunge: { n: 2, db: 3, reach: 140, make: () => [[0, .8, snap(.6)], ...king(.9, 1.3, 1)] }, hurt: { n: 2, db: 4, reach: 240, echo: 1.5, make: () => king(1.5, 1.45, 1.4) } };
    })()
  });
  /* the same throat, smaller or larger */
  const deeper = (from, k, more) => { const o = {}; for (const n in C[from]) o[n] = Object.assign({}, C[from][n], { pitch: k }, more && more[n]); return o; };
  C.warthog = deeper('boar', 1.28); C.lioness = deeper('lion', 1.16); /* a legend comes alone and seldom, so one take of its long call is enough */ C.kingmane = deeper('lion', .8, { idle: { echo: 2.6, db: 3, n: 1 } }); C.oldtusk = deeper('elephant', .78, { idle: { n: 2 }, charge: { echo: 2.2, db: 4, n: 2 } }); C.croc = deeper('gator', .82); C.moonfang = deeper('tiger', .82, { idle: { echo: 2.2, db: 3, n: 1 } }); C.frosttusk = deeper('mammoth', .8, { idle: { n: 2 }, charge: { echo: 2.8, db: 4 } });

  /* ---------------- what else can be heard ---------------- */
  Object.assign(A, {
    hornbill: { n: 2, make: () => { let t = 0; const f = rr(.95, 1.06); return seq(13, i => { const at = t; t += .34 * Math.pow(.9, i) + .09; return [at, .5 + i * .04, () => whistle({ t: .11, f: [[0, 760 * f], [.4, 940 * f], [1, 700 * f]], h: [.25, .08], air: .15 })]; }); } },
    lark: { n: 3, make: () => { let t = 0; const f = rr(.92, 1.08); return seq(5, i => { const at = t, T = rr(.09, .24); t += T + rr(.03, .09); const a = rr(2600, 4200) * f; return [at, rr(.6, 1), () => whistle({ t: T, f: [[0, a], [.5, a * rr(.8, 1.25)], [1, a * rr(.7, 1.1)]], h: [.05], air: .05 })]; }); } },
    cicada: { n: 2, make: () => [[0, 1, () => air({ t: rr(3.5, 5), a: [[0, 0], [.2, .8], [.7, 1], [1, 0]], band: [[5600, 5900, 5, 1], [7900, 8200, 5, .6]], puff: .05 }).map((v, i) => v * (.55 + .45 * Math.sign(Math.sin(i * .0118))))]] },
    gibbon: { n: 2, make: () => { let t = 0; const f = rr(.94, 1.07); return seq(6, i => { const T = .55 + i * .07, at = t; t += T + .12 * Math.pow(.8, i); return [at, .6 + i * .07, () => whistle({ t: T, f: [[0, 520 * f], [.35, (640 + i * 40) * f], [1, (880 + i * 110) * f]], a: [[0, 0], [.25, .8], [.8, 1], [1, 0]], h: [.12, .03], air: .05 })]; }); } },
    barbet: { n: 2, make: () => { const f = rr(.94, 1.06); return seq(12, i => [i * .29, .8, () => whistle({ t: .12, f: [[0, 820 * f], [.3, 900 * f], [1, 840 * f]], h: [.1], air: .05 })]); } },
    koel: { n: 2, make: () => seq(5, i => [i * .95, .7 + i * .07, () => whistle({ t: .55, f: [[0, 780 + i * 60], [.3, 900 + i * 70], [.55, 1250 + i * 95], [1, 1400 + i * 110]], h: [.08], air: .05 })]) },
    drip: { n: 3, make: () => { const f = rr(900, 1700); return [[0, 1, () => hit({ t: .12, ring: [[f, .018, 1], [f * 1.7, .01, .4]], drop: -.3 })]]; } },
    /* ice that gives way somewhere in the glacier: a shot, then thunder */
    crack: { n: 3, make: () => [[0, .8, () => hit({ t: .25, ring: [[180, .05, 1], [420, .02, .8], [1300, .006, .8], [3100, .003, .6]], click: [1, .004, 9000] })], [.05, 1, () => air({ t: rr(1.8, 2.8), a: [[0, 0], [.04, 1], [.25, .6], [.6, .3], [1, 0]], band: [[120, 70, .7, 1], [300, 160, .8, .5]], rough: 9, puff: .5 })]] },
    /* gas that breaks through the crust */
    blub: { n: 3, make: () => seq(2 + Math.floor(rnd() * 3), i => [i * rr(.16, .3), 1 - i * .15, () => hit({ t: .22, ring: [[rr(70, 110), .045, 1], [rr(150, 220), .025, .5]], drop: -.5, click: [.12, .01, 900] })]) },
    /* the mountain talking in its sleep */
    far: { n: 2, make: () => [[0, 1, () => air({ t: rr(3.5, 5), a: [[0, 0], [.12, .8], [.3, 1], [.65, .4], [1, 0]], band: [[75, 45, .6, 1], [190, 90, .7, .45]], rough: 7, puff: .6 })]] }
  });
  Object.assign(Y.LAND, {
    savanna: { sec: 2.6, db: -30, last: [2.2, 1.4, .6, .2], wall: [[.7, -32, 1300, .2, .5], [1.3, -36, 800, .3, -.4]] },
    jungle: { sec: 2.2, db: -19, last: [1.6, 1.3, .7, .25], wall: [[.14, -23, 2300, .06, -.5], [.31, -28, 1500, .1, .6], [.6, -32, 900, .2, -.2]] },
    steppe: { sec: 4.4, db: -28, last: [2.8, 1.8, .9, .3], wall: [[.55, -17, 3600, .05, .1], [.9, -23, 2200, .09, -.5], [1.8, -31, 800, .3, .5]] },
    caldera: { sec: 4.8, db: -24, last: [3.4, 2.4, 1.1, .35], wall: [[.42, -19, 2600, .06, .7], [.66, -21, 2100, .08, -.7], [1.05, -25, 1400, .14, .2], [1.9, -31, 800, .3, -.3]] }
  });
})(typeof window !== 'undefined' ? window : globalThis);
