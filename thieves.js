import * as THREE from 'three';
import { free } from './shots.js';

const TAU = Math.PI * 2, HOLD = 0.84, HALF = 2.05, OVER = 0.3, WAIT = 30, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Thieves {
  constructor(o) {
    Object.assign(this, o); this.group = new THREE.Group(); this.t = 0; this.st = 'gone'; this.wait = 8; this.told = 0; this.lost = null; this.vx = this.vy = 0; this.name = 'handrail'; this.drop = null; this.last = -99;
    this.men = [0, 1].map(i => { const p = this.life.npc('thief', 0, 0, 0, 'thief-' + 'ab'[i]); p.kind = 'run'; p.npc = false; p.out = true; p.rv = 0; p.b.root.visible = false; return { p, trail: null, go: null, T: 0 }; });
    const m = new THREE.MeshStandardMaterial({ color: 0x3f7a5c, roughness: 0.45, metalness: 0.45 }), L = 2 * (HALF + OVER), g = this.bar = new THREE.Group(), add = (r, h, x, y, rot) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), m); c.position.set(x, y, 0); if (rot) c.rotation.z = Math.PI / 2; c.castShadow = true; g.add(c); }; add(0.034, L, 0, 0, 1); add(0.024, L * 0.96, 0, -0.34, 1); for (const x of [-0.92, -0.46, 0, 0.46, 0.92]) add(0.018, 0.42, x * L / 2 * 0.98, -0.2, 0); g.visible = false; this.group.add(g);
    this.rail = { ax: 0, ay: 0, az: -50, bx: 1, by: 0, bz: -50, kind: 9, L: 1, ux: 1, uy: 0, n: 0, dyn: true, slide: true, car: this }; this.deck = null;
  }
  addRails(RAILS) { RAILS.push(this.rail); this.i = RAILS.length - 1; return [this.i]; }
  away() { const r = this.rail; r.az = r.bz = -50; }
  spawn() {
    const S = this.S, R = this.life.roads; for (let k = 0; k < 40; k++) {
      const q = R[(Math.random() * R.length) | 0]; if (q.len < 34 || q.w < 3.9) continue; const s = 6 + Math.random() * (q.len - 12), dir = Math.random() < 0.5 ? 1 : -1, lat = q.road ? this.life.walkLat(q, s, Math.random() < 0.5 ? 1 : -1) * 0.72 : 0.6, [x, y] = this.life.at(q, s, lat), d = Math.hypot(x - S.x, y - S.y); if (d < 30 || d > 85) continue;
      if (Math.abs(wrap(Math.atan2(y - S.y, x - S.x) - S.th)) < 0.8 && d < 55) continue; if (!this.good(q, s, lat) || !this.good(q, s + dir * 12, lat) || !this.good(q, s - dir * 8, lat)) continue; this.R = q; this.s = s; this.dir = dir; this.lat = lat; this.st = 'walk'; this.turn = 0; this.carry(0, true); for (const m of this.men) { m.p.out = false; m.p.x = m.p.hx; m.p.y = m.p.hy; m.p.th = m.p.hth; m.p.z = this.H(m.p.x, m.p.y); } this.bar.visible = true; return true;
    } return false;
  }
  good(q, s, lat) { if (s < 3 || s > q.len - 3) return true; const [x, y] = this.life.at(q, s, lat), [u, v] = this.life.at(q, s + 1, lat); return this.life.inBox(x, y, 14) && !this.solid(x, y) && !this.life.stairInfo(x, y, 0.8) && Math.abs(this.H(u, v) - this.H(x, y)) < 0.2 && this.free(x, y); }
  carry(dt, jump = false) {
    const [a, b] = this.men, f = this.life.at(this.R, this.s + this.dir * HALF, this.lat), g = this.life.at(this.R, this.s - this.dir * HALF, this.lat), th = Math.atan2(f[1] - g[1], f[0] - g[0]); for (const [m, q] of [[a, f], [b, g]]) { m.p.hx = q[0]; m.p.hy = q[1]; m.p.hth = th; m.p.rv = this.turn > 0 ? 0 : 1.2; m.p.off = 0; }
    const za = this.ground(f[0], f[1]).z, zb = this.ground(g[0], g[1]).z, k = jump ? 1 : 1 - Math.exp(-dt * 10), off = -0.34, nx = -Math.sin(th) * off, ny = Math.cos(th) * off, ex = Math.cos(th) * OVER, ey = Math.sin(th) * OVER; this.za = jump ? za : this.za + (za - this.za) * k; this.zb = jump ? zb : this.zb + (zb - this.zb) * k; const bob = this.turn > 0 ? 0 : 0.012 * Math.sin(this.t * 9);
    this.put([g[0] + nx - ex, g[1] + ny - ey, this.zb + HOLD + bob], [f[0] + nx + ex, f[1] + ny + ey, this.za + HOLD - bob]);
  }
  put(a, b) { const r = this.rail; [r.ax, r.ay, r.az] = a; [r.bx, r.by, r.bz] = b; r.L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; r.ux = (b[0] - a[0]) / r.L; r.uy = (b[1] - a[1]) / r.L; const g = this.bar; g.position.set((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, -(a[1] + b[1]) / 2); g.rotation.set(0, Math.atan2(r.uy, r.ux), Math.atan2(b[2] - a[2], r.L), 'YXZ'); }
  run(m, dt, v) {
    const S = this.S, p = m.p; if (!m.trail) { m.trail = [this.barrio.node(p.x, p.y)]; m.go = m.trail[0]; if (Math.hypot(m.go.x - S.x, m.go.y - S.y) < Math.hypot(p.x - S.x, p.y - S.y)) m.go = this.barrio.flee(m.trail, S); } if (Math.hypot(m.go.x - p.hx, m.go.y - p.hy) < 1.5) m.go = this.barrio.flee(m.trail, S);
    const a = Math.atan2(m.go.y - p.hy, m.go.x - p.hx); p.hth += wrap(a - p.hth) * Math.min(1, dt * 8); p.rv += clamp(v - p.rv, -8 * dt, 9 * dt); p.hx += Math.cos(a) * p.rv * dt; p.hy += Math.sin(a) * p.rv * dt; p.off = 0;
  }
  clean() {
    this.st = 'drop'; this.T = 0; this.drop = { v: 0 }; this.rail0 = [[this.rail.ax, this.rail.ay, this.rail.az], [this.rail.bx, this.rail.by, this.rail.bz]]; for (const m of this.men) { m.trail = null; m.T = 9; } this.life.cheer(this.S.x, this.S.y, 24); this.comboAdd('Barandal robado', 500); this.flash('They dropped it', false, 'That handrail is on its way home. Somebody’s grandmother says thank you'); this.EV.push({ t: 'barandal' });
  }
  steal(m) {
    const S = this.S, p = m.p; this.last = this.t; this.st = 'flee'; this.T = 0; for (const o of this.men) { o.trail = null; o.T = o === m ? 99 : 9; } this.drop = { v: 0 }; this.rail0 = [[this.rail.ax, this.rail.ay, this.rail.az], [this.rail.bx, this.rail.by, this.rail.bz]]; const a = Math.atan2(p.y - S.y, p.x - S.x); if (Math.hypot(p.x - S.x, p.y - S.y) > 2.6) { p.hx = p.x = S.x + Math.cos(a) * 2; p.hy = p.y = S.y + Math.sin(a) * 2; }
    this.lost = { T: 0, m, new: 0 }; if (this.deck) this.group.remove(this.deck); this.deck = this.board().clone(true); this.deck.visible = true; this.group.add(this.deck); this.hold(); this.kit(false); this.shake(0.2); this.sfx.whistle();
    const go = () => { this.flash('He has your board', true, 'Run after him, he is not that fast. Or wait: somebody will find you another one'); }; if (!this.first('thief')) return go();
    const b = free(this.solid, p.x, p.y, 2.5, a + 0.45), at = () => Math.atan2(p.y - S.y, p.x - S.x); p.hth = p.th = b[0] - 0.25; p.rv = p.v = 0; const face = () => { p.cheer = p.scare = 0; for (const o of this.men) if (o !== m) { const q = o.p, u = clamp((q.x - p.x) * Math.cos(b[0]) + (q.y - p.y) * Math.sin(b[0]), 0, b[1]); if (Math.hypot(q.x - p.x - Math.cos(b[0]) * u, q.y - p.y - Math.sin(b[0]) * u) < 1.1) q.out = true; else { q.rv = 0; q.scare = q.cheer = 0; } } }; this.show([
      { T: 1.7, title: '¡Mi tabla!', sub: '“Thank you, neighbour. We were short of wheels.”', go: () => { S.th = a; S.v = S.yo = 0; face(); }, each: () => { S.th = a; face(); this.hold(); }, cam: k => [[p.x + Math.cos(b[0]) * b[1], p.y + Math.sin(b[0]) * b[1], p.z + 1.5 - 0.1 * k], [p.x, p.y, p.z + 1.22], 46 - 4 * k] },
      { T: 2.2, sub: 'He runs like somebody who has never been on one.', each: dt => { S.th = at(); this.run(m, dt, 3.4); this.hold(); }, cam: k => { const a = at(), q = [S.x - Math.cos(a) * 2.1 + Math.sin(a) * 0.95, S.y - Math.sin(a) * 2.1 - Math.cos(a) * 0.95]; return [this.solid(q[0], q[1]) ? [S.x - Math.cos(a) * 0.9, S.y - Math.sin(a) * 0.9, S.z + 1.9] : [q[0], q[1], S.z + 1.15], [p.x, p.y, p.z + 0.95], 46 - 8 * k]; } },
    ], go);
  }
  hold() { const p = this.lost.m.p, d = this.deck, c = Math.cos(p.th), s = Math.sin(p.th), l = -0.3; d.position.set(p.x - s * l + c * 0.06, p.z + 0.98, -(p.y + c * l + s * 0.06)); d.rotation.set(0, p.th + Math.PI / 2, Math.PI / 2 * 0.92, 'YXZ'); }
  goal() { return this.lost && !this.lost.new ? this.lost.m.p : null; }
  status() { const L = this.lost; return L ? { title: L.new ? 'A new board' : '¡Mi tabla!', sub: L.new ? 'Here it comes' : 'Catch him, or wait for another board', k: 1 - L.T / WAIT, goal: this.goal(), left: Math.max(0, WAIT - L.T) } : null; }
  back(how) {
    const L = this.lost; if (!L) return; if (this.deck) { this.group.remove(this.deck); this.deck = null; } this.lost = null; this.kit(true); L.m.trail = null; L.m.T = 7;
    if (how === 'caught') { this.comboAdd('Se la quité', 1500); this.sfx.fanfare(true); this.shake(0.25); this.life.cheer(this.S.x, this.S.y, 30); this.barrio.find('tabla'); this.flash('Got it back', false, 'He says he was only looking after it'); this.EV.push({ t: 'tabla', how }); L.m.p.scare = 1; }
    if (how === 'new') { this.sfx.land(6); this.flash('A new board', false, '“Take my son’s. He has gone to live with a dentist.”'); this.EV.push({ t: 'tabla', how }); }
  }
  event(e) {
    const S = this.S; if (e.t === 'grind' && e.i === this.i) this.mine = { T: 0 };
    if (e.t === 'bail' && this.st === 'walk' && !this.lost) { const near = this.men.map(m => [Math.hypot(m.p.x - S.x, m.p.y - S.y), m]).sort((a, b) => a[0] - b[0])[0]; if ((near[0] < 4.2 || this.mine) && Math.abs(near[1].p.z - S.z) < 2.5) { this.mine = null; if (this.busy()) { this.scatter(); return; } this.due = { T: 0.75, m: near[1] }; } }
  }
  scatter() { this.st = 'flee'; this.T = 0; this.drop = { v: 0 }; this.rail0 = [[this.rail.ax, this.rail.ay, this.rail.az], [this.rail.bx, this.rail.by, this.rail.bz]]; for (const m of this.men) { m.trail = null; m.T = 9; } }
  update(dt, playing) {
    const S = this.S, film = this.busyFilm(); this.t += dt; if (film) return; const L = this.lost;
    if (this.due) { if (S.bailT <= 0 || (this.due.T -= dt) <= 0) { const m = this.due.m; this.due = null; this.steal(m); return; } }
    if (this.mine) { this.mine.T += dt; if (S.bailT > 0) this.mine = null; else if (!S.grind || S.grind.i !== this.i) { const T = this.mine.T; this.mine = null; if (T > 0.04 && this.st === 'walk') this.clean(); } }
    if (this.drop) { this.drop.v += 12 * dt; const [a, b] = this.rail0; let low = true; for (const p of [a, b]) { const z = this.ground(p[0], p[1]).z + 0.42; p[2] = Math.max(z, p[2] - this.drop.v * dt); if (p[2] > z + 0.01) low = false; } this.put(a, b); this.away2 = true; if (low && !this.drop.hit) { this.drop.hit = true; this.sfx.clack(9); this.sfx.crash(0.25); this.shake(0.12); const g = this.bar.position; for (let i = 0; i < 14; i++) this.dust.emit(g.x + (Math.random() - 0.5) * 4, g.y - 0.3, g.z + (Math.random() - 0.5), (Math.random() - 0.5) * 2, Math.random(), (Math.random() - 0.5) * 2, 0.7, 0.05, 0.3, 0.7, 0.64, 0.55, 0.4, 1.8); } }
    if (this.st === 'gone') { this.away(); if ((this.wait -= dt) <= 0 && playing && !this.busy() && S.x < 1000) this.wait = this.spawn() ? 0 : 3; }
    else if (this.st === 'walk') {
      const c = this.R.len; if (this.turn > 0) { this.turn -= dt; if (this.turn <= 0) { this.dir *= -1; } } else { const n = this.s + this.dir * 4.6; if (n < 0.5 || n > c - 0.5 || !this.good(this.R, clamp(n, 0, c), this.lat)) { this.turn = 0.9; this.flip = (this.flip || 0) + 1; } else this.s += this.dir * 1.2 * dt; }
      const x = this.bar.position.x, z = this.bar.position.z; this.carry(dt); if (dt > 0) { this.vx = clamp((this.bar.position.x - x) / dt, -2, 2); this.vy = clamp(-(this.bar.position.z - z) / dt, -2, 2); }
      const d = Math.hypot(this.bar.position.x - S.x, -this.bar.position.z - S.y), dz = Math.abs(this.za - S.z); if (d > 120 || (d > 60 && this.flip > 3)) this.leave(4);
      if (playing && d < 17 && dz < 3 && this.told < this.t && !this.busy() && !S.grind) { this.told = this.t + 240; this.flash('Thieves', false, 'They are walking off with a handrail. Grind it while they carry it. Fall, and they take your board'); }
      if (playing && !S.air && !S.foot && !S.grind && S.bailT <= 0 && Math.abs(S.v) > 3.4 && dz < 1.2) { const r = this.rail, t = clamp(((S.x - r.ax) * r.ux + (S.y - r.ay) * r.uy) / r.L), e = Math.hypot(S.x - r.ax - r.ux * r.L * t, S.y - r.ay - r.uy * r.L * t), side = Math.abs(-Math.cos(S.th) * r.uy + Math.sin(S.th) * r.ux); if (e < 0.36 && side > 0.35) this.bail('Into their handrail'); }
    } else {
      this.T += dt; let any = false; for (const m of this.men) { if (m.p.out) continue; if ((m.T -= dt) <= 0 && Math.hypot(m.p.x - S.x, m.p.y - S.y) > 14) { m.p.out = true; m.p.rv = 0; continue; } any = true; const mine = L && L.m === m; this.run(m, dt, mine ? 4.55 - 1.0 * clamp((L.T - 5) / 9) : 4.4); }
      if (!any && this.T > 12) this.leave(55 + Math.random() * 40);
    }
    if (!L) return; L.T += dt; if (!L.new) this.hold(); if (S.x > 1000) return this.back('none');
    if (playing && !S.foot && S.bailT <= 0) return this.back('none');      // a favour or a new start has put you on wheels again
    const p = L.m.p; if (!L.new && playing && Math.hypot(p.x - S.x, p.y - S.y) < 1.3 && Math.abs(p.z - S.z) < 1.6) return this.back('caught');
    if (!L.new && L.T >= WAIT) { L.new = 0.001; L.m.T = 0; this.sfx.whistle(); }
    if (L.new) { L.new += dt / 1.1; const k = Math.min(1, L.new), h = 7 * (1 - k * k); this.deck.position.set(S.x + Math.cos(S.th) * 0.5, S.z + 0.15 + h, -(S.y + Math.sin(S.th) * 0.5)); this.deck.rotation.set(k * 9, S.th, k * 5); if (k >= 1) this.back('new'); }
  }
  leave(w) { this.st = 'gone'; this.wait = w; this.bar.visible = false; this.drop = null; this.flip = 0; this.away(); for (const m of this.men) { m.p.out = true; m.p.rv = 0; m.trail = null; } }
}
