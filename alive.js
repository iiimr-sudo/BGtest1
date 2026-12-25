const TAU = Math.PI * 2, INK = [[1, 0.31, 0.62], [0.96, 0.94, 0.16], [0.22, 0.85, 0.54], [1, 0.48, 0.1], [0.31, 0.76, 0.97], [0.62, 0.36, 0.95]];
export const HARD = 8.8;
export class Alive {
  constructor(o) { Object.assign(this, o); this.t = 0; this.next = {}; this.late = []; this.st = null; this.bolt = 0; this.lamps = (o.lights || []).filter(l => l.r > 5); this.lap = 0; this.la = null; this.jet = 0; this.over = 0; this.conf = 0; this.past = []; this.rest = 0; this.echo = null; this.fall = []; this.trees = (o.trees || []).filter(q => o.solid(q[0], q[1])).map(q => ({ x: q[0], y: q[1], r: q[2] || 2, h: q[3] || 5, T: 0, big: q[3] === 7 })); }
  may(id, wait) { if ((this.next[id] || 0) > this.t) return false; this.next[id] = this.t + wait; return true; }
  get free() { const j = this.jobs; return !j.on && !j.talk; }
  get his() { const j = this.jobs; return !!j.on && j.on.id === 'juglar'; }      // Chispa's favour needs the fountain: it is the way up to the bronze fellow
  after(s, f) { this.late.push([this.t + s, f]); }
  dark(T) { if (this.night() && this.barrio.dark <= 0 && this.free && this.may('dark', 45)) this.barrio.blackout(T); }
  event(e) {
    const { S, barrio: B, magia: M } = this;
    if (e.t === 'land') { if (e.k >= HARD) this.quake(e.k); if (this.over) { const b = this.bus, on = Math.hypot(b.x - S.x, b.y - S.y) < 6 && S.z > b.z + 1.6; this.over = 0; if (!on && this.may('chiva', 6)) this.party('Por encima de la chiva', 500, '¡Por encima!', 'The whole chiva saw that'); } }
    else if (e.t === 'lid' && this.night() && !M.run && B.storm < 0.3 && this.free) { M.sung.add(e.i); const n = M.sung.size; if (this.jobs.done.has('vicacha') && n >= 3) { M.sung.clear(); B.pour(110, 'Three voices, and the sky answered'); } else if (this.may('song', 25)) this.flash('Somebody sings down there', false, this.jobs.done.has('vicacha') ? `${n} of 3 lids. She will ask the sky for rain` : 'She only comes up at night, when it rains'); }
    else if (e.t === 'boom') this.after(0.35, () => this.dark(12));
    else if (e.t === 'bail' && this.lamps.some(l => Math.hypot(l.x - S.x, l.y - S.y) < 1.6 && Math.abs(l.z - S.z) < 6)) this.after(0.2, () => this.dark(9));
  }
  party(n, p, a, b) { const S = this.S; this.conf = 2.4; this.comboAdd(n, p); this.sfx.horn(1); this.life.cheer(S.x, S.y, 25); this.flash(a, false, b); }
  quake() {
    const { S, life } = this; for (const h of life.homes) if (Math.hypot(h.x - S.x, h.y - S.y) < 24) h.boo = true;
    if (!this.free || this.ground(S.x, S.y).roof >= 0) return; const Q = [];
    for (let i = 0; i < 40 && Q.length < 5; i++) { const a = S.th + (Math.random() - 0.5) * (2.2 + i * 0.12), d = 2.2 + Math.random() * 2.4, x = S.x + Math.cos(a) * d, y = S.y + Math.sin(a) * d; if (!this.solid(x, y) && this.ground(x, y).roof < 0) Q.push({ x, y, hx: x, hy: y, z: S.z, a, w: 1, got: false }); }
    if (Q.length && this.may('stones', 22)) { this.st = { items: Q, T: 14 }; this.flash('¡Los adoquines!', false, 'You woke the paving stones. Catch them'); this.sfx.clack(3); }
  }
  stones(dt) {
    const Z = this.st, J = this.jobs, S = this.S, m = J.stones; if (!Z) return; if ((Z.T -= dt) <= 0 || J.on) { this.st = null; if (!J.on || J.on.bits !== 'stones') m.forEach(q => { q.visible = false; q.scale.setScalar(1); }); return; }
    J.hop(Z, dt); Z.items.forEach((q, i) => { const c = m[i]; c.visible = !q.got; if (q.got) return; c.position.set(q.x, q.z, -q.y); c.rotation.set(0.5, this.t * 3 + i, 0.4); c.scale.setScalar(1.9 * Math.min(1, Z.T)); if (Math.random() < dt * 26) this.dust.emit(q.x, q.z - 0.05, -q.y, (Math.random() - 0.5) * 0.8, 0.7 + Math.random() * 0.8, (Math.random() - 0.5) * 0.8, 0.8, 0.22, 0.6, 0.72, 0.66, 0.58, 0.55, 9); if (S.bailT <= 0 && Math.hypot(q.x - S.x, q.y - S.y) < 1 && Math.abs(q.z - S.z) < 1.6) { q.got = true; c.visible = false; this.comboAdd('Adoquín', 150); this.sfx.link(1 + i); } });
  }
  round(dt) {
    const { S, fountain: F, sparks: P, barrio: B } = this, d = Math.hypot(S.x - F[0], S.y - F[1]), z = this.fz ?? (this.fz = this.ground(F[0] + 2.4, F[1]).z);
    if (this.jet <= 0) { const v = Math.abs(S.v); if (d > 2 && d < 11 && (S.air || v > 2) && !S.foot) { const a = Math.atan2(S.y - F[1], S.x - F[0]); if (this.la !== null) { const q = Math.atan2(Math.sin(a - this.la), Math.cos(a - this.la)); if (this.lap * q < -0.02) this.lap *= 0.9; this.lap += q; } this.la = a; } else { this.la = null; this.lap *= Math.exp(-dt * 1.2); }
      const n = Math.abs(this.lap) / TAU; if (n >= 1 && !this.half) { this.half = true; this.flash('Otra vuelta', false, 'The fountain is waking up. Once more round'); this.sfx.gush(0.5); } if (n < 0.5) this.half = false; if (n >= 2 && (this.free || this.his)) { this.jet = 14; this.lap = 0; this.la = null; this.half = false; this.sfx.gush(1); this.flash('¡El chorro!', false, 'Jump in: it throws you onto the arches'); this.comboAdd('El Chorro', 300); if (!this.his) this.after(7, () => { if (B.rainT <= 0) B.pour(this.night() ? 110 : 60, 'The fountain reached the clouds. They are giving it back'); }); this.life.cheer(S.x, S.y, 40); for (const h of this.life.homes) if (Math.hypot(h.x - F[0], h.y - F[1]) < 30) h.boo = true; } }
    else { this.jet -= dt; if (S.air && d < 2.2 && this.t - (this.flew ?? -9) > 1.5 && this.launch(this.up ? this.up(F) : 14)) { this.flew = this.t; this.jet = Math.min(this.jet, 1.5); this.comboAdd('Al cielo', 400); this.sfx.gush(1); } }
    const p = this.jet > 0 ? 1 : Math.min(1, Math.abs(this.lap) / TAU / 2), far = d < 70; if (p < 0.12 || !far) return; const v = this.jet > 0 ? 12.5 : 2.5 + 5 * p; for (let i = (this.jet > 0 ? 260 : 90 * p) * dt * (this.LOW ? 0.5 : 1); i > Math.random(); i--) { const a = Math.random() * TAU, q = Math.random(); P.emit(F[0] + Math.cos(a) * 0.15, z + 1.7, -F[1] + Math.sin(a) * 0.15, Math.cos(a) * (0.2 + q), v * (0.7 + 0.3 * q), Math.sin(a) * (0.2 + q), this.jet > 0 ? 1.5 : 0.8, 0.12, 0.05, 0.55, 0.95, 1.1, 0.7, 0.2); if (this.jet > 0) this.dust.emit(F[0] + Math.cos(a) * 0.25, z + 1.7, -F[1] + Math.sin(a) * 0.25, Math.cos(a) * (0.3 + 1.4 * q), v * (0.75 + 0.35 * Math.random()), Math.sin(a) * (0.3 + 1.4 * q), 1.7, 0.2, 0.34, 0.82, 0.93, 1, 0.8, 0.1); }
  }
  walls(dt) {
    const { S, murals: M } = this, v = S.air ? Math.hypot(S.vx, S.vy) : Math.abs(S.v); if (v < 3.5) return; for (const o of M.list) { if (!o.done || Math.abs(o.x - S.x) > 14 || Math.abs(o.y - S.y) > 14) continue; const u = (S.x - o.ax) * o.tx + (S.y - o.ay) * o.ty, d = (S.x - o.ax) * o.nx + (S.y - o.ay) * o.ny; if (u < 0 || u > o.w || d < -0.6 || d > (S.wall ? 1.6 : 1.9)) continue;
      if (this.may('wall' + o.i, 25)) { this.flash(o.name, false, 'Something in the painting moved'); this.comboAdd('Pared viva', 200); this.sfx.clack(2); o.fly = 3.2; if (o.name.includes('Mariposas')) this.barrio.flock = 14; } this.fly = o; }
    const o = this.fly; if (!o || !(o.fly > 0)) return; o.fly -= dt; for (let i = dt * 300 * (this.LOW ? 0.5 : 1); i > Math.random(); i--) { const u = Math.max(0, Math.min(o.w, (S.x - o.ax) * o.tx + (S.y - o.ay) * o.ty + (Math.random() - 0.5) * 3)), p = M.pos(o, u, o.h * Math.random(), 0.15), c = o.cols[Math.random() * o.cols.length | 0], w = 1.4 + Math.random() * 2; this.dust.emit(p.x, p.y, p.z, o.nx * w + Math.cos(S.th) * v * 0.75, 2 + Math.random() * 2.4, -(o.ny * w + Math.sin(S.th) * v * 0.75), 1.3 + Math.random() * 0.9, 0.24, 0.08, c.r * 1.3, c.g * 1.3, c.b * 1.3, 1, 0.9); }
  }
  chiva(dt) {
    const { S, bus: b } = this; if (!b) return; const dx = S.x - b.x, dy = S.y - b.y, l = dx * Math.cos(b.th) + dy * Math.sin(b.th), w = -dx * Math.sin(b.th) + dy * Math.cos(b.th); if (S.air && S.bailT <= 0 && Math.abs(l) < 4.4 && Math.abs(w) < 1.3 && S.z > b.z + 2.5) this.over = 1; if (S.bailT > 0) this.over = 0; const top = !S.air && Math.abs(l) < 4.4 && Math.abs(w) < 1.3 && S.z > b.z + 2.4; if (top && !this.top && this.may('roof', 20)) { this.over = 0; this.party('Techo de chiva', 300, '¡Súbale!', 'Room for one more on the roof'); } this.top = top;
    if (this.conf > 0) { this.conf -= dt; for (let i = dt * 420; i > Math.random(); i--) { const c = INK[Math.random() * INK.length | 0], a = Math.random() * TAU, q = (Math.random() - 0.5) * 7; this.dust.emit(b.x + Math.cos(b.th) * q, b.z + 2.9, -(b.y + Math.sin(b.th) * q), Math.cos(a) * 2 + b.vx, 3.5 + Math.random() * 3.5, Math.sin(a) * 2 - b.vy, 1.8 + Math.random(), 0.16, 0.14, c[0], c[1], c[2], 1, 1.6); } }
  }
  wood(dt) {
    const { S } = this, v = S.air ? Math.hypot(S.vx, S.vy) : Math.abs(S.v); for (const q of this.trees) { if (q.T > 0) { q.T -= dt; if (q.T > 17) for (let i = dt * 260 * (this.LOW ? 0.5 : 1); i > Math.random(); i--) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * q.r * 1.2, c = q.c[Math.random() * 3 | 0]; this.dust.emit(q.x + Math.cos(a) * d, q.z + q.h * (0.55 + Math.random() * 0.35), -(q.y + Math.sin(a) * d), Math.cos(a) * 0.7, -0.7 - Math.random() * 1.1, Math.sin(a) * 0.7, 3.4, 0.17, 0.15, c[0], c[1], c[2], 1, 4); } continue; }
      if ((v < 1.5 && S.bailT <= 0) || Math.abs(q.x - S.x) > 2 || Math.abs(q.y - S.y) > 2 || Math.hypot(q.x - S.x, q.y - S.y) > (q.big ? 1.9 : 1.15)) continue; q.T = 20; q.z = this.H(q.x, q.y); q.c = [[1, 0.55, 0.75], [1, 0.86, 0.35], [0.45, 0.72, 0.3]]; this.sfx.gush(0.3); this.sfx.clack(2); this.comboAdd('Palo sacudido', 80); for (const h of this.life.homes) if (Math.hypot(h.x - q.x, h.y - q.y) < 20) h.boo = true; }
  }
  brolly() {
    const { S, barrio: B } = this, up = S.air && !S.wall && !S.grind && !S.hook && S.bailT <= 0 && B.storm > 0.3, h = up ? S.z - this.ground(S.x, S.y).z : 0; if (up && !B.mine && S.vz < -1.5 && h > 2.6) { B.mine = true; this.sfx.clack(2); if (this.may('brolly', 12)) this.flash('¡Paraguas!', false, 'Somebody up there lent you an umbrella'); this.comboAdd('Paraguas', 150); } if (B.mine && !up) B.mine = false; if (B.mine) S.vz = Math.max(S.vz, -2.8);
  }
  ghost(dt) {
    const { S, past: P, sparks: X } = this; if (!this.echo && (Math.abs(S.v) > 1 || S.air) && !S.foot) { this.pt = (this.pt || 0) + dt; if (this.pt > 0.08) { this.pt = 0; P.push([S.x, S.y, S.z, S.th]); if (P.length > 260) P.shift(); } }
    const still = this.night() && this.free && !S.air && !S.foot && S.bailT <= 0 && Math.abs(S.v) < 0.35; this.rest = still ? this.rest + dt : 0; if (!this.echo && this.rest > 2.5 && P.length > 60 && this.may('echo', 20)) { const R = [P[P.length - 1]]; for (let i = P.length - 2; i >= 0 && Math.hypot(P[i][0] - P[i + 1][0], P[i][1] - P[i + 1][1]) < 3; i--) R.push([P[i][0], P[i][1], P[i][2], P[i][3] + Math.PI]); P.length = 0; this.echo = { P: R, i: 0, m: 0 }; this.flash('El eco', false, 'The street remembers how you rode it. Catch yourself'); this.sfx.fanfare(false); }
    const E = this.echo; if (!E) return; if (!this.night() || (E.i += dt / 0.08) >= E.P.length - 1) { this.echo = null; return; } const i = E.i | 0, a = E.P[i], b = E.P[i + 1], k = E.i - i; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 3) return; const x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, z = a[2] + (b[2] - a[2]) * k, c = Math.cos(b[3]), s = Math.sin(b[3]);
    const dot = (f, l, u, r = 0.11, g = 1) => X.emit(x + c * f - s * l, z + u, -(y + s * f + c * l), 0, 0.1, 0, 0.16, r, r * 0.5, 0.7 * g, 2.0 * g, 1.7 * g, 0.75, 0); for (const f of [-0.35, -0.12, 0.12, 0.35]) dot(f, 0, 0.02, 0.07, 1.3); for (const q of [-1, 1]) { for (const u of [0.15, 0.4, 0.65]) dot(q * 0.22 * (1 - u * 0.6), 0, u, 0.09); for (const w of [0.25, 0.5]) dot(q * w, q * 0.08, 1.22 + w * 0.15, 0.07); } for (const u of [0.85, 1.05, 1.25]) dot(0.03, 0, u, 0.15); dot(0.06, 0, 1.55, 0.2, 1.3);
    if (Math.hypot(x - S.x, y - S.y) < 2.6 && Math.abs(S.v) > 2) { const m = E.m; E.m += dt; if ((m / 2 | 0) < (E.m / 2 | 0)) { this.comboAdd('Con tu eco', 200); this.sfx.link(3); } }
  }
  update(dt, playing) {
    if (!playing) return; this.t += dt; const { S, barrio: B, magia: M, jobs: J } = this; for (const q of this.late.filter(q => q[0] <= this.t)) q[1](); this.late = this.late.filter(q => q[0] > this.t);
    B.flock = Math.max(0, (B.flock || 0) - dt); this.stones(dt); this.round(dt); this.walls(dt); this.chiva(dt); this.wood(dt); this.brolly(); this.ghost(dt);
    if (B.bolt > 0.9 && this.bolt <= 0.9) this.after(0.15, () => this.dark(8)); this.bolt = B.bolt;
    const C = B.cart; if (C && C.T <= 0 && C.away <= 0 && S.grind && !B.busyJob && Math.hypot(C.x - S.x, C.y - S.y) < 5 && B.light()) { this.flash('¡Mecha!', false, 'Your sparks lit the fuse. Get back!'); B.find('polvora'); }
  }
}
