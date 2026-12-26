import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { carBody } from './vehicles.js';
import { Splats } from './fx.js';

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = k => k * k * (3 - 2 * k), V = (x, y, z) => new THREE.Vector3(x, y, z), UPV = V(0, 1, 0);
const INK = ['#ff4fa0', '#f4ef2a', '#39d98a', '#ff7a1a', '#4fc3f7', '#9d5cf0'];
export const CAR = [759.9, 4.6, -0.485], PLANK = [813.2, -236, -1.67], SEEN = 'bogota-skate-seen';
const tint = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const tag = (kit, n, t) => { for (let i = n; i < kit.rails.length; i++) kit.rails[i].tag = t; };

export function layScenes(kit, { H }) {
  const was = kit.layer; kit.layer = 'scenes'; let n = kit.rails.length;
  const [cx, cy, ca] = CAR, F = kit.onStreet(cx, cy, ca, 3.7, 1.6); carBody(F, '#4d7f93', { roof: '#e8dfc4', as: null }); F.solid(0, 0, 3.75, 1.62); tag(kit, n, 'mariposas'); kit.zone(cx, cy, 6.4, 4.4, ca);
  for (const [f, u, r, l, h, w] of [[1.0, 0.8, 0.3, 0.5, 0.02, 0.4], [-1.3, 0.93, -0.72, 0.3, 0.05, 0.1]]) F.box(f, u, r, l, h, w, '#8a5a3c', { grad: 0 });      // rust
  for (const s of [-1, 1]) F.box(-0.68, 0.38, s * 0.803, 0.62, 0.48, 0.01, '#0d0f10', { grad: 0 });
  n = kit.rails.length; const [px, py, pa] = PLANK, L = 6.4; let z = -1e9; for (let f = -L / 2; f <= L / 2; f += 0.8) z = Math.max(z, H(px + Math.cos(pa) * f, py + Math.sin(pa) * f)); const P = kit.frame(px, py, z, pa), T = 0.56;
  P.box(0, T - 0.05, 0, L, 0.05, 0.34, '#b98a54', { mat: 'wood' }); for (const f of [-2.7, 2.7]) for (const s of [-1, 1]) for (const q of [-1, 1]) { const a = P.P(f, T - 0.05, s * 0.1), b = P.P(f + q * 0.28, 0, s * 0.3); kit.rod(...a, b[0], b[1], H(b[0], b[1]), 0.028, '#7a5634', 'wood'); }
  P.deck(-L / 2, L / 2, T, 0.34); tag(kit, n, 'pintura'); kit.zone(px, py, L + 2, 2.4, pa); kit.layer = was; return { car: F, plank: P, T, L };
}

const HUB = V(0, 0.46, 0), SEAT = V(0, 1.0, 0), DIR = V(0.66, 0, 0.751), AXLE = V(0.751, 0, -0.66), R = 0.36;
const LEG = { l: { hip: V(-0.082, 1.253, -0.086), knee: V(-0.137, 0.88, 0.277), ank: V(-0.15, 0.40, 0.09), ped: V(-0.135, 0.31, 0.12) }, r: { hip: V(0.05, 1.227, -0.066), knee: V(0.377, 1.05, 0.155), ank: V(0.12, 0.70, -0.15), ped: V(0.135, 0.61, -0.12) } };
const ARM = { l: { el: V(-0.49, 1.593, 0.025), hand: V(-0.68, 1.95, 0.32) }, r: { el: V(0.494, 1.78, 0.025), hand: V(0.68, 2.15, 0.32) } };
export const SMALL = 0.72;
export class Juggler {
  constructor(mesh, place) {
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry, P = g.attributes.position, n = P.count, ids = new Int32Array(n), key = new Map(), par = [], f = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
    for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 1000)},${Math.round(P.getY(i) * 1000)},${Math.round(P.getZ(i) * 1000)}`; let v = key.get(k); if (v === undefined) { v = par.length; par.push(v); key.set(k, v); } ids[i] = v; } for (let i = 0; i < n; i += 3) { par[f(ids[i])] = f(ids[i + 1]); par[f(ids[i + 1])] = f(ids[i + 2]); }
    const parts = new Map(); for (let i = 0; i < n; i++) { const k = f(ids[i]); if (!parts.has(k)) parts.set(k, []); parts.get(k).push(i); }
    const B = {}, put = (b, q) => (B[b] || (B[b] = [])).push(...q); let club = 0;
    for (const q of parts.values()) {
      const lo = V(9, 9, 9), hi = V(-9, -9, -9), v = V(0, 0, 0); for (const i of q) { v.fromBufferAttribute(P, i); lo.min(v); hi.max(v); } const c = lo.clone().add(hi).multiplyScalar(0.5), s = hi.clone().sub(lo), ax = Math.abs(c.x);
      const at = (a, m = 0.3) => c.distanceTo(a) < m, name = hi.y < 0.13 ? 'base' : c.y > 2.24 && s.y > 0.2 && ax + Math.abs(c.y - 2.4) * 0 > 0.15 && s.x < 0.6 && !(ax < 0.16 && lo.y < 2.2) ? 'club' + club++ : c.y > 1.855 && ax < 0.32 ? 'head' : ax > 0.53 && c.y > 1.6 ? (c.x < 0 ? 'foreL' : 'foreR') : ax > 0.27 && c.y > 1.52 ? (c.x < 0 ? 'upL' : 'upR') : c.y > 1.32 ? 'torso'
        : at(V(-0.11, 1.05, 0.08), 0.13) && s.y > 0.4 ? 'thL' : at(V(0.2, 1.14, 0.035), 0.13) && s.x > 0.3 ? 'thR' : at(V(-0.15, 0.63, 0.17), 0.12) && s.y > 0.45 ? 'shL' : at(V(0.24, 0.86, 0), 0.12) && s.y > 0.4 && s.x > 0.25 ? 'shR'
          : c.y > 0.95 ? 'torso' : at(V(0, 0.87, 0), 0.05) || (s.y > 0.38 && s.x < 0.09) ? 'fork' : at(LEG.l.ped, 0.05) || at(V(-0.12, 0.38, 0.14), 0.07) ? 'footL' : at(LEG.r.ped, 0.05) || at(V(0.155, 0.68, -0.1), 0.07) ? 'footR' : 'wheel'; put(name, q);
    }
    this.root = new THREE.Group(); this.lean = new THREE.Group(); this.root.add(this.lean); this.b = {}; this.clubs = [];
    for (const k in B) { const o = new THREE.BufferGeometry(); for (const a in g.attributes) { const A = g.attributes[a], T = new A.array.constructor(B[k].length * A.itemSize); B[k].forEach((i, j) => { for (let c = 0; c < A.itemSize; c++) T[j * A.itemSize + c] = A.array[i * A.itemSize + c]; }); o.setAttribute(a, new THREE.BufferAttribute(T, A.itemSize, A.normalized)); } o.computeBoundingSphere(); const m = new THREE.Mesh(o, mesh.material); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; this.b[k] = m; if (k !== 'base') this.lean.add(m); if (k.startsWith('club')) this.clubs.push(this.axis(m)); }
    this.base = this.b.base; place.decompose(this.root.position, this.root.quaternion, this.root.scale); this.size = 1; this.s0 = this.root.scale.clone(); this.p0 = this.root.position.clone(); this.a0 = new THREE.Euler().setFromQuaternion(this.root.quaternion, 'YXZ').y; this.stand = new THREE.Group(); if (this.base) { this.stand.add(this.base); this.base.matrix.identity(); } this.stand.position.copy(this.p0); this.stand.quaternion.copy(this.root.quaternion);
    this.t = 0; this.roll = 0; this.k = 0; this.sh = 0; this.loose = null; this.tr = { uni: 0, kick: 0, splay: 0, high: 0, tip: 0, side: 0 };      // tr: the wheel spun under the seat, kicked out in front, legs off the pedals, clubs higher, leaning forward, leaning over
    this.M = new THREE.Matrix4(); this.N = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.Q2 = new THREE.Quaternion(); this.pose(0);
  }
  axis(m) {      // the long way through a club, and its middle
    const P = m.geometry.attributes.position, c = V(0, 0, 0), v = V(0, 0, 0), d = V(0.3, 1, 0.1); for (let i = 0; i < P.count; i++) c.add(v.fromBufferAttribute(P, i)); c.multiplyScalar(1 / P.count); for (let k = 0; k < 12; k++) { const e = V(0, 0, 0); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(c); e.addScaledVector(v, v.dot(d)); } d.copy(e.normalize()); } let up = 0, dn = 0; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).sub(c); const t = v.dot(d), w = v.addScaledVector(d, -t).length(); if (t > 0) up = Math.max(up, w); else dn = Math.max(dn, w); } if (dn > up) d.negate(); return { m, c, q0: new THREE.Quaternion().setFromUnitVectors(d, UPV) };
  }
  turn(b, pivot, q, to = pivot) { const m = this.b[b]; if (!m) return; m.matrix.compose(to, q, V(1, 1, 1)).multiply(this.N.makeTranslation(-pivot.x, -pivot.y, -pivot.z)); m.matrixWorldNeedsUpdate = true; }
  pose(k) {
    const { Q, Q2 } = this, t = this.t, a = this.roll, off = V(0, 0, 0), T = this.tr, U = T.uni || T.kick ? new THREE.Matrix4().makeTranslation(0, SEAT.y, 0).multiply(this.M.makeRotationAxis(AXLE, -T.kick)).multiply(this.M.makeTranslation(0, -SEAT.y, 0)).multiply(this.M.makeRotationY(T.uni)) : null; Q.setFromAxisAngle(AXLE, a); this.turn('wheel', HUB, Q);
    for (const n of ['torso', 'upL', 'upR']) { const m = this.b[n]; if (m) { m.matrix.identity(); m.matrixWorldNeedsUpdate = true; } } for (const n of ['fork', 'wheel']) { const m = this.b[n]; if (!m) continue; if (n === 'fork') m.matrix.identity(); if (U) m.matrix.premultiply(U); m.matrixWorldNeedsUpdate = true; }
    for (const s of ['l', 'r']) { const L = LEG[s], C = s === 'l' ? 'L' : 'R'; off.copy(L.ped).sub(HUB).applyQuaternion(Q).add(HUB); if (U) off.applyMatrix4(U); if (T.splay > 0) off.lerp(V(0, 0.62, 0).addScaledVector(AXLE, s === 'l' ? -0.46 : 0.46).addScaledVector(DIR, 0.12), T.splay); off.sub(L.ped); this.turn('foot' + C, L.ped, Q2.identity(), L.ped.clone().add(off));
      const ank = L.ank.clone().add(off), l1 = L.hip.distanceTo(L.knee), l2 = L.knee.distanceTo(L.ank), d = ank.clone().sub(L.hip), D = Math.min(d.length(), (l1 + l2) * 0.999), u = d.normalize(), x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pole = L.knee.clone().sub(L.hip); pole.addScaledVector(u, -pole.dot(u)).normalize(); const knee = L.hip.clone().addScaledVector(u, x).addScaledVector(pole, h);
      this.turn('th' + C, L.hip, new THREE.Quaternion().setFromUnitVectors(L.knee.clone().sub(L.hip).normalize(), knee.clone().sub(L.hip).normalize())); this.turn('sh' + C, L.knee, new THREE.Quaternion().setFromUnitVectors(L.ank.clone().sub(L.knee).normalize(), ank.clone().sub(knee).normalize()), knee); }
    const w = Math.sin(t * 6.7), hand = {}; for (const s of ['l', 'r']) { const A = ARM[s], C = s === 'l' ? 'L' : 'R', e = k * 0.3 * Math.sin(t * TAU / 0.9 + (s === 'l' ? 0 : Math.PI)); this.turn('fore' + C, A.el, Q2.setFromAxisAngle(V(1, 0, 0), -e)); hand[s] = A.hand.clone().sub(A.el).applyQuaternion(Q2).add(A.el); }
    this.turn('head', V(-0.02, 1.84, -0.02), Q2.setFromEuler(new THREE.Euler(k * (-0.12 + 0.05 * w), k * 0.35 * Math.sin(t * 0.9), k * 0.06 * Math.sin(t * 3.3))));
    this.clubs.forEach((c, i) => { const T = 1.8, u = ((t + i * T / 3) / T % 1 + 1) % 1, half = u < 0.5 ? 0 : 1, v = (u * 2) % 1, from = half ? hand.r : hand.l, to = half ? hand.l : hand.r, fly = 0.76, p = V(0, 0, 0); let spin = 0; if (v < fly) { const q = v / fly; p.lerpVectors(from, to, q); p.y += 4 * (0.95 + 0.9 * this.tr.high) * q * (1 - q) + 0.12; p.z += 0.06; spin = q * TAU; } else { const q = (v - fly) / (1 - fly); p.copy(to); p.y += 0.12 - 0.16 * Math.sin(Math.PI * q); }
      const m = c.m, q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), (half ? 1 : -1) * spin).multiply(c.q0), e = ease(k), P = c.c.clone().lerp(p, e); q.copy(new THREE.Quaternion().slerp(q, e)); m.matrix.compose(P, q, V(1, 1, 1)).multiply(this.N.makeTranslation(-c.c.x, -c.c.y, -c.c.z)); m.matrixWorldNeedsUpdate = true; });
    this.lean.rotation.set(k * 0.035 * Math.sin(t * 5.1) + this.sh * (Math.random() - 0.5) * 0.08, 0, k * 0.06 * Math.sin(t * 2.6) + this.sh * (Math.random() - 0.5) * 0.08); if (T.tip) this.lean.quaternion.multiply(Q2.setFromAxisAngle(AXLE, T.tip)); if (T.side) this.lean.quaternion.premultiply(Q2.setFromAxisAngle(DIR, T.side));
  }
  burst(v, floor) {
    this.root.updateMatrixWorld(true); const y0 = this.root.position.y, r = k => (Math.random() - 0.5) * k; this.loose = { back: 0, floor, at: this.root.position.clone(), parts: Object.keys(this.b).filter(n => n !== 'base').map(n => { const m = this.b[n], c = m.geometry.boundingSphere.center.clone(), q = new THREE.Quaternion(), s = V(1, 1, 1), p = V(0, 0, 0); m.updateWorldMatrix(true, false); m.matrixWorld.decompose(p, q, s); p.copy(c).applyMatrix4(m.matrixWorld); const h = clamp((p.y - y0) / 2); return { m, c, p, q, s, v: V(v.x * 0.22 * h + r(3), Math.max(0, v.y) * 0.3 + 1 + Math.random() * 2.4, v.z * 0.22 * h + r(3)), w: V(r(16), r(10), r(16)), r: n === 'wheel' ? 0.09 : 0.06 }; }) };
  }
  scatter(dt, gather, clack) {      // after pose(): that is where every part wants to be
    const L = this.loose; if (!L) return; if (gather) L.back = Math.min(1, L.back + dt / 0.55); this.root.updateMatrixWorld(true); const I = new THREE.Matrix4().copy(this.lean.matrixWorld).invert(), W = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(0, 0, 0), s = V(1, 1, 1), w = V(0, 0, 0), e = ease(L.back), mx = (this.root.position.x - L.at.x) * 0.94, mz = (this.root.position.z - L.at.z) * 0.94; L.at.copy(this.root.position); let hits = 0;      // m: how far he slid on since the last picture. His pieces slide with him
    for (const o of L.parts) {
      if (!L.back) { o.v.y -= 16 * dt; o.p.addScaledVector(o.v, dt); o.p.x += mx; o.p.z += mz; const f = L.floor(o.p.x, -o.p.z) + o.r; if (o.p.y < f) { if (o.v.y < -1.5) hits++; o.p.y = f; o.v.y *= -0.36; o.v.x *= 0.62; o.v.z *= 0.62; o.w.multiplyScalar(0.55); } const n = o.w.length(); if (n > 0.01) o.q.premultiply(q.setFromAxisAngle(w.copy(o.w).divideScalar(n), n * dt)); }
      W.copy(this.lean.matrixWorld).multiply(o.m.matrix); const to = w.copy(o.c).applyMatrix4(W).clone(); W.decompose(p, q, s); if (e) q.copy(new THREE.Quaternion().slerpQuaternions(o.q, q, e)); else q.copy(o.q);
      const at = o.p.clone(); if (e) { at.lerp(to, e); at.y += 0.35 * Math.sin(Math.PI * e); } o.m.matrix.compose(at, q, o.s).multiply(this.N.makeTranslation(-o.c.x, -o.c.y, -o.c.z)).premultiply(I); o.m.matrixWorldNeedsUpdate = true;
    }
    if (hits && clack) clack(hits); if (L.back >= 1) this.loose = null;
  }
  fit(s) { this.size = s; this.root.scale.copy(this.s0).multiplyScalar(s); }
  at(x, y, z, th, v, dt) { this.t += dt; this.roll += v * dt / R / this.size; this.root.position.set(x, z + 0.1 * (1 - this.size), -y); const w = th + 0.85, q = this.Q2.setFromAxisAngle(UPV, w); this.root.quaternion.slerp(q, Math.min(1, dt * 7)); this.pose(this.k); }
}

export class Scenes {
  constructor(o) { Object.assign(this, o); this.group = new THREE.Group(); this.t = 0; this.seen = new Set(this.store.getJSON(SEEN) || []); this.wheels = 0; this.drip = []; this.carInit(); this.plankInit(); this.jug = null; this.hat = null; this.mode = 'statue'; this.hatInit(); }
  first(id) { if (this.seen.has(id)) return false; this.seen.add(id); this.store.setJSON(SEEN, [...this.seen]); return true; }

  carInit() {
    const F = this.lay.car, n = this.LOW ? 60 : 320, B = this.barrio.bfM; this.car = { x: CAR[0], y: CAR[1], a: CAR[2], T: 0, open: 0, wait: 0, F }; this.fl = B.map(b => { const o = new THREE.InstancedMesh(b.geometry, b.material, n); o.frustumCulled = false; this.group.add(o); return o; });
    const r = (a, b) => a + (b - a) * Math.random(), M4 = new THREE.Matrix4(); this.bf = Array.from({ length: n }, (_, i) => {      // where each of them sits: on the glass, the roof, the bonnet, the sill
      const k = i % 6, s = i % 2 ? 1 : -1, p = k < 2 ? [r(-1.1, 0.3), 1.47, r(-0.6, 0.6)] : k === 2 ? [r(1.0, 1.7), 0.86, r(-0.6, 0.6)] : k === 3 ? [r(-1.5, 0.7), r(0.98, 1.28), s * 0.735] : k === 4 ? [0.72 - r(0, 0.24), 1.1 + r(-0.12, 0.12), r(-0.6, 0.6)] : [-1.44 - r(-0.1, 0.12), 1.14 + r(-0.15, 0.15), r(-0.5, 0.5)], w = F.P(...p), q = new THREE.Quaternion(); if (k === 3) q.setFromEuler(new THREE.Euler(0, CAR[2], 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(s * 1.35, 0, 0))); else if (k > 3) q.setFromEuler(new THREE.Euler(0, CAR[2], (k === 4 ? -0.75 : 0.75), 'YXZ')); q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r(0, TAU), 0)));
      return { home: V(w[0], w[2], -w[1]), q, sit: i < n * 0.5, t0: r(0, 2.6), a: r(0, TAU), h: r(3, 11), r: r(1.5, 7), w: r(0.8, 1.9) * (i % 3 ? 1 : -1), f: r(8, 14), ph: r(0, 9), side: i % 3 }; });
    const G = [], col = '#4d7f93', mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }); this.flaps = [-1, 1].map(s => { const g = new THREE.Group(), m = new THREE.Mesh(mergeGeometries([tint(new THREE.BoxGeometry(0.64, 0.5, 0.03).translate(-0.32, 0.61, 0), col), tint(new THREE.BoxGeometry(0.13, 0.03, 0.03).translate(-0.12, 0.74, s * 0.03), '#1b1b1c')]), mat); m.castShadow = true; g.add(m); const h = F.P(-0.36, 0, s * 0.815); g.position.set(h[0], h[2], -h[1]); this.group.add(g); return { g, s }; });
    const gl = new THREE.MeshStandardMaterial({ color: '#26383f', roughness: 0.15, metalness: 0.2 }); { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.03, 1.3).translate(-0.36, 0, 0), gl), h = F.P(-1.2, 1.41, 0); m.castShadow = true; g.add(m); g.position.set(h[0], h[2], -h[1]); this.group.add(g); this.hatch = g; }
    this.carSet(0); this.carFly(0);
  }
  dress(o) {
    if (!o['old-car']) return; const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2), show = q => { q.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return q; }, own = q => show(q.clone(true)); if (this.group.parent) this.group.parent.traverse(q => { if (q.userData.layer === 'scenes') q.visible = false; }); for (const { g } of this.flaps) g.visible = false; this.hatch.visible = false;
    const car = new THREE.Group(); car.matrixAutoUpdate = false; car.matrix.copy(this.car.F.m).multiply(turn); car.add(own(o['old-car'])); const hang = n => { const q = own(o[n]); q.position.copy(o[n].userData.at); car.add(q); return q; }; this.hers = { car, l: hang('old-car-door-left'), r: hang('old-car-door-right'), t: hang('old-car-tailgate') }; this.group.add(car); car.updateMatrixWorld(true); this.carSet(this.car.open);
    const R = new THREE.Raycaster(), U = V(0, 0, 0).setFromMatrixColumn(this.car.F.m, 1).normalize(), S = V(0, 0, 0).setFromMatrixColumn(this.car.F.m, 2).normalize(), at = V(0, 0, 0), dir = V(0, 0, 0); this.bf.forEach((b, i) => { const k = i % 6, s = i % 2 ? 1 : -1; if (k === 3) { dir.copy(S).multiplyScalar(-s); at.copy(b.home).addScaledVector(dir, -0.6); } else { dir.copy(U).negate(); at.copy(b.home).addScaledVector(U, 0.6); } R.set(at, dir); R.far = 1.2; const h = R.intersectObject(car, true)[0]; if (h) b.home.copy(h.point).addScaledVector(dir, -0.012); });
    const wings = ['wing-left', 'wing-right'].map(n => { let m = null; o[n].traverse(q => { if (q.isMesh) m = q; }); return m; }), put = L => L.forEach((q, i) => { if (wings[i]) { q.geometry = wings[i].geometry; q.material = wings[i].material; } }); put(this.fl); put(this.barrio.bfM);
    const P = this.lay.plank, T = this.lay.T, K = new THREE.Group(); K.matrixAutoUpdate = false; K.matrix.copy(P.m).multiply(turn); const board = own(o.plank); board.position.set(0, T - 0.05, 0); K.add(board); for (const f of [-2.24, 2.24]) { const q = own(o.trestle), w = P.P(f, 0, 0), h = T - 0.05 + w[2] - this.H(w[0], w[1]); q.position.set(0, T - 0.05 - h, f); q.scale.set(1, h / 0.51, 1); K.add(q); } this.group.add(K);
    ['pink', 'yellow', 'green', 'orange', 'blue', 'violet'].forEach((n, i) => { const g = this.pots[i].g, q = own(o['pot-' + n]); g.clear(); q.rotation.y = i * 1.3; g.add(q); });
  }
  carSet(k) { if (this.hers) { this.hers.l.rotation.y = -1.15 * k; this.hers.r.rotation.y = 1.15 * k; this.hers.t.rotation.x = 1.45 * k; return; } for (const { g, s } of this.flaps) g.rotation.set(0, CAR[2] - s * 1.15 * k, 0); this.hatch.rotation.set(0, CAR[2], 0.78 - 1.35 * k, 'YXZ'); }
  carFly(dt) {
    const C = this.car, t = this.t, M = new THREE.Matrix4(), W = new THREE.Matrix4(), Z = V(1, 1, 1), p = V(0, 0, 0), e = new THREE.Euler(), q = new THREE.Quaternion(), F = C.F; let n = 0;
    const door = this.door || (this.door = [F.P(-0.7, 0.7, 1.1), F.P(-0.7, 0.7, -1.1), F.P(-2.0, 1.2, 0)].map(v => V(v[0], v[2], -v[1])));
    for (const b of this.bf) { let wing, k = 1; const T = C.T > 0 ? C.T - b.t0 : -1;
      if (C.T > 0 && T > 0) { const u = Math.min(1, T / 1.1), D = door[b.side], ang = b.a + T * b.w, rad = b.r * ease(Math.min(1, T / 4)), up = b.h * ease(Math.min(1, T / 5.5)); k = clamp((14 - T) / 2.5); if (k <= 0) continue; p.set(C.x + Math.cos(ang) * rad, D.y + up + 0.25 * Math.sin(t * 4 + b.ph), -C.y + Math.sin(ang) * rad); p.lerpVectors(b.sit && T < 0.4 ? b.home : D, p, ease(u)); q.setFromEuler(e.set(-0.35, -ang + (b.w > 0 ? 0 : Math.PI), 0, 'YXZ')); wing = 0.35 + 0.95 * Math.abs(Math.sin(t * b.f + b.ph)); }
      else { if (!b.sit || (C.T > 0 && T <= 0 && C.T > 2.6)) continue; k = C.T > 0 ? 1 : 1 - C.wait; if (k <= 0.02) continue; p.copy(b.home); q.copy(b.q); wing = 0.25 + 1.05 * Math.pow(0.5 + 0.5 * Math.sin(t * (0.9 + b.f * 0.06) + b.ph), 3) + (C.buzz ? 0.6 * Math.abs(Math.sin(t * 22 + b.ph)) : 0); }
      M.compose(p, q, Z.setScalar(k * 0.95)); [1, -1].forEach((s, w) => this.fl[w].setMatrixAt(n, W.makeRotationZ(s * wing).premultiply(M))); n++; }
    for (const f of this.fl) { f.count = n; f.instanceMatrix.needsUpdate = true; }
  }
  carGo(film) {
    const C = this.car, F = C.F; if (C.T > 0 || C.wait > 0) return; this.barrio.find('mariposas'); const go = () => { C.T = 0.01; this.sfx.door ? this.sfx.door() : this.sfx.clack(5); this.sfx.crash(0.25); this.barrio.flock = 45; };
    if (!film) { go(); this.flash('¡Mariposas!', false, 'You woke them up. They like whoever dances on their roof'); return; }
    const at = (f, u, r) => F.P(f, u, r); C.buzz = 1; const L = at(-0.6, 0.9, 0);
    this.show([
      { T: 2.0, each: () => { this.shake(0.1); if (Math.random() < 0.12) this.sfx.clack(2); }, cam: k => [at(-1.75 + 0.35 * k, 1.2, -2.45 + 0.3 * k), at(-0.8 + 0.1 * k, 0.98, -0.4), 42] },
      { T: 3.4, go: () => { C.buzz = 0; go(); this.shake(0.5); }, title: 'Mariposas', sub: 'They moved in the day she left. Nobody had knocked since.', cam: k => { const e = ease(k); return [at(-3.5 - 1.5 * e, 1.05 + 0.75 * e, -2.0 - 1.3 * e), [L[0], L[1], L[2] + 0.1 + 1.5 * e], 52]; } },
      { T: 3.2, cam: k => { const e = ease(k); return [at(3.6 + 1.6 * e, 1.0 + 1.6 * e, -2.4 - 2.2 * e), [L[0], L[1], L[2] + 0.7 + 1.8 * e], 58]; } },
    ], () => { C.buzz = 0; if (!(C.T > 0)) go(); this.done && this.done('carro'); });
  }
  carStep(dt) {
    const C = this.car; if (C.T > 0) { C.T += dt; if (C.T > 18) { C.T = 0; C.wait = 1; } } else if (C.wait > 0 && (C.rest = (C.rest || 0) + dt) > 50) C.wait = Math.max(0, C.wait - dt / 5); if (!C.wait) C.rest = 0; const want = C.T > 0 || C.wait > 0.5 ? 1 : 0; C.open += (want - C.open) * Math.min(1, dt * (want ? 11 : 2)); this.carSet(C.open + (C.T > 0 && C.T < 1.2 ? 0.12 * Math.sin(C.T * 22) * (1.2 - C.T) : 0) + (C.buzz ? 0.05 * Math.random() : 0));
    if (Math.hypot((this.eye || this.S).x - C.x, (this.eye || this.S).y - C.y) < 75 || C.T > 0) this.carFly(dt); else for (const f of this.fl) f.count = 0;
  }

  plankInit() {
    const P = this.lay.plank, T = this.lay.T, body = new THREE.CylinderGeometry(0.095, 0.085, 0.19, 14).translate(0, 0.095, 0); this.pots = INK.map((c, i) => { const g = new THREE.Group(), m = new THREE.Mesh(mergeGeometries([tint(body.clone(), '#c9cbc6'), tint(new THREE.CylinderGeometry(0.088, 0.088, 0.012, 14).translate(0, 0.188, 0), c), tint(new THREE.CylinderGeometry(0.0965, 0.092, 0.07, 14).translate(0, 0.12, 0), c), tint(new THREE.TorusGeometry(0.1, 0.006, 5, 14, Math.PI).translate(0, 0.17, 0), '#6c6f70')]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.1 })), f = -2.3 + i * 0.92, p = P.P(f, T, i % 2 ? 0.07 : -0.06); m.castShadow = true; g.add(m); g.position.set(p[0], p[2], -p[1]); this.group.add(g); return { g, c: new THREE.Color(c), f, p, st: 0, v: V(0, 0, 0), T: 0 }; }); this.plk = { T: 0, wait: 0 }; this.splats = new Splats(this.LOW ? 14 : 60); this.group.add(this.splats.group);
  }
  plankHit(film) {
    const K = this.plk; if (K.T > 0 || K.wait > 0) return; K.T = 11; this.wheels = 26; const S = this.S, u = Math.sign(S.grind ? S.grind.dir || 1 : 1), C = this.lay.plank, c0 = C.P(0, 1, 0), pots = [...this.pots].sort((a, b) => Math.hypot(a.p[0] - S.x, a.p[1] - S.y) - Math.hypot(b.p[0] - S.x, b.p[1] - S.y)); pots.forEach((q, i) => { q.st = 1; q.T = 0.05 + i * 0.13; });
    if (!film) return void this.flash('¡Llueve pintura!', false, 'Those were Mona’s pots. Your wheels are full of it');
    const room = r => { let n = 0; for (const f of [-6, -3, 0.5]) for (let d = 0.8; d < 8; d += 0.6) { const p = C.P(f, 0.4, r * d); if (this.solid(p[0], p[1]) || this.ground(p[0], p[1]).roof >= 0) break; n++; } return n; }, s = room(1) >= room(-1) ? 1 : -1;      // the camera on the open side
    this.show([
      { T: 1.5, each: dt => this.shake(0.12), cam: k => [C.P(-3.9 + 1.2 * k, 1.0, s * 2.6), C.P(-0.6 + 1.2 * k, 0.8 + 0.8 * k, 0), 48] },
      { T: 2.2, cam: k => [C.P(0.5, 0.5, s * 4.2), [c0[0], c0[1], c0[2] + 2 + 7 * ease(Math.min(1, k * 1.5))], 66] },
      { T: 3.2, title: 'Llueve pintura', sub: 'Mona left her pots on that plank. She was going to do the whole house.', cam: k => [C.P(-6.5 + k, 2.4 + 0.6 * k, s * 6.5), [c0[0], c0[1], c0[2] + 2.4 - 1.2 * k], 58] },
    ], () => {});
  }
  plankStep(dt) {
    const K = this.plk, D = this.dust; this.splats.update(dt); if (this.wheels > 0) this.wheels -= dt; if (K.T > 0 && (K.T -= dt) <= 0) K.wait = 35; if (K.wait > 0 && (K.wait -= dt) <= 0) for (const q of this.pots) { q.st = 0; q.g.visible = true; q.g.position.set(q.p[0], q.p[2], -q.p[1]); q.g.rotation.set(0, 0, 0); q.g.scale.setScalar(1); }
    for (const q of this.pots) { const o = q.g.position; if (q.st === 1 && (q.T -= dt) <= 0) { q.st = 2; q.v.set((Math.random() - 0.5) * 2.4, 13 + Math.random() * 3.5, (Math.random() - 0.5) * 2.4); this.sfx.clack(3); this.sfx.splat(); for (let i = 0; i < 16; i++) { const a = Math.random() * TAU; D.emit(o.x, o.y + 0.2, o.z, Math.cos(a) * 1.6, 2 + Math.random() * 2, Math.sin(a) * 1.6, 0.7, 0.09, 0.05, q.c.r, q.c.g, q.c.b, 1, 6); } }
      if (q.st === 2) { q.v.y -= 16 * dt; o.addScaledVector(q.v, dt); q.g.rotation.x += dt * 13; q.g.rotation.z += dt * 7; for (let i = dt * 90; i > Math.random(); i--) D.emit(o.x, o.y, o.z, (Math.random() - 0.5), -0.6, (Math.random() - 0.5), 1, 0.12, 0.04, q.c.r, q.c.g, q.c.b, 1, 6);
        if (q.v.y < 0.6) { q.st = 3; q.g.visible = false; q.rain = 5.2; this.sfx.splat(); this.sfx.pop && this.sfx.pop(); for (let i = 0; i < (this.LOW ? 30 : 90); i++) { const a = Math.random() * TAU, b = Math.acos(2 * Math.random() - 1), v = 2.5 + Math.random() * 4; D.emit(o.x, o.y, o.z, Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v, 1.5, 0.2, 0.08, q.c.r, q.c.g, q.c.b, 1, 5); } } }
      else if (q.st === 3 && q.rain > 0) { q.rain -= dt; for (let i = dt * (this.LOW ? 14 : 70); i > Math.random(); i--) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * 7.5, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, g = this.ground(x, -z).z; D.emit(x, Math.min(o.y, g + 9), z, 0, -5 - Math.random() * 3, 0, 1.3, 0.26, 0.24, q.c.r, q.c.g, q.c.b, 1, 0); if (Math.random() < 0.5) { const e = 0.15, h = (a, b) => this.ground(a, b).z, dx = h(x + e, -z) - h(x - e, -z), dy = h(x, -z + e) - h(x, -z - e); if (Math.abs(dx) + Math.abs(dy) < 0.3) this.splats.add(x, g + 0.012, z, V(-dx, 2 * e, dy).normalize(), 0.3 + Math.random() * 0.55, q.c, 34 + Math.random() * 6); } } } }
  }

  hatInit() {
    const K = this.square && this.square.kinds.find(k => k.P[0] && k.P[0].name === 'juggler-statue'), A = this.arc; if (!A) return; this.kind = K || null; const s0 = 0.75, [x, y] = A.at(s0), z = A.TOP + 0.14 + 2.5; this.st = { x, y, z: A.TOP, s: s0 }; this.hat = { x, y, z, hat: true }; this.awake = !!this.woke(); if (this.awake) { this.rise(); this.jug.k = 1; this.jug.fit(SMALL); this.mode = 'square'; } else this.POSTS.push(this.hat);
  }
  rise() { const K = this.kind; if (this.jug || !K) return; this.jug = new Juggler(K.meshes[0], K.P[0].m); K.P.length = 0; this.square.at = [1e9, 1e9]; for (const m of K.meshes) { m.count = 0; m.visible = false; } this.group.add(this.jug.root, this.jug.stand); this.lampify(this.group); this.pos = { s: this.st.s, dir: 1, v: 0, turn: 0 }; }
  flakes(n) { const o = this.jug.root.position; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, h = 0.3 + Math.random() * 2.2, r = 0.25 + Math.random() * 0.25, c = Math.random() < 0.5 ? [0.16, 0.5, 0.42] : [0.55, 0.34, 0.16]; this.dust.emit(o.x + Math.cos(a) * r, o.y + h, o.z + Math.sin(a) * r, Math.cos(a) * 1.6, 0.6 + Math.random() * 1.6, Math.sin(a) * 1.6, 1.4, 0.07, 0.05, ...c, 1, 7); } }
  wake() {
    if (this.awake || !this.kind) return; const { S, arc: A, st } = this, i = this.POSTS.indexOf(this.hat); if (i >= 0) this.POSTS.splice(i, 1); this.awake = true; this.rise(); const J = this.jug; this.mode = 'film'; S.post = null; const N = this.spot, gz = (x, y) => this.ground(x, y).z; this.place(...N);
    const c = [st.x, st.y, st.z + 1.6], side = (r, a, u) => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2] + u], a0 = Math.atan2(this.fountain[1] - st.y, this.fountain[0] - st.x);
    const s0 = st.s, s1 = 7.6, [ex, ey] = A.at(s1, -0.35), [lx, ly] = A.at(8.6, -7), lz = gz(lx, ly), a1 = Math.atan2(ly - N[1], lx - N[0]), Q = [N[0] + Math.cos(a1) * 1.9, N[1] + Math.sin(a1) * 1.9], RUN = 2.7, VZ = 4.2, FALL = (VZ + Math.sqrt(VZ * VZ + 19.6 * (A.TOP - lz))) / 9.8, ROLL = 2.2; let T = 0, down = false, px = st.x, py = st.y, th = 0;
    const where = t => { if (t < RUN) { const k = t / RUN, s = s0 + (s1 - s0) * k * k * (1.7 - 0.7 * k), o = -0.35 * ease(clamp((k - 0.8) / 0.2)); return [...A.at(s, o), A.TOP]; } t -= RUN; if (t < FALL) { const k = t / FALL; return [ex + (lx - ex) * k, ey + (ly - ey) * k, A.TOP + VZ * t - 4.9 * t * t]; } const k = clamp((t - FALL) / ROLL), e = 1 - (1 - k) * (1 - k), x = lx + (Q[0] - lx) * e, y = ly + (Q[1] - ly) * e; return [x, y, gz(x, y)]; };
    const act = dt => { dt *= T < RUN ? 1 : T < RUN + FALL * 0.5 ? 0.5 : T < RUN + FALL ? 0.75 : 1; T += dt;      // the first half of the leap at half speed
      const [x, y, z] = where(T), d = Math.hypot(x - px, y - py), t = T - RUN, fly = t > 0 && t < FALL, R = J.tr; if (d > 0.002) th = Math.atan2(y - py, x - px); px = x; py = y;
      if (fly) { const u = ease(clamp((t / FALL - 0.12) / 0.7)); R.uni = u * TAU * 2; R.splay = Math.sin(Math.PI * u); R.high = Math.min(1, R.high + dt * 4); } else { R.uni = R.splay = 0; R.high = Math.max(t > FALL + ROLL ? 0.5 : 0, R.high - dt * 0.8); }
      if (t > FALL) J.fit(1 + (SMALL - 1) * ease(clamp((t - FALL) / 0.3)));      // thirty years of crust come off him, and he is as big as he always was
      if (t >= FALL && !down) { down = true; for (let i = 0; i < 90; i++) { const a = Math.random() * TAU, h = Math.random() * 2.3, v = 1.5 + Math.random() * 3, g = i % 3 === 0; this.dust.emit(x + Math.cos(a) * 0.3, z + 0.1 + h, -y + Math.sin(a) * 0.3, Math.cos(a) * v, 0.5 + Math.random() * 2.5, Math.sin(a) * v, 1.1, 0.07, 0.03, g ? 0.2 : 0.34, g ? 0.5 : 0.22, g ? 0.42 : 0.1, 1, 0.8); } this.shake(0.7); this.sfx.crash(0.35); this.sfx.bell(1); this.sfx.land && this.sfx.land(14); for (let i = 0; i < 60; i++) { const a = Math.random() * TAU; this.dust.emit(x, z + 0.05, -y, Math.cos(a) * 3.2, 0.4 + Math.random(), Math.sin(a) * 3.2, 0.9, 0.1, 0.3, 0.62, 0.56, 0.5, 0.5, 3); } }
      const b = t - FALL - ROLL; R.tip = down ? 0.3 * Math.exp(-(t - FALL) * 5) + (b > 0 ? 0.42 * Math.sin(Math.PI * clamp(b / 1.1)) : 0) : 0; J.at(x, y, z - 0.1, th, fly ? 2 : d / Math.max(dt, 1e-4), dt); };
    const end = () => { this.act = null; J.sh = 0; J.k = 1; Object.assign(J.tr, { uni: 0, kick: 0, splay: 0, high: 0, tip: 0, side: 0 }); this.store.set('bogota-skate-juggler', 1); if (this.mode === 'film') { this.mode = 'square'; this.onSwap(Q); } this.onWake(); };
    this.show([
      { T: 2.5, go: () => { J.sh = 0.2; }, each: (dt, t) => { J.sh = 0.2 + 0.8 * t / 2.5; if (Math.random() < dt * (4 + 14 * t)) { this.flakes(5); this.sfx.clack(4); } }, cam: k => [side(3.3 - 0.8 * k, a0 + 0.5 - 0.3 * k, -0.3 + 0.6 * k), [c[0], c[1], c[2] + 0.15 + 0.3 * k], 46] },
      { T: 2.3, go: () => { J.sh = 0; this.flakes(110); this.sfx.crash(0.5); this.sfx.bell(1); this.shake(0.6); }, each: (dt, t) => { J.k = clamp(t / 0.9); }, cam: k => [side(4.6, a0 + 0.15 + 0.5 * k, 0.3), [c[0], c[1], c[2] + 0.5], 50] },
      { T: RUN, title: 'El Malabarista', sub: 'Thirty years up there, waiting for somebody to ask him to dance.', go: () => { J.k = 1; J.sh = 0; this.act = act; this.sfx.fanfare(true); }, cam: k => { const p = where(T), q = A.at(clamp(s0 + 2.2 + 5.2 * k, 0, A.len), -4.7 + 0.8 * k); return [[q[0], q[1], A.TOP + 0.4 + 0.8 * k], [p[0], p[1], p[2] + 1.35], 52]; } },
      { T: FALL, cam: k => { const p = where(T), q = A.at(s1 - 1.9 + 0.5 * k, 0.75); return [[q[0], q[1], A.TOP + 1.5 + 1.1 * k], [p[0], p[1], p[2] + 1.0 - 0.3 * k], 56 + 6 * k]; } },
      { T: FALL * 0.5 / 0.75 + 0.75, cam: () => { const p = where(T), b = a1 + Math.PI - 0.75, m = [lx + Math.cos(b) * 3.7, ly + Math.sin(b) * 3.7]; return [[m[0], m[1], gz(...m) + 0.4], [p[0], p[1], p[2] + 1.05], 60]; } },
      { T: ROLL + 0.55, title: 'So that is his size', sub: 'Thirty years of rust, and it all came off at once.', cam: k => { const p = where(T), b = a1 + Math.PI + 0.42 - 0.12 * k; return [[N[0] + Math.cos(b) * 2.1, N[1] + Math.sin(b) * 2.1, gz(N[0], N[1]) + 1.45], [p[0], p[1], p[2] + 0.95], 50]; } },
      { T: 3.0, title: 'Your turn', sub: 'He knows every wall of this square, and has never seen the rest. Show him.', go: () => { this.act = null; Object.assign(J.tr, { uni: 0, splay: 0, tip: 0 }); this.mode = 'square'; this.onSwap(Q); }, cam: k => { const S = this.S, e = ease(k), b = S.th + Math.PI + 1.5 * (1 - e), r = 3.0 - 0.2 * e, z = gz(S.x, S.y); return [[S.x + Math.cos(b) * r, S.y + Math.sin(b) * r, z + 0.9 + 0.45 * e], [S.x + Math.cos(S.th) * 1.6 * e, S.y + Math.sin(S.th) * 1.6 * e, z + 0.95], 54]; } },
    ], end);
  }
  throwUp() { if (!this.arc) return 14; this.aim = { set: false }; return 17; }
  aimStep() {
    const q = this.aim, S = this.S, A = this.arc; if (!q) return; if ((!S.air && q.set) || S.grind || S.hook || S.wall || S.bailT > 0) { this.aim = null; return; } if (!S.air) return; const [x, y] = A.at(15), h = S.z - 0.1 - A.TOP;
    if (!q.set) { const t = S.vz / 16 + Math.sqrt(2 * Math.max(0.1, S.z - 0.1 + S.vz * S.vz / 32 - A.TOP) / 18); S.vx = (x - S.x) / t; S.vy = (y - S.y) / t; q.set = true; }
    else if (S.vz < 0 && h < 0.9 && h > -0.2) { const [u, v] = A.at(13.5), a = Math.atan2(v - S.y, u - S.x); S.vx = Math.cos(a) * 7; S.vy = Math.sin(a) * 7; S.th = a; this.aim = null; }
  }
  way() {
    const S = this.S, F = this.fountain, st = this.st, up = this.arc && S.z > this.arc.TOP - 0.6; if (S.post && this.hatOn()) return { k: 0.55 + 0.45 * Math.min(1, S.post.turn / TAU / 3), sub: `Spin! ${Math.floor(S.post.turn / TAU)} of 3 turns`, goal: null };
    if (up) return { k: 0.45, sub: 'Along to him, jump, and hold the grind key', goal: st }; return this.jet() > 0 ? { k: 0.25, sub: 'Now! Jump into the fountain', goal: { x: F[0], y: F[1] } } : { k: 0.05, sub: 'Twice round the fountain', goal: { x: F[0], y: F[1] } };
  }
  intro() {
    if (!this.first('juglar') || !this.arc) return; const F = this.fountain, A = this.arc, st = this.st, z = this.ground(F[0] + 2.6, F[1]).z, at = (s, o, u) => { const [x, y] = A.at(s, o); return [x, y, A.TOP + u]; }, c = [st.x, st.y, st.z + 1.6], a0 = Math.atan2(F[1] - st.y, F[0] - st.x);
    this.show([
      { T: 3.4, title: 'Twice round the fountain', sub: 'She winds herself up. Then jump in.', go: () => this.jet(3.2), cam: k => { const a = -2.2 + 1.5 * k; return [[F[0] + Math.cos(a) * 6.5, F[1] + Math.sin(a) * 6.5, z + 1.5], [F[0], F[1], z + 1.6 + 5.4 * ease(clamp(k * 1.5 - 0.4))], 60]; } },
      { T: 3.4, title: 'Along the arches', sub: 'She throws you up there. Grind all the way to him.', cam: k => [at(22 - 15 * k, -2.6 - k, 1.7), at(13 - 12 * k, 0, 0.6), 58] },
      { T: 3.4, title: 'Up on his hat, and spin', sub: 'Jump when you are close, and hold the grind key.', cam: k => { const a = a0 - 0.7 + 1.1 * k; return [[c[0] + Math.cos(a) * 4.6, c[1] + Math.sin(a) * 4.6, c[2] + 0.7], [c[0], c[1], c[2] + 0.35], 50]; } },
    ]);
  }
  jugStep(dt) {
    const J = this.jug, st = this.st, E = this.eye || this.S; if (!J) return; const M = this.mode, far = p => Math.hypot(E.x - p.x, E.y - p.y) > 140; J.stand.visible = !far(st); if (M === 'you') return; J.root.visible = M === 'square' ? !far({ x: this.spot[0], y: this.spot[1] }) : J.stand.visible; if (!J.root.visible) return;
    if (this.act) return this.act(dt); if (M !== 'square') { J.t += dt; J.pose(J.k); return; }
    const [x, y, th] = this.spot, w = J.t * 2.1, o = 0.16 * Math.sin(w), a = th + 0.25 * Math.sin(J.t * 0.5); J.tr.high += ((Math.sin(J.t * 0.35) > 0.6 ? 0.8 : 0) - J.tr.high) * Math.min(1, dt * 2); J.at(x + Math.cos(a) * o, y + Math.sin(a) * o, this.ground(x, y).z - 0.1, a, 0.16 * 2.1 * Math.cos(w), dt);      // on the spot, one push forward, one back
  }

  event(e) {
    if (e.t === 'grind') { const r = this.RAILS[e.i]; if (!r || this.busyFilm()) return; if (r.tag === 'mariposas') this.carGo(this.first('mariposas')); else if (r.tag === 'pintura') this.plankHit(this.first('pintura')); }
    if (e.t === 'pop' && !this.awake && this.hat && this.S.air) { const S = this.S, h = this.hat, d = Math.hypot(h.x - S.x, h.y - S.y), up = h.z - S.z + 0.1; if (d < 6.5 && d > 0.3 && up > 1.2 && up < 3.4 && S.z > this.arc.TOP - 0.3) { const vz = Math.sqrt(2 * 16 * (up + 0.55)), t = vz / 16 + Math.sqrt(1.1 / 18); S.vz = vz; S.vx = (h.x - S.x) / t; S.vy = (h.y - S.y) / t; S.gA = 1; S.th = Math.atan2(S.vy, S.vx); this.sfx.gush(0.2); } }
  }
  update(dt, playing) {
    this.t += dt; const S = this.S; this.aimStep(); this.carStep(dt); this.plankStep(dt); this.jugStep(dt);
    if (playing && !this.awake && S.post && this.hatOn() && S.post.turn >= 3 * TAU) this.wake();
    if (this.wheels > 0 && playing && !S.foot && !S.air && Math.abs(S.v) > 2) { const c = Math.cos(S.th), s = Math.sin(S.th), q = this.pots[Math.floor(this.t * 2.2) % 6].c; for (const o of [0.1, -0.1]) this.dust.emit(S.x - c * 0.35 - s * o, S.z - 0.06, -(S.y - s * 0.35 + c * o), 0, 0.02, 0, 2.6, 0.075, 0.09, q.r, q.g, q.b, 0.9, 30); }
  }
  hatOn() { const S = this.S, h = this.hat; return !!h && Math.hypot(S.x - h.x, S.y - h.y) < 0.2 && Math.abs(S.z - h.z) < 0.5; }
}
