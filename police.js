import * as THREE from 'three';
import { Kit, paintText } from './kit.js';
import { Bus } from './bus.js';
import { carBody } from './vehicles.js';
import { free } from './shots.js';

const LEN = 3.72, WID = 1.62, TOP = 1.46, LINE = [[-1.85, 0.98], [-1.28, 1.5], [0.46, 1.5], [1.86, 0.92]], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = k => k * k * (3 - 2 * k);
const START = 2.4, RUN = 5.25, LONG = 42;      // the head start you get, while they climb out and shout; how fast an officer runs; after this many seconds they have had enough

class Car {
  constructor(bus, H) {
    this.H = H; this.ways = bus.ways; this.turn = bus.turn; this.low = bus.low; this.way = 'A'; this.flood = false; this.off = null; this.s = bus.s + bus.path.len * 0.5; this.v = 0; this.vx = this.vy = 0; this.x = this.y = this.z = this.th = this.pitch = this.roll = 0; this.stopped = -1; this.honk = 0; this.rest = 0; this.far = 70; this.hold = false; this.name = 'patrol';
    this.group = new THREE.Group(); this.build(); this.place();
  }
  get path() { return this.ways[this.way]; }
  get wading() { return Object.getOwnPropertyDescriptor(Bus.prototype, 'wading').get.call(this); }
  switch(s0) { Bus.prototype.switch.call(this, s0); }
  build() {
    const k = new Kit(() => 0, { atlas: 256, local: true }), F = k.frame(0, 0, 0, 0); carBody(F, '#e9ebe6', { roof: '#e9ebe6' }); for (const s of [-1, 1]) { F.box(0, 0.5, s * 0.805, 3.3, 0.24, 0.014, '#1f4f8a', { grad: 0 }); F.box(0, 0.44, s * 0.807, 3.3, 0.05, 0.014, '#c9d62f', { grad: 0 }); }
    const uv = k.art('police', 200, 44, (g, w, h) => paintText(g, w, h, 'POLICÍA', { bg: '#1f4f8a', fg: '#f4f1e6', wear: 0.05 })); for (const s of [-1, 1]) F.art(0, 0.5, s * 0.822, 1.05, 0.23, uv, s > 0 ? 'r' : 'l'); F.box(-0.32, 1.45, 0, 0.26, 0.05, 1.02, '#2b2d31');
    const g = this.boxes = k.build(); this.group.add(g); const bar = (z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.44), new THREE.MeshBasicMaterial({ color: 0x222222 })); m.position.set(-0.32, 1.55, z); m.userData.c = new THREE.Color(c); this.group.add(m); return m; }; this.bar = [bar(-0.25, '#ff2a1c'), bar(0.25, '#2a6bff')]; this.group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }
  dress(o) {
    const src = o['police-car']; if (!src) return; const g = new THREE.Group(); src.updateMatrixWorld(true);
    src.traverse(q => { if (!q.isMesh) return; if (q.material.name !== 'glow') { const m = new THREE.Mesh(q.geometry, q.material); m.castShadow = m.receiveShadow = true; g.add(m); return; }
      const G = q.geometry.index ? q.geometry.toNonIndexed() : q.geometry, P = G.attributes.position, half = [[], []]; for (let i = 0; i < P.count; i += 3) half[P.getX(i) + P.getX(i + 1) + P.getX(i + 2) > 0 ? 1 : 0].push(i, i + 1, i + 2);
      this.lamps = half.map((I, i) => { const H2 = G.clone(); H2.setIndex(I); const M = q.material.clone(); M.emissive = new THREE.Color(1, 1, 1); M.emissiveMap = M.map; M.emissiveIntensity = 0.1; const m = new THREE.Mesh(H2, M); g.add(m); return M; }); });
    g.rotation.y = Math.PI / 2; this.group.remove(this.boxes); this.boxes.traverse(q => { if (q.geometry) q.geometry.dispose(); }); for (const m of this.bar) this.group.remove(m); this.bar = []; this.group.add(g); this.body = g;
  }
  P(f, l, u = 0) { const c = Math.cos(this.th), s = Math.sin(this.th); return [this.x + c * f - s * l, this.y + s * f + c * l, this.z + u + f * Math.tan(this.pitch) + l * Math.tan(this.roll)]; }
  local(x, y) { const dx = x - this.x, dy = y - this.y, c = Math.cos(this.th), s = Math.sin(this.th); return [dx * c + dy * s, -dx * s + dy * c]; }
  place() {
    const p = this.path, a = p.at(this.s + 1.2), b = p.at(this.s - 1.2), o = this.off || [0, 0, 0, 0]; this.x = (a[0] + b[0]) / 2 + o[0]; this.y = (a[1] + b[1]) / 2 + o[1]; this.th = Math.atan2(a[1] - b[1], a[0] - b[0]) + o[3]; const c = Math.cos(this.th), s = Math.sin(this.th), h = (f, l) => this.H(this.x + c * f - s * l, this.y + s * f + c * l);
    const W = [[1.16, 0.72], [1.16, -0.72], [-1.16, 0.72], [-1.16, -0.72]].map(([f, l]) => [f, l, h(f, l)]), up = (W[0][2] + W[1][2] - W[2][2] - W[3][2]) / 2 / 2.32, side = clamp((W[0][2] - W[1][2] + W[2][2] - W[3][2]) / 2 / 1.44, -0.18, 0.18), z = W.reduce((q, w) => q + w[2], 0) / 4 + 0.01 + o[2], k = this.set ? 0.25 : 1; this.set = true;
    this.z += (z - this.z) * k; this.pitch += (Math.atan(up) - this.pitch) * k; this.roll += (Math.atan(side) - this.roll) * k; if (this.rails) this.setRails();
  }
  jump(s) { this.way = 'A'; this.s = s; this.off = null; this.set = false; this.v = 0; this.place(); this.x0 = this.x; }
  addRails(RAILS) { this.rails = [0, 1, 2].map(i => { const r = { ax: 0, ay: 0, az: 0, bx: 1, by: 0, bz: 0, kind: 8, L: 1, ux: 1, uy: 0, n: 0, dyn: true, slide: true, car: this, link: [null, null] }; RAILS.push(r); return { i: RAILS.length - 1, r }; }); const I = this.rails.map(q => q.i); this.rails.forEach(({ r }, i) => { r.link = [I[i - 1] ?? null, I[i + 1] ?? null]; }); this.setRails(); return I; }
  setRails() { this.rails.forEach(({ r }, i) => { const a = this.P(LINE[i][0], 0, LINE[i][1]), b = this.P(LINE[i + 1][0], 0, LINE[i + 1][1]); r.ax = a[0]; r.ay = a[1]; r.az = a[2]; r.bx = b[0]; r.by = b[1]; r.bz = b[2]; r.L = Math.hypot(b[0] - a[0], b[1] - a[1]); r.ux = (b[0] - a[0]) / r.L; r.uy = (b[1] - a[1]) / r.L; }); }
  step(dt, want, bus, S, chase) {
    const p = this.path, s0 = this.s; this.ev = null; if (this.off) { const k = Math.exp(-dt * 1.4); this.off = this.off.map(v => v * k); }
    const a = p.at(this.s + 2), b = p.at(this.s + 6), c = p.at(this.s + 10), bend = Math.abs(wrap(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]))); if (bend > 0.3) want = Math.min(want, chase ? 6.5 : 3.6);
    { const [f, l] = this.local(bus.x, bus.y); if (f > 0 && f < 15 && Math.abs(l) < 2.6) want = Math.min(want, Math.max(0, (f - 7.8) * 1.3)); }
    { const [f, l] = this.local(S.x, S.y); if (Math.abs(S.z - this.z) < 1.9 && !S.grind && f > 0.8 && f < 5 + this.v * 0.7 && Math.abs(l) < 1.35) { want = Math.min(want, Math.max(0, (f - 2.9) * 1.6)); if (this.v < 1.5 && !chase && (this.honk -= dt) <= 0) { this.honk = 3; this.ev = 'honk'; } } }
    this.v += clamp(want - this.v, -9 * dt, (chase ? 5 : 2.4) * dt); if (this.v < 0.02 && want <= 0) this.v = 0; const x = this.x, y = this.y; this.s += this.v * dt; if (!p.open) this.s = ((this.s % p.len) + p.len) % p.len; this.place(); this.switch(s0); this.vx = (this.x - x) / dt; this.vy = (this.y - y) / dt; if (Math.hypot(this.vx, this.vy) > 20) this.vx = this.vy = 0;
  }
  push(s, feet, rad) {      // solid, like the chiva
    if (feet > this.z + TOP - 0.2 || feet < this.z - 2) return null; const [f, l] = this.local(s.x, s.y), h = LEN / 2 + rad, w = WID / 2 + rad; if (Math.abs(f) >= h || Math.abs(l) >= w) return null; if (Math.abs(f) > 0.95 && feet > this.z + 0.86) return null;
    const pf = h - Math.abs(f), pl = w - Math.abs(l), c = Math.cos(this.th), q = Math.sin(this.th); let nf = 0, nl = 0; if (pl < pf) nl = Math.sign(l) || 1; else nf = Math.sign(f) || 1; const nx = c * nf - q * nl, ny = q * nf + c * nl, d = Math.min(pf, pl); s.x += nx * d; s.y += ny * d; return { nx, ny };
  }
  draw(t, on) { const g = this.group; g.position.set(this.x, this.z, -this.y); g.rotation.set(this.roll, this.th, this.pitch, 'YXZ'); this.bar.forEach((m, i) => { const k = on && Math.sin(t * 17 + i * Math.PI) > -0.2 ? 3.2 : 0.35; m.material.color.copy(m.userData.c).multiplyScalar(k); }); if (this.lamps) this.lamps.forEach((M, i) => { M.emissiveIntensity = on && Math.sin(t * 17 + i * Math.PI) > -0.2 ? 3.4 : 0.12; }); }
}

export class Police {
  constructor(o) {
    Object.assign(this, o); this.car = new Car(this.bus, this.H); this.group = this.car.group; this.on = null; this.t = 0; this.cool = 0; this.wait = null; this.sir = 0; this.was = null; this.tag = null;
    this.men = [0, 1].map(i => { const p = this.life.npc('cop', this.car.x, this.car.y, 0, 'cop-' + 'ab'[i]); p.kind = 'run'; p.npc = false; p.out = true; p.rv = 0; p.b.root.visible = false; return { p, way: null, at: 0, think: i * 0.3, side: i ? 1 : -1, hold: 0 }; });
  }
  clear(ax, ay, bx, by) { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.8); for (let i = 1; i < n; i++) if (this.solid(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false; return true; }
  out() { for (const m of this.men) { const q = this.car.P(0.1, m.side * 1.35), p = m.p; p.hx = p.x = p.bx = q[0]; p.hy = p.y = p.by = q[1]; p.z = this.H(q[0], q[1]); p.hth = p.th = this.car.th + m.side * Math.PI / 2; p.rv = 0; p.off = 0; p.out = false; m.way = null; m.think = 0; m.hold = 0; } this.feet = true; this.sfx.whistle(); }
  in() { for (const m of this.men) { m.p.out = true; m.p.rv = 0; } this.feet = false; }
  start(why, tag = null) {
    if (this.on) { this.on.T = Math.min(this.on.T, 12); this.on.lost = 0; if (tag) this.tag = tag; return; } if (this.busyFilm()) return; const S = this.S, C = this.car; this.on = { why, T: 0, lost: 0, got: 0 }; if (tag) this.tag = tag; this.in(); C.rest = 0; C.hold = why === 'car';
    const film = this.first('police'); let far = 34;
    if (Math.hypot(C.x - S.x, C.y - S.y) > 55 || why === 'church') {      // on its way to you, on a stretch where the chiva is neither beside it nor between you and it
      const A = C.ways.A, s = A.s(S.x, S.y), near = Math.hypot(C.x - S.x, C.y - S.y) < 38, free = d => { for (let u = -7; u < d - 3; u += 2) { const p = A.at(((s - d + u + 7) % A.len + A.len) % A.len); if (Math.hypot(p[0] - this.bus.x, p[1] - this.bus.y) < 9) return false; } return true; }, D = [34, 29, 40, 24, 19, 15].find(free);
      if (film && !D && this.bus.way === 'A') { this.bus.s = (s + 24) % A.len; this.bus.place(); }      // it has just gone by
      if (film || !near) { far = D || 34; C.jump(((s - far) % A.len + A.len) % A.len); }
    }
    if (!film) { this.flash('The police', true, why === 'car' ? 'You have scratched their roof. Get away' : 'Somebody has called them. Get away'); if (why === 'car') this.out(); return; }
    const run = v => dt => { C.step(dt, v, this.bus, S, true); C.draw(this.t += dt, true); }, go = v => () => { this.sfx.siren(1); C.v = v; };
    const V = clamp((far - 6) / 4.6, 3, 8);      // so that it is almost with you when the film ends
    this.show(why === 'car' ? [
      { T: 2.3, title: 'That was a police car', sub: 'And they had only just sat down with their coffee.', go: () => { this.sfx.siren(1); this.shake(0.3); }, each: run(0), cam: k => [C.P(4.6 - 0.7 * k, 2.6, 1.25), C.P(0, 0, 1.05), 50] },
      { T: 1.9, sub: '“You! With the board!”', go: () => { this.out(); }, each: run(0), cam: k => [C.P(-3.4, 2.5 - 0.6 * k, 1.9), C.P(1.6, 0.2, 1.1), 58] },
    ] : [
      { T: 2.6, title: 'The police', sub: 'The church is one hundred metres from every balcony with a telephone.', go: go(V), each: run(V), cam: k => [C.P(9 - 2 * k, 1.5, 1.1), C.P(0, 0, 0.95), 46] },
      { T: 2.0, sub: '“You! With the can!”', go: go(V), each: run(V), cam: k => [C.P(-5.4, 0.6, 2.3), [S.x, S.y, S.z + 0.9], 56 - 10 * k] },
    ], () => { this.flash('Get away', false, 'Lose them, or get up where they cannot climb'); if (why === 'car' && !this.feet) this.out(); });
  }
  caught() {
    const S = this.S, n = this.on, m = this.men.reduce((a, b) => Math.hypot(a.p.x - S.x, a.p.y - S.y) < Math.hypot(b.p.x - S.x, b.p.y - S.y) ? a : b), q = this.tag; this.stop(); this.on = null; this.cool = 6; this.tag = null; for (const o of this.men) o.p.rv = 0;
    const end = () => { if (q) this.scrub(q); this.addScore(-500); this.flash('Caught', true, q ? 'You scrub it off again, with a toothbrush' : 'Five hundred points for the roof of the car'); this.EV.push({ t: 'caught', why: n.why }); this.bye(); };
    if (!this.first('caught')) return end(); // the one who has you stands in front of you with his notebook, the other a step behind
    const spot = (p, a, r) => { const [b, d] = free(this.solid, S.x, S.y, r, a); p.hx = p.x = p.bx = S.x + Math.cos(b) * d; p.hy = p.y = p.by = S.y + Math.sin(b) * d; p.z = this.H(p.x, p.y); p.hth = p.th = b + Math.PI; p.v = p.rv = 0; return b; }, a = spot(m.p, Math.atan2(m.p.y - S.y, m.p.x - S.x), 1.15), o = this.men.find(q => q !== m); spot(o.p, a + 0.95, 1.75); m.p.talk = true; const mid = [S.x + Math.cos(a) * 0.55, S.y + Math.sin(a) * 0.55, S.z + 1.1], [e0, r] = free(this.solid, mid[0], mid[1], 2.7, a - 1.35, -0.3);
    this.show([{ T: 3.6, title: 'Caught', sub: q ? '“Very pretty. The bucket is over there. The brush too.”' : '“Do you have a licence for that thing? No? Then I will write: vehicle, small, four wheels.”', go: () => { S.th = a; }, cam: k => { const e = e0 - 0.3 * k; return [[mid[0] + Math.cos(e) * r, mid[1] + Math.sin(e) * r, mid[2] + 0.4], mid, 50]; } }], () => { m.p.talk = false; S.th = free(this.solid, S.x, S.y, 3.4, a + Math.PI)[0] + Math.PI; end(); });
  }
  away(why) {
    const n = this.on; this.on = null; this.cool = 6; this.tag = null; this.comboAdd('Se voló', 1500); this.flow(); this.barrio.find('volado'); this.sfx.fanfare(true); this.life.cheer(this.S.x, this.S.y, 30); this.flash('They lost you', false, why === 'up' ? 'They do not climb. They have never climbed' : why === 'tired' ? 'Out of breath, both of them. The block is on your side' : 'The block saw nothing. Nobody saw anything'); this.EV.push({ t: 'away', why: n.why }); this.bye();
  }
  bye() { this.home = 5; }
  event(e) {
    if (e.t === 'grind' && this.RAILS[e.i] && this.RAILS[e.i].car === this.car) { this.was = { T: 0 }; this.sfx.siren(0.7); this.shake(0.15); }
    if (e.t === 'tag' && e.church) this.wait = { T: this.seen() ? 0.5 : 1.2, why: 'church', q: e.q };
  }
  seen() { return true; }
  status() { const n = this.on; return n ? { title: 'The police', sub: n.lost > 0.6 ? 'They are losing you' : this.near < 9 ? 'Right behind you' : 'Lose them, or get up high', k: clamp(1 - n.lost / 4.5), goal: null } : null; }
  update(dt, playing) {
    const S = this.S, C = this.car, film = this.busyFilm(); this.t += dt; this.cool = Math.max(0, this.cool - dt); C.flood = this.bus.flood; const gone = film && this.clear(); if (gone !== this.gone) { this.gone = gone; C.group.visible = this.bus.group.visible = !gone; } if (film) return;      // clear(): a film in which somebody runs down the middle of the road
    if (this.was) { this.was.T += dt; const g = S.grind, over = !g || this.RAILS[g.i].car !== C; if (over && this.was.T > 0.05) { this.was = null; this.wait = { T: 0.35, why: 'car' }; } }
    if (this.wait && playing && (this.wait.T -= dt) <= 0 && S.bailT <= 0 && !S.grind) { const w = this.wait; this.wait = null; this.start(w.why, w.q); if (this.busyFilm()) return; }
    const n = this.on, d = Math.hypot(C.x - S.x, C.y - S.y);
    let want = 4.6; if (n) { const A = C.path, s = A.s(S.x, S.y), ahead = A.open ? s - C.s : ((s - C.s) % A.len + A.len) % A.len; want = this.feet ? 0 : d < 9 || (d < 24 && (ahead < 1.5 || ahead > A.len - 30)) ? 0 : 10.5; } else if (this.feet) want = 0; else if (C.rest > 0) { C.rest -= dt; want = 0; } else if ((C.far -= C.v * dt) <= 0) { C.far = 90 + Math.random() * 80; C.rest = 14; }
    C.step(dt, want, this.bus, S, !!n); if (C.ev === 'honk') this.sfx.horn(0.6 * (1 - d / 40)); C.draw(this.t, !!n || !!this.was);
    if (n || this.was) { this.sir -= dt; if (this.sir <= 0) { this.sir = 1.04; this.sfx.siren(clamp(1.1 - d / 75) * 0.8); } }
    if (n && !this.feet && C.v < 0.6 && d < 26) this.out(); let near = 99;
    for (const m of this.men) {
      const p = m.p; if (p.out) continue; const dx = S.x - p.x, dy = S.y - p.y, D = Math.hypot(dx, dy); if (n) near = Math.min(near, D); let tx = null, ty; m.think -= dt;
      if (n) { if (m.think <= 0) { m.think = 0.55; m.way = D < 16 && this.clear(p.x, p.y, S.x, S.y) ? null : this.barrio.way(p.x, p.y, S.x, S.y, 0); m.at = 0; if (m.way && m.way.length > 1 && Math.hypot(m.way[1][0] - p.x, m.way[1][1] - p.y) < Math.hypot(m.way[1][0] - m.way[0][0], m.way[1][1] - m.way[0][1])) m.at = 1; } if (m.way && m.at < m.way.length) { [tx, ty] = m.way[m.at]; if (Math.hypot(tx - p.x, ty - p.y) < 1.4) m.at++; } else { tx = S.x + m.side * 0.35; ty = S.y; } }
      else if (this.home > 0) { const q = C.P(0.1, m.side * 1.2); tx = q[0]; ty = q[1]; if (Math.hypot(tx - p.x, ty - p.y) < 0.6) { p.out = true; continue; } }
      const go = tx !== null && !(n && D < 0.9 && Math.abs(p.z - S.z) < 1), v = go ? (n ? (n.T < START ? 0 : RUN) * (1 - 0.25 * clamp((n.T - 25) / 15)) : 3.2) : 0; p.rv += clamp(v - p.rv, -14 * dt, 7 * dt); if (tx !== null) { const a = Math.atan2(ty - p.y, tx - p.x); p.hth = p.hth + wrap(a - p.hth) * Math.min(1, dt * 9); if (p.rv > 0.05) { let x = p.hx + Math.cos(a) * p.rv * dt, y = p.hy + Math.sin(a) * p.rv * dt; if (this.solid(x, y)) { if (!this.solid(x, p.hy)) y = p.hy; else if (!this.solid(p.hx, y)) x = p.hx; else { x = p.hx; y = p.hy; m.think = 0; } } p.hx = x; p.hy = y; } }
      if (n && n.T > START && playing && D < 1.15 && Math.abs(p.z + 0.1 - S.z) < 1.1 && !S.grind && !(S.air && S.z - this.H(S.x, S.y) > 1.2)) { if ((m.hold += dt) > 0.22) { this.caught(); return; } } else m.hold = 0;
    }
    this.near = near;
    if (!n) { if (this.feet) { if ((this.home -= dt) <= 0 || this.men.every(m => m.p.out)) { if (this.men.every(m => m.p.out || Math.hypot(m.p.x - S.x, m.p.y - S.y) > 25) || this.home < -8) { this.in(); C.far = 60; } } } return; }
    n.T += dt; const high = S.z - this.H(S.x, S.y) > 2.2, far = near > 24 && d > 24; n.lost = high || far ? n.lost + dt * (high && near < 6 ? 0.8 : 1) : Math.max(0, n.lost - dt * 1.5); if (S.x > 1000) return this.away('up');
    if (this.feet && near > 45) this.in();      // too far: back into the car
    if (n.T > 6 && n.lost > 4.5) this.away(high ? 'up' : 'far'); else if (n.T > LONG) this.away('tired');
  }
}
