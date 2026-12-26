import * as THREE from 'three';
import { ARM, LEG, ik } from './body.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q4 = () => new THREE.Quaternion(), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
export const RISE = 0.40, PACE = 1.45;
const RJ = ['hip', 'chest', 'head', 'sF', 'eF', 'aF', 'sB', 'eB', 'aB', 'hF', 'kF', 'fF', 'hB', 'kB', 'fB'], LIMB = ['head', 'eF', 'aF', 'eB', 'aB', 'kF', 'fF', 'kB', 'fB'], LOW = new Set(['kF', 'fF', 'kB', 'fB']), TRUNK = new Set(['hip', 'chest', 'sF', 'sB', 'hF', 'hB']);
const RR = { hip: 0.13, chest: 0.13, head: 0.12, sF: 0.09, sB: 0.09, hF: 0.11, hB: 0.11, kF: 0.075, kB: 0.075, fF: 0.055, fB: 0.055, eF: 0.05, eB: 0.05, aF: 0.035, aB: 0.035 };      // how thick he is there
const EASY = { hip: 0.35, chest: 0.35, head: 0.8, sF: 0.6, sB: 0.6, hF: 0.5, hB: 0.5, kF: 1.0, kB: 1.0, fF: 1.5, fB: 1.5, eF: 1.4, eB: 1.4, aF: 2.4, aB: 2.4 };      // one over the weight: a hand follows the chest, not the other way round
const LK = [['hip', 'chest'], ['chest', 'head'], ['chest', 'sF'], ['chest', 'sB'], ['sF', 'sB'], ['sF', 'eF'], ['eF', 'aF'], ['sB', 'eB'], ['eB', 'aB'], ['hip', 'hF'], ['hip', 'hB'], ['hF', 'hB'], ['hF', 'kF'], ['kF', 'fF'], ['hB', 'kB'], ['kB', 'fB'],
  ['sF', 'hF', 1], ['sB', 'hB', 1], ['sF', 'hB', 1], ['sB', 'hF', 1], ['head', 'sF', 1], ['head', 'sB', 1], ['chest', 'hF', 1], ['chest', 'hB', 1]];      // 1: gives a little (the back, the neck)
const APART = [['aF', 'head', 0.17], ['aB', 'head', 0.17], ['aF', 'chest', 0.17], ['aB', 'chest', 0.17], ['aF', 'hip', 0.17], ['aB', 'hip', 0.17], ['kF', 'head', 0.22], ['kB', 'head', 0.22], ['kF', 'chest', 0.22], ['kB', 'chest', 0.22], ['fF', 'hip', 0.24], ['fB', 'hip', 0.24], ['kF', 'kB', 0.13], ['fF', 'fB', 0.11], ['aF', 'aB', 0.08], ['eF', 'eB', 0.16], ['aF', 'kF', 0.1], ['aB', 'kB', 0.1]];      // never closer than this
const OWN = { front: { aF: [0.24, 0.02, 0.44], aB: [-0.16, -0.10, 0.40], kF: [0.14, -0.36, 0.22], fF: [0.16, -0.62, -0.12], kB: [-0.12, -0.42, 0.10], fB: [-0.14, -0.70, -0.24] }, back: { aF: [0.36, -0.34, -0.22], aB: [-0.30, -0.42, -0.16], kF: [0.14, -0.22, 0.36], fF: [0.16, -0.52, 0.56], kB: [-0.12, -0.30, 0.32], fB: [-0.14, -0.66, 0.44] },
  side: { aF: [0.48, -0.06, 0.16], aB: [0.06, -0.16, 0.36], kF: [0.12, -0.26, 0.34], fF: [0.10, -0.62, 0.16], kB: [-0.08, -0.34, 0.28], fB: [-0.10, -0.68, 0.02] }, curl: { aF: [0.13, 0.12, 0.27], aB: [-0.15, 0.03, 0.29], kF: [0.12, -0.12, 0.40], fF: [0.10, -0.48, 0.22], kB: [-0.10, -0.22, 0.37], fB: [-0.12, -0.60, 0.16] } };
const tA = V3(), tB = V3(), tC = V3(), tD = V3(), tE = V3(), sum = V3(), qA = Q4(), qB = Q4(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), mC = new THREE.Matrix4(), FX = V3(1, 0, 0);
const frame = (hip, chest, a, b, o) => { o.y.subVectors(chest, hip).normalize(); o.x.subVectors(a, b); o.x.addScaledVector(o.y, -o.x.dot(o.y)).normalize(); o.z.crossVectors(o.x, o.y); return o; };      // x across the shoulders, y along the back, z where the chest looks
const axes = () => ({ x: V3(), y: V3(), z: V3() }), into = (f, v, o) => o.set(v.dot(f.x), v.dot(f.y), v.dot(f.z)), from = (f, v, o) => o.set(f.x.x * v.x + f.y.x * v.y + f.z.x * v.z, f.x.y * v.x + f.y.y * v.y + f.z.y * v.z, f.x.z * v.x + f.y.z * v.y + f.z.z * v.z);
function bend(a, m, b, out, fb, sgn) { const d = V3().subVectors(b, a).normalize(); out.subVectors(m, a); out.addScaledVector(d, -out.dot(d)); if (out.lengthSq() < 4e-4) out.copy(fb); else out.normalize().multiplyScalar(sgn); return out; }

export class Fall {
  constructor(r) { this.r = r; this.was = {}; for (const n of RJ) this.was[n] = { p: V3(), v: V3() }; this.ok = 0; this.f = axes(); this.g = axes(); this.rel = {}; for (const n of LIMB) this.rel[n] = V3(); this.pose = null; }
  get moves() { return this.r.clips && this.r.clips.m; }
  watch(dt) {
    if (!(dt > 0)) return; const r = this.r, M = r.body.root.matrixWorld, J = r.body.J; r.group.updateMatrixWorld(true); let far = false;
    for (const n of RJ) { const w = this.was[n]; tA.copy(J[n]).applyMatrix4(M); tB.subVectors(tA, w.p); if (tB.lengthSq() > 2.2) far = true; w.v.lerp(tB.divideScalar(dt), 0.6); w.p.copy(tA); } this.ok = far ? 0 : this.ok + 1; if (far) for (const n of RJ) this.was[n].v.set(0, 0, 0);
  }
  start(S, C) {
    const r = this.r; r.group.updateMatrixWorld(true); const M = r.body.root.matrixWorld, J = r.body.J, P = {}, vx = C.vel.x, vy = C.vel.y, vz = C.vel.z, sp = Math.hypot(vx, vy), own = this.ok > 2 ? 0.65 : 0, rnd = () => Math.random() - 0.5; this.size = M.getMaxScaleOnAxis();
    const spin = V3(rnd() * 2, rnd() * 5, rnd() * 2).multiplyScalar(Math.min(1, sp / 6)), hipV = this.was.hip.v;
    for (const n of RJ) { const p = J[n].clone().applyMatrix4(M), h = (p.y - r.group.position.y) / 1.5, v = V3(vx * (0.78 + 0.46 * h), Math.max(vz, 0) * 0.4 + 0.6 + sp * 0.07 * h, -vy * (0.78 + 0.46 * h)); if (own) v.add(tA.subVectors(this.was[n].v, hipV).clampLength(0, 3.6).multiplyScalar(own)); P[n] = { p, v, o: V3(), T: V3(), on: false, hit: false }; }
    const links = LK.map(([a, b, k]) => [P[a], P[b], P[a].p.distanceTo(P[b].p), k || 0, EASY[a] / (EASY[a] + EASY[b])]), apart = APART.map(([a, b, d]) => [P[a], P[b], Math.min(d * this.size, P[a].p.distanceTo(P[b].p) + 0.03), EASY[a] / (EASY[a] + EASY[b])]);
    const f = frame(P.hip.p, P.chest.p, P.sF.p, P.sB.p, this.f); into(f, tA.set(vx, 0, -vy), tB); if (sp < 1) tB.set(rnd(), 0, rnd()); const a = Math.atan2(tB.x, tB.z), q = Math.random();
    this.way = this.force || (Math.abs(a) < 0.6 ? 'front' : Math.abs(a) > 2.5 ? 'back' : q < 0.5 ? 'front' : q < 0.74 ? 'back' : 'side'); this.flip = this.way === 'side' ? a < 0 : Math.random() < 0.5; this.down = -1; this.t = 0;
    if (this.way === 'back') for (const n of RJ) { const h = clamp((P[n].p.y - r.group.position.y) / 1.5); P[n].v.x += vx * (0.45 - 0.75 * h); P[n].v.z -= vy * (0.45 - 0.75 * h); P[n].v.y += 0.5 * (1 - h) * Math.min(1, sp / 5); }
    if (this.way !== 'side') spin.y += clamp(a * 4.6, -7, 7); for (const n of RJ) P[n].v.add(tA.crossVectors(spin, tB.subVectors(P[n].p, P.hip.p)));
    const B = r.board; B.updateMatrixWorld(true); return r.rag = { P, links, apart, b: { p: B.getWorldPosition(V3()), q: B.getWorldQuaternion(Q4()), v: V3(vx * 1.05, 1.6 + Math.random(), -vy * 1.05), w: V3(rnd() * 12, rnd() * 8, rnd() * 10) }, t: 0 };
  }
  want() {
    const M = this.moves, c = M && M['fall-' + this.way]; if (c) {
      const K = this.r.clips, o = this.pose || (this.pose = K.empty()); K.sample('fall-' + this.way, this.t * PACE / c.T, o); if (this.flip) K.mirror(o); const g = frame(o.hip, o.chest, o.sF, o.sB, this.g); for (const n of LIMB) into(g, tA.subVectors(o[n], LOW.has(n) ? o.hip : o.chest), this.rel[n]); return;
    }
    const a = OWN[this.way], b = OWN.curl, k = this.down < 0 ? 0 : ss(0, 0.25, this.down), R = this.rel, m = this.flip, at = (n, o) => { const q = m ? n[0] + (n[1] === 'F' ? 'B' : 'F') : n, u = a[q], v = b[q]; return o.set((m ? -1 : 1) * lerp(u[0], v[0], k), lerp(u[1], v[1], k), lerp(u[2], v[2], k)); };
    R.head.set(0, 0.165, 0.05 + 0.03 * k); for (const s of 'FB') { const x = s === 'F' ? 1 : -1; at('a' + s, R['a' + s]); at('k' + s, R['k' + s]); at('f' + s, R['f' + s]); tA.set(x * 0.182, -0.098, 0); tB.copy(R['a' + s]); tC.set(x * 0.6, -0.4, -0.7); ik(tA, tB, ARM[0], ARM[1], tC, R['e' + s]); }
  }
  step(dt, S, C) {
    const r = this.r, R = r.rag, P = R.P, n = 6, h = dt / n, size = this.size, f = this.f; R.t += dt; this.t += dt; if (this.down >= 0) this.down += dt; this.want();
    const gz = (x, z) => C.ground(x, -z).z, home = r.group.position;
    const out = (q, d) => { q.p.x = q.o.x; q.p.z = q.o.z; let g = gz(q.p.x, q.p.z) + d; for (let k = 0; k < 6 && g - q.p.y > 0.55; k++) { q.p.x += (home.x - q.p.x) * 0.35; q.p.z += (home.z - q.p.z) * 0.35; g = gz(q.p.x, q.p.z) + d; } if (q.p.y < g) q.p.y = Math.min(g, Math.max(q.p.y, home.y + d)); };
    const w = this.down < 0 ? 15 * ss(-0.04, 0.1, this.t) : lerp(10, 3.6, ss(0, 0.34, this.down));      // his strength: all of it on the way down, nearly none once he lies there
    const G = 9.81 * (1 + 2.2 * ss(1.3, 3.2, P.hip.p.y - home.y));      // off a roof the game is already down there: he may not hang in the air when it goes on
    for (let s = 0; s < n; s++) {
      frame(P.hip.p, P.chest.p, P.sF.p, P.sB.p, f); sum.set(0, 0, 0);
      for (const k of LIMB) {
        const q = P[k], o = P[LOW.has(k) ? 'hip' : 'chest']; from(f, this.rel[k], tA).multiplyScalar(size).add(o.p); if (q.on) tB.subVectors(tA, q.T).divideScalar(h).clampLength(0, 14); else { tB.copy(q.v); q.on = true; } q.T.copy(tA);
        const u = k === 'head' ? Math.max(w, 9) : w; tC.subVectors(tA, q.p).multiplyScalar(u * u).addScaledVector(tB.sub(q.v), 1.5 * u).clampLength(0, 190).multiplyScalar(h); q.v.add(tC); sum.addScaledVector(tC, 1 / EASY[k]);
      }
      for (const k of ['hip', 'chest']) P[k].v.addScaledVector(sum, -0.5 * EASY[k] * 0.55);      // whoever pulls his arms in is pulled himself
      for (const k of RJ) { const q = P[k]; q.o.copy(q.p); q.v.y -= G * h; q.p.addScaledVector(q.v, h); }
      for (let it = 0; it < 4; it++) {
        for (const [a, b, L, k, e] of R.links) { tA.subVectors(b.p, a.p); const d = tA.length() || 1e-4, m = (L - d) / d * (k ? 0.6 : 1); a.p.addScaledVector(tA, -m * e); b.p.addScaledVector(tA, m * (1 - e)); }
        for (const [a, b, L, e] of R.apart) { tA.subVectors(b.p, a.p); const d = tA.length() || 1e-4; if (d >= L) continue; const m = (L - d) / d * 0.7; a.p.addScaledVector(tA, -m * e); b.p.addScaledVector(tA, m * (1 - e)); }
        for (const s of 'FB') { this.joint(P['h' + s], P['k' + s], P['f' + s], f.z, 1); this.joint(P['s' + s], P['e' + s], P['a' + s], f.z, -1); }
        for (const k of RJ) { const q = P[k], d = RR[k], g = gz(q.p.x, q.p.z) + d; if (q.p.y < g) { if (g - q.p.y > 0.55) out(q, d); else q.p.y = g; q.hit = true; if (this.down < 0 && (k === 'hip' || k === 'chest' || k === 'head')) this.down = 0; } }
      }
      const calm = 0.35 + (this.down > 0.2 ? 3 * ss(0.2, 0.5, this.down) : 0);
      for (const k of RJ) { const q = P[k]; q.v.subVectors(q.p, q.o).divideScalar(h); if (q.hit) { const m = Math.exp(-(TRUNK.has(k) ? 6.2 : 4.2) * h); q.v.x *= m; q.v.z *= m; if (q.v.y > 0.6) q.v.y *= 0.8; q.hit = false; } q.v.multiplyScalar(Math.exp(-calm * h)); if (q.v.lengthSq() > 200) q.v.setLength(14); }
    }
    const k0 = ss(0.25, 1.0, R.t) * 7 * dt, dx = (home.x - P.hip.p.x) * k0, dz = (home.z - P.hip.p.z) * k0; for (const k of RJ) { const q = P[k]; q.p.x += dx; q.p.z += dz; q.T.x += dx; q.T.z += dz; }
    const b = R.b; b.v.y -= G * dt; b.p.addScaledVector(b.v, dt); const g = gz(b.p.x, b.p.z) + 0.05;
    if (b.p.y < g) { if (g - b.p.y > 0.6) { b.p.x -= b.v.x * dt; b.p.z -= b.v.z * dt; b.v.x *= -0.3; b.v.z *= -0.3; b.p.y = Math.max(b.p.y, Math.min(gz(b.p.x, b.p.z), home.y + 0.3) + 0.05); } else { b.p.y = g; b.v.y = Math.abs(b.v.y) > 0.8 ? Math.abs(b.v.y) * 0.35 : 0; b.v.x *= Math.exp(-2.2 * dt); b.v.z *= Math.exp(-2.2 * dt); b.w.multiplyScalar(Math.exp(-7 * dt)); tE.set(0, 1, 0).applyQuaternion(b.q); qA.setFromUnitVectors(tE, tD.set(0, tE.y < 0 ? -1 : 1, 0)); qB.copy(qA).multiply(b.q); b.q.slerp(qB, 1 - Math.exp(-9 * dt)); } }
    const wl = b.w.length(); if (wl > 0.01) b.q.premultiply(qA.setFromAxisAngle(tA.copy(b.w).divideScalar(wl), wl * dt)); this.show();
  }
  joint(a, m, b, z, sgn) {
    tA.subVectors(b.p, a.p); const l = tA.lengthSq(); if (l < 1e-6) return; tB.subVectors(m.p, a.p); tB.addScaledVector(tA, -tB.dot(tA) / l); const q = tB.dot(z) * sgn; if (q > -0.004) return; const d = (0.004 - q) * sgn * 0.35; m.p.addScaledVector(z, d); a.p.addScaledVector(z, -d * 0.35); b.p.addScaledVector(z, -d * 0.65);
  }
  show() {
    const r = this.r, P = r.rag.P, b = r.rag.b; r.group.updateMatrixWorld(true); const I = mA.copy(r.body.root.matrixWorld).invert(), J = r.body.J, IT = mB.copy(r.turn.matrixWorld).invert(); for (const k of RJ) J[k].copy(P[k].p).applyMatrix4(I);
    const side = J.sideways.subVectors(J.sF, J.sB).normalize(), up = tA.subVectors(J.chest, J.hip).normalize(), fw = V3().crossVectors(side, up).normalize(), hs = V3().subVectors(J.hF, J.hB).normalize(), hf = V3().crossVectors(hs, up).normalize();
    J.hipQ.setFromRotationMatrix(mC.makeBasis(hs, V3().crossVectors(hf, hs), hf)); const hu = V3().subVectors(J.head, J.chest).normalize(), hr = V3().crossVectors(hu, fw).normalize(); J.headQ.setFromRotationMatrix(mC.makeBasis(hr, hu, V3().crossVectors(hr, hu)));
    for (const s of ['F', 'B']) {
      bend(J['s' + s], J['e' + s], J['a' + s], tB, fw, -1); J['arm' + s].copy(tB); bend(J['h' + s], J['k' + s], J['f' + s], tB, hf, 1); J['leg' + s].copy(tB);
      const y = V3().subVectors(J['k' + s], J['f' + s]).normalize(), x = V3().crossVectors(y, tB).normalize(); J['ft' + s].setFromRotationMatrix(mC.makeBasis(x, y, V3().crossVectors(x, y))); J['ft' + s].multiply(qA.setFromAxisAngle(FX, 0.5));
    }
    r.body.write(); r.board.position.copy(b.p).applyMatrix4(IT); r.turn.getWorldQuaternion(qA); r.board.quaternion.copy(qA.invert()).multiply(b.q);
  }
  get can() { const M = this.moves; return !!(M && M['get-up-front'] && M['get-up-back']); }
  rise() {
    const r = this.r, J = r.body.J, f = frame(J.hip, J.chest, J.sF, J.sB, this.f), face = f.z.y < 0 ? 'front' : 'back', b = { p: r.board.position.clone(), q: r.board.quaternion.clone() }; this.ok = 0; if (!this.can) return { t: 0, T: 0.4, b };
    const c = this.moves['get-up-' + face], o = c.f[0], a = v => Math.atan2(v.x, v.z), yaw = Math.atan2(Math.sin(a(f.y) - a(tA.subVectors(o.chest, o.hip))), Math.cos(a(f.y) - a(tA))); r.clips.adopt(J); return { t: 0, T: c.T / PACE, clip: 'get-up-' + face, yaw, off: V3().subVectors(J.hip, o.hip), b };
  }
}
