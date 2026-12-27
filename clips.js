import * as THREE from 'three';
import { ARM, LEG, ik } from './body.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q4 = () => new THREE.Quaternion(), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const P = ['hip', 'chest', 'head', 'sideways', 'sF', 'eF', 'aF', 'hF', 'kF', 'fF', 'armF', 'legF', 'sB', 'eB', 'aB', 'hB', 'kB', 'fB', 'armB', 'legB'], Q = ['hipQ', 'headQ', 'ftF', 'ftB', 'wrF', 'wrB', 'chR'], TW = ['twF', 'twB', 'tkF', 'tkB'];      // TW: the twist of forearms and shins, in radians
const near = (a, b) => b + Math.round((a - b) / (2 * Math.PI)) * 2 * Math.PI;      // the same angle as b, on a's side of the circle
const HANGS = new Set(['stand', 'listen', 'talk', 'talk-big', 'point', 'laugh', 'chant', 'cheer', 'cheer-2', 'cheer-3']);      // movements in which arms may hang down (tuck)
const TOP = ['hip', 'chest', 'head', 'sF', 'eF', 'aF', 'sB', 'eB', 'aB', 'hF', 'hB'], DECK = { F: V3(0.2, 0.145, 0), B: V3(-0.215, 0.145, 0) }, SX = 0.182, SCALE = 0.86, LOW = 0.76, UP = V3(0, 1, 0), FX = V3(1, 0, 0), ONE = Q4();
const blank = () => { const o = {}; for (const n of P) o[n] = V3(); for (const n of Q) o[n] = Q4(); for (const n of TW) o[n] = 0; o.paF = o.paB = 0; for (const j of FG) { o[j] = [0, 0, 0, 0, 0, 0]; o[j].w = 0; } return o; }, FG = ['fgF', 'fgB'];
const WHOLE = { F: 1, B: 1 }, tA = V3(), tB = V3(), tC = V3(), tG = V3(), qA = Q4(), qB = Q4(), qC = Q4();

const GRAB = { Indy: ['grab-indy', 'B'], Melon: ['grab-melon', 'F'], Method: ['grab-method', 'F'], Nosegrab: ['grab-nose', 'F'], Tailgrab: ['grab-tail', 'B'],
  Stalefish: ['grab-stale', 'B'], 'Crail Grab': ['grab-crail', 'B'], 'Rocket Air': ['grab-rocket', 'FB'], Airwalk: ['grab-airwalk', 'F'], Benihana: ['grab-beni', 'B'], Japan: ['grab-japan', 'F'], Madonna: ['grab-madonna', 'F'] },      // the movement, the hands that hold the board
  LOOSE = { 'grab-rocket': 'FB', 'grab-airwalk': 'FB', 'grab-beni': 'B', 'grab-madonna': 'F', boneless: 'F', 'no-comply': 'F' },      // feet that leave the board
  SPOT = { pogo: 'pogo', spogo: 'pogo', truck: 'truckstand', casper: 'casper', anti: 'anti-casper', rail: 'to-rail', onefoot: 'one-foot', space: 'spacewalk' }, HOPS = 4 * Math.PI / 6.8, GRIP = { pogo: 'B', truckstand: 'B' },      // HOPS: four hops of the board (flatBoard in rider.js), then the round begins again
  HEEL = new Set(['hf', 'vhf', 'inw', 'dhf', 'thf']), FZ = V3(0, 0, 1);
const MELT = { boneless: 0.06, 'no-comply': 0.06, pogo: 0.12, truckstand: 0.14, casper: 0.14, 'anti-casper': 0.14, 'to-rail': 0.14, 'one-foot': 0.2, spacewalk: 0.2, 'grab-madonna': 0.24, 'grab-beni': 0.24, 'grab-airwalk': 0.22, 'grab-rocket': 0.22, 'grab-crail': 0.22, 'grab-japan': 0.22, flip: 0.08, grab: 0.17, manual: 0.16, 'nose-manual': 0.16, slide: 0.14, 'slide-back': 0.14, wall: 0.15, 'stand-board': 0.45, 'get-up-front': 0.2, 'get-up-back': 0.2, win: 0.16 };
const THAW = { 'foot-jump': 0.07, 'foot-air': 0.16, 'step-up': 0.05, hang: 0.16, 'hang-right': 0.14, 'hang-left': 0.14, 'pull-up': 0.08, cable: 0.14, spray: 0.24, go: 0.16 }, LOW4 = ['kF', 'fF', 'kB', 'fB', 'legF', 'legB'], THROW0 = 2 / 30, SWING = 18;      // how long one movement takes to become the next (seconds)

const RIDER = { turn: 0.9, tilt: 1.1, swing: 1.1, odd: 0.08, bend: 0.04, lean: 0.035, nod: 0.02, board: true };      // how the skater walks: loose, a little cocky
const TALL = { walk: [8, 3], run: [24, 2], stand: [6, 5], listen: [6, 5], wait: [6, 5], talk: [7, 5], 'talk-big': [10, 8], umbrella: [7, 8], sell: [10, 16], trumpet: [12, 16], guitar: [12, 16], drum: [10, 16], clap: [12, 18], chant: [14, 18], cheer: [14, 16], 'cheer-2': [16, 14], 'cheer-3': [16, 10], laugh: [22, 14] }, STRIDES = [0.75, 0.9, 1, 1.15, 1.3], RISE = 0.05;
const NICO = { walk: 'walk-nico', run: 'run-nico', stand: 'stand' };
const WIDE = { talk: 0.72, 'talk-big': 0.78, listen: 0.7, wait: 0.68, clap: 0.8, sell: 0.8 };
const foothold = seed => { const h = n => { const x = Math.sin(seed * 7.13 + n * 41.7) * 24634.634; return x - Math.floor(x); }, side = h(1) < 0.5 ? 1 : -1; return { side, z: side * (0.03 + 0.05 * h(2)), out: 0.14 + 0.26 * h(3), in: 0.12 * h(4) }; };
const gaitOf = p => { const o = p.own || p.spec, f = o.fem ? 'stand-woman' : 'stand-easy', q = o.age ? 'old' : o.pace || (o.fem ? 'woman' : 'easy'); return { walk: 'walk-' + q, run: 'run-easy', stand: o.age ? 'stand-old' : f }; };
const ONCE = new Set(['startle', 'startle-2', 'point']), JOY = new Set(['cheer', 'cheer-2', 'cheer-3', 'clap', 'laugh', 'talk-big']);      // the street: played once from the start; what somebody who is happy does
export const SHY = { off: false };      // off: everybody as before, to compare
export class Clips {
  constructor(d) {
    this.fps = d.fps || 30; this.m = {};
    for (const [n, c] of Object.entries(d.moves)) {
      const f = c.frames.map(k => { const o = {}; for (const j of P) o[j] = V3(...k[j]); for (const j of Q) o[j] = Q4().set(...(k[j] || [0, 0, 0, 1])); for (const j of TW) o[j] = k[j] || 0; for (const j of FG) if (k[j]) o[j] = k[j]; return o; }), m = this.m[n] = { f, loop: !!c.loop, speed: c.speed || 0, T: (c.loop ? f.length : f.length - 1) / this.fps, at: 0 };
      if (m.speed) { let b = -9; f.forEach((k, i) => { if (k.fF.z > b) { b = k.fF.z; m.at = i / f.length; } }); }      // where the front foot is furthest ahead: there walk, run and our own steps meet
    }
    { const f = Object.values(this.m)[0].f[0], l = s => [f['h' + s].distanceTo(f['k' + s]), f['k' + s].distanceTo(f['f' + s])]; this.legs = { F: l('F'), B: l('B') }; }
    for (const n in TALL) if (this.m[n]) this.m[n].tall = this.standUp(this.m[n], ...TALL[n]);
    this.nico = NICO; this.A = blank(); this.B = blank(); this.C = blank(); this.t = 0; this.w = 0; this.hd = { F: V3(), B: V3() }; this.hn = {}; this.loose = { F: 0, B: 0 }; this.free = 0; this.arm = { F: 1, B: 1 }; this.cr = 0; this.low = 0; this.st = 0; this.on = '';
    this.from = blank(); this.last = blank(); this.state = ''; this.ft = this.fT = 1; this.turn = this.rb = this.pk = this.ck = this.lw = this.lk = this.vz = this.aT = this.ap = this.dl = this.hs = this.sp = 0; this.th = -1; this.fl = 9; this.ld = 9;
  }
  sample(n, p, o) {
    const m = this.m[n], N = m.f.length, x = m.loop ? (p - Math.floor(p)) * N : clamp(p) * (N - 1), i = Math.floor(x), a = m.f[i % N], b = m.f[m.loop ? (i + 1) % N : Math.min(N - 1, i + 1)], k = x - i;
    for (const j of P) o[j].lerpVectors(a[j], b[j], k); for (const j of Q) o[j].slerpQuaternions(a[j], b[j], k); for (const j of TW) o[j] = lerp(a[j], near(a[j], b[j]), k); o.paF = o.paB = 0; for (const j of FG) { const h = o[j], u = a[j]; if ((h.w = u ? 1 : 0)) for (let q = 0; q < 6; q++) h[q] = lerp(u[q], b[j][q], k); } return o;
  }
  standUp(m, bend, win) {
    const N = m.f.length, reach = {}; for (const s of 'FB') { const [a, b] = this.legs[s]; reach[s] = Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(bend * Math.PI / 180)); }
    return (m.speed ? STRIDES : [1]).map(k => { const raw = m.f.map(o => { let u = RISE; for (const s of 'FB') { const h = o['h' + s], f = o['f' + s], dx = h.x - f.x, dz = (h.z - f.z) * k; u = Math.min(u, f.y + Math.sqrt(Math.max(0, reach[s] ** 2 - dx * dx - dz * dz)) - h.y); } return Math.max(-0.06, u); });
      const near = f => raw.map((_, i) => { let u = f ? 0 : 9; for (let j = -win; j <= win; j++) { const q = ((i + j) % N + N) % N; if (f) u += f[q] / (2 * win + 1); else u = Math.min(u, raw[q]); } return u; }); return Float32Array.from(near(near(null))); });
  }
  tall(n, p, o, k = 1) {
    const T = this.m[n] && this.m[n].tall; if (!T || SHY.off) return o; const N = T[0].length, x = (p - Math.floor(p)) * N, i = Math.floor(x) % N, j = (i + 1) % N, at = t => lerp(t[i], t[j], x - Math.floor(x)); let y;
    if (T.length === 1) y = at(T[0]); else { let q = 0; while (q < STRIDES.length - 2 && k > STRIDES[q + 1]) q++; y = lerp(at(T[q]), at(T[q + 1]), clamp((k - STRIDES[q]) / (STRIDES[q + 1] - STRIDES[q]))); }
    for (const t of TOP) o[t].y += y; for (const s of 'FB') o['k' + s].y += y * 0.5; return o;
  }
  empty() { return blank(); }
  adopt(J) { const o = this.last; for (const n of P) o[n].copy(J[n]); for (const n of ['hipQ', 'headQ', 'ftF', 'ftB']) o[n].copy(J[n]); o.wrF.identity(); o.wrB.identity(); o.chR.identity(); for (const n of TW) o[n] = 0; this.on = 'board'; this.state = 'fall'; this.w = 1; this.mem = {}; this.ck = this.turn = this.lw = 0; this.sky = false; this.arm.F = this.arm.B = 1; }
  blend(o, b, w) { if (w <= 0) return o; for (const j of P) o[j].lerp(b[j], w); for (const j of Q) o[j].slerp(b[j], w); for (const j of TW) o[j] = lerp(o[j], near(o[j], b[j]), w); o.paF = lerp(o.paF, b.paF, w); o.paB = lerp(o.paB, b.paB, w); for (const j of FG) { const h = o[j], u = b[j], W = lerp(h.w, u.w, w); if (W > 0) for (let q = 0; q < 6; q++) h[q] = (h[q] * h.w * (1 - w) + u[q] * u.w * w) / W; h.w = W; } return o; }
  copy(o, b) { for (const j of P) o[j].copy(b[j]); for (const j of Q) o[j].copy(b[j]); for (const j of TW) o[j] = b[j]; o.paF = b.paF; o.paB = b.paB; for (const j of FG) { for (let q = 0; q < 6; q++) o[j][q] = b[j][q]; o[j].w = b[j].w; } }
  mirror(o) {
    for (const n of ['s', 'e', 'a', 'h', 'k', 'f', 'arm', 'leg']) { const a = o[n + 'F'], b = o[n + 'B']; tC.copy(a); a.copy(b); b.copy(tC); a.x *= -1; b.x *= -1; } for (const n of ['hip', 'chest', 'head']) o[n].x *= -1; o.sideways.y *= -1; o.sideways.z *= -1;
    const m = q => q.set(q.x, -q.y, -q.z, q.w); for (const n of ['ft', 'wr']) { const a = o[n + 'F'], b = o[n + 'B']; qA.copy(a); a.copy(b); b.copy(qA); m(a); m(b); } m(o.hipQ); m(o.headQ); m(o.chR); for (const n of ['tw', 'tk']) { const a = o[n + 'F']; o[n + 'F'] = -o[n + 'B']; o[n + 'B'] = -a; } { const a = o.fgF; o.fgF = o.fgB; o.fgB = a; } return o;
  }
  onHead(o, y) { qA.setFromAxisAngle(FZ, Math.PI); for (const n of P) { const v = o[n]; if (n === 'sideways' || n.startsWith('arm') || n.startsWith('leg')) v.applyQuaternion(qA); else { v.y -= y; v.applyQuaternion(qA); } } for (const n of ['hipQ', 'headQ', 'ftF', 'ftB']) o[n].premultiply(qA); return o; }
  bow(o, ax, a) { tC.copy(o.hip); qA.setFromAxisAngle(ax, a); for (const n of TOP) if (n !== 'hip' && n !== 'hF' && n !== 'hB') o[n].sub(tC).applyQuaternion(qA).add(tC); o.sideways.applyQuaternion(qA); }
  gear(v, G = null) {
    const w = this.of(G, 'walk'), r = this.of(G, 'run'), run = !r ? 0 : !w ? 1 : ss(lerp(w.speed, r.speed, 0.3) * SCALE, lerp(w.speed, r.speed, 0.7) * SCALE, v), own = lerp(w ? w.speed : r.speed, r ? r.speed : w.speed, run) * SCALE, T = lerp(w ? w.T : r.T, r ? r.T : w.T, run), q = v / own;
    return { run, k: clamp(Math.sqrt(q), 0.75, 1.3), rate: q / T };      // faster than it was made for: longer steps as well as quicker ones
  }
  own(G, n) { const k = G && G[n]; return k && this.m[k] ? k : n; }
  of(G, n) { return this.m[this.own(G, n)]; }
  stride(ph, g, q, G = null) {
    const nw = this.own(G, 'walk'), nr = this.own(G, 'run'), w = this.m[nw], r = this.m[nr]; if (w && g.run < 1) this.tall(nw, ph + w.at, this.sample(nw, ph + w.at, q), g.k);
    if (r && g.run > 0) { if (g.run < 1 && w) this.blend(q, this.tall(nr, ph + r.at, this.sample(nr, ph + r.at, this.C), g.k), g.run); else this.tall(nr, ph + r.at, this.sample(nr, ph + r.at, q), g.k); } return q;
  }
  get steps() { return !!(this.m.walk || this.m.run); }
  pace(v, G = null) { const g = this.gear(v, G); return g.rate / g.k; }

  apply(r, dt, S, C) {
    const b = r.body, J = b.J, M = this.m, v = Math.abs(S.v), st = C.steer || 0, foot = S.foot; this.t += dt; let want = 0, fast = 9, aF = 1, aB = 1, o = null;
    if (foot) {
      if (this.on !== 'foot') { this.on = 'foot'; this.w = 0; this.st = this.t; this.state = ''; this.sky = false; this.fl = 9; this.lw = 0; }
      const walk = ss(0.06, 0.7, v), g = this.steps && this.gear(v, NICO), h = S.hang, has = n => M[n] ? n : null, own = S.hang || S.hook || S.tag || S.climb > 0 || S.fair;
      if (S.fair && !this.sky) this.jp = S.vz > 2.5 && !h; this.jt = S.fair ? (this.sky ? this.jt + dt : 0) : 0;
      const now = h ? (h.u > 0 ? has('pull-up') : !S.tag && Math.abs(h.sh) > 0.25 ? has(h.sh > 0 ? 'hang-right' : 'hang-left') : has('hang')) : S.tag ? has('spray') : S.hook ? has('cable') : S.climb > 0 ? has('step-up') : S.fair ? (this.jp && M['foot-jump'] && this.jt < M['foot-jump'].T ? 'foot-jump' : has('foot-air')) : (walk > 0 ? g : M.stand) ? 'go' : null;
      want = now ? 1 : 0; fast = now ? (own ? 30 : 9) : 22;
      if (now !== this.state) {
        if (this.sky && now === 'go' && M['foot-land']) { this.fl = 0; this.lk = ss(1, 7, -this.vz); }
        if (this.state && this.w > 0) { this.copy(this.from, this.last); this.ft = 0; this.fT = this.fl === 0 ? 0.07 : THAW[now] || 0.15; } else this.ft = this.fT = 1; if (!/^hang/.test(now || '') || !/^hang/.test(this.state)) this.hs = 0; this.state = now || ''; this.ap = 0;
      }
      this.sky = !!S.fair && !h && !S.hook; if (S.fair) this.vz = S.vz; else this.fl += dt; this.ap += dt; this.lw = 0;
      if (now === 'go') {
        if (M.stand) { const n = this.own(NICO, 'stand'), u = (this.t - this.st) / M[n].T; o = this.tall(n, u, this.sample(n, u, this.A)); }
        if (g && walk > 0) {
          const q = this.stride(r.ph, g, this.B, NICO);
          for (const s of 'FB') q['f' + s].z = q['h' + s].z + (q['f' + s].z - q['h' + s].z) * g.k; o = o ? this.blend(o, q, walk) : q; if (!M['walk-nico']) this.live(o, RIDER, walk, g.run); o.paB = 0;      // the other hand holds the board
         
        }
        const L = M['foot-land']; if (L && this.fl < L.T) { this.lw = lerp(0.25, 1, this.lk) * (1 - ss(0.55, 1, this.fl / L.T)) * (1 - 0.75 * ss(0.8, 3.5, v)); this.blend(o, this.sample('foot-land', this.fl / L.T, this.C), this.lw); }      // running on, he only gives a little
      } else if (now) {
        const along = now === 'hang-right' || now === 'hang-left', m = M[now]; if (along) this.hs += Math.abs(h.sh) * 1.25 * dt / 0.9;
        if (now === 'spray') {      // the picture of the movement whose hand is nearest to the can; it never runs faster than two rounds a second
          let best = 0, bd = 1e9; const N = m.f.length; for (let i = 0; i < N; i += 2) { const a = m.f[i].aF, e = Math.abs(((i / N - this.sp) % 1 + 1.5) % 1 - 0.5), d = Math.abs(a.y - J.aF.y) + 0.35 * Math.abs(a.x - J.aF.x) + 0.25 * e; if (d < bd) { bd = d; best = i / N; } }
          const e = ((best - this.sp) % 1 + 1.5) % 1 - 0.5; this.sp += clamp(e * (1 - Math.exp(-9 * dt)), -2 * dt, 2 * dt); o = this.sample(now, this.sp, this.A);
        } else o = this.sample(now, now === 'pull-up' ? h.u : along ? this.hs : now === 'step-up' ? 1 - S.climb / 0.35 : now === 'foot-jump' ? this.jt / m.T : this.ap / m.T, this.A);
        if (h && !(h.u > 0) && h.out > 0.25 && M.cable) { const q = this.sample('cable', this.t / M.cable.T, this.B); for (const n of LOW4) if (n.startsWith('leg')) o[n].copy(q[n]); else o[n].copy(q[n]).sub(q.hip).add(o.hip); o.ftF.copy(q.ftF); o.ftB.copy(q.ftB); }
      }
      if (r.toss && M.throw && now === 'go' && !(this.th >= 0 && this.th < M.throw.T)) { this.th = THROW0; this.tk = 0; } else if (this.th >= 0) this.th += dt; if (this.th >= (M.throw ? M.throw.T : 0)) this.th = -1;
      if (this.th >= 0 && now === 'go' && o) { const q = this.sample('throw', this.th / M.throw.T, this.C), k = ss(0, 0.13, this.tk += dt) * (1 - ss(0.75, 1, this.th / M.throw.T)); if (walk > 0.4) { tG.subVectors(o.hip, q.hip); for (const n of TOP) if (n !== 'hF' && n !== 'hB') q[n].add(tG); for (const n of ['hip', 'hF', 'hB', 'hipQ', 'ftF', 'ftB', ...LOW4]) q[n].copy(o[n]); q.tkF = o.tkF; q.tkB = o.tkB; } this.blend(o, q, k); }
      if (o && this.ft < this.fT) { this.ft += dt; this.blend(o, this.from, 1 - ss(0, 1, this.ft / this.fT)); }
      if (o) this.copy(this.last, o); if (o && S.tag) { this.pin = Math.min(1, (this.pin || 0) + dt / 0.12); o.aF.lerp(J.aF, ss(0, 1, this.pin)); } else this.pin = 0;      // the can is where the paint comes out
      if (r.cheer > 0 || (r.toss && !M.throw)) aF = 0;
    } else {
      if (this.on !== 'board') { this.on = 'board'; this.w = 0; this.state = ''; this.ck = this.turn = this.lw = 0; }
      const FL = S.flip || (S.air && S.fin), gr = S.grab && !FL ? GRAB[S.grab.name] : null, ry = S.grind ? S.grind.pose.ry || 0 : 0, tn = M['turn-left'] && M['turn-right'], duck = S.charge > 0 && !S.air && !S.grind, k = a => 1 - Math.exp(-a * dt);
      const has = n => M[n] ? n : null, flat = S.manual && S.manual.flat, spot = r.hs > 0 || (flat && flat.id === 'hand') ? has('handstand') : flat ? has(SPOT[flat.id]) : null, jumpOff = S.plant && S.air && !S.flip && !S.grab ? has(S.plant === 2 ? 'boneless' : 'no-comply') : null, plant = jumpOff && S.airT < M[jumpOff].T ? jumpOff : null;
      const rise = r.getUp && M[r.getUp.clip] ? r.getUp.clip : null, joy = r.cheer > 0 && !S.air && !S.grind && !S.manual && !S.wall && !S.drift && !S.hook ? has('win') : null; const ours = S.hook || (!spot && (r.hs > 0 || flat)) || (S.plant && !jumpOff && S.air && S.airT < 0.3 && !S.flip && !S.grab);
      const kind = rise ? rise : ours ? null : joy ? joy : spot ? spot : plant ? plant : FL ? has('flip') : S.grab ? gr && has(gr[0]) : S.wall ? has('wall') : S.air ? has('air') : S.grind ? (Math.abs(ry) < 0.6 ? has('grind') : Math.abs(ry) > 1 ? has(ry > 0 ? 'slide' : 'slide-back') : null) : S.manual ? has(S.manual.nose ? 'nose-manual' : 'manual') : S.drift && Math.abs(S.drift.a) > 0.25 ? has(S.drift.a > 0 ? 'slide' : 'slide-back') : r.still > 0.35 && !(S.pushT > 0 && S.pushT < 0.55 && v > 0.1) ? has('stand-board') : 'roll';
      const now = kind || (S.air ? 'air' : S.grind && M.grind ? 'grind' : 'roll'), rail = now === 'grind' || now === 'slide' || now === 'slide-back', still = now === 'stand-board', own = now !== 'roll' && now !== 'air' && now !== 'grind';
      const push = M.push && !S.air && !S.grind && S.pushT > 0 && S.pushT < 0.55 && v > 0.1 && S.v > 0, roll = now === 'roll' && !S.vert && !S.wall && (!duck || M.crouch) && (own || !(r.still > 0.35)) && S.v >= 0;
      want = !M.cruise || !kind ? 0 : now !== 'roll' ? 1 : !roll || (S.pushT > 0 && S.pushT < 0.55 && v > 0.1 && !push) ? 0 : tn ? 1 : 1 - 0.65 * ss(0.15, 1, Math.abs(st)); fast = want ? (now === 'flip' || plant ? 30 : still ? 6 : now !== 'roll' ? 14 : 8) : 24; const upside = now === 'handstand'; if (upside) { if (this.state !== now) { this.w0 = r.hs < 0.3 ? this.w : 0; this.copy(this.from, this.last); } if (!flat) this.w0 = 0; const in0 = this.w0 * (1 - ss(0, 0.3, r.hs)); want = in0 || ss(0.55, 1, r.hs); fast = in0 ? 90 : 40; this.bend = in0 > 0; }
      this.turn += (st - this.turn) * k(7); this.ck += ((duck && M.crouch ? clamp(0.35 + S.charge / 0.3) : 0) - this.ck) * k(duck ? 16 : 9);
      if (now !== this.state || (now === 'air' && S.airT < this.aT)) {
        if (this.sky && now === 'roll' && M.land) { this.ld = 0; this.lk = ss(1, 6, -this.vz); this.cr = -M.land.T; } else this.ld = 9;
        if (this.state && this.w > 0 && !upside && this.state !== 'handstand') { this.copy(this.from, this.last); this.ft = 0; this.fT = MELT[now] || MELT[now.slice(0, 4)] || now === 'air' && (this.state === 'flip' ? 0.1 : this.state.startsWith('grab') ? (MELT[this.state] ? 0.3 : 0.2) : S.ollie ? 0.12 : 0.32) || (this.state === 'stand-board' ? 0.3 : 0) || this.ld < 1 ? lerp(0.24, 0.13, this.lk) : 0.14; } else this.ft = this.fT = 1; this.state = now; this.ap = 0;
      } this.sky = S.air; this.aT = S.airT; if (S.air) this.vz = S.vz; this.lw = 0; let slide = 0.03;
      if (now === 'flip') { const q = S.flip || S.fin; o = this.sample(HEEL.has(q.kind) && M['flip-heel'] ? 'flip-heel' : 'flip', q.p, this.A); }
      else if (own) {
        this.ap += dt; o = this.sample(now, rise ? clamp(r.getUp.t) : plant ? S.airT / M[now].T : flat && now === 'pogo' ? flat.T % HOPS / M.pogo.T : flat && now === 'spacewalk' ? flat.T / M[now].T : this.ap / M[now].T, this.A); if (upside && this.bend) { this.copy(o, this.from); for (const n of ['fF', 'fB', 'ftF', 'ftB']) o[n].copy(J[n]); } else if (upside) this.onHead(o, r.headUp);      // bending down to the board he comes out of the pose he had, his feet still where they stood
        if (rise) this.lie(o, r.getUp);
        if (now === 'pogo' && flat.T >= HOPS) { const t = flat.T % HOPS, w = 1 - ss(0, 0.15, t); if (w > 0) this.blend(o, this.sample('pogo', (t + HOPS) / M.pogo.T, this.B), w); }
        if (spot && !upside) {      // a trick on the spot: he fights for his balance; a hand that holds the board stays on it
          if (flat.id === 'spogo') this.mirror(o); const q = S.bal || 0, g = GRIP[now] && (flat.id === 'spogo' ? 'F' : 'B'); if (g) tG.copy(o['a' + g]); this.bow(o, FZ, q * 0.18); o.aF.y += q * 0.12; o.aB.y -= q * 0.12; if (g) o['a' + g].copy(tG);
        }
      }
      else if (S.air && M.air) { if (S.ollie && M.jump && S.airT < M.jump.T) { o = this.sample('jump', S.airT / M.jump.T, this.A); slide = 0.09; } else { this.ap += dt; o = this.sample('air', this.ap / M.air.T, this.A); } }
      else if (now === 'grind') { this.ap += dt; o = this.sample('grind', this.ap / M.grind.T, this.A); }
      else if (M.cruise) {
        const p = push ? 1 - S.pushT / 0.55 : 0; this.ld += dt; if (push && p > 0.3 && !(M.land && this.ld < M.land.T)) this.cr = 0; else this.cr += dt; o = this.sample('cruise', this.cr / M.cruise.T, this.A);
        const tw = tn ? ss(0.05, 0.9, Math.abs(this.turn)) * lerp(0.4, 1, clamp(C.moving / 5)) : 0; if (tw > 0) { const n = this.turn > 0 ? 'turn-left' : 'turn-right'; this.blend(o, this.sample(n, this.t / M[n].T, this.B), tw); }
        if (M.land && this.ld < M.land.T) { this.lw = lerp(0.1, 1, this.lk) * (1 - ss(0.6, 1, this.ld / M.land.T)); this.blend(o, this.sample('land', this.ld / M.land.T, this.B), this.lw); }
        this.pk += ((push ? 1 : 0) - this.pk) * k(10); if (push) { const wp = ss(0, 0.12 + 0.2 * tw, p) * (1 - this.lw) * (1 - ss(0.7, 1, p) * tw); this.blend(o, this.sample('push', p, this.B), wp); if (want > 0) want = Math.max(want, wp * 0.85); }
        const go = ss(1.5, 7, C.moving), sink = Math.max(0, o.hip.y - lerp(0.9, LOW, go)) * (1 - 0.4 * this.pk); this.low += (sink - this.low) * k(5); const q = Math.min(this.low, sink);
        if (q > 0.001) { this.bow(o, FX, q * 1.9); for (const n of TOP) { o[n].y -= q; o[n].z -= q * 0.35; } }
        if (this.ck > 0.01 && M.crouch) this.blend(o, this.sample('crouch', this.t / M.crouch.T, this.B), this.ck);
      }
      if (o) {
        if (this.ft < this.fT) { this.ft += dt; this.blend(o, this.from, 1 - ss(0, 1, this.ft / this.fT)); } this.copy(this.last, o);
        const up = r.board.position.y - r.piv, fin = now === 'flip' || !!S.fin, on = this.ft < this.fT ? ss(0, 1, this.ft / this.fT) : 1;      // how high the board is over its place, whether it is still turning, how far this movement has come in
        const hg = kind && gr && kind === gr[0] ? gr[1] : ''; for (const n of hg) { const h = this.hd[n].copy(o['a' + n]); h.y -= r.piv; h.applyQuaternion(r.board.quaternion).add(r.board.position); }      // the grabbing hand: where the board is, however it is tilted
        if (S.air) { const h = r.tuck * 0.6 + (now === 'flip' || gr ? (up - r.tuck) * 0.5 * on : 0); for (const n of TOP) o[n].y += h; if (Math.abs(this.turn) > 0.01) { this.bow(o, UP, this.turn * 0.35); qA.setFromAxisAngle(UP, this.turn * 0.35); o.headQ.premultiply(qA); } }      // knees up with the board, the shoulders and eyes go first into a spin
        if (rail) { const q = S.bal || 0; this.bow(o, FX, q * 0.28); o.aF.y -= q * 0.2; o.aB.y += q * 0.2; for (const n of TOP) o[n].z -= q * 0.05; }      // losing the balance: he fights it
        if (S.manual && !S.manual.flat) { const q = S.bal || 0; this.bow(o, FZ, q * 0.25); o.aF.y += q * 0.2; o.aB.y -= q * 0.2; }
        this.dl += ((S.drift && !S.air ? Math.sin(S.drift.a) : 0) - this.dl) * k(9);
        if (Math.abs(this.dl) > 0.02) { const q = this.dl; qA.setFromAxisAngle(FX, -0.34 * q); for (const n of TOP) { o[n].y -= 0.145; o[n].applyQuaternion(qA); o[n].y += 0.145 - 0.05 * Math.abs(q); } o.sideways.applyQuaternion(qA); this.bow(o, UP, 0.3 * q); qA.setFromAxisAngle(UP, 0.6 * q); o.headQ.premultiply(qA); }
        if (still && r.menu) o.headQ.slerp(J.headQ, 0.8);      // in the menu he looks at you
        for (const n of 'FB') { const v = o['a' + n], d = this.hd[n]; if (hg.includes(n)) { d.sub(v).multiplyScalar(on); this.hn[n] = true; v.add(d); } else if (this.hn[n]) { if (on < 1) v.addScaledVector(d, 1 - on); else this.hn[n] = false; } }      // and it comes off the board slowly
        if (!M.land || this.ld > M.land.T) { const land = clamp(-r.sp * 3, 0, 0.6); aF = aB = 1 - ss(0.05, 0.3, land); } if (r.cheer > 0 && now !== 'win') aF = aB = 0; if (r.toss) aF = 0; if (rise) aF = aB = 1;
        const lo = LOOSE[now] || ''; for (const n of 'FB') this.loose[n] = lo.includes(n) ? 1 : this.loose[n] * Math.exp(-9 * dt);
        this.free = (spot && !upside) || rise ? 1 : Math.max(0, this.free - dt / 0.24); const fw = ss(0, 1, this.free); if (fw > 0) { tB.copy(o.fF); tC.copy(o.fB); qB.copy(o.ftF); qC.copy(o.ftB); }      // after a trick on the spot they come home from where they were
        if (spot || rise);
        else if (fin) for (const s of 'FB') o['f' + s].y += up;
        else for (const s of 'FB') { r.onDeck(DECK[s].x, DECK[s].z, 0.05, tA); const f = o['f' + s]; f.sub(DECK[s]); if (this.loose[s] > 0.02) { if (lo.includes(s) && !plant) f.applyQuaternion(r.board.quaternion); f.clampLength(0, slide + 1.4 * this.loose[s]); } else if (s === 'B') { if (push || still) this.rb = f.length(); else f.clampLength(0, Math.max(slide, this.rb *= Math.exp(-11 * dt))); } else f.clampLength(0, slide); f.add(tA);      // a foot that was on the ground comes home, it does not jump
          o['ft' + s].premultiply(r.board.quaternion); }
        if (!spot && !rise && fw > 0) { o.fF.lerp(tB, fw); o.fB.lerp(tC, fw); o.ftF.slerp(qB, fw); o.ftB.slerp(qC, fw); }
      }
    }
    if (!o) want = 0; this.w += (want - this.w) * (1 - Math.exp(-fast * dt)); if (want === 0 && this.w < 0.01) this.w = 0; const k1 = 1 - Math.exp(-12 * dt); this.arm.F += (aF - this.arm.F) * k1; this.arm.B += (aB - this.arm.B) * k1;
    const w = this.w; if (!w || !o) {
      J.wrF = J.wrB = null; if (foot || !(r.hs > 0)) { this.mem = {}; return; }
      const mem = this.mem || (this.mem = {}), q = SWING * dt; for (const s of 'FB') for (const [a, m, z, L] of [['s', 'e', 'a', ARM], ['h', 'k', 'f', LEG]]) { const h = this.dir(J[a + s], J[m + s], J[z + s]); this.swing(mem, m + s, J[a + s], J[z + s], h, q); ik(J[a + s], J[z + s], L[0], L[1], h, J[m + s]); } b.write(); return;      // up into the handstand and down again: our own pose, knees and elbows swing over as well
    }
    const sp = clamp(r.sp, -0.42, 0.06) * (1 - 0.8 * this.lw); for (const n of TOP) o[n].y += sp; for (const n of ['chest', 'head', 'sF', 'eF', 'aF', 'sB', 'eB', 'aB']) o[n].z += clamp(-sp * 0.35, 0, 0.12);
    const wide = b.shoulder - SX; if (Math.abs(wide) > 1e-4) for (const [s, i] of [['F', 1], ['B', -1]]) for (const n of ['s', 'e', 'a']) if (n !== 'a' || !S.grab || !GRAB[S.grab.name] || !GRAB[S.grab.name][1].includes(s)) o[n + s].addScaledVector(o.sideways, i * wide);
    if (foot && st) { qA.setFromAxisAngle(UP, st * 0.4 * ss(0.5, 3, v)); o.headQ.premultiply(qA); }
    this.settle(b, o, w, this.arm, foot, this.mem || (this.mem = {}), SWING * dt);
  }
  street(p, v, dt, free, say = '') {
    const b = p.b, J = b.J, M = this.m, size = b.root.scale.y, q = p.mv || (p.mv = { t: p.seed, w: 0, arm: { F: p.kind === 'chat' ? 0 : 1, B: 1 } }), walk = ss(0.06, 0.7, v), G = p.gait || (p.gait = gaitOf(p)), act = M[say] && say !== 'stand' ? say : this.own(G, 'stand'), still = act === 'stand' || act === G.stand, own = still && p.kind === 'chat', d = this.D || (this.D = blank()); q.t += dt; const quick = ONCE.has(act); if (act !== q.act) { q.old = q.act; q.o0 = q.t0; q.act = act; q.t0 = q.t; q.x = q.old ? 0 : 1; } q.x = Math.min(1, q.x + dt / (quick ? 0.16 : ONCE.has(q.old) ? 0.4 : 0.5)); const at = (n, t0) => M[n].loop ? q.t / M[n].T * (n.startsWith('stand') ? 0.8 : 0.95) : (q.t - (t0 || 0)) / M[n].T; const want = (free || quick || (JOY.has(act) && p.scare <= 0.35)) && (walk > 0 ? this.steps : M.stand) ? 1 : 0;
    q.w += (want - q.w) * (1 - Math.exp(-(quick ? 18 : want ? 5 : 14) * dt)); q.arm.F += ((own ? 0 : 1) - q.arm.F) * (1 - Math.exp(-7 * dt)); if (q.w < 0.01) { if (J.wrF) J.wrF = J.wrB = null; b.fg = null; return false; }
    const m = M[act]; let o = m && walk < 1 ? this.tall(act, at(act, q.t0), this.sample(act, at(act, q.t0), this.A)) : null; if (o && q.x < 1 && M[q.old]) { const x = ss(0, 1, q.x); this.tall(q.old, at(q.old, q.o0), this.sample(q.old, at(q.old, q.o0), d)); this.blend(o, d, 1 - x); }
    if (this.steps && walk > 0) {
      const u = v * SCALE / size, g = this.gear(u, G), B = this.stride(p.ph, g, this.B, G);
      for (const s of 'FB') B['f' + s].z = B['h' + s].z + (B['f' + s].z - B['h' + s].z) * g.k; o = o ? this.blend(o, B, walk) : B;
    }
    if (!o) return false;
    if (walk > 0) this.live(o, p.me || (p.me = this.persona(p.seed || 0, (p.own || p.spec).fem, (p.own || p.spec).age)), walk * (M[G.walk] ? 0.35 : 1), this.gear(v * SCALE / size, G).run); const old = (p.own || p.spec).age && !(M[G.walk] && G.walk === 'walk-old') ? 0.13 : 0; if (old) { tC.copy(o.hip); qA.setFromAxisAngle(FX, old); for (const n of TOP) if (n !== 'hip' && n !== 'hF' && n !== 'hB') o[n].sub(tC).applyQuaternion(qA).add(tC); o.sideways.applyQuaternion(qA); }      // the old ones stoop
    if (walk < 1 && !SHY.off) { const g = n => WIDE[n] || (n && n.startsWith('stand') && n !== 'stand-board' ? 1 : 0), now = g(act), was = q.x < 1 && q.old ? g(q.old) : now; this.stance(o, p.hold || (p.hold = foothold(p.seed || 0)), (now && was ? 1 : now ? ss(0, 1, q.x) : was ? 1 - ss(0, 1, q.x) : 0) * (1 - walk), lerp(was || now, now || was, ss(0, 1, q.x))); }
    qA.setFromAxisAngle(UP, p.E.look); o.headQ.premultiply(qA); const wide = b.shoulder - SX; if (Math.abs(wide) > 1e-4) for (const [s, i] of [['F', 1], ['B', -1]]) for (const n of ['s', 'e', 'a']) o[n + s].addScaledVector(o.sideways, i * wide);
    if (act !== 'startle' && act !== 'startle-2') this.tuck(b, o, 1 - 0.6 * walk * this.gear(v * SCALE / size, G).run);
    this.settle(b, o, q.w, q.arm, true, null, 0, p.far ? null : q, dt); return true;
  }
  stance(o, me, k, n) {
    if (k <= 0) return; const c = 1 - (1 - n) * k, dx = o.hip.x * (c - 1); for (const t of TOP) o[t].x += dx; const lean = clamp(Math.asin(clamp((o.hF.y - o.hB.y) / Math.max(0.05, o.hF.distanceTo(o.hB)), -1, 1)) * (1 - n) * 5 * k, -0.12, 0.12);
    qB.setFromAxisAngle(FZ, lean); for (const h of ['hF', 'hB']) o[h].sub(o.hip).applyQuaternion(qB).add(o.hip); o.hipQ.premultiply(qB); qB.setFromAxisAngle(FZ, -0.55 * lean); for (const s of 'FB') { for (const t of ['s', 'e', 'a']) o[t + s].sub(o.chest).applyQuaternion(qB).add(o.chest); o['arm' + s].applyQuaternion(qB); } o.sideways.applyQuaternion(qB);
    for (const [s, i] of [['F', 1], ['B', -1]]) { const z = me.z * i * k, a = (i === me.side ? me.out : me.in) * i * k; o['f' + s].x *= c; o['f' + s].z += z; o['k' + s].x *= c; o['k' + s].z += z * 0.5; o['k' + s].x += Math.sin(a) * 0.09; qB.setFromAxisAngle(UP, a); o['ft' + s].premultiply(qB); }
  }
  hang(q, s, J, dt) {
    const h = q['h' + s] || (q['h' + s] = { x: V3(), v: V3(), t: V3(), ok: false }), T = tA.subVectors(J['a' + s], J['s' + s]); if (!h.ok || dt > 0.09) { h.x.copy(T); h.t.copy(T); h.v.set(0, 0, 0); h.ok = true; return; }
    tB.subVectors(T, h.t).divideScalar(Math.max(dt, 1e-3)); h.t.copy(T); const w = s === 'F' ? 11.5 : 10.2, z = 0.4, n = Math.max(1, Math.ceil(dt / 0.012)), e = dt / n; for (let i = 0; i < n; i++) { h.v.addScaledVector(tC.subVectors(T, h.x), w * w * e).addScaledVector(tC.copy(h.v).addScaledVector(tB, -0.6), -2 * z * w * e); h.x.addScaledVector(h.v, e); }
    tC.subVectors(h.x, T); if (tC.length() > 0.17) { tC.setLength(0.17); h.x.copy(T).add(tC); h.v.multiplyScalar(0.8); } J['a' + s].copy(J['s' + s]).add(h.x);
  }
  lie(o, g) { const k = 1 - ss(0.1, 0.8, g.t); if (k <= 0) return; qA.setFromAxisAngle(UP, g.yaw * k); tC.copy(o.hip); for (const n of P) { const v = o[n]; if (n === 'sideways' || n.startsWith('arm') || n.startsWith('leg')) v.applyQuaternion(qA); else v.sub(tC).applyQuaternion(qA).add(tC).addScaledVector(g.off, k); } for (const n of ['hipQ', 'headQ', 'ftF', 'ftB']) o[n].premultiply(qA); }
  tuck(b, o, k) {
    const M = b.model && b.model.info, at = Math.max(0.215, Math.min(0.27, (M && M.side) || 0.17) + 0.045), X = o.sideways, F = tG.crossVectors(X, UP); if (F.lengthSq() < 0.2) return; F.normalize();
    for (const [s, i] of [['F', 1], ['B', -1]]) {
      const S = o['s' + s], A = o['a' + s], E = o['e' + s], w = k * ss(0.35, 0.47, S.y - A.y) * (1 - this.lies(o, s, i)); if (w < 0.01) continue; tA.subVectors(A, o.hip); const gap = tA.dot(X) * i - at, z = Math.abs(tA.dot(F)), l = S.distanceTo(A);
      A.addScaledVector(X, i * w * (gap > 0 ? -0.8 * gap : -gap * ss(0.2, 0.08, z))); A.sub(S).setLength(l).add(S); const out = (tA.subVectors(E, S).dot(X) - 0.52 * tB.subVectors(A, S).dot(X)) * i; E.addScaledVector(X, -i * w * 0.75 * Math.max(0, out)).addScaledVector(F, -0.035 * w);
    }
  }
  live(o, me, k, run = 0) {
    if (!me || k <= 0) return; const line = (v, e1, e2) => { const y = Math.atan2(v.z, v.x), t = Math.atan2(v.y, Math.hypot(v.x, v.z)); qA.setFromAxisAngle(UP, -y * e1 * k); qB.setFromAxisAngle(FZ, clamp(t * e2 * k, -0.12, 0.12)); return [qA.multiply(qB), t]; };
    if (me.lean) this.bow(o, FX, me.lean * k * (1 - run)); const turn = me.turn * (1 - 0.35 * run), tilt = me.tilt * (1 - 0.3 * run);
    line(tC.subVectors(o.hF, o.hB), turn, tilt); for (const n of ['hF', 'hB']) o[n].sub(o.hip).applyQuaternion(qA).add(o.hip); o.hipQ.premultiply(qA);
    const [, t] = line(o.sideways, turn * 0.6, tilt * 0.7); for (const s of 'FB') { for (const n of ['s', 'e', 'a']) o[n + s].sub(o.chest).applyQuaternion(qA).add(o.chest); o['arm' + s].applyQuaternion(qA); } o.sideways.applyQuaternion(qA);
    qB.setFromAxisAngle(FZ, t * 0.35 * k); o.head.sub(o.chest).applyQuaternion(qB).add(o.chest); qA.setFromAxisAngle(FX, k * (me.nod + 0.035 * clamp((o.hip.y - 0.9) / -0.03, -1, 1))); o.headQ.premultiply(qA.multiply(qB));
    const X = o.sideways, free = k * (1 - run);
    for (const [s, i] of [['F', 1], ['B', -1]]) { const S = o['s' + s], A = o['a' + s], E = o['e' + s], lies = this.lies(o, s, i); if (lies > 0) { A.y -= 0.1 * lies; E.y -= 0.05 * lies; if (lies > 0.5) continue; } const z = A.z - S.z, l = S.distanceTo(A), g = 1 + (me.swing * (1 + i * me.odd) - 1) * k * (1 - 0.6 * run); A.z = S.z + z * g; A.sub(S).setLength(l * (1 - me.bend * k * (1 - run) * (1 + 0.8 * clamp(z / 0.25, -1, 1)))).add(S); if (run) { const f = run * k * ss(0.02, 0.3, z) * (me.board && s === 'B' ? 0 : 1); A.y += 0.09 * f; A.z -= 0.05 * f; A.addScaledVector(X, -i * 0.045 * f); }
      o['pa' + s] = i * (0.75 + me.odd * i) * free;      // the palm looks at the leg, not up
      if (free > 0) { const out = (tA.subVectors(E, S).dot(X) - 0.52 * tB.subVectors(A, S).dot(X)) * i; E.addScaledVector(X, -i * free * 0.8 * Math.max(0, out)); E.z -= 0.045 * free; } }      // the elbow points back, not out
  }
  lies(o, s, i) { const A = o['a' + s]; tA.subVectors(A, o.hip); return (1 - ss(0.09, 0.16, tA.dot(o.sideways) * i)) * ss(0.02, 0.07, -tA.z) * ss(-0.1, -0.03, tA.y); }
  persona(seed, fem, age) { const h = n => { const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); }; return { turn: (fem ? 0.75 : 0.5) + 0.7 * h(1) - (age ? 0.5 : 0), tilt: (fem ? 0.95 : 0.4) + 0.6 * h(2) - (age ? 0.3 : 0), swing: 0.7 + 0.7 * h(3) - (age ? 0.2 : 0), odd: 0.3 * (h(4) - 0.5), bend: 0.015 + 0.075 * h(5) * h(5) + (age ? 0.05 : 0), lean: -0.03 + 0.09 * h(6), nod: -0.05 + 0.16 * h(7) * h(7) }; }
  stage(b, n, p, { arms = false, hold = false, age = false, head = false, me = null } = {}) {
    const J = b.J, o = this.tall(n, p, this.sample(n, p, this.A)), wide = b.shoulder - SX; if (me) { if (n.startsWith('walk')) this.tuck(b, o, 1); this.live(o, me, /^(walk|run|stand)-/.test(n) ? 0.35 : 1, n.startsWith('run') ? 1 : 0); } if (age) { tC.copy(o.hip); qA.setFromAxisAngle(FX, 0.13); for (const k of TOP) if (k !== 'hip' && k !== 'hF' && k !== 'hB') o[k].sub(tC).applyQuaternion(qA).add(tC); o.sideways.applyQuaternion(qA); }
    for (const [s, i] of [['F', 1], ['B', -1]]) for (const k of ['s', 'e', 'a']) if (k !== 'a' || !hold) o[k + s].addScaledVector(o.sideways, i * wide);
    if (HANGS.has(n) && !hold) this.tuck(b, o, 1);
    if (arms) { qA.setFromUnitVectors(tC.copy(J.sideways).normalize(), tB.copy(o.sideways).normalize()); for (const s of 'FB') { for (const k of ['a', 'e']) { const at = head && k === 'a' ? 'head' : 's' + s; o[k + s].copy(J[k + s]).sub(J[at]).applyQuaternion(qA).add(o[at]); } o['arm' + s].copy(J['arm' + s]).applyQuaternion(qA); o['wr' + s].identity(); o['tw' + s] = 0; } if (head) o.headQ.copy(J.headQ).premultiply(qA); }
    this.settle(b, o, 1, WHOLE, true, null, 0, null, 0, true);
  }
  paceOf(p, v) { return this.steps ? this.pace(v * SCALE / p.b.root.scale.y, p.gait || (p.gait = gaitOf(p))) : v * 0.74; }
  settle(b, o, w, arm, foot, mem = null, max = 0, soft = null, dt = 0, film = false) {
    const J = b.J, legs = this.legs;
    for (const s of 'FB') { const h = arm[s]; if (h > 0.995) continue; tA.subVectors(J['a' + s], J['s' + s]).add(o['s' + s]); tB.subVectors(J['e' + s], J['s' + s]).add(o['s' + s]); o['a' + s].lerp(tA, 1 - h); o['e' + s].lerp(tB, 1 - h); o['arm' + s].lerp(J['arm' + s], 1 - h); o['wr' + s].slerp(ONE, 1 - h); o['tw' + s] = near(0, o['tw' + s]) * h; }
    const hintE = {}, hintK = {}; for (const s of 'FB') { hintE[s] = this.dir(J['s' + s], J['e' + s], J['a' + s]); hintK[s] = this.dir(J['h' + s], J['k' + s], J['f' + s]); }
    for (const n of P) J[n].lerp(o[n], w); for (const n of ['hipQ', 'headQ', 'ftF', 'ftB']) J[n].slerp(o[n], w); J.sideways.normalize();
    const leg = {}; for (const s of 'FB') leg[s] = [lerp(LEG[0], legs[s][0], w), lerp(LEG[1], legs[s][1], w)];
    let over = 0; for (const s of 'FB') { const h = J['h' + s], f = J['f' + s], L = (leg[s][0] + leg[s][1]) * 0.997, dx = h.x - f.x, dz = h.z - f.z, y = Math.sqrt(Math.max(0, L * L - dx * dx - dz * dz)); if (f.y < 0.12 || !foot) over = Math.max(over, h.y - f.y - y); } if (over > 0 && over < 0.25) for (const n of TOP) J[n].y -= over;
    for (const s of 'FB') {
      tC.copy(this.dir(o['s' + s], o['e' + s], o['a' + s])); hintE[s].lerp(tC, w); if (soft) { tG.copy(tC); this.hang(soft, s, J, dt); } if (mem) this.swing(mem, 'e' + s, J['s' + s], J['a' + s], hintE[s], max); ik(J['s' + s], J['a' + s], ARM[0], ARM[1], hintE[s], J['e' + s]);
      tC.copy(this.dir(o['h' + s], o['k' + s], o['f' + s])); hintK[s].lerp(tC, w); if (mem) this.swing(mem, 'k' + s, J['h' + s], J['f' + s], hintK[s], max); ik(J['h' + s], J['f' + s], leg[s][0], leg[s][1], hintK[s], J['k' + s]); J['arm' + s].normalize(); J['leg' + s].normalize();
      (J['wr' + s] || (J['wr' + s] = Q4())).slerpQuaternions(ONE, o['wr' + s], w); J['palm' + s] = o['pa' + s] * w * arm[s]; { const h = o['fg' + s], x = h.w * w * arm[s], T = b.fg || (b.fg = { F: [0, 0, 0, 0, 0, 0, 0], B: [0, 0, 0, 0, 0, 0, 0] }); for (let q = 0; q < 6; q++) T[s][q] = h[q]; T[s][6] = x; if (film && x > 0.5) b.F['h' + s] = h.slice(0, 6); } for (const k of ['tw', 'tk']) J[k + s] = w >= 1 ? o[k + s] : near(0, o[k + s]) * w;
    }
    (J.chR || (J.chR = Q4())).slerpQuaternions(ONE, o.chR, w); b.write();
  }
  swing(mem, n, a, b, h, max) {
    const ax = tA.subVectors(b, a); if (ax.lengthSq() < 1e-6) return; ax.normalize(); h.addScaledVector(ax, -h.dot(ax)); if (h.lengthSq() < 1e-8) h.copy(mem[n] || FZ); h.normalize(); const was = mem[n]; if (!was) { mem[n] = h.clone(); return; }
    tB.copy(was).addScaledVector(ax, -was.dot(ax)); if (tB.lengthSq() > 1e-4) { tB.normalize(); const q = Math.atan2(tG.crossVectors(tB, h).dot(ax), tB.dot(h)); if (Math.abs(q) > max) h.copy(tB).applyAxisAngle(ax, Math.sign(q) * max); } was.copy(h);
  }
  dir(a, m, b) { const d = V3().subVectors(b, a), e = V3().subVectors(m, a), l = d.lengthSq(); if (l > 1e-8) e.addScaledVector(d, -e.dot(d) / l); return e.lengthSq() > 1e-8 ? e.normalize() : e.set(0, 0, 1); }
}
export const PLAY = { now: null };      // the ones the street uses (life.js)
export async function loadClips(url) { const q = await fetch(url); if (!q.ok) throw new Error('movements ' + q.status); return PLAY.now = new Clips(await q.json()); }
