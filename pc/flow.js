import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { ik } from './body.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q4 = () => new THREE.Quaternion(), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), UP = V3(0, 1, 0);
const tA = V3(), tB = V3(), tC = V3(), tD = V3(), qA = Q4(), qB = Q4(), qI = Q4(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4();
const PARTS = { hip: { w: 9, z: 0.5, m: 0.5, max: 0.24, f: 0.8 }, chest: { w: 10, z: 0.42, m: 0.22, max: 0.13, f: 0.65 }, head: { w: 13, z: 0.5, m: 0.12, max: 0.05, f: 0.7 }, aF: { w: 9.5, z: 0.36, m: 0.55, max: 0.26, f: 0.5 }, aB: { w: 8.2, z: 0.34, m: 0.6, max: 0.28, f: 0.5 } };

export class Flow {
  constructor({ G = 9.81 } = {}) {
    this.on = false; this.loose = 0.85; this.cloth = true; this.mask = { value: 0 }; this.G = G; this.P = { shutter: 0.017, body: 1, cloth: 1, cam: 1, ao: 0.75 };      // shutter: how long the picture stays open, in seconds
    this.sp = {}; for (const n in PARTS) this.sp[n] = { x: V3(), v: V3(), t: V3() }; this.fresh = true; this.pos = V3(); this.vel = V3(); this.t = 0; this.tw = 0; this.look = 0; this.car = 0; this.air = false; this.dt = 1 / 60;
    this.cam = { lead: 0, roll: 0, ms: 0, back: 0, dy: 0, dyV: 0, was: null, side: 0, sideV: 0, near: 1, hand: 0, flew: 0 }; this.wind = { uWind: { value: V3() }, uAir: { value: 0 }, uFT: { value: 0 } }; this.worn = new Map(); this.blur = null;
  }

  body(dt, r, S, playing) {
    const b = r.body, J = b.J, root = b.root; this.dt = dt || this.dt; if (!(dt > 0)) return; if (b.model !== this.model) { this.model = b.model; this.undress(); this.dress(r); } this.mask.value = this.on ? 1 : 0; this.t += dt; const u = this.wind; u.uFT.value += dt;
    root.updateWorldMatrix(true, false); root.matrixWorld.decompose(tA, qA, tB); const size = tB.x; qI.copy(qA).invert();
    const far = this.pos.distanceTo(tA) > 1.6; tC.subVectors(tA, this.pos).divideScalar(dt); this.pos.copy(tA); if (far) { this.fresh = true; tC.set(0, 0, 0); }
    { const v = tC.length(), k = 1 - Math.exp(-6 * dt); tD.copy(tC).multiplyScalar(-1).applyQuaternion(qI); if (!this.fresh) u.uWind.value.lerp(tD, k); u.uAir.value += (clamp(v / 9, 0, 1.5) * this.P.cloth * (this.on ? 1 : 0.75) - u.uAir.value) * k; }
    if (!(this.on || this.loose) || r.rag || S.bailT > 0 || r.hs > 0 || r.getUp || S.hook || S.hang || S.tag || S.climb > 0 || (S.manual && S.manual.flat)) { this.fresh = true; this.vel.copy(tC); return; }
    const foot = !!S.foot, K = this.P.body * (this.on ? 1 : this.loose) * (playing ? 1 : 0.35) * (foot ? 0.5 : 1), hold = S.grab || S.plant || S.skitch || S.toss || r.cheer > 0, sp = this.sp, h = dt / 3;
    tD.subVectors(tC, this.vel); this.vel.copy(tC); if (S.air || S.fair) tD.y += this.G * dt; const pop = S.air && !this.air; this.air = !!(S.air || S.fair); if (pop && tD.y > 0) tD.y = 0; tD.clampLength(0, 6); if (Math.abs(tD.y) < 0.25) tD.y = 0;
    const L = {}; for (const s of 'FB') { L['k' + s] = J['h' + s].distanceTo(J['k' + s]); L['f' + s] = J['k' + s].distanceTo(J['f' + s]); L['e' + s] = J['s' + s].distanceTo(J['e' + s]); L['a' + s] = J['e' + s].distanceTo(J['a' + s]); }
    const hint = (a, m, z) => { const d = V3().subVectors(z, a), e = V3().subVectors(m, a), l = d.lengthSq(); if (l > 1e-8) e.addScaledVector(d, -e.dot(d) / l); return e.lengthSq() > 1e-8 ? e.normalize() : e.set(0, 0, 1); };
    const HK = { F: hint(J.hF, J.kF, J.fF), B: hint(J.hB, J.kB, J.fB) }, HE = { F: hint(J.sF, J.eF, J.aF), B: hint(J.sB, J.eB, J.aB) };
    const from = { hip: null, chest: J.hip, head: J.chest, aF: J.sF, aB: J.sB }, off = {};
    for (const n in PARTS) {
      const q = sp[n], p = PARTS[n], T = off[n] = V3().copy(J[n]); if (from[n]) T.sub(from[n]); tA.copy(T).multiplyScalar(size).applyQuaternion(qA);      // in the directions of the street, from the joint it hangs on
      if (this.fresh) { q.x.copy(tA); q.v.set(0, 0, 0); q.t.copy(tA); }
      tB.subVectors(tA, q.t).divideScalar(dt); q.t.copy(tA); q.v.addScaledVector(tD, -p.m); if (pop) q.v.y += n === 'hip' ? 0.9 : n[0] === 'a' ? 2.6 : 0.3;      // off the ground: the body stretches, the arms go up
      for (let i = 0; i < 3; i++) { q.v.x += (p.w * p.w * (tA.x - q.x.x) - 2 * p.z * p.w * (q.v.x - p.f * tB.x)) * h; q.v.y += (p.w * p.w * (tA.y - q.x.y) - 2 * p.z * p.w * (q.v.y - p.f * tB.y)) * h; q.v.z += (p.w * p.w * (tA.z - q.x.z) - 2 * p.z * p.w * (q.v.z - p.f * tB.z)) * h; q.x.addScaledVector(q.v, h); }
      tB.subVectors(q.x, tA); if (tB.length() > p.max) { tB.setLength(p.max); q.x.copy(tA).add(tB); q.v.multiplyScalar(0.8); } off[n].copy(tB).applyQuaternion(qI).multiplyScalar(K / size);
    }
    this.fresh = false;
    const turn = S.air || foot || S.grind || S.wall ? 0 : clamp(S.turnV / 2.4, -1.2, 1.2) * clamp(Math.abs(S.v) / 6), e = a => 1 - Math.exp(-a * dt); this.look += (turn * 0.55 - this.look) * e(11); this.tw += (turn * 0.34 - this.tw) * e(5.5); this.car += (turn - this.car) * e(6);
    const c = this.car * K * (this.on ? 1.55 : 1), ab = Math.abs(c), t = this.t, go = clamp(Math.abs(S.v) / 6) * (S.air || foot ? 0 : 1) * K;
    if (!foot) { off.hip.z -= 0.075 * c; off.hip.y -= 0.075 * ab + go * (0.018 + 0.02 * Math.sin(t * 1.9)); off.hip.x += go * 0.018 * Math.sin(t * 1.23 + 1); off.chest.z -= 0.05 * c; off.chest.x += go * 0.02 * Math.sin(t * 1.23 + 0.2); if (!hold) { off.aF.y += go * 0.03 * Math.sin(t * 1.7 + 2) + 0.05 * ab; off.aB.y += go * 0.04 * Math.sin(t * 1.37) + 0.07 * ab; } } else { off.hip.set(0, 0, 0); }
    if (hold) { off.aF.set(0, 0, 0); off.aB.set(0, 0, 0); }
    const hip0 = tA.copy(J.hip).clone(), ch0 = J.chest.clone(), was = tB.subVectors(ch0, hip0).normalize().clone(); J.hip.add(off.hip); const legs = [];
    for (const s of 'FB') { J['h' + s].add(off.hip); legs.push(s); }
    const chest = J.chest.clone().add(off.hip).add(off.chest), now = tC.subVectors(chest, J.hip).normalize(); qB.setFromUnitVectors(was, now); qA.setFromAxisAngle(now, this.tw * K); qB.premultiply(qA);
    for (const n of ['sF', 'sB', 'eF', 'eB', 'head']) J[n].sub(ch0).applyQuaternion(qB).add(chest); for (const s of 'FB') { if (!hold) J['a' + s].sub(ch0).applyQuaternion(qB).add(chest).add(off['a' + s]); J['arm' + s].applyQuaternion(qB); HE[s].applyQuaternion(qB); }
    J.chest.copy(chest); J.sideways.applyQuaternion(qB).normalize(); J.head.add(off.head); if (J.wrF) for (const s of 'FB') { /* the hand turns with its forearm by itself */ }
    qA.setFromAxisAngle(UP, this.look * K); J.headQ.premultiply(qA);
    let over = 0; for (const s of legs) { const H = J['h' + s], f = J['f' + s], len = (L['k' + s] + L['f' + s]) * 0.996, dx = H.x - f.x, dz = H.z - f.z; over = Math.max(over, H.y - f.y - Math.sqrt(Math.max(0, len * len - dx * dx - dz * dz))); }
    if (over > 0) for (const n of ['hip', 'hF', 'hB', 'chest', 'head', 'sF', 'sB', 'eF', 'eB', ...(hold ? [] : ['aF', 'aB'])]) J[n].y -= over;
    for (const s of legs) { ik(J['h' + s], J['f' + s], L['k' + s], L['f' + s], HK[s], J['k' + s]); ik(J['s' + s], J['a' + s], L['e' + s], L['a' + s], HE[s], J['e' + s]); }
    b.write();
  }

  dress(r) {
    if (!this.on && !this.cloth) return this.undress(); const names = r.body.bones.map(b => b.name), W = names.map(n => ({ chest: 1, spine: 1, hip: 0.75, thF: 0.55, thB: 0.55, shF: 0.7, shB: 0.7, uaF: 0.4, uaB: 0.4, faF: 0.22, faB: 0.22, clF: 0.7, clB: 0.7, axF: 0.7, axB: 0.7 })[n] || 0);
    r.group.traverse(o => {
      if (!o.isMesh || !o.material || Array.isArray(o.material) || o.material.userData.flow || o.material.transparent) return; const src = o.material, cloth = o.isSkinnedMesh && o !== r.body.mesh, m = src.clone(), u = this.wind;
      if (cloth && !o.geometry.attributes.aCloth) { const I = o.geometry.attributes.skinIndex, K = o.geometry.attributes.skinWeight, n = I.count, a = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 4; k++) s += W[I.getComponent(i, k)] * K.getComponent(i, k); a[i] = s; } o.geometry.setAttribute('aCloth', new THREE.BufferAttribute(a, 1)); }
      m.userData.flow = true; m.onBeforeCompile = (s, R) => { if (src.onBeforeCompile) src.onBeforeCompile.call(m, s, R);
        s.uniforms.uMask = this.mask; s.fragmentShader = 'uniform float uMask;\n' + s.fragmentShader.replace(/\}\s*$/, '  if (uMask > 0.5) gl_FragColor.a = 0.0;\n}'); if (!cloth) return; Object.assign(s.uniforms, u);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCloth; uniform vec3 uWind; uniform float uAir, uFT;').replace('#include <skinning_vertex>', `#include <skinning_vertex>
  if (uAir > 0.01 && aCloth > 0.01) { vec3 wd = normalize(uWind + vec3(1e-4)); vec3 nn = normalize(objectNormal); float lee = dot(nn, wd), s = dot(transformed, wd), y = transformed.y;
    float a = s * 34.0 - uFT * 21.0 + y * 13.0, b = s * 15.0 - uFT * 12.0 + y * 7.0 + transformed.x * 5.0, wave = sin(a) * 0.45 + sin(b), k = aCloth * uAir;
    transformed += nn * k * (0.034 * smoothstep(-0.1, 0.95, lee) * (0.8 + 0.2 * sin(uFT * 8.0 + y * 6.0)) - 0.007 * smoothstep(0.2, 1.0, -lee) + 0.0075 * wave * (0.35 + 0.65 * smoothstep(-0.7, 0.5, lee)));
    #ifndef FLAT_SHADED
    vNormal = normalize(normalMatrix * normalize(nn - wd * k * 0.0075 * (cos(a) * 15.3 + cos(b) * 15.0) - vec3(0.0, 1.0, 0.0) * k * 0.0075 * (cos(a) * 5.8 + cos(b) * 7.0)));
    #endif
  }`); };
      m.customProgramCacheKey = () => src.customProgramCacheKey() + (cloth ? '|flow-cloth' : '|flow'); this.worn.set(o, { src, m }); o.material = m;
    });
  }
  undress() { for (const [o, q] of this.worn) { if (o.material === q.m) o.material = q.src; q.m.dispose(); } this.worn.clear(); }

  camera(dt, camera, S, { yaw, moving, look, high = 0, fall = 9.81, clear, steer = 1 }) {
    const c = this.cam, k = a => 1 - Math.exp(-a * dt), K = this.P.cam, t = this.t, ground = !(S.air || S.foot || S.grind || S.vert || S.wall), lat = ground ? S.v * S.turnV : 0, v = clamp(moving / 9, 0, 1.4);
    const near = clamp((camera.position.distanceTo(look) - 2.2) / 2.2);      // close to a wall there is no room for any of this
    c.lead += (clamp((ground ? S.turnV : S.air ? S.turnV * 0.3 : 0) * 0.17, -0.34, 0.34) * steer * near - c.lead) * k(4.2); c.roll += (clamp(lat * 0.0052, -0.105, 0.105) - c.roll) * k(3.6); c.ms += (moving - c.ms) * k(0.9); c.back += (clamp((moving - c.ms) * 0.2, -0.45, 0.7) * near - c.back) * k(4);
    { const want = S.air ? -clamp((S.vz || 0) * 0.05 + 0.12, 0, 0.42) : 0; c.dyV += (90 * (want - c.dy) - 13 * c.dyV) * dt; c.dy += c.dyV * dt; }
    const P = camera.position, d = tA.subVectors(look, P), dist = d.length(), cx = Math.cos(yaw), cy = Math.sin(yaw); tB.copy(P);
    const nx = (Math.sin(t * 1.07) + 0.6 * Math.sin(t * 2.3 + 1)) * 0.013 * (0.35 + v), ny = (Math.sin(t * 1.31 + 2) + 0.5 * Math.sin(t * 2.9)) * 0.011 * (0.35 + v), jit = 0.0035 * v * v * (ground ? 1 : 0.3);
    P.x += (-cx * (c.back - 0.28) - cy * nx) * K; P.z += (cy * (c.back - 0.28) - cx * nx) * K; P.y += (c.dy - 0.1 * v + ny + Math.sin(t * 43) * jit) * K; if (clear && !clear(P)) P.copy(tB).setY(Math.max(tB.y, P.y));
    d.subVectors(look, tB).applyAxisAngle(UP, c.lead * K); look.copy(tB).add(d); look.y += (c.dy * 0.35 + 0.02 * Math.sin(t * 0.9)) * K;
    { tB.set(S.x, S.z + 0.45, -S.y); let need = 0; for (let q = 0; q <= 1.001; q += 0.125) { need = q; camera.lookAt(tC.lerpVectors(look, tB, q)); camera.updateMatrixWorld(); tD.copy(tB).applyMatrix4(camera.matrixWorldInverse); if (tD.z < -0.2) { tD.applyMatrix4(camera.projectionMatrix); if (Math.abs(tD.x) < 0.6 && tD.y > -0.66) break; } } c.keep = (c.keep || 0) + (need - (c.keep || 0)) * k(need > (c.keep || 0) ? 16 : 3); if (c.keep > 0.002) look.lerp(tB, c.keep); }
    { const up = !!S.air && !S.foot && !S.grind && !S.wall && !S.vert && !S.hook, g = fall, rem = up ? (S.vz + Math.sqrt(Math.max(0, S.vz * S.vz + 2 * g * Math.max(0, high)))) / g : 0; c.flew = up ? c.flew + dt : 0; if (!up) c.hand = 0;
      const o = tC.set(S.x, S.z + 0.55, -S.y), turn = (p, a, down) => { p.sub(o).applyAxisAngle(UP, a).add(o); p.y -= down; return p; }, SIDE = 0.95; tB.copy(P);
      if (up && !c.hand && c.flew < 0.4 && c.flew + rem > 1.05 && moving > 2.5) { c.hand = [1, -1].find(q => [1, 0.5].every(e => clear(turn(tD.copy(tB), SIDE * q * e, 0.3)))) || 0; if (!c.hand) c.flew = 9; }
      { const go = c.hand && rem > 0.44, w = go ? 8 : 9.5, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (let i = 0; i < n; i++) { c.sideV += (w * w * ((go ? c.hand : 0) - c.side) - 2 * w * c.sideV) * h; c.side += c.sideV * h; } } if (Math.abs(c.side) > 0.004) {      // a wall in the way: closer to him, in the same direction, so the picture grows and does not jump. Only when that is not enough it turns back
        const e = Math.abs(c.side) * K, put = q => { turn(P.copy(tB), SIDE * c.side * K, 0.5 * e); P.sub(o).multiplyScalar(q).add(o); }, free = q => { put(q); if (!clear(P)) return false; P.add(o).multiplyScalar(0.5); return clear(P); };
        let q = c.near; while (q > 0.42 && !free(q)) q -= 0.06; if (q <= 0.42) { c.sideV *= 0.5; c.side *= 0.93; q = 0.42; } c.near = q; put(q); if (!clear(P)) P.copy(tB); c.near += (1 - c.near) * k(2.5); look.lerp(o, 0.8 * e); turn(look, SIDE * c.side * K * (1 - 0.8 * e), 0); look.y += 0.12 * e;
      } else c.near = 1; }
    camera.lookAt(look); const roll = (c.roll + 0.006 * Math.sin(t * 0.77) + 0.003 * Math.sin(t * 37) * v * v * (ground ? 1 : 0.2)) * K; camera.rotateZ(roll + (this.tilt || 0)); return dist;
  }

  makeBlur(camera, r, composer) {
    const pass = this.blur = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uInv: { value: mA.clone() }, uPrev: { value: mA.clone() }, uBody: { value: mA.clone() }, uBoard: { value: mA.clone() }, uAt: { value: V3() }, uK: { value: 0 }, uAO: { value: 0 }, uPx: { value: new THREE.Vector2() } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse, tDepth; uniform mat4 uInv, uPrev, uBody, uBoard; uniform vec3 uAt; uniform float uK, uAO; uniform vec2 uPx; varying vec2 vUv;
vec3 at(vec2 q){ vec4 p = uInv * vec4(vec3(q, textureLod(tDepth, q, 0.0).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }      // seen from the camera, in the directions of the street
float corner(vec3 P, float j){ float d = length(P); if (d > 45.0 || uAO <= 0.0) return 1.0;      // darker where things meet: under kerbs, sills and shoes
  vec2 e = uPx * 1.5; vec3 dx = at(vUv + vec2(e.x, 0.0)) - P, dX = P - at(vUv - vec2(e.x, 0.0)), dy = at(vUv + vec2(0.0, e.y)) - P, dY = P - at(vUv - vec2(0.0, e.y)); vec3 n = normalize(cross(dot(dx, dx) < dot(dX, dX) ? dx : dX, dot(dy, dy) < dot(dY, dY) ? dy : dY)); if (dot(n, P) > 0.0) n = -n;
  float R = 0.55, r = clamp(R / d * 0.9, 0.004, 0.16), o = 0.0; const int M = 12; for (int i = 0; i < M; i++) { float a = (float(i) + j + 0.5) * 2.399963, l = sqrt((float(i) + 0.5 + j) / float(M)); vec2 q = vUv + vec2(cos(a) * uPx.x / uPx.y, sin(a)) * r * l; vec3 v = at(q) - P; float k = length(v); o += max(0.0, dot(n, v) / max(k, 1e-3) - 0.12) * smoothstep(R * 1.7, R * 0.5, k); }
  return 1.0 - uAO * clamp(o / float(M) * 2.1, 0.0, 0.8) * smoothstep(45.0, 25.0, d); }
void main(){ vec4 c = texture2D(tDiffuse, vUv); float me = 1.0 - clamp(c.a, 0.0, 1.0), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5; vec3 P = at(vUv); float ao = mix(corner(P, j), 1.0, 0.6 * me); if (uK <= 0.0) { gl_FragColor = vec4(c.rgb * ao, 1.0); return; }
  vec4 o = uPrev * (me > 0.5 ? (distance(P, uAt) < 0.42 ? uBoard : uBody) * vec4(P, 1.0) : vec4(P, 1.0));
  vec2 v = o.w > 0.0 ? (vUv - (o.xy / o.w * 0.5 + 0.5)) * uK : vec2(0.0); v *= mix(1.0, 0.3, me); float a = v.x * uPx.y / uPx.x, l = length(vec2(a, v.y)); if (l > 0.03) v *= (0.03 + 0.042 * (1.0 - exp(-(l - 0.03) / 0.042))) / l; float px = length(v / uPx);
  if (px < 0.8) { gl_FragColor = vec4(c.rgb * ao, 1.0); return; }
  float n = 1.0; vec3 s = min(c.rgb, vec3(12.0));
  const int N = 21; for (int i = 0; i < N; i++) { vec2 q = vUv + v * ((float(i) + 0.5 + j) / float(N) - 0.5); if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) continue; vec4 t = textureLod(tDiffuse, q, 0.0); float w = me > 0.5 ? 1.0 : smoothstep(0.6, 1.0, t.a); s += w * min(t.rgb, vec3(12.0)); n += w; }      // the skater never smears into the street
  gl_FragColor = vec4(s / n * ao, 1.0); }` });
    const me = this, V = new THREE.Matrix4(), VP = new THREE.Matrix4(), was = { VP: new THREE.Matrix4(), at: V3(), body: new THREE.Matrix4(), board: new THREE.Matrix4(), ok: false, dir: V3() }, draw = pass.render, at = V3(), dir = V3(), rel = (M, o, c) => { mB.copy(M); mB.elements[12] -= c.x; mB.elements[13] -= c.y; mB.elements[14] -= c.z; return o.copy(mB); };
    pass.render = function (R, wb, rb, ...o) {
      const u = this.uniforms; me.depth = rb.depthTexture; u.tDepth.value = rb.depthTexture; u.uPx.value.set(1 / rb.width, 1 / rb.height); camera.updateMatrixWorld(); at.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(dir);
      V.copy(camera.matrixWorldInverse); V.elements[12] = V.elements[13] = V.elements[14] = 0; VP.multiplyMatrices(camera.projectionMatrix, V); u.uInv.value.copy(VP).invert();      // everything measured from the camera: the map is 700 m from its zero point
      const G = r.group.matrixWorld, B = r.board.matrixWorld, cut = !was.ok || at.distanceTo(was.at) > 2.5 || dir.dot(was.dir) < 0.9; tA.subVectors(at, was.at); u.uPrev.value.copy(was.VP).multiply(mA.makeTranslation(tA.x, tA.y, tA.z));
      for (const [M, old, un] of [[G, was.body, u.uBody], [B, was.board, u.uBoard]]) { const N = rel(M, new THREE.Matrix4(), at), O = rel(old, new THREE.Matrix4(), at); un.value.copy(O).multiply(N.invert()); old.copy(M); }
      u.uAt.value.setFromMatrixPosition(B).sub(at); u.uAO.value = me.on ? me.P.ao : 0; u.uK.value = cut || !me.on || !(me.dt > 0) ? 0 : Math.min(2.2, me.P.shutter / me.dt); was.VP.copy(VP); was.at.copy(at); was.dir.copy(dir); was.ok = true; draw.call(this, R, out, rb, ...o); composer.readBuffer = out;
    };
    const out = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), all = composer.render; pass.needsSwap = false; pass.setSize = (w, h) => out.setSize(w, h); out.setSize(composer.renderTarget1.width, composer.renderTarget1.height);
    composer.render = function (...a) { all.apply(this, a); if (pass.enabled) { this.writeBuffer = this.renderTarget1; this.readBuffer = this.renderTarget2; } };
    pass.enabled = false; return pass;
  }
}
