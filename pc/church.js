import * as THREE from 'three';

const len = Math.hypot(0.516, 0.856), U = [0.516 / len, 0.856 / len], N = [U[1], -U[0]], F0 = [690.7, -109.8], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = k => k * k * (3 - 2 * k);
export const front = (s, o, z) => [F0[0] + U[0] * s + N[0] * o, F0[1] + U[1] * s + N[1] * o, z], along = (x, y) => { const dx = x - F0[0], dy = y - F0[1]; return [dx * U[0] + dy * U[1], dx * N[0] + dy * N[1]]; };
export const OUT = Math.atan2(N[1], N[0]);      // the way you look when you come out of the doors
const DOOR = { a: 3.82, b: 5.6, mid: 4.705, o: -0.43, z: 24.8 }, BELLS = [0.675, 1.735], REACH = 1.75;      // REACH: how high over the board a raised hand touches

export class Church {
  constructor(o) {
    Object.assign(this, o); this.group = new THREE.Group(); this.open = 0; this.want = 0; this.left = 0; this.cool = 0; this.T = 0; this.t = 0; this.on = 0; this.hint = 0; this.tries = 0; this.rings = 0; this.bells = []; this.leaves = [];
    const g = this.g = new THREE.Group(); g.position.set(F0[0], 0, -F0[1]); g.rotation.y = Math.atan2(U[1], U[0]); this.group.add(g); g.updateMatrixWorld(true);
    let m = null; if (this.house) this.house.traverse(q => { if (q.isMesh && q.name === 'h6448_3') m = q; }); this.real = !!m; if (m) this.cut(m); this.inside();
  }
  cut(m) {
    m.updateWorldMatrix(true, false); const G = m.geometry, A = G.attributes, I = Array.from(G.index.array), n = A.position.count, inv = this.g.matrixWorld.clone().invert().multiply(m.matrixWorld), nm = new THREE.Matrix3().getNormalMatrix(inv), P = new Float32Array(n * 3), Q = new Float32Array(n * 3), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(A.position, i).applyMatrix4(inv).toArray(P, i * 3); v.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize().toArray(Q, i * 3); }
    const up = Array.from({ length: n }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < I.length; i += 3) { up[root(I[i])] = root(I[i + 1]); up[root(I[i + 1])] = root(I[i + 2]); }
    const box = new Map(); for (let i = 0; i < n; i++) { const r = root(i); let b = box.get(r); if (!b) box.set(r, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], P[i * 3 + k]); b[k + 3] = Math.max(b[k + 3], P[i * 3 + k]); } }
    const kind = new Map(); for (const [r, b] of box) kind.set(r, b[1] > 29.7 && b[4] < 30.52 && b[2] > 0.05 && b[5] < 0.72 && b[3] < 2.1 && b[0] > 0.3 && b[3] - b[0] > 0.3 ? (b[3] < 1.2 ? 'b0' : 'b1') : b[0] > 3.74 && b[3] < 5.68 && b[2] > -0.6 && b[5] < -0.22 && b[1] > 24.7 && b[4] < 28.32 ? 'door' : '');
    const keys = Object.keys(A), get = i => { const q = {}; for (const k of keys) { if (k === 'position') q[k] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; else if (k === 'normal') q[k] = [Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]]; else { const a = A[k], e = []; for (let j = 0; j < a.itemSize; j++) e.push(a.getComponent(i, j)); q[k] = e; } } return q; }, T = { b0: [], b1: [], door: [] }, rest = [];
    for (let i = 0; i < I.length; i += 3) { const k = kind.get(root(I[i])); if (k) T[k].push([get(I[i]), get(I[i + 1]), get(I[i + 2])]); else rest.push(I[i], I[i + 1], I[i + 2]); }
    this.n = [T.b0.length, T.b1.length, T.door.length]; G.setIndex(rest);
    const make = (tris, x, y, z) => { const g = new THREE.BufferGeometry(); for (const k of keys) { const w = A[k].itemSize, a = new Float32Array(tris.length * 3 * w); let p = 0; for (const t of tris) for (const q of t) for (let j = 0; j < w; j++) a[p++] = q[k][j] - (k === 'position' ? [x, y, z][j] : 0); g.setAttribute(k, new THREE.BufferAttribute(a, w)); } const o = new THREE.Mesh(g, m.material); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; this.g.add(o); return o; };
    for (const k of ['b0', 'b1']) if (T[k].length) { const o = make(T[k], BELLS[+k[1]], 30.5, 0.375); this.bells.push({ o, a: 0, w: 0, x: front(BELLS[+k[1]], 0.375, 30.2) }); }
    const half = sg => { const out = []; for (const t of T.door) { let poly = []; for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3], da = (a.position[0] - DOOR.mid) * sg, db = (b.position[0] - DOOR.mid) * sg; if (da >= 0) poly.push(a); if ((da >= 0) !== (db >= 0)) { const u = da / (da - db), q = {}; for (const k of keys) q[k] = a[k].map((w, j) => w + (b[k][j] - w) * u); poly.push(q); } } for (let i = 1; i + 1 < poly.length; i++) out.push([poly[0], poly[i], poly[i + 1]]); } return out; };
    if (T.door.length) this.leaves = [[-1, DOOR.a], [1, DOOR.b]].map(([sg, x]) => ({ sg, o: make(half(sg), x, 0, DOOR.o) }));
  }
  inside() {
    const W = DOOR.b - DOOR.a + 0.06, D = 13, z0 = DOOR.z + 0.02, Hh = 3.55, x0 = DOOR.a - 0.03, P = [], C = [], quad = (a, b, c, d, ca, cb) => { for (const [p, k] of [[a, ca], [b, ca], [c, cb], [a, ca], [c, cb], [d, cb]]) { P.push(...p); C.push(...k); } }, n = 13, mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
    const wall = [0.07, 0.04, 0.022], far = [1.25, 0.66, 0.24]; for (let i = 0; i < n; i++) { const u = i / n, w = (i + 1) / n, a = -0.5 - D * u, b = -0.5 - D * w, k = q => mix(wall, far, Math.pow(q, 2.6)), band = i % 2 ? 1 : 0.8, ca = k(u).map(v => v * band), cb = k(w).map(v => v * band), X = x0 + W, Z = z0 + Hh; quad([x0, z0, a], [x0, Z, a], [x0, Z, b], [x0, z0, b], ca, cb); quad([X, z0, a], [X, Z, a], [X, Z, b], [X, z0, b], ca, cb); quad([x0, Z, a], [X, Z, a], [X, Z, b], [x0, Z, b], ca.map(v => v * 0.6), cb.map(v => v * 0.6)); quad([x0, z0, a], [X, z0, a], [X, z0, b], [x0, z0, b], ca.map(v => v * 1.25), cb.map(v => v * 1.25)); for (const x of [x0 + 0.13, X - 0.13]) { const y = z0 + 0.95 + 0.12 * (i % 3), e = a - 0.4, h = 0.03; quad([x - h, y, e], [x + h, y, e], [x + h, y + 0.16, e], [x - h, y + 0.16, e], [3, 1.9, 0.8], [3, 1.9, 0.8]); } }
    { const e = -0.5 - D, X = x0 + W, Z = z0 + Hh; quad([x0, z0, e], [X, z0, e], [X, Z, e], [x0, Z, e], [2.1, 1.35, 0.62], [2.1, 1.35, 0.62]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); this.hall = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })); this.hall.visible = false; this.g.add(this.hall);
    const L = [], K = [], y = DOOR.z + 0.06; for (let i = 0; i < 8; i++) { const u = i / 8, w = (i + 1) / 8, a = 0.2 + 6.5 * u, b = 0.2 + 6.5 * w, s = q => 0.86 + q * 1.7, q = v => [1.5 * v, 1.05 * v, 0.5 * v], m = DOOR.mid, A = q(Math.pow(1 - u, 1.6)), B = q(Math.pow(1 - w, 1.6)); for (const [p, c] of [[[m - s(u), y, a], A], [[m + s(u), y, a], A], [[m + s(w), y, b], B], [[m - s(u), y, a], A], [[m + s(w), y, b], B], [[m - s(w), y, b], B]]) { L.push(...p); K.push(...c); } }
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); this.glow = new THREE.Mesh(h, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); this.glow.visible = false; this.g.add(this.glow);
  }
  door(x, y, z) { const [s, o] = along(x, y); return s > DOOR.a - 0.7 && s < DOOR.b + 0.7 && Math.abs(o) < 1.2 && z < 28.6; }
  rides() { const S = this.S; if (S.bailT > 0 || S.vx * U[0] + S.vy * U[1] > -3.2) return null; const [s, o] = along(S.x, S.y); return s > 0.3 && s < 11.5 && o > -0.2 && o < 2.6 ? [s, o] : null; }
  aside(v) { const S = this.S, d = v - (S.vx * N[0] + S.vy * N[1]); S.vx += N[0] * d; S.vy += N[1] * d; }
  pull() { const q = this.rides(); if (!q || q[0] < 5.8 || q[1] < 0.8) return false; this.aside(-Math.min(7, (q[1] - 0.72) / Math.max(0.06, (q[0] - 8) / 8.5))); return true; }
  get bell() { const p = front(1.2, 0.4, 0); return { x: p[0], y: p[1], z: 28.9 }; }
  ring(by, k = 1) {
    if (this.T > 0) return false; this.T = 1.4; this.dongs = by === 'you' ? 5 : 2; for (const [i, b] of this.bells.entries()) b.w += (i ? 2.7 : 3.4) * k * (this.S.vx * U[0] + this.S.vy * U[1] < 0 ? -1 : 1); this.sfx.bell(1.3); this.shake(0.35 * k); this.barrio.rang = true; this.barrio.find('campana'); this.rings++;
    { const p = front(1.2, 0.4, 30.2); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, q = 1 + Math.random() * 2.4; this.dust.emit(p[0], p[2], -p[1], Math.cos(a) * q, (Math.random() - 0.3) * q, Math.sin(a) * q, 0.9 + Math.random() * 0.6, 0.06, 0.3, 0.86, 0.8, 0.68, 0.5, 1.6); } }
    for (const h of this.life.homes) if (Math.hypot(h.x - F0[0], h.y - F0[1]) < 60) h.boo = true; this.EV.push({ t: 'dong', by });
    if (by !== 'you') return true; this.comboAdd('Campanazo', 600);
    if (this.want) { this.left = Math.max(this.left, 30); this.turn(); } else this.unlock(); return true;
  }
  unlock() {
    this.left = 80; const go = () => { this.want = 1; this.sfx.creak(); }; if (!this.first('church')) { go(); this.flash('The doors are open', false, 'Go in. Ring again while they stand open, and the day turns'); return; }
    const c = (s, o, z) => front(s, o, z); this.show([
      { T: 2.5, title: 'Campanazo', sub: '“The bell-ringer took the rope along. Nobody said anything about wheels.”', cam: k => [c(6.2 - 1.2 * k, 5.2, 27.0 + 0.4 * k), c(1.6, 0.2, 29.9), 46] },
      { T: 3.4, title: 'The doors', sub: 'Nobody has opened them in years. The draught that comes out smells of pine trees.', go, cam: k => [c(5.4 - 0.6 * k, 6.3 - 2.3 * ease(k), 25.75), c(4.7, -2, 26.5), 58] },
    ], () => { if (!this.want) go(); this.flash('Go in', false, 'Through the doors, before they close'); });
  }
  turn() { const on = !this.isNight(); this.setNight(on); this.barrio.dark = 0; if (on) this.barrio.find('noche'); setTimeout(() => this.flash(on ? 'Night falls' : 'Morning', false, on ? 'Other people are out now' : 'As if nothing had happened'), 600); }
  onWall() { const S = this.S; if (!S.wall) return false; const [s, o] = along(S.x, S.y); return s > -2.5 && s < 10 && o > -0.6 && o < 1.4; }
  way() { const a = front(1.2, 0.8, 0), d = front(DOOR.mid, 0.8, 0); return this.want ? { goal: { x: d[0], y: d[1] }, k: 0.6, sub: 'In through the doors, before they close' } : { goal: { x: a[0], y: a[1] }, k: 0, sub: this.pad() ? 'Ride along the church wall, then up on the stick and jump: touch the bell' : 'Ride along the church wall (L), then W and Space on the wall: touch the bell' }; }
  event(e) { if (e.t === 'bell') this.ring('orange', 0.6); if (e.t === 'wallend' && this.near && this.T <= 0) this.miss = 1.3; }
  update(dt, playing) {
    const S = this.S; this.t += dt; this.T = Math.max(0, this.T - dt); this.cool = Math.max(0, this.cool - dt); this.hint = Math.max(0, this.hint - dt); const film = this.busyFilm();
    for (const [i, b] of this.bells.entries()) { b.w += (-11.5 * Math.sin(b.a) - 0.42 * b.w) * dt; const was = b.a; b.a += b.w * dt; b.o.rotation.z = b.a; if (was * b.a < 0 && Math.abs(b.w) > 0.9 && this.dongs > 0 && this.T < 1.1) { if (!i) this.dongs--; this.sfx.bell(Math.min(1, Math.abs(b.w) / 3.4) * (i ? 0.6 : 0.85)); } }
    if (this.onWall()) { this.on = 1.5; this.near = true; } else this.on = Math.max(0, this.on - dt); if (!this.on) this.near = false;
    if (playing && !film && this.on > 0 && S.air && !S.wall && !S.grind) { const q = this.rides(); if (q && q[0] < 6.5) this.aside(clamp((0.6 - q[1]) * 7, -1.6, 2)); }
    if (playing && !film && this.on > 0 && this.T <= 0 && S.bailT <= 0 && S.z + REACH > 29.8) for (const b of this.bells) if (Math.hypot(b.x[0] - S.x, b.x[1] - S.y) < 1.45) { this.miss = 0; this.ring('you'); break; }
    if (this.miss > 0 && (this.miss -= dt) <= 0 && this.hint <= 0 && playing && !film && (this.asked() || this.rings === 0)) { this.hint = 25; this.flash('A little higher', false, this.pad() ? 'On the wall: stick up and jump, towards the tower' : 'On the wall: hold W and press Space, towards the tower'); }
    if (this.want && !film && !this.asked() && (this.left -= dt) <= 0) { this.want = 0; this.sfx.creak(); }
    const was = this.open; this.open += clamp(this.want - this.open, -dt / 1.7, dt / 1.7); const e = ease(this.open); if (was !== this.open || !this.set) { this.set = true; for (const l of this.leaves) l.o.rotation.y = -l.sg * 1.5 * e; this.hall.visible = this.glow.visible = this.open > 0.002; if (was > 0 && this.open <= 0) this.sfx.land(9); }
    if (this.open > 0) { this.glow.material.opacity = e * (0.35 + 0.65 * this.dark()) * (0.94 + 0.06 * Math.sin(this.t * 7)); if (Math.random() < dt * 14 * e) { const p = front(DOOR.a + 0.2 + Math.random() * 1.4, 0.1, DOOR.z + 0.3 + Math.random() * 2.4); this.lights.emit(p[0], p[2], -p[1], N[0] * (1 + Math.random() * 1.6), 0.15 + Math.random() * 0.4, -N[1] * (1 + Math.random() * 1.6), 1.6, 0.05, 0.02, 1.6, 1.1, 0.45, 0.9, 0.7); }
      if (playing && !film && this.open > 0.75 && this.cool <= 0 && S.bailT <= 0 && !S.wall) { const [s, o] = along(S.x, S.y); if (s > DOOR.a - 0.25 && s < DOOR.b + 0.25 && o < 0.95 && o > -1 && S.z < 27.6) { this.cool = 6; this.go(); } } }
  }
}
