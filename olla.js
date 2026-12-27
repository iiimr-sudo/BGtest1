import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); }, KEY = 'bogota-skate-olla', RIDE = 0.1;
const MID = [628, -192], FAR = 47, POT = [609.4, -189.8], PR = 1.35, PH = 0.76, TRUCK = [598.7, -173.2], NEED = 0.8, BEAT = [0.46, 0.46, 0.23, 0.23, 0.46], MOST = 110;
const SLEEVE = ['#c8452f', '#2f6fa8', '#e0b23a', '#4f8a5b', '#8a4a86', '#e8e2d2', '#33506b', '#c77b3a'];
export class Olla {
  constructor(o) {
    Object.assign(this, o); this.group = new THREE.Group(); this.group.name = 'olla'; const k = this.store.getJSON(KEY) || {}; this.keep = { on: k.on || 0 }; this.t = 0; this.job = null; this.film = 0; this.step = 0; this.loud = 0; this.beat = 0; this.bi = 0; this.hit = 0; this.waves = []; this.rim = 0; this.steam = 0; this.told = 0;
    this.spots = this.find(); this.pots(); this.big();
  }
  save() { this.store.setJSON(KEY, this.keep); }
  tell(a, b) { this.flash(a, false, b); }
  roofH(x, y) { const i = this.roofAt(x, y), z = i >= 0 ? this.roofZ(this.ROOFS[i], x, y) : NaN; return z === z ? z : NaN; }
  find() {
    const out = []; for (const w of this.windows || []) { const [x, y, z, h] = w; if (h < 0.4 || Math.hypot(x - MID[0], y - MID[1]) > FAR) continue; let n = null, best = 99; for (let a = 0; a < 16; a++) { const c = Math.cos(a * Math.PI / 8), s = Math.sin(a * Math.PI / 8); if (this.solid(x + c * 0.7, y + s * 0.7)) continue; const f = this.roadFar(x + c * 1.2, y + s * 1.2); if (f < best) { best = f; n = [c, s]; } }
      if (!n || best > 5) continue; const g = this.H(x + n[0], y + n[1]), foot = z - h / 2 - g; if (foot < 0.5 || foot > 7) continue; if (out.some(q => Math.hypot(q.x - x, q.y - y) < 1.5 && Math.abs(q.z - z) < 1.6)) continue; out.push({ x, y, z: Math.max(z - h * 0.32, g + 1.5), n, a: Math.atan2(n[1], n[0]), T: 0, k: 0, s: out.length * 2.4, h }); }
    if (out.length <= MOST) return out; const r = []; for (let i = 0; i < MOST; i++) r.push(out[Math.floor(i * out.length / MOST)]); return r;
  }
  pots() {
    const n = Math.max(1, this.spots.length), I = (g, m) => { const q = new THREE.InstancedMesh(g, m, n); q.count = 0; q.frustumCulled = false; q.castShadow = true; this.group.add(q); return q; }, tin = new THREE.MeshStandardMaterial({ color: '#b9bdbd', roughness: 0.34, metalness: 0.75, side: THREE.DoubleSide }), cloth = new THREE.MeshStandardMaterial({ roughness: 0.9 }), skin = new THREE.MeshStandardMaterial({ color: '#b67a52', roughness: 0.8 });
    const pot = mergeGeometries([new THREE.CylinderGeometry(0.17, 0.15, 0.2, 14, 1, true).rotateZ(Math.PI / 2).translate(0.46, 0, 0), new THREE.CircleGeometry(0.17, 14).rotateY(Math.PI / 2).translate(0.56, 0, 0), new THREE.TorusGeometry(0.17, 0.012, 6, 16).rotateY(Math.PI / 2).translate(0.36, 0, 0), new THREE.BoxGeometry(0.03, 0.03, 0.2).translate(0.42, 0, 0.26)].map(g => g.toNonIndexed()));
    const arm = (l, r) => new THREE.CylinderGeometry(r, r * 1.25, l, 8).rotateZ(-Math.PI / 2); this.iPot = I(pot, tin); this.iArm = I(arm(0.46, 0.05).translate(0.2, 0, 0.34).toNonIndexed(), cloth); this.iHand = I(new THREE.SphereGeometry(0.06, 8, 6).translate(0.45, 0, 0.34), skin);
    this.iSpoon = I(mergeGeometries([new THREE.CylinderGeometry(0.013, 0.013, 0.36, 6).translate(0, 0.2, 0), new THREE.SphereGeometry(0.05, 8, 6).scale(1, 1.3, 0.5).translate(0, 0.4, 0)].map(g => g.toNonIndexed())), new THREE.MeshStandardMaterial({ color: '#8a6038', roughness: 0.7 })); this.iArm2 = I(arm(0.44, 0.05).translate(0.18, 0, -0.36).toNonIndexed(), cloth);
    this.iLight = I(new THREE.PlaneGeometry(0.8, 1).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb14a', transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false })); this.iLight.castShadow = false; const c = new THREE.Color(); this.spots.forEach((p, i) => { for (const q of [this.iArm, this.iArm2]) q.setColorAt(i, c.set(SLEEVE[i % SLEEVE.length])); });
  }
  draw() {
    const M = this.m4 ||= new THREE.Matrix4(), Q = this.q4 ||= new THREE.Quaternion(), Y = this.yy ||= new THREE.Vector3(0, 1, 0), P = this.v1 ||= new THREE.Vector3(), W = this.v2 ||= new THREE.Vector3(), L = this.l4 ||= new THREE.Matrix4(); let any = false; const all = [this.iPot, this.iArm, this.iHand, this.iSpoon, this.iArm2, this.iLight];
    this.spots.forEach((p, i) => { const k = p.k; any ||= k > 0.01; const s = Math.max(0.0001, k), hop = this.hit * 0.05, out = -0.5 * (1 - k); M.compose(P.set(p.x + p.n[0] * (out + 0.02), p.z + hop, -p.y - p.n[1] * (out + 0.02)), Q.setFromAxisAngle(Y, p.a), W.set(s, s, s)); for (const q of [this.iPot, this.iArm, this.iHand, this.iArm2]) q.setMatrixAt(i, M);
      const sw = this.hit > 0 ? 1 - this.hit : 1; L.makeTranslation(0.42, -0.02, -0.36).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.35 - 0.75 * sw, 0, -0.25))).premultiply(M); this.iSpoon.setMatrixAt(i, L); M.compose(P.set(p.x + p.n[0] * 0.06, p.z + 0.1, -p.y - p.n[1] * 0.06), Q, W.set(1, s * p.h, 1)); this.iLight.setMatrixAt(i, M); });
    for (const q of all) { q.count = any ? this.spots.length : 0; q.instanceMatrix.needsUpdate = true; }
  }
  big() {
    const z0 = this.potZ = Math.max(...[...Array(12)].map((_, i) => this.roofH(POT[0] + Math.cos(i * 0.5236) * PR, POT[1] + Math.sin(i * 0.5236) * PR)).filter(z => z === z), this.H(...POT) + 3) + 0.14, g = this.pot = new THREE.Group(); g.position.set(POT[0], z0, -POT[1]); this.group.add(g);
    const tin = new THREE.MeshStandardMaterial({ color: '#9aa0a0', roughness: 0.38, metalness: 0.7, side: THREE.DoubleSide }), soot = new THREE.MeshStandardMaterial({ color: '#2a2522', roughness: 0.95 }), wood = new THREE.MeshStandardMaterial({ color: '#7b5a3a', roughness: 0.95 }), add = (q, m, dad = g) => { const o = new THREE.Mesh(q, m); o.castShadow = o.receiveShadow = true; dad.add(o); return o; };
    add(new THREE.LatheGeometry([[0.01, 0.02], [PR - 0.2, 0.02], [PR - 0.03, 0.16], [PR, 0.4], [PR, PH - 0.02], [PR + 0.05, PH], [PR - 0.05, PH - 0.01], [PR - 0.06, 0.4]].map(p => new THREE.Vector2(...p)), 36), tin); add(new THREE.CylinderGeometry(PR + 0.012, PR - 0.12, 0.36, 36, 1, true).translate(0, 0.21, 0), soot); add(new THREE.CircleGeometry(PR - 0.06, 32).rotateX(-Math.PI / 2).translate(0, PH - 0.2, 0), new THREE.MeshStandardMaterial({ color: '#c9a24a', roughness: 0.35 }));
    for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.2, 0.035, 8, 14, Math.PI).rotateX(Math.PI / 2).rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2).translate(s * PR, PH - 0.25, 0), tin); for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(3.5, 0.08, 0.3).translate(0, -0.06, (i - 2) * 0.62), wood); for (const x of [-1.5, 1.5]) for (const y of [-1.2, 1.2]) { const r = this.roofH(POT[0] + x, POT[1] - y), l = Math.max(0.2, z0 - (r === r ? r : z0 - 1.2)); add(new THREE.BoxGeometry(0.12, l, 0.12).translate(x, -l / 2 - 0.05, y), wood); }
    const lid = this.lid = new THREE.Group(); this.group.add(lid); add(new THREE.LatheGeometry([[0.01, 0.34], [0.5, 0.3], [PR - 0.25, 0.12], [PR - 0.02, 0], [PR + 0.05, -0.02]].map(p => new THREE.Vector2(...p)), 36), tin, lid); add(new THREE.SphereGeometry(0.13, 12, 8).translate(0, 0.44, 0), soot, lid); this.home();
    const N = 18; for (let i = 0; i < N; i++) { const p = k => [POT[0] + Math.cos(k * 2 * Math.PI / N) * PR, POT[1] + Math.sin(k * 2 * Math.PI / N) * PR], a = p(i), b = p(i + 1); this.rail(a[0], a[1], z0 + PH, b[0], b[1], z0 + PH, 1); this.RAILS[this.RAILS.length - 1].tag = 'olla'; }
  }
  home() { const l = this.lid; if ((this.keep.on || this.hat) && !this.job) { l.position.set(TRUCK[0], this.H(...TRUCK) + 2.75, -TRUCK[1]); l.rotation.set(0.12, 0.6, 0.08); } else { l.position.set(POT[0], this.potZ + PH + 0.02, -POT[1]); l.rotation.set(0, 0, 0); } }
  start(j) { this.job = j; this.step = 0; this.rim = 0; this.home(); for (const p of this.spots) p.T = 0; this.intro(); }
  stop() { this.job = null; this.step = 0; this.home(); }
  count() { return this.spots.reduce((n, p) => n + (p.T > 0), 0); }
  way() { const S = this.S, n = this.count(), need = Math.ceil(this.spots.length * NEED); if (this.step) return { k: 0.75, goal: { x: POT[0], y: POT[1], z: this.potZ + PH }, sub: S.z > this.potZ - 1.5 ? 'Grind the rim of the big pot' : 'The street throws you up: jump onto the roof' }; let b = null, d = 1e9; for (const p of this.spots) if (p.T <= 0) { const q = Math.hypot(p.x - S.x, p.y - S.y); if (q < d) { d = q; b = p; } } return { k: 0.05 + 0.65 * n / need, goal: b ? { x: b.x + b.n[0] * 2.5, y: b.y + b.n[1] * 2.5, z: this.H(b.x + b.n[0] * 2.5, b.y + b.n[1] * 2.5) } : null, sub: `Tricks under the windows: ${n} of ${need} pots` }; }
  wake(x, y, R) { this.waves.push({ x, y, R, r: 0 }); }
  event(e) {
    const S = this.S; if (this.film === 2) return; const near = Math.hypot(S.x - MID[0], S.y - MID[1]) < FAR + 8; if (!near) return;
    if (e.t === 'link') this.wake(S.x, S.y, (this.job ? 9 : 7) + Math.min(9, (e.n || 1) * 1.8)); else if (e.t === 'bank') this.wake(S.x, S.y, Math.min(26, 10 + e.total / 160));
    else if (e.t === 'pop' && this.up() > 1 && !S.vert && S.vz > 0 && S.z - this.H(S.x, S.y) < 1.4) { S.vz *= this.up(); this.thrown = { th: S.th, v: clamp(S.v, 4, 9), z: S.z }; this.sfx.whoosh(); this.puff(S.x, S.y, S.z, 10); }
  }
  up() { return this.step ? 2.15 : this.job ? 1 : 1 + 1.15 * clamp((this.loud - 0.4) / 0.4); }
  puff(x, y, z, n) { for (let i = 0; i < n; i++) { const a = i / n * 6.283; this.dust.emit(x + Math.cos(a) * 0.4, z, -y - Math.sin(a) * 0.4, Math.cos(a) * 2.2, 0.5, -Math.sin(a) * 2.2, 0.7, 0.15, 0.6, 0.86, 0.78, 0.64, 0.4, 2.5); } }
  update(dt, playing) {
    this.t += dt; const S = this.S, J = this.job; if (this.film !== 2 && !playing) return; let live = false; const D = Math.hypot(S.x - MID[0], S.y - MID[1]);
    this.waves = this.waves.filter(w => { const r0 = w.r; w.r += 17 * dt; for (const p of this.spots) { const d = Math.hypot(p.x - w.x, p.y - w.y); if (d <= w.R && d >= r0 && d < w.r) { if (p.T <= 0) { this.sfx.burst(1500 + p.s * 90 % 1500, 9, 0.12, 0.22); } p.T = Math.max(p.T, (J ? 38 : 24) + p.s % 7); } } return w.r < w.R; });
    let n = 0; for (const p of this.spots) { if (p.T > 0 && !this.step) p.T -= dt; const on = p.T > 0; n += on; if (Math.abs(p.k - on) > 0.002) { p.k += ((on ? 1 : 0) - p.k) * Math.min(1, dt * (on ? 9 : 4)); if (Math.abs(p.k - on) < 0.01) p.k = on ? 1 : 0; live = true; } live ||= on; } this.loud = n / Math.max(1, this.spots.length);
    if (live || this.was) { this.was = live; this.beat -= dt; this.hit = Math.max(0, this.hit - dt * 5); if (this.beat <= 0) { this.beat += BEAT[this.bi = (this.bi + 1) % BEAT.length]; if (this.beat <= 0) this.beat = 0.2; if (n) { this.hit = 1; this.bang(n, D); } } this.draw(); }
    if (this.film !== 2 && (J && this.step || (this.keep.on || this.hat) && !J) && D < 90) this.smell(dt, J ? 0.5 : 0.35);
    if (this.thrown) { const T = this.thrown, c = Math.cos(T.th), s = Math.sin(T.th), r = Math.max(...[0.5, 1, 1.6].map(d => this.roofH(S.x + c * d, S.y + s * d)).filter(z => z === z), -1e9); if (!S.air) this.thrown = null; else if (Math.hypot(S.vx, S.vy) < T.v * 0.8 && S.z > r + 0.25 && r > T.z + 2) { S.vx = c * T.v; S.vy = s * T.v; this.thrown = null; } }
    if (this.film === 2) return;
    if (!J && this.keep.on && this.loud > 0.5 && this.t - this.told > 90) { this.told = this.t; this.tell('The street is awake', 'Jump: it throws you twice as high'); }
    if (J && !this.step && this.loud >= NEED) { this.step = 1; for (const p of this.spots) p.T = 1e6; this.noise(); }
    if (J && this.step) { const g = S.grind; if (g && this.RAILS[g.i] && this.RAILS[g.i].tag === 'olla') { this.rim += dt * Math.max(1, g.v); this.lid.position.y = this.potZ + PH + 0.02 + 0.12 * Math.abs(Math.sin(this.t * 24)); this.lid.rotation.x = 0.05 * Math.sin(this.t * 31); if (this.rim > 3.4) this.finale(); } else if (this.hit > 0.9) this.lid.position.y = this.potZ + PH + 0.1; else this.lid.position.y += (this.potZ + PH + 0.02 - this.lid.position.y) * Math.min(1, dt * 9); }
  }
  bang(n, D) {      // everybody a little beside the beat: many small hits, never a tune
    const v = clamp(1.25 - D / 60) * (0.1 + 0.32 * this.loud), k = Math.min(5, 1 + Math.floor(n / 14)); if (v > 0.02) { for (let i = 0; i < k; i++) this.sfx.burst(900 + Math.random() * 2600, 7 + Math.random() * 6, 0.07 + Math.random() * 0.08, v, 'bandpass', Math.random() * 0.05); if (this.loud > 0.5) { this.sfx.thump(120, 55, 0.12, v * 0.8); if (!this.film) this.shake(0.04 * this.loud); } }
    if (this.loud > 0.4 && this.bi % 2 === 0) for (let i = 0; i < 4; i++) { const p = this.spots[Math.floor(Math.random() * this.spots.length)], x = p.x + p.n[0] * (0.8 + Math.random() * 3), y = p.y + p.n[1] * (0.8 + Math.random() * 3); this.puff(x, y, this.H(x, y) + 0.05, 4); }
  }
  smell(dt, k) { this.steam += dt * k * 26; while (this.steam > 1) { this.steam--; const a = Math.random() * 6.28, r = Math.random() * PR * 0.8; this.dust.emit(POT[0] + Math.cos(a) * r, this.potZ + PH, -POT[1] - Math.sin(a) * r, (Math.random() - 0.5) * 0.6, 1.6 + Math.random() * 1.6 * (1 + k), (Math.random() - 0.5) * 0.6, 4.5, 0.6, 3.4, 0.96, 0.93, 0.86, 0.24, 0.25); } }
  bestWindow() { return this.spots.reduce((b, p) => { const g = this.H(p.x + p.n[0] * 2, p.y + p.n[1] * 2), d = Math.hypot(p.x - 618, p.y + 183) + Math.abs(p.z - g - 3.2) * 6; return d < b[1] ? [p, d] : b; }, [this.spots[0], 1e9])[0]; }
  intro() {
    const S = this.S, P = this.bestWindow(), A = this.job.p, g = this.H(P.x + P.n[0] * 2, P.y + P.n[1] * 2); this.film = 2; const Z = this.potZ, side = [-P.n[1], P.n[0]];
    this.show([
      { T: 4.4, title: 'Lunch for everybody', sub: 'It stands on the roof, because there was no room in the street. Nobody can lift the lid.', go: () => { for (const p of this.spots) p.T = 0; }, each: dt => this.smell(dt, 0.12), cam: k => [[POT[0] + 6.5 - 1.5 * k, POT[1] + 6 - k, Z + 2.6], [POT[0], POT[1], Z + 0.7], 46] },
      { T: 3.6, title: '', sub: 'So the whole street has to help. The street is asleep.', cam: k => [[641 - 3 * k, -198.4 + 2 * k, this.H(640, -196) + 3.2], [615, -182, this.H(615, -182) + 3.4], 52] },
      this.demo({ T: 4.6, sub: 'A trick under a window wakes the pots around you. The longer the combo, the more.', from: () => { const x = P.x + P.n[0] * 2.6 - side[0] * 9, y = P.y + P.n[1] * 2.6 - side[1] * 9; return [x, y, this.H(x, y) + RIDE, Math.atan2(side[1], side[0]), 6.5]; }, acts: [[1.0, 'ollie', 0.2], [1.3, 'flip', 0.12], [2.5, 'ollie', 0.2], [2.8, 'grab', 0.4]], steer: () => [P.x + P.n[0] * 2.6 + side[0] * 12, P.y + P.n[1] * 2.6 + side[1] * 12], before: () => { this.film = 1; }, cam: () => [[P.x + P.n[0] * 7 - side[0] * 3.5, P.y + P.n[1] * 7 - side[1] * 3.5, g + 1.5], [S.x * 0.7 + P.x * 0.3, S.y * 0.7 + P.y * 0.3, g + 1.8], 54], after: () => { this.film = 2; } }),
      { T: 3.2, title: '', sub: 'When most of them bang, the street itself begins to jump. And you with it.', go: () => this.wake(P.x, P.y, 26), cam: k => [[P.x + P.n[0] * 5 + side[0] * (3 - 5 * k), P.y + P.n[1] * 5 + side[1] * (3 - 5 * k), g + 2.2 + k], [P.x, P.y, P.z], 56] },
    ], () => { this.film = 0; if (!this.job) return; for (const p of this.spots) p.T = 0; const x = A.x + Math.cos(A.th) * 2.2, y = A.y + Math.sin(A.th) * 2.2; this.move(x, y, this.ground(x, y).z + RIDE, A.th); S.v = 0; S.go = false; });
  }
  noise() {
    const S = this.S, Z = this.potZ; let e = [POT[0], POT[1]]; for (let d = 1; d < 12; d += 0.4) { const b = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [POT[0] + Math.cos(i * 0.785) * d, POT[1] + Math.sin(i * 0.785) * d]).find(q => this.roadFar(...q) <= 0.6 && !(this.roofH(...q) === this.roofH(...q))); if (b) { e = b; break; } } const a = Math.atan2(POT[1] - e[1], POT[0] - e[0]), c = Math.cos(a), s = Math.sin(a), f = [e[0] - c * 4.4, e[1] - s * 4.4], g = this.H(...e); this.film = 2; this.shake(0.5);
    this.show([
      { T: 3.2, title: 'Listen to that', sub: 'Every window on the corner. The paving stones are dancing.', cam: k => { const q = 2.75 - k * 1.5; return [[636, -194.5, this.H(...MID) + 7.6], [636 + 14 * Math.cos(q), -194.5 + 14 * Math.sin(q), this.H(...MID) + 3], 64]; } },
      this.demo({ T: 3.8, sub: 'Now jump: the street throws you up onto the roof.', from: () => [f[0], f[1], this.H(...f) + RIDE, a, 3.4], acts: [[0.55, 'ollie', 0.45]], steer: () => [POT[0], POT[1]], before: () => { this.film = 1; }, cam: () => [[e[0] - c * 7 - s * 6, e[1] - s * 7 + c * 6, g + 2.4], [S.x, S.y, S.z + 0.9], 58], after: () => { this.film = 2; } }),
      { T: 3.0, title: '', sub: 'And there: once round on the rim of the big pot.', each: dt => { this.smell(dt, 0.3); this.lid.position.y = Z + PH + 0.02 + 0.08 * this.hit; }, cam: k => [[POT[0] + 5 * Math.cos(a + 2.4 + k), POT[1] + 5 * Math.sin(a + 2.4 + k), Z + 2.8], [POT[0], POT[1], Z + PH], 50] },
    ], () => { this.film = 0; });
  }
  finale() {
    const Z = this.potZ + PH, l = this.lid, T = [TRUCK[0], this.H(...TRUCK) + 2.75, -TRUCK[1]], S = this.S; this.film = 2; let down = false; const site = [604.5, -176.8], sz = this.H(...site), at = [S.x, S.y, S.z, S.th], fly = k => { const h = Z + 34 * 4 * k * (1 - k) + (T[1] - Z) * k; l.position.set(POT[0] + (T[0] - POT[0]) * k, h, -POT[1] + (T[2] + POT[1]) * k); l.rotation.set(0.12 + Math.sin(k * 9) * 0.4 * (1 - k), k * 40, 0.08 + Math.cos(k * 7) * 0.3 * (1 - k)); };
    this.show([
      { T: 3.0, title: 'The lid', sub: '', go: () => { this.shake(0.9); this.sfx.whoosh(); this.sfx.burst(700, 1, 0.5, 0.9, 'lowpass'); this.sfx.burst(2300, 9, 0.8, 0.6); }, each: (dt, t) => { this.smell(dt, 5); fly(0.42 * smooth(-0.6, 3.4, t)); }, cam: k => [[POT[0] - 1, POT[1] + 11, Z + 0.2], [POT[0], POT[1], Z + 2 + 13 * k], 62] },
      { T: 4.2, title: '', sub: 'Yuca, plantain, corn, three kinds of potato. You can smell it down to the shields.', each: (dt, t) => { this.smell(dt, 4); fly(0.42 + 0.2 * t / 4.2); if (t % 0.12 < dt) { const q = Math.random(), x = POT[0] + (site[0] - POT[0]) * q + (Math.random() - 0.5) * 4, y = POT[1] + (site[1] - POT[1]) * q + (Math.random() - 0.5) * 4; this.dust.emit(x, sz + 4.4 - 2.6 * q, -y, -1.4, -0.2, 1.1, 3, 0.7, 2.6, 0.98, 0.9, 0.72, 0.22, 0.3); } }, cam: k => [[612 - 1.5 * k, -183.5 + k, sz + 1.7], [602.5, -175.6, sz + 1.5], 52] },
      { T: 3.6, title: '', sub: '“Is there avocado with it?” asks the third shield from the left.', go: () => this.sfx.talk(4), each: (dt, t) => { this.smell(dt, 2); fly(0.62 + 0.38 * smooth(-1, 2.2, t)); if (t > 2.2 && !down) { down = true; this.shake(0.8); this.sfx.crash(0.8); this.sfx.burst(1250, 14, 1.2, 0.8); this.puff(T[0], -T[2], T[1], 14); } }, cam: k => [[606.5, -181.5, sz + 1.5 + k * 0.8], [600.5, -174.2, sz + 2.1], 54] },
      { T: 3.4, title: '', sub: 'Two plates for every shield. The truck keeps its hat on.', go: () => { this.sfx.cheer(1); this.life.cheer(612, -181, 30); }, each: dt => this.smell(dt, 2), cam: k => [[624 + 3 * k, -188 - 1.6 * k, sz + 4.5 + 5 * k], [606, -180, sz + 3], 58] },
    ], () => { this.film = 0; Object.assign(S, { x: at[0], y: at[1], z: at[2], th: at[3] }); this.hat = 1; if (!this.job) { this.home(); return; } this.keep.on = 1; this.save(); this.end(); this.home(); this.tell('Lunch', 'From now on the windows answer your tricks. Half of them awake: you jump twice as high'); for (const p of this.spots) p.T = 14 + p.s % 9; });
  }
}
