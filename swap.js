import * as THREE from 'three';
import { Body, makeBoard } from './body.js';
import { SCALE } from './rider.js';
import { SMALL } from './scenes.js';

export const SPOT = [698.2, -94.8, 0.89], LAST = 'bogota-skate-last';
const TAU = Math.PI * 2, R = 0.36, YAW = 0.85, UP = new THREE.Vector3(0, 1, 0), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = k => k * k * (3 - 2 * k);
const WHEEL = { Kickflip: 'Unispin', Heelflip: 'Other Way Round', 'Pop Shove-it': 'Half Unispin', Impossible: 'Hands Free', '360 Flip': 'Double Unispin', Indy: 'Wheel Out', Melon: 'Wheel Behind', Method: 'Long Legs', Nosegrab: 'Bow', Tailgrab: 'Backward Bow', Manual: 'Standing Still', 'Nose Manual': 'Tiptoe' };

export class Swap {
  constructor(o) { Object.assign(this, o); this.JUG = this.heroes.findIndex(h => h.bronze); this.p = null; this.big = 0; this.v = 0; this.tip = 0; this.q = new THREE.Quaternion(); this.bd = null; }
  get him() { return this.now() === this.JUG && !!this.scenes.jug && this.scenes.awake; }
  get last() { const i = this.store.get(LAST); return i > 0 && i !== this.JUG && this.heroes[i] ? i : 0; }
  trick(n) { return this.him ? WHEEL[n] || n : n; }
  pick(i) { this.become(i, SPOT); }
  become(i, spot = SPOT) { const was = this.now(); this.scenes.spot = [...spot]; if (i === this.JUG && was !== this.JUG) this.store.set(LAST, was); this.wear(i); this.refresh(); }
  refresh() {
    const him = this.him, J = this.scenes.jug; if (this.scenes.mode === 'film') return; this.scenes.mode = !this.scenes.awake ? 'statue' : him ? 'you' : 'square'; this.rider.turn.visible = !him; if (J) { J.fit(this.scenes.awake ? SMALL : 1); if (J.loose) J.loose = null; Object.assign(J.tr, { uni: 0, kick: 0, splay: 0, high: 0, tip: 0, side: 0 }); if (him) J.root.visible = true; }
    if (him) this.person(this.last); else if (this.p) { this.p.out = true; this.bd.visible = false; this.twins(); }
  }
  twins() { const p = this.p, m = /([\w-]+)\.glb$/.exec(this.suits.url(p.hero) || ''); p.id = m ? m[1] : null; for (const o of this.life.people) { if (o.twin) { o.out = o.twin = false; } if (m && !p.out && o !== p && o.id === m[1] && !o.out && Math.hypot(o.x - p.x, o.y - p.y) < 14) o.out = o.twin = true; } }
  async person(i) {
    const put = () => { const [x, y, th] = this.scenes.spot, p = this.p, z = this.ground(x, y).z; Object.assign(p, { hx: x, hy: y, hth: th, x, y, z, th, bx: x, by: y, out: false, off: 0 }); const a = th - 1.2, bx = x + Math.cos(a) * 0.62, by = y + Math.sin(a) * 0.62; this.bd.position.set(bx, this.ground(bx, by).z, -by); this.bd.rotation.y = th + 0.35; this.bd.visible = true; this.twins(); };
    if (this.p && this.p.hero === i) return put(); const spec = this.heroes[i], url = this.suits.url(i), G = url && this.suits.m ? await this.suits.get(url) : null; if (!this.him || this.last !== i) return;
    if (this.p) { this.life.people.splice(this.life.people.indexOf(this.p), 1); this.life.group.remove(this.p.b.root, this.bd); }
    const b = new Body(spec, G ? { quality: 0.12, sheet: 32 } : { quality: 1, sheet: 1024 }); b.root.scale.setScalar(SCALE); if (G) this.suits.m.wear(b, G, true); this.bd = makeBoard(); this.bd.userData.paint(spec, spec.art); this.bd.scale.setScalar(SCALE); this.life.group.add(this.bd);
    this.p = this.life.hero(b, spec, ...this.scenes.spot); this.p.hero = i; put(); this.fit();
  }
  get waiting() { if (!this.scenes.awake || this.scenes.mode === 'film') return null; if (this.him) return this.p && !this.p.out ? { i: this.p.hero, x: this.p.x, y: this.p.y, z: this.p.z } : null; const [x, y] = this.scenes.spot; return this.scenes.jug ? { i: this.JUG, x, y, z: this.ground(x, y).z } : null; }
  near() { const S = this.S, q = this.waiting; if (!q || Math.hypot(q.x - S.x, q.y - S.y) > 2.9 || Math.abs(q.z - S.z) > 1.5) return null; return this._n && this._n.i === q.i ? this._n : (this._n = { i: q.i, who: this.heroes[q.i].name, verb: 'Skate as', swap: () => this.go() }); }
  open(x, y) { let best = -1, th = 0; for (let k = 0; k < 24; k++) { const a = k * TAU / 24, c = Math.cos(a), s = Math.sin(a), z0 = this.ground(x, y).z; let d = 0.6; while (d < 14) { const X = x + c * d, Y = y + s * d; if (this.solid(X, Y) || this.solid(X - s * 0.5, Y + c * 0.5) || this.solid(X + s * 0.5, Y - c * 0.5) || Math.abs(this.ground(X, Y).z - z0) > 0.25 + d * 0.12 || this.life.people.some(p => !p.gone && !p.out && Math.hypot(p.x - X, p.y - Y) < 1.1) || Math.hypot(this.fountain[0] - X, this.fountain[1] - Y) < 2.6) break; d += 0.5; } if (d > best) { best = d; th = a; } } return th; }
  go() {
    const S = this.S, q = this.waiting; if (!q || this.busyFilm()) return; const C = this.camera, a = C.position.clone(), l = new THREE.Vector3(0, 0, -3).applyQuaternion(C.quaternion).add(a), f0 = C.fov, x0 = S.x, y0 = S.y, z0 = this.ground(x0, y0);
    const here = Math.hypot(x0 - SPOT[0], y0 - SPOT[1]) < 5 && !this.solid(x0, y0) && z0.roof < 0 && Math.abs(z0.z - q.z) < 0.4, back = here ? [x0, y0, Math.atan2(q.y - y0, q.x - x0)] : SPOT;
    this.become(q.i, back); const th = this.open(q.x, q.y); this.place(q.x, q.y, th); this.sfx.whoosh(); this.sfx.clack(4); const z = this.ground(q.x, q.y).z, h = this.him ? 0.1 : 0, b = new THREE.Vector3(q.x - Math.cos(th) * 2.7, z + 1.3 + h, -(q.y - Math.sin(th) * 2.7)), m = new THREE.Vector3(q.x + Math.cos(th) * 2.5, z + 0.85 + h, -(q.y + Math.sin(th) * 2.5)), v = new THREE.Vector3(), w = new THREE.Vector3(), g = p => [p.x, -p.z, p.y];
    this.show([{ T: 0.9, cam: k => { const e = ease(k); v.lerpVectors(a, b, e); w.lerpVectors(l, m, e); return [g(v), g(w), f0 + (57 - f0) * e]; } }], () => { const n = this.heroes[this.last].name; this.flash(this.heroes[q.i].name, false, this.him ? `${n} waits here for you` : 'He keeps the clubs in the air until you come back'); });
  }
  first([x, y]) { this.become(this.JUG, SPOT); this.place(x, y, this.open(x, y)); }

  pose(dt) {
    const him = this.him && this.scenes.mode === 'you'; this.big += ((him ? 1 : 0) - this.big) * Math.min(1, dt * 5); if (!him) { const s = this.scenes.spot; if (this.scenes.mode === 'square' && s && (s[0] !== SPOT[0] || s[1] !== SPOT[1]) && Math.hypot(this.S.x - s[0], this.S.y - s[1]) > 45) this.scenes.spot = [...SPOT]; return; }
    const S = this.S, J = this.scenes.jug, T = J.tr, K = this.skater, go = S.post ? 0 : S.grind ? S.grind.v || 0 : S.air ? this.v * 0.985 : S.v || 0, k = (r) => 1 - Math.exp(-dt * r), acc = dt > 0 ? clamp((go - this.v) / dt * 0.028, -0.24, 0.24) : 0; this.v = go; J.k = 1; J.t += dt; J.roll += go * dt / R / J.size;
    J.root.quaternion.copy(K.quaternion).multiply(this.q.setFromAxisAngle(UP, YAW)); J.root.position.set(0, -0.1 * J.size, 0).applyQuaternion(K.quaternion).add(K.position);
    const f = S.flip, u = f ? ease(clamp(f.p)) : 0, turns = !f ? 0 : f.kind === 'hf' ? -1 : f.kind === 'sh' ? 0.5 : f.kind === 'tre' ? 2 : f.kind === 'imp' ? 0 : 1; T.uni = turns * u * TAU; const legs = f ? Math.sin(Math.PI * clamp(f.p)) : 0; T.splay += (legs - T.splay) * k(30);
    const g = S.grab ? (S.grab.pose === 'airwalk' ? 0.4 : S.grab.tilt < 0 ? -0.6 : 0.95) : 0; T.kick += (g - T.kick) * k(13); T.high += ((S.air && !S.wall || S.body || (f && f.kind === 'imp') ? 1 : 0) - T.high) * k(5);
    const tip = S.air || S.post ? 0.05 : S.grind ? 0.06 : S.manual ? (S.manual.nose ? 0.26 : -0.2) + 0.25 * clamp(S.bal || 0, -1, 1) : acc + (S.charge > 0 ? 0.16 : 0); this.tip += (tip - this.tip) * k(9); T.tip = this.tip; T.side += ((S.grind ? 0.4 * clamp(S.bal || 0, -1, 1) : 0) - T.side) * k(12);
    if (S.manual) J.roll += 0.5 * Math.sin(J.t * 9) * dt * 6; J.pose(1);
    if (S.bailT > 0 && !J.loose) { const c = Math.cos(S.th), s = Math.sin(S.th), a = S.air; J.burst({ x: a ? S.vx : c * (S.v || go), y: a ? S.vz : 0, z: -(a ? S.vy : s * (S.v || go)) }, (x, y) => this.ground(x, y).z); this.sfx.crash(0.45); this.sfx.bell(0.7); }
    if (J.loose) J.scatter(dt, S.bailT < 0.5, n => this.sfx.clack(2 + Math.min(4, n)));
  }
}
