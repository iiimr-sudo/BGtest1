import * as THREE from 'three';
import { CRAFT_PARS, craftGlsl } from './felt.js';

export const LAMP = { uNight: { value: 0 }, tLamp: { value: null }, uLampR: { value: new THREE.Vector4(0, 0, 1, 1) }, uFelt: { value: 0 }, tFelt: { value: null }, uWeave: { value: 1 } };
export const OWN = { value: 0 };
export const LAMP_GLSL = `uniform float uNight; uniform sampler2D tLamp; uniform vec4 uLampR;
vec3 lampAt(vec2 g){ vec2 u = vec2((g.x - uLampR.x) / uLampR.z, (g.y - uLampR.y) / uLampR.w); return texture2D(tLamp, clamp(u, 0.0, 1.0)).rgb; }`;

export function bakeLamps(lights, rings, [x0, y0, x1, y1], ppm = 2) {
  const c = document.createElement('canvas'); c.width = Math.round((x1 - x0) * ppm); c.height = Math.round((y1 - y0) * ppm); const g = c.getContext('2d');
  const X = x => (x - x0) * ppm, Y = y => (y1 - y) * ppm; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    const q = g.createRadialGradient(X(l.x), Y(l.y), 0, X(l.x), Y(l.y), l.r * ppm), f = a => `rgba(${l.c.map(v => Math.round(255 * v)).join(',')},${a * l.k})`;
    q.addColorStop(0, f(1)); q.addColorStop(0.18, f(0.62)); q.addColorStop(0.42, f(0.24)); q.addColorStop(0.7, f(0.07)); q.addColorStop(1, f(0));
    g.fillStyle = q; g.fillRect(X(l.x) - l.r * ppm, Y(l.y) - l.r * ppm, 2 * l.r * ppm, 2 * l.r * ppm);
  }
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000';
  for (const r of rings) { g.beginPath(); r.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  LAMP.tLamp.value = t; LAMP.uLampR.value.set(x0, y0, x1 - x0, y1 - y0); return t;
}
export function lampify(root) {
  root.traverse(o => { if (!o.material) return; for (const m of [].concat(o.material)) {
    if (!m.isMeshStandardMaterial || m.userData.lamp) continue; m.userData.lamp = true;
    const mv = m.userData.body ? 0 : m.userData.moving === true ? 0.34 : m.userData.moving || 0, prev = m.onBeforeCompile, key = (m.userData.key || prev.toString()) + (m.userData.lampH || '') + (m.userData.body ? 'B' : mv ? 'M' + mv : ''), H = m.userData.lampH;
    m.onBeforeCompile = (s, r) => {
      prev.call(m, s, r); Object.assign(s.uniforms, LAMP);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLampW;' + (mv ? '\nvarying vec3 vLampO, vLampN;' : '')).replace('#include <project_vertex>', `#include <project_vertex>${mv ? '\nvLampO = position; vLampN = normal;' : ''}
vec4 lampW = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
lampW = instanceMatrix * lampW;
#endif
vLampW = (modelMatrix * lampW).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLampW;${mv ? '\nvarying vec3 vLampO, vLampN;' : ''}\n${LAMP_GLSL}${m.userData.body ? '' : '\n' + CRAFT_PARS}`).replace('#include <lights_physical_fragment>', (m.userData.body ? '' : craftGlsl(mv)) + '#include <lights_physical_fragment>').replace('#include <opaque_fragment>', `
if (uNight > 0.001) { vec3 lnW = inverseTransformDirection(normal, viewMatrix); vec3 lampL = lampAt(vec2(vLampW.x, -vLampW.z) + vec2(lnW.x, -lnW.z) * 0.8);
  outgoingLight += diffuseColor.rgb * lampL * uNight * 1.5 * (0.75 + 0.25 * lnW.y)${H ? ` * mix(1.0, 0.12, smoothstep(2.6, 7.5, ${H}))` : ''}; }
#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'lamp|' + key; m.needsUpdate = true;
  } });
}
