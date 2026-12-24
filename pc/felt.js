import * as THREE from 'three';
import { LAMP } from './night.js';

export const KIND = { felt: 0, knit: 1, cloth: 2, yarn: 3, hair: 3.4, suede: 4, skin: 4.6, foam: 5, eye: 6, glint: 7 };
export const TILE = [0.17, 0.105, 0.078, 0.045, 0.2, 0.2, 0.2, 0.2];        // metres that one repeat of the texture covers, by kind
export const FUZZ = { uFz: { value: 1 } };

let made = null;
export function feltTexture() {
  if (made) return made;
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true });
  let s = 90210; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
  for (let i = 0; i < 7000; i++) {
    const x = r() * N, y = r() * N, a = r() * 6.283, l = 14 + r() * 44, b = (r() - 0.5) * 34, v = (r() * 255) | 0, cx = Math.cos(a), sy = Math.sin(a); g.strokeStyle = `rgba(${v},${v},${v},${0.22 + r() * 0.4})`; g.lineWidth = 1 + r() * 1.6;
    for (const ox of x < 60 ? [0, N] : x > N - 60 ? [0, -N] : [0]) for (const oy of y < 60 ? [0, N] : y > N - 60 ? [0, -N] : [0]) { g.beginPath(); g.moveTo(x + ox - cx * l / 2, y + oy - sy * l / 2); g.quadraticCurveTo(x + ox - sy * b, y + oy + cx * b, x + ox + cx * l / 2, y + oy + sy * l / 2); g.stroke(); }
  }
  const px = g.getImageData(0, 0, N, N).data, hist = new Uint32Array(256), cum = new Float32Array(256); for (let i = 0; i < N * N; i++) hist[px[i * 4]]++; let q = 0; for (let i = 0; i < 256; i++) { q += hist[i]; cum[i] = q / (N * N); }
  const d = new Uint8Array(N * N * 4), P = Math.PI, dome = t => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), fr = t => t - Math.floor(t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, u = x / N, v = y / N, f = cum[px[i * 4]]; d[i * 4] = 255 * f;
    { const X = u * 8, Y = v * 10, fx = fr(X), fy = fr(Y); let h = 0; for (const o of [0, 1]) { const k = fy + o, sx = Math.abs(fx - 0.5), e = (sx - (0.40 - 0.30 * k * 0.62)) / 0.17; h = Math.max(h, Math.sqrt(Math.max(0, 1 - e * e)) * Math.sin(P * Math.min(1, Math.max(0, k * 0.62 + 0.05)))); } d[i * 4 + 1] = 255 * Math.min(1, h * 0.86 + 0.16 * f); }
    { const X = u * 14, Y = v * 14, a = fr(X), b = fr(Y), over = (Math.floor(X) + Math.floor(Y)) % 2; const h = over ? dome(a) * (0.5 + 0.5 * Math.sin(P * b)) : dome(b) * (0.5 + 0.5 * Math.sin(P * a)) * 0.92; d[i * 4 + 2] = 255 * Math.min(1, h * 0.82 + 0.2 * f); }
    d[i * 4 + 3] = 255 * Math.min(1, dome(fr(u * 3 + v * 2)) * 0.8 + 0.22 * f);
  }
  const t = made = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; LAMP.tFelt.value = t; return t;
}

const VERT = `varying float vAo; attribute vec3 aMat; attribute vec2 aMu; attribute vec4 aTint; varying vec2 vMu; varying vec3 vKf; varying vec4 vTi;`;
const FRAG = `varying float vAo; varying vec2 vMu; varying vec3 vKf; varying vec4 vTi; uniform sampler2D tFelt; uniform vec3 uRimC; uniform float uRim;
float clothH(vec2 u){ vec4 q = texture2D(tFelt, u); float k = vKf.x; return k < 0.5 ? texture2D(tFelt, u * 0.62).r : k < 1.5 ? q.g : k < 2.5 ? q.b : k < 3.5 ? q.a : k < 4.5 ? 0.35 + 0.3 * q.r : k < 4.7 ? 0.36 + 0.28 * texture2D(tFelt, u * 1.5).r : 0.55; }`;
export function feltMaterial(rim, shells = 0, before = null) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1 }), key = `felt${shells}${before ? 'c' : ''}`;
  if (shells) m.alphaToCoverage = true; else m.side = THREE.DoubleSide;
  m.onBeforeCompile = s => {
    s.uniforms.tFelt = { value: feltTexture() }; s.uniforms.uRim = rim.uRim; s.uniforms.uRimC = rim.uRimC; s.uniforms.uFz = FUZZ.uFz; if (before) before(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT}${shells ? '\nuniform float uFz;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vMu = aMu; vTi = aTint; vKf = vec3(aMat.xy, 0.0); vAo = aMat.z;${shells ? `
vKf.z = (float(gl_InstanceID) + 1.0) / ${shells.toFixed(1)}; transformed += normal * aMat.y * vKf.z * uFz; transformed.y -= aMat.y * vKf.z * vKf.z * 0.45;` : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vTi.rgb, vTi.a) * mix(vec3(0.94, 0.90, 0.96) * vAo * vAo, vec3(vAo), clamp(vAo, 0.0, 1.0)); float cH = clothH(vMu), kd = vKf.x;${shells ? `
if (vKf.y < 0.0008) discard;
{ float fz = texture2D(tFelt, vMu * (kd > 2.5 ? vec2(0.7, 0.45) : kd > 0.5 ? vec2(1.2) : vec2(0.62)) + vec2(vKf.z * 0.012, 0.0)).r, a = smoothstep(vKf.z * 0.88, vKf.z * 0.88 + 0.18, fz); if (a < 0.06) discard; diffuseColor.a = a; diffuseColor.rgb *= 0.92 + 0.16 * vKf.z; }` : `
if (!gl_FrontFacing && (kd < 0.5 || abs(kd - 4.6) < 0.1)) diffuseColor.rgb = vec3(0.085, 0.010, 0.013);      // looking into a mouth
{ float dk = kd < 0.5 ? 0.88 : kd < 1.5 ? 0.60 : kd < 2.5 ? 0.76 : kd < 3.2 ? 0.42 : kd < 3.5 ? 0.66 : kd < 4.5 ? 0.84 : 0.88; if (kd < 5.5) diffuseColor.rgb *= mix(dk, kd < 0.5 ? 1.08 : kd > 1.5 && kd < 2.5 ? 1.10 : 1.16, cH); }`}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = kd > 5.5 ? 0.10 : kd > 4.7 ? 0.62 : kd > 4.5 ? 0.74 : kd > 3.2 && kd < 3.5 ? 0.66 : 1.0;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (kd < 4.8) { vec2 dA = dFdx(vMu), dB = dFdy(vMu); float am = kd < 0.5 ? ${shells ? '0.0' : '0.0016'} : kd < 1.5 ? 0.0060 : kd < 2.5 ? 0.0020 : kd < 3.2 ? 0.0060 : kd < 3.5 ? 0.0016 : kd < 4.5 ? 0.0020 : 0.0011; vec2 dH = am * vec2(clothH(vMu + dA) - cH, clothH(vMu + dB) - cH);
  vec3 sX = dFdx(-vViewPosition), sY = dFdy(-vViewPosition), R1 = cross(sY, normal), R2 = cross(normal, sX); float dt = dot(sX, R1) * faceDirection; normal = normalize(abs(dt) * normal - sign(dt) * (dH.x * R1 + dH.y * R2)); }`)
      .replace('#include <opaque_fragment>', `{ float nv = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), up = clamp(normal.y * 0.6 + 0.5, 0.0, 1.0);        // light caught in the nap at the edges, and cloth never goes fully dark
  if (kd < 4.8) outgoingLight += diffuseColor.rgb * uRimC * (uRim * 1.9 * pow(1.0 - nv, 2.3) * (0.35 + 0.65 * up) + 0.10); else if (kd < 5.5) outgoingLight += diffuseColor.rgb * uRimC * 0.06; if (kd > 6.5) outgoingLight = vec3(1.25); }
#include <opaque_fragment>`);
  };
  m.userData.key = key; m.customProgramCacheKey = () => key; return m;
}
export function shellGeometry(g, n) {
  const o = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); const ix = g.index.array, M = g.attributes.aMat, I = []; for (let i = 0; i < ix.length; i += 3) if (M.getY(ix[i]) > 0.0032 || M.getY(ix[i + 1]) > 0.0032 || M.getY(ix[i + 2]) > 0.0032) I.push(ix[i], ix[i + 1], ix[i + 2]); o.setIndex(I);      // only what is hairy enough to show it
  o.instanceCount = n; o.boundingSphere = g.boundingSphere; o.boundingBox = g.boundingBox; return o;
}

export const CRAFT_PARS = `uniform float uFelt, uWeave; uniform sampler2D tFelt;`      // uWeave: how much cloth lies on what stands still (little on a painted film set);
export const craftGlsl = moving => `if (uFelt > 0.5) {
  vec3 cc = diffuseColor.rgb; float cl = dot(cc, vec3(0.30, 0.59, 0.11)); cc = max(vec3(0.0), mix(vec3(cl), cc, ${moving ? '1.42' : 'mix(1.08, 1.42, uWeave)'})); cc = cc * (1.0 + 0.22 * (1.0 - cl)${moving ? '' : ' * uWeave'});      // dyed wool, not dusty paint
  vec3 cp = ${moving ? 'vLampO' : 'vLampW'}, cn = ${moving ? 'normalize(vLampN)' : 'inverseTransformDirection(normal, viewMatrix)'}, ca = abs(cn), px = dFdx(cp), py = dFdy(cp); vec2 cu, gx, gy;
  if (ca.y > max(ca.x, ca.z)) { cu = cp.xz; gx = px.xz; gy = py.xz; } else if (ca.x > ca.z) { cu = cp.zy; gx = px.zy; gy = py.zy; } else { cu = cp.xy; gx = px.xy; gy = py.xy; }
  float fl = ${moving ? '0.0' : 'ca.y > 0.75 ? 1.0 : 0.0'}, sc = ${moving ? moving.toFixed(2) : 'mix(1.55, 1.1, fl)'}; cu /= sc; gx /= sc; gy /= sc; vec4 q0 = textureGrad(tFelt, cu, gx, gy); float far = smoothstep(0.030, 0.004, max(length(gx), length(gy)))${moving ? '' : ' * uWeave'};
  float ch = mix(q0.r * 0.62 + q0.b * 0.38, q0.r, fl), cg = textureLod(tFelt, cu * 0.21 + 0.3, 2.0).r; cc *= mix(1.0, 0.66 + 0.66 * ch, far) * (0.90 + 0.20 * cg);${moving ? '' : `
  if (far > 0.04) { vec2 dh = vec2(textureGrad(tFelt, cu + vec2(0.0022, 0.0), gx, gy).r - q0.r, textureGrad(tFelt, cu + vec2(0.0, 0.0022), gx, gy).r - q0.r) * 0.55 * far; vec3 bn = ca.y > max(ca.x, ca.z) ? vec3(dh.x, 0.0, dh.y) : ca.x > ca.z ? vec3(0.0, dh.y, dh.x) : vec3(dh.x, dh.y, 0.0);
    normal = normalize(normal - (viewMatrix * vec4(bn, 0.0)).xyz); }
  roughnessFactor = mix(roughnessFactor, 1.0, 0.45);`}
  diffuseColor.rgb = cc; }
`;
export function setFelt(on) { LAMP.uFelt.value = on ? 1 : 0; if (on && !LAMP.tFelt.value) LAMP.tFelt.value = feltTexture(); }
