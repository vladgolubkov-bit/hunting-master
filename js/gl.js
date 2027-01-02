/* Hunting Master: the WebGL2 renderer.
   R.init(canvas) once, R.loadWorld(world) per hunting ground, R.render(view) per frame.
   R.icon(w, h, paint) draws a model to a small 2D canvas for cards and reports. */
(function (root) {
  'use strict';
  const HM = root.HM, M = HM.M, m4 = HM.m4;
  const R = HM.R = { tier: 'high', scale: 1, stats: { draws: 0, tris: 0 } };

  const TIERS = {
    low: { cap: 1.25, px: 7e5, msaa: 2, sh0: 1024, sh1: 0, bloom: false, refl: 0, grass: 2600, lod: .6, sight: 220, plants: .7, amb: .5 },
    medium: { cap: 2.2, px: 1.15e6, msaa: 4, sh0: 1536, sh1: 1024, bloom: true, refl: 0, grass: 6500, lod: 1, sight: 1e9, plants: 1, amb: .8 },
    high: { cap: 1.75, px: 6e6, msaa: 4, sh0: 2048, sh1: 2048, bloom: true, refl: .42, grass: 14000, lod: 1.4, sight: 1e9, plants: 1.25, amb: 1 }
  };
  let gl, cv, q = TIERS.high, W = 0, H = 0, hdr = null, maxS = 0;
  const P = {};               // programs
  const T = {};               // shared textures
  let fbo = {}, sh = [], world = null, quad, ambVao, ambN = 0, dynVao, dynBuf, field = null, emptyVao;
  let beat = 0;
  const ray = { on: false, x: 0, y: 0, t: 0 };   /* the sun's glare carries over between frames, so it fades instead of flashing behind trees */

  /* ---------- set-up helpers ---------- */
  function shader(type, src, name) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    return { s, name, type, src };
  }
  function build(name, vs, fs) {
    const p = gl.createProgram(), a = shader(gl.VERTEX_SHADER, vs, name), b = shader(gl.FRAGMENT_SHADER, fs, name);
    gl.attachShader(p, a.s); gl.attachShader(p, b.s); gl.linkProgram(p);
    P[name] = { p, u: null, a, b };
  }
  function finish(name) {
    const o = P[name];
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) {
      const log = [gl.getShaderInfoLog(o.a.s), gl.getShaderInfoLog(o.b.s), gl.getProgramInfoLog(o.p)].filter(Boolean).join('\n');
      throw new Error('Shader ' + name + ': ' + log);
    }
    o.u = {};
    const n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const f = gl.getActiveUniform(o.p, i); o.u[f.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(o.p, f.name); }
    delete o.a; delete o.b;
  }
  function tex(w, h, ifmt, fmt, type, data, o) {
    o = o || {};
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data || null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.wrap || gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.wrap || gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.mag || gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.min || gl.LINEAR);
    if (o.mip) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  const U = (p, k, a, b, c, d) => {
    const l = p.u[k];
    if (!l) return;
    if (a.length) {
      if (a.length === 16) gl.uniformMatrix4fv(l, false, a);
      else if (a.length === 4) gl.uniform4fv(l, a);
      else if (a.length === 3) gl.uniform3fv(l, a);
      else gl.uniform2fv(l, a);
    } else if (d !== undefined) gl.uniform4f(l, a, b, c, d);
    else if (c !== undefined) gl.uniform3f(l, a, b, c);
    else if (b !== undefined) gl.uniform2f(l, a, b);
    else gl.uniform1f(l, a);
  };
  const S = (p, k, unit, t) => {
    const l = p.u[k];
    if (!l) return;
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, unit);
  };

  /* tiling noise: r and g are cloudy fields, b is fine grain, a is another cloudy field */
  function noiseTexture() {
    const n = 256, d = new Uint8Array(n * n * 4), r = M.rng(77);
    const lay = (freqs, amp) => {
      const out = new Float32Array(n * n);
      freqs.forEach((f, k) => {
        const g = new Float32Array(f * f);
        for (let i = 0; i < f * f; i++) g[i] = r();
        const a = Math.pow(amp, k);
        for (let y = 0; y < n; y++) {
          const fy = y / n * f, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), ya = y0 % f * f, yb = (y0 + 1) % f * f;
          for (let x = 0; x < n; x++) {
            const fx = x / n * f, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), xa = x0 % f, xb = (x0 + 1) % f;
            const u = g[ya + xa] + (g[ya + xb] - g[ya + xa]) * sx, v = g[yb + xa] + (g[yb + xb] - g[yb + xa]) * sx;
            out[y * n + x] += (u + (v - u) * sy) * a;
          }
        }
      });
      let lo = 1e9, hi = -1e9;
      for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
      for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
      return out;
    };
    const a = lay([4, 8, 16, 32, 64], .55), b = lay([6, 12, 24, 48, 96], .55), c = lay([64, 128, 256], .9), e = lay([8, 16, 32, 64], .6);
    for (let i = 0; i < n * n; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = e[i] * 255; }
    R.noise = d; return tex(n, n, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, d, { wrap: gl.REPEAT, min: gl.LINEAR_MIPMAP_LINEAR, mip: true });
  }

  /* the painted leaves, with their own smaller copies for far away */
  function leafTexture() {
    const l = HM.paintLeaves(R.tier === 'low' ? .5 : 1), t = gl.createTexture(), x = gl.getExtension('EXT_texture_filter_anisotropic');
    gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    l.levels.forEach((d, i) => gl.texImage2D(gl.TEXTURE_2D, i, gl.RG8, Math.max(1, l.w >> i), Math.max(1, l.h >> i), 0, gl.RG, gl.UNSIGNED_BYTE, d));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 2);
    return t;
  }

  /* small pictures of a surface, painted by the graphics chip itself, one on top of the other, each with smaller copies for far away: which way it leans, how high it lies, its tone.
     painter: the program that paints them, deep: how deep each is, more: pictures that came ready made, as heights */
  function grainTexture(n, painter, deep, more, sharp) {
    const t = gl.createTexture(), f = gl.createFramebuffer(), p = P[painter], all = deep.length, x = gl.getExtension('EXT_texture_filter_anisotropic'); let w = n, lv = 1; while (w > 1) { w >>= 1; lv++; }
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, gl.RGBA8, n, n, all);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if (x) gl.texParameterf(gl.TEXTURE_2D_ARRAY, x.TEXTURE_MAX_ANISOTROPY_EXT, sharp || 4);
    gl.activeTexture(gl.TEXTURE0); const near = { min: gl.NEAREST, mag: gl.NEAREST }, raw = tex(n, n, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, near), p2 = P.grainLean;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, n, n); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.bindVertexArray(emptyVao);
    for (let i = 0; i < all; i++) {
      const own = more && more[i]; let from = raw; if (own) from = tex(n, n, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, own, near);
      else { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, raw, 0); gl.useProgram(p.p); U(p, 'uKind', i); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i); gl.useProgram(p2.p); S(p2, 'uTex', 0, from); U(p2, 'uDeep', deep[i]); gl.drawArrays(gl.TRIANGLES, 0, 3); if (own) gl.deleteTexture(from);
    }
    gl.activeTexture(gl.TEXTURE7); gl.deleteTexture(raw);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.activeTexture(gl.TEXTURE0);
    return t;
  }

  R.init = canvas => {
    cv = canvas;
    gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    R.gl = gl;
    const f = gl.getExtension('EXT_color_buffer_float'), hf = gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('OES_texture_float_linear');
    hdr = f || hf ? { i: gl.RGBA16F, t: gl.HALF_FLOAT } : { i: gl.RGBA8, t: gl.UNSIGNED_BYTE };
    try { maxS = Math.max(0, ...gl.getInternalformatParameter(gl.RENDERBUFFER, hdr.i, gl.SAMPLES)); } catch (e) { maxS = 0; }
    const s = HM.shaders;
    for (const k in s) build(k, s[k][0], s[k][1]);
    /* the icon version of the skin shader writes finished colour with alpha */
    for (const k of ['skin', 'gear', 'hide']) build(k + 'Icon', s[k][0], s[k][1].replace('o = vec4(fog(c, vP), uFade);',
      'c *= 1.05; c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.); o = vec4(pow(c, vec3(1. / 2.2)), 1.);'));
    for (const k in P) finish(k);
    T.noise = noiseTexture();
    T.leaf = leafTexture();
    T.black = tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    emptyVao = gl.createVertexArray(); gl.vertexAttrib2f(7, HM.leafCells.solid[0], HM.leafCells.solid[1]); { const low = R.tier === 'low', g = HM.gear.paint(low); T.stone = grainTexture(low ? 256 : 512, 'grain', [.05, .06, .05, .055, .05, .018]); T.soil = R.soil = grainTexture(low ? 256 : 512, 'soil', HM.turf.DEEP, null, low ? 1 : R.tier === 'high' ? 4 : 2); T.weave = grainTexture(low ? 256 : 512, 'weave', [.02, .016, .02, .006, .03, .03, .012, .016], { 7: g.scrolls.data }); T.pelt = grainTexture(low ? 256 : 512, 'pelt', [.03, .05, .03, .03, .025, .012], null, 4); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); T.marks = tex(g.marks.n, g.marks.n, gl.R8, gl.RED, gl.UNSIGNED_BYTE, g.marks.data, { min: gl.LINEAR_MIPMAP_LINEAR, mip: true }); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }
    { const g = HM.paintSigns(); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); T.signs = tex(g.n, g.n, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, g.data, { min: gl.LINEAR_MIPMAP_LINEAR, mip: true }); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }
    quad = R.mesh({ pos: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), idx: new Uint16Array([0, 1, 2, 0, 2, 3]) });
    /* ambient particles */
    const r = M.rng(5), an = 1500, ad = new Float32Array(an * 4);
    for (let i = 0; i < an * 4; i++) ad[i] = r();
    ambVao = instVao(quad, bufferOf(ad), 16); ambN = an;
    field = HM.turf.field({ gl, mesh: R.mesh, use, set: U, count, noise: R.noise, sheet: d => { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); const t = tex(2048, 2048, gl.R8, gl.RED, gl.UNSIGNED_BYTE, d, { wrap: gl.REPEAT }); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); return t; } });
    /* CPU particles */
    dynBuf = gl.createBuffer(); dynVao = gl.createVertexArray();
    gl.bindVertexArray(dynVao); gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 44, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 44, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 44, 28);
    gl.bindVertexArray(null);
    R.setTier(R.tier);
    return true;
  };

  /* ---------- meshes ---------- */
  function bufferOf(data, target) {
    const b = gl.createBuffer();
    gl.bindBuffer(target || gl.ARRAY_BUFFER, b); gl.bufferData(target || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return b;
  }
  function attribs(m) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.bp); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    if (m.bn) { gl.bindBuffer(gl.ARRAY_BUFFER, m.bn); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 0, 0); }
    if (m.bc) { gl.bindBuffer(gl.ARRAY_BUFFER, m.bc); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0); }
    if (m.bb) { gl.bindBuffer(gl.ARRAY_BUFFER, m.bb); gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 0, 0); }
    if (m.bm) { gl.bindBuffer(gl.ARRAY_BUFFER, m.bm); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 3, gl.FLOAT, false, 0, 0); }
    if (m.bw) { gl.bindBuffer(gl.ARRAY_BUFFER, m.bw); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.UNSIGNED_BYTE, true, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, m.bf); gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 4, gl.BYTE, true, 0, 0); }
    if (m.bu) { gl.bindBuffer(gl.ARRAY_BUFFER, m.bu); gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 2, gl.UNSIGNED_SHORT, true, 0, 0); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.bi);
  }
  /* an animal's coat as hide.js painted it: the whole of it and its head, one picture on the other */
  function coatOf(c) {
    if (c.tex) return c; const t = c.tex = gl.createTexture(), n = c.n; gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, n, n, 3, 0, gl.RGBA, gl.UNSIGNED_BYTE, c.data); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); gl.activeTexture(gl.TEXTURE0); return c;
  }
  R.mesh = b => {
    gl.bindVertexArray(null);
    const bp = bufferOf(b.pos), m = { bp, bn: b.nor && bufferOf(b.nor), bc: b.col && bufferOf(b.col), bb: b.bon && bufferOf(b.bon), bm: b.mor && (b.mor === b.pos ? bp : bufferOf(b.mor)), bu: b.uv && bufferOf(b.uv), bw: b.wei && bufferOf(b.wei), bf: b.flo && bufferOf(b.flo), n: b.idx.length, ns: b.shade || b.idx.length, kind: b.gear ? 'gear' : b.hide ? 'hide' : 'skin', look: b.look, coat: b.coat && coatOf(b.coat), furry: b.furry || 0 };
    m.t = b.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    m.bi = bufferOf(b.idx, gl.ELEMENT_ARRAY_BUFFER);
    m.vao = gl.createVertexArray();
    gl.bindVertexArray(m.vao); attribs(m); gl.bindVertexArray(null);
    return m;
  };
  function instVao(m, buf, stride) {
    const v = gl.createVertexArray();
    gl.bindVertexArray(v); attribs(m);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, stride, 0); gl.vertexAttribDivisor(4, 1);
    if (stride > 16) { gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, stride, 16); gl.vertexAttribDivisor(5, 1); }
    gl.bindVertexArray(null);
    return v;
  }
  R.freeMesh = m => {
    if (!m) return;
    ['bp', 'bn', 'bc', 'bb', 'bm', 'bu', 'bw', 'bf', 'bi'].forEach(k => m[k] && gl.deleteBuffer(m[k]));
    gl.deleteVertexArray(m.vao);
  };

  /* plant models are shared between worlds */
  const vegGpu = {};
  function vegKind(kind) {
    if (vegGpu[kind]) return vegGpu[kind];
    const d = HM.models.veg(kind);
    const g = vegGpu[kind] = { d, lods: [] };
    const lod = (mesh, size) => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, 32, gl.STREAM_DRAW);
      return { mesh, buf, vao: instVao(mesh, buf, 32), arr: new Float32Array(size * 8), n: 0 };
    };
    /* a mesh that says nothing about its far shape would shrink into its root on the way to its light copy, and grow out of the ground again when someone walks up. It keeps its shape instead */
    if (d.near && d.lods.length > 1 && !d.lods[0].mor) d.lods[0].mor = d.lods[0].pos;
    d.lods.forEach(b => g.lods.push(lod(R.mesh(b), 256)));
    g.full = g.lods[0]; g.lite = g.lods[Math.min(1, g.lods.length - 1)]; g.cast = g.lods[g.lods.length - 1]; g.last = d.near ? g.lite : g.full;
    g.card = !!d.lods[0].uv && !d.skin; if (d.leafy) g.close = lod(g.full.mesh, 8);
    if (d.near) g.melt = lod(g.full.mesh, 64);
    g.edge = lod(g.last.mesh, 32);
    return g;
  }

  /* ---------- render targets ---------- */
  function colorTarget(w, h, fmt) {
    const t = tex(w, h, fmt.i, gl.RGBA, fmt.t, null), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  }
  function depthRb(w, h, s) {
    const r = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, r);
    if (s) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, w, h);
    else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r);
    return r;
  }
  function drop(o) {
    if (!o) return;
    if (o.t) gl.deleteTexture(o.t);
    if (o.f) gl.deleteFramebuffer(o.f);
    if (o.d) gl.deleteRenderbuffer(o.d);
    if (o.c) gl.deleteRenderbuffer(o.c);
  }
  function targets() {
    for (const k in fbo) drop(fbo[k]);
    fbo = {};
    const s = Math.min(q.msaa, maxS);
    fbo.res = colorTarget(W, H, hdr);
    if (s > 1) {
      const f = gl.createFramebuffer(), c = gl.createRenderbuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.bindRenderbuffer(gl.RENDERBUFFER, c);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, hdr.i, W, H);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      const d = depthRb(W, H, s);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) fbo.ms = { f, c, d, w: W, h: H };
      else { drop({ f, c, d }); maxS = 0; }
    }
    if (!fbo.ms) { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.res.f); fbo.res.d = depthRb(W, H, 0); }
    if (q.bloom) {
      const w = Math.max(8, W >> 2), h = Math.max(8, H >> 2);
      fbo.a = colorTarget(w, h, hdr); fbo.b = colorTarget(w, h, hdr); fbo.r = colorTarget(w, h, hdr); ray.on = false;
    }
    if (q.refl) {
      const w = Math.max(8, Math.round(W * q.refl)), h = Math.max(8, Math.round(H * q.refl));
      fbo.m = colorTarget(w, h, hdr); fbo.m.d = depthRb(w, h, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function shadowMap(n) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    return { t, f, n, m: m4.id(), tm: m4.id(), pl: new Float32Array(24), fresh: true };
  }
  R.setTier = t => {
    R.tier = t; q = TIERS[t] || TIERS.medium; R.q = q;
    sh.forEach(s => drop(s)); sh = [shadowMap(q.sh0), shadowMap(q.sh1 || 1)];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    W = 0;
  };
  /* call right after R.render: true if the picture came out black or the graphics driver complained */
  R.sick = () => { let bad = 0, e; while ((e = gl.getError()) && bad < 9) bad++; const p = new Uint8Array(4); let lit = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null); for (const [x, y] of [[.5, .5], [.2, .8], [.8, .8], [.3, .3], [.7, .2]]) { gl.readPixels(Math.floor(W * x), Math.floor(H * y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); if (p[0] + p[1] + p[2] > 12) lit++; } return bad > 0 || !lit; };
  R.resize = () => {
    const w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight;
    const dpr = Math.min(root.devicePixelRatio || 1, q.cap, Math.sqrt(q.px / (w * h))) * R.scale;
    const nw = Math.max(64, Math.round(w * dpr)), nh = Math.max(64, Math.round(h * dpr));
    if (nw !== W || nh !== H) { W = cv.width = nw; H = cv.height = nh; targets(); }
    return W / H;
  };

  /* ---------- worlds ---------- */
  R.loadWorld = w => {
    if (world) {
      world.chunks.forEach(c => R.freeMesh(c.m)); R.freeMesh(world.back);
      gl.deleteTexture(world.th); gl.deleteTexture(world.ts);
      if (world.flow) { gl.deleteBuffer(world.flow.b); gl.deleteVertexArray(world.flow.vao); }
    }
    sh.forEach(s => { s.fresh = true; });
    const g = world = { d: w, env: w.env, chunks: [], veg: [] };
    const N = w.n, st = w.size / N, half = w.size / 2, C = 24, hs = w.heights, V = N + 1;
    const nx = new Int8Array(V * V * 4);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const l = hs[j * V + Math.max(0, i - 1)], r = hs[j * V + Math.min(N, i + 1)], u = hs[Math.max(0, j - 1) * V + i], d = hs[Math.min(N, j + 1) * V + i];
      let a = (l - r) / (2 * st), b = 1, c = (u - d) / (2 * st);
      const k = 127 / Math.hypot(a, b, c), o = (j * V + i) * 4;
      nx[o] = a * k; nx[o + 1] = b * k; nx[o + 2] = c * k;
    }
    for (let cj = 0; cj < N; cj += C) for (let ci = 0; ci < N; ci += C) {
      const w1 = Math.min(C, N - ci), h1 = Math.min(C, N - cj), pos = new Float32Array((w1 + 1) * (h1 + 1) * 3), nor = new Int8Array((w1 + 1) * (h1 + 1) * 4), idx = new Uint16Array(w1 * h1 * 6);
      let p = 0, k = 0, lo = 1e9, hi = -1e9;
      for (let j = 0; j <= h1; j++) for (let i = 0; i <= w1; i++) {
        const s = (cj + j) * V + ci + i, y = hs[s];
        if (y < lo) lo = y; if (y > hi) hi = y;
        nor.set(nx.subarray(s * 4, s * 4 + 4), p / 3 * 4);
        pos[p++] = (ci + i) * st - half; pos[p++] = y; pos[p++] = (cj + j) * st - half;
      }
      for (let j = 0; j < h1; j++) for (let i = 0; i < w1; i++) {
        const a = j * (w1 + 1) + i, b = a + 1, c = a + w1 + 1, d = c + 1;
        idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
      }
      const r = Math.hypot(w1 * st / 2, h1 * st / 2, (hi - lo) / 2);
      g.chunks.push({ m: R.mesh({ pos, nor, idx }), x: (ci + w1 / 2) * st - half, y: (lo + hi) / 2, z: (cj + h1 / 2) * st - half, r });
    }
    g.th = tex(V, V, gl.R32F, gl.RED, gl.FLOAT, hs, { mag: gl.NEAREST, min: gl.NEAREST });
    g.ts = tex(w.splatN, w.splatN, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, w.splat);
    g.back = R.mesh(w.back);
    if (w.flow) {     /* seven numbers a corner: where it is, then across, along, what and how fast */
      const b = gl.createBuffer(), v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, w.flow, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12); gl.bindVertexArray(null);
      g.flow = { b, vao: v, n: w.flow.length / 7 };
    }
    w.veg.forEach(v => g.veg.push({ g: vegKind(v.kind), v }));
    g.hp = new Float32Array([w.size, N, 1 / w.size, w.water]);
  };

  /* ---------- per-frame state ---------- */
  const Pm = m4.id(), Vm = m4.id(), VP = m4.id(), IVP = m4.id(), VmP = m4.id(), VmVP = m4.id(), tA = m4.id(), tB = m4.id();
  const RVP = m4.id(), RIVP = m4.id(), RV = m4.id(), RP = m4.id();
  const planes = new Float32Array(24), rplanes = new Float32Array(24);
  const BIAS = new Float32Array([.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, .5, 0, .5, .5, .5, 1]);
  let cam, time = 0, noShadow = false, far0 = -1, aimT = 0; const drift = [0, 0];

  function use(name, vp, ex, ey, ez) {
    const p = P[name], e = world ? world.env : R.iconEnv;
    gl.useProgram(p.p);
    U(p, 'uVP', vp); U(p, 'uCam', ex, ey, ez); U(p, 'uTime', time); U(p, 'uT', time);
    U(p, 'uSunDir', e.sun); U(p, 'uSunCol', e.sunCol); U(p, 'uSkyAmb', e.sky); U(p, 'uGndAmb', e.gnd);
    U(p, 'uFogCol', e.fogCol); U(p, 'uFogSun', e.fogSun); U(p, 'uFog', e.fog);
    U(p, 'uSway', e.sway); U(p, 'uVeil', e.veil || 0);
    S(p, 'uNoise', 0, T.noise); S(p, 'uSh0', 3, sh[0].t); S(p, 'uSh1', 4, sh[1].t);
    if (p.u.uStone) { gl.uniform1i(p.u.uStone, 7); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D_ARRAY, T.stone); }
    if (p.u.uSoil) { gl.uniform1i(p.u.uSoil, 11); gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D_ARRAY, T.soil); }
    if (p.u.uWeave) { gl.uniform1i(p.u.uWeave, 9); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D_ARRAY, T.weave); S(p, 'uMarks', 10, T.marks); }
    if (p.u.uPelt) { gl.uniform1i(p.u.uPelt, 13); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D_ARRAY, T.pelt); gl.uniform1i(p.u.uCoatP, 14); }
    U(p, 'uShM0', sh[0].tm); U(p, 'uShM1', sh[1].tm);
    U(p, 'uShP', sh[0].tx || .1, q.sh1 ? sh[1].tx || .2 : 0, 1 / sh[0].n, noShadow ? 0 : 1);
    if (world) {
      S(p, 'uSplat', 1, world.ts); S(p, 'uHeight', 2, world.th);
      U(p, 'uHp', world.hp); U(p, 'uTerr', e.terr);
      if (p.u.uG) gl.uniform3fv(p.u.uG, e.ground);
      if (p.u.uCoat) { const l = HM.turf.look(world.d.id); gl.uniform4fv(p.u.uCoat, l.coats); gl.uniform4fv(p.u.uMean, l.means); U(p, 'uFine', R.tier === 'low' ? 0 : 1); if (R.tier === 'low') U(p, 'uTread', 0, 0, 0, 0); else U(p, 'uTread', ...field.tread(world.d.id)); S(p, 'uPrint', 12, field.prints() || T.black); gl.uniform3fv(p.u.uTint, l.tints); U(p, 'uStrew', ...l.strew); U(p, 'uWet', ...l.wet); U(p, 'uTip', e.tip); }
      if (p.u.uLand) U(p, 'uLand', e.land); if (p.u.uCliff) U(p, 'uCliff', e.cliff);
      U(p, 'uSkyTop', e.skyTop); U(p, 'uSkyMid', e.skyMid); U(p, 'uSkyP', e.skyP);
      U(p, 'uCloud', e.cloud); U(p, 'uCloudLit', e.cloudLit); U(p, 'uCloudDark', e.cloudDark);
    }
    return p;
  }
  const count = (n, k) => { R.stats.draws++; R.stats.tris += n / 3 * (k || 1); };

  function fitShadow(s, cx, cy, cz, half, dist) {
    const L = world.env.sun;
    m4.view(tA, cx + L[0] * dist, cy + L[1] * dist, cz + L[2] * dist, -L[0], -L[1], -L[2]);
    m4.ortho(tB, -half, half, -half, half, 1, dist * 2.2);
    m4.mul(s.m, tB, tA);
    /* move in whole texels so that edges don't shimmer */
    const n = s.n / 2, ox = s.m[12] * n, oy = s.m[13] * n;
    s.m[12] += (Math.round(ox) - ox) / n; s.m[13] += (Math.round(oy) - oy) / n;
    m4.mul(s.tm, BIAS, s.m); m4.planes(s.pl, s.m);
    s.tx = half * 2 / s.n;
  }

  /* fill and draw the plants seen through a set of planes */
  function drawVegLod(l, cast) {
    const n = cast ? l.mesh.ns : l.mesh.n;
    gl.bindBuffer(gl.ARRAY_BUFFER, l.buf);
    gl.bufferData(gl.ARRAY_BUFFER, l.arr.subarray(0, l.n * 8), gl.STREAM_DRAW);
    gl.bindVertexArray(l.vao);
    gl.drawElementsInstanced(gl.TRIANGLES, n, l.mesh.t, 0, l.n);
    count(n, l.n);
  }
  const put = (l, a, o) => { if (l.n * 8 >= l.arr.length) { const b = new Float32Array(l.arr.length * 2); b.set(l.arr); l.arr = b; } const t = l.n++ * 8, q = l.arr; for (let k = 0; k < 8; k++) q[t + k] = a[o + k]; };
  /* shadows: which copy of each plant goes into a map ('full', 'lite' or 'cast') */
  function vegShadow(pl, which, minSize, card) {
    for (const it of world.veg) {
      const g = it.g, d = g.d, a = it.v.data, l = g[which]; if (d.noCast || (!!l.mesh.bu && !d.skin) !== card) continue; l.n = 0;
      for (let i = 0; i < it.v.count; i++) { const o = i * 8, s = a[o + 3], r = d.r * s, hy = d.h * s * a[o + 7] * .5; if (r >= minSize && m4.inside(pl, a[o], a[o + 1] + hy, a[o + 2], Math.hypot(r, hy) * 1.06)) put(l, a, o); }
      if (l.n) drawVegLod(l, true);
    }
  }
  /* what the camera sees. Nothing may switch in one step while the hunter walks: trees are always there, a far one is a
     light copy that turns into the full tree little by little, and small plants grow out of the ground far away */
  const far2 = new Float32Array(8192); let order = [];
  function sortVeg(pl, ex, ez, lodK, near) {
    for (const it of world.veg) {
      const g = it.g, d = g.d, a = it.v.data, l1 = d.near ? d.near * lodK : 1e9, l0 = l1 * .66, far = d.far ? Math.max(l1 * 1.2 * (d.near ? 1 : 0), d.far * q.plants * lodK / q.lod) : q.sight * lodK / q.lod, fin = far * .74;
      for (const l of [g.full, g.lite, g.edge, g.close, g.melt]) if (l) l.n = 0;
      g.band = [l0, l1, fin, far]; order.length = 0;
      for (let i = 0; i < it.v.count; i++) {
        const o = i * 8, x = a[o], z = a[o + 2], s = a[o + 3], dx = x - ex, dz = z - ez, D = Math.sqrt(dx * dx + dz * dz);
        if (D > far) continue;
        const r = d.r * s, hy = d.h * s * a[o + 7] * .5;
        if ((!near && r < .6) || !m4.inside(pl, x, a[o + 1] + hy, z, Math.hypot(r, hy) * 1.06)) continue;
        far2[i] = D; order.push(i);
      }
      /* nearest first: whatever stands behind leaves already drawn costs nothing */
      if (g.card) order.sort((x, y) => far2[x] - far2[y]);
      for (const i of order) { const D = far2[i], o = i * 8; put(near && g.close && D < d.r * a[o + 3] + 3.4 ? g.close : D > fin ? g.edge : D > l1 ? g.lite : D > l0 ? g.melt : g.full, a, o); }
    }
  }
  const NOBLOCK = new Float32Array(4);
  function drawVeg(vp, ex, ey, ez, card, soft, stone) {
    const e = world.env, k = card ? 'leaf' : stone ? 'stone' : 'veg', start = n => { const p = use(n, vp, ex, ey, ez); U(p, 'uSnowC', e.snowC); if (card) { S(p, 'uLeaf', 6, T.leaf); U(p, 'uSoft', soft ? 1 : 0); U(p, 'uEye', ex, ey, ez, 1); } if (stone) S(p, 'uSigns', 8, T.signs); return p; }, other = g => g.card !== card || !!g.d.skin !== !!stone;
    const skin = (p, d) => { U(p, 'uMat', d.mat); if (stone) { U(p, 'uSkin', d.skin); U(p, 'uOver', d.over); U(p, 'uWear', d.wear); U(p, 'uBlock', d.block || NOBLOCK); U(p, 'uSign', d.sign || NOBLOCK); U(p, 'uWood', d.wood || NOBLOCK); } };
    if (card && soft) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    let p = start(k), melt = false, close = false;
    for (const it of world.veg) {
      const g = it.g, d = g.d; if (other(g)) continue;
      if (g.edge.n || (g.melt && g.melt.n)) melt = true; if (g.close && g.close.n) close = true;
      skin(p, d); if (d.two) gl.disable(gl.CULL_FACE);
      if (g.full.n) drawVegLod(g.full); if (g.lite !== g.full && g.lite.n) drawVegLod(g.lite);
      if (d.two) gl.enable(gl.CULL_FACE);
    }
    if (melt) {
      p = start(k + 'Melt');
      for (const it of world.veg) {
        const g = it.g, d = g.d, b = g.band; if (other(g) || (!g.edge.n && !(g.melt && g.melt.n))) continue;
        skin(p, d); if (d.two) gl.disable(gl.CULL_FACE);
        if (g.melt && g.melt.n) { U(p, 'uBand', b[0], b[1]); drawVegLod(g.melt); }
        if (g.edge.n) { U(p, 'uBand', b[2], b[3]); drawVegLod(g.edge); }
        if (d.two) gl.enable(gl.CULL_FACE);
      }
    }
    if (close) { p = start('leafNear'); for (const it of world.veg) if (it.g.close && it.g.close.n) { U(p, 'uMat', it.g.d.mat); U(p, 'uNear', it.g.d.thin || [1.5, 3.3]); if (it.g.d.two) gl.disable(gl.CULL_FACE); drawVegLod(it.g.close); if (it.g.d.two) gl.enable(gl.CULL_FACE); } }
    if (card && soft) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  }
  const PLAIN = new Float32Array(24);
  /* what the camp is furnished with in one way, weapons and hunters in another, animals in a third */
  function drawObjs(list, vp, ex, ey, ez, set) { for (const k of ['skin', 'gear', 'hide']) { let p = null; for (const o of list) if (o.mesh.kind === k) { if (!p) { p = use(k, vp, ex, ey, ez); if (set) set(p); } drawObj(p, o); } } }
  function drawObj(p, o, depth) {
    const g = depth && o.cast || o.mesh;
    gl.uniform4fv(p.u.uB, o.b.length > o.nb * 12 ? o.b.subarray(0, o.nb * 12) : o.b);
    if (!depth) {
      const t = o.tint, g = o.glow;
      if (t) U(p, 'uTint', t[0], t[1], t[2], t[3]); else U(p, 'uTint', 1, 1, 1, 0);
      if (g) U(p, 'uGlow', g[0], g[1], g[2], g[3]); else U(p, 'uGlow', 0, 0, 0, 0);
      U(p, 'uFade', o.fade === undefined ? 1 : o.fade); if (p.u.uLook) gl.uniform4fv(p.u.uLook, o.mesh.look || PLAIN);
      if (p.u.uRect) { const c = o.mesh.coat; gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D_ARRAY, c.tex); gl.uniform4fv(p.u.uRect, c.rect); U(p, 'uFurs', c.furs); U(p, 'uSize', c.size); }
    }
    gl.bindVertexArray(g.vao); if (p.u.uShell) U(p, 'uShell', 0, 0, 0, 0);
    if (g.kind !== 'hide') { gl.drawElements(gl.TRIANGLES, g.n, g.t, 0); count(g.n); return; }
    /* the skin is closed, so nobody sees its inside. Hair, ears and feathers are thin and show both sides. Close up, hair also stands off the skin */
    const hairs = !depth && p.u.uShell && g.furry && o.hairs || 0; gl.enable(gl.CULL_FACE); gl.drawElements(gl.TRIANGLES, g.ns, g.t, 0);
    for (let i = 1; i <= hairs; i++) { U(p, 'uShell', i / hairs, g.furry * (o.hair === undefined ? 1 : o.hair), 0, 0); gl.drawElements(gl.TRIANGLES, g.ns, g.t, 0); count(g.ns); }
    gl.disable(gl.CULL_FACE); if (hairs) U(p, 'uShell', 0, 0, 0, 0); if (g.n > g.ns) gl.drawElements(gl.TRIANGLES, g.n - g.ns, g.t, g.ns * (g.t === gl.UNSIGNED_INT ? 4 : 2)); count(g.n);
  }
  function shadowPass(s, objs, minSize, which) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.f);
    gl.viewport(0, 0, s.n, s.n);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3);
    gl.disable(gl.CULL_FACE);
    let p = P.vegDepth;
    gl.useProgram(p.p); U(p, 'uVP', s.m); U(p, 'uT', time); U(p, 'uSway', world.env.sway);
    vegShadow(s.pl, which, minSize, false);
    p = P.leafDepth; gl.useProgram(p.p); U(p, 'uVP', s.m); U(p, 'uT', time); U(p, 'uSway', world.env.sway); S(p, 'uLeaf', 6, T.leaf); { const d = world.env.sun; U(p, 'uEye', d[0], d[1], d[2], 0); }
    vegShadow(s.pl, which, minSize, true);
    for (const k of ['skin', 'hide']) { p = P[k + 'Depth']; gl.useProgram(p.p); U(p, 'uVP', s.m); for (const o of objs) if ((o.mesh.kind === 'hide') === (k === 'hide') && !o.noCast && m4.inside(s.pl, o.x, o.y, o.z, o.r)) drawObj(p, o, true); }
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  function drawScene(vp, ivp, pl, ex, ey, ez, v, refl) {
    const e = world.env;
    let p; gl.disable(gl.CULL_FACE); drawObjs(v.objs.filter(o => m4.inside(pl, o.x, o.y, o.z, o.r)), vp, ex, ey, ez); gl.enable(gl.CULL_FACE);
    const zoom = M.clamp(1.05 / cam.fov, 1, 6);
    sortVeg(pl, ex, ez, refl ? .5 : q.lod * zoom, !refl);
    drawVeg(vp, ex, ey, ez, false); drawVeg(vp, ex, ey, ez, false, false, true);
    if (!refl) field.draw(vp, pl, cam, world.d, R.tier, H, [Vm[0], Vm[8]], v.push);
    p = use('terrain', vp, ex, ey, ez);
    for (const c of world.chunks) if (m4.inside(pl, c.x, c.y, c.z, c.r)) { gl.bindVertexArray(c.m.vao); gl.drawElements(gl.TRIANGLES, c.m.n, c.m.t, 0); count(c.m.n); }
    drawVeg(vp, ex, ey, ez, true, !refl && !!fbo.ms);
    p = use('back', vp, ex, ey, ez);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(world.back.vao); gl.drawElements(gl.TRIANGLES, world.back.n, world.back.t, 0); count(world.back.n);
    p = use('sky', vp, ex, ey, ez);
    U(p, 'uIVP', ivp);
    gl.depthMask(false);
    gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); count(3);
    gl.depthMask(true); gl.enable(gl.CULL_FACE);
  }
  function fullscreen(p) { gl.useProgram(p.p); gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  /* ---------- one frame ---------- */
  R.render = v => {
    if (!world || gl.isContextLost()) return;
    const asp = R.resize(), e = world.env;
    { const d = Math.max(0, Math.min(.2, v.t - time)) * e.sway[2]; drift[0] += e.sway[0] * d; drift[1] += e.sway[1] * d; }
    cam = v.cam; time = v.t; R.stats.draws = 0; R.stats.tris = 0;
    const cp = Math.cos(cam.pitch), fx = Math.sin(cam.yaw) * cp, fy = Math.sin(cam.pitch), fz = Math.cos(cam.yaw) * cp;
    m4.persp(Pm, cam.fov, asp, .1, 1100);
    m4.view(Vm, cam.x, cam.y, cam.z, fx, fy, fz, cam.roll || 0);
    m4.mul(VP, Pm, Vm); m4.inv(IVP, VP); m4.planes(planes, VP);
    R.vp = VP; R.asp = asp;
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);

    /* shadows: one tight map around the hunter, one wide. Through a scope nobody sees what lies at his feet,
       so the tight one goes to where he looks: shadows stay as sharp out there as they are close by */
    let s0 = v.sh0 || 24, x0 = cam.x + fx * s0 * .62, y0 = cam.y - 1, z0 = cam.z + fz * s0 * .62; const near = M.smooth(1.35, 2, 1.05 / cam.fov);
    if (near > 0 && !v.sh0 && world.d.trace) {
      const F = 190, hit = world.d.trace([cam.x, cam.y, cam.z], [cam.x + fx * F, cam.y + fy * F, cam.z + fz * F]), d = hit ? hit.t * F : F * .6, dt = Math.min(.2, Math.max(0, v.t - aimT)); far0 = far0 < 0 || v.t - aimT > .5 ? d : M.damp(far0, d, 7, dt); aimT = v.t;
      const half = Math.pow(1.22, Math.round(Math.log(M.clamp(far0 * Math.tan(cam.fov / 2) * asp * 1.3 + 2, 6, 30)) / Math.log(1.22)));      /* in steps, or the edges would crawl */
      s0 = M.lerp(s0, half, near); x0 = M.lerp(x0, cam.x + fx * far0, near); y0 = M.lerp(y0, cam.y + fy * far0, near); z0 = M.lerp(z0, cam.z + fz * far0, near);
    } else far0 = -1;
    fitShadow(sh[0], x0, y0, z0, s0, 130);
    shadowPass(sh[0], v.objs, 0, { high: 'full', medium: 'lite' }[R.tier] || 'cast');
    if (q.sh1) {
      const s1 = v.sh1 || 95;   /* far shadows are soft: every second frame is enough below the top setting */
      if (R.tier === 'high' || ++beat % 2 || sh[1].fresh) { sh[1].fresh = false; fitShadow(sh[1], cam.x + fx * s1 * .7, cam.y - 1, cam.z + fz * s1 * .7, s1, 190);
      shadowPass(sh[1], v.objs, 1, 'cast'); }
    }

    R.stats.shadow = R.stats.tris;
    /* mirror pass for lakes */
    const wy = world.d.water, wet = world.d.hasWater && !e.ice && !e.lava, mirror = wet && fbo.m && cam.y > wy;
    if (mirror) {
      const f = fbo.m;
      gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.viewport(0, 0, f.w, f.h); gl.clear(gl.DEPTH_BUFFER_BIT);
      /* view * reflection about y = wy */
      const rm = tA; rm.fill(0); rm[0] = 1; rm[5] = -1; rm[10] = 1; rm[13] = 2 * wy; rm[15] = 1;
      m4.mul(RV, Vm, rm); m4.copy(RP, Pm);
      /* clip everything under the surface with an oblique near plane */
      const nx = RV[4], ny = RV[5], nz = RV[6], px = RV[4] * (wy + .02) + RV[12], py = RV[5] * (wy + .02) + RV[13], pz = RV[6] * (wy + .02) + RV[14];
      const cw = -(nx * px + ny * py + nz * pz);
      const qx = (Math.sign(nx) + RP[8]) / RP[0], qy = (Math.sign(ny) + RP[9]) / RP[5], qz = -1, qw = (1 + RP[10]) / RP[14];
      const k = 2 / (nx * qx + ny * qy + nz * qz + cw * qw);
      RP[2] = nx * k; RP[6] = ny * k; RP[10] = nz * k + 1; RP[14] = cw * k;
      m4.mul(RVP, RP, RV);
      m4.mul(tB, Pm, RV); m4.inv(RIVP, tB); m4.planes(rplanes, tB);
      gl.frontFace(gl.CW);
      drawScene(RVP, RIVP, rplanes, cam.x, 2 * wy - cam.y, cam.z, v, true);
      gl.frontFace(gl.CCW);
    }

    if (R.tier !== 'low') { gl.activeTexture(gl.TEXTURE12); field.tend(world.d, cam); }
    /* main pass */
    const main = fbo.ms || fbo.res;
    gl.bindFramebuffer(gl.FRAMEBUFFER, main.f);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (v.vm && v.vm.length) {
      m4.persp(VmP, v.vmFov || .9, asp, .02, 20);
      m4.mul(VmVP, VmP, Vm);
      gl.depthRange(0, .04);
      gl.disable(gl.CULL_FACE); drawObjs(v.vm, VmVP, cam.x, cam.y, cam.z, p => U(p, 'uFog', e.fog[0], e.fog[1], e.fog[2], 0)); gl.enable(gl.CULL_FACE);
      gl.depthRange(.04, 1);
    }
    drawScene(VP, IVP, planes, cam.x, cam.y, cam.z, v, false);
    if (world.d.hasWater) {
      const p = use('water', VP, cam.x, cam.y, cam.z);
      S(p, 'uRefl', 5, mirror ? fbo.m.t : T.black);
      U(p, 'uWat', mirror ? 1 : 0, e.lava ? 2 : e.ice ? 1 : 0, e.clarity || .9, asp); U(p, 'uSpring', e.spring); U(p, 'uWeed', ...(HM.turf.look(world.d.id).water || [0, 1]));
      U(p, 'uShal', e.shallow); U(p, 'uDeep', e.deep); U(p, 'uRes', W, H);
      gl.disable(gl.CULL_FACE);
      if (!e.ice && !e.lava) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
      gl.bindVertexArray(waterMesh().vao); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); count(6);
      gl.depthMask(true); gl.enable(gl.CULL_FACE);
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    if (world.flow) { use('flow', VP, cam.x, cam.y, cam.z); gl.bindVertexArray(world.flow.vao); gl.drawArrays(gl.TRIANGLES, 0, world.flow.n); count(world.flow.n); }
    if (e.amb) {
      const p = use('amb', VP, cam.x, cam.y, cam.z); U(p, 'uDrift', drift[0], drift[1]);
      U(p, 'uRight', Vm[0], Vm[4], Vm[8]); U(p, 'uUp', Vm[1], Vm[5], Vm[9]);
      for (const a of e.amb) { if (a.n < 1) continue;
        U(p, 'uAmb', a.p); U(p, 'uAmbA', a.a); U(p, 'uAmbB', a.b);
        const n = Math.round(Math.min(ambN, a.n) * q.amb);
        gl.bindVertexArray(ambVao); gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, n); count(6, n);
      }
    }
    if (v.dyn && v.dyn.n) {
      const p = use('dyn', VP, cam.x, cam.y, cam.z);
      gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
      gl.bufferData(gl.ARRAY_BUFFER, v.dyn.a.subarray(0, v.dyn.n * 11), gl.STREAM_DRAW);
      gl.bindVertexArray(dynVao); gl.drawArrays(gl.TRIANGLES, 0, v.dyn.n); count(v.dyn.n);
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.depthRange(0, 1);

    /* resolve and finish */
    if (fbo.ms) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo.res.f);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      if (gl.invalidateFramebuffer) gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    let rays = 0, shine = false;
    if (q.bloom) {
      const a = fbo.a, b = fbo.b;
      let p = P.bright;
      gl.viewport(0, 0, a.w, a.h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.useProgram(p.p);
      S(p, 'uTex', 0, fbo.res.t); U(p, 'uPx', 1 / W, 1 / H); U(p, 'uCut', e.cut || 1.1); fullscreen(p);
      /* sun position on screen for light shafts */
      const L = e.sun, sx = VP[0] * L[0] + VP[4] * L[1] + VP[8] * L[2], sy = VP[1] * L[0] + VP[5] * L[1] + VP[9] * L[2], sw = VP[3] * L[0] + VP[7] * L[1] + VP[11] * L[2];
      if (sw > .05 && e.rays) {
        const ux = sx / sw * .5 + .5, uy = sy / sw * .5 + .5, off = Math.max(Math.abs(ux - .5), Math.abs(uy - .5));
        rays = e.rays * M.smooth(1.5, .55, off);
        if (rays > .01) {
          p = P.rays; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.r.f); gl.useProgram(p.p);
          const now = performance.now(), k = ray.on ? Math.min(1, 1 - Math.exp((ray.t - now) / 110) + (Math.abs(ux - ray.x) + Math.abs(uy - ray.y)) * 5) : 1;
          if (k < 1) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, k); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); }
          S(p, 'uTex', 0, a.t); U(p, 'uSun', ux, uy, 1); fullscreen(p); gl.disable(gl.BLEND);
          ray.x = ux; ray.y = uy; ray.t = now; shine = true;
        }
      }
      p = P.blur; gl.useProgram(p.p);
      for (let i = 0; i < 2; i++) {
        const k = 1 + i * 1.6;
        gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); S(p, 'uTex', 0, a.t); U(p, 'uPx', k / a.w, 0); fullscreen(p);
        gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); S(p, 'uTex', 0, b.t); U(p, 'uPx', 0, k / a.h); fullscreen(p);
      }
    }
    ray.on = shine;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    const p = P.comp, po = v.post || {};
    gl.useProgram(p.p);
    S(p, 'uTex', 0, fbo.res.t); S(p, 'uBloom', 1, q.bloom ? fbo.a.t : T.black); S(p, 'uRays', 2, q.bloom ? fbo.r.t : T.black);
    U(p, 'uPost', q.bloom ? e.bloom || .5 : 0, rays, po.hurt || 0, po.dim || 0);
    U(p, 'uGrade', e.grade); U(p, 'uLift', e.lift); U(p, 'uGain', e.gain); U(p, 'uRes', W, H);
    fullscreen(p);
  };
  let wm = null;
  const waterMesh = () => wm || (wm = R.mesh({ pos: new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), idx: new Uint16Array([0, 2, 1, 0, 3, 2]) }));

  /* world point to screen fraction; null when behind the camera */
  R.project = (x, y, z) => {
    const m = R.vp;
    if (!m) return null;
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w < .1) return null;
    return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5, .5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5, w];
  };

  /* ---------- models drawn to small canvases ---------- */
  R.iconEnv = {
    sun: [.42, .74, .52], sunCol: [2.15, 2.0, 1.78], sky: [.62, .68, .8], gnd: [.36, .31, .26],
    fogCol: [0, 0, 0], fogSun: [0, 0, 0], fog: [0, 0, 0, 0], sway: [0, 0, 0, 0], veil: -1
  };
  let ic = null;
  /* paint(draw, set): set(vp, eye) once, then draw(object, mode): 'solid', 'xray' (see-through), 'organ' (always on top) or 'lung' (on top, lets a little through) */
  R.icon = (w, h, paint) => {
    const s = 2, pw = Math.round(w * s), ph = Math.round(h * s);
    if (!ic || ic.w < pw || ic.h < ph) {
      if (ic) { drop(ic.ms); drop(ic.res); }
      const iw = Math.max(pw, ic ? ic.w : 0), ih = Math.max(ph, ic ? ic.h : 0), f8 = { i: gl.RGBA8, t: gl.UNSIGNED_BYTE };
      const f = gl.createFramebuffer(), c = gl.createRenderbuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, c);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, iw, ih);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      const d = depthRb(iw, ih, 4);
      ic = { w: iw, h: ih, ms: { f, c, d }, res: colorTarget(iw, ih, f8) };
    }
    const keep = world; world = null; noShadow = true;
    gl.bindFramebuffer(gl.FRAMEBUFFER, ic.ms.f);
    gl.viewport(0, 0, pw, ph); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, pw, ph);
    gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.clearColor(0, 0, 0, 1);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    let vp = null, eye = [0, 0, 5], mode = '', p = null;
    paint((o, m) => {
      const kind = o.mesh.kind; m = m || 'solid';
      if (m + kind !== mode) {
        mode = m + kind;
        gl.disable(gl.BLEND); gl.depthMask(true);
        if (m === 'solid') { p = use(kind + 'Icon', vp, eye[0], eye[1], eye[2]); gl.enable(gl.DEPTH_TEST); }
        else {
          p = use(kind === 'hide' ? 'xrayHide' : 'xray', vp, eye[0], eye[1], eye[2]);
          U(p, 'uMode', m === 'organ' ? 1 : m === 'lung' ? 2 : 0); if (m === 'xray') gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);
          if (m !== 'organ') { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
        }
      }
      drawObj(p, o);
    }, (m, e) => { vp = m; eye = e; }, pw / ph);
    gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ic.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, ic.res.f);
    gl.blitFramebuffer(0, 0, pw, ph, 0, 0, pw, ph, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, ic.res.f);
    const px = new Uint8Array(pw * ph * 4);
    gl.readPixels(0, 0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    world = keep; noShadow = false;
    const c = document.createElement('canvas'); c.width = pw; c.height = ph;
    const x = c.getContext('2d'), im = x.createImageData(pw, ph);
    for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
      const a = ((ph - 1 - j) * pw + i) * 4, b = (j * pw + i) * 4, al = px[a + 3];
      const k = al ? 255 / al : 0;
      im.data[b] = px[a] * k; im.data[b + 1] = px[a + 1] * k; im.data[b + 2] = px[a + 2] * k; im.data[b + 3] = al;
    }
    x.putImageData(im, 0, 0);
    return c;
  };
})(typeof window !== 'undefined' ? window : globalThis);
