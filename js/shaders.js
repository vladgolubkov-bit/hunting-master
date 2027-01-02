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
  /* what goes out has to be a colour: a triangle thinner than a pixel may be measured beside itself, and then its numbers run wild */
  return mix(clamp(c, 0., 60.), horizon(v), clamp(f * uFog.w, 0., 1.));
}
vec3 light(vec3 alb, vec3 N, vec3 V, float sh, float ao, float trans, float spec, float rim){
  float nl = dot(N, uSunDir);
  vec3 amb = mix(uGndAmb, uSkyAmb, N.y * .5 + .5);
  vec3 c = alb * (uSunCol * max(nl, 0.) * sh + amb * ao);
  float back = pow(max(dot(-V, uSunDir), 0.), 3.);
  c += alb * uSunCol * trans * (back * 1.1 + max(-nl, 0.) * .35) * (.25 + .75 * sh);
  float f = pow(1. - clamp(dot(N, V), 0., 1.), 4.);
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
/* clouds of noise on a stone, from the same three sides: seen from one side only, spots on a steep face would run into streaks */
vec4 clouds(vec3 q, vec3 w){ return texture(uNoise, q.zy) * w.x + texture(uNoise, q.xz) * w.y + texture(uNoise, q.xy + .37) * w.z; }
`;

  const S = HM.shaders = {};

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
centroid out vec3 vP; centroid out vec3 vN; centroid out vec4 vC; out float vTint; centroid out vec4 vL;      /* centroid: see leafV */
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
centroid in vec3 vP; centroid in vec3 vN; centroid in vec4 vC; in float vTint; centroid in vec4 vL; out vec4 o;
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
uniform vec4 uWood;      /* a trunk instead of a rock: 1 lies along z, 2 stands; how high its middle lies, how thick it is, pictures of bark a meter */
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
  vec3 w3 = sides(N0); Grain g; float bare = 0.;
  if (uWood.x > 0.) {          /* bark runs along the trunk and around it. Where it is gone one sees the fibres, and on a cut the rings of the years */
    bool lies = uWood.x < 1.5; vec3 q = lies ? vec3(vO.x, vO.y - uWood.y / vU.y, vO.z) : vec3(vO.x, vO.z, vO.y), dx = dFdx(vO), dy = dFdy(vO); if (!lies) { dx = dx.xzy; dy = dy.xzy; }
    float R = length(q.xy), r2 = max(R * R, 1e-4), A = uWood.z / vU.x, a = atan(q.x, q.y) * A, n = lies ? vM.z : vM.y, ends = lies ? 0. : step(A, R) * .9;      /* ends: where a stump spreads into its roots the bark goes out along them */
    vec2 k = vec2(floor(6.2832 * A * uWood.w + .5) / (6.2832 * A), uWood.w * .8), uv = vec2(a, q.z - ends * (R - A)) * k, du = vec2((dx.x * q.y - dx.y * q.x) / r2 * A, dx.z - ends * dot(q.xy, dx.xy) / max(R, .01)) * k, dv = vec2((dy.x * q.y - dy.y * q.x) / r2 * A, dy.z - ends * dot(q.xy, dy.xy) / max(R, .01)) * k;
    vec4 b = textureGrad(uStone, vec3(uv, 4.), du, dv), f = textureGrad(uStone, vec3(uv * vec2(1., .7) + .3, 5.), du, dv); bare = smoothstep(.3, .6, vL.w * 2. + (b.b - .5) * .5); vec4 t = mix(b, f, bare);
    vec3 T = vec3(q.y, -q.x, 0.) / max(R, .001), l = T * (t.r * 2. - 1.) * (1. - .5 * bare) + vec3(0., 0., t.g * 2. - 1.) * .7;
    float cut = bare * smoothstep(.62, .85, abs(n));
    if (cut > 0.) { vec4 nz = textureGrad(uNoise, q.xy * 1.7 + vTint * 3., dx.xy * 1.7, dy.xy * 1.7); float e = R * (1. + (nz.r - .5) * .5) * (150. + 50. * nz.a), fw = max(length(vec2(dx.x, dx.y)), length(vec2(dy.x, dy.y))) * 60., ring = mix(.5, .5 + .5 * sin(e), smoothstep(1.4, .3, fw)), ray = smoothstep(.1, .02, abs(fract(atan(q.x, q.y) * .7958 + nz.g * .5) - .5)) * smoothstep(.1, .35, R / A * .5) * smoothstep(.55, .75, textureLod(uNoise, vec2(atan(q.x, q.y) * .8, .3), 0.).a + .1);
      t.b = mix(t.b, .45 + .3 * ring - .5 * ray, cut); t.a = mix(t.a, .34 + .34 * ring + .3 * (nz.b - .5) - .5 * ray + .16 * smoothstep(.0, 1., R / A) - .12, cut); l *= 1. - .8 * cut; }
    if (!lies) l = l.xzy; l = vec3(l.x * vY.x + l.z * vY.y, l.y, -l.x * vY.y + l.z * vY.x); g = Grain(l, t.b, t.a);
  } else g = grain(vP * uSkin.y, w3, uSkin.x, uSkin.x == 2. ? 0. : uSkin.x);
  vec4 wide = clouds(vP * .11, w3), fine = clouds(vP * 1.3, w3);
  alb *= (.52 + .96 * g.tone) * mix(.5, 1.1, smoothstep(.12, .62, g.high)) * (.8 + .4 * wide.r) * (.9 + .2 * fine.b);
  alb *= mix(vec3(1.), vec3(1. + vTint * .5, 1. + vTint * .12, 1. - vTint * .3), uMat.z);
  if (uWear.y > 0.) { float b = texture(uNoise, vec2(vP.x * .013 + vP.z * .017, vP.y * .31 + wide.g * .1)).r; alb *= mix(1., .62 + .76 * b, uWear.y * steep); }
  if (uWear.z > 0.) alb *= 1. - uWear.z * smoothstep(.42, .8, texture(uNoise, vec2((vP.x + vP.z) * .29 + wide.g * .22 + fine.r * .03, vP.y * .07 + wide.r * .2)).a * .75 + fine.g * .25) * steep * .6;
  if (uWear.x > 0.) { float l = clouds(vP * .83 + .4, w3).a * .7 + fine.r * .3; alb = mix(alb, mix(vec3(.38, .41, .3), vec3(.46, .36, .15), step(.55, wide.b)) * (.7 + .5 * g.high), uWear.x * smoothstep(.6, .66, l) * smoothstep(-.2, .5, N0.y + .3)); }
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
/* the same with cells that are longer one way than the other */
Cell cellsAt(vec2 u, ivec2 per, int s){ vec2 p = u * vec2(per), f = fract(p); ivec2 c = ivec2(floor(p)); Cell q = Cell(9., 0., ivec2(0), vec2(0.)); float b = 9.; for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { ivec2 g = c + ivec2(i, j); vec2 r = vec2(i, j) + vec2(rnd(g, per, s), rnd(g, per, s + 1)) - f; float d = length(r); if (d < q.d) { b = q.d; q.d = d; q.id = ((g % per) + per) % per; q.to = r; } else b = min(b, d); } q.gap = b - q.d; return q; }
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
  } else if (uKind > 4.5) {          /* old wood without its bark: fibres that run along it, long cracks where it dried, a few knots they bend around */
    Cell q = cells(u * vec2(1., 1.) + .31, 3, 571); float k = step(.45, rnd(q.id, 3, 575)) * smoothstep(.3, .0, q.d); vec2 v = vec2(u.x + .035 * k * sign(q.to.x) + (cloud(u, 3, 3, 501, .5) - .5) * .05, u.y);
    float f = cloud(v, ivec2(46, 2), 4, 511, .62), b = cloud(v, ivec2(11, 1), 3, 521, .6); Cell c = cellsAt(vec2(v.x, v.y + .2 * b), ivec2(9, 2), 531); float cr = smoothstep(.1, .0, c.gap) * smoothstep(.42, .6, cloud(u, ivec2(6, 3), 2, 541, .5)), eye = smoothstep(.13, .05, q.d) * step(.45, rnd(q.id, 3, 575));
    h = .3 + .34 * f + .22 * b - .42 * cr - .16 * eye + .1 * k; t = .5 + (f - .5) * 1.1 + (b - .5) * .7 - .34 * cr - .3 * eye;
  } else if (uKind > 3.5) {          /* bark: long thick plates with deep furrows between them, and flakes on every plate */
    vec2 v = vec2(u.x + (cloud(u, ivec2(4, 3), 4, 601, .55) - .5) * .11, u.y); Cell c = cellsAt(v, ivec2(13, 3), 611), e = cellsAt(vec2(v.x + .02 * sin(u.y * 62.83), v.y) + .17, ivec2(23, 9), 631);
    float wide = cloud(u, 5, 3, 607, .5), deep = smoothstep(.02, .2 + .16 * wide, c.gap), flake = smoothstep(.0, .16, e.gap), f = cloud(v, ivec2(60, 7), 4, 641, .66), la = rnd(e.id, 24, 651), rib = cloud(v, ivec2(26, 2), 2, 645, .5);
    h = .04 + .36 * deep * (.7 + .3 * rnd(c.id, 13, 655)) + .2 * flake * (.3 + .7 * deep) * (.5 + .8 * la) + .24 * f * (.5 + .5 * deep) + .2 * rib;
    t = .36 + .2 * deep + .1 * flake + (la - .5) * .34 * deep + (f - .5) * .8 + (rib - .5) * .3 + (cloud(u, 3, 4, 671, .6) - .5) * .8;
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
  float nv = clamp(dot(N, V), .02, 1.), nl = dot(N, uSunDir), sh = shadowAt(vP, N0), cave = mix(.35, 1., ao) * mix(.72, 1., smoothstep(.0, .45, high)); vec3 amb = mix(uGndAmb, uSkyAmb, N.y * .5 + .5), H = normalize(uSunDir + V); float nh = clamp(dot(N, H), 0., 1.), vh = clamp(dot(V, H), 0., 1.);
  /* light that sinks in and comes out again, redder, where skin turns away from the sun */
  vec3 lit = m == 7 ? vec3(max(nl * .75 + .25, 0.), max(nl * .88 + .12, 0.), max(nl, 0.)) : vec3(max(nl, 0.));
  vec3 c = alb * (1. - metal) * (uSunCol * lit * sh * mix(.6, 1., ao) + amb * cave);
  vec3 F0 = mix(vec3(.04), alb, metal), F = F0 + (1. - F0) * pow(1. - vh, 5.);
  c += uSunCol * F * min(ggx(nh, max(nl, 0.), nv, max(ro, .12)), 3.) * max(nl, 0.) * sh * mix(.5, 1., ao);
  vec3 r = reflect(-V, N), Fe = F0 + (max(vec3(1. - ro), F0) - F0) * pow(1. - nv, 5.); c += around(r, ro) * Fe * mix(.25, 1., ao) * (metal > .5 ? uVeil < 0. ? .95 : .55 : .7);
  if (coat > 0.) { vec3 N1 = normalize(mix(N, N0, .7)), r1 = reflect(-V, N1); float n1 = clamp(dot(N1, V), .02, 1.), f1 = .04 + .96 * pow(1. - n1, 5.); c = c * (1. - f1 * coat) + coat * (around(r1, .16) * f1 * mix(.3, 1., ao) + uSunCol * .05 * ggx(max(dot(N1, H), 0.), max(dot(N1, uSunDir), 0.), n1, .2) * max(dot(N1, uSunDir), 0.) * sh); }
  if (B.w > 0.) c += B.w * pow(1. - nv, 3.) * (alb * .6 + .05) * (uSkyAmb + uSunCol * .35 * sh * max(0., nl + .4)) * ao;
  if (m == 11) { float f = .05 + .95 * pow(1. - nv, 4.); c = vec3(.006, .01, .016) + around(r, .04) * f * vec3(1.) + vec3(.1, .05, .22) * pow(nv, 3.) * .5 + vec3(.02, .1, .07) * pow(1. - nv, 2.); }
  if (m == 9) c += alb * (.1 + .4 * pow(1. - nv, 2.)) * (uSkyAmb + uSunCol * .2) * (.3 + 1.1 * tone) + uGlow.rgb * uGlow.a * .12 * (.6 + .4 * sin(uTime * 2. + vO.y * 9.));
  if (m == 2) c = c * .3 + alb * 1.2 + uGlow.rgb * uGlow.a * (.65 + .35 * sin(uTime * 2.4 + vO.y * 6.));
  c = mix(c, vec3(1.6, 1.5, 1.35), uTint.a);
  o = vec4(fog(c, vP), uFade);
}`];

  /* ---------------- what animals wear ----------------
     Small pictures like those of stone and cloth: 0 short fur, hairs that grow along v in overlapping tufts, 1 long shaggy hair, 2 the wrinkled hide of an elephant,
     3 scales, 4 feathers in rows, 5 horn */
  S.pelt = [FULL, HEAD + `
in vec2 vT; out vec4 o; uniform float uKind;
${PAINT}
/* the tuft that lies on top at a place: how high it is there, its tone, and how far along it we are. Each begins in its own cell and reaches over the next ones */
vec3 tuft(vec2 u, ivec2 per, int s, float l, float wide, float bend){
  vec2 p = u * vec2(per); ivec2 c = ivec2(floor(p)); vec3 b = vec3(0., .5, 0.);
  for (int j = -3; j < 1; j++) for (int i = -1; i < 2; i++) {
    ivec2 g = c + ivec2(i, j); float y = p.y - float(g.y) - rnd(g, per, s + 1), L = l * (.75 + .5 * rnd(g, per, s + 2)), t = y / L; if (t < 0. || t > 1.) continue;
    float x = p.x - float(g.x) - rnd(g, per, s) - (rnd(g, per, s + 3) - .5) * bend * t * t, w = wide * (1. - t * t) * (.3 + .7 * smoothstep(0., .3, t)) + .015, q = 1. - abs(x) / w; if (q <= 0.) continue;
    float h = (.3 + .7 * rnd(g, per, s + 4)) * sqrt(q) * (.5 + .5 * smoothstep(0., .7, t)); if (h > b.x) b = vec3(h, rnd(g, per, s + 5), t);
  }
  return b;
}
void main(){
  vec2 u = vT; float h, t;
  if (uKind < .5) {
    vec2 v = vec2(u.x + (cloud(u, 3, 3, 3, .5) - .5) * .05, u.y); vec3 a = tuft(v, ivec2(15, 5), 11, 1.9, .8, 1.3), b = tuft(v + .31, ivec2(34, 9), 31, 2.1, .72, 1.2); float f = cloud(v, ivec2(150, 7), 2, 51, .7);
    h = .1 + .34 * a.x + .3 * b.x + .3 * f; t = .5 + (a.y - .5) * .24 * step(.001, a.x) + (b.y - .5) * .34 + (f - .5) * .62 + (a.x + b.x - .8) * .34 + (b.z - .5) * .16;
  } else if (uKind < 1.5) {
    vec2 v = vec2(u.x + .016 * sin(u.y * 12.566 + 6.28 * cloud(u, ivec2(5, 2), 2, 61, .5)) + (cloud(u, 3, 3, 65, .5) - .5) * .05, u.y); vec3 a = tuft(v, ivec2(8, 3), 71, 2.1, .95, 1.5), b = tuft(v + .37, ivec2(19, 4), 91, 2.3, .8, 1.5); float f = cloud(v, ivec2(110, 3), 3, 111, .7);
    h = .04 + .46 * a.x + .28 * b.x + .24 * f; t = .46 + (a.y - .5) * .3 * step(.001, a.x) + (b.y - .5) * .3 + (f - .5) * .6 + (a.x + b.x - .8) * .5 + (a.z - .5) * .24;
  } else if (uKind < 2.5) {
    vec2 v = stir(u, 5, 3, 121, .06); Cell a = cellsAt(v, ivec2(7, 10), 131), b = cellsAt(v + .2, ivec2(17, 23), 141), c = cellsAt(u, ivec2(46, 52), 151); float fold = smoothstep(.0, .2, a.gap), fine = smoothstep(.0, .3, b.gap), grit = smoothstep(0., .5, c.gap), w = cloud(u, 4, 4, 161, .55);
    h = .05 + .44 * fold * (.6 + .4 * a.gap) + .28 * fine + .14 * grit + .1 * w; t = .34 + .2 * fold + .14 * fine + (w - .5) * .7 + .06 * grit;
  } else if (uKind < 3.5) {
    vec2 v = stir(u, 4, 3, 171, .03); Cell a = cells(v, 13, 181), b = cells(v, 39, 191); float edge = smoothstep(.02, .34, a.gap), dome = 1. - a.d * .75, w = cloud(u, 5, 3, 195, .5);
    h = .04 + .6 * edge * dome + .1 * smoothstep(0., .4, b.gap) * edge + .1 * w; t = .3 + .34 * edge + (rnd(a.id, 13, 183) - .5) * .34 + (w - .5) * .5 + .1 * (dome - .5);
  } else if (uKind < 4.5) {          /* each row of feathers covers the roots of the next */
    vec2 p = u * vec2(10., 12.); float best = 9.; h = .1; t = .5;
    for (int j = 0; j < 4; j++) { float row = floor(p.y) - float(j), off = mod(row, 2.) * .5, cx = floor(p.x - off); for (int i = -1; i < 2; i++) { ivec2 g = ivec2(int(cx) + i, int(row)); float r = rnd(g, ivec2(10, 12), 201), r2 = rnd(g, ivec2(10, 12), 203), x = p.x - off - float(g.x) - .5 - (r - .5) * .22, y = p.y - row, L = 1.95 + .35 * (r2 - .5), R = .66, yc = L - R * 1.15, e = y < yc ? abs(x) / R : length(vec2(x / R, (y - yc) / (R * 1.15))); if (e > 1. || y < 0. || float(j) >= best) continue;
      best = float(j); float barb = cloud(vec2(u.x * .9 + abs(x) * .05, u.y * .8 - abs(x) * .05), ivec2(150, 40), 2, 211, .6), edge = smoothstep(.72, 1., e); h = .32 + .36 * (1. - e * e) + .1 * (barb - .5) - .2 * edge + .05 * smoothstep(.07, .0, abs(x)); t = .5 + (r - .5) * .3 + (barb - .5) * .34 - .24 * edge + .16 * smoothstep(.06, .0, abs(x)) + .12 * (y / L - .6); } }
  } else {
    vec2 v = vec2(u.x + (cloud(u, 3, 3, 211, .5) - .5) * .05, u.y); float f = cloud(v, ivec2(40, 2), 4, 221, .6), r = cloud(u, ivec2(2, 26), 2, 231, .5), w = cloud(u, 4, 4, 241, .55);
    h = .3 + .34 * f + .26 * r; t = .5 + (f - .5) * .8 + (r - .5) * .36 + (w - .5) * .6 - .3 * smoothstep(.62, .8, cloud(v, ivec2(60, 5), 2, 251, .5));
  }
  h = clamp(h, 0., .9999) * 255.; o = vec4(floor(h) / 255., fract(h), clamp(t, 0., 1.), 1.);
}`];
  const HIDEV = `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aNor;   /* w: across a lock of hair, or how far from the middle of an eye */
layout(location=2) in vec4 aCol;
layout(location=3) in uvec4 aBon;  /* up to four bones hold a spot */
layout(location=6) in vec4 aWei;
layout(location=7) in vec4 aFlo;   /* which way the hair lies; w: what it is made of */
uniform mat4 uVP;
uniform vec4 uB[96];
void carry(out vec4 x, out vec4 y, out vec4 z){ ivec4 b = ivec4(aBon) * 3; vec4 w = aWei / max(dot(aWei, vec4(1.)), .01); x = uB[b.x] * w.x + uB[b.y] * w.y; y = uB[b.x+1] * w.x + uB[b.y+1] * w.y; z = uB[b.x+2] * w.x + uB[b.y+2] * w.y; if (w.z + w.w > 0.) { x += uB[b.z] * w.z + uB[b.w] * w.w; y += uB[b.z+1] * w.z + uB[b.w+1] * w.w; z += uB[b.z+2] * w.z + uB[b.w+2] * w.w; } }
`;
  S.hide = [HEAD + HIDEV + `
uniform vec4 uShell;      /* hair that stands off the skin is drawn as a few copies of the skin, each a little further out: [which one, 0 to 1, how long the hair is] */
out vec3 vP; out vec3 vN; out vec3 vT; out vec4 vC; out vec3 vO; out vec3 vM; out vec3 vF; out float vU; flat out int vI;
void main(){
  vec4 x, y, z; carry(x, y, z); vec3 n = aNor.xyz, f = aFlo.xyz; float q = uShell.x;
  vec4 P = vec4(q > 0. && aFlo.w < .001 ? aPos + (n * (1. - .35 * q) + f * q * 1.1) * q * uShell.y * aNor.w : aPos, 1.);
  vP = vec3(dot(x, P), dot(y, P), dot(z, P)); vN = vec3(dot(x.xyz, n), dot(y.xyz, n), dot(z.xyz, n)); vT = vec3(dot(x.xyz, f), dot(y.xyz, f), dot(z.xyz, f));
  vC = aCol; vO = aPos; vM = n; vF = f; vU = aNor.w; vI = int(aFlo.w * 127. + .5);
  gl_Position = uVP * vec4(vP, 1.);
}`,
  HEAD + ENV + `
uniform vec4 uTint;     /* rgb multiply, flash */
uniform vec4 uGlow;
uniform float uFade;
uniform sampler2DArray uPelt, uCoatP;      /* the small pictures of fur and the like, and this animal's coat seen from the side: the whole of it, then its head */
uniform vec4 uRect[2], uFurs, uSize;      /* uSize: how far out the eyes sit, how large the animal is; */      /* where those two lie; fur: [hairs on a meter, how shaggy, how glossy, how much the tone of its hairs differs] */
in vec3 vP; in vec3 vN; in vec3 vT; in vec4 vC; in vec3 vO; in vec3 vM; in vec3 vF; in float vU; flat in int vI; out vec4 o; uniform vec4 uShell;
/* a picture of hairs, laid so that they run the way the coat does. The direction changes from place to place: the two nearest of sixteen fixed ones are mixed */
vec2 spin(vec2 p, vec2 r){ return vec2(p.x * r.x - p.y * r.y, p.x * r.y + p.y * r.x); }
vec4 comb(vec2 p, vec2 d, float kind, vec2 px, vec2 py){ float q = atan(d.x, d.y) * 2.5465 + 16., a = floor(q), w = smoothstep(.25, .75, q - a), e = a * .3927, g = e + .3927; vec2 r = vec2(cos(e), sin(e)), s = vec2(cos(g), sin(g)), o = fract(mod(vec2(a, a + 1.), 16.) * .37); return mix(textureGrad(uPelt, vec3(spin(p, r) + vec2(o.x, 0.), kind), spin(px, r), spin(py, r)), textureGrad(uPelt, vec3(spin(p, s) + vec2(o.y, 0.), kind), spin(px, s), spin(py, s)), w); }
/* fur and feathers are combed, hide and scales lie as they lie */
vec4 lay(vec2 q, vec2 d, float kind, vec2 px, vec2 py){ if (kind > .5 && kind < 3.5) return textureGrad(uPelt, vec3(q, kind), px, py); vec4 c = comb(q, d, kind, px, py); return uFurs.y > 0. ? mix(c, comb(q * .62, d, 1., px * .62, py * .62), uFurs.y) : c; }
void main(){
  vec3 N0 = normalize(vN), V = normalize(uCam - vP), T = normalize(vT + 1e-5); if (uShell.x > 0. && (vI != 0 || vU < .02 || dot(N0, V) > .76 + .18 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))))) discard; bool back = dot(N0, V) < -.2; if (back) N0 = -N0;
  int m = vI; float own = float(m - 32) / 95.; if (m > 31) m = 5; vec3 alb; float ao = 1., spec = .03, gloss = 26., hair = 0., rim = .25, wet = 0., through = 0.; vec3 N = N0; float tone = .5, high = .5;
  vec3 wide = texture(uNoise, vO.zy * 1.3 + vO.xx * .9).rgb;
  bool coat = m == 0 || m == 3 || m == 6 || m == 14 || m == 10, quill = m == 15, skin = (coat || m > 10) && !quill && m != 5, hoof = m == 14; if (m > 10 && !quill) m = m == 11 ? 0 : m == 12 ? 3 : 6;
  if (skin) {
    /* the coat, with borders that the hairs break up */
    vec3 w = abs(normalize(vM)); w *= w; w *= w; w /= w.x + w.y + w.z; float kind = m == 3 ? 3. : m == 6 ? 2. : m == 10 ? 4. : 0., K = uFurs.x * (m == 10 && vC.a > .5 ? 2.4 : 1.); vec4 t = vec4(0.);
    vec3 F = normalize(vF + 1e-5), ax = dFdx(vO), ay = dFdy(vO), DX = ax * K, DY = ay * K;
    if (w.x > .04) t += lay(vO.zy * K, vec2(F.z, F.y), kind, DX.zy, DY.zy) * w.x; if (w.y > .04) t += lay(vO.xz * K + .31, vec2(F.x, F.z), kind, DX.xz, DY.xz) * w.y; if (w.z > .04) t += lay(vO.xy * K + .67, vec2(F.x, F.y), kind, DX.xy, DY.xy) * w.z;
    t /= step(.04, w.x) * w.x + step(.04, w.y) * w.y + step(.04, w.z) * w.z; vec2 l = t.rg * 2. - 1.; high = t.b; tone = t.a; float q0 = uShell.x; if (q0 > 0. && high * .9 + tone * .5 < .42 + q0 * .55) discard;
    /* the picture leans across the hairs (x) and along them (y) */
    vec3 side = normalize(cross(N0, T)); /* from farther away the single hairs run together */
    float calm = smoothstep(1.2, 3.8, log2(max(length(DX), length(DY)) * 512. + .001)); N = normalize(N0 + (side * l.x + T * l.y) * (m == 0 ? .8 : 1.3) * (1. - .45 * calm)); tone = mix(tone, .5, calm * (m == 0 || m == 10 ? .5 : .25)); high = mix(high, .55, calm * .4);
    vec2 push = (vec2(tone, wide.g) - .5) * vec2(.05, .03); bool head = vC.a > .5; vec4 R = uRect[head ? 1 : 0]; vec2 at = vO.zy + F.zy * (push.x + push.y) * (m == 0 ? head ? .32 : 1. : .25);
    vec3 c = vC.rgb; if (coat) { vec2 dx = ax.zy * R.zw, dy = ay.zy * R.zw, h = (at - R.xy) * R.zw; c = textureGrad(uCoatP, vec3(h, head ? 1. : 0.), dx, dy).rgb; if (head) c = mix(textureGrad(uCoatP, vec3(h, 2.), dx, dy).rgb, c, smoothstep(.42, .74, abs(vO.x) / uSize.x)); } alb = c * c; ao = coat ? vC.r : vC.a; alb *= (m == 0 || m == 10 ? mix(1., .42 + 1.16 * tone, uFurs.w) : m == 6 ? .6 + .76 * tone : .5 + .95 * tone) * (.86 + .28 * wide.r);
    if (m == 0) { hair = 1.; spec = .1 * uFurs.z; rim = .5; ao *= mix(1., .55 + .75 * high, .8); if (q0 > 0.) { alb *= .8 + .45 * q0; ao = mix(ao, 1., .5 * q0); } } else if (m == 10) { hair = .6; spec = .16 * uFurs.z; rim = .35; ao *= .6 + .6 * high; } else if (m == 3) { spec = .22; gloss = 30.; rim = .2; ao *= .5 + .7 * high; } else if (hoof) { spec = .2; gloss = 30.; N = N0; } else { spec = .05; gloss = 12.; rim = .15; ao *= .45 + .8 * high; }
  } else {
    alb = vC.rgb * vC.rgb;
    if (m == 5) {          /* a lock: a ribbon cut into single hairs, which run out one by one towards its tip */
      /* however far away, a hair is never drawn thinner than two or three dots: fewer and thicker ones stand for many */
      float v = vC.a, u = vU, px = fwidth(u) * 4.5, lev = max(0., ceil(log2(max(px, .01) * 2.6))), n = 4.5 * exp2(-lev), far = clamp(lev * .34, 0., 1.), x = (u + .22 * sin(v * 2.6 + own * 43.) * v) * n + own * 17., i = floor(x), f = fract(x) * 2. - 1., a = fract(sin(i * 12.9898 + own * 78.233) * 43758.5), e = fract(a * 57.31), l = .62 + .38 * a, fine = texture(uPelt, vec3(u * .5 + own * 3.7, v * .22 + own, 0.)).a;
      float w = mix(1.25, 0., smoothstep(.25, 1., v / l)), side = 1. - abs(u); if (abs(f) > w || v > l || side < .1 * v || v < .14 * e) discard;
      e = mix(e, .5, far * .6); fine = mix(fine, .55, far); tone = fine * .55 + e * .45; high = .5 + .5 * (1. - abs(f)); alb *= (.55 + .5 * fine + .4 * (e - .5)) * mix(.82 + .3 * v, 1., far * .7); ao = mix(mix(.78, 1., smoothstep(0., .4, v)) * (.78 + .22 * (1. - f * f)), .9, far * .7); hair = 1.; spec = .1 * uFurs.z; rim = .5; vec3 s = normalize(cross(N0, T)); N = normalize(N0 + s * (u * .4 + f * .38) * (1. - far * .8));
    } else if (quill) {          /* one feather: a quill, a vane of slanting barbs that parts here and there, a round tip */
      float v = vC.a, u = vU, a = abs(u), tip = sqrt(max(0., 1. - pow(max(v - .7, 0.) / .3, 2.))), id = floor(v * 11. - a * 2.5), r = fract(sin(id * 41.7 + floor(vO.z * 9.) * 7.3 + sign(u) * 3.1) * 43758.5); if (a > tip - step(.82, r) * .35 * smoothstep(.3, 1., a) * smoothstep(.1, .0, fract(v * 11. - a * 2.5))) discard;
      float barb = .5 + .5 * sin((v * 46. - a * 11.) * 6.2832), q = smoothstep(.1, .035, a) * (1. - v * .6); tone = barb; alb *= (.86 + .16 * barb) * (.9 + .2 * wide.b) * mix(1., .72, smoothstep(.6, 1., a)); alb = mix(alb, alb * 1.7 + .015, q * .6); hair = .5; spec = .05; rim = .35; through = .35;
      vec3 s = normalize(cross(N0, T)); N = normalize(N0 + s * u * .35);
    } else if (m == 9) {          /* an eye: dark rim, iris with fine rays, pupil, and a clear wet skin over it that mirrors the sky. vC.a: 0 a round pupil, .5 an upright slit, 1 a bar lying down */
      float r = vU * 1.42, v = dot(normalize(vM), normalize(vF)), h = sqrt(max(r * r - v * v, 0.)), ray = texture(uNoise, vec2(atan(v, h) * 1.3, r * .1)).b, pu = vC.a > .75 ? length(vec2(h / .56, v / .3)) : vC.a > .25 ? length(vec2(h / .13, v / .62)) : r / .36;
      alb *= (.5 + ray) * mix(1.5, .8, smoothstep(.3, .75, r)); alb = mix(alb, vec3(.004), smoothstep(1.12, .9, pu)); alb = mix(alb, vec3(.01, .008, .007), smoothstep(.74, .88, r)); wet = 1.; rim = 0.; spec = 0.;
    } else if (m == 1 || m == 4 || m == 7) {
      vec3 w = abs(normalize(vM)); w /= w.x + w.y + w.z; vec3 q = vO * vec3(5., 5., 5.); vec4 a = texture(uPelt, vec3(q.zy, 5.)), b = texture(uPelt, vec3(q.xz, 5.)), c = texture(uPelt, vec3(q.xy, 5.)); tone = a.a * w.x + b.a * w.y + c.a * w.z;
      if (m == 1) { alb *= .45 + 1.1 * tone; spec = .2; gloss = 34.; } else if (m == 4) { alb *= .72 + .5 * tone; spec = .45; gloss = 60.; } else { alb *= .6 + .8 * tone; spec = .25; gloss = 30.; } rim = .3;
    } else if (m == 8) { alb *= .8 + .4 * wide.b; wet = .6; rim = .1; }
    else if (m == 10) { alb *= .8 + .4 * texture(uNoise, vO.zy * 9. + vO.x).b; rim = .35; }
    if (!skin && m != 5 && m != 9 && m != 2) ao = 1.;
  }
  alb *= uTint.rgb;
  float nl = dot(N, uSunDir), nv = clamp(dot(N, V), 0., 1.), sh = shadowAt(vP, N0), sky = N.y * .5 + .5; vec3 amb = mix(uGndAmb, uSkyAmb, sky), H = normalize(uSunDir + V);
  /* light creeps a little way round a furry edge, and a strand catches it along its length, not at a point */
  float wrap = hair * .22, dif = max((nl + wrap) / (1. + wrap), 0.); vec3 c = alb * (uSunCol * dif * mix(.45, 1., ao) * mix(sh, 1., 0.) + amb * ao);
  if (through > 0.) c += alb * uSunCol * through * max(-nl, 0.) * sh * vec3(1., .6, .42);
  if (hair > 0.) { vec3 t = normalize(T + N * (tone - .5) * .9); float th = dot(t, H), tv = dot(t, uSunDir), s1 = pow(max(0., 1. - th * th), 18.), s2 = pow(max(0., 1. - th * th), 70.); c += (alb * 1.1 + .035) * uSunCol * sh * ao * (s1 * .55 + s2 * .5) * spec * 4. * smoothstep(-.1, .4, nl) + uSkyAmb * (alb * .7 + .02) * pow(1. - nv, 3.) * rim * ao * (.4 + .6 * sky); c += (alb * .5 + .05) * uSunCol * sh * pow(1. - nv, 4.) * rim * smoothstep(-.25, .5, nl) ; }
  else { c += uSunCol * spec * pow(max(dot(N, H), 0.), gloss) * sh * ao + (uSkyAmb * .5) * pow(1. - nv, 4.) * rim * ao; }
  if (wet > 0.) { vec3 r = reflect(-V, N0); float f = .03 + .97 * pow(1. - nv, 5.); vec3 env = mix(uGndAmb * .7, uSkyAmb * 1.5, smoothstep(-.15, .35, r.y)); c = c * (1. - f * wet) + env * (f + .035) * wet + uSunCol * smoothstep(.978, .99, dot(r, uSunDir)) * sh * wet * 1.6 + uSkyAmb * smoothstep(.93, .97, dot(r, normalize(vec3(.25, .9, .3)))) * .7 * wet; }
  if (m == 2) c = c * .3 + alb * 1.2 + uGlow.rgb * uGlow.a * (.65 + .35 * sin(uTime * 2.4 + vO.y * 6.));
  c = mix(c, vec3(1.6, 1.5, 1.35), uTint.a);
  o = vec4(fog(c, vP), uFade);
}`];
  S.hideDepth = [HEAD + HIDEV + `
void main(){ vec4 x, y, z; carry(x, y, z); vec4 P = vec4(aPos, 1.); gl_Position = uVP * vec4(dot(x, P), dot(y, P), dot(z, P), 1.); }`, HEAD + `void main(){}`];

  /* x-ray view for the shot report and the field guide */
  const XRAYF = HEAD + `
uniform vec3 uCam; uniform vec4 uTint; uniform float uMode;
in vec3 vP; in vec3 vN; out vec4 o;
void main(){
  vec3 N = normalize(vN), V = normalize(uCam - vP);
  float f = clamp(1. - abs(dot(N, V)), 0., 1.);
  if (uMode < .5) { float a = .085 + pow(f, 2.2) * .85; o = vec4(uTint.rgb * a, a * .35); }
  else { float d = .45 + .55 * max(dot(N, normalize(vec3(.3, .8, .4))), 0.), a = uMode > 1.5 ? .84 : 1.; o = vec4(uTint.rgb * (d + pow(f, 3.) * .7) * a, a); }
}`;
  S.xray = [S.skin[0], XRAYF]; S.xrayHide = [S.hide[0], XRAYF];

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
uniform vec2 uWeed;     /* duckweed on still water, foam along the shore */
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
    float fr = .04 + .6 * pow(1. - clamp(dot(N, V), 0., 1.), 5.);
    c = mix(c, skyBase(reflect(-V, N)), fr * (1. - clamp(snow, 0., 1.) * .9));
    o = vec4(fog(c, vP), 1.); return;
  }
  vec2 w1 = texture(uNoise, p * .06 + uTime * vec2(.011, .007)).ga - .5;
  vec2 w2 = texture(uNoise, p * .17 - uTime * vec2(.013, -.017)).ga - .5;
  vec2 w3 = texture(uNoise, p * .53 + uTime * vec2(.03, .02)).ga - .5;
  vec2 w = (w1 * .5 + w2 * .32 + w3 * .22 * far) * (.12 + uSway.z * .16);
  vec3 N = normalize(vec3(w.x, 1., w.y));
  float fr = .03 + .97 * pow(1. - clamp(dot(N, V), 0., 1.), 5.);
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
  float foam = smoothstep(.16, .0, dep + (texture(uNoise, p * .5 + uTime * .02).r - .5) * .16) * uWeed.y;
  c = mix(c, (uSunCol * .4 + uSkyAmb) * .75, foam * .5);
  float al = max(smoothstep(.0, .22, dep) * mix(.62, .97, k), fr * smoothstep(.0, .06, dep));
  if (uWeed.x > 0.) {                   /* duckweed: a green skin of tiny leaves that drifts about in rafts and breaks up at the rims */
    vec2 q = p + w * 1.2 - uSway.xy * uTime * .02; vec4 a = texture(uNoise, q * .037), b = texture(uNoise, q * .19), e = texture(uNoise, q * .93), d = texture(uNoise, q * 2.7);
    float raft = a.r * .5 + b.a * .34 + e.g * .2 - mix(.78, .46, uWeed.x), grit = mix(.5, d.b, far), on = smoothstep(-.02, .035, raft + (grit - .5) * .09) * smoothstep(.01, .07, dep) * (1. - smoothstep(.62, .7, d.g) * far * .8);
    vec3 alb = mix(vec3(.11, .19, .03), vec3(.27, .36, .07), smoothstep(.25, .75, b.g * .6 + grit * .5)) * (.7 + .6 * e.r);
    c = mix(c, light(alb, normalize(N + vec3(d.g - .5, 0., d.a - .5) * .5 * far), V, sh, 1., 0., .12, .15), on); al = mix(al, 1., on);
  }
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
  /* One broken pixel (not a number, or without end) would grow into a square in the glow, and into a dotted line along the rays of the sun. So they are taken
     out first. The test looks at the bits themselves, because a compiler may take any other for needless and leave it out */
  const SOUND = `vec3 sound(vec3 c){ return clamp(mix(c, vec3(0.), greaterThanEqual(floatBitsToUint(c) & uvec3(0x7fffffffu), uvec3(0x7f800000u))), 0., 48.); }
`;
  S.bright = [FSV, HEAD + SOUND + `
uniform sampler2D uTex; uniform vec2 uPx; uniform float uCut; in vec2 v; out vec4 o;
void main(){
  vec3 c = sound(texture(uTex, v + uPx * vec2(-1., -1.)).rgb) + sound(texture(uTex, v + uPx * vec2(1., -1.)).rgb)
         + sound(texture(uTex, v + uPx * vec2(-1., 1.)).rgb) + sound(texture(uTex, v + uPx * vec2(1., 1.)).rgb);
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
  S.comp = [FSV, HEAD + SOUND + `
uniform sampler2D uTex, uBloom, uRays;
uniform vec4 uPost;    /* bloom, rays, hurt, dim */
uniform vec4 uGrade;   /* exposure, saturation, contrast, vignette */
uniform vec3 uLift, uGain;
uniform vec2 uRes;
in vec2 v; out vec4 o;
void main(){
  vec3 c = sound(texture(uTex, v).rgb);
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

  /* pieces that the ground and the grass are written with too, see turf.js */
  HM.glsl = { HEAD, ENV, HGT, GROUND, STONE, PAINT, FULL };
})(typeof window !== 'undefined' ? window : globalThis);
