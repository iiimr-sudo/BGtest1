const VS = `#version 300 es
void main(){ gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D t; uniform int lod; uniform ivec2 size; uniform bool same, srgb; out uvec4 o; vec4 c[16];
vec4 get(ivec2 p){ p = min(p, size - 1); vec4 q = same ? texelFetch(t, p, lod) : textureLod(t, (vec2(p) + 0.5) / vec2(size), float(lod));
  if (srgb) q.rgb = mix(q.rgb * 12.92, 1.055 * pow(max(q.rgb, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), q.rgb)); return clamp(q, 0.0, 1.0) * 255.0; }
int W(int i){ return (i * 64 * 2 + 15) / 30; }
void snap(vec4 e, out ivec4 q, out int p){ float best = 1e9; for (int k = 0; k < 2; k++) { ivec4 a = clamp(ivec4(floor((e - float(k)) * 0.5 + 0.5)), 0, 127); vec4 d = vec4(a * 2 + k) - e; float r = dot(d, d); if (r < best) { best = r; q = a; p = k; } } }
int near(vec4 v, vec4 a, vec4 d, float l){ return int(clamp(floor(dot(v - a, d) * l * 15.0 + 0.5), 0.0, 15.0)); }
void main(){
  ivec2 b = ivec2(gl_FragCoord.xy) * 4; vec4 m = vec4(0.0), lo = vec4(255.0), hi = vec4(0.0);
  for (int i = 0; i < 16; i++) { c[i] = get(b + ivec2(i & 3, i >> 2)); m += c[i]; lo = min(lo, c[i]); hi = max(hi, c[i]); } m /= 16.0;
  mat4 C = mat4(0.0); for (int i = 0; i < 16; i++) { vec4 d = c[i] - m; C += outerProduct(d, d); }
  vec4 x = hi - lo; { vec4 g = vec4(C[0][0], C[1][1], C[2][2], C[3][3]); int k = 0; for (int i = 1; i < 4; i++) if (g[i] > g[k]) k = i; if (g[k] > 0.0) x = C[k]; }
  for (int k = 0; k < 6; k++) { vec4 y = C * x; float l = max(max(abs(y.x), abs(y.y)), max(abs(y.z), abs(y.w))); if (l < 1e-6) break; x = y / l; } float l2 = dot(x, x); x = l2 > 1e-9 ? x / sqrt(l2) : vec4(0.0);
  float s0 = 1e9, s1 = -1e9; for (int i = 0; i < 16; i++) { float s = dot(c[i] - m, x); s0 = min(s0, s); s1 = max(s1, s); }
  vec4 e0 = clamp(m + x * s0, 0.0, 255.0), e1 = clamp(m + x * s1, 0.0, 255.0); ivec4 q0, q1; int p0, p1; float best = 1e12; ivec4 Q0 = ivec4(0), Q1 = ivec4(0); int P0 = 0, P1 = 0; int I[16];
  for (int go = 0; go < 4; go++) {
    snap(e0, q0, p0); snap(e1, q1, p1); vec4 a = vec4(q0 * 2 + p0), z = vec4(q1 * 2 + p1), d = z - a; float dd = dot(d, d), l = dd > 0.0 ? 1.0 / dd : 0.0, er = 0.0; int J[16];
    float aa = 0.0, ab = 0.0, bb = 0.0; vec4 ax = vec4(0.0), bx = vec4(0.0);
    for (int i = 0; i < 16; i++) { int j = near(c[i], a, d, l); J[i] = j; float w = float(W(j)) / 64.0; vec4 r = floor(mix(a, z, w) + 0.5) - c[i]; er += dot(r, r); float u = 1.0 - w; aa += u * u; ab += u * w; bb += w * w; ax += c[i] * u; bx += c[i] * w; }
    if (er < best) { best = er; Q0 = q0; Q1 = q1; P0 = p0; P1 = p1; I = J; }
    float det = aa * bb - ab * ab; if (abs(det) < 1e-4) break; e0 = clamp((ax * bb - bx * ab) / det, 0.0, 255.0); e1 = clamp((bx * aa - ax * ab) / det, 0.0, 255.0);
  }
  if (I[0] > 7) { ivec4 q = Q0; Q0 = Q1; Q1 = q; int p = P0; P0 = P1; P1 = p; for (int i = 0; i < 16; i++) I[i] = 15 - I[i]; }
  uvec4 A = uvec4(Q0), B = uvec4(Q1); o = uvec4(64u | A.r << 7 | B.r << 14 | A.g << 21 | B.g << 28, B.g >> 4 | A.b << 3 | B.b << 10 | A.a << 17 | B.a << 24 | uint(P0) << 31, uint(P1) | uint(I[0]) << 1, 0u);
  for (int i = 1; i < 8; i++) o.z |= uint(I[i]) << (4 * i); for (int i = 8; i < 16; i++) o.w |= uint(I[i]) << (4 * (i - 8));
}`;
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });      // not setTimeout: a page nobody looks at gets that only once a second
let ready = null;
export function prepare(renderer) {
  const gl = renderer.getContext(); if (ready || !gl.getExtension('EXT_texture_compression_bptc')) return ready; gl.getExtension('KHR_parallel_shader_compile');
  const P = gl.createProgram(), S = [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].map(([k, s]) => { const q = gl.createShader(k); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(P, q); return q; }); gl.linkProgram(P); return ready = { P, S };
}
export async function pack(renderer, textures, { least = 256, rest = 60, group = 8, on = null } = {}) {
  const gl = renderer.getContext(), ext = gl.getExtension('EXT_texture_compression_bptc'), out = { n: 0, was: 0, now: 0, ms: 0, left: 0 }; if (!ext) return out; const t00 = performance.now(), { P, S } = prepare(renderer);
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(S.map(q => gl.getShaderInfoLog(q)).join() + gl.getProgramInfoLog(P)); out.program = Math.round(performance.now() - t00); ready = null;
  const u = {}; for (const k of ['t', 'lod', 'size', 'same', 'srgb']) u[k] = gl.getUniformLocation(P, k); const fb = gl.createFramebuffer(), va = gl.createVertexArray(), room = new Map(), up4 = v => Math.max(4, Math.round(v / 4) * 4), an = gl.getExtension('EXT_texture_filter_anisotropic');
  const by = new Map(); for (const t of new Set(textures)) { const i = t && t.image; if (!t || !t.isTexture || t.isCompressedTexture || t.isDataTexture || t.isCanvasTexture || t.isVideoTexture || t.isRenderTargetTexture || t.isDataArrayTexture || t.isCubeTexture || t.userData.live || !t.version || t.type !== 1009 || t.format !== 1023 || t.premultiplyAlpha || !(i instanceof ImageBitmap || i instanceof HTMLImageElement) || Math.min(i.width, i.height) < least) continue; let a = by.get(t.source); if (!a) by.set(t.source, a = []); a.push(t); }
  const wait = []; let t0 = performance.now(), k = 0;
  const settle = () => { for (const { ts, buf, w, h, lv, F, par, af, at, was } of wait.splice(0)) {
    const neu = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, neu); gl.texStorage2D(gl.TEXTURE_2D, lv, F, w, h); for (const [q, v] of par) gl.texParameteri(gl.TEXTURE_2D, q, v); if (an && af > 1) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, af);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, buf); at.forEach(([o, n], l) => gl.compressedTexSubImage2D(gl.TEXTURE_2D, l, 0, 0, Math.max(1, w >> l), Math.max(1, h >> l), F, n, o)); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); gl.deleteBuffer(buf);
    const er = gl.getError(); if (er) { console.warn('pack', ts[0].name, w, h, er); gl.deleteTexture(neu); out.left++; continue; }
    out.n++; out.was += was; for (const [, n] of at) out.now += n;
    let users = ts.length; for (const t of ts) { t.dispose(); const q = renderer.properties.get(t); q.__webglTexture = neu; q.__version = t.version; const bye = () => { t.removeEventListener('dispose', bye); renderer.properties.remove(t); if (!--users) gl.deleteTexture(neu); }; t.addEventListener('dispose', bye); } }
    renderer.resetState(); };
  for (const list of by.values()) { k++;
    const sets = new Map(); for (const t of list) { renderer.initTexture(t); const g = renderer.properties.get(t).__webglTexture; if (!g) continue; let a = sets.get(g); if (!a) sets.set(g, a = []); a.push(t); }
    for (const [g, ts] of sets) { const t = ts[0], w0 = t.image.width, h0 = t.image.height, w = up4(w0), h = up4(h0), mip = t.generateMipmaps && t.minFilter > 1003 && t.minFilter !== 1006, lv = mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, S = t.colorSpace === 'srgb', F = S ? ext.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT : ext.COMPRESSED_RGBA_BPTC_UNORM_EXT;
      if (Math.floor(Math.log2(Math.max(w0, h0))) + 1 < lv) { out.left++; continue; }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, g); const par = [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].map(q => [q, gl.getTexParameter(gl.TEXTURE_2D, q)]), af = an ? gl.getTexParameter(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT) : 1;
      const bw0 = w / 4, bh0 = h / 4, key = bw0 + 'x' + bh0; let tgt = room.get(key); if (!tgt) { tgt = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tgt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, bw0, bh0); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.bindTexture(gl.TEXTURE_2D, null); room.set(key, tgt); }
      gl.useProgram(P); gl.bindVertexArray(va); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tgt, 0); for (const c of [gl.BLEND, gl.DEPTH_TEST, gl.STENCIL_TEST, gl.SCISSOR_TEST, gl.CULL_FACE, gl.POLYGON_OFFSET_FILL, gl.SAMPLE_ALPHA_TO_COVERAGE]) gl.disable(c); gl.colorMask(true, true, true, true); gl.uniform1i(u.t, 0); gl.uniform1i(u.srgb, S ? 1 : 0); gl.uniform1i(u.same, w === w0 && h === h0 ? 1 : 0);
      const at = []; let all = 0; for (let l = 0; l < lv; l++) { const n = Math.ceil(Math.max(1, w >> l) / 4) * Math.ceil(Math.max(1, h >> l) / 4) * 16; at.push([all, n]); all += n; }
      const buf = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, all, gl.STREAM_COPY);
      for (let l = 0; l < lv; l++) { const lw = Math.max(1, w >> l), lh = Math.max(1, h >> l), bw = Math.ceil(lw / 4), bh = Math.ceil(lh / 4); gl.uniform1i(u.lod, l); gl.uniform2i(u.size, lw, lh); gl.viewport(0, 0, bw, bh); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, bw, bh, gl.RGBA_INTEGER, gl.UNSIGNED_INT, at[l][0]); }
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); wait.push({ ts, buf, w, h, lv, F, par, af, at, was: w0 * h0 * 4 * (mip ? 4 / 3 : 1) });
    }
    renderer.resetState(); if (wait.length >= group) settle(); if (on) on(k / by.size); if (performance.now() - t0 > rest) { await breathe(); t0 = performance.now(); } }
  settle(); for (const q of room.values()) gl.deleteTexture(q); gl.deleteFramebuffer(fb); gl.deleteVertexArray(va); gl.deleteProgram(P); for (const q of S) gl.deleteShader(q); renderer.resetState();
  out.was = Math.round(out.was / 1048576); out.now = Math.round(out.now / 1048576); out.ms = Math.round(performance.now() - t00); return out;
}
export function pictures(root) { const S = new Set(), put = t => { if (t && t.isTexture) S.add(t); }; root.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) { for (const k in m) put(m[k]); if (m.uniforms) for (const k in m.uniforms) put(m.uniforms[k].value); } }); return S; }
