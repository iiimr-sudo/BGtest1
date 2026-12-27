import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAMP, LAMP_GLSL, bakeLamps, riverLevel, RIVER } from './night.js';
import { FX } from './fx.js';
import { SWELL_GLSL, SWELL_U } from './swell.js';

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const paint = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const ball = (rx, ry, rz, x, y, z, c, tilt = 0) => paint(new THREE.SphereGeometry(1, 14, 10).scale(rx, ry, rz).rotateZ(tilt).translate(x, y, z), c);
const LIDS = [[46, 8.3], [214, 8.3], [284, 8.3], [352, 8.3], [384, 8.3], [451, 4.4], [502, 7.4], [433.05, 3.2, -1.25], [521, 3.2], [538, 3.2]], SING = [2, 3, 4, 5, 6];      // metres down the river, how high it throws you, and how far beside the middle (one lies on the manhole at the corner of the square); the five that sing for Vicenta
const LID = { up: 0.014 };      // how high the middle of a lid lies over the street
const START = 44, JET = 5, UP = 4.2;      // it comes out at the first lid; the lid that stays up on the water, and how high
const FAST = 13.2, END = 6;                                                    // how fast the water runs; where it goes under again, before the end of the line
const ROUND = [[703, -101], [716, -131], [741, -155], [750, -178], [737, -204], [715, -204], [694, -186], [676, -176], [657, -163], [664, -138], [681, -113]];

export class Magia {
  constructor(o) { Object.assign(this, o); this.group = new THREE.Group(); this.t = 0; this.R = this.middle(this.bed(o.barrio.line(o.barrio.way(866, -134, 716, 14)))); this.len = this.R.len - END; this.mule = null; this.riverInit(); this.muleInit(); }
  bed(R) {
    const B = this.barrio; let P = R.p.map(p => [...p]); const near = p => { let n = 0; for (const r of [0.7, 1.2, 1.7]) for (let k = 0; k < 10; k++) { const a = k * TAU / 10; if (B.blocked(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, 0.1)) n += 2 - r; } return n; };
    for (let pass = 0; pass < 10; pass++) { P = P.map((p, i) => { if (i < 3 || i > P.length - 4 || !near(p)) return p; const a = P[i - 2], b = P[i + 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * 0.4, ny = (b[0] - a[0]) / l * 0.4, u = [p[0] + nx, p[1] + ny], v = [p[0] - nx, p[1] - ny], n = near(p), nu = near(u), nv = near(v); return nu < n && nu <= nv ? u : nv < n ? v : p; }); if (pass < 9) P = P.map((p, i) => i && i < P.length - 1 ? [(P[i - 1][0] + p[0] * 4 + P[i + 1][0]) / 6, (P[i - 1][1] + p[1] * 4 + P[i + 1][1]) / 6] : p); }
    if (this.gate) { const G = this.gate, far = p => Math.hypot(p[0] - G[0], p[1] - G[1]); let c = 0; P.forEach((p, i) => { if (far(p) < far(P[c])) c = i; }); let l = 0; const run = P.map(() => 0); for (const s of [1, -1]) { l = 0; for (let i = c + s; i >= 0 && i < P.length; i += s) { l += Math.hypot(P[i][0] - P[i - s][0], P[i][1] - P[i - s][1]); run[i] = l; } } const ox = G[0] - P[c][0], oy = G[1] - P[c][1]; if (Math.hypot(ox, oy) < 5) P = P.map((p, i) => { const t = clamp(1 - run[i] / 8, 0, 1), f = t * t * (3 - 2 * t); return [p[0] + ox * f, p[1] + oy * f]; }); }      // through the middle of the arch
    const d = [0]; for (let i = 1; i < P.length; i++) d.push(d[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return { p: P, d, len: d[d.length - 1] };
  }
  bank(R, s, side) {
    const B = this.barrio; let z = null, st = 0; for (let l = 0; l <= 3; l += 0.1) { const [x, y] = B.at(R, s, l * side), g = this.ground(x, y); if (B.solid(x, y) || g.roof >= 0 || g.z - this.H(x, y) > 0.3) return l; if (st && l > 0.9) return Math.max(st, 0.9); const t = this.top(x, y); if (z !== null && Math.abs(t - z) > 0.14) st = st || l; z = t; } return st || 3;
  }
  middle(R) {
    for (let k = 0; k < 6; k++) {
      let D = R.p.map((p, i) => i < 2 || i > R.p.length - 3 ? 0 : clamp((this.bank(R, R.d[i], 1) - this.bank(R, R.d[i], -1)) / 2, -0.6, 0.6)); for (let q = 0; q < 2; q++) D = D.map((v, i) => i && i < D.length - 1 ? (D[i - 1] + 2 * v + D[i + 1]) / 4 : v);
      const p = R.p.map((_, i) => { const [x, y] = this.barrio.at(R, Math.min(R.d[i], R.len - 0.02), D[i]); return i && i < R.p.length - 1 ? [x, y] : [...R.p[i]]; }), d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); R = { p, d, len: d[d.length - 1] };
    } return R;
  }
  top(x, y) { const g = this.ground(x, y), h = this.H(x, y); return g.roof < 0 && g.z - h < 0.4 ? g.z : h; }

  riverInit() {
    const B = this.barrio, R = this.R, ds = this.LOW ? 1.7 : 1, n = Math.ceil(this.len / ds), m = this.LOW ? 6 : 10, room = [];
    for (let i = 0; i <= n; i++) room.push(clamp(Math.min(this.bank(R, i * ds, 1), this.bank(R, i * ds, -1)) - 0.2, 0.25, 2.7)); const most = room.map((w, i) => Math.min(...room.slice(Math.max(0, i - 1), i + 2))); let W = [...most]; for (let k = 0; k < 6; k++) W = W.map((w, i) => Math.min(most[i], (W[Math.max(0, i - 1)] + 2 * w + W[Math.min(n, i + 1)]) / 4));      // smooth, but never wider than the room there is
    this.W = W; this.ds = ds; const P = [], A = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const s = i * ds, u = j / m * 2 - 1, w = W[i], [x, y] = B.at(R, s, u * w); P.push(x, Math.max(...[-0.3, 0, 0.3].map(d => this.top(...B.at(R, s, clamp(u * w + d, -w, w))))) + 0.06, -y); A.push(s, u, w); if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I); g.computeBoundingSphere();
    this.U = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...SWELL_U, uT: { value: 0 }, uFront: { value: 0 }, uFrom: { value: START }, uBig: { value: 0.38 }, uK: { value: 0 }, uEnd: { value: this.len }, uNight: LAMP.uNight, uPow: LAMP.uPow, uWet: LAMP.uWet, uRain: LAMP.uRain, uWT: LAMP.uWT, uSkyC: LAMP.uSkyC, tLamp: LAMP.tLamp, uRiv: LAMP.uRiv, uLampC: LAMP.uLampC, uLampR: LAMP.uLampR, tRiver: FX.river, uPic: FX.on };
    this.water = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.U, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: `attribute vec3 aR; varying vec3 vR, vW; uniform float uT, uFront, uBig;
#include <common>
#include <fog_pars_vertex>
void main(){ vR = aR; vec3 p = position; float f = aR.x - uFront; p.y += (1.0 - aR.y * aR.y) * (0.05 + 0.035 * sin(aR.x * 1.3 - uT * 9.0) + 0.02 * sin(aR.x * 3.1 - uT * 15.0 + aR.y * 4.0)) + uBig * (f > 0.0 ? 0.0 : smoothstep(0.0, 1.4, -f) * exp(-max(0.0, -f - 1.4) * max(0.0, -f - 1.4) * 0.09)) * (1.0 - aR.y * aR.y * mix(1.0, 0.45, smoothstep(0.4, 1.0, uBig))) * (1.0 + 0.16 * smoothstep(0.4, 1.0, uBig) * sin(aR.y * 7.0 + uT * 11.0));
vW = (modelMatrix * vec4(p, 1.0)).xyz; vW.y += swell(vW.xz); vec4 mvPosition = viewMatrix * vec4(vW, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `varying vec3 vR, vW; uniform float uT, uFront, uK, uEnd, uFrom, uPic; uniform sampler2D tRiver;
#include <common>
#include <fog_pars_fragment>
${LAMP_GLSL}
float fb(vec2 p){ return wn(p) * 0.55 + wn(p * 2.03 + 3.1) * 0.28 + wn(p * 4.1 + 7.7) * 0.17; }
void main(){ float s = vR.x, u = vR.y, a = abs(u), L = u * vR.z, wake = s - uFront; if (wake > 0.0 || s < uFrom) discard;
  float n1 = fb(vec2(s * 0.34 - uT * 2.7, L * 1.6 + 0.45 * sin(s * 0.4 - uT * 1.7))), n2 = fb(vec2(s * 0.8 - uT * 6.6, L * 2.9 + 11.0)), edge = 1.0 - smoothstep(0.74, 1.0, a + (n2 - 0.5) * 0.34);
  float ridge = pow(1.0 - abs(2.0 * n1 - 1.0), 7.0), fil = pow(1.0 - abs(2.0 * n2 - 1.0), 10.0);
  vec3 c = mix(vec3(0.001, 0.012, 0.026), vec3(0.004, 0.105, 0.135), smoothstep(0.30, 0.80, n1)); c += vec3(0.16, 0.86, 0.72) * (ridge * 0.27 + fil * 0.40 * (1.0 - 0.7 * a));
  if (uPic > 0.0) { float b = 0.10 * sin(s * 0.7 - uT * 2.1); vec3 p1 = texture2D(tRiver, vec2(L * 0.42 + b, (uT * 7.6 - s) * 0.40)).rgb, p2 = texture2D(tRiver, vec2(0.37 - L * 0.80 + b * 0.5, (uT * 9.4 - s) * 0.66)).rgb;
    float foam = smoothstep(0.10, 0.62, max(p1.g, p2.g * 0.82)), deep = smoothstep(0.0, 0.16, p1.r + p2.r * 0.5); c = mix(vec3(0.001, 0.012, 0.022), vec3(0.010, 0.085, 0.090), deep) + p1 * vec3(0.05, 0.10, 0.10); c = mix(c, vec3(0.34, 0.80, 0.74), foam * 0.62) + vec3(0.16, 0.86, 0.72) * (ridge * 0.10 + fil * 0.14); ridge = foam; }
  vec2 g = vec2(s * 2.1 - uT * 13.5, L * 4.6), ci = floor(g); float h = wh(ci); vec2 o = fract(g) - 0.5 - (vec2(wh(ci + 3.0), wh(ci + 9.0)) - 0.5) * 0.5; c += vec3(1.0, 0.70, 0.26) * smoothstep(0.15, 0.0, length(o * vec2(0.5, 1.0))) * step(0.80, h) * 2.4;      // the glow of the night: grains of gold light going down with it
  c = mix(c, vec3(0.30, 0.62, 0.60), smoothstep(0.66, 1.0, a + (n2 - 0.5) * 0.9) * 0.45); c += vec3(0.75, 1.0, 0.94) * smoothstep(-8.0, 0.0, wake) * (0.06 + 1.25 * n2 * n2) * (uPic > 0.0 ? 0.22 + 0.9 * ridge : 1.0);
  vec3 V = normalize(cameraPosition - vW); float f = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0); vec3 lm = lampAt(vec2(vW.x, -vW.z) + (vec2(n1, n2) - 0.5) * 2.4);
  if (uRiv.w > 0.5) { c *= mix(vec3(0.46, 0.72, 0.52), vec3(0.94, 1.0, 0.90), smoothstep(0.02, 0.5, c.g)); c += vec3(0.0, 0.020, 0.012); vec2 far = normalize(vW.xz - cameraPosition.xz + 1e-4) * vec2(1.0, -1.0), at = vec2(vW.x, -vW.z); lm = dry(lm, 1.0) * 1.5 + (dry(lampAt(at + far * 2.4), 1.0) + dry(lampAt(at + far * 5.5), 1.0)) * smoothstep(0.35, 0.8, n2) * 2.6; }      // Cine: deep green water, and the lamps lie on it as gold
  c += lm * uPow * (0.04 + 0.34 * f);
  gl_FragColor = vec4(c, edge * uK * mix(0.88, 0.97, f) * smoothstep(uFrom, uFrom + 1.2, s) * smoothstep(uEnd, uEnd - 4.0, s));
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}` })); this.water.visible = false; this.water.renderOrder = 2; this.group.add(this.water);
    this.lids = LIDS.map(([s, up, l = 0], i) => { const [x, y, th] = B.at(R, s, l); return { i, s, up, x, y, z: this.top(x, y) + this.bump(x, y) + (l ? 0.012 : 0), th, T: 0, idle: 2 + i * 1.3, sings: SING.includes(i) }; }); const iron = [paint(new THREE.CylinderGeometry(0.44, 0.44, 0.02, 32), '#33363a'), paint(new THREE.TorusGeometry(0.43, 0.022, 6, 36).rotateX(Math.PI / 2).translate(0, 0.008, 0), '#54585e')]; for (let r = 0; r < 3; r++) iron.push(paint(new THREE.TorusGeometry(0.11 + r * 0.1, 0.012, 5, 28).rotateX(Math.PI / 2).translate(0, 0.012, 0), '#4a4e54'));
    const lm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.5 }), G = mergeGeometries(iron); for (const l of this.lids) { const m = new THREE.Mesh(G, lm), e = 0.5; m.position.set(l.x, l.z + LID.up, -l.y); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(this.top(l.x - e, l.y) - this.top(l.x + e, l.y), 2 * e, -(this.top(l.x, l.y - e) - this.top(l.x, l.y + e))).normalize()); m.receiveShadow = true; l.m = m; l.q = m.quaternion.clone(); this.group.add(m); }
    this.spouts(); this.wait = 0; this.sung = new Set();
    const fg = mergeGeometries([ball(0.17, 0.055, 0.035, 0, 0, 0, '#ffd27a'), paint(new THREE.ConeGeometry(0.075, 0.14, 4).scale(1, 1, 0.25).rotateZ(-Math.PI / 2).translate(-0.2, 0, 0), '#ff9a3c'), paint(new THREE.ConeGeometry(0.04, 0.1, 4).scale(1, 1, 0.3).rotateZ(0.5).translate(-0.01, 0.07, 0), '#ffb457')]);
    this.fish = Array.from({ length: this.LOW ? 6 : 10 }, (_, i) => { const m = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); m.material.color.setScalar(1.6); m.visible = false; this.group.add(m); return { m, T: -1 - i * 0.7 }; });
    this.run = false; this.front = 0; this.k = 0; this.riv = null; this.at0 = null;
  }
  width(s) { const i = clamp(s / this.ds, 0, this.W.length - 1.001), k = i | 0; return lerp(this.W[k], this.W[k + 1], i - k); }
  spot(x, y) {
    let s = null; if (this.at0 !== null) { const [b, d] = this.barrio.along(this.R, x, y, this.at0); if (d < 6) s = b; } if (s === null) { const [b, d] = this.barrio.along(this.R, x, y); if (d > 6) { this.at0 = null; return null; } s = b; }
    let q = this.barrio.at(this.R, s); s = clamp(s + (x - q[0]) * Math.cos(q[2]) + (y - q[1]) * Math.sin(q[2]), 0, this.R.len); q = this.barrio.at(this.R, s); this.at0 = s; return { s, l: -(x - q[0]) * Math.sin(q[2]) + (y - q[1]) * Math.cos(q[2]), w: this.width(s), th: q[2] };
  }
  flow(dt, S, steer) {
    if (!this.run) { if (this.riv) this.leave(); return; }
    const low = !S.foot && !S.hook && !S.skitch && !S.grind && !S.wall && !S.post && !S.vert && S.bailT <= 0; let q = low && Math.abs(S.x - this.bx) < this.hx && Math.abs(S.y - this.by) < this.hy ? this.spot(S.x, S.y) : null; if (q && (q.s > this.front || q.s > this.len - 1 || q.s < START + 1 || Math.abs(q.l) > q.w * (this.riv ? 1.2 : 1))) q = null;
    if (S.bailT > 0 || S.foot) { this.riv = null; return; }
    if (!S.air) this.ride = 0;
    if (S.air) { if (this.riv) this.riv.out = 0; if (this.ride && q === null) q = this.spot(S.x, S.y); if (this.ride && q && low) { const v = Math.hypot(S.vx, S.vy), to = this.barrio.at(this.R, q.s + 3 + v * 0.35), a = Math.atan2(S.vy, S.vx), e = wrap(Math.atan2(to[1] - S.y, to[0] - S.x) - a), k = e * Math.min(1, 4.5 * dt); if (Math.abs(e) < 1.4) { S.vx = Math.cos(a + k) * v; S.vy = Math.sin(a + k) * v; S.th += k; } } return; }      // hopping about on it is still riding it; and what a lid throws up comes down in the river again
    if (!q || S.z - this.H(S.x, S.y) > 0.7) { if (this.riv && (this.riv.out += dt) > 0.3) this.leave(); return; }
    const r = this.riv || (this.riv = { m: 0, T: 0, out: 0, s: q.s }); r.out = 0; r.T += dt; const e = wrap(q.th - S.th), c = Math.cos(e), edge = 1 - 0.8 * Math.pow(Math.min(1, Math.abs(q.l) / q.w), 4), to = this.barrio.at(this.R, q.s + 1.5 + Math.abs(S.v) * 0.15), aim = wrap(Math.atan2(to[1] - S.y, to[0] - S.x) - S.th);
    if (c > 0.25) { if (S.v < FAST) S.v = Math.min(FAST, S.v + 7.5 * c * edge * dt); } else if (c < -0.25) S.v -= Math.sign(S.v) * Math.min(Math.abs(S.v), 4.2 * -c * edge * dt);      // with it: carried; against it: hard work
    if (c > 0 && Math.abs(S.v) > 1) { S.th += steer ? e * Math.min(1, 0.5 * edge * dt) : clamp(aim, -0.9, 0.9) * Math.min(1, 8 * dt); if (!steer) { const p = -q.l * Math.min(1, 0.9 * dt), nx = S.x - Math.sin(q.th) * p, ny = S.y + Math.cos(q.th) * p; if (!this.barrio.solid(nx, ny)) { S.x = nx; S.y = ny; } } }
    if (c > 0.2) r.m += Math.max(0, S.v) * dt; S.groundT = Math.min(S.groundT, 0.2); r.best = Math.max(r.best || 0, r.m);      // the combo lives as long as you ride
  }
  leave() { const r = this.riv; this.riv = null; if (r && r.m > 12) { this.comboAdd('El Vicachá', 60 + 4 * r.m); this.EV.push({ t: 'river', m: r.m }); } }
  bump(x, y) { const e = 0.5, z = this.top(x, y), gx = (this.top(x + e, y) - this.top(x - e, y)) / (2 * e), gy = (this.top(x, y + e) - this.top(x, y - e)) / (2 * e); let m = 0; for (const r of [0.2, 0.4]) for (let k = 0; k < 12; k++) { const a = k * TAU / 12, c = Math.cos(a) * r, s = Math.sin(a) * r; m = Math.max(m, this.top(x + c, y + s) - z - gx * c - gy * s); } return Math.min(m, 0.03); }
  spouts() {
    const hole = new THREE.CircleGeometry(0.4, 28).rotateX(-Math.PI / 2), dark = new THREE.MeshBasicMaterial({ color: '#01070a', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), g = new THREE.CylinderGeometry(1, 1, 1, 18, 14, true).translate(0, 0.5, 0);
    for (const l of this.lids) {
      const d = new THREE.Mesh(hole, dark); d.position.set(l.x, l.z + 0.016, -l.y); d.quaternion.copy(l.q); d.visible = false; this.group.add(d); l.hole = d; l.h = 0; l.surge = 0;
      const U = { ...SWELL_U, uT: this.U.uT, uH: { value: 0 }, uNight: LAMP.uNight, tJet: FX.jet, uPic: FX.on }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `${SWELL_GLSL}uniform float uT, uH; varying vec2 v; varying vec3 n, e; void main(){ float y = position.y, a = atan(position.z, position.x), w = 0.24 + 0.03 * sin(a * 3.0 + uT * 9.0 - y * uH * 2.0) + 0.02 * sin(a * 5.0 - uT * 13.0) + 0.20 * pow(y, 3.0) + 0.05 * exp(-y * uH * 5.0); v = vec2(a, y);
vec4 p = modelMatrix * vec4(position.x * w + 0.05 * y * sin(uT * 3.1 + y * 4.0), y * uH, position.z * w + 0.05 * y * cos(uT * 2.7 + y * 3.0), 1.0); p.y += swell(p.xz); n = normalize(mat3(modelMatrix) * vec3(position.x, 0.0, position.z)); e = cameraPosition - p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
        fragmentShader: `uniform float uT, uH, uNight, uPic; uniform sampler2D tJet; varying vec2 v; varying vec3 n, e; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float q(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ float y = v.y * uH, s = q(vec2(v.x * 3.2, y * 1.4 - uT * 9.0)) * 0.6 + q(vec2(v.x * 7.0, y * 3.1 - uT * 15.0)) * 0.4, f = 1.0 - abs(dot(normalize(e), normalize(n))), foam = smoothstep(0.48, 0.78, s + v.y * 0.28 + f * 0.18);
  if (uPic > 0.0) { float j = max(texture2D(tJet, vec2(v.x / 6.28318 * 2.0, (y - uT * 9.0) * 0.36)).g, texture2D(tJet, vec2(v.x / 6.28318 + 0.4, (y - uT * 13.0) * 0.23)).g * 0.9); foam = clamp(smoothstep(0.10, 0.72, j) + v.y * 0.22 + f * 0.12, 0.0, 1.0); }
  vec3 c = mix(vec3(0.02, 0.20, 0.25), vec3(0.62, 0.92, 0.92), foam) * mix(1.0, 0.75, uNight); gl_FragColor = vec4(c, clamp((0.42 + 0.55 * foam) * smoothstep(1.0, 0.78, v.y + (s - 0.5) * 0.35), 0.0, 1.0));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); m.position.set(l.x, l.z, -l.y); m.visible = false; m.frustumCulled = false; m.renderOrder = 3; l.col = m; l.uH = U.uH; this.group.add(m);
    }
  }
  dress(o) {
    const one = n => { let m = null; if (o[n]) o[n].traverse(q => { if (q.isMesh) m = q; }); return m; }, a = one('lid'), b = one('lid-hole'); if (!a || !b) return; const lid = a.geometry.clone().translate(0, -0.025, 0); LID.up = -0.012; const hole = b.material.clone(); Object.assign(hole, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); hole.userData = { ...b.material.userData };
    for (const l of this.lids) { l.m.geometry = lid; l.m.material = a.material; l.m.castShadow = true; if (!l.out) l.m.position.y = l.z + LID.up; l.hole.geometry = b.geometry; l.hole.material = hole; l.hole.position.y = l.z + 0.002; l.hole.receiveShadow = true; }
  }
  blow(l, vz = 23 + Math.random() * 4) {
    if (l.out) return; l.out = 1; l.surge = 1; const G = 16; let x = l.x, y = l.y, z = l.z; for (let i = 0; i < 40; i++) { const a = l.i * 2.1 + i * 2.4, d = 1.5 + (i % 5) * 0.4, u = l.x + Math.cos(a) * d, v = l.y + Math.sin(a) * d; if (this.barrio.solid(u, v) || this.ground(u, v).roof >= 0 || Math.abs(this.top(u, v) - l.z) > 0.7) continue; x = u; y = v; z = this.top(u, v); break; }
    const T = (vz + Math.sqrt(vz * vz + 2 * G * Math.max(0, l.z - z))) / G; l.fly = { x: l.x, y: l.y, z: l.z, vx: (x - l.x) / T, vy: (y - l.y) / T, vz, to: z, n: 0, w: 8 + Math.random() * 6, a: new THREE.Vector3(Math.random() - 0.5, 0.25, Math.random() - 0.5).normalize(), jet: l.i === JET, r: 0 };
    const E = this.eye || this.S, k = clamp(1.2 - Math.hypot(E.x - l.x, E.y - l.y) / 60); if (k > 0) { this.sfx.boom(0.5 * k); this.sfx.gush(k); this.sfx.crash(0.5 * k); if (k > 0.6) this.shake(0.5 * k); }
  }
  lidFly(l, dt) {
    const f = l.fly, m = l.m, Q = this.Q || (this.Q = new THREE.Quaternion()); if (!f) return;
    if (!this.run) { f.home = Math.min(1, (f.home || 0) + dt * 0.9); const k = f.home * f.home * (3 - 2 * f.home); m.position.set(lerp(f.x, l.x, k), lerp(f.z, l.z, k) + LID.up + 0.5 * Math.sin(Math.PI * k), -lerp(f.y, l.y, k)); m.quaternion.slerp(l.q, k); if (k >= 1) { l.fly = null; l.out = 0; m.quaternion.copy(l.q); if (Math.hypot(l.x - this.S.x, l.y - this.S.y) < 40) this.sfx.clack(4); } return; }
    if (f.jet && f.vz < 0 && f.z < l.z + UP + 0.6) { f.on = true; const t = this.t, z = l.z + l.h + 0.05 + 0.16 * Math.sin(t * 5.3) + 0.09 * Math.sin(t * 11); f.z += (z - f.z) * Math.min(1, dt * 7); f.x = l.x + 0.1 * Math.sin(t * 2.3); f.y = l.y + 0.1 * Math.cos(t * 1.9); f.r += dt * 2.6; m.position.set(f.x, f.z, -f.y); m.quaternion.setFromEuler(this.Eu ? this.Eu.set(0.24 * Math.sin(t * 4.1), f.r, 0.24 * Math.cos(t * 3.3), 'YXZ') : (this.Eu = new THREE.Euler())); return; }
    if (f.rest) return; f.vz -= 16 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
    if (f.vz < 0 && f.z <= f.to) { f.z = f.to; f.n++; const k = clamp(1.1 - Math.hypot(f.x - (this.eye || this.S).x, f.y - (this.eye || this.S).y) / 45); if (k > 0) { this.sfx.crash(0.55 * k / f.n); this.sfx.clack(4); } if (f.n > 3) { f.rest = true; m.position.set(f.x, f.z + 0.03, -f.y); m.quaternion.copy(l.q); return; } f.vz = [0, 4.4, 2.3, 1.1][f.n]; f.vx *= 0.35; f.vy *= 0.35; f.w *= 0.6; }
    m.position.set(f.x, f.z + 0.03, -f.y); m.quaternion.premultiply(Q.setFromAxisAngle(f.a, f.w * dt)); if (f.n > 1) m.quaternion.slerp(l.q, Math.min(1, dt * 9));
  }
  lidStep(dt, playing, call) {
    const S = this.S, E = this.eye || S, wet = this.run, pours = this.barrio.storm > 0.5 && !call, still = this.night() && !wet && !call && !pours && !this.busy(); let near = 99; for (const l of this.lids) {
      const d = Math.hypot(l.x - S.x, l.y - S.y), de = Math.hypot(l.x - E.x, l.y - E.y), over = wet && l.s < this.front, hot = over || pours || still || (call && l.sings && !call.has(l.i)); l.T = Math.max(0, l.T - dt); if ((call && l.sings && !call.has(l.i)) || still) near = Math.min(near, d);
      if (over && this.k > 0.5) this.blow(l); if (l.fly) this.lidFly(l, dt); l.hole.visible = !!l.out && (!l.fly || !(l.fly.home > 0.85)); l.surge = Math.max(0, l.surge - dt * 0.75);
      const jet = l.fly && l.fly.jet && wet, want = !wet || !over ? (l.T > 1.9 && !l.small ? 4.5 : 0) : Math.max(jet ? UP + 0.25 * Math.sin(this.t * 4.7) : 0.7 + 0.3 * Math.sin(this.t * 3 + l.i), l.surge > 0 ? 10 * l.surge : 0, l.T > 1.9 ? 6 : l.small && l.T > 0.4 ? 2.6 : 0); l.h += (want - l.h) * Math.min(1, dt * (want > l.h ? 9 : 4)); l.uH.value = l.h; l.col.visible = l.h > 0.12 && de < 120; if (de > 75) continue;
      if (hot && playing && l.T <= 1.6 && d < 0.95 && S.z - l.z < 0.75 && S.bailT <= 0 && !S.foot && (!S.air || S.vz < 0.5)) { l.T = 3.2; this.EV.push({ t: 'lid', i: l.i }); if (this.launch(l.up)) { this.ride = 1; this.comboAdd('Géiser', 120); this.sfx.gush(1); } }
      if (hot && S.foot && d < 0.95 && l.T <= 0 && playing) { l.T = 3.2; this.EV.push({ t: 'lid', i: l.i }); this.sfx.gush(1); }
      if (jet && l.fly.on && playing && S.air && d < 1.1 && S.bailT <= 0 && Math.abs(S.z - l.fly.z) < 1.1 && this.t > (this.cap || 0)) { this.cap = this.t + 5; this.comboAdd('En la tapa', 500); this.sfx.clack(5); this.launch(7); }
      if ((wet || pours) && hot && l.T <= 0 && (l.idle -= dt) < 0) { l.idle = 4 + Math.random() * 5; l.T = 1.2; l.small = true; if (de < 30) this.sfx.gush(0.35 * (1 - de / 30)); } const up = l.T > 0 && (l.small ? l.T > 0.4 : l.T > 1.9); if (l.T <= 0) l.small = false; if (!l.out) { const j = l.shake || 0; l.m.position.y += ((up ? l.z + 0.3 : l.z + LID.up) - l.m.position.y) * Math.min(1, dt * 14); if (up) l.m.rotation.y += dt * 9; else if (j) { l.m.position.y = l.z + 0.02 + j * 0.13 * Math.random(); l.m.quaternion.copy(l.q); l.m.rotation.x += (Math.random() - 0.5) * 0.3 * j; l.m.rotation.z += (Math.random() - 0.5) * 0.3 * j; } }
      const drops = up ? (l.small ? 46 : 150) : (call || still) && hot ? 16 * clamp(1.4 - d / 26) : l.shake ? 130 * l.shake : 0, v = up ? (l.small ? 5 : 8.6) : l.shake ? 3.4 : 1.7; for (let i = drops * dt * (this.LOW ? 0.5 : 1); i > Math.random(); i--) { const a = Math.random() * TAU, q = Math.random(); this.sparks.emit(l.x + Math.cos(a) * 0.25, l.z + 0.05, -l.y + Math.sin(a) * 0.25, Math.cos(a) * (0.3 + q * 0.9), v * (0.6 + 0.4 * q), Math.sin(a) * (0.3 + q * 0.9), up ? 1.5 : 0.4, up ? 0.11 : 0.05, 0.03, 0.35, 1.05, 0.92, 0.75, 0.3); }
      if (l.h > 0.5) { const far = clamp(1.3 - de / 60), D = this.dust; for (let i = (60 + 34 * l.h) * far * dt * (this.LOW ? 0.35 : 1); i > Math.random(); i--) { const a = Math.random() * TAU, q = Math.random(), top = Math.random() < 0.6; D.emit(l.x + Math.cos(a) * 0.3, l.z + (top ? l.h * (0.9 + 0.1 * q) : 0.1), -l.y + Math.sin(a) * 0.3, Math.cos(a) * (0.8 + 1.9 * q), top ? 1.4 + 1.6 * q : 0.8 + q, Math.sin(a) * (0.8 + 1.9 * q), 0.9 + 0.5 * q, 0.13, 0.3, 0.7, 0.9, 0.95, 0.62, 0.15); } }
    }
    this.sfx.song(playing ? Math.pow(clamp(1 - near / 42), 1.6) : 0);
  }
  rise(dt, playing, call) {
    const rain = this.night() && this.barrio.storm > (this.run ? 0.12 : 0.5), B = this.bus; if (B) B.flood = this.run || (this.night() && this.barrio.storm > 0.25); if (!rain || !playing || this.run) { if (!rain) this.wait = 0; return rain; }
    this.wait += dt; const S = this.S, mine = this.asked(), calm = !S.air && !S.hook && !S.skitch && !S.grind && S.bailT <= 0; if (call || (this.busy() && !mine) || (B && B.wading && this.wait < (mine ? 9 : 22)) || (!this.seen() && !calm && this.wait < 40)) return true;
    this.run = true; this.front = START; this.k = 1; this.lids.forEach(l => { l.T = 0; l.idle = 3 + l.i; }); if (this.seen()) { this.flash('¡El Vicachá!', false, 'It rains, and the pipe is too small for her'); this.sfx.gush(1); } else this.film(); return true;
  }
  film() {
    const B = this.barrio, R = this.R, L = this.lids, at = (s, l = 0, u = 0) => { const [x, y] = B.at(R, clamp(s, 0, R.len - 0.1), l); return [x, y, this.top(x, y) + u]; }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), P = this.eye0 = {}; this.own = true; this.front = START; const roll = (v, to) => dt => { this.front = Math.min(to, this.front + v * dt); };
    const lid = L[0], lk = [lid.x, lid.y, lid.z + 0.1], up = { z: 0 }, crest = (dt, sp) => { const D = this.dust; for (let i = 420 * dt * (this.LOW ? 0.4 : 1); i > Math.random(); i--) { const w = this.width(this.front), p = at(this.front - Math.random() * 1.2, (Math.random() * 2 - 1) * w, 0.3 + Math.random() * this.U.uBig.value), v = sp * (0.8 + Math.random() * 0.42), th = B.at(R, clamp(this.front, 0, R.len - 0.1))[2]; D.emit(p[0], p[2], -p[1], Math.cos(th) * v, 0.6 + Math.random() * 3.6, -Math.sin(th) * v, 0.35 + Math.random() * 0.35, 0.06, 0.3, 0.8, 0.95, 0.97, 0.6, 0.2); } };
    const surge = (v, to) => dt => { roll(v, to)(dt); if (this.front < to) crest(dt, v); };
    this.show([
      { T: 2.15, go: () => { this.front = START - 1; this.U.uBig.value = 0.05; this.sfx.rumble && this.sfx.rumble(1); }, each: (dt, t) => { const T = 1.35; lid.shake = t < T ? 0.3 + 1.1 * t / T : 0; if (t < T) { this.shake(0.12 + 0.3 * t / T); if (Math.random() < dt * 16) this.sfx.clack(4); } else { if (!lid.out) { this.front = lid.s + 0.5; this.blow(lid, 27); this.shake(1.4); } } }, cam: (k, t) => { const p = at(lid.s + 1.75 + 0.35 * k, 0.45, 0.95 - 0.35 * k), z = lid.fly ? lid.fly.z : lid.z; lk[2] += (Math.max(lid.z + 0.05, z - 0.8) - lk[2]) * 0.2; return [p, [lid.x, lid.y, lk[2]], 64]; } },
      { T: 1.9, go: () => { const f = lid.fly; if (f) { f.x = lid.x; f.y = lid.y; f.z = lid.z + 5; f.vz = 21; f.vx *= 0.25; f.vy *= 0.25; f.n = 0; f.rest = false; } lid.surge = 1; up.z = lid.z + 20.3; this.U.uBig.value = 1.1; }, each: dt => { this.front += 16 * dt; }, cam: k => { const f = lid.fly || lid, q = at(lid.s + 0.4, 0.1); return [[q[0] + (f.x - lid.x) * 0.8, q[1] + (f.y - lid.y) * 0.8, up.z], [lid.x + (f.x - lid.x) * 0.5, lid.y + (f.y - lid.y) * 0.5, lid.z], 60]; } },
      { T: 2.9, go: () => { this.front = 219; this.blow(L[1]); }, each: surge(27, 306), cam: (k, t) => { const f = this.front; return [at(f + 4.6 - 1.5 * k, 0.5 * Math.sin(t * 2), 0.5 + 0.35 * k), at(f - 5, 0, 1.3), 74]; } },
      { T: 2.7, go: () => { this.front = 516; this.dark = true; for (const l of L) if (l.s > 516) { l.fly = null; l.out = 0; l.h = 0; } }, each: (dt, t) => { surge(15.5, 556)(dt); if (this.front > 520.6) this.dark = false; }, cam: (k, t) => [at(557.5 - 1.5 * k, 0.4, 0.6 + 0.6 * k), at(538, 0, 1.2 + 1.9 * Math.sin(Math.PI * Math.min(1, k * 1.1))), 56] },
      { T: 4.8, title: 'El Vicachá', sub: 'They put her in a pipe. When it rains at night, she takes the street back.', go: () => { this.front = 462; this.dark = false; const l = L[JET]; this.blow(l); Object.assign(l.fly, { x: l.x, y: l.y, z: l.z + 0.2, vz: 14.5, n: 0, on: false }); l.surge = 0.75; }, each: roll(30, 476), cam: (k, t) => { const l = L[JET], z = l.z + Math.min(UP, l.fly ? Math.max(0.8, l.fly.z - l.z) : 0.8), a = this.side + 0.45 * k, d = 5.4 - 1.3 * k; return [[l.x + Math.cos(a) * d, l.y + Math.sin(a) * d, l.z + 2.2 + 0.9 * k], [l.x, l.y, l.z + (z - l.z) * 0.92], 58]; } },
    ], () => { this.own = this.dark = false; lid.shake = 0; this.U.uBig.value = 0.38; this.front = Math.max(this.front, L[JET].s + 10); for (const l of L) if (l.s < this.front) { this.blow(l, l.out ? 0 : 6); } this.saw(); });
  }
  get side() { if (this.sd !== undefined) return this.sd; const l = this.lids[JET]; let b = 0, bd = -1; for (let i = 0; i < 24; i++) { const a = i * TAU / 24; let m = 1; while (m < 12 && !this.barrio.solid(l.x + Math.cos(a) * m, l.y + Math.sin(a) * m) && !this.barrio.solid(l.x + Math.cos(a + 0.5) * m, l.y + Math.sin(a + 0.5) * m)) m += 0.4; if (m > bd) { bd = m; b = a; } } return this.sd = b; }
  fishStep(dt) {
    const S = this.S, q = this.run ? this.at0 ?? this.near : null; for (const f of this.fish) {
      if (f.T < 0) { f.T += dt; f.m.visible = false; if (f.T >= 0) { if (q == null || q > this.front) { f.T = -0.5 - Math.random(); continue; } f.s = clamp(q + 2 + Math.random() * 24 - (Math.abs(S.v) < 2 ? 12 : 0), 3, this.len - 6); if (f.s > this.front) { f.T = -0.6; continue; } f.l = (Math.random() - 0.5) * 1.2 * this.width(f.s); f.h = 0.9 + Math.random() * 1.1; f.d = 0.75 + f.h * 0.22; f.v = 3 + Math.random() * 3; f.got = false; this.splash(f, 0); } continue; }
      f.T += dt; const k = f.T / f.d; if (k >= 1 || f.got) { if (!f.got) this.splash(f, 1); f.m.visible = false; f.T = -0.3 - Math.random() * 2.2; continue; }
      const [x, y, th] = this.barrio.at(this.R, f.s + f.v * f.T, f.l), z = this.top(x, y) + 0.05 + f.h * 4 * k * (1 - k), m = f.m; m.visible = true; m.position.set(x, z, -y); m.rotation.set(0, th, Math.atan2(f.h * 4 * (1 - 2 * k) / f.d, f.v), 'YXZ'); m.scale.setScalar(1.15); if (Math.random() < dt * 14) this.sparks.emit(x, z, -y, 0, 0, 0, 0.5, 0.05, 0.01, 1.5, 0.95, 0.35, 0.7, 0.4);
      if (S.air && S.bailT <= 0 && Math.hypot(x - S.x, y - S.y) < 1.05 && z - S.z > -0.5 && z - S.z < 1.9) { f.got = true; this.comboAdd('Pez de luz', 150); this.sfx.clean(); this.barrio.find('pez'); for (let i = 0; i < 18; i++) { const a = Math.random() * TAU, b = 1 + Math.random() * 2.4; this.sparks.emit(x, z, -y, Math.cos(a) * b, Math.random() * 3, Math.sin(a) * b, 0.7, 0.07, 0.01, 2, 1.3, 0.5, 1, 0.6); } }
    }
  }
  splash(f, end) { const [x, y] = this.barrio.at(this.R, f.s + (end ? f.v * f.d : 0), f.l), z = this.top(x, y) + 0.1; if (Math.hypot(x - this.S.x, y - this.S.y) > 26) return; for (let i = 0; i < 7; i++) { const a = Math.random() * TAU; this.sparks.emit(x, z, -y, Math.cos(a) * 0.9, 1.2 + Math.random() * 1.6, Math.sin(a) * 0.9, 0.5, 0.06, 0.02, 0.4, 1.1, 0.95, 0.7, 0.3); } }

  muleInit() {
    const W = ROUND, n = W.length, C = []; for (let i = 0; i < n; i++) { const p = [-1, 0, 1, 2].map(q => W[(i + q + n) % n]); for (let t = 0; t < 1; t += 0.01) C.push([0, 1].map(q => 0.5 * (2 * p[1][q] + (p[2][q] - p[0][q]) * t + (2 * p[0][q] - 5 * p[1][q] + 4 * p[2][q] - p[3][q]) * t * t + (3 * p[1][q] - p[0][q] - 3 * p[2][q] + p[3][q]) * t * t * t))); } C.push(C[0]);
    const ds = 0.5, X = []; let run = 0; for (let i = 0; i + 1 < C.length; i++) { const [ax, ay] = C[i], [bx, by] = C[i + 1], l = Math.hypot(bx - ax, by - ay); while (run <= l) { X.push([ax + (bx - ax) * run / l, ay + (by - ay) * run / l]); run += ds; } run -= l; }
    const N = X.length, floor = X.map(([x, y]) => { let z = -1e9; for (const [i, j] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) { const g = this.ground(x + i, y + j), h = this.H(x + i, y + j); z = Math.max(z, g.roof < 0 && this.barrio.solid(x + i, y + j) ? h + 4.4 : g.z); } return z; }), raw = floor.map((z, i) => Math.max(...[-2, -1, 0, 1, 2].map(q => floor[(i + q + N) % N])));
    let Z = raw.slice(); const K = 0.95 * ds; for (let i = 1; i < 2 * N; i++) Z[i % N] = Math.max(Z[i % N], Z[(i - 1) % N] - K); for (let i = 2 * N - 1; i > 0; i--) Z[(i - 1) % N] = Math.max(Z[(i - 1) % N], Z[i % N] - K); for (let k = 0; k < 9; k++) Z = Z.map((z, i) => Math.max(raw[i], (Z[(i - 1 + N) % N] + 2 * z + Z[(i + 1) % N]) / 4));
    this.path = { X, Z, floor, N, ds, len: N * ds };
    const D = '#4a3426', E = '#3a281d', P = '#b59a80', K0 = '#1c1512', mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), mesh = g => { const m = new THREE.Mesh(mergeGeometries(g), mat); m.castShadow = m.receiveShadow = true; return m; }, g = new THREE.Group(), body = new THREE.Group(), cyl = (a, b, h, x, y, z, c, rx = 0, rz = 0) => paint(new THREE.CylinderGeometry(a, b, h, 10).rotateX(rx).rotateZ(rz).translate(x, y, z), c);
    body.add(mesh([ball(0.62, 0.27, 0.22, 0, 0.02, 0, D), ball(0.3, 0.29, 0.235, 0.36, 0.03, 0, D), ball(0.32, 0.3, 0.24, -0.38, 0.05, 0, D), ball(0.45, 0.16, 0.19, 0, -0.1, 0, '#5b4231'), ball(0.34, 0.05, 0.25, -0.03, 0.3, 0, '#8a3f2c'), cyl(0.028, 0.028, 0.5, 0.16, 0.43, 0.09, '#7a5634', 0.45), cyl(0.028, 0.028, 0.5, 0.16, 0.43, -0.09, '#7a5634', -0.45), cyl(0.028, 0.028, 0.5, -0.24, 0.43, 0.09, '#7a5634', 0.45), cyl(0.028, 0.028, 0.5, -0.24, 0.43, -0.09, '#7a5634', -0.45), cyl(0.03, 0.03, 0.52, -0.04, 0.36, 0.17, '#8a6238', 0, Math.PI / 2), cyl(0.03, 0.03, 0.52, -0.04, 0.36, -0.17, '#8a6238', 0, Math.PI / 2), cyl(0.245, 0.245, 0.05, -0.04, 0.0, 0, '#c9a86a', 0, Math.PI / 2)]));
    const neck = new THREE.Group(); neck.position.set(0.52, 0.12, 0); neck.add(mesh([cyl(0.12, 0.19, 0.62, 0.17, 0.22, 0, D, 0, -0.66), ball(0.17, 0.12, 0.1, 0.42, 0.47, 0, D, -0.5), ball(0.17, 0.085, 0.08, 0.57, 0.36, 0, D, -0.62), ball(0.09, 0.075, 0.075, 0.67, 0.29, 0, P, -0.62), ball(0.02, 0.022, 0.012, 0.47, 0.5, 0.093, K0), ball(0.02, 0.022, 0.012, 0.47, 0.5, -0.093, K0), ball(0.032, 0.15, 0.045, 0.31, 0.7, 0.075, E, 0.25), ball(0.032, 0.15, 0.045, 0.31, 0.7, -0.075, E, 0.25), ball(0.24, 0.05, 0.028, 0.1, 0.36, 0, K0, 0.9), cyl(0.1, 0.1, 0.018, 0.55, 0.37, 0, '#c9a86a', 0, 0.95)])); body.add(neck);
    const tail = new THREE.Group(); tail.position.set(-0.68, 0.18, 0); tail.add(mesh([cyl(0.022, 0.035, 0.34, -0.15, -0.05, 0, E, 0, Math.PI / 2 - 0.3), ball(0.3, 0.055, 0.055, -0.55, -0.2, 0, K0, 0.32)])); body.add(tail);
    const legs = [[0.4, -0.13], [0.4, 0.13], [-0.45, -0.14], [-0.45, 0.14]].map(([x, z], i) => { const hind = i > 1, l = new THREE.Group(), k = new THREE.Group(); l.position.set(x, -0.08, z); l.add(mesh([cyl(0.105, 0.06, 0.46, 0, -0.2, 0, D), ball(0.13, 0.19, 0.095, 0, -0.03, 0, D)])); k.position.y = -0.42; k.add(mesh([cyl(0.05, 0.036, 0.4, 0, -0.19, 0, E), ball(0.052, 0.055, 0.052, 0, 0, 0, E), cyl(0.05, 0.066, 0.08, 0.01, -0.42, 0, K0), cyl(0.07, 0.07, 0.02, 0.01, -0.465, 0, '#aab0b6')])); l.add(k); body.add(l); return l; });
    body.position.y = 0.97; g.add(body); g.visible = false; this.group.add(g); this.mule = { g, body, neck, tail, legs, m: 0, v: 0, ph: 0, x: X[0][0], y: X[0][1], z: Z[0], th: 0, out: false, hoof: 0, h0: 0.97 };
  }
  onPath(m) { const p = this.path, i = ((m % p.len) + p.len) % p.len / p.ds, a = Math.floor(i) % p.N, b = (a + 1) % p.N, c = (a + 2) % p.N, t = i - Math.floor(i), th0 = Math.atan2(p.X[b][1] - p.X[a][1], p.X[b][0] - p.X[a][0]), th1 = Math.atan2(p.X[c][1] - p.X[b][1], p.X[c][0] - p.X[b][0]); return [lerp(p.X[a][0], p.X[b][0], t), lerp(p.X[a][1], p.X[b][1], t), lerp(p.Z[a], p.Z[b], t), th0 + wrap(th1 - th0) * t, (p.Z[b] - p.Z[a]) / p.ds, p.floor[a]]; }
  tail(l) { const p = this.onPath(this.mule.m - 2.15); return [p[0] - Math.sin(p[3]) * l, p[1] + Math.cos(p[3]) * l, p[2], p[3], p[4]]; }
  canHold(S) { const M = this.mule; if (!M.out || S.v < 2 || this.t < (this.rest || 0)) return false; const dx = S.x - M.x, dy = S.y - M.y, f = dx * Math.cos(M.th) + dy * Math.sin(M.th), l = -dx * Math.sin(M.th) + dy * Math.cos(M.th); return f > -3.3 && f < -0.7 && Math.abs(l) < 1.25 && Math.abs(S.z - 0.1 - M.z) < 1.6 && Math.abs(wrap(S.th - M.th)) < 1.25 ? { l } : false; }
  letGo() { this.rest = this.t + 1.4; }
  muleMove(dt) {      // 120 times a second, so that whoever holds on moves smoothly
    const M = this.mule, S = this.S; if (!M.out) return; const held = S.skitch && S.skitch.mule, D = Math.hypot(M.x - S.x, M.y - S.y), p0 = this.onPath(M.m + 1), want = (held ? 12.2 : D < 9 ? 8.9 : 8.1) * (1 - 0.24 * clamp(p0[4], 0, 1)); M.v += (want - M.v) * Math.min(1, dt * 2.2); M.m += M.v * dt; const p = this.onPath(M.m); [M.x, M.y, M.z, M.th, M.slope, M.floor] = p;
  }
  muleStep(dt, playing) {
    const M = this.mule, S = this.S, want = this.night() && this.free('mula'); if (want && !M.out) { M.out = true; M.v = 8; M.m = this.farFrom(S); } if (!want && M.out && !(S.skitch && S.skitch.mule)) M.out = false; const D = M.show ? 8 : Math.hypot(M.x - S.x, M.y - S.y); M.g.visible = M.out && D < 130; if (!M.g.visible) return;
    if (!playing) this.muleMove(dt); M.ph += dt * M.v * 0.2; const fly = M.z - M.floor > 0.45, sw = p => Math.sin(TAU * (M.ph + p)), G = M.g; G.position.set(M.x, M.z, -M.y); G.rotation.set(0, M.th, Math.atan(M.slope || 0) * 0.85, 'YXZ'); M.body.position.y = M.h0 + 0.08 * Math.abs(sw(0.1)); M.body.rotation.z = 0.12 * sw(0.05) + (fly ? 0.1 : 0);
    const ph = [0, 0.1, 0.5, 0.6]; M.legs.forEach((l, i) => { const hind = i > 1, s = sw(ph[i]), c = Math.sin(TAU * (M.ph + ph[i]) + 1.4); l.rotation.z = (fly ? (hind ? -0.75 : 0.85) + 0.15 * s : 0.78 * s) - M.body.rotation.z; l.children[1].rotation.z = fly ? (hind ? 0.5 : -1.1) : (hind ? 0.28 : -0.1) - 0.95 * Math.max(0, c) * (hind ? -0.8 : 1); });
    const held = S.skitch && S.skitch.mule; M.neck.rotation.z = -0.14 + 0.13 * sw(0.3); M.tail.rotation.z = held ? 0.12 : -0.15 + 0.25 * sw(0.2); M.tail.rotation.y = held ? clamp(-S.skitch.l * 0.45, -0.6, 0.6) : 0.3 * Math.sin(this.t * 3);
    const beat = Math.floor(M.ph * 4); if (beat !== M.hoof) { M.hoof = beat; if (!fly && D < 60) { const i = ((beat % 4) + 4) % 4; this.sfx.hoof(Math.pow(1 - D / 60, 1.7) * (playing ? 1 : 0.3), i); if (D < 45) for (let n = 0; n < (this.LOW ? 4 : 8); n++) { const f = i > 1 ? -0.5 : 0.45, a = (Math.random() - 0.5) * 2.4 + Math.PI; const c = Math.cos(M.th + a), s = Math.sin(M.th + a), v = 1 + Math.random() * 3.2; this.sparks.emit(M.x + Math.cos(M.th) * f, M.z + 0.04, -(M.y + Math.sin(M.th) * f), c * v, 0.6 + Math.random() * 2.2, -s * v, 0.22 + Math.random() * 0.25, 0.035, 0.01, 3.2, 1.7, 0.5, 1, 0.5); } } }
    if (playing && !this.heard && D < 38 && !this.busy() && !S.grind && !S.air && S.bailT <= 0) { this.heard = true; if (this.tale && this.tale()) return; this.flash('Hooves', false, 'Somebody’s mule is out. Get behind her and take her tail'); }
  }
  farFrom(S) { let b = 0, bd = -1; for (let m = 0; m < this.path.len; m += 10) { const p = this.onPath(m), d = Math.hypot(p[0] - S.x, p[1] - S.y); if (d > bd) { bd = d; b = m; } } return b; }

  update(dt, playing, call = null) {
    this.t += dt; const S = this.S; if (this.bx === undefined) { const X = this.R.p.map(p => p[0]), Y = this.R.p.map(p => p[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y); this.bx = (a + b) / 2; this.by = (c + d) / 2; this.hx = (b - a) / 2 + 6; this.hy = (d - c) / 2 + 6; }
    const want = this.rise(dt, playing, call); if (this.run) { const f = this.front; if (!this.own) this.front = Math.min(this.len + 9, this.front + dt * 42); this.k += ((want ? 1 : 0) - this.k) * Math.min(1, dt * (want ? 4 : 1.1)); if (!want && this.k < 0.03) { this.run = false; this.sung.clear(); }
      const [b, d] = this.barrio.along(this.R, S.x, S.y); this.near = d < 30 ? b : null; if (playing && f < b && this.front >= b && d < 30) { this.sfx.gush(1); this.life.cheer(S.x, S.y, 40); } this.sfx.river(playing ? this.k * Math.pow(clamp(1 - Math.max(0, d - 2) / 26), 1.5) * (this.front > b ? 1 : 0.2) : 0); } else { this.near = null; this.sfx.river(0); }
    this.water.visible = this.run; this.U.uT.value = this.t; this.U.uFront.value = this.front; this.U.uK.value = this.k; this.light(this.run && !this.dark && this.k > 0.4 && (this.own || this.front > (this.near ?? this.len * 0.6)));
    this.lidStep(dt, playing, call); this.fishStep(dt); this.muleStep(dt, playing);
    if (this.riv && playing) { const q = this.at0; if (q !== null && Math.abs(S.v) > 4) for (const l of [-1, 1]) if (Math.random() < dt * (this.LOW ? 16 : 34)) { const [x, y, th] = [S.x - Math.sin(S.th) * l * 0.16 - Math.cos(S.th) * 0.3, S.y + Math.cos(S.th) * l * 0.16 - Math.sin(S.th) * 0.3, S.th + l * 1.2 + Math.PI], v = 0.8 + Math.random() * 1.6; this.sparks.emit(x, S.z - 0.04, -y, Math.cos(th) * v + Math.cos(S.th) * S.v * 0.5, 0.9 + Math.random() * 1.5, -Math.sin(th) * v - Math.sin(S.th) * S.v * 0.5, 0.45, 0.06, 0.02, 0.4, 1.05, 0.95, 0.65, 0.4); } if (this.riv.m > 200) this.barrio.find('vicacha'); }
  }
  light(on) {
    if (on && this.riverC !== RIVER.c) { this.riverC = RIVER.c; if (this.lampB) this.lampB.dispose(); this.lampB = null; this.lit = false; }      // another look has another light in the water
    if (on === !!this.lit) return; this.lit = on; if (on && !this.lampB) { if (!this.lampA) this.lampA = LAMP.tLamp.value; const c = RIVER.c || [0.05, 0.62, 0.58], R = RIVER.c ? 12 : 8.5, k = RIVER.c ? 0.5 : 0.95, r = LAMP.uLampR.value, L = []; for (let s = 4; s < this.len; s += 4.5) { const [x, y] = this.barrio.at(this.R, s); L.push({ x, y, r: R, k, c }); } this.lampB = bakeLamps(this.lights.concat(L), this.rings, [r.x, r.y, r.x + r.z, r.y + r.w], this.LOW ? 1 : 2); if (RIVER.c) { const P = []; for (let s = 2; s < this.len; s += 2) { const [x, y] = this.barrio.at(this.R, s); P.push([x, y, this.top(x, y)]); } this.lampB = riverLevel(this.lampB, P, R, [r.x, r.y, r.x + r.z, r.y + r.w]); } }
    if (this.lampA) LAMP.tLamp.value = on ? this.lampB : this.lampA;
  }
}
