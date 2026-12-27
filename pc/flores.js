import * as THREE from 'three';
import { lampify } from './night.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const KEY = 'bogota-skate-flores', TAU = Math.PI * 2, R = q => (Math.random() - 0.5) * 2 * q, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3(), E = new THREE.Euler();
const paint = (g, c, tip = c) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const p = g.attributes.position, a = new THREE.Color(c), b = new THREE.Color(tip), k = new Float32Array(p.count * 3); g.computeBoundingBox(); const y0 = g.boundingBox.min.y, h = Math.max(1e-4, g.boundingBox.max.y - y0), q = new THREE.Color(); for (let i = 0; i < p.count; i++) { q.copy(a).lerp(b, (p.getY(i) - y0) / h); q.toArray(k, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(k, 3)); return g; };
const blade = (l, w, up, a, y = 0, c = '#fff', tip = c) => { const g = new THREE.BufferGeometry(), v = (r, s, h) => [Math.cos(a) * r - Math.sin(a) * s, y + h, Math.sin(a) * r + Math.cos(a) * s]; const A = v(0, 0, 0), B = v(l * 0.55, w, up * 0.6), C = v(l, 0, up), D = v(l * 0.55, -w, up * 0.6); g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...C, ...A, ...C, ...D], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2)); g.computeVertexNormals(); return paint(g, c, tip); };
const stem = (h, r, c = '#4f7a35') => paint(new THREE.CylinderGeometry(r * 0.6, r, h, 4, 1, true).translate(0, h / 2, 0), c);
function daisy() { const G = [stem(0.24, 0.007)]; for (let i = 0; i < 7; i++) G.push(blade(0.085, 0.024, 0.012 + 0.008 * (i % 2), i / 7 * TAU, 0.24, '#ffffff')); G.push(paint(new THREE.OctahedronGeometry(0.028).scale(1, 0.6, 1).translate(0, 0.248, 0), '#f2b21c')); for (const a of [0.4, 2.9]) G.push(blade(0.12, 0.018, 0.05, a, 0.02, '#4c7a33')); return mergeGeometries(G); }
function bells() { const G = [stem(0.36, 0.008)]; for (let i = 0; i < 5; i++) { const a = i * 2.4, y = 0.36 - i * 0.052, r = 0.03 + i * 0.006; G.push(paint(new THREE.ConeGeometry(0.030, 0.062, 6, 1, true).translate(Math.cos(a) * r, y, Math.sin(a) * r), '#ffffff', '#b9b2ff')); } for (const a of [1.1, 3.3, 5.2]) G.push(blade(0.16, 0.018, 0.09, a, 0.01, '#3f6e3a')); return mergeGeometries(G); }
function frailejon() {
  const G = [paint(new THREE.CylinderGeometry(0.085, 0.12, 0.62, 9, 1).translate(0, 0.31, 0), '#4a3a28', '#6b5a41')]; for (let i = 0; i < 26; i++) G.push(blade(0.20, 0.035, -0.16, i * 2.399, 0.12 + 0.45 * (i / 26), '#7b6a4c', '#9a8a66'));
  for (let k = 0; k < 4; k++) for (let i = 0; i < 11; i++) G.push(blade(0.42 - 0.055 * k, 0.042, 0.10 + 0.115 * k, i / 11 * TAU + k * 0.31, 0.60 + 0.02 * k, '#9fb59a', '#dfe8d2')); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3, x = Math.cos(a) * 0.24, z = Math.sin(a) * 0.24; const s = stem(0.42, 0.011, '#a9b896'); s.translate(x * 0.7, 0.66, z * 0.7); G.push(s); for (let j = 0; j < 8; j++) { const b = blade(0.062, 0.017, 0.006, j / 8 * TAU, 0, '#f6cf2d'); b.translate(x * 0.7, 1.08, z * 0.7); G.push(b); } G.push(paint(new THREE.SphereGeometry(0.024, 6, 4).translate(x * 0.7, 1.085, z * 0.7), '#a8741a')); }
  return mergeGeometries(G);
}
const WHITE = ['#ffffff', '#fff3c9', '#ffd84d', '#ffc6d8', '#ffffff', '#ffb27a'], BLUE = ['#7f7bff', '#5f8dff', '#a873ff'];

export class Flores {
  constructor(o) {
    Object.assign(this, o); this.group = new THREE.Group(); this.group.name = 'flowers'; const k = this.LOW ? 0.35 : 1; this.cap = [Math.round(2400 * k), Math.round(600 * k), 60, Math.round(400 * k), Math.round(900 * k)]; this.uG = { value: 0 }; this.up = []; this.t = 0; this.t1 = 0; this.last = new Map(); this.n = 0; this.told = false;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }); mat.userData.key = 'flores'; mat.onBeforeCompile = s => { s.uniforms.uFlo = this.uG; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFlo;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vColor.rgb * uFlo;'); };
    this.M = [daisy(), bells(), frailejon(), bells(), daisy()].map((g, i) => { const m = new THREE.InstancedMesh(g, mat, this.cap[i]); m.count = 0; m.frustumCulled = false; m.castShadow = i === 2; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.name = 'flowers ' + i; this.group.add(m); return m; }); lampify(this.group); this.L = [[], [], [], [], []]; this.at = [0, 0, 0, 0, 0]; this.load();
  }
  load() { const q = this.store.getJSON && this.store.getJSON(KEY, null); this.told = !!(q && q.told); if (!q || !Array.isArray(q.f)) return; q.f.slice(0, 5).forEach((l, k) => { if (Array.isArray(l)) for (let i = 0; i + 2 < l.length && this.L[k].length < this.cap[k]; i += 3) this.put(k, l[i] / 10, l[i + 1] / 10, l[i + 2] / 100, true); }); }
  save() { this.dirty = 0; this.store.setJSON && this.store.setJSON(KEY, { told: this.told, f: this.L.map(l => l.filter(p => !p.other).flatMap(p => [Math.round(p.x * 10), Math.round(p.y * 10), Math.round(p.s * 100)])) }); }
  green(x, y) { return this.surface(x, y) === 'grass' && !this.covered(x, y) && this.roadFar(x, y) > 0.9 && !this.solid(x, y); }
  put(k, x, y, s = 1, now = false, other = false) {
    const m = this.M[k], L = this.L[k]; let i = L.length; if (i >= this.cap[k]) { i = this.at[k]; this.at[k] = (i + 1) % this.cap[k]; } const h = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1, p = { x, y, s, i, k, z: this.H(x, y), a: h * TAU, T: now ? 9 : 0, wait: now ? 0 : 0.12 + 0.5 * h, tilt: (h - 0.5) * 0.3, other }; L[i] = p; m.count = L.length; const set = k === 0 ? WHITE : k === 1 || k === 3 ? BLUE : ['#ffffff']; m.setColorAt(i, C0.set(set[Math.floor(h * 997) % set.length])); m.instanceColor.needsUpdate = true; this.pose(p, now ? 1 : 0); if (!now) this.up.push(p); return p;
  }
  pose(p, k) { const e = k <= 0 ? 0.001 : k >= 1 ? 1 : 1 - Math.pow(1 - k, 3) * Math.cos(k * 7.5); P.set(p.x, p.z - 0.01, -p.y); E.set(p.tilt * (p.k === 2 ? 0.3 : 1), p.a, p.tilt * 0.6); Q.setFromEuler(E); Z.set(p.s * (0.55 + 0.45 * e) * (e > 0.01 ? 1 : 0), p.s * e, p.s * (0.55 + 0.45 * e) * (e > 0.01 ? 1 : 0)); M.compose(P, Q, Z); this.M[p.k].setMatrixAt(p.i, M); this.M[p.k].instanceMatrix.needsUpdate = true; }
  trail(id, x, y, blue, other) {
    const l = this.last.get(id); if (l && Math.hypot(l[0] - x, l[1] - y) < 0.5) return; this.last.set(id, [x, y]); if (!l || Math.hypot(l[0] - x, l[1] - y) > 4 || !this.green(x, y)) return;
    for (let i = 0; i < 4; i++) { const dx = x - l[0], dy = y - l[1], d = Math.hypot(dx, dy) || 1, s = (i % 2 ? 1 : -1) * (0.2 + Math.random() * Math.random() * 1.1), a = Math.random() * 0.5, u = x - dy / d * s - dx * a, v = y + dx / d * s - dy * a; if (this.crowded(u, v)) continue; if (this.green(u, v)) { this.put(blue && Math.random() < 0.75 ? (Math.random() < 0.4 ? 3 : 1) : Math.random() < 0.26 ? 4 : 0, u, v, 0.75 + Math.random() * 0.6, false, other); if (!other) { this.n++; this.dirty = (this.dirty || 0) + 1; } } }
  }
  crowded(x, y) { let n = 0; for (const l of [this.L[0], this.L[1], this.L[3], this.L[4]]) for (let i = l.length - 1, e = Math.max(0, l.length - 400); i >= e; i--) { const p = l[i]; if (Math.abs(p.x - x) < 0.35 && Math.abs(p.y - y) < 0.35 && ++n > 2) return true; } return false; }
  event(e) {
    const S = this.S; if (e.t !== 'bank' || !(e.total >= 1500) || !this.green(S.x, S.y) || S.air) return; const s = 0.6 + Math.min(1.5, (e.total - 1500) / 9000), a = S.th + 1.9, x = S.x + Math.cos(a) * 1.1, y = S.y + Math.sin(a) * 1.1; if (!this.green(x, y) || this.L[2].some(p => Math.hypot(p.x - x, p.y - y) < 1.2)) return;
    this.put(2, x, y, s); for (let i = 0; i < 14; i++) { const b = i / 14 * TAU, r = 0.7 + Math.random() * 0.9; const u = x + Math.cos(b) * r, v = y + Math.sin(b) * r; if (this.green(u, v)) this.put(i % 3 ? 0 : 1, u, v, 0.7 + Math.random() * 0.6); } this.sfx.earth && this.sfx.earth(0.25, 0.8); this.sfx.link(5); this.flash(this.L[2].length > 1 ? `Frailejón, ${this.L[2].length} of yours` : 'Frailejón', false, s > 1.4 ? 'Taller than you. That was a good line' : 'It grew where your line ended'); this.addScore(200); this.save();
  }
  update(dt, playing) {
    this.t += dt; const S = this.S, n = this.night(), w = this.awake(); this.uG.value += ((n * (w ? 3.2 : 0.55)) - this.uG.value) * Math.min(1, dt * 2);
    if (playing) { if (!S.air && !S.grind && !S.foot && !(S.bailT > 0) && Math.abs(S.v) > 1.2 && !S.skitch && !S.hook && Math.abs(S.z - this.H(S.x, S.y)) < 0.6) this.trail('me', S.x, S.y, !!S.manual || !!S.drift, false); else this.last.delete('me'); for (const f of this.friends()) if (f.seen && f.at) this.trail(f, f.at.x, -f.at.z, false, true); }
    if (this.up.length) this.up = this.up.filter(p => { if (this.L[p.k][p.i] !== p) return false; if (p.wait > 0) { p.wait -= dt; return true; } p.T += dt; const k = p.T / (p.k === 2 ? 1.5 : 0.75); this.pose(p, k); return k < 1; });
    if (!this.told && this.n >= 14 && playing) { this.told = true; this.flash('The hill remembers', false, 'Ride on the grass and it flowers behind you. It stays'); this.save(); } if (this.dirty > 0 && (this.t1 += dt) > 6) { this.t1 = 0; this.save(); }
  }
}
const C0 = new THREE.Color();
