import * as THREE from 'three';
import { said, tr } from './lang.js';
import { Body, makeBoard } from './body.js';
import { SCALE } from './rider.js';
import { Juggler, SMALL } from './scenes.js';
import { Net, MOST, clean } from './net.js';
import { PHONE } from './phone.js';
import { Door, fresh, good, show as spell, tidy } from './door.js';

export const NAME = 'bogota-skate-name', CODE = 'bogota-skate-code', PAL = 'bogota-skate-friend', NEAR = 8, FAR = 100;
const LATE = 110, EVERY = 48, HEAD = 40, ONE = 14, $ = id => document.getElementById(id), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const COLORS = ['#2fb8ff', '#ff6fb0', '#7ddc4a', '#ff9d2e', '#b78cff'];
export const loud = d => d <= NEAR ? 1 : d >= FAR ? 0 : Math.pow(1 - (d - NEAR) / (FAR - NEAR), 1.5);

class Figure {
  constructor(F, peer, color) { this.F = F; this.peer = peer; this.color = color; this.g = new THREE.Group(); this.g.visible = false; this.L = []; this.kind = -1; this.what = -1; this.off = null; this.at = V(); this.say = 0; this.seen = false; F.group.add(this.g); this.tag(); }
  async be(kind, i) {
    if (this.kind === kind && this.what === i) return; this.kind = kind; this.what = i; const F = this.F, key = kind + ':' + i; this.key = key; let q;
    if (kind === 1) { const M = F.scenes.kind; if (!M) return; const J = new Juggler(M.meshes[0], new THREE.Matrix4()); J.fit(SMALL); J.stand.visible = false; q = { root: J.root, J, T: [J.lean, ...PARTS.map(n => J.b[n] || null)] }; }
    else {
      const spec = F.heroes[i], url = F.suits.url(i), G = url && F.suits.m ? await F.suits.get(url) : null; if (this.key !== key || this.gone) return; const b = new Body(spec, G ? { quality: 0.12, sheet: 32 } : { quality: 1, sheet: 1024 }); if (G) F.suits.m.wear(b, G, true);
      const root = new THREE.Group(), turn = new THREE.Group(), board = new THREE.Group(), deck = makeBoard(); deck.userData.paint(spec, spec.art); deck.position.y = F.rider.deck.position.y; board.add(deck); turn.add(board, b.root); root.add(turn); root.scale.setScalar(SCALE); q = { root, b, T: [turn, b.root, board, ...b.bones] };
    }
    q.root.traverse(o => { o.frustumCulled = false; if (o.material) for (const m of [].concat(o.material)) m.userData.moving = true; }); if (this.q) this.g.remove(this.q.root); this.q = q; this.g.add(q.root); F.lampify(this.g); if (this.last) this.show(this.last, this.last, 0);
  }
  tag() { const c = this.c = document.createElement('canvas'); c.width = 384; c.height = 96; this.tx = new THREE.CanvasTexture(c); this.tx.colorSpace = THREE.SRGBColorSpace; this.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tx, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); this.s.renderOrder = 40; this.g.add(this.s); this.draw(); }
  draw() {
    const g = this.c.getContext('2d'), n = this.peer.name || 'Skater', k = Math.round(this.say * 3), key = n + k; if (this.drawn === key) return; this.drawn = key; g.clearRect(0, 0, 384, 96); g.font = '400 44px "Rock 3D", "Barlow Condensed", Barlow, sans-serif'; g.font = `400 44px ${getComputedStyle(document.documentElement).getPropertyValue('--wood') || 'Barlow, sans-serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = Math.min(250, g.measureText(n).width);
    g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#15120f'; g.fillStyle = this.color; g.strokeText(n, 192, 48, 250); g.fillText(n, 192, 48, 250); g.lineCap = 'round'; for (let i = 0; i < k; i++) for (const s of [-1, 1]) for (const [lw, col] of [[11, '#15120f'], [5, '#fff']]) { g.lineWidth = lw; g.strokeStyle = col; g.beginPath(); g.arc(192 + s * (w / 2 + 2), 48, 14 + i * 12, s > 0 ? -0.75 : Math.PI - 0.75, s > 0 ? 0.75 : Math.PI + 0.75); g.stroke(); } this.tx.needsUpdate = true;
  }
  take(buf) {
    const f = read(buf); if (!f) return; const now = this.F.time(), o = now - f.t; if (this.L.length && f.t <= this.L[this.L.length - 1].t) return; this.off = this.off === null || Math.abs(o - this.off) > 1500 ? o : o < this.off ? o : this.off + (o - this.off) * 0.004;
    this.L.push(f); if (this.L.length > 14) this.L.shift(); this.last = f; if (f.what < this.F.heroes.length) this.be(f.kind, f.what);
  }
  update(now, cam) {
    const L = this.L; if (!L.length || !this.q) return; const t = now - this.off - LATE; while (L.length > 2 && L[1].t <= t) L.shift(); const a = L[0], b = L[1] || a, k = b === a ? 0 : clamp((t - a.t) / Math.max(1, b.t - a.t), 0, 1.6);
    if (a.kind === this.kind && b.kind === this.kind) this.show(a, Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]) > 6 ? a : b, k); this.g.visible = true; this.seen = true; B0.center.copy(this.at); B0.center.y += 0.8; this.q.root.visible = cam.position.distanceToSquared(this.at) < 64 || this.F.see.intersectsSphere(B0);      // behind your back nobody has to be drawn
    const d = cam.position.distanceTo(this.at), h = clamp(d * 0.06, 0.24, 3.4); if (this.q.b) P0.setFromMatrixPosition(this.q.b.bones[HD].matrixWorld); else P0.copy(this.at).setY(this.at.y + 1.72); if (P0.distanceTo(this.at) > 4) P0.copy(this.at).setY(this.at.y + 1.3); this.s.position.set(P0.x, P0.y + 0.26 + h * 0.42, P0.z); this.s.scale.set(h * 4, h, 1); this.s.material.opacity = d > 60 ? 0.7 : 1; this.draw();
  }
  show(a, b, k) {
    const { root, T } = this.q; mix(a, b, k, 0, P0, Q0); root.position.set(a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k); root.quaternion.copy(Q0); this.at.copy(root.position); const n = Math.min(T.length, a.n, b.n), e = Math.min(k, 1);
    for (let i = 0; i < n; i++) { const o = T[i]; if (!o) continue; mix(a, b, e, i + 1, P0, Q0); if (o.matrixAutoUpdate) { o.position.copy(P0); o.quaternion.copy(Q0); } else { const s = o.isBone && o.name === 'head' ? this.q.b.headK || 1 : 1; o.matrix.compose(P0, Q0, S0.setScalar(s)); o.matrixWorldNeedsUpdate = true; } }
  }
  drop() { this.gone = true; this.F.group.remove(this.g); this.tx.dispose(); this.s.material.dispose(); }
}
const HD = 4;      // the head among the bones (body.js)
const PARTS = ['wheel', 'fork', 'footL', 'shL', 'thL', 'footR', 'shR', 'thR', 'torso', 'upL', 'foreL', 'upR', 'foreR', 'head', 'club0', 'club1', 'club2'];
const M0 = new THREE.Matrix4(), M1 = new THREE.Matrix4(), B0 = new THREE.Sphere(V(), 4);
const P0 = V(), S0 = V(1, 1, 1), Q0 = new THREE.Quaternion(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion();
function mix(a, b, k, i, p, q) { const x = i * 7, A = a.m, B = b.m; p.set(A[x] + (B[x] - A[x]) * k, A[x + 1] + (B[x + 1] - A[x + 1]) * k, A[x + 2] + (B[x + 2] - A[x + 2]) * k); QA.set(A[x + 3], A[x + 4], A[x + 5], A[x + 6]); QB.set(B[x + 3], B[x + 4], B[x + 5], B[x + 6]); q.slerpQuaternions(QA, QB, k); }

export function write(kind, what, flags, t, root, list) {
  const n = list.length, d = new DataView(new ArrayBuffer(HEAD + n * ONE)); d.setUint8(0, 1); d.setUint8(1, kind); d.setUint8(2, what); d.setUint8(3, flags); d.setUint8(4, n); d.setFloat64(8, t); d.setFloat32(16, root.position.x); d.setFloat32(20, root.position.y); d.setFloat32(24, root.position.z); const q4 = (o, q) => { d.setInt16(o, q.x * 32767); d.setInt16(o + 2, q.y * 32767); d.setInt16(o + 4, q.z * 32767); d.setInt16(o + 6, q.w * 32767); }; q4(28, root.quaternion);
  list.forEach((o, i) => { const x = HEAD + i * ONE; if (!o) return void d.setInt16(x + 12, 32767); let p = o.position, q = o.quaternion; if (!o.matrixAutoUpdate) { o.matrix.decompose(P0, Q0, S0); p = P0; q = Q0; } for (let k = 0; k < 3; k++) d.setInt16(x + k * 2, clamp(Math.round([p.x, p.y, p.z][k] * 2000), -32767, 32767)); q4(x + 6, q); }); S0.set(1, 1, 1); return d.buffer;
}
export function read(buf) {
  if (buf.byteLength < HEAD) return null; const d = new DataView(buf), n = d.getUint8(4); if (d.getUint8(0) !== 1 || n > 80 || buf.byteLength !== HEAD + n * ONE) return null; const f = { kind: d.getUint8(1), what: d.getUint8(2), flags: d.getUint8(3), n, t: d.getFloat64(8), p: [16, 20, 24].map(o => d.getFloat32(o)), m: new Float32Array((n + 1) * 7) };
  if (f.kind > 1 || !Number.isFinite(f.t) || !f.p.every(v => Number.isFinite(v) && Math.abs(v) < 5000)) return null; const quat = (o, x) => { let s = 0; for (let k = 0; k < 4; k++) { f.m[x + k] = d.getInt16(o + k * 2) / 32767; s += f.m[x + k] ** 2; } s = Math.sqrt(s); if (s < 0.1) { f.m[x] = f.m[x + 1] = f.m[x + 2] = 0; f.m[x + 3] = 1; } else for (let k = 0; k < 4; k++) f.m[x + k] /= s; };
  quat(28, 3); for (let i = 0; i < n; i++) { const o = HEAD + i * ONE, x = (i + 1) * 7; for (let k = 0; k < 3; k++) f.m[x + k] = d.getInt16(o + k * 2) / 2000; quat(o + 6, x + 3); } return f;
}

const BANDS = [[90, 280], [280, 560], [560, 1000], [1000, 1900], [1900, 3400], [3400, 6000]];
class Meter {
  constructor(group) { const c = this.c = document.createElement('canvas'); c.width = 256; c.height = 112; this.tx = new THREE.CanvasTexture(c); this.tx.colorSpace = THREE.SRGBColorSpace; this.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tx, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); this.s.renderOrder = 41; this.s.visible = false; group.add(this.s); this.v = BANDS.map(() => 0); this.key = ''; }
  update(dt, V, head, cam) {
    const a = V.ear; this.s.visible = !!(a && V.on); if (!this.s.visible) return; if (this.a !== a) { this.a = a; a.minDecibels = -78; a.maxDecibels = -20; a.smoothingTimeConstant = 0.5; this.d = new Uint8Array(a.frequencyBinCount); } a.getByteFrequencyData(this.d); const w = a.context.sampleRate / a.fftSize;
    BANDS.forEach(([lo, hi], i) => { let m = 0; for (let n = Math.max(1, Math.round(lo / w)); n <= hi / w; n++) m = Math.max(m, this.d[n]); m = clamp((m / 255 - 0.08) * 1.15); this.v[i] += (m - this.v[i]) * Math.min(1, dt * (m > this.v[i] ? 30 : 11)); });
    const key = this.v.map(q => Math.round(q * 24)).join(); if (key !== this.key) { this.key = key; const g = this.c.getContext('2d'); g.clearRect(0, 0, 256, 112); g.lineCap = 'round'; for (const [lw, col] of [[20, '#15120f'], [13, '#ffd20a']]) { g.lineWidth = lw; g.strokeStyle = col; g.beginPath(); for (let i = -5; i <= 5; i++) { const x = 128 + i * 22.5, h = 0.5 + this.v[Math.abs(i)] * 41; g.moveTo(x, 56 - h); g.lineTo(x, 56 + h); } g.stroke(); } this.tx.needsUpdate = true; }
    const h = clamp(cam.position.distanceTo(head) * 0.075, 0.24, 3); this.s.scale.set(h * 256 / 112, h, 1); this.s.position.set(head.x, head.y + 0.24 + h * 0.42, head.z);
  }
}

export function way(c, to) {
  const low = c.createBiquadFilter(), even = c.createDynamicsCompressor(), pan = c.createPanner(), out = c.createGain(); low.type = 'lowpass'; low.frequency.value = 12000; even.threshold.value = -36; even.knee.value = 10; even.ratio.value = 5; even.attack.value = 0.004; even.release.value = 0.22;
  pan.panningModel = 'HRTF'; pan.distanceModel = 'linear'; pan.rolloffFactor = 0; out.gain.value = 0; low.connect(even); even.connect(pan); pan.connect(out); out.connect(to); return { low, even, pan, out };
}
export function roof(c, to) { const r = c.createDynamicsCompressor(); r.threshold.value = -5; r.knee.value = 2; r.ratio.value = 20; r.attack.value = 0.002; r.release.value = 0.12; r.connect(to); return r; }
export const LOUD = 1.6;
class Voices {
  constructor(F) { this.F = F; this.on = false; this.track = null; this.map = new Map(); this.level = 0; }
  get ctx() { this.F.sfx.start(); return this.F.sfx.ctx; }
  async open(id) {
    const ask = d => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(d ? { deviceId: { exact: d } } : {}) } }), VIRTUAL = /oculus|virtual|cable|stereo mix|steam streaming|voicemeeter|vb-audio|\bobs\b/i; let s = await ask(id);
    this.all = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications'); if (!id && VIRTUAL.test(s.getAudioTracks()[0].label)) { const real = this.all.find(d => !VIRTUAL.test(d.label)); if (real) try { const t = await ask(real.deviceId); s.getTracks().forEach(q => q.stop()); s = t; } catch { /* then the first one stays */ } }
    this.use(s); this.label = (this.track.label || 'Microphone').replace(/^(Default|Communications) - /, '');
  }
  async next() { const L = this.all || []; if (L.length < 2) return; const i = L.findIndex(d => d.label === this.label); await this.open(L[(i + 1) % L.length].deviceId); }
  use(stream) { this.shut(); this.stream = stream; this.track = stream.getAudioTracks()[0]; this.on = true; const c = this.ctx; this.mine = c.createMediaStreamSource(stream); this.ear = c.createAnalyser(); this.ear.fftSize = 512; this.mine.connect(this.ear); this.track.onended = () => { this.shut(); this.F.page(); }; this.F.net.speak(this.track); }
  mute(q) { this.on = !q && !!this.track; if (this.track) this.track.enabled = this.on; }
  shut() { if (this.track) { this.track.onended = null; this.track.stop(); } if (this.mine) this.mine.disconnect(); this.track = this.stream = this.mine = this.ear = null; this.on = false; this.level = 0; this.F.net.speak(null); }
  hear(peer, stream) {
    this.gone(peer); const c = this.ctx; if (!c) return; const el = new Audio(); el.muted = true; el.srcObject = stream; el.play().catch(() => {});      // Chrome only lets a voice from outside into the mixer when something also plays it
    const src = c.createMediaStreamSource(stream), ear = c.createAnalyser(), got = c.createAnalyser(); ear.fftSize = got.fftSize = 512; if (!this.bus) this.bus = roof(c, this.F.voiceOut || c.destination); const w = way(c, this.bus); src.connect(ear); src.connect(w.low); w.out.connect(got); this.map.set(peer, { el, src, ear, got, ...w, gain: 0, wall: 0, next: 0, at: 0, last: -9 });
  }
  gone(peer) { const v = this.map.get(peer); if (!v) return; v.src.disconnect(); v.out.disconnect(); v.el.srcObject = null; this.map.delete(peer); }
  rms(a) { const B = this.B || (this.B = new Float32Array(512)); a.getFloatTimeDomainData(B); let s = 0; for (const x of B) s += x * x; return Math.sqrt(s / B.length); }
  update(dt, cam, you, figs) {
    if (this.ear && this.on) { const l = clamp((this.rms(this.ear) - 0.012) * 9); this.level += (l - this.level) * Math.min(1, dt * (l > this.level ? 25 : 9)); } else this.level = 0;
    const c = this.F.sfx.ctx; if (!c) return; for (const [peer, v] of this.map) {
      const f = figs.get(peer), t = c.currentTime; if (!f || !f.seen) { v.out.gain.setTargetAtTime(0, t, 0.1); continue; } this.how(dt, v, f.at, cam, you); v.out.gain.setTargetAtTime(v.gain * LOUD, t, 0.08); v.low.frequency.setTargetAtTime(v.hz, t, 0.12); for (const k of ['X', 'Y', 'Z']) v.pan['position' + k].setTargetAtTime(v.p[k.toLowerCase()], t, 0.05);
      const s = clamp((this.rms(v.ear) - 0.01) * 10); f.say += (s - f.say) * Math.min(1, dt * (s > f.say ? 25 : 7)); if (f.say < 0.04) f.say = 0; if (f.say > 0.12) { v.last = t; v.at += (this.rms(v.got) - v.at) * Math.min(1, dt * 5); }
    }
  }
  get now() { const c = this.F.sfx.ctx; let q = 0; if (c) for (const v of this.map.values()) if (c.currentTime - v.last < 0.7 && v.gain > 0.004) { const a = Math.max(0.002, v.at || v.gain * 0.15); q = q ? Math.min(q, a) : a; } return q; }
  how(dt, v, at, cam, you) {
    const d = v.d = at.distanceTo(you); if ((v.next -= dt) <= 0) { v.next = 0.15; v.wall = d < FAR + 5 ? this.between(you, at) : 1; } v.gain = loud(d) * (1 - 0.4 * v.wall); v.hz = (14000 - 80 * Math.min(d, FAR)) * (1 - v.wall) + 1800 * v.wall;      // from far there is nearly always a house in between: duller, but you still understand it
    const p = v.p || (v.p = V()); p.copy(at); p.y += 1.4; cam.worldToLocal(p); p.multiplyScalar(2 / (p.length() || 1));
  }
  between(a, b) { let n = 0; const N = Math.max(3, Math.ceil(a.distanceTo(b) / 0.8)); for (let i = 1; i < N; i++) { const k = i / N, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k + 1.4, z = a.z + (b.z - a.z) * k; if (this.F.house(x, -z) > y) n++; } return Math.min(1, n / 2); }
}

export class Friends {
  constructor(o) {
    Object.assign(this, o); this.group = new THREE.Group(); this.scene.add(this.group); this.figs = new Map(); this.T = 0; this.see = new THREE.Frustum(); this.voices = null; const name = this.store.get(NAME); this.net = new Net({ name: name || 'Skater', ice: this.ice || [], on: {
      join: p => { const used = [...this.figs.values()].map(f => f.color); this.figs.set(p, new Figure(this, p, COLORS.find(c => !used.includes(c)) || COLORS[0])); this.flash(p.name + ' is here', false, this.voices.on ? 'Get close and talk' : PHONE ? 'Tap the microphone sign to talk' : 'Press Y on the keyboard to talk'); this.sfx.fanfare(false); this.step = ''; this.page(); }, leave: (p, said) => { const f = this.figs.get(p); if (f) f.drop(); if (!said && this.door && p.id === this.door.theirs && this.door.friend && !this.door.turn) { const c = this.door.friend; setTimeout(() => this.seek(c, 120000).catch(() => {}), 500); } this.figs.delete(p); this.voices.gone(p); if (!this.figs.size && this.voices.track) this.voices.shut(); if (p.name) this.flash(p.name + ' left', false); this.page(); },
      pose: (p, b) => { const f = this.figs.get(p); if (f) f.take(b); }, voice: (p, s) => this.voices.hear(p, s), say: (p, m) => { if (this.heard) this.heard(p, m); }, state: () => this.page() } });
    this.voices = new Voices(this); this.meter = new Meter(this.group); this.step = ''; let code = this.store.get(CODE); if (!good(code)) { code = fresh(); this.store.set(CODE, code); } this.door = new Door({ net: this.net, code, on: { state: () => this.page() } }); this.wire();
    addEventListener('pagehide', () => this.net.leave());
  }
  time() { return performance.now(); }      // a film has its own clock
  get list() { return [...this.figs.values()]; }
  frame() { const S = this.S, J = this.scenes.jug, him = this.swap && this.swap.him && this.scenes.mode === 'you', R = this.rider, flags = (S.grind ? 1 : 0) | (S.air ? 2 : 0) | (S.foot ? 4 : 0) | (S.bailT > 0 ? 8 : 0); return him ? write(1, this.now(), flags, this.time(), J.root, [J.lean, ...PARTS.map(n => J.b[n] || null)]) : write(0, this.now(), flags, this.time(), R.group, [R.turn, R.body.root, R.board, ...R.body.bones]); }
  update(dt) {
    if (!this.figs.size && !this.voices.ear) { this.meter.s.visible = false; if (this.rider.voice) this.rider.voice = 0; const m = $('mic'); if (m && !m.hidden) { m.hidden = true; m.dataset.k = ''; } if (this.here && this.hush) this.hush(0, 0); this.here = false; return; } this.here = true; const now = this.time(); if (now - this.T >= EVERY) { this.T = now; if (this.net.peers.size) this.net.send(this.frame()); }
    this.see.setFromProjectionMatrix(M0.multiplyMatrices(this.camera.projectionMatrix, M1.copy(this.camera.matrixWorld).invert())); for (const f of this.figs.values()) f.update(now, this.camera); const you = this.you || (this.you = V()); you.copy(this.skater.position); this.voices.update(dt, this.camera, you, this.figs); const J = this.scenes.jug, him = this.swap && this.swap.him && this.scenes.mode === 'you', hd = him ? J.b.head : this.rider.body.bones[HD]; if (hd) this.meter.update(dt, this.voices, P0.setFromMatrixPosition(hd.matrixWorld), this.camera); if (this.near) this.arrive(); this.rider.voice = this.voices.level; if (this.hush) this.hush(this.voices.now, this.figs.size); const m = $('mic'); if (m) { const k = this.figs.size && this.playing() ? (this.voices.on ? 'on' : this.asking ? 'ask' : this.no ? 'no' : 'off') : ''; if (m.dataset.k !== k) { m.dataset.k = k; m.hidden = !k; m.innerHTML = `<i></i>${{ on: 'Mic on', ask: 'Click Allow at the top left', no: 'Mic blocked' }[k] || 'Mic off'} <kbd>Y</kbd>`; } m.style.setProperty('--l', this.voices.level.toFixed(2)); }
    if ((this.tick = (this.tick || 0) + dt) > 0.7) { this.tick = 0; if (!this.playing()) this.crowd(); }
  }
  async seek(code, most) { const D = this.door; if (await D.join(code, most)) { this.store.set(PAL, code); const p = this.net.peers.get(D.theirs); if (p) { this.near = p; this.nearT = this.time(); } this.page(); } }
  arrive() { const f = this.figs.get(this.near); if (!f || this.time() - this.nearT > 600000) { this.near = null; return; } if (!f.seen || !this.playing() || !this.beside || this.busy && this.busy()) return; this.near = null; const d = f.at.distanceTo(this.you); if ((d > 12 || d < 1.5) && !this.beside(f.at.x, -f.at.z, f.at.y)) this.flash('No room next to ' + f.peer.name, false, 'They are on the map'); }
  pins() { return this.list.filter(f => f.seen).map(f => ({ x: f.at.x, y: -f.at.z, c: f.color })); }
  async mic() {
    const V = this.voices; if (V.track) { V.mute(V.on); this.page(); return; } if (this.asking) return; this.asking = true; this.no = false; let why = '';
    try {
      if (!navigator.mediaDevices) throw new Error('page'); let st = ''; try { st = (await navigator.permissions.query({ name: 'microphone' })).state; } catch { /* not every browser tells */ } if (st === 'prompt') { this.bad('Click "Allow" at the top left, next to the address.'); this.flash('Click Allow', false, 'at the top left, next to the address'); this.report('asking'); }
      await V.open(); this.bad(''); this.flash('Microphone on', false, V.label); this.report('on: ' + V.label);
    } catch (e) { this.no = true; why = e.message === 'page' ? 'Only on this PC or on https.' : e.name === 'NotAllowedError' ? PHONE ? 'Your phone blocks it for this page. Allow the microphone in the phone’s settings, then tap the sign again.' : 'It is blocked for this page. Click the sign left of the address, switch Microphone on, then press Y.' : e.name === 'NotReadableError' ? 'Another program is holding on to it. Close that and press Y.' : 'None is plugged in.'; this.bad('No microphone. ' + why); this.flash('No microphone', false, why); this.report(e.name + ' ' + e.message); }
    this.asking = false; this.page();
  }
  report(s) { if (this.local1) this.net.tell({ t: 'mic', s }); }
  bad(t) { this.err = t || ''; const e = $('fr-err'); if (e) { e.textContent = this.err; e.hidden = !this.err; } }
  wire() {
    const on = (id, f) => { const b = $(id); if (b) b.addEventListener('click', async () => { this.bad(''); b.disabled = true; try { await f(b); } catch (e) { this.bad(e && e.message || String(e)); } b.disabled = false; this.page(); }); }; const n = $('fr-name'); if (!n) return; n.value = this.net.name === 'Skater' ? '' : this.net.name;
    n.addEventListener('change', () => { const v = clean(n.value); n.value = v === 'Skater' ? '' : v; this.store.set(NAME, v); this.net.call(v); }); for (const e of document.querySelectorAll('#pg-friends input,#pg-friends textarea')) e.addEventListener('keydown', q => q.stopPropagation());      // letters typed here are not for the game
    on('fr-invite', async () => { this.step = 'making'; this.page(); try { this.code = await this.net.invite(); this.step = 'invited'; } catch (e) { this.step = ''; throw e; } }); on('fr-join', async () => { this.step = 'join'; });
    on('fr-back', async () => { this.step = ''; if (this.net.wait) { this.net.wait.close(); this.net.wait = null; } }); const copy = async b => { const t = said(b); try { await navigator.clipboard.writeText(this.code); } catch { const a = $('fr-code'); a.focus(); a.select(); document.execCommand('copy'); } b.textContent = 'Copied'; setTimeout(() => { b.textContent = t; }, 1200); }; on('fr-copy', copy);
    on('fr-go', async () => { const v = $('fr-in').value; if (!v.trim()) throw new Error('Paste the code first.'); if (this.step === 'invited') { const who = await this.net.finish(v); this.step = 'ring'; this.who = who; } else { const q = await this.net.accept(v); this.code = q.code; this.who = q.name; this.step = 'answered'; } $('fr-in').value = ''; });
    on('fr-mic', () => { this.mic(); }); if (PHONE) on('mic', () => { this.mic(); }); on('fr-open', () => { this.door.open(); }); on('fr-new', async () => { const c = fresh(); this.store.set(CODE, c); await this.door.renew(c); }); on('fr-stop', () => this.door.stop());
    on('fr-seek', async () => { const c = tidy($('fr-their').value); if (!c) throw new Error('Type the code of your friend first.'); this.seek(c).catch(e => { this.bad(e.message); this.page(); }); }); const their = $('fr-their'), link = /[#&]code=/.test(location.hash) ? tidy(location.hash) : '', pal = this.store.get(PAL); this.ask = good(link) && !(good(pal) && (navigator.standalone || matchMedia('(display-mode: standalone)').matches)) ? link : '';      /* an icon on the Home Screen keeps the link it was made from: there the last friend counts */ their.value = this.ask ? spell(link) : good(pal) ? spell(pal) : ''; their.addEventListener('keydown', e => { if (e.key === 'Enter') $('fr-seek').click(); }); their.addEventListener('focus', () => their.select());
    on('fr-tell', async b => { const home = HOME, tunes = this.songs ? this.songs() : '', en = `Skate with me: ${home}#code=${this.door.code}${tunes ? '&songs=' + tunes : ''}\nMy code: ${spell(this.door.code)} (press Friends, then Join)`, t = tr(en); try { await navigator.clipboard.writeText(t); this.told = tunes ? 'Copied, and the songs come with it. Paste it into a message to your friend.' : 'Copied. Paste it into a message to your friend.'; } catch { this.told = t; } });
    new MutationObserver(() => { if (!$('pg-friends').hidden && !this.shut) this.door.open().catch(e => this.bad(e.message)); }).observe($('pg-friends'), { attributes: true, attributeFilter: ['hidden'] });      // nobody is contacted before you open this page
    on('fr-next', () => this.voices.next()); on('fr-leave', async () => { this.shut = true; this.near = null; this.door.close(); this.net.leave(); this.step = ''; }); this.page();
  }
  page() {
    if (!$('pg-friends')) return; const s = this.step, n = this.figs.size, show = (id, v) => { const e = $(id); if (e) e.hidden = !v; }, text = (id, t) => { const e = $(id); if (e && said(e) !== t) e.textContent = t; };
    const D = this.door, up = D ? D.state : 'shut', look = D ? D.look : ''; if (up !== 'shut') this.shut = false; show('fr-my', up !== 'shut' && !s); show('fr-open', up === 'shut'); if (D) text('fr-mycode', spell(D.code)); text('fr-door', up === 'opening' ? 'One moment…' : up === 'none' ? 'No contact right now. I keep trying.' : this.told || 'Whoever types this comes to you, as long as your game is open.'); show('fr-theirs', !look && !s); show('fr-seeking', !!look); if (D && D.goal) text('fr-look', look === 'ring' ? 'Found them! Connecting…' : look === 'absent' ? `${spell(D.goal)} is not there yet. Your friend has to open the Friends page. I keep looking, you can skate meanwhile.` : `Looking for ${spell(D.goal)}…`);
    show('fr-name', !s); show('fr-name-t', !s); show('fr-start', up === 'none' && !s); show('fr-back', !!s && s !== 'making'); show('fr-out', s === 'invited' || s === 'answered'); show('fr-paste', s === 'invited' || s === 'join'); show('fr-wait', s === 'making' || s === 'answered' || s === 'ring'); if ($('fr-code') && this.code) $('fr-code').value = this.code;
    text('fr-out-t', s === 'answered' ? `2. Send this back to ${this.who}` : '1. Send this to your friend'); text('fr-in-t', s === 'join' ? '1. Paste the code your friend sent you' : '2. Paste what comes back'); text('fr-go', s === 'join' ? 'Make my answer' : 'Connect'); text('fr-wait', s === 'making' ? 'Making a code…' : s === 'answered' ? `The moment ${this.who} pastes it, you see each other. Keep the game open.` : `Looking for ${this.who || 'your friend'}…`);
    const m = $('fr-mic'); if (m) { m.setAttribute('aria-pressed', !!(this.voices && this.voices.on)); m.textContent = this.voices && this.voices.on ? 'Microphone on' : 'Microphone off'; } show('fr-leave', n > 0 || up !== 'shut'); const V = this.voices; show('fr-next', !!(V && V.track)); if (V && V.track) text('fr-next', (V.label || 'Microphone') + (V.all && V.all.length > 1 ? ' · use another' : '')); text('frnow', n ? `${n} here` : look ? 'Looking…' : this.ask && up === 'shut' ? `Join ${spell(this.ask)}` : up === 'open' ? 'Door open' : 'Alone'); this.crowd();
  }
  crowd() { const u = $('fr-list'); if (!u) return; const you = this.skater.position, L = this.list; u.hidden = !L.length; const t = L.map(f => { const d = f.at.distanceTo(you); return `${f.peer.name}|${f.seen ? Math.round(d) : ''}|${f.color}`; }); if (this.shown === t.join()) return; this.shown = t.join(); u.replaceChildren(...L.map((f, i) => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'), d = t[i].split('|')[1]; b.textContent = f.peer.name; b.style.color = f.color; s.textContent = d === '' ? 'coming' : +d < FAR ? `${d} m away, you can hear each other` : `${d} m away`; li.append(b, s); if (this.beside) { const g = document.createElement('button'); g.type = 'button'; g.className = 'quiet'; g.textContent = 'Go there'; g.addEventListener('click', () => { this.near = f.peer; this.nearT = this.time(); this.play(); }); li.append(g); } return li; })); }
}
const HOME = 'https://iiimr-sudo.github.io/BGtest1/pc/';      // where the game for friends lives. A phone that opens it is sent on to its own version, code and all
export { MOST };
