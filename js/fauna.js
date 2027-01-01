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
  const DEER = {
    body: [[-.67, .87, .04, .06], [-.61, .86, .12, .15], [-.46, .84, .168, .2], [-.22, .81, .16, .19], [.04, .785, .175, .215], [.28, .775, .185, .24], [.46, .8, .165, .235], [.58, .86, .115, .17], [.65, .91, .055, .08]],
    neck: [[.36, .85, .1, .15], [.53, .97, .102, .165], [.65, 1.1, .082, .128], [.735, 1.225, .07, .1], [.78, 1.3, .062, .074]],
    head: [[.71, 1.3, .05, .06], [.775, 1.315, .08, .088], [.87, 1.29, .08, .088], [.965, 1.235, .056, .064], [1.055, 1.19, .043, .049], [1.115, 1.162, .038, .04], [1.132, 1.155, .018, .018]], hd: -.105,
    fl: { x: .112, j: [[.43, .8, .088], [.4, .56, .055], [.44, .32, .034], [.42, .09, .025], [.45, 0, .033]] },
    hl: { x: .118, j: [[-.44, .84, .128], [-.35, .6, .076], [-.55, .4, .035], [-.5, .09, .025], [-.47, 0, .033]] },
    ear: { p: [.066, 1.375, .755], d: [.15, .105, -.05], w: .054 }, eye: [.073, 1.31, .885, .0185],
    tail: { p: [0, .92, -.65], d: [0, -.24, -.09], r: [.05, .022], flag: true },
    heart: [0, .69, .37, .088], lung: [0, .78, .27, .2], brain: [0, 1.33, .8, .05], hoof: true, gz: [1.98, -1.0]
  };
  const stretch = (s, k) => {     /* same animal, other proportions */
    const o = Object.assign({}, s, k); return o;
  };
  const fat = (rows, a, b) => rows.map(r => [r[0], r[1], r[2] * a, r[3] * (b || a)]);
  const SHAPES = {
    deer: DEER,
    pronghorn: stretch(DEER, { neck: fat(DEER.neck, 1.05), body: fat(DEER.body, 1.03, 1), ear: { p: [.06, 1.375, .755], d: [.085, .135, -.03], w: .04 }, tail: { p: [0, .92, -.65], d: [0, -.1, -.06], r: [.045, .02] } }),
    elk: stretch(DEER, { neck: fat(DEER.neck, 1.3, 1.26), body: fat(DEER.body, 1.1, 1.08), tail: { p: [0, .92, -.65], d: [0, -.11, -.05], r: [.04, .02] } }),
    ram: {
      body: [[-.62, .8, .05, .07], [-.56, .79, .14, .17], [-.4, .77, .19, .225], [-.16, .75, .195, .23], [.08, .73, .205, .25], [.3, .74, .205, .265], [.46, .78, .175, .245], [.57, .83, .12, .18], [.63, .87, .06, .09]],
      neck: [[.36, .84, .12, .17], [.52, .96, .13, .18], [.63, 1.08, .105, .14], [.7, 1.17, .085, .105]],
      head: [[.63, 1.18, .05, .06], [.7, 1.2, .08, .088], [.8, 1.17, .076, .085], [.9, 1.11, .052, .06], [.99, 1.05, .042, .047], [1.03, 1.025, .036, .036], [1.045, 1.015, .015, .015]],
      fl: { x: .125, j: [[.42, .74, .095], [.39, .5, .062], [.43, .28, .04], [.41, .08, .031], [.44, 0, .04]] },
      hl: { x: .13, j: [[-.42, .78, .14], [-.33, .54, .085], [-.52, .34, .042], [-.47, .08, .031], [-.44, 0, .04]] },
      ear: { p: [.07, 1.19, .69], d: [.09, .01, -.04], w: .026 }, eye: [.071, 1.19, .81, .016],
      tail: { p: [0, .85, -.61], d: [0, -.09, -.05], r: [.035, .02] }, heart: [0, .64, .36, .09], lung: [0, .73, .26, .21], brain: [0, 1.21, .73, .052], hoof: true, gz: [1.75, -1.0]
    },
    boar: {
      body: [[-.64, .6, .04, .06], [-.56, .6, .14, .165], [-.38, .6, .195, .215], [-.12, .62, .215, .25], [.12, .66, .235, .305], [.32, .71, .235, .34], [.48, .71, .2, .29], [.6, .69, .13, .2]],
      neck: [[.36, .72, .18, .26], [.56, .715, .185, .25], [.7, .69, .16, .21]],
      head: [[.6, .7, .11, .16], [.71, .685, .15, .19], [.83, .625, .126, .16], [.96, .54, .086, .11], [1.06, .475, .064, .078], [1.13, .44, .062, .066], [1.14, .437, .014, .014]],
      fl: { x: .135, j: [[.4, .54, .095], [.38, .36, .064], [.42, .2, .037], [.41, .06, .03], [.44, 0, .036]] },
      hl: { x: .14, j: [[-.42, .57, .135], [-.34, .38, .078], [-.49, .25, .037], [-.45, .06, .029], [-.42, 0, .035]] },
      ear: { p: [.105, .82, .69], d: [.085, .135, .02], w: .066 }, eye: [.116, .715, .82, .015],
      tail: { p: [0, .66, -.63], d: [0, -.22, -.06], r: [.014, .012] }, heart: [0, .55, .32, .088], lung: [0, .64, .22, .19], brain: [0, .725, .72, .052], hoof: true, gz: [.36, .12], crest: true
    },
    bear: {
      body: [[-.8, .74, .06, .08], [-.71, .74, .2, .22], [-.5, .74, .29, .3], [-.2, .73, .3, .315], [.1, .74, .3, .325], [.36, .78, .29, .335], [.56, .8, .23, .285], [.69, .82, .15, .2]],
      neck: [[.46, .82, .2, .24], [.66, .88, .2, .235], [.84, .93, .17, .185]],
      head: [[.73, .93, .11, .12], [.83, .955, .168, .168], [.96, .935, .152, .15], [1.06, .885, .098, .098], [1.17, .845, .072, .072], [1.24, .825, .06, .056], [1.255, .82, .02, .02]],
      fl: { x: .195, j: [[.45, .68, .155], [.41, .44, .115], [.45, .24, .088], [.44, .08, .082], [.5, .015, .092]] },
      hl: { x: .195, j: [[-.5, .7, .2], [-.4, .46, .14], [-.56, .27, .09], [-.5, .07, .082], [-.44, .015, .092]] },
      ear: { p: [.12, 1.08, .84], d: [.03, .075, -.015], w: .055, round: true }, eye: [.085, .985, 1.02, .017],
      tail: { p: [0, .84, -.79], d: [0, -.05, -.07], r: [.05, .03] }, heart: [0, .63, .4, .1], lung: [0, .74, .26, .25], brain: [0, .99, .89, .062], paw: true, gz: [.85, -.05]
    },
    wolf: {
      body: [[-.57, .73, .04, .06], [-.51, .72, .115, .14], [-.35, .71, .142, .165], [-.1, .7, .14, .168], [.12, .69, .162, .205], [.32, .7, .172, .225], [.46, .73, .15, .2], [.55, .77, .09, .13]],
      neck: [[.33, .76, .14, .18], [.48, .84, .158, .195], [.6, .925, .132, .165], [.67, .98, .1, .115]],
      head: [[.58, .97, .06, .07], [.655, .995, .108, .1], [.745, .98, .1, .09], [.83, .94, .06, .057], [.93, .915, .043, .041], [.995, .905, .034, .031], [1.008, .903, .011, .011]],
      fl: { x: .088, j: [[.35, .7, .08], [.32, .47, .05], [.355, .27, .033], [.34, .07, .028], [.385, .012, .037]] },
      hl: { x: .092, j: [[-.41, .7, .108], [-.32, .48, .064], [-.49, .3, .031], [-.45, .07, .027], [-.4, .012, .036]] },
      ear: { p: [.066, 1.065, .645], d: [.03, .125, -.012], w: .046 }, eye: [.066, 1.012, .795, .0125],
      tail: { p: [0, .77, -.56], d: [0, -.38, -.2], r: [.07, .075], bushy: true }, heart: [0, .61, .32, .07], lung: [0, .7, .22, .155], brain: [0, 1.03, .67, .046], paw: true, gz: [1.15, -.45]
    },
    cougar: {
      body: [[-.62, .64, .04, .06], [-.55, .64, .11, .14], [-.38, .63, .138, .165], [-.12, .61, .13, .152], [.12, .6, .142, .17], [.34, .62, .148, .185], [.48, .65, .125, .165], [.57, .69, .08, .11]],
      neck: [[.38, .68, .115, .15], [.52, .75, .115, .14], [.63, .815, .096, .11]],
      head: [[.58, .83, .06, .07], [.655, .855, .102, .098], [.745, .845, .1, .094], [.815, .81, .072, .068], [.875, .795, .056, .052], [.905, .79, .02, .02]],
      fl: { x: .092, j: [[.38, .62, .085], [.35, .41, .058], [.38, .24, .042], [.37, .065, .038], [.41, .012, .046]] },
      hl: { x: .098, j: [[-.44, .63, .122], [-.34, .43, .072], [-.51, .27, .038], [-.47, .065, .034], [-.42, .012, .044]] },
      ear: { p: [.066, .935, .65], d: [.02, .062, -.01], w: .034, round: true }, eye: [.056, .875, .795, .014],
      tail: { p: [0, .68, -.6], d: [0, -.4, -.5], r: [.034, .03], long: true }, heart: [0, .54, .33, .075], lung: [0, .62, .22, .165], brain: [0, .88, .69, .048], paw: true, gz: [.9, -.35]
    },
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
      ear: null, eye: [.085, .365, .96, .024], tail: { p: [0, .2, -.92], d: [0, -.13, -1.45], r: [.085, .1], fin: true },
      heart: [0, .22, .42, .085], lung: [0, .24, .18, .18], brain: [0, .3, .9, .055], paw: true, gator: true, gz: [.05, .02]
    }
  };

  /* ---------------- paint ---------------- */
  const pal = (back, side, belly, leg, x) => Object.assign({ back: hx(back), side: hx(side), belly: hx(belly), leg: hx(leg), hoof: hx('#2b2521'), nose: hx('#231d1b'), muzzle: null, earIn: hx('#d9c3b0') }, Object.fromEntries(Object.entries(x || {}).map(([k, v]) => [k, typeof v === 'string' && v[0] === '#' ? hx(v) : v])));
  const LOOKS = {
    doe: { shape: 'deer', s: 1, c: pal('#8a5f3c', '#a8764a', '#efe3d0', '#9a6d45', { throat: '#efe6d8', muzzle: '#5e4634', rump: '#c69a6e' }) },
    buck: { shape: 'deer', s: 1.08, c: pal('#7c5434', '#9b6c43', '#ecdfcb', '#8e633f', { throat: '#ede3d3', muzzle: '#54402f', rump: '#b98b60' }), horn: 'whitetail' },
    ghost: { shape: 'deer', s: 1.26, c: pal('#dfe6ee', '#eef2f6', '#ffffff', '#d5dee8', { throat: '#ffffff', muzzle: '#c0ccd9', rump: '#ffffff', nose: '#8896a8', hoof: '#e8c25a' }), horn: 'ghost', glow: [1.6, 1.15, .4, 1] },
    pronghorn: { shape: 'pronghorn', s: .95, c: pal('#b5793f', '#c98d50', '#fbf3e4', '#c69158', { throat: '#fbf3e4', muzzle: '#3a2c23', rump: '#ffffff', bands: '#fbf3e4', white: true }), horn: 'prong' },
    ram: { shape: 'ram', s: 1.06, c: pal('#6e5140', '#836350', '#e9dfd2', '#6d5241', { muzzle: '#e4d9ca', rump: '#f6f0e6' }), horn: 'curl' },
    elk: { shape: 'elk', s: 1.5, c: pal('#a98458', '#b9935f', '#6b4c33', '#5a402d', { neck: '#4e3526', muzzle: '#3f2d22', rump: '#ead9b8' }), horn: 'elk' },
    boar: { shape: 'boar', s: 1, c: pal('#3c322c', '#51433a', '#43372f', '#2f2722', { muzzle: '#6b5349', nose: '#7d5f55', crest: '#1f1917', earIn: '#54433a' }), horn: 'tusk' },
    ironhide: { shape: 'boar', s: 1.62, c: pal('#8d8f92', '#b3b0aa', '#8b8782', '#6d6a68', { muzzle: '#c0a39a', nose: '#b98b84', crest: '#e9e2d0', earIn: '#a48e86' }), horn: 'tuskBig', glow: [1.4, .25, .08, .6] },
    bear: { shape: 'bear', s: 1, c: pal('#1f1a19', '#2b2422', '#251e1c', '#1b1615', { muzzle: '#94694a', nose: '#15110f', earIn: '#30261f' }) },
    kodiak: { shape: 'bear', s: 1.55, c: pal('#a07f5c', '#79563a', '#4d3524', '#3b2819', { muzzle: '#a67c55', nose: '#1a1311', earIn: '#6a4b33', hump: true, frost: true }) },
    wolf: { shape: 'wolf', s: 1.06, c: pal('#454b54', '#868d96', '#e6e9ec', '#b4bac1', { muzzle: '#eef0f2', earIn: '#b9b3ad', mask: '#5b626c', earBack: '#3d434b', tip: '#30353c' }) },
    coyote: { shape: 'wolf', s: .74, c: pal('#8f7452', '#bd9a6d', '#e9dcc4', '#c39a68', { muzzle: '#d9b98d', earIn: '#d7c0a4', mask: '#9c7f59' }) },
    fox: { shape: 'wolf', s: .56, c: pal('#c2571f', '#d96c28', '#f6ece0', '#c65f22', { muzzle: '#f4e8da', socks: '#2a1f1a', earIn: '#35261f', tip: '#ffffff', mask: '#d0601f', earBack: '#2a1f1a' }), big: true },
    snowfox: { shape: 'wolf', s: .5, c: pal('#eaf0f5', '#f8fbfd', '#ffffff', '#eef3f7', { muzzle: '#ffffff', earIn: '#cfd8e0', mask: '#eef3f7' }), big: true },
    cougar: { shape: 'cougar', s: 1.05, c: pal('#b98a55', '#cfa26a', '#f3e6d0', '#c5975f', { muzzle: '#f6eee0', earIn: '#e3cfb2', tip: '#3a2a20', mask: '#b88953', earBack: '#4a3626' }) },
    rabbit: { shape: 'rabbit', s: 1.15, c: pal('#7d674f', '#9c8264', '#eee4d4', '#a58b6c', { earIn: '#d8b4a0', tailc: '#ffffff', nose: '#7a5a4c' }) },
    jack: { shape: 'rabbit', s: 1.5, c: pal('#94795a', '#b59a77', '#efe6d6', '#bfa37e', { earIn: '#e2b9a3', tailc: '#2b2320', nose: '#7a5a4c', earTip: '#231c18' }), earK: 1.7 },
    hare: { shape: 'rabbit', s: 1.35, c: pal('#eef3f7', '#fafcfe', '#ffffff', '#f1f5f8', { earIn: '#e6cfc8', tailc: '#ffffff', nose: '#8a7570', earTip: '#2a2a2e' }), earK: 1.05 },
    marsh: { shape: 'rabbit', s: 1.2, c: pal('#54402f', '#6f553f', '#a08d78', '#6d533d', { earIn: '#a07f6d', tailc: '#8d7a66', nose: '#4a372c' }) },
    coon: { shape: 'coon', s: 1.35, c: pal('#5a5751', '#7d786f', '#a29a8d', '#4a4641', { muzzle: '#e9e4db', earIn: '#d9d4cb', mask: '#1f1d1b', nose: '#141210' }) },
    gator: { shape: 'gator', s: 1.15, c: pal('#2f3a28', '#414e34', '#a9a883', '#374430', { muzzle: '#3a462f', nose: '#262f20' }) }
  };
  F.looks = LOOKS;

  /* ---------------- build a four-legged animal ---------------- */
  const cache = {};
  F.model = name => cache[name] || (cache[name] = BIRDS[name] ? bird(name) : name === 'hunter' ? hunter() : quadruped(name));

  /* beasts.js adds more builds, coats, horns and birds to these */
  F.shapes = SHAPES; F.pal = pal;
  /* n rows for every one of the outline, along a smooth curve: a striped or spotted coat is painted point by point */
  const dense = (R, n) => { const o = []; for (let i = 0; i < R.length - 1; i++) { const a = R[Math.max(0, i - 1)], b = R[i], c = R[i + 1], d = R[Math.min(R.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, u = t * t, v = u * t; o.push(b.map((x, j) => .5 * (2 * x + (c[j] - a[j]) * t + (2 * a[j] - 5 * x + 4 * c[j] - d[j]) * u + (3 * x - a[j] - 3 * c[j] + d[j]) * v))); } } o.push(R[R.length - 1].slice()); return o.map(r => [r[0], r[1], Math.max(.004, r[2]), Math.max(.004, r[3])]); };
  function quadruped(name) {
    const L = LOOKS[name], S = SHAPES[L.shape], c = L.c, b = new MB(), T = (L.seg || 10) - (HM.lowDetail ? 3 : 0), fine = L.fine || 1, BODY = fine > 1 ? dense(S.body, fine) : S.body, HEAD = fine > 1 ? dense(S.head, 2) : S.head;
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
    /* coat colour: u runs from belly (-1) to back (+1) */
    const coat = (u, dark) => {
      let k = mix(c.belly, c.side, sm(c.white ? -.05 : -.72, c.white ? .22 : -.28, u));
      k = mix(k, c.back, sm(.25, .92, u) * (dark === undefined ? 1 : dark));
      return k;
    };
    /* the front of the chest follows the neck a little, so the two flow into each other */
    const zEnd = S.body[S.body.length - 1][0], front = zEnd - pos[2][2];
    b.tube(BODY.map((r, i) => ({ p: [0, r[1] + (c.hump && r[0] > .2 && r[0] < .5 ? .05 : 0), r[0]], r: [r[2], r[3] * (c.hump && r[0] > .2 && r[0] < .5 ? 1.12 : 1)], b: r[0] > pos[2][2] ? [1, 2, .62 * sm(pos[2][2] - .15 * front, zEnd, r[0])] : [0, 1, sm(pos[0][2] + .1 * Math.abs(pos[0][2]), pos[1][2] + .05 * Math.abs(pos[0][2]), r[0])] })), T, (u, tt, kk, cx) => {
      let k = coat(u);
      if (c.rump) k = mix(c.rump, k, sm(.05, c.white ? .2 : .13, tt + Math.max(0, u) * .06));
      if (c.neck) k = mix(k, c.neck, sm(.7, .92, tt));
      if (c.frost) k = mix(k, hx('#e6dccb'), sm(.55, .98, u) * .42 * sm(.3, .62, tt));
      return L.skin ? L.skin(k, 'body', u, BODY[kk][0], cx, c) : k;
    });
    /* twice as many rings as the outline has, so a lowered neck bends in a curve */
    const NK = fine > 1 ? dense(S.neck, 4) : S.neck.flatMap((r, i, a) => i ? [a[i - 1].map((v, k) => (v + r[k]) / 2 * (k > 1 ? 1.02 : 1)), r] : [r]), nl = NK.length;
    b.tube(NK.map((r, i) => ({ p: [0, r[1], r[0]], r: [r[2], r[3]], b: i > nl - 3 ? [2, 3, i === nl - 1 ? .75 : .3] : [1, 2, sm(-.1, .56, i / (nl - 1))] })), T, (u, tt, kk, cx) => {
      let k = c.neck ? mix(c.neck, coat(u), sm(.0, .12, tt) * .0) : coat(u * .8 + .1);
      if (c.throat) k = mix(k, c.throat, sm(-.35, -.75, u) * sm(.35, .8, tt));
      if (c.bands) k = mix(k, c.bands, sm(.1, -.1, u) * (sm(.3, .36, tt) * sm(.52, .46, tt) + sm(.66, .72, tt)));
      if (c.frost) k = mix(k, hx('#e6dccb'), sm(.45, .95, u) * .42);
      return L.skin ? L.skin(k, 'neck', u, NK[kk][0], cx, c, NK[kk][1]) : k;
    });
    const hl = HEAD.length;
    b.tube(HEAD.map(r => ({ p: [0, r[1], r[0]], r: [r[2], r[3]], b: [3, 3, 0] })), T, (u, tt, kk, cx) => {
      let k = c.neck ? mix(c.neck, c.side, .25) : coat(u * .9 + .2);
      if (c.mask && L.shape !== 'coon') k = mix(k, c.mask, sm(.1, .7, u) * .8);
      if (c.muzzle) k = mix(k, c.muzzle, L.shape === 'wolf' || L.shape === 'cougar' || S.snout ? sm(.05, -.45, u) * sm(.2, .42, tt) : sm(.5, .74, tt));
      if (L.shape === 'coon') { k = mix(k, hx('#e9e4db'), sm(.18, .3, tt) * sm(.75, .55, tt) * sm(-.2, .5, u)); k = mix(k, c.mask, sm(.3, .38, tt) * sm(.62, .52, tt) * sm(-.5, -.1, u) * sm(.72, .45, u)); }
      if (kk >= hl - 2 && !S.beak) k = c.nose;
      return L.skin ? L.skin(k, 'head', u, HEAD[kk][0], cx, c, HEAD[kk][1]) : k;
    });
    /* legs */
    legs.forEach(([l, s, p], i) => {
      const k = 8 + i * 3, sp = l.splay || 0, J = l.j, X = q => (l.x + sp * q) * s, R = [];
      const at = (a, q, w) => ({ z: M.lerp(J[a][0], J[a + 1][0], q), y: M.lerp(J[a][1], J[a + 1][1], q), r: w });
      const top = i < 2 ? 1.15 : 1.12, flat = i < 2 ? .74 : .72;
      /* the top of the leg starts inside the trunk, so shoulders and haunches roll under the skin */
      const dome = (up, x, w, h, k2) => R.push({ p: [X(-.1 * up) * x, J[0][1] + J[0][2] * up, J[0][0]], r: [J[0][2] * w, J[0][2] * h], b: [p, k, k2] });
      dome(1, .42, .1, .18, .1); dome(.8, .62, .38, .58, .3); dome(.42, .8, flat * .84, top * .9, .5); dome(0, .86, flat, top, .7);
      let q = at(0, .55, (J[0][2] + J[1][2]) * .5); R.push({ p: [X(.25), q.y, q.z], r: [q.r * .78, q.r * 1.02], b: [k, k, 0] });
      R.push({ p: [X(.5), J[1][1], J[1][0]], r: [J[1][2] * .82, J[1][2]], b: [k, k + 1, .5] });
      q = at(1, .5, M.lerp(J[1][2], J[2][2], .62)); R.push({ p: [X(.75), q.y, q.z], r: [q.r * .85, q.r], b: [k + 1, k + 1, 0] });
      R.push({ p: [X(1), J[2][1], J[2][0]], r: J[2][2], b: [k + 1, k + 2, .5] });
      q = at(2, .45, Math.min(J[2][2], J[3][2]) * .92); R.push({ p: [X(1), q.y, q.z], r: q.r, b: [k + 2, k + 2, 0] });
      R.push({ p: [X(1), J[3][1], J[3][0]], r: J[3][2] * 1.12, b: [k + 2, k + 2, 0] });
      if (S.paw) { R.push({ p: [X(1), J[4][1] + J[4][2] * .55, J[4][0] - J[4][2] * .1], r: [J[4][2] * .95, J[4][2] * 1.3], b: [k + 2, k + 2, 0] }); R.push({ p: [X(1), Math.max(0, J[4][1] - .01), J[4][0]], r: [J[4][2] * .9, J[4][2] * 1.35], b: [k + 2, k + 2, 0] }); } else { R.push({ p: [X(1), J[4][1] + J[4][2] * 1.5, J[4][0] - J[4][2] * .3], r: J[4][2] * .85, b: [k + 2, k + 2, 0] }); R.push({ p: [X(1), J[4][1], J[4][0]], r: [J[4][2], J[4][2] * 1.25], b: [k + 2, k + 2, 0] }); }
      const n = R.length;
      if (fine > 3) {      /* striped legs need more rings. i: which of the usual rings each one lies at */
        const O = R.splice(0), both = (a, b, t) => { const w = {}; for (const [q, k] of [[a, 1 - t], [b, t]]) { w[q[0]] = (w[q[0]] || 0) + k * (1 - q[2]); w[q[1]] = (w[q[1]] || 0) + k * q[2]; } const e = Object.entries(w).filter(v => v[1] > 0).sort((x, y) => y[1] - x[1]); return e.length > 1 ? [+e[0][0], +e[1][0], e[1][1] / (e[0][1] + e[1][1])] : [+e[0][0], +e[0][0], 0]; }, two = r => Array.isArray(r) ? r : [r, r];
        O.forEach((g, i) => { g.i = i; R.push(g); const h = O[i + 1]; if (h && i > 1 && i < n - 3) for (const t of [.25, .5, .75]) R.push({ i: i + t, p: g.p.map((v, j) => M.lerp(v, h.p[j], t)), r: two(g.r).map((v, j) => M.lerp(v, two(h.r)[j], t)), b: both(g.b, h.b, t) }); });
      }
      b.tube(R, Math.max(6, T - 2), (u, tt, k0, cx) => {
        const kk = R[k0].i === undefined ? k0 : R[k0].i; if (S.hoof && kk >= n - 2) return c.hoof;
        let col = mix(coat(.1), c.leg, sm(3, 5.5, kk));
        if (c.white) col = mix(col, c.belly, sm(.2, .8, -cx * s) * .8 * sm(7, 5, kk));
        if (c.socks) col = mix(col, c.socks, sm(5.4, 7, kk));
        return L.skin ? L.skin(col, 'leg', u, kk, cx * s, c, R[k0].p[1]) : col;
      }, { up: [0, 0, 1] });
    });
    /* ears, eyes, tail */
    if (e && !e.own) for (const s of [1, -1]) {
      const B = [s > 0 ? 4 : 5, 0, 0], k = L.earK || (L.big ? 1.25 : 1), p = e.p, d = e.d.map(v => v * k), w = e.w * (L.big ? 1.3 : 1);
      const at = q => [(p[0] + d[0] * q) * s, p[1] + d[1] * q, p[2] + d[2] * q];
      const prof = e.round ? [[-.1, .7], [.35, 1], [.75, .8], [1, .3]] : e.long ? [[-.05, .6], [.3, 1], [.7, .9], [1, .25]] : [[-.05, .7], [.3, 1], [.65, .7], [1, .12]];
      b.tube(prof.map(q => ({ p: at(q[0]), r: [w * q[1], w * q[1] * .3], b: B })), 6, (u, tt) => c.earTip && tt > .8 ? c.earTip : u > .25 ? c.earIn : c.earBack || c.back, { up: [0, 0, 1] });
    }
    for (const s of [1, -1]) { b.ell([S.eye[0] * s, S.eye[1], S.eye[2]], S.eye[3], 6, 4, L.glow ? hx('#ffdf8a') : hx('#120d0b'), { b: [3, 3, 0], mat: L.glow ? 2 : 4 }); if (S.gator) b.ell([S.eye[0] * s, S.eye[1] - .03, S.eye[2]], [.035, .04, .05], 6, 4, c.back, { b: [3, 3, 0] }); }
    tail(b, t, c, S);
    if (S.crest) for (let k = 0; k < 34; k++) {     /* bristles along the spine */
      const q = k / 33, z = M.lerp(-.42, .69, q), all = S.body.concat(S.neck.slice(1)); let top = 0;
      for (let j = 0; j < all.length - 1; j++) { const A = all[j], B = all[j + 1]; if (z >= A[0] && z <= B[0]) top = Math.max(top, M.lerp(A[1] + A[3], B[1] + B[3], (z - A[0]) / (B[0] - A[0] || 1))); }
      const h = .03 + .075 * Math.sin(q * 2.9), w = sm(pos[0][2], pos[1][2], z), x = (k % 3 - 1) * .018;
      b.poly([[x, top - .04, z - .03], [x, top - .04, z + .03], [x * 1.6, top + h, z - .055]], mul(c.crest, .85 + (k % 4) * .12), { b: z > .5 ? [2, 2, 0] : [0, 1, w] });
    }
    if (S.gator && !S.bare) for (let k = 0; k < 18; k++) { const q = k / 17, z = M.lerp(.6, -2.1, q), y = z > -.95 ? .36 + .025 * Math.cos(z * 2) : M.lerp(.28, .15, (-.95 - z) / 1.2), bn = z > -.9 ? [0, 1, sm(pos[0][2], pos[1][2], z)] : z > -1.55 ? [6, 6, 0] : [7, 7, 0]; for (const x of z > -1 ? [-.1, .1, -.035, .035] : [0]) b.poly([[x - .02, y - .03, z], [x, y - .03, z + .05], [x + .02, y - .03, z], [x, y + .045, z - .025]], mul(c.back, .8), { b: bn }); }
    /* manes, trunks, frills, jaws and the like */
    if (S.parts) S.parts(b, S, L, c, { coat, mix, mul, hx, sm, M, BODY, pos }); if (L.parts) L.parts(b, S, L, c, { coat, mix, mul, hx, sm, M, BODY, pos });
    const from = b.count; if (F.horns[L.horn]) F.horns[L.horn](b, S, c); else horns(b, L.horn, S);
    const m = pack(b, parent, pos, S, L); m.horn = from; m.hornName = { prong: 'Horn', curl: 'Horn', tusk: 'Tusk', tuskBig: 'Tusk' }[L.horn] || L.hornName || 'Antler'; m.outer = S.outer; return m;
  }
  function tail(b, t, c, S) {
    const P = q => [0, t.p[1] + t.d[1] * q, t.p[2] + t.d[2] * q], B = q => q < .3 ? [0, 6, .5 + q] : q < .6 ? [6, 7, sm(.3, .6, q)] : [7, 7, 0];
    if (t.ball) { b.ell([0, t.p[1] + .005, t.p[2] - .012], [t.r[0], t.r[1], t.r[0] * .9], 7, 5, c.tailc, { b: [6, 6, 0] }); return; }
    if (t.draw) { t.draw(b, t, c, P, B); return; }
    if (t.flag) {
      b.tube([[0, .6], [.3, 1], [.7, .85], [1, .15]].map(q => ({ p: P(q[0]), r: [t.r[0] * q[1], t.r[1] * q[1]], b: B(q[0]) })), 6, u => u > .1 ? c.back : c.flag || hx('#ffffff')); return;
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
      b.tube([[0, .45], [.2, .85], [.5, 1.15], [.8, .95], [1, .15]].map(q => ({ p: P(q[0]), r: [t.r[0] * q[1], t.r[1] * q[1]], b: B(q[0]) })), 7, (u, tt, k) => t.rings ? (k % 2 ? hx('#24211e') : hx('#a59c8d')) : c.tip && tt > .7 ? c.tip : mix(c.belly, c.back, sm(-.8, .1, u))); return;
    }
    b.tube([[0, 1], [.5, .9], [1, .3]].map(q => ({ p: P(q[0]), r: [t.r[0] * q[1], t.r[1] * q[1]], b: B(q[0]) })), 6, (u, tt) => tt > .8 && S.crest ? c.crest : c.rump && u < 0 ? c.rump : c.back);
  }
  F.horns = {};      /* more of them, by name: (b, S, c) => adds them to the head */
  function horns(b, kind, S) {
    if (!kind) return;
    const H = [3, 3, 0];
    const run = (pts, r0, r1, col, mat, seg) => { for (const s of [1, -1]) { const n = pts.length; b.tube(pts.map((p, i) => ({ p: [p[0] * s, p[1] + (S.hd || 0), p[2]], r: M.lerp(r0, r1, i / (n - 1)), b: H })), seg || 6, col, { up: [.3, .2, 1], mat }); } };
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
  function pack(b, parent, pos, S, L) {
    const m = b.done(), n = parent.length, caps = [], mid = S.body.length >> 1;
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
    const L = BIRDS[name], b = new MB(), c = Object.fromEntries(Object.entries(L.c).map(([k, v]) => [k, hx(v)]));
    const l = L.l, y = L.y, nk = L.neck, hz = l * .5 + nk * .42, hy = y + L.h * .5 + nk, wq = l * (L.span || .62);
    const pos = [[0, y, 0], [0, y + L.h * .4, l * .36], [0, hy, hz], [L.w * .75, y + L.h * .45, l * .16], [L.w * .75 + wq, y + L.h * .45, l * .12], [-L.w * .75, y + L.h * .45, l * .16], [-L.w * .75 - wq, y + L.h * .45, l * .12], [0, y + L.h * .1, -l * .5], [L.w * .45, y - L.h * .55, 0], [L.w * .45, y * .42, -.012], [-L.w * .45, y - L.h * .55, 0], [-L.w * .45, y * .42, -.012]];
    const parent = [-1, 0, 1, 0, 3, 0, 5, 0, 0, 8, 0, 10];
    b.tube([[-.56, -.02, .15, .15], [-.45, 0, .6, .6], [-.2, 0, 1, .95], [.08, 0, 1.05, 1], [.3, .02, .88, .9], [.44, .1, .5, .62], [.5, .2, .2, .25]].map(q => ({ p: [0, y + q[1] * L.h * 2, q[0] * l], r: [L.w * q[2], L.h * q[3]], b: [0, 0, 0] })), 9, (u, t, k, cx) => {
      let col = mix(c.belly, c.side, sm(-.7, -.1, u)); col = mix(col, c.back, sm(.2, .8, u));
      if (Math.abs(cx) > .5 && u > -.35 && t > .2 && t < .72) col = mix(col, c.wing, .85);
      if (c.patch && Math.abs(cx) > .7 && t > .3 && t < .45 && u > -.2 && u < .3) col = c.patch;
      return col;
    });
    b.tube([[0, 0, 1], [.45, .42, .62], [.85, .9, .5], [1, 1.02, .42]].map(q => ({ p: [0, M.lerp(y + L.h * .35, hy, q[1]), M.lerp(l * .34, hz, q[0])], r: L.w * .55 * q[2], b: q[0] < .3 ? [0, 1, .4] : q[0] > .9 ? [1, 2, .7] : [1, 1, 0] })), 7, (u, t) => c.ring && t > .3 && t < .5 ? c.ring : c.neck);
    const hr = L.w * .42;
    b.ell([0, hy + hr * .25, hz + hr * .15], [hr * .92, hr, hr * 1.15], 8, 6, (v, w) => w > .15 && v < .35 && v > -.5 ? c.face : c.head, { b: [2, 2, 0] });
    b.cyl([0, hy + hr * .05, hz + hr * 1], [0, hy - hr * .15, hz + hr * (L.swim ? 2.6 : 1.9)], hr * (L.swim ? .42 : .34), hr * (L.swim ? .3 : .05), 6, c.beak, { b: [2, 2, 0], mat: 4 });
    for (const s of [1, -1]) b.ell([hr * .78 * s, hy + hr * .45, hz + hr * .5], hr * .17, 5, 4, hx('#100c0a'), { b: [2, 2, 0], mat: 4 });
    if (L.plume) b.tube([{ p: [0, hy + hr, hz + hr * .4], r: .003, b: [2, 2, 0] }, { p: [0, hy + hr * 2, hz + hr * .9], r: .006, b: [2, 2, 0] }, { p: [0, hy + hr * 2.2, hz + hr * 1.7], r: .011, b: [2, 2, 0] }, { p: [0, hy + hr * 1.8, hz + hr * 2.1], r: .004, b: [2, 2, 0] }], 5, hx('#1c1714'));
    /* tail fan */
    for (let k = -2; k <= 2; k++) { const a = k * .13, w = L.tail > .4 ? .022 : .035, z0 = -l * .48, z1 = z0 - L.tail * (1 - Math.abs(k) * (L.tail > .4 ? .2 : .06)); b.poly([[a * .08 - w * .4, y + L.h * .1, z0], [a * .08 + w * .4, y + L.h * .1, z0], [a * L.tail + w, y + L.h * .1 + L.tail * .1, (z0 + z1) / 2], [a * L.tail * 1.3, y + L.h * .1 + L.tail * .05, z1], [a * L.tail - w, y + L.h * .1 + L.tail * .1, (z0 + z1) / 2]], (p => mul(c.tail, .85 + .25 * Math.abs(k % 2))), { b: [7, 7, 0] }); }
    /* open wings, shrunk away while the bird is on the ground */
    for (const s of [1, -1]) {
      const W = s > 0 ? 3 : 5, x0 = L.w * .7, Y = y + L.h * .45, q = wq;
      if (L.span) {      /* a sail of skin between one long finger and the hind leg */
        b.poly([[x0 * s, Y, l * .28], [(x0 + q * .5) * s, Y + .015, l * .5], [(x0 + q) * s, Y + .01, l * .42], [(x0 + q) * s, Y, -l * .05], [x0 * s, Y - .01, -l * .55]], p => mul(c.wing, p[2] < 0 ? .78 : 1.05), { b: [W, W, 0] });
        b.poly([[(x0 + q) * s, Y + .01, l * .42], [(x0 + q * 1.6) * s, Y, l * .2], [(x0 + q * 2.15) * s, Y - .01, -l * .3], [(x0 + q * 1.5) * s, Y, -l * .12], [(x0 + q) * s, Y, -l * .05]], p => mul(c.wing, p[2] < 0 ? .72 : .95), { b: [W + 1, W + 1, 0] });
        b.cyl([x0 * s, Y, l * .28], [(x0 + q) * s, Y + .01, l * .43], .014, .01, 5, c.back, { b: [W, W, 0] }); b.cyl([(x0 + q) * s, Y + .01, l * .43], [(x0 + q * 2.1) * s, Y - .01, -l * .27], .01, .003, 5, c.back, { b: [W + 1, W + 1, 0] });
      } else {
      b.poly([[x0 * s, Y, l * .3], [(x0 + q) * s, Y + .01, l * .34], [(x0 + q) * s, Y, -l * .22], [x0 * s, Y, -l * .3]], p => mul(c.wing, p[2] < 0 ? .85 : 1.05), { b: [W, W, 0] });
      b.poly([[(x0 + q) * s, Y + .01, l * .34], [(x0 + q * 1.8) * s, Y, l * .18], [(x0 + q * 2.05) * s, Y, -l * .06], [(x0 + q * 1.6) * s, Y, -l * .26], [(x0 + q) * s, Y, -l * .22]], p => mul(c.wing, p[2] < 0 ? .75 : 1), { b: [W + 1, W + 1, 0] });
      }
      const lx = L.w * .45 * s, B = s > 0 ? 8 : 10;
      b.cyl([lx, y - L.h * .5, 0], [lx, y * .42, -.012], .02 * L.s, .009, 5, mix(c.leg, c.belly, .4), { b: [B, B, 0] });
      b.cyl([lx, y * .42, -.012], [lx, .012, .004], .008, .006, 5, c.leg, { b: [B + 1, B + 1, 0], mat: 4 });
      for (const a of [-.5, 0, .5]) b.poly([[lx - .004, .012, 0], [lx + .004, .012, 0], [lx + Math.sin(a) * .05, .004, .05]], c.leg, { b: [B + 1, B + 1, 0] });
    }
    if (L.parts) L.parts(b, L, c);
    const caps = [{ b: 0, a: [0, y, -l * .3], c: [0, y + L.h * .1, l * .3], r: L.h * 1.05, z: 'chest' }, { b: 1, a: [0, y + L.h * .6, l * .4], c: [0, hy, hz], r: L.w * .42, z: 'neck' }, { b: 2, a: [0, hy + hr * .2, hz], c: [0, hy, hz + hr * 1.3], r: hr * 1.15, z: 'head' }];
    const g = b.done();
    return { mesh: g, far: far(g, hy + hr), parent, pos, n: 12, caps, s: L.s, bird: true, B: L, len: l + L.tail, top: hy + hr, mid: [0, y + .05, -.05], heart: { b: 0, p: [0, y - .01, l * .16], r: L.h * .3 }, lung: { b: 0, p: [0, y, l * .08], r: L.h * .62 }, brain: { b: 2, p: [0, hy + hr * .35, hz], r: hr * .62 }, lie: L.w, hipY: y, R: (l + L.tail) * .8 };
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
    const g = m.mesh, n = g.pos.length / 3, W = P.skin || (P.skin = new Float32Array(n * 3)), B = P.b, X = g.idx;
    if (!P.skinned) {
      P.skinned = true;
      for (let i = 0; i < n; i++) { const j = i * 3, q = i * 4, x = g.pos[j], y = g.pos[j + 1], z = g.pos[j + 2], a = g.bon[q] * 12, b = g.bon[q + 1] * 12, k = g.bon[q + 2] / 255, l = 1 - k; for (let c = 0; c < 3; c++) { const o = a + c * 4, u = b + c * 4; W[j + c] = (B[o] * x + B[o + 1] * y + B[o + 2] * z + B[o + 3]) * l + (B[u] * x + B[u + 1] * y + B[u + 2] * z + B[u + 3]) * k; } }
    }
    const ox = p0[0], oy = p0[1], oz = p0[2], dx = p1[0] - ox, dy = p1[1] - oy, dz = p1[2] - oz; let best = 2, at = -1;
    for (let i = 0; i < X.length; i += 3) {
      const a = X[i] * 3, b = X[i + 1] * 3, c = X[i + 2] * 3, ax = W[a], ay = W[a + 1], az = W[a + 2], ex = W[b] - ax, ey = W[b + 1] - ay, ez = W[b + 2] - az, fx = W[c] - ax, fy = W[c + 1] - ay, fz = W[c + 2] - az;
      const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (det < 1e-12 && det > -1e-12) continue;
      const q = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * q; if (u < 0 || u > 1) continue;
      const cx = sy * ez - sz * ey, cy = sz * ex - sx * ez, cz = sx * ey - sy * ex, v = (dx * cx + dy * cy + dz * cz) * q; if (v < 0 || u + v > 1) continue;
      const t = (fx * cx + fy * cy + fz * cz) * q; if (t >= 0 && t <= 1 && t < best) { best = t; at = X[i]; }
    }
    if (at < 0) return null; const bone = g.bon[at * 4 + 2] > 127 ? g.bon[at * 4 + 1] : g.bon[at * 4];
    return { t: best, bone, zone: m.horn !== undefined && at >= m.horn ? 'horn' : (m.bird ? BPART : PART)[bone] || (m.outer ? 'ear' : 'head') };      /* bones past the twentieth are trunks and jaws */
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
  function hunter() {
    const b = new MB(), coat = hx('#4b5a3a'), coat2 = hx('#5f6e48'), vest = [1, 1, 1], pants = hx('#5a4a38'), boot = hx('#33271f'), skin = hx('#d6a27c'), pack = hx('#6d5638'), glove = hx('#4a3b2e');
    const pos = [[0, .96, 0], [0, 1.18, 0], [0, 1.53, .01], [.21, 1.43, 0], [.27, 1.17, .02], [-.21, 1.43, 0], [-.27, 1.17, .02], [.1, .93, 0], [.115, .5, .01], [-.1, .93, 0], [-.115, .5, .01]];
    const parent = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9];
    const V = { mat: 5 };                /* material 5: tinted per hunter */
    b.tube([[.86, .15, .11], [.95, .165, .125], [1.06, .155, .118], [1.2, .18, .13], [1.36, .195, .135], [1.45, .165, .115], [1.5, .07, .07]].map(q => ({ p: [0, q[0], 0], r: [q[1], q[2]], b: [0, 1, sm(.84, 1.05, q[0])] })), 12, (u, t) => t < .3 ? pants : coat, { up: [0, 0, 1] });
    b.tube([[1.045, .17, .133], [1.06, .173, .136], [1.2, .192, .142], [1.36, .205, .147], [1.44, .162, .124]].map(q => ({ p: [0, q[0], 0], r: [q[1], q[2]], b: [1, 1, 0] })), 12, vest, { up: [0, 0, 1], mat: V.mat });
    b.box([0, 1.25, -.2], [.27, .36, .15], pack, { b: [1, 1, 0], mat: 1 }); b.cyl([-.17, 1.45, -.19], [.17, 1.45, -.19], .055, .055, 8, hx('#8a6f49'), { b: [1, 1, 0] });
    b.tube([[1.48, .052, .055], [1.55, .055, .06], [1.6, .075, .082], [1.67, .085, .1], [1.74, .08, .095], [1.79, .05, .06]].map(q => ({ p: [0, q[0], .012], r: [q[1], q[2]], b: [2, 2, 0] })), 9, (u, t) => t < .62 ? skin : hx('#4a3423'), { up: [0, 0, 1] });
    b.tube([[1.69, .094, .108], [1.75, .093, .107], [1.805, .07, .085], [1.825, .02, .025]].map(q => ({ p: [0, q[0], .01], r: [q[1], q[2]], b: [2, 2, 0] })), 10, vest, { up: [0, 0, 1], mat: 5 });
    b.box([0, 1.7, .135], [.15, .018, .12], [.92, .92, .92], { b: [2, 2, 0], mat: 5 });
    for (const s of [1, -1]) b.ell([.033 * s, 1.655, .108], .0105, 5, 4, hx('#171210'), { b: [2, 2, 0], mat: 4 });
    b.ell([0, 1.63, .102], [.0135, .022, .022], 7, 5, mul(skin, .94), { b: [2, 2, 0] });
    for (const s of [1, -1]) {
      const a = s > 0 ? 3 : 5, l = s > 0 ? 7 : 9;
      b.tube([{ p: [.17 * s, 1.46, 0], r: .06, b: [1, a, .6] }, { p: [.215 * s, 1.42, 0], r: .066, b: [a, a, 0] }, { p: [.245 * s, 1.3, .01], r: .055, b: [a, a, 0] }, { p: [.264 * s, 1.205, .017], r: .0475, b: [a, a, 0] }, { p: [.27 * s, 1.17, .02], r: .046, b: [a, a + 1, .5] }, { p: [.2725 * s, 1.135, .028], r: .0455, b: [a + 1, a + 1, 0] }, { p: [.28 * s, 1.04, .05], r: .04, b: [a + 1, a + 1, 0] }, { p: [.285 * s, .94, .07], r: .034, b: [a + 1, a + 1, 0] }], 10, coat2, { up: [0, 0, 1] });
      /* a ball in the shoulder and the elbow keeps them round however far they bend */
      b.ell([.212 * s, 1.426, 0], .0615, 10, 7, coat2, { b: [a, a, 0] }); b.ell([.27 * s, 1.17, .02], .0442, 10, 7, coat2, { b: [a, a, 0] });
      /* glove: f runs on from the forearm, t to the thumb, n to the palm. The fingers close round a bow, a grip or a string */
      const Q = { b: [a + 1, a + 1, 0] }, at = (f, t, n) => [(.288 - n + f * .061) * s, .885 - f * .973 + t * .222, .085 + f * .222 + t * .973], open = s > 0 ? .008 : 0;
      b.tube([{ p: at(-.088, 0, 0), r: .0395, b: Q.b }, { p: at(-.05, 0, 0), r: .0345, b: Q.b }, { p: at(-.034, 0, -.002), r: [.026, .031], b: Q.b }], 10, mul(glove, .8), { up: [0, 0, 1] }); b.ell(at(-.004, 0, -.009), [.0205, .041, .0385], 8, 6, glove, Q);
      for (let k = 0; k < 4; k++) { const t = .0275 - k * .0178, r = .0108 - Math.abs(k - 1.2) * .0006; b.tube([[.018, -.019, r], [.042 + open, -.012, r * 1.04], [.05 + open, .009 + open * .5, r], [.036 + open * .5, .029 + open, r * .95], [.01, .03 + open, r * .8]].map(q => ({ p: at(q[0], t, q[1]), r: q[2], b: Q.b })), 6, k % 2 ? mul(glove, .86) : glove, { up: [0, 0, 1] }); }
      b.tube([[-.022, .03, .004, .0125], [.004, .044, .018, .012], [.026, .043, .03 + open, .0098]].map(q => ({ p: at(q[0], q[1], q[2]), r: q[3], b: Q.b })), 6, mul(glove, .92), { up: [0, 1, 0] });
      b.tube([{ p: [.09 * s, .97, 0], r: [.09, .11], b: [0, l, .5] }, { p: [.1 * s, .8, 0], r: .085, b: [l, l, 0] }, { p: [.112 * s, .62, .008], r: .066, b: [l, l, 0] }, { p: [.115 * s, .5, .01], r: .058, b: [l, l + 1, .5] }, { p: [.117 * s, .33, -.004], r: .055, b: [l + 1, l + 1, 0] }, { p: [.118 * s, .22, -.006], r: .05, b: [l + 1, l + 1, 0] }], 7, pants, { up: [0, 0, 1] });
      b.tube([{ p: [.118 * s, .27, -.006], r: .062, b: [l + 1, l + 1, 0] }, { p: [.118 * s, .1, -.006], r: .056, b: [l + 1, l + 1, 0] }, { p: [.12 * s, .02, .0], r: .058, b: [l + 1, l + 1, 0] }], 7, boot, { up: [0, 0, 1] });
      b.ell([.121 * s, .045, .07], [.05, .045, .115], 7, 5, boot, { b: [l + 1, l + 1, 0] });
    }
    return { mesh: b.done(), parent, pos, n: 11, s: 1, R: 1.4, hunter: true };
  }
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
    const l = c * M.lerp(.35, .16, aim) + run * .2 + Math.sin(t * 1.6) * .012 * (1 - aim * .6) + sit * .12 + (h.gun ? .1 : -.02) * aim - up * .45, sl = Math.sin(l), cl = Math.cos(l), ss = Math.sin(side), cs = Math.cos(side);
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
    if (sit) for (const s of [1, -1]) { const k = s > 0 ? 128 : 160, lx = Math.cos(h.yaw) * s, lz = -Math.sin(h.yaw) * s, fx = Math.sin(h.yaw), fz = Math.cos(h.yaw); F.reach(m, P, s, [P.w[k + 12] + lx * .012 - fx * .05, P.w[k + 13] + .088, P.w[k + 14] + lz * .012 - fz * .05], [lx, -.25, lz], [-lx - fx * .4, .1, -lz - fz * .4], sit); }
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
  /* the middle of a closed hand in the model at rest, side 1 left and -1 right; and how far an arm goes, a touch more when stretched */
  F.PALM = [.288, .885, .085]; F.REACH = .59;
  F.palm = (m, P, side, o) => { const b = side > 0 ? 4 : 6, q = m.pos[b]; return F.toWorld(P, b, [F.PALM[0] * side - q[0], F.PALM[1] - q[1], F.PALM[2] - q[2]], o); };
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
  /* brings a hand to a point in the world, the elbow pointing the way of out and the hand closed round the line of thumb.
     k: how far the hand has left the place where it rests, and bend the same for elbow and thumb */
  F.reach = (m, P, side, to, out, thumb, k, bend) => {
    if (!(k > 0)) return; if (bend === undefined) bend = k; const a = side > 0 ? 3 : 5, j = a * 16, T0 = F.palm(m, P, side), e = unit([P.w[j + 28] - P.w[j + 12], P.w[j + 29] - P.w[j + 13], P.w[j + 30] - P.w[j + 14]]);
    limb(m, P, a, [F.PALM[0] * side, F.PALM[1], F.PALM[2]], [0, 1, 2].map(i => M.lerp(T0[i], to[i], k)), [0, 1, 2].map(i => M.lerp(e[i] * .6 - (T0[i] - P.w[j + 12 + i]) * .6, out[i], bend)), [0, .222, .975], thumb, bend, 1.07);
  };
})(typeof window !== 'undefined' ? window : globalThis);
