import * as THREE from 'three';
import { V3, clamp, ss, lerp, curve, faceU, FACE } from './body.js';
import { KIND } from './felt.js';

const PI = Math.PI, X1 = V3(1, 0, 0), Y1 = V3(0, 1, 0), Z1 = V3(0, 0, 1), C = new THREE.Color();
export const lin = (c, k = 1) => { C.set(c); return [C.r * k, C.g * k, C.b * k]; }, mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const HC = V3(0, 1.648, 0.020), HJ = V3(0, 1.638, 0.02), HH = 0.134, ER = 0.0192;      // middle of the head, the joint it turns on, half its height, radius of an eyeball
const HW = () => [['head', 1]], Hx = (x, y, z) => V3(x, y, z).add(HC);

const T = [-1, -0.95, -0.87, -0.72, -0.53, -0.32, -0.08, 0.18, 0.42, 0.63, 0.80, 0.92, 1];
const W = [0.022, 0.0405, 0.0515, 0.0640, 0.0725, 0.0775, 0.0805, 0.0835, 0.0850, 0.0800, 0.0650, 0.0430, 0.003];
const F = [0.052, 0.074, 0.0855, 0.0875, 0.0895, 0.0890, 0.0880, 0.0930, 0.0955, 0.0890, 0.0700, 0.0460, 0.003];
const B = [0.040, 0.0560, 0.0680, 0.0800, 0.0900, 0.0990, 0.1060, 0.1130, 0.1130, 0.1030, 0.0810, 0.0520, 0.003];
export const MOUTH = -0.535, CORNER = 0.40;
const NOSE = {      // a: half the width at the nostrils, h: how far the tip stands out, w: width of the tip, b: height of the bridge, y: where the tip is
  bulb: { a: 0.0175, h: 0.0225, w: 0.0108, b: 0.0085, y: -0.0385 }, button: { a: 0.0145, h: 0.0175, w: 0.0085, b: 0.0050, y: -0.0350 }, wide: { a: 0.0205, h: 0.0195, w: 0.0125, b: 0.0060, y: -0.0385 },
  long: { a: 0.0142, h: 0.0250, w: 0.0080, b: 0.0115, y: -0.0430 }, hook: { a: 0.0155, h: 0.0255, w: 0.0084, b: 0.0150, y: -0.0420 } };
export const mouthT = (th, R) => MOUTH + R.smile * 0.34 * Math.min(1, (th / CORNER) ** 2);
const gs = (d, s) => { const q = d / s; return Math.exp(-0.5 * q * q); };
function shadeAt(x, y, z, R) { const ax = Math.abs(x), n = NOSE[R.nose], m = MOUTH * HH; return z < 0.02 ? 1 - 0.35 * ss(-0.045, -0.10, y) : 1 - 0.34 * gs(ax - 0.033, 0.013) * gs(y - 0.009, 0.0065) - 0.22 * gs(ax - 0.019, 0.006) * gs(y - 0.004, 0.009) - 0.42 * gs(ax, n.a * 0.8) * gs(y - n.y + 0.0105, 0.0035) - 0.16 * gs(ax, 0.017) * gs(y - m + 0.0165, 0.0045) - 0.38 * ss(-0.113, -0.130, y) + 0.06 * gs(ax - 0.052, 0.014) * gs(y + 0.018, 0.012); }
export function pt(th, t, inflate, R) {
  const s = Math.sin(th), c = Math.cos(th), a = Math.abs(th), fem = R.fem ? 1 : 0, w = curve(T, W, t) * lerp(1, R.jaw, ss(-0.05, -0.75, t)), x = s * w, ax = Math.abs(x);
  let y = t * HH, z = c > 0 ? Math.pow(c, lerp(0.94, 0.74, ss(-0.85, -0.25, t))) * curve(T, F, t) : c * curve(T, B, t);
  const f = Math.min(1, Math.max(0, c) * 2.4);
  if (f > 0) {
    const g = (xa, sa, yb, sb) => gs(ax - xa, sa) * gs(y - yb, sb), m = mouthT(th, R) * HH, n = NOSE[R.nose], k = R.noseS, ny = n.y * lerp(1, k, 0.5), mw = 0.0262, lip = R.lips; let d = 0;
    d -= 0.0118 * g(0.0355, 0.0150, 0.0010, 0.0100) + 0.0045 * g(0.0175, 0.0055, 0.0035, 0.0085);                                                                 // eye sockets
    d += lerp(0.0056, 0.0022, fem) * R.ridge * g(0.0310, 0.0190, 0.0225, 0.0062) + lerp(0.0024, 0.0006, fem) * g(0, 0.013, 0.0225, 0.0090);                            // brow
    d += 0.0060 * R.cheek * g(0.0520, 0.0165, -0.0210, 0.0120) - lerp(0.0062, 0.0036, fem) * g(0.0550, 0.0125, -0.0570, 0.0140);                                    // cheekbone and the hollow under it
    { const u = clamp((-0.036 - y) / 0.036), xl = lerp(n.a * k + 0.0030, 0.0370, u); d -= 0.0024 * R.line * gs(ax - xl, 0.0034) * ss(-0.030, -0.042, y) * ss(-0.080, -0.064, y); }      // from the nose to the corner of the mouth
    d += 0.0050 * g(0, 0.0230, -0.0610, 0.0130) - 0.0016 * g(0, 0.0026, -0.0560, 0.0050);                                                                          // around the mouth, and the groove under the nose
    { const bow = 0.0012 * gs(ax - 0.0055, 0.0035) - 0.0006 * gs(ax, 0.0025); d += 0.0044 * lip * gs(ax, 0.0150) * gs(y - m - 0.0046 - bow, 0.0030) + 0.0056 * lip * gs(ax, 0.0135) * gs(y - m + 0.0056, 0.0038); }
    d -= 0.0040 * Math.exp(-(((y - m) / 0.0019) ** 2)) * ss(mw + 0.003, mw - 0.006, ax) + 0.0022 * g(mw + 0.001, 0.0034, m, 0.0042) + 0.0042 * g(0, 0.0150, MOUTH * HH - 0.0170, 0.0046);      // the line of the lips, the corners, the dip above the chin
    d += 0.0068 * R.chin * g(0, 0.0150, -0.1070, 0.0110) - (fem ? 0 : 0.0010) * g(0, 0.0028, -0.1080, 0.0070);
    d -= 0.0030 * g(0.0740, 0.0100, 0.0350, 0.0160);                                                                                                               // temples
    const h = n.h * k, yy = [ny - 0.0125, ny - 0.0090, ny - 0.0058, ny - 0.0022, ny + 0.0020, ny + 0.0100, lerp(ny, 0.010, 0.50), lerp(ny, 0.010, 0.80), 0.0085, 0.0230], hh = [0, 0.16 * h, 0.58 * h, 0.90 * h, h, 0.90 * h, lerp(h, n.b * k, 0.55) + (R.nose === 'hook' ? 0.0034 : R.nose === 'button' ? -0.0012 : 0), n.b * k + (R.nose === 'hook' ? 0.0010 : 0), n.b * k * 0.72, 0];
    const sg = lerp(n.w * k, 0.0058, ss(ny + 0.004, ny + 0.026, y)); d += Math.max(0, curve(yy, hh, y)) * Math.exp(-Math.pow(ax / (sg * 1.22), 2.3));
    d += 0.0098 * k * gs(ax - n.a * k * 0.76, 0.0040 * k) * gs(y - ny + 0.0012, 0.0050 * k) - 0.0024 * gs(ax - n.a * k * 1.22, 0.0026) * gs(y - ny + 0.001, 0.0065);
    z += d * f;
  }
  y += 0.052 * ss(0.55, 1.75, a) * ss(-0.35, -0.95, t);      // the jawline climbs from the chin to the ear
  const p = V3(x, y * R.tall, z); if (inflate) p.multiplyScalar(1 + inflate / (p.length() || 1)); return p;
}

export function tube(G, pts, rad, seg, w, opt = {}) {
  const n = pts.length, rows = [], t = V3(), px = V3(0.13, 0.31, 0.94); let ax = null;
  for (let i = 0; i < n; i++) { t.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); if (!ax) { if (Math.abs(t.dot(px)) > 0.95) px.set(1, 0, 0); ax = V3().crossVectors(t, px).normalize(); } else ax = ax.clone().addScaledVector(t, -ax.dot(t)).normalize(); const az = V3().crossVectors(ax, t).normalize(), r = typeof rad === 'function' ? rad(i / (n - 1), i) : rad; rows.push({ c: pts[i], ax: ax.clone(), az, rx: r, rz: r }); }
  G.add(rows, seg, 'plain', w, { capLo: true, capHi: true, ...opt });
}
export function ball(G, c, rx, ry, rz, seg, rows, w, opt, q = null) {
  const R = []; for (let i = 0; i < rows; i++) { const a = PI * (0.02 + 0.96 * i / (rows - 1)), y = -Math.cos(a), k = Math.sin(a), o = V3(0, y * ry, 0), ax = X1.clone(), az = Z1.clone(); if (q) { o.applyQuaternion(q); ax.applyQuaternion(q); az.applyQuaternion(q); } R.push({ c: o.add(c), ax, az, rx: rx * k, rz: rz * k }); }
  G.add(R, seg, 'plain', w, { capLo: true, capHi: true, ...opt });
}

export function face(G, o, S, q, r) {
  const R = o.R, hq = q > 0.8, mid = q > 0.42, n = (a, b, c) => hq ? a : mid ? b : c, skin = lin(o.skin), dark = lin(o.skin, 0.58), hairC = lin(o.hair), SK = { kind: KIND.skin, fur: 0 }, on = p => p.add(HC), red = mix3(skin, [0.55, 0.10, 0.06], 0.22);
  const nk = R.fem ? 0.84 : 1, NR = [[1.400, 0.070, 0.066, -0.010], [1.440, 0.060, 0.058, -0.007], [1.475, 0.0535, 0.0545, -0.003], [1.510, 0.0515, 0.0535, 0.001], [1.545, 0.0530, 0.0550, 0.003], [1.580, 0.0540, 0.0560, 0.000], [1.612, 0.0500, 0.0520, -0.002], [1.630, 0.0300, 0.0320, -0.002]];
  G.add(NR.map(([y, rx, rz, z]) => ({ c: V3(0, y, z), ax: X1, az: Z1, rx: rx * nk, rz: rz * nk, d: th => 0.055 * gs(Math.abs(th) - lerp(1.15, 0.34, ss(1.56, 1.43, y)), 0.17) + (R.fem ? 0 : 0.050 * gs(th, 0.16) * gs(y - 1.498, 0.012)) })), n(40, 22, 12), 'arm', (i, x, y) => { const c = 1 - ss(1.42, 1.50, y), h = ss(1.49, 1.56, y); return [['chest', c], ['neck', Math.max(0, 1 - c - h)], ['head', h]]; }, { ...SK, ao: i => lerp(0.92, 0.58, ss(1, 4, i)), capHi: true });
  const nh = n(108, 58, 30), nu = n(68, 40, 20), nl = n(24, 13, 7), wp = th => { const a = Math.abs(th) / PI; return Math.sign(th) * PI * (0.48 * a + 0.52 * Math.pow(a, 2.3)); };
  const sd = Array.from({ length: nu }, (_, i) => i / (nu - 1)), sl = Array.from({ length: nl }, (_, i) => i / (nl - 1)), KN = 0.70, TB = 0.24;
  const tUp = (i, th) => { const m = mouthT(th, R), s = sd[i]; return s < KN ? lerp(m, TB, Math.pow(s / KN, 1.08)) : lerp(TB, 1, Math.sin((s - KN) / (1 - KN) * PI / 2) * 0.62 + (s - KN) / (1 - KN) * 0.38); }, tLo = (i, th) => lerp(-1, mouthT(th, R), Math.pow(sl[i], 0.78));
  const my = MOUTH * HH * R.tall, jawW = (x, y, z) => { const a = Math.abs(Math.atan2(x, z - HC.z)), front = ss(CORNER + 0.02, CORNER - 0.12, a), low = ss(0.002, -0.026, y - HC.y - my) * ss(1.75, 0.95, a), k = Math.max(front, low) * ss(-0.012, 0.030, z - HC.z); return [['jaw', k], ['head', 1 - k]]; };
  const vOf = t => (t + 1) / 2, uMap = u => faceU(wp((u - 0.5) * 2 * PI)), P = (f, i, th) => pt(wp(th), f(i, wp(th)), 0, R), ao = f => (i, th) => { const p = P(f, i, th); return shadeAt(p.x, p.y / R.tall, p.z, R); };
  G.add(sd, nh, 'head', HW, { ...SK, point: (i, th) => on(P(tUp, i, th)), v: i => vOf(tUp(i, 0)), uMap, ao: ao(tUp) });
  G.add(sl, nh, 'head', (i, x, y, z) => jawW(x, y, z), { ...SK, point: (i, th) => on(P(tLo, i, th)), v: i => vOf(tLo(i, 0)), uMap, capLo: true, ao: ao(tLo) });
  const jaw = () => [['jaw', 1]], half = (i, x, y) => { const k = ss(my + 0.006, my - 0.006, y - HC.y); return [['jaw', k], ['head', 1 - k]]; };
  ball(G, Hx(0, my - 0.001, 0.046), 0.0270, 0.0150, 0.0330, n(16, 10, 8), n(8, 6, 5), half, { kind: KIND.suede, tint: [0.055, 0.008, 0.010] });
  if (mid) { const den = (y0, y1, k, w) => G.add([y0, lerp(y0, y1, 0.5), y1].map((y, i) => ({ c: Hx(0, my + y, 0.0600), ax: X1, az: Z1, rx: 0.0225 * k, rz: (i === 1 ? 0.0238 : 0.0230) * k })), n(48, 20, 12), 'plain', w, { kind: KIND.foam, tint: [0.80, 0.75, 0.64], capLo: true, capHi: true, ao: (i, th) => Math.abs(th) > 1.7 ? 0.2 : 1 - 0.40 * ss(0.80, 1, Math.abs(Math.cos(th * 9.5 + (R.teeth === 'gap' ? PI / 2 : 0)))) - (R.teeth === 'gap' && Math.abs(th) < 0.07 ? 0.6 : 0) }); den(-0.0062, 0.0040, 1, HW); den(-0.0170, -0.0085, 0.93, jaw); ball(G, Hx(0, my - 0.0115, 0.060), 0.0145, 0.0042, 0.0190, 12, 6, jaw, { kind: KIND.suede, tint: [0.46, 0.12, 0.12] }); }
  const ey = [2.7, 2.0, 1.5, 1.1, 0.75, 0.515, 0.505, 0.40, 0.275, 0.235, 0.12, 0.01], white = [0.74, 0.70, 0.64], ir = lin(R.iris), pink = [0.52, 0.34, 0.30], ne = n(28, 16, 10), LR = ER * 1.095, lidC = R.shadow ? mix3(skin, lin(R.shadow), 0.62) : mix3(skin, dark, 0.20), low = mix3(skin, red, 0.55);
  const arc = (e, a, k = 1, m = n(17, 9, 5)) => Array.from({ length: m }, (_, i) => { const f = lerp(-1.22, 1.22, i / (m - 1)), rr = LR * k; return V3(Math.sin(f) * rr, Math.cos(f) * Math.sin(a) * rr, Math.cos(f) * Math.cos(a) * rr).add(e); });
  for (const [nm, s] of [['F', 1], ['B', -1]]) {
    const e = FACE['eye' + nm].clone().add(HJ), wE = () => [['eye' + nm, 1]], wL = () => [['lid' + nm, 1]], bk = nm === 'F' ? 1 : -1;
    G.add(ey.map(a => ({ c: V3(0, 0, Math.cos(a) * ER * (a < 0.45 ? 1.035 : 1)).add(e), ax: Y1, az: X1, rx: Math.sin(a) * ER, rz: Math.sin(a) * ER })), ne, 'plain', wE, { kind: KIND.eye, capHi: true, tint: i => i < 4 ? pink : i < 6 ? white : i < 7 ? ir.map(v => v * 0.22) : i < 8 ? ir : i < 9 ? ir.map(v => Math.min(1, v * 1.9 + 0.02)) : [0.003, 0.003, 0.003] });
    ball(G, V3(-0.26, 0.30, 0.92).normalize().multiplyScalar(ER * 1.02).add(e), 0.0019, 0.0019, 0.0016, 7, 4, HW, { kind: KIND.glint, tint: [1, 1, 1] });
    const lid = (rows, w, tint) => G.add(rows.map(([a, k]) => ({ c: V3(0, Math.sin(a) * LR * k, 0).add(e), ax: X1, az: Z1, rx: Math.cos(a) * LR * k, rz: Math.cos(a) * LR * k })), ne + 6, 'plain', w, { ...SK, tint, capHi: true });
    lid([[-0.04, 0.93], [-0.02, 0.99], [0.03, 1.01], [0.16, 1.02], [0.40, 1.015], [0.58, 0.985], [0.66, 1.005], [0.9, 1.0], [1.25, 0.98], [1.53, 0.97]], wL, i => i === 5 ? lidC.map(v => v * 0.72) : i > 5 ? mix3(lidC, skin, 0.6) : lidC);
    lid([[-1.5, 0.98], [-1.1, 0.985], [-0.80, 0.99], [-0.62, 1.005], [-0.47, 1.0], [-0.43, 0.985], [-0.42, 0.93]], HW, i => i > 3 ? low : i === 2 ? skin.map(v => v * 0.86) : skin);
    tube(G, arc(e, 0.005, 1.008), u => (R.lash ? 0.0014 : 0.0009) * (0.45 + 0.75 * Math.sin(PI * clamp(u * 0.92 + 0.04))), n(6, 5, 4), wL, { kind: KIND.suede, tint: [0.012, 0.008, 0.007] });
    if (R.lash && mid) for (let i = 0, m = hq ? 9 : 4; i < m; i++) { const f = s * lerp(-0.35, 1.12, i / (m - 1)), u = V3(Math.sin(f), 0.02, Math.cos(f)).multiplyScalar(LR * 1.005), L = 1.14 + 0.13 * (i / (m - 1)), v = u.clone().multiplyScalar(lerp(1, L, 0.55)), w2 = u.clone().multiplyScalar(L); v.y += 0.0012; w2.y += 0.0042; w2.x += s * 0.0012; tube(G, [u.add(e), v.add(e), w2.add(e)], k => 0.0008 * (1 - 0.75 * k), 4, wL, { kind: KIND.suede, tint: [0.012, 0.008, 0.007] }); }
    { const wB = () => [['brow', 0.75], ['head', 0.25]], bc = hairC.map(v => v * 0.62), at = (k, dy, inf) => { const x = lerp(0.0115, 0.0575, k), y = 0.0245 + 0.0062 * Math.sin(PI * Math.min(1, k * 0.80 + 0.06)) - 0.0070 * Math.max(0, k - 0.62) - R.browA * (k - 0.35) * 0.020 + dy, t = y / HH; return on(pt(s * Math.asin(clamp(x / (curve(T, W, t) || 1), 0, 0.999)), t, inf, R)); }, th = k => 0.0044 * R.brow * (0.55 + 0.55 * Math.sin(PI * Math.min(1, k * 0.72 + 0.22))) * (k > 0.8 ? lerp(1, 0.25, (k - 0.8) / 0.2) : 1);
      const m = n(12, 7, 4), up = 5; G.add(Array.from({ length: m }), 2 * up, 'plain', wB, { kind: KIND.hair, tint: bc, capLo: true, capHi: true, point: (i, a) => { const k = i / (m - 1); return at(k, Math.cos(a) * th(k), 0.0012 + 0.0016 * Math.sin(a) * s); } });
      if (hq) for (let i = 0; i < 46; i++) { const k = (i + 0.5) / 46, v = (r() - 0.45) * 1.5, h = th(k); tube(G, [at(clamp(k - 0.02), v * h, 0.0018), at(clamp(k + 0.045), v * h * 0.75 + h * 0.20, 0.0034), at(clamp(k + 0.105), v * h * 0.45 + h * 0.12, 0.0026)], u => 0.00072 * (1 - 0.6 * u), 4, wB, { kind: KIND.hair, tint: hairC.map(c => c * (0.55 + r() * 0.5)) }); } }
    const X0 = pt(s * 1.62, -0.10, 0, R), ec = mix3(skin, red, 0.45), E = (a, k, out) => Hx(s * (Math.abs(X0.x) + out - 0.0024 + 0.0052 * k * ss(0.6, -1, Math.cos(a))), (-0.0060 + Math.sin(a) * 0.0290 * k + 0.0030 * Math.cos(a)) * R.tall, -0.0080 + Math.cos(a) * 0.0165 * k - 0.0040 * Math.sin(a) * k);
    ball(G, Hx(s * (Math.abs(X0.x) + 0.0005), -0.008, -0.010), 0.0095, 0.0275, 0.0158, n(16, 9, 6), n(11, 6, 4), HW, { ...SK, tint: ec.map(v => v * 0.80) });
    if (mid) { tube(G, Array.from({ length: n(22, 10) }, (_, i, N = n(22, 10)) => E(lerp(-0.55, 4.45, i / (N - 1)), 1, 0.0062)), u => 0.0036 * (0.70 + 0.45 * Math.sin(PI * u)), n(9, 6), HW, { ...SK, tint: ec }); if (hq) { tube(G, Array.from({ length: 12 }, (_, i) => E(lerp(0.75, 4.1, i / 11), 0.62, 0.0070)), u => 0.0030 * (0.7 + 0.4 * Math.sin(PI * u)), 8, HW, { ...SK, tint: ec }); ball(G, Hx(s * (Math.abs(X0.x) + 0.0045), -0.0100, 0.0050), 0.0032, 0.0052, 0.0038, 10, 7, HW, { ...SK, tint: ec }); } ball(G, Hx(s * (Math.abs(X0.x) + 0.0055), -0.0330, -0.0040), 0.0042, 0.0075, 0.0068, n(12, 8), n(8, 6), HW, { ...SK, tint: ec });
      if (R.fem) { const c = Hx(s * (Math.abs(X0.x) + 0.0080), -0.0400, -0.0035); hq ? tube(G, Array.from({ length: 15 }, (_, i) => V3(c.x + s * 0.001, c.y - 0.0085 + Math.cos(i / 14 * 2 * PI) * 0.0095, c.z + Math.sin(i / 14 * 2 * PI) * 0.0095)), 0.0011, 6, HW, { kind: KIND.foam, tint: [0.80, 0.60, 0.20] }) : ball(G, c, 0.003, 0.003, 0.003, 6, 4, HW, { kind: KIND.foam, tint: [0.80, 0.60, 0.20] }); } }
  }
  if (mid) { const N = NOSE[R.nose], k = R.noseS, ny = N.y * lerp(1, k, 0.5); for (const s of [1, -1]) { const x = N.a * k * 0.50, t = (ny - 0.0070) / HH, p = pt(Math.asin(x / curve(T, W, t)), t, 0, R); ball(G, Hx(s * x, p.y - 0.0004, p.z - 0.0010), 0.0036 * k, 0.0019 * k, 0.0046 * k, n(12, 8), n(7, 5), HW, { kind: KIND.suede, tint: dark.map(v => v * 0.16) }, new THREE.Quaternion().setFromAxisAngle(X1, 0.45)); } }
  const hairs = (count, from, w) => { for (let i = 0; i < count; i++) { const P0 = from(i); if (P0) tube(G, P0, u => 0.0011 * (1.15 - 0.8 * u), 4, w, { kind: KIND.hair, tint: hairC.map(v => v * (0.62 + r() * 0.6)) }); } }, onFace = (x, y, inf) => { const t = y / HH; return on(pt(Math.asin(clamp(x / curve(T, W, t), -0.99, 0.99)), t, inf, R)); };
  if (R.stache) for (const s of [1, -1]) {
    const c = u => [s * lerp(0.0015, 0.0370, u), -0.0615 - 0.0105 * u * u - 0.002 * u]; tube(G, Array.from({ length: n(11, 7, 4) }, (_, i, N = n(11, 7, 4)) => { const u = i / (N - 1); return onFace(...c(u), 0.0030 + 0.002 * (1 - u)); }), u => 0.0058 * Math.pow(1 - u, 0.55) + 0.0007, n(9, 7, 5), HW, { kind: KIND.hair, tint: hairC.map(v => v * 0.8) });
    if (hq) hairs(60, () => { const u = r() * 0.8, [x, y] = c(u), v = (r() - 0.5) * 0.009 * (1 - u), L = 0.20; return [onFace(x, y + v, 0.0062), onFace(...c(u + L * 0.5).map((a, i) => i ? a + v * 0.8 : a), 0.0072 - 0.003 * u), onFace(...c(u + L).map((a, i) => i ? a + v * 0.4 - 0.001 : a), 0.0048 - 0.003 * u)]; }, HW);
  }
  if (o.beard > 0.5) { const m = n(18, 10, 6), top = a => (a < 0.62 ? lerp(MOUTH - 0.115, MOUTH + 0.02, ss(0.30, 0.62, a)) : lerp(MOUTH + 0.02, 0.02, ss(0.62, 1.45, a))); G.add(Array.from({ length: m }), nh, 'plain', (i, x, y, z) => jawW(x, y, z), { point: (i, th) => { const w = wp(th), a = Math.abs(w), k = i / (m - 1); return on(pt(w, lerp(-0.995, top(a), k), a > 1.85 ? -0.010 : i === m - 1 ? -0.0004 : 0.0062 * Math.min(1, (1 - k) * 5) + (hq ? 0.0008 * Math.sin(w * 40 + k * 9) : 0), R)); }, kind: KIND.hair, tint: hairC.map(v => v * 0.85) }); }
  if (o.glasses) { const G2 = { kind: KIND.foam, tint: [0.018, 0.013, 0.012] }, N = n(27, 14, 9), zf = 0.0965; for (const s of [1, -1]) { const e = FACE[s > 0 ? 'eyeF' : 'eyeB'].clone().add(HJ); tube(G, Array.from({ length: N }, (_, i) => { const a = i / (N - 1) * 2 * PI, sq = 1 + 0.10 * Math.cos(4 * a + PI); return V3(e.x + Math.cos(a) * 0.0235 * sq, e.y - 0.003 + Math.sin(a) * 0.0195 * sq, HC.z + zf - 0.010 * Math.abs(e.x + Math.cos(a) * 0.0235) / 0.06); }), 0.0017, n(7, 5, 4), HW, G2); const X0 = Math.abs(pt(1.6, 0, 0, R).x); tube(G, [Hx(s * 0.0590, 0.0040, zf - 0.011), Hx(s * (X0 - 0.004), 0.0060, 0.052), Hx(s * (X0 + 0.0040), 0.0060, 0.010), Hx(s * (X0 + 0.0045), -0.002, -0.014)], 0.0015, 5, HW, G2); } tube(G, [Hx(-0.0125, 0.002, zf + 0.001), Hx(0, 0.0045, zf + 0.004), Hx(0.0125, 0.002, zf + 0.001)], 0.0016, 5, HW, G2); }
  return { nh, wp, on };
}
