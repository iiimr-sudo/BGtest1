import * as THREE from 'three';
import { SMALL } from './scenes.js';

const NO = () => {}, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), RIDE = 0.1, E0 = new THREE.Euler();
const num = (v, a, b, d = 0) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d, r2 = v => Math.round(v * 100) / 100, arr = (v, n) => Array.isArray(v) && v.length >= n ? v : null, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const HIS = new Set(['Get away', 'He has your board', 'They lost you', 'Got it back', 'A new board', 'Splat', '¡Boing!']);      // said to whoever it happens to, nobody else
const DUMB = { get: () => null, set: NO, getJSON: () => null, setJSON: NO }, MUTE = new Proxy({}, { get: (_, k) => k === 'ctx' ? null : NO });

export class Together {
  constructor(o) {
    Object.assign(this, o); this.net = this.friends.net; this.id = 0; this.by = null; this.mine = null; this.G = new Map(); this.late = []; this.shown = {}; this.kept = new Map(); this.lord = null; this.under = new Set(); this.t = 0; this.tk = { run: 0, fav: 0, chase: 0, mule: 0 }; this.rate = new Map(); this.opened = new Set(); this.trail = null; this.woken = null; this.pads = null; this.log = []; this.fresh = new Map();
    this.know = { night: this.night(), rain: false, dark: 0, jet: 0, conf: 0 }; this.watchAll();
    this.friends.heard = (p, m) => { try { this.hear(p, m); } catch (e) { console.error('together', m && m.k || m && m.t, e); } };
  }
  get many() { return this.net.peers.size > 0; }
  tell(m) { this.log.push(['out', m.t, m.k || '', m.f ?? '']); if (this.log.length > 200) this.log.shift(); this.net.tell(m); }

  snap() { const S = this.S; return [S.x, S.y, S.z, S.th, S.v || 0, S.vx || 0, S.vy || 0, S.vz || 0].map(r2).concat((S.grind ? 1 : 0) | (S.air ? 2 : 0) | (S.foot ? 4 : 0), S.grind ? S.grind.dir || 1 : 1); }
  watch(o, name, k, { when = () => true, did = () => true, pre = NO, data = () => ({}) } = {}) {
    if (!o || typeof o[name] !== 'function') return; const f = o[name].bind(o);
    o[name] = (...a) => {
      if (this.by || !this.many || !when(...a)) return f(...a); const p = pre(...a), up = this.mine, m = this.mine = { id: this.id + 1, film: false, fr: {} }; let r; try { r = f(...a); } finally { this.mine = up; }
      if (did(r, ...a)) { this.id++; this.tell({ t: 'see', k, i: m.id, f: m.film ? 1 : 0, fr: m.fr, s: this.snap(), d: data(p, ...a) || {} }); } return r;
    };
  }
  tag() { if (this.by) return { by: this.by, id: this.by.id }; if (this.mine) { this.mine.film = true; return { id: this.mine.id }; } const q = this.soon; this.soon = null; return q && this.t < q.t ? q.by ? { by: q.by, id: q.by.id } : { id: q.id } : null; }      // soon: a film that comes a moment later, the look along a new cable
  over(tag, cut) { if (tag.by) { if (tag.by.films > 0) tag.by.films--; } else if (cut && this.many) this.tell({ t: 'cut', i: tag.id }); }
  skip(c, pressed, touch) { if (c.tag.cut) return true; if (!c.held || c.T < 2.5) { c.held = new Set(pressed); return false; } for (const k of [...c.held]) if (!pressed.has(k)) c.held.delete(k); if (touch) return true; for (const k of pressed) if (!c.held.has(k)) return true; return false; }

  watchAll() {
    const { scenes: A, barrio: B, magia: M, church: C, hill: H, gate: D, police: P, thieves: T, stories: Q, jobs: J, luna: L, bun: U } = this, at = b => [r2(b.s), b.way, r2(b.v || 0)];
    { const f = A.first.bind(A); A.first = id => { if (this.by) return !!this.by.fr[id]; const r = f(id); if (r) this.fresh.set(id, this.t); if (this.mine) this.mine.fr[id] = r ? 1 : 0; return r; }; this.first_ = f; }
    { const f = B.find.bind(B); B.find = (...a) => this.by ? undefined : f(...a); }      // finds belong to whoever found them
    this.watch(A, 'carGo', 'flies', { when: () => !(A.car.T > 0 || A.car.wait > 0) }); { const f = A.carGo; A.carGo = (...a) => { if (!this.by) B.flockS = null; return f(...a); }; }
    this.watch(A, 'plankHit', 'paint', { when: () => !(A.plk.T > 0 || A.plk.wait > 0) });
    this.watch(A, 'wake', 'wake', { when: () => !A.awake && !!A.kind }); this.watch(A, 'intro', 'jester');
    this.watch(M, 'rise', 'river', { when: () => !M.run, did: () => M.run, data: () => ({ front: r2(M.front) }) });
    this.watch(C, 'ring', 'bell', { did: r => r === true, pre: () => [C.want ? 1 : 0, this.night() ? 1 : 0], data: ([want, n], by, k = 1) => ({ by, k, want, n }) });
    this.watch(H, 'go', 'hill'); if (H) { const f = H.update.bind(H); H.update = (dt, p) => { const w = this.tunnel; if (w && !(w.films > 0)) this.tunnel = null; return this.tunnel ? this.as(H, { S: w.G }, w, () => f(dt, false)) : f(dt, p); }; }
    this.watch(D, 'swing', 'gate', { did: r => r === true }); if (D) { const f = D.near.bind(D); D.near = r => f(r) || (r > 50 && this.friends.list.some(q => q.seen && Math.hypot(q.at.x - D.mid[0], -q.at.z - D.mid[1]) < r)); }
    const drop = (k, o, name) => { if (!o) return; const f = o[name].bind(o); o[name] = (...a) => { if (!this.by && this.shown[k]) this.hide(k); return f(...a); }; };
    this.watch(P, 'start', 'cop', { when: () => !P.on && !this.filming(), did: () => !!P.on, data: (_, why) => ({ why, car: at(P.car), bus: at(this.bus) }) }); drop('police', P, 'start');
    this.watch(P, 'caught', 'copend', { data: () => ({ how: 'caught' }) }); this.watch(P, 'away', 'copend', { data: () => ({ how: 'away' }) });
    const men = () => T.men.map(m => [r2(m.p.hx), r2(m.p.hy), r2(m.p.hth), m.p.out ? 1 : 0]), rail = () => { const r = T.rail; return [r.ax, r.ay, r.az, r.bx, r.by, r.bz].map(r2); };
    this.watch(T, 'steal', 'thief', { pre: () => [men(), rail()], data: ([m, r], w) => ({ m, r, who: T.men.indexOf(w) }) }); drop('thieves', T, 'steal'); this.watch(T, 'clean', 'thiefrail', { pre: () => [men(), rail()], data: ([m, r]) => ({ m, r }) }); this.watch(T, 'back', 'thiefend', { when: () => !!T.lost, data: (_, how) => ({ how }) });
    for (const [k, o] of [['police', P], ['thieves', T]]) if (o) {
      const f = o.update.bind(o), st = o.status.bind(o), ev = o.event.bind(o); o.status = () => this.shown[k] ? null : st(); o.event = e => { if (!this.shown[k] || k === 'police') ev(e); }; if (o.goal) { const g = o.goal.bind(o); o.goal = () => this.shown[k] ? null : g(); }
      o.update = (dt, p) => { const w = this.shown[k]; if (w && k === 'police' && (o.wait || o.was)) { const a = o.wait, b = o.was; this.hide(k); o.wait = a; o.was = b; } else if (w) return this.as(o, w.X, w.by, () => f(dt, false)); f(dt, p); };
    }
    const mule = () => r2(M.mule.m); this.watch(Q, 'intro', 'tale', { did: r => r === true, data: (_, j) => ({ id: j.id, m: mule() }) }); this.watch(Q, 'outro', 'done', { data: (_, j) => ({ id: j.id, m: mule(), L: j.id === 'brocha' ? Q.lines.slice(-46).map(q => q.map(r2)) : null }) }); this.watch(Q, 'mule', 'mule', { did: r => r === true, data: () => ({ m: mule() }) });
    this.watch(J, 'reveal', 'cable', { when: (id, first) => !!first, data: (_, id) => { this.soon = { id: this.id, t: this.t + 4 }; return { id }; } });
    for (const [k, o, names] of [['luna', L, ['toStove', 'win']], ['bun', U, ['off', 'win']]]) if (o) {
      const upd = o.update.bind(o); o.update = (dt, p) => { const w = this.shown[k]; return w ? this.as(o, { ...w.X, busyFilm: () => true }, w.by, () => upd(dt, false)) : upd(dt, p); }; const ev = o.event && o.event.bind(o); if (ev) o.event = e => { if (!this.shown[k]) ev(e); };
      const st = o.start.bind(o); o.start = j => { if (!this.by) { if (this.shown[k]) this.hide(k); this.giveBack(o); } return st(j); };      // your own favour is about your own moon
      this.watch(o, 'start', k + '-start'); for (const n of names) this.watch(o, n, k + '-' + n, { when: () => !!o.job }); this.watch(o, 'stop', k + '-stop', { when: () => !!o.job, data: (_, won) => ({ won: won ? 1 : 0 }) });
    }
    const E = this.bigs && this.bigs.pacha, F = this.bigs && this.bigs.niebla; this.watch(E, 'wake', 'pacha-wake'); this.watch(E, 'wave', 'pacha-wave', { data: (_, x, y, a) => ({ x: r2(x), y: r2(y), a: r2(a) }) });
    this.watch(F, 'blow', 'fog-horn', { data: (_, i) => ({ i, to: r2(F.job ? F.to : 0), tide: !F.job && F.tide > 0 ? 1 : 0 }) }); this.watch(F, 'flood', 'fog-flood'); this.watch(F, 'leap', 'fog-leap'); this.watch(F, 'stop', 'fog-stop', { when: won => !!F.job && !won });
    { const D = this.bigs && this.bigs.discurso, A = this.bigs && this.bigs.frente, O = this.bigs && this.bigs.olla, his = o => ({ when: () => !!o.job }), off = o => ({ when: won => !!o.job && !won });      // the two doctors and the pots
    if (D) { this.watch(D, 'intro', 'speech-go', his(D)); this.watch(D, 'finale', 'speech-end', his(D)); this.watch(D, 'stop', 'speech-stop', off(D)); } if (A) { this.watch(A, 'intro', 'head-go', his(A)); this.watch(A, 'grow', 'head-grow', { when: () => !!A.job && !A.film, data: () => ({ n: A.n }) }); this.watch(A, 'finale', 'head-end', his(A)); this.watch(A, 'stop', 'head-stop', off(A)); }
    if (O) { this.watch(O, 'intro', 'pots-go', his(O)); this.watch(O, 'wake', 'pots-wake', { when: () => !O.film, data: (_, x, y, R) => ({ x: r2(x), y: r2(y), R: r2(R) }) }); this.watch(O, 'noise', 'pots-loud', his(O)); this.watch(O, 'finale', 'pots-end', his(O)); this.watch(O, 'stop', 'pots-stop', off(O)); } }
    const V = this.bigs && this.bigs.tranvia, on = { when: () => !!V.job, data: () => ({ n: V.step }) }; this.watch(V, 'intro', 'tram-go', on); this.watch(V, 'beat', 'tram-at', { data: () => ({ s: r2(V.T.s), v: r2(V.T.v), n: V.job ? V.step : 0 }) }); this.watch(V, 'getOff', 'tram-off', on); this.watch(V, 'finale', 'tram-home', on); this.watch(V, 'stop', 'tram-stop', { when: won => !!V.job && !won });
    this.watch(B, 'light', 'fuse', { when: () => { this.far = null; return true; }, did: r => r === true, data: () => ({ at: B.cart ? [r2(B.cart.x), r2(B.cart.y), r2(B.cart.th)] : null }) }); this.watch(B, 'spill', 'fruit'); this.watch(B, 'bang', 'bang', { data: (_, p, up) => ({ x: r2(p.x), y: r2(p.y), up: up ? 1 : 0 }) });
    { const f = B.boom.bind(B); B.boom = () => { const far = this.far; this.far = null; f(); const on = B.pads.filter(p => p.st === 1); if (far) { for (const p of on) p.st = 0; B.stay = 95; this.pads = this.pads || { wait: true }; this.lay(); } else if (this.many) this.tell({ t: 'see', k: 'pads', i: ++this.id, f: 0, fr: {}, s: this.snap(), d: { L: on.map(p => [p.x, p.y, p.D, p.T, p.h].map(r2)) } }); }; }
  }
  lay() { const q = this.pads, B = this.barrio; if (!q || !q.L || B.cart && B.cart.T > 0) return; this.pads = null; for (const [x, y, D, T, h] of q.L) { const p = B.pads.find(p => Math.hypot(p.x - x, p.y - y) < 0.6); if (p) Object.assign(p, { st: 1, D, T, h }); } B.padDraw(); }

  as(o, X, by, f) { const was = {}, had = {}, b = this.by; for (const k in X) { had[k] = own(o, k); was[k] = o[k]; o[k] = X[k]; } this.by = by; try { return f(); } finally { this.by = b; for (const k in X) { if (had[k]) o[k] = was[k]; else delete o[k]; } } }
  lend(o, by, more = {}) {
    const X = { S: by.G }, quiet = !this.playing(); if ('first' in o) X.first = id => !!by.fr[id]; for (const k of ['comboAdd', 'addScore', 'place', 'move', 'launch', 'throwUp', 'bail']) if (k in o) X[k] = NO; if (own(o, 'store')) X.store = DUMB; if (o.flash) X.flash = a => { if (this.playing() && !HIS.has(a)) this.flash(a, false, by.name); }; if (o.sfx) X.sfx = quiet ? MUTE : this.ear(by.G); if (o.shake) X.shake = v => { if (this.playing() && (this.filming() || this.off(by.G) < 40)) this.shake(v); };
    if (o.jet) X.jet = v => { if (v !== undefined) this.know.jet = this.alive.jet = v; return this.alive.jet; };
    if (o.EV) X.EV = { push: e => { if (e && (e.t === 'thud' || e.t === 'boom')) this.barrio.EV.push(e); } }; if (o.show) X.show = (shots, end) => this.play(o, X, by, shots, end); return Object.assign(X, more);
  }
  off(g) { return Math.hypot(this.S.x - g.x, this.S.y - g.y); }
  ear(g) { const T = this; return new Proxy(this.sfx, { get(o, k) { const v = o[k]; if (typeof v !== 'function') return v; return (...a) => { const d = T.filming() ? 0 : T.off(g); if (k === 'siren') a[0] = (a[0] ?? 1) * clamp(1.15 - d / 80); return d < (k === 'bell' ? 260 : 80) ? v.apply(o, a) : undefined; }; } }); }
  play(o, X, by, shots, end) {
    const run = f => f ? (...a) => this.as(o, X, by, () => f(...a)) : null, L = shots.map(q => ({ ...q, go: run(q.go), each: run(q.each), cam: run(q.cam) })), z = run(end);
    const ids = Object.keys(by.fr).filter(k => by.fr[k]), twice = ids.length > 0 && ids.every(k => this.t - (this.fresh.get(k) ?? -99) < 45);      // both of you set off the same thing at the same moment: once is enough
    if (this.playing() && !twice) { for (const k of ids) this.first_(k); /* seen together is seen */ by.films = (by.films || 0) + 1; return this.as(this, {}, by, () => this.film(L, z)); } for (const q of L) if (q.go) q.go(); if (z) z();      // in the menu nobody watches: only what it leaves behind
  }
  stand(p) { let g = this.G.get(p); if (!g) this.G.set(p, g = { x: 0, y: 0, z: 0, th: 0, v: 0, vx: 0, vy: 0, vz: 0, air: false, foot: false, grind: null, bailT: 0, combo: { mult: 0, base: 0 }, snap: { x: 0, y: 0, z: 0 }, noRail: { T: 0 }, flow: 0, yo: 0, lean: 0, hook: null, wall: null, post: null, skitch: null, vert: null, manual: null, flip: null, grab: null, charge: 0, hold: 0, stand: true }); return g; }
  follow(p, g, dt) {
    if ((g.hold -= dt) > 0) return; const f = this.friends.figs.get(p); if (!f || !f.seen || !f.q) return; const x = f.at.x, y = -f.at.z, z = f.at.y + RIDE, fl = f.last ? f.last.flags : 0, d = Math.hypot(x - g.x, y - g.y); if (dt > 0) { const v = d > 6 ? 0 : d / dt, k = Math.min(1, dt * 8), w = d > 6 ? 0 : 1; g.vx += ((x - g.x) / dt * w - g.vx) * k; g.vy += ((y - g.y) / dt * w - g.vy) * k; g.v += (v - g.v) * k; g.vz = fl & 2 ? (z - g.z) / dt * w : 0; }
    E0.setFromQuaternion(f.q.root.quaternion, 'YZX'); g.x = x; g.y = y; g.z = z; g.th = E0.y - (f.kind === 1 ? 0.85 : 0); g.air = !!(fl & 2); g.foot = !!(fl & 4); g.bailT = fl & 8 ? 1 : 0; g.snap.x = g.snap.y = g.snap.z = 0; g.combo.mult = 0;
  }
  hear(p, m) {
    if (!m || typeof m !== 'object') return; { const q = this.rate.get(p) || { n: 0, t: this.t }; if (this.t - q.t > 5) { q.n = 0; q.t = this.t; } q.n++; this.rate.set(p, q); if (q.n > 240) return; } if (m.t !== 'run' && m.t !== 'fav' && m.t !== 'chase' && m.t !== 'mule') { this.log.push(['in', m.t, m.k || '', m.f ?? '']); if (this.log.length > 200) this.log.shift(); }
    if (m.t === 'see') { if (!own(DO, m.k) || !m.d || typeof m.d !== 'object') return; const s = arr(m.s, 10); if (!s) return; const fr = {}; if (m.fr && typeof m.fr === 'object') for (const k of Object.keys(m.fr).slice(0, 8)) fr[k] = !!m.fr[k]; this.late.push({ at: this.t + 0.09, p, k: m.k, d: m.d, s: s.map(v => num(v, -5000, 5000)), film: !!m.f, fr, id: num(m.i, 0, 1e9) }); return; }
    if (m.t === 'cut') { const c = this.now(); for (const q of this.late) if (q.p === p && q.id === m.i) q.film = false; for (const q of [c && c.tag, ...this.queued()]) if (q && q.by && q.by.p === p && q.id === m.i) q.cut = true; return; }
    if (m.t === 'sky') return this.sky(p, m); if (m.t === 'world') return this.world(p, m); if (m.t === 'run' && p === this.lord) return this.run(m); if (m.t === 'mule') return this.muleAt(m); if (m.t === 'fav') return this.fav(p, m); if (m.t === 'chase') return this.chase(p, m);
  }
  replay(q) {
    const g = this.stand(q.p), s = q.s, by = { p: q.p, id: q.id, name: q.p.name || 'Skater', color: (this.friends.figs.get(q.p) || {}).color || '#fff', film: q.film, fr: q.fr, G: g, d: q.d, films: 0 };
    Object.assign(g, { x: s[0], y: s[1], z: s[2], th: s[3], v: s[4], vx: s[5], vy: s[6], vz: s[7], air: !!(s[8] & 2), foot: !!(s[8] & 4), bailT: 0, grind: s[8] & 1 ? { dir: s[9] < 0 ? -1 : 1, i: -1, v: Math.abs(s[4]) } : null, hold: 0.35 }); DO[q.k](this, by, q.d); g.grind = null;
  }

  skyStep() {
    const K = this.know, B = this.barrio, n = this.night(), rain = B.rainT > 0.02, m = {}; let q = false; if (n !== K.night) { K.night = n; m.night = n ? 1 : 0; q = true; } if (rain !== K.rain) { K.rain = rain; m.rain = rain ? Math.round(B.rainT) : 0; q = true; } if (B.dark > K.dark + 1) { m.dark = Math.round(B.dark); q = true; } K.dark = B.dark;
    if (this.alive) { const A = this.alive; if (A.jet > K.jet + 1) { m.jet = r2(A.jet); q = true; } K.jet = A.jet; if ((A.conf || 0) > K.conf + 1) { m.conf = 1; q = true; } K.conf = A.conf || 0; } if (q && this.many) this.tell({ t: 'sky', ...m });
  }
  needsNight() { const j = this.jobs.on; return !!j && (!!j.night || j.id === 'apagon' || j.id === 'luna'); }
  sky(p, m) {
    const K = this.know, B = this.barrio, name = p.name || 'Skater'; if (m.night === 0 || m.night === 1) { const n = m.night === 1; if (n !== this.night()) { if (!n && this.needsNight()) K.night = null; else { this.light(n); K.night = n; } } }
    if (typeof m.rain === 'number') { const T = num(m.rain, 0, 300); if (T > 0) { if (!(B.rainT > 0)) { B.rainT = T; B.boltT = 3; if (this.playing()) this.flash('¡Aguacero!', false, name); } else B.rainT = T; K.rain = true; } else { if (B.rainT > 0) B.rainT = 0.01; K.rain = false; } }
    if (m.dark) K.dark = B.dark = num(m.dark, 0, 90); if (this.alive) { if (m.jet) { K.jet = this.alive.jet = num(m.jet, 0, 16); this.sfx.gush(1); } if (m.conf) { K.conf = this.alive.conf = 2.4; this.sfx.horn(0.6); } }
  }
  joined(p) {
    const J = this.jobs, L = this.luna, U = this.bun, A = this.scenes, D = this.gate, C = this.church, th = this.friends.door && this.friends.door.theirs, visit = th && this.net.peers.has(th) ? th : ''; this.net.peers.has(p.id) && p.say({ t: 'world', visit, night: this.night() ? 1 : 0, rain: Math.max(0, Math.round(this.barrio.rainT)), dark: Math.max(0, Math.round(this.barrio.dark)), cables: [...new Set(this.hooks.lines.filter(l => l.open).map(l => l.kind === 'patio' ? 'balones' : l.id).filter(q => typeof q === 'string'))].slice(0, 40), moon: L && L.keep.on ? L.keep.bites || 0 : -1, bowl: U && U.keep.on ? 1 : 0, awake: A.awake && A.mode !== 'film' ? 1 : 0, river: this.magia.run ? r2(this.magia.front) : null, gate: D && D.want ? 1 : 0, door: C && C.want ? r2(C.left) : 0, kites: J.fly.some(Boolean) && !(J.on && J.on.id === 'cometas') ? 1 : 0 });
  }
  world(p, m) {
    const th = this.friends.door && this.friends.door.theirs, mine = th && this.net.peers.has(th) ? th : '', go = mine ? mine === p.id : m.visit !== this.net.id && !m.visit && p.id < this.net.id; if (!go) { if (m.visit === this.net.id || (!mine && !m.visit)) this.under.add(p); return; }
    this.lord = p; const by = { p, id: 0, name: p.name, color: '#fff', film: false, fr: {}, G: this.stand(p), d: {}, films: 0 }, L = this.luna, U = this.bun, M = this.magia, J = this.jobs; this.sky(p, { night: m.night, rain: num(m.rain, 0, 300), dark: num(m.dark, 0, 90) }); this.barrio.nextRain = Math.max(this.barrio.nextRain, 120);
    if (arr(m.cables, 1)) for (const id of m.cables.slice(0, 40)) if (typeof id === 'string') this.cable(id); if (L && !L.job) this.borrow(L, num(m.moon, -1, 5, -1) >= 0 ? { on: 1, bites: num(m.moon, 0, 5) } : {}); if (U && !U.job) this.borrow(U, m.bowl ? { on: 1 } : {}); if (m.awake && !this.scenes.awake) this.wake(by, true);
    if (typeof m.river === 'number' && !M.run) DO.river(this, by, { front: m.river, still: true }); if (m.gate && this.gate && !this.gate.want) { this.gate.want = 1; this.gate.v = 0.9; } if (m.door > 0 && this.church) { this.church.want = 1; this.church.left = num(m.door, 0, 90); } if (m.kites && !J.on) this.kites();
  }
  cable(id) { const l = this.hooks.lines.find(l => id === 'balones' ? l.kind === 'patio' : l.id === id); if (!l || l.open) return false; this.opened.add(id); this.hooks.open(id); return true; }
  kites() { const J = this.jobs, j = J.list.find(j => j.id === 'cometas'); if (!j || !j.items || (J.on && J.on.id === 'cometas')) return; j.items.forEach((q, i) => { if (!J.fly[i]) J.release(q, i, 99); }); }
  borrow(o, keep) { if (!this.kept.has(o)) { this.kept.set(o, o.keep); o.save = NO; } o.keep = { ...keep }; if (o.rest && !o.job) o.rest(); }
  giveBack(o) { if (!this.kept.has(o)) return; o.keep = this.kept.get(o); delete o.save; this.kept.delete(o); if (o.rest && !o.job) o.rest(); }
  wake(by, quiet) { const A = this.scenes, K = A.kind; if (A.awake || !K || !K.P[0]) return; this.woken = { hat: A.hat, P0: K.P[0] }; const X = this.lend(A, by, { onSwap: () => A.jug.fit(SMALL), onWake: NO, done: NO }); if (quiet) { X.sfx = MUTE; X.shake = NO; X.show = (shots, end) => { for (const q of shots) if (q.go) this.as(A, X, by, q.go); this.as(A, X, by, end); }; } this.as(A, X, by, () => A.wake()); }
  sleep() { const w = this.woken, A = this.scenes, K = A.kind; if (!w || !A.jug || A.mode !== 'square') return; this.woken = null; A.group.remove(A.jug.root, A.jug.stand); A.jug = null; A.awake = false; A.mode = 'statue'; K.P.push(w.P0); for (const q of K.meshes) q.visible = true; A.square.at = [1e9, 1e9]; if (w.hat && !A.POSTS.includes(w.hat)) A.POSTS.push(w.hat); }

  runStep(dt) {
    const T = this.tk, B = this.bus, P = this.police, H = this.thieves, M = this.magia.mule, S = this.S, at = b => [r2(b.s), b.way, r2(b.v || 0)]; if (this.under.size && (T.run += dt) > 1) { T.run = 0; const R = H && H.st === 'walk' ? this.jobs.life.roads.indexOf(H.R) : -1, m = { t: 'run', b: at(B), c: P && !P.on ? at(P.car) : null, m: M.out ? [r2(M.m), r2(M.v)] : null, h: H && !this.shown.thieves && !H.lost ? R >= 0 ? [R, r2(H.s), H.dir, r2(H.lat), r2(Math.max(0, H.turn || 0))] : 0 : null }; for (const p of this.under) p.say(m); }
    if (S.skitch && S.skitch.mule && (T.mule += dt) > 0.2) { T.mule = 0; this.tell({ t: 'mule', m: r2(M.m), v: r2(M.v) }); }
    if ((T.fav += dt) > 0.25) { T.fav = 0; const L = this.luna, U = this.bun; if (L && L.job && !this.shown.luna) this.tell({ t: 'fav', k: 'luna', a: [L.step, L.n, r2(L.heat), L.brown || 0, r2(L.bite)], s: L.toss ? [String(L.toss.name || ''), ...L.toss.r.map(r2), r2(L.toss.T)] : null }); if (U && U.job && !this.shown.bun) this.tell({ t: 'fav', k: 'bun', a: [U.step, r2(U.heat || 0), r2(U.spin || 0), U.i || 0], b: U.ball && U.step === 1 ? [U.ball.st === 'roll' ? 1 : 0, r2(U.ball.s), r2(U.ball.puff), r2(U.ball.v)] : null }); }
    if ((T.chase += dt) > 0.2) { T.chase = 0; const w = L => L.map(({ p }) => [r2(p.hx), r2(p.hy), r2(p.hth), r2(p.rv || 0), p.out ? 1 : 0]); if (P && P.on && !this.shown.police) this.tell({ t: 'chase', k: 'police', m: w(P.men), c: at(P.car), f: P.feet ? 1 : 0 }); if (H && H.lost && !this.shown.thieves) this.tell({ t: 'chase', k: 'thieves', m: w(H.men), f: H.lost.new ? 1 : 0 }); }
  }
  to(o, d, len, open, mine) { let e = d - o.s; if (!open && len) e = ((e + len / 2) % len + len) % len - len / 2; if (Math.abs(e) > 14) { if (mine) { o.pull = 0; return; } o.s += e; o.pull = 0; return true; } o.pull = e; }
  ride(o, q) { const S = this.S; if (!arr(q, 3) || !o.ways || !own(o.ways, q[1])) return; const mine = Math.hypot(o.x - S.x, o.y - S.y) < 7 && (S.grind || S.skitch || S.z > o.z + 1.2); if (o.way !== q[1]) { if (mine) return; o.way = q[1]; o.s = num(q[0], 0, o.path.len); o.off = null; o.pull = 0; o.place(); return; } if (this.to(o, num(q[0], 0, 1e5) + num(q[2], 0, 20) * 0.08, o.path.len, o.path.open, mine)) { o.off = null; o.place(); } }
  run(m) {
    this.ride(this.bus, m.b); const P = this.police, H = this.thieves; if (P && !P.on && !this.shown.police && m.c) this.ride(P.car, m.c); if (arr(m.m, 2)) this.muleAt({ m: m.m[0], v: m.m[1] });
    if (H && H.st === 'gone') H.wait = Math.max(H.wait || 0, 6);
    if (H && !this.shown.thieves && !H.lost && !H.due && !H.mine && H.st !== 'flee' && H.st !== 'drop') { const h = m.h, R = arr(h, 5) && this.jobs.life.roads[num(h[0], 0, 1e4) | 0]; if (R) { const s = num(h[1], 0, R.len), fresh = H.st !== 'walk' || H.R !== R || Math.abs(H.s - s) > 6; Object.assign(H, { R, dir: h[2] < 0 ? -1 : 1, lat: num(h[3], -20, 20), turn: num(h[4], 0, 1), st: 'walk', flip: 0 }); H.s = fresh ? s : H.s + (s - H.s) * 0.4; if (fresh) { H.carry(0, true); for (const { p } of H.men) { p.out = false; p.x = p.hx; p.y = p.hy; p.th = p.hth; p.z = H.H(p.x, p.y); } H.bar.visible = true; } } else if (h === 0) { if (H.st === 'walk') H.leave(6); H.wait = Math.max(H.wait || 0, 6); } }      // his thieves are the ones you see too
  }
  muleAt(m) { const G = this.magia, M = G.mule, S = this.S; if (!M.out || (S.skitch && S.skitch.mule)) return; const len = G.path ? G.path.len : 0, o = M.o_ || (M.o_ = {}); o.s = M.m; if (this.to(o, num(m.m, 0, 1e6) + num(m.v, 0, 20) * 0.08, len, false, false)) M.m = o.s; M.pull = o.pull; M.v = num(m.v, 0, 14); }
  pulls(dt) { const f = (o, get, set, q) => { if (!o || !o.pull) return; const d = clamp(o.pull * Math.min(1, dt * 0.8), -1.6 * dt, 1.6 * dt); o.pull -= d; set(get() + d); if (Math.abs(o.pull) < 0.02) o.pull = 0; }; for (const o of [this.bus, this.police && this.police.car]) f(o, () => o.s, v => { o.s = v; }); const M = this.magia.mule; f(M, () => M.m, v => { M.m = v; }); }

  show(k, o, by, more) { if (this.shown[k]) this.hide(k); const X = this.lend(o, by, more); this.shown[k] = { by, X, o, t: this.t, heard: this.t }; return X; }
  hide(k) {
    const w = this.shown[k]; if (!w) return; this.shown[k] = null; delete this.shown[k]; const o = w.o; if (k === 'police') { o.on = null; o.tag = null; o.wait = o.was = null; o.cool = 3; for (const m of o.men) { m.p.talk = false; m.hold = 0; } o.bye(); }
    if (k === 'thieves') { this.as(o, w.X, w.by, () => o.back('none')); o.lost = null; if (o.deck) { o.group.remove(o.deck); o.deck = null; } } if (k === 'luna' || k === 'bun') this.as(o, w.X, w.by, () => o.stop(!!w.won)); if (k === 'bun') o.fried = w.fried;
  }
  fav(p, m) {
    const w = this.shown[m.k], a = arr(m.a, 4); if (!w || w.by.p !== p || !a) return; const o = w.o; w.heard = this.t; if (this.filming()) return;
    if (m.k === 'luna') { const n = num(a[1], 0, 9) | 0; if (n > o.n) { if (o.step === 0) { o.squash(9); w.X.sfx.splat(); } o.n = n; } o.heat = num(a[2], 0, 1e4); if (a[3] !== o.brown && !o.toss) o.brown = num(a[3], 0, 9); const st = num(a[0], -1, 4) | 0; if (st > 0 && st !== o.step && st < 4 && o.step < 4) o.step = st; const s = arr(m.s, 5); if (s && !o.toss && !o.fly && o.step >= 1 && num(s[4], 0, 9) < 0.7) { o.toss = { T: num(s[4], 0, 1), name: String(s[0]).slice(0, 40), r: [1, 2, 3].map(i => num(s[i], -4, 4)), fell: true }; o.squash(-6); } }
    if (m.k === 'bun') { const st = num(a[0], -1, 2); if (o.step === 0 && st === 0) { o.heat = Math.max(o.heat || 0, num(a[1], 0, 1e4)); o.spin = num(a[2], -1e5, 1e5); if (!o.in && !o.fall) this.as(o, w.X, w.by, () => o.drop()); } const b = arr(m.b, 4); if (st === 1 && b && o.step < 2) { if (o.step !== 1) this.as(o, { ...w.X, S: w.by.G }, w.by, () => o.down(true)); o.i = num(a[3], 0, 9) | 0; const q = o.ball; if (b[0] && q.st !== 'roll') { q.st = 'roll'; o.squash(16); w.X.sfx.boom(0.6); w.X.sfx.splat(); o.crumbs(q.x, q.y, q.z, 50, 6); o.solar.flare(q.y); } if (!b[0] && q.st === 'roll' && Math.abs(num(b[1], -90, 90) - q.s) < 1.5) q.st = 'jam'; q.s += clamp(num(b[1], -90, 90) - q.s, -40, 40) * (Math.abs(b[1] - q.s) > 4 ? 1 : 0.4); q.v = num(b[3], 0, 30); if (!b[0]) q.puff = Math.max(q.puff, num(b[2], 0, 1)); } }
  }
  chase(p, m) {
    const w = this.shown[m.k], L = arr(m.m, 2); if (!w || w.by.p !== p || !L) return; w.heard = this.t; if (this.filming()) return; const o = w.o; o.men.forEach((q, i) => { const a = arr(L[i], 5), P = q.p; if (!a) return; const x = num(a[0], -5000, 5000), y = num(a[1], -5000, 5000), out = !!a[4]; if (P.out && !out || Math.hypot(P.hx - x, P.hy - y) > 3) { P.hx = P.x = P.bx = x; P.hy = P.y = P.by = y; P.z = o.H(x, y); P.hth = P.th = num(a[2], -99, 99); q.way = null; q.think = 0; } else { P.hx += (x - P.hx) * 0.4; P.hy += (y - P.hy) * 0.4; } P.rv = num(a[3], 0, 9); P.out = out; P.off = 0; }); if (m.k === 'police') { if (o.on) o.feet = !!m.f; this.ride(o.car, m.c); }
  }

  update(dt) {
    this.t += dt; const peers = this.net.peers; if (!this.many && !this.lord && !this.G.size) { this.know.night = this.night(); this.know.rain = this.barrio.rainT > 0.02; this.know.dark = this.barrio.dark; if (this.alive) { this.know.jet = this.alive.jet; this.know.conf = this.alive.conf || 0; } this.seen = null; this.under.clear(); return; }
    const seen = this.seen || (this.seen = new Map()), here = new Set(peers.values()); for (const p of here) { const a = seen.get(p); if (a === undefined) seen.set(p, this.t); else if (a !== null && this.t - a > 1.2) { seen.set(p, null); this.joined(p); } } for (const p of new Set([...seen.keys(), ...this.G.keys()])) if (!here.has(p)) { seen.delete(p); this.left(p); }
    for (const [p, g] of this.G) this.follow(p, g, dt); while (this.late.length && this.late[0].at <= this.t) { const q = this.late[0]; this.late.shift(); if (here.has(q.p)) try { this.replay(q); this.know.dark = this.barrio.dark; } catch (e) { console.error('together', q.k, e); } }
    this.skyStep(); this.pulls(dt); if (this.many) this.runStep(dt); if (this.lord) this.barrio.nextRain = Math.max(this.barrio.nextRain, 90);
    for (const k in this.shown) { const w = this.shown[k]; if (w && this.t - w.heard > 9 && !this.filming()) this.hide(k); }      // nothing heard for a while: it is over there
    { const w = this.trail; if (w) { const g = w.by.G; if ((w.T -= dt) <= 0) this.trail = null; else if (!g.foot && !g.air && g.v > 2 && Math.random() < dt * 70) { const c = Math.cos(g.th), s = Math.sin(g.th), A = this.scenes, q = A.pots[Math.floor(this.t * 2.2) % A.pots.length].c; for (const o of [0.1, -0.1]) A.dust.emit(g.x - c * 0.35 - s * o, g.z - 0.06, -(g.y - s * 0.35 + c * o), 0, 0.02, 0, 2.6, 0.075, 0.09, q.r, q.g, q.b, 0.9, 30); } } }      // the paint on his wheels
    if (this.barrio.flockS) { if (this.barrio.flock > 0) this.flew = true; else if (this.flew) { this.flew = false; this.barrio.flockS = null; } } const A = this.scenes, him = this.friends.list.some(f => f.seen && f.kind === 1); if (A.jug && A.mode === 'square') { if (him) { A.jug.root.visible = false; this.hid = true; } else if (this.hid) { A.jug.root.visible = true; this.hid = false; } }      // your friend is riding as him: he cannot stand in the square as well
    const w = this.shown.thieves, f = w && this.friends.figs.get(w.by.p), b = f && f.q && f.q.b ? f.q.T[2] : null; if (this.bare && this.bare !== b) this.bare.visible = true; this.bare = b; if (b) b.visible = false;      // his board is with the thief
  }
  left(p) {
    for (const k in this.shown) if (this.shown[k] && this.shown[k].by.p === p) this.hide(k); this.late = this.late.filter(q => q.p !== p); this.under.delete(p); if (this.trail && this.trail.by.p === p) this.trail = null; if (this.barrio.flockS && this.barrio.flockS === this.G.get(p)) { this.barrio.flockS = null; this.barrio.flock = 0; } this.G.delete(p); this.rate.delete(p);
    if (this.lord !== p) { if (!this.many) { for (const o of [this.luna, this.bun]) if (o && !o.job) this.giveBack(o); this.sleep(); } return; } this.lord = null;      // home again: your own night, your own moon, your own cables
    const n = this.store.get('bogota-skate-night') === 1; if (n !== this.night() && !this.needsNight()) this.light(n); this.know.night = this.night(); for (const id of this.opened) this.hooks.shut(id); this.opened.clear(); for (const o of [this.luna, this.bun]) if (o && !o.job) this.giveBack(o); this.sleep(); if (this.church && this.church.want) this.church.left = Math.min(this.church.left, 10);
  }
}

const DO = {
  flies(T, by) { const A = T.scenes; if (A.car.T > 0) return; A.car.wait = 0; T.as(A, T.lend(A, by, { done: NO }), by, () => A.carGo(by.film)); T.barrio.flockS = by.G; },
  paint(T, by) { const A = T.scenes, K = A.plk; if (K.T > 0) return; if (K.wait > 0) { K.wait = 0; for (const q of A.pots) { q.st = 0; q.g.visible = true; q.g.position.set(q.p[0], q.p[2], -q.p[1]); q.g.rotation.set(0, 0, 0); q.g.scale.setScalar(1); } } const w = A.wheels; if (!by.G.grind) by.G.grind = { dir: 1 }; T.as(A, T.lend(A, by, { done: NO }), by, () => A.plankHit(by.film)); A.wheels = w; T.trail = { by, T: 26 }; },
  wake(T, by) { T.wake(by, !by.film); },
  jester(T, by) { const A = T.scenes; if (!by.film || !T.playing()) return; T.as(A, T.lend(A, by, { done: NO }), by, () => A.intro(T.jobs.list.find(j => j.id === 'juglar'))); },
  river(T, by, d) {
    const M = T.magia; if (M.run) return; M.run = true; M.front = num(d.front, -5, 2000); M.k = 1; M.lids.forEach(l => { l.T = 0; l.idle = 3 + l.i; }); const X = T.lend(M, by); T.barrio.storm = Math.max(T.barrio.storm, 0.5);
    if (by.film && T.playing()) T.as(M, X, by, () => M.film()); else if (!d.still && T.playing()) { T.flash('¡El Vicachá!', false, by.name); T.sfx.gush(1); }
  },
  bell(T, by, d) { const C = T.church; C.T = 0; C.want = d.want ? 1 : 0; T.as(C, T.lend(C, by, { setNight: NO, isNight: () => !!d.n, find: NO, go: NO }), by, () => C.ring(d.by === 'orange' ? 'orange' : 'you', num(d.k, 0, 1.5, 1))); },
  hill(T, by) { const H = T.hill; if (!by.film || !by.fr.monserrate || !T.playing() || H.on) return; const was = [H.on, H.cool]; T.as(H, T.lend(H, by, { put: NO, back: NO, stop: NO, arrived: NO, find: NO }), by, () => H.go(false)); H.cool = was[1]; T.tunnel = by; },
  gate(T, by) { const D = T.gate; if (D) T.as(D, T.lend(D, by), by, () => D.swing()); },
  cop(T, by, d) {
    const P = T.police; if (!P || P.on && !T.shown.police) return; const X = T.show('police', P, by, { stop: NO, flow: NO, scrub: NO, away: NO, caught: NO }), put = () => { T.ride(T.bus, d.bus); if (arr(d.car, 3) && own(P.car.ways, d.car[1])) { P.car.way = d.car[1]; P.car.s = num(d.car[0], 0, P.car.path.len); P.car.off = null; P.car.set = false; P.car.place(); } }; P.on = null; P.home = 0; put(); T.as(P, { ...X, busyFilm: () => false }, by, () => P.start(d.why === 'church' ? 'church' : 'car')); put(); if (!P.on) { delete T.shown.police; }
  },
  copend(T, by, d) { const w = T.shown.police, P = T.police; if (!w || w.by.p !== by.p) return; delete T.shown.police; if (d.how === 'caught' && P.on) { const X = T.lend(P, by, { stop: NO, flow: NO, scrub: NO }); T.as(P, X, by, () => P.caught()); P.on = null; } else { P.on = null; P.tag = null; P.cool = 6; P.bye(); } },
  thief(T, by, d) {
    const H = T.thieves, m = arr(d.m, 2), r = arr(d.r, 6); if (!H || H.lost && !T.shown.thieves || !m || !r) return; T.men(H, m, r); const f = T.friends.figs.get(by.p), X = T.show('thieves', H, by, { kit: NO, back: NO, busy: () => true, board: () => f && f.q && f.q.b ? f.q.T[2] : T.friends.rider.board }), w = H.men[d.who === 1 ? 1 : 0]; T.as(H, X, by, () => H.steal(w));
  },
  thiefrail(T, by, d) { const H = T.thieves, m = arr(d.m, 2), r = arr(d.r, 6); if (!H || H.lost || !m || !r) return; T.men(H, m, r); T.as(H, T.lend(H, by), by, () => H.clean()); },
  thiefend(T, by, d) { const w = T.shown.thieves, H = T.thieves; if (!w || w.by.p !== by.p) return; delete T.shown.thieves; const X = { ...w.X }; delete X.back; T.as(H, X, by, () => H.back(['caught', 'new'].includes(d.how) ? d.how : 'none')); },
  tale(T, by, d) { const j = T.fave(d); if (j) T.as(T.stories, T.tell_(by, j, d), by, () => T.stories.intro(j, NO)); },
  done(T, by, d) { const j = T.fave(d); if (!j) return; if (j.id === 'cometas') T.kites(); T.as(T.stories, T.tell_(by, j, d), by, () => T.stories.outro(j, true, NO)); if (T.playing() && !by.film) T.flash(j.title, false, by.name); },
  mule(T, by, d) { if (by.film && T.playing()) T.as(T.stories, T.tell_(by, null, d), by, () => T.stories.mule()); },
  cable(T, by, d) { if (typeof d.id !== 'string') return; const l = T.hooks.lines.find(l => d.id === 'balones' ? l.kind === 'patio' : l.id === d.id); if (!l || l.open) return; T.opened.add(d.id); const h = Object.create(T.hooks, { keep: { value: id => T.hooks.open(id) } }); if (T.playing()) { T.soon = { by, t: T.t + 4 }; T.as(T.jobs, { hooks: h }, by, () => T.jobs.reveal(d.id, true)); } else T.hooks.open(d.id); },
  'luna-start'(T, by) { const L = T.luna; if (!L || L.job && !T.shown.luna) return; const j = T.jobs.list.find(j => j.id === 'luna'), X = T.show('luna', L, by, { setNight: NO, end: NO, save: NO }); T.borrow(L, L.keep); T.as(L, X, by, () => L.start(j)); },
  'luna-toStove'(T, by) { const w = T.shown.luna; if (w && w.by.p === by.p && w.o.step < 1) T.again(w, by, () => w.o.toStove()); },
  'luna-win'(T, by) { const w = T.shown.luna; if (w && w.by.p === by.p) { const o = w.o; o.step = 3; o.toss = o.fly = null; o.brown = 3; o.k.a.value = o.k.b.value = 1; T.again(w, by, () => o.win()); w.won = true; if (!by.film) { o.keep.on = 1; o.keep.bites = 0; } } },
  'luna-stop'(T, by, d) { T.stop('luna', by, d); },
  'bun-start'(T, by) { const U = T.bun; if (!U || U.job && !T.shown.bun) return; const j = T.jobs.list.find(j => j.id === 'bunuelo'), X = T.show('bun', U, by, { end: NO, save: NO, view: NO, launch: NO }); T.borrow(U, U.keep); const was = U.fried; U.fried = false; T.as(U, X, by, () => U.start(j)); T.shown.bun.fried = was; j.time = 0; },
  'bun-off'(T, by) { const w = T.shown.bun; if (w && w.by.p === by.p && w.o.step < 0.5) { T.again(w, by, () => w.o.off()); } },
  'bun-win'(T, by) { const w = T.shown.bun; if (w && w.by.p === by.p) { const o = w.o; if (o.step < 1) T.as(o, w.X, by, () => o.down(true)); o.step = 1; T.again(w, by, () => o.win()); w.won = true; if (!by.film) o.keep.on = 1; } },
  'bun-stop'(T, by, d) { T.stop('bun', by, d); },
  'pacha-wake'(T, by) { const o = T.bigs && T.bigs.pacha; if (o && !o.job && !o.film) T.as(o, T.lend(o, by), by, () => o.wake()); },
  'pacha-wave'(T, by, d) { const o = T.bigs && T.bigs.pacha; if (o && !o.job && o.ring < 0) o.wave(num(d.x, -5000, 5000), num(d.y, -5000, 5000), num(d.a, 0.5, 1.5, 0.8)); },
  'fog-horn'(T, by, d) { const o = T.bigs && T.bigs.niebla; if (o) T.as(o, T.lend(o, by), by, () => o.theirs(num(d.i, 0, 2) | 0, num(d.to, 0, 36.4), !!d.tide)); },
  'fog-flood'(T, by) { const o = T.bigs && T.bigs.niebla; if (o && !o.job && !o.film) T.as(o, T.lend(o, by), by, () => o.flood()); },
  'fog-leap'(T, by) { const o = T.bigs && T.bigs.niebla; if (o && !o.job && !o.film) T.as(o, T.lend(o, by), by, () => o.leap()); },
  'fog-stop'(T) { const o = T.bigs && T.bigs.niebla; if (o) o.guest = 0; },
  'speech-go'(T, by) { const o = T.bigs && T.bigs.discurso, j = T.jobs.list.find(j => j.id === 'discurso'); if (o && j && !o.job && !o.film) { T.as(o, T.lend(o, by), by, () => o.intro()); } },
  'speech-end'(T, by) { const o = T.bigs && T.bigs.discurso; if (o && !o.job && !o.film) T.as(o, T.lend(o, by), by, () => o.finale()); },
  'speech-stop'(T) { const o = T.bigs && T.bigs.discurso; if (o && !o.job && !o.film) o.stop(false); },
  'head-go'(T, by) { const o = T.bigs && T.bigs.frente, j = T.jobs.list.find(j => j.id === 'frente'); if (o && j && !o.job && !o.film) { T.as(o, T.lend(o, by), by, () => o.intro()); } },
  'head-grow'(T, by, d) { const o = T.bigs && T.bigs.frente; if (o && !o.job && !o.film) { o.n = num(d.n, 1, 5) | 0; o.wob = 1; } },
  'head-end'(T, by) { const o = T.bigs && T.bigs.frente; if (o && !o.job && !o.film) T.as(o, T.lend(o, by), by, () => o.finale()); },
  'head-stop'(T) { const o = T.bigs && T.bigs.frente; if (o && !o.job && !o.film) o.stop(false); },
  'pots-go'(T, by) { const o = T.bigs && T.bigs.olla, j = T.jobs.list.find(j => j.id === 'olla'); if (o && j && !o.job && !o.film) { T.as(o, T.lend(o, by), by, () => o.intro()); } },
  'pots-wake'(T, by, d) { const o = T.bigs && T.bigs.olla; if (o && !o.film) o.waves.push({ x: num(d.x, -5000, 5000), y: num(d.y, -5000, 5000), R: num(d.R, 1, 30), r: 0 }); },
  'pots-loud'(T, by) { const o = T.bigs && T.bigs.olla, j = T.jobs.list.find(j => j.id === 'olla'); if (o && j && !o.job && !o.film) { T.as(o, T.lend(o, by), by, () => o.noise()); } },
  'pots-end'(T, by) { const o = T.bigs && T.bigs.olla; if (o && !o.job && !o.film) T.as(o, T.lend(o, by), by, () => o.finale()); },
  'pots-stop'(T) { const o = T.bigs && T.bigs.olla; if (o && !o.job && !o.film) o.stop(false); },
  'tram-go'(T, by) { const o = T.bigs && T.bigs.tranvia, j = T.jobs.list.find(j => j.id === 'tranvia'); if (o && j && !o.job && !o.film) T.as(o, T.lend(o, by), by, () => o.intro(j)); },
  'tram-at'(T, by, d) { const o = T.bigs && T.bigs.tranvia; if (o) o.follow(num(d.s, 0, 2000), num(d.v, 0, 20), num(d.n, 0, 5) | 0); },
  'tram-off'(T, by, d) { const o = T.bigs && T.bigs.tranvia, n = num(d.n, 1, 4) | 0; if (o && n && !o.job && !o.film) { o.guest = 8; T.as(o, T.lend(o, by, { step: n }), by, () => o.getOff()); } },
  'tram-home'(T, by) { const o = T.bigs && T.bigs.tranvia; if (o && !o.job && !o.film) T.as(o, T.lend(o, by), by, () => o.finale()); },
  'tram-stop'(T) { const o = T.bigs && T.bigs.tranvia; if (o) o.unfollow(); },
  fuse(T, by, d) { const B = T.barrio, C = B.cart; if (!C || C.T > 0 || T.busy('monona')) return; T.far = by; T.pads = null; T.as(B, T.lend(B, by), by, () => B.light()); if (T.playing()) T.flash('¡Mecha!', false, by.name); },
  pads(T, by, d) { if (Array.isArray(d.L)) { T.pads = { L: d.L.slice(0, 80).filter(q => arr(q, 5)).map(q => [num(q[0], -5000, 5000), num(q[1], -5000, 5000), num(q[2], 0.5, 12, 2), num(q[3], -6, 0), num(q[4], 4, 60, 20)]) }; if (!T.far) T.lay(); } },
  bang(T, by, d) { const B = T.barrio, p = B.pads.find(p => Math.hypot(p.x - d.x, p.y - d.y) < 0.6); if (p && p.st !== 3) T.as(B, T.lend(B, by, { S: T.S }), by, () => B.bang(p, false)); },
  fruit(T, by) { const B = T.barrio; if (!T.busy('naranjas')) T.as(B, T.lend(B, by), by, () => B.spill()); }
};
Object.assign(Together.prototype, {
  busy(id) { return !!(this.jobs.on && this.jobs.on.id === id); },
  fave(d) { return typeof d.id === 'string' ? this.jobs.list.find(j => j.id === d.id) || null : null; },
  tell_(by, j, d) {
    const Q = this.stories, J = this.jobs, X = this.lend(Q, by, { jobs: Object.create(J, { done: { value: new Set() }, on: { value: null, writable: true } }) }), go = Q.go.bind(Q), after = Q.after.bind(Q); X.go = (id, T, f) => go(id, T, (...a) => this.as(Q, X, by, () => f(...a))); X.after = (s, f) => after(s, () => this.as(Q, X, by, f));
    const L = arr(d.L, 1); if (L) X.lines = L.slice(0, 60).filter(q => arr(q, 5)).map(q => q.slice(0, 5).map(v => num(v, -5000, 5000))); if (typeof d.m === 'number' && !(this.S.skitch && this.S.skitch.mule)) this.magia.mule.m = num(d.m, 0, 1e6); return X;
  },
  again(w, by, f) { w.by = by; w.X = this.lend(w.o, by, Object.fromEntries(['setNight', 'end', 'save', 'view', 'launch'].filter(k => k in w.X).map(k => [k, NO]))); w.heard = this.t; this.as(w.o, w.X, by, f); },
  stop(k, by, d) { const w = this.shown[k]; if (!w || w.by.p !== by.p) return; w.won = !!d.won; if (this.filming() && w.by.films > 0) { w.end = true; w.heard = this.t + 30; const wait = () => { if (this.shown[k] !== w) return; if (w.by.films > 0) return setTimeout(wait, 200); this.hide(k); }; wait(); } else this.hide(k); },
  men(H, m, r) { if (H.st === 'gone') { H.R = H.R || null; } H.st = 'walk'; H.bar.visible = true; H.men.forEach((q, i) => { const a = m[i], p = q.p; if (!arr(a, 4)) return; p.hx = p.x = p.bx = num(a[0], -5000, 5000); p.hy = p.y = p.by = num(a[1], -5000, 5000); p.hth = p.th = num(a[2], -99, 99); p.z = H.H(p.x, p.y); p.out = !!a[3]; p.off = 0; p.rv = 0; }); const q = r.map(v => num(v, -5000, 5000)); H.put(q.slice(0, 3), q.slice(3, 6)); }
});
