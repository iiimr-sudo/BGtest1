const BPM = 92, S16 = 60 / BPM / 4, hz = n => 440 * Math.pow(2, (n - 69) / 12);
const CH = [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [52, 56, 59, 62]], ROOT = [45, 41, 43, 40];
const LEAD = [ // [step within 32, midi, length in steps]
  [[0, 76, 3], [3, 74, 1], [4, 72, 2], [8, 69, 4], [14, 72, 2], [16, 74, 3], [20, 72, 2], [22, 69, 6]],
  [[0, 72, 2], [2, 74, 2], [4, 76, 4], [10, 77, 2], [12, 76, 2], [16, 74, 6], [24, 72, 2], [26, 69, 4]],
  [[0, 74, 3], [4, 77, 2], [6, 79, 6], [14, 77, 2], [16, 76, 3], [20, 74, 2], [22, 71, 6]],
  [[0, 71, 2], [4, 74, 2], [6, 76, 4], [12, 80, 4], [18, 76, 2], [20, 74, 2], [24, 71, 6]],
];

export class Music {
  constructor(sfx) { this.sfx = sfx; this.on = true; this.level = 0; this.night = 0; this.step = 0; this.next = 0; this.v = { base: 1, perc: 0, chord: 0, lead: 0 }; }
  build(c, dest) {
    this.c = c; const g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -16; this.comp.ratio.value = 3; this.comp.attack.value = 0.006; this.comp.release.value = 0.16;
    this.master = g(0.5, dest); this.comp.connect(this.master);
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 16000; this.lp.connect(this.comp);
    this.bus = { base: g(1, this.lp), perc: g(0, this.lp), chord: g(0, this.lp), lead: g(0, this.lp) };
    const d = c.createDelay(1), fb = g(0.32, d); d.delayTime.value = S16 * 3; const df = c.createBiquadFilter(); df.type = 'bandpass'; df.frequency.value = 1500; df.Q.value = 0.5; d.connect(df); df.connect(fb); df.connect(g(0.35, this.lp)); this.echo = d;
    const n = c.sampleRate, b = c.createBuffer(1, n, n), a = b.getChannelData(0); let s = 1234567; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; a[i] = s / 1073741823.5 - 1; } this.noise = b;
  }
  env(t, a, peak, d, to) { const g = this.c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(to); return g; }
  osc(type, f, t, d, to, f1) { const o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(to); o.start(t); o.stop(t + d + 0.06); return o; }
  hiss(t, d, peak, type, f, q, to, a = 0.001) { const s = this.c.createBufferSource(), fl = this.c.createBiquadFilter(); s.buffer = this.noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q; s.connect(fl); fl.connect(this.env(t, a, peak, d, to)); s.start(t, (t * 7.3) % 0.7); s.stop(t + a + d + 0.05); }
  kick(t, v) { this.osc('sine', 138, t, 0.26, this.env(t, 0.002, 0.85 * v, 0.26, this.bus.base), 43); this.hiss(t, 0.012, 0.25 * v, 'highpass', 2500, 0.7, this.bus.base); }
  snare(t, v) { this.hiss(t, 0.15, 0.42 * v, 'bandpass', 1900, 0.7, this.bus.base); this.osc('triangle', 205, t, 0.09, this.env(t, 0.001, 0.3 * v, 0.09, this.bus.base), 150); }
  hat(t, v) { this.hiss(t, 0.035, 0.24 * v, 'highpass', 8200, 0.8, this.bus.perc); }
  guache(t, v, long) { this.hiss(t, long ? 0.11 : 0.045, 0.34 * v, 'bandpass', long ? 4300 : 5600, 1.4, this.bus.perc, long ? 0.03 : 0.006); }      // the scrape: long, short, short
  drum(t, f, v, slap) { this.osc('sine', f * 1.35, t, slap ? 0.09 : 0.2, this.env(t, 0.002, 0.42 * v, slap ? 0.09 : 0.2, this.bus.perc), f); if (slap) this.hiss(t, 0.03, 0.2 * v, 'bandpass', 2300, 1.2, this.bus.perc); }
  bass(t, n, d, v) { const e = this.env(t, 0.008, 0.36 * v, d, this.bus.base), f = this.c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + d); f.Q.value = 3; f.connect(e); this.osc('sawtooth', hz(n), t, d, f); this.osc('sine', hz(n), t, d, e); }
  reed(t, n, d, v, to, wide = 7) {      // an accordion-like reed: two slightly detuned pulses through a soft filter
    const f = this.c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2300; f.Q.value = 0.6; const g = this.c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.018); g.gain.setValueAtTime(v, t + Math.max(0.03, d - 0.04)); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.03); f.connect(g); g.connect(to);
    for (const [k, c] of [['square', -wide], ['sawtooth', wide]]) { const o = this.osc(k, hz(n), t, d + 0.03, f); o.detune.value = c; } return g;
  }
  tick(i, t) {                           // one sixteenth: 32 steps a chord, 128 in the whole loop
    const s = i % 16, p = i % 32, ch = Math.floor(i / 32) % 4, C = CH[ch], R = ROOT[ch], sw = i % 2 ? S16 * 0.14 : 0, big = Math.floor(i / 128) % 2; t += sw;
    if (s === 0 || s === 8 || s === 10 || (p === 23 && big)) this.kick(t, s === 10 ? 0.6 : 1); if (s === 4 || s === 12) this.snare(t, 1); if (p === 31) this.snare(t, 0.35);
    if (s % 2 === 0) this.hat(t, s % 4 === 2 ? 1 : 0.55); if (s % 4 === 0) this.guache(t, 0.9, true); if (s % 4 === 2 || s % 4 === 3) this.guache(t, s % 4 === 2 ? 0.8 : 0.55, false);
    if (s === 3 || s === 11) this.drum(t, 190, 0.7, true); if (s === 6 || s === 14) this.drum(t, 128, 0.95); if (s === 7 || s === 15) this.drum(t, 152, 0.7); if (p === 27 || p === 29) this.drum(t, 190, 0.5);
    if (s === 0) this.bass(t, R, S16 * 3.4, 1); if (s === 6) this.bass(t, R + 7, S16 * 1.7, 0.8); if (s === 8) this.bass(t, R + 12, S16 * 2.6, 0.75); if (s === 12) this.bass(t, R + 7, S16 * 2.6, 0.85); if (p === 30) this.bass(t, ROOT[(ch + 1) % 4] - 1, S16 * 1.6, 0.7);
    if (s % 4 === 2) for (const n of C) this.reed(t, n, S16 * (s === 14 ? 0.8 : 1.25), 0.052, this.bus.chord);      // the off-beat push of a cumbia
    for (const [a, n, l] of LEAD[ch]) if (a === p) { this.reed(t, n, S16 * l * 0.92, 0.1, this.bus.lead, 5).connect(this.echo); if (big) this.reed(t, n - 12, S16 * l * 0.9, 0.03, this.bus.lead, 4); }
  }
  setOn(v) { this.on = v; if (!v && this.master) this.master.gain.setTargetAtTime(0, this.c.currentTime, 0.06); }
  update(dt, heat, playing, night) {
    const c = this.sfx.ctx; if (!c) return; if (!this.c) this.build(c, this.sfx.out);
    if (this.on && c.state === 'running') {
      if (this.next < c.currentTime) this.next = c.currentTime + 0.06;
      while (this.next < c.currentTime + 0.28) { this.tick(this.step, this.next); this.step = (this.step + 1) % 256; this.next += S16; }
    }
    this.level += (heat - this.level) * Math.min(1, dt * (heat > this.level ? 1.6 : 0.28)); const L = this.level, T = c.currentTime, up = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
    this.master.gain.setTargetAtTime(this.on ? (playing ? 0.5 : 0.34) * (1 - 0.7 * (this.talk || 0)) : 0, T, 0.15);
    this.bus.perc.gain.setTargetAtTime(0.45 + 0.55 * up(L, 0.02, 0.3), T, 0.2); this.bus.chord.gain.setTargetAtTime(0.35 + 0.65 * up(L, 0.12, 0.45), T, 0.2); this.bus.lead.gain.setTargetAtTime(up(L, 0.32, 0.65) * 0.95, T, 0.25);
    this.lp.frequency.setTargetAtTime(playing ? (night ? 3600 : 7000) + 9000 * up(L, 0.1, 0.7) : 1100, T, 0.25);
  }
}
