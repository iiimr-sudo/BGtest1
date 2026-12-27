import * as THREE from 'three';
import { krng } from './kit.js';
import { lampify } from './night.js';

const A = [791.7, 18.9], U = [0.53331, 0.84593], N = [-0.84593, 0.53331], ANG = Math.atan2(U[1], U[0]), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const P = (s, d) => [A[0] + U[0] * s + N[0] * d, A[1] + U[1] * s + N[1] * d], toSD = (x, y) => { const a = x - A[0], b = y - A[1]; return [a * U[0] + b * U[1], a * N[0] + b * N[1]]; };
export const LEVEL = 25.57, HALL = 1851, LOT = 1928;      // how high the plaza lies; the hall behind it; the lot that is really open ground
const IN = -0.3, OUT = 3.3, TOP = 6.3, SOUTH = -10, HIDE = 2.3;      // the plaza's edge beside the stair, its outer edge, where the stair arrives, its south edge; how far in the ground starts to be level
const BANK = { s0: 6.9, s1: 12.7, d1: 10.4 }, BED = { s0: -3.2, s1: 5.4, d0: 7.4, d1: 12.8 }, STEP = 0.46, DEEP = 1.3, ROWS = 5;
const TENTS = [[9.8, -4.9], [3.3, -7.3], [15.6, -7.0]], HALF = 2.1, RIM = 2.2, PEAK = 3.0, BOUNCE = 12.2;

export function mercadoPlan(D, L) {
  D.buildings[LOT] = [815, 31, 815.2, 31, 815, 31.2]; L.rise[LOT] = 3; if (L.lead) delete L.lead[LOT]; if (L.big) L.big.delete(LOT);      // open ground: what is left of it hides inside the hall
  for (const r of L.roads) { const q = r.p, at = (x, y) => Math.hypot(q[0] - x, q[1] - y) < 2;
    if (r.c === 'road' && at(826, 80) && q.length > 12) { r.c = 'ped'; }      // the lower terrace: brick, for people. The city's record of roadways does not have it either
    else if (r.c === 'foot' && at(794, 25)) r.p = q.slice(2); }
  for (const a of L.areas) if (a.c === 'green' && Math.hypot(a.r[0][0] - 779, a.r[0][1] - 23) < 2 && a.r[0].length < 14) a.r = [[...P(BED.s0, BED.d0), ...P(BED.s1, BED.d0), ...P(BED.s1, BED.d1), ...P(BED.s0, BED.d1)]];
  L.trees = L.trees.map(q => Math.hypot(q[0] - 788.7, q[1] - 9.7) < 1 ? [...P(-6.2, -4.7), ...q.slice(2)] : q);      // this one stands on the plaza's edge: three metres in, on level ground
  const ring = l => ({ m: 5, r: [l.flatMap(q => P(...q))] }); L.anden.push(ring([[-10, -19.5], [-10, OUT], [49, OUT], [49, -12.3], [0, -12.3], [0, -19.5]]), ring([[-14, 2], [-14, 17], [30, 17], [30, 2]]), ring([[-25, -14], [-25, 4], [-9, 4], [-9, -14]]));
  const st = (D.stairs || []).find(q => Math.hypot(q.line[0] - 783.2, q.line[1] - 10) < 1); if (st) { const [x, y] = st.line.slice(4, 6), n = st.LS.length, a = st.LS[2], e = 0.85, l = Math.hypot(st.line[6] - x, st.line[7] - y); st.line.splice(6, 2, x + (st.line[6] - x) / l * e, y + (st.line[7] - y) / l * e); st.LS[n - 1] = a + e;
    const keep = st.S.map((q, i) => [q, st.Z[i]]).filter(q => q[0] < a + 0.2); keep.push([a + 0.25, LEVEL], [a + e, LEVEL]); st.S = keep.map(q => q[0]); st.Z = keep.map(q => q[1]); }      // it ends on the plaza
  L.shape = shape;
}
const EDGE = [[SOUTH, -9.5], [SOUTH, IN], [TOP, IN], [TOP, OUT], [70, OUT]];
function shape(x, y, z, raw) {
  const [s, d] = toSD(x, y); if (s < -20 || s > 62 || d < -24 || d > 24) return z;
  const low = () => mix(z, raw(...P(s, 11)) + 0.025 * (11 - d), ss(-8, -3, s) * (1 - ss(46, 58, s)));
  if (d < (s > TOP ? OUT : IN) && s > (d < -9.5 ? SOUTH - 4 : SOUTH)) {
    let t = 99; for (let i = 0; i < EDGE.length - 1; i++) { const [a, b] = EDGE[i], [e, f] = EDGE[i + 1], l = (e - a) ** 2 + (f - b) ** 2, k = clamp(((s - a) * (e - a) + (d - b) * (f - b)) / l, 0, 1); t = Math.min(t, Math.hypot(s - a - (e - a) * k, d - b - (f - b) * k)); }
    if (t < HIDE) return Math.min(d > IN - HIDE - 0.1 && s > TOP ? low() : z, LEVEL - 0.35);
    return mix(z, LEVEL - 0.02, (1 - ss(46, 58, s)) * (d < -9.5 ? ss(SOUTH - 4, SOUTH + 2, s) : 1) * (s < 0 ? 1 - ss(13, 19, -d) : 1));
  }
  if (s > TOP - 14 && d < 11 && d >= (s > TOP ? OUT : 4)) return low();
  return z;
}

const BRICK = ['#9c5442', '#a65c47', '#944e3e', '#ad6450'], GREY = '#a7a297', WALL = '#8f897c';
export class Mercado {
  constructor(kit, { H, crowd }) {
    this.H = H; this.group = new THREE.Group(); this.tents = []; this.stand = []; this.solids = []; this.row = 0; this.from = null; this.pf = 0; const r = krng(1928); kit.layer = 'mercado';
    const V = (s, d, z) => [...P(s, d), z], Z = LEVEL, flat = () => { kit.ledges[kit.ledges.length - 1].push('flat'); };
    const tiles = (a, b, c, d, na, nb, up = 0.006) => { kit.quad(a, b, c, d, GREY, 'stone'); const at = (u, v) => [0, 1, 2].map(k => mix(mix(a[k], b[k], u), mix(d[k], c[k], u), v) + (k === 2 ? up : 0)), g = 0.07; for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) kit.quad(at((i + g) / na, (j + g) / nb), at((i + 1 - g) / na, (j + g) / nb), at((i + 1 - g) / na, (j + 1 - g) / nb), at((i + g) / na, (j + 1 - g) / nb), BRICK[Math.floor(r() * 4)], 'stone'); };
    const wall = (s0, d0, s1, d1, z0, z1 = z0, c = WALL) => { const n = Math.max(1, Math.round(Math.hypot(s1 - s0, d1 - d0) / 1.6)); for (let i = 0; i < n; i++) { const p = [mix(s0, s1, i / n), mix(d0, d1, i / n)], q = [mix(s0, s1, (i + 1) / n), mix(d0, d1, (i + 1) / n)], za = mix(z0, z1, i / n), zb = mix(z0, z1, (i + 1) / n); kit.quad([...P(...p), H(...P(...p)) - 0.6], [...P(...q), H(...P(...q)) - 0.6], [...P(...q), zb], [...P(...p), za], c, 'stone'); } };
    const slab = (s0, s1, d0, d1, z, along = 's') => { const m = along === 's' ? [[s0, (d0 + d1) / 2], [s1, (d0 + d1) / 2], d1 - d0] : [[(s0 + s1) / 2, d0], [(s0 + s1) / 2, d1], s1 - s0]; kit.ledge(...P(...m[0]), ...P(...m[1]), m[2], z, z, true); flat(); tiles(V(s0, d1, z), V(s0, d0, z), V(s1, d0, z), V(s1, d1, z), Math.max(1, Math.round((d1 - d0) / 1.9)), Math.max(1, Math.round((s1 - s0) / 1.9))); };
    const coping = (p, q, w, za, zb, c = GREY, h = 0.3) => { const a = P(...p), b = P(...q), l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, o = w / 2, k = [[a, za, -o], [b, zb, -o], [b, zb, o], [a, za, o]].map(([e, z, f]) => [e[0] - uy * f, e[1] + ux * f, z]), dn = e => [e[0], e[1], e[2] - h];
      kit.ledge(...a, ...b, w, za, zb, true); if (Math.abs(za - zb) < 0.02) flat(); for (const f of [-o, o]) kit.rail(a[0] - uy * f, a[1] + ux * f, za, b[0] - uy * f, b[1] + ux * f, zb, 0);
      kit.quad(k[0], k[1], k[2], k[3], c, 'stone'); for (let i = 0; i < 4; i++) { const e = k[i], f = k[(i + 1) % 4]; kit.quad(dn(e), dn(f), f, e, c, 'stone'); } };
    slab(TOP - 0.05, 30, OUT - 4, OUT, Z); slab(-6, TOP, IN - 4, IN, Z); slab(SOUTH, -6, -9.6, IN, Z, 'd'); wall(TOP, OUT, 30, OUT, Z - 0.02); wall(SOUTH, IN, TOP, IN, Z - 0.02); wall(TOP, IN, TOP, OUT, Z - 0.02);
    { const d0 = -16.6, d1 = -20.5, z0 = Z + 7.68, z1 = Z + 7.37; kit.ledge(...P(9.8, d0), ...P(9.8, d1), 11, z0, z1, true); flat(); const col = ['#8a6a4a', '#7b5d41', '#96765a', '#836449']; for (let i = 0; i < 22; i++) { const s = 4.3 + i * 0.5, e = s + 0.47, j = r() * 0.25; kit.quad(V(s, d0 + j, z0), V(e, d0 + j, z0), V(e, d1 - j, z1), V(s, d1 - j, z1), col[(r() * 4) | 0], 'wood'); } }
    { const a = P(BANK.s1 + 0.8, OUT), b = P(17.6, OUT); kit.walls.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], nx: N[0], ny: N[1], bot: H(...P(16, OUT + 1)) - 0.5, top: Z }); }      // tall enough to ride along
    const band = (s0, d0, s1, d1) => { const l = Math.hypot(s1 - s0, d1 - d0), n = Math.ceil(l / 2), a = [(s1 - s0) / l, (d1 - d0) / l], w = 0.11; for (let i = 0; i < n; i++) { const c = [[i, -w], [i, w], [i + 1, w], [i + 1, -w]].map(([t, o]) => { const q = P(s0 + a[0] * l * t / n - a[1] * o, d0 + a[1] * l * t / n + a[0] * o); return [...q, H(...q) + 0.018]; }), nz = (c[1][0] - c[0][0]) * (c[3][1] - c[0][1]) - (c[1][1] - c[0][1]) * (c[3][0] - c[0][0]); nz > 0 ? kit.quad(...c, GREY, 'stone') : kit.quad(c[3], c[2], c[1], c[0], GREY, 'stone'); } };
    for (const d of [-7.6, -11.2]) band(-5.5, d, 26, d); for (let s = -5; s < 26; s += 3.9) band(s, s > TOP ? -0.8 : -4.4, s, -12.2);
    { const { s0, s1, d1 } = BANK, zl = Math.min(...[s0, (s0 + s1) / 2, s1].map(s => H(...P(s, d1)))) - 0.03, m = (s0 + s1) / 2; kit.ledge(...P(m, d1), ...P(m, OUT), s1 - s0, zl, Z, false); kit.ledges[kit.ledges.length - 1].push('bank'); this.foot = zl;
      tiles(V(s0, d1, zl), V(s0, OUT, Z), V(s1, OUT, Z), V(s1, d1, zl), 4, 3); for (const s of [s0, s1]) { wall(s, d1, s, OUT, zl, Z); }
      kit.rail(...V(s0, OUT, Z + 0.05), ...V(s1, OUT, Z + 0.05), 0); const a = V(s0, OUT, Z + 0.05), b = V(s1, OUT, Z + 0.05); kit.rod(...a, ...b, 0.05, '#7d8386', 'metal', 8);
      coping([s1 + 0.25, d1 - 0.4], [s1 + 0.25, OUT - 0.1], 0.5, zl + 0.72, Z + 0.5); wall(s1 + 0.5, d1 - 0.4, s1 + 0.5, OUT, zl + 0.6, Z + 0.4); }
    coping([-9.4, IN - 0.24], [TOP - 0.7, IN - 0.24], 0.44, Z + 0.46, Z + 0.46); coping([13.6, OUT - 0.26], [17.4, OUT - 0.26], 0.46, Z + 0.46, Z + 0.46);
    { const K = [[18.6, Z + 0.5], [18.0, Z + 0.5], [11.7, 24.2], [10.3, 24.2], [7.4, 23.18], [5.6, 23.05]], q = L => { const t = L - 6, x = 786.64 + 0.5736 * t, y = 14.92 + 0.8191 * t; return toSD(x - 0.8191 * 2.02, y + 0.5736 * 2.02); }; for (let i = 0; i + 1 < K.length; i++) { const [a, za] = K[i], [b, zb] = K[i + 1]; coping(q(b), q(a), 0.5, zb, za); const e = q(a), f = q(b); wall(e[0], e[1] + 0.24, f[0], f[1] + 0.24, za - 0.25, zb - 0.25); } }
    for (let k = 1; k <= ROWS; k++) { const z = Z - STEP * k, s1 = SOUTH - DEEP * (k - 1), s0 = s1 - DEEP; kit.ledge(...P((s0 + s1) / 2, -9.4), ...P((s0 + s1) / 2, IN), DEEP, z, z, true); flat(); kit.rail(...V(s0 + 0.04, -9.4, z), ...V(s0 + 0.04, IN, z), 0); tiles(V(s0, IN, z), V(s0, -9.4, z), V(s1, -9.4, z), V(s1, IN, z), 5, 1); wall(s0, -9.4, s0, IN, z, z, GREY); wall(s0, IN, s1, IN, z, z, GREY); if (k === 1) wall(SOUTH, -9.6, SOUTH, IN, Z, Z, GREY); }
    kit.rail(...V(SOUTH + 0.04, -9.4, Z), ...V(SOUTH + 0.04, IN, Z), 0);
    { const { s0, s1, d0, d1 } = BED, c = [[s0, d0], [s0, d1], [s1, d1], [s1, d0]], h = 0.5, za = H(...P(s0, (d0 + d1) / 2)) + h, zb = H(...P(s1, (d0 + d1) / 2)) + h, m = (d0 + d1) / 2, zt = s => mix(za, zb, (s - s0) / (s1 - s0)); kit.ledge(...P(s0, m), ...P(s1, m), d1 - d0, za, zb, true);
      kit.quad(V(s0 + 0.3, d1 - 0.3, za - 0.03), V(s0 + 0.3, d0 + 0.3, za - 0.03), V(s1 - 0.3, d0 + 0.3, zb - 0.03), V(s1 - 0.3, d1 - 0.3, zb - 0.03), '#4a3a28', 'rag');
      for (let i = 0; i < 4; i++) { const [a, b] = [c[i], c[(i + 1) % 4]]; wall(...a, ...b, zt(a[0]), zt(b[0]), GREY); kit.rail(...V(...a, zt(a[0])), ...V(...b, zt(b[0])), 0); const e = 0.32, I = q => [q[0] + (q[0] === s0 ? e : -e), q[1] + (q[1] === d0 ? e : -e)], A2 = I(a), B2 = I(b), k = [V(...a, zt(a[0])), V(...A2, zt(a[0])), V(...B2, zt(b[0])), V(...b, zt(b[0]))]; kit.quad(...k, GREY, 'stone'); }
      for (let i = 0; i < 11; i++) { const s = mix(s0 + 1.1, s1 - 1.1, (i % 6) / 5) + r() * 0.5, d = mix(d0 + 1.2, d1 - 1.2, i < 6 ? 0.2 + r() * 0.2 : 0.7 + r() * 0.2); kit.bush(...P(s, d), zt(s) + 0.22, 0.5 + r() * 0.35, ['#5d7348', '#4f6540', '#6f8f55'][i % 3], 9, 0.8, zt(s)); } }
    for (const [s, d, a] of [[-0.6, -2.4, 0], [3.6, -2.4, 0], [15.4, -1.2, 0]]) { const p = P(s, d), l = 2.2, w = 0.62, th = ANG + a, x = Math.cos(th) * l / 2, y = Math.sin(th) * l / 2; kit.ledge(p[0] - x, p[1] - y, p[0] + x, p[1] + y, w, Z + 0.48, Z + 0.48, true); flat(); for (const o of [-w / 2, w / 2]) kit.rail(p[0] - x - Math.sin(th) * o, p[1] - y + Math.cos(th) * o, Z + 0.48, p[0] + x - Math.sin(th) * o, p[1] + y + Math.cos(th) * o, Z + 0.48, 4);
      for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 0.155; kit.box(p[0] - Math.sin(th) * o, p[1] + Math.cos(th) * o, Z + 0.36, l, 0.14, 0.12, { a: th, c: ['#7a5334', '#6d4a2f', '#83603d'][i % 3], mat: 'wood' }); } for (const e of [-0.75, 0.75]) kit.box(p[0] + Math.cos(th) * e, p[1] + Math.sin(th) * e, Z, 0.34, 0.5, 0.37, { a: th, c: '#8e897d', mat: 'stone' }); }
    const cloth = new THREE.MeshStandardMaterial({ color: '#efece2', roughness: 0.9, side: THREE.DoubleSide }); cloth.userData.moving = true;
    for (const [s, d] of TENTS) { const c = P(s, d), z = H(...c), g = new THREE.BufferGeometry(), Q = [], n = 6, E = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      const h = (a, b) => RIM + (PEAK - RIM) * Math.pow(1 - Math.max(Math.abs(a), Math.abs(b)), 1.35), W = (a, b, y) => { const q = P(s + a * HALF, d + b * HALF); return [q[0] - c[0], y, -(q[1] - c[1])]; };
      for (let i = 0; i < n * 2; i++) for (let j = 0; j < n * 2; j++) { const a = i / n - 1, b = j / n - 1, e = 1 / n, k = [[a, b], [a + e, b], [a + e, b + e], [a, b + e]].map(([p, q]) => W(p, q, h(p, q) - RIM)); Q.push(...k[0], ...k[1], ...k[2], ...k[0], ...k[2], ...k[3]); }
      for (let i = 0; i < 4; i++) { const [a, b] = [E[i], E[(i + 1) % 4]]; for (let j = 0; j < 8; j++) { const p = t => [mix(a[0], b[0], t), mix(a[1], b[1], t)], t0 = j / 8, t1 = (j + 1) / 8, m = (t0 + t1) / 2, u = W(...p(t0), 0), v = W(...p(t1), 0), w = W(...p(m), -0.3); w[1] = -0.3; Q.push(...u, ...v, v[0], -0.16, v[2], ...u, v[0], -0.16, v[2], u[0], -0.16, u[2], u[0], -0.16, u[2], v[0], -0.16, v[2], ...w); } }
      g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, cloth); m.castShadow = m.receiveShadow = true; m.position.set(c[0], z + RIM, -c[1]); this.group.add(m); this.tents.push({ s, d, x: c[0], y: c[1], z, m, k: 0, v: 0, h });
      kit.layer = 'mtent'; for (const [a, b] of E) { const p = P(s + a * (HALF - 0.05), d + b * (HALF - 0.05)); kit.rod(...p, z, ...p, z + RIM, 0.035, '#c9ccca', 'metal', 6); kit.block(...p, 0.12, 0.12, ANG); } kit.layer = 'mercado'; }
    const turn = new THREE.Matrix4().makeRotationY(Math.PI), put = (set, name, s, d, up = 0, a = 0, l = 0, w = 0, h = 0) => { const p = P(s, d), z = H(...p) + 0.005; kit.places.push({ ...(set ? { set } : {}), name, x: p[0], y: p[1], z: z + up, m: kit.frame(...p, z + up, ANG + a).m.clone().multiply(turn) }); if (l) { const c = Math.cos(ANG + a) / 2, q = Math.sin(ANG + a) / 2; this.solids.push([[[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([i, j]) => [p[0] + c * l * i - q * w * j, p[1] + q * l * i + c * w * j]), z + h]); } };
    for (const [s, d, what] of [[...TENTS[0], 'table-fruit'], [...TENTS[1], 'table-fruit'], [...TENTS[2], 'table-bags']]) { put('market', what, s - 0.35, d - 0.95, 0, 0, 2.1, 0.81, 1); for (const [o, e, n] of [[1.25, -1.0, 3], [1.3, -0.55, 2], [-1.75, -1.05, 2]]) { for (let i = 0; i < n; i++) put('', 'crate', s + o, d + e, i * 0.285, (r() - 0.5) * 0.12, i ? 0 : 0.42, 0.32, n * 0.29); } }
    if (crowd) { const at = (s, d, a, pose, o) => { const p = P(s, d); crowd.add(...p, ANG + a, pose, { z: LEVEL, ...o }); }; at(2.6, -8.3, 1.2, 'idle', { type: 'student' }); at(3.9, -8.5, 2.1, 'hips'); at(16.4, -8.4, 2.6, 'idle'); at(-7.6, -4.6, -2.4, 'cross', { type: 'student' }); }
    kit.zone(...P(3.6, -4.6), 28.4, 16.4, ANG); kit.zone(...P(2, 8), 24, 10.5, ANG); kit.zone(...P(-13.4, -4.8), 7.6, 9.6, ANG); kit.zone(...P(0, 1.8), 14, 4.2, ANG); kit.layer = '';
  }
  dress(tent) { if (!tent) return; for (const t of this.tents) { const o = tent.clone(); o.scale.set(HALF * 2 / 2.43, t.tall = PEAK / 2.81, HALF * 2 / 2.33); o.rotation.y = ANG; o.position.set(t.x, t.z, -t.y); o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.material.side = THREE.DoubleSide; } }); t.hers = o; t.m.visible = false; this.group.add(o); } for (const o of this.stand) o.visible = false; lampify(this.group); }
  step(S, dt, o) {
    const feet = S.z - 0.1, was = this.pf; this.pf = feet; for (const t of this.tents) if (t.k || t.v) { t.v += (-190 * t.k - 9 * t.v) * dt; t.k += t.v * dt; if (Math.abs(t.k) + Math.abs(t.v) < 0.004) t.k = t.v = 0; t.m.scale.y = Math.max(0.1, 1 + t.k); t.m.position.y = t.z + RIM + t.k * 0.5; if (t.hers) t.hers.scale.y = t.tall * (1 + t.k * 0.22); }
    if (!S.combo.mult && !S.air) this.row = 0; if (!S.air) this.last = null;
    if (S.air && !this.from) this.from = [...toSD(S.x, S.y), feet]; else if (!S.air && this.from) { const [s, d, z] = this.from; this.from = null; if (S.bailT <= 0 && !S.grind && !S.hook && !S.wall && !S.skitch) { const [s1, d1] = toSD(S.x, S.y); if (s > SOUTH && s < 18 && s1 > -12 && s1 < 20) { if (d < OUT + 0.4 && d1 > OUT && z > LEVEL - 0.4 && feet < z - 2.6) o.comboAdd('El Murallón', 600); else if (d > OUT - 0.6 && d1 < -12.3 && feet > LEVEL + 4) o.comboAdd('Al tejado del mercado', 900); } } }
    if (!S.air || S.vz > 0 || S.bailT > 0 || S.foot) return; const [s, d] = toSD(S.x, S.y); if (s < -4 || s > 22 || d < -13 || d > 0) return;
    for (const t of this.tents) { const a = (s - t.s) / HALF, b = (d - t.d) / HALF; if (Math.abs(a) > 1.06 || Math.abs(b) > 1.06) continue; const z = t.z + t.h(clamp(a, -1, 1), clamp(b, -1, 1)); if (feet > z || was < z - 0.12) continue;
      const sp = Math.hypot(S.vx, S.vy), dir = Math.atan2(S.vy, S.vx), turn = (x, y) => Math.abs(Math.atan2(Math.sin(Math.atan2(y - S.y, x - S.x) - dir), Math.cos(Math.atan2(y - S.y, x - S.x) - dir))); const slow = sp < 1.5; this.same = slow && this.last === t ? (this.same || 0) + 1 : 0; this.last = t; if (!o.launch(BOUNCE * Math.pow(0.78, this.same))) return; t.v = -7; this.row++;
      if (slow) { const l = Math.hypot(S.x - t.x, S.y - t.y), k = 1 + this.same * 0.7, ux = l > 0.3 ? (S.x - t.x) / l : -N[0], uy = l > 0.3 ? (S.y - t.y) / l : -N[1]; S.vx = ux * k; S.vy = uy * k; }      // straight up and down for ever is no fun: the cloth gives less each time and lets you slide off
      o.comboAdd('Carpa', 160); if (this.row === 3) { o.find('carpas'); o.comboAdd('De carpa en carpa', 600); }
      let q = null, qa = 0.62; for (const e of this.tents) if (e !== t && turn(e.x, e.y) < qa) { qa = turn(e.x, e.y); q = [e.x, e.y, e.z + 2.6]; } const rf = P(s - Math.tan(clamp(Math.atan2(-(S.vx * U[0] + S.vy * U[1]), -(S.vx * N[0] + S.vy * N[1])), -0.8, 0.8)) * (d + 13.6), -13.6); if (turn(...rf) < Math.min(qa, 0.62)) q = [...rf, o.eave + 0.5];
      if (q && sp > 1.5) { const hi = BOUNCE * BOUNCE / 32 + z - q[2], T = BOUNCE / 16 + Math.sqrt(2 * Math.max(0.15, hi) / 18), l = Math.hypot(q[0] - S.x, q[1] - S.y), v = l / T; if (v < 11) { S.vx = (q[0] - S.x) / T; S.vy = (q[1] - S.y) / T; } }
      return 'tent'; }
  }
}
