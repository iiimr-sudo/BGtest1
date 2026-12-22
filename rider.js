import { PHONE } from './phone.js';
import * as THREE from 'three';
import { STYLE, Body, makeBoard, ik, ARM, LEG } from './body.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q4 = () => new THREE.Quaternion();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const PIV = 0.075, DECK = 0.095, SOLE = 0.05, TAU = Math.PI * 2, UP = V3(0, 1, 0), FX = V3(1, 0, 0);
export const SCALE = 0.86;
const ease = p => p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);

export function gait(p, A, lift, stance = 0.42) {
  p -= Math.floor(p);
  if (p < stance) { const q = p / stance; return [A * (1 - 2 * q), 0.0 + 0.03 * ss(0.75, 1, q), -0.22 * (1 - ss(0, 0.2, q)) + 0.55 * ss(0.7, 1, q)]; }
  const q = (p - stance) / (1 - stance); return [-A + 2 * A * ss(0, 1, q), 0.03 * (1 - q) + lift * Math.pow(Math.sin(Math.PI * Math.min(1, q * 1.02)), 1) * (1.25 - 0.5 * q), lerp(0.55, -0.22, ss(0.1, 0.85, q)) + 0.5 * Math.sin(Math.PI * q) * lift * 2];
}

export function solvePose(body, E, sp = 0, tiltQ = null) {
    const J = body.J, sx = body.shoulder, hip = J.hip.copy(E.hip); hip.y += clamp(sp, -0.42, 0.06);
    J.chest.copy(hip).add(tA.copy(E.lean).setLength(0.5)); J.chest.z += clamp(-sp * 0.35, 0, 0.12);
    const up = tB.subVectors(J.chest, hip).normalize(), side = J.sideways.set(Math.cos(E.tw), 0, -Math.sin(E.tw)); side.addScaledVector(up, -side.dot(up)).normalize();
    const fw = tC.crossVectors(side, up).normalize();
    J.hipQ.setFromAxisAngle(UP, E.hipTw); tE.set(E.lean.x, E.lean.y, E.lean.z).normalize(); qA.setFromUnitVectors(UP, tE); J.hipQ.premultiply(qB.identity().slerp(qA, 0.45));
    J.head.copy(J.chest).addScaledVector(up, 0.17).addScaledVector(UP, 0.02).addScaledVector(fw, 0.022);
    J.headQ.setFromAxisAngle(UP, E.look).multiply(qA.setFromAxisAngle(FX, E.nod + 0.05));
    for (const [s, n] of [[1, 'F'], [-1, 'B']]) {
      const sh = J['s' + n].copy(J.chest).addScaledVector(side, s * sx).addScaledVector(up, -0.098), a = J['a' + n].copy(E['h' + n]); a.y += sp * 0.5;
      const lift = clamp((a.y - sh.y) * 0.25, 0, 0.06); sh.y += lift;
      tD.copy(fw).multiplyScalar(-0.85).addScaledVector(side, s * 0.42).addScaledVector(up, -0.35); ik(sh, a, ARM[0], ARM[1], tD, J['e' + n]); J['arm' + n].copy(tD).negate();
      const hj = J['h' + n].set(s * 0.09, -0.02, 0).applyQuaternion(J.hipQ).add(hip), f = J['f' + n].copy(E['f' + n]), y = E['y' + n], p = E['p' + n];
      tD.set(Math.sin(y) + s * 0.22, 0.05, Math.cos(y)).normalize(); ik(hj, f, LEG[0], LEG[1], tD, J['k' + n]); J['leg' + n].copy(tD);
      J['ft' + n].setFromAxisAngle(UP, y).multiply(qA.setFromAxisAngle(FX, p)); if (tiltQ) J['ft' + n].premultiply(tiltQ);
    }
    body.write();
  }

const HOLD = 1.99 / SCALE;                // the bar of a hook, seen from the ground under your feet (skyline.js)
export class Rider {
  constructor(spec, shells = 0) {
    this.group = new THREE.Group(); this.turn = new THREE.Group(); this.group.add(this.turn); this.group.scale.setScalar(SCALE);
    this.body = new Body(spec, { quality: 1, sheet: PHONE ? 1024 : 2048, shells }); this.board = new THREE.Group(); this.deck = makeBoard(); this.deck.position.y = -PIV; this.board.add(this.deck); this.board.position.y = PIV;
    this.turn.add(this.board, this.body.root);
    const mk = () => ({ hip: V3(0, 0.9, 0), lean: V3(0, 0.5, 0.05), tw: 0.6, hipTw: 0.3, fF: V3(0.2, 0.145, 0), fB: V3(-0.21, 0.145, 0), yF: 0.35, yB: -0.05, pF: 0, pB: 0, hF: V3(0.4, 0.9, 0), hB: V3(-0.4, 0.9, 0), look: 0.9, nod: 0 });
    this.E = mk(); this.T = mk(); this.t = 0; this.still = 0; this.ph = 0; this.yaw = 0; this.spin = 0;
    this.sp = 0; this.spV = 0; this.lean = 0; this.tuck = 0; this.wasFoot = false; this.rag = null; this.pop = 0; this.cheer = 0; this.menu = false;
  }
  dress(spec, art) { this.body.dress(spec); this.deck.userData.paint(spec, art); }
  kick(v) { this.spV -= v; }             // a jolt through the knees (landings, curbs, steps)
  onDeck(x, z, up, out) { return out.set(x, DECK - PIV + up, z).applyQuaternion(this.board.quaternion).add(this.board.position); }

  poseBoard(dt, S, C) {
    const b = this.board, r = b.rotation, k = a => 1 - Math.exp(-a * dt); r.set(0, 0, 0); let y = 0, yaw = 0;
    const tuckT = S.air ? 0.20 * ss(0.02, 0.16, S.airT) * ss(0.05, 0.55, C.hgt) : 0; this.tuck += (tuckT - this.tuck) * k(S.air ? 16 : 26);
    if (S.foot || S.bailT > 0) return;
    y = this.tuck;
    const FL = S.flip || S.fin;              // S.fin: caught early, the board is still finishing its turn
    if (FL) {
      const p = Math.min(1, FL.p), e = ease(p), X = TAU * e, PI = Math.PI, q = FL.kind;
      y += (FL.special ? 0.34 : 0.2) * Math.sin(Math.PI * p) * (S.flip ? 1 : 0.5);
      if (q === 'kf') r.x = X; else if (q === 'hf') r.x = -X; else if (q === 'sh') r.y = PI * e; else if (q === 'imp') r.z = X;
      else if (q === 'tre') { r.y = X; r.x = X; } else if (q === 'vkf') { r.y = PI * e; r.x = X; } else if (q === 'vhf') { r.y = -PI * e; r.x = -X; }
      else if (q === 'hard') { r.y = -PI * e; r.x = X; r.z = 0.5 * Math.sin(PI * p); } else if (q === 'dkf') r.x = 2 * X; else if (q === 'inw') { r.y = PI * e; r.x = -X; }
      else if (q === 'kfu') r.x = p < 0.5 ? TAU * ease(2 * p) : TAU * (1 - ease(2 * p - 1)); else if (q === 'tkf') r.x = 3 * X; else if (q === 'f540') { r.y = 3 * PI * e; r.x = X; }
      else if (q === 'dol') r.z = -X; else if (q === 'dhard') { r.y = -2 * PI * e; r.x = 2 * X; r.z = 0.5 * Math.sin(PI * p); }
    } else if (S.grab) {
      const gp = S.grab.pose, m = this.gm = Math.min(1, (this.gm || 0) + dt * 6); y += (gp === 'rocket' ? 0.30 : 0.16) * m; r.z = S.grab.tilt * m; r.x = (gp === 'airwalk' ? 0.55 : gp === 'stale' ? -0.3 : S.grab.name === 'Method' ? -0.75 : S.grab.name === 'Indy' ? 0.25 : S.grab.name === 'Melon' ? -0.3 : 0) * m;
    } else if (S.grind) { const p = S.grind.pose; r.x = p.rx || 0; r.z = p.rz || 0; yaw = p.ry || 0; y = 0.0; }
    else if (S.manual) { r.z = S.manual.nose ? -0.2 : 0.2; y = 0.04; }
    else if (S.air) { const a = S.airT; r.z = S.ollie ? 0.62 * Math.sin(Math.PI * clamp(a / 0.26)) * (a < 0.26 ? 1 : 0) - 0.12 * ss(0.28, 0.45, a) * ss(0.1, 0.4, C.hgt) * (S.vz > -1 ? 1 : 0.4) : 0; }
    if (!S.grab) this.gm = 0;
    if (!FL && !S.grab) { this.rz = (this.rz || 0) + (r.z - (this.rz || 0)) * k(30); r.z = this.rz; } else this.rz = r.z;
    if (!FL) { this.rx = (this.rx || 0) + (r.x - (this.rx || 0)) * k(16); r.x = this.rx; } else this.rx = 0;
    this.yaw += (yaw - this.yaw) * k(S.grind ? 14 : 18); this.turn.rotation.y = this.yaw;
    b.position.set(0, PIV + y, 0);
    this.spin += (C.moving * (S.v < 0 ? -1 : 1) * dt) / 0.024; if (!S.grind) for (const w of this.deck.userData.wheels) w.rotation.y = -this.spin % TAU;
  }

  torso(T, c, leanX, leanZ) { const l = Math.hypot(leanX, leanZ), s = Math.min(1.3, l) || 0; T.lean.set(leanX, 0, leanZ).multiplyScalar(s ? 0.5 * Math.sin(s) / l : 0); T.lean.y = 0.5 * Math.cos(s); }
  hand(T, side, out, up, fwd) {
    const tw = T.tw, sx = this.body.shoulder, v = side > 0 ? T.hF : T.hB, cx = Math.cos(tw), sn = Math.sin(tw), o = side * (sx + out);
    v.copy(T.hip).add(T.lean); v.y += up - 0.098; v.x += cx * o + sn * fwd; v.z += -sn * o + cx * fwd;
  }

  ride(dt, S, C) {
    const T = this.T, v = Math.abs(S.v), t = this.t, spd = C.moving, st = C.steer || 0; let rate = 13, hr = 11;
    this.still = v < 0.35 && !S.air && !S.grind && !S.charge ? this.still + dt : 0;
    this.lean += (-(st) * Math.min(1, spd / 6) - this.lean) * (1 - Math.exp(-7 * dt));
    const go = ss(1.5, 7, spd);           // the faster, the lower: knees bent, chest over them, arms out
    let c = 0.2 + 0.34 * go, tw = 0.72, htw = 0.35, lx = 0.05 + 0.03 * go, lz = 0.16 + 0.16 * go, look = 1.05, nod = 0.02;
    let aF = [0.13 + 0.12 * go, -0.40 + 0.10 * go, 0.14 + 0.04 * go], aB = [0.15 + 0.16 * go, -0.40 + 0.13 * go, 0.02 - 0.08 * go];      // hands: out, up, forward
    const bump = spd > 0.5 && !S.air && !S.grind ? Math.sin(t * 23) * 0.004 + Math.sin(t * 9.1) * 0.006 : Math.sin(t * 1.9) * 0.004;
    const land = clamp(-this.sp * 3, 0, 0.6);
    if (st && !S.air) { tw += st * 0.28; lz += this.lean * -0.10; aF = [0.30, -0.24 + st * 0.06, 0.1 + st * 0.12]; aB = [0.36, -0.22 - st * 0.06, -0.05 - st * 0.12]; c += 0.08; }
    if (land > 0.05) { aF = [0.13 + land * 0.6, -0.40 + land * 0.5, 0.14]; aB = [0.15 + land * 0.6, -0.40 + land * 0.5, 0.0]; }
    if (S.charge > 0) { const q = clamp(S.charge / 0.45); c = 0.34 + 0.52 * q; lx = 0.10; lz = 0.38 + 0.2 * q; aF = [0.12, -0.42, 0.12 + 0.1 * q]; aB = [0.16, -0.36, -0.20 * q]; tw = 0.6; rate = 18; }
    const feet = { x: [0.2, -0.215], z: [0, 0], lift: [0, 0], att: 1 };
    if (S.air) {
      const a = S.airT, up = S.ollie ? 1 - ss(0.05, 0.2, a) : 0;
      c = 0.28 + 0.24 * ss(0.1, 0.3, a) * ss(0.05, 0.6, C.hgt) - 0.2 * up; lz = 0.2; lx = 0.06; rate = 16; tw = 0.62;
      const w = 0.6 + 0.4 * Math.sin(t * 5); aF = [0.34 + 0.1 * w, -0.10 + 0.16 * up, 0.06]; aB = [0.36, -0.06 + 0.2 * up, -0.08]; if (S.vz < -2) { aF[1] += 0.1; aB[1] += 0.12; }
      if (C.steer) { tw += C.steer * 0.5; look += C.steer * 0.6; aF[2] += C.steer * 0.25; aB[2] -= C.steer * 0.25; }
    }
    if (S.flip) {
      const p = S.flip.p, u = Math.sin(Math.PI * clamp(p * 1.06)); c = 0.5; feet.att = p > 0.86 ? 1 : 0; const kick = Math.sin(Math.PI * clamp(p / 0.5)), hs = S.flip.kind === 'hf' || S.flip.kind === 'vhf' || S.flip.kind === 'inw';
      feet.x = [0.24 + 0.1 * kick, -0.23]; feet.z = [(hs ? 0.2 : -0.16) * kick, 0.03 * u]; feet.lift = [0.17 * u + 0.05, 0.22 * u + 0.04]; aF = [0.42, 0.0, 0.1]; aB = [0.44, 0.06, -0.05]; lz = 0.26; nod = 0.5; look = 0.55; rate = 20;
    }
    const D = this.board; let gF = null, gB = null;
    if (S.grab) {
      const n = S.grab.name, gp = S.grab.pose; c = 0.82; lz = 0.55; lx = 0; nod = 0.25; rate = 15; hr = 18; aF = [0.45, 0.22, 0.0]; aB = [0.45, 0.24, 0.0];
      const P = { Indy: ['B', -0.02, 0.1], Melon: ['F', 0.03, -0.1], Method: ['F', 0.04, -0.1], Nosegrab: ['F', 0.375, 0.03], Tailgrab: ['B', -0.375, 0.03], Stalefish: ['B', -0.05, -0.1], 'Crail Grab': ['B', 0.35, 0.04], Airwalk: ['F', 0.375, 0], Benihana: ['B', -0.375, 0] }[n];
      if (P) { const q = this.onDeck(P[1], P[2], 0.0, V3()); if (P[0] === 'F') gF = q; else gB = q; }
      if (gp === 'rocket') { gF = this.onDeck(0.37, 0.05, 0, V3()); gB = this.onDeck(0.37, -0.05, 0, V3()); lx = 0.5; feet.x = [-0.12, -0.3]; c = 0.7; }
      if (n === 'Method') { lz = -0.2; c = 0.55; tw = 0.2; look = 1.2; nod = -0.1; aB = [0.5, 0.35, 0.1]; }
      if (n === 'Tailgrab') { lx = -0.35; aF = [0.5, 0.3, 0.1]; } if (n === 'Nosegrab') lx = 0.4;
      if (gp === 'airwalk') { feet.att = 0; const w = Math.sin(t * 9); feet.x = [0.2 + 0.22 * w, -0.2 - 0.22 * w]; feet.z = [0.16 * w, -0.16 * w]; feet.lift = [-0.02, -0.02]; c = 0.45; lx = 0.35; aB = [0.5, 0.3, -0.1]; }
      if (gp === 'beni') { feet.att = 0.5; feet.x = [0.22, -0.3]; feet.z = [0, 0.1]; feet.lift = [0, -0.42]; lx = -0.3; c = 0.62; aF = [0.5, 0.35, 0.1]; }
    }
    if (S.grind) { const w = S.bal || 0, sl = Math.abs(S.grind.pose.ry || 0) > 1; c = 0.42 + 0.06 * Math.sin(t * 7); lz = 0.22 + w * 0.22; lx = 0.02; tw = sl ? 0.15 : 0.7; htw = sl ? 0.05 : 0.35; look = (S.grind.pose.ry || 0) > 1 ? -0.15 : sl ? 0.2 : 1.1; if (sl) nod = 0.12; aF = [0.44, 0.02 - w * 0.4, 0.04 + 0.04 * Math.sin(t * 6)]; aB = [0.44, 0.06 + w * 0.4, 0.02]; }
    if (S.wall) { const k = Math.min(1, S.wall.T * 5), s = Math.sin(t * 8) * 0.04; c = 0.5 - 0.12 * k; lz = 0.26; lx = 0.05; tw = 0.75; htw = 0.3; look = 0.95; aF = [0.5, 0.04 + s, 0.16]; aB = [0.5, 0.16 - s, -0.12]; rate = 16; }
    if (S.manual) { const w = S.bal || 0, s = S.manual.nose ? 1 : -1; c = 0.42; lx = s * 0.18 - w * 0.16; tw = 0.5; aF = [0.42, 0.06 + w * 0.3, 0.08]; aB = [0.42, 0.08 - w * 0.3, 0.02]; }
    const base = DECK + SOLE + 0.86, drop = Math.max(0, c) * 0.5; T.tw = tw; T.hipTw = htw; T.look = look; T.nod = nod;
    T.hip.set(0.0 + lx * 0.18, base - drop + this.tuck * 0.45 + bump, -0.035 - 0.13 * Math.max(0, c) + this.lean * 0.10);
    this.torso(T, c, lx, lz + 0.25 * Math.max(0, c));
    const setFoot = (v, i) => { if (feet.att) this.onDeck(feet.x[i], feet.z[i], SOLE + feet.lift[i], v); else v.set(feet.x[i], DECK + SOLE + this.tuck + 0.1 + feet.lift[i], feet.z[i]); };
    setFoot(T.fF, 0); setFoot(T.fB, 1); T.yF = 0.42; T.yB = 0.0; T.pF = T.pB = 0;
    if (S.flip) { T.pF = 0.35; T.pB = 0.3; } if (S.air && S.ollie && S.airT < 0.24 && !S.flip) { T.pB = 0.5 * Math.sin(Math.PI * S.airT / 0.24); T.yF = 0.7; }
    const push = !S.air && !S.grind && !S.manual && S.pushT > 0 && S.pushT < 0.55 && v > 0.1;
    if (push) {
      const p = 1 - S.pushT / 0.55, dn = ss(0, 0.2, p) * (1 - ss(0.68, 0.92, p)), sw = ss(0.14, 0.64, p), home = ss(0.66, 1, p), sgn = S.v < 0 ? -1 : 1;
      T.fB.set(lerp(lerp(0.14, -0.62, sw), -0.215, home) * sgn, lerp(DECK + SOLE, SOLE + 0.012, dn) + 0.13 * Math.sin(Math.PI * home) + 0.06 * ss(0.5, 0.66, p) * (1 - home), lerp(0.02, 0.21, dn)); T.yB = 1.35 * dn; T.pB = 0.75 * ss(0.4, 0.66, p) * (1 - home);
      T.yF = 1.15; T.hipTw = 1.15; T.tw = 1.25; T.look = 1.35; T.hip.x += 0.06 + 0.05 * sw; T.hip.y -= 0.07 * dn - 0.03; T.hip.z += 0.05 * dn; this.torso(T, c, 0.34, 0.1); const a = Math.sin(Math.PI * p * 1.3);
      aF = [0.10, -0.40 + 0.1 * a, -0.28 * a]; aB = [0.10, -0.36 + 0.14 * a, 0.34 * a]; rate = 22; hr = 14;
    }
    if (this.still > 0.35 && !push && S.bailT <= 0) {
      const g = Math.sin(t * 0.5) > 0.2 ? 1 : 0; T.fB.set(-0.22, SOLE, 0.2); T.yB = 0.35; T.yF = 0.45; T.hip.set(0.0, 0.885 + bump, 0.06); this.torso(T, 0, 0.03, 0.03 + 0.012 * Math.sin(t * 1.9)); T.tw = 0.35 + 0.05 * Math.sin(t * 0.7); T.hipTw = 0.25;
      T.look = this.menu ? 0.1 + 0.25 * Math.sin(t * 0.43) : 0.55 + 0.5 * Math.sin(t * 0.37); T.nod = 0.03; aF = [0.07, -0.47, 0.07 + 0.02 * Math.sin(t * 1.3)]; aB = g && this.menu ? [0.13, -0.40, 0.02] : [0.08, -0.47, 0.05]; rate = 6; hr = 5;
    }
    if (S.hook) { const w = Math.sin(t * 2.6) * 0.05; c = 0.1; T.tw = 0.35 + w; T.hipTw = 0.2 - w; T.look = 0.95; T.nod = -0.05; T.hip.set(0.02, base + 0.05, -0.02); this.torso(T, 0, 0.04 + w, 0.06); hr = 22; }
    if (this.cheer > 0) { this.cheer -= dt; const w = Math.sin(t * 13) * 0.06; aF = [0.16, 0.42 + w, 0.1]; aB = [0.2, 0.05 - w, 0.1]; hr = 12; T.look *= 0.7; }
    if (this.toss && !S.flip && !S.grab) { const w = Math.sin(t * 26); aF = [0.24, 0.16 + 0.22 * w, 0.24 - 0.12 * w]; hr = 26; }      // throwing paint
    this.hand(T, 1, ...aF); this.hand(T, -1, ...aB); if (S.hook) { T.hF.set(0.1, HOLD, 0); T.hB.set(-0.1, HOLD, 0); } if (gF) T.hF.copy(gF); if (gB) T.hB.copy(gB);
    this.blend(dt, rate, hr, feet.att && !push && this.still <= 0.35 ? 60 : 24);
  }

  face(dt, S, C) {
    if (!this.body.alive || dt <= 0) return; const v = C.vel, p = this.pv || (this.pv = { x: v.x, y: v.y, z: v.z, a: [0, 0, 0] }), c = Math.cos(S.th), s = Math.sin(S.th), k = 1 - Math.exp(-22 * dt), cl = q => clamp(q, -26, 26);
    const ax = cl((v.x - p.x) / dt), ay = cl((v.y - p.y) / dt), az = cl((v.z - p.z) / dt); p.x = v.x; p.y = v.y; p.z = v.z; p.a[0] += (-ax * s + ay * c - p.a[0]) * k; p.a[1] += (ax * c + ay * s - p.a[1]) * k; p.a[2] += (az - p.a[2]) * k;
    const bail = S.bailT > 0, wob = Math.max(Math.abs(S.grind || S.manual ? S.bal || 0 : 0) - 0.55, 0) * 2.2, air = S.air ? ss(0.12, 0.35, S.airT) : 0, fun = this.cheer > 0 ? 1 : S.flip || S.grab ? 0.9 : S.grind || S.manual ? 0.5 : air * 0.6 + ss(7, 12, C.moving) * 0.4, stride = S.foot ? Math.sin(TAU * 2 * this.ph) * Math.min(6, C.moving * 1.4) : 0, hold = S.grab ? { Indy: 'B', Melon: 'F', Method: 'F', Nosegrab: 'F', Tailgrab: 'B', Stalefish: 'B', 'Crail Grab': 'B', Airwalk: 'F', Benihana: 'B' }[S.grab.name] || 'FB' : '', free = wob > 0.25 ? 'splay' : S.air || S.grind || S.manual || C.moving > 9 ? 'open' : 'relax',
      hand = n => bail ? 'splay' : S.hook && (n === 'F' || !S.foot) ? 'grab' : hold.includes(n) ? 'grab' : S.foot ? (S.climb > 0 ? 'grab' : S.fair ? 'open' : n === 'B' ? 'hold' : C.moving > 2.5 ? 'fist' : 'relax') : this.toss && n === 'F' ? 'grab' : this.cheer > 0 ? 'fist' : this.menu ? 'relax' : free;
    STYLE.rag.animateFace(this.body, dt, { happy: this.menu ? 0.22 + 0.2 * Math.max(0, Math.sin(this.t * 0.5)) : bail ? 0 : fun * (1 - Math.min(1, wob)), shout: bail ? (S.bailT > 0.5 ? 1 : 0.4) : Math.min(0.8, wob), wide: bail ? 1 : Math.min(1, wob + air * 0.35), squint: S.charge > 0 ? 1 : 0, look: this.menu ? [clamp(-this.E.look * 0.3, -0.35, 0.35), 0.02] : null, ax: p.a[0] - (C.steer || 0) * Math.min(8, C.moving), az: p.a[1], ay: p.a[2] * 0.5 + stride, hF: hand('F'), hB: hand('B') });
  }

  run(dt, S, C) {                    // on foot: the body turns a quarter so its front faces the way you run (+z here)
    const T = this.T, sp = Math.abs(S.v), a = clamp(sp / 5.6), t = this.t, run = ss(0.3, 0.75, a), cl = S.climb > 0 ? S.climb / 0.35 : 0, st = C.steer || 0;
    this.ph += dt * (sp < 0.12 ? 0 : lerp(0.95, 2.05, run)) * (S.v < 0 ? -1 : 1); const p = this.ph, A = lerp(0.24 * Math.min(1, sp / 1.2), 0.47, run), L = lerp(0.07, 0.30, run) * Math.min(1, sp / 0.8);
    const f = gait(p, A, L), b = gait(p + 0.5, A, L), sw = Math.sin(TAU * p), bob = Math.cos(TAU * 2 * p + 0.6); let rate = 26, hr = 18;
    T.hip.set(0.018 * Math.sin(TAU * p), 0.93 - 0.055 * a + 0.028 * bob * a + (sp < 0.12 ? 0.004 * Math.sin(t * 1.9) : 0), 0.0); T.hipTw = 0.22 * sw * a * -1; T.tw = 0.3 * sw * a; this.torso(T, 0, st * -0.12 * a, 0.05 + 0.26 * run + 0.04 * Math.max(0, bob) * a); T.look = -st * -0.45; T.nod = -0.02;
    T.fF.set(0.075, SOLE + f[1], f[0] - 0.02 * run); T.fB.set(-0.075, SOLE + b[1], b[0] - 0.02 * run); T.yF = 0.1; T.yB = -0.1; T.pF = f[2] * a; T.pB = b[2] * a;
    let aF = [0.05 + 0.02 * a, lerp(-0.46, -0.24, run) + 0.10 * Math.max(0, -sw) * run, lerp(0.04, 0.14, run) - sw * lerp(0.22, 0.34, run) * Math.min(1, a * 2)];
    if (sp < 0.12) { T.fF.set(0.09, SOLE, 0.03); T.fB.set(-0.1, SOLE, -0.03); T.yF = 0.25; T.yB = -0.3; T.look = 0.5 * Math.sin(t * 0.5); rate = 9; hr = 6; }
    if (S.fair) { T.fF.set(0.1, 0.34, 0.24); T.fB.set(-0.1, 0.2, -0.22); T.pF = 0.1; T.pB = 0.7; T.hip.y = 0.9; aF = [0.36, 0.08, 0.12]; this.torso(T, 0, 0, 0.2); rate = 14; }
    if (cl) { T.fF.set(0.13, 0.2 + 0.3 * cl, 0.16); T.fB.set(-0.1, SOLE + 0.02, -0.12 * cl); T.hip.set(0, 0.86 - 0.3 * cl, 0.02); this.torso(T, 0, 0, 0.35 + 0.6 * cl); aF = [0.05, -0.38 + 0.1 * cl, 0.36]; rate = 30; hr = 26; }
    if (this.cheer > 0) { this.cheer -= dt; aF = [0.12, 0.44 + 0.06 * Math.sin(t * 13), 0.08]; }
    if (this.toss) { const w = Math.sin(t * 26); aF = [0.2, 0.16 + 0.22 * w, 0.24 - 0.12 * w]; hr = 26; }
    if (S.hook) { const w = Math.sin(t * 2.6) * 0.06; T.fF.set(0.09, 0.2, 0.1 + w); T.fB.set(-0.09, 0.12, -0.16 - w); T.pF = 0.35; T.pB = 0.75; T.hip.set(0, 0.97, -0.02); this.torso(T, 0, 0, 0.05); hr = 22; }
    this.hand(T, 1, ...aF); this.hand(T, -1, 0.065, -0.45, 0.05); if (S.hook) T.hF.set(0.04, HOLD, 0.02);
    this.blend(dt, rate, hr, 40);
    const h = this.E.hB, bx = V3(0, 0.16, 1).normalize(), by = V3(1, 0.06, 0).normalize(), bz = V3().crossVectors(bx, by).normalize(); by.crossVectors(bz, bx);
    const m = new THREE.Matrix4().makeBasis(bx, by, bz), q = Q4().setFromRotationMatrix(m), root = this.body.root.quaternion, pos = V3(h.x - 0.012, h.y + 0.085, h.z + 0.04).applyQuaternion(root);
    this.board.quaternion.copy(root).multiply(q); this.board.position.copy(pos); this.yaw += (0 - this.yaw) * (1 - Math.exp(-14 * dt)); this.turn.rotation.y = this.yaw;
  }

  blend(dt, r, hr, fr) {
    const E = this.E, T = this.T, k = a => 1 - Math.exp(-a * dt), a = k(r), h = k(hr), f = k(fr);
    E.hip.lerp(T.hip, a); E.lean.lerp(T.lean, a); E.fF.lerp(T.fF, f); E.fB.lerp(T.fB, f); E.hF.lerp(T.hF, h); E.hB.lerp(T.hB, h);
    for (const n of ['tw', 'hipTw']) E[n] += (T[n] - E[n]) * a; for (const n of ['yF', 'yB', 'pF', 'pB']) E[n] += (T[n] - E[n]) * k(20); for (const n of ['look', 'nod']) E[n] += (T[n] - E[n]) * k(6);
  }
  solve() { solvePose(this.body, this.E, this.sp, this.tilt ? this.board.quaternion : null); }

  update(dt, S, C) {                 // C: { steer, moving, hgt, ground, H }
    this.t += dt; dt = Math.min(dt, 0.05);
    for (let i = 0; i < 4; i++) { const h = dt / 4; this.spV += (-190 * this.sp - 17 * this.spV) * h; this.sp += this.spV * h; }
    if (S.foot !== this.wasFoot) {   // the body frame turns a quarter between riding and running: carry the pose across
      const q = Q4().setFromAxisAngle(UP, S.foot ? -Math.PI / 2 : Math.PI / 2); for (const n of ['hip', 'lean', 'fF', 'fB', 'hF', 'hB']) this.E[n].applyQuaternion(q);
      const d = S.foot ? -Math.PI / 2 : Math.PI / 2; this.E.tw += d; this.E.hipTw += d; this.E.look += d; this.wasFoot = S.foot;
    }
    this.body.root.quaternion.setFromAxisAngle(UP, S.foot ? Math.PI / 2 : 0); this.poseBoard(dt, S, C);
    this.face(dt, S, C);
    if (S.bailT > 0 && !S.foot) { if (!this.rag) this.fall(S, C); this.tumble(dt, S, C); return; }
    if (this.rag) { this.getUp = { t: 0, J: snap(this.body.J), b: { p: this.board.position.clone(), q: this.board.quaternion.clone() } }; this.rag = null; this.sp = -0.25; this.spV = 0; this.poseBoard(dt, S, C); }
    this.tilt = !S.foot && !S.flip && (S.grind || S.manual || S.air) && !(S.grab && S.grab.pose === 'airwalk');
    if (S.foot) this.run(dt, S, C); else this.ride(dt, S, C);
    this.solve();
    if (this.getUp) {
      const g = this.getUp; g.t += dt / 0.4; const w = 1 - ss(0, 1, g.t); if (g.t >= 1) this.getUp = null;
      else { mix(this.body.J, g.J, w); this.body.write(); this.board.position.lerp(g.b.p, w); this.board.quaternion.slerp(g.b.q, w); }
    }
  }

  fall(S, C) {
    this.group.updateMatrixWorld(true); const M = this.body.root.matrixWorld, J = this.body.J, P = {};
    const vx = C.vel.x, vy = C.vel.y, vz = C.vel.z, sp = Math.hypot(vx, vy);
    for (const n of RJ) { const p = J[n].clone().applyMatrix4(M), h = (p.y - this.group.position.y) / 1.5; P[n] = { p, v: V3(vx * (0.72 + 0.62 * h), Math.max(vz, 0) * 0.4 + 0.7 + sp * 0.10 * h, -vy * (0.72 + 0.62 * h)) }; }
    for (const n of ['aF', 'aB', 'eF', 'eB']) P[n].v.add(V3((Math.random() - 0.5) * 2.5, 1.2 + Math.random(), (Math.random() - 0.5) * 2.5));
    const links = LK.map(([a, b, k]) => [P[a], P[b], P[a].p.distanceTo(P[b].p), k]); for (const l of links) if (l[3] === 2) l[2] *= 1;
    const B = this.board; B.updateMatrixWorld(true);
    this.rag = { P, links, b: { p: B.getWorldPosition(V3()), q: B.getWorldQuaternion(Q4()), v: V3(vx * 1.05, 1.6 + Math.random(), -vy * 1.05), w: V3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 10) }, t: 0 };
  }
  tumble(dt, S, C) {
    const R = this.rag, P = R.P, n = 6, h = dt / n; R.t += dt;
    const gz = (x, z) => C.ground(x, -z).z;
    const home = this.group.position, out = (q, r) => {
      q.p.x = q.o.x; q.p.z = q.o.z; let g = gz(q.p.x, q.p.z) + r;
      for (let k = 0; k < 6 && g - q.p.y > 0.55; k++) { q.p.x += (home.x - q.p.x) * 0.35; q.p.z += (home.z - q.p.z) * 0.35; g = gz(q.p.x, q.p.z) + r; }
      if (q.p.y < g) q.p.y = Math.min(g, Math.max(q.p.y, home.y + r));
    };
    for (let s = 0; s < n; s++) {
      for (const k of RJ) { const q = P[k]; q.o = q.o || V3(); q.o.copy(q.p); q.v.y -= 9.81 * h; q.p.addScaledVector(q.v, h); }
      for (let it = 0; it < 4; it++) {
        for (const [a, b, L, k] of R.links) { tA.subVectors(b.p, a.p); const d = tA.length() || 1e-4; if (k === 2 && d > L * 0.55) continue; const m = ((k === 2 ? L * 0.55 : L) - d) / d * 0.5 * (k === 1 ? 0.6 : 1); a.p.addScaledVector(tA, -m); b.p.addScaledVector(tA, m); }
        for (const k of RJ) { const q = P[k], r = RR[k] || 0.05, g = gz(q.p.x, q.p.z) + r; if (q.p.y < g) { if (g - q.p.y > 0.55) out(q, r); else q.p.y = g; q.hit = true; } }
      }
      for (const k of RJ) { const q = P[k]; q.v.subVectors(q.p, q.o).divideScalar(h); if (q.hit) { q.v.x *= Math.exp(-7.5 * h); q.v.z *= Math.exp(-7.5 * h); if (q.v.y > 0.6) q.v.y *= 0.8; q.hit = false; } q.v.multiplyScalar(Math.exp(-0.35 * h)); if (q.v.lengthSq() > 200) q.v.setLength(14); }
    }
    const w = ss(0.25, 1.0, R.t) * 7 * dt, dx = (this.group.position.x - P.hip.p.x) * w, dz = (this.group.position.z - P.hip.p.z) * w; for (const k of RJ) { P[k].p.x += dx; P[k].p.z += dz; }
    const b = R.b; b.v.y -= 9.81 * dt; b.p.addScaledVector(b.v, dt); const g = gz(b.p.x, b.p.z) + 0.05;
    if (b.p.y < g) { if (g - b.p.y > 0.6) { b.p.x -= b.v.x * dt; b.p.z -= b.v.z * dt; b.v.x *= -0.3; b.v.z *= -0.3; b.p.y = Math.max(b.p.y, Math.min(gz(b.p.x, b.p.z), home.y + 0.3) + 0.05); } else { b.p.y = g; b.v.y = Math.abs(b.v.y) > 0.8 ? Math.abs(b.v.y) * 0.35 : 0; b.v.x *= Math.exp(-2.2 * dt); b.v.z *= Math.exp(-2.2 * dt); b.w.multiplyScalar(Math.exp(-7 * dt)); tE.set(0, 1, 0).applyQuaternion(b.q); qA.setFromUnitVectors(tE, tD.set(0, tE.y < 0 ? -1 : 1, 0)); qB.copy(qA).multiply(b.q); b.q.slerp(qB, 1 - Math.exp(-9 * dt)); } }
    const wl = b.w.length(); if (wl > 0.01) b.q.premultiply(qA.setFromAxisAngle(tA.copy(b.w).divideScalar(wl), wl * dt));
    this.group.updateMatrixWorld(true); const I = mA.copy(this.body.root.matrixWorld).invert(), J = this.body.J, IT = mB.copy(this.turn.matrixWorld).invert();
    for (const k of RJ) J[k].copy(P[k].p).applyMatrix4(I);
    const side = J.sideways.subVectors(J.sF, J.sB).normalize(), up = tA.subVectors(J.chest, J.hip).normalize(), fw = V3().crossVectors(side, up).normalize(), hs = V3().subVectors(J.hF, J.hB).normalize(), hf = V3().crossVectors(hs, up).normalize();
    J.hipQ.setFromRotationMatrix(mC.makeBasis(hs, V3().crossVectors(hf, hs), hf)); const hu = V3().subVectors(J.head, J.chest).normalize(), hr = V3().crossVectors(hu, fw).normalize(); J.headQ.setFromRotationMatrix(mC.makeBasis(hr, hu, V3().crossVectors(hr, hu)));
    for (const s of ['F', 'B']) {
      bend(J['s' + s], J['e' + s], J['a' + s], tB, fw, -1); J['arm' + s].copy(tB); bend(J['h' + s], J['k' + s], J['f' + s], tB, hf, 1); J['leg' + s].copy(tB);
      const y = V3().subVectors(J['k' + s], J['f' + s]).normalize(), x = V3().crossVectors(y, tB).normalize(); J['ft' + s].setFromRotationMatrix(mC.makeBasis(x, y, V3().crossVectors(x, y))); J['ft' + s].multiply(qA.setFromAxisAngle(FX, 0.5));
    }
    this.body.write();
    this.board.position.copy(b.p).applyMatrix4(IT); this.turn.getWorldQuaternion(qA); this.board.quaternion.copy(qA.invert()).multiply(b.q);
  }
}
const tA = V3(), tB = V3(), tC = V3(), tD = V3(), tE = V3(), qA = Q4(), qB = Q4(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), mC = new THREE.Matrix4();
function bend(a, m, b, out, fb, sgn) { const d = V3().subVectors(b, a).normalize(); out.subVectors(m, a); out.addScaledVector(d, -out.dot(d)); if (out.lengthSq() < 4e-4) out.copy(fb); else out.normalize().multiplyScalar(sgn); return out; }
const RJ = ['hip', 'chest', 'head', 'sF', 'eF', 'aF', 'sB', 'eB', 'aB', 'hF', 'kF', 'fF', 'hB', 'kB', 'fB'];
const RR = { hip: 0.13, chest: 0.13, head: 0.13, sF: 0.09, sB: 0.09, hF: 0.11, hB: 0.11, kF: 0.075, kB: 0.075, fF: 0.05, fB: 0.05, eF: 0.05, eB: 0.05, aF: 0.03, aB: 0.03 };
const LK = [['hip', 'chest'], ['chest', 'head'], ['chest', 'sF'], ['chest', 'sB'], ['sF', 'sB'], ['sF', 'eF'], ['eF', 'aF'], ['sB', 'eB'], ['eB', 'aB'], ['hip', 'hF'], ['hip', 'hB'], ['hF', 'hB'], ['hF', 'kF'], ['kF', 'fF'], ['hB', 'kB'], ['kB', 'fB'],
  ['sF', 'hF', 1], ['sB', 'hB', 1], ['sF', 'hB', 1], ['sB', 'hF', 1], ['head', 'sF', 1], ['head', 'sB', 1], ['chest', 'hF', 1], ['chest', 'hB', 1], ['hF', 'fF', 2], ['hB', 'fB', 2], ['sF', 'aF', 2], ['sB', 'aB', 2], ['chest', 'kF', 2], ['chest', 'kB', 2], ['kF', 'kB', 2]].map(l => [l[0], l[1], l[2] || 0]);
const JV = ['hip', 'chest', 'head', 'sideways', 'sF', 'eF', 'aF', 'sB', 'eB', 'aB', 'hF', 'kF', 'fF', 'hB', 'kB', 'fB', 'armF', 'armB', 'legF', 'legB'], JQ = ['hipQ', 'headQ', 'ftF', 'ftB'];
const snap = J => Object.fromEntries([...JV, ...JQ].map(n => [n, J[n].clone()]));
function mix(J, A, w) { for (const n of JV) J[n].lerp(A[n], w); for (const n of JQ) J[n].slerp(A[n], w); }
