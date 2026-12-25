import * as THREE from 'three';
import { EYE } from './sight.js';
const NEAR = 24, MID = 70, FAR = 230, UP = new THREE.Vector3(0, 1, 0), NONE = new THREE.Color('#fff');
const lit = src => { const m = src.clone(); m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHome;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHome = 0.0;\n#ifdef USE_INSTANCING\nvHome = step(0.6, fract(sin(dot(floor(instanceMatrix[3].xyz * 4.0), vec3(12.99, 37.7, 78.23))) * 43758.5));\n#endif');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHome;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat paneK = 1.0 - smoothstep(0.22, 0.4, roughnessFactor); totalEmissiveRadiance += vec3(1.0, 0.56, 0.22) * paneK * vHome * uNight * uPow * 0.95;'); };
  m.userData.key = 'houses'; m.customProgramCacheKey = () => 'houses'; return m; };
export class Houses {
  constructor(list, glow) { this.group = new THREE.Group(); this.glow = glow; this.x = this.y = 1e9; this.kinds = new Map(); for (const f of list) { if (!this.kinds.has(f.k)) this.kinds.set(f.k, { items: [], near: [], mid: [], far: [] }); this.kinds.get(f.k).items.push(f); } this.count = list.length; }
  dress(near, mid, far) {
    const mats = new Map(), mat = m => { if (!mats.has(m)) { const q = m.name === 'glow' ? m.clone() : lit(m); if (m.name === 'glow') { q.emissive.set(0xffb050); q.userData.key = 'houses glow'; this.glow.push([q, 0.5, 3.2]); } mats.set(m, q); } return mats.get(m); }, byName = {};
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
    for (const [k, K] of this.kinds) {
      for (const f of K.items) { f.m = M.compose(P.set(f.x, f.z, -f.y), Q.setFromAxisAngle(UP, Math.atan2(f.nx, -f.ny)), S.set(f.sx || 1, f.sy || 1, 1)).clone(); f.col = f.c ? new THREE.Color().setRGB(...f.c) : NONE; }
      const n = K.items.length, make = (o, max, list, shade) => { o.updateMatrixWorld(true); o.traverse(q => { if (!q.isMesh) return; byName[q.material.name] ??= q.material; const m = new THREE.InstancedMesh(q.geometry.clone().applyMatrix4(q.matrixWorld), mat(byName[q.material.name]), max); m.frustumCulled = false; m.castShadow = shade; m.receiveShadow = true; m.count = 0; m.setColorAt(0, NONE); this.group.add(m); list.push(m); }); };
      if (!near[k]) { console.warn('houses: no', k); continue; } make(near[k], Math.min(n, 260), K.near, true); make(mid[k] || near[k], n, K.mid, false); make(far[k] || near[k], n, K.far, false);
    }
    this.x = 1e9;
  }
  update(x, y, dx = 0, dy = 0) {
    const l = Math.hypot(dx, dy), all = l < 0.75; if (!all) { dx /= l; dy /= l; } else dx = dy = 0;
    if (Math.abs(x - this.x) + Math.abs(y - this.y) < 3 && all === this.all && (all || dx * this.dx + dy * this.dy > 0.99)) return; this.x = x; this.y = y; this.dx = dx; this.dy = dy; this.all = all;
    for (const K of this.kinds.values()) { let a = 0, b = 0, c = 0; const most = K.near.length ? K.near[0].instanceMatrix.count : 0;
      for (const f of K.items) { const u = f.x - x, v = f.y - y, d = Math.hypot(u, v); if (d > NEAR && !all && u * dx + v * dy < d * 0.42) continue; if (d > 8 && !EYE.sees(f.x + (f.nx || 0), f.y + (f.ny || 0))) continue; const L = d < NEAR && a < most ? K.near : d < MID ? K.mid : d < FAR ? K.far : null; if (!L) continue; const i = L === K.near ? a++ : L === K.mid ? c++ : b++; for (const m of L) { m.setMatrixAt(i, f.m); m.setColorAt(i, f.col); } }
      for (const [L, n] of [[K.near, a], [K.mid, c], [K.far, b]]) for (const m of L) { m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
  }
}
