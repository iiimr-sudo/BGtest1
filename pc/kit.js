import { Nums, corners } from './nums.js';
import * as THREE from 'three';
import { LOOK_U, NOISE_GLSL } from './level.js';
import { WALL, WALL_GLSL, MADE, MADE_GLSL } from './paint.js';

const C = new THREE.Color(), V = new THREE.Vector3(), N3 = new THREE.Matrix3(), M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), E = new THREE.Euler();
export const lin = c => { if (Array.isArray(c)) return c; C.set(c); return [C.r, C.g, C.b]; };
export function krng(s) { let a = (s * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

import { nearFade } from './fx.js';
export const KINDS = { paint: 0, wood: 1, cloth: 2, rag: 3, metal: 4, gloss: 5, plastic: 6, iron: 7, stone: 8, sign: 9, print: 3, cut: 6, wire: 4, card: 10 };
const KIT_VERT = `attribute vec4 aMade; attribute vec3 aKit; varying vec4 vMade; flat varying vec3 vKit; varying vec3 vKW, vKN;`;
const KIT_FRAG = `varying vec4 vMade; flat varying vec3 vKit; varying vec3 vKW, vKN; uniform float uGrime;
${NOISE_GLSL}
${WALL_GLSL}
${MADE_GLSL}
float kR = 0.92, kM = 0.0, kH = 0.5, kB = 0.0;
bool kIs(float k){ return abs(vKit.x - k) < 0.5; }
void kitLook(inout vec3 c){
  vec3 wx = dFdx(vKW), wy = dFdy(vKW); vec2 mu = vMade.xy, dx = dFdx(mu), dy = dFdy(mu), q = vKW.xz * 1.3 + vKW.y * vec2(0.7, 1.1); float sd = vKit.y, a = lvn(q), b = lvn(q * 5.3 + 3.0), c2 = lvn(vec2(vKW.x * 5.0 + vKW.z * 4.0, vKW.y * 0.7)), up = max(vKN.y, 0.0);
  float px = max(length(dx), length(dy)), streak = smoothstep(0.52, 0.9, c2 * 0.6 + a * 0.4);
  vec2 e2 = vMade.zw - abs(mu); float ed = min(vMade.z > 0.0 ? e2.x : 9.0, vMade.w > 0.0 ? e2.y : 9.0), chip = 0.5, big = 0.5; if (ed < 0.04 || kIs(2.0) || kIs(3.0) || kIs(4.0) || kIs(7.0) || kIs(8.0)) { chip = lvn(mu * 41.0 + sd * 90.0); big = lvn(mu * 9.0 + sd * 50.0); }      // ed: how far from an edge
  #define WORN(w) ((1.0 - smoothstep(0.0, (w) + px, ed + (chip * 0.6 + big * 0.8 - 0.62) * (w) * 1.5)) * (w) / ((w) + px * 0.6))
  if (kIs(0.0) || kIs(9.0)) { c *= 0.86 + 0.10 * a + 0.14 * lvn(mat2(0.8, -0.6, 0.6, 0.8) * q * 0.37 + 5.0) + 0.09 * b; c = mix(c, c * vec3(0.50, 0.43, 0.35), (0.25 + 0.2 * uGrime) * streak); if (abs(vKN.y) < 0.5 && uPaint.x > 0.0) { vec2 t = normalize(vec2(vKN.z, -vKN.x) + 1e-5); c *= mix(vec3(1.0), textureGrad(tPlaster, vec2(dot(vKW.xz, t), vKW.y) / uPaint.y, vec2(dot(wx.xz, t), wx.y) / uPaint.y, vec2(dot(wy.xz, t), wy.y) / uPaint.y).rgb * uPlasterK, 0.7 * uPaint.x); }      // the old wall of paint.js; its slopes are worked out up here, so that only what needs a picture looks one up
    if (kIs(0.0)) c = mix(c, c * 1.35 + 0.02, 0.45 * WORN(0.010)); return; }
  vec3 p = vec3(1.0); float fl = -1.0;
  if (kIs(1.0)) { if (uWood.x > 0.5) p = textureGrad(tWood, (mu + vec2(floor(sd * 10.0) * 0.2 + 0.1 * step(vMade.z, 0.1), sd * 7.3)) / uWood.y, dx / uWood.y, dy / uWood.y).rgb * uWoodK; }
  else if (kIs(2.0) || kIs(3.0)) { if (uCloth.x > 0.5) { vec2 cu = (mu * 1.35 + sd * vec2(3.1, 7.7)) / uCloth.y; p = textureGrad(tCloth, cu, dx * 1.35 / uCloth.y, dy * 1.35 / uCloth.y).rgb * uClothK; fl = dot(textureLod(tCloth, cu, 4.0).rgb * uClothK, vec3(0.33)); } }
  else if (kIs(8.0)) { if (uPaint.x > 0.5) p = textureGrad(tPlaster, (mu * 2.2 + sd * vec2(3.1, 7.7)) / uPaint.y, dx * 2.2 / uPaint.y, dy * 2.2 / uPaint.y).rgb * uPlasterK; }
  else if (uMetal.x > 0.5) p = textureGrad(tMetal, (mu * 1.6 + sd * vec2(3.1, 7.7)) / uMetal.y, dx * 1.6 / uMetal.y, dy * 1.6 / uMetal.y).rgb * uMetalK;
  float l = dot(p, vec3(0.33)), hole = smoothstep(0.80, 0.52, l); kH = fl < 0.0 ? l : fl; float g = dot(c, vec3(0.3, 0.59, 0.11)), hg = vKW.y - vKit.z;
  float ft = 1.0 - smoothstep(0.02, 0.42, hg + (a - 0.5) * 0.3 + (b - 0.5) * 0.14); vec3 grime = vec3(0.50, 0.43, 0.35);
  if (kIs(1.0)) { c = mix(c, vec3(g) * vec3(1.16, 1.03, 0.88), 0.16 + 0.26 * up); c *= p * p; c = mix(c, c * 1.5 + 0.035, 0.6 * WORN(0.011)); kR = 0.86 - 0.12 * up * b; kB = 0.0022; }
  else if (kIs(2.0) || kIs(3.0)) { c = mix(c, vec3(g) * vec3(1.10, 1.03, 0.92) + 0.025, 0.10 + 0.26 * up * (0.4 + 0.6 * lvn(q * 0.8 + 9.0))); c *= p * p;      // bleached where the sun gets to it
    float st = smoothstep(0.60, 0.72, lvn(mu * 3.1 + sd * 40.0)) * 0.6 + smoothstep(0.62, 0.9, big) * 0.3; c *= mix(vec3(1.0), vec3(0.80, 0.71, 0.58), st * (0.35 + 0.25 * uGrime)); c *= mix(vec3(1.0), vec3(0.74, 0.67, 0.58), WORN(0.016) * 0.8); kR = 0.97; kB = 0.02; }
  else if (kIs(4.0)) { float ru = clamp(hole * 0.9 + 0.5 * ft * smoothstep(0.35, 0.7, big) + 0.35 * WORN(0.006), 0.0, 1.0); c = mix(c * p, vec3(0.20, 0.085, 0.035) * (0.7 + 0.6 * chip), ru * 0.8); kM = 0.55 * (1.0 - ru); kR = mix(0.42 + 0.2 * b, 0.9, ru); kB = 0.0006; }
  else if (kIs(7.0)) { float w = max(WORN(0.007), smoothstep(0.70, 0.56, l)), sp = smoothstep(0.62, 0.70, big * 0.7 + chip * 0.3) * (0.25 + 0.75 * ft); c = mix(c, vec3(g) * 1.08 + 0.01, 0.16 * up) * mix(vec3(1.0), p, 0.8); c = mix(c, mix(vec3(0.30, 0.27, 0.24), vec3(0.19, 0.075, 0.03), smoothstep(0.3, 0.7, big)), max(w * 0.75, sp * 0.7)); kR = mix(0.50, 0.88, max(w, sp)); kM = 0.05; kB = 0.0010; }
  else if (kIs(6.0)) { c = mix(c, vec3(g) * 1.12 + 0.045, 0.10 + 0.30 * up); c = c * mix(vec3(1.0), p, 0.55) + 0.05 * hole; c = mix(c, c * 1.25 + 0.05, 0.6 * WORN(0.007)); kR = 0.50 + 0.22 * b; kB = 0.0004; }
  else if (kIs(5.0)) { c *= mix(vec3(1.0), p, 0.42); c = mix(c, c * 1.3 + 0.03, 0.4 * WORN(0.005)); kR = 0.30 + 0.25 * hole + 0.16 * b + 0.3 * ft; kM = 0.08; }
  else if (kIs(10.0)) { c *= 0.88 + 0.2 * lvn(q * 3.0); c = mix(c, c * 1.35 + 0.03, 0.55 * WORN(0.010)); c = mix(c, c * vec3(0.62, 0.52, 0.42), ft * 0.5); kR = 0.96; }
  else { float dr = lvn(vec2(mu.x * 11.0 + sd * 30.0, mu.y * 1.1)) * (1.0 - up); c *= mix(vec3(1.0), p, 0.85) * (0.86 + 0.24 * lvn(q * 2.1 + 7.0)); c = mix(c, c * vec3(0.60, 0.57, 0.52), smoothstep(0.52, 0.85, dr) * 0.75); c = mix(c, c * 1.22 + 0.03, 0.65 * WORN(0.016)); c *= 1.0 - 0.22 * smoothstep(0.55, 0.8, chip * 0.5 + big * 0.5); kR = 0.95; kB = 0.004; }
  c *= 0.90 + 0.06 * a + 0.10 * b; c = mix(c, c * grime, (0.16 + 0.14 * uGrime) * streak); c = mix(c, c * grime, ft * (0.14 + 0.24 * uGrime));
}
vec3 kitBump(vec3 at, vec3 n, float fd){ vec2 dh = clamp(vec2(dFdx(kH), dFdy(kH)), -0.25, 0.25) * kB * 2.0; vec3 sx = dFdx(at), sy = dFdy(at), r1 = cross(sy, n), r2 = cross(n, sx); float dt = dot(sx, r1) * fd; return kB <= 0.0 ? n : normalize(abs(dt) * n - sign(dt) * (dh.x * r1 + dh.y * r2) + 1e-9 * n); }`;
export function kitMaterial({ map = null, local = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide, ...(map ? { map, alphaTest: 0.4 } : {}) });
  m.onBeforeCompile = s => {
    s.uniforms.uGrime = LOOK_U.uGrime; Object.assign(s.uniforms, WALL, MADE); nearFade(s, 0.35, 1.1); s.fragmentShader = s.fragmentShader.replace('nd < 1.10', 'nd < (kIs(2.0) ? 4.2 : 1.1)').replace('smoothstep(0.35, 1.10, nd)', '(kIs(2.0) ? smoothstep(1.6, 4.2, nd) : smoothstep(0.35, 1.1, nd))');      // umbrellas melt away sooner
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + KIT_VERT).replace('#include <project_vertex>', `#include <project_vertex>\nvKW = ${local ? 'transformed' : '(modelMatrix * vec4(transformed, 1.0)).xyz'}; vKN = objectNormal; vMade = aMade; vKit = aKit;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + KIT_FRAG)
      .replace('#include <color_fragment>', `#include <color_fragment>
if ((kIs(2.0) || kIs(3.0)) && vMade.w > 0.0) { float fp = length(fwidth(vMade.xy)), th = lh21(vec2(floor(vMade.x * 210.0), vKit.y * 99.0)); if (vMade.y + vMade.w < 0.016 * th * th * smoothstep(0.012, 0.004, fp)) discard; }      // a frayed hem
kitLook(diffuseColor.rgb);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kM;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = kitBump(-vViewPosition, normal, faceDirection);')
      .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0
if (kIs(2.0)) outgoingLight += diffuseColor.rgb * directionalLights[0].color * max(0.0, -dot(normal, directionalLights[0].direction)) * 0.19;      // the sun through an umbrella
#endif
#include <opaque_fragment>`);
  };
  m.userData.moving = local ? 1.2 : 0; m.userData.key = 'kit' + (map ? 'S' : '') + local; m.customProgramCacheKey = () => m.userData.key; return m;
}
class Buf { constructor() { this.P = new Nums(); this.N = new Nums(); this.C = new Nums(); this.U = new Nums(); this.M = new Nums(); this.K = new Nums(); this.I = new Nums(Uint32Array); } }
const SHEET = { sign: 1, print: 1, cut: 1, wire: 1 }, ALONE = { glow: 1, lamp: 1, glass: 1 };
function softBox(l, h, w, b) {
  const D = [l / 2, h / 2, w / 2], P = [], N = [], U = [], I = [], sg = c => [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1], id = (c, k) => c * 3 + k;
  for (let c = 0; c < 8; c++) { const s = sg(c); for (let k = 0; k < 3; k++) { P.push(...s.map((q, i) => q * (D[i] - (i === k ? 0 : b)))); N.push(...s.map((q, i) => i === k ? q : 0)); const [u, v] = k === 0 ? [2, 1] : k === 1 ? [0, 2] : [0, 1]; U.push(s[u] > 0 ? 1 : 0, s[v] > 0 ? 1 : 0); } }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), F = new THREE.Vector3(), tri = (a, b2, c) => { const p = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], [x, y, z] = [p(a), p(b2), p(c)]; A.set(y[0] - x[0], y[1] - x[1], y[2] - x[2]); B.set(z[0] - x[0], z[1] - x[1], z[2] - x[2]); A.cross(B); F.set(N[a * 3] + N[b2 * 3] + N[c * 3], N[a * 3 + 1] + N[b2 * 3 + 1] + N[c * 3 + 1], N[a * 3 + 2] + N[b2 * 3 + 2] + N[c * 3 + 2]); I.push(...(A.dot(F) < 0 ? [a, c, b2] : [a, b2, c])); };
  for (let k = 0; k < 3; k++) for (const s of [0, 1]) { const u = 1 << ((k + 1) % 3), v = 1 << ((k + 2) % 3), o = s << k, q = [o, o | u, o | u | v, o | v].map(c => id(c, k)); tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); }
  for (let m = 0; m < 3; m++) { const i = (m + 1) % 3, j = (m + 2) % 3; for (let e = 0; e < 4; e++) { const o = ((e & 1) << i) | ((e >> 1) << j), t = o | (1 << m); tri(id(o, i), id(t, i), id(t, j)); tri(id(o, i), id(t, j), id(o, j)); } }
  for (let c = 0; c < 8; c++) tri(id(c, 0), id(c, 1), id(c, 2));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.type = 'BoxGeometry'; g.parameters = { width: l, height: h, depth: w, soft: b }; return g;
}
function madeOn(g, m) {
  const e = m.elements, S = [Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])], n = g.attributes.position.count, uv = g.attributes.uv, o = new Float32Array(n * 4), p = g.parameters || {}, t = g.type; if (!uv) return o;
  const put = (i, u, v, a, b) => { o[i * 4] = u; o[i * 4 + 1] = v; o[i * 4 + 2] = a; o[i * 4 + 3] = b; };
  if (t === 'BoxGeometry') {
    const D = [p.width * S[0], p.height * S[1], p.depth * S[2]], long = D.indexOf(Math.max(...D)), b = p.soft || 0;
    for (let i = 0; i < n; i++) { const k = p.soft ? i % 3 : i >> 2 < 2 ? 0 : i >> 2 < 4 ? 1 : 2, [a, c] = k === 0 ? [2, 1] : k === 1 ? [0, 2] : [0, 1], u = (uv.getX(i) - 0.5) * (D[a] - 2 * b), v = (uv.getY(i) - 0.5) * (D[c] - 2 * b); if (a === long || (c !== long && D[a] > D[c])) put(i, v, u, D[c] / 2, D[a] / 2); else put(i, u, v, D[a] / 2, D[c] / 2); }
  } else if (t === 'CylinderGeometry' || t === 'ConeGeometry') {
    const R = Math.max(p.radiusTop || 0, p.radiusBottom || p.radius || 0), sc = Math.max(S[0], S[2]), h = p.height * S[1], side = (p.heightSegments + 1) * (p.radialSegments + 1);
    for (let i = 0; i < n; i++) if (i < side) put(i, uv.getX(i) * 6.283 * R * sc, (uv.getY(i) - 0.5) * h, 0, R > 0.03 ? h / 2 : 0); else put(i, (uv.getX(i) - 0.5) * 2 * R * sc, (uv.getY(i) - 0.5) * 2 * R * sc, 0, 0);
  } else {
    g.boundingBox || g.computeBoundingBox(); const bb = g.boundingBox, x = (bb.max.x - bb.min.x) * S[0], y = (bb.max.y - bb.min.y) * S[1], z = (bb.max.z - bb.min.z) * S[2], flat = t === 'ExtrudeGeometry' || t === 'ShapeGeometry', round = Math.max(x, z) * (t === 'LatheGeometry' || t === 'SphereGeometry' || t === 'TorusGeometry' ? 3.14 : 1);
    for (let i = 0; i < n; i++) put(i, flat ? uv.getX(i) : uv.getX(i) * round, flat ? uv.getY(i) : uv.getY(i) * Math.max(y, 0.05) * (t === 'SphereGeometry' ? 1.57 : 1), 0, 0);
  }
  return o;
}
const CELL = 48;
export class Kit {
  constructor(H, { atlas = 2048, local = false } = {}) { this.H = H; this.cells = new Map(); this.AW = atlas; this.sx = 4; this.sy = 4; this.sh = 0; this.cv = null; this.signs = new Map(); this.cols = []; this.ledges = []; this.walls = []; this.rails = []; this.lights = []; this.zones = []; this.local = local; this.n = 0; this.layer = ''; this.places = []; }      // layer: what is drawn while it is set ends up in meshes of its own (street.js can hide them)
  buf(x, y, mat) { const k = (ALONE[mat] ? mat : SHEET[mat] ? 'sign' : 'all') + '|' + Math.floor(x / CELL) + '|' + Math.floor(y / CELL) + (this.layer ? '|' + this.layer : ''); let b = this.cells.get(k); if (!b) this.cells.set(k, b = new Buf()); return b; }
  put(B, x, y, z, nx, ny, nz, c0, c1, c2, u, v, a, b, hu, hv, k, s, gz) { B.P.push(x, y, z); B.N.push(nx, ny, nz); B.C.push(c0, c1, c2); B.U.push(u, v); B.M.push(a, b, hu, hv); B.K.push(k, s, gz); }
  seed() { return (++this.n * 0.618034) % 1; }
  geo(g, x, y, z, a = 0, col = '#fff', { mat = 'paint', sx = 1, sy = 1, sz = 1, rx = 0, rz = 0, grad = 0.3, uv = null } = {}) {
    Q.setFromEuler(E.set(rx, a, rz, 'YXZ')); M4.compose(V.set(x, z, -y), Q, new THREE.Vector3(sx, sy, sz)); return this.geoM(g, M4, x, y, col, mat, grad, uv);
  }
  geoM(g, m, x, y, col, mat = 'paint', grad = 0.3, uv = null) {      // uv: the part of the sheet of signs to wrap round it
    const b = this.buf(x, y, mat), base = b.P.length / 3, p = g.attributes.position, n = g.attributes.normal, c = lin(col); g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y, h = y1 - y0 || 1, O = madeOn(g, m), T = g.attributes.uv, kd = KINDS[mat] || 0, sd = this.seed(), gz = this.H(x, y); N3.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const t = (V.y - y0) / h, k = 1 - grad + grad * 1.25 * t; V.applyMatrix4(m); const X = V.x, Y = V.y, Z = V.z; V.fromBufferAttribute(n, i).applyMatrix3(N3).normalize(); this.put(b, X, Y, Z, V.x, V.y, V.z, c[0] * k, c[1] * k, c[2] * k, uv ? uv[0] + (uv[2] - uv[0]) * T.getX(i) : 0, uv ? uv[1] + (uv[3] - uv[1]) * T.getY(i) : 0, O[i * 4], O[i * 4 + 1], O[i * 4 + 2], O[i * 4 + 3], kd, sd, gz); }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.I.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) b.I.push(base + i);
    return this;
  }
  box(x, y, z, l, w, h, o = {}) {
    const g = (o.soft ? softBox(l, h, w, o.soft) : new THREE.BoxGeometry(l, h, w)).translate(0, h / 2, 0); this.geo(g, x, y, z, o.a || 0, o.c || '#999', { mat: o.mat, rx: o.rx || 0, rz: o.rz || 0, grad: o.grad === undefined ? 0.3 : o.grad });
    if (o.solid) this.block(x, y, l, w, o.a || 0); return this;
  }
  cyl(x, y, z, r0, r1, h, o = {}) { return this.geo(new THREE.CylinderGeometry(r1, r0, h, o.seg || 10, 1, !!o.open).translate(0, h / 2, 0), x, y, z, o.a || 0, o.c || '#999', { mat: o.mat, rx: o.rx || 0, rz: o.rz || 0, grad: o.grad === undefined ? 0.3 : o.grad }); }
  ball(x, y, z, r, o = {}) { return this.geo(new THREE.SphereGeometry(r, o.seg || 10, o.seg2 || 7), x, y, z, o.a || 0, o.c || '#999', { mat: o.mat, sx: o.sx || 1, sy: o.sy || 1, sz: o.sz || 1, grad: 0.35 }); }
  rod(ax, ay, az, bx, by, bz, r, c = '#555', mat = 'paint', seg = 6) {       // a tube between two points
    const d = new THREE.Vector3(bx - ax, bz - az, -(by - ay)), l = d.length(); if (l < 1e-3) return this; Q.setFromUnitVectors(UP, d.normalize()); M5.compose(new THREE.Vector3((ax + bx) / 2, (az + bz) / 2, -(ay + by) / 2), Q, new THREE.Vector3(1, 1, 1));
    return this.geoM(new THREE.CylinderGeometry(r, r, l, seg, 1, r < 0.013), M5, (ax + bx) / 2, (ay + by) / 2, c, mat, 0);
  }
  quad(a, b, c, d, col, mat = 'paint', uv = null, cols = null) {                // four points [x, y, z]
    const B = this.buf(a[0], a[1], mat), i = B.P.length / 3, L = lin(col), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1, lu = Math.hypot(ux, uy, uz), lv = Math.hypot(vx, vy, vz), kd = KINDS[mat] || 0, sd = this.seed(), gz = this.H(a[0], a[1]); nx /= l; ny /= l; nz /= l;
    [a, b, c, d].forEach((p, k) => { const q = cols ? lin(cols[k]) : L, lo = k === 0 || k === 3; this.put(B, p[0], p[2], -p[1], nx, nz, -ny, q[0], q[1], q[2], uv ? (lo ? uv[0] : uv[2]) : 0, uv ? (k < 2 ? uv[1] : uv[3]) : 0, lo ? 0 : lu, k < 2 ? 0 : lv, 0, 0, kd, sd, gz); }); B.I.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  sheet(at, nu, nv, w, h, col, { mat = 'rag', uv = null, shade = null, hem = false, steps = null } = {}) {
    const E = 1e-3, tv = steps || Array.from({ length: nv + 1 }, (_, j) => j / nv), p0 = at(0.5, 0.5), B = this.buf(p0[0], p0[1], mat), base = B.P.length / 3, c = lin(col), kd = KINDS[mat] || 0, sd = this.seed(), gz = this.H(p0[0], p0[1]); nv = tv.length - 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = tv[j], p = at(s, t), a = at(Math.max(0, s - E), t), b = at(Math.min(1, s + E), t), d = at(s, Math.max(0, t - E)), e = at(s, Math.min(1, t + E)), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - d[0], vy = e[1] - d[1], vz = e[2] - d[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1, k = shade ? shade(s, t) : 1; nx /= l; ny /= l; nz /= l;
      this.put(B, p[0], p[2], -p[1], nx, nz, -ny, c[0] * k, c[1] * k, c[2] * k, uv ? uv[0] + (uv[2] - uv[0]) * s : 0, uv ? uv[1] + (uv[3] - uv[1]) * t : 0, (s - 0.5) * w, (t - 0.5) * h, 0, hem ? h / 2 : 0, kd, sd, gz); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, d = a + nu + 1; B.I.push(a, a + 1, d + 1, a, d + 1, d); } return this;
  }
  art(key, w, h, draw) {
    let s = this.signs.get(key); if (s) return s;
    if (!this.cv) { this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = this.AW; this.g = this.cv.getContext('2d'); }
    if (this.sx + w + 4 > this.AW) { this.sx = 4; this.sy += this.sh + 6; this.sh = 0; } if (this.sy + h > this.AW) { console.warn('sign atlas full', key); return [0, 0, 0.01, 0.01]; }
    const g = this.g; g.save(); g.translate(this.sx, this.sy); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, w, h); g.restore();
    const A = this.AW; s = [(this.sx + 1) / A, 1 - (this.sy + h - 1) / A, (this.sx + w - 1) / A, 1 - (this.sy + 1) / A]; this.sx += w + 6; this.sh = Math.max(this.sh, h); this.signs.set(key, s); return s;
  }
  sign(x, y, z, w, h, a, uv, { both = false, lean = 0, mat = 'sign', c = '#fff' } = {}) {
    const ux = -Math.sin(a), uy = Math.cos(a), nx = Math.cos(a), ny = Math.sin(a), P = (s, t, o = 0) => [x + ux * s * w / 2 + nx * (lean * t + o), y + uy * s * w / 2 + ny * (lean * t + o), z + t * h];
    this.quad(P(-1, 0), P(1, 0), P(1, 1), P(-1, 1), c, mat, uv); if (both) this.quad(P(1, 0, -0.02), P(-1, 0, -0.02), P(-1, 1, -0.02), P(1, 1, -0.02), c, mat, uv); return this;
  }
  flat(x, y, w, l, a, uv, lift = 0.02, mat = 'sign') { const H = this.H, c = Math.cos(a), s = Math.sin(a), P = (p, q) => { const X = x + c * p * l / 2 - s * q * w / 2, Y = y + s * p * l / 2 + c * q * w / 2; return [X, Y, H(X, Y) + lift]; }; return this.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), '#fff', mat, uv); }
  bush(x, y, z, R, c = '#6f8f55', n = 9, flat = 0.8, foot = null) {
    if (!this.local) { const was = this.layer, s = R * 1.35, hang = foot === null; this.places.push({ set: 'plants', name: 'bush', x, y, z: hang ? z - 0.62 * s : foot - 0.06, a: (x * 7.3 + y * 3.1) % 6.283, s: [s, s, hang ? s * 0.85 : s * 0.8] }); this.layer = 'leaves'; this.local = true; this.bush(x, y, z, R, c, n, flat); this.local = false; this.layer = was; return this; }
    const r = this.lr || (this.lr = krng(91)), uv = this.art('leaf', 128, 128, (g, w, h) => { for (let i = 0; i < 150; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * w * 0.40, X = w / 2 + Math.cos(a) * d, Y = h / 2 + Math.sin(a) * d, k = 0.55 + r() * 0.6; g.save(); g.translate(X, Y); g.rotate(a + r() - 0.5); g.fillStyle = `rgb(${190 * k | 0},${205 * k | 0},${170 * k | 0})`; g.beginPath(); g.moveTo(-9, 0); g.quadraticCurveTo(0, -5, 11, 0); g.quadraticCurveTo(0, 5, -9, 0); g.fill(); g.restore(); } });
    const L = lin(c), Q2 = new THREE.Quaternion(), E2 = new THREE.Euler(), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const u = r() * 1.6 - 0.6, a = r() * 6.283, s = Math.sqrt(Math.max(0, 1 - u * u)) * R * 0.55, cx = x + Math.cos(a) * s, cy = y + Math.sin(a) * s, cz = z + u * R * 0.5 * flat, S = R * (0.55 + r() * 0.3), k = 0.55 + 0.35 * (u + 0.6); Q2.setFromEuler(E2.set((r() - 0.5) * 1.5, r() * 6.283, (r() - 0.5) * 1.5)); const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([q, t]) => { p.set(q * S, t * S, 0).applyQuaternion(Q2); return [cx + p.x, cy - p.z, cz + p.y]; }), j = [L[0] * k * 1.7, L[1] * k * 1.7, L[2] * k * 1.7];
      const B = this.buf(cx, cy, 'sign'), b = B.P.length / 3; P.forEach((v, q) => { const nx = v[0] - x, ny = v[1] - y, nz = v[2] - z + R * 0.6, l = Math.hypot(nx, ny, nz) || 1; this.put(B, v[0], v[2], -v[1], nx / l, nz / l, -ny / l, j[0], j[1], j[2], q === 0 || q === 3 ? uv[0] : uv[2], q < 2 ? uv[1] : uv[3], 0, 0, 0, 0, 9, 0, 0); }); B.I.push(b, b + 1, b + 2, b, b + 2, b + 3); } return this; }
  block(x, y, l, w, a = 0, kind) { const c = Math.cos(a) / 2, s = Math.sin(a) / 2, r = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([p, q]) => [x + c * l * p - s * w * q, y + s * l * p + c * w * q]); this.cols.push(r); return this; }
  ledge(ax, ay, bx, by, w, za, zb = za, line = true) { this.ledges.push([ax, ay, bx, by, w, za, zb, false, line]); return this; }
  rail(ax, ay, az, bx, by, bz, kind = 1) { this.rails.push([ax, ay, az, bx, by, bz, kind]); return this; }
  zone(x, y, l, w, a = 0) { const c = Math.cos(a) / 2, s = Math.sin(a) / 2; this.zones.push([[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([p, q]) => [x + c * l * p - s * w * q, y + s * l * p + c * w * q])); return this; }
  frame(x, y, z, a = 0, rx = 0, rz = 0) { return new Frame(this, x, y, z, a, rx, rz); }
  onStreet(x, y, a, l = 4, w = 1.7) { const H = this.H, c = Math.cos(a), s = Math.sin(a), f = H(x + c * l * 0.35, y + s * l * 0.35), b = H(x - c * l * 0.35, y - s * l * 0.35), r = H(x + s * w * 0.45, y - c * w * 0.45), q = H(x - s * w * 0.45, y + c * w * 0.45); return this.frame(x, y, Math.max((f + b) / 2, (r + q) / 2, H(x, y)) + 0.01, a, Math.max(-0.09, Math.min(0.09, -Math.atan((r - q) / (w * 0.9)))), Math.atan((f - b) / (l * 0.7))); }
  build() {
    const out = new THREE.Group(); let t = null; if (this.cv) { t = new THREE.CanvasTexture(this.cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
    const all = kitMaterial({ local: this.local }), M = { all, glow: new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffc98a, emissiveIntensity: 0.12, roughness: 0.4 }), lamp: new THREE.MeshBasicMaterial({ vertexColors: true }),
      glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.55, side: THREE.DoubleSide }), sign: t ? kitMaterial({ map: t, local: this.local }) : null };
    for (const [k, b] of this.cells) { const g = new THREE.BufferGeometry(); for (const [n, a, w] of [['position', b.P, 3], ['normal', b.N, 3], ['color', b.C, 3], ['uv', b.U, 2], ['aMade', b.M, 4], ['aKit', b.K, 3]]) if (n[0] !== 'a' || !ALONE[k.split('|')[0]]) g.setAttribute(n, new THREE.BufferAttribute(a.done(), w)); g.setIndex(new THREE.BufferAttribute(corners(b.I, b.P.length / 3), 1)); this.cells.delete(k); g.computeBoundingSphere(); const mk = k.split('|')[0], m = new THREE.Mesh(g, M[mk]); m.castShadow = mk !== 'glass' && mk !== 'lamp'; m.receiveShadow = true; m.userData.layer = k.split('|')[3] || ''; out.add(m); }
    this.cells.clear(); this.mats = M; return out;
  }
}
class Frame {
  constructor(k, x, y, z, a, rx, rz) { this.k = k; this.THREE = THREE; this.x = x; this.y = y; this.a = a; this.m = new THREE.Matrix4().compose(new THREE.Vector3(x, z, -y), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, a, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)); }
  P(f, u, r) { const v = new THREE.Vector3(f, u, r).applyMatrix4(this.m); return [v.x, -v.z, v.y]; }                  // local → game [x, y, z]
  geo(g, f, u, r, c, o = {}) { const m = new THREE.Matrix4().compose(new THREE.Vector3(f, u, r), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new THREE.Vector3(o.sx || 1, o.sy || 1, o.sz || 1)).premultiply(this.m); this.k.geoM(g, m, this.x, this.y, c, o.mat || 'paint', o.grad === undefined ? 0.28 : o.grad, o.uv || null); return this; }
  box(f, u, r, l, h, w, c, o) { return this.geo((o && o.soft ? softBox(l, h, w, o.soft) : new THREE.BoxGeometry(l, h, w)).translate(0, h / 2, 0), f, u, r, c, o); }
  cyl(f, u, r, r0, r1, h, c, o = {}) { return this.geo(new THREE.CylinderGeometry(r1, r0, h, o.seg || 12, 1, !!o.open).translate(0, h / 2, 0), f, u, r, c, o); }
  ball(f, u, r, R, c, o = {}) { return this.geo(new THREE.SphereGeometry(R, o.seg || 10, o.seg2 || 7), f, u, r, c, o); }
  rod(a, b, R, c, mat = 'paint', seg = 6) { this.k.rod(...this.P(...a), ...this.P(...b), R, c, mat, seg); return this; }
  wheel(f, u, r, R, w, hub = '#8c8f92') { this.geo(new THREE.CylinderGeometry(R, R, w, 16).rotateX(Math.PI / 2), f, u, r, '#17171a', { grad: 0 }); this.geo(new THREE.CylinderGeometry(R * 0.55, R * 0.55, w + 0.03, 12).rotateX(Math.PI / 2), f, u, r, hub, { grad: 0, mat: 'metal' }); return this; }
  prof(pts, w, c, o = {}) {                  // a side view [f, u], pulled out sideways to width w
    const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); const b = o.bevel === undefined ? 0.05 : o.bevel; const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: b > 0, bevelSize: b * 0.8, bevelThickness: b, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -(w - 2 * b) / 2); return this.geo(g, o.f || 0, o.u || 0, o.r || 0, c, o); }
  art(f, u, r, w, h, uv, side = 'r', o = {}) {       // a painted panel on the right (r), left (l), front (f), back (b) or top (t); centred on f/r, bottom at u
    const q = side === 'r' ? [[-1, 0, 0], [1, 0, 0], [0, 1, 0]] : side === 'l' ? [[1, 0, 0], [-1, 0, 0], [0, 1, 0]] : side === 'f' ? [[0, 0, 1], [0, 0, -1], [0, 1, 0]] : side === 'b' ? [[0, 0, -1], [0, 0, 1], [0, 1, 0]] : [[0, 0, 1], [0, 0, -1], [1, 0, 0]], U = q[2];
    const p = (e, t) => this.P(f + e[0] * w / 2 + U[0] * h * t, u + e[1] * w / 2 + U[1] * h * t, r + e[2] * w / 2 + U[2] * h * t); this.k.quad(p(q[0], 0), p(q[1], 0), p(q[1], 1), p(q[0], 1), o.c || '#fff', o.mat || 'sign', uv); return this; }
  sheet(at, nu, nv, w, h, c, o) { this.k.sheet((s, t) => this.P(...at(s, t)), nu, nv, w, h, c, o); return this; }      // at gives [f, u, r]
  deck(f0, f1, u, w, { r = 0, rails = true, kind = 4, ends = false } = {}) { const k = this.k, a = this.P(f0, u, r), b = this.P(f1, u, r); k.ledge(a[0], a[1], b[0], b[1], w, a[2], b[2], true); const h = w / 2 - 0.04; if (rails) for (const s of [-h, h]) { const p = this.P(f0, u, r + s), q = this.P(f1, u, r + s); k.rail(p[0], p[1], p[2], q[0], q[1], q[2], kind); } if (ends) for (const f of [f0 + 0.04, f1 - 0.04]) { const p = this.P(f, u, r - h), q = this.P(f, u, r + h); k.rail(p[0], p[1], p[2], q[0], q[1], q[2], kind); } return this; }
  ramp(f0, u0, f1, u1, w, r = 0) { const a = this.P(f0, u0, r), b = this.P(f1, u1, r); this.k.ledge(a[0], a[1], b[0], b[1], w, a[2], b[2], false); return this; }
  line(p, q, kind = 1) { const a = this.P(...p), b = this.P(...q); this.k.rail(a[0], a[1], a[2], b[0], b[1], b[2], kind); return this; }
  solid(f, r, l, w) { const p = this.P(f, 0, r); this.k.block(p[0], p[1], l, w, this.a); return this; }
}
export const paintText = (g, w, h, text, { bg = '#f2ead6', fg = '#1c1a18', font = 'Barlow Condensed', weight = 800, pad = 0.1, italic = false, wear = 0.25, stroke = null } = {}) => {
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } const L = text.split('\n'); let s = h * (1 - 2 * pad) / L.length; const f = q => `${italic ? 'italic ' : ''}${weight} ${q}px "${font}", sans-serif`; g.font = f(s); const m = Math.max(...L.map(t => g.measureText(t).width)); if (m > w * (1 - pad)) s *= w * (1 - pad) / m; g.font = f(s); g.textAlign = 'center'; g.textBaseline = 'middle';
  L.forEach((t, i) => { const y = h / 2 + (i - (L.length - 1) / 2) * s * 1.02; if (stroke) { g.strokeStyle = stroke; g.lineWidth = s * 0.14; g.lineJoin = 'round'; g.strokeText(t, w / 2, y); } g.fillStyle = fg; g.fillText(t, w / 2, y); });
  if (wear) for (let i = 0; i < w * h / 260; i++) { g.fillStyle = `rgba(60,48,36,${Math.random() * wear})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 2); }
};
