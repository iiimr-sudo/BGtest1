import { html } from './howto.js';
import { spanish } from './lang.js';
const FREE = { air: false, fair: false, foot: false, grind: null, manual: null, skitch: null, hook: null, wall: null, post: null, vert: null, flip: null, grab: null, body: null, tag: null, bailT: 0, charge: 0, popPow: 0, popT: 0, spin: 0, spinV: 0, turnV: 0, vz: 0, lean: 0, rev: 0 };
const CAP = { ollie: ['jump', 'Jump', 'Salte'], flip: ['flip', 'Flip', 'Flip'], grab: ['grab', 'Grab', 'Grab'], grind: ['grind', 'Hold: grind', 'Sostenga: grind'], manual: ['manual', 'Manual', 'Manual'], push: ['up', 'Up', 'Arriba'], brake: ['down', 'Down', 'Abajo'], left: ['left', 'Left', 'Izquierda'], right: ['right', 'Right', 'Derecha'] };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Lesson {
  constructor(o) { Object.assign(this, o); this.mine = false; this.q = null; const e = this.el = document.createElement('div'); e.id = 'lesson'; e.hidden = true; document.body.appendChild(e); }
  shot(q) { const ride = { rate: 1, step: dt => this.step(dt, ride) }; return { T: q.T, title: q.title || '', sub: q.sub, ride, go: () => { ride.rate = 1; this.begin(q); }, each: (dt, t) => { if (q.each) q.each(dt, t); }, cam: q.cam || (() => this.cam(q)), out: () => this.end() }; }
  begin(q) {
    const S = this.S, K = this.keys; this.q = q; this.t = 0; this.a = null; this.was = { x: S.x, y: S.y, z: S.z, th: S.th, v: S.v, go: S.go, score: S.score, flow: S.flow, flowOn: S.flowOn, combo: S.combo }; for (const k in K) K[k] = false; this.pressed.clear(); if (q.before) q.before();
    const [x, y, z, th, v = 6] = q.from(); Object.assign(S, FREE, { x, y, z, th, v, go: true, combo: this.fresh() }); S.snap.x = S.snap.y = S.snap.z = 0; if (q.start) q.start(S); this.acts = q.acts.map(([t, k, h = 0.15]) => ({ t, k, h, s: 0 }));
    const seen = []; this.el.innerHTML = this.acts.filter(a => !seen.includes(a.k) && seen.push(a.k)).map(a => `<div data-k="${a.k}">${html(['[' + CAP[a.k][0] + ']'])}<em>${CAP[a.k][spanish() ? 2 : 1]}</em></div>`).join(''); this.el.hidden = false;
  }
  step(dt, ride) {
    const S = this.S, K = this.keys, q = this.q; if (!q) return; const t = this.t += dt; let slow = 1; this.mine = true;
    for (const a of this.acts) {
      if (t > a.t - 0.1 && t < a.t + a.h + 0.22) slow = q.slow || 0.4;
      if (!a.s && t >= a.t) { a.s = 1; if (a.k === 'ollie') this.down(); else { this.press(a.k); K[a.k] = true; } this.lit(a, true); }
      if (a.s === 1 && t >= a.t + a.h) { a.s = 2; if (a.k === 'ollie') this.up(); else K[a.k] = false; this.lit(a, false); }
    }
    this.mine = false; ride.rate += (slow - ride.rate) * Math.min(1, dt * 14);
    if (q.steer) { const [x, y] = q.steer(t), d = wrap(Math.atan2(y - S.y, x - S.x) - S.th), on = !S.air && !S.grind && !S.wall; K.left = on && d > 0.05; K.right = on && d < -0.05; }
  }
  lit(a, on) { const e = this.el.querySelector(`[data-k="${a.k}"]`); if (e) e.classList.toggle('now', on); }
  cam(q) { const S = this.S, to = S.air || S.grind ? Math.atan2(S.vy || Math.sin(S.th), S.vx || Math.cos(S.th)) : S.th; this.a = this.a === null ? S.th : this.a + wrap(to - this.a) * 0.06; const [b, s, h] = q.view || [3.6, 2.0, 1.5], c = Math.cos(this.a), n = Math.sin(this.a), z = S.z + (S.air ? 0.3 : 0.62); return [[S.x - c * b - n * s, S.y - n * b + c * s, S.z + h], [S.x + c * 0.5, S.y + n * 0.5, z], q.fov || 50]; }
  end() {
    const q = this.q, S = this.S, K = this.keys; if (!q) return; this.q = null; this.el.hidden = true; for (const k in K) K[k] = false; this.pressed.clear(); Object.assign(S, FREE, this.was); S.snap.x = S.snap.y = S.snap.z = 0; this.again(); if (q.after) q.after();
  }
}
