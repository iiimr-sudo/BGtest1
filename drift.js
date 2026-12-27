import * as THREE from 'three';
import { SWELL_GLSL, SWELL_U } from './swell.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const GRIP = 33;                         // how hard the wheels pull you round, m/s2 with the board right across
const LOAD = [0, 0.38, 1.15, 2.1];        // seconds of sliding for each level
const SHOVE = [0, 1.7, 2.9, 4.2], TOP = [0, 11, 12.2, 13.4];      // what a level gives you at the end, and up to which speed
const NAMES = ['Drift', 'Drift', 'Long Drift', 'Mad Drift'];
const N = 360, LAST = 11;                // skid marks: pieces for each axle, seconds until they are gone

export class Drift {
  constructor({ S, EV, comboAdd }) {
    Object.assign(this, { S, EV, comboAdd }); this.t = 0; this.i = 0; this.last = [null, null]; this.out = 0;
    const g = this.g = new THREE.BufferGeometry(), n = N * 2 * 4, ix = new Uint16Array(N * 2 * 6); for (let q = 0; q < N * 2; q++) ix.set([0, 1, 2, 2, 1, 3].map(v => v + q * 4), q * 6);
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); this.how = new THREE.BufferAttribute(new Float32Array(n * 3).fill(-99), 3).setUsage(THREE.DynamicDrawUsage);      // how: across, born, how dark
    g.setAttribute('position', this.pos); g.setAttribute('how', this.how); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide, uniforms: { ...SWELL_U, t: { value: 0 } },
      vertexShader: SWELL_GLSL + 'attribute vec3 how; uniform float t; varying float x, a; void main(){ x = how.x; a = how.z * (1.0 - smoothstep(0.45, 1.0, (t - how.y) / ' + LAST.toFixed(1) + ')); gl_Position = a < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * (modelViewMatrix * vec4(position, 1.0) + viewMatrix[1] * swell(position.xz)); }',
      fragmentShader: 'varying float x, a; void main(){ gl_FragColor = vec4(0.018, 0.016, 0.015, a * (1.0 - smoothstep(0.55, 1.0, abs(x)))); }' });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = false; this.mesh.renderOrder = 2;
  }
  pts(d) { return 60 + 110 * d.T + 6 * d.m; }
  live() { const d = this.S.drift; return d && d.T > 0.3 ? [NAMES[d.lvl], this.pts(d)] : null; }

  step(dt, steer, hold, free) {
    const S = this.S, s = Math.abs(steer); let d = S.drift;
    if (!d) { if (!hold || s < 0.25 || S.v < 3.4) return null; d = S.drift = { a: 0, T: 0, q: 0, lvl: 0, m: 0, side: Math.sign(steer), idle: 0, on: true }; S.boost = S.outA = 0; this.EV.push({ t: 'drift' }); }
    d.on = true; d.idle = s > 0.15 ? 0 : d.idle + dt;
    if (!hold || (!free && d.idle > 0.25) || S.v < 2.2) { this.end(true); return null; }
    const want = s > 0.15 ? Math.sign(steer) * (0.45 + 0.65 * Math.min(1, s)) : d.side * 0.42; d.a += (want - d.a) * (1 - Math.exp(-dt * (want * d.a < 0 ? 6 : 10)));
    if (d.a * d.side < -0.2) { d.side = -d.side; if (d.T > 0.35) { this.comboAdd('Switchback', 80); this.EV.push({ t: 'whip' }); } }
    const x = Math.abs(Math.sin(d.a)); d.T += dt; d.m += S.v * dt; d.q += dt * Math.min(1.1, x * 1.25) * clamp(S.v / 6, 0.5, 1.2);
    if (d.lvl < 3 && d.q > LOAD[d.lvl + 1]) { d.lvl++; this.EV.push({ t: 'load', n: d.lvl }); }
    S.v -= (0.3 + 1.1 * x * x) * dt; return clamp(GRIP / S.v, 1.6, 5) * Math.sin(d.a);
  }
  end(ok, now) {
    const S = this.S, d = S.drift; if (!d) return; S.drift = null; if (!ok) return; const l = d.lvl, more = v => Math.max(0, Math.min(SHOVE[l], TOP[l] - v));
    if (S.air) { const v = Math.hypot(S.vx, S.vy), k = v > 1 ? (v + more(v)) / v : 1; S.vx *= k; S.vy *= k; } else if (now) S.v += more(S.v); else { S.boost = more(S.v); S.outA = d.a * 0.22; }
    if (d.T > 0.4) { this.comboAdd(NAMES[l], this.pts(d)); S.groundT = -0.3; } if (l) this.EV.push({ t: 'bite', n: l });
  }
  keeps(dt) { const S = this.S, d = S.drift, c = S.combo; if (!d || d.T < 0.25 || (c.slid = (c.slid || 0) + dt) > 4) return false; S.groundT = Math.min(S.groundT, 0); return true; }
  after(dt, brk) {
    const S = this.S; if (S.outA) { const q = S.outA * (1 - Math.exp(-12 * dt)); S.th += q; S.outA = Math.abs(S.outA - q) < 0.01 ? 0 : S.outA - q; }
    if (S.boost > 0) { const q = Math.min(S.boost, 16 * dt); S.boost = brk ? 0 : S.boost - q; S.v += q; }
  }

  draw(dt, yaw, floor, dust, sparks) {
    const S = this.S, d = S.drift; this.t += dt; this.mat.uniforms.t.value = this.t; if (!d || S.air || Math.abs(d.a) < 0.12) { this.last[0] = this.last[1] = null; return; }
    const x = Math.abs(Math.sin(d.a)), c = Math.cos(yaw), s = Math.sin(yaw), tx = Math.cos(S.th), ty = Math.sin(S.th), w = 0.03 + 0.075 * Math.cos(d.a), dark = (0.3 + 0.45 * x) * clamp(d.T * 6);
    for (const [k, o] of [[0, 0.2], [1, -0.2]]) {
      const X = S.x + S.snap.x + c * o, Y = S.y + S.snap.y + s * o, Z = floor(X, Y) + 0.012, p = [X - ty * w, Y + tx * w, X + ty * w, Y - tx * w, Z, dark, X, Y], q = this.last[k];
      if (!q) { this.last[k] = p; continue; } const L = Math.hypot(X - q[6], Y - q[7]); if (L < 0.07) continue; this.last[k] = p; if (L > 1.5 || Math.abs(Z - q[4]) > 0.2) continue;
      const i = this.i++ % (N * 2), v = i * 4, A = this.pos.array, H = this.how.array; [[q[0], q[1], q[4], 1, q[5]], [q[2], q[3], q[4], -1, q[5]], [p[0], p[1], Z, 1, dark], [p[2], p[3], Z, -1, dark]].forEach((e, j) => { const r = (v + j) * 3; A[r] = e[0]; A[r + 1] = e[2]; A[r + 2] = -e[1]; H[r] = e[3]; H[r + 1] = this.t; H[r + 2] = e[4]; });
      for (const b of [this.pos, this.how]) { b.addUpdateRange(v * 3, 12); b.needsUpdate = true; }
    }
    const z = S.z - 0.08, v = S.v, puff = Math.floor(dt * (18 + 40 * x + 16 * d.lvl) * clamp(v / 7, 0.4, 1.3) + Math.random()), R = () => Math.random() - 0.5;
    for (let i = 0; i < puff; i++) { const o = Math.random() < 0.5 ? 0.2 : -0.2, g = 0.78 + 0.16 * Math.random(); dust.emit(S.x + c * o + R() * 0.1, z + 0.03, -(S.y + s * o + R() * 0.1), tx * v * 0.32 + R() * 0.9, 0.25 + Math.random() * 0.5, -ty * v * 0.32 + R() * 0.9, 0.5 + Math.random() * 0.55, 0.12, 0.55 + 0.17 * d.lvl, g, g * 0.97, g * 0.93, 0.42, 2.6); }
    if (d.lvl > 1) { const n = Math.floor(dt * (d.lvl > 2 ? 90 : 34) + Math.random()); for (let i = 0; i < n; i++) { const o = Math.random() < 0.5 ? 0.36 : -0.36; sparks.emit(S.x + c * o, z + 0.02, -(S.y + s * o), tx * v * 0.6 + R() * 2, 0.6 + Math.random() * 1.8, -ty * v * 0.6 + R() * 2, 0.16 + Math.random() * 0.26, 0.032, 0.012, 3.2, d.lvl > 2 ? 1.1 + Math.random() * 0.6 : 1.8 + Math.random(), 0.4, 1, 0.6); } }
  }
}
