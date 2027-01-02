/* Hunting Master: GLSL shaders for the WebGL2 renderer (gl.js). */
(function (root) {
  'use strict';
  const HM = root.HM;

  const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DShadow;
precision highp sampler2DArray;
`;

  /* everything the lit shaders share */
  const ENV = `
uniform vec3 uCam, uSunDir, uSunCol, uSkyAmb, uGndAmb, uFogCol, uFogSun;
uniform vec4 uFog;    /* density, base height, height falloff, strength */
uniform float uTime, uVeil;      /* uVeil: how much of the sky and the mountains a storm hides */
uniform sampler2D uNoise;
uniform sampler2DShadow uSh0, uSh1;
uniform mat4 uShM0, uShM1;
uniform vec4 uShP;    /* near texel (m), far texel (m), 1/map size, on */
/* nine looks in a tent: an edge comes out soft and even, without steps */
float tap(sampler2DShadow s, vec3 c, float t){
  float r = texture(s, c) * 4. + (texture(s, c + vec3(t, 0., 0.)) + texture(s, c - vec3(t, 0., 0.)) + texture(s, c + vec3(0., t, 0.)) + texture(s, c - vec3(0., t, 0.))) * 2.;
  return (r + texture(s, c + vec3(t, t, 0.)) + texture(s, c + vec3(-t, t, 0.)) + texture(s, c + vec3(t, -t, 0.)) + texture(s, c + vec3(-t, -t, 0.))) / 16.;
}
float shadowAt(vec3 P, vec3 N){
  if (uShP.w < .5) return 1.;
  /* the more the light grazes a surface, the farther it is lifted off it before looking, or it would shade itself in stripes */
  float nl = dot(N, uSunDir), lift = 1. + 2.3 * sqrt(max(0., 1. - nl * nl));
  vec3 a = (uShM0 * vec4(P + N * uShP.x * lift, 1.)).xyz;
  vec2 q = abs(a.xy - .5);
  float e = max(q.x, q.y), s0 = 1., w = 1.;
  if (e < .48 && a.z < 1.) { s0 = tap(uSh0, a, uShP.z * 1.4); w = smoothstep(.36, .48, e); if (w <= 0.) return s0; }
  if (uShP.y <= 0.) return mix(s0, 1., w);
  vec3 b = (uShM1 * vec4(P + N * uShP.y * lift, 1.)).xyz;
  q = abs(b.xy - .5);
  e = max(q.x, q.y);
  float s1 = e < .49 && b.z < 1. ? mix(tap(uSh1, b, uShP.z * 1.4), 1., smoothstep(.38, .49, e)) : 1.;
  return mix(s0, s1, w);
}
/* for stone and ground, which let no light through: a side that turns away from the sun is dark, whatever its grain does */
float shadowOn(vec3 P, vec3 N){ float k = smoothstep(-.03, .12, dot(N, uSunDir)); return k > 0. ? k * shadowAt(P, N) : 0.; }
vec3 horizon(vec3 v){
  float s = max(dot(v, uSunDir), 0.);
  return mix(uFogCol, uFogSun, pow(s, 9.) * .62 + pow(s, 2.5) * .16);
}
vec3 fog(vec3 c, vec3 P){
  vec3 d = P - uCam;
  float l = length(d);
  vec3 v = d / max(l, .001);
  float hy = exp(-max(P.y - uFog.y, 0.) * uFog.z);
  float f = 1. - exp(-pow(l * uFog.x, 1.35) * (.3 + .9 * hy));
  return mix(c, horizon(v), clamp(f * uFog.w, 0., 1.));
}
vec3 light(vec3 alb, vec3 N, vec3 V, float sh, float ao, float trans, float spec, float rim){
  float nl = dot(N, uSunDir);
  vec3 amb = mix(uGndAmb, uSkyAmb, N.y * .5 + .5);
  vec3 c = alb * (uSunCol * max(nl, 0.) * sh + amb * ao);
  float back = pow(max(dot(-V, uSunDir), 0.), 3.);
  c += alb * uSunCol * trans * (back * 1.1 + max(-nl, 0.) * .35) * (.25 + .75 * sh);
  float f = pow(1. - max(dot(N, V), 0.), 4.);
  c += (uSkyAmb * .7 + uSunCol * .25 * back) * f * rim * ao;
  vec3 H = normalize(uSunDir + V);
  c += uSunCol * spec * pow(max(dot(N, H), 0.), 40.) * sh;
  return c;
}
`;

  const HGT = `
uniform sampler2D uHeight, uSplat;
uniform vec4 uHp;     /* world size, grid cells, 1/size, water level */
float hAt(vec2 p){
  vec2 g = clamp((p * uHp.z + .5) * uHp.y, vec2(0.), vec2(uHp.y - .001));
  ivec2 i = ivec2(g); vec2 f = g - vec2(i);
  float a = texelFetch(uHeight, i, 0).r, b = texelFetch(uHeight, i + ivec2(1,0), 0).r;
  float c = texelFetch(uHeight, i + ivec2(0,1), 0).r, d = texelFetch(uHeight, i + ivec2(1,1), 0).r;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

  const GROUND = `
uniform vec3 uG[7];   /* grass light, grass dark, dirt, rock, rock shade, shore, snow */
uniform vec4 uTerr;   /* snow, strata, water level, rock slope */
uniform vec4 uLand;   /* lava glow, where the glacier begins (z), paving, cracked mud */
vec3 grassCol(vec2 p){
  float a = texture(uNoise, p * .011).r, b = texture(uNoise, p * .047 + .3).g;
  return mix(uG[0], uG[1], smoothstep(.32, .68, a * .6 + b * .4));
}
`;

  /* the grain of stone, see S.grain. Four kinds lie on top of each other in uStone: 0 weathered granite, 1 split and broken, 2 in layers, 3 pitted.
     In each, rg is which way the surface leans, b how high it lies, a its tone. A point in the world is looked up from three sides, so nothing ever stretches */
  const STONE = `
uniform sampler2DArray uStone;
struct Grain { vec3 lean; float high; float tone; };
Grain grain(vec3 q, vec3 w, float side, float top){
  vec4 x = texture(uStone, vec3(q.zy, side)), y = texture(uStone, vec3(q.xz + .37, top)), z = texture(uStone, vec3(q.xy + .71, side));
  vec2 a = x.rg * 2. - 1., b = y.rg * 2. - 1., c = z.rg * 2. - 1.;
  return Grain(vec3(0., a.y, a.x) * w.x + vec3(b.x, 0., b.y) * w.y + vec3(c.x, c.y, 0.) * w.z, x.b * w.x + y.b * w.y + z.b * w.z, x.a * w.x + y.a * w.y + z.a * w.z);
}
/* the same for a place in the shader that not every pixel gets to: how fast q changes has to be handed in */
Grain grainAt(vec3 q, vec3 w, float side, float top, vec3 dx, vec3 dy){
  vec4 no = vec4(.5), x = w.x > .05 ? textureGrad(uStone, vec3(q.zy, side), dx.zy, dy.zy) : no, y = w.y > .05 ? textureGrad(uStone, vec3(q.xz + .37, top), dx.xz, dy.xz) : no, z = w.z > .05 ? textureGrad(uStone, vec3(q.xy + .71, side), dx.xy, dy.xy) : no;
  vec2 a = x.rg * 2. - 1., b = y.rg * 2. - 1., c = z.rg * 2. - 1.;
  return Grain(vec3(0., a.y, a.x) * w.x + vec3(b.x, 0., b.y) * w.y + vec3(c.x, c.y, 0.) * w.z, x.b * w.x + y.b * w.y + z.b * w.z, x.a * w.x + y.a * w.y + z.a * w.z);
}
vec3 sides(vec3 n){ vec3 w = n * n; w *= w; w *= w; return w / (w.x + w.y + w.z); }
`;

  const S = HM.shaders = {};

  /* ---------------- terrain ---------------- */
  S.terrain = [HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNor;
uniform mat4 uVP;
out vec3 vP; out vec3 vN;
void main(){ vP = aPos; vN = aNor.xyz; gl_Position = uVP * vec4(aPos, 1.); }`,
  HEAD + ENV + HGT + GROUND + STONE + `
uniform vec4 uCliff;     /* the stone under the grass: which grain, tiles a meter, how deep, bands */
in vec3 vP; in vec3 vN; out vec4 o;
void main(){
  vec3 N = normalize(vN), V = normalize(uCam - vP), px = dFdx(vP), py = dFdy(vP), lean = vec3(0.);
  float dist = length(uCam - vP);
  vec2 p = vP.xz;
  vec4 sp = texture(uSplat, p * uHp.z + .5);
  vec4 n1 = texture(uNoise, p * .031), n2 = texture(uNoise, p * .19), n3 = texture(uNoise, p * .83);
  n2 = mix(n2, n1.garb, smoothstep(35., 120., dist) * .8);   /* no small repeats on far hills */
  float fine = mix(n3.b, .5, smoothstep(18., 60., dist));
  vec3 c = grassCol(p) * (.74 + .3 * n2.r + .3 * fine);
  vec3 dirt = uG[2] * (.7 + .35 * n2.g + .35 * fine);
  float path = smoothstep(.25, .75, sp.r + (n2.r - .5) * .5 + (fine - .5) * .25), cut = 0.;
  if (uLand.z > 0.) {          /* old paving: slabs of stone, moss in the joints, a few of them gone */
    vec2 g = (p + (n1.rg - .5) * .5) / vec2(1.25, .9); g.x += .5 * mod(floor(g.y), 2.) + .17 * floor(g.y);
    vec2 q = .5 - abs(fract(g) - .5), id = floor(g); float e = min(q.x * 1.25, q.y * .9);
    float tone = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5);
    cut = smoothstep(.07, .015, e) * smoothstep(45., 12., dist);
    vec3 slab = mix(uG[3], uG[4], .25 + tone * .3) * (.66 + .4 * fine + .22 * n2.g) * (.9 + .2 * fract(tone * 7.3));
    vec4 st = textureGrad(uStone, vec3(p * .46 + tone, 0.), px.xz * .46, py.xz * .46); slab *= (.45 + 1.1 * st.a) * mix(.55, 1.12, smoothstep(.15, .6, st.b));
    slab = mix(slab, uG[1] * .8, smoothstep(.5, .78, n2.r * .7 + n1.g * .5 - (st.b - .5) * .3));
    vec2 to = (fract(g) - .5) * 2.; lean = (vec3(st.r - .5, 0., st.g - .5) * 1.7 + vec3(pow(abs(to.x), 14.) * sign(to.x), 0., pow(abs(to.y), 10.) * sign(to.y)) * .7) * step(.07, tone) * smoothstep(.3, .7, sp.r);      /* each slab is worn round at its rim */
    dirt = mix(slab, uG[2] * .55, cut * .85);
    /* where a slab is gone, earth and grass fill the bed it lay in, darker along the rim of its neighbours */
    float gone = step(tone, .07); c *= 1. - .5 * gone * path * smoothstep(.26, .02, e); dirt = mix(dirt, uG[2] * (.5 + .55 * fine) * smoothstep(-.06, .14, e), gone);
    path *= uLand.z * mix(1., smoothstep(.4, .62, n3.g * .55 + n2.b * .45 + smoothstep(.24, .02, e) * .3), gone);
  }
  if (uLand.w > 0.) {          /* mud that dried out and split open */
    float k = smoothstep(2.1, .5, vP.y - uTerr.z) * uLand.w * smoothstep(40., 14., dist), cr = min(abs(n3.g - .5), abs(texture(uNoise, p * .57 + .2).b - .5));
    dirt *= 1. - k * .62 * smoothstep(.05, .012, cr); path = max(path, smoothstep(1.9, .7, vP.y - uTerr.z + n2.r * .6) * uLand.w);
  }
  if (uLand.x > 0.) {          /* lava that cooled: ropes and plates of dark crust, ash in the hollows */
    float k = texture(uNoise, p * .063).g, cr = min(abs(texture(uNoise, p * .16 + n1.rg * .1).g - .5), abs(n3.a - .5) * 2.2), nearby = smoothstep(55., 12., dist);
    dirt *= (.55 + .9 * smoothstep(.3, .7, k)) * (1. - .55 * smoothstep(.055, .012, cr) * nearby);
    dirt = mix(dirt, uG[2] * vec3(1.5, 1.45, 1.5), smoothstep(.56, .74, n1.a) * .7);
  }
  c = mix(c, dirt, path);
  float st = .5 + .3 * sin(vP.y * 1.35 + n1.r * 2.4 + n2.g * .5) + .2 * sin(vP.y * 3.7 + n1.g * 2. + n2.r * .6);
  vec3 rock = mix(uG[4], uG[3], mix(n2.r * .7 + n1.g * .3, st, uTerr.y)) * (.72 + .5 * fine);
  float slope = smoothstep(uTerr.w + .1, uTerr.w - .08, N.y + (n2.g - .5) * .18);
  slope = max(slope, sp.g);
  float icy = 0.;
  if (slope > .01) {          /* bare rock: the same grain as the stones that lie around, and once more much larger, so that a cliff has shape from afar */
    vec3 w = sides(N), q = vP * uCliff.y, Q = vP * uCliff.y * .23 + n1.r * .05; Grain g = grainAt(q, w, uCliff.x, uCliff.x == 2. ? 0. : uCliff.x, px * uCliff.y, py * uCliff.y), G = grainAt(Q, w, uCliff.x, uCliff.x == 2. ? 0. : uCliff.x, px * uCliff.y * .23, py * uCliff.y * .23);
    float band = mix(1., .6 + .8 * texture(uNoise, vec2(vP.x * .006 + vP.z * .007, vP.y * .17 + n1.g * .12)).r, uCliff.w * (1. - w.y)), near = smoothstep(150., 50., dist);
    rock *= (.5 + .5 * G.tone + .5 * mix(.5, g.tone, near)) * mix(.5, 1.12, smoothstep(.15, .6, G.high)) * mix(1., mix(.62, 1.1, smoothstep(.12, .6, g.high)), near) * band; lean = mix(lean, (G.lean * 1.15 + g.lean * near) * uCliff.z, min(1., slope * 1.5));
  }
  if (uLand.y > 0.) {          /* the face of a glacier: blue where it is deep, white where it weathers, in layers and streaks */
    icy = smoothstep(uLand.y - 7., uLand.y + 7., vP.z + (n1.r - .5) * 18.) * smoothstep(.95, .72, N.y);
    vec4 k = texture(uNoise, vec2((p.x + p.y * .4) * .09, vP.y * .018)), k2 = texture(uNoise, vec2((p.x - p.y * .3) * .33, vP.y * .05));
    float lay = .5 + .5 * sin(vP.y * .9 + k.r * 7.), deep = smoothstep(.3, .62, k.g * .55 + k2.r * .45);
    rock = mix(rock, mix(vec3(.46, .68, .82), vec3(.03, .2, .42), deep) * (.66 + .28 * lay + .4 * (k2.g - .5)), icy);
  }
  c = mix(c, rock, slope);
  float wet = smoothstep(.55, .0, vP.y - uTerr.z - n2.r * .35);
  c = mix(c, uG[5] * (.75 + .4 * fine), wet * (1. - slope * .6));
  float sn = uTerr.x * smoothstep(.62, .82, N.y + (n2.r - .5) * .22) * (1. - path * .55);
  if (uTerr.x < .95) sn = smoothstep(.62, .82, N.y) * smoothstep(1.02 - uTerr.x * 1.1, 1.3 - uTerr.x * 1.1, n1.r * .62 + n2.g * .34 + fine * .12 + smoothstep(8., 26., vP.y) * .5 + icy) * (1. - path * .8) * (1. - wet);
  c = mix(c, uG[6] * (.9 + .16 * n2.g), sn);
  vec3 b = vec3(n3.g - .5, 0., n3.a - .5) * mix(.55, .0, smoothstep(10., 45., dist));
  b += vec3(n2.g - .5, 0., n2.a - .5) * .35;
  N = normalize(N + b * (1. - sn * .55) * (1. - slope * .8) + lean * (1. - sn * .8) * (1. - wet * .6));
  float sh = shadowOn(vP, normalize(vN));
  float baked = mix(1., sp.b, smoothstep(26., 70., dist) * .85 + .15);
  float under = smoothstep(uTerr.z + .02, uTerr.z - 1.6, vP.y);
  c *= 1. - under * .6;
  vec3 col = light(c, N, V, sh * baked, mix(.72, 1., sp.b) * (.82 + .2 * n2.r), 0., sn * .18 + wet * .25 + icy * .6, .1 + sn * .25 + icy * .5);
  if (icy > 0.) col += vec3(.02, .09, .14) * icy * slope;
  if (uLand.x > 0.) {          /* next to lava the ground glows, and light creeps along the cracks */
    float up = vP.y - uTerr.z, near = smoothstep(1.15, .02, up + (n2.r - .5) * .8), cr = smoothstep(.03, .004, abs(texture(uNoise, p * .1 + n2.rg * .05).g - .5)) * smoothstep(2.4, .9, up + (n1.g - .5) * 1.4);
    col += vec3(3.1, .6, .06) * uLand.x * (near * near * 1.1 + cr * (.5 + .4 * sin(uTime * .9 + p.x * .3 + p.y * .2)) * .8) + vec3(.34, .07, .012) * uLand.x * smoothstep(2.6, .2, up) * (.3 + .7 * max(N.y, 0.));
  }
  if (uTerr.x > .3) {   /* snow sparkle */
    float g = texture(uNoise, p * 3.1 + V.xz * .4).b;
    col += uSunCol * sn * sh * smoothstep(.93, 1., g) * smoothstep(16., 3., dist) * .9;
  }
  o = vec4(fog(col, vP), 1.);
}`];

  /* ---------------- instanced plants and rocks ----------------
     Two families: 'veg' for solid things (rocks, logs, blades) and 'leaf' for everything that shows the painted leaves */
  const VEGV = `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNor;   /* w: 0 none, .5 rough bark, 1 birch bark */
layout(location=2) in vec4 aCol;
layout(location=4) in vec4 iA;   /* x y z scale */
layout(location=5) in vec4 iB;   /* cos sin tint height */
layout(location=7) in vec2 aUV;
uniform mat4 uVP;
uniform vec4 uSway;              /* dir x, dir z, strength, gust */
uniform float uT;
vec3 placeAt(vec3 q){
  vec3 p = q * iA.w; p.y *= iB.w;
  p = vec3(p.x * iB.x + p.z * iB.y, p.y, -p.x * iB.y + p.z * iB.x);
  float ph = iA.x * .21 + iA.z * .17;
  float g = sin(uT * 1.15 + ph) * .5 + .5;
  float sw = (.35 + g * uSway.w) * uSway.z;
  float fl = sin(uT * 4.3 + ph * 7. + aPos.x * 3. + aPos.y * 2.);
  p.xz += uSway.xy * sw * aCol.a * (min(max(p.y, 0.) * .3, .5) + p.y * .05);   /* a flower gives way less than a tree top */
  p += vec3(fl, fl * .6, -fl) * aCol.a * uSway.z * .045;
  return p + iA.xyz;
}
vec3 place(){ return placeAt(aPos); }
`;
  const PLACE = melt => melt ? 'placeAt(mix(aPos, aMor, smoothstep(uBand.x, uBand.y, distance(uCam.xz, iA.xz))))' : 'place()', MELT = 'layout(location=6) in vec3 aMor; uniform vec2 uBand;';
  /* bark: long ridges, or the white skin of a birch with its dark marks. L: the spot, measured from the root */
  const BARK = `
vec3 bark(vec3 alb, vec4 L){
  float a = atan(L.z, abs(L.x) < .0001 ? .0001 : L.x) * .1591549;
  if (L.w > .75) {
    float m = texture(uNoise, vec2(a * 2., L.y * 1.7)).a, s = texture(uNoise, vec2(a * 3., L.y * .21)).r;
    return mix(alb * (.8 + .4 * s), vec3(.035, .03, .028), smoothstep(.62, .7, m) * .9);
  }
  float u = a * 3. + length(L.xz) * .46, m = texture(uNoise, vec2(u, L.y * .07)).a * .62 + texture(uNoise, vec2(u * 3., L.y * .26 + .37)).r * .48;      /* the ridges of roots that reach out run along with those of the trunk */
  return alb * (.42 + 1.1 * smoothstep(.3, .78, m));
}
`;
  const vegV = melt => HEAD + VEGV + (melt ? MELT + 'uniform vec3 uCam;' : '') + `
out vec3 vP; out vec3 vN; out vec4 vC; out float vTint; out vec4 vL;
void main(){
  vP = ${PLACE(melt)};
  vN = vec3(aNor.x * iB.x + aNor.z * iB.y, aNor.y, -aNor.x * iB.y + aNor.z * iB.x);
  vC = aCol; vTint = iB.z; vL = vec4(vP - iA.xyz, aNor.w);
  gl_Position = uVP * vec4(vP, 1.);
}`;
  const VEGF = HEAD + ENV + `
uniform vec4 uTerr;
uniform vec3 uSnowC;
uniform vec4 uMat;     /* noise scale, spec, tint strength, translucency */
in vec3 vP; in vec3 vN; in vec4 vC; in float vTint; in vec4 vL; out vec4 o;
${BARK}
void main(){
  vec3 N = normalize(vN), V = normalize(uCam - vP);
  float leaf = smoothstep(.0, .25, vC.a);
  vec3 alb = vC.rgb * vC.rgb;
  if (vL.w < -.2) { o = vec4(fog(alb * (3.2 + .9 * sin(uTime * 1.7 + vP.x * 2. + vP.y * 3.)), vP), 1.); return; }
  vec4 n = texture(uNoise, (vP.xz + vP.yy * vec2(.7, .3)) * uMat.x);
  alb *= .72 + .56 * n.r;
  if (vL.w > .25) { leaf = 0.; alb = bark(alb, vL); }
  alb *= mix(vec3(1.), vec3(1. + vTint * .5, 1. + vTint * .12, 1. - vTint * .3), uMat.z);
  float sn = uTerr.x * smoothstep(.15, .62, N.y + (n.g - .5) * .5);
  if (uTerr.x < .95) sn *= (1. - .88 * leaf) * smoothstep(.45, .8, n.g * .6 + N.y * .5);
  alb = mix(alb, uSnowC, sn);
  float sh = shadowAt(vP, N);
  vec3 c = light(alb, N, V, sh, .62 + .38 * clamp(N.y * .5 + .6, 0., 1.), leaf * uMat.w * (1. - sn), uMat.y + sn * .1, .35);
  o = vec4(fog(c, vP), 1.);
}`;
  /* stone: the same placing as a plant, and the grain of the rock over it. uSkin: which grain, tiles a meter, how deep, how much grows or lies on top;
     uOver: its colour; uWear: spots of lichen, bands, streaks of rain, a damp foot. Signs are cut in where a mesh says so (aUV, see rocks.js) */
  const stoneV = melt => HEAD + VEGV + (melt ? MELT + 'uniform vec3 uCam;' : '') + `
out vec3 vP; out vec3 vN; out vec4 vC; out float vTint; out vec4 vL; out vec2 vU; out vec3 vO; out vec3 vM; out vec2 vY; flat out float vPick;
void main(){
  vP = ${PLACE(melt)};
  vN = vec3(aNor.x * iB.x + aNor.z * iB.y, aNor.y, -aNor.x * iB.y + aNor.z * iB.x);
  vC = aCol; vTint = iB.z; vL = vec4(vP - iA.xyz, aNor.w); vU = vec2(1. / iA.w, 1. / (iA.w * iB.w)); vPick = floor(clamp(iB.z * .5 + .5, 0., .99) * 4.);
  vO = aPos * vec3(iA.w, iA.w * iB.w, iA.w); vM = aNor.xyz; vY = iB.xy;
  gl_Position = uVP * vec4(vP, 1.);
}`;
  const STONEF = HEAD + ENV + STONE + `
uniform vec4 uTerr, uMat, uSkin, uWear, uBlock;      /* uBlock: a wall built of stones: how high and how long they are, and how deep the joints */
uniform vec3 uSnowC, uOver;
uniform vec4 uSign;      /* signs cut into it: 1 a standing stone, 2 a tiger; how deep; how tall the thing is */
uniform sampler2D uSigns;
in vec3 vP; in vec3 vN; in vec4 vC; in float vTint; in vec4 vL; in vec2 vU; in vec3 vO; in vec3 vM; in vec2 vY; flat in float vPick; out vec4 o;
/* q: a spot on the model itself. Comes back as the place to look at in the picture of signs, and how sure it is that there should be any */
vec3 where(vec3 q){
  if (uSign.x < 1.5) { float back = step(vM.z, 0.), n = mod(vPick + back * 2., 4.); vec2 u = vec2(.5 + q.x * (1. - 2. * back) / 1.14, (uSign.z * .9 - q.y) / 2.28); return vec3((n + clamp(u.x, .01, .99)) * .25, clamp(u.y, .01, .99) * .5, smoothstep(.55, .8, abs(vM.z)) * smoothstep(.0, .04, min(min(u.x, 1. - u.x), min(u.y, 1. - u.y)))); }
  if (q.y > 3.46 && q.z > -.1) return vec3(vec2(.375, .5) + clamp(vec2(abs(q.x) / .64, (4.5 - q.y) / 1.08), .01, .99) * .25, smoothstep(0., .1, q.y - 3.46) * smoothstep(.96, .8, q.z + .3 * step(.3, abs(q.x))));
  float a = atan(abs(q.x), -(q.z - mix(-.72, .2, smoothstep(1.8, 3.1, q.y)))) / 3.14159; return vec3(clamp(a, .005, .995) * .375, .5 + clamp((3.5 - q.y) / 2.3, .01, .99) * .5, smoothstep(1.34, 1.5, q.y) * smoothstep(3.46, 3.3, q.y));
}
void main(){
  vec3 N0 = normalize(vN), V = normalize(uCam - vP), alb = vC.rgb * vC.rgb;
  if (vL.w < -.2) { o = vec4(fog(alb * (3.2 + .9 * sin(uTime * 1.7 + vP.x * 2. + vP.y * 3.)), vP), 1.); return; }
  float dist = length(uCam - vP), steep = 1. - abs(N0.y);
  Grain g = grain(vP * uSkin.y, sides(N0), uSkin.x, uSkin.x == 2. ? 0. : uSkin.x);
  vec2 p = vP.xz + vP.yy * vec2(.7, .3);
  vec4 wide = texture(uNoise, p * .11), fine = texture(uNoise, p * 1.3 + vP.y);
  alb *= (.52 + .96 * g.tone) * mix(.5, 1.1, smoothstep(.12, .62, g.high)) * (.8 + .4 * wide.r) * (.9 + .2 * fine.b);
  alb *= mix(vec3(1.), vec3(1. + vTint * .5, 1. + vTint * .12, 1. - vTint * .3), uMat.z);
  if (uWear.y > 0.) { float b = texture(uNoise, vec2(vP.x * .013 + vP.z * .017, vP.y * .31 + wide.g * .1)).r; alb *= mix(1., .62 + .76 * b, uWear.y * steep); }
  if (uWear.z > 0.) alb *= 1. - uWear.z * smoothstep(.42, .8, texture(uNoise, vec2((vP.x + vP.z) * .29 + wide.g * .22 + fine.r * .03, vP.y * .07 + wide.r * .2)).a * .75 + fine.g * .25) * steep * .6;
  if (uWear.x > 0.) { float l = texture(uNoise, p * .83 + .4).a * .7 + fine.r * .3; alb = mix(alb, mix(vec3(.38, .41, .3), vec3(.46, .36, .15), step(.55, wide.b)) * (.7 + .5 * g.high), uWear.x * smoothstep(.6, .66, l) * smoothstep(-.2, .5, N0.y + .3)); }
  vec3 worn = vec3(0.);
  if (uBlock.x > 0.) {
    vec3 m = abs(vM); bool up = m.y > max(m.x, m.z), x = m.x > m.z; vec2 b = up ? vO.xz : x ? vO.zy : vO.xy; float row = floor(b.y / uBlock.x); b.x += uBlock.y * (.5 * mod(row, 2.) + .2 * fract(row * .618));
    vec2 c = vec2(floor(b.x / uBlock.y), row), f = vec2(fract(b.x / uBlock.y), fract(b.y / uBlock.x)), e = min(f, 1. - f) * uBlock.yx + (fine.rg - .5) * .03, s = sign(f - .5); float t = fract(sin(dot(c + (x ? 7. : up ? 3. : 0.), vec2(12.99, 78.23))) * 43758.5), d = min(e.x, e.y), fw = fwidth(b.x) + fwidth(b.y), by = smoothstep(95., 30., dist);
    alb *= 1. + (t - .5) * .34 * by; alb *= 1. - .68 * uBlock.z * smoothstep(.042 + fw, .012, d) * by;
    vec2 k = smoothstep(.11, .0, e) * s * uBlock.z * by * .8; vec3 l = up ? vec3(k.x, 0., k.y) : x ? vec3(0., k.y, k.x) : vec3(k.x, k.y, 0.); l += (vec3(t, fract(t * 7.3), fract(t * 13.7)) - .5) * .09 * by; worn = vec3(l.x * vY.x + l.z * vY.y, l.y, -l.x * vY.y + l.z * vY.x);
  }
  if (uSign.x > 0.) {          /* light falls into the cut from one side: which way its walls lean comes from how its depth changes around this spot */
    vec3 q = vO * vU.xyx, u = where(q), dx = dFdx(vP), dy = dFdy(vP), a = cross(dy, N0), b = cross(N0, dx); vec2 ux = dFdx(u.xy), uy = dFdy(u.xy); float lod = max(0., log2(max(length(dFdx(q)), length(dFdy(q))) * 200.)), e = exp2(lod) * 1.3 / 1024., det = dot(dx, a), sg = det < 0. ? -1. : 1.;
    vec2 k = textureLod(uSigns, u.xy, lod).rg, g2 = vec2(textureLod(uSigns, u.xy + vec2(e, 0.), lod).r - textureLod(uSigns, u.xy - vec2(e, 0.), lod).r, textureLod(uSigns, u.xy + vec2(0., e), lod).r - textureLod(uSigns, u.xy - vec2(0., e), lod).r) * -uSign.y * u.z / (2. * e);
    if (max(length(ux), length(uy)) < .05) worn -= sg * (dot(g2, ux) * a + dot(g2, uy) * b) / max(abs(det), 1e-9) * smoothstep(70., 25., dist);
    float d = k.x * u.z * (.75 + .35 * fine.r); if (uSign.x < 1.5) alb = mix(alb, vec3(.34, .062, .026) * (.55 + .7 * g.tone) * (.8 + .4 * wide.r), clamp(k.y * u.z * (.62 + .9 * (fine.g - .3)), 0., .94)); alb *= 1. - .6 * d;
  }
  /* damp earth clings to the foot */
  alb *= 1. - uWear.w * .5 * smoothstep(.5, -.12, vL.y + (wide.g - .5) * .5);
  vec3 N = normalize(N0 + g.lean * uSkin.z + worn);
  float on = 0.;
  if (uSkin.w > 0.) { on = clamp(smoothstep(.34, .8, N0.y * .78 + (wide.g - .5) * .9 + (fine.r - .5) * .35 - (g.high - .5) * .35 + uSkin.w * .3), 0., 1.) * min(1., uSkin.w * 1.6) * (1. - 2. * max(vL.w, 0.)); alb = mix(alb, uOver * (.55 + .7 * fine.b + .35 * fine.r), on); N = normalize(mix(N, N0 + vec3(fine.r - .5, 0., fine.g - .5) * .5, on * .6)); }
  float sn = uTerr.x * smoothstep(.15, .62, N0.y + (wide.g - .5) * .5 + (g.high - .5) * .4);
  if (uTerr.x < .95) sn *= smoothstep(.45, .8, wide.g * .6 + N0.y * .5);
  alb = mix(alb, uSnowC, sn); N = normalize(mix(N, N0, sn * .7));
  float sh = shadowOn(vP, N0), ao = (.62 + .38 * clamp(N.y * .5 + .6, 0., 1.)) * mix(.55 + .45 * smoothstep(.1, .6, g.high), 1., max(sn, on * .5));
  vec3 c = light(alb, N, V, sh, ao, uMat.w, uMat.y * (1. - on) + sn * .1, (.22 + uMat.w) * min(1., .15 + 2.2 * max(alb.g, alb.r)));      /* dark stone in a cleft has no bright rim */
  if (uWear.y < 0.) { float h = smoothstep(.4, .14, g.high + (fine.r - .5) * .12) * smoothstep(.42, .6, wide.g * .8 + wide.a * .2 + .16 * smoothstep(1.2, .0, vL.y)); c += vec3(3.4, .74, .07) * h * (.75 + .25 * sin(uTime * 1.3 + vP.x + vP.z * 1.7)); c += vec3(.5, .1, .015) * smoothstep(.45, .66, wide.g) * smoothstep(.62, .3, g.high) * .35; }      /* still hot inside */
  o = vec4(fog(c, vP), 1.);
}`;
  /* Sprigs of leaves are cards that turn to face whoever looks at them, so none is ever seen from its edge.
     aAx: which way the top of the card points, and half its size in centimeters. An odd first number marks a long piece, a spray of needles
     or a strand of moss: it keeps most of its own direction. aNor.w below zero marks a card, and says what becomes of it as the plant melts into its light copy: -.5 it grows, -.3 it stays the same, -1 it shrinks away */
  const CARD = `
layout(location=3) in uvec4 aAx;
uniform vec4 uEye;       /* who looks: a place (w 1) or, for the sun, a direction (w 0) */
vec3 cX, cY; vec2 cK;    /* the card's two directions, and which corner this is */
vec3 card(vec3 c, float far){
  cK = fract(aUV * vec2(4., 3.)) * 2. - 1.; cK.y = -cK.y;
  vec3 a = vec3(aAx.xyz) / 127.5 - 1., D = normalize(uEye.xyz - c * uEye.w), h = fract(aPos * vec3(7.13, 5.71, 6.37)) - .5;
  bool lng = (aAx.x & 1u) == 1u;
  a = vec3(a.x * iB.x + a.z * iB.y, a.y, -a.x * iB.y + a.z * iB.x);
  if (!lng) D = normalize(D + h * .7);
  a = normalize(a - D * dot(a, D) * (lng ? .5 : 1.) + D.yzx * .002);
  cX = normalize(cross(a, D)); cY = a;
  float r = sin(uT * 1.9 + h.x * 40. + iA.x) * .05 * uSway.z * aCol.a;
  return c + ((cX * cK.x + cY * cK.y) + (cX * cK.y - cY * cK.x) * r) * float(aAx.w) * .01 * iA.w * mix(1., aNor.w < -.75 ? 0. : aNor.w < -.4 ? ${Math.pow(4, .44).toFixed(4)} : 1., far);
}
`;
  /* Leaves lie many layers deep, so each layer has to be cheap: light and haze are worked out at the corners of a sprig,
     where the smooth round shading of a crown loses nothing, and only the painted leaves and the shadows at every pixel */
  const leafV = melt => HEAD + VEGV + CARD + (melt ? MELT : '') + `
uniform vec3 uCam, uSunDir, uSunCol, uSkyAmb, uGndAmb, uFogCol, uFogSun;
uniform vec4 uFog, uMat, uShP; uniform mat4 uShM0, uShM1;
out vec3 vP; out vec4 vL; out vec2 vU; out vec3 vS0; out vec3 vS1;
/* centroid: a twig thinner than a pixel is measured where it is, not beside itself */
centroid out vec4 vC; centroid out vec3 vSun; centroid out vec4 vAmb; centroid out vec3 vBack; centroid out vec4 vFog;
void main(){
  float far = ${melt ? 'smoothstep(uBand.x, uBand.y, distance(uCam.xz, iA.xz))' : '0.'};
  vec3 c = placeAt(${melt ? 'mix(aPos, aMor, far)' : 'aPos'}); bool cd = aNor.w < -.25;
  vP = cd ? card(c, far) : c;
  vec3 N = normalize(vec3(aNor.x * iB.x + aNor.z * iB.y, aNor.y, -aNor.x * iB.y + aNor.z * iB.x));
  /* every sprig is a small round tuft: its edges face away from its middle */
  float up = N.y; if (cd) { vec3 k = cX * cK.x + cY * cK.y; up = k.y * .8 + (uCam.y - c.y) / distance(uCam, c) * .7 + .5; N = normalize(N + k * .5); }
  vec3 D = vP - uCam; float l = max(length(D), .001); D /= l;
  float leaf = aNor.w > .25 ? 0. : smoothstep(.0, .25, aCol.a), nl = dot(N, uSunDir), s = max(dot(D, uSunDir), 0.);
  vC = vec4(aCol.rgb * aCol.rgb * mix(vec3(1.), vec3(1. + iB.z * .5, 1. + iB.z * .12, 1. - iB.z * .3), uMat.z), aCol.a);
  vL = vec4(vP - iA.xyz, aNor.w); vU = aUV;
  vSun = uSunCol * max(nl, 0.);
  vAmb = vec4(mix(uGndAmb, uSkyAmb, N.y * .5 + .5) * (.62 + .38 * clamp(N.y * .5 + .6, 0., 1.)), up);
  vBack = uSunCol * leaf * uMat.w * (s * s * s * 1.1 + max(-nl, 0.) * .35);
  float hy = exp(-max(vP.y - uFog.y, 0.) * uFog.z), f = 1. - exp(-pow(l * uFog.x, 1.35) * (.3 + .9 * hy));
  vFog = vec4(mix(uFogCol, uFogSun, pow(s, 9.) * .62 + pow(s, 2.5) * .16), clamp(f * uFog.w, 0., 1.));
  /* leaves next to each other don't shade each other sharply: only what stands half a meter away does */
  vec3 q = (cd ? mix(vP, c, .5) : vP) + uSunDir * .5 * leaf;
  vS0 = (uShM0 * vec4(q + N * uShP.x * 1.8, 1.)).xyz; vS1 = (uShM1 * vec4(q + N * uShP.y * 1.8, 1.)).xyz;
  gl_Position = uVP * vec4(vP, 1.);
}`;
  const leafF = near => HEAD + `
uniform vec3 uCam, uSnowC;
uniform vec4 uTerr, uShP;
uniform sampler2D uNoise, uLeaf;       /* uLeaf: how light, how much leaf */
uniform sampler2DShadow uSh0, uSh1;
uniform float uSoft;       /* 1: a leaf's edge may cover part of a pixel */${near ? '\nuniform vec2 uNear;' : ''}
in vec3 vP; in vec4 vL; in vec2 vU; in vec3 vS0; in vec3 vS1; out vec4 o;
centroid in vec4 vC; centroid in vec3 vSun; centroid in vec4 vAmb; centroid in vec3 vBack; centroid in vec4 vFog;
${BARK}
float shade(){
  if (uShP.w < .5) return 1.;
  vec2 q = abs(vS0.xy - .5); float e = max(q.x, q.y), s0 = 1., w = 1.;
  if (e < .48 && vS0.z < 1.) { s0 = texture(uSh0, vS0); w = smoothstep(.36, .48, e); if (w <= 0.) return s0; }
  if (uShP.y <= 0.) return mix(s0, 1., w);
  q = abs(vS1.xy - .5); e = max(q.x, q.y);
  return mix(s0, e < .49 && vS1.z < 1. ? mix(texture(uSh1, vS1), 1., smoothstep(.38, .49, e)) : 1., w);
}
void main(){
  vec2 lf = texture(uLeaf, vU).rg;
  float cov = clamp((lf.g - .5) / max(fwidth(lf.g), .0001) + .5, 0., 1.);
  if (uSoft > .5) { if (cov < .06) discard; } else { if (lf.g < .5) discard; cov = 1.; }
${near ? `  /* branches in front of the face thin out so that nobody is blinded by a pine */
  if (vC.a > .07) {
    float keep = smoothstep(uNear.x, uNear.y, distance(uCam, vP)), d = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    if (uSoft > .5) { if (keep < 1.) cov = min(cov, keep + (d - .5) * .24); if (cov < .06) discard; } else if (keep < d) discard;
  }` : ''}
  vec3 alb = vL.w > .25 ? bark(vC.rgb, vL) : vC.rgb * (.5 + lf.r);
  float sn = 0.;
  if (uTerr.x > 0.) {   /* snow lies on top of the needles and between them. From below they are still green */
    float n = texture(uNoise, (vP.xz + vP.yy * vec2(.7, .3)) * .5).g - .5;
    sn = uTerr.x * (vL.w > .25 ? smoothstep(.15, .62, vAmb.w + n * .5) : smoothstep(.3, .75, lf.r + n * .9) * smoothstep(-.05, .5, vAmb.w));
    alb = mix(alb, uSnowC, sn);
  }
  float sh = shade();
  vec3 c = alb * (vSun * sh + vAmb.rgb + vBack * (.25 + .75 * sh) * (1. - sn));
  o = vec4(mix(max(c, 0.), vFog.rgb, clamp(vFog.a, 0., 1.)), cov);
}`;
  S.veg = [vegV(false), VEGF];
  S.leaf = [leafV(false), leafF(false)];
  /* the few plants right beside the hunter */
  S.leafNear = [leafV(false), leafF(true)];
  /* plants whose detail is changing. uBand: from and to, in meters. Over that stretch every vertex slides to its far
     position (aMor): most sprigs of leaves shrink away while a few grow, until the plant matches its light copy exactly.
     A mesh without far positions reads zeros there, so it shrinks into its root: that is how small plants leave */
  S.vegMelt = [vegV(true), VEGF];
  S.stone = [stoneV(false), STONEF];
  S.stoneMelt = [stoneV(true), STONEF];
  S.leafMelt = [leafV(true), leafF(false)];
  S.vegDepth = [HEAD + VEGV + `void main(){ gl_Position = uVP * vec4(place(), 1.); }`,
    HEAD + `void main(){}`];
  S.leafDepth = [HEAD + VEGV + CARD + `out vec2 vU; void main(){ vec3 c = place(); vU = aUV; gl_Position = uVP * vec4(aNor.w < -.25 ? card(c, 0.) : c, 1.); }`,
    HEAD + `uniform sampler2D uLeaf; in vec2 vU; void main(){ if (texture(uLeaf, vU).g < .5) discard; }`];

  /* Paints the grain of stone once at the start, one kind at a time (uKind). Every pattern repeats without a seam: what it is made of lives on a grid
     that closes on itself. The first step writes how high the stone is at each point (two bytes) and its tone, the second finds out which way it leans */
  const FULL = HEAD + `out vec2 vT; void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vT = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
  const PAINT = `float rnd(ivec2 c, ivec2 per, int s){ c = ((c % per) + per) % per; uint h = uint(c.x) * 0x9E3779B1u ^ uint(c.y) * 0x85EBCA77u ^ uint(s) * 0xC2B2AE3Du; h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15; return float(h >> 8) / 16777215.; }
float rnd(ivec2 c, int per, int s){ return rnd(c, ivec2(per), s); }
float soft(vec2 u, ivec2 per, int s){ vec2 p = u * vec2(per), i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.); ivec2 c = ivec2(i); return mix(mix(rnd(c, per, s), rnd(c + ivec2(1, 0), per, s), f.x), mix(rnd(c + ivec2(0, 1), per, s), rnd(c + ivec2(1, 1), per, s), f.x), f.y); }
/* n sizes of soft spots, each twice as fine as the one before and k times as strong */
float cloud(vec2 u, ivec2 per, int n, int s, float k){ float a = 1., v = 0., t = 0.; for (int i = 0; i < n; i++) { v += a * soft(u, per, s + i * 17); t += a; a *= k; per *= 2; } return v / t; }
float cloud(vec2 u, int per, int n, int s, float k){ return cloud(u, ivec2(per), n, s, k); }
vec2 stir(vec2 u, int per, int n, int s, float k){ return u + (vec2(cloud(u, per, n, s, .55), cloud(u, per, n, s + 7, .55)) - .5) * k; }
/* scattered points: how far the nearest is, how much farther the next, which one it is, and the way to it */
struct Cell { float d, gap; ivec2 id; vec2 to; };
Cell cells(vec2 u, int per, int s){ vec2 p = u * float(per), f = fract(p); ivec2 c = ivec2(floor(p)); Cell q = Cell(9., 0., ivec2(0), vec2(0.)); float b = 9.; for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { ivec2 g = c + ivec2(i, j); vec2 r = vec2(i, j) + vec2(rnd(g, per, s), rnd(g, per, s + 1)) - f; float d = length(r); if (d < q.d) { b = q.d; q.d = d; q.id = g; q.to = r; } else b = min(b, d); } q.gap = b - q.d; return q; }
/* a face that broke into tilted splinters */
float splinter(vec2 u, int per, int s){ Cell c = cells(u, per, s); vec2 k = vec2(rnd(c.id, per, s + 2), rnd(c.id, per, s + 3)) * 2. - 1.; return .5 + (rnd(c.id, per, s + 4) - .5) * .55 - dot(c.to, k) * .8; }
float crack(vec2 u, int per, int s, float w, float some){ return smoothstep(w, 0., cells(u, per, s).gap) * smoothstep(some, some + .1, cloud(u, per + 1, 3, s + 11, .5)); }
float pits(vec2 u, int per, int s, float share, float size){ Cell c = cells(u, per, s); float r = size * (.35 + .9 * rnd(c.id, per, s + 5)); return step(1. - share, rnd(c.id, per, s + 6)) * smoothstep(r, r * .3, c.d); }
/* a long wandering crease */
float crease(vec2 u, int per, int s, float w){ return smoothstep(w, 0., abs(cloud(u, per, 5, s, .5) - .5)); }
`;
  S.grain = [FULL, HEAD + `
in vec2 vT; out vec4 o; uniform float uKind;
${PAINT}void main(){
  vec2 u = vT, w = stir(u, 5, 5, 1, .13); float h, t;
  if (uKind < .5) {          /* weathered: lumpy, worn, with a few old cracks and crystals in it */
    float cr = crack(w, 2, 31, .05, .5), fold = crease(w, 3, 41, .035), g = cloud(u, 40, 4, 61, .72); Cell q = cells(u, 120, 81);
    h = .08 + .66 * cloud(w, 3, 7, 11, .6) + .2 * g + .1 * splinter(w, 7, 51) - .3 * cr - .13 * fold - .1 * pits(stir(u, 30, 2, 71, .03), 20, 73, .4, .36);
    t = .5 + (rnd(q.id, 120, 83) - .5) * .4 * step(.45, rnd(q.id, 120, 84)) + (cloud(w, 4, 6, 91, .6) - .5) * 1.1 - .28 * cr - .14 * fold;
  } else if (uKind < 1.5) {          /* broken: splinters of every size */
    vec2 v = stir(u, 16, 4, 205, .035); float a = splinter(w, 3, 211), b = splinter(v, 7, 221), c = splinter(v + .2, 16, 231), cr = crack(w, 3, 251, .045, .5);
    h = .02 + .4 * a + .27 * b + .13 * c + .28 * cloud(u, 12, 6, 241, .68) - .24 * cr;
    t = .5 + (a - .5) * .3 + (b - .5) * .36 + (c - .5) * .16 + (cloud(w, 5, 6, 261, .6) - .5) * .8 - .26 * cr;
  } else if (uKind < 2.5) {          /* in layers: thick beds and thin, each worn back by its own amount */
    float y = u.y + (cloud(u, 2, 4, 301, .5) - .5) * .07, b = y * 7. + .3 * sin(y * 18.85) + .22 * sin(y * 31.416 + 1.), i = floor(b), f = b - i, la = rnd(ivec2(int(i), 0), 7, 311), edge = smoothstep(.0, .07 + .1 * cloud(u, 9, 2, 313, .5), f) * smoothstep(1., .95, f); vec2 v = vec2(u.x, y);
    float thin = cloud(v, ivec2(2, 26), 3, 321, .62), cr = crack(vec2(w.x, w.y), 3, 331, .05, .52);
    h = .06 + .2 * la + .2 * edge + .3 * thin + .24 * cloud(w, 6, 6, 351, .62) + .08 * cloud(u, 64, 2, 361, .6) - .22 * cr;
    t = .5 + (la - .5) * .42 + (thin - .5) * .7 + (cloud(w, 4, 6, 371, .6) - .5) * .6 - .2 * (1. - edge) - .2 * cr;
  } else {          /* pitted: a stone full of holes, as lava leaves it and as rain eats it */
    vec2 v = stir(u, 26, 3, 405, .03); float p1 = pits(v, 13, 441, .42, .42), cr = crack(w, 2, 401, .045, .5);
    h = .14 + .56 * cloud(w, 3, 7, 421, .6) + .2 * cloud(u, 44, 4, 431, .7) - .26 * p1 - .18 * pits(v, 29, 451, .45, .44) - .1 * pits(u, 62, 461, .5, .42) - .24 * cr;
    t = .5 + (cloud(w, 4, 6, 471, .6) - .5) * 1.2 - .26 * p1 - .2 * cr;
  }
  h = clamp(h, 0., .9999) * 255.; o = vec4(floor(h) / 255., fract(h), clamp(t, 0., 1.), 1.);
}`];
  S.grainLean = [FULL, HEAD + `
in vec2 vT; out vec4 o; uniform sampler2D uTex; uniform float uDeep;
float at(ivec2 p, int n){ vec4 c = texelFetch(uTex, (p + n) % n, 0); return c.r + c.g / 255.; }
void main(){
  int n = textureSize(uTex, 0).x; ivec2 p = ivec2(gl_FragCoord.xy); float h = at(p, n), k = uDeep * float(n) * .5;
  vec3 v = normalize(vec3((at(p - ivec2(1, 0), n) - at(p + ivec2(1, 0), n)) * k, (at(p - ivec2(0, 1), n) - at(p + ivec2(0, 1), n)) * k, 1.)); o = vec4(v.xy * .5 + .5, h, texelFetch(uTex, p, 0).b);
}`];

  /* ---------------- grass, wrapped around the camera ---------------- */
  S.grass = [HEAD + ENV + HGT + GROUND + `
layout(location=0) in vec3 aPos;     /* blade: side, height 0..1, lean */
layout(location=1) in vec4 aNor;
layout(location=4) in vec4 iA;       /* x z in the tile, threshold, height */
uniform mat4 uVP;
uniform vec4 uSway;
uniform vec4 uGrass;                 /* tile size, height, width, sparseness */
uniform vec3 uTip;
out vec3 vP; out vec3 vN; out vec3 vC; out float vH;
void main(){
  float G = uGrass.x;
  vec2 w = iA.xy * G; w += floor((uCam.xz - w) / G + .5) * G;
  vec2 rel = w - uCam.xz;
  float d = length(rel);
  vec4 sp = textureLod(uSplat, w * uHp.z + .5, 0.);
  float own = mix(.5, 1., fract(iA.z * 57.31 + iA.w * 23.7)), keep = step(iA.z, sp.a) * smoothstep(0., .2, own - d / (G * .5));
  if (keep <= .01) { gl_Position = vec4(2., 2., 2., 1.); vP = vec3(0.); vN = vP; vC = vP; vH = 0.; return; }
  float y = hAt(w);
  float a = iA.z * 91.7, ca = cos(a), sa = sin(a);
  float hgt = uGrass.y * iA.w * keep * (.55 + .45 * sp.a);
  vec3 p = vec3(aPos.x * uGrass.z, aPos.y * hgt, aPos.z * uGrass.z * 1.4);
  p.xz = vec2(p.x * ca + p.z * sa, -p.x * sa + p.z * ca);
  float bend = aPos.y * aPos.y;
  float g = texture(uNoise, w * .012 - uSway.xy * uTime * .035).r;
  float sw = (.25 + smoothstep(.35, .75, g) * 1.5) * uSway.z;
  p.xz += uSway.xy * bend * hgt * sw * .55;
  p.xz += vec2(sin(uTime * 3.1 + w.x * 2.), cos(uTime * 2.7 + w.y * 2.)) * bend * .025 * (1. + uSway.z);
  p.xz += rel / max(d, .05) * bend * hgt * smoothstep(1.1, .25, d) * .9;
  p.y -= bend * hgt * sw * .12;
  vP = vec3(w.x, y - .03, w.y) + p;
  vN = normalize(vec3(sa * .5 + (iA.z - .5) * .6, 1., ca * .5 + (iA.w - .8) * .6));
  vec3 base = grassCol(w);
  vC = mix(base * .62, mix(base * 1.2, uTip, .12 + .5 * fract(iA.z * 17.)), aPos.y);
  vH = aPos.y;
  gl_Position = uVP * vec4(vP, 1.);
}`,
  HEAD + ENV + `
in vec3 vP; in vec3 vN; in vec3 vC; in float vH; out vec4 o;
void main(){
  vec3 N = normalize(vN), V = normalize(uCam - vP);
  float sh = shadowAt(vP, vec3(0., 1., 0.));
  vec3 c = light(vC, N, V, sh, .5 + .5 * vH, .75 * vH, .0, .1);
  o = vec4(fog(c, vP), 1.);
}`];

  /* ---------------- animals, hunters, weapons, props ---------------- */
  const SKINV = `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNor;
layout(location=2) in vec4 aCol;
layout(location=3) in uvec4 aBon;   /* bone a, bone b, weight b, material */
uniform mat4 uVP;
uniform vec4 uB[96];
vec3 sk(vec3 p, int b){ vec4 P = vec4(p, 1.); return vec3(dot(uB[b], P), dot(uB[b+1], P), dot(uB[b+2], P)); }
vec3 sn(vec3 p, int b){ return vec3(dot(uB[b].xyz, p), dot(uB[b+1].xyz, p), dot(uB[b+2].xyz, p)); }
`;
  S.skin = [HEAD + SKINV + `
out vec3 vP; out vec3 vN; out vec4 vC; out vec3 vO; flat out int vM;
void main(){
  int a = int(aBon.x) * 3, b = int(aBon.y) * 3; float w = float(aBon.z) / 255.;
  vP = mix(sk(aPos, a), sk(aPos, b), w);
  vN = mix(sn(aNor.xyz, a), sn(aNor.xyz, b), w);
  vC = aCol; vO = aPos; vM = int(aBon.w);
  gl_Position = uVP * vec4(vP, 1.);
}`,
  HEAD + ENV + `
uniform vec4 uTint;     /* rgb multiply, flash */
uniform vec4 uGlow;     /* rgb, amount: for material 2 */
uniform float uFade;
in vec3 vP; in vec3 vN; in vec4 vC; in vec3 vO; flat in int vM; out vec4 o;
void main(){
  vec3 N = normalize(vN), V = normalize(uCam - vP);
  if (dot(N, V) < -.35) N = -N;
  vec3 alb = vC.rgb * vC.rgb * uTint.rgb;
  float spec = .02, rim = .1 + .35 * max(alb.r, max(alb.g, alb.b)), trans = 0.;
  if (vM == 0) {                       /* fur, feathers, cloth */
    float n = texture(uNoise, vec2(vO.z * .9 + vO.y * .4, vO.y * 1.9 + vO.x * 1.4)).b;
    float m = texture(uNoise, vec2(vO.z * .7, vO.y * .9 + vO.x * .5)).r;
    alb *= .66 + .42 * n + .26 * m;
  } else if (vM == 1) {                /* wood, horn */
    float n = texture(uNoise, vec2(vO.x * 9. + vO.y * 9., vO.z * 1.1)).r;
    alb *= .7 + .6 * n; spec = .22; rim = .25;
  } else if (vM == 3) { spec = .95; rim = .5; }   /* metal */
  else if (vM == 4) { spec = .35; rim = .3; }     /* polymer, eyes */
  else if (vM == 5) { alb = uGlow.rgb * vC.rgb * (.8 + .3 * texture(uNoise, vec2(vO.x * 3., vO.y * 3. + vO.z)).b); }  /* hunter's vest and cap */
  float sh = shadowAt(vP, N);
  vec3 c = light(alb, N, V, sh, .55 + .45 * clamp(N.y * .5 + .7, 0., 1.), trans, spec, rim);
  if (vM == 3) {
    vec3 r = reflect(-V, N);
    c = c * .72 + mix(uGndAmb, uSkyAmb, smoothstep(-.3, .6, r.y)) * alb * .95;
  }
  if (vM == 2) c = c * .3 + alb * 1.2 + uGlow.rgb * uGlow.a * (.65 + .35 * sin(uTime * 2.4 + vO.y * 6.));
  c = mix(c, vec3(1.6, 1.5, 1.35), uTint.a);
  o = vec4(fog(c, vP), uFade);
}`];
  S.skinDepth = [HEAD + SKINV + `
void main(){
  int a = int(aBon.x) * 3, b = int(aBon.y) * 3; float w = float(aBon.z) / 255.;
  gl_Position = uVP * vec4(mix(sk(aPos, a), sk(aPos, b), w), 1.);
}`, HEAD + `void main(){}`];

  /* ---------------- what weapons and hunters are made of ----------------
     Seven small pictures, painted once by the graphics chip, hold the weave of cloth, the pores of leather and so on. Like those of stone: rg is the way
     the surface leans, b how high it lies, a its tone. 0 wood (grain along v), 1 twill, 2 leather, 3 metal, 4 chequering, 5 knitting, 6 carbon; 7, scrolls, comes from gear.js */
  S.weave = [FULL, HEAD + `
in vec2 vT; out vec4 o; uniform float uKind;
${PAINT}
void main(){
  vec2 u = vT; float h, t;
  if (uKind < .5) {
    vec2 w = vec2(u.x + (cloud(u, ivec2(2, 3), 3, 1, .5) - .5) * .2, u.y); float r = w.x * 7. + (cloud(u, ivec2(2, 2), 4, 11, .5) - .5) * 5.5, f = fract(r), ring = smoothstep(0., .8, f) * smoothstep(1., .94, f);
    float streak = cloud(w, ivec2(34, 2), 3, 21, .62), pore = smoothstep(.58, .74, cloud(w, ivec2(112, 9), 2, 31, .6)) * (.35 + .65 * ring), curl = cloud(u, ivec2(1, 9), 3, 41, .5);
    h = .62 - .4 * pore - .08 * ring + .1 * (streak - .5); t = .54 + (.45 - ring) * .46 + (streak - .5) * .7 - pore * .26 + (curl - .5) * .34;
  } else if (uKind < 1.5) {
    vec2 p = u * 48., f = fract(p); ivec2 c = ivec2(floor(p)); bool over = ((c.x + c.y) & 3) < 2; float a = over ? f.x : f.y, e = float((c.x + c.y) & 1), b = (over ? f.y : f.x) * .5 + e * .5; if (!over) b = 1. - b;
    float id = over ? rnd(ivec2(c.x, 0), 48, 3) : rnd(ivec2(0, c.y), 48, 4);
    h = .18 + (.34 + .36 * sin(3.1416 * clamp(b, 0., 1.))) * (1. - pow(abs(a * 2. - 1.), 2.4)) + (cloud(u, 64, 2, 7, .6) - .5) * .3; t = .42 + .24 * h + (id - .5) * .22 + (cloud(u, 5, 5, 9, .6) - .5) * .7;
  } else if (uKind < 2.5) {
    vec2 v = stir(u, 20, 3, 3, .03); Cell q = cells(v, 34, 5), g = cells(stir(u, 7, 3, 13, .07), 9, 19); float fold = smoothstep(.07, .0, g.gap);
    h = .3 + .5 * smoothstep(.02, .34, q.gap) + (cloud(u, 30, 4, 23, .6) - .5) * .4 - .28 * fold; t = .5 + (cloud(u, 4, 6, 29, .62) - .5) * 1.25 - .16 * smoothstep(.12, .0, q.gap) - .12 * fold;
  } else if (uKind < 3.5) {
    float b = cloud(u, ivec2(3, 150), 2, 1, .6), c = 0.; for (int i = 0; i < 7; i++) { float a = float(i - 3), q = u.y * 2. + u.x * a + rnd(ivec2(i, 1), 97, 5) + (cloud(u, 2, 2, 51 + i, .5) - .5) * .25, d = abs(fract(q) - .5) / sqrt(4. + a * a); c += smoothstep(.0016, .0004, d) * smoothstep(.5, .62, cloud(u, 5, 2, 61 + i, .5)); }
    h = .55 + (b - .5) * .3 + (cloud(u, 60, 3, 7, .6) - .5) * .3 - .22 * min(c, 1.); t = .5 + (cloud(u, 3, 6, 17, .58) - .5) * 1.3 + (b - .5) * .25 + .2 * min(c, 1.);
  } else if (uKind < 4.5) {
    vec2 q = abs(fract(vec2(u.x + u.y, u.x - u.y) * 12.) - .5) * 2.; h = pow(1. - max(q.x, q.y), .8); t = .3 + .55 * h + (cloud(u, 8, 3, 3, .6) - .5) * .3;
  } else if (uKind < 5.5) {
    vec2 p = vec2(u.x * 14., u.y * 20.); float x = fract(p.x) - .5, y = p.y + abs(x) * 1.7, f = fract(y) * 2. - 1., g = 1. - pow(abs(abs(x) * 4. - 1.), 2.6); ivec2 c = ivec2(floor(p.x), floor(y));
    h = .1 + .7 * max(0., g) * (1. - f * f) + (cloud(u, 64, 2, 5, .6) - .5) * .25; t = .34 + .34 * h + (rnd(c, ivec2(14, 20), 7) - .5) * .18 + (cloud(u, 4, 4, 9, .6) - .5) * .4;
  } else {
    vec2 p = u * 16., f = fract(p); ivec2 c = ivec2(floor(p)); bool over = ((c.x + c.y) & 3) < 2; float a = over ? f.x : f.y, l = over ? f.y : f.x, fib = over ? cloud(u, ivec2(190, 4), 2, 3, .6) : cloud(u, ivec2(4, 190), 2, 4, .6);
    h = .3 + .5 * (1. - pow(abs(a * 2. - 1.), 3.)) + (fib - .5) * .18; t = (over ? .74 : .3) + (fib - .5) * .3;
  }
  h = clamp(h, 0., .9999) * 255.; o = vec4(floor(h) / 255., fract(h), clamp(t, 0., 1.), 1.);
}`];
  /* uLook, for each weapon: [1 if its wood grows along y (a bow), 0 along z; gloss; how many chequered fields; how dark the figure of the wood is],
     two chequered fields [z from, to, y from, to], an emblem [z, y, half its size, which one], a plate with scrolls [z, y, half its length, half its height], the metal of the emblem */
  S.gear = [HEAD + SKINV + `
out vec3 vP; out vec3 vN; out vec4 vC; out vec3 vO; out vec3 vM; out vec3 vX; out vec3 vY; out float vK; flat out int vI;
void main(){
  int a = int(aBon.x) * 3, b = int(aBon.y) * 3; float w = float(aBon.z) / 255.;
  vP = mix(sk(aPos, a), sk(aPos, b), w); vN = mix(sn(aNor.xyz, a), sn(aNor.xyz, b), w);
  vX = mix(vec3(uB[a].x, uB[a+1].x, uB[a+2].x), vec3(uB[b].x, uB[b+1].x, uB[b+2].x), w); vY = mix(vec3(uB[a].y, uB[a+1].y, uB[a+2].y), vec3(uB[b].y, uB[b+1].y, uB[b+2].y), w);
  vC = aCol; vO = aPos; vM = aNor.xyz; vK = max(aNor.w, 0.) * 2.; vI = int(aBon.w);
  gl_Position = uVP * vec4(vP, 1.);
}`,
  HEAD + ENV + `
uniform vec4 uTint;     /* rgb multiply, flash */
uniform vec4 uGlow;     /* rgb, amount: what glows; for hunters the colour of their party */
uniform float uFade;
uniform sampler2DArray uWeave; uniform sampler2D uMarks; uniform vec4 uLook[6];
in vec3 vP; in vec3 vN; in vec4 vC; in vec3 vO; in vec3 vM; in vec3 vX; in vec3 vY; in float vK; flat in int vI; out vec4 o;
/* 0 cloth, 1 wood, 2 what glows, 3 steel, 4 polymer, 5 cloth in the party's colour, 6 leather, 7 skin, 8 brass and gold, 9 ice and crystal, 10 engraved metal,
   11 glass, 12 rubber, 13 knitted, 14 chequered flannel, 15 camouflage, 16 hair, 17 horn and ivory, 18 carbon, 19 feathers */
const vec4 MA[20] = vec4[20](      /* which picture, how often it repeats on a meter, how deep, how strong its tone */
  vec4(1., 15., 1., .8), vec4(0., 9., .55, 1.), vec4(3., 5., 0., .2), vec4(3., 5., .3, .45), vec4(2., 18., .3, .25), vec4(1., 15., 1., .8), vec4(2., 12., 1.15, .9), vec4(2., 26., .2, .3), vec4(3., 6., .25, .35), vec4(2., 6., .5, 1.),
  vec4(3., 5., .2, .3), vec4(3., 3., 0., 0.), vec4(2., 30., .6, .35), vec4(5., 9., 1.5, .8), vec4(1., 15., .9, .6), vec4(1., 15., .9, .7), vec4(0., 40., 1.1, 1.), vec4(0., 7., .16, .5), vec4(6., 11., .5, .9), vec4(0., 30., .3, .35));
const vec4 MB[20] = vec4[20](      /* rough, metal, lacquer, a soft edge of light as on wool */
  vec4(.95, 0., 0., .3), vec4(.46, 0., .75, 0.), vec4(.5, 0., 0., 0.), vec4(.3, 1., 0., 0.), vec4(.52, 0., .12, 0.), vec4(.95, 0., 0., .3), vec4(.58, 0., .14, .04), vec4(.55, 0., 0., .06), vec4(.2, 1., 0., 0.), vec4(.12, 0., .9, .5),
  vec4(.26, 1., 0., 0.), vec4(.05, 0., 1., 0.), vec4(.85, 0., 0., .08), vec4(1., 0., 0., .4), vec4(.95, 0., 0., .35), vec4(.95, 0., 0., .25), vec4(.5, 0., .1, .2), vec4(.36, 0., .6, .05), vec4(.4, .15, .9, 0.), vec4(.7, 0., 0., .2));
/* what a shiny surface mirrors. In the armory a dark room with two soft lamps, outside the sky, the haze and the ground */
vec3 around(vec3 r, float ro){
  if (uVeil < 0.) {
    vec3 c = mix(vec3(.1, .09, .085), vec3(.34, .37, .43), smoothstep(-.5, .9, r.y)); float w = .05 + ro * .55, a = r.y * .8 + r.x * .25 - .46, b = r.x * .75 - r.y * .15 - .62;
    return c + vec3(2.3, 2.2, 2.05) * smoothstep(w, -w, abs(a) - .17) * (1. - .55 * ro) + vec3(.75, .95, 1.25) * smoothstep(w, -w, abs(b) - .1) * (1. - .5 * ro);
  }
  float w = .07 + ro * .85, s = max(dot(r, uSunDir), 0.); vec3 sky = mix(horizon(r), uSkyAmb * 1.5, smoothstep(.02, .55 + ro * .3, r.y)), gnd = uGndAmb * .8 + uSunCol * .05;
  return mix(gnd, sky, smoothstep(-w, w, r.y + .03)) + uSunCol * (pow(s, mix(90., 5., ro)) * mix(1.2, .1, ro));
}
float ggx(float nh, float nl, float nv, float ro){ float a = ro * ro, a2 = a * a, d = nh * nh * (a2 - 1.) + 1., k = a * .5 + .03; return a2 / (3.1416 * d * d) * .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k)); }
void main(){
  vec3 N0 = normalize(vN), V = normalize(uCam - vP), M0 = normalize(vM); if (dot(N0, V) < -.35) N0 = -N0;
  int m = min(vI, 19); vec4 A = MA[m], B = MB[m]; bool wood = m == 1 || m == 16 || m == 17 || m == 19, up = uLook[0].x > .5 || m == 16;
  vec3 k = wood ? up ? vec3(A.y, A.y * (m == 16 ? .09 : .22), A.y) : vec3(A.y, A.y, A.y * .22) : vec3(A.y), q = vO * k * (uLook[3].z < 0. ? 1.7 : 1.), w = M0 * M0; w *= w; w /= w.x + w.y + w.z; bool turn = wood && !up;
  vec4 tx = texture(uWeave, vec3(turn ? q.yz : q.zy, A.x)), ty = texture(uWeave, vec3(q.xz + .37, A.x)), tz = texture(uWeave, vec3(q.xy + .71, A.x)); vec2 a = tx.rg * 2. - 1., b = ty.rg * 2. - 1., c2 = tz.rg * 2. - 1.;
  vec3 lean = ((turn ? vec3(0., a.x, a.y) : vec3(0., a.y, a.x)) * w.x + vec3(b.x, 0., b.y) * w.y + vec3(c2, 0.) * w.z) * A.z; float high = tx.b * w.x + ty.b * w.y + tz.b * w.z, tone = tx.a * w.x + ty.a * w.y + tz.a * w.z;
  vec3 alb = vC.rgb * vC.rgb * uTint.rgb; float ro = B.x, metal = B.y, coat = B.z, ao = vC.a, glow = 0.; vec3 wide = texture(uNoise, vO.zy * 1.7 + vO.xx * 1.3).rgb;
  if (m == 1) {
    float dark = min(uLook[0].w, 1.); if (uLook[0].w > 1.3) alb = mix(alb, vec3(.016, .011, .008), .94 * smoothstep(.5, .64, .5 + .5 * sin(vO.z * 84. + (wide.r - .5) * 11. + sin(vO.y * 52.) * 1.3) - .5 * abs(vO.y + .012) / .11 * step(.0, vO.z) + (wide.g - .5) * .3));
    alb *= mix(vec3(1.), mix(vec3(.3, .22, .17), vec3(1.42, 1.34, 1.22), smoothstep(.1, .95, tone)), .55 + .45 * dark); coat *= .35 + .65 * uLook[0].y; ro = mix(.75, ro, uLook[0].y);
    /* chequering: two fields with slanted ends and a fine line around them */
    for (int i = 1; i < 3; i++) if (float(i) <= uLook[0].z) {
      vec4 f = uLook[i]; vec2 P = vec2(vO.z, vO.y), mid = vec2(f.x + f.y, f.z + f.w) * .5, h = vec2(f.y - f.x, f.w - f.z) * .5, d = abs(P - mid); d.x += d.y * .55 - h.y * .28; float e = max(d.x - h.x, d.y - h.y), px = fwidth(e) + 1e-5, in0 = smoothstep(px, -px, e) * smoothstep(.35, .7, abs(M0.x) + .25) * step(abs(vO.x), .0285);
      vec2 cu = P * vec2(15., 24.); vec4 ch = textureGrad(uWeave, vec3(cu, 4.), dFdx(cu), dFdy(cu)); vec2 cl = ch.rg * 2. - 1.; lean = mix(lean, vec3(0., cl.y, cl.x) * 1.5, in0); alb *= mix(1., .42 + .72 * ch.b, in0); ro = mix(ro, .7, in0); coat *= 1. - .8 * in0;
      float line = smoothstep(.0011 + px, .0004, abs(e - .0012)) * step(.3, abs(M0.x)); alb *= 1. - .55 * line;
    }
  } else if (m == 14) {          /* flannel: broad bands of two colours over each other */
    /* the bands run along a sleeve, a leg or the trunk, and round it */
    vec2 P = up ? vO.xz : vec2(vO.x, -vO.y); float R = .046, l = up ? vO.y : vO.z; if (up) { float y = 1.43 - vO.y, cx = .21 + y * .15; if (abs(vO.x) > cx - .07 && y > -.06) P -= vec2(sign(vO.x) * cx, max(y, 0.) * .13); else R = .17; }
    vec2 p = vec2(l, atan(P.x, P.y) * R) / .078, f = abs(fract(p) - .5) * 2., e = min(fwidth(p), .2) * 2. + .02; vec2 s = smoothstep(.5 - e, .5 + e, f); alb = mix(alb, vec3(.016, .015, .017), (s.x + s.y) * .47) * (.62 + .76 * tone);
  } else if (m == 15) {          /* camouflage: three tones in soft patches */
    float n1 = texture(uNoise, vO.yz * vec2(1.3, 1.9) + vO.xx * 1.5).r, n2 = texture(uNoise, vO.zy * vec2(2.1, 1.5) + vO.xx * 2.1 + .4).g, e = .012; alb = mix(alb, alb * vec3(.42, .46, .36), smoothstep(.52 - e, .52 + e, n1)); alb = mix(alb, vec3(.3, .25, .15), smoothstep(.6 - e, .6 + e, n2) * .8); alb *= .62 + .76 * tone;
  } else if (m == 17) alb *= mix(vec3(.62, .5, .36), vec3(1.12, 1.1, 1.06), smoothstep(.15, .8, tone * .7 + wide.r * .3));
  else alb *= 1. + (tone - .5) * 2. * A.w * .5;
  if (m == 4 && uLook[0].w > 1.5 && alb.g > .06) {          /* camouflage painted on: woods, or snow */
    bool snow = uLook[0].w > 2.5; float n1 = texture(uNoise, vO.yz * vec2(1.7, 2.3) + vO.xx * 1.5).r, n2 = texture(uNoise, vO.zy * vec2(2.9, 2.1) + vO.xx * 2.1 + .4).g, e = .008; alb = mix(alb, snow ? vec3(.2, .26, .32) : vec3(.05, .065, .03), smoothstep(.53 - e, .53 + e, n1)); alb = mix(alb, snow ? vec3(.44, .5, .56) : vec3(.15, .105, .055), smoothstep(.59 - e, .59 + e, n2));
  }
  if (m == 5 || m == 13 && min(vC.r, vC.g) > .99) alb = uGlow.rgb * vC.rgb * (.7 + .6 * tone);
  if (m == 3 || m == 8 || m == 10) { ro = clamp(ro + (tone - .5) * .22 + (wide.b - .5) * .05, .1, 1.); }
  /* worn edges: the finish is gone and what lies under it shows */
  if (vK > 0.) { float e = vK * smoothstep(.28, .62, tone * .6 + wide.g * .5); if (metal > .5) { alb = mix(alb, max(alb * 2.2, vec3(.34, .33, .32)), e); ro = mix(ro, .24, e * .6); } else alb = mix(alb, alb * 1.9 + .012, e * .7); }
  /* scrolls cut into a plate, and an emblem let into wood or steel */
  /* plain steel under the scrolls is hardened in charcoal, which leaves clouds of blue, brown and straw on it */
  if (m == 10) { float q = max(vC.r, max(vC.g, vC.b)), e = smoothstep(.22, .06, (q - min(vC.r, min(vC.g, vC.b))) / max(q, .01)); vec2 h = vO.zy * 2.7 + vO.xx * 1.9; float a1 = texture(uNoise, h).r, a2 = texture(uNoise, h * 2.3 + .4).g; alb = mix(alb, alb * mix(mix(vec3(.42, .46, .72), vec3(.66, .5, .5), smoothstep(.42, .58, a1)), vec3(.95, .78, .5), smoothstep(.56, .68, a2)), .8 * e); }
  if (m == 10) { vec4 f = uLook[4]; vec2 P = vec2(vO.z, vO.y), d = abs(P - f.xy) - f.zw; float e = max(d.x, d.y), px = fwidth(e) + 1e-5, in0 = smoothstep(px, -px, e + .0016) * smoothstep(.6, .85, abs(M0.x)), line = smoothstep(.0007 + px, .0002, abs(e + .0006)) * step(.6, abs(M0.x)); vec2 su = (P - f.xy) * 17.; vec4 sc = textureGrad(uWeave, vec3(su, 7.), dFdx(su), dFdy(su)); vec2 cl = sc.rg * 2. - 1.; lean = mix(lean, vec3(0., cl.y, cl.x) * 1.3, in0); alb *= 1. - .72 * in0 * smoothstep(.62, .2, sc.b); alb *= 1. - .6 * line; ro = mix(ro, .42, in0 * smoothstep(.62, .2, sc.b)); }
  if (uLook[3].z > 0. && abs(M0.x) > .5 && (m == 1 || m == 4 || m == 3 || m == 17)) { vec4 f = uLook[3]; vec2 P = vec2(vO.z - f.x, f.y - vO.y) / f.z * .5 + .5; if (all(greaterThan(P, vec2(.01))) && all(lessThan(P, vec2(.99)))) { vec2 cell = vec2(mod(f.w, 4.), floor(f.w / 4.)), g = (P + cell) * .25; vec2 dx = dFdx(vO.zy) / f.z * .125 * vec2(1., -1.), dy = dFdy(vO.zy) / f.z * .125 * vec2(1., -1.); float in0 = smoothstep(.4, .6, textureGrad(uMarks, g, dx, dy).r), px = .0012, l = textureGrad(uMarks, g + vec2(px, 0.), dx, dy).r - textureGrad(uMarks, g - vec2(px, 0.), dx, dy).r, n = textureGrad(uMarks, g + vec2(0., px), dx, dy).r - textureGrad(uMarks, g - vec2(0., px), dx, dy).r;
    vec3 gold = uLook[5].rgb; alb = mix(alb, gold * (.8 + .4 * tone), in0); metal = mix(metal, uLook[5].a, in0); ro = mix(ro, .24, in0); coat *= 1. - in0; lean = mix(lean, vec3(0.), in0) + vec3(0., n, -l) * .5; } }
  vec3 X = normalize(vX), Y = normalize(vY), Z = cross(X, Y), N = normalize(N0 + X * lean.x + Y * lean.y + Z * lean.z);
  float nv = max(dot(N, V), .02), nl = dot(N, uSunDir), sh = shadowAt(vP, N0), cave = mix(.35, 1., ao) * mix(.72, 1., smoothstep(.0, .45, high)); vec3 amb = mix(uGndAmb, uSkyAmb, N.y * .5 + .5), H = normalize(uSunDir + V); float nh = max(dot(N, H), 0.), vh = max(dot(V, H), 0.);
  /* light that sinks in and comes out again, redder, where skin turns away from the sun */
  vec3 lit = m == 7 ? vec3(max(nl * .75 + .25, 0.), max(nl * .88 + .12, 0.), max(nl, 0.)) : vec3(max(nl, 0.));
  vec3 c = alb * (1. - metal) * (uSunCol * lit * sh * mix(.6, 1., ao) + amb * cave);
  vec3 F0 = mix(vec3(.04), alb, metal), F = F0 + (1. - F0) * pow(1. - vh, 5.);
  c += uSunCol * F * min(ggx(nh, max(nl, 0.), nv, max(ro, .12)), 3.) * max(nl, 0.) * sh * mix(.5, 1., ao);
  vec3 r = reflect(-V, N), Fe = F0 + (max(vec3(1. - ro), F0) - F0) * pow(1. - nv, 5.); c += around(r, ro) * Fe * mix(.25, 1., ao) * (metal > .5 ? uVeil < 0. ? .95 : .55 : .7);
  if (coat > 0.) { vec3 N1 = normalize(mix(N, N0, .7)), r1 = reflect(-V, N1); float n1 = max(dot(N1, V), .02), f1 = .04 + .96 * pow(1. - n1, 5.); c = c * (1. - f1 * coat) + coat * (around(r1, .16) * f1 * mix(.3, 1., ao) + uSunCol * .05 * ggx(max(dot(N1, H), 0.), max(dot(N1, uSunDir), 0.), n1, .2) * max(dot(N1, uSunDir), 0.) * sh); }
  if (B.w > 0.) c += B.w * pow(1. - nv, 3.) * (alb * .6 + .05) * (uSkyAmb + uSunCol * .35 * sh * max(0., nl + .4)) * ao;
  if (m == 11) { float f = .05 + .95 * pow(1. - nv, 4.); c = vec3(.006, .01, .016) + around(r, .04) * f * vec3(1.) + vec3(.1, .05, .22) * pow(nv, 3.) * .5 + vec3(.02, .1, .07) * pow(1. - nv, 2.); }
  if (m == 9) c += alb * (.1 + .4 * pow(1. - nv, 2.)) * (uSkyAmb + uSunCol * .2) * (.3 + 1.1 * tone) + uGlow.rgb * uGlow.a * .12 * (.6 + .4 * sin(uTime * 2. + vO.y * 9.));
  if (m == 2) c = c * .3 + alb * 1.2 + uGlow.rgb * uGlow.a * (.65 + .35 * sin(uTime * 2.4 + vO.y * 6.));
  c = mix(c, vec3(1.6, 1.5, 1.35), uTint.a);
  o = vec4(fog(c, vP), uFade);
}`];

  /* x-ray view for the shot report and the field guide */
  S.xray = [S.skin[0], HEAD + `
uniform vec3 uCam; uniform vec4 uTint; uniform float uMode;
in vec3 vP; in vec3 vN; in vec4 vC; in vec3 vO; flat in int vM; out vec4 o;
void main(){
  vec3 N = normalize(vN), V = normalize(uCam - vP);
  float f = 1. - abs(dot(N, V));
  if (uMode < .5) { float a = .085 + pow(f, 2.2) * .85; o = vec4(uTint.rgb * a, a * .35); }
  else { float d = .45 + .55 * max(dot(N, normalize(vec3(.3, .8, .4))), 0.), a = uMode > 1.5 ? .84 : 1.; o = vec4(uTint.rgb * (d + pow(f, 3.) * .7) * a, a); }
}`];

  /* ---------------- sky ---------------- */
  const SKYF = `
uniform vec3 uSkyTop, uSkyMid;
uniform vec4 uSkyP;     /* band, sun disc, stars, aurora */
uniform vec4 uCloud;    /* cover, amount, scale, speed */
uniform vec3 uCloudLit, uCloudDark;
vec3 skyBase(vec3 d){
  float y = max(d.y, 0.), s = max(dot(d, uSunDir), 0.);
  vec3 c = mix(horizon(d), uSkyMid, 1. - exp(-y * uSkyP.x));
  c = mix(c, uSkyTop, smoothstep(.1, .85, y));
  c += uSunCol * (pow(s, 60.) * .1 + pow(s, 8.) * .035);
  return c;
}
vec3 skyFull(vec3 d){
  float s = max(dot(d, uSunDir), 0.);
  vec3 c = skyBase(d);
  if (uSkyP.z > 0. && d.y > 0.) {
    vec2 q = d.xz / (d.y + .35) * 5.;
    float st = texture(uNoise, q * .9).b * texture(uNoise, q * .37 + .21).b;
    c += vec3(.8, .9, 1.) * smoothstep(.74, .9, st) * uSkyP.z * smoothstep(.05, .4, d.y);
  }
  if (uSkyP.w > 0. && d.y > 0.) {
    vec2 q = d.xz / (d.y + .22);
    float w = texture(uNoise, vec2(q.x * .035 + uTime * .002, q.y * .02)).r;
    float band = abs(fract(q.y * .16 + w * 1.6 + uTime * .003) - .5) * 2.;
    float ray = texture(uNoise, vec2(q.x * .22 + w * 2. + uTime * .006, .3)).g;
    float a = pow(1. - band, 5.) * (.35 + ray * 1.3) * smoothstep(.06, .3, d.y) * smoothstep(1., .45, d.y);
    c += mix(vec3(.12, 1., .55), vec3(.5, .25, 1.), smoothstep(.2, .75, d.y + (ray - .5) * .3)) * a * uSkyP.w;
  }
  c += uSunCol * (smoothstep(.99955, .9998, s) * uSkyP.y + pow(s, 900.) * uSkyP.y * .12);
  if (d.y > .015) {
    vec2 q = d.xz / (d.y + .16) * uCloud.z + uTime * uCloud.w * vec2(1., .4);
    float n = texture(uNoise, q).r * .62 + texture(uNoise, q * 2.7 + .31).g * .28 + texture(uNoise, q * 7.3).r * .1;
    float k = smoothstep(uCloud.x, uCloud.x + .2, n);
    float l = texture(uNoise, q + normalize(uSunDir.xz + .001) * .025).r;
    vec3 cc = mix(uCloudDark, uCloudLit, clamp(.55 + (n - l) * 3.2, 0., 1.));
    cc += uSunCol * pow(s, 7.) * .35 * (1. - k * .6);
    c = mix(c, cc, k * uCloud.y * smoothstep(.015, .22, d.y));
  }
  return c;
}
`;
  S.sky = [HEAD + `
uniform mat4 uIVP; out vec3 vD;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2. - 1.;
  vec4 a = uIVP * vec4(p, 1., 1.), b = uIVP * vec4(p, -1., 1.);
  vD = a.xyz / a.w - b.xyz / b.w;
  gl_Position = vec4(p, 1., 1.);
}`, HEAD + ENV + SKYF + `
in vec3 vD; out vec4 o;
void main(){ vec3 d = normalize(vD), c = skyFull(d); if (uVeil > 0.) c = mix(c, horizon(d) * 1.04, uVeil * mix(.98, .62, smoothstep(.02, .75, d.y))); o = vec4(c, 1.); }`];

  /* far mountains: colour in rgb, haze in alpha */
  S.back = [HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNor;
layout(location=2) in vec4 aCol;
uniform mat4 uVP; uniform vec3 uCam;
out vec3 vP; out vec3 vN; out vec4 vC; out float vG;
void main(){ vP = aPos + vec3(uCam.x * .6, 0., uCam.z * .6); vN = aNor.xyz; vG = aNor.w; vC = aCol; gl_Position = uVP * vec4(vP, 1.); }`,
  HEAD + ENV + `
in vec3 vP; in vec3 vN; in vec4 vC; in float vG; out vec4 o;
void main(){
  vec3 N = normalize(vN), v = normalize(vP - uCam);
  vec3 alb = vC.rgb * vC.rgb;
  float n = texture(uNoise, vec2(vP.x + vP.z, vP.y * 1.7) * .006).r;
  vec3 c = alb * (uSunCol * max(dot(N, uSunDir), 0.) + mix(uGndAmb, uSkyAmb, N.y * .5 + .5)) * (.7 + .6 * n);
  float low = exp(-max(vP.y, 0.) * .022);
  c = mix(c, horizon(v), clamp(vC.a + low * .5, 0., 1.));
  if (vG < -.02) { float f = texture(uNoise, vec2(vP.x * .01, vP.y * .012 - uTime * .004)).r; c = mix(c, vC.rgb * vC.rgb * (2.2 + 2.6 * f), smoothstep(.0, .4, -vG) * smoothstep(.25, .55, f + .25)); }
  c = mix(c, horizon(v) * 1.04, uVeil * .97); o = vec4(c, 1.);
}`];

  /* ---------------- water and ice ---------------- */
  S.water = [HEAD + `
layout(location=0) in vec3 aPos;
uniform mat4 uVP; uniform vec4 uHp;
out vec3 vP;
void main(){ vP = vec3(aPos.x * uHp.x * .5, uHp.w, aPos.z * uHp.x * .5); gl_Position = uVP * vec4(vP, 1.); }`,
  HEAD + ENV + HGT + SKYF + `
uniform sampler2D uRefl; uniform vec4 uWat;   /* reflection on, 1 ice 2 lava, clarity, screen aspect */
uniform vec4 uSpring;  /* a hot spring: x, z, how wide, on */
uniform vec3 uShal, uDeep; uniform vec2 uRes; uniform vec4 uSway;
in vec3 vP; out vec4 o;
void main(){
  vec3 V = normalize(uCam - vP);
  float dist = length(uCam - vP);
  float dep = uHp.w - hAt(vP.xz);
  if (dep < -.03) discard;
  vec2 p = vP.xz;
  float far = smoothstep(90., 10., dist);
  if (uWat.y > 1.5) {                   /* lava: dark plates of crust that drift, and the glow between them */
    vec2 f = uSway.xy * uTime * .012;
    vec4 a = texture(uNoise, p * .022 - f * .5), b = texture(uNoise, p * .075 + a.rg * .13 - f), e = texture(uNoise, p * .31 + b.ba * .08 - f * 2.);
    float seam = min(abs(b.g - .5) * 1.5, abs(e.r - .5) * 1.1 + .05), heat = smoothstep(.17, .0, seam) + smoothstep(.56, .74, a.r) * .85 + smoothstep(.5, .0, dep) * .55;
    heat = clamp(heat * (.85 + .3 * sin(uTime * .7 + a.g * 20.)), 0., 1.5);
    vec3 crust = vec3(.022, .016, .015) * (.6 + e.b * 1.2) * (uSkyAmb + uSunCol * .3) * 3.;
    vec3 c = mix(crust, mix(vec3(1.5, .13, .012), vec3(4.6, 1.75, .28), smoothstep(.45, 1.25, heat)), smoothstep(.05, .55, heat));
    o = vec4(fog(c, vP), 1.); return;
  }
  if (uWat.y > .5) {                    /* frozen lake */
    vec4 a = texture(uNoise, p * .035), b = texture(uNoise, p * .21), e = texture(uNoise, p * .9);
    float cr = smoothstep(.02, .0, abs(texture(uNoise, p * .055 + b.rg * .02).g - .5)) + smoothstep(.014, .0, abs(texture(uNoise, p * .16 + .4).r - .52)) * .6;
    float snow = smoothstep(.5, .72, a.r * .7 + b.g * .4) + smoothstep(.35, .0, dep);
    vec3 N = normalize(vec3((b.g - .5) * .06, 1., (b.a - .5) * .06));
    vec3 alb = mix(mix(uDeep, uShal, a.g), vec3(.82, .9, .98), clamp(cr * .5, 0., 1.));
    alb = mix(alb, vec3(.86, .9, .97), clamp(snow, 0., 1.));
    float sh = shadowAt(vP, vec3(0., 1., 0.));
    vec3 c = light(alb * (.85 + .3 * e.b), N, V, sh, 1., 0., .5 * (1. - clamp(snow, 0., 1.)), .1);
    float fr = .04 + .6 * pow(1. - max(dot(N, V), 0.), 5.);
    c = mix(c, skyBase(reflect(-V, N)), fr * (1. - clamp(snow, 0., 1.) * .9));
    o = vec4(fog(c, vP), 1.); return;
  }
  vec2 w1 = texture(uNoise, p * .06 + uTime * vec2(.011, .007)).ga - .5;
  vec2 w2 = texture(uNoise, p * .17 - uTime * vec2(.013, -.017)).ga - .5;
  vec2 w3 = texture(uNoise, p * .53 + uTime * vec2(.03, .02)).ga - .5;
  vec2 w = (w1 * .5 + w2 * .32 + w3 * .22 * far) * (.12 + uSway.z * .16);
  vec3 N = normalize(vec3(w.x, 1., w.y));
  float fr = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.);
  vec3 rd = reflect(-V, N); rd.y = abs(rd.y);
  vec3 re;
  if (uWat.x > .5) { vec2 s = gl_FragCoord.xy / uRes; re = texture(uRefl, clamp(s + w * vec2(.35, .55) * (.4 + .6 * far), .002, .998)).rgb; }
  else re = skyBase(rd);
  float k = 1. - exp(-max(dep, 0.) * uWat.z);
  float sh = shadowAt(vP, vec3(0., 1., 0.));
  vec3 tint = mix(uShal, uDeep, k);
  if (uSpring.w > 0.) {                 /* rings of colour in hot water: rust, gold and green towards the blue middle */
    float r = length(p - uSpring.xy) / uSpring.z + (texture(uNoise, p * .05).r - .5) * .16, on = smoothstep(1.25, 1.1, r);
    vec3 h = mix(vec3(.01, .2, .42), vec3(.02, .46, .5), smoothstep(.1, .5, r)); h = mix(h, vec3(.22, .5, .2), smoothstep(.48, .68, r)); h = mix(h, vec3(.72, .5, .08), smoothstep(.66, .8, r)); h = mix(h, vec3(.6, .2, .05), smoothstep(.8, .98, r));
    tint = mix(tint, h, on);
  }
  vec3 body = tint * (uSunCol * max(uSunDir.y, .1) * (.3 + .7 * sh) + uSkyAmb);
  vec3 c = mix(body, re, fr);
  vec3 H = normalize(uSunDir + V);
  c += uSunCol * pow(max(dot(N, H), 0.), 380.) * 2.2 * sh;
  float foam = smoothstep(.16, .0, dep + (texture(uNoise, p * .5 + uTime * .02).r - .5) * .16);
  c = mix(c, (uSunCol * .4 + uSkyAmb) * .75, foam * .5);
  float al = max(smoothstep(.0, .22, dep) * mix(.62, .97, k), fr);
  o = vec4(fog(c, vP), clamp(al + foam * .25, 0., 1.));
}`];

  /* ---------------- drifting leaves, dust, fireflies, snow ---------------- */
  S.amb = [HEAD + `
layout(location=0) in vec3 aPos;
layout(location=4) in vec4 iA;
uniform mat4 uVP; uniform vec3 uCam, uRight, uUp; uniform float uTime;
uniform vec4 uAmb;     /* box size, fall speed, size, type */
uniform vec4 uSway; uniform vec2 uDrift;   /* how far the wind has carried things so far */
out vec2 vU; out float vK; out float vS;
void main(){
  float B = uAmb.x, s = iA.w;
  vec3 p = iA.xyz * B;
  p.y -= uTime * uAmb.y * (.6 + .8 * s);
  p.xz += uDrift * (uAmb.w > 4.5 ? 3.2 : uAmb.w > 1.5 && uAmb.w < 2.5 ? .05 : .9) * (.6 + .8 * s);
  p += vec3(sin(uTime * .7 + s * 40.), sin(uTime * .5 + s * 70.) * .5, cos(uTime * .6 + s * 55.)) * (uAmb.w > 1.5 && uAmb.w < 2.5 ? 1.3 : .5);
  p = mod(p - uCam + B * .5, B) - B * .5;
  float d = length(p);
  float a = uTime * (1. + s * 2.5) + s * 50., c = cos(a), n = sin(a);
  vec2 q = aPos.xy * uAmb.z * (.5 + s);
  if (uAmb.w < .5) { q.x *= .35 + .65 * abs(sin(a * 1.3)); q = vec2(q.x * c - q.y * n, q.x * n + q.y * c); }
  vec3 uu = uUp, rr = uRight; if (uAmb.w > 4.5) { q *= vec2(.34, 3.4 + 3. * s); uu = normalize(vec3(uSway.x, -.14 + .2 * s, uSway.y)); rr = uUp; }      /* snow on a gale: streaks that lie along the wind */
  else if (uAmb.w > 3.5) { q *= vec2(.05, 1.); uu = normalize(vec3(uSway.x * .08, 1., uSway.y * .08)); }      /* rain falls in streaks */
  vU = aPos.xy; vS = s;
  vK = smoothstep(B * .5, B * .3, d) * smoothstep(.9, 2.4, d);
  if (uAmb.w > 1.5 && uAmb.w < 2.5) vK *= pow(.5 + .5 * sin(uTime * (1.2 + s) + s * 90.), 3.);
  gl_Position = uVP * vec4(uCam + p + rr * q.x + uu * q.y, 1.);
}`, HEAD + `
uniform vec4 uAmb; uniform vec3 uAmbA, uAmbB;
in vec2 vU; in float vK; in float vS; out vec4 o;
void main(){
  float r = length(vU);
  float a = uAmb.w > 3.5 ? (1. - abs(vU.x)) * (1. - abs(vU.y)) * .5 : uAmb.w < .5 ? smoothstep(1., .85, abs(vU.y) + pow(abs(vU.x), 1.4) * 1.3) : pow(max(1. - r, 0.), uAmb.w > 1.5 && uAmb.w < 2.5 ? 2.2 : 1.3);
  a *= vK;
  if (a < .01) discard;
  vec3 c = mix(uAmbA, uAmbB, fract(vS * 7.));
  float add = uAmb.w > 1.5 && uAmb.w < 2.5 ? 1. : 0.;
  o = vec4(c * a, a * (1. - add));
}`];

  /* ---------------- falling water, falling lava, smoke and beams of light ----------------
     aF: across 0..1, along 0..1, what it is (0 water, 1 lava, 2 smoke, 3 mist, 4 light), and how fast */
  S.flow = [HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aF;
uniform mat4 uVP; uniform vec3 uCam; out vec3 vP; out vec4 vF;
void main(){ vP = aPos; if (aF.z > 1.5 && aF.z < 2.5) vP.xz += uCam.xz * .6; vF = aF; gl_Position = uVP * vec4(vP, 1.); }`,
  HEAD + ENV + `
in vec3 vP; in vec4 vF; out vec4 o;
void main(){
  float u = vF.x, v = vF.y, t = uTime * vF.w, id = floor(u + .0001), edge = smoothstep(0., .18, fract(u)) * smoothstep(1., .82, fract(u));
  vec3 day = uSunCol * .35 + uSkyAmb;
  float dist = length(uCam - vP);
  if (vF.z < .5) {
    float a = texture(uNoise, vec2(u * .55, v * .11 - t * .1)).r, b = texture(uNoise, vec2(u * 1.7 + .3, v * .3 - t * .27)).g, c = texture(uNoise, vec2(u * 3.9, v * .16 - t * .2)).a;
    float s = smoothstep(.3, .72, a * .45 + b * .35 + c * .3), k = edge * mix(.55, .97, s);
    o = vec4(fog(mix(vec3(.3, .48, .5), vec3(1.25), s) * day, vP) * k, k);
  } else if (vF.z < 1.5) {
    float a = texture(uNoise, vec2(u * .5, v * .08 - t * .03)).r, b = texture(uNoise, vec2(u * 1.9, v * .2 - t * .06)).g, s = smoothstep(.35, .65, a * .6 + b * .4);
    float cut = smoothstep(.0, .12, min(fract(u), 1. - fract(u)) - .16 * texture(uNoise, vec2(v * .07, u * .2)).g);
    o = vec4(fog(mix(vec3(1., .09, .01), vec3(4.4, 1.5, .2), s), vP), 1.) * cut;
  } else if (vF.z < 3.5) {
    bool smoke = vF.z < 2.5;
    float a = texture(uNoise, vec2(u * .35 + v * .05, v * (smoke ? .5 : .22) - t * .02)).r, b = texture(uNoise, vec2(u * .9, v * (smoke ? 1.3 : .55) - t * .035)).g, s = smoothstep(.34, .72, a * .62 + b * .42), k = s * edge * smoothstep(0., .1, v) * smoothstep(1., smoke ? .45 : .6, v) * (smoke ? .92 : .5);
    vec3 c = smoke ? mix(vec3(.045, .035, .045) + uFogSun * .1 * (.4 + a), vec3(2.2, .42, .06), smoothstep(.3, .0, v) * .9 * b) : day * 1.05;
    o = vec4((smoke ? mix(c, horizon(normalize(vP - uCam)), .18) : fog(c, vP)) * k, k);
  } else {
    float a = texture(uNoise, vec2(u * .4 + uTime * .006, v * .03)).r, c = fract(u), k = smoothstep(.3, .8, a) * smoothstep(0., .5, c) * smoothstep(1., .5, c) * smoothstep(0., .3, v) * smoothstep(1., .5, v) * smoothstep(3., 16., dist);
    o = vec4(uSunCol * k * .13, 0.);
  }
}`];

  /* ---------------- sparks, dust, trails (built on the CPU) ---------------- */
  S.dyn = [HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aCol;
layout(location=2) in vec4 aUV;    /* u v shape additive */
uniform mat4 uVP; out vec4 vC; out vec4 vU;
void main(){ vC = aCol; vU = aUV; gl_Position = uVP * vec4(aPos, 1.); }`,
  HEAD + `
in vec4 vC; in vec4 vU; out vec4 o;
void main(){
  float a = vC.a;
  if (vU.z < .5) a *= pow(max(1. - length(vU.xy), 0.), .9);
  else if (vU.z < 1.5) a *= step(max(abs(vU.x), abs(vU.y)), .9);
  else if (vU.z < 2.5) a *= 1. - abs(vU.x);
  else { float r = length(vU.xy); a *= smoothstep(.12, .0, abs(r - .82)); }
  if (a < .004) discard;
  o = vec4(vC.rgb * a, a * (1. - vU.w));
}`];

  /* ---------------- post ---------------- */
  const FSV = HEAD + `
out vec2 v;
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); v = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
  S.bright = [FSV, HEAD + `
uniform sampler2D uTex; uniform vec2 uPx; uniform float uCut; in vec2 v; out vec4 o;
void main(){
  vec3 c = texture(uTex, v + uPx * vec2(-1., -1.)).rgb + texture(uTex, v + uPx * vec2(1., -1.)).rgb
         + texture(uTex, v + uPx * vec2(-1., 1.)).rgb + texture(uTex, v + uPx * vec2(1., 1.)).rgb;
  c = min(c * .25, vec3(12.));
  float l = max(c.r, max(c.g, c.b));
  o = vec4(c * smoothstep(uCut, uCut * 2.2, l), 1.);
}`];
  S.blur = [FSV, HEAD + `
uniform sampler2D uTex; uniform vec2 uPx; in vec2 v; out vec4 o;
void main(){
  vec3 c = texture(uTex, v).rgb * .227;
  c += (texture(uTex, v + uPx * 1.385).rgb + texture(uTex, v - uPx * 1.385).rgb) * .316;
  c += (texture(uTex, v + uPx * 3.231).rgb + texture(uTex, v - uPx * 3.231).rgb) * .07;
  o = vec4(c, 1.);
}`];
  S.rays = [FSV, HEAD + `
uniform sampler2D uTex; uniform vec3 uSun; in vec2 v; out vec4 o;
void main(){
  vec2 d = (uSun.xy - v) / 22.; vec2 p = v; float w = 1.; vec3 c = vec3(0.);
  for (int i = 0; i < 22; i++) { p += d; c += texture(uTex, p).rgb * w; w *= .945; }
  o = vec4(c / 22. * uSun.z * smoothstep(1.25, .1, length((v - uSun.xy) * vec2(1., .75))), 1.);
}`];
  S.comp = [FSV, HEAD + `
uniform sampler2D uTex, uBloom, uRays;
uniform vec4 uPost;    /* bloom, rays, hurt, dim */
uniform vec4 uGrade;   /* exposure, saturation, contrast, vignette */
uniform vec3 uLift, uGain;
uniform vec2 uRes;
in vec2 v; out vec4 o;
void main(){
  vec3 c = texture(uTex, v).rgb;
  if (uPost.x > 0.) c += texture(uBloom, v).rgb * uPost.x;
  if (uPost.y > 0.) c += texture(uRays, v).rgb * uPost.y;
  c *= uGrade.x;
  c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);
  c = pow(c, vec3(1. / 2.2));
  float l = dot(c, vec3(.3, .59, .11));
  c = mix(vec3(l), c, uGrade.y);
  c = (c - .5) * uGrade.z + .5;
  c = c * uGain + uLift * (1. - c);
  float r = length((v - .5) * vec2(1.05, .95));
  c *= 1. - uGrade.w * smoothstep(.3, .85, r);
  c = mix(c, vec3(.42, .03, .02), uPost.z * smoothstep(.22, .72, r));
  c *= 1. - uPost.w;
  float h = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  o = vec4(c + (h - .5) / 180., 1.);
}`];
})(typeof window !== 'undefined' ? window : globalThis);
