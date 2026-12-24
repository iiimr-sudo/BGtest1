import * as THREE from 'three';
import { ARM, LEG, ik } from './body.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q4 = () => new THREE.Quaternion(), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const P = ['hip', 'chest', 'head', 'sideways', 'sF', 'eF', 'aF', 'hF', 'kF', 'fF', 'armF', 'legF', 'sB', 'eB', 'aB', 'hB', 'kB', 'fB', 'armB', 'legB'], Q = ['hipQ', 'headQ', 'ftF', 'ftB', 'wrF', 'wrB'];
const TOP = ['hip', 'chest', 'head', 'sF', 'eF', 'aF', 'sB', 'eB', 'aB', 'hF', 'hB'], DECK = { F: V3(0.2, 0.145, 0), B: V3(-0.215, 0.145, 0) }, SX = 0.182, SCALE = 0.86, LOW = 0.76, UP = V3(0, 1, 0), FX = V3(1, 0, 0), ONE = Q4();
const blank = () => { const o = {}; for (const n of P) o[n] = V3(); for (const n of Q) o[n] = Q4(); return o; };
const tA = V3(), tB = V3(), tC = V3(), qA = Q4();

export class Clips {
  constructor(d) {
    this.fps = d.fps || 30; this.m = {};
    for (const [n, c] of Object.entries(d.moves)) {
      const f = c.frames.map(k => { const o = {}; for (const j of P) o[j] = V3(...k[j]); for (const j of Q) o[j] = Q4().set(...(k[j] || [0, 0, 0, 1])); return o; }), m = this.m[n] = { f, loop: !!c.loop, speed: c.speed || 0, T: (c.loop ? f.length : f.length - 1) / this.fps, at: 0 };
      if (m.speed) { let b = -9; f.forEach((k, i) => { if (k.fF.z > b) { b = k.fF.z; m.at = i / f.length; } }); }      // where the front foot is furthest ahead: there walk, run and our own steps meet
    }
    this.A = blank(); this.B = blank(); this.C = blank(); this.t = 0; this.w = 0; this.arm = { F: 1, B: 1 }; this.cr = 0; this.low = 0; this.st = 0; this.on = '';
  }
  sample(n, p, o) {
    const m = this.m[n], N = m.f.length, x = m.loop ? (p - Math.floor(p)) * N : clamp(p) * (N - 1), i = Math.floor(x), a = m.f[i % N], b = m.f[m.loop ? (i + 1) % N : Math.min(N - 1, i + 1)], k = x - i;
    for (const j of P) o[j].lerpVectors(a[j], b[j], k); for (const j of Q) o[j].slerpQuaternions(a[j], b[j], k); return o;
  }
  blend(o, b, w) { if (w <= 0) return o; for (const j of P) o[j].lerp(b[j], w); for (const j of Q) o[j].slerp(b[j], w); return o; }
  gear(v) {
    const { walk: w, run: r } = this.m, run = !r ? 0 : !w ? 1 : ss(lerp(w.speed, r.speed, 0.3) * SCALE, lerp(w.speed, r.speed, 0.7) * SCALE, v), own = lerp(w ? w.speed : r.speed, r ? r.speed : w.speed, run) * SCALE, T = lerp(w ? w.T : r.T, r ? r.T : w.T, run), q = v / own;
    return { run, k: clamp(Math.sqrt(q), 0.75, 1.3), rate: q / T };      // faster than it was made for: longer steps as well as quicker ones
  }
  get steps() { return !!(this.m.walk || this.m.run); }
  pace(v) { const g = this.gear(v); return g.rate / g.k; }

  apply(r, dt, S, C) {
    const b = r.body, J = b.J, M = this.m, v = Math.abs(S.v), st = C.steer || 0, foot = S.foot; this.t += dt; let want = 0, fast = 9, aF = 1, aB = 1, o = null;
    if (foot) {
      if (this.on !== 'foot') { this.on = 'foot'; this.w = 0; this.st = this.t; }
      const walk = ss(0.06, 0.7, v), g = this.steps && this.gear(v); want = S.fair || S.climb > 0 || S.hook || S.hang || S.tag ? 0 : 1; if (walk > 0 ? !g : !M.stand) want = 0; fast = want ? 9 : 22;
      if (M.stand) o = this.sample('stand', (this.t - this.st) / M.stand.T, this.A);
      if (g && walk > 0) {
        const q = this.B; if (M.walk && g.run < 1) this.sample('walk', r.ph + M.walk.at, q); if (M.run && g.run > 0) { if (g.run < 1 && M.walk) this.blend(q, this.sample('run', r.ph + M.run.at, this.C), g.run); else this.sample('run', r.ph + M.run.at, q); }
        for (const s of 'FB') q['f' + s].z = q['h' + s].z + (q['f' + s].z - q['h' + s].z) * g.k; o = o ? this.blend(o, q, walk) : q;
      }
      if (r.cheer > 0 || r.toss) aF = 0;
    } else {
      if (this.on !== 'board') { this.on = 'board'; this.w = 0; }
      const push = M.push && S.pushT > 0 && S.pushT < 0.55 && v > 0.1 && S.v > 0, free = M.cruise && !S.air && !S.grind && !S.manual && !S.flip && !S.fin && !S.grab && !S.wall && !S.hook && !S.vert && !(S.charge > 0) && !(r.still > 0.35) && !(r.hs > 0) && S.v >= 0; want = free ? 1 - 0.65 * ss(0.15, 1, Math.abs(st)) : 0; fast = want ? 8 : 24;
      if (S.pushT > 0 && S.pushT < 0.55 && v > 0.1 && !push) want = 0;
      if (M.cruise) {
        const p = push ? 1 - S.pushT / 0.55 : 0, wp = push ? ss(0, 0.12, p) : 0; if (push && p > 0.3) this.cr = 0; else this.cr += dt; o = this.sample('cruise', this.cr / M.cruise.T, this.A); if (push) { this.blend(o, this.sample('push', p, this.B), wp); if (want > 0) want = Math.max(want, wp * 0.85); }
        const go = ss(1.5, 7, C.moving), sink = Math.max(0, o.hip.y - lerp(0.9, LOW, go)) * (push ? 0.6 : 1); this.low += (sink - this.low) * (1 - Math.exp(-5 * dt));
        if (this.low > 0.001) { const q = this.low; tC.copy(o.hip); qA.setFromAxisAngle(FX, q * 1.9); for (const n of TOP) if (n !== 'hip' && n !== 'hF' && n !== 'hB') o[n].sub(tC).applyQuaternion(qA).add(tC); o.sideways.applyQuaternion(qA); for (const n of TOP) { o[n].y -= q; o[n].z -= q * 0.35; } }
        const land = clamp(-r.sp * 3, 0, 0.6); aF = aB = 1 - ss(0.05, 0.3, land); if (r.cheer > 0) aF = aB = 0; if (r.toss) aF = 0;
        for (const s of 'FB') { r.onDeck(DECK[s].x, DECK[s].z, 0.05, tA); const f = o['f' + s]; f.sub(DECK[s]); if (!(push && s === 'B')) f.clampLength(0, 0.03); f.add(tA); o['ft' + s].premultiply(r.board.quaternion); }
      }
    }
    if (!o) want = 0; this.w += (want - this.w) * (1 - Math.exp(-fast * dt)); if (want === 0 && this.w < 0.01) this.w = 0; const k1 = 1 - Math.exp(-12 * dt); this.arm.F += (aF - this.arm.F) * k1; this.arm.B += (aB - this.arm.B) * k1;
    const w = this.w; if (!w || !o) { J.wrF = J.wrB = null; return; }
    const sp = clamp(r.sp, -0.42, 0.06); for (const n of TOP) o[n].y += sp; for (const n of ['chest', 'head', 'sF', 'eF', 'aF', 'sB', 'eB', 'aB']) o[n].z += clamp(-sp * 0.35, 0, 0.12);
    const wide = b.shoulder - SX; if (Math.abs(wide) > 1e-4) for (const [s, i] of [['F', 1], ['B', -1]]) for (const n of ['s', 'e', 'a']) o[n + s].addScaledVector(o.sideways, i * wide);
    if (foot && st) { qA.setFromAxisAngle(UP, st * 0.4 * ss(0.5, 3, v)); o.headQ.premultiply(qA); }
    this.settle(b, o, w, this.arm, foot);
  }
  street(p, v, dt, free) {
    const b = p.b, J = b.J, M = this.m, size = b.root.scale.y, q = p.mv || (p.mv = { t: p.seed, w: 0, arm: { F: 1, B: 1 } }), walk = ss(0.06, 0.7, v), chat = p.kind === 'chat'; q.t += dt; const want = free && (walk > 0 ? this.steps : M.stand) ? 1 : 0;
    q.w += (want - q.w) * (1 - Math.exp(-(want ? 5 : 14) * dt)); q.arm.F = chat ? 0 : 1; if (q.w < 0.01) { if (J.wrF) J.wrF = J.wrB = null; return false; }
    let o = M.stand && walk < 1 ? this.sample('stand', q.t / M.stand.T * 0.8, this.A) : null;
    if (this.steps && walk > 0) {
      const u = v * SCALE / size, g = this.gear(u), B = this.B; if (M.walk && g.run < 1) this.sample('walk', p.ph + M.walk.at, B); if (M.run && g.run > 0) { if (g.run < 1 && M.walk) this.blend(B, this.sample('run', p.ph + M.run.at, this.C), g.run); else this.sample('run', p.ph + M.run.at, B); }
      for (const s of 'FB') B['f' + s].z = B['h' + s].z + (B['f' + s].z - B['h' + s].z) * g.k; o = o ? this.blend(o, B, walk) : B;
    }
    if (!o) return false;
    const old = p.spec.age ? 0.13 : 0; if (old) { tC.copy(o.hip); qA.setFromAxisAngle(FX, old); for (const n of TOP) if (n !== 'hip' && n !== 'hF' && n !== 'hB') o[n].sub(tC).applyQuaternion(qA).add(tC); o.sideways.applyQuaternion(qA); }      // the old ones stoop
    qA.setFromAxisAngle(UP, p.E.look); o.headQ.premultiply(qA); const wide = b.shoulder - SX; if (Math.abs(wide) > 1e-4) for (const [s, i] of [['F', 1], ['B', -1]]) for (const n of ['s', 'e', 'a']) o[n + s].addScaledVector(o.sideways, i * wide);
    this.settle(b, o, q.w, q.arm, true); return true;
  }
  paceOf(p, v) { return this.steps ? this.pace(v * SCALE / p.b.root.scale.y) : v * 0.74; }
  settle(b, o, w, arm, foot) {
    const J = b.J;
    for (const s of 'FB') { const h = arm[s]; if (h > 0.995) continue; tA.subVectors(J['a' + s], J['s' + s]).add(o['s' + s]); tB.subVectors(J['e' + s], J['s' + s]).add(o['s' + s]); o['a' + s].lerp(tA, 1 - h); o['e' + s].lerp(tB, 1 - h); o['wr' + s].slerp(ONE, 1 - h); }
    const hintE = {}, hintK = {}; for (const s of 'FB') { hintE[s] = this.dir(J['s' + s], J['e' + s], J['a' + s]); hintK[s] = this.dir(J['h' + s], J['k' + s], J['f' + s]); }
    for (const n of P) J[n].lerp(o[n], w); for (const n of ['hipQ', 'headQ', 'ftF', 'ftB']) J[n].slerp(o[n], w); J.sideways.normalize();
    let over = 0; for (const s of 'FB') { const h = J['h' + s], f = J['f' + s], L = (LEG[0] + LEG[1]) * 0.997, dx = h.x - f.x, dz = h.z - f.z, y = Math.sqrt(Math.max(0, L * L - dx * dx - dz * dz)); if (f.y < 0.12 || !foot) over = Math.max(over, h.y - f.y - y); } if (over > 0 && over < 0.25) for (const n of TOP) J[n].y -= over;
    for (const s of 'FB') {
      tC.copy(this.dir(o['s' + s], o['e' + s], o['a' + s])); hintE[s].lerp(tC, w); ik(J['s' + s], J['a' + s], ARM[0], ARM[1], hintE[s], J['e' + s]);
      tC.copy(this.dir(o['h' + s], o['k' + s], o['f' + s])); hintK[s].lerp(tC, w); ik(J['h' + s], J['f' + s], LEG[0], LEG[1], hintK[s], J['k' + s]); J['arm' + s].normalize(); J['leg' + s].normalize();
      (J['wr' + s] || (J['wr' + s] = Q4())).slerpQuaternions(ONE, o['wr' + s], w);
    }
    b.write();
  }
  dir(a, m, b) { const d = V3().subVectors(b, a), e = V3().subVectors(m, a), l = d.lengthSq(); if (l > 1e-8) e.addScaledVector(d, -e.dot(d) / l); return e.lengthSq() > 1e-8 ? e.normalize() : e.set(0, 0, 1); }
}
export const PLAY = { now: null };      // the ones the street uses (life.js)
export async function loadClips(url) { const q = await fetch(url); if (!q.ok) throw new Error('movements ' + q.status); return PLAY.now = new Clips(await q.json()); }
