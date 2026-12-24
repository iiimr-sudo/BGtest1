import * as THREE from 'three';
const CALM = 30, FIRST = 8, AHEAD = 6, FAR = 46;      // pictures without a change before something counts as standing still; metres you may go before it is drawn anew; how far ahead of you it is laid; and from where on nobody sees whether a shadow is still right
const N = 16;
function makePatch() {
  const P = [], K = [], g = new THREE.BufferGeometry(); for (let k = 0; k < N * N; k++) { const x = (k % N) / N * 2 - 1, y = Math.floor(k / N) / N * 2 - 1, s = 2 / N; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { P.push(x + a * s, y + b * s, 0); K.push(k); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('tile', new THREE.Float32BufferAttribute(K, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 9);
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { t: { value: null }, on: { value: new Int32Array(N * N / 32) } }, depthFunc: THREE.AlwaysDepth, depthWrite: true, side: THREE.DoubleSide, toneMapped: false, blending: THREE.NoBlending,
    vertexShader: `precision highp float; precision highp int; in vec3 position; in float tile; uniform int on[${N * N / 32}]; void main(){ int k = int(tile + 0.5); gl_Position = ((on[k >> 5] >> (k & 31)) & 1) == 1 ? vec4(position.xy, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `precision highp float; precision highp int; uniform highp sampler2D t; out vec4 c;\n#include <packing>\nvoid main(){ c = texelFetch(t, ivec2(gl_FragCoord.xy), 0); gl_FragDepth = clamp(unpackRGBAToDepth(c), 0.0, 1.0); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}
export function stillShadows({ renderer, scene, sun, reach = 60 }) {
  const SM = renderer.shadowMap, draw = SM.render, wipe = renderer.clear, no = () => {}, A = new THREE.Vector3(1e9, 0, 0), D = new THREE.Vector3(), W = new THREE.Vector3(), Z = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const patch = makePatch(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), on = patch.material.uniforms.on.value, V = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Matrix4(), bones = new Set(); let copy = null, map = null, dirty = true, all = [], held = [], pass = 0, kept = 0, had = 0, wait = 0, since = 0, turn = 1; const out = { on: true, drawn: 0, moving: 0, still: 0, why: {} }, why = k => { out.why[k] = (out.why[k] || 0) + 1; dirty = true; };
  { const s = new THREE.Scene(), r = new THREE.WebGLRenderTarget(4, 4), was = renderer.getRenderTarget(); s.add(patch); renderer.setRenderTarget(r); renderer.render(s, flat); renderer.setRenderTarget(was); r.dispose(); s.remove(patch); }      // its shapes have to lie on the card before it is drawn in the middle of the shadows
  out.aim = (x, y, z, dir) => {
    Z.set(x, y, z); if (W.x || W.z) { X.subVectors(Z, W); const l = Math.hypot(X.x, X.z); if (l > 3) X.set(0, 0, 0); else if (l > 0.02) X.multiplyScalar(AHEAD / l); else X.set(0, 0, 0); X.y = 0; } else X.set(0, 0, 0); W.copy(Z);
    const far = Math.hypot(x - A.x, z - A.z) > FIRST + (X.x || X.z ? AHEAD : 0) || Math.abs(y - A.y) > 6, other = !D.equals(dir);
    if (far || other || !out.on) { if (out.on) { A.copy(Z).add(X); why(other ? 'sun' : 'way'); } else A.copy(Z); D.copy(dir);
      if (out.on) { X.crossVectors(UP, D).normalize(); Y.crossVectors(D, X); const t = 2 * reach / sun.shadow.mapSize.x, a = A.dot(X), b = A.dot(Y); A.addScaledVector(X, Math.round(a / t) * t - a).addScaledVector(Y, Math.round(b / t) * t - b); } }
    sun.position.copy(A).addScaledVector(D, 250); sun.target.position.copy(A);
  };
  const same = (o, s) => { const m = o.matrixWorld.elements, p = s.m; let ok = s.g === o.geometry && s.t === o.material; for (let i = 0; i < 16; i++) if (p[i] !== m[i]) { ok = false; p[i] = m[i]; }
    const loose = o.userData.still, v = loose ? 0 : (o.isInstancedMesh ? o.instanceMatrix.version * 64 + o.count : 0), r = o.geometry.drawRange.count, q = o.geometry.attributes.position ? o.geometry.attributes.position.version : 0;
    if (s.v !== v || s.r !== r || s.q !== q) ok = false; s.v = v; s.r = r; s.q = q; s.g = o.geometry; s.t = o.material; return ok; };
  const ball = new THREE.Sphere(), off = o => { const b = o.boundingSphere || o.geometry.boundingSphere; if (!b) return 0; ball.copy(b).applyMatrix4(o.matrixWorld); return Math.hypot(ball.center.x - W.x, ball.center.z - W.z) - ball.radius; }, leave = (o, k) => { const s = o._sh; s.in = 0; kept--; if (off(o) < FAR) { s.need = Math.min(s.need * 4, 3000); why(k); if (out.who) out.who.push([k, o.name || o.type, o.parent && o.parent.name, o.material && o.material.name, o.id]); } };
  const look = o => {
    if (!o.visible) return;
    if (o.castShadow && o.isMesh && (o.layers.mask & 1) && (Array.isArray(o.material) || o.material.visible)) {
      const s = o._sh || (o._sh = { m: new Float64Array(16), g: null, t: null, v: 0, r: 0, q: 0, calm: 0, need: CALM, in: 0, own: !!(o.isSkinnedMesh || (o.morphTargetInfluences && o.morphTargetInfluences.length) || (o.customDepthMaterial && !o.customDepthMaterial.userData.still)) });
      if (!s.own) { if (same(o, s)) s.calm++; else { if (s.in === turn) leave(o, 'moved'); s.calm = 0; } if (s.in !== turn && s.calm >= s.need) wait++; }
      if (s.in === turn) { had++; s.seen = pass; } all.push(o);
    }
    const c = o.children; for (let i = 0, l = c.length; i < l; i++) look(c[i]);
  };
  const fb = t => { const f = renderer.properties.get(t).__webglFramebuffer; return Array.isArray(f) ? f[0] : f; };
  const blit = (a, b) => { const gl = renderer.getContext(), S = renderer.state, w = a.width, h = a.height; S.setScissorTest(false); S.buffers.color.setMask(true); S.buffers.depth.setMask(true); S.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(a)); S.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb(b)); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); S.bindFramebuffer(gl.READ_FRAMEBUFFER, null); };
  const mark = (x0, x1, y0, y1) => { const a = Math.max(0, Math.floor(x0 * N)), b = Math.min(N - 1, Math.floor(x1 * N)), c = Math.max(0, Math.floor(y0 * N)), d = Math.min(N - 1, Math.floor(y1 * N)); for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) { const k = y * N + x; on[k >> 5] |= 1 << (k & 31); } };
  const dot = (p, r) => { V.copy(p).applyMatrix4(sun.shadow.matrix); r /= 2 * reach; mark(V.x - r, V.x + r, V.y - r, V.y + r); };
  const touch = o => {
    if (o.isSkinnedMesh) { if (bones.has(o.skeleton)) return; bones.add(o.skeleton); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const b of o.skeleton.bones) { V.setFromMatrixPosition(b.matrixWorld).applyMatrix4(sun.shadow.matrix); if (V.x < x0) x0 = V.x; if (V.x > x1) x1 = V.x; if (V.y < y0) y0 = V.y; if (V.y > y1) y1 = V.y; } const r = 0.7 / (2 * reach); mark(x0 - r, x1 + r, y0 - r, y1 + r); return; }
    const g = o.geometry, b = g.boundingSphere || (g.computeBoundingSphere(), g.boundingSphere), more = 0.4 + (o.customDepthMaterial || o.morphTargetInfluences ? 1 : 0);
    if (o.isInstancedMesh) { if (o.count > 200) { on.fill(-1); return; } for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); Q.multiplyMatrices(o.matrixWorld, M); ball.copy(b).applyMatrix4(Q); dot(ball.center, ball.radius + more); } }
    else { ball.copy(b).applyMatrix4(o.matrixWorld); dot(ball.center, ball.radius + more); }
  };
  SM.render = (lights, sc, cam) => {
    if (!out.on || sc !== scene || !SM.enabled || !lights.length || (!SM.autoUpdate && !SM.needsUpdate)) return draw.call(SM, lights, sc, cam);
    all.length = had = wait = 0; since++; pass++; look(scene); if (had !== kept) for (const o of held) if (o._sh.in === turn && o._sh.seen !== pass) leave(o, 'gone'); if (map !== sun.shadow.map || !copy) why('new'); if ((wait > 19 && since > 10) || (wait && since > 240)) why('calm');
    if (dirty) {      // everything that stands still, from scratch
      dirty = false; kept = since = held.length = 0; turn++; for (const o of all) { const s = o._sh; if (!s.own && s.calm >= s.need) { s.in = turn; s.seen = pass; kept++; held.push(o); } else o.castShadow = false; }
      draw.call(SM, lights, sc, cam); for (const o of all) o.castShadow = true; out.drawn++;
      if (map !== sun.shadow.map) { map = sun.shadow.map; if (copy) copy.dispose(); copy = new THREE.WebGLRenderTarget(map.width, map.height, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); renderer.initRenderTarget(copy); patch.material.uniforms.t.value = copy.texture; }
      blit(map, copy);
    } else { const was = renderer.getRenderTarget(); renderer.setRenderTarget(map); renderer.renderBufferDirect(flat, null, patch.geometry, patch.material, patch, null); renderer.setRenderTarget(was); }
    on.fill(0); bones.clear(); for (const o of all) if (o._sh.in !== turn) touch(o);
    for (const o of all) if (o._sh.in === turn) o.castShadow = false;
    renderer.clear = no; try { draw.call(SM, lights, sc, cam); } finally { renderer.clear = wipe; for (const o of all) o.castShadow = true; }
    out.moving = all.length - kept; out.still = kept;
  };
  out.again = () => why('asked');
  return out;
}
