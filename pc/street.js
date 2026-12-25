import * as THREE from 'three';
import { lampify } from './night.js';
import { slim } from './light.js';
import { nearFade } from './fx.js';
import { EYE } from './sight.js';
import { LIGHT } from './light.js';
const melted = new Map(), melt = (m, wide) => { if (m.name === 'glow' || !m.isMeshStandardMaterial) return m; const id = m.uuid + wide; if (!melted.has(id)) { const q = m.clone(); q.userData = { ...m.userData, key: 'melt' + wide, lamp: false }; q.onBeforeCompile = s => nearFade(s, wide ? 1.6 : 0.35, wide ? 4.2 : 1.1); melted.set(id, q); } return melted.get(id); };
const FAR = { 'street-lamp': 260, 'globe-lamp': 200, 'water-tank': 200, aerial: 130, fountain: 230, 'juggler-statue': 280, 'chapel-door': 220, bell: 200, 'tree-ring': 170, 'stone-bench': 120, planter: 120, 'umbrella-red': 170, 'umbrella-blue': 170, 'umbrella-mix': 170, 'table-crafts': 95, 'table-bags': 95, 'table-books': 95, 'table-pots': 95, 'table-fruit': 95, 'cafe-table': 80, 'coffee-cart': 80, 'cloth-seller': 80, 'wall-mid': 190, bench: 120, barrier: 120, bollard: 95 };      // metres from which each is drawn; the small ones 58; in the last 8 m they grow out of the ground
export class Street {
  constructor(places, stand, { LOW = false, glow = null } = {}) { this.places = places; this.stand = stand; this.LOW = LOW; this.glow = glow; this.group = new THREE.Group(); this.group.name = 'street things'; this.sets = new Map(); this.now = null; this.kinds = []; this.at = [1e9, 1e9];
    for (const p of places) if (!p.m) { const c = Math.cos(p.a || 0), s = Math.sin(p.a || 0), [l, w, h] = p.s || [1, 1, 1]; p.m = new THREE.Matrix4().set(c * l, 0, s * w, p.x, (p.k || 0) * l, h, 0, p.z, -s * l, 0, c * w, -p.y, 0, 0, 0, 1); } }
  dress(parts) {
    this.group.clear(); this.kinds = [];
    if (!parts) { for (const o of this.stand) o.visible = true; return false; }
    if ([...new Set(this.places.map(p => p.name))].some(n => !parts[n])) { console.warn('a set is not complete'); return this.dress(null); }
    for (const name of new Set(this.places.map(p => p.name))) { const P = this.places.filter(p => p.name === name), meshes = []; parts[name].updateMatrixWorld(true);
      parts[name].traverse(o => { if (!o.isMesh) return; const m = new THREE.InstancedMesh(o.geometry.clone().applyMatrix4(o.matrixWorld), melt(o.material, /^umbrella/.test(name)), P.length); m.frustumCulled = false; m.userData.still = true; m.castShadow = m.receiveShadow = true; if (P.some(p => p.c)) m.setColorAt(0, WHITE_); meshes.push(m); this.group.add(m); if (LIGHT) EYE.few.add(m);
        if (o.material.name === 'glow' && this.glow && !this.glow.some(g => g[0] === o.material)) { o.material.emissive.set(0xffc98a); o.material.emissiveIntensity = 0.12; this.glow.push([o.material, 0.12, 2.6]); } });
      this.kinds.push({ P, meshes, far: (FAR[name] || 58) * (this.LOW ? 0.55 : 1) }); }
    lampify(this.group); for (const o of this.stand) { o.visible = false; slim(o); } this.at = [1e9, 1e9]; return true;
  }
  tick(x, y) {
    if (!this.kinds.length || Math.hypot(x - this.at[0], y - this.at[1]) < 1.5) return; this.at = [x, y];
    for (const { P, meshes, far } of this.kinds) { let n = 0, cast = 0; for (const turn of LIGHT ? [0, 1] : [2]) { if (turn === 1) cast = n; for (const p of P) { const d = Math.hypot(p.x - x, p.y - y); if (d > far || (turn < 2 && (d < 24 ? 0 : 1) !== turn) || !EYE.sees(p.x, p.y)) continue; const M = d > far - 8 ? GROW.copy(p.m).scale(SIZE.setScalar(Math.max(0.02, (far - d) / 8))) : p.m; for (const m of meshes) { m.setMatrixAt(n, M); if (m.instanceColor) m.setColorAt(n, p.c || WHITE_); } n++; } }
      for (const m of meshes) { m.count = n; if (LIGHT) m.userData.cast = cast; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
  }
}
const WHITE_ = new THREE.Color(1, 1, 1), GROW = new THREE.Matrix4(), SIZE = new THREE.Vector3();
