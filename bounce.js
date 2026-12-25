import * as THREE from 'three';
import { LIGHT } from './light.js';
export const BOUNCE = { tBounce: { value: null }, uBounceR: { value: new THREE.Vector4(0, 0, 1, 1) }, uBounceC: { value: new THREE.Vector3() } };
export const BOUNCE_GLSL = `uniform sampler2D tBounce; uniform vec4 uBounceR; uniform vec3 uBounceC;
vec3 bounceAt(vec3 p, vec3 n){ vec2 o = vec2(n.x, -n.z); vec4 b = texture2D(tBounce, (vec2(p.x, -p.z) + o * 1.1 - uBounceR.xy) / uBounceR.zw); float h = p.y - b.a, up = clamp(n.y, 0.0, 1.0);
  float e = max(dot(o, b.rg), 0.0) + 0.45 * up * length(b.rg) + b.b * (0.5 - 0.5 * n.y) * (1.0 - 0.55 * smoothstep(1.5, 8.0, h)); return uBounceC * e * (1.0 - smoothstep(0.3, 0.6, n.y) * smoothstep(1.6, 3.0, h)); }`;
const Q = 0.5; let G = null;      // size of a cell; the heights
export function lookDown(renderer, roots, [x0, y0, x1, y1]) {
  const W = Math.round((x1 - x0) / Q), H = Math.round((y1 - y0) / Q), TOP = 220, FAR = 300, cam = new THREE.OrthographicCamera(x0, x1, y1, y0, 1, FAR), rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  cam.position.set(0, TOP, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
  const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, fog: false }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4(gl_FragCoord.z, 0.0, 0.0, 1.0);').replace('#include <colorspace_fragment>', ''); };
  const off = [], s = new THREE.Scene(); s.overrideMaterial = m; s.matrixWorldAutoUpdate = false;
  for (const r of roots) { r.updateMatrixWorld(true); r.traverse(o => { if (o.visible && (o.isPoints || o.isLine || o.isSprite || (o.isMesh && /sprig|leaf|leaves/i.test([].concat(o.material)[0].name + o.name)))) { o.visible = false; off.push(o); } }); s.children.push(r); }
  const old = renderer.getRenderTarget(), c = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(), px = new Float32Array(W * H * 4); renderer.setRenderTarget(rt); renderer.setClearColor(0xffffff, 1); renderer.clear();
  if (LIGHT) { const all = [], auto = renderer.autoClear; for (const r of roots) r.traverseVisible(o => { if (o.isMesh) all.push(o); }); renderer.autoClear = false; for (let i = 0; i < all.length; i += 40) { const some = all.slice(i, i + 40); s.children = some.map(o => { const q = new (o.isInstancedMesh ? THREE.Group : THREE.Mesh)(o.geometry, m); if (o.isInstancedMesh) return o; q.matrixAutoUpdate = false; q.matrixWorld.copy(o.matrixWorld); q.frustumCulled = false; return q; }); renderer.render(s, cam); for (const o of some) o.geometry.dispose(); } renderer.autoClear = auto; }      // a phone: a few at a time, and off the graphics chip again, because the shapes are written tighter later
  else renderer.render(s, cam);
  renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); renderer.setRenderTarget(old); renderer.setClearColor(c, a);
  for (const o of off) o.visible = true; s.children.length = 0; rt.dispose(); m.dispose();
  const Z = new Float32Array(W * H); for (let i = 0; i < Z.length; i++) { const d = px[i * 4]; Z[i] = d > 0.9999 ? -1e3 : TOP - 1 - d * (FAR - 1); }      // row 0 is the south edge
  const R = Math.round(4 / Q), lo = new Float32Array(W * H), t = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let v = 1e9; for (let k = Math.max(0, i - R); k <= Math.min(W - 1, i + R); k++) { const z = Z[j * W + k]; if (z < v && z > -900) v = z; } t[j * W + i] = v; }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let v = 1e9; for (let k = Math.max(0, j - R); k <= Math.min(H - 1, j + R); k++) { const z = t[k * W + i]; if (z < v) v = z; } lo[j * W + i] = v; }
  const open = new Uint8Array(W * H); for (let i = 0; i < Z.length; i++) open[i] = Z[i] > -900 && Z[i] - lo[i] < 2 ? 1 : 0;
  G = { W, H, Z, open, x0, y0, x1, y1, sun: '' }; BOUNCE.uBounceR.value.set(x0, y0, W * Q, H * Q); return G;
}
export function bakeBounce(sun) {
  if (!G) return; const key = [sun.x, sun.y, sun.z].map(v => v.toFixed(3)).join(); if (key === G.sun) return; G.sun = key;
  const { W, H, Z, open } = G, hl = Math.hypot(sun.x, sun.z) || 1e-6, sx = sun.x / hl, sy = -sun.z / hl, tan = sun.y / hl, N = W * H, S = new Float32Array(N), V = new Float32Array(N * 4);
  const dx = [], dy = [], dn = []; for (let k = 1; k <= 56; k++) { dx.push(Math.round(sx * k)); dy.push(Math.round(sy * k)); dn.push(k * Q * tan); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let m = -1e3; for (let k = 0; k < 56; k++) { const a = i + dx[k], b = j + dy[k]; if (a < 0 || b < 0 || a >= W || b >= H) break; const z = Z[b * W + a] - dn[k]; if (z > m) m = z; } S[j * W + i] = m; }
  const D = [], ST = [1, 2, 3, 4, 5, 6, 8, 10, 13, 17, 22, 28]; for (let a = 0; a < 16; a++) { const x = Math.cos(a * Math.PI / 8), y = Math.sin(a * Math.PI / 8), c = -(x * sx + y * sy); if (c > 0.05) D.push({ x, y, c: c * hl, o: ST.map(s => [Math.round(x * s), Math.round(y * s), s * Q]) }); }
  const WALL = 0.5 / Math.PI * (Math.PI / 8), GROUND = 0.25 * sun.y;      // what a wall and the ground throw back
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const n = j * W + i; if (!open[n]) continue; const z = Z[n]; let vx = 0, vy = 0;
    for (const d of D) { let f = n; for (const [a, b, t] of d.o) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= W || v >= H) break; const q = v * W + u; if (Z[q] < z + 2) { f = q; continue; }
      const e2 = Math.atan((Z[q] - z - 1) / t), e1 = Math.atan((Math.max(S[f], Z[f], z) - z - 1) / t); if (e2 > e1) { const w = d.c * WALL * ((e2 - e1) / 2 + (Math.sin(2 * e2) - Math.sin(2 * e1)) / 4) * 2; vx += w * d.x; vy += w * d.y; } break; } }
    V[n * 4] = vx; V[n * 4 + 1] = vy; V[n * 4 + 2] = S[n] < z + 0.3 ? GROUND : 0; V[n * 4 + 3] = z; }
  const soft = (c, R) => { const A = new Float32Array(N), B = new Float32Array(N); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, w = 0; for (let k = Math.max(0, i - R); k <= Math.min(W - 1, i + R); k++) { const q = j * W + k; if (open[q]) { s += V[q * 4 + c]; w++; } } A[j * W + i] = s; B[j * W + i] = w; }
    for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) { const n = j * W + i; if (!open[n]) continue; let s = 0, w = 0; for (let k = Math.max(0, j - R); k <= Math.min(H - 1, j + R); k++) { s += A[k * W + i]; w += B[k * W + i]; } V[n * 4 + c] = s / Math.max(1, w); } };
  soft(0, 1); soft(1, 1); soft(2, 5);
  let have = Uint8Array.from(open); for (let r = 0; r < 5; r++) { const next = have.slice(); for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const n = j * W + i; if (have[n]) continue; let b = -1; for (const q of [n - 1, n + 1, n - W, n + W]) if (have[q] && (b < 0 || V[q * 4 + 3] < V[b * 4 + 3])) b = q; if (b >= 0) { for (let c = 0; c < 4; c++) V[n * 4 + c] = V[b * 4 + c]; next[n] = 1; } } have = next; }
  for (let n = 0; n < N; n++) if (!have[n]) V[n * 4 + 3] = Math.max(Z[n], -50);
  const h = new Uint16Array(N * 4); for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(V[i]); const old = BOUNCE.tBounce.value, t = new THREE.DataTexture(h, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; BOUNCE.tBounce.value = t; if (old) old.dispose(); G.V = V; return t;
}
export const bounceHere = (x, y) => { if (!G || !G.V) return null; const i = Math.floor((x - G.x0) / Q), j = Math.floor((y - G.y0) / Q), n = j * G.W + i; return { walls: [G.V[n * 4], G.V[n * 4 + 1]], ground: G.V[n * 4 + 2], z: G.V[n * 4 + 3], top: G.Z[n], open: G.open[n] }; };
