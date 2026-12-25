const LEAF = ['gate-black-l', 'gate-black-r'], IN = Math.atan2(-15, -6.4), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));      // IN: down the street behind it
export class Gate {
  constructor(o) {
    Object.assign(this, o); this.k = 0; this.v = 0; this.want = 0; this.told = false; this.parts = []; this.paint = []; const { AH, M, segOwn, segTop, ringGrid, XWALLS } = o;
    const L = LEAF.map(n => AH.group.getObjectByName(n)); if (L.some(q => !q) || !M.lot || !(LEAF[0] in M.lot)) { this.none = true; return; }
    const at = L.map(q => { const p = q.getWorldPosition(q.position.clone()); return [p.x, -p.z]; }); this.at = at; this.mid = [(at[0][0] + at[1][0]) / 2, (at[0][1] + at[1][1]) / 2];
    const lots = LEAF.map(n => M.lot[n]); L.forEach(q => q.traverse(o => { o.userData.moving = true; })); this.leaves = L.map((q, i) => { const a = at[i], b = at[1 - i]; return { o: q, turn: wrap(IN - Math.atan2(b[1] - a[1], b[0] - a[0])) }; });
    this.nx = -(at[0][1] - at[1][1]); this.ny = at[0][0] - at[1][0]; const l = Math.hypot(this.nx, this.ny); this.nx /= l; this.ny /= l;      // towards the crossing
    this.segs = []; segOwn.forEach((s, e) => { if (lots.includes(s)) this.segs.push([e, segTop.get(e)]); }); this.rings = lots; this.cells = [...ringGrid].filter(([, a]) => a.some(i => lots.includes(i))).map(([k]) => k);
    this.ride = XWALLS.filter(w => [[w.ax, w.ay], [w.bx, w.by]].every(p => Math.hypot(p[0] - this.mid[0], p[1] - this.mid[1]) < 2.6 && Math.abs(this.off(p[0], p[1])) < 0.35)); for (const w of this.ride) w.far = 1.7;      // the gate stands back from the line you ride: it takes you from further away than other walls
  }
  off(x, y) { return (x - this.mid[0]) * this.nx + (y - this.mid[1]) * this.ny; }
  near(r) { return Math.hypot(this.S.x - this.mid[0], this.S.y - this.mid[1]) < r; }
  solid(on) {
    if (on === !this.air) return; this.air = !on; const { segTop, ringGrid, XWALLS } = this;
    for (const [e, z] of this.segs) segTop.set(e, on ? z : -1e9); for (const k of this.cells) { const a = ringGrid.get(k); if (on) a.push(...this.rings.filter(i => !a.includes(i))); else ringGrid.set(k, a.filter(i => !this.rings.includes(i))); }
    if (on) XWALLS.push(...this.ride); else for (const w of this.ride) { const i = XWALLS.indexOf(w); if (i >= 0) XWALLS.splice(i, 1); }
  }
  along(x, y) { return -(x - this.mid[0]) * this.ny + (y - this.mid[1]) * this.nx; }
  puff() { const S = this.S; this.sfx.creak(); this.shake(0.25); for (let i = 0; i < 26; i++) { const s = (Math.random() - 0.5) * 3.6, x = this.mid[0] - this.ny * s, y = this.mid[1] + this.nx * s; this.dust.emit(x, S.z - 0.3 + Math.random() * 2, -y, this.nx * Math.random() * 1.6, Math.random() * 0.8, -this.ny * Math.random() * 1.6, 0.8 + Math.random() * 0.6, 0.08, 0.5, 0.62, 0.55, 0.46, 0.5, 2); } }      // dust that sat on it for years
  swing() {
    if (this.none || this.want || this.busy) return false; const go = () => { if (!this.paint.length) this.hold(); this.want = 1; this.v = 0.9; this.puff(); }; this.comboAdd('Open Sesame', 400);
    if (!this.first || !this.first('gate')) { go(); this.flash('The bolt jumps out', false, 'The black gate swings open: there is a street behind it'); return true; }
    const d = Math.sign(this.along(this.S.x, this.S.y)) || 1, z = this.floor(this.mid[0] + this.nx * 0.8, this.mid[1] + this.ny * 0.8), at = (s, o, h) => [this.mid[0] - this.ny * s + this.nx * o, this.mid[1] + this.nx * s + this.ny * o, z + h]; this.busy = true; this.rat = 1.3;      // seen from the side where you are not: you hang in the air on the other
    this.show([
      { T: 1.6, title: 'The black gate', sub: '“Nobody has the key any more. Nobody had asked the bolt.”', go: () => this.puff(), cam: k => [at(-d * (1.15 - 0.2 * k), 1.5 - 0.15 * k, 1.5), at(0, 0, 1.25), 44] },
      { T: 3.4, title: 'There is a street behind it', sub: 'Somebody parked it here and forgot about it.', go, cam: k => [at(-d * 1.1, 2.6 - 1.1 * k, 1.35 + 0.35 * k), at(d * 0.2, -6, 1.3), 60] },
    ], () => { this.busy = false; if (!this.want) go(); this.flash('It is open', false, 'Ride in before it falls shut') });
    return true;
  }
  event(e) {
    if (this.none || this.want || this.busy) return; const S = this.S, s = Math.abs(this.along(S.x, S.y)), o = this.off(S.x, S.y);
    if (e.t === 'wallkick' && s < 2.3 && Math.abs(o) < 1.3) this.swing();
    if (e.t === 'wallend' && (this.touch || (s < 2.9 && Math.abs(o) < 1.4 && this.along(S.x, S.y) * (S.vx * -this.ny + S.vy * this.nx) < 0))) this.swing();      // off the gate, or off the wall beside it and onto the gate
    if (e.t === 'wallend') this.touch = false;
  }
  blocks(ax, ay, bx, by) { if (this.none || this.k > 0.6) return false; const a = this.off(ax, ay), b = this.off(bx, by); if (a > 0 === b > 0) return false; const t = a / (a - b); return Math.abs(this.along(ax + (bx - ax) * t, ay + (by - ay) * t)) < 2.4; }
  hold() {
    const { P, N, age } = this.walls, L = []; for (let i = 0; i < age.length; i++) { if (!age[i]) continue; let s = 0, on = true; for (let k = 0; k < 4 && on; k++) { const x = P.getX(i * 4 + k), y = -P.getZ(i * 4 + k), a = this.along(x, y); if (Math.abs(this.off(x, y)) > 0.45 || Math.abs(a) > 2.3) on = false; s += a / 4; } if (!on) continue;
      const w = this.at.map(p => Math.abs(this.along(p[0], p[1]) - s)), q = []; for (let k = 0; k < 4; k++) { const j = i * 4 + k; q.push([P.getX(j), -P.getZ(j), N.getX(j), -N.getZ(j)]); } L.push({ i, age: age[i], leaf: w[0] < w[1] ? 0 : 1, q }); }
    this.paint = L; this.walls.drips = this.walls.drips.filter(d => Math.abs(this.off(d.p[0], d.p[1])) > 0.45 || Math.abs(this.along(d.p[0], d.p[1])) > 2.3);
  }
  carry(k) {
    const { P, N, age } = this.walls, R = this.leaves.map(l => [Math.cos(l.turn * k), Math.sin(l.turn * k)]); for (const m of this.paint) { if (age[m.i] !== m.age) continue; const [c, s] = R[m.leaf], [hx, hy] = this.at[m.leaf]; m.q.forEach(([x, y, nx, ny], n) => { const j = m.i * 4 + n, dx = x - hx, dy = y - hy; P.setX(j, hx + dx * c - dy * s); P.setZ(j, -(hy + dx * s + dy * c)); N.setX(j, nx * c - ny * s); N.setZ(j, -(nx * s + ny * c)); }); }
    if (this.paint.length) P.needsUpdate = N.needsUpdate = true; if (!k) this.paint = [];
  }
  update(dt, playing) {
    if (this.none) return; const S = this.S;
    if (this.want && !this.near(75)) this.want = 0;      // nobody left to see it
    if (!this.want && !this.told && playing && this.near(3.2) && !S.air && this.off(S.x, S.y) > 0 && this.off(S.x, S.y) < 1.1) { this.told = true; this.flash('Shut', false, 'Its bolt is loose. Ride along the gate'); }
    if (S.wall && Math.abs(this.along(S.x, S.y)) < 2.2 && Math.abs(this.off(S.x, S.y)) < 0.6) this.touch = true; else if (this.touch && !S.wall && !S.air) this.touch = false;
    if (this.rat > 0) { this.rat -= dt; for (const l of this.leaves) { l.o.rotation.y = l.turn * 0.012 * Math.sin(this.rat * 70) * Math.min(1, this.rat * 2); l.o.updateMatrixWorld(true); } }      // it rattles
    if (this.k === this.want && !this.v) return;
    this.v += ((this.want - this.k) * 9 - this.v * 3.2) * dt; this.k += this.v * dt; if (Math.abs(this.want - this.k) < 0.003 && Math.abs(this.v) < 0.01) { this.k = this.want; this.v = 0; }
    if (!this.want && this.k < 0) { this.k = 0; this.v = 0; } const k = Math.min(1.06, this.k); for (const l of this.leaves) { l.o.rotation.y = l.turn * k; l.o.updateMatrixWorld(true); } this.carry(k);
    this.solid(this.k < 0.12 && !this.want);
  }
}
