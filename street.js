import * as THREE from 'three';
import { lampify } from './night.js';
import { slim } from './light.js';
import { nearFade } from './fx.js';
import { leafy } from './nature.js';
import { EYE } from './sight.js';
import { LIGHT } from './light.js';
const melted = new Map(), melt = (m, wide) => { if (m.name === 'glow' || !m.isMeshStandardMaterial) return m; if (m.name === 'leaves') { if (!melted.has(m)) { const q = m.clone(); q.userData = { ...m.userData, lamp: false }; q.normalMap = null; q.alphaTest = 0.42; melted.set(m, leafy(q, '0.045 * min(1.0, position.y * 0.45)', 'leaves')); } return melted.get(m); } const id = m.uuid + wide; if (!melted.has(id)) { const q = m.clone(); q.userData = { ...m.userData, key: 'melt' + wide, lamp: false }; q.onBeforeCompile = s => nearFade(s, wide ? 1.6 : 0.35, wide ? 4.2 : 1.1); melted.set(id, q); } return melted.get(id); };
const SHY = new Set(['grass-tuft', 'window-box']);      // these throw no shadow
const FAR = { 'tree-round': 330, 'tree-tall': 330, 'tree-wide': 330, palm: 330, bush: 120, 'window-box': 75, 'grass-tuft': 44, climber: 120, car: 330, taxi: 330, 'car-crashed': 330, 'city-bus': 400, truck: 400, 'potato-sacks': 260, excavator: 400, stage: 400, landslide: 400, 'fallen-tree': 400, 'police-truck': 400, 'mixer-truck': 400, 'speaker-stack': 330, 'stage-light': 200, boulder: 130, sofa: 130, fridge: 130, wardrobe: 130, mattresses: 130, 'table-and-tv': 110, 'fence-tin': 210, 'fence-net': 210, 'fence-wall': 210, 'fence-wire': 120, 'barrier-steel': 150, 'barrier-orange': 150, 'barrier-plastic': 170, skip: 220, container: 200, 'tyre-pile': 170, banner: 190, 'earth-heap': 190, 'sand-heap': 190, 'concrete-pipes': 170, 'sign-landslide': 150, 'sign-works': 150, 'sign-closed': 150, 'street-lamp': 260, 'globe-lamp': 200, 'water-tank': 200, aerial: 130, fountain: 230, 'juggler-statue': 280, 'chapel-door': 220, bell: 200, 'tree-ring': 170, 'stone-bench': 120, planter: 120, 'umbrella-red': 170, 'umbrella-blue': 170, 'umbrella-mix': 170, 'table-crafts': 95, 'table-bags': 95, 'table-books': 95, 'table-pots': 95, 'table-fruit': 95, 'cafe-table': 80, 'coffee-cart': 80, 'cloth-seller': 80, 'wall-mid': 190, bench: 120, barrier: 120, bollard: 95 };      // metres from which each is drawn; the small ones 58; in the last 8 m they grow out of the ground
export class Street {
  constructor(places, stand, { LOW = false, glow = null } = {}) { this.places = places; this.stand = stand; this.LOW = LOW; this.glow = glow; this.group = new THREE.Group(); this.group.name = 'street things'; this.sets = new Map(); this.now = null; this.kinds = []; this.at = [1e9, 1e9];
  }
  lay() { for (const p of this.places) if (!p.m) { const c = Math.cos(p.a || 0), s = Math.sin(p.a || 0), [l, w, h] = p.s || [1, 1, 1]; p.m = new THREE.Matrix4().set(c * l, 0, s * w, p.x, (p.k || 0) * l, h, 0, p.z, -s * l, 0, c * w, -p.y, 0, 0, 0, 1); } }
  dress(parts, thin = null) {
    this.lay(); this.group.clear(); this.kinds = [];
    if (!parts) { for (const o of this.stand) o.visible = true; return false; }
    if ([...new Set(this.places.map(p => p.name))].some(n => !parts[n])) { console.warn('a set is not complete'); return this.dress(null); }
    const mats = {}; for (const name of new Set(this.places.map(p => p.name))) for (const [src, from] of thin && thin[name] ? [[parts[name], 0], [thin[name], this.LOW ? 24 : NEAR]] : [[parts[name], 0]]) { const P = this.places.filter(p => p.name === name), meshes = []; src.updateMatrixWorld(true);
      src.traverse(o => { if (!o.isMesh) return; const m = new THREE.InstancedMesh(o.geometry.clone().applyMatrix4(o.matrixWorld), from ? mats[o.material.name] || o.material : mats[o.material.name] = melt(o.material, /^umbrella/.test(name)), P.length); m.frustumCulled = false; m.userData.still = true; m.receiveShadow = true; m.castShadow = !SHY.has(name); if (P.some(p => p.c)) m.setColorAt(0, WHITE_); meshes.push(m); this.group.add(m); if (LIGHT) EYE.few.add(m);
        if (o.material.name === 'glow' && this.glow && !this.glow.some(g => g[0] === o.material)) { o.material.emissive.set(0xffc98a); o.material.emissiveIntensity = 0.12; this.glow.push([o.material, 0.12, 2.6]); } });
      const end = (FAR[name] || 58) * (this.LOW ? 0.55 : 1); this.kinds.push({ P, meshes, from, far: thin && thin[name] && !from ? (this.LOW ? 24 : NEAR) : end, grow: from > 0 || !(thin && thin[name]) }); }
    lampify(this.group); for (const o of this.stand) { o.visible = false; slim(o); } this.at = [1e9, 1e9]; return true;
  }
  tick(x, y) {
    if (!this.kinds.length || Math.hypot(x - this.at[0], y - this.at[1]) < 1.5) return; this.at = [x, y];
    for (const { P, meshes, far, from, grow } of this.kinds) { let n = 0, cast = 0; for (const turn of LIGHT ? [0, 1] : [2]) { if (turn === 1) cast = n; for (const p of P) { const d = Math.hypot(p.x - x, p.y - y); if (d > far || d <= from - 0.001 && from || (turn < 2 && (d < 24 ? 0 : 1) !== turn) || !EYE.sees(p.x, p.y)) continue; const M = grow && d > far - 8 ? GROW.copy(p.m).scale(SIZE.setScalar(Math.max(0.02, (far - d) / 8))) : p.m; for (const m of meshes) { m.setMatrixAt(n, M); if (m.instanceColor) m.setColorAt(n, p.c || WHITE_); } n++; } }
      for (const m of meshes) { m.count = n; if (LIGHT) m.userData.cast = cast; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
  }
}
const NEAR = 42, WHITE_ = new THREE.Color(1, 1, 1), GROW = new THREE.Matrix4(), SIZE = new THREE.Vector3();
