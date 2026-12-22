import * as THREE from 'three';

export class Particles {
  constructor(max, additive) {
    this.max = max; this.n = 0;
    this.s = new Float32Array(max * 12);        // x y z vx vy vz life max size0 size1 alpha0 drag
    this.c = new Float32Array(max * 3);
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.al = new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    this.sz = new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('aColor', this.col); g.setAttribute('aAlpha', this.al); g.setAttribute('aSize', this.sz);
    g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uScale: { value: 500 } },
      vertexShader: `attribute vec3 aColor; attribute float aAlpha; attribute float aSize; uniform float uScale; varying vec3 vC; varying float vA;
        void main(){ vC = aColor; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.5, aSize * uScale / -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA;
        void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard; gl_FragColor = vec4(vC, vA * smoothstep(0.5, ${additive ? '0.0' : '0.15'}, r)); }`,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false;
  }
  emit(x, y, z, vx, vy, vz, life, size0, size1, r, g, b, alpha = 1, drag = 0) {
    if (this.n >= this.max) return;
    const i = this.n++, s = this.s, o = i * 12;
    s[o] = x; s[o + 1] = y; s[o + 2] = z; s[o + 3] = vx; s[o + 4] = vy; s[o + 5] = vz; s[o + 6] = 0; s[o + 7] = life;
    s[o + 8] = size0; s[o + 9] = size1; s[o + 10] = alpha; s[o + 11] = drag;
    this.c[i * 3] = r; this.c[i * 3 + 1] = g; this.c[i * 3 + 2] = b;
  }
  update(dt, gravity, camera, height) {
    const s = this.s, P = this.pos.array, C = this.col.array, A = this.al.array, Z = this.sz.array;
    for (let i = 0; i < this.n; i++) {
      const o = i * 12;
      s[o + 6] += dt;
      if (s[o + 6] >= s[o + 7]) {                 // dead: move the last one here
        const last = --this.n; if (i !== last) { s.copyWithin(o, last * 12, last * 12 + 12); this.c.copyWithin(i * 3, last * 3, last * 3 + 3); } i--; continue;
      }
      const k = Math.exp(-s[o + 11] * dt);
      s[o + 3] *= k; s[o + 4] = s[o + 4] * k - gravity * dt; s[o + 5] *= k;
      s[o] += s[o + 3] * dt; s[o + 1] += s[o + 4] * dt; s[o + 2] += s[o + 5] * dt;
    }
    for (let i = 0; i < this.n; i++) {
      const o = i * 12, t = s[o + 6] / s[o + 7];
      P[i * 3] = s[o]; P[i * 3 + 1] = s[o + 1]; P[i * 3 + 2] = s[o + 2];
      C[i * 3] = this.c[i * 3]; C[i * 3 + 1] = this.c[i * 3 + 1]; C[i * 3 + 2] = this.c[i * 3 + 2];
      A[i] = s[o + 10] * (1 - t); Z[i] = s[o + 8] + (s[o + 9] - s[o + 8]) * t;
    }
    this.points.geometry.setDrawRange(0, this.n);
    for (const a of [this.pos, this.col, this.al, this.sz]) a.needsUpdate = true;
    this.mat.uniforms.uScale.value = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  }
}

export function nearFade(s, a, b) { s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
{ float nd = length(vViewPosition); if (nd < ${b.toFixed(2)} && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > smoothstep(${a.toFixed(2)}, ${b.toFixed(2)}, nd)) discard; }`); }
export class Sfx {
  constructor() { this.ctx = null; this.muted = false; this.jointAcc = 0; }
  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.7; this.out.connect(c.destination);
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const brown = c.createBuffer(1, len, c.sampleRate), bd = brown.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.5; }
    const loop = (b, ...chain) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; let n = s; for (const x of chain) { n.connect(x); n = x; } n.connect(this.out); s.start(); return s; };
    this.rollF = c.createBiquadFilter(); this.rollF.type = 'bandpass'; this.rollF.Q.value = 0.8; this.rollF.frequency.value = 300;
    this.rollG = c.createGain(); this.rollG.gain.value = 0; loop(brown, this.rollF, this.rollG);
    this.grF = c.createBiquadFilter(); this.grF.type = 'bandpass'; this.grF.Q.value = 2.5; this.grF.frequency.value = 2600;
    this.grG = c.createGain(); this.grG.gain.value = 0; loop(buf, this.grF, this.grG);
    this.ringG = c.createGain(); this.ringG.gain.value = 0; this.ringG.connect(this.out);
    for (const f of [1710, 2360, 3120]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const g = c.createGain(); g.gain.value = 0.2; o.connect(g); g.connect(this.ringG); o.start(); }
    const amb = c.createBiquadFilter(); amb.type = 'lowpass'; amb.frequency.value = 380;
    this.ambG = c.createGain(); this.ambG.gain.value = 0.05; loop(brown, amb, this.ambG);
  }
  setMuted(m) { this.muted = m; if (this.out) this.out.gain.setTargetAtTime(m ? 0 : 0.7, this.ctx.currentTime, 0.05); }
  burst(freq, q, dur, gain, type = 'bandpass', delay = 0) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay, s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  thump(f0, f1, dur, gain, delay = 0) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + 0.05);
  }
  pop() { this.burst(2400, 1.2, 0.05, 0.5, 'highpass'); this.thump(170, 60, 0.12, 0.35); }
  land(k) { const a = Math.min(1, 0.25 + k / 7); this.burst(700, 0.7, 0.12, 0.45 * a, 'lowpass'); this.thump(95, 40, 0.2, 0.6 * a); this.burst(2600, 1.5, 0.04, 0.25 * a, 'bandpass', 0.01); }
  clack(k = 1) { this.burst(1500 + Math.random() * 600, 2, 0.03, 0.1 * k); }
  bail() { this.thump(80, 35, 0.3, 0.7); this.burst(500, 0.6, 0.45, 0.35, 'lowpass'); this.burst(1200, 1, 0.25, 0.2, 'bandpass', 0.12); }
  link(n) {                               // each trick added to a combo: a short tick, one step higher every time
    const c = this.ctx; if (!c) return; const S = [0, 3, 5, 7, 10], k = Math.min(n, 14) - 1, f = 440 * Math.pow(2, (S[k % 5] + 12 * Math.floor(k / 5)) / 12);
    this.tone(f, c.currentTime, 0.12, 0.05); this.tone(f * 2, c.currentTime, 0.07, 0.02, 'sine');
  }
  bank(mult) {
    const c = this.ctx; if (!c) return;
    const notes = mult >= 5 ? [660, 880, 1320] : mult >= 2 ? [660, 990] : [880];
    notes.forEach((f, i) => { const t = c.currentTime + i * 0.07, o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0005, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.16);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500; o.connect(lp); lp.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.2); });
  }
  skid() { this.burst(900, 1.6, 0.22, 0.32, 'bandpass'); this.burst(2300, 1.1, 0.14, 0.16, 'bandpass', 0.02); }
  clean() { const c = this.ctx; if (!c) return; this.tone(1320, c.currentTime, 0.16, 0.05, 'sine'); this.tone(1980, c.currentTime + 0.045, 0.2, 0.04, 'sine'); }
  mecha(k = 1) { if (k < 0.05) return; this.burst(2600, 0.6, 0.05, 0.9 * k, 'highpass'); this.burst(900, 0.5, 0.28, 0.7 * k, 'lowpass'); this.thump(190, 38, 0.32, 0.9 * k); for (let i = 0; i < 6; i++) this.burst(3000 + Math.random() * 2500, 2, 0.03, 0.14 * k, 'bandpass', 0.1 + Math.random() * 0.5); }
  boom(k = 1) { this.burst(160, 0.4, 2.2, 1.1 * k, 'lowpass'); this.burst(1500, 0.5, 0.35, 0.9 * k, 'lowpass'); this.thump(95, 22, 1.3, 1.2 * k); this.burst(420, 0.5, 2.8, 0.5 * k, 'lowpass', 0.25); for (let i = 0; i < 16; i++) this.burst(2200 + Math.random() * 3000, 2, 0.04, 0.16 * k, 'bandpass', 0.25 + Math.random() * 1.8); }
  hissing(T) { for (let i = 0; i < T * 12; i++) this.burst(4200 + Math.random() * 2200, 1.4, 0.09, 0.1, 'bandpass', i / 12); }
  crash(k = 1) { for (let i = 0; i < 6; i++) { this.burst(500 + Math.random() * 1200, 1.2, 0.09, 0.4 * k, 'bandpass', i * 0.07 + Math.random() * 0.04); this.thump(190 + Math.random() * 90, 70, 0.1, 0.25 * k, i * 0.07); } for (let i = 0; i < 14; i++) this.thump(230 + Math.random() * 120, 110, 0.06, 0.12 * k, 0.35 + i * 0.06 + Math.random() * 0.05); }
  fruit() { this.thump(330 + Math.random() * 160, 130, 0.07, 0.22); this.burst(900, 1.2, 0.04, 0.14, 'lowpass'); }
  thunder(k = 1, delay = 0) { this.burst(420, 0.4, 2.6, 0.55 * k, 'lowpass', delay); this.thump(62, 26, 1.8, 0.7 * k, delay); this.burst(180, 0.5, 3.4, 0.5 * k, 'lowpass', delay + 0.35); }
  power(on) { const c = this.ctx; if (!c) return; const t = c.currentTime; if (on) { for (const f of [55, 110, 220]) this.tone(f, t, 0.7, 0.07, 'sawtooth'); this.burst(3000, 1, 0.05, 0.3, 'highpass'); } else { this.burst(2800, 0.8, 0.07, 0.8, 'highpass'); const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(28, t + 1.3); g.gain.setValueAtTime(0.13, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 1.35); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; o.connect(f); f.connect(g); g.connect(this.out); o.start(t); o.stop(t + 1.4); this.thump(120, 40, 0.3, 0.5); } }
  hiss(name, k, freq, q, type) { const c = this.ctx; if (!c || (!this[name] && k < 0.01)) return; if (!this[name]) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.out); s.start(); this[name] = g; } this[name].gain.setTargetAtTime(k, c.currentTime, 0.12); }
  rain(k) { this.hiss('rainG', 0.10 * k, 2600, 0.35, 'bandpass'); this.hiss('rainL', 0.10 * k, 420, 0.4, 'lowpass'); }
  bearings(k) { this.hiss('bearG', 0.26 * k * k, 1250, 3.2, 'bandpass'); }      // steel on stone
  whoosh() { for (let i = 0; i < 7; i++) this.burst(1500 - i * 190, 1.2, 0.14, 0.1, 'bandpass', i * 0.05); }
  spray() { if (Math.random() < 0.6) this.burst(5200 + Math.random() * 1500, 0.8, 0.09, 0.07, 'bandpass'); }
  splat() { this.burst(420 + Math.random() * 380, 1.6, 0.07, 0.3, 'lowpass'); this.thump(220 + Math.random() * 120, 90, 0.05, 0.07); }
  tone(f, t, dur, gain, type = 'triangle') { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0004, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0004, t + dur); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + 0.05); }
  fanfare(big) { const c = this.ctx; if (!c) return; const t = c.currentTime + 0.05; (big ? [392, 494, 587, 784, 988, 1175, 1568] : [392, 494, 587, 784, 988]).forEach((f, i) => { this.tone(f, t + i * 0.085, 0.7, 0.13); this.tone(f * 2, t + i * 0.085, 0.4, 0.04, 'sine'); }); }
  horn(k = 1) { const c = this.ctx; if (!c || k < 0.03) return; const t = c.currentTime; for (const d of [0, 0.24]) for (const f of [349, 440, 523]) this.tone(f, t + d, d ? 0.42 : 0.18, 0.05 * k, 'sawtooth'); }
  bell(k = 1) { const c = this.ctx; if (!c) return; const t = c.currentTime; for (const [m, g, d] of [[1, 0.16, 2.6], [2.02, 0.09, 1.8], [2.76, 0.07, 1.2], [5.4, 0.035, 0.6]]) this.tone(392 * m, t, d, g * k, 'sine'); }
  talk(n = 5) { const c = this.ctx; if (!c) return; for (let i = 0; i < n; i++) this.tone(170 + Math.random() * 130, c.currentTime + i * 0.085, 0.075, 0.045, 'square'); }
  engine(d, v) {                          // the bus, by how far away it is
    const c = this.ctx; if (!c) return; if (!this.enG) { this.enG = c.createGain(); this.enG.gain.value = 0; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240; this.enO = [1, 1.51].map(m => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 42 * m; o.connect(lp); o.start(); o.m = m; return o; }); lp.connect(this.enG); this.enG.connect(this.out); }
    const t = c.currentTime; this.enG.gain.setTargetAtTime(Math.max(0, 0.3 * Math.pow(Math.max(0, 1 - d / 42), 2)), t, 0.1); for (const o of this.enO) o.frequency.setTargetAtTime((36 + v * 6.5) * o.m, t, 0.15);
  }
  flap(k = 1) { for (let i = 0; i < 7; i++) this.burst(900 + Math.random() * 700, 0.9, 0.045, 0.13 * k, 'bandpass', i * 0.055 + Math.random() * 0.03); }
  bark(k = 1) { const c = this.ctx; if (!c) return; for (const d of [0, 0.19]) { const t = c.currentTime + d, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(210, t + 0.11); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.1; g.gain.setValueAtTime(0.0005, t); g.gain.exponentialRampToValueAtTime(0.28 * k, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.13); o.connect(f); f.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.16); this.burst(1100, 1, 0.06, 0.07 * k, 'bandpass', d); } }
  cheer(k = 1) {                       // a few voices shouting "eh!": filtered buzzes with a rising pitch
    const c = this.ctx; if (!c) return; const n = 2 + (Math.random() * 3 | 0);
    for (let i = 0; i < n; i++) { const t = c.currentTime + Math.random() * 0.22, f0 = 170 + Math.random() * 190, o = c.createOscillator(), g = c.createGain(), a = c.createBiquadFilter(), b = c.createBiquadFilter(), m = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 1.35, t + 0.12); o.frequency.linearRampToValueAtTime(f0 * 1.1, t + 0.42);
      a.type = b.type = 'bandpass'; a.frequency.value = 520 + Math.random() * 120; a.Q.value = 4; b.frequency.value = 1850 + Math.random() * 250; b.Q.value = 6; g.gain.setValueAtTime(0.0005, t); g.gain.exponentialRampToValueAtTime(0.10 * k, t + 0.05); g.gain.setValueAtTime(0.10 * k, t + 0.22); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.46); o.connect(a); o.connect(b); a.connect(m); b.connect(m); m.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.5); }
  }
  update(dt, { speed, ground, surface, grind, kind }) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime, roll = ground && !grind ? Math.min(1, speed / 9) : 0;
    const rough = surface === 'pavers' ? 1.5 : surface === 'sidewalk' ? 1.2 : surface === 'grass' ? 0.5 : 1;
    this.rollG.gain.setTargetAtTime(roll * 0.5 * Math.min(1.3, rough), t, 0.05);
    this.rollF.frequency.setTargetAtTime(180 + speed * 45 * rough, t, 0.05);
    const gr = grind ? Math.min(1, 0.4 + speed / 8) : 0;
    this.grG.gain.setTargetAtTime(gr * (kind === 0 ? 0.35 : 0.22), t, 0.03);
    this.grF.frequency.setTargetAtTime(kind === 0 ? 900 : 2600, t, 0.05);
    this.ringG.gain.setTargetAtTime(grind && kind !== 0 ? 0.06 : 0, t, 0.04);
    if (ground && !grind && speed > 0.8 && (surface === 'pavers' || surface === 'sidewalk')) {      // wheels over the joints
      this.jointAcc += speed * dt;
      const gap = surface === 'pavers' ? 0.375 : 0.32;
      if (this.jointAcc > gap) { this.jointAcc %= gap; this.clack(Math.min(1, speed / 6)); }
    }
  }
}
