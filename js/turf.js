/* Hunting Master: the ground and what covers it. Paints soil, sand, snow and fallen leaves, lays them over the land,
   and grows the grass and the small things that lie in it. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, S = HM.shaders, { HEAD, ENV, HGT, GROUND, STONE, PAINT, FULL } = HM.glsl;
  const T = HM.turf = {};

  /* ---------------- pictures of the ground, seen from above ----------------
     Painted once by the graphics chip, like the grain of stone: which way the surface leans, how high it lies, its tone.
     0 turf, 1 soil, 2 gravel, 3 fallen leaves (nothing where the height is 0, the tone says which leaf), 4 rippled sand, 5 dried mud, 6 driven snow, 7 cooled lava, 8 moss */
  T.KINDS = { turf: 0, soil: 1, gravel: 2, leaves: 3, sand: 4, mud: 5, snow: 6, crust: 7, moss: 8 };
  /* how high each lies and how light it is, on the whole */
  T.MEAN = [[.32, .35], [.44, .47], [.34, .37], [.25, .45], [.49, .5], [.62, .53], [.57, .51], [.52, .55], [.58, .58]];
  T.DEEP = [.05, .034, .05, .03, .03, .03, .02, .05, .045];
  S.soil = [FULL, HEAD + `
in vec2 vT; out vec4 o; uniform float uKind;
${PAINT}
/* rounded stones, half sunk into what lies around them. x: how high, y: which one. Like the leaves below, a stone says two things with its tone: which of three colours it has, and its rank */
vec2 pebbles(vec2 u, int per, int s, float share, float size){
  vec2 p = u * float(per), f = fract(p), best = vec2(0.); ivec2 c = ivec2(floor(p));
  for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) {
    ivec2 g = c + ivec2(i, j); if (rnd(g, per, s) > share) continue;
    float a = rnd(g, per, s + 3) * 3.1416, r = size * (.4 + .6 * rnd(g, per, s + 4)); vec2 d = f - vec2(i, j) - vec2(rnd(g, per, s + 1), rnd(g, per, s + 2)); d = vec2(d.x * cos(a) + d.y * sin(a), (d.y * cos(a) - d.x * sin(a)) * (1.15 + .5 * rnd(g, per, s + 5)));
    d += (vec2(soft(u * 1., ivec2(per * 3), s + 6), soft(u * 1., ivec2(per * 3), s + 7)) - .5) * r * .5; float q = dot(d, d) / (r * r), h = q < 1. ? pow(1. - q, .38) * (.5 + .5 * r / size) : 0.;
    if (h > best.x) best = vec2(h, rnd(g, per, s + 8)); else if (best.x == 0. && q < 1.5) best.y = rnd(g, per, s + 8);
  }
  return best;
}
/* blades of grass that lie across each other */
vec2 blades(vec2 u){
  float h = .06 + .14 * cloud(u, 7, 4, 901, .6), t = .16 + .2 * cloud(u, 5, 4, 907, .6);
  for (int L = 0; L < 15; L++) {
    int per = 4 + L, s = 911 + L * 13; vec2 p = u * float(per), f = fract(p); ivec2 c = ivec2(floor(p));
    for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) {
      ivec2 g = c + ivec2(i, j); float a = rnd(g, per, s) * 6.2832, l = .6 + .38 * rnd(g, per, s + 1); vec2 d = f - vec2(i, j) - vec2(rnd(g, per, s + 2), rnd(g, per, s + 3)), n = vec2(cos(a), sin(a));
      float x = dot(d, n) / l; if (x < 0. || x > 1.) continue; float y = dot(d, vec2(-n.y, n.x)) + x * x * (rnd(g, per, s + 4) - .5) * .7;
      float w = (.0016 + .0014 * rnd(g, per, s + 5)) * float(per) * (1. + 2. / float(per)) * (1. - x * x) * smoothstep(-.15, .3, x), e = 1. - abs(y) / w; if (e <= 0.) continue;
      float k = .1 + .045 * float(L) + .3 * x * (1.25 - x) + .05 * sqrt(e) + .14 * rnd(g, per, s + 7); if (k > h) { h = k; t = .24 + .4 * rnd(g, per, s + 6) + .2 * x; }
    }
  }
  return vec2(h, t);
}
/* leaves that came down: pointed ones and lobed ones, each with its ribs and curled up at the rim */
vec2 leaves(vec2 u){
  float h = 0., t = .33, rim = .4;
  for (int L = 0; L < 3; L++) {
    int per = 6 + L * 2, s = 1001 + L * 17; vec2 p = u * float(per), f = fract(p); ivec2 c = ivec2(floor(p));
    for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) {
      ivec2 g = c + ivec2(i, j); if (rnd(g, per, s) > .74) continue;
      float a = rnd(g, per, s + 1) * 6.2832, l = .32 + .2 * rnd(g, per, s + 2); vec2 d = (f - vec2(i, j) - vec2(rnd(g, per, s + 3), rnd(g, per, s + 4))) / l, n = vec2(cos(a), sin(a)); d = vec2(dot(d, n), dot(d, vec2(-n.y, n.x))); d.y += d.x * d.x * (rnd(g, per, s + 5) - .5) * .5;
      float e, rib;
      if (rnd(g, per, s + 6) < .45) { float q = atan(d.y, d.x + .25), r = length(d + vec2(.25, 0.)), R = .42 + .42 * pow(abs(cos(q * 2.5)), 1.4) * (.75 + .25 * cos(q)) + .035 * sin(q * 23.); e = 1. - r / R; rib = smoothstep(.05, .0, abs(sin(q * 2.5)) * r) * step(.06, r) * step(abs(q), 2.9); }
      else { float W = .36 * pow(max(0., 1. - d.x * d.x), .8) * (1.12 - .35 * d.x) * (1. + .07 * sin(d.x * 21.)); e = abs(d.x) < 1. ? 1. - abs(d.y) / max(W, .001) : -1.; rib = max(smoothstep(.045, .0, abs(d.y)), .6 * smoothstep(.16, .0, abs(fract((d.x - abs(d.y) * .8) * 4.) - .5)) * step(.0, e)); }
      float stalk = step(-1.5, d.x) * step(d.x, -.55) * smoothstep(.05, .02, abs(d.y + (d.x + .55) * .12)), id = (floor(rnd(g, per, s + 8) * 2.999) + .12 + .76 * rnd(g, per, s + 9)) / 3.; if (e <= 0. && stalk < .5) { float far = min(max(-e, 0.), abs(d.y) + step(-.55, d.x) * 9.); if (h == 0. && far < rim) { rim = far; t = id; } continue; }
      float k = e > 0. ? .42 + .15 * float(L) + .2 * pow(1. - min(e, 1.), 2.) * rnd(g, per, s + 7) + .06 * smoothstep(0., .2, e) - .05 * rib : .36 + .12 * float(L); if (k > h) { h = k; t = id + (e > 0. ? (.5 - rib) * .026 : 0.); }
    }
  }
  return vec2(h, t);
}
void main(){
  vec2 u = vT; float h = 0., t = .5;
  if (uKind < .5) { vec2 b = blades(u); h = b.x; t = b.y; }
  else if (uKind < 1.5) {          /* soil: crumbs, a few small stones, hair-fine cracks */
    vec2 w = stir(u, 6, 4, 1101, .05), p = pebbles(u, 9, 1111, .5, .26), q = pebbles(u, 21, 1121, .5, .34); Cell c = cells(stir(u, 40, 2, 1131, .012), 46, 1133);
    float base = .16 + .5 * cloud(w, 4, 7, 1141, .62) + .13 * smoothstep(.55, .0, c.d) * rnd(c.id, 46, 1135) - .12 * crease(w, 5, 1151, .02); h = base; t = .42 + (cloud(w, 5, 6, 1161, .62) - .5) * .9;
    if (q.x > 0. && base < .26 + q.x * .3) { h = .26 + q.x * .26; t = .45 + .42 * q.y; } if (p.x > 0. && base < .24 + p.x * .42) { h = .24 + p.x * .4; t = .42 + .5 * p.y; }
  } else if (uKind < 2.5) {          /* gravel: stones of three sizes, one beside the other */
    vec2 a = pebbles(u, 7, 1201, .72, .52), b = pebbles(u + .31, 13, 1211, .85, .5), c = pebbles(u + .17, 27, 1221, .92, .52); h = .06 + .1 * cloud(u, 30, 3, 1231, .6); t = .33;
    t = a.y > 0. ? a.y : b.y > 0. ? b.y : c.y; if (c.x > 0.) { h = .2 + .2 * c.x; t = c.y; } if (b.x > 0. && .2 + .4 * b.x > h) { h = .2 + .4 * b.x; t = b.y; } if (a.x > 0. && .2 + .64 * a.x > h) { h = .2 + .64 * a.x; t = a.y; } t = (floor(t * 2.999) + .12 + .76 * fract(t * 2.999)) / 3. + (cloud(u, 26, 3, 1251, .7) - .5) * .05;
  } else if (uKind < 3.5) { vec2 b = leaves(u); h = b.x; t = b.y; }
  else if (uKind < 4.5) {          /* sand: ripples with a long side and a short one, flat in places, and grit */
    vec2 w = u + (vec2(0., cloud(u, ivec2(3, 2), 3, 1401, .5)) - .5) * vec2(0., .2); float f = fract(w.y * 15. + (soft(u, ivec2(9, 4), 1403) - .5) * .6), r = f < .68 ? smoothstep(0., 1., f / .68) : smoothstep(0., 1., (1. - f) / .32), a = smoothstep(.3, .62, cloud(u, 3, 3, 1411, .5)); vec2 g = pebbles(u, 38, 1421, .16, .24);
    h = .2 + .4 * r * (.25 + .75 * a) + .2 * cloud(u, 4, 5, 1431, .5) + .07 * cloud(u, 120, 2, 1441, .7); t = .5 + .26 * (r - .5) * a + (cloud(u, 5, 7, 1451, .68) - .5) * .7; if (g.x > 0.) { h += .12 * g.x; t = .2 + .7 * g.y; }
  } else if (uKind < 5.5) {          /* mud that dried and split into plates, their rims curled up */
    vec2 w = stir(u, 9, 4, 1501, .045); Cell c = cells(w, 6, 1511), d = cells(stir(u, 21, 3, 1521, .02), 15, 1531); float k = smoothstep(.01, .085, c.gap), m = smoothstep(.0, .05, d.gap), sub = mix(1., m, step(.45, rnd(c.id, 6, 1541)) * .8);
    h = .06 + k * (.5 + .16 * smoothstep(.42, .06, c.gap) + .1 * (rnd(c.id, 6, 1543) - .5)) - (1. - sub) * .2 * k + .14 * cloud(u, 18, 5, 1551, .6) * k; t = .28 + k * (.26 + .22 * (rnd(c.id, 6, 1545) - .5) + .12 * smoothstep(.3, .05, c.gap)) + (cloud(u, 7, 6, 1561, .62) - .5) * .5 - (1. - sub) * .12;
  } else if (uKind < 6.5) {          /* snow, packed by the wind into low waves with sharp lee edges */
    vec2 w = stir(u, 3, 3, 1601, .12); float a = cloud(w, ivec2(2, 7), 5, 1611, .5), b = cloud(w + .4, ivec2(3, 11), 4, 1621, .5); float g = cloud(stir(u, 8, 3, 1651, .03), ivec2(6, 17), 4, 1661, .55); h = .2 + .44 * smoothstep(.25, .75, a) + .2 * smoothstep(.44, .56, b) * smoothstep(.8, .5, b) + .2 * (g - .3) + .05 * cloud(u, 70, 2, 1631, .7); t = .5 + (cloud(u, 90, 2, 1641, .7) - .5) * .28 + (a - .5) * .5 + (g - .5) * .3;
  } else if (uKind < 7.5) {          /* lava that cooled: lobes that ran over each other, their skin pushed into ropes */
    vec2 w = stir(stir(u, 3, 3, 1701, .26), 9, 3, 1703, .05); Cell c = cells(w, 3, 1711); float k = smoothstep(.0, .2, c.gap), a = rnd(c.id, 3, 1713) * 6.2832; vec2 d = c.to + vec2(cos(a), sin(a)) * .7; float r = pow(abs(sin(length(d) * 17. + (cloud(u, 8, 3, 1721, .5) - .5) * 7.)), .7), on = smoothstep(.25, .6, rnd(c.id, 3, 1715) * .6 + cloud(u, 4, 4, 1731, .5) * .6); Cell q = cells(u, 34, 1741);
    float up = sqrt(max(0., 1. - c.d * c.d * .8)); h = .06 + .3 * sqrt(k) * (.4 + .6 * up) + .17 * r * k * on + .3 * cloud(u, 6, 6, 1751, .6) - .2 * crack(stir(u, 11, 3, 1763, .05), 4, 1761, .03, .5) - .07 * smoothstep(.34, .1, q.d) * step(.55, rnd(q.id, 34, 1743)); t = .34 + .14 * k + .2 * r * on * k + (cloud(w, 5, 6, 1771, .62) - .5) * .7;
  } else {          /* moss: cushions on cushions, with a fuzz of small tips */
    vec2 w = stir(u, 9, 4, 1801, .05); Cell a = cells(w, 7, 1811), b = cells(w + .3, 17, 1821), c = cells(u, 84, 1831); float A = sqrt(max(0., 1. - a.d * a.d * 1.35)), B = sqrt(max(0., 1. - b.d * b.d * 1.5)), C = smoothstep(.6, .1, c.d);
    h = .02 + .56 * A * (.55 + .45 * rnd(a.id, 7, 1813)) + .24 * B + .08 * C * A; t = .14 + .3 * A + .2 * B + .2 * C * rnd(c.id, 84, 1833) + (cloud(u, 5, 4, 1841, .6) - .5) * .5;
  }
  h = clamp(h, 0., .9999) * 255.; o = vec4(floor(h) / 255., fract(h), clamp(t, 0., 1.), 1.);
}`];

  /* ---------------- the land itself ---------------- */
  const LAY = `
uniform sampler2DArray uSoil;
uniform vec4 uCoat[5];   /* which picture, how often a meter, how deep, how strong its tone. 0 meadow, 1 bare ground, 2 strewn on top, 3 along the water, 4 snow */
uniform vec4 uMean[5];   /* what each looks like on the whole: height and tone */
uniform float uFine;     /* 0 on slow phones: one copy is enough */
/* the same picture over and over would show. Two copies of it, shifted by a slow noise k, melt into each other, the higher one on top */
vec4 lay(vec2 p, vec4 coat, float k, vec2 dx, vec2 dy){
  vec2 q = p * coat.y; dx *= coat.y; dy *= coat.y; if (uFine < .5) return textureGrad(uSoil, vec3(q, coat.x), dx, dy); float l = k * 9., i = floor(l), f = l - i;
  if (f < .3 || f > .7) return textureGrad(uSoil, vec3(q + sin(vec2(3., 7.) * (f < .5 ? i : i + 1.)) * 3.7, coat.x), dx, dy);
  vec4 a = textureGrad(uSoil, vec3(q + sin(vec2(3., 7.) * i) * 3.7, coat.x), dx, dy), b = textureGrad(uSoil, vec3(q + sin(vec2(3., 7.) * (i + 1.)) * 3.7, coat.x), dx, dy);
  float e = f - .2 * (a.b - b.b); return coat.x == 2. || coat.x == 3. ? (e > .5 ? b : a) : mix(a, b, smoothstep(.38, .62, e));      /* a leaf or a stone is there or it is not */
}
`;
  S.terrain = [HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNor;
uniform mat4 uVP;
out vec3 vP; out vec3 vN;
void main(){ vP = aPos; vN = aNor.xyz; gl_Position = uVP * vec4(aPos, 1.); }`,
  HEAD + ENV + HGT + GROUND + STONE + LAY + `
uniform vec4 uCliff;     /* the stone under the grass: which grain, tiles a meter, how deep, bands */
uniform vec3 uTint[4];   /* three colours of what is strewn on top, and that of the shore */
uniform vec4 uStrew;     /* strewn things: everywhere, more under trees, more on bare ground, in patches */
uniform vec4 uWet;       /* puddles, how far above the water they stand, how the bare ground shines, how high the shore reaches */
uniform vec4 uSway;
uniform vec3 uTip, uSkyTop, uSkyMid;
uniform sampler2D uPrint;   /* footprints: a half where nobody stepped, less where the ground is pressed down, more along the rim */
uniform vec4 uTread;     /* pictures a meter, how far they show, how well the meadow takes them, and bare ground */
in vec3 vP; in vec3 vN; out vec4 o;
vec3 skyAt(vec3 r){ return mix(horizon(r), mix(uSkyMid, uSkyTop, smoothstep(.15, .9, r.y)), smoothstep(.0, .3, r.y)); }
void main(){
  vec3 N = normalize(vN), V = normalize(uCam - vP), px = dFdx(vP), py = dFdy(vP), lean = vec3(0.);
  float dist = length(uCam - vP);
  vec2 p = vP.xz, dx = px.xz, dy = py.xz;
  vec4 sp = texture(uSplat, p * uHp.z + .5);
  vec4 n1 = texture(uNoise, p * .031), n2 = texture(uNoise, p * .19), n3 = texture(uNoise, p * .83);
  n2 = mix(n2, n1.garb, smoothstep(35., 120., dist) * .8);   /* no small repeats on far hills */
  float fine = mix(n3.b, .5, smoothstep(18., 60., dist)), slip, slide, soft = smoothstep(8., 60., dist), up = vP.y - uTerr.z;
  { vec2 k = texture(uNoise, p * .009 + .37).rg; slip = k.x; slide = k.y; }
  float raw = smoothstep(.12, .88, sp.r + (n2.r - .5) * .5 + (fine - .5) * .25);

  /* the meadow: matted blades, moss or sand, brighter where it stands up, in large soft patches of two colours */
  vec2 mA = uMean[0].xy, mB = uMean[1].xy; vec4 A = lay(p, uCoat[0], slip, dx, dy), B = vec4(.5, .5, mB);
  bool dune = uCoat[0].x == 4.; A.ba = mix(mA, A.ba, smoothstep(dune ? .78 : .46, dune ? .94 : .66, N.y));      /* wind leaves no ripples on a steep side */ vec3 g = grassCol(p), c = g * (.86 + .28 * n2.r) * (1. + uCoat[0].w * (A.a - mA.y)) * (1. + 1.1 * clamp(A.b - mA.x, -.5, .4));
  /* from afar one sees the tips of the grass and the wind that runs over them */
  float lawn = sp.a * smoothstep(10., 46., dist);
  if (lawn > .01) {
    float gust = smoothstep(.35, .75, textureGrad(uNoise, p * .012 - uSway.xy * uTime * .035, dx * .012, dy * .012).r), mot = n1.g * .55 + n1.a * .45; vec3 afar = mix(g, uTip, .1 + .22 * mot * n2.g + .1 * gust) * (.5 + .86 * mot) * (.84 + .3 * n2.r) * (.92 + .2 * gust);
    float tufts = smoothstep(.46, .7, textureGrad(uNoise, p * .058 + .2, dx * .058, dy * .058).g * .7 + textureGrad(uNoise, p * .021 + .6, dx * .021, dy * .021).a * .3);      /* tussocks and low brush, seen from far off */
    c = mix(c, afar * (1.1 - .42 * tufts), lawn * .85);
  }
  c *= 1. - .42 * sp.a * smoothstep(40., 12., dist);          /* in among the blades it is dark */
  float level = smoothstep(dune ? .8 : .5, dune ? .95 : .75, N.y); lean.xz = (A.rg - .5) * 2. * uCoat[0].z * level;

  /* bare ground. Where the two meet, whatever stands higher wins */
  float path = 0., cut = 0., shine = 0.; vec3 dirt = uG[2];
  if (raw > .03) {
    B = lay(p, uCoat[1], slip, dx, dy); vec3 lb = vec3((B.r - .5) * 2., 0., (B.g - .5) * 2.) * uCoat[1].z;
    dirt = uG[2] * (.82 + .36 * n2.g) * (1. + uCoat[1].w * (B.a - mB.y)) * (1. + 1.2 * clamp(B.b - mB.x, -.5, .4)); dirt = mix(dirt, dirt * vec3(1.14, 1.08, .98), smoothstep(.45, .7, n1.a));
    float e = mix(.07, .3, soft); path = smoothstep(.5 - e, .5 + e, raw + (B.b - A.b) * .55 * (1. - soft) * (1. - abs(raw * 2. - 1.)));
    if (uLand.z > 0.) {          /* old paving: slabs of stone, moss in the joints, a few of them gone */
      vec2 h = (p + (n1.rg - .5) * .5) / vec2(1.25, .9); h.x += .5 * mod(floor(h.y), 2.) + .17 * floor(h.y);
      vec2 q = .5 - abs(fract(h) - .5), id = floor(h); float e = min(q.x * 1.25, q.y * .9);
      float tone = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5);
      cut = smoothstep(.07, .015, e) * smoothstep(45., 12., dist);
      vec3 slab = mix(uG[3], uG[4], .25 + tone * .3) * (.66 + .4 * fine + .22 * n2.g) * (.9 + .2 * fract(tone * 7.3));
      vec4 st = textureGrad(uStone, vec3(p * .46 + tone, 0.), dx * .46, dy * .46); slab *= (.45 + 1.1 * st.a) * mix(.55, 1.12, smoothstep(.15, .6, st.b));
      float moss = smoothstep(.44, .74, n2.r * .7 + n1.g * .5 - (st.b - .5) * .35 + smoothstep(.2, .02, e) * .16); slab = mix(slab, uG[1] * (.45 + 1.1 * A.a) * mix(.6, 1.15, smoothstep(.2, .8, A.b)), moss);
      vec2 to = (fract(h) - .5) * 2.; vec3 ls = (vec3(st.r - .5, 0., st.g - .5) * 1.7 * (1. - moss) + vec3(pow(abs(to.x), 14.) * sign(to.x), 0., pow(abs(to.y), 10.) * sign(to.y)) * .7) * step(.07, tone) + lean * moss * .7;      /* each slab is worn round at its rim */
      float bed = smoothstep(.07, .02, e);
      /* where a slab is gone, earth and grass fill the bed it lay in, darker along the rim of its neighbours */
      float gone = step(tone, .07); path = smoothstep(.25, .75, sp.r + (n2.r - .5) * .5 + (fine - .5) * .25); c *= 1. - .5 * gone * path * smoothstep(.26, .02, e);
      dirt = mix(mix(slab, dirt * .7, cut * .9), dirt * smoothstep(-.06, .14, e), gone); lb = mix(mix(ls, lb, bed), lb, gone); shine = (1. - moss) * (1. - gone) * .6;
      path *= uLand.z * mix(1., smoothstep(.4, .62, n3.g * .55 + n2.a * .45 + smoothstep(.24, .02, e) * .3), gone);
    }
    c = mix(c, dirt, path); lean = mix(lean, lb, path);
  }

  /* puddles stand in the low places */
  float pool = 0.;
  if (uWet.x > 0.) pool = smoothstep(.0, .035, n1.r * .45 + n2.a * .55 - mix(.84, .53, uWet.x) - (mix(A.b, B.b, path) - .5) * .05 * (1. - soft)) * smoothstep(.955, .985, N.y) * smoothstep(uWet.y, uWet.y * .5, up) * smoothstep(.02, .1, up) * smoothstep(.5, .2, sp.a * (1. - path));

  /* what lies strewn on top: leaves under the trees, stones on a slope. Where there is little of it only the highest pieces show */
  float some = clamp(uStrew.x + uStrew.y * (1. - sp.b) + uStrew.z * path + uStrew.w * (n1.a * .6 + n2.a * .5 - .55) * 3., 0., 1.) * (1. - .6 * sp.a * (1. - path)) * (1. - .85 * pool) * smoothstep(.6, .82, N.y), lies = 0.;      /* nothing stays lying on a steep side */
  if (some > .04) {
    mat2 turn = mat2(.8, .6, -.6, .8); vec4 C = soft < 1. ? lay(p * turn + 3.1, uCoat[2], slide, turn * dx, turn * dy) : vec4(.5, .5, .3, .4); float k = C.a * 3., rank = (fract(k) - .12) / .76;
    lies = mix(smoothstep(.15, .24, C.b) * smoothstep(-.05, .05, some * 1.08 - rank), some * .5, soft);
    vec3 tint = (k < 1. ? uTint[0] : k < 2. ? uTint[1] : uTint[2]) * (.78 + .44 * fract(rank * 5.3)) * mix(.6, 1.15, smoothstep(.2, .62, C.b));
    tint = mix(tint, (uTint[0] + uTint[1] + uTint[2]) * .31, soft); vec2 l = turn * ((C.rg - .5) * 2. * uCoat[2].z);
    c = mix(c, tint, lies); lean = mix(lean, vec3(l.x, 0., l.y), lies); shine *= 1. - lies;
    c *= 1. - .35 * (1. - lies) * (1. - soft) * smoothstep(.0, .12, C.b) * smoothstep(-.05, .05, some * 1.08 - rank);
  }

  if (uLand.x > 0.) {          /* ash that drifted into the hollows of old lava */
    c = mix(c, uG[2] * vec3(1.55, 1.5, 1.55) * (.8 + .4 * n2.r), smoothstep(.54, .72, n1.a + (.5 - B.b) * .35) * .75 * path);
  }

  float st = .5 + .3 * sin(vP.y * 1.35 + n1.r * 2.4 + n2.g * .5) + .2 * sin(vP.y * 3.7 + n1.g * 2. + n2.r * .6);
  vec3 rock = mix(uG[4], uG[3], mix(n2.r * .7 + n1.g * .3, st, uTerr.y)) * (.72 + .5 * fine);
  float slope = smoothstep(uTerr.w + .1, uTerr.w - .08, N.y + (n2.g - .5) * .18);
  slope = max(slope, sp.g);
  float icy = 0.;
  if (slope > .01) {          /* bare rock: the same grain as the stones that lie around, and once more much larger, so that a cliff has shape from afar */
    vec3 w = sides(N), q = vP * uCliff.y, Q = vP * uCliff.y * .23 + n1.r * .05; Grain s = grainAt(q, w, uCliff.x, uCliff.x == 2. ? 0. : uCliff.x, px * uCliff.y, py * uCliff.y), G = grainAt(Q, w, uCliff.x, uCliff.x == 2. ? 0. : uCliff.x, px * uCliff.y * .23, py * uCliff.y * .23);
    float band = mix(1., .6 + .8 * texture(uNoise, vec2(vP.x * .006 + vP.z * .007, vP.y * .17 + n1.g * .12)).r, uCliff.w * (1. - w.y)), near = smoothstep(150., 50., dist);
    slope = mix(slope, smoothstep(.3, .7, slope + (s.high - .5) * (uCliff.x == 2. ? .3 : .7)), 1. - soft);
    rock *= (.5 + .5 * G.tone + .5 * mix(.5, s.tone, near)) * mix(.5, 1.12, smoothstep(.15, .6, G.high)) * mix(1., mix(.62, 1.1, smoothstep(.12, .6, s.high)), near) * band; lean = mix(lean, (G.lean * .6 + s.lean * near) * uCliff.z, min(1., slope * 1.5));
  }
  if (uLand.y > 0.) {          /* the face of a glacier: blue where it is deep, white where it weathers, in layers and streaks */
    icy = smoothstep(uLand.y - 7., uLand.y + 7., vP.z + (n1.r - .5) * 18.) * smoothstep(.95, .72, N.y);
    vec4 k = texture(uNoise, vec2((p.x + p.y * .4) * .09, vP.y * .018)), k2 = texture(uNoise, vec2((p.x - p.y * .3) * .33, vP.y * .05));
    float beds = .5 + .5 * sin(vP.y * .9 + k.r * 7.), deep = smoothstep(.3, .62, k.g * .55 + k2.r * .45);
    rock = mix(rock, mix(vec3(.46, .68, .82), vec3(.03, .2, .42), deep) * (.66 + .28 * beds + .4 * (k2.g - .5)), icy);
  }
  c = mix(c, rock, slope); shine *= 1. - slope;

  /* along the water: its own ground, darker the wetter it is */
  float edge = smoothstep(uWet.w, uWet.w * .35, up + (n2.r - .5) * .5 * uWet.w) * (1. - slope * .6), wet = smoothstep(.55, .02, (up - n2.r * .3 * uWet.w) / uWet.w);
  if (edge > .01) {
    vec4 D = lay(p * 1.03 + 7.7, uCoat[3], slip, dx, dy); vec2 mD = uMean[3].xy; float e = mix(.1, .35, soft); edge = smoothstep(.5 - e, .5 + e, edge + (D.b - .5) * .4 * (1. - soft) * (1. - abs(edge * 2. - 1.)));
    vec3 s = mix(uTint[3], uG[5], wet * .7) * (.84 + .32 * n2.g) * (1. + uCoat[3].w * (D.a - mD.y)) * (1. + 1.1 * clamp(D.b - mD.x, -.5, .4));
    c = mix(c, s, edge); lean = mix(lean, vec3((D.r - .5) * 2., 0., (D.g - .5) * 2.) * uCoat[3].z, edge); shine = mix(shine, .5, edge);
  }

  /* snow: all of it, or what is left of it in the hollows */
  float sn = uTerr.x * smoothstep(.62, .82, N.y + (n2.r - .5) * .22) * (1. - path * .55);
  if (uTerr.x < .95) sn = uTerr.x <= 0. ? 0. : smoothstep(.62, .82, N.y) * smoothstep(1.06 - uTerr.x * 1.1, 1.26 - uTerr.x * 1.1, n1.r * .62 + n2.g * .34 + fine * .12 + smoothstep(8., 26., vP.y) * .5 + icy + (.45 - A.b) * .2 * (1. - soft)) * (1. - path * .8) * (1. - wet);
  float cold = 0.;
  if (sn > .01) {
    vec4 E = lay(p, uCoat[4], slip, dx, dy); cold = E.b; vec3 s = uG[6] * (.9 + .16 * n2.g) * (1. + uCoat[4].w * (E.a - .5)); s = mix(s * vec3(.8, .9, 1.06), s, smoothstep(.2, .7, E.b + (n1.g - .5) * .5));
    c = mix(c, s, sn); lean = mix(lean, vec3((E.r - .5) * 2., 0., (E.g - .5) * 2.) * uCoat[4].z, sn); shine *= 1. - sn;
  }

  /* who walked here */
  float trod = 0.;
  if (uTread.x > 0. && dist < uTread.y) {
    float k = smoothstep(uTread.y, uTread.y * .68, dist) * max(sn, mix(uTread.z, uTread.w, path) * (1. - .7 * lies)) * (1. - slope), e = 1. / 2048.; vec2 q = p * uTread.x;
    float mark = k > .02 ? textureLod(uPrint, q, 0.).r - .502 : 0.;
    if (abs(mark) > .006) { trod = max(0., -mark) * 2. * k; lean -= vec3(textureLod(uPrint, q + vec2(e, 0.), 0.).r - textureLod(uPrint, q - vec2(e, 0.), 0.).r, 0., textureLod(uPrint, q + vec2(0., e), 0.).r - textureLod(uPrint, q - vec2(0., e), 0.).r) * 2.2 * k; c *= 1. - trod * mix(vec3(.4), vec3(.42, .3, .1), sn); }
  }

  pool *= (1. - slope) * (1. - sn) * (1. - lies);

  vec3 b = vec3(n3.g - .5, 0., n3.a - .5) * mix(.3, .0, smoothstep(10., 45., dist));
  b += vec3(n2.g - .5, 0., n2.a - .5) * .35;
  vec3 flatN = N; N = normalize(N + b * (1. - sn * .55) * (1. - slope * .8) + lean);
  N = normalize(mix(N, vec3(0., 1., 0.), pool));
  float sh = shadowOn(vP, normalize(vN));
  float baked = mix(1., sp.b, smoothstep(26., 70., dist) * .85 + .15);
  float under = smoothstep(.02, -1.6, up);
  c *= 1. - under * .6; c = mix(c, c * .5, pool); c *= 1. - .35 * max(wet, uWet.z * path * .5) * (1. - sn);
  vec3 col = light(c, N, V, sh * baked, mix(.72, 1., sp.b) * (.82 + .2 * n2.r), 0., sn * .1 + icy * .6, .1 + sn * .25 + icy * .5);
  /* whatever is wet shines back at the sky */
  float gloss = clamp(max(max(shine * uWet.z * smoothstep(.3, .7, n2.a * .6 + n1.b * .4), wet * .7 * (1. - sn)), pool), 0., 1.);
  if (gloss > .01) {
    vec3 r = reflect(-V, N); r.y = abs(r.y); float f = .03 + mix(.3, .92, pool) * pow(1. - clamp(dot(N, V), 0., 1.), 5.), s = mix(22., 420., pool);
    col = mix(col, skyAt(r), f * gloss) + uSunCol * pow(max(dot(r, uSunDir), 0.), s) * mix(.1, 4., pool) * gloss * sh;
  }
  if (icy > 0.) col += vec3(.02, .09, .14) * icy * slope;
  if (uLand.x > 0.) {          /* next to lava the ground glows, and light creeps along the cracks */
    float near = smoothstep(1.15, .02, up + (n2.r - .5) * .8), cr = smoothstep(.3, .08, B.b) * path * smoothstep(2.6, .9, up + (n1.g - .5) * 1.4);
    col += vec3(3.1, .6, .06) * uLand.x * (near * near * 1.1 + cr * (.6 + .4 * sin(uTime * .9 + p.x * .3 + p.y * .2)) * 1.1) + vec3(.34, .07, .012) * uLand.x * smoothstep(2.6, .2, up) * (.3 + .7 * max(N.y, 0.));
  }
  if (sn > .3) {   /* every crystal that faces the right way throws back the sun */
    vec2 q = p * 34.; vec3 id = vec3(floor(q), 0.), r = fract(sin(vec3(dot(id.xy, vec2(127.1, 311.7)), dot(id.xy, vec2(269.5, 183.3)), dot(id.xy, vec2(419.2, 371.9)))) * 43758.5453); vec2 d = fract(q) - .3 - .4 * r.xy;
    float glint = pow(max(dot(normalize(r * 2. - 1. + vec3(0., 1.2, 0.)), normalize(uSunDir + V)), 0.), 90.) * smoothstep(.22 * r.z + .06, .02, length(d)) * smoothstep(13., 2., dist);
    col += (uSunCol + uSkyAmb) * sn * (.06 + .94 * sh) * glint * 6.;
  }
  o = vec4(fog(col, vP), 1.);
}`];

  /* ---------------- what lies where ----------------
     coat: [picture, pictures a meter, how deep, how strong its tone] for the meadow, bare ground, what is strewn on top, the shore, snow
     tint: three colours of what is strewn on top, then the shore. strew: everywhere, more under trees, more on bare ground, in patches
     wet: how many puddles, how far above the water, how bare ground shines, how high the shore reaches. water: duckweed, foam */
  const K = T.KINDS, SNOW = [K.snow, .19, .9, .5];
  T.LOOK = {
    camp: { coat: [[K.turf, .85, .55, .75], [K.soil, .56, 1.1, .9], [K.leaves, .62, 1, 1], [K.gravel, .6, 1, .9], SNOW], tint: ['#c9611f', '#d7a22f', '#8c3b1e', '#7a6a55'], strew: [.14, .45, .04, .36], wet: [0, 0, 0, .9] },
    forest: { coat: [[K.turf, .85, .55, .75], [K.soil, .56, 1.1, .9], [K.leaves, .62, 1, 1], [K.gravel, .6, 1, .9], SNOW], tint: ['#cf6420', '#dba52f', '#8f3a1d', '#7a6a55'], strew: [.16, .5, .04, .42], wet: [.55, 2.2, .1, .9] },
    canyon: { coat: [[K.sand, .42, .9, .8], [K.mud, .5, 1, .9], [K.gravel, .55, 1, .9], [K.mud, .5, .9, .9], SNOW], tint: ['#a9583a', '#c98a5c', '#8a5a44', '#9a6f4c'], strew: [.1, .1, .3, .7], wet: [0, 0, 0, 1.6] },
    swamp: { coat: [[K.moss, .8, .8, .9], [K.soil, .56, 1, .9], [K.leaves, .62, .9, .9], [K.soil, .6, .9, .8], SNOW], tint: ['#6a4a26', '#86702f', '#4a3a22', '#3b3527'], strew: [.3, .35, .1, .5], wet: [.9, 1.9, .5, .32], water: [.62, 0] },
    peak: { coat: [[K.turf, .85, .55, .75], [K.soil, .56, 1, .9], [K.gravel, .5, 1, .9], [K.snow, .3, .8, .5], SNOW], tint: ['#6f7782', '#838c98', '#5a616c', '#9fb0c4'], strew: [0, 0, 0, 0], wet: [0, 0, 0, .6] },
    savanna: { coat: [[K.turf, .85, .55, .75], [K.soil, .5, 1.1, .9], [K.gravel, .6, .9, .9], [K.mud, .48, 1, .9], SNOW], tint: ['#a8714a', '#c09366', '#84573c', '#8c6444'], strew: [.05, 0, .25, .6], wet: [.3, 1.4, 0, 2.1] },
    jungle: { coat: [[K.moss, .7, .8, .9], [K.soil, .56, 1, .9], [K.leaves, .6, .9, .9], [K.soil, .6, 1, .9], SNOW], tint: ['#7d7a2c', '#a98a35', '#6b4a24', '#4c4a34'], strew: [.25, .35, .05, .5], wet: [.6, 6, .5, .8] },
    steppe: { coat: [[K.turf, .85, .55, .75], [K.soil, .5, 1.1, .9], [K.gravel, .55, 1, .9], [K.gravel, .6, 1, .9], SNOW], tint: ['#7f8388', '#9b9488', '#a06a3c', '#8f8a80'], strew: [.1, 0, .3, .6], wet: [.5, 7, .25, 1.1] },
    caldera: { coat: [[K.moss, .8, .8, .9], [K.crust, .36, 1.2, 1], [K.gravel, .6, 1, .9], [K.crust, .4, 1.1, .9], SNOW], tint: ['#2a2729', '#4a4145', '#43302d', '#2b2525'], strew: [.02, 0, .12, .6], wet: [0, 0, .3, .5] }
  };
  for (const k in T.LOOK) { const l = T.LOOK[k]; l.coats = new Float32Array(l.coat.flat()); l.means = new Float32Array(l.coat.flatMap(c => [...T.MEAN[c[0]], 0, 0])); l.tints = new Float32Array(l.tint.flatMap(h => M.lin(h))); }
  T.look = id => T.LOOK[id] || T.LOOK.forest;

  /* ---------------- grass ----------------
     Three fields lie over each other: fine undergrowth around the hunter, tufts as far as one can make out blades, and wide ones beyond.
     Each is a grid of square cells that stay where they are in the world, so nothing wanders along with the camera. The further away,
     the fewer tufts a cell shows: each has its own rank and sinks into the ground when its turn comes */
  S.grass = [HEAD + ENV + HGT + GROUND + `
layout(location=0) in vec3 aPos;     /* which side of the blade, how far up, which blade */
layout(location=1) in vec4 aNor;     /* chance: where it stands, how far from the middle, how tall, how bent */
layout(location=2) in vec4 aCol;     /* chance: tint, beat, kind, width */
uniform mat4 uVP;
layout(location=4) in vec4 iC;       /* the cell this one stands in: corner, its own number. One entry for every uLot.x of them */
uniform vec3 uLot;                   /* how many of each cell are drawn, how many there would be at most, the size of a cell */
/* places that fill a square evenly, however many of them are used: x z, rank, chance */
vec4 lot(){ float j = float(gl_InstanceID % int(uLot.x)); return vec4(fract(.5 + vec2(.7548776662, .569840291) * j + iC.z * vec2(.618034, .754877)), j / uLot.y, fract(sin(j * 12.9898 + iC.z * 7.233) * 43758.5453)); }
uniform vec4 uBand;                  /* how far this field reaches, over what share of that it thins out, how tall, how wide */
uniform vec4 uBlade;                 /* height, width, how far a tuft spreads, how much the blades bend */
uniform vec4 uKind;                  /* share of blades with an ear, of dry ones, how clumpy, how easily the wind moves it */
uniform vec3 uTip, uDry, uEar;
uniform vec4 uSway;
uniform vec4 uEye;                   /* to the right of the camera, how large a pixel is a meter away, how slowly a tuft comes up as one walks towards it */
uniform vec4 uPush[6];               /* whoever walks through: where, how wide, how much */
centroid out vec3 vP; centroid out vec3 vN; centroid out vec3 vC; centroid out vec2 vH;      /* centroid: a blade thinner than a pixel is measured where it is, not beside itself */
void main(){
  vec4 iA = lot(); float c1 = iA.w, t = aPos.y;
  vec2 w = iC.xy + iA.xy * uLot.z, rel = w - uCam.xz;
  float d = length(rel), here = clamp((uBand.x - d) / (uBand.x * uBand.y), 0., 1.);
  vec4 sp = textureLod(uSplat, w * uHp.z + .5, 0.), n = textureLod(uNoise, w * .043, 0.), m = textureLod(uNoise, w * .23 + .5, 0.);
  float tall = smoothstep(.34, .64, n.r * .6 + m.g * .4), cover = clamp(sp.a * (1. + uKind.z * (m.r + n.b - 1.) * 1.6), 0., 1.);
  float grow = clamp((here * cover - iA.z * (1. - uEye.w)) / uEye.w, 0., 1.); grow *= grow * (3. - 2. * grow);
  if (grow < .02) { gl_Position = vec4(2., 2., 2., 1.); vP = vec3(0.); vN = vP; vC = vP; vH = vec2(0.); return; }
  float a = (aPos.z + aNor.x * .07 + c1 * 7.) * 6.2832, c2 = fract(c1 * 57.3 + aCol.z), r1 = aNor.y * .5 + .5, r2 = aNor.z * .5 + .5, r3 = aNor.w * .5 + .5;
  float ear = step(1. - uKind.x * (.3 + 1.2 * tall), c2), dry = step(1. - uKind.y, fract(c2 * 9.7 + aCol.x));
  vec2 dir = vec2(cos(a), sin(a)), at = w + dir * uBlade.z * (.12 + .88 * sqrt(r1)) * mix(.75, 1.2, tall);
  float h = uBlade.x * uBand.z * mix(.6, 1.25, tall) * (.7 + .6 * fract(c1 * 7.7)) * (.62 + .38 * cover) * (.55 + .6 * r2) * (1. + .38 * ear) * grow;
  /* a blade leans out of its tuft, with the wind, and out of the way of feet */
  float gust = smoothstep(.35, .75, textureLod(uNoise, w * .012 - uSway.xy * uTime * .035, 0.).r), beat = uTime * (2.2 + 1.8 * aCol.y) + aCol.y * 37. + dot(w, vec2(.8, .6));
  vec2 lean = dir * uBlade.w * (.25 + r3) * (1. - .4 * ear) + uSway.xy * uSway.z * (.16 + .8 * gust) * uKind.w + vec2(sin(beat), cos(beat * .83)) * (.045 + .05 * gust) * uSway.z;
  for (int i = 0; i < 6; i++) if (uPush[i].z > 0.) { vec2 e = at - uPush[i].xy; float l = length(e), k = smoothstep(uPush[i].z, uPush[i].z * .35, l) * uPush[i].w; lean += e / max(l, .05) * min(k, 1.) * 1.5; h *= max(.16, 1. - .5 * k); }
  { float k = smoothstep(1.15, .3, d); lean += rel / max(d, .05) * k * 1.4; h *= 1. - .55 * k; }
  float L = length(lean), q = 1. / sqrt(1. + L * L), b = t * (.3 + .7 * t); vec2 f = lean / max(L, .001);
  vec3 p = vec3(at.x, hAt(at) - .025, at.y) + vec3(lean.x * q * b, t * mix(1., q, t), lean.y * q * b) * h;
  vec3 T = normalize(vec3(lean.x * q * (.3 + 1.4 * t), mix(1., q, t) + t * (q - 1.), lean.y * q * (.3 + 1.4 * t)));
  /* its flat side faces the way it leans; seen edge-on it turns a little towards the eye, or it would vanish */
  vec2 s = vec2(-f.y, f.x); s = L < .02 ? uEye.xy : s; s = normalize(s + uEye.xy * (dot(s, uEye.xy) < 0. ? -.7 : .7));
  float leaf = (.7 + .9 * t) * (1. - t * t * t) * mix(1., .0, step(.999, t)), head = t < .7 ? .4 : 1.05 * smoothstep(1.02, .84, t);
  float wide = max(uBlade.y * uBand.w * (.65 + .7 * aCol.w), d * uEye.z * .62) * mix(leaf, head, ear);
  p.xz += s * aPos.x * wide;
  vP = p; vN = normalize(cross(vec3(s.x, 0., s.y), T)) + vec3(s.x, 0., s.y) * aPos.x * .55;
  vec3 g = grassCol(w), tip = mix(g * 1.3, uTip, .18 + .5 * aCol.x);
  tip = mix(tip, uDry, dry * .75); vC = mix(mix(g, uDry, dry * .5) * .62, tip, smoothstep(.0, .95, t)) * (.86 + .28 * fract(c1 * 23.1)) * (.94 + .2 * gust * t);
  vC = mix(vC, uEar * (.8 + .4 * aCol.x), ear * smoothstep(.62, .78, t));
  vH = vec2(t, smoothstep(.0, .5, grow));
  gl_Position = uVP * vec4(vP, 1.);
}`,
  HEAD + ENV + `
centroid in vec3 vP; centroid in vec3 vN; centroid in vec3 vC; centroid in vec2 vH; out vec4 o;
/* one look at the shadow is enough for something this thin */
float shade(vec3 P){
  if (uShP.w < .5) return 1.;
  vec3 a = (uShM0 * vec4(P + vec3(0., uShP.x * 1.5, 0.), 1.)).xyz; vec2 q = abs(a.xy - .5);
  if (max(q.x, q.y) < .47) return texture(uSh0, a);
  if (uShP.y <= 0.) return 1.;
  a = (uShM1 * vec4(P + vec3(0., uShP.y * 1.5, 0.), 1.)).xyz; q = abs(a.xy - .5); return max(q.x, q.y) < .49 ? texture(uSh1, a) : 1.;
}
void main(){
  vec3 V = normalize(uCam - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
  N = normalize(mix(N, vec3(0., 1., 0.), .5));
  float t = clamp(vH.x, 0., 1.), sh = shade(vP) * mix(.35, 1., t);
  vec3 c = light(max(vC, 0.), N, V, sh, .42 + .58 * t, .85 * t, .03 * t, .06);
  o = vec4(fog(c, vP), 1.);
}`];

  /* ---------------- small things that lie or grow in between ---------------- */
  S.strew = [HEAD + ENV + HGT + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNor;
layout(location=2) in vec4 aCol;     /* its own colour, and how much of a shade from the list it takes on */
uniform mat4 uVP;
layout(location=4) in vec4 iC;       /* the cell this one stands in: corner, its own number. One entry for every uLot.x of them */
uniform vec3 uLot;                   /* how many of each cell are drawn, how many there would be at most, the size of a cell */
/* places that fill a square evenly, however many of them are used: x z, rank, chance */
vec4 lot(){ float j = float(gl_InstanceID % int(uLot.x)); return vec4(fract(.5 + vec2(.7548776662, .569840291) * j + iC.z * vec2(.618034, .754877)), j / uLot.y, fract(sin(j * 12.9898 + iC.z * 7.233) * 43758.5453)); }
uniform vec4 uBand;                  /* as with grass */
uniform vec4 uPlace;                 /* where it likes to be: in the grass, on bare ground, in the shade of trees, anywhere */
uniform vec4 uPatch;                 /* patches: how many a meter, from, to, how high above the water it starts */
uniform vec4 uSize;                  /* smallest, largest, how closely it follows the ground, how much it sways */
uniform vec3 uShade[3];
uniform vec4 uSway;
uniform vec4 uPush[6];
centroid out vec3 vP; centroid out vec3 vN; centroid out vec4 vC;
void main(){
  vec4 iA = lot(), c = fract(iA.w * vec4(13.7, 71.3, 37.9, 97.1) + vec4(.1, .3, .7, .9));
  vec2 w = iC.xy + iA.xy * uLot.z; float d = length(w - uCam.xz), here = clamp((uBand.x - d) / (uBand.x * uBand.y), 0., 1.);
  vec4 sp = textureLod(uSplat, w * uHp.z + .5, 0.); float y = hAt(w);
  float like = clamp(dot(vec4(sp.a, sp.r, 1. - sp.b, 1.), uPlace), 0., 1.) * smoothstep(uPatch.y, uPatch.z, textureLod(uNoise, w * uPatch.x + .17, 0.).g) * (1. - sp.g) * step(uHp.w + uPatch.w, y);
  float grow = clamp((here * like - iA.z * .8) / .2, 0., 1.);
  if (grow < .02) { gl_Position = vec4(2., 2., 2., 1.); vP = vec3(0.); vN = vP; vC = vec4(0.); return; }
  float a = c.x * 6.2832, ca = cos(a), sa = sin(a), s = mix(uSize.x, uSize.y, c.y * c.y) * grow; vec3 p = aPos * s, n = aNor.xyz;
  p.xz = vec2(p.x * ca + p.z * sa, p.z * ca - p.x * sa); n.xz = vec2(n.x * ca + n.z * sa, n.z * ca - n.x * sa);
  vec2 g = vec2(hAt(w + vec2(.35, 0.)) - hAt(w - vec2(.35, 0.)), hAt(w + vec2(0., .35)) - hAt(w - vec2(0., .35))) / .7;
  p.y += dot(p.xz, g) * uSize.z; n = normalize(n - vec3(g.x, 0., g.y) * uSize.z);
  float gust = smoothstep(.35, .75, textureLod(uNoise, w * .012 - uSway.xy * uTime * .035, 0.).r); p.xz += (uSway.xy * (.2 + gust) + vec2(sin(uTime * 2.9 + w.x * 3.), cos(uTime * 2.3 + w.y * 3.)) * .3) * uSway.z * p.y * uSize.w;
  for (int i = 0; i < 6; i++) if (uPush[i].z > 0.) { vec2 e = w - uPush[i].xy; float l = length(e), k = smoothstep(uPush[i].z, uPush[i].z * .3, l) * uPush[i].w * min(1., uSize.w * 3.); p.xz += e / max(l, .05) * k * p.y; p.y *= 1. - .6 * k; }
  vec3 shade = mix(mix(uShade[0], uShade[1], smoothstep(.25, .5, c.z)), uShade[2], smoothstep(.62, .85, c.z)) * (.82 + .36 * c.w);
  vP = vec3(w.x, y, w.y) + p; vN = n; vC = vec4(aCol.rgb * aCol.rgb * mix(vec3(1.), shade, aCol.a), clamp(aPos.y * 9., 0., 1.));
  gl_Position = uVP * vec4(vP, 1.);
}`,
  HEAD + ENV + `
uniform vec4 uStuff;                 /* light through it, shine, glow, two sides */
centroid in vec3 vP; centroid in vec3 vN; centroid in vec4 vC; out vec4 o;
float shade(vec3 P){
  if (uShP.w < .5) return 1.;
  vec3 a = (uShM0 * vec4(P + vec3(0., uShP.x * 1.5, 0.), 1.)).xyz; vec2 q = abs(a.xy - .5);
  if (max(q.x, q.y) < .47) return texture(uSh0, a);
  if (uShP.y <= 0.) return 1.;
  a = (uShM1 * vec4(P + vec3(0., uShP.y * 1.5, 0.), 1.)).xyz; q = abs(a.xy - .5); return max(q.x, q.y) < .49 ? texture(uSh1, a) : 1.;
}
void main(){
  vec3 V = normalize(uCam - vP), N = normalize(vN); if (uStuff.w > .5) { if (dot(N, V) < 0.) N = -N; N = normalize(mix(N, vec3(0., 1., 0.), .35)); }
  vec4 a = clamp(vC, 0., 4.); vec3 c = light(a.rgb, N, V, shade(vP), mix(.5, 1., min(a.a, 1.)), uStuff.x, uStuff.y, .08) + a.rgb * uStuff.z;
  o = vec4(fog(c, vP), 1.);
}`];

  /* a tuft: n blades, each a strip that ends in a point. at: how far up its joints sit */
  function tuft(n, at, seed) {
    const r = M.rng(seed), pos = [], nor = [], col = [], idx = [];
    for (let b = 0; b < n; b++) {
      const a = [0, 1, 2, 3].map(() => Math.round(r() * 254 - 127)), c = [0, 1, 2, 3].map(() => Math.round(r() * 255)), v0 = pos.length / 3;
      for (const t of at) for (const s of t === 1 ? [0] : [-1, 1]) { pos.push(s, t, (b + .5) / n); nor.push(...a); col.push(...c); }
      for (let k = 0; k < at.length - 1; k++) { const i = v0 + k * 2; if (at[k + 1] === 1) idx.push(i, i + 1, i + 2); else idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
    }
    return { pos: new Float32Array(pos), nor: new Int8Array(nor), col: new Uint8Array(col), idx: new Uint16Array(idx) };
  }
  /* blade: height, width, how far a tuft spreads, how much it bends. kind: share with an ear, dry ones, clumps, how the wind takes it. more: how dense */
  T.GRASS = {
    camp: { blade: [.4, .0085, .17, .5], kind: [.1, .2, .7, .8], tip: '#e9c968', dry: '#c99a4a', ear: '#d9b56c', more: 1 },
    forest: { blade: [.42, .0085, .17, .5], kind: [.1, .18, .7, .8], tip: '#dfd873', dry: '#cfa650', ear: '#dcc078', more: 1 },
    canyon: { blade: [.34, .007, .08, .75], kind: [.22, .5, 1, .8], tip: '#ead19a', dry: '#c49a62', ear: '#e6cf9c', more: 1.1 },
    swamp: { blade: [.5, .0095, .16, .6], kind: [.08, .25, .7, .6], tip: '#b6bd68', dry: '#9a8a4c', ear: '#a08656', more: 1.5 },
    peak: { blade: [.3, .007, .07, .7], kind: [.12, .6, 1, .7], tip: '#d8cfae', dry: '#b7a27a', ear: '#cfc4a4', more: .6 },
    savanna: { blade: [.4, .0075, .15, .55], kind: [.34, .45, .6, 1], tip: '#f3d894', dry: '#d9ab5c', ear: '#f2dca6', more: 1 },
    jungle: { blade: [.46, .0115, .17, .85], kind: [.03, .06, .7, .6], tip: '#86ad4e', dry: '#7f8f40', ear: '#b9bd7a', more: 1.05 },
    steppe: { blade: [.36, .0075, .11, .65], kind: [.14, .45, .7, 1], tip: '#eadcae', dry: '#cdb07a', ear: '#f2e8cc', more: 1.9 },
    caldera: { blade: [.38, .0085, .14, .6], kind: [.06, .2, .9, .8], tip: '#a9b85a', dry: '#b0642e', ear: '#d98a3c', more: .8 }
  };
  for (const k in T.GRASS) { const g = T.GRASS[k]; for (const c of ['tip', 'dry', 'ear']) g[c] = new Float32Array(M.lin(g[c])); }
  /* the three fields: cell in meters, reach, over what share of it they thin out, how slowly a tuft comes up, height, width, tufts a square meter on the highest setting, blades in a tuft,
     and how the joints of a blade sit from which distance on */
  const FIELDS = [
    { cell: 2, far: 11, thin: .7, slow: .42, tall: .62, wide: .85, many: 17, n: 9, at: [[0, [0, .36, .72, 1]], [5, [0, .55, 1]]] },
    { cell: 4, far: 30, thin: .72, slow: .36, tall: 1, wide: 1, many: 7, n: 8, at: [[0, [0, .3, .6, .82, 1]], [5, [0, .4, .78, 1]], [13, [0, .6, 1]]] },
    { cell: 8, far: 84, thin: .74, slow: .3, tall: .92, wide: 1.15, many: 2, n: 7, at: [[0, [0, .4, .78, 1]], [14, [0, .6, 1]], [38, [0, 1]]] }];
  /* how much of it each setting grows: undergrowth, tufts, the far ones, how far they reach, small things */
  T.ON = { low: [.22, .34, .3, .72, .4], medium: [.6, .62, .55, .9, .75], high: [1, 1, 1, 1, 1] };

  /* shapes of small things. Colours are square roots, the last number says how much of a land's own shade they take */
  const shape = fn => {
    const pos = [], nor = [], col = [], idx = [], v = (p, n, c) => { const l = Math.hypot(...n) || 1; pos.push(...p); nor.push(...n.map(q => q / l * 127), 0); col.push(...c.map(q => Math.round(M.clamp(q, 0, 1) * 255))); return pos.length / 3 - 1; }, t = (...a) => idx.push(...a);
    fn({ v, t, /* a leaf along d from p: w its half width at each station, up how high each lies, rim how much the sides rise */
      leaf(p, d, w, up, rim, c, c2) { const s = [-d[1], d[0]], L = Math.hypot(...d), n = w.length; let last = null; for (let i = 0; i < n; i++) { const k = i / (n - 1), x = p[0] + d[0] * k, z = p[2] + d[1] * k, y = p[1] + up[i], tone = c.map((q, j) => j < 3 ? q + ((c2 || c)[j] - q) * k : q), mid = tone.map((q, j) => j < 3 ? q * .9 : q), now = w[i] ? [-1, 0, 1].map(e => v([x + s[0] / L * w[i] * e, y + Math.abs(e) * rim * w[i], z + s[1] / L * w[i] * e], [-s[0] / L * e * rim, 1, -s[1] / L * e * rim], e ? tone : mid)) : [v([x, y, z], [0, 1, 0], mid)];
        if (last) { if (last.length === 1) t(last[0], now[0], now[1], last[0], now[1], now[2]); else if (now.length === 1) t(last[0], now[0], last[1], last[1], now[0], last[2]); else t(last[0], now[0], last[1], last[1], now[0], now[1], last[1], now[1], last[2], last[2], now[1], now[2]); } last = now; } },
      stalk(a, b, r, c, c2) { const i = v([a[0] - r, a[1], a[2]], [0, .4, 1], c), j = v([a[0] + r, a[1], a[2]], [0, .4, 1], c), k = v([b[0] + r * .6, b[1], b[2]], [0, .6, 1], c2 || c), m = v([b[0] - r * .6, b[1], b[2]], [0, .6, 1], c2 || c); t(i, j, k, i, k, m); },
      /* a lump of stone, flat below */
      lump(p, r, rnd, c, hard) { const n = 7, k = Array.from({ length: n * 2 + 1 }, () => .78 + .44 * rnd()), at = (i, j) => { const a = (j + i * .5) / n * 6.2832, f = [1, .68][i], q = k[i * n + j % n]; return [p[0] + Math.cos(a) * f * r[0] * q, p[1] + [-.12, .62][i] * r[1] * (.8 + .4 * k[j % n]), p[2] + Math.sin(a) * f * r[2] * q]; }, top = [p[0], p[1] + r[1] * k[n * 2], p[2]], F = []; for (let j = 0; j < n; j++) { F.push([at(0, j), at(1, j), at(0, j + 1)], [at(0, j + 1), at(1, j), at(1, j + 1)], [at(1, j), top, at(1, j + 1)]); }
        const fn = ([a, b, e]) => { const u = b.map((q, i) => q - a[i]), w = e.map((q, i) => q - a[i]); return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; }; if (hard) for (const f of F) { const m = fn(f), g = .8 + .4 * rnd(); t(...f.map(q => v(q, m, c.map((e, i) => i < 3 ? e * g : e)))); } else { const key = new Map(), sum = []; for (const f of F) { const m = fn(f); for (const q of f) { const o = q.map(e => e.toFixed(5)).join(); if (!key.has(o)) { key.set(o, sum.length); sum.push([q, [0, 0, 0]]); } const e = sum[key.get(o)][1]; for (let i = 0; i < 3; i++) e[i] += m[i]; } } const ids = sum.map(([q, m]) => v(q, m, c)); for (const f of F) t(...f.map(q => ids[key.get(q.map(e => e.toFixed(5)).join())])); } } });
    return { pos: new Float32Array(pos), nor: new Int8Array(nor), col: new Uint8Array(col), idx: new Uint16Array(idx) };
  };
  const SHAPES = {
    clover: () => shape(b => { const r = M.rng(31); for (let k = 0; k < 6; k++) { const a = k * 1.05 + r(), q = .2 + .75 * Math.sqrt(r()), x = Math.cos(a) * q, z = Math.sin(a) * q, h = .45 + .5 * r(), R = .3 + .12 * r(), g = .85 + .3 * r(); b.stalk([x * .6, 0, z * .6], [x, h, z], .018, [.5 * g, .62 * g, .36 * g, 1]);
      for (let j = 0; j < 3; j++) { const e = a + j * 2.094, c = Math.cos(e), s = Math.sin(e), P = (o, w, y, l) => b.v([x + (c * o - s * w) * R, h + y * R, z + (s * o + c * w) * R], [-c * .25, 1, -s * .25], [.86 * g * l, .96 * g * l, .8 * g * l, 1]), m = P(0, 0, -.06, .8), p = [P(.55, .44, .02, 1), P(1.02, .3, -.05, 1.04), P(.86, 0, -.02, 1.12), P(1.02, -.3, -.05, 1.04), P(.55, -.44, .02, 1)]; for (let i = 0; i < 4; i++) b.t(m, p[i], p[i + 1]); } } }),
    bloom: () => shape(b => { const r = M.rng(33); for (let k = 0; k < 4; k++) { const a = k * 1.7 + r(), q = .25 + .6 * r(), x = Math.cos(a) * q, z = Math.sin(a) * q, h = .9 + .8 * r(), R = .2 + .08 * r(), n = 6; b.stalk([x * .5, 0, z * .5], [x, h, z], .016, [.4, .52, .28, 0], [.5, .62, .32, 0]); const o = b.v([x, h + .02, z], [0, 1, 0], [1, 1, 1, 1]); for (let j = 0; j < n; j++) { const e = j / n * 6.2832 + a, P = (d, w, y, l) => b.v([x + Math.cos(e + w) * d * R, h + y * R, z + Math.sin(e + w) * d * R], [Math.cos(e) * -.3, 1, Math.sin(e) * -.3], [l, l, l, 1]); b.t(o, P(.72, -.4, .22, .94), P(1, 0, .2, 1)); b.t(o, P(1, 0, .2, 1), P(.72, .4, .22, .94)); } const m = [0, 1, 2, 3, 4].map(j => b.v([x + Math.cos(j * 1.2566) * R * .24, h + .04, z + Math.sin(j * 1.2566) * R * .24], [Math.cos(j * 1.2566), 1, Math.sin(j * 1.2566)], [.95, .78, .25, 0])), u = b.v([x, h + .1 * R + .045, z], [0, 1, 0], [1, .88, .4, 0]); for (let j = 0; j < 5; j++) b.t(u, m[j], m[(j + 1) % 5]); }
      for (let k = 0; k < 5; k++) { const a = k * 1.2566 + .4; b.leaf([0, .01, 0], [Math.cos(a) * .55, Math.sin(a) * .55], [.03, .09, .07, 0], [0, .16, .2, .12], .3, [.42, .56, .3, 0], [.52, .66, .34, 0]); } }),
    rosette: () => shape(b => { const r = M.rng(35); for (let k = 0; k < 8; k++) { const a = k * .785 + r() * .4, l = .75 + .4 * r(), g = .86 + .28 * r(); b.leaf([0, .02, 0], [Math.cos(a) * l, Math.sin(a) * l], [.05, .2, .25, .17, 0], [0, .26 + .16 * r(), .38, .3, .12], .42, [.62 * g, .78 * g, .5 * g, 1], [.9 * g, .98 * g, .72 * g, 1]); } }),
    leaf: () => shape(b => { const r = M.rng(37); for (const [x, z, a, l] of [[0, 0, .3, 1], [.9, .7, 2.6, .8]]) { const d = [Math.cos(a) * l, Math.sin(a) * l]; b.leaf([x - d[0] / 2, .05 + .05 * r(), z - d[1] / 2], d, [.02, .24 * l, .33 * l, .26 * l, .12 * l, 0], [.03, .0, .02, .07, .16, .3], .5, [.88, .88, .88, 1], [1, 1, 1, 1]); b.stalk([x - d[0] * .82, .1, z - d[1] * .82], [x - d[0] * .48, .07, z - d[1] * .48], .014, [.5, .36, .24, 0]); } }),
    pebbles: () => shape(b => { const r = M.rng(39); b.lump([0, 0, 0], [.55, .36, .45], r, [1, 1, 1, 1]); b.lump([.85, -.02, .3], [.3, .2, .26], r, [.9, .9, .92, 1]); b.lump([-.35, -.02, .75], [.22, .16, .2], r, [1, .97, .93, 1]); }),
    shards: () => shape(b => { const r = M.rng(41); b.lump([0, 0, 0], [.5, .5, .4], r, [1, 1, 1, 1], true); b.lump([.7, -.02, .35], [.25, .34, .22], r, [.92, .92, .92, 1], true); }),
    twig: () => shape(b => { const rod = (P, r0, r1, c) => { let last = null; P.forEach((p, i) => { const q = r0 + (r1 - r0) * i / (P.length - 1), now = [0, 1, 2].map(j => { const a = j * 2.094 + .5; return b.v([p[0], p[1] + Math.sin(a) * q, p[2] + Math.cos(a) * q], [0, Math.sin(a), Math.cos(a)], c); }); if (last) for (let j = 0; j < 3; j++) { const e = (j + 1) % 3; b.t(last[j], now[j], now[e], last[j], now[e], last[e]); } last = now; }); }; rod([[-1, .03, .1], [-.4, .07, -.03], [.3, .05, .06], [1, .09, -.1]], .035, .014, [.52, .4, .3, 1]); rod([[-.1, .06, .01], [.35, .14, .3], [.62, .12, .5]], .02, .008, [.56, .44, .33, 1]); }),
    mushroom: () => shape(b => { const r = M.rng(43); for (const [x, z, s] of [[0, 0, 1], [.5, .28, .62], [-.3, .42, .45]]) { const n = 8, h = .8 * s, R = .36 * s, ring = (y, q, c, ny) => Array.from({ length: n }, (_, j) => { const a = j / n * 6.2832; return b.v([x + Math.cos(a) * q, y, z + Math.sin(a) * q], [Math.cos(a), ny, Math.sin(a)], c); }), join = (A, B) => { for (let j = 0; j < n; j++) { const e = (j + 1) % n; b.t(A[j], B[j], B[e], A[j], B[e], A[e]); } }; const pale = [.93, .87, .76, 0]; join(ring(0, .1 * s, pale, 0), ring(h * .78, .075 * s, pale, 0)); join(ring(h * .78, .07 * s, [.8, .7, .58, 0], -1), ring(h * .74, R, [.84, .76, .64, 0], -.6)); const A = ring(h * .74, R, [.9, .9, .9, 1], .2), B = ring(h * .98, R * .72, [1, 1, 1, 1], .8); join(A, B); const t = b.v([x, h * 1.1, z], [0, 1, 0], [1, 1, 1, 1]); for (let j = 0; j < n; j++) b.t(t, B[(j + 1) % n], B[j]); void r; } })
  };
  /* what lies about in each land: shape, how many a square meter, size from and to in meters, where it likes to be [grass, bare, shade, anywhere], patches [how many a meter, from, to], its shades; what: light through it, shine, glow */
  const PLANT = [.45, 0, 0, 1], STONY = [0, .06, 0, 0], g3 = (...a) => a;
  T.STREW = {
    camp: [['clover', 1.1, .07, .13, [.8, -.5, .1, 0], [.06, .43, .56], g3('#6f8f3c', '#87a044', '#5d7d36'), PLANT, 1], ['bloom', .5, .1, .17, [.8, -.6, 0, 0], [.045, .5, .6], g3('#ffffff', '#f6d23c', '#c79bf0'), PLANT, 1], ['leaf', 2.2, .05, .1, [.25, .35, 1, .1], [.05, .3, .6], g3('#d5671f', '#e2ae34', '#93391c'), [.5, .04, 0, 1], .1], ['pebbles', .5, .03, .09, [0, .7, 0, .03], [.11, .4, .6], g3('#8c8578', '#a59c8b', '#6f6a62'), STONY, 0], ['twig', .25, .14, .34, [.1, .2, .9, .05], [.08, .35, .6], g3('#8a6a4c', '#6e543d', '#9a7c5c'), STONY, 0]],
    forest: [['clover', 1.1, .07, .13, [.8, -.5, .1, 0], [.06, .43, .56], g3('#6f8f3c', '#87a044', '#5d7d36'), PLANT, 1], ['bloom', .5, .1, .17, [.8, -.6, 0, 0], [.045, .5, .6], g3('#ffffff', '#f6d23c', '#c79bf0'), PLANT, 1], ['leaf', 2.4, .05, .1, [.25, .35, 1, .1], [.05, .3, .6], g3('#d5671f', '#e2ae34', '#93391c'), [.5, .04, 0, 1], .1], ['mushroom', .16, .07, .15, [.1, -.3, 1, -.15], [.09, .5, .62], g3('#b9482c', '#c98a4c', '#9c6a44'), [.1, .1, 0, 0], 0], ['pebbles', .55, .03, .1, [0, .7, 0, .03], [.11, .4, .6], g3('#8c8578', '#a59c8b', '#6f6a62'), STONY, 0], ['twig', .28, .14, .36, [.1, .2, .9, .05], [.08, .35, .6], g3('#8a6a4c', '#6e543d', '#9a7c5c'), STONY, 0]],
    canyon: [['pebbles', 1.3, .03, .14, [.1, .3, 0, .22], [.07, .42, .66], g3('#b8623f', '#cf9468', '#8d4c38'), STONY, 0], ['bloom', .7, .08, .14, [.2, 0, 0, .5], [.03, .6, .7], g3('#d06ad0', '#f08ab0', '#ffd75a'), PLANT, 1], ['twig', .16, .12, .3, [.1, .1, .2, .12], [.1, .45, .65], g3('#a98a6c', '#8a6f56', '#c0a486'), STONY, 0]],
    swamp: [['rosette', .5, .12, .24, [.7, .2, .2, 0], [.05, .45, .62], g3('#587a3a', '#6d8640', '#486636'), PLANT, 1], ['leaf', 1.6, .05, .1, [.1, .4, .8, .15], [.05, .3, .6], g3('#7b5429', '#a07f38', '#553f22'), [.4, .05, 0, 1], .1], ['mushroom', .2, .07, .16, [.1, .1, 1, -.1], [.08, .48, .62], g3('#8a6fb0', '#c9b48a', '#a5533c'), [.2, .1, .12, 0], 0], ['twig', .3, .16, .42, [.1, .25, .8, .08], [.08, .35, .6], g3('#5f4a38', '#4a3a2e', '#75604a'), STONY, 0], ['clover', .8, .07, .14, [.7, 0, .1, 0], [.07, .5, .62], g3('#5a7f36', '#6f8f3e', '#4a6e34'), PLANT, 1]],
    peak: [['pebbles', .35, .04, .14, [0, 0, 0, .3], [.09, .5, .68], g3('#7c8796', '#98a3b2', '#626c7a'), STONY, 0], ['twig', .14, .14, .32, [0, 0, .8, .04], [.1, .45, .65], g3('#6c5c50', '#584a42', '#82705f'), STONY, 0]],
    savanna: [['pebbles', .5, .03, .1, [0, .8, 0, .04], [.1, .42, .62], g3('#a2694a', '#c2946a', '#7f5038'), STONY, 0], ['bloom', .35, .12, .2, [.6, -.3, 0, 0], [.04, .58, .68], g3('#ffb03a', '#ffe27a', '#f2743a'), PLANT, 1], ['twig', .2, .14, .36, [.1, .3, .6, .05], [.09, .4, .62], g3('#9a7a5a', '#7e6148', '#b3936e'), STONY, 0], ['leaf', .5, .05, .09, [.1, .2, .9, 0], [.07, .4, .6], g3('#a9803c', '#c9a050', '#8a5f30'), [.4, .04, 0, 1], .1]],
    jungle: [['rosette', .9, .14, .3, [.8, -.4, .2, 0], [.05, .42, .6], g3('#47753a', '#5d8a42', '#3a6636'), PLANT, 1], ['clover', 1.5, .08, .15, [.9, .1, .1, 0], [.07, .4, .54], g3('#47723a', '#5a8540', '#3b6636'), PLANT, 1], ['bloom', .5, .11, .19, [.8, -.3, 0, 0], [.05, .56, .66], g3('#ff7ac0', '#ffffff', '#ffb25a'), PLANT, 1], ['leaf', 1.2, .06, .12, [.2, .5, .7, .1], [.05, .35, .6], g3('#8a8430', '#b6963c', '#6f4d28'), [.5, .05, 0, 1], .1], ['mushroom', .12, .08, .16, [.1, -.2, 1, -.1], [.09, .5, .62], g3('#e0a24c', '#d86a4a', '#c9b892'), [.15, .1, .06, 0], 0]],
    steppe: [['pebbles', 1, .03, .13, [.05, .5, 0, .14], [.08, .42, .62], g3('#8a8f96', '#b0a99c', '#a8713f'), STONY, 0], ['bloom', .7, .07, .12, [.5, -.2, 0, .12], [.045, .54, .66], g3('#c9a2f0', '#ffffff', '#f0c8e6'), PLANT, 1], ['clover', .9, .06, .1, [.6, 0, 0, .1], [.06, .43, .56], g3('#8f9a4a', '#a0603c', '#7d8c46'), PLANT, .6]],
    caldera: [['shards', .9, .04, .16, [0, .35, 0, .1], [.08, .42, .62], g3('#2b272b', '#463c42', '#1d1a1e'), [0, .3, 0, 0], 0], ['shards', .2, .03, .08, [0, .4, 0, .05], [.05, .56, .68], g3('#ff7a24', '#ff5a14', '#ffa23c'), [0, .1, 1.6, 0], 0], ['clover', .9, .07, .13, [.8, -.4, 0, 0], [.06, .46, .6], g3('#4e7a3c', '#688a40', '#8a5a34'), PLANT, 1], ['bloom', .5, .12, .2, [.7, -.2, 0, 0], [.05, .5, .64], g3('#ff5a3c', '#ff9a3c', '#ff4a7a'), [.45, 0, .25, 1], 1]]
  };
  for (const k in T.STREW) T.STREW[k] = T.STREW[k].map(([shape, many, lo, hi, place, patch, shades, what, sway]) => ({ shape, many, size: [lo, hi, 1, sway], place, patch: [...patch, .04], shades: new Float32Array(shades.flatMap(h => M.lin(h))), what }));
  const LOOSE = { cell: 4, far: 19, thin: .6, slow: .2 };

  /* ---------------- footprints ----------------
     Every foot that comes down leaves a mark: [x, z, yaw, size, kind]. The land remembers the last few thousand. Those around the camera are
     pressed into a picture that repeats every SPAN meters; whatever gets out of reach is wiped off it again, so nothing ever meets its own copy */
  const SIDE = 2048, SPAN = 30.72, REACH = 13.4, LOTS = 9000, GRID = 4;
  T.FEET = { boot: 0, hoof: 1, paw: 2, round: 3, toes: 4 };
  /* how well a land takes them: the meadow, bare ground. Snow always does */
  const TREAD = { camp: [0, .5], forest: [0, .6], canyon: [.9, .6], swamp: [.15, .9], peak: [0, 0], savanna: [.1, .7], jungle: [.2, 0], steppe: [.1, .7], caldera: [.25, .15] };
  const marks = { all: new Float32Array(LOTS * 5), n: 0, at: new Map(), fresh: [] };
  T.forget = () => { marks.n = 0; marks.at.clear(); marks.fresh.length = 0; };
  const key = (x, z) => (Math.floor(x / GRID) + 512) * 1024 + Math.floor(z / GRID) + 512;
  T.print = (x, z, yaw, size, kind) => { const i = marks.n++ % LOTS, a = marks.all, o = i * 5; if (marks.n > LOTS) { const l = marks.at.get(key(a[o], a[o + 1])); if (l) { const q = l.indexOf(i); if (q >= 0) l.splice(q, 1); } } a[o] = x; a[o + 1] = z; a[o + 2] = yaw; a[o + 3] = size; a[o + 4] = kind; const k = key(x, z); let l = marks.at.get(k); if (!l) marks.at.set(k, l = []); l.push(i); if (marks.fresh.length < 300) marks.fresh.push(i); else marks.over = true; };
  /* how deep it is at u (across), v (ahead), in units of the foot's half length: 1 pressed down, below 0 the rim */
  const dent = (d, soft) => d <= 0 ? 1 : d < soft ? 1 - d / soft * 1.3 : d < soft * 2.6 ? -.3 * (1 - (d - soft) / (soft * 1.6)) : 0, egg = (u, v, x, y, a, b) => (Math.hypot((u - x) / a, (v - y) / b) - 1) * Math.min(a, b);
  const FOOT = [
    (u, v) => { const d = Math.min(egg(u, v, .02, .38, .36, .58), egg(u, v, 0, -.62, .27, .34)); return dent(d, .09) * (d < 0 && Math.abs((v * 6.5) % 1) < .3 ? .72 : 1); },
    (u, v) => dent(Math.min(egg(u, v, -.34, 0, .3, .95), egg(u, v, .34, 0, .3, .95)), .2),
    (u, v) => dent(Math.min(egg(u, v, 0, -.3, .58, .46), egg(u, v, -.56, .3, .2, .28), egg(u, v, -.2, .62, .2, .28), egg(u, v, .2, .62, .2, .28), egg(u, v, .56, .3, .2, .28)), .13),
    (u, v) => dent(Math.min(egg(u, v, 0, -.06, .84, .86), egg(u, v, -.42, .74, .2, .18), egg(u, v, 0, .86, .22, .18), egg(u, v, .42, .74, .2, .18)), .12),
    (u, v) => { const toe = a => { const c = Math.cos(a), s = Math.sin(a), x = u * c - v * s, y = u * s + v * c; return egg(x, y, 0, .46, .16, .62); }; return dent(Math.min(toe(0), toe(-.62), toe(.62), egg(u, v, 0, -.28, .3, .34)), .14); }
  ];
  const tracks = (gl, tex) => {
    const mem = new Uint8Array(SIDE * SIDE).fill(128), t = tex(mem), on = new Set(), todo = [], wrap = v => ((v % SIDE) + SIDE) % SIDE; let was = null;
    /* hands a square of the picture over to the graphics chip, in up to four pieces where it runs over the edge */
    const send = (x0, y0, n) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, SIDE); for (let y = y0; y < y0 + n;) { const Y = wrap(y), h = Math.min(y0 + n - y, SIDE - Y); for (let x = x0; x < x0 + n;) { const X = wrap(x), w = Math.min(x0 + n - x, SIDE - X); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, X); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, Y); gl.texSubImage2D(gl.TEXTURE_2D, 0, X, Y, w, h, gl.RED, gl.UNSIGNED_BYTE, mem); x += w; } y += h; } gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); };
    const press = (i, wipe) => {
      const a = marks.all, o = i * 5, K = SIDE / SPAN, px = a[o] * K, py = a[o + 1] * K, r = a[o + 3] * K, R = Math.ceil(r * 1.5) + 2, x0 = Math.round(px) - R, y0 = Math.round(py) - R, n = R * 2 + 1, c = Math.cos(a[o + 2]), s = Math.sin(a[o + 2]), f = FOOT[a[o + 4]] || FOOT[0];
      for (let y = y0; y < y0 + n; y++) for (let x = x0; x < x0 + n; x++) { const q = wrap(y) * SIDE + wrap(x); if (wipe) { mem[q] = 128; continue; } const X = (x + .5 - px) / r, Y = (y + .5 - py) / r, d = f(X * c - Y * s, X * s + Y * c); if (d > 0) mem[q] = Math.min(mem[q], 128 - d * 120); else if (d < 0 && mem[q] >= 128) mem[q] = Math.max(mem[q], 128 - d * 110); }
      send(x0, y0, n);
    };
    return {
      t, /* keeps the picture up to date for where the camera is. At most a few dozen marks a frame */
      tend(w, x, z) {
        if (was !== w) { was = w; on.clear(); todo.length = 0; mem.fill(128); send(0, 0, SIDE); T.forget(); return; }
        if (marks.over) { marks.over = false; on.clear(); todo.length = marks.fresh.length = 0; }
        const near = k => { const a = ((k >> 10) - 512) * GRID, b = ((k & 1023) - 512) * GRID, u = Math.max(a - x, 0, x - a - GRID), v = Math.max(b - z, 0, z - b - GRID); return Math.sqrt(u * u + v * v); }, home = i => key(marks.all[i * 5], marks.all[i * 5 + 1]);
        for (const k of on) if (near(k) > REACH + .6) { on.delete(k); const l = marks.at.get(k); if (l) for (const i of l) press(i, true); }
        for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const k = key(x + i * GRID, z + j * GRID); if (on.has(k) || near(k) > REACH) continue; on.add(k); const l = marks.at.get(k); if (l) for (const q of l) todo.push(q); }
        for (const i of marks.fresh) if (on.has(home(i)) && !todo.includes(i)) todo.push(i); marks.fresh.length = 0;
        for (let n = 0; n < 30 && todo.length; n++) { const i = todo.shift(); if (on.has(home(i))) press(i, false); }
      },
      /* x: pictures a meter, y: how far they show */
      look: id => [1 / SPAN, REACH, ...(TREAD[id] || [0, 0])]
    };
  };

  /* about how high the grass stands at a spot, in meters */
  T.tall = (w, x, z) => { const S = w.splatN, at = v => M.clamp((v + w.half) / w.size * S | 0, 0, S - 1), g = T.GRASS[w.id] || T.GRASS.forest; return g.blade[0] * M.smooth(.1, .7, w.splat[(at(z) * S + at(x)) * 4 + 3] / 255); };
  /* cells are drawn in lots: all that show about the same share of their tufts, and the same kind of blade, in one go */
  const SHARE = [1, .8, .62, .46, .32, .2, .1];
  /* k: what gl.js lends: gl, mesh, use, set, count */
  T.field = k => {
    const gl = k.gl, buf = gl.createBuffer(), push = new Float32Array(24), B = 4; let list = new Float32Array(4096), hopes = new Float32Array(0), of = null, most = null, N = 0;
    const bind = m => { gl.bindVertexArray(m.vao); gl.enableVertexAttribArray(4); return m; };
    const looks = FIELDS.map((f, i) => f.at.map(([from, at]) => ({ from, m: k.mesh(tuft(f.n, at, 11 + i)) }))), shapes = {}, thing = id => shapes[id] || (shapes[id] = k.mesh(SHAPES[id]()));
    /* the densest grass in every square of four meters, so that bare land costs nothing */
    const survey = w => { of = w; hopes = new Float32Array(0); N = Math.ceil(w.size / B); most = new Uint8Array(N * N); const S = w.splatN, px = w.size / S; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const v = w.splat[(j * S + i) * 4 + 3]; if (v < 6) continue; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const x = Math.floor((i + .5 + a) * px / B), y = Math.floor((j + .5 + b) * px / B); if (x >= 0 && y >= 0 && x < N && y < N && most[y * N + x] < v) most[y * N + x] = v; } } };
    const thick = (x, z, c) => { const i0 = Math.max(0, Math.floor((x + of.half) / B)), j0 = Math.max(0, Math.floor((z + of.half) / B)), i1 = Math.min(N - 1, Math.floor((x + c - .01 + of.half) / B)), j1 = Math.min(N - 1, Math.floor((z + c - .01 + of.half) / B)); let v = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) v = Math.max(v, most[j * N + i]); return v / 255; };
    /* the same for small things: how many of them a cell can hold at most, worked out when it first comes into view */
    const wish = (w, x, z, q, i) => {
      const c = LOOSE.cell, n = Math.ceil(w.size / c), a = Math.floor((x + w.half) / c), b = Math.floor((z + w.half) / c); if (a < 0 || b < 0 || a >= n || b >= n) return 0; const o = (i * n + b) * n + a; if (hopes.length < (i + 1) * n * n) { const h = new Float32Array((i + 1) * n * n).fill(-1); h.set(hopes); hopes = h; } if (hopes[o] >= 0) return hopes[o];
      const S = w.splatN, D = k.noise, at = (u, v) => D[((Math.floor(v * 256) & 255) * 256 + (Math.floor(u * 256) & 255)) * 4 + 1] / 255, [f, lo, hi] = q.patch; let best = 0;
      for (let v = 0; v <= 4; v++) for (let u = 0; u <= 4; u++) { const X = x + u / 4 * c, Z = z + v / 4 * c, s = (M.clamp((Z + w.half) / w.size * S | 0, 0, S - 1) * S + M.clamp((X + w.half) / w.size * S | 0, 0, S - 1)) * 4, like = M.sat((w.splat[s + 3] * q.place[0] + w.splat[s] * q.place[1] + (255 - w.splat[s + 2]) * q.place[2]) / 255 + q.place[3] + .06) * M.smooth(lo - .05, hi, at(X * f + .17, Z * f + .17) + .03); if (like > best) best = like; }
      return hopes[o] = best < .05 ? 0 : Math.min(1, best * 1.15);
    };
    /* the cells of a field that can be seen, sorted into lots. rich: how full a cell can be, steps: from where on the blades are simpler */
    const sort = (w, pl, cam, f, far, rich, steps, lots) => {
      const c = f.cell, i0 = Math.floor((cam.x - far) / c), i1 = Math.floor((cam.x + far) / c), j0 = Math.floor((cam.z - far) / c), j1 = Math.floor((cam.z + far) / c); for (const l of lots) if (l) l.length = 0;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = i * c, z = j * c, d = Math.hypot(Math.max(x - cam.x, 0, cam.x - x - c), Math.max(z - cam.z, 0, cam.z - z - c)); if (d >= far) continue;
        const X = x + c / 2, Z = z + c / 2, y = w.h(X, Z), e = c / 2 + .35, H = .5 + Math.max(Math.abs(w.h(x, z) - y), Math.abs(w.h(x + c, z + c) - y), Math.abs(w.h(x + c, z) - y), Math.abs(w.h(x, z + c) - y)); let out = false;
        for (let q = 0; q < 24 && !out; q += 4) out = pl[q] * X + pl[q + 1] * (y + .2) + pl[q + 2] * Z + pl[q + 3] + Math.abs(pl[q]) * e + Math.abs(pl[q + 1]) * H + Math.abs(pl[q + 2]) * e < 0; if (out) continue;
        let need = Math.min(1, (far - d) / (far * f.thin)); if (rich) { const t = rich(x, z, c); if (!t) continue; need *= Math.min(1, t); } need = Math.min(1, need / (1 - f.slow));
        let b = SHARE.length - 1, l = 0; while (b > 0 && SHARE[b] < need) b--; while (l < steps.length - 1 && d >= steps[l + 1]) l++; const o = l * 8 + b; (lots[o] || (lots[o] = [])).push(x, z, ((i * 73 + j * 179) % 997 + 997) % 997, 0);
      }
      return lots;
    };
    /* hands the corners over to the graphics chip: where each lot begins */
    const at = [], load = lots => { let n = 0; lots.forEach((l, o) => { if (n + l.length > list.length) { const a = new Float32Array(list.length * 2); a.set(list); list = a; } list.set(l, n); at[o] = n * 4; n += l.length; }); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, list.subarray(0, n), gl.STREAM_DRAW); return n; }, pools = [...FIELDS, 0, 0].map(() => []);
    const lot = (p, m, at, cells, each, all, size) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 16, at); gl.vertexAttribDivisor(4, each); k.set(p, 'uLot', each, all, size); gl.drawElementsInstanced(gl.TRIANGLES, m.n, m.t, 0, cells * each); k.count(m.n, cells * each); };
    let feet = null;
    return {
      prints: () => feet && feet.t, tread: id => feet ? feet.look(id) : [0, 0, 0, 0], tend: (w, cam) => (feet || (feet = tracks(gl, k.sheet))).tend(w, cam.x, cam.z),
      draw(vp, pl, cam, w, tier, H, right, walkers) {
        if (of !== w) survey(w); const g = T.GRASS[w.id] || T.GRASS.forest, on = T.ON[tier] || T.ON.medium, zoom = M.clamp(1.05 / cam.fov, 1, 7), reach = on[3] * Math.sqrt(zoom), U = k.set;
        push.fill(0); (walkers || []).slice(0, 6).forEach((q, i) => push.set(q, i * 4)); gl.disable(gl.CULL_FACE);
        let p = k.use('grass', vp, cam.x, cam.y, cam.z); gl.uniform4fv(p.u.uPush, push);
        U(p, 'uBlade', ...g.blade); U(p, 'uKind', ...g.kind); U(p, 'uTip', g.tip); U(p, 'uDry', g.dry); U(p, 'uEar', g.ear);         FIELDS.forEach((f, i) => {
          const far = f.far * reach, all = Math.round(f.cell * f.cell * f.many * on[i] * g.more); if (all < 1) return;
          const L = looks[i], lots = sort(w, pl, cam, f, far, (x, z, c) => thick(x, z, c) * (1 + .8 * g.kind[2]), L.map(l => l.from * zoom), pools[i]); if (!load(lots)) return; U(p, 'uBand', far, f.thin, f.tall, f.wide); U(p, 'uEye', right[0], right[1], 2 * Math.tan(cam.fov / 2) / H, f.slow); let now = null;
          lots.forEach((c, o) => { if (!c.length) return; const m = L[o >> 3].m; if (m !== now) bind(now = m); lot(p, m, at[o], c.length / 4, Math.max(1, Math.ceil(all * SHARE[o & 7])), all, f.cell); });
        });
        p = k.use('strew', vp, cam.x, cam.y, cam.z); gl.uniform4fv(p.u.uPush, push); const far = LOOSE.far * reach, seen = sort(w, pl, cam, LOOSE, far, null, [0], pools[3]), lots = pools[4]; U(p, 'uBand', far, LOOSE.thin, 1, 1);
        (T.STREW[w.id] || []).forEach((q, i) => {
          for (const l of lots) if (l) l.length = 0; seen.forEach((l, o) => { for (let e = 0; e < l.length; e += 4) { const t = SHARE[o] * wish(w, l[e], l[e + 1], q, i); if (!t) continue; let b = SHARE.length - 1; while (b > 0 && SHARE[b] < t) b--; (lots[b] || (lots[b] = [])).push(l[e], l[e + 1], l[e + 2] + 211 + i * 57, 0); } }); if (!load(lots)) return;
          const all = Math.max(1, Math.round(LOOSE.cell * LOOSE.cell * q.many * on[4])); U(p, 'uPlace', ...q.place); U(p, 'uPatch', ...q.patch); U(p, 'uSize', ...q.size); U(p, 'uStuff', ...q.what); gl.uniform3fv(p.u.uShade, q.shades); const m = bind(thing(q.shape));
          lots.forEach((c, o) => { if (c.length) lot(p, m, at[o], c.length / 4, Math.max(1, Math.ceil(all * SHARE[o])), all, LOOSE.cell); });
        });
        gl.enable(gl.CULL_FACE);
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
