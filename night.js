import * as THREE from 'three';
import { CRAFT_PARS as CLOTH, craftGlsl as cloth } from './felt.js';
import { FELT } from './phone.js';
import { BOUNCE, BOUNCE_GLSL } from './bounce.js';
const CRAFT_PARS = FELT ? CLOTH : '#define uFelt 0.0\n', craftGlsl = m => FELT ? cloth(m) : '';      // a phone never sews, so its materials do not carry the cloth along

export const LAMP = { uNight: { value: 0 }, tLamp: { value: null }, uLampC: { value: new THREE.Vector3(1, 1, 1) }, uSheen: { value: 0 }, uLampR: { value: new THREE.Vector4(0, 0, 1, 1) }, uFelt: { value: 0 }, tFelt: { value: null }, uWeave: { value: 1 }, uPow: { value: 1 }, uWet: { value: 0 }, uRain: { value: 0 }, uWT: { value: 0 }, uSkyC: { value: new THREE.Color(0.5, 0.55, 0.6) }, uMirr: { value: 0 }, uRiv: { value: new THREE.Vector4(0, 0, 0, 0) }, uRivH: { value: new THREE.Vector2(0, 1) } };      // uMirr: how much a wet street mirrors the lamps (night.wet in light.json)
export const RIVER = { c: null };      // night.river in light.json: what the river adds to the picture of the lamps (magia.js), null: the old light
export const DAMP = { value: 0 };      // the street is at least this wet (Cine, at night)      // uPow: 0 in a blackout; uWet, uRain: events.js
export const POOL = { reach: 1, again: null };
export const OWN = { value: 0 };
export const LAMP_GLSL = `uniform float uNight, uPow, uWet, uRain, uWT, uSheen, uMirr; uniform vec3 uSkyC; uniform vec4 uRiv; uniform vec2 uRivH; uniform sampler2D tLamp; uniform vec4 uLampR; uniform vec3 uLampC;
vec4 lamp4(vec2 g){ vec2 u = vec2((g.x - uLampR.x) / uLampR.z, (g.y - uLampR.y) / uLampR.w); return texture2D(tLamp, clamp(u, 0.0, 1.0)) * vec4(uLampC, 1.0); }
vec3 lampAt(vec2 g){ return lamp4(g).rgb; }
vec3 dry(vec3 l, float k){ return max(l - uRiv.rgb * max(0.0, l.g - l.r) * k * uRiv.w, 0.0); }      // the same light without what comes from the river (green outweighs red only there)
float wh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1.0, 0.0)), f.x), mix(wh(i + vec2(0.0, 1.0)), wh(i + vec2(1.0, 1.0)), f.x), f.y); }`;
const WET = `
if (uWet > 0.004) { vec3 wG = inverseTransformDirection(nonPerturbedNormal, viewMatrix), wV = normalize(cameraPosition - vLampW); float wu = smoothstep(0.78, 0.96, wG.y), felt = step(0.5, uFelt), wd = length(cameraPosition - vLampW);
  outgoingLight *= 1.0 - uWet * mix(0.10 + 0.32 * wu, 0.16 * wu, felt);
  if (wu > 0.0 && felt < 0.5) { vec2 g = vLampW.xz; float pn = wn(g * 0.42) * 0.62 + wn(g * 1.3 + 7.0) * 0.28 + wn(g * 4.1) * 0.10, pud = smoothstep(0.60 - 0.14 * uWet, 0.70 - 0.10 * uWet, pn) * wu; vec3 nn = normalize(mix(inverseTransformDirection(normal, viewMatrix), wG, 0.35 + 0.65 * pud));
    if (uRain > 0.05 && wd < 22.0) { vec2 q = g * 3.2, c = floor(q); float h = wh(c), t = fract(uWT * 1.4 + h * 7.0); vec2 o = fract(q) - 0.5 - (vec2(wh(c + 3.1), wh(c + 9.7)) - 0.5) * 0.4; float r = length(o), ring = sin((r - t * 0.45) * 42.0) * smoothstep(0.09, 0.0, abs(r - t * 0.45)) * (1.0 - t) * uRain * step(h, 0.75); nn = normalize(nn + vec3(o.x, 0.0, o.y) / (r + 0.01) * ring * (0.16 + 0.5 * pud) * smoothstep(22.0, 8.0, wd)); }
    float ct = 1.0 - clamp(dot(nn, wV), 0.0, 1.0), fr = mix(0.03 + 0.62 * pow(ct, 5.0), 0.07 + 0.80 * ct * ct * ct, pud), gl = uWet * wu * mix(0.62, 1.0, pud); vec3 wR = reflect(-wV, nn); outgoingLight = mix(outgoingLight, mix(uSkyC * vec3(0.34, 0.33, 0.33), uSkyC, smoothstep(0.10, 0.62, wR.y + 0.10 * (pn - 0.5))), clamp(fr, 0.0, 0.86) * gl);
    if (uNight > 0.001) { vec2 w0 = vec2(vLampW.x, -vLampW.z), w1 = vec2(wR.x, -wR.z); vec3 wl = lampAt(w0 + w1 * 3.2); outgoingLight += wl * uNight * uPow * gl * (0.10 + 0.75 * fr);
      if (uMirr > 0.001) { vec3 far = (lampAt(w0 + w1 * 1.4) * 0.5 + wl * 0.8 + lampAt(w0 + w1 * 6.5) * 1.0) * (0.55 + 0.45 * pud); float fm = max(max(far.r, far.g), 0.0001); outgoingLight += far / fm * (1.0 - exp(-1.5 * fm)) * uMirr * uNight * uPow * gl * (0.05 + 0.95 * smoothstep(0.35, 0.95, ct)) * 0.62; } } } }`;      // the lamps lie long on the wet stones

export function bakeLamps(lights, rings, [x0, y0, x1, y1], ppm = 2) {
  POOL.again = POOL.again || (() => bakeLamps(lights, rings, [x0, y0, x1, y1], ppm));
  const c = document.createElement('canvas'); c.width = Math.round((x1 - x0) * ppm); c.height = Math.round((y1 - y0) * ppm); const g = c.getContext('2d');
  const X = x => (x - x0) * ppm, Y = y => (y1 - y) * ppm; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    const R = l.r * POOL.reach, q = g.createRadialGradient(X(l.x), Y(l.y), 0, X(l.x), Y(l.y), R * ppm), f = a => `rgba(${l.c.map(v => Math.round(255 * v)).join(',')},${a * l.k})`;
    q.addColorStop(0, f(1)); q.addColorStop(0.18, f(0.62)); q.addColorStop(0.42, f(0.24)); q.addColorStop(0.7, f(0.07)); q.addColorStop(1, f(0));
    g.fillStyle = q; g.fillRect(X(l.x) - R * ppm, Y(l.y) - R * ppm, 2 * R * ppm, 2 * R * ppm);
  }
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000';
  for (const r of rings) { g.beginPath(); r.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  LAMP.tLamp.value = t; LAMP.uLampR.value.set(x0, y0, x1 - x0, y1 - y0); return t;
}
export function riverLevel(t, river, reach, [x0, y0, x1, y1]) {
  const a = t.image, W = a.width, H = a.height, px = a.getContext('2d').getImageData(0, 0, W, H).data, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), ppm = W / (x1 - x0), lo = Math.min(...river.map(p => p[2])) - 0.5, hi = Math.max(...river.map(p => p[2])) + 0.5;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); for (const R of [reach + 1, reach * 0.7, reach * 0.45, reach * 0.25]) for (const [x, y, z] of river) { const v = Math.round((z - lo) / (hi - lo) * 250); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc((x - x0) * ppm, (y1 - y) * ppm, R * ppm, 0, 7); g.fill(); }
  const h = g.getImageData(0, 0, W, H).data, o = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, j = ((H - 1 - y) * W + x) * 4; o[j] = px[i]; o[j + 1] = px[i + 1]; o[j + 2] = px[i + 2]; o[j + 3] = h[i]; }
  const d = new THREE.DataTexture(o, W, H, THREE.RGBAFormat); d.colorSpace = THREE.SRGBColorSpace; d.generateMipmaps = false; d.minFilter = d.magFilter = THREE.LinearFilter; d.needsUpdate = true; t.dispose(); LAMP.uRivH.value.set(lo, (hi - lo) * 255 / 250); return d;
}
export function lampify(root) {
  root.traverse(o => { if (!o.material) return; for (const m of [].concat(o.material)) {
    if (!m.isMeshStandardMaterial || m.userData.lamp) continue; m.userData.lamp = true;
    const mv = m.userData.body ? 0 : m.userData.moving === true ? 0.34 : m.userData.moving || 0, prev = m.onBeforeCompile, key = (m.userData.key || prev.toString()) + (m.userData.lampH || '') + (m.userData.body ? 'B' : mv ? 'M' + mv : ''), H = m.userData.lampH;
    m.onBeforeCompile = (s, r) => {
      prev.call(m, s, r); Object.assign(s.uniforms, LAMP, BOUNCE);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLampW;' + (mv ? '\nvarying vec3 vLampO, vLampN;' : '')).replace('#include <project_vertex>', `#include <project_vertex>${mv ? '\nvLampO = position; vLampN = normal;' : ''}
vec4 lampW = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
lampW = instanceMatrix * lampW;
#endif
vLampW = (modelMatrix * lampW).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLampW;${mv ? '\nvarying vec3 vLampO, vLampN;' : ''}\n${LAMP_GLSL}\n${BOUNCE_GLSL}${m.userData.body ? '' : '\n' + CRAFT_PARS}`).replace('#include <lights_physical_fragment>', (m.userData.body ? '' : craftGlsl(mv)) + '#include <lights_physical_fragment>').replace('#include <opaque_fragment>', `\nif (uBounceC.r > 0.001) outgoingLight += diffuseColor.rgb * RECIPROCAL_PI * bounceAt(vLampW, inverseTransformDirection(normal, viewMatrix));
if (uNight > 0.001) { vec3 lnW = inverseTransformDirection(normal, viewMatrix); vec4 l4 = lamp4(vec2(vLampW.x, -vLampW.z) + vec2(lnW.x, -lnW.z) * 1.6); vec3 lampL = l4.rgb;
  if (uRiv.w > 0.5 && l4.a < 0.99) lampL = dry(lampL, 0.94 * smoothstep(0.15, 2.3, vLampW.y - uRivH.x - l4.a * uRivH.y));      // the water lights the foot of a wall, not the roof
  outgoingLight += diffuseColor.rgb * lampL * uNight * uPow * 1.5 * (0.75 + 0.25 * lnW.y)${H ? ` * mix(1.0, 0.12, smoothstep(2.6, 7.5, ${H}))` : ''};
  if (uSheen > 0.001 && lnW.y > 0.6) { vec3 sV = normalize(cameraPosition - vLampW), sR = reflect(-sV, lnW); float sc = 1.0 - clamp(dot(lnW, sV), 0.0, 1.0); vec2 sd = vec2(sR.x, -sR.z), sp = vec2(vLampW.x, -vLampW.z);      // worn stone shines a little: the lamps lie on it as gold, not in the colour of the stone (night.lamps.sheen)
    vec3 gold = (lampAt(sp + sd * 1.2) * 0.6 + lampAt(sp + sd * 3.6) * 0.4) * uSheen * smoothstep(0.72, 0.95, lnW.y) * (0.06 + 0.94 * sc * sc * sc) * (0.35 + 1.3 * smoothstep(0.02, 0.30, dot(diffuseColor.rgb, vec3(0.3333)))); float gm = max(gold.r, 0.0001);
    outgoingLight += gold / gm * 0.5 * (1.0 - exp(-2.0 * gm)) * uNight * uPow; } }${m.userData.body || mv ? '' : WET}
#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'lamp|' + key; m.needsUpdate = true;
  } });
}
