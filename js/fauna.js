/* Hunting Master: animal and hunter models, skeletons and hit zones. How animals move is in motion.js.
   Bones for four-legged animals: 0 hips 1 chest 2 neck 3 head 4-5 ears 6-7 tail
   8-10 front left 11-13 front right 14-16 back left 17-19 back right. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, m4 = HM.m4, MB = HM.MB;
  const F = HM.fauna = {};
  const hx = M.hex, mix = M.mix3, sm = M.smooth, TAU = Math.PI * 2;
  const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

  /* ---------------- shapes, in metres: [z, y, half width, half height] ---------------- */
  /* Takes a little off the length of a trunk: everything behind the shoulder moves up, the hind legs and the tail with it */
  const short = (S, k) => { const z0 = S.fl.j[0][0], q = z => z > z0 ? z : z0 + (z - z0) * k, d = q(S.hl.j[0][0]) - S.hl.j[0][0], t = S.tail, v = p => [p[0], p[1], q(p[2]), ...p.slice(3)]; return Object.assign({}, S, { body: S.body.map(r => [q(r[0]), ...r.slice(1)]), hl: Object.assign({}, S.hl, { j: S.hl.j.map(r => [r[0] + d, ...r.slice(1)]) }), tail: Object.assign({}, t, { p: v(t.p) }), heart: v(S.heart), lung: v(S.lung) }); };
  const DEER = short({
    body: [[-.67, .87, .04, .06], [-.61, .86, .12, .15], [-.46, .84, .168, .2], [-.22, .81, .16, .19], [.04, .785, .175, .215], [.28, .775, .185, .24], [.46, .8, .165, .235], [.58, .86, .115, .17], [.65, .91, .055, .08]],
    neck: [[.36, .85, .1, .15], [.53, .97, .1, .158], [.65, 1.1, .078, .116], [.735, 1.225, .064, .084], [.78, 1.3, .056, .066]],
    head: [[.71, 1.3, .05, .06], [.775, 1.315, .08, .088], [.87, 1.29, .08, .088], [.965, 1.235, .056, .064], [1.055, 1.19, .043, .049], [1.115, 1.162, .038, .04], [1.132, 1.155, .018, .018]], hd: -.105,
    fl: { x: .112, j: [[.43, .8, .088], [.4, .56, .053], [.43, .32, .032], [.418, .09, .0215], [.45, 0, .0295]] },
    hl: { x: .118, j: [[-.44, .84, .128], [-.35, .6, .076], [-.55, .4, .033], [-.5, .09, .0215], [-.47, 0, .0295]] },
    ear: { p: [.056, 1.365, .755], d: [.16, .115, -.05], w: .05 }, eye: [.073, 1.31, .885, .0185],
    tail: { p: [0, .92, -.65], d: [0, -.24, -.09], r: [.05, .022], flag: true },
    heart: [0, .69, .37, .088], lung: [0, .78, .27, .2], brain: [0, 1.33, .8, .05], hoof: true, gz: [1.98, -1.0]
  }, .86);
  const stretch = (s, k) => {     /* same animal, other proportions */
    const o = Object.assign({}, s, k); return o;
  };
  const fat = (rows, a, b) => rows.map(r => [r[0], r[1], r[2] * a, r[3] * (b || a)]);
  const SHAPES = {
    deer: DEER,
    pronghorn: stretch(DEER, { neck: fat(DEER.neck, 1.05), body: fat(DEER.body, 1.03, 1), ear: { p: [.06, 1.375, .755], d: [.085, .135, -.03], w: .04 }, tail: { p: [0, .9, DEER.tail.p[2] - .03], d: [0, -.1, -.07], r: [.04, .02] } }),
    elk: stretch(DEER, { neck: fat(DEER.neck, 1.3, 1.26), body: fat(DEER.body, 1.1, 1.08), tail: { p: [0, .9, DEER.tail.p[2] - .035], d: [0, -.12, -.05], r: [.038, .02] } }),
    ram: short({
      body: [[-.62, .8, .05, .07], [-.56, .79, .14, .17], [-.4, .77, .19, .225], [-.16, .75, .195, .23], [.08, .73, .205, .25], [.3, .74, .205, .265], [.46, .78, .175, .245], [.57, .83, .12, .18], [.63, .87, .06, .09]],
      neck: [[.36, .84, .12, .17], [.52, .96, .13, .18], [.63, 1.08, .105, .14], [.7, 1.17, .085, .105]],
      head: [[.63, 1.18, .05, .06], [.7, 1.2, .08, .088], [.8, 1.17, .076, .085], [.9, 1.11, .052, .06], [.99, 1.05, .042, .047], [1.03, 1.025, .036, .036], [1.045, 1.015, .015, .015]],
      fl: { x: .125, j: [[.42, .74, .095], [.39, .5, .062], [.43, .28, .04], [.41, .08, .031], [.44, 0, .04]] },
      hl: { x: .13, j: [[-.42, .78, .14], [-.33, .54, .085], [-.52, .34, .042], [-.47, .08, .031], [-.44, 0, .04]] },
      ear: { p: [.07, 1.19, .69], d: [.09, .01, -.04], w: .026 }, eye: [.071, 1.19, .81, .016],
      tail: { p: [0, .85, -.61], d: [0, -.09, -.05], r: [.035, .02] }, heart: [0, .64, .36, .09], lung: [0, .73, .26, .21], brain: [0, 1.21, .73, .052], hoof: true, gz: [1.75, -1.0]
    }, 0.92),
    boar: {
      body: [[-.64, .6, .04, .06], [-.56, .6, .14, .165], [-.38, .6, .195, .215], [-.12, .62, .215, .25], [.12, .66, .235, .305], [.32, .71, .235, .34], [.48, .71, .2, .29], [.6, .69, .13, .2]],
      neck: [[.36, .72, .18, .26], [.56, .715, .185, .25], [.7, .69, .16, .21]],
      head: [[.6, .7, .11, .16], [.71, .685, .15, .19], [.83, .625, .126, .16], [.96, .54, .086, .11], [1.06, .475, .064, .078], [1.13, .44, .062, .066], [1.14, .437, .014, .014]],
      fl: { x: .135, j: [[.4, .54, .095], [.38, .36, .064], [.42, .2, .037], [.41, .06, .03], [.44, 0, .036]] },
      hl: { x: .14, j: [[-.42, .57, .135], [-.34, .38, .078], [-.49, .25, .037], [-.45, .06, .029], [-.42, 0, .035]] },
      ear: { p: [.105, .82, .69], d: [.085, .135, .02], w: .066 }, eye: [.116, .715, .82, .015],
      tail: { p: [0, .66, -.63], d: [0, -.22, -.06], r: [.014, .012] }, heart: [0, .55, .32, .088], lung: [0, .64, .22, .19], brain: [0, .725, .72, .052], hoof: true, gz: [.36, .12], crest: true
    },
    bear: short({
      body: [[-.8, .74, .06, .08], [-.71, .74, .2, .22], [-.5, .74, .29, .3], [-.2, .73, .3, .315], [.1, .74, .3, .325], [.36, .78, .29, .335], [.56, .8, .23, .285], [.69, .82, .15, .2]],
      neck: [[.46, .82, .2, .24], [.66, .88, .2, .235], [.84, .93, .17, .185]],
      head: [[.73, .93, .11, .12], [.83, .955, .168, .168], [.96, .935, .152, .15], [1.06, .885, .098, .098], [1.17, .845, .072, .072], [1.24, .825, .06, .056], [1.255, .82, .02, .02]],
      fl: { x: .195, j: [[.45, .68, .155], [.41, .44, .115], [.45, .24, .088], [.44, .08, .082], [.5, .015, .092]] },
      hl: { x: .195, j: [[-.5, .7, .2], [-.4, .46, .14], [-.56, .27, .09], [-.5, .07, .082], [-.44, .015, .092]] },
      ear: { p: [.12, 1.08, .84], d: [.03, .075, -.015], w: .055, round: true }, eye: [.085, .985, 1.02, .017],
      tail: { p: [0, .84, -.79], d: [0, -.05, -.07], r: [.05, .03] }, heart: [0, .63, .4, .1], lung: [0, .74, .26, .25], brain: [0, .99, .89, .062], paw: true, gz: [.85, -.05]
    }, 0.93),
    wolf: short({
      body: [[-.57, .73, .04, .06], [-.51, .72, .115, .14], [-.35, .71, .142, .165], [-.1, .7, .14, .17], [.12, .69, .16, .205], [.32, .7, .168, .222], [.46, .73, .145, .195], [.55, .77, .09, .13]],
      neck: [[.33, .76, .135, .17], [.48, .84, .148, .182], [.6, .925, .125, .152], [.67, .98, .096, .105]],
      head: [[.58, .972, .06, .07], [.65, .995, .106, .1], [.735, .982, .1, .093], [.81, .95, .071, .071], [.885, .926, .051, .055], [.95, .911, .043, .045], [.985, .905, .036, .037], [.998, .903, .014, .014]],
      fl: { x: .088, j: [[.35, .7, .08], [.33, .47, .05], [.345, .27, .033], [.342, .07, .028], [.385, .012, .037]] },
      hl: { x: .092, j: [[-.41, .7, .108], [-.32, .48, .064], [-.49, .3, .031], [-.45, .07, .027], [-.4, .012, .036]] },
      ear: { p: [.062, 1.055, .645], d: [.032, .118, -.012], w: .044 }, eye: [.066, 1.012, .785, .0125],
      tail: { p: [0, .77, -.56], d: [0, -.38, -.2], r: [.07, .075], bushy: true }, heart: [0, .61, .32, .07], lung: [0, .7, .22, .155], brain: [0, 1.03, .67, .046], paw: true, gz: [1.15, -.45]
    }, .87),
    cougar: short({
      body: [[-.62, .64, .04, .06], [-.55, .64, .11, .14], [-.38, .63, .138, .165], [-.12, .61, .13, .152], [.12, .6, .142, .17], [.34, .62, .148, .185], [.48, .65, .125, .165], [.57, .69, .08, .11]],
      neck: [[.38, .68, .115, .15], [.5, .745, .115, .142], [.59, .8, .1, .118], [.66, .835, .078, .088]],
      head: [[.585, .84, .048, .064], [.641, .856, .09, .095], [.705, .852, .1, .098], [.761, .838, .092, .091], [.809, .819, .073, .079], [.853, .803, .063, .07], [.889, .795, .054, .06], [.902, .793, .036, .04], [.907, .793, .013, .014]],
      fl: { x: .092, j: [[.38, .62, .085], [.36, .41, .057], [.375, .24, .042], [.372, .065, .038], [.41, .012, .046]] },
      hl: { x: .098, j: [[-.44, .63, .122], [-.34, .43, .072], [-.51, .27, .038], [-.47, .065, .034], [-.42, .012, .044]] },
      ear: { p: [.06, .925, .65], d: [.022, .05, -.01], w: .034, round: true }, eye: [.0575, .877, .795, .0145], face: [.585, .84, .8],
      tail: { p: [0, .68, -.6], d: [0, -.4, -.5], r: [.034, .03], long: true }, heart: [0, .54, .33, .075], lung: [0, .62, .22, .165], brain: [0, .88, .69, .048], paw: true, snout: 1, gz: [.9, -.35]
    }, .86),
    rabbit: {
      body: [[-.175, .13, .02, .03], [-.155, .14, .062, .068], [-.09, .155, .08, .09], [0, .15, .075, .086], [.08, .145, .06, .07], [.125, .15, .036, .042]],
      neck: [[.07, .165, .048, .054], [.105, .19, .042, .046], [.13, .21, .036, .038]],
      head: [[.095, .213, .024, .028], [.125, .226, .043, .046], [.165, .216, .041, .042], [.205, .196, .027, .027], [.218, .19, .01, .01]],
      fl: { x: .034, j: [[.085, .13, .027], [.08, .088, .018], [.09, .05, .0125], [.085, .015, .011], [.105, .005, .0135]] },
      hl: { x: .052, j: [[-.1, .14, .058], [-.035, .085, .036], [-.135, .045, .016], [-.075, .014, .014], [-.01, .006, .015]] },
      ear: { p: [.022, .262, .115], d: [.016, .105, -.035], w: .017, long: true }, eye: [.038, .228, .172, .009],
      tail: { p: [0, .165, -.17], d: [0, .02, -.035], r: [.03, .03], ball: true }, heart: [0, .13, .07, .03], lung: [0, .145, .045, .058], brain: [0, .235, .135, .022], paw: true, hop: true, gz: [.75, -.3]
    },
    coon: {
      body: [[-.24, .2, .03, .04], [-.21, .205, .09, .1], [-.12, .215, .115, .125], [0, .205, .11, .118], [.1, .195, .09, .1], [.17, .195, .055, .065]],
      neck: [[.12, .2, .065, .07], [.18, .215, .058, .06], [.21, .225, .05, .05]],
      head: [[.175, .225, .035, .04], [.215, .24, .066, .062], [.265, .23, .06, .055], [.31, .205, .03, .03], [.345, .195, .016, .016], [.35, .194, .006, .006]],
      fl: { x: .06, j: [[.12, .17, .038], [.11, .11, .026], [.125, .06, .017], [.12, .02, .015], [.15, .006, .019]] },
      hl: { x: .066, j: [[-.14, .19, .055], [-.1, .11, .034], [-.17, .065, .018], [-.14, .02, .016], [-.11, .006, .02]] },
      ear: { p: [.05, .285, .212], d: [.012, .03, -.002], w: .024, round: true }, eye: [.037, .243, .287, .0085],
      tail: { p: [0, .22, -.23], d: [0, -.09, -.26], r: [.045, .042], bushy: true, rings: true }, heart: [0, .165, .1, .034], lung: [0, .19, .06, .07], brain: [0, .25, .235, .027], paw: true, gz: [.4, .1]
    },
    gator: {
      body: [[-.95, .2, .09, .075], [-.7, .22, .19, .125], [-.35, .23, .255, .15], [0, .235, .275, .16], [.3, .235, .255, .15], [.55, .235, .19, .125], [.68, .235, .14, .1]],
      neck: [[.5, .24, .18, .12], [.68, .25, .155, .11], [.82, .255, .15, .1]],
      head: [[.74, .26, .12, .08], [.88, .27, .158, .1], [1.04, .255, .135, .078], [1.25, .235, .1, .052], [1.46, .228, .088, .044], [1.57, .225, .07, .038], [1.6, .224, .02, .015]],
      fl: { x: .24, j: [[.38, .22, .08], [.4, .19, .062], [.42, .1, .046], [.44, .04, .04], [.52, .012, .055]], splay: .16 },
      hl: { x: .23, j: [[-.6, .22, .095], [-.56, .18, .07], [-.64, .1, .046], [-.6, .04, .04], [-.52, .012, .055]], splay: .17 },
      ear: null, sharp: 1.7, eye: [.082, .362, .96, .02], tail: { p: [0, .2, -.92], d: [0, -.13, -1.45], r: [.085, .1], fin: true },
      heart: [0, .22, .42, .085], lung: [0, .24, .18, .18], brain: [0, .3, .9, .055], paw: true, gator: true, gz: [.05, .02]
    }
  };

  /* a fox: a wolf in small, lower on its legs, with a fine muzzle, large ears and a tail as thick as its trunk */
  SHAPES.fox = stretch(SHAPES.wolf, {
    neck: fat(SHAPES.wolf.neck, .9), head: [[.58, .972, .055, .062], [.65, .992, .098, .092], [.735, .978, .09, .084], [.81, .943, .058, .058], [.885, .92, .038, .04], [.95, .906, .03, .031], [.985, .9, .025, .026], [.997, .898, .01, .01]],
    ear: { p: [.058, 1.045, .645], d: [.04, .15, -.01], w: .056 }, tail: { p: SHAPES.wolf.tail.p, d: [0, -.36, -.46], r: [.105, .105], bushy: true }
  });

  /* ---------------- paint ---------------- */
  const pal = (back, side, belly, leg, x) => Object.assign({ back: hx(back), side: hx(side), belly: hx(belly), leg: hx(leg), hoof: hx('#2b2521'), nose: hx('#231d1b'), muzzle: null, earIn: hx('#d9c3b0') }, Object.fromEntries(Object.entries(x || {}).map(([k, v]) => [k, typeof v === 'string' && v[0] === '#' ? hx(v) : v])));
  const LOOKS = {
    doe: { shape: 'deer', s: 1, c: pal('#7f5838', '#a07248', '#ece1cf', '#97704b', { throat: '#ebe2d4', muzzle: '#54402f' }) },
    buck: { shape: 'deer', s: 1.08, c: pal('#7c5434', '#9b6c43', '#ecdfcb', '#8e633f', { throat: '#ede3d3', muzzle: '#54402f', rump: '#b98b60' }), horn: 'whitetail' },
    ghost: { shape: 'deer', s: 1.26, c: pal('#dfe6ee', '#eef2f6', '#ffffff', '#d5dee8', { throat: '#ffffff', muzzle: '#c0ccd9', rump: '#ffffff', nose: '#8896a8', hoof: '#e8c25a' }), horn: 'ghost', glow: [1.6, 1.15, .4, 1] },
    pronghorn: { shape: 'pronghorn', s: .95, c: pal('#b5793f', '#c98d50', '#fbf3e4', '#c69158', { throat: '#fbf3e4', muzzle: '#3a2c23', rump: '#ffffff', bands: '#fbf3e4', white: true }), horn: 'prong' },
    ram: { shape: 'ram', s: 1.06, c: pal('#6e5140', '#836350', '#e9dfd2', '#6d5241', { muzzle: '#e4d9ca', rump: '#f6f0e6' }), horn: 'curl' },
    elk: { shape: 'elk', s: 1.5, c: pal('#a98458', '#b9935f', '#6b4c33', '#5a402d', { neck: '#4e3526', muzzle: '#3f2d22', rump: '#ead9b8' }), horn: 'elk' },
    boar: { shape: 'boar', s: 1, c: pal('#55473c', '#706050', '#5d4e43', '#443931', { muzzle: '#6b5349', nose: '#7d5f55', crest: '#1f1917', earIn: '#54433a' }), horn: 'tusk' },
    ironhide: { shape: 'boar', s: 1.62, c: pal('#8d8f92', '#b3b0aa', '#8b8782', '#6d6a68', { muzzle: '#c0a39a', nose: '#b98b84', crest: '#e9e2d0', earIn: '#a48e86' }), horn: 'tuskBig', glow: [1.4, .25, .08, .6] },
    bear: { shape: 'bear', s: 1, c: pal('#1f1a19', '#2b2422', '#251e1c', '#1b1615', { muzzle: '#94694a', nose: '#15110f', earIn: '#30261f' }) },
    kodiak: { shape: 'bear', s: 1.55, c: pal('#a07f5c', '#79563a', '#4d3524', '#3b2819', { muzzle: '#a67c55', nose: '#1a1311', earIn: '#6a4b33', hump: true, frost: true }) },
    wolf: { shape: 'wolf', s: 1.06, c: pal('#454b54', '#868d96', '#e6e9ec', '#b4bac1', { muzzle: '#eef0f2', earIn: '#b9b3ad', mask: '#5b626c', earBack: '#3d434b', tip: '#30353c' }) },
    coyote: { shape: 'wolf', s: .74, c: pal('#8f7452', '#bd9a6d', '#e9dcc4', '#c39a68', { muzzle: '#d9b98d', earIn: '#d7c0a4', mask: '#9c7f59' }) },
    fox: { shape: 'fox', s: .56, c: pal('#a84d20', '#c2632a', '#f0e6da', '#b0561f', { muzzle: '#f4e8da', socks: '#2a1f1a', earIn: '#35261f', tip: '#ffffff', mask: '#b9592a', earBack: '#2a1f1a' }) },
    snowfox: { shape: 'fox', s: .5, c: pal('#eaf0f5', '#f8fbfd', '#ffffff', '#eef3f7', { muzzle: '#ffffff', earIn: '#cfd8e0', mask: '#eef3f7' }) },
    cougar: { shape: 'cougar', s: 1.05, c: pal('#b98a55', '#cfa26a', '#f3e6d0', '#c5975f', { muzzle: '#f6eee0', earIn: '#e3cfb2', tip: '#3a2a20', mask: '#b88953', earBack: '#4a3626' }) },
    rabbit: { shape: 'rabbit', s: 1.15, c: pal('#7d674f', '#9c8264', '#eee4d4', '#a58b6c', { earIn: '#d8b4a0', tailc: '#ffffff', nose: '#7a5a4c' }) },
    jack: { shape: 'rabbit', s: 1.5, c: pal('#94795a', '#b59a77', '#efe6d6', '#bfa37e', { earIn: '#e2b9a3', tailc: '#2b2320', nose: '#7a5a4c', earTip: '#231c18' }), earK: 1.7 },
    hare: { shape: 'rabbit', s: 1.35, c: pal('#eef3f7', '#fafcfe', '#ffffff', '#f1f5f8', { earIn: '#e6cfc8', tailc: '#ffffff', nose: '#8a7570', earTip: '#2a2a2e' }), earK: 1.05 },
    marsh: { shape: 'rabbit', s: 1.2, c: pal('#54402f', '#6f553f', '#a08d78', '#6d533d', { earIn: '#a07f6d', tailc: '#8d7a66', nose: '#4a372c' }) },
    coon: { shape: 'coon', s: 1.35, c: pal('#5a5751', '#7d786f', '#a29a8d', '#4a4641', { muzzle: '#e9e4db', earIn: '#d9d4cb', mask: '#1f1d1b', nose: '#141210' }) },
    gator: { shape: 'gator', s: 1.15, c: pal('#34352a', '#494a3a', '#aaa68a', '#3d3e31', { muzzle: '#42432f', nose: '#26261d' }) }
  };
  F.looks = LOOKS;

  /* ---------------- build a four-legged animal ---------------- */
  const cache = {};
  F.model = name => { if (cache[name]) return cache[name]; if (BIRDS[name]) return cache[name] = bird(name); const g = quadruped(name); let r; do r = g.next(); while (!r.done); return cache[name] = r.value; };
  /* the same a little at a time, for a list of animals: call next() now and then */
  F.prepare = function* (names) { for (const n of names) if (!cache[n]) { const m = BIRDS[n] ? bird(n) : yield* quadruped(n); cache[n] = cache[n] || m; yield; } HM.hide.rest(); };

  /* beasts.js adds more builds, coats, horns and birds to these */
  F.shapes = SHAPES; F.short = short; F.pal = pal; F.tail = (...a) => tail(...a);
  /* n rows for every one of the outline, along a smooth curve: a striped or spotted coat is painted point by point */
  const dense = F.dense = (R, n) => { const o = []; for (let i = 0; i < R.length - 1; i++) { const a = R[Math.max(0, i - 1)], b = R[i], c = R[i + 1], d = R[Math.min(R.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, u = t * t, v = u * t; o.push(b.map((x, j) => .5 * (2 * x + (c[j] - a[j]) * t + (2 * a[j] - 5 * x + 4 * c[j] - d[j]) * u + (3 * x - a[j] - 3 * c[j] + d[j]) * v))); } } o.push(R[R.length - 1].slice()); return o.map(r => [r[0], r[1], Math.max(.004, r[2]), Math.max(.004, r[3])]); };
  function* quadruped(name) {
    const L = LOOKS[name], S = SHAPES[L.shape], c = L.c, kin = HM.hide.KIN[L.shape] || 'deer';
    const hip = S.hl.j[0], sh = S.fl.j[0], N0 = S.neck[0], H0 = S.head[1];
    const bodyMid = S.body[Math.floor(S.body.length / 2)];
    const pos = [[0, hip[1] - .02 * hip[1], hip[0]], [0, bodyMid[1], sh[0] * .45], [0, N0[1] * .98, N0[0] + (S.neck[1][0] - N0[0]) * .3], [0, H0[1], H0[0] - H0[2] * .5]];
    const parent = [-1, 0, 1, 2, 3, 3, 0, 6];
    const e = S.ear;
    pos.push(e ? [e.p[0], e.p[1], e.p[2]] : pos[3].slice(), e ? [-e.p[0], e.p[1], e.p[2]] : pos[3].slice());
    const t = S.tail;
    pos.push(t.p.slice(), [t.p[0], t.p[1] + t.d[1] * .45, t.p[2] + t.d[2] * .45]);
    const legs = [[S.fl, 1, 1], [S.fl, -1, 1], [S.hl, 1, 0], [S.hl, -1, 0]];
    legs.forEach(([l, s, p], i) => {
      const sp = l.splay || 0, k = 8 + i * 3;
      pos.push([l.x * s, l.j[0][1], l.j[0][0]], [(l.x + sp * .5) * s, l.j[1][1], l.j[1][0]], [(l.x + sp) * s, l.j[2][1], l.j[2][0]]);
      parent.push(p, k, k + 1);
    });
    (S.bones || []).forEach(q => { parent.push(q[0]); pos.push([q[1], q[2], q[3]]); });
    /* hide.js cuts the body, in a full and a light copy. What is made by hand comes on top of both: ears, eyes, tail, bristles, manes, horns */
    const { lods } = yield* HM.hide.build(name, pos, parent, (b, o) => {
      if (e && !e.own) for (const s of [1, -1]) HM.hide.ear(b, L.big ? Object.assign({ wide: 1.3 }, e) : e, s, L.earK || (L.big ? 1.25 : 1), c, [s > 0 ? 4 : 5, 0, 0]);
      for (const s of [1, -1]) HM.hide.eye(b, S.eye, s, L, kin, c);
      HM.hide.nose(b, o, c); HM.hide.toes(b, o); tail(b, t, c, S);
      if (S.crest) for (let k = 0; k < 70; k++) {     /* bristles along the spine */
        const q = k / 69, z = M.lerp(-.42, .69, q), all = S.body.concat(S.neck.slice(1)); let top = 0;
        for (let j = 0; j < all.length - 1; j++) { const A = all[j], B = all[j + 1]; if (z >= A[0] && z <= B[0]) top = Math.max(top, M.lerp(A[1] + A[3], B[1] + B[3], (z - A[0]) / (B[0] - A[0] || 1))); }
        const h = .05 + .08 * Math.sin(q * 2.9), w = sm(pos[0][2], pos[1][2], z), x = (k % 3 - 1) * .016;
        HM.hide.strand(b, [x, top - .02, z], [x * 6, .8, -.75], h * 1.3, .018, mul(c.crest, .6), mul(c.crest, 1.1 + (k % 4) * .14), z > .5 ? [2, 2, 0] : [0, 1, w], [0, .4, 1], { out: [1, .2, 0], fall: .1 });
      }
      if (S.gator && !S.bare) {      /* rows of keeled plates along the back, two of them running on over the tail until they meet */
        const plate = (x, y, z, w, h, B) => { const mk = b.mark(), c0 = mul(c.back, .8), c1 = mul(c.back, 1.25), v = [[x - w, y - .012, z + w * .3], [x, y + h * .35, z + w * 1.1], [x + w, y - .012, z + w * .3], [x + w * .75, y - .01, z - w], [x - w * .75, y - .01, z - w]].map(q => b.v(...q, c0, 0, B, 3)), e = b.v(x, y + h, z - w * .55, c1, 0, B, 3); for (let i = 0; i < 5; i++) b.t(v[i], v[(i + 1) % 5], e); b.smooth(mk[0], mk[1]); }, N = b.lite ? 11 : 22;
        for (let k = 0; k < N; k++) { const z = M.lerp(.62, -.86, k / (N - 1)), wd = sm(-1, -.6, z) * sm(.75, .5, z); for (const q of [-.62, -.37, -.125, .125, .37, .62]) { const x = q * .24 * (.55 + .45 * wd), B = o.bind(x, .35, z, [0, 0, 0, 0, 0, 0, 0, 0]); plate(x, HM.hide.top(o, Math.abs(x), z, .42), z, .021 * (b.lite ? 1.8 : 1), .019 + .008 * (Math.abs(q) < .2 ? 1 : 0), [B[0], B[1], B[5] / 255]); } }
        for (let k = 0; k < N; k++) { const q = (k + .5) / N * .92, e = [t.p[1] + t.d[1] * q, t.p[2] + t.d[2] * q], h = t.r[1] * M.lerp(.95, .12, q), B = q < .3 ? [0, 6, .5 + q] : q < .6 ? [6, 7, sm(.3, .6, q)] : [7, 7, 0]; for (const s of q < .5 ? [-1, 1] : [0]) plate(s * .04 * (1 - q * 1.6), e[0] + h * .88, e[1], .02, .03 * (1 - q * .6), B); }
      }
      /* manes, trunks, frills, jaws and the like */
      const T = { mix, mul, hx, sm, M, pos, o }; if (S.parts) S.parts(b, S, L, c, T); if (L.parts) L.parts(b, S, L, c, T);
      b.horn = b.count; if (F.horns[L.horn]) F.horns[L.horn](b, S, c); else horns(b, L.horn, S); b.hornEnd = b.count;
    });
    const m = pack(lods[0], parent, pos, S, L); m.lite = lods[1]; m.hornName = { prong: 'Horn', curl: 'Horn', tusk: 'Tusk', tuskBig: 'Tusk' }[L.horn] || L.hornName || 'Antler'; m.outer = S.outer; return m;
  }
  function tail(b, t, c, S) {
    const P = q => [0, t.p[1] + t.d[1] * q, t.p[2] + t.d[2] * q], B = q => q < .3 ? [0, 6, .5 + q] : q < .6 ? [6, 7, sm(.3, .6, q)] : [7, 7, 0], H = HM.hide, K = b.o.K;
    if (t.ball) { const r = t.r[0]; b.ell([0, t.p[1] + .005, t.p[2] - .012], [r * .85, r * .9, r * .8], 9, 7, c.tailc, { b: [6, 6, 0] }); H.bush(b, q => [0, t.p[1] - r * .5 + r * 1.1 * q, t.p[2] - r * .3 * q], () => [6, 6, 0], q => r * .45, () => [mul(c.tailc, .8), c.tailc], { rows: 6, n: 11, l: r * .75, w: r * .4, up: 1.1, fall: 0 }); return; }
    if (t.draw) { t.draw(b, t, c, P, B); return; }
    if (t.flag) {      /* a deer's: dark on top, white below and along its edges */
      const w = c.flag || hx('#ffffff'), l = Math.hypot(t.d[1], t.d[2]); b.tube([[0, .7], [.3, .8], [.7, .55], [1, .1]].map(q => ({ p: P(q[0]), r: [t.r[0] * .55 * q[1], t.r[1] * .8 * q[1]], b: B(q[0]) })), 7, u => u > .1 ? c.back : w);
      H.bush(b, P, B, q => t.r[1] * .5, (q, a) => { const top = Math.cos(a) > .25; return top ? [c.back, mix(c.back, c.side, .5)] : [mul(w, .86), w]; }, { rows: 5, n: 9, l: q => l * (.42 - .12 * q), w: t.r[0] * .34, up: .34 }); return;
    }
    if (t.fin) {
      b.tube([[0, 1, 1], [.2, .8, 1], [.45, .55, .85], [.7, .3, .6], [1, .06, .15]].map(q => ({ p: P(q[0]), r: [t.r[0] * q[1], t.r[1] * q[2]], b: B(q[0]) })), 8, u => mix(c.belly, c.back, sm(-.6, -.1, u))); return;
    }
    if (t.long) {
      const pts = [[0, 0, 0], [.2, -.13, -.12], [.45, -.32, -.25], [.7, -.42, -.42], [.9, -.38, -.58], [1, -.33, -.64]];
      const fine = [], N = c.ringed ? 5 : 2, cr = (a, b, d, e, x) => .5 * (2 * b + (d - a) * x + (2 * a - 5 * b + 4 * d - e) * x * x + (3 * b - a - 3 * d + e) * x * x * x); for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < N; j++) { const g = k => pts[M.clamp(i + k, 0, pts.length - 1)]; fine.push([0, 1, 2].map(k => cr(g(-1)[k], g(0)[k], g(1)[k], g(2)[k], j / N))); } fine.push(pts[pts.length - 1]);
      b.tube(fine.map(q => ({ p: [0, t.p[1] + q[1], t.p[2] + q[2]], r: t.r[0] * (1 - q[0] * .3), b: B(q[0]) })), 8, (u, tt) => tt > .88 ? c.tip : mix(mix(c.belly, c.back, sm(-.7, 0, u)), c.ringed || c.back, c.ringed ? sm(.25, .55, Math.sin(tt * 44)) * sm(.1, .22, tt) : 0)); return;
    }
    if (t.bushy) {
      const l = Math.hypot(t.d[1], t.d[2]), r = q => t.r[0] * (q < .2 ? .5 + 2 * q : q < .6 ? .9 + .3 * q : 1.08 - (q - .6) * 1.3), ring = q => Math.floor(q * 9) % 2 ? hx('#24211e') : hx('#a59c8d'), paint = (q, a) => { if (t.rings) return [ring(q), ring(q + .06)]; const k = mix(c.belly, mix(c.back, c.side, .55), sm(-.8, .1, Math.cos(a))); return q > .62 && c.tip ? [mix(k, c.tip, sm(.6, .72, q)), c.tip] : [mul(k, .85), k]; };
      b.tube([0, .2, .45, .7, .9].map(q => ({ p: P(q), r: r(q) * .42, b: B(q) })), 7, (u, tt) => paint(tt * .9, u > 0 ? 0 : 3)[0]);
      H.bush(b, P, B, q => r(q) * .36, paint, { rows: 11, n: 9, l: l * .3, w: t.r[0] * .36, up: .5 }); return;
    }
const own = c.rump || c.back; b.tube([[0, 1], [.5, .9], [1, .3]].map(q => ({ p: P(q[0]), r: [t.r[0] * q[1], t.r[1] * q[1]], b: B(q[0]) })), 6, (u, tt) => tt > .8 && S.crest ? c.crest : c.rump && u < 0 ? c.rump : c.back);
    /* a stump of a tail hides in its own hair */
    if (S.hoof && !S.crest) { const l = Math.hypot(t.d[1], t.d[2]); HM.hide.bush(b, P, B, () => t.r[0] * .5, (q, a) => { const k = Math.cos(a) > .3 ? mix(own, c.back, .5) : own; return [mul(k, .88), k]; }, { rows: 5, n: 9, l: l * .5 + .03 * K, w: t.r[0] * .5, up: .4 }); } else if (t.r[0] > .03 && !S.crest) HM.hide.bush(b, P, B, () => t.r[0] * .6, () => [mul(c.back, .85), c.back], { rows: 4, n: 9, l: .07 * K, w: t.r[0] * .5, up: .6 });
  }
  /* n more points than given along a smooth line through them */
  F.curve = (P, n) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n * (P.length - 1), k = Math.min(P.length - 2, Math.floor(t)), u = t - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(P.length - 1, k + 2)]; o.push(b.map((v, j) => .5 * (2 * v + (c[j] - a[j]) * u + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * u * u + (3 * v - a[j] - 3 * c[j] + d[j]) * u * u * u))); } return o; };
  F.horns = {};      /* more of them, by name: (b, S, c) => adds them to the head */
  function horns(b, kind, S) {
    if (!kind) return;
    const H = [3, 3, 0];
const run = (P, r0, r1, col, mat, seg) => { const pts = b.lite ? P : F.curve(P, (P.length - 1) * 4), burr = mat === 1 && r0 > .018 && kind !== 'curl'; for (const s of [1, -1]) { const n = pts.length; b.tube(pts.map((p, i) => { const q = i / (n - 1); return { p: [p[0] * s, p[1] + (S.hd || 0), p[2]], r: M.lerp(r0, r1, Math.pow(q, .8)) * (burr && i < 2 ? 1.35 - .2 * i : 1) * (1 + (mat === 1 && i && i < n - 1 ? .05 * Math.sin(i * 2.4) : 0)), b: H }; }), b.lite ? 5 : (seg || 6) + 2, col, { up: [.3, .2, 1], mat }); } };
    const bone = u => mix(hx('#8f7350'), hx('#dcc9a3'), .5 + .5 * u);
    if (kind === 'whitetail' || kind === 'ghost') {
      const g = kind === 'ghost', k = g ? 1.42 : 1, col = g ? hx('#ffdf8a') : (u, t) => mix(hx('#8f7350'), hx('#eadbb9'), t), mat = g ? 2 : 1;
      const Q = p => [p[0] * k, 1.47 + (p[1] - 1.47) * k, .8 + (p[2] - .8) * k], r = g ? 1.15 : 1;
      run([[.034, 1.46, .8], [.085, 1.57, .745], [.165, 1.66, .74], [.225, 1.72, .83], [.225, 1.75, .95], [.175, 1.77, 1.04]].map(Q), .021 * r, .007, col, mat);
      run([[.06, 1.52, .78], [.055, 1.6, .85], [.05, 1.67, .87]].map(Q), .013 * r, .004, col, mat, 5);
      run([[.15, 1.65, .74], [.15, 1.78, .71], [.135, 1.9, .73]].map(Q), .015 * r, .004, col, mat, 5);
      run([[.21, 1.7, .81], [.205, 1.82, .8], [.185, 1.92, .83]].map(Q), .014 * r, .004, col, mat, 5);
      run([[.226, 1.735, .9], [.215, 1.82, .91], [.195, 1.89, .94]].map(Q), .012 * r, .004, col, mat, 5);
      if (g) { run([[.1, 1.6, .74], [.13, 1.7, .62], [.16, 1.82, .58]].map(Q), .014, .004, col, mat, 5); run([[.2, 1.68, .77], [.27, 1.78, .72], [.3, 1.9, .73]].map(Q), .013, .004, col, mat, 5); }
    } else if (kind === 'elk') {
      const col = (u, t) => mix(hx('#6d5338'), hx('#e2d2ad'), t * t);
      run([[.04, 1.46, .79], [.12, 1.6, .72], [.23, 1.78, .58], [.29, 1.97, .38], [.28, 2.13, .17], [.22, 2.24, .02]], .025, .007, col, 1, 7);
      run([[.055, 1.49, .79], [.09, 1.5, .93], [.1, 1.59, 1.04]], .015, .004, col, 1, 5);
      run([[.09, 1.56, .74], [.15, 1.58, .88], [.17, 1.68, .98]], .015, .004, col, 1, 5);
      run([[.2, 1.74, .62], [.27, 1.8, .75], [.29, 1.91, .83]], .015, .004, col, 1, 5);
      run([[.27, 1.9, .46], [.34, 2.02, .54], [.36, 2.17, .57]], .016, .004, col, 1, 5);
      run([[.285, 2.05, .28], [.34, 2.18, .3], [.35, 2.31, .32]], .013, .004, col, 1, 5);
    } else if (kind === 'prong') {
      const col = (u, t) => mix(hx('#1d1815'), hx('#4a3b30'), t);
      run([[.042, 1.47, .83], [.06, 1.58, .83], [.07, 1.69, .8], [.055, 1.77, .75], [.035, 1.76, .71]], .026, .006, col, 1, 7);
      run([[.062, 1.6, .83], [.066, 1.65, .9], [.064, 1.7, .92]], .016, .005, col, 1, 5);
    } else if (kind === 'curl') {
      const pts = [], n = 13;
      for (let k = 0; k < n; k++) { const q = k / (n - 1), a = 1.45 - q * 5.4, R = M.lerp(.165, .125, q); pts.push([.05 + .055 * Math.sin(Math.min(1, q * 2.2) * 1.57) + q * .1, 1.15 + Math.sin(a) * R, .66 + Math.cos(a) * R]); }
      run(pts, .058, .012, (u, t, k) => mul(mix(hx('#7d6345'), hx('#d3bd92'), .5 + .4 * u), k % 2 ? .82 : 1.06), 1, 8);
    } else if (kind === 'tusk' || kind === 'tuskBig') {
      const k = kind === 'tuskBig' ? 1.7 : 1;
      run([[.05, .43, 1.02], [.084 * (1 + (k - 1) * .2), .43 + .01 * k, 1.05 + .01 * k], [.096 * (1 + (k - 1) * .25), .455 + .035 * k, 1.06 + .01 * k], [.082, .47 + .075 * k, 1.04]], .015 * Math.sqrt(k), .003, hx('#f3ead2'), 4, 5);
    }
  }

  /* bones, hit volumes and vitals */
  function pack(m, parent, pos, S, L) {
    const n = parent.length, caps = [], mid = S.body.length >> 1;
    const avg = (rows, k) => rows.reduce((a, r) => a + r[k], 0) / rows.length;
    const rear = S.body.slice(1, mid + 1), fore = S.body.slice(mid, S.body.length - 1);
    const R = rs => (avg(rs, 2) * .45 + avg(rs, 3) * .55);
    caps.push({ b: 0, a: [0, rear[0][1], rear[0][0] + rear[0][2] * .5], c: [0, rear[rear.length - 1][1], rear[rear.length - 1][0]], r: R(rear) * 1.02, z: 'gut' });
    caps.push({ b: 1, a: [0, fore[0][1], fore[0][0]], c: [0, fore[fore.length - 1][1], fore[fore.length - 1][0] - .03], r: R(fore) * 1.04, z: 'chest' });
    const N = S.neck, H = S.head, e = H.length - 2;
    caps.push({ b: 2, a: [0, N[1][1], N[1][0]], c: [0, N[N.length - 1][1], N[N.length - 1][0]], r: (avg(N, 2) + avg(N, 3)) * .5, z: 'neck' });
    caps.push({ b: 3, a: [0, H[1][1], H[1][0]], c: [0, H[2][1], H[2][0]], r: (H[1][2] + H[1][3]) * .54, z: 'head' });
    caps.push({ b: 3, a: [0, H[2][1], H[2][0]], c: [0, H[e][1], H[e][0]], r: (H[3][2] + H[3][3]) * .56, z: 'head' });
    [[S.fl, 1], [S.fl, -1], [S.hl, 1], [S.hl, -1]].forEach(([l, s], i) => {
      const J = l.j, sp = l.splay || 0, X = q => (l.x + sp * q) * s, k = 8 + i * 3;
      caps.push({ b: k, a: [X(0), J[0][1] - J[0][2] * .4, J[0][0]], c: [X(.5), J[1][1], J[1][0]], r: J[1][2] * 1.12, z: i < 2 ? 'chest' : 'gut' });   /* shoulder and haunch */
      caps.push({ b: k + 1, a: [X(.5), J[1][1], J[1][0]], c: [X(1), J[2][1], J[2][0]], r: (J[1][2] + J[2][2]) * .52, z: 'leg' });
      caps.push({ b: k + 2, a: [X(1), J[2][1], J[2][0]], c: [X(1), J[4][1], J[4][0]], r: J[2][2] * 1.05, z: 'leg' });
    });
    const len = H[H.length - 1][0] - S.body[0][0], top = Math.max(H[0][1] + H[1][3], S.body[mid][1] + S.body[mid][3]);
    return { mesh: m, parent, pos, n, caps, S, L, s: L.s, len, top, bird: false, mid: [0, S.body[mid][1], (H[H.length - 1][0] + S.body[0][0]) / 2],
      heart: { b: 1, p: S.heart.slice(0, 3), r: S.heart[3] }, lung: { b: 1, p: S.lung.slice(0, 3), r: S.lung[3] }, brain: { b: 3, p: S.brain.slice(0, 3), r: S.brain[3] },
      lie: S.body[mid][2], hipY: pos[0][1], R: Math.max(len, top) * .62, far: far(m, top) };
  }
  /* how far any part, tail and antlers too, reaches from the middle */
  const far = (g, top) => { let f = 0; for (let i = 0; i < g.pos.length; i += 3) f = Math.max(f, Math.hypot(g.pos[i], g.pos[i + 1] - top / 2, g.pos[i + 2])); return f; };

  /* ---------------- birds: 0 body 1 neck 2 head 3-4 left wing 5-6 right wing 7 tail 8-9 left leg 10-11 right leg ---------------- */
  const BIRDS = F.birds = {
    pheasant: { s: 1.12, l: .3, w: .095, h: .11, y: .3, neck: .17, tail: .52, c: { back: '#8a4a22', side: '#b8622a', belly: '#5a2c1a', neck: '#1f4d44', ring: '#ffffff', head: '#1f5a4c', face: '#c8322b', beak: '#d9cfa5', wing: '#a8865a', tail: '#9b7440', leg: '#8a7f6c' } },
    quail: { s: .85, l: .2, w: .085, h: .1, y: .2, neck: .075, tail: .1, plume: true, c: { back: '#7c8088', side: '#9aa0a8', belly: '#d9c7a0', neck: '#8b9099', head: '#8c3f24', face: '#17130f', beak: '#2b2623', wing: '#6f737b', tail: '#70747c', leg: '#6d665c' } },
    duck: { s: 1.05, l: .32, w: .11, h: .11, y: .2, neck: .12, tail: .12, swim: true, c: { back: '#8b8378', side: '#b9b3a8', belly: '#d8d4cb', neck: '#5a3323', ring: '#ffffff', head: '#0f5a3c', face: '#0f5a3c', beak: '#e0b43a', wing: '#8a8175', patch: '#2f58c9', tail: '#2a2622', leg: '#e0762a' } },
    ptarmigan: { s: 1, l: .24, w: .095, h: .11, y: .19, neck: .07, tail: .13, c: { back: '#f3f7fa', side: '#ffffff', belly: '#ffffff', neck: '#fafcfd', head: '#f6f9fb', face: '#d2382e', beak: '#22201f', wing: '#fbfdfe', tail: '#1e1c1c', leg: '#eef2f5' } }
  };
  function bird(name) {
    const L = BIRDS[name], c = Object.fromEntries(Object.entries(L.c).map(([k, v]) => [k, hx(v)]));
    const l = L.l, y = L.y, nk = L.neck, hz = l * .5 + nk * .42, hy = y + L.h * .5 + nk, wq = l * (L.span || .62);
    const pos = [[0, y, 0], [0, y + L.h * .4, l * .36], [0, hy, hz], [L.w * .75, y + L.h * .45, l * .16], [L.w * .75 + wq, y + L.h * .45, l * .12], [-L.w * .75, y + L.h * .45, l * .16], [-L.w * .75 - wq, y + L.h * .45, l * .12], [0, y + L.h * .1, -l * .5], [L.w * .45, y - L.h * .55, 0], [L.w * .45, y * .42, -.012], [-L.w * .45, y - L.h * .55, 0], [-L.w * .45, y * .42, -.012]];
    const parent = [-1, 0, 1, 0, 3, 0, 5, 0, 0, 8, 0, 10];
    const hr = L.w * .42, lods = HM.hide.bird(name, L, c, { hy, hz, hr, wq });
    const caps = [{ b: 0, a: [0, y, -l * .3], c: [0, y + L.h * .1, l * .3], r: L.h * 1.05, z: 'chest' }, { b: 1, a: [0, y + L.h * .6, l * .4], c: [0, hy, hz], r: L.w * .42, z: 'neck' }, { b: 2, a: [0, hy + hr * .2, hz], c: [0, hy, hz + hr * 1.3], r: hr * 1.15, z: 'head' }];
    const g = lods[0];
    return { mesh: g, lite: lods[1], far: far(g, hy + hr), parent, pos, n: 12, caps, s: L.s, bird: true, B: L, len: l + L.tail, top: hy + hr, mid: [0, y + .05, -.05], heart: { b: 0, p: [0, y - .01, l * .16], r: L.h * .3 }, lung: { b: 0, p: [0, y, l * .08], r: L.h * .62 }, brain: { b: 2, p: [0, hy + hr * .35, hz], r: hr * .62 }, lie: L.w, hipY: y, R: (l + L.tail) * .8 };
  }

  /* ---------------- pose ---------------- */
  const loc = new Float32Array(16);
  F.newPose = m => ({ w: new Float32Array(16 * m.n), b: new Float32Array(12 * m.n), r: new Float32Array(m.n * 3), s: new Float32Array(m.n).fill(1) });
  const wm = [];
  for (let i = 0; i < 24; i++) wm.push(new Float32Array(16));
  F.finish = (m, P, base) => {      /* local rotations -> world matrices -> skin rows */
    const { parent, pos, n } = m;
    for (let i = 0; i < n; i++) {
      const p = parent[i], q = pos[i], o = p < 0 ? null : pos[p], f = P.o;
      m4.trs(loc, (o ? q[0] - o[0] : q[0]) + (f ? f[i * 3] : 0), (o ? q[1] - o[1] : q[1]) + (f ? f[i * 3 + 1] : 0), (o ? q[2] - o[2] : q[2]) + (f ? f[i * 3 + 2] : 0), P.r[i * 3], P.r[i * 3 + 1], P.r[i * 3 + 2], P.s[i]);
      m4.mul(wm[i], p < 0 ? base : wm[p], loc);
    }
    for (let i = 0; i < n; i++) {
      const w = wm[i], q = pos[i], k = i * 12;
      P.w.set(w, i * 16);
      for (let r = 0; r < 3; r++) { P.b[k + r * 4] = w[r]; P.b[k + r * 4 + 1] = w[4 + r]; P.b[k + r * 4 + 2] = w[8 + r]; P.b[k + r * 4 + 3] = w[12 + r] - w[r] * q[0] - w[4 + r] * q[1] - w[8 + r] * q[2]; }
    }
    P.skinned = false; return P;
  };
  const base = new Float32Array(16);
  /* rest pose at the origin, for reports and the field guide */
  F.bind = (m, x, y, z, yaw, s) => { const P = F.newPose(m); if (m.bird) P.s[3] = P.s[5] = .001; m4.trs(base, x, y, z, 0, yaw, 0, s || 1); return F.finish(m, P, base); };
  F.toWorld = (P, bone, p, o) => m4.pt(o || [0, 0, 0], P.w.subarray(bone * 16, bone * 16 + 16), p[0], p[1], p[2]);
  /* bone-space point (relative to the bone pivot) for a model-space point */
  F.rel = (m, bone, p) => [p[0] - m.pos[bone][0], p[1] - m.pos[bone][1], p[2] - m.pos[bone][2]];

  /* ---------------- hit test ---------------- */
  const ta = [0, 0, 0], tb = [0, 0, 0], so = [0, 0, 0];
  const PART = ['gut', 'chest', 'neck', 'head', 'ear', 'ear', 'tail', 'tail', 'chest', 'leg', 'leg', 'chest', 'leg', 'leg', 'gut', 'leg', 'leg', 'gut', 'leg', 'leg'], BPART = ['chest', 'neck', 'head', 'wing', 'wing', 'wing', 'wing', 'tail', 'leg', 'leg', 'leg', 'leg'];
  /* the skin exactly as it is drawn. The round shapes in caps are quick and a little generous, but ears, tails, antlers
     and the line of a back stick out of them, and those may be all that shows beside a rock */
  F.skin = (m, P, p0, p1) => {
    const g = m.lite || m.mesh, n = g.pos.length / 3, V = g.wei, W = P.skin || (P.skin = new Float32Array(n * 3)), B = P.b, X = g.idx;
    if (!P.skinned) {
      P.skinned = true;
      if (V) for (let i = 0; i < n; i++) { const j = i * 3, q = i * 4, x = g.pos[j], y = g.pos[j + 1], z = g.pos[j + 2]; W[j] = W[j + 1] = W[j + 2] = 0; for (let e = 0; e < 4; e++) { const w = V[q + e] / 255, a = g.bon[q + e] * 12; if (w) for (let c = 0; c < 3; c++) { const o = a + c * 4; W[j + c] += (B[o] * x + B[o + 1] * y + B[o + 2] * z + B[o + 3]) * w; } } }
      else for (let i = 0; i < n; i++) { const j = i * 3, q = i * 4, x = g.pos[j], y = g.pos[j + 1], z = g.pos[j + 2], a = g.bon[q] * 12, b = g.bon[q + 1] * 12, k = g.bon[q + 2] / 255, l = 1 - k; for (let c = 0; c < 3; c++) { const o = a + c * 4, u = b + c * 4; W[j + c] = (B[o] * x + B[o + 1] * y + B[o + 2] * z + B[o + 3]) * l + (B[u] * x + B[u + 1] * y + B[u + 2] * z + B[u + 3]) * k; } }
    }
    const ox = p0[0], oy = p0[1], oz = p0[2], dx = p1[0] - ox, dy = p1[1] - oy, dz = p1[2] - oz; let best = 2, at = -1;
    for (let i = 0; i < X.length; i += 3) {
      const a = X[i] * 3, b = X[i + 1] * 3, c = X[i + 2] * 3, ax = W[a], ay = W[a + 1], az = W[a + 2], ex = W[b] - ax, ey = W[b + 1] - ay, ez = W[b + 2] - az, fx = W[c] - ax, fy = W[c + 1] - ay, fz = W[c + 2] - az;
      const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (det < 1e-12 && det > -1e-12) continue;
      const q = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * q; if (u < 0 || u > 1) continue;
      const cx = sy * ez - sz * ey, cy = sz * ex - sx * ez, cz = sx * ey - sy * ex, v = (dx * cx + dy * cy + dz * cz) * q; if (v < 0 || u + v > 1) continue;
      const t = (fx * cx + fy * cy + fz * cz) * q; if (t >= 0 && t <= 1 && t < best) { best = t; at = X[i]; }
    }
    if (at < 0) return null; const bone = !V && g.bon[at * 4 + 2] > 127 ? g.bon[at * 4 + 1] : g.bon[at * 4];
    return { t: best, bone, zone: at >= g.horn && at < g.hornEnd ? 'horn' : (m.bird ? BPART : PART)[bone] || (m.outer ? 'ear' : 'head') };      /* bones past the twentieth are trunks and jaws */
  };
  /* p0-p1 is one step of flight; dir the unit direction; pen how deep the shot goes; lim is where on the step something
     else is in the way, 1 if nothing. Returns null or {t, zone, x, y, z, heart, brain, acc, organ, line} */
  F.hit = (m, P, s, p0, p1, dir, pen, grace, lim) => {
    let best = null; if (lim === undefined) lim = 1; const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) || 1e-6;
    for (const c of m.caps) {
      if (!c.ra) { c.ra = F.rel(m, c.b, c.a); c.rc = F.rel(m, c.b, c.c); }
      F.toWorld(P, c.b, c.ra, ta); F.toWorld(P, c.b, c.rc, tb);
      const R = c.r * s * (grace || 1);
      HM.geo.segSeg(p0, p1, ta, tb, so);
      if (so[0] > R) continue;
      const back = Math.sqrt(Math.max(0, R * R - so[0] * so[0])) / L, t = Math.max(0, so[1] - back);
      if (t <= lim && (!best || t < best.t)) best = { t, zone: c.z, bone: c.b };
    }
    if (!best) { best = F.skin(m, P, p0, p1); if (!best || best.t > lim) return null; }
    const e = [M.lerp(p0[0], p1[0], best.t), M.lerp(p0[1], p1[1], best.t), M.lerp(p0[2], p1[2], best.t)];
    const deep = pen, x = [e[0] + dir[0] * deep, e[1] + dir[1] * deep, e[2] + dir[2] * deep];
    const dist = o => { if (!o.rel) o.rel = F.rel(m, o.b, o.p); return HM.geo.ptSeg(F.toWorld(P, o.b, o.rel, ta), e, x) / s; };
    const dh = dist(m.heart), db = dist(m.brain), dl = dist(m.lung), g = grace || 1;
    best.x = e[0]; best.y = e[1]; best.z = e[2];
    /* 1 at the centre of the heart or brain, fading to 0 well outside it */
    const near = (d, r, w) => d <= r * .35 ? 1 : M.sat(1 - (d - r * .35) / (r * w));
    const ah = near(dh, m.heart.r * g, 2.6), ab = near(db, m.brain.r * g, 2.9);
    best.acc = Math.max(ah, ab); best.near = ab > ah ? 'brain' : 'heart';
    best.organ = db < m.brain.r * g ? 'brain' : dh < m.heart.r * g ? 'heart' : dl < m.lung.r * g ? 'lung' : '';
    /* the shot line in the rest pose, for the x-ray report */
    const B = best.near === 'brain' ? 3 : 1, bone = m.bird ? (best.near === 'brain' ? 2 : 0) : B, iw = m4.inv(new Float32Array(16), P.w.subarray(bone * 16, bone * 16 + 16));
    const la = m4.pt([0, 0, 0], iw, e[0] - dir[0] * .7 * s, e[1] - dir[1] * .7 * s, e[2] - dir[2] * .7 * s), lb = m4.pt([0, 0, 0], iw, x[0], x[1], x[2]), le = m4.pt([0, 0, 0], iw, e[0], e[1], e[2]), q = m.pos[bone];
    best.line = [la, le, lb].map(v => [v[0] + q[0], v[1] + q[1], v[2] + q[2]]);
    return best;
  };

  /* ---------------- hunters: 0 hips 1 chest 2 head 3-4 left arm 5-6 right arm 7-8 left leg 9-10 right leg ---------------- */
  F.BODY = { pos: [[0, .96, 0], [0, 1.18, 0], [0, 1.53, .01], [.21, 1.43, 0], [.27, 1.17, .02], [-.21, 1.43, 0], [-.27, 1.17, .02], [.1, .93, 0], [.115, .5, .01], [-.1, .93, 0], [-.115, .5, .01]], parent: [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9], n: 11, s: 1, R: 1.4, hunter: true };      /* what they look like: hunter.js */
  /* h: {x,y,z,yaw,pitch,ph,v,crouch,aim,draw,turn,gun,sit,look}. Body, head and legs, with the arms hanging or resting; F.reach then
     brings the hands to the weapon. Aiming turns the chest side-on, left shoulder first, while the head stays on the target */
  F.poseHunter = (m, h, P) => {
    const r = P.r; r.fill(0); P.s.fill(1);
    const st = Math.sin(h.ph * TAU), am = M.sat(h.v / 1.2), run = M.sat((h.v - 3) / 2), c = h.crouch || 0, set = (i, x, y, z) => { r[i * 3] = x; r[i * 3 + 1] = y || 0; r[i * 3 + 2] = z || 0; };
    const sw = (.45 + run * .4) * am, t = h.t || 0, sit = h.sit || 0, aim = h.aim || 0, still = (1 - am) * (1 - c) * aim, up = h.pitch * aim;
    const hip = (h.gun ? -.2 : -.45) * aim * (1 - am * .7), side = (h.gun ? -.6 : M.lerp(-.55, -(h.turn || 1.1), h.draw || 0)) * aim + st * .1 * am * (1 - aim), wide = (h.gun ? .05 : .12) * still;
    set(0, 0, hip, 0);
    set(7, -st * sw - sit * 1.57 - still * .1, 0, wide); set(8, Math.max(0, st) * (.6 + run * .8) * am + sit * 1.4 + still * .08); set(9, st * sw - sit * 1.55 + still * .1, 0, -wide); set(10, Math.max(0, -st) * (.6 + run * .8) * am + sit * 1.3 + still * .04);
    /* the chest spins on its own upright, then leans along the line of aim */
    const l = c * M.lerp(.35, .16, aim) + run * .2 + Math.sin(t * 1.6) * .012 * (1 - aim * .6) + sit * .12 + (h.gun ? .1 : -.02) * aim - up * .62, sl = Math.sin(l), cl = Math.cos(l), ss = Math.sin(side), cs = Math.cos(side);
    set(1, Math.asin(sl * cs), Math.atan2(ss, cl * cs) - hip, Math.atan2(sl * ss, cl));
    /* arms at rest: hanging and swinging with the stride, or on the knees */
    if (sit) { set(3, -.6, .1, 0); set(4, -.6, 0, 0); set(5, -.6, -.1, 0); set(6, -.6, 0, 0); } else { set(3, -.25 + st * .3 * am, 0, 0); set(4, -.35, 0, 0); set(5, .05 - st * .45 * am, 0, 0); set(6, -.3 - run * .5, 0, 0); }
    const dy = -c * .42 - sit * .43 + Math.abs(st) * .03 * am;
    m4.trs(base, h.x, h.y + dy, h.z, 0, h.yaw, 0, 1); F.finish(m, P, base);
    /* low down: on one knee when still, creeping on the balls of the feet when moving */
    if (c > .001) for (const s of [1, -1]) {
      const b = s > 0 ? 8 : 10, q = m.pos[b], w = P.w, k = M.smooth(0, 1, c), T = F.toWorld(P, b, [BALL[0] * s - q[0], BALL[1] - q[1], BALL[2] - q[2]]), l = .12 * s, f = M.lerp(s > 0 ? .36 : -.36, .06 + .27 * st * s, am), u = Math.max(0, Math.cos(h.ph * TAU) * s) * .09 * am + Math.max(0, -f) * .21;
      T[0] = M.lerp(T[0], h.x + w[0] * l + w[8] * f, k); T[1] = M.lerp(T[1] + c * .42, h.y + u, k); T[2] = M.lerp(T[2], h.z + w[2] * l + w[10] * f, k);
      limb(m, P, b - 1, [BALL[0] * s, BALL[1], BALL[2]], T, [w[8] + w[0] * s * .15, 0, w[10] + w[2] * s * .15], [0, 0, 1], [w[8], -.5, w[10]], 1, 1.02);
    }
    /* the head looks where the hunter looks, whatever the chest does; over a gun it comes down onto the stock */
    const nod = c * .1 + run * .08 + sit * .07 - h.pitch * M.lerp(.5, 1, aim) + (h.gun ? .03 : 0) * aim;
    const dip = h.gun ? .034 * aim : 0; F.place(m, P, 2, m4.trs(base, P.w[44] + (Math.sin(h.yaw) - Math.cos(h.yaw) * .6) * dip, P.w[45] - dip, P.w[46] + (Math.cos(h.yaw) + Math.sin(h.yaw) * .6) * dip, nod, h.yaw + (h.look || 0) + st * .1 * am * (1 - aim), (h.gun ? .2 : .04) * aim, 1));
    if (sit) for (const s of [1, -1]) { const k = s > 0 ? 128 : 160, lx = Math.cos(h.yaw) * s, lz = -Math.sin(h.yaw) * s, fx = Math.sin(h.yaw), fz = Math.cos(h.yaw); F.reach(P, s, [P.w[k + 12] + lx * .004 - fx * .115, P.w[k + 13] + .112, P.w[k + 14] + lz * .004 - fz * .115], [lx, -.25, lz], [-lx - fx * .4, .1, -lz - fz * .4], sit); }
    return P;
  };
  /* puts one part exactly where a matrix says */
  F.place = (m, P, i, w) => { const q = m.pos[i], k = i * 12; P.w.set(w, i * 16); for (let r = 0; r < 3; r++) { P.b[k + r * 4] = w[r]; P.b[k + r * 4 + 1] = w[4 + r]; P.b[k + r * 4 + 2] = w[8 + r]; P.b[k + r * 4 + 3] = w[12 + r] - w[r] * q[0] - w[4 + r] * q[1] - w[8 + r] * q[2]; } };
  /* the shortest turn that takes direction a to b, applied to the three axes in w */
  const arc = (w, a, b) => {
    const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0], c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], k = 1 / Math.max(.02, 1 + c);
    for (let i = 0; i < 12; i += 4) { const X = w[i], Y = w[i + 1], Z = w[i + 2], d = (x * X + y * Y + z * Z) * k; w[i] = X * c + y * Z - z * Y + x * d; w[i + 1] = Y * c + z * X - x * Z + y * d; w[i + 2] = Z * c + x * Y - y * X + z * d; }
  };
  const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= l; v[1] /= l; v[2] /= l; return v; }, turned = (w, v) => [w[0] * v[0] + w[4] * v[1] + w[8] * v[2], w[1] * v[0] + w[5] * v[1] + w[9] * v[2], w[2] * v[0] + w[6] * v[1] + w[10] * v[2]];
  /* the left wrist in the model at rest, and how far it can get from the shoulder */
  F.WRIST = [.2837, .953, .0695]; F.SPAN = .512;
  F.wrist = (P, side, o) => { const b = side > 0 ? 4 : 6, q = F.BODY.pos[b]; return F.toWorld(P, b, [F.WRIST[0] * side - q[0], F.WRIST[1] - q[1], F.WRIST[2] - q[2]], o); };
  const spin = (w, u, a) => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 12; i += 4) { const X = w[i], Y = w[i + 1], Z = w[i + 2], d = (u[0] * X + u[1] * Y + u[2] * Z) * (1 - c); w[i] = X * c + (u[1] * Z - u[2] * Y) * s + u[0] * d; w[i + 1] = Y * c + (u[2] * X - u[0] * Z) * s + u[1] * d; w[i + 2] = Z * c + (u[0] * Y - u[1] * X) * s + u[2] * d; } };
  /* how far a limb must turn about its own length u for ref, a direction at rest, to point along t */
  const twist = (w, u, ref, t) => { const a = turned(w, ref), p = a[0] * u[0] + a[1] * u[1] + a[2] * u[2], q = t[0] * u[0] + t[1] * u[1] + t[2] * u[2], x = [0, 1, 2].map(i => a[i] - u[i] * p), y = [0, 1, 2].map(i => t[i] - u[i] * q); return Math.hypot(y[0], y[1], y[2]) < .08 ? 0 : Math.atan2(u[0] * (x[1] * y[2] - x[2] * y[1]) + u[1] * (x[2] * y[0] - x[0] * y[2]) + u[2] * (x[0] * y[1] - x[1] * y[0]), x[0] * y[0] + x[1] * y[1] + x[2] * y[2]); };
  /* bends a limb, bone a and the one after it, so that end, a place on the model at rest, lands on T with the joint pointing the way
     of n. It turns about its length, by the share of turn, until ref runs along line; most is how far it may stretch */
  const BALL = [.12, 0, .1], limb = (m, P, a, end, T, n, ref, line, turn, most) => {
    const pa = m.pos[a], pe = m.pos[a + 1], i3 = [0, 1, 2], up = m.parent[a] * 16, S = i3.map(i => P.w[a * 16 + 12 + i]), u = i3.map(i => T[i] - S[i]), u0 = i3.map(i => pe[i] - pa[i]), f0 = i3.map(i => end[i] - pe[i]);
    let A = Math.hypot(u0[0], u0[1], u0[2]), B = Math.hypot(f0[0], f0[1], f0[2]), d = Math.hypot(u[0], u[1], u[2]) || 1e-4; const g = M.clamp(d / ((A + B) * .998), 1, most); A *= g; B *= g; unit(u); unit(u0); unit(f0); d = M.clamp(d, Math.abs(A - B) * 1.1 + .05, (A + B) * .998);
    /* the joint sits on a circle round the line from one end to the other */
    const y = n[0] * u[0] + n[1] * u[1] + n[2] * u[2], o = unit(i3.map(i => n[i] - u[i] * y)), x = (A * A - B * B + d * d) / (2 * d), q = Math.sqrt(Math.max(0, A * A - x * x)), E = i3.map(i => S[i] + u[i] * x + o[i] * q), H = i3.map(i => S[i] + u[i] * d);
    const w = new Float32Array(16), v = new Float32Array(16), du = unit(i3.map(i => E[i] - S[i])), df = unit(i3.map(i => H[i] - E[i])), fore = () => { v.set(w); arc(v, turned(v, f0), df); return twist(v, df, ref, line) * turn; };
    w.set(P.w.subarray(up, up + 16)); arc(w, turned(w, u0), du); spin(w, du, fore() * .5); spin(v, df, fore());
    if (g > 1) for (let i = 0; i < 12; i++) { w[i] *= g; v[i] *= g; } for (let i = 0; i < 3; i++) { w[12 + i] = S[i]; v[12 + i] = E[i]; } F.place(m, P, a, w); F.place(m, P, a + 1, v);
  };
  /* brings a wrist to a point in the world, the elbow pointing the way of out and the sleeve turned so that the side of the thumb looks along thumb.
     k: how far the arm has left the place where it rests */
  F.reach = (P, side, to, out, thumb, k) => {
    if (!(k > 0)) return; const m = F.BODY, a = side > 0 ? 3 : 5, j = a * 16, T0 = F.wrist(P, side), e = unit([P.w[j + 28] - P.w[j + 12], P.w[j + 29] - P.w[j + 13], P.w[j + 30] - P.w[j + 14]]);
    limb(m, P, a, [F.WRIST[0] * side, F.WRIST[1], F.WRIST[2]], [0, 1, 2].map(i => M.lerp(T0[i], to[i], k)), [0, 1, 2].map(i => M.lerp(e[i] * .6 - (T0[i] - P.w[j + 12 + i]) * .6, out[i], k)), [0, .222, .975], thumb, k * .6, 1.06);
  };
})(typeof window !== 'undefined' ? window : globalThis);
