import { roofRamps } from './skyline.js';
import * as THREE from 'three';
import { LAMP } from './night.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, makeTextures, CELL, AT, CELLS } from './textures.js';
import { loadPaint, WALL, WALL_GLSL } from './paint.js';
import { mark, tidy, shrink } from './light.js';
import { Nums, corners } from './nums.js';
import { planRamps, drawRamps } from './ramps.js';
import { SW_H, walkRows } from './roads.js';
import { TREES, plantTrees, plantTufts, plantFlowers, forestHills, landmarks, hazeFog, farMove } from './nature.js';

const FLOOR = 3.0;
const SIZES = { normal: 3, color: 3, aWall: 3, aTrim: 3, aBase: 1, aTop: 1 };

class GB {                     // small geometry builder in game coordinates
  constructor(ch = []) { this.ch = {}; for (const c of ch) this.ch[c] = null; this.free(); }
  v(x, y, z, u = 0, w = 0, a = {}) {
    this.P.push(x, z, -y); this.U.push(u, w);
    for (const k in this.ch) {
      const val = a[k];
      if (k === 'normal') this.ch.normal.push(val[0], val[2], -val[1]);
      else if (typeof val === 'number') this.ch[k].push(val); else this.ch[k].push(val[0], val[1], val[2]);
    }
    return this.P.length / 3 - 1;
  }
  q(a, b, c, d) { this.I.push(a, b, c, a, c, d); }
  t(a, b, c) { this.I.push(a, b, c); }
  build(keep) {      // the lists it was made from are let go, they are several times the size of the shape
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.P.done(), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(this.U.done(), 2));
    for (const k in this.ch) g.setAttribute(k, new THREE.BufferAttribute(this.ch[k].done(), SIZES[k]));
    g.setIndex(new THREE.BufferAttribute(corners(this.I, this.P.length / 3), 1));
    if (!this.ch.normal) g.computeVertexNormals();
    g.computeBoundingSphere(); if (!keep) this.free();
    return g;
  }
  free() { this.P = new Nums(); this.U = new Nums(); this.I = new Nums(Uint32Array); for (const k in this.ch) this.ch[k] = new Nums(); }
  chunks(mat, size = 64) {
    const whole = this.build(true), out = new Map(), I = whole.index.array, P = whole.attributes.position.array, names = Object.keys(whole.attributes); this.free();
    for (let t = 0; t < I.length; t += 3) { const v = I[t] * 3, k = Math.floor(P[v] / size) * 4096 + Math.floor(P[v + 2] / size); let l = out.get(k); if (!l) out.set(k, l = []); l.push(I[t], I[t + 1], I[t + 2]); }
    const group = new THREE.Group(), seen = new Int32Array(P.length / 3).fill(-1);
    for (const l of out.values()) {
      const src = [], ix = new Uint32Array(l.length); for (let i = 0; i < l.length; i++) { let q = seen[l[i]]; if (q < 0) { q = seen[l[i]] = src.length; src.push(l[i]); } ix[i] = q; } for (const v of src) seen[v] = -1;
      const g = new THREE.BufferGeometry(); for (const n of names) { const a = whole.attributes[n], w = a.itemSize, from = a.array, to = new Float32Array(src.length * w); for (let i = 0; i < src.length; i++) for (let c = 0; c < w; c++) to[i * w + c] = from[src[i] * w + c]; g.setAttribute(n, new THREE.BufferAttribute(to, w)); }
      g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; group.add(m);
    }
    return group;
  }
}
const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const areaOf = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
const pairs = f => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };
function pip(x, y, r) {
  let ins = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
function offsetRing(pts, d, limit) {
  const n = pts.length, L = [];
  for (let i = 0; i < n; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % n], len = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / len, ny = (bx - ax) / len;
    L.push({ nx, ny, c: nx * ax + ny * ay + d[i] });
  }
  return pts.map((p, i) => {
    const a = L[(i - 1 + n) % n], b = L[i], det = a.nx * b.ny - a.ny * b.nx;
    let q = Math.abs(det) < 0.08 ? [p[0] + b.nx * d[i], p[1] + b.ny * d[i]] : [(a.c * b.ny - b.c * a.ny) / det, (a.nx * b.c - b.nx * a.c) / det];
    const ox = q[0] - p[0], oy = q[1] - p[1], o = Math.hypot(ox, oy);
    if (o > limit) q = [p[0] + ox / o * limit, p[1] + oy / o * limit];
    return q;
  });
}
function simplify(r) {           // drop tiny edges and straight-through vertices (roofs only)
  let pts = r.slice();
  for (let pass = 0; pass < 3; pass++) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[(i - 1 + pts.length) % pts.length], c = pts[i], nx = pts[(i + 1) % pts.length];
      const a1 = Math.atan2(c[1] - p[1], c[0] - p[0]), a2 = Math.atan2(nx[1] - c[1], nx[0] - c[0]);
      const turn = Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1)));
      if (turn < 0.07 || Math.hypot(c[0] - p[0], c[1] - p[1]) < 0.35) continue;
      out.push(c);
    }
    if (out.length < 3 || out.length === pts.length) { if (out.length >= 3) pts = out; break; }
    pts = out;
  }
  return pts;
}

export const LOOK_U = { uGrime: { value: 1 } };
const GLASS_GLSL = `vec3 paneSky(vec3 v, vec3 n){ vec3 r = reflect(v, n); vec3 k = mix(vec3(0.74, 0.73, 0.68), vec3(0.34, 0.44, 0.54), smoothstep(0.0, 0.55, r.y)); k = mix(vec3(0.16, 0.13, 0.11), k, smoothstep(-0.06, 0.12, r.y));
  return k * (0.10 + 0.75 * pow(1.0 - max(dot(-v, n), 0.0), 3.0)) + vec3(1.0, 0.72, 0.42) * pow(max(dot(r, vec3(-0.739, 0.588, 0.329)), 0.0), 220.0) * 2.5; }`;
export const NOISE_GLSL = `float lh21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float lvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(lh21(i), lh21(i+vec2(1,0)), f.x), mix(lh21(i+vec2(0,1)), lh21(i+vec2(1,1)), f.x), f.y); }`;
function facadeMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ map: tex.atlas, normalMap: tex.atlasNormal, roughness: 0.93 });
  m.onBeforeCompile = s => {
    s.uniforms.tMask = { value: tex.atlasMask }; s.uniforms.uGrime = LOOK_U.uGrime; Object.assign(s.uniforms, WALL);          // uNight and the lamp light come in through lampify() in night.js
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aWall; attribute vec3 aTrim; attribute float aBase, aTop; varying vec3 vWall; varying vec3 vTrim; varying float vAbove, vUnder; varying vec3 vWS, vWNo;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
vWall = aWall; vTrim = aTrim; vWNo = objectNormal; vWS = (modelMatrix * vec4(transformed, 1.0)).xyz; vAbove = vWS.y - aBase; vUnder = aTop - vWS.y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tMask; uniform float uGrime; varying vec3 vWall; varying vec3 vTrim; varying float vAbove, vUnder; varying vec3 vWS, vWNo;
${NOISE_GLSL}
${WALL_GLSL}
${GLASS_GLSL}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
vec4 mk = texture2D(tMask, vMapUv);
vec3 tint = mix(vec3(1.0), vWall, mk.r); tint = mix(tint, vTrim, mk.g);
diffuseColor.rgb *= tint * mix(0.55 - 0.15 * uGrime, 1.0, smoothstep(-0.3, 1.5 + 1.2 * uGrime, vAbove)) * mix(0.60, 1.0, smoothstep(0.0, 1.0, vUnder));      // darker at the foot and up under the eaves
vec2 cellN = floor(vec2(vMapUv.x, 1.0 - vMapUv.y) * 8.0); float brickRow = max(step(3.5, cellN.y) * step(cellN.y, 4.5), step(5.5, cellN.y) * step(cellN.y, 6.5) * step(mod(cellN.x - 1.0, 3.0), 0.5)), concRow = step(4.5, cellN.y) * step(cellN.y, 5.5), brickK = 0.0;
if (brickRow * uBC.x > 0.5) { vec3 b0 = texture2D(map, vMapUv, 3.0).rgb; brickK = smoothstep(1.3, 1.7, b0.r / (b0.b + 0.01)) * (1.0 - smoothstep(0.42, 0.6, min(sampledDiffuseColor.r, sampledDiffuseColor.b))) * (1.0 - clamp(mk.r + mk.g + mk.b, 0.0, 1.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, brickWall(vWS, vWNo) * mix(0.62, 1.0, smoothstep(-0.3, 1.8, vAbove)) * mix(0.60, 1.0, smoothstep(0.0, 1.0, vUnder)), brickK); }
float onWall = clamp(mk.r + 0.6 * mk.g, 0.0, 1.0); diffuseColor.rgb *= mix(vec3(1.0), concRow * uBC.y > 0.5 ? concWall(vWS, vWNo) : oldWall(vWS, vWNo), mk.r) * mix(vec3(1.0), wallFoot(vWS, vWNo, vAbove), onWall);      // painted pictures, if there are any
float wa = vWS.x * 0.83 - vWS.z * 0.56;                                  // a coordinate along the wall, for the streaks
float streak = smoothstep(0.5, 0.95, lvn(vec2(wa * 2.3, vWS.y * 0.12))) * (0.6 + 0.4 * lvn(vec2(wa * 9.0, vWS.y * 0.5)));
float blot = smoothstep(0.55, 0.85, lvn(vWS.xz * 0.35 + vWS.y * 0.2)) * smoothstep(3.0, 0.0, vAbove);
float dirt = uGrime * (0.30 * streak + 0.22 * blot) * (1.0 - 0.5 * uPaint.x);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.52, 0.46, 0.38), clamp(dirt, 0.0, 0.6));`)
      .replace('#include <emissivemap_fragment>', `
vec2 wid = vec2(floor(vMapUv.x * 8.0) + floor(vWS.x / 3.1) * 7.0 + floor(vWS.z / 3.1) * 13.0, floor(vAbove / 3.0)); float wr = lh21(wid + 0.37);      // each window makes up its mind
vec3 wc = mix(vec3(1.0, 0.58, 0.22), vec3(1.0, 0.82, 0.55), lh21(wid + 5.1)); if (lh21(wid + 9.7) > 0.93) wc = vec3(0.45, 0.65, 1.0);
float shop = smoothstep(0.15, 0.3, mk.b) * (1.0 - smoothstep(0.42, 0.7, mk.b));      // a lit shop shows its shelves; a lit window just glows
totalEmissiveRadiance += mix(wc * mk.b * step(wr, 0.48) * 1.5 * (0.7 + 0.3 * lvn(vWS.xz * 3.0 + vWS.y * 2.0)), diffuseColor.rgb * vec3(1.0, 0.76, 0.48) * 3.4 * step(wr, 0.8), shop) * uNight * uPow;`);
    s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.62, mk.g);').replace('#include <normal_fragment_maps>', 'vec3 flatN = normal;\n#include <normal_fragment_maps>\nnormal = normalize(mix(normal, flatN, brickK * 0.8));')
      .replace('#include <opaque_fragment>', `outgoingLight += mk.b * paneSky(normalize(vWS - cameraPosition), inverseTransformDirection(normal, viewMatrix)) * (1.0 - 0.94 * uNight);
#include <opaque_fragment>`);
  };
  m.userData.lampH = 'vAbove'; return m;
}
function groundMaterial(tex, splat, splat2, splat3, rect) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uGrime: LOOK_U.uGrime, tCol: { value: tex.ground.col }, tNor: { value: tex.ground.nor }, tGr: { value: tex.grime }, tSp: { value: splat }, tSp2: { value: splat2 }, tSp3: { value: splat3 }, uRect: { value: new THREE.Vector4(...rect) }, LS: { value: tex.ground.size }, uTan: tex.ground.tan });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vNW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vNW = objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform highp sampler2DArray tCol, tNor; uniform sampler2D tGr, tSp, tSp2, tSp3; uniform vec4 uRect; uniform float uGrime; varying vec3 vW; varying vec3 vNW;
${NOISE_GLSL}
uniform float LS[10], uTan;      // metres that one picture of each surface covers
float cutAt(float v, float t, float w){ return smoothstep(t - w, t + w, v); }`)
      .replace('#include <map_fragment>', `
vec2 gp = vec2(vW.x, -vW.z), gx = dFdx(gp), gy = dFdy(gp); float px = max(length(gx), length(gy));
vec2 su = vec2((gp.x - uRect.x) / uRect.z, (uRect.y + uRect.w - gp.y) / uRect.w);
float inside = step(0.0, su.x) * step(su.x, 1.0) * step(0.0, su.y) * step(su.y, 1.0);
vec4 sp = texture2D(tSp, su) * inside, s2 = mix(vec4(0.0, 1.0, 0.0, 0.0), texture2D(tSp2, su), inside);
vec4 s3 = texture2D(tSp3, su) * inside;
float near = 1.0 - clamp(px * 2.5, 0.0, 1.0), n1 = lvn(gp * 1.7), n2 = lvn(gp * 0.23 + 7.0), n3 = mix(0.5, lvn(gp * 7.0), near), aw = clamp(px * 0.7, 0.025, 0.4);
float slope = 1.0 - normalize(vNW).y;
float road = cutAt(sp.r, 0.5, aw), pave = cutAt(sp.g, 0.5, aw), lawn = cutAt(sp.b + (n3 - 0.5) * 0.35, 0.5, 0.09), yard = cutAt(sp.a + (n1 - 0.5) * 0.35 + (n3 - 0.5) * 0.25, 0.55, 0.10);
float turf = cutAt(n2 * 0.75 + n1 * 0.2 + (n3 - 0.5) * 0.35 + slope * 4.0, 0.52, 0.09), clay = step(0.5, s2.b), laja = step(0.5, s3.r) * (1.0 - clay), slab = step(0.5, s3.g) * (1.0 - clay) * (1.0 - laja), brick = max(clay, max(laja, slab)), grid = laja * step(0.5, s3.g), cob = cutAt(s3.a, 0.5, max(aw, 0.12));
float la = 3.0, lb = 3.0, lt = 0.0, w_;
#define OVER(L, W) w_ = W; if (w_ > 0.995) { la = L; lt = 0.0; } else if (w_ > 0.005) { if (lt > 0.5) la = lb; lb = L; lt = w_; }
OVER(5.0, yard) OVER(4.0, yard * turf) OVER(4.0, lawn) OVER(s3.b > 0.5 ? 1.0 : 2.0, pave) OVER(grid > 0.5 ? 9.0 : laja > 0.5 ? 6.0 : slab > 0.5 ? 8.0 : clay, road) OVER(7.0, cob * (1.0 - road))
float sa = LS[int(la)], sb = LS[int(lb)];
vec3 gc = textureGrad(tCol, vec3(gp / sa, la), gx / sa, gy / sa).rgb, gn = textureGrad(tNor, vec3(gp / sa, la), gx / sa, gy / sa).rgb;
if (lt > 0.0) { gc = mix(gc, textureGrad(tCol, vec3(gp / sb, lb), gx / sb, gy / sb).rgb, lt); gn = mix(gn, textureGrad(tNor, vec3(gp / sb, lb), gx / sb, gy / sb).rgb, lt); }
gc *= mix(vec3(1.0), mix(vec3(1.10, 0.97, 0.80), vec3(0.84, 0.765, 0.665), smoothstep(0.4, 1.0, uGrime)), uTan * pave * (1.0 - road) * step(s3.b, 0.5) * (1.0 - cob));      // tan pavers
float green = max(lawn, yard * turf) * (1.0 - road) * (1.0 - pave), bare = max(lawn, yard) * (1.0 - road) * (1.0 - pave);
gc *= mix(vec3(1.0), mix(vec3(1.22, 1.02, 0.66), vec3(0.80, 0.98, 0.80), n2), green);
float kerb = cutAt(sp.r, 0.22, aw) * (1.0 - road) * (1.0 - pave) * (1.0 - lawn);                 // a line of pale kerb stones
gc = mix(gc, vec3(0.52, 0.50, 0.46) * (0.85 + 0.3 * n1), kerb * 0.9); gn = mix(gn, vec3(0.5, 0.5, 0.8), kerb);
float course = pave * (1.0 - road) * (1.0 - cutAt(sp.g, 0.74, aw)); gc *= 1.0 - 0.26 * course;      // a darker border course round the paving
float tarK = road * (1.0 - brick), chan = tarK * (1.0 - cutAt(sp.r, 0.76, aw)), seam = tarK * smoothstep(0.725, 0.76, sp.r) * smoothstep(0.80, 0.765, sp.r) * near;
gc = mix(gc, vec3(0.50, 0.485, 0.45) * (0.82 + 0.3 * n1 + 0.12 * n3), chan * 0.94); gn = mix(gn, vec3(0.5, 0.5, 0.86), chan); gc *= 1.0 - 0.7 * seam;                    // a pale concrete gutter between the tar and the kerb
{ float acr = (s2.r - 0.5) * 8.0, wear = 0.55 + 0.45 * smoothstep(0.30, 0.62, n1 * 0.55 + n3 * 0.45), pw = max(0.02, px * 0.6), inn = tarK * cutAt(sp.r, 0.84, aw);      // painted lines, worn by wheels
  float dash = (1.0 - smoothstep(0.075 - pw * 0.5, 0.075 + pw, abs(acr))) * smoothstep(0.745, 0.765, s2.a);
  float zebra = (1.0 - smoothstep(0.245, 0.27, s2.a)) * smoothstep(0.25 - pw * 0.25, 0.25 + pw * 0.25, abs(fract(acr / 1.0) - 0.5));
  gc = mix(gc, vec3(0.80, 0.56, 0.10), dash * inn * wear * 0.92); gc = mix(gc, vec3(0.80, 0.79, 0.75), zebra * inn * wear * 0.9); }
float gutter = road * (1.0 - cutAt(sp.r, 0.86, 0.12)) * brick; gc = mix(gc, vec3(0.17, 0.165, 0.16) * (0.8 + 0.4 * n1), brick * road * (1.0 - cutAt(sp.r, 0.80, aw)) * mix(0.85, mix(0.0, 0.4, grid), laja)); gc *= 1.0 - 0.34 * gutter * (1.0 - brick);                  // damp dirt along the kerb
float gr = texture2D(tGr, gp / 41.0).r * 0.6 + texture2D(tGr, gp / 9.0).r * 0.4;
gc *= mix(0.74 - 0.12 * uGrime, 1.14 + 0.06 * uGrime, gr) * mix(0.38 - 0.10 * uGrime, 1.0, s2.g) * mix(0.74, 1.0, inside);
float stain = smoothstep(0.62, 0.9, lvn(gp * 0.45)) * (0.5 + 0.5 * lvn(gp * 2.1)) * (1.0 - bare);       // oil and water stains
gc *= 1.0 - uGrime * 0.30 * stain * (0.4 + 0.6 * road);
diffuseColor.rgb *= gc * vec3(0.95, 0.89, 0.82);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gn.b - 0.30 * gutter - 0.22 * stain * road, 0.35, 1.0);')
      .replace('#include <normal_fragment_maps>', `vec2 gt = (gn.rg * 2.0 - 1.0) * near; normal = normalize((viewMatrix * vec4(normalize(normalize(vNW) + vec3(gt.x, 0.0, gt.y)), 0.0)).xyz);`);
  };
  return m;
}
function farBuildingMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  m.onBeforeCompile = s => {
    farMove(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aBase; varying vec3 vW; varying vec3 vWN; varying float vB;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal); vB = aBase;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN; varying float vB;\n${NOISE_GLSL}\n${GLASS_GLSL}`)
      .replace('#include <map_fragment>', `
vec2 t = normalize(vec2(-vWN.z, vWN.x) + 1e-5); float along = dot(vW.xz, t), up = vW.y - vB, wall = 1.0 - step(0.3, abs(vWN.y)), hs = lh21(vec2(floor(vB * 7.0), 3.0));
float bay = mix(2.4, 3.6, hs), fu = fract(along / bay), fv = fract(up / 3.0), wide = 0.18 + 0.16 * lh21(vec2(floor(vB * 11.0), 8.0));     // each building has its own window rhythm
float win = step(0.5 - wide, fu) * step(fu, 0.5 + wide) * step(0.32, fv) * step(fv, 0.82) * wall * step(2.6, up), slab = wall * step(0.93, fv) * step(1.0, up) * step(0.45, hs);
float wsel = lh21(vec2(floor(along / bay) + floor(vWN.x * 3.0) * 17.0, floor(up / 3.0) + floor(vB * 3.0)));
diffuseColor.rgb *= (0.78 + 0.34 * lvn(vec2(along * 0.35, up * 0.10) + vB)) * mix(1.0, 0.70, slab) * mix(1.0, mix(0.55, 1.0, smoothstep(-0.5, 3.0, up)), wall);
diffuseColor.rgb = mix(diffuseColor.rgb, wsel > 0.8 ? vec3(0.42, 0.38, 0.32) : vec3(0.055, 0.065, 0.08), win * 0.88);       // some have their curtains drawn
float tile = (1.0 - wall) * step(0.08, 1.0 - vWN.y); diffuseColor.rgb *= 1.0 - tile * 0.30 * step(0.5, fract(along * 2.6)) * (1.0 - smoothstep(60.0, 220.0, distance(vW, cameraPosition)));`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += mix(vec3(1.0, 0.62, 0.28), vec3(0.95, 0.88, 0.75), step(0.3, wsel)) * win * step(wsel, 0.42) * uNight * 1.3;')
      .replace('#include <opaque_fragment>', `outgoingLight += win * step(wsel, 0.8) * paneSky(normalize(vW - cameraPosition), normalize(vWN)) * (1.0 - 0.94 * uNight);
#include <opaque_fragment>`);
  };
  m.userData.far = true; return m;
}

export function makeSky(sunDir) {
  const geo = new THREE.SphereGeometry(4500, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: sunDir.clone() }, uNight: LAMP.uNight, uFelt: LAMP.uFelt, uStorm: LAMP.uRain, uBow: { value: 0 }, uMap: { value: null }, uHas: { value: 0 }, uMapN: { value: null }, uHasN: { value: 0 }, uHalf: { value: 0 }, uHalfN: { value: 0 }, uZoom: { value: 1 }, uFarP: { value: null }, uNearP: { value: null }, uFarN: { value: null }, uNearN: { value: null }, uLay: { value: 0 }, uHor: { value: new THREE.Vector4(1, 1, 1, 0) }, uStormN: { value: new THREE.Vector4(0.075, 0.075, 0.10, 0.92) }, uHorC: { value: new THREE.Color(1, 1, 1) }, uLung: { value: 0 }, uBig: { value: new THREE.Vector4(1, 1, 45, 0.44) }, uEye: { value: new THREE.Vector3() }, uGo: { value: new THREE.Vector3() }, uFilm: { value: new THREE.Vector2(1, 0) }, uMoon: { value: new THREE.Vector3(-0.42, 0.55, 0.72).normalize() }, uAre: { value: null }, uAreK: { value: new THREE.Vector4(0.08, 1, 0, 0) }, uMoonV: { value: new THREE.Vector3(-0.42, 0.245, 0.72).normalize() }, uT: { value: 0 } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 uSun, uMoon, uGo; uniform float uNight, uT, uFelt, uStorm, uBow, uHas, uHasN, uHalf, uHalfN, uZoom; uniform vec2 uFilm; uniform sampler2D uMapN, uMap, uFarP, uNearP, uFarN, uNearN; uniform sampler2D uAre; uniform vec4 uAreK; uniform vec3 uMoonV; uniform float uLay; uniform vec4 uHor, uStormN; uniform vec3 uHorC, uEye; uniform vec4 uBig; uniform float uLung; varying vec3 vD;
vec3 unfilm(vec3 c){ vec3 t = pow(c, vec3(0.4545)), v = t; for (int i = 0; i < 3; i++) v -= (mix(v, v * v * (3.0 - 2.0 * v), uFilm.y) - t) / mix(vec3(1.0), 6.0 * v * (1.0 - v), uFilm.y); c = pow(clamp(v, 0.0, 1.0), vec3(2.2)); vec3 y = clamp(mat3(0.64304, 0.05927, 0.00596, 0.31119, 0.93144, 0.06393, 0.04578, 0.00929, 0.93012) * c, 0.0, 0.985), a = 1.0 - 0.983729 * y, b = 0.0245786 - 0.432951 * y, k = -(0.000090537 + 0.238081 * y); return max(mat3(1.76474, -0.14703, -0.03634, -0.67578, 1.16025, -0.16244, -0.08896, -0.01322, 1.19877) * ((-b + sqrt(max(b * b - 4.0 * a * k, 0.0))) / (2.0 * a)), 0.0) * 0.6 / uFilm.x; }
vec3 skyPic(sampler2D m, float half1, float a, float e){ return texture2D(m, vec2(fract(0.5 + a / 6.2831853), half1 > 0.5 ? clamp(e / 1.5707963, 0.002, 0.998) : 0.5 + e / 3.14159265)).rgb; }
vec3 skyAt(sampler2D m, float half1, vec3 d){ d = normalize(d); float sa = atan(uSun.x, -uSun.z), a = atan(d.x, -d.z) - sa, e = asin(clamp(d.y, -1.0, 1.0)); a -= 6.2831853 * floor(a / 6.2831853 + 0.5); e = mix(uBig.w, 0.0, step(0.99, uZoom)) + e * uZoom; float back = smoothstep(2.45, 3.1415927, abs(a)) * 0.5; vec3 p = skyPic(m, half1, sa + a * uZoom, e); return uZoom < 0.99 && back > 0.0 ? mix(p, skyPic(m, half1, sa + (a - 6.2831853 * sign(a)) * uZoom, e), back) : p; }
vec4 painted(sampler2D m, vec3 d, float R, float big){ vec3 q = normalize(d + uEye / R); float el = asin(clamp(q.y, -1.0, 1.0)) * 57.29578, v = ((el > 0.0 ? el / big : el) + 12.0) / uBig.z; vec4 t = texture2D(m, vec2(0.5 + atan(q.x, -q.z) / 6.2831853, clamp(v, 0.002, 0.998))); t.a *= step(v, 0.998); return t; }
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vD); float h = d.y, s = max(dot(d, uSun), 0.0);
  vec3 zen = vec3(0.075, 0.20, 0.52), mid = vec3(0.20, 0.42, 0.78), hor = vec3(0.46, 0.64, 0.88), sunc = vec3(1.0, 0.90, 0.72);
  vec3 c = mix(hor, mid, smoothstep(0.0, 0.25, h)); c = mix(c, zen, smoothstep(0.2, 0.9, h));
  c = mix(c, sunc * 1.25, pow(s, 5.0) * 0.6 * (1.0 - smoothstep(0.0, 0.5, h)));
  if (h > 0.0) {                               // big soft clouds piling up against the hills, flat grey underneath
    vec2 uv = d.xz / (h + 0.16) * 1.15 + vec2(uT * 0.002, 0.0);
    float f0 = fbm(uv + vec2(3.1, 7.4)), cl = smoothstep(0.47, 0.70, f0), th = smoothstep(0.50, 0.85, f0 + 0.25 * (fbm(uv * 3.0) - 0.5));
    vec3 cc = mix(vec3(1.18, 1.15, 1.10), vec3(0.62, 0.68, 0.80), th * 0.75) * (0.86 + 0.28 * fbm(uv * 4.0)); cc += sunc * 0.35 * pow(s, 4.0) * (1.0 - th);
    c = mix(c, cc, cl * smoothstep(0.0, 0.16, h) * 0.92);
  } else c = mix(hor, vec3(0.55, 0.5, 0.46), smoothstep(0.0, -0.2, h));
  if (uHas > 0.5) {
    float up = max(h, 0.0), a = fract(uT / 90.0), b = fract(uT / 90.0 + 0.5); vec3 w = vec3(0.30, 0.0, -0.12), p = mix(skyAt(uMap, uHalf, d + (uGo + w * (b - 0.5)) * up), skyAt(uMap, uHalf, d + (uGo + w * (a - 0.5)) * up), smoothstep(0.40, 0.60, 1.0 - abs(2.0 * a - 1.0)));
    for (int i = 0; i < 2; i++) { float f = float(i); vec3 q = normalize(d + uGo * (0.045 + 0.05 * f)); float az = atan(q.x, -q.z), west = smoothstep(0.05, 0.6, -sin(az + 0.35)); if (west <= 0.0) continue;
      if (uLay > 0.5) break; float peak = fbm(vec2(az * (2.6 + 2.2 * f) + 3.0 + f * 9.0, 2.0)), top = west * (0.006 - 0.004 * f + (0.135 - 0.035 * f) * smoothstep(0.22, 0.85, peak) + 0.003 * vn(vec2(az * 70.0, f))); p = mix(p, mix(mix(vec3(0.47, 0.60, 0.84), vec3(0.36, 0.47, 0.70), f), vec3(0.62, 0.71, 0.87), smoothstep(0.03, -0.01, q.y) * 0.7), smoothstep(-0.0012, 0.0012, top - q.y)); }
    c = unfilm(p); }
  if (uFelt > 0.5) {                           // the handmade sky: a painted blue backdrop with clouds of cotton wool
    c = mix(vec3(0.30, 0.68, 1.16), vec3(0.035, 0.25, 0.90), smoothstep(-0.02, 0.62, h)); c = mix(c, vec3(1.5, 1.22, 0.86), pow(s, 14.0) * 0.40 * (1.0 - smoothstep(0.0, 0.5, h))); c *= 0.96 + 0.08 * vn(d.xz * 60.0 + d.y * 80.0);
    if (h > 0.0) { vec2 uv = d.xz / (h + 0.22) * 1.25 + vec2(uT * 0.003, 0.0), g = floor(uv), up = -normalize(uv + 1e-4); float best = 0.0, lit = 0.0;
      for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 cc = g + vec2(i, j); float r = h21(cc + 4.7); if (r < 0.46) continue; vec2 o = cc + 0.5 + 0.5 * (vec2(h21(cc), h21(cc + 9.1)) - 0.5), sd = vec2(-up.y, up.x);
        for (int k = 0; k < 6; k++) { float fk = float(k), rk = h21(cc + fk * 1.7), R = 0.085 + 0.085 * rk * (1.0 - 0.3 * abs(fk - 2.5)); vec2 q = uv - o - sd * (fk - 2.5) * 0.115 - up * (0.05 * rk + 0.02 * sin(fk * 2.6)); R += 0.030 * (vn(uv * 11.0 + fk * 3.0) - 0.5) + 0.020 * (vn(uv * 55.0) - 0.5); float a = 1.0 - length(q) / R; if (a > best) { best = a; lit = dot(q, up) / R; } } }
      float wisp = vn(uv * 34.0) * 0.6 + vn(uv * 90.0) * 0.4, a = smoothstep(0.0, 0.16, best); vec3 cc = mix(vec3(0.60, 0.82, 1.18), vec3(2.1, 2.05, 1.95), clamp(0.58 + 0.62 * lit + 0.30 * (wisp - 0.5), 0.0, 1.0)); c = mix(c, cc, a * smoothstep(0.02, 0.12, h)); }
    else c = mix(vec3(0.30, 0.68, 1.16), vec3(0.72, 0.74, 0.60), smoothstep(0.0, -0.2, h)); }
  c += sunc * (pow(s, 900.0) * 9.0 + pow(s, 40.0) * 0.22) * (1.0 - uStorm) * (1.0 - uHas);
  if (uStorm > 0.001) {                        // a downpour: low dark clouds rolling over (blue-grey wool in the handmade look)
    vec2 q = d.xz / (max(h, 0.0) + 0.10) * 0.8 + vec2(uT * 0.02, uT * 0.008); float a = fbm(q), b = fbm(q * 2.6 + 3.0); vec3 g = mix(vec3(0.20, 0.23, 0.27), vec3(0.50, 0.54, 0.58), smoothstep(0.25, 0.75, a * 0.65 + b * 0.35)); if (uFelt > 0.5) g = mix(vec3(0.16, 0.24, 0.42), vec3(0.46, 0.58, 0.78), smoothstep(0.35, 0.65, a * 0.65 + b * 0.35)) * (0.94 + 0.12 * vn(d.xz * 60.0 + d.y * 80.0)); g = mix(vec3(0.52, 0.56, 0.60), g, smoothstep(-0.02, 0.22, h)); c = mix(c, g, uStorm * 0.96); }
  if (uBow > 0.001 && h > 0.0) { vec3 k = normalize(vec3(-uSun.x, -0.2, -uSun.z)); float a = acos(clamp(dot(d, k), -1.0, 1.0)), t = (0.735 - a) / 0.062; if (uFelt > 0.5) t = floor(t * 6.0) / 6.0 + 0.08;      // and afterwards
    if (t > 0.0 && t < 1.0) c += (0.5 + 0.5 * cos(6.283 * (t * 0.78 + vec3(0.0, 0.70, 0.36)))) * (uFelt > 0.5 ? 0.75 : 0.30 * sin(t * 3.1416)) * uBow * smoothstep(0.0, 0.10, h); }
  if (uNight > 0.001) {                        // the same sky at night: city glow on the horizon, stars, a moon, thin clouds
    vec3 n = mix(vec3(0.30, 0.17, 0.15), vec3(0.055, 0.075, 0.17), smoothstep(-0.02, 0.3, h)); n = mix(n, vec3(0.012, 0.02, 0.065), smoothstep(0.25, 0.95, h));
    if (h > 0.0) { vec2 q = d.xz / (h + 0.25) * 60.0, id = floor(q); float st = h21(id); vec2 o = fract(q) - 0.5; n += vec3(0.8, 0.88, 1.0) * step(0.965, st) * smoothstep(0.16, 0.0, length(o)) * (0.5 + 0.5 * sin(uT * (1.0 + st * 3.0) + st * 90.0)) * smoothstep(0.06, 0.35, h) * 1.6;
      float cl = smoothstep(0.55, 0.85, fbm(d.xz / (h + 0.12) * 1.3 + vec2(9.1, 2.4))); n = mix(n, vec3(0.16, 0.13, 0.19), cl * smoothstep(0.02, 0.2, h) * 0.6); }
    if (uHasN > 0.5) n = unfilm(skyAt(uMapN, uHalfN, d + uGo * max(h, 0.0) * 0.4));
    n = mix(n, uStormN.rgb * (0.7 + 0.8 * fbm(d.xz / (max(h, 0.0) + 0.1) + uT * 0.02)), uStorm * uStormN.w); float veil = 1.0 - uStorm * step(uStormN.w, 0.9) * 0.8;
    float m = max(dot(d, uMoon), 0.0), disc = smoothstep(0.99965, 0.99982, m) * (1.0 - uAreK.w) * veil; n = mix(n, vec3(1.5, 1.45, 1.25) * (0.82 + 0.25 * vn(d.xy * 160.0)), disc); n += vec3(0.32, 0.36, 0.5) * (pow(m, 260.0) * 0.8 + pow(m, 14.0) * 0.12) * (1.0 - uAreK.w) * veil;
    if (uAreK.w > 0.5) {                       // Rosa's moon is an arepa (luna.js). uAreK: half its width in radians, how bright, how many bites (7: nothing left), there or not
      vec3 rt = normalize(cross(uMoonV, vec3(0.0, 1.0, 0.0))), up = cross(rt, uMoonV); float fr = dot(d, uMoonV), tl = 0.18 * sin(uT * 0.13), wm = max(fr, 0.0), left = 1.0 - min(uAreK.z, 7.0) / 7.0; vec2 q = vec2(dot(d, rt), dot(d, up)) / sin(uAreK.x); q = mat2(cos(tl), sin(tl), -sin(tl), cos(tl)) * q;
      n += vec3(0.95, 0.58, 0.20) * (exp(-max(length(q) - 1.0, 0.0) * 1.7) * 0.30 + pow(wm, 9.0) * 0.10) * left * smoothstep(0.0, 0.05, uAreK.x) * step(0.0, fr) * uAreK.y;
      if (fr > 0.0 && dot(q, q) < 1.3) { float dc = 1.0 - smoothstep(0.965, 0.995, length(q)); for (int i = 0; i < 7; i++) { float k = clamp(uAreK.z - float(i), 0.0, 1.0); if (k <= 0.0) continue; vec2 o = q - (i == 0 ? vec2(0.92, 0.42) : i == 1 ? vec2(0.98, -0.42) : i == 2 ? vec2(0.42, 0.95) : i == 3 ? vec2(0.34, -0.10) : i == 4 ? vec2(0.36, -0.98) : i == 5 ? vec2(-0.08, 0.42) : vec2(0.0)); float w = atan(o.y, o.x), r = (i == 6 ? 1.25 : i == 3 ? 0.66 : 0.52) * k + 0.035 * abs(sin(w * 7.0)); dc *= smoothstep(r - 0.015, r + 0.015, length(o)); }
        n = mix(n, texture2D(uAre, q * 0.5 + 0.5).rgb * 1.75 * uAreK.y * (0.8 + 0.2 * sqrt(max(0.0, 1.0 - dot(q, q)))), dc); } }
    c = mix(c, n, uNight);
  }
  if (uLay > 0.5) { vec4 a = painted(uFarP, d, 900.0, uBig.x * (1.0 + uLung)), b = painted(uNearP, d, 380.0, uBig.y * (1.0 + 1.5 * uLung)); float dk = 1.0; if (uLay > 1.5 && uNight > 0.001) { dk = 0.0; a = mix(a, painted(uFarN, d, 900.0, uBig.x * (1.0 + uLung)), uNight); b = mix(b, painted(uNearN, d, 380.0, uBig.y * (1.0 + 1.5 * uLung)), uNight); } float k = a.a + b.a - a.a * b.a; if (k > 0.003) { vec3 l = mix(a.rgb * a.a, b.rgb, b.a) / k; l = unfilm(l); l = mix(l, vec3(dot(l, vec3(0.3333))) * vec3(0.55, 0.62, 0.70), uStorm * 0.7); l *= uHor.rgb; l = mix(l, uHorC, uHor.w * mix(1.0, 0.6, b.a)); l = mix(l, l * vec3(0.05, 0.075, 0.15), uNight * dk); c = mix(c, l, k); } }      // in front of clouds, rain and stars
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const sky = new THREE.Mesh(geo, mat); sky.frustumCulled = false; sky.renderOrder = -1;
  return sky;
}

export async function buildLevel(ctx) {
  const reach = ctx.reach;
  const { D, L, H, HS, GR, surf, STAIRS, RAILS, LEDGES, stairInfo, stairZ, onProgress = () => {} } = ctx;
  const FURN = ctx.FURN || { sidewalks: [], benches: [], bollards: [] }, SWH = SW_H;
  const t0 = performance.now();
  try { await document.fonts.load('800 30px "Barlow Condensed"'); } catch (e) { /* fallback font */ }
  const m0 = mark(), tex = makeTextures(20251207, !!ctx.LOW, await loadPaint(ctx.paint())); tidy([], m0); shrink();
  onProgress('Painting textures', 0.2);
  await new Promise(r => setTimeout(r));
  const group = new THREE.Group(), colliders = [];
  const T = D.terrain;
  const rings = D.buildings.map(pairs);
  const bbox = rings.map(r => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of r) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; });
  const grid = new Map(), gk = (i, j) => i * 100003 + j;
  bbox.forEach(([a, b, c, d], i) => { for (let gi = Math.floor(a / 20); gi <= Math.floor(c / 20); gi++) for (let gj = Math.floor(b / 20); gj <= Math.floor(d / 20); gj++) { const k = gk(gi, gj); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i); } });
  const buildingAt = (x, y, skip = -1) => {
    for (const i of grid.get(gk(Math.floor(x / 20), Math.floor(y / 20))) || []) {
      if (i === skip) continue; const [a, b, c, d] = bbox[i];
      if (x >= a && x <= c && y >= b && y <= d && pip(x, y, rings[i])) return i;
    }
    return -1;
  };

  const [dx0r, dy0r, dx1r, dy1r] = L.detail;
  const ci0 = Math.max(0, Math.floor((dx0r - T.x0) / T.step)), cj0 = Math.max(0, Math.floor((dy0r - T.y0) / T.step));
  const ci1 = T.nx - 1, cj1 = Math.min(T.ny - 1, Math.ceil((dy1r - T.y0) / T.step));
  const DX0 = T.x0 + ci0 * T.step, DY0 = T.y0 + cj0 * T.step, DX1 = T.x0 + ci1 * T.step, DY1 = T.y0 + cj1 * T.step;
  const inDetail = (x, y, pad = 0) => x >= DX0 - pad && x <= DX1 + pad && y >= DY0 - pad && y <= DY1 + pad;

  const B = rings.map((r, i) => {
    const gs = r.map(([x, y]) => H(x, y));
    const zb = Math.min(...gs) - 0.6, avg = gs.reduce((a, b) => a + b, 0) / gs.length, fl = L.floors[i] || 1;
    const zt = Math.max(avg + (L.rise && L.rise[i] !== undefined ? L.rise[i] : fl * FLOOR), Math.max(...gs) + (L.rise ? 2.2 : 1.0));      // measured eaves where there are any
    const [a, b, c, d] = bbox[i];
    return { zb, zt, avg, fl, cx: (a + c) / 2, cy: (b + d) / 2 };
  });
  const roofK = bi => { const q = L.roof && L.roof[bi]; return q ? (q.k === 'tile' && B[bi].fl >= 4 ? 'deck' : q.k) : null; };      // measured from the aerial photo: tile, sheet, pale, red, green, blue; deck: a flat terrace
  const isModern = (bi, r) => { const q = r(), k = roofK(bi); if (L.paint && L.paint[bi]) return false; return B[bi].fl >= 4 || (k === 'tile' ? false : q < (k ? 0.2 : 0.12)); };
  const styleOf = bi => { const r = rng(bi * 7919 + 13), modern = isModern(bi, r), brick = modern && r() < 0.55; return brick ? 'brick' : modern ? 'conc' : 'col'; };
  const hasParapet = bi => { const k = roofK(bi); return k ? k === 'deck' || (L.holes[bi] || []).length > 0 || (k !== 'tile' && styleOf(bi) !== 'col') : styleOf(bi) !== 'col' || (L.holes[bi] || []).length > 0; };
  const partyEdge = (bi, ax, ay, bx, by) => {          // a wall shared with the house next door
    const len = Math.hypot(bx - ax, by - ay), nx = (by - ay) / len, ny = -(bx - ax) / len; let k = 0;
    for (const t of [0.2, 0.5, 0.8]) { const x = ax + (bx - ax) * t + nx * 0.7, y = ay + (by - ay) * t + ny * 0.7; if (buildingAt(x, y, bi) >= 0) k++; }
    return k >= 2;
  };

  let plan = null, kites = []; const ramps = [], cables = [], murals = [], rampWalls = new Map();
  const chapelBi = L.chapel !== undefined ? L.chapel : buildingAt(690, -103.8);
  {
    const [pbx0, pby0, pbx1, pby1] = L.box;
    const inBox = (x, y, m = 3) => x > pbx0 + m && x < pbx1 - m && y > pby0 + m && y < pby1 - m;
    const spawnD = (x, y) => Math.min(...L.spawns.map(s => Math.hypot(s.x - x, s.y - y)));
    const bySquare = (list, far) => { const M = new Map(), k = (i, j) => (i + 4096) * 8192 + j + 4096; for (const l of list) { const d = far(l); if (!(d > 0)) continue; for (let i = Math.floor((Math.min(l.ax, l.bx) - d) / 4); i <= Math.floor((Math.max(l.ax, l.bx) + d) / 4); i++) for (let j = Math.floor((Math.min(l.ay, l.by) - d) / 4); j <= Math.floor((Math.max(l.ay, l.by) + d) / 4); j++) { const q = M.get(k(i, j)); if (q) q.push(l); else M.set(k(i, j), [l]); } } return (x, y) => M.get(k(Math.floor(x / 4), Math.floor(y / 4))) || []; };
    let nL = -1, nR = -1, ledgesBy = null, railsBy = null; const ledgesAt = (x, y) => { if (nL !== LEDGES.length) { nL = LEDGES.length; ledgesBy = bySquare(LEDGES, l => l.w / 2 + 0.6); } return ledgesBy(x, y); }, railsAt = (x, y) => { if (nR !== RAILS.length) { nR = RAILS.length; railsBy = bySquare(RAILS, r => r.kind !== 3 ? 0.8 : 0); } return railsBy(x, y); };
    const freeAt = (x, y) => inBox(x, y, 1.5) && buildingAt(x, y) < 0 && !(ctx.solidAt && ctx.solidAt(x, y)) && !stairInfo(x, y, 0.8)
      && !ledgesAt(x, y).some(l => segDist(x, y, l.ax, l.ay, l.bx, l.by) < l.w / 2 + 0.6) && !railsAt(x, y).some(r => segDist(x, y, r.ax, r.ay, r.bx, r.by) < 0.8)
      && !FURN.benches.some(b => Math.hypot(b.x - x, b.y - y) < 2.2) && !FURN.bollards.some(o => Math.hypot(o.x - x, o.y - y) < 0.7);
    const openSquare = (x, y) => L.real && Math.hypot(x - L.fountain[0], y - L.fountain[1]) < 34;      // nothing invented is bolted on round the plazoleta
    const used = [], apart = (x, y, d) => used.every(([ux, uy]) => Math.hypot(ux - x, uy - y) > d);
    const cand = [];
    rings.forEach((ring, bi) => {
      const b = B[bi]; if (bi === chapelBi || !inDetail(b.cx, b.cy, 0) || !inBox(b.cx, b.cy, 6) || spawnD(b.cx, b.cy) > 120) return;
      for (let i = 0; i < ring.length; i++) {
        const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length], len = Math.hypot(bx - ax, by - ay);
        if (len < 3) continue;
        const tx = (bx - ax) / len, ty = (by - ay) / len, nx = ty, ny = -tx, mx = (ax + bx) / 2, my = (ay + by) / 2;
        if (buildingAt(mx + nx * 1.2, my + ny * 1.2) >= 0 || partyEdge(bi, ax, ay, bx, by)) continue;
        cand.push({ bi, ax, ay, bx, by, len, tx, ty, nx, ny, mx, my, h: b.zt - H(mx + nx, my + ny), sd: spawnD(mx, my), zt: b.zt });
      }
    });
    cand.sort((a, b) => a.sd - b.sd);
    const capTop = bi => B[bi].zt + (hasParapet(bi) ? 1.0 : 0.42);      // just over a parapet, or a short post on a tiled roof
    const lineMid = [];
    for (const c of cand) {
      if (cables.length >= 22) break;
      if (openSquare(c.mx, c.my) || c.h < 2.4 || lineMid.some(([x, y]) => Math.hypot(x - c.mx, y - c.my) < 12)) continue;
      let hit = -1, gap = 0;
      for (let d = 0.6; d <= 15; d += 0.3) { const j = buildingAt(c.mx + c.nx * d, c.my + c.ny * d); if (j >= 0) { hit = j; gap = d; break; } }
      if (hit < 0 || hit === c.bi || hit === chapelBi || gap < 4 || !inDetail(B[hit].cx, B[hit].cy, 0)) continue;
      if (cables.some(o => (o.bi === c.bi && o.bj === hit) || (o.bi === hit && o.bj === c.bi))) continue;   // one line per pair of houses
      const ex = c.mx + c.nx * gap, ey = c.my + c.ny * gap;
      if (!inBox(ex, ey, 2) || B[hit].zt - H(ex - c.nx, ey - c.ny) < 2.4) continue;
      let za = capTop(c.bi), zb = capTop(hit); const lift = Math.abs(za - zb) - 0.12 * gap;
      if (lift > 0) { if (za < zb) za += lift; else zb += lift; }
      if (lift > 0.5 || (za > capTop(c.bi) && hasParapet(c.bi)) || (zb > capTop(hit) && hasParapet(hit))) continue;
      const A = [c.mx - c.nx * 0.35, c.my - c.ny * 0.35, za], Bp = [ex + c.nx * 0.35, ey + c.ny * 0.35, zb];
      const span = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]), sag = 0.12 + 0.02 * span, pts = [];
      for (let q = 0; q <= 8; q++) { const t = q / 8; pts.push([A[0] + (Bp[0] - A[0]) * t, A[1] + (Bp[1] - A[1]) * t, A[2] + (Bp[2] - A[2]) * t - sag * 4 * t * (1 - t)]); }
      cables.push({ pts, bi: c.bi, bj: hit, nx: c.nx, ny: c.ny, base: [B[c.bi].zt, B[hit].zt] });
      lineMid.push([c.mx, c.my]);
    }
    const open = (x, y, nx, ny, d) => { for (let q = 0.8; q <= d; q += 0.8) if (buildingAt(x + nx * q, y + ny * q) >= 0) return false; return true; };
    for (const near of ctx.own ? [20, 14, 9] : [20, 14]) for (const c of cand) {
      if (murals.length >= 12) break;
      if (c.len < 6 || !inBox(c.mx, c.my, 12) || (reach && !reach(c.mx + c.nx * 2.5, c.my + c.ny * 2.5)) || murals.some(m => Math.hypot(m.x - c.mx, m.y - c.my) < near) || [[741, -68], [681, -58], [686, -51]].some(q => Math.hypot(q[0] - c.mx, q[1] - c.my) < 4)) continue;      // (three walls kept free, so the twelve stay where they were)
      const nb = Math.max(1, Math.round(c.len / 3.2)), bay = c.len / nb, n = Math.min(nb, Math.max(2, Math.floor(13 / bay))), k0 = Math.floor((nb - n) / 2), s0 = k0 * bay + 0.35, s1 = (k0 + n) * bay - 0.35, w = s1 - s0;
      if (w < 5.4) continue;
      const at = t => [c.ax + c.tx * t, c.ay + c.ty * t]; let g0 = -1e9, g1 = 1e9, ok = true;
      for (let t = s0; t <= s1 + 0.01; t += (w / 8)) {
        const [x, y] = at(t), g = H(x + c.nx * 0.6, y + c.ny * 0.6); g0 = Math.max(g0, g); g1 = Math.min(g1, g);
        if (!open(x, y, c.nx, c.ny, 5.5) || stairInfo(x + c.nx * 1.5, y + c.ny * 1.5, 0.5)) ok = false;
      }
      const z0 = g0 + 0.32, z1 = Math.min(B[c.bi].zt - (hasParapet(c.bi) ? 0.1 : 0.42), g0 + 5.6), h = z1 - z0, [x, y] = at((s0 + s1) / 2);
      if (!ok || h < 2.2 || g0 - g1 > 1.6) continue;
      const [ax, ay] = at(s0), [bx, by] = at(s1);
      murals.push({ bi: c.bi, ea: [c.ax, c.ay], s0, s1, ax, ay, bx, by, tx: c.tx, ty: c.ty, nx: c.nx, ny: c.ny, x, y, w, h, z0, z1, sd: Math.hypot(c.mx - L.spawns[0].x, c.my - L.spawns[0].y) });
    }
    murals.sort((a, b) => a.sd - b.sd);                 // the plaza's walls come first (they cost the least paint)
    plan = planRamps({ cand: cand.filter(c => !reach || reach(c.mx + c.nx * 2.5, c.my + c.ny * 2.5)), H, HS, roadFar: GR.roadFar, freeAt, houseAt: buildingAt, chapel: chapelBi, murals, STAIRS, more: !location.search.includes('fewer'), stops: [[699.5, -124.2], [664, -213]], lanes: L.roads.filter(r => r.funnel).map(r => ({ pts: pairs(r.p) })),
      tiled: bi => !hasParapet(bi) && (!roofK(bi) || roofK(bi) === 'tile') && areaOf(rings[bi]) < 2500 });
    kites = [0, 3, 4, 1, 11].map(i => cables[i]); if (ctx.own) { const by = ctx.beside || (() => false), stays = o => !ctx.own.has(o.bi) && !ctx.own.has(o.bj) && !(o.pts && !o.base && o.pts.some(p => by(p[0], p[1]))) && !(o.ux !== undefined && o.ax !== undefined && by(o.ax, o.ay)) && !(o.edge && by(o.x, o.y)) && !(o.ex !== undefined && by(o.ax, o.ay)); for (const l of [cables, plan.sweeps, plan.tongues, plan.benches, plan.sides, murals]) l.splice(0, l.length, ...l.filter(stays)); kites = kites.filter(c => c && stays(c)); for (const c of cables) if (kites.length < 5 && !kites.includes(c)) kites.push(c); }
    plan.sweeps.push(...(L.sweeps || []));      // the park's real skate ramp (places.js)
    for (const o of plan.tongues) { ramps.push(o); if (!rampWalls.has(o.bi)) rampWalls.set(o.bi, []); rampWalls.get(o.bi).push(o.wall); }
    if (!location.search.includes('flat')) for (const o of roofRamps(bi => B[bi].zt + (hasParapet(bi) ? 0.9 : 0))) { plan.tongues.push(o); ramps.push(o); }      // and from one roof up to the next (skyline.js)
  }
  const chapelZ = {}, roofs = [];                // roof surfaces for the physics, by building
  if (FURN.planLines) FURN.lines = FURN.planLines([...ramps.map(o => [o.ax, o.ay, o.ex, o.ey, 2.2]), ...ramps.map(o => { const l = Math.hypot(o.bx - o.ax, o.by - o.ay) || 1; return [o.ax - (o.bx - o.ax) / l * 9, o.ay - (o.by - o.ay) / l * 9, o.ax, o.ay, 1.6]; }),
    ...plan.sweeps.map(p => [p.ax - p.ux * 5 + p.uy * p.w * 0.3, p.ay - p.uy * 5 - p.ux * p.w * 0.3, p.bx, p.by, p.w / 2 + 0.6]), ...plan.sweeps.map(p => [p.ax - p.ux * 5 - p.uy * p.w * 0.3, p.ay - p.uy * 5 + p.ux * p.w * 0.3, p.bx, p.by, p.w / 2 + 0.6]), ...plan.benches.map(o => [o.P[0][0], o.P[0][1], o.P[3][0], o.P[3][1], 1.6])]);

  const PXM = 4, SW = Math.round((DX1 - DX0) * PXM), SH = Math.round((DY1 - DY0) * PXM);
  const BRICK = { x: 690, y: -113, r: 55 }, brickNear = (x, y) => Math.hypot(x - BRICK.x, y - BRICK.y) < BRICK.r - 7;
  const spread = (g, c, px) => { let k = 0; for (const r of [0, 0.9, 1.8]) for (let a = 0; a < (r ? 8 : 1); a++) { g.globalAlpha = 1 / ++k; g.drawImage(c, Math.cos(a * Math.PI / 4 + r) * r * px, Math.sin(a * Math.PI / 4 + r) * r * px); } g.globalAlpha = 1; };      // a blur for browsers without one
  const mk = () => { const c = document.createElement('canvas'); c.width = SW; c.height = SH; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, SW, SH); return [c, g]; };
  const X = x => (x - DX0) * PXM, Y = y => (DY1 - y) * PXM;
  const pathOf = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); };
  const m1 = mark(), [cRoad, gRoad] = mk(), [cPave, gPave] = mk(), [cGrass, gGrass] = mk(), [cCurb, gCurb] = mk(), [cAO, gAO] = mk();
  for (const g of [gRoad, gPave, gCurb]) { g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.fillStyle = '#fff'; }
  gGrass.fillStyle = '#fff';
  for (const a of L.areas) {
    const g = a.c === 'green' ? gGrass : gPave;
    g.beginPath();
    for (const ring of a.r) pairs(ring).forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)));
    g.fill('evenodd');
  }
  const roads = L.roads.map(r => ({ ...r, pts: pairs(r.p) }));
  roads.forEach((r, ri) => {
    const o = FURN.lanes && FURN.lanes[ri]; if (r.c !== 'road' || !o) { const g = r.c === 'road' ? gRoad : gPave; pathOf(g, r.pts); g.lineWidth = r.w * PXM; g.stroke(); return; }
    const E = [1, -1].map((sd, q) => o.P.map(([x, y], i) => [x + o.N[i][0] * sd * o.hw[q][i], y + o.N[i][1] * sd * o.hw[q][i]]));       // the roadway between its kerbs (props.js)
    gRoad.beginPath(); [...E[0], ...E[1].reverse()].forEach(([x, y], i) => i ? gRoad.lineTo(X(x), Y(y)) : gRoad.moveTo(X(x), Y(y))); gRoad.closePath(); gRoad.fill('nonzero');
    for (const e of [0, o.P.length - 1]) { gRoad.beginPath(); gRoad.arc(X(o.P[e][0]), Y(o.P[e][1]), Math.max(0.6, Math.min(o.hw[0][e], o.hw[1][e])) * PXM, 0, 7); gRoad.fill(); }
  });
  const bandOf = (pts, w) => { pathOf(gCurb, pts); gCurb.lineWidth = w * PXM; gCurb.stroke(); };
  for (const r of roads) if (r.c !== 'road' || r.pts.some(p => !GR.inside(...p))) bandOf(r.pts, r.w + (r.c === 'road' ? 6.4 : 1.6));      // streets in the level: see below
  for (const c of L.anden || []) { const q = pairs(c.r[0]), brick = c.m === 4 || c.m === 5; for (const g of brick ? [gCurb, gPave] : [gCurb]) { pathOf(g, q); g.closePath(); g.fill(); } }      // the measured sidewalks and esplanades, as wide as they are
  for (const sw of STAIRS) bandOf(sw.pts, sw.w + 1.6);
  for (const a of L.areas) if (a.c !== 'green') for (const ring of a.r) { const q = pairs(ring); bandOf([...q, q[0]], 3); gCurb.fill(); }
  rings.forEach((r, i) => { if (inDetail(B[i].cx, B[i].cy, 40)) { bandOf([...r, r[0]], 2.2); gCurb.fill(); } });
  const soft = (c, px) => { const [o, g] = mk(); if ('filter' in g) { g.filter = `blur(${px}px)`; g.drawImage(c, 0, 0); g.filter = 'none'; } else spread(g, c, px); const d = g.getImageData(0, 0, SW, SH).data; o.width = o.height = 0; return d; };
  const near = []; rings.forEach((r, i) => { if (inDetail(B[i].cx, B[i].cy, 40)) near.push(i); });
  const [cB, gB] = mk(); gB.fillStyle = '#fff'; gB.fillRect(0, 0, SW, SH); gB.fillStyle = '#000';
  for (const i of near) { pathOf(gB, rings[i]); gB.fill(); }
  gAO.fillStyle = '#fff'; gAO.fillRect(0, 0, SW, SH); gAO.filter = `blur(${Math.round(1.4 * PXM)}px)`; gAO.drawImage(cB, 0, 0); gAO.filter = 'none'; cB.width = cB.height = 0;
  let rd = soft(cRoad, 2), pv = soft(cPave, 2), gs = soft(cGrass, 2);
  let cb = soft(cCurb, 2);
  { const ox = Math.round((GR.rect[0] - DX0) * PXM), oy = Math.round((DY1 - GR.rect[3]) * PXM), h = GR.mask.length / GR.W;      // in the level the roadway is exactly what lies between the kerbs (roads.js)
    for (let j = 0; j < h; j++) for (let i = 0; i < GR.W; i++) { const u = i + ox, v = j + oy; if (u < 0 || v < 0 || u >= SW || v >= SH) continue; const k = (v * SW + u) * 4; rd[k] = GR.mask[j * GR.W + i]; const d = GR.roadFar(GR.rect[0] + (i + 0.5) / PXM, GR.rect[3] - (j + 0.5) / PXM); if (d < 2.6) cb[k] = Math.max(cb[k], 255 * Math.min(1, (2.6 - d) / 0.6)); } }
  if (ctx.mouth) { const [x0, y0, x1, y1] = ctx.mouth.box, was = new Uint8Array(SW * SH); for (let i = 0; i < was.length; i++) was[i] = rd[i * 4];
    const i0 = Math.max(0, Math.round((x0 - 3 - DX0) * PXM)), i1 = Math.min(SW - 1, Math.round((x1 + 3 - DX0) * PXM)), j0 = Math.max(0, Math.round((DY1 - y1 - 3) * PXM)), j1 = Math.min(SH - 1, Math.round((DY1 - y0 + 3) * PXM));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (was[j * SW + i] > 225) continue; const x = DX0 + (i + 0.5) / PXM, y = DY1 - (j + 0.5) / PXM; if (!ctx.mouth(x, y)) continue; let n = 0; for (let a = 0; a < 16 && n < 2; a++) for (const r of [1.4, 2.4]) { const X = x + Math.cos(a * 0.3927) * r, Y = y + Math.sin(a * 0.3927) * r, u = Math.round((X - DX0) * PXM - 0.5), v = Math.round((DY1 - Y) * PXM - 0.5); if (u >= 0 && v >= 0 && u < SW && v < SH && was[v * SW + u] > 215 && !ctx.mouth.on(X, Y)) { n++; break; } } if (n > 1) rd[(j * SW + i) * 4] = 250; } }
  let ao = gAO.getImageData(0, 0, SW, SH).data; for (const c of [cRoad, cPave, cGrass, cCurb, cAO]) c.width = c.height = 0;
  let sp3 = new Uint8Array(SW * SH * 4);
  if (L.real) {
    const [cLaja, gLaja] = mk(), [cSlab, gSlab] = mk(), [cBr, gBr] = mk(), [cCob, gCob] = mk(), fillP = (g, r) => { pathOf(g, pairs(r)); g.closePath(); g.fill(); };
    for (const g of [gLaja, gSlab, gBr, gCob]) { g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; }
    for (const c of L.calz) { if (c.s === 12) fillP(gLaja, c.r[0]); else if (c.s === 1 || c.s === 3) fillP(gSlab, c.r[0]); else if (c.s === 4 || c.s === 5) fillP(gBr, c.r[0]); } for (const c of L.anden || []) if (c.m === 4 || c.m === 5) fillP(gBr, c.r[0]);
    for (const g of [gLaja, gSlab]) { g.lineWidth = 1.6 * PXM; for (const c of L.calz) if (c.s === 12 ? g === gLaja : (c.s === 1 || c.s === 3) && g === gSlab) { pathOf(g, pairs(c.r[0])); g.closePath(); g.stroke(); } }
    for (const r of roads) if (r.funnel) { pathOf(gLaja, r.pts); gLaja.lineWidth = 4 * PXM; gLaja.stroke(); } gLaja.fillStyle = '#000'; for (const c of L.calz) if (c.s !== 12) fillP(gLaja, c.r[0]); gLaja.fillStyle = '#fff';      // the Embudo: a flagstone channel between raised brick walks
    const [fx, fy] = L.fountain; gCob.beginPath(); gCob.arc(X(fx), Y(fy), 2.75 * PXM, 0, 7); gCob.fill();
    gCob.lineWidth = 0.42 * PXM; for (let k = 0; k < 8; k++) { const a = 0.35 + k * Math.PI / 4, L2 = [13, 9, 13, 11, 10, 14, 17, 16][k]; pathOf(gCob, [[fx + Math.cos(a) * 2.6, fy + Math.sin(a) * 2.6], [fx + Math.cos(a) * L2, fy + Math.sin(a) * L2]]); gCob.stroke(); }      // grey bands that run out from the fountain
    gCob.beginPath(); gCob.arc(X(fx), Y(fy), 8.6 * PXM, 0, 7); gCob.stroke();
    [cLaja, cSlab, cBr, cCob].forEach((c, k) => { const q = soft(c, 1); c.width = c.height = 0; for (let i = 0; i < SW * SH * 4; i += 4) sp3[i + k] = q[i]; });
  }
  let walkKind = () => 0;
  if (L.real && L.anden) {
    const [c, g] = mk(), Q = new Uint8Array(SW * SH), far = 4 * PXM * 3; let D2 = new Uint16Array(SW * SH).fill(60000); for (const want of [0, 1]) for (const a of L.anden) { const br = a.m === 4 || a.m === 5; if (br !== !!want) continue; g.fillStyle = br ? '#f00' : '#0f0'; pathOf(g, pairs(a.r[0])); g.closePath(); g.fill(); }
    const d = g.getImageData(0, 0, SW, SH).data; c.width = c.height = 0; for (let i = 0; i < Q.length; i++) { const k = d[i * 4] > 127 ? 2 : d[i * 4 + 1] > 127 ? 1 : 0; if (k) { Q[i] = k; D2[i] = 0; } }
    const step = (i, j, w) => { if (D2[j] + w < D2[i]) { D2[i] = D2[j] + w; Q[i] = Q[j]; } }; for (let j = 1; j < SH; j++) for (let i = 1; i < SW - 1; i++) { const k = j * SW + i; if (!D2[k]) continue; step(k, k - 1, 3); step(k, k - SW, 3); step(k, k - SW - 1, 4); step(k, k - SW + 1, 4); } for (let j = SH - 2; j >= 0; j--) for (let i = SW - 2; i > 0; i--) { const k = j * SW + i; if (!D2[k]) continue; step(k, k + 1, 3); step(k, k + SW, 3); step(k, k + SW + 1, 4); step(k, k + SW - 1, 4); }
    for (let i = 0; i < Q.length; i++) { const k = i * 4; if (Q[i] === 2 && D2[i] <= far && cb[k] > 120 && rd[k] < 120 && pv[k] < 128 && gs[k] < 120) { pv[k] = 255; sp3[k + 2] = 255; } }
    walkKind = (x, y) => { const i = Math.floor(Y(y)) * SW + Math.floor(X(x)); return Q[i] || 0; }; for (let i = 0; i < Q.length; i++) if (D2[i] > far) Q[i] = 0; D2 = null;
  }
  let sp1 = new Uint8Array(SW * SH * 4), sp2 = new Uint8Array(SW * SH * 4);
  for (let i = 0; i < SW * SH * 4; i += 4) {
    sp1[i] = rd[i]; sp1[i + 1] = pv[i]; sp1[i + 2] = Math.max(0, gs[i] - Math.max(0, pv[i] - 100) * 2); sp1[i + 3] = 255 - cb[i];
    sp2[i] = 127; sp2[i + 1] = ao[i]; sp2[i + 3] = 128;
    if (rd[i] && !L.real) { const q = i >> 2, x = DX0 + (q % SW + 0.5) / PXM, y = DY1 - (Math.floor(q / SW) + 0.5) / PXM; sp2[i + 2] = 255 * Math.max(0, Math.min(1, (BRICK.r - Math.hypot(x - BRICK.x, y - BRICK.y)) / 14)); }
  }
  if (L.real) { const [c, g] = mk(); g.fillStyle = '#fff'; for (const r of [...L.brickRoad, ...L.calz.filter(c => c.s === 4 || c.s === 5).map(c => c.r[0])]) { pathOf(g, pairs(r)); g.closePath(); g.fill(); } const q = soft(c, 1); for (let i = 0; i < SW * SH * 4; i += 4) sp2[i + 2] = q[i];
    const [rx0, ry0, rx1, ry1] = GR.rect, ox = Math.max(1, Math.round(X(rx0))), oy = Math.max(1, Math.round(Y(ry1))), ex = Math.min(SW - 1, Math.round(X(rx1))), ey = Math.min(SH - 1, Math.round(Y(ry0))), w = ex - ox, h = ey - oy, M = new Uint8Array(w * h).fill(9); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = DX0 + (i + ox + 0.5) / PXM, y = DY1 - (j + oy + 0.5) / PXM; if (GR.roadFar(x, y) < 1.4) M[j * w + i] = GR.paving(x, y); }
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; if (M[k] === 9) continue; let a = 0, b = 0, e = 0, n = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const m = M[k + v * w + u]; if (m === 9) continue; n++; a += m === 1 || m === 4; b += m === 2; e += m >= 3; } const p = ((j + oy) * SW + i + ox) * 4; sp3[p + 1] = 255 * a / n; sp2[p + 2] = 255 * b / n; sp3[p] = 255 * e / n; } }
  { const best = new Float32Array(SW * SH).fill(1e9), own = new Uint8Array(SW * SH), all = (FURN.lanes || []).filter(o => o && o.c === 'road');
    for (const pass of [0, 1]) for (const [oi, o] of all.entries()) { let s = 0;
      const cum = [0]; for (let i = 1; i < o.P.length; i++) cum.push(cum[i - 1] + Math.hypot(o.P[i][0] - o.P[i - 1][0], o.P[i][1] - o.P[i - 1][1]));
      const Z = []; for (let i = 0; i < o.P.length; i++) { const on = j => o.x[j] >= 1.6 && o.x[j] <= 4.6 && o.hw[0][j] + o.hw[1][j] > 4 && o.hw[0][j] + o.hw[1][j] < 9.5; if (!on(i)) continue; let j = i; while (j + 1 < o.P.length && on(j + 1)) j++;       // a crossing only where there is room for a whole one
        const c = (cum[i] + cum[j]) / 2; if (cum[j] - cum[i] >= 1.4 && c > 1.5 && c < cum[cum.length - 1] - 1.5 && !Z.some(q => Math.abs(q - c) < 6)) Z.push(c); i = j; }
      if (pass) { const ok = Z.filter(c => { const i = Math.max(0, cum.findIndex(q => q >= c)); for (let a = -3; a <= 3; a++) for (let b = -4; b <= 4; b++) { const j = Math.max(0, Math.min(o.P.length - 1, i + a)), x = o.P[j][0] + o.N[j][0] * b, y = o.P[j][1] + o.N[j][1] * b; if (!GR.inRoad(x, y)) continue; const q = Math.floor(Y(y)) * SW + Math.floor(X(x)); if (own[q] !== oi + 1) return false; } return true; }); Z.length = 0; Z.push(...ok); }      // a crossing is painted whole or not at all
      for (let i = 0; i + 1 < o.P.length; i++) {
        const mid = j => { const k = (o.hw[0][j] - o.hw[1][j]) / 2; return [o.P[j][0] + o.N[j][0] * k, o.P[j][1] + o.N[j][1] * k]; }, [ax, ay] = mid(i), [bx, by] = mid(i + 1), dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, hm = (o.hw[0][i] + o.hw[1][i]) / 2;
        const px0 = Math.max(0, Math.floor(X(Math.min(ax, bx) - 4))), px1 = Math.min(SW - 1, Math.ceil(X(Math.max(ax, bx) + 4))), py0 = Math.max(0, Math.floor(Y(Math.max(ay, by) + 4))), py1 = Math.min(SH - 1, Math.ceil(Y(Math.min(ay, by) - 4)));
        for (let py = py0; py <= py1; py++) for (let px = px0; px <= px1; px++) {
          const x = DX0 + (px + 0.5) / PXM - ax, y = DY1 - (py + 0.5) / PXM - ay, t = (x * dx + y * dy) / (l * l); if (t < -0.3 || t > 1.3) continue;
          const d = (x * dy - y * dx) / l, q = py * SW + px, sc = Math.abs(d) + (t < 0 ? -t : t > 1 ? t - 1 : 0) * l; if (sc > 4) continue; if (!pass) { if (sc < best[q]) { best[q] = sc; own[q] = oi + 1; } continue; } if (own[q] !== oi + 1 || sc > best[q] + 1e-3) continue;
          const xs = o.x[t < 0.5 ? i : i + 1], at = s + t * l, zd = Z.reduce((m, c) => Math.min(m, Math.abs(at - c)), 9), along = (at / 6 % 1 + 1) % 1, tri = 1 - Math.abs(2 * along - 1);
          sp2[q * 4] = 127.5 + d / 4 * 127.5; sp2[q * 4 + 3] = zd < 2.2 ? 128 * zd / 2.2 : xs < 6 || hm < 2.3 ? 128 : 128 + tri * 127;
        }
        s = cum[i + 1];
      } }
    for (let j = 2; j < SH - 2; j++) for (let i = 2; i < SW - 2; i++) { const q = j * SW + i, a = own[q]; if (a && ((own[q + 2] && own[q + 2] !== a) || (own[q - 2] && own[q - 2] !== a) || (own[q + 2 * SW] && own[q + 2 * SW] !== a) || (own[q - 2 * SW] && own[q - 2 * SW] !== a))) sp2[q * 4 + 3] = 128; } }      // no paint where two streets meet
  const dtex = d => { const t = new THREE.DataTexture(d, SW, SH); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  const splat = dtex(sp1), splat2 = dtex(sp2), splat3 = dtex(sp3); splat3.userData.half = splat.userData.half = splat2.userData.half = true; tidy([], m1); rd = pv = gs = cb = ao = null;
  const under = new Uint8Array(SW * SH), UNDER = ['sidewalk', 'asphalt', 'pavers', 'grass']; for (let k = 0; k < under.length; k++) { const i = k * 4; under[k] = sp1[i] > 120 ? 1 : sp1[i + 1] > 120 ? 2 : sp1[i + 2] > 120 || sp1[i + 3] > 140 ? 3 : 0; }      // what is under the wheels, one number a spot
  const surfaceAt = (x, y) => {
    const px = Math.floor(X(x)), py = Math.floor(Y(y));
    if (px < 0 || py < 0 || px >= SW || py >= SH) return 'sidewalk';
    return UNDER[under[py * SW + px]];
  };
  onProgress('Laying the streets', 0.35);
  await new Promise(r => setTimeout(r));

  const groundMat = groundMaterial(tex, splat, splat2, splat3, [DX0, DY0, DX1 - DX0, DY1 - DY0]);
  const nrm = (x, y, e = 1) => { const gx = (H(x + e, y) - H(x - e, y)) / (2 * e), gy = (H(x, y + e) - H(x, y - e)) / (2 * e), l = Math.hypot(gx, gy, 1); return [-gx / l, -gy / l, 1 / l]; };
  const inPatch = (x, y) => (D.patches || []).some(p => x >= p.x0 && x <= p.x0 + (p.nx - 1) * p.step && y >= p.y0 && y <= p.y0 + (p.ny - 1) * p.step);
  const bent = (x0, y0) => { if (!GR.inside(x0 + 4, y0 + 4)) return false; for (let j = 0; j <= 8; j++) for (let i = 0; i <= 8; i++) { const x = x0 + i, y = y0 + j, a = i % 2, b = j % 2; if (!a && !b) continue; const q = a && b ? (H(x - 1, y - 1) + H(x + 1, y + 1)) / 2 : a ? (H(x - 1, y) + H(x + 1, y)) / 2 : (H(x, y - 1) + H(x, y + 1)) / 2; if (Math.abs(H(x, y) - q) > 0.005) return true; } return false; };      // where two-metre squares would not follow the ground
  const tg = new GB(['normal']), tf = new GB(['normal']);
  const cellMesh = (gb, x0, y0, s, sub) => {
    const d = s / sub, base = [];
    for (let j = 0; j <= sub; j++) for (let i = 0; i <= sub; i++) { const x = x0 + i * d, y = y0 + j * d; base.push(gb.v(x, y, H(x, y), 0, 0, { normal: nrm(x, y, sub > 4 ? 0.7 : 1.4) })); }
    for (let j = 0; j < sub; j++) for (let i = 0; i < sub; i++) {
      const a = base[j * (sub + 1) + i], b = a + 1, c = a + sub + 2, e = a + sub + 1;
      gb.t(a, b, c); gb.t(a, c, e);
    }
  };
  for (let j = 0; j < T.ny - 1; j++) for (let i = 0; i < T.nx - 1; i++) {
    const x0 = T.x0 + i * T.step, y0 = T.y0 + j * T.step;
    if (i >= ci0 && i < ci1 && j >= cj0 && j < cj1) cellMesh(tg, x0, y0, T.step, inPatch(x0 + 4, y0 + 4) || bent(x0, y0) ? 8 : 4);
    else cellMesh(tf, x0, y0, T.step, 1);
  }
  const skirt = (gb, pts) => { for (let k = 0; k + 1 < pts.length; k++) { const [ax, ay] = pts[k], [bx, by] = pts[k + 1], za = H(ax, ay), zb = H(bx, by); const n = [0, 0, 1];
    gb.q(gb.v(ax, ay, za - 12, 0, 0, { normal: n }), gb.v(bx, by, zb - 12, 0, 0, { normal: n }), gb.v(bx, by, zb, 0, 0, { normal: n }), gb.v(ax, ay, za, 0, 0, { normal: n })); } };
  const gx1 = T.x0 + (T.nx - 1) * T.step, gy1 = T.y0 + (T.ny - 1) * T.step, edge = [];
  for (let i = 0; i < T.nx; i++) edge.push([T.x0 + i * T.step, T.y0]);
  for (let j = 1; j < T.ny; j++) edge.push([gx1, T.y0 + j * T.step]);
  for (let i = T.nx - 2; i >= 0; i--) edge.push([T.x0 + i * T.step, gy1]);
  for (let j = T.ny - 2; j >= 0; j--) edge.push([T.x0, T.y0 + j * T.step]);
  skirt(tf, edge.reverse());
  const ground = new THREE.Mesh(tg.build(), groundMat), groundFar = new THREE.Mesh(tf.build(), groundMat);
  ground.receiveShadow = groundFar.receiveShadow = true; ground.userData.lay = groundFar.userData.lay = true;
  group.add(ground, groundFar);

  const bd = L.backdrop, es = L.east, z0abs = D.z0;
  const gridAt = (g, x, y) => {
    let fx = (x - g.x0) / g.step, fy = (y - g.y0) / g.step;
    fx = Math.min(Math.max(fx, 0), g.nx - 1.000001); fy = Math.min(Math.max(fy, 0), g.ny - 1.000001);
    const i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, h = g.h, w = g.nx;
    const h00 = h[j * w + i], h10 = h[j * w + i + 1], h01 = h[(j + 1) * w + i], h11 = h[(j + 1) * w + i + 1];
    return tx >= ty ? h00 + tx * (h10 - h00) + ty * (h11 - h10) : h00 + ty * (h01 - h00) + tx * (h11 - h01);
  };
  const inCity = (x, y, pad) => x > T.x0 - pad && x < gx1 + pad && y > T.y0 - pad && y < gy1 + pad;
  const inEast = (x, y, pad) => es && x > es.x0 - pad && x < es.x0 + (es.nx - 1) * es.step + pad && y > es.y0 - pad && y < es.y0 + (es.ny - 1) * es.step + pad;
  const backH = (x, y) => (es && inEast(x, y, 0)) ? gridAt(es, x, y) : gridAt(bd, x, y);
  const hr = rng(77);
  const hillCol = (x, y, z, n) => {
    const abs = z0abs + z, steep = 1 - n[2], k = 0.85 + hr() * 0.3;
    const plain = [0.40, 0.35, 0.29], forest = [0.085, 0.17, 0.06], scrub = [0.27, 0.27, 0.11], rock = [0.36, 0.30, 0.23];
    const t = Math.min(1, Math.max(0, (abs - 2640) / 60)), hi = Math.min(1, Math.max(0, (abs - 3080) / 260)) * 0.8, cl = Math.min(1, Math.max(0, (steep - 0.24) / 0.16)) * 0.55;
    return plain.map((v, i) => (v * (1 - t) + ((forest[i] * (1 - hi) + scrub[i] * hi) * (1 - cl) + rock[i] * cl) * t) * k);
  };
  const back = new GB(['normal', 'color']);
  const addGrid = (g, sunkTest) => {
    const base = back.P.length / 3;
    for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
      const x = g.x0 + i * g.step, y = g.y0 + j * g.step; let z = g.h[j * g.nx + i];
      if (sunkTest(x, y)) z -= 8;
      const e = g.step, gx = (gridAt(g, x + e, y) - gridAt(g, x - e, y)) / (2 * e), gy = (gridAt(g, x, y + e) - gridAt(g, x, y - e)) / (2 * e), l = Math.hypot(gx, gy, 1), n = [-gx / l, -gy / l, 1 / l];
      back.v(x, y, z, 0, 0, { normal: n, color: hillCol(x, y, z, n) });
    }
    for (let j = 0; j < g.ny - 1; j++) for (let i = 0; i < g.nx - 1; i++) {
      const a = base + j * g.nx + i, b = a + 1, c = a + g.nx + 1, e = a + g.nx;
      back.t(a, b, c); back.t(a, c, e);
    }
  };
  if (es) {
    addGrid(es, (x, y) => inCity(x, y, -0.5));
    const ex1 = es.x0 + (es.nx - 1) * es.step, ey1 = es.y0 + (es.ny - 1) * es.step, n = [0, 0, 1], c = [0.1, 0.15, 0.08], line = [];
    for (let i = 0; i < es.nx; i++) line.push([es.x0 + i * es.step, ey1]);          // north, east and south edges, seen from inside
    for (let j = es.ny - 2; j >= 0; j--) line.push([ex1, es.y0 + j * es.step]);
    for (let i = es.nx - 2; i >= 0; i--) line.push([es.x0 + i * es.step, es.y0]);
    for (let k = 0; k + 1 < line.length; k++) {
      const [ax, ay] = line[k], [bx, by] = line[k + 1], za = gridAt(es, ax, ay), zb = gridAt(es, bx, by);
      back.q(back.v(ax, ay, za, 0, 0, { normal: n, color: c }), back.v(bx, by, zb, 0, 0, { normal: n, color: c }),
        back.v(bx, by, zb - 14, 0, 0, { normal: n, color: c }), back.v(ax, ay, za - 14, 0, 0, { normal: n, color: c }));
    }
  }
  if (bd) addGrid(bd, (x, y) => inCity(x, y, 30) || inEast(x, y, 30));
  const backMesh = new THREE.Mesh(back.build(), hazeFog(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), true));
  backMesh.receiveShadow = true; group.add(backMesh);
  group.add(forestHills({ rng, bd, es, backH, z0abs, inCity, builtAt: (L.eastB || []).map(e => [e.r[0], e.r[1]]), LOW: !!ctx.LOW }));
  const marks = landmarks({ backH, lin }); group.add(marks.group);
  onProgress('Raising the buildings', 0.5);
  await new Promise(r => setTimeout(r));

  const WALLS = ['#f4f1ea', '#f4f1ea', '#f4f1ea', '#f4f1ea', '#f4f1ea', '#efe9dc', '#efe9dc', '#f1e6c8', '#efe0b0', '#e9c46a', '#d9a54f', '#c45c3c', '#5f9ea0', '#8fb8d8'];
  const LIGHT = new Set(['#f4f1ea', '#efe9dc', '#f1e6c8', '#efe0b0']);
  const TRIMS = ['#2f5d3a', '#8a3a2a', '#8a3a2a', '#2f5597', '#a8442c', '#7b2323', '#6b3f22', '#2b4f7e'];      // the red and blue wall bases of the paintings; black and near black are gone (22 December)
  const SEEN = new Map();
  for (const [x, y, w, t] of [[685, -117, '#f4f1ea', '#a8442c'], [674, -110, '#ead6a0', '#6b3f22'], [690, -103.8, '#f6f3ec', null]]) {
    let bi = buildingAt(x, y);                    // the outline at the point, else the nearest one within 4 m
    for (let rr = 0.5; bi < 0 && rr <= 4; rr += 0.5) for (let a = 0; a < 16 && bi < 0; a++) bi = buildingAt(x + rr * Math.cos(a * Math.PI / 8), y + rr * Math.sin(a * Math.PI / 8));
    if (bi >= 0 && !SEEN.has(bi)) SEEN.set(bi, [w, t]);
  }
  const fac = new GB(['aWall', 'aTrim', 'aBase', 'aTop']), tiles = new GB(['color']), sheets = new GB(['color']), ridge = new GB(['color']), eaves = new GB(['color']), bayOpen = [], pipes = [], boxes = [], sills = [], caps = new GB(['color']), tcaps = new GB(['color']), soff = new GB(), farB = new GB(['color', 'aBase']);
  const balc = new GB(['color']), lanterns = [], awnings = [], glow = [];      // glow: [material, by day, by night] for anything that shines
  const farBlock = (ring, b, seed) => {                // far city: plain block with painted-on windows
    { const n = ring.length, mx = ring.reduce((a, p) => a + p[0], 0) / n, my = ring.reduce((a, p) => a + p[1], 0) / n, ss = (a, c, x) => { const t = Math.max(0, Math.min(1, (x - a) / (c - a))); return t * t * (3 - 2 * t); }, k = ss(260, 700, Math.hypot(mx - 739, my + 125)), tw = ss(12, 34, b.zt - b.avg);
      if (k > 0) { const w = 1 + k * (0.15 + 0.45 * tw), h = 1 + k * (0.30 + 0.80 * tw); ring = ring.map(([x, y]) => [mx + (x - mx) * w, my + (y - my) * w]); b = { ...b, zt: b.avg + (b.zt - b.avg) * h, far: tw > 0.4 }; } }
    const TOWERS = ['#8a5641', '#b09a80', '#8f8f8c', '#74808f', '#c2b49c', '#7c4a38'], r = rng(seed), col = lin(b.far ? TOWERS[(r() * TOWERS.length) | 0] : WALLS[(r() * WALLS.length) | 0]).map(v => v * 0.92), roofC = b.fl <= 3 ? lin('#9a4f33') : lin('#8c8a85');
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % n], at = { color: col, aBase: b.avg };
      farB.q(farB.v(ax, ay, b.zb, 0, 0, at), farB.v(bx, by, b.zb, 0, 0, at), farB.v(bx, by, b.zt, 0, 0, at), farB.v(ax, ay, b.zt, 0, 0, at));
    }
    const roofA = { color: roofC.map(v => v * (0.8 + r() * 0.35)), aBase: b.avg }; let top = ring, zr = b.zt;
    if (b.fl <= 3 && n <= 14) {                          // low houses get a pitched roof when a clean one fits
      const a = areaOf(ring), per = ring.reduce((q, p, i) => q + Math.hypot(ring[(i + 1) % n][0] - p[0], ring[(i + 1) % n][1] - p[1]), 0), sl = Math.min(2.2, 0.7 * a / per), inn = offsetRing(ring, ring.map(() => sl), sl * 3);
      if (sl > 0.5 && areaOf(inn) > 0.3 && inn.every((p, i) => { const q = inn[(i + 1) % n], u = ring[i], w = ring[(i + 1) % n]; return (q[0] - p[0]) * (w[0] - u[0]) + (q[1] - p[1]) * (w[1] - u[1]) > 0 && pip(p[0], p[1], ring); })) {
        zr = b.zt + sl * 0.5; top = inn;
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; farB.q(farB.v(...ring[i], b.zt, 0, 0, roofA), farB.v(...ring[j], b.zt, 0, 0, roofA), farB.v(...inn[j], zr, 0, 0, roofA), farB.v(...inn[i], zr, 0, 0, roofA)); }
      }
    }
    const tri = THREE.ShapeUtils.triangulateShape(top.map(p => new THREE.Vector2(p[0], p[1])), []), base = farB.P.length / 3;
    for (const [x, y] of top) farB.v(x, y, zr, 0, 0, roofA);
    for (const [p, q, s] of tri) {
      const A = top[p], Bq = top[q], C = top[s], cr = (Bq[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (Bq[1] - A[1]);
      cr >= 0 ? farB.t(base + p, base + q, base + s) : farB.t(base + p, base + s, base + q);
    }
  };
  const CU = 1 / AT, pad = 1.5 / (CELL * AT);
  const cellUV = (c, f0 = 0, f1 = 1) => { const u0 = c[0] * CU + pad, u1 = (c[0] + 1) * CU - pad, vb = 1 - (c[1] + 1) * CU + pad, vt = 1 - c[1] * CU - pad; return [u0, u1, vb + (vt - vb) * f0, vb + (vt - vb) * f1]; };
  let uA = 0, uB = 1;                                  // which part of the picture a bay shows: narrow bays show a slice, not a squeezed whole
  const wq = (ax, ay, bx, by, z0, z1, c, f0, f1, at) => {
    const [p0, p1, v0, v1] = cellUV(c, f0, f1), u0 = p0 + (p1 - p0) * uA, u1 = p0 + (p1 - p0) * uB;
    fac.q(fac.v(ax, ay, z0, u0, v0, at), fac.v(bx, by, z0, u1, v0, at), fac.v(bx, by, z1, u1, v1, at), fac.v(ax, ay, z1, u0, v1, at));
  };
  const deepBay = (px, py, qx, qy, nx, ny, z0, c, at, bars) => {
    const pt = tex.parts[c[0] + ',' + c[1]]; if (!pt) return false;
    const [U0, U1, V0, V1] = cellUV(c), cl = (v, m) => Math.max(0, Math.min(m, v)), E = 0.0012;
    const W = (f, z, d, uf = f, uz = z) => fac.v(px + (qx - px) * f + nx * d, py + (qy - py) * f + ny * d, z0 + z, U0 + (U1 - U0) * cl(uf, 1), V0 + (V1 - V0) * cl(uz / FLOOR, 1), at);
    const face = (f0, f1, a, b, d) => { if (f1 - f0 > 0.002 && b - a > 0.004) fac.q(W(f0, a, d), W(f1, a, d), W(f1, b, d), W(f0, b, d)); };
    if (pt.o) {
      const f0 = cl(pt.o[0], 1), f1 = cl(pt.o[1], 1), a = cl(pt.o[2], FLOOR), b = cl(pt.o[3], FLOOR), d = pt.o[4];
      face(-E, f0, -0.003, FLOOR + 0.003, 0); face(f1, 1 + E, -0.003, FLOOR + 0.003, 0); face(f0 - E, f1 + E, 0, a, 0); face(f0 - E, f1 + E, b, FLOOR, 0); face(f0 - E, f1 + E, a - 0.003, b + 0.003, -d);
      const l = f0 - 0.014, r_ = f1 + 0.014, zt = b + 0.04, zs = Math.max(0.01, a - 0.04);
      fac.q(W(f0, a, 0, l), W(f0, a, -d, l), W(f0, b, -d, l), W(f0, b, 0, l)); fac.q(W(f1, a, -d, r_), W(f1, a, 0, r_), W(f1, b, 0, r_), W(f1, b, -d, r_));
      fac.q(W(f0, a, 0, f0, zs), W(f1, a, 0, f1, zs), W(f1, a, -d, f1, zs), W(f0, a, -d, f0, zs)); fac.q(W(f0, b, -d, f0, zt), W(f1, b, -d, f1, zt), W(f1, b, 0, f1, zt), W(f0, b, 0, f0, zt));
    } else face(0, 1, 0, FLOOR, 0);
    for (const [g0, g1, a0, b0, d, d0] of pt.b) {
      const f0 = cl(g0, 1), f1 = cl(g1, 1), a = cl(a0, FLOOR), b = cl(b0, FLOOR), thin = f1 - f0 < 0.02 || d0 > 0; if (f1 - f0 < 0.002 || b - a < 0.004 || (thin && !bars)) continue;
      face(f0, f1, a, b, d);
      fac.q(W(f0, a, d0, f0), W(f0, a, d, f0 + 0.004), W(f0, b, d, f0 + 0.004), W(f0, b, d0, f0)); fac.q(W(f1, a, d, f1 - 0.004), W(f1, a, d0, f1), W(f1, b, d0, f1), W(f1, b, d, f1 - 0.004));
      if (thin && b - a > 0.2) continue;
      fac.q(W(f0, b, d, f0, b - 0.01), W(f1, b, d, f1, b - 0.01), W(f1, b, d0), W(f0, b, d0)); if (a > 0.02) fac.q(W(f0, a, d0), W(f1, a, d0), W(f1, a, d, f1, a + 0.01), W(f0, a, d, f0, a + 0.01));
    }
    return pt;
  };
  const band = (px, py, qx, qy, nx, ny, za, zb, d, at) => {
    const [u0, u1, v0, v1] = cellUV(CELLS.sidePlaster, 0.4, 0.45), W = (e, z, o, v) => fac.v((e ? qx : px) + nx * o, (e ? qy : py) + ny * o, z, e ? u1 : u0, v, at);
    fac.q(W(0, za, d, v0), W(1, za, d, v0), W(1, zb, d, v1), W(0, zb, d, v1)); fac.q(W(0, zb, d, v0), W(1, zb, d, v0), W(1, zb, 0, v1), W(0, zb, 0, v1)); fac.q(W(0, za, 0, v0), W(1, za, 0, v0), W(1, za, d, v1), W(0, za, d, v1));
  };
  let nDetail = 0;
  const HOUSES = !!ctx.houses, fittings = [], WIDE = { 'door-double': 1.5, 'door-single': 1.05, 'window-bars': 1.2, 'window-shutters': 1.9, balcony: 2.2, 'shop-shutter': 2.4 }, OUT = { 'window-bars': 0.27, 'window-shutters': 0.14, balcony: 0.76 };
  const pieceFor = (c, o, f, w, h) => {
    let k = null; if (CELLS.shops.includes(c)) return null; if (CELLS.graffitiGround.includes(c)) { if (h < 0.5 || w < 2.5) return null; k = 'shop-shutter'; } else if (c === CELLS.balconyDoor) k = 'balcony';
    else if (!o) return null; else if (f > 0) k = h < 0.78 ? 'window-shutters' : 'window-bars'; else k = o[2] < 0.35 ? ((o[1] - o[0]) * w > 1.25 ? 'door-double' : 'door-single') : 'window-bars';
    const s = Math.min(1, (w - 0.16) / WIDE[k]), half = WIDE[k] * s / 2 / w, m = o ? (o[0] + o[1]) / 2 : 0.5; return { k, s, half, at: Math.max(half + 0.02, Math.min(0.98 - half, m)), up: k === 'window-bars' ? (f ? 0.86 : 0.8) : k === 'window-shutters' ? 0.92 : k === 'balcony' ? -0.38 : 0 };
  };
  const rafters = [], RQ = new THREE.Quaternion(), RX = new THREE.Vector3(1, 0, 0), RD = new THREE.Vector3();
  const inPlay = (x, y) => x > L.box[0] - 15 && x < L.box[2] + 15 && y > L.box[1] - 15 && y < L.box[3] + 15;
  const ridgeRow = (A, C, col) => {
    const dx = C[0] - A[0], dy = C[1] - A[1], l = Math.hypot(dx, dy); if (l < 0.25) return;
    const L3 = Math.hypot(l, C[2] - A[2]) / 0.42, sx = -dy / l, sy = dx / l, P = [[-0.12, -0.03], [-0.075, 0.05], [0.075, 0.05], [0.12, -0.03]], at = { color: col };
    for (let q = 0; q < 3; q++) { const [o0, h0] = P[q], [o1, h1] = P[q + 1], V = (T, o, h, u, v) => ridge.v(T[0] + sx * o, T[1] + sy * o, T[2] + h, u, v, at);
      ridge.q(V(A, o1, h1, (q + 1) / 3, 0), V(C, o1, h1, (q + 1) / 3, L3), V(C, o0, h0, q / 3, L3), V(A, o0, h0, q / 3, 0)); }
  };
  rings.forEach((ring, bi) => {
    const b = B[bi]; if (ctx.own && ctx.own.has(bi)) return;
    if (!inDetail(b.cx, b.cy, 0)) { farBlock(ring, b, bi * 31 + 7); return; }
    nDetail++;
    const r = rng(bi * 7919 + 13), n = ring.length;
    const lead = (L.lead && L.lead[bi]) ?? bi, lr = lead === bi ? r : rng(lead * 7919 + 13), big = !!(L.big && L.big.has(lead));
    const modern = isModern(lead, lr), brick = modern && lr() < 0.55;
    const style = brick ? 'brick' : modern ? 'conc' : 'col';
    let wallHex = WALLS[(lr() * WALLS.length) | 0];
    let trimHex = LIGHT.has(wallHex) ? TRIMS[(lr() * TRIMS.length) | 0] : ['#f2efe8', '#7a2f26', '#6b3f22', '#2f5d3a'][(lr() * 4) | 0];
    const seen = (L.paint && (L.paint[bi] || L.paint[lead])) || SEEN.get(bi) || SEEN.get(lead); if (seen) { wallHex = seen[0]; if (seen[1]) trimHex = seen[1]; }
    const wall = lin(wallHex), trim = lin(trimHex);
    const holes = (L.holes[bi] || []).map(pairs);
    const party = [];
    const isParty = (ax, ay, bx, by) => {
      const len = Math.hypot(bx - ax, by - ay), nx = (by - ay) / len, ny = -(bx - ax) / len; let k = 0;
      for (const t of [0.2, 0.5, 0.8]) { const x = ax + (bx - ax) * t + nx * 0.7, y = ay + (by - ay) * t + ny * 0.7; if (buildingAt(x, y, bi) >= 0) k++; }
      return k >= 2;
    };
    const parapet = hasParapet(bi), zTop = parapet ? b.zt + 60 : b.zt, play = inPlay(b.cx, b.cy) || ring.some(p => inPlay(p[0], p[1]));
    const own = rng(bi * 104729 + 5), mould = style === 'conc' || (style === 'col' && own() < 0.55), mouldC = LIGHT.has(wallHex) ? trim : lin('#f2efe8');
    let run = 0;
    const walls = (rg, outerRing) => {
      for (let i = 0; i < rg.length; i++) {
        const [ax, ay] = rg[i], [bx, by] = rg[(i + 1) % rg.length], len = Math.hypot(bx - ax, by - ay);
        if (len < 0.05) continue;
        const nx = (by - ay) / len, ny = -(bx - ax) / len, pw = outerRing ? isParty(ax, ay, bx, by) : true;
        if (outerRing) party.push(pw);
        const nb = Math.max(1, Math.round(len / 3.2)), mu = outerRing && murals.find(m => m.bi === bi && Math.hypot(m.ea[0] - ax, m.ea[1] - ay) < 0.01);
        for (let k = 0; k < nb; k++) {
          const t0 = k / nb, t1 = (k + 1) / nb, ea = ax + ',' + ay, low = outerRing && plan.walls.some(w => w.bi === bi && w.ea === ea && t1 * len > w.s0 + 0.2 && t0 * len < w.s1 - 0.2), blank = bi === chapelBi || (mu && t1 * len > mu.s0 && t0 * len < mu.s1);     // these bays carry a mural: plain plaster, nothing bolted on
          const px = ax + (bx - ax) * t0, py = ay + (by - ay) * t0, qx = ax + (bx - ax) * t1, qy = ay + (by - ay) * t1;
          const mx = (px + qx) / 2 + nx * 0.5, my = (py + qy) / 2 + ny * 0.5;
          const gnd = Math.max(b.zb + 0.3, Math.min(b.zt - 1.0, (ctx.street || H)(mx, my)));
          const at = { aWall: wall, aTrim: trim, aBase: gnd, aTop: zTop };
          const short = len / nb < 1.6, fr = Math.min(1, len / nb / 3.2); if (short) { uA = Math.min((run / 3.2) % 1, 1 - fr); uB = uA + fr; } else { uA = 0; uB = 1; } run += len / nb;
          wq(px, py, qx, qy, b.zb, gnd, CELLS.plinth, 0, Math.min(1, (gnd - b.zb) / FLOOR), at);
          const nfl = Math.max(0, Math.floor((b.zt - gnd) / FLOOR + 0.12));
          for (let f = 0; f < nfl; f++) {
            const z0 = gnd + f * FLOOR, z1 = Math.min(z0 + FLOOR, b.zt);
            let c;
            if (pw || short) c = style === 'brick' ? CELLS.sideBrick : (f === 0 && !pw && r() < 0.3 && !short ? CELLS.sideGraffiti[(r() * 2) | 0] : CELLS.sidePlaster);
            else if (f === 0) {
              const q = big ? 1 : r(), quiet = L.quiet && L.quiet(mx, my);      // the backs of houses in a yard: no shops, no awnings
              if (q < 0.14 && outerRing && len / nb > 2.2 && r() < 0.65 && !blank && !low && !quiet) awnings.push({ px, py, qx, qy, nx, ny, z: gnd + 2.32, ci: (r() * 6) | 0 });   // shop awning (invented)
              c = q < 0.14 && !quiet ? CELLS.shops[(r() * 8) | 0] : q < 0.3 && !quiet ? CELLS.graffitiGround[(r() * CELLS.graffitiGround.length) | 0]
                : style === 'brick' ? CELLS.brickGround[(r() * 5) | 0] : style === 'conc' ? CELLS.concGround[(r() * 4) | 0] : CELLS.colonialGround[(r() * 11) | 0];
            } else if (style === 'col' && r() < 0.17 && len / nb > 2.2 && !blank) {
              c = CELLS.balconyDoor;
              if (!(HOUSES && play && inPlay(mx, my) && z1 - z0 > 2.6 && !(low && f === 0))) {
              const cx = (px + qx) / 2, cy = (py + qy) / 2, tx = (bx - ax) / len, ty = (by - ay) / len, w = 0.8, dd = 0.7, zf = z0;
              const C = [[cx - tx * w, cy - ty * w], [cx + tx * w, cy + ty * w], [cx + tx * w + nx * dd, cy + ty * w + ny * dd], [cx - tx * w + nx * dd, cy - ty * w + ny * dd]];
              const tc = trim.map(v => v * 0.9), wc = [0.92, 0.9, 0.86];
              balc.q(balc.v(...C[0], zf, 0, 0, { color: tc }), balc.v(...C[1], zf, 0, 0, { color: tc }), balc.v(...C[2], zf, 0, 0, { color: tc }), balc.v(...C[3], zf, 0, 0, { color: tc }));   // slab top
              balc.q(balc.v(...C[3], zf - 0.14, 0, 0, { color: tc }), balc.v(...C[2], zf - 0.14, 0, 0, { color: tc }), balc.v(...C[1], zf - 0.14, 0, 0, { color: tc }), balc.v(...C[0], zf - 0.14, 0, 0, { color: tc }));
              for (const [p, q, u] of [[C[3], C[2], 1.6], [C[0], C[3], 0.7], [C[2], C[1], 0.7]]) {
                balc.q(balc.v(...p, zf, 0, 0, { color: trim }), balc.v(...q, zf, u, 0, { color: trim }), balc.v(...q, zf + 0.95, u, 1, { color: trim }), balc.v(...p, zf + 0.95, 0, 1, { color: trim }));
                balc.q(balc.v(...p, zf - 0.14, 0, 0, { color: tc }), balc.v(...q, zf - 0.14, 0, 0, { color: tc }), balc.v(...q, zf, 0, 0, { color: tc }), balc.v(...p, zf, 0, 0, { color: tc }));
              }
              }
            } else c = style === 'brick' ? CELLS.brickUp[(r() * 5) | 0] : style === 'conc' ? CELLS.concUp[(r() * 4) | 0] : CELLS.colonialUp[(r() * 9) | 0];
            if (blank || (low && f === 0)) c = style === 'brick' ? CELLS.sideBrick : CELLS.sidePlaster;
            const open = play && !pw && !short && !blank && !(low && f === 0), bw = len / nb, had = open && HOUSES && style === 'col' && z1 - z0 > 2.6 && inPlay(mx, my) && tex.parts[c[0] + ',' + c[1]], hash = Math.abs(Math.sin(px * 12.9898 + py * 78.233 + f * 3.7) * 43758.5453) % 1, fit = had && pieceFor(c, had.o, f, bw, hash);
            let pt = null; if (fit) {
              wq(px, py, qx, qy, z0, z1, CELLS.sidePlaster, 0, (z1 - z0) / FLOOR, at); if (f === 0) band(px, py, qx, qy, nx, ny, gnd, gnd + 0.72, 0.014, { ...at, aWall: trim.map(v => v * 0.8) });
              fittings.push({ k: fit.k, x: px + (qx - px) * fit.at, y: py + (qy - py) * fit.at, z: (f === 0 && fit.up === 0 && ctx.street ? Math.max(...[-1, 0, 1].map(e => ctx.street(px + (qx - px) * (fit.at + e * fit.half) + nx * 0.25, py + (qy - py) * (fit.at + e * fit.half) + ny * 0.25)).filter(v => Math.abs(v - z0) < 0.6), z0) : z0) + fit.up, nx, ny, sx: fit.s, c: trim.map(v => Math.min(1.5, v * 1.9 + 0.045)) }); if (z1 - z0 > FLOOR - 0.01) pt = { ...had, flowers: had.flowers && fit.k !== 'door-single' && fit.k !== 'door-double' && [fit.at - fit.half, fit.at + fit.half, 0, fit.k === 'balcony' ? 0.95 : fit.up, OUT[fit.k]] };
            } else pt = open && z1 - z0 > FLOOR - 0.01 && deepBay(px, py, qx, qy, nx, ny, z0, c, at, inPlay(mx, my));
            if (!pt && fit) { /* a low storey: no flowers, nothing to keep clear of */ }
            else if (!pt) wq(px, py, qx, qy, z0, z1, c, 0, (z1 - z0) / FLOOR, at);
            else {
              if (f === 0) { let lo = 1, hi = 0; for (const q of [pt.o, ...pt.b]) if (q && q[2] < 2.3) { lo = Math.min(lo, q[0]); hi = Math.max(hi, q[1]); } if (hi > lo) bayOpen.push([px + (qx - px) * (lo + hi) / 2, py + (qy - py) * (lo + hi) / 2, (hi - lo) * len / nb / 2]); }
              if (pt.flowers) { const q = pt.flowers; for (let e = 0; e < 5; e++) { const t = q[0] + (q[1] - q[0]) * (e + 0.5) / 5; const o = q[4] || 0.13; boxes.push([px + (qx - px) * t + nx * o, py + (qy - py) * t + ny * o, z0 + q[3] - 0.02]); } const tm = (q[0] + q[1]) / 2; sills.push({ name: 'window-box', x: px + (qx - px) * tm, y: py + (qy - py) * tm, z: z0 + q[3] - 0.24, a: Math.atan2(nx, -ny), s: [Math.max(0.5, (q[1] - q[0]) * Math.hypot(qx - px, qy - py) + 0.06), 1, 1] }); }
            }
            if (mould && play && !pw && !blank && !short && f > 0 && Math.abs(H(ax + nx * 0.5, ay + ny * 0.5) - H(bx + nx * 0.5, by + ny * 0.5)) < 0.22) band(px, py, qx, qy, nx, ny, z0 - 0.07, z0 + 0.05, 0.055, { ...at, aWall: mouldC });
          }
          const zl = gnd + nfl * FLOOR;
          if (b.zt - zl > 0.02) {
            const h = b.zt - zl, c = style === 'brick' ? CELLS.sideBrick : CELLS.sidePlaster;
            wq(px, py, qx, qy, zl, b.zt, c, Math.max(0, 1 - h / FLOOR), 1, at);
          }
          if (outerRing && !pw && play && !blank && !low && k === nb - 1 && len > 5 && own() < 0.4) pipes.push([qx - (bx - ax) / len * 0.22 + nx * 0.06, qy - (by - ay) / len * 0.22 + ny * 0.06, gnd, b.zt + (parapet ? 0.05 : -0.12), wallHex, nx, ny]);
          if (parapet) wq(px, py, qx, qy, b.zt, b.zt + 0.9, style === 'brick' ? CELLS.parapetBrick : CELLS.parapetPaint, 0.7, 1, at);
          if (outerRing && !pw && !short && nfl >= 1 && style === 'col' && k % 5 === 2 && len >= 6 && !blank
              && buildingAt((px + qx) / 2 + nx * 4, (py + qy) / 2 + ny * 4) < 0) {      // wall lantern, on walls that face open space
            lanterns.push({ x: (px + qx) / 2 + nx * 0.05, y: (py + qy) / 2 + ny * 0.05, z: Math.min(gnd + 3.3, b.zt - 0.5), a: Math.atan2(ny, nx) });
          }
        }
      }
      if (parapet) {                          // the parapet has a back and a top, so it still stands there when you are up on the roof
        const inn = offsetRing(rg, rg.map(() => 0.16), 0.4), lip = offsetRing(rg, rg.map(() => -0.05), 0.12), at = { aWall: style === 'brick' ? [0.62, 0.6, 0.56] : wall.map(v => v * 0.9), aTrim: trim, aBase: b.zt - 1.2, aTop: b.zt + 60 }, cop = { ...at, aWall: [0.60, 0.58, 0.54] };
        const [u0, u1, v0, v1] = cellUV(CELLS.sidePlaster, 0.05, 0.35), zp = b.zt + 0.9;
        for (let i = 0; i < rg.length; i++) {
          const j = (i + 1) % rg.length, len = Math.hypot(rg[j][0] - rg[i][0], rg[j][1] - rg[i][1]), nb = Math.max(1, Math.round(len / 3.2)); if (len < 0.05) continue;
          const mixp = (R, t) => [R[i][0] + (R[j][0] - R[i][0]) * t, R[i][1] + (R[j][1] - R[i][1]) * t];
          for (let k = 0; k < nb; k++) {
            const a0 = mixp(inn, k / nb), a1 = mixp(inn, (k + 1) / nb), l0 = mixp(lip, k / nb), l1 = mixp(lip, (k + 1) / nb), quad = (p, q, r2, s2, A) => fac.q(fac.v(...p, u0, v0, A), fac.v(...q, u1, v0, A), fac.v(...r2, u1, v1, A), fac.v(...s2, u0, v1, A));
            quad([...a1, b.zt], [...a0, b.zt], [...a0, zp], [...a1, zp], at); quad([...l0, zp + 0.06], [...l1, zp + 0.06], [...a1, zp + 0.06], [...a0, zp + 0.06], cop); quad([...l0, zp - 0.02], [...l1, zp - 0.02], [...l1, zp + 0.06], [...l0, zp + 0.06], cop);
          }
        }
      }
    };
    walls(ring, true);
    for (const h of holes) walls(h, false);
    uA = 0; uB = 1;
    const area = areaOf(ring), per = ring.reduce((s, p, i) => s + Math.hypot(ring[(i + 1) % n][0] - p[0], ring[(i + 1) % n][1] - p[1]), 0);
    const flatCap = (zc, color, rg = ring, hs = holes, tile = false) => {
      const G = tile ? tcaps : caps, sc = tile ? 1.6 : 4;
      const tri = THREE.ShapeUtils.triangulateShape(rg.map(p => new THREE.Vector2(p[0], p[1])), hs.map(h => h.map(p => new THREE.Vector2(p[0], p[1]))));
      const all = rg.concat(...hs), base = G.P.length / 3;
      for (const [x, y] of all) G.v(x, y, zc, x / sc, y / sc, { color });
      for (const [p, q, s] of tri) {
        const A = all[p], Bq = all[q], C = all[s], cr = (Bq[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (Bq[1] - A[1]);
        cr >= 0 ? G.t(base + p, base + q, base + s) : G.t(base + p, base + s, base + q);
      }
    };
    const tc = 0.84 + 0.22 * Math.abs(Math.sin(bi * 12.9898)), age = Math.abs(Math.sin(bi * 4.13)), TC = [tc, tc * (0.94 + 0.12 * age), tc * (0.90 + 0.22 * age)];      // each roof has its own age
    if (L.real && bi === chapelBi) return;                 // plaza.js puts its own gabled roof on the chapel
    roofs[bi] = { zt: b.zt, s: 0, par: parapet, ring, holes };
    const rk = roofK(bi);
    if (rk) { const c = lin(L.roof[bi].c), lum = (c[0] + c[1] + c[2]) / 3 || 0.01;      // tiles: the photo's tone against an average tiled roof. Sheets: the measured colour, brightened to daylight
      if (rk === 'tile') { const k = Math.min(1.25, Math.max(0.62, Math.sqrt(lum / 0.055))); TC[0] = k * (0.96 + 0.1 * age); TC[1] = k * (0.94 + 0.12 * age); TC[2] = k * (0.94 + 0.16 * age); if (parapet || area > 2500) { flatCap(b.zt, TC, ring, holes, true); return; } }
      else if (rk === 'deck') { flatCap(b.zt, [1.12, 0.66, 0.48]); return; }
      else { const up = Math.min(6, 0.42 / Math.max(0.05, lum)) * (rk === 'pale' ? 1.25 : 0.75), C = c.map(v => Math.min(1.3, v * up + 0.02)); if (parapet && style !== 'col') { flatCap(b.zt, C.map(v => v * 1.5)); return; }
        const m = ring.length; let e = 0, el = 0; for (let i = 0; i < m; i++) { const q = ring[(i + 1) % m], l = Math.hypot(q[0] - ring[i][0], q[1] - ring[i][1]); if (l > el) { el = l; e = i; } } const q = ring[(e + 1) % m], ux = (q[0] - ring[e][0]) / el, uy = (q[1] - ring[e][1]) / el, base = sheets.P.length / 3;
        const tri = THREE.ShapeUtils.triangulateShape(ring.map(p => new THREE.Vector2(p[0], p[1])), holes.map(h => h.map(p => new THREE.Vector2(p[0], p[1])))), all = ring.concat(...holes); for (const [x, y] of all) sheets.v(x, y, b.zt + 0.02, (x * ux + y * uy) / 2.4, (-x * uy + y * ux) / 2.4, { color: C });
        for (const [p, q2, s2] of tri) { const A = all[p], Bq = all[q2], C2 = all[s2], cr = (Bq[0] - A[0]) * (C2[1] - A[1]) - (C2[0] - A[0]) * (Bq[1] - A[1]); cr >= 0 ? sheets.t(base + p, base + q2, base + s2) : sheets.t(base + p, base + s2, base + q2); }
        if (!parapet) roofs[bi].eave = [0.2, 0];      // how far the edge hangs over the wall and how high it is, for grinding along it
        if (!parapet) for (let i = 0; i < m; i++) { const p = ring[i], q3 = ring[(i + 1) % m], l = Math.hypot(q3[0] - p[0], q3[1] - p[1]); if (l < 0.3 || isParty(p[0], p[1], q3[0], q3[1])) continue; const nx = (q3[1] - p[1]) / l * 0.22, ny = -(q3[0] - p[0]) / l * 0.22, D2 = C.map(v => v * 0.55), at = { color: C }, ad = { color: D2 };      // the sheet runs a hand's width past the wall
          sheets.q(sheets.v(p[0], p[1], b.zt + 0.02, 0, 0, at), sheets.v(p[0] + nx, p[1] + ny, b.zt - 0.03, 0, 0.1, at), sheets.v(q3[0] + nx, q3[1] + ny, b.zt - 0.03, l / 2.4, 0.1, at), sheets.v(q3[0], q3[1], b.zt + 0.02, l / 2.4, 0, at));
          sheets.q(sheets.v(p[0] + nx, p[1] + ny, b.zt - 0.03, 0, 0, ad), sheets.v(p[0] + nx, p[1] + ny, b.zt - 0.16, 0, 0.05, ad), sheets.v(q3[0] + nx, q3[1] + ny, b.zt - 0.16, l / 2.4, 0.05, ad), sheets.v(q3[0] + nx, q3[1] + ny, b.zt - 0.03, l / 2.4, 0, ad)); }
        return; } }
    if (parapet || area > 2500) { style === 'col' && !parapet ? flatCap(b.zt, TC, ring, holes, true) : flatCap(b.zt, [[1.05, 1.02, 0.96], [0.85, 0.83, 0.79], [1.30, 1.28, 1.24], [1.12, 0.66, 0.48], [1.0, 0.96, 0.82]][(own() * 5) | 0]); return; }
    const sr = simplify(ring);
    if (sr.length < 3 || areaOf(sr) <= 0) { flatCap(b.zt, TC, ring, holes, true); return; }
    const sp = sr.map((p, i) => { const q = sr[(i + 1) % sr.length]; return isParty(p[0], p[1], q[0], q[1]); });
    const rw = rampWalls.get(bi) || [];          // no eave over a wall with a ramp against it
    const onRampWall = (p, q) => rw.some(([ax, ay, bx, by]) => segDist((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, ax, ay, bx, by) < 0.6);
    let s = Math.min(1.9, 0.42 * 2 * area / per);
    const PITCH = 0.5;
    let inner = null;
    for (let tries = 0; tries < 3 && s >= 0.5; tries++, s *= 0.6) {
      const cand = offsetRing(sr, sr.map(() => s), s * 3);
      const ok = areaOf(cand) > 0.5 && cand.every((p, i) => {
        const q = cand[(i + 1) % cand.length], a = sr[i], c = sr[(i + 1) % sr.length];
        return (q[0] - p[0]) * (c[0] - a[0]) + (q[1] - p[1]) * (c[1] - a[1]) > 0 && pip(p[0], p[1], sr);
      });
      if (ok) { inner = cand; break; }
    }
    if (!inner) { roofs[bi].zt = b.zt + 0.05; flatCap(b.zt + 0.05, TC, sr, [], true); return; }
    roofs[bi] = { zt: b.zt, s, par: false, ring: sr, holes: [], eave: [0.43, -0.16] };
    const ov = sp.map((p, i) => p || onRampWall(sr[i], sr[(i + 1) % sr.length]) ? 0 : 0.45); roofs[bi].ov = ov;
    const outer = offsetRing(sr, ov.map(o => -o), 1.2);
    const zc = b.zt + s * PITCH, m = sr.length;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, oi = Math.max(ov[(i - 1 + m) % m], ov[i]), oj = Math.max(ov[i], ov[j]);
      const zo = k => b.zt - [oi, oj][k] * PITCH;
      const elen = Math.hypot(outer[j][0] - outer[i][0], outer[j][1] - outer[i][1]), slope = (s + 0.45) * 1.12;
      const tA = { color: TC }; tiles.q(tiles.v(outer[i][0], outer[i][1], zo(0), 0, 0, tA), tiles.v(outer[j][0], outer[j][1], zo(1), elen / 1.6, 0, tA),
        tiles.v(inner[j][0], inner[j][1], zc, elen / 1.6, slope / 1.6, tA), tiles.v(inner[i][0], inner[i][1], zc, 0, slope / 1.6, tA));
      if (ov[i] > 0) soff.q(soff.v(sr[i][0], sr[i][1], b.zt + 0.02), soff.v(sr[j][0], sr[j][1], b.zt + 0.02), soff.v(outer[j][0], outer[j][1], zo(1)), soff.v(outer[i][0], outer[i][1], zo(0)));
      const rl = Math.hypot(sr[j][0] - sr[i][0], sr[j][1] - sr[i][1]);
      if (ov[i] > 0 && rl > 1 && inPlay(sr[i][0], sr[i][1])) {       // dark rafter ends under the tile eave (seen along Calle 12B)
        const tx = (sr[j][0] - sr[i][0]) / rl, ty = (sr[j][1] - sr[i][1]) / rl, nx = ty, ny = -tx, cnt = Math.floor((rl - 0.4) / 0.62);
        RD.set(nx, -PITCH, -ny).normalize(); RQ.setFromUnitVectors(RX, RD);
        for (let k = 0; k < cnt; k++) {
          const sk = 0.2 + (k + 0.5) * (rl - 0.4) / cnt, d = ov[i] * 0.5, x = sr[i][0] + tx * sk + nx * d, y = sr[i][1] + ty * sk + ny * d;
          rafters.push(new THREE.Matrix4().compose(new THREE.Vector3(x, b.zt + 0.02 - d * PITCH - 0.07, -y), RQ, new THREE.Vector3(ov[i] - 0.04, 0.1, 0.075)));
        }
      }
    }
    flatCap(zc, [tc * 0.88, tc * 0.85, tc * 0.83], inner, [], true);
    if (play) for (let i = 0; i < m; i++) {                      // a row of half-round tiles down every hip and round the top
      const j = (i + 1) % m, h = (i - 1 + m) % m, oi = Math.max(ov[h], ov[i]);
      ridgeRow([...inner[i], zc], [...inner[j], zc], TC);
      if ((sr[i][0] - sr[h][0]) * (sr[j][1] - sr[i][1]) - (sr[i][1] - sr[h][1]) * (sr[j][0] - sr[i][0]) > 0) ridgeRow([...outer[i], b.zt - oi * PITCH], [...inner[i], zc], TC);
      if (ov[i] > 0) {                                           // round tile ends along the eave
        const oj = Math.max(ov[i], ov[j]), z0 = b.zt - oi * PITCH, z1 = b.zt - oj * PITCH, len = Math.hypot(outer[j][0] - outer[i][0], outer[j][1] - outer[i][1]) || 1, ex = (outer[j][1] - outer[i][1]) / len * 0.012, ey = -(outer[j][0] - outer[i][0]) / len * 0.012, at = { color: TC };
        eaves.q(eaves.v(outer[i][0] + ex, outer[i][1] + ey, z0 - 0.075, 0, 0, at), eaves.v(outer[j][0] + ex, outer[j][1] + ey, z1 - 0.075, len / 1.6, 0, at), eaves.v(outer[j][0] + ex, outer[j][1] + ey, z1 + 0.055, len / 1.6, 1, at), eaves.v(outer[i][0] + ex, outer[i][1] + ey, z0 + 0.055, 0, 1, at));
      }
    }
  });
  (L.eastB || []).forEach((eb, k) => farBlock(pairs(eb.r), eb, 900001 + k * 31));
  if (rafters.length) {
    const cells = new Map(), bg = new THREE.BoxGeometry(1, 1, 1), bm = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.85 });
    for (const m of rafters) { const k = Math.floor(m.elements[12] / 64) + ',' + Math.floor(m.elements[14] / 64); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(m); }
    for (const l of cells.values()) { const rm = new THREE.InstancedMesh(bg, bm, l.length); l.forEach((m, i) => rm.setMatrixAt(i, m)); rm.computeBoundingSphere(); rm.castShadow = true; group.add(rm); }
  }
  let gable = null;
  if (chapelBi >= 0 && !L.real) {
    const ring = rings[chapelBi], b = B[chapelBi], P0 = [693, -108]; let best = null;
    for (let i = 0; i < ring.length; i++) {
      const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length], len = Math.hypot(bx - ax, by - ay);
      if (len < 3) continue; const d = segDist(P0[0], P0[1], ax, ay, bx, by); if (!best || d < best.d) best = { d, ax, ay, bx, by, len };
    }
    if (best) {
      const { ax, ay, len } = best, tx = (best.bx - ax) / len, ty = (best.by - ay) / len;
      const t = Math.max(1.4, Math.min(len - 1.4, (P0[0] - ax) * tx + (P0[1] - ay) * ty)), cx = ax + tx * t, cy = ay + ty * t;
      const sh = new THREE.Shape(); sh.moveTo(-1.3, 0); sh.lineTo(1.3, 0); sh.lineTo(1.3, 1.6); sh.lineTo(0.9, 1.75);
      sh.quadraticCurveTo(0.55, 2.35, 0, 2.45); sh.quadraticCurveTo(-0.55, 2.35, -0.9, 1.75); sh.lineTo(-1.3, 1.6); sh.closePath();
      for (const u of [-0.55, 0.55]) { const h = new THREE.Path(); h.moveTo(u - 0.31, 0.45); h.lineTo(u - 0.31, 1.05); h.absarc(u, 1.05, 0.31, Math.PI, 0, true); h.lineTo(u + 0.31, 0.45); h.closePath(); sh.holes.push(h); }
      const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(tx, 0, -ty), new THREE.Vector3(0, 1, 0), new THREE.Vector3(ty, 0, tx)).setPosition(cx, b.zt - 0.3, -cy);
      const wallG = new THREE.ExtrudeGeometry(sh, { depth: 0.45, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.225).applyMatrix4(M);
      const bellG = mergeGeometries([-0.55, 0.55].flatMap(u => [new THREE.CylinderGeometry(0.07, 0.19, 0.3, 10).translate(u, 0.75, 0), new THREE.SphereGeometry(0.07, 8, 6).translate(u, 0.92, 0)])).applyMatrix4(M);
      const gw = new THREE.Mesh(wallG, new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.9 }));
      const gb = new THREE.Mesh(bellG, new THREE.MeshStandardMaterial({ color: 0x5a4630, roughness: 0.45, metalness: 0.7 }));
      gw.castShadow = gw.receiveShadow = gb.castShadow = true; group.add(gw, gb);
      gable = { x: cx, y: cy, z: b.zt - 0.3 };
    }
  }
  const AWN = [['#b8322a', '#efe8da'], ['#2f6b3a', '#efe8da'], ['#2b4f8e', '#efe8da'], ['#e0a21a', '#f4eee0'], ['#c25a1c', '#2b2b2b'], ['#7a2a5a', '#efe8da']].map(p => p.map(lin));
  const awn = new GB(['color']);
  if (HOUSES) for (const a of awnings) { const w = Math.hypot(a.qx - a.px, a.qy - a.py); fittings.push({ k: 'awning', x: (a.px + a.qx) / 2, y: (a.py + a.qy) / 2, z: a.z + 0.05, nx: a.nx, ny: a.ny, sx: (w - 0.36) / 2.4, c: AWN[a.ci][0].map(v => Math.min(1, v * 1.25)) }); }
  else for (const a of awnings) {
    const len = Math.hypot(a.qx - a.px, a.qy - a.py), tx = (a.qx - a.px) / len, ty = (a.qy - a.py) / len, ins = 0.18;
    const x0 = a.px + tx * ins, y0 = a.py + ty * ins, L2 = len - 2 * ins, n = Math.max(3, Math.round(L2 / 0.34)), dd = 0.85, drop = 0.34, val = 0.2;
    const W = s => [x0 + tx * s + a.nx * 0.03, y0 + ty * s + a.ny * 0.03], F = s => [x0 + tx * s + a.nx * dd, y0 + ty * s + a.ny * dd];
    for (let k = 0; k < n; k++) {
      const s0 = k / n * L2, s1 = (k + 1) / n * L2, col = AWN[a.ci][k % 2], dark = col.map(v => v * 0.8);
      awn.q(awn.v(...W(s0), a.z, 0, 0, { color: col }), awn.v(...W(s1), a.z, 0, 0, { color: col }), awn.v(...F(s1), a.z - drop, 0, 0, { color: col }), awn.v(...F(s0), a.z - drop, 0, 0, { color: col }));
      awn.q(awn.v(...F(s0), a.z - drop, 0, 0, { color: dark }), awn.v(...F(s1), a.z - drop, 0, 0, { color: dark }), awn.v(...F(s1), a.z - drop - val, 0, 0, { color: dark }), awn.v(...F(s0), a.z - drop - val, 0, 0, { color: dark }));
    }
    for (const sx of [0, L2]) { const c = AWN[a.ci][0].map(v => v * 0.75); awn.t(awn.v(...W(sx), a.z, 0, 0, { color: c }), awn.v(...F(sx), a.z - drop, 0, 0, { color: c }), awn.v(...F(sx), a.z - drop - val, 0, 0, { color: c })); }
  }
  if (awnings.length && !HOUSES) { const am = new THREE.Mesh(awn.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })); am.castShadow = am.receiveShadow = true; group.add(am); }
  const facade = fac.chunks(facadeMaterial(tex)); facade.name = 'walls';
  const roofMat = new THREE.MeshStandardMaterial({ map: tex.roof, normalMap: tex.roofN, vertexColors: true, roughness: 0.85 });
  const tileMesh = tiles.chunks(roofMat);
  const capMesh = new THREE.Mesh(caps.build(), new THREE.MeshStandardMaterial({ map: tex.flatRoof, vertexColors: true, roughness: 0.95 }));
  const tcapMesh = new THREE.Mesh(tcaps.build(), roofMat);
  if (sheets.I.length) { const sm = new THREE.Mesh(sheets.build(), new THREE.MeshStandardMaterial({ map: tex.sheet, vertexColors: true, roughness: 0.75, side: THREE.DoubleSide })); sm.castShadow = sm.receiveShadow = true; group.add(sm); }
  const soffMesh = new THREE.Mesh(soff.build(), new THREE.MeshStandardMaterial({ color: 0x5b3a26, roughness: 0.9, side: THREE.DoubleSide }));
  const farMesh = farB.chunks(farBuildingMaterial(), 256);
  if (ridge.I.length) {
    const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 32, 0); q.addColorStop(0, '#6e3a26'); q.addColorStop(0.5, '#c87650'); q.addColorStop(1, '#6e3a26'); g.fillStyle = q; g.fillRect(0, 0, 32, 64); g.fillStyle = 'rgba(30,14,8,0.7)'; g.fillRect(0, 0, 32, 7); g.fillStyle = 'rgba(255,220,190,0.18)'; g.fillRect(0, 7, 32, 5);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    group.add(ridge.chunks(new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })));
    const e = document.createElement('canvas'); e.width = 512; e.height = 42; const h = e.getContext('2d');      // eight tile ends on 1.6 m, see-through between them
    for (let k = 0; k < 8; k++) { const x = k * 64 + 18, v = 150 + (k * 37 % 40); h.fillStyle = `rgb(${v + 40},${v * 0.62 | 0},${v * 0.42 | 0})`; h.beginPath(); h.arc(x, 24, 21, Math.PI, 0); h.lineTo(x + 21, 26); h.lineTo(x - 21, 26); h.fill(); h.fillStyle = '#24130c'; h.beginPath(); h.arc(x, 26, 13, Math.PI, 0); h.fill(); h.strokeStyle = '#8a4a30'; h.lineWidth = 8; h.beginPath(); h.arc(x + 32, 14, 17, 0.3, Math.PI - 0.3); h.stroke(); }
    const et = new THREE.CanvasTexture(e); et.colorSpace = THREE.SRGBColorSpace; et.wrapS = THREE.RepeatWrapping; et.anisotropy = 4;
    group.add(new THREE.Mesh(eaves.build(), new THREE.MeshStandardMaterial({ map: et, vertexColors: true, roughness: 0.85, alphaTest: 0.45, side: THREE.DoubleSide })));
  }
  if (HOUSES) pipes.forEach(([x, y, z0, z1, w, nx, ny], i) => { const h = z1 - z0, n = Math.max(1, Math.round(h / 3)), c = lin(w).map(v => v * (i % 3 ? 0.8 : 0.45)); for (let q = 0; q < n; q++) fittings.push({ k: 'drainpipe', x: x - nx * 0.06, y: y - ny * 0.06, z: z0 + h * q / n, nx, ny, sy: h / n / 3, c }); });
  else if (pipes.length) {                          // rain pipes down the corners of some houses (invented)
    const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 7, 1, true).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.6 }), pipes.length), M = new THREE.Matrix4(), C = new THREE.Color();
    pipes.forEach(([x, y, z0, z1, w], i) => { pm.setMatrixAt(i, M.makeScale(1, Math.max(0.5, z1 - z0), 1).setPosition(x, z0, -y)); pm.setColorAt(i, C.set(w).multiplyScalar(i % 3 ? 0.72 : 0.35)); }); pm.castShadow = pm.receiveShadow = true; group.add(pm);
  }
  for (const o of [facade, tileMesh, capMesh, tcapMesh, soffMesh, farMesh]) { o.castShadow = true; o.receiveShadow = true; group.add(o); }
  const rc = document.createElement('canvas'); rc.width = 256; rc.height = 128;
  { const g = rc.getContext('2d'); g.fillStyle = '#e9e4da'; g.fillRect(0, 0, 256, 16); g.fillRect(0, 112, 256, 16);
    for (let x = 6; x < 256; x += 22) { g.fillRect(x, 10, 9, 108); } }
  const railTex = new THREE.CanvasTexture(rc); railTex.colorSpace = THREE.SRGBColorSpace; railTex.wrapS = THREE.RepeatWrapping;
  const balMesh = new THREE.Mesh(balc.build(), new THREE.MeshStandardMaterial({ map: railTex, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 }));
  const rcA = document.createElement('canvas'); rcA.width = 256; rcA.height = 128;
  { const g = rcA.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 16); g.fillRect(0, 112, 256, 16); for (let x = 6; x < 256; x += 22) g.fillRect(x, 10, 9, 108); }
  const railAlpha = new THREE.CanvasTexture(rcA); railAlpha.wrapS = THREE.RepeatWrapping;
  balMesh.material.alphaMap = railAlpha;
  balMesh.castShadow = true; balMesh.receiveShadow = true; group.add(balMesh);
  onProgress('Building the stairs', 0.7);
  await new Promise(r => setTimeout(r));

  const frame = (sw, s) => {
    const LS = sw.LS; let i = 0;
    while (i < LS.length - 2 && LS[i + 1] < s) i++;
    const [ax, ay] = sw.pts[i], [bx, by] = sw.pts[i + 1], len = (LS[i + 1] - LS[i]) || 1, t = Math.max(0, Math.min(1, (s - LS[i]) / len));
    return [[ax + (bx - ax) * t, ay + (by - ay) * t], [(bx - ax) / len, (by - ay) / len]];
  };
  const st = new GB(['color']);
  for (const sw of STAIRS) {
    const hw = sw.w / 2, Ltot = sw.LS[sw.LS.length - 1];
    let cuts = new Set(); for (let s = sw.LS[0]; s < Ltot; s += 1) cuts.add(+s.toFixed(4)); cuts.add(+Ltot.toFixed(4));
    for (const f of sw.F) { cuts = new Set([...cuts].filter(c => !(f.a < c && c < f.b))); for (let k = 0; k <= f.n; k++) cuts.add(+(f.a + k * f.tread).toFixed(4)); }
    const cs = [...cuts].sort((a, b) => a - b);
    let prev = null;
    for (let k = 0; k + 1 < cs.length; k++) {
      const s0 = cs[k], s1 = cs[k + 1]; if (s1 - s0 < 1e-3) continue;
      const mid = (s0 + s1) / 2, fl_ = sw.F.find(f => f.a <= mid && mid <= f.b), inF = !!fl_;
      const za = inF ? stairZ(sw, mid) : stairZ(sw, s0 + 1e-4), zb = inF ? za : stairZ(sw, s1 - 1e-4);
      const [p0, t0] = frame(sw, s0), [p1, t1] = frame(sw, s1);
      const R0 = [p0[0] + t0[1] * hw, p0[1] - t0[0] * hw], L0 = [p0[0] - t0[1] * hw, p0[1] + t0[0] * hw];
      const R1 = [p1[0] + t1[1] * hw, p1[1] - t1[0] * hw], L1 = [p1[0] - t1[1] * hw, p1[1] + t1[0] * hw];
      const fl = Math.min(za, zb) - 3, side = [0.8, 0.79, 0.77], rise = [0.45, 0.43, 0.41];
      const tq = (sa, sb, z0, z1, ca, cb) => {
        const [pa, ta] = frame(sw, sa), [pb, tb] = frame(sw, sb);
        const Ra = [pa[0] + ta[1] * hw, pa[1] - ta[0] * hw], La = [pa[0] - ta[1] * hw, pa[1] + ta[0] * hw];
        const Rb = [pb[0] + tb[1] * hw, pb[1] - tb[0] * hw], Lb = [pb[0] - tb[1] * hw, pb[1] + tb[0] * hw];
        st.q(st.v(...Ra, z0, 0, sa / 1.5, { color: ca }), st.v(...Rb, z1, 0, sb / 1.5, { color: cb }), st.v(...Lb, z1, sw.w / 1.5, sb / 1.5, { color: cb }), st.v(...La, z0, sw.w / 1.5, sa / 1.5, { color: ca }));
      };
      if (!inF) for (let c = 0; c < 6; c++) {               // landings: never below the ground beside them, which is also what the wheels feel
        const at = (P0, P1, z, e) => { const x = P0[0] + (P1[0] - P0[0]) * e, y = P0[1] + (P1[1] - P0[1]) * e; return [x, y, Math.max(z, H(x, y) + 0.014)]; }, a = c / 6, b = (c + 1) / 6, V = (p, e, sv) => st.v(...p, e * sw.w / 1.5, sv / 1.5, { color: [1, 1, 1] });
        const mixP = (P, Q2, e) => [P[0] + (Q2[0] - P[0]) * e, P[1] + (Q2[1] - P[1]) * e];
        for (let d = 0; d < 4; d++) { const e0 = d / 4, e1 = (d + 1) / 4, A0 = mixP(R0, R1, e0), B0 = mixP(L0, L1, e0), A1 = mixP(R0, R1, e1), B1 = mixP(L0, L1, e1), z0 = za + (zb - za) * e0, z1 = za + (zb - za) * e1, q0 = s0 + (s1 - s0) * e0, q1 = s0 + (s1 - s0) * e1;
          st.q(V(at(A0, B0, z0, a), a, q0), V(at(A1, B1, z1, a), a, q1), V(at(A1, B1, z1, b), b, q1), V(at(A0, B0, z0, b), b, q0));
          if (c === 0 || c === 5) { const e = c ? 1 : 0, p = at(A0, B0, z0, e), q = at(A1, B1, z1, e), S2 = (o, z, sv) => st.v(o[0], o[1], z, sv / 1.5, z / 1.5, { color: side }); c ? st.q(S2(p, p[2], q0), S2(q, q[2], q1), S2(q, fl, q1), S2(p, fl, q0)) : st.q(S2(p, fl, q0), S2(q, fl, q1), S2(q, q[2], q1), S2(p, p[2], q0)); } }
      }
      else {
        const back = [0.6, 0.58, 0.55], near = [0.95, 0.93, 0.9], nose = [1.22, 1.2, 1.15], NS = Math.min(0.09, (s1 - s0) * 0.3);
        if (fl_.up) { tq(s0, s1 - NS, za, za, back, near); tq(s1 - NS, s1, za, za, nose, nose); }
        else { tq(s0, s0 + NS, za, za, nose, nose); tq(s0 + NS, s1, za, za, near, back); }
      }
      if (inF) st.q(st.v(...R0, fl, s0 / 1.5, fl / 1.5, { color: side }), st.v(...R1, fl, s1 / 1.5, fl / 1.5, { color: side }), st.v(...R1, zb, s1 / 1.5, zb / 1.5, { color: side }), st.v(...R0, za, s0 / 1.5, za / 1.5, { color: side }));
      if (inF) st.q(st.v(...L0, za, s0 / 1.5, za / 1.5, { color: side }), st.v(...L1, zb, s1 / 1.5, zb / 1.5, { color: side }), st.v(...L1, fl, s1 / 1.5, fl / 1.5, { color: side }), st.v(...L0, fl, s0 / 1.5, fl / 1.5, { color: side }));
      if (prev !== null && Math.abs(prev - za) > 2e-3) {
        const lo = Math.min(prev, za), hi = Math.max(prev, za);
        st.q(st.v(...R0, lo, 0, lo / 1.5, { color: rise }), st.v(...L0, lo, sw.w / 1.5, lo / 1.5, { color: rise }), st.v(...L0, hi, sw.w / 1.5, hi / 1.5, { color: rise }), st.v(...R0, hi, 0, hi / 1.5, { color: rise }));
      }
      prev = zb;
    }
  }
  const stairMesh = new THREE.Mesh(st.build(), new THREE.MeshStandardMaterial({ map: tex.step, normalMap: tex.stepN, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })); stairMesh.userData.steps = 0.6;
  stairMesh.castShadow = stairMesh.receiveShadow = true; group.add(stairMesh);

  const up = new THREE.Vector3(0, 1, 0), tubes = [], posts = [];
  const tube = (A, B, rad) => {
    const a = new THREE.Vector3(A[0], A[2], -A[1]), b = new THREE.Vector3(B[0], B[2], -B[1]), d = b.clone().sub(a), len = d.length();
    const g = new THREE.CylinderGeometry(rad, rad, len, 10, 1, false);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return g;
  };
  for (const rl of RAILS) {
    if (rl.kit) continue;                    // hand-built things draw themselves (kit.js)
    if (rl.kind === 0) continue;
    const top = rl.kind === 2 ? 0.035 : 0.03, rad = rl.kind === 2 ? 0.035 : 0.03;
    const A = [rl.ax, rl.ay, rl.az - top], Bp = [rl.bx, rl.by, rl.bz - top];
    tubes.push(tube(A, Bp, rad));
    const np = rl.kind === 2 ? Math.max(2, Math.floor(rl.L / 2.5) + 1) : 3;
    for (let k = 0; k < np; k++) {
      const t = k / (np - 1), x = A[0] + (Bp[0] - A[0]) * t, y = A[1] + (Bp[1] - A[1]) * t, z = A[2] + (Bp[2] - A[2]) * t;
      posts.push(tube([x, y, surf(x, y) - 0.1], [x, y, z], 0.025));
    }
  }
  for (const l of FURN.lines || []) if (l.kind === 'pipe') l.pts.forEach(([x, y], k) => {       // the pipe rails of the grind lines
    const z = H(x, y) + l.h - 0.035; if (k) { const [a, b] = l.pts[k - 1]; tubes.push(tube([a, b, H(a, b) + l.h - 0.035], [x, y, z], 0.038)); }
    if (k % 2 === 0 || k === l.pts.length - 1) posts.push(tube([x, y, H(x, y) - 0.1], [x, y, z], 0.03));
  });
  if (tubes.length) {
    const rm = new THREE.Mesh(mergeGeometries([...tubes, ...posts]), new THREE.MeshStandardMaterial({ color: 0xe2b21c, metalness: 0.35, roughness: 0.4 }));
    rm.castShadow = true; rm.receiveShadow = true; group.add(rm);
  }
  const lg = new GB(['color']);
  for (const l of LEDGES) {
    if (l.kit) continue;
    const { ax, ay, bx, by, w, za, zb } = l, ux = (bx - ax) / l.L, uy = (by - ay) / l.L, vx = -uy, vy = ux, hw = w / 2;
    const zf = Math.min(H(ax, ay), H(bx, by)) - 0.6;
    const c = [[ax - vx * hw, ay - vy * hw, za], [bx - vx * hw, by - vy * hw, zb], [bx + vx * hw, by + vy * hw, zb], [ax + vx * hw, ay + vy * hw, za]];
    const topC = [0.95, 0.93, 0.9], sideC = [0.82, 0.8, 0.77], edgeC = [1.25, 0.86, 0.14];
    lg.q(lg.v(...c[0], 0, 0, { color: topC }), lg.v(...c[1], l.L / 1.5, 0, { color: topC }), lg.v(...c[2], l.L / 1.5, w / 1.5, { color: topC }), lg.v(...c[3], 0, w / 1.5, { color: topC }));
    for (let i = 0; i < 4; i++) {
      const p = c[i], q = c[(i + 1) % 4], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      lg.q(lg.v(p[0], p[1], zf, 0, zf / 1.5, { color: sideC }), lg.v(q[0], q[1], zf, len / 1.5, zf / 1.5, { color: sideC }), lg.v(q[0], q[1], q[2] - 0.05, len / 1.5, q[2] / 1.5, { color: sideC }), lg.v(p[0], p[1], p[2] - 0.05, 0, p[2] / 1.5, { color: sideC }));
      lg.q(lg.v(p[0], p[1], p[2] - 0.05, 0, 0, { color: edgeC }), lg.v(q[0], q[1], q[2] - 0.05, 0.1, 0, { color: edgeC }), lg.v(q[0], q[1], q[2], 0.1, 0.05, { color: edgeC }), lg.v(p[0], p[1], p[2], 0, 0.05, { color: edgeC }));
    }
  }
  const wg = new GB(['color']), stand = [], places = [];
  for (const l of FURN.lines || []) if (l.kind === 'wall') {      // the low walls: pale concrete with a painted yellow lip, like every edge you can grind
    const hw = l.w / 2, P = l.pts, m = P.length, N = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(m - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / d, -(b[0] - a[0]) / d]; });
    const topC = [1.0, 0.98, 0.94], sideC = [0.86, 0.84, 0.8], lip = [1.25, 0.86, 0.14], at = (i, s, z, u, v, color) => wg.v(P[i][0] + N[i][0] * hw * s, P[i][1] + N[i][1] * hw * s, z, u, v, { color }); let s0 = 0;
    for (let i = 0; i + 1 < m; i++) { const [a, b] = [P[i], P[i + 1]], L1 = Math.hypot(b[0] - a[0], b[1] - a[1]), za = H(...a), zb = H(...b), n = Math.max(1, Math.round(L1)); for (let q = 0; q < n; q++) { const t = (q + 0.5) / n; places.push({ name: 'wall-mid', x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: za + (zb - za) * t - 0.05, a: Math.atan2(b[1] - a[1], b[0] - a[0]), k: (zb - za) / L1, s: [L1 / n * 1.012, 1, 1.12] }); } }
    for (let i = 0; i + 1 < m; i++) {
      const j = i + 1, za = H(...P[i]) + l.h, zb = H(...P[j]) + l.h, s1 = s0 + Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]), u0 = s0 / 1.5, u1 = s1 / 1.5;
      wg.q(at(i, 1, za, u0, 0, topC), at(j, 1, zb, u1, 0, topC), at(j, -1, zb, u1, 0.28, topC), at(i, -1, za, u0, 0.28, topC));
      for (const s of [1, -1]) {                            // each side faces outwards
        const face = (z0, z1, v0, v1, C) => { const a = [i, za, u0], b = [j, zb, u1], [p, q] = s > 0 ? [a, b] : [b, a]; wg.q(at(p[0], s, p[1] - z0, p[2], v0, C), at(q[0], s, q[1] - z0, q[2], v0, C), at(q[0], s, q[1] - z1, q[2], v1, C), at(p[0], s, p[1] - z1, p[2], v1, C)); };
        face(0.9, 0.07, 0, 0.55, sideC); face(0.07, 0, 0, 0.05, lip);
      }
      s0 = s1;
    }
    for (const i of [0, m - 1]) { const z = H(...P[i]) + l.h, f = i ? 1 : -1; for (const [z0, z1, C] of [[z - 0.9, z - 0.07, sideC], [z - 0.07, z, lip]]) wg.q(at(i, f, z0, 0, 0, C), at(i, -f, z0, 0.28, 0, C), at(i, -f, z1, 0.28, 0.6, C), at(i, f, z1, 0, 0.6, C)); }
  }
  const ledgeMesh = new THREE.Mesh(lg.build(), new THREE.MeshStandardMaterial({ map: tex.stone, normalMap: tex.stoneN, vertexColors: true, roughness: 0.75 }));
  ledgeMesh.castShadow = ledgeMesh.receiveShadow = true; group.add(ledgeMesh);
  if (wg.I.length) { const o = new THREE.Mesh(wg.build(), ledgeMesh.material); o.castShadow = o.receiveShadow = true; group.add(o); stand.push(o); }

  const swT = new GB(['color']), swC = new GB(['color']), swB = new GB(['color']);
  FURN.sidewalks.forEach((run, k) => {
    const rows = walkRows(run, k, GR.road), kinds = run.e.map((_, i) => { const a = rows[1][i], b = rows[rows.length - 1][i]; return walkKind((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }), brickAt = i => { let q = 0, n = 0; for (let u = Math.max(0, i - 5); u <= Math.min(kinds.length - 1, i + 5); u++) { if (!kinds[u]) continue; n++; q += kinds[u] === 2; } return n > 0 && q * 2 > n; }, m = run.e.length, E = rows[0], I = rows[1], O = rows[rows.length - 1], base = p => GR.road(p[0], p[1]) - 0.06;
    const FACE = [[0.86, 0.85, 0.81], [1.05, 0.74, 0.14]], CTOP = [[1.12, 1.10, 1.05], [1.22, 0.86, 0.17]], top = [1, 1, 1], wallC = [0.86, 0.85, 0.83];
    let s = 0;
    for (let i = 0; i + 1 < m; i++) {
      const s1 = s + Math.hypot(E[i + 1][0] - E[i][0], E[i + 1][1] - E[i][1]), yk = run.y && run.y[i] && run.y[i + 1] ? 1 : 0, face = FACE[yk], ctop = CTOP[yk];      // kerbs are painted yellow near a crossing
      swC.q(swC.v(E[i][0], E[i][1], base(E[i]), s / 1.5, 0, { color: face }), swC.v(E[i + 1][0], E[i + 1][1], base(E[i + 1]), s1 / 1.5, 0, { color: face }), swC.v(...E[i + 1], s1 / 1.5, 0.13, { color: face }), swC.v(...E[i], s / 1.5, 0.13, { color: face }));
      swC.q(swC.v(...E[i], s / 1.5, 0.13, { color: ctop }), swC.v(...E[i + 1], s1 / 1.5, 0.13, { color: ctop }), swC.v(...I[i + 1], s1 / 1.5, 0.24, { color: ctop }), swC.v(...I[i], s / 1.5, 0.24, { color: ctop }));
      const TG = (L.onWalk ? brickAt(i) || I[i][1] > -82 && I[i][1] < 14 && I[i][0] > 697 && I[i][0] < 726 : brickNear((E[i][0] + E[i + 1][0]) / 2, (E[i][1] + E[i + 1][1]) / 2)) ? swB : swT, US = TG === swB ? 3.2 : 2.56;   // brick by the plaza
      for (let r = 1; r + 1 < rows.length; r++) { const A = rows[r], C = rows[r + 1], c = r + 2 === rows.length && run.wall[i] ? wallC : top, v = (p, q) => TG.v(...p, p[0] / US, p[1] / US, { color: q }); TG.q(v(A[i], top), v(A[i + 1], top), v(C[i + 1], c), v(C[i], c)); }
      s = s1;
    }
    for (let i = 0; i + 1 < m; i++) if (!run.wall[i] || !run.wall[i + 1]) swC.q(swC.v(O[i][0], O[i][1], base(O[i]), i / 1.5, 0, { color: wallC }), swC.v(O[i + 1][0], O[i + 1][1], base(O[i + 1]), (i + 1) / 1.5, 0, { color: wallC }), swC.v(...O[i + 1], (i + 1) / 1.5, 0.13, { color: wallC }), swC.v(...O[i], i / 1.5, 0.13, { color: wallC }));          // the back edge shows where no house stands on it
    const face = FACE[0]; for (const i of [0, m - 1]) for (let r = 0; r + 1 < rows.length; r++) { const a = rows[r][i], b = rows[r + 1][i], u = r * 0.6; swC.q(swC.v(a[0], a[1], base(a), u, 0, { color: face }), swC.v(b[0], b[1], base(b), u + 0.6, 0, { color: face }), swC.v(...b, u + 0.6, 0.13, { color: face }), swC.v(...a, u, 0.13, { color: face })); }
  });
  if (FURN.sidewalks.length) {
    const t = new THREE.Mesh(swT.build(), new THREE.MeshStandardMaterial({ map: tex.sidewalk, normalMap: tex.sidewalkN, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
    const c = new THREE.Mesh(swC.build(), new THREE.MeshStandardMaterial({ map: tex.step, normalMap: tex.stepN, vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }));
    t.receiveShadow = c.receiveShadow = c.castShadow = true; t.userData.lay = c.userData.lay = true; group.add(t, c);
    if (swB.I.length) { const tb = new THREE.Mesh(swB.build(), new THREE.MeshStandardMaterial({ map: tex.bricks, normalMap: tex.bricksN, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })); tb.receiveShadow = true; tb.userData.lay = true; group.add(tb); }
  }
  const fb = new GB(['color']);
  const obox = (cx, cy, ux, uy, hl, hw, zBot, zA, zB, col, side) => {     // box along (ux, uy), top sloping from zA to zB
    const vx = -uy, vy = ux, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + ux * hl * a + vx * hw * b, cy + uy * hl * a + vy * hw * b, a < 0 ? zA : zB]);
    fb.q(...P.map(p => fb.v(p[0], p[1], p[2], 0, 0, { color: col })));
    for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4]; fb.q(fb.v(p[0], p[1], zBot, 0, 0, { color: side }), fb.v(q[0], q[1], zBot, 0, 0, { color: side }), fb.v(q[0], q[1], q[2], 0, 0, { color: side }), fb.v(p[0], p[1], p[2], 0, 0, { color: side })); }
  };
  const fbr = rng(777);
  for (const b of FURN.benches) {
    const hl = b.L / 2, zA = H(b.x - b.ux * hl, b.y - b.uy * hl), zB = H(b.x + b.ux * hl, b.y + b.uy * hl), zc = (zA + zB) / 2, vx = -b.uy, vy = b.ux; places.push({ name: 'bench', x: b.x, y: b.y, z: zc, a: Math.atan2(b.uy, b.ux), k: (zB - zA) / b.L });
    const wood = [[0.45, 0.27, 0.14], [0.36, 0.24, 0.15], [0.52, 0.36, 0.2]][(fbr() * 3) | 0], conc = [0.72, 0.71, 0.68];
    for (const a of [-0.62, 0.62]) obox(b.x + b.ux * a, b.y + b.uy * a, b.ux, b.uy, 0.12, b.W * 0.42, zc - 0.1, zc + 0.395 + (zB - zA) * a / b.L, zc + 0.395 + (zB - zA) * a / b.L, conc, conc.map(v => v * 0.85));
    for (let p = 0; p < 3; p++) {
      const off = (p - 1) * (b.W / 3);
      obox(b.x + vx * off, b.y + vy * off, b.ux, b.uy, hl, b.W / 6 - 0.012, Math.min(zA, zB) + 0.39, zA + 0.45, zB + 0.45, wood, wood.map(v => v * 0.75));
    }
  }
  if (FURN.benches.length) { const bm = new THREE.Mesh(fb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })); bm.castShadow = bm.receiveShadow = true; group.add(bm); stand.push(bm); }
  if (FURN.bollards.length) {
    const bodyG = new THREE.CylinderGeometry(0.1, 0.12, 0.85, 12).translate(0, 0.42, 0), capG = new THREE.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.85, 0);
    const bb = new THREE.InstancedMesh(mergeGeometries([bodyG, capG]), new THREE.MeshStandardMaterial({ color: 0x1f1d1b, roughness: 0.55, metalness: 0.4 }), FURN.bollards.length);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();
    FURN.bollards.forEach((o, i) => { M.compose(P.set(o.x, H(o.x, o.y) - 0.05, -o.y), Q, S1); bb.setMatrixAt(i, M); places.push({ name: 'bollard', x: o.x, y: o.y, z: H(o.x, o.y) - 0.03, a: i * 1.7 }); });
    bb.castShadow = bb.receiveShadow = true; group.add(bb); stand.push(bb);
  }
  if ((FURN.lamps || []).length) {
    const lg = []; lg.heads = [];
    for (const o of FURN.lamps) {
      let best = null;                       // arms along the nearest street
      for (const r of roads) for (let k = 0; k + 1 < r.pts.length; k++) { const [ax, ay] = r.pts[k], [bx, by] = r.pts[k + 1], d = segDist(o.x, o.y, ax, ay, bx, by); if (!best || d < best.d) best = { d, a: Math.atan2(by - ay, bx - ax) }; }
      const a = best ? best.a : 0, z0 = H(o.x, o.y) - 0.1, ux = Math.cos(a), uy = Math.sin(a); places.push({ name: 'street-lamp', x: o.x, y: o.y, z: z0 + 0.05, a });
      lg.push(new THREE.CylinderGeometry(0.07, 0.11, 6.6, 10).translate(o.x, z0 + 3.3, -o.y));
      lg.push(new THREE.CylinderGeometry(0.16, 0.18, 0.5, 10).translate(o.x, z0 + 0.25, -o.y));       // base
      for (const sgn of [-1, 1]) {
        const ex = o.x + ux * sgn * 1.05, ey = o.y + uy * sgn * 1.05;
        const arm = new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6); arm.rotateZ(Math.PI / 2); arm.rotateY(a);
        lg.push(arm.translate(o.x + ux * sgn * 0.55, z0 + 6.35, -(o.y + uy * sgn * 0.55)));
        lg.push(new THREE.CylinderGeometry(0.09, 0.2, 0.32, 8).translate(ex, z0 + 6.2, -ey));         // lamp head
        lg.heads.push(new THREE.CylinderGeometry(0.17, 0.14, 0.06, 8).translate(ex, z0 + 6.02, -ey));
      }
    }
    const hg = lg.heads; const hm = new THREE.Mesh(mergeGeometries(hg), new THREE.MeshStandardMaterial({ color: 0xfff2d8, emissive: 0xffc98a, emissiveIntensity: 0.1 })); group.add(hm); glow.push([hm.material, 0.1, 4]);
    const lm = new THREE.Mesh(mergeGeometries(lg), new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: 0.5, metalness: 0.6 }));
    lm.castShadow = true; group.add(lm); stand.push(lm);
  }
  const rampMats = { paving: new THREE.MeshStandardMaterial({ map: tex.sidewalk, normalMap: tex.sidewalkN, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }), stone: new THREE.MeshStandardMaterial({ map: tex.stone, normalMap: tex.stoneN, vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), tile: roofMat };
  const rampLook = { own: drawRamps(plan, { H, mats: rampMats }), under: drawRamps(plan, { H, mats: rampMats, only: 'under' }), by: null, now: null }; rampLook.under.visible = false; group.add(rampLook.own, rampLook.under);
  if (cables.length) {
    const tubes = [], posts = [];
    for (const c of cables) {
      const curve = new THREE.CatmullRomCurve3(c.pts.map(([x, y, z]) => new THREE.Vector3(x, z, -y)));
      tubes.push(new THREE.TubeGeometry(curve, 24, 0.024, 5, false));
      [c.pts[0], c.pts[c.pts.length - 1]].forEach(([x, y, z], k) => {
        const base = c.base[k] - 0.1, h = z + 0.06 - base;
        posts.push(new THREE.CylinderGeometry(0.035, 0.045, h, 6).translate(x, base + h / 2, -y));
        posts.push(new THREE.BoxGeometry(0.16, 0.05, 0.05).translate(x, z + 0.02, -y));
      });
    }
    const cm = new THREE.Mesh(mergeGeometries(tubes), new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.5, metalness: 0.3 }));
    const pm = new THREE.Mesh(mergeGeometries(posts), new THREE.MeshStandardMaterial({ color: 0x3a3a3c, roughness: 0.6, metalness: 0.5 }));
    cm.castShadow = pm.castShadow = true; group.add(cm, pm);
  }
  onProgress('Planting trees and stringing cables', 0.82);
  await new Promise(r => setTimeout(r));

  const treeR = rng(4242), trees = [], green = { places: [], stand: [] };
  const nearSkate = (x, y) => stairInfo(x, y, 2.5) || (FURN.lines || []).some(l => l.pts.some(p => Math.hypot(p[0] - x, p[1] - y) < 2.6)) || RAILS.some(rl => segDist(x, y, rl.ax, rl.ay, rl.bx, rl.by) < 2.5);
  const nearRoad = (x, y) => roads.some(r => { for (let k = 0; k + 1 < r.pts.length; k++) if (segDist(x, y, ...r.pts[k], ...r.pts[k + 1]) < r.w / 2 + 1.2) return true; return false; });
  if (L.trees) for (const [x, y, rad, h] of L.trees) { if (!inDetail(x, y, -2) || buildingAt(x, y) >= 0 || stairInfo(x, y, 0.8) || nearRoad(x, y)) continue; trees.push({ x, y, z: H(x, y), s: Math.max(0.45, Math.min(1.9, (rad / 3.2 + h / 8) / 2)) }); }      // where the trees really are
  else for (const a of L.areas) {
    if (a.c !== 'green') continue;
    const outer = pairs(a.r[0]), hs = a.r.slice(1).map(pairs);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of outer) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const tries = Math.min(400, Math.abs(areaOf(outer)) / 20);
    for (let k = 0; k < tries; k++) {
      const x = x0 + treeR() * (x1 - x0), y = y0 + treeR() * (y1 - y0);
      if (!inDetail(x, y, -2) || !pip(x, y, outer) || hs.some(h => pip(x, y, h))) continue;
      if (trees.some(t => Math.hypot(t.x - x, t.y - y) < 6.5) || buildingAt(x, y) >= 0 || nearSkate(x, y) || nearRoad(x, y)) continue;
      trees.push({ x, y, z: H(x, y), s: 0.8 + treeR() * 0.6 });
    }
  }
  if (!L.trees) for (let k = trees.length - 1; k >= 0; k--) if (L.spawns.some(o => Math.hypot(o.x - trees[k].x, o.y - trees[k].y) < 8)) trees.splice(k, 1);      // room for the camera where a run starts
  if (trees.length) {
    for (const t of trees) { const q = 0.35; colliders.push([t.x - q, t.y - q, t.x + q, t.y - q, t.x + q, t.y + q, t.x - q, t.y + q]); }
    const mine = plantTrees(trees, rng); group.add(mine); green.stand.push(mine); trees.forEach((t, i) => { const s = t.s * (1 + 0.12 * Math.sin(i * 5.1)); green.places.push({ name: TREES[i % 3], x: t.x, y: t.y, z: t.z - 0.05, a: i * 2.4, s: [s, s, s * (1 + 0.08 * Math.sin(i * 3.3))] }); });
  }
  {
    const tr = rng(6161), tufts = [], [tx0, ty0, tx1, ty1] = L.box, want = ctx.LOW ? 1800 : 5200;
    for (let k = 0; k < want * 14 && tufts.length < want; k++) {
      const x = tx0 - 10 + tr() * (tx1 - tx0 + 20), y = ty0 - 10 + tr() * (ty1 - ty0 + 20), i = (Math.floor(Y(y)) * SW + Math.floor(X(x))) * 4;
      if (!(sp1[i + 2] > 170 || sp1[i + 3] > 175) || sp1[i] > 40 || sp1[i + 1] > 90 || buildingAt(x, y) >= 0 || stairInfo(x, y, 0.6) || (L.bare && L.bare(x, y))) continue;
      tufts.push([x, y, H(x, y), 0.6 + tr() * 0.9, tr()]);
    }
    { const mine = plantTufts(tufts, rng); group.add(mine); green.stand.push(mine); for (const [x, y, z, s, p] of tufts) green.places.push({ name: 'grass-tuft', x, y, z: z - 0.03, a: p * 40, s: [s * 1.15, s * 1.15, s] }); }
    if (boxes.length) { const mine = plantFlowers(boxes, rng); group.add(mine); green.stand.push(mine); green.places.push(...sills); }
  }
  {
    const named = []; for (const r of roads) if (r.c === 'road' && r.n && !named.some(o => o.n === r.n)) { let best = null; for (let k = 0; k + 1 < r.pts.length; k++) { const [ax, ay] = r.pts[k], [bx, by] = r.pts[k + 1], len = Math.hypot(bx - ax, by - ay); for (let q = 1; q < len; q += 1.5) { const x = ax + (bx - ax) * q / len, y = ay + (by - ay) * q / len, d = Math.abs(Math.hypot(x - 682, y + 112) - 15); if (!best || d < best.d) best = { d, x, y, ux: (bx - ax) / len, uy: (by - ay) / len }; } } if (best && best.d < 14) named.push({ n: r.n, w: r.w, ...best }); }
    const decal = (mat, x, y, ux, uy, l, w) => { const g = new GB(['normal']), n = 8; for (let i = 0; i <= n; i++) for (const b of [-1, 1]) { const a = (i / n - 0.5) * l, X0 = x + ux * a - uy * b * w / 2, Y0 = y + uy * a + ux * b * w / 2; g.v(X0, Y0, H(X0, Y0) + 0.02, i / n, (b + 1) / 2, { normal: nrm(X0, Y0) }); } for (let i = 0; i < n; i++) g.q(i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1); const o = new THREE.Mesh(g.build(), mat); o.receiveShadow = true; o.name = 'decal'; o.userData.at = [x, y, ux, uy]; group.add(o); };
    const dm = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); }, wr = rng(88);
    const worn = (g, W, h, k) => { g.globalCompositeOperation = 'destination-out'; for (let q = 0; q < k; q++) { g.fillStyle = `rgba(0,0,0,${0.2 + wr() * 0.6})`; g.fillRect(wr() * W, wr() * h, 1 + wr() * 9, 1 + wr() * 4); } };
    for (const o of named.slice(0, 3)) { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'); g.font = '800 84px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#eeeae0'; g.fillText(o.n.toUpperCase(), 256, 52, 490); worn(g, 512, 96, 900); decal(dm(c), o.x, o.y, o.ux, o.uy, 4.4, 0.82); }
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#2b2a28'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.fillStyle = '#3f7a4c'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill(); g.strokeStyle = 'rgba(16,40,22,0.7)'; g.lineWidth = 4; for (let k = 14; k < 128; k += 14) { g.beginPath(); g.moveTo(k, 14); g.lineTo(k, 114); g.stroke(); } g.beginPath(); g.arc(64, 64, 46, 0, 7); g.stroke(); worn(g, 128, 128, 260);
    const cm = dm(c); for (const o of named.slice(0, 3)) decal(cm, o.x + o.ux * 7 - o.uy * 0.8, o.y + o.uy * 7 + o.ux * 0.8, o.ux, o.uy, 0.72, 0.72);
  }

  if (HOUSES) for (const l of lanterns) { const nx = Math.cos(l.a), ny = Math.sin(l.a); fittings.push({ k: 'wall-lantern', x: l.x - nx * 0.05, y: l.y - ny * 0.05, z: l.z - 0.3, nx, ny }); }
  else if (lanterns.length) {
    const body = mergeGeometries([new THREE.BoxGeometry(0.34, 0.04, 0.04).translate(0.17, 0.28, 0), new THREE.BoxGeometry(0.2, 0.06, 0.2).translate(0.34, 0.2, 0),
      new THREE.ConeGeometry(0.17, 0.14, 4).rotateY(Math.PI / 4).translate(0.34, 0.3, 0), new THREE.BoxGeometry(0.12, 0.04, 0.12).translate(0.34, -0.12, 0)]);
    const glassG = new THREE.BoxGeometry(0.16, 0.3, 0.16).translate(0.34, 0.03, 0);
    const lb = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ color: 0x1d1d1d, roughness: 0.6, metalness: 0.4 }), lanterns.length);
    const lgm = new THREE.InstancedMesh(glassG, new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xffb050, emissiveIntensity: 0.9, roughness: 0.3 }), lanterns.length);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();
    lanterns.forEach((l, i) => { M.compose(P.set(l.x, l.z, -l.y), Q.setFromAxisAngle(up, l.a), S); lb.setMatrixAt(i, M); lgm.setMatrixAt(i, M); });
    lb.castShadow = true; group.add(lb, lgm); glow.push([lgm.material, 0.9, 3.4]);
  }

  const cab = [], cr = rng(99), anchors = [];
  const [bx0, by0, bx1, by1] = L.box;
  for (const r of roads) {
    if (r.c !== 'road' && r.c !== 'ped') continue;
    let acc = cr() * 20;
    for (let k = 0; k + 1 < r.pts.length; k++) {
      const [ax, ay] = r.pts[k], [bx, by] = r.pts[k + 1], len = Math.hypot(bx - ax, by - ay); if (len < 0.1) continue;
      const tx = (bx - ax) / len, ty = (by - ay) / len, nx = -ty, ny = tx;
      for (let s = acc; s < len; s += 18 + cr() * 14) {
        const cx = ax + tx * s, cy = ay + ty * s; acc = 0;
        if (cx < bx0 - 30 || cx > bx1 + 30 || cy < by0 - 30 || cy > by1 + 30) continue;
        const side = sgn => {
          for (let d = r.w / 2; d < r.w / 2 + 9; d += 0.4) {
            const x = cx + nx * sgn * d, y = cy + ny * sgn * d, bi = buildingAt(x, y);
            if (bi >= 0) { const z = Math.min(H(x, y) + 6.3 + cr() * 1.2, B[bi].zt - 0.4); return z > H(x, y) + 4.8 ? [x - nx * sgn * 0.15, y - ny * sgn * 0.15, z] : null; }
          }
          return null;
        };
        const A = side(1), Bq = side(-1);
        if (A && Bq) {
          const n = 1 + ((cr() * 3) | 0);
          for (let c = 0; c < n; c++) {
            const dz = -c * 0.25, sag = 0.35 + 0.03 * Math.hypot(A[0] - Bq[0], A[1] - Bq[1]) + c * 0.1;
            let px = A[0], py = A[1], pz = A[2] + dz;
            for (let q = 1; q <= 10; q++) {
              const t = q / 10, x = A[0] + (Bq[0] - A[0]) * t, y = A[1] + (Bq[1] - A[1]) * t, z = A[2] + dz + (Bq[2] - A[2]) * t - sag * 4 * t * (1 - t);
              cab.push(px, pz, -py, x, z, -y); px = x; py = y; pz = z;
            }
          }
          anchors.push(A, Bq);
        }
      }
    }
  }
  if (cab.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(cab, 3));
    group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x161616 })));
  }

  glow.push(...marks.glow);
  const lights = [], WARM = [1, 0.62, 0.28];
  for (const l of lanterns) lights.push({ x: l.x + Math.cos(l.a) * 0.7, y: l.y + Math.sin(l.a) * 0.7, z: l.z, r: 9, k: 0.62, c: WARM });
  if (L.real) { chapelZ.zt = B[chapelBi].zt; }
  for (const o of FURN.lamps || []) lights.push({ x: o.x, y: o.y, z: H(o.x, o.y) + 6, r: 16, k: 0.95, c: [1, 0.78, 0.5] });
  if (!L.real) {
    const P0 = L.spawns[0], ends = [], str = [], bulbs = [], line = [];
    rings.forEach((ring, bi) => { const b = B[bi]; if (bi === chapelBi || Math.hypot(b.cx - P0.x, b.cy - P0.y) > 60) return; for (let i = 0; i < ring.length; i++) { const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length], len = Math.hypot(bx - ax, by - ay), nx = (by - ay) / len, ny = -(bx - ax) / len; if (len < 3) continue; for (let s = 1.5; s < len; s += 5) { const x = ax + (bx - ax) * s / len + nx * 0.1, y = ay + (by - ay) * s / len + ny * 0.1; if (Math.hypot(x - P0.x, y - P0.y) < 34 && buildingAt(x + nx, y + ny) < 0) ends.push([x, y, Math.min(b.zt - 0.25, H(x + nx, y + ny) + 5.6), nx, ny]); } } });
    const pairsOf = []; for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) { const a = ends[i], b = ends[j], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < 11 || d > 30 || a[2] - H(a[0], a[1]) < 3.1 || b[2] - H(b[0], b[1]) < 3.1) continue; const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d; if (ux * a[3] + uy * a[4] < 0.35 || -(ux * b[3] + uy * b[4]) < 0.35) continue; let ok = true; for (let s = 0.8; s < d - 0.8 && ok; s += 0.8) if (buildingAt(a[0] + ux * s, a[1] + uy * s) >= 0) ok = false; if (ok) pairsOf.push([Math.hypot((a[0] + b[0]) / 2 - P0.x, (a[1] + b[1]) / 2 - P0.y) - d * 0.35, a, b, d]); }
    pairsOf.sort((p, q) => p[0] - q[0]); for (const p of pairsOf) { if (str.length >= 8) break; if (str.every(q => Math.hypot(q[1][0] - p[1][0], q[1][1] - p[1][1]) > 4 && Math.hypot(q[2][0] - p[2][0], q[2][1] - p[2][1]) > 4)) str.push(p); }
    for (const [, a, b, d] of str) { const n = Math.round(d / 0.85), sag = 0.5 + d * 0.035; let q0 = null; for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t); if (q0) line.push(q0[0], q0[2], -q0[1], x, z, -y); q0 = [x, y, z]; if (i && i < n) { bulbs.push([x, y, z - 0.09, i]); if (i % 3 === 1) lights.push({ x, y, z, r: 7, k: 0.3, c: [1, 0.7, 0.36] }); } } }
    if (bulbs.length) {
      const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshStandardMaterial({ color: 0xfff0cf, emissive: 0xffb45a, emissiveIntensity: 0.35, roughness: 0.3 }), bulbs.length), M = new THREE.Matrix4(), C = new THREE.Color();
      bulbs.forEach(([x, y, z, i], k) => { bm.setMatrixAt(k, M.makeTranslation(x, z, -y)); bm.setColorAt(k, C.set(0xffe9c0)); }); group.add(bm); glow.push([bm.material, 0.35, 3.2]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(line, 3)); group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x161616 })));
    }
  }

  const MPX = ctx.LOW ? 2 : 4, mw = Math.round((DX1 - DX0) * MPX), mh = Math.round((DY1 - DY0) * MPX);
  const map = document.createElement('canvas'); map.width = mw; map.height = mh;
  { const g = map.getContext('2d'), mX = x => (x - DX0) * MPX, mY = y => (DY1 - y) * MPX, line = pts => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(mX(x), mY(y)) : g.moveTo(mX(x), mY(y))); };
    g.fillStyle = '#8f8a7e'; g.fillRect(0, 0, mw, mh);
    { const o = document.createElement('canvas'); o.width = SW; o.height = SH; const q = o.getContext('2d'), im = q.createImageData(SW, SH), d = im.data;      // the same surfaces the ground shader lays down
      for (let i = 0; i < d.length; i += 4) { const c = sp1[i] > 127 ? (sp2[i + 2] > 127 ? [146, 84, 62] : [66, 68, 74]) : sp1[i + 1] > 127 ? [186, 168, 138] : sp1[i + 2] > 127 ? [98, 134, 74] : sp1[i + 3] > 127 ? [126, 134, 86] : [152, 147, 136]; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
      q.putImageData(im, 0, 0); g.drawImage(o, 0, 0, mw, mh); }
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = 'rgba(20,16,14,0.42)'; for (const i of near) { const k = Math.min(12, (B[i].zt - B[i].avg) * 0.9); g.beginPath(); rings[i].forEach(([x, y], q) => q ? g.lineTo(mX(x) + k, mY(y) - k * 0.45) : g.moveTo(mX(x) + k, mY(y) - k * 0.45)); g.fill(); }      // evening shadows, falling east
    for (const i of near) { const flat = hasParapet(i), k = 0.88 + 0.2 * Math.abs(Math.sin(i * 12.9898)); g.fillStyle = `rgb(${(flat ? [206, 200, 188] : [204, 122, 86]).map(v => Math.min(255, v * k) | 0)})`; line(rings[i]); g.closePath(); g.fill(); g.strokeStyle = flat ? '#8d8578' : '#8a4a32'; g.lineWidth = 2; g.stroke(); }
    for (const t of trees) { g.fillStyle = '#3f6b38'; g.beginPath(); g.arc(mX(t.x), mY(t.y), 2 * t.s * MPX, 0, 7); g.fill(); g.fillStyle = '#5c8c4c'; g.beginPath(); g.arc(mX(t.x) - 2, mY(t.y) - 2, 1.2 * t.s * MPX, 0, 7); g.fill(); }
    for (const sw of STAIRS) { g.strokeStyle = '#f4c20d'; g.lineWidth = 3.4 * MPX; g.lineCap = 'butt'; line(sw.pts); g.stroke(); g.strokeStyle = 'rgba(60,40,0,0.55)'; g.setLineDash([2, 5]); line(sw.pts); g.stroke(); g.setLineDash([]); }
    g.lineCap = 'round'; g.strokeStyle = '#ffe9e0'; g.lineWidth = 6; for (const rl of RAILS) { line([[rl.ax, rl.ay], [rl.bx, rl.by]]); g.stroke(); }
    g.strokeStyle = '#e8402e'; g.lineWidth = 3.5; for (const rl of RAILS) { line([[rl.ax, rl.ay], [rl.bx, rl.by]]); g.stroke(); }
    for (const l of FURN.lines || []) { line(l.pts); g.stroke(); }
    for (const b of FURN.benches) { line([[b.x - b.ux * b.L / 2, b.y - b.uy * b.L / 2], [b.x + b.ux * b.L / 2, b.y + b.uy * b.L / 2]]); g.stroke(); }
    g.strokeStyle = '#ff9a1f'; g.lineWidth = 1.6 * MPX; g.lineCap = 'butt'; for (const o of ramps) { line([[o.ax, o.ay], [o.ex, o.ey]]); g.stroke(); } for (const p of plan.sweeps) { const q = p.w * 0.36; line([[p.ax + p.ux * 1.6 - p.uy * q, p.ay + p.uy * 1.6 + p.ux * q], [p.ax + p.ux * 1.6 + p.uy * q, p.ay + p.uy * 1.6 - p.ux * q]]); g.stroke(); }          // ramps onto the roofs and walls you can ride up
    g.strokeStyle = '#3fd0e8'; g.lineWidth = 2.5; for (const c of cables) { line(c.pts); g.stroke(); }          // roof-to-roof cables
    g.font = `700 ${4.6 * MPX}px "Barlow Condensed", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';           // street names, along their streets
    for (const r of roads) { if (!r.n) continue; const tw = g.measureText(r.n).width / MPX + 4; let run = 30;
      for (let k = 0; k + 1 < r.pts.length; k++) { const [ax, ay] = r.pts[k], [bx, by] = r.pts[k + 1], len = Math.hypot(bx - ax, by - ay); if (len > tw && run > 28) { let a = -Math.atan2(by - ay, bx - ax); if (Math.cos(a) < -0.01) a += Math.PI; g.save(); g.translate(mX((ax + bx) / 2), mY((ay + by) / 2)); g.rotate(a); g.lineWidth = 5; g.strokeStyle = 'rgba(20,18,16,0.8)'; g.strokeText(r.n, 0, 0); g.fillStyle = '#fff6e4'; g.fillText(r.n, 0, 0); g.restore(); run = 0; } run += len; } }
    g.fillStyle = 'rgba(20,22,26,0.55)';                      // outside the playable box
    g.fillRect(0, 0, mw, mY(by1)); g.fillRect(0, mY(by0), mw, mh - mY(by0)); g.fillRect(0, mY(by1), mX(bx0), mY(by0) - mY(by1)); g.fillRect(mX(bx1), mY(by1), mw - mX(bx1), mY(by0) - mY(by1));
  }

  const stats = { nDetail, trees: trees.length, lanterns: lanterns.length, awnings: awnings.length, sidewalks: FURN.sidewalks.length, benches: FURN.benches.length, bollards: FURN.bollards.length,
    eastBuildings: (L.eastB || []).length, ramps: ramps.length, sweeps: plan.sweeps.length, wallBenches: plan.benches.length, stairSlopes: plan.sides.length, roofCables: cables.length, murals: murals.length, rafters: rafters.length, facadeTris: fac.I.length / 3, pipes: pipes.length, flowers: boxes.length, seenFacades: SEEN.size, gable: !!gable, lamps: (FURN.lamps || []).length, ms: Math.round(performance.now() - t0) };
  console.info('level built', stats);
  sp1 = sp2 = sp3 = null; GR?.forget();      // the pictures have them
  return { repaint: async lists => tex.repaint(await loadPaint(lists)), group, colliders, surfaceAt, groundMat, walkKind: (x, y) => walkKind(x, y), minimap: { canvas: map, x0: DX0, y1: DY1, ppm: MPX }, stats, roofs, ramps, plan, rampLook, stand, places, green, cables, kites, murals, lights, glow, rings, bayOpen, fittings };
}
