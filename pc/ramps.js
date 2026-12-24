import * as THREE from 'three';
const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export const SWEEP = { R: 1.75, h: 1.35, shelf: 0.42, end: 1.7 }; SWEEP.D = Math.sqrt(SWEEP.R ** 2 - (SWEEP.R - SWEEP.h) ** 2);
export const BENCH = { d: 1.1, h: 0.5, end: 1.55 }, TONGUE = { w: 1.55, slope: 0.36, top: 2.6 };
export const sweepK = (p, lat) => smooth((p.w / 2 - Math.abs(lat)) / p.end);
export function sweepZ(p, d, lat) { const q = d <= 0 ? 0 : d < p.D ? p.R - Math.sqrt(p.R * p.R - d * d) : p.h; return p.z0 + p.k * lat + sweepK(p, lat) * q; }

export function planRamps({ cand, H, HS, roadFar, freeAt, houseAt, tiled, chapel, lanes, murals, STAIRS, stops = [], more = true }) {      // more = false (?fewer): only the first ones, to compare rides with older versions
  const out = { sweeps: [], benches: [], tongues: [], sides: [], walls: [] }, at = (c, s, d) => [c.ax + c.tx * s + c.nx * d, c.ay + c.ty * s + c.ny * d], top = HS;
  const inLane = (x, y) => lanes.some(r => { for (let i = 0; i + 1 < r.pts.length; i++) if (seg(x, y, ...r.pts[i], ...r.pts[i + 1]) < 7) return true; return false; });      // the old funnel street stays as it is
  const far = (list, x, y, d) => list.every(o => Math.hypot(o.x - x, o.y - y) > d), taken = (c, s0, s1) => out.walls.some(w => w.bi === c.bi && w.ea === c.ax + ',' + c.ay && s0 < w.s1 + 0.4 && s1 > w.s0 - 0.4) || murals.some(m => m.bi === c.bi && Math.hypot(m.ea[0] - c.ax, m.ea[1] - c.ay) < 0.01 && s0 < m.s1 + 0.5 && s1 > m.s0 - 0.5);
  const clear = (c, s0, s1, d0, d1, body) => { for (let s = s0; s <= s1 + 0.01; s += 0.6) for (let d = d0; d <= d1; d += 0.5) { const [x, y] = at(c, s, d); if (d <= body ? !freeAt(x, y) : houseAt(x, y) >= 0) return false; } return true; };
  const kerbside = (c, s0, s1, d) => { for (let s = s0; s <= s1 + 0.01; s += 0.6) if (roadFar(...at(c, s, d)) < 0.08) return false; return true; };      // nothing built may reach onto the roadway
  const runUp = (c, s0, s1) => { let n = 0, ok = 0; for (let s = s0; s <= s1; s += 0.5) { n++; let q = true; for (let d = 3; d <= 7 && q; d += 0.5) q = freeAt(...at(c, s, d)); if (q) ok++; } return ok >= n * 0.7; };      // room to roll at it
  const walls = cand.filter(c => c.bi !== chapel && !inLane(c.mx, c.my) && !stops.some(q => Math.hypot(q[0] - c.mx, q[1] - c.my) < 13)), use = (c, s0, s1) => out.walls.push({ bi: c.bi, ea: c.ax + ',' + c.ay, s0, s1 });
  const bays = (c, lo, hi) => { const nb = Math.max(1, Math.round(c.len / 3.2)), b = c.len / nb, l = []; for (let n = Math.min(nb, Math.floor(hi / b)); n * b >= lo && n > 0; n--) for (let k = 0; k + n <= nb; k++) l.push([k * b + 0.12, (k + n) * b - 0.12]); return l; };      // whole bays, so no door is cut in half
  const tongues = (max, gap) => { for (const c of walls) {
    if (out.tongues.length >= max) break; if (!tiled(c.bi) || c.h < 1.5 || c.h > 4.6 || c.len < 6 || !far(out.tongues, c.mx, c.my, gap)) continue; const T = TONGUE; let done = false;
    for (const dir of [1, -1]) { if (done) break; const e = dir > 0 ? c.len - 0.25 : 0.25, S = q => e - dir * q, m = T.w / 2 + 0.02;       // q: metres back from the high end
      for (let L = 4; L <= Math.min(13, c.len + 3) && !done; L += 0.5) { const [fx, fy] = at(c, S(T.top + L), m), z = top(fx, fy); if ((c.zt - z) / L > T.slope || c.zt - z < 1.2) continue;
        let ok = true; for (let q = 0; q <= T.top + L + 5 && ok; q += 0.5) for (const d of q > T.top + L ? [0.6, 1.2, 2] : [0.25, 0.8, 1.6, 2.1]) if (!freeAt(...at(c, S(q), d))) { ok = false; break; }
        for (let q = 0; q <= L && ok; q += 0.5) { const [x, y] = at(c, S(T.top + q), m); if (c.zt - (c.zt - z) * q / L < H(x, y) - 0.02) ok = false; }
        const s0 = Math.max(0, Math.min(S(0), S(T.top + L))), s1 = Math.min(c.len, Math.max(S(0), S(T.top + L))); if (!ok || taken(c, s0, s1) || !kerbside(c, s0, s1, m + T.w / 2)) continue;
        const [bx, by] = at(c, S(T.top), m), [ex, ey] = at(c, S(0), m); out.tongues.push({ ax: fx, ay: fy, bx, by, ex, ey, w: T.w, za: z + 0.02, zb: c.zt, x: c.mx, y: c.my, nx: c.nx, ny: c.ny, bi: c.bi, ply: true, wall: [c.ax, c.ay, c.bx, c.by] }); use(c, s0, s1); done = true; } }
  } };
  const across = (c, x, y) => out.sweeps.some(o => { const l = Math.hypot(o.x - x, o.y - y); return l > 5 && l < 15 && o.ux * c.nx + o.uy * c.ny > 0.85 && Math.abs((o.x - x) * c.tx + (o.y - y) * c.ty) < 3; });
  const sweeps = (max, gap, size = 1, pair = false) => { for (const c of walls) {
    if (out.sweeps.length >= max) break; if (c.h < 2.1 * size || c.len < 5.8 || (!pair && !far(out.sweeps, c.mx, c.my, gap))) continue; const P = size === 1 ? SWEEP : { R: SWEEP.R * size, h: SWEEP.h * size, D: SWEEP.D * size, shelf: SWEEP.shelf, end: SWEEP.end * size }, foot = P.D + P.shelf, body = foot + 0.6;
    for (const [s0, s1] of bays(c, 5.6, 12)) { const w = s1 - s0, sm = (s0 + s1) / 2, [x, y] = at(c, sm, 1); if (taken(c, s0, s1) || (pair ? !far(out.sweeps, x, y, 5) || !across(c, x, y) : !far(out.sweeps, x, y, gap)) || (size > 1 && w < 7)) continue;
      const g = [s0, (s0 + sm) / 2, sm, (s1 + sm) / 2, s1].map(s => top(...at(c, s, foot + 0.12))), k = (g[4] - g[0]) / w; if (Math.abs(k) > 0.17 || g.some((z, i) => Math.abs(z - (g[0] + (g[4] - g[0]) * i / 4)) > 0.09)) continue;
      const near = H(...at(c, sm, 0.3)) - g[2]; if (near > 0.5 || near < -0.4 || !kerbside(c, s0, s1, foot) || !clear(c, s0, s1, 0.3, Math.max(2.7, body), Math.max(2.7, body)) || !runUp(c, s0 + w * 0.2, s1 - w * 0.2) || (size > 1 && !clear(c, s0 + 1, s1 - 1, body, 8, 7))) continue;
      const [ax, ay] = at(c, sm, foot), [bx, by] = at(c, sm, 0); out.sweeps.push({ ...P, end: Math.min(P.end, w * 0.27), ax, ay, bx, by, ux: -c.nx, uy: -c.ny, w, z0: g[2] - 0.004, k: c.nx * c.ty - c.ny * c.tx > 0 ? -k : k, x, y, bi: c.bi, wallTop: c.zt, size }); use(c, s0, s1); break; }
  } };
  const benches = (max, gap) => { for (const c of walls) {
    if (out.benches.length >= max) break; if (c.h < 2.1 || c.len < 6.4 || !far(out.benches, c.mx, c.my, gap)) continue; const B = BENCH;
    for (const [s0, s1] of bays(c, 6.2, 13)) { const sm = (s0 + s1) / 2, [x, y] = at(c, sm, 1); if (taken(c, s0, s1) || !far(out.sweeps, x, y, 9) || !kerbside(c, s0, s1, B.d) || !clear(c, s0 - 1, s1 + 1, 0.3, 2.4, 2.4)) continue;
      const P = [s0, s0 + B.end, s1 - B.end, s1].map(s => at(c, s, B.d / 2)), g = P.map(p => top(...p)), o = P.map((p, i) => [p[0] + c.nx * B.d / 2, p[1] + c.ny * B.d / 2, g[i] + (i % 3 ? B.h : 0.02)]); if (Math.abs(g[3] - g[0]) / (s1 - s0) > 0.19) continue;
      out.benches.push({ P: P.map((p, i) => [...p, g[i] + (i % 3 ? B.h : 0.02)]), edge: o, w: B.d, x, y, nx: c.nx, ny: c.ny, bi: c.bi }); use(c, s0, s1); break; }
  } };
  tongues(4, 28); sweeps(12, 13); benches(9, 16);      // the first ones stay where they always were
  if (more) { sweeps(20, 11, 1.6); sweeps(26, 0, 1.6, true); sweeps(38, 0, 1, true); sweeps(46, 9.5); tongues(10, 15); benches(20, 9); }      // and many more (22 December 2026): big ones where there is room, some facing each other
  STAIRS.forEach(sw => { if (sw.w < 3.4) return; const total = sw.LS[sw.LS.length - 1];
    const pt = (q, off) => { let i = 0; while (i + 2 < sw.LS.length && sw.LS[i + 1] < q) i++; const [ax, ay] = sw.pts[i], [bx, by] = sw.pts[i + 1], l = sw.LS[i + 1] - sw.LS[i] || 1, t = (q - sw.LS[i]) / l; return [ax + (bx - ax) * t - (by - ay) / l * off, ay + (by - ay) * t + (bx - ax) / l * off]; };
    for (const f of sw.F) { if (f.n < 4) continue; const len = f.b - f.a, rise = f.n * f.riser; for (const o of [1, -1]) { const off = o * (sw.w - 0.9) / 2, pts = [], n = Math.max(1, Math.round(len / 2));      // from the first step's edge to one tread past the last
        for (let i = 0; i <= n; i++) { const d = f.tread + len * i / n, q = f.up ? f.a + d : f.b - d; if (q < sw.LS[0] || q > total) break; pts.push([...pt(q, off), f.zu + 0.03 - rise * i / n]); } if (pts.length > 1) out.sides.push({ pts, w: 0.9 }); } } });
  return out;
}

export function drawRamps(plan, { H, mats, only = null }) {
  const all = only !== 'under', IN = all ? 0 : 0.025;
  const g = new THREE.Group(), B = {}, buf = m => B[m] || (B[m] = { P: [], U: [], C: [], I: [] });
  const v = (b, x, y, z, u, w, c = 1) => { b.P.push(x, z, -y); b.U.push(u, w); b.C.push(c, c, c); return b.P.length / 3 - 1; }, quad = (b, i, j, k, l) => b.I.push(i, j, k, i, k, l);
  if (all) for (const p of plan.sweeps) { const lx = -p.uy, ly = p.ux, nl = Math.ceil(p.w / 0.3), nd = 12, pt = (d, l) => [p.ax + p.ux * d + lx * l, p.ay + p.uy * d + ly * l, sweepZ(p, d, l)], b = buf('paving'), s = buf('stone'); let row = null;
    for (let i = 0; i <= nl; i++) { const l = (i / nl - 0.5) * p.w, r = []; for (let j = 0; j <= nd; j++) { const a = Math.asin(p.D / p.R) * j / nd, d = p.R * Math.sin(a); r.push(v(b, ...pt(d, l), l / 2.56, a * p.R / 2.56)); } if (row) for (let j = 0; j < nd; j++) quad(b, row[j], r[j], r[j + 1], row[j + 1]); row = r; }
    let q = null; for (let i = 0; i <= nl; i++) { const l = (i / nl - 0.5) * p.w, k = sweepK(p, l), up = 0.035 * k, r = [[p.D - 0.07, -0.13 * k], [p.D - 0.07, up], [p.D + 0.02, up + 0.01 * k], [p.D + p.shelf + 0.05, up]].map(([d, z]) => { const c = pt(p.D + 0.001, l), e = pt(d, l); return v(s, e[0], e[1], c[2] + z, l / 2, d / 2, 1.05); }); if (q) for (let j = 0; j < 3; j++) quad(s, q[j], r[j], r[j + 1], q[j + 1]); q = r; } }
  const slab = (m, A, C, w, u0 = 0, top = true) => { const L = Math.hypot(C[0] - A[0], C[1] - A[1]), ux = (C[0] - A[0]) / L, uy = (C[1] - A[1]) / L, b = buf(m), s = buf('stone'), n = Math.ceil(L / 1), P = (t, o) => [A[0] + ux * L * t - uy * o, A[1] + uy * L * t + ux * o], Z = t => A[2] + (C[2] - A[2]) * t;
    for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, h = w / 2; if (top) quad(b, v(b, ...P(t0, h), Z(t0), w / 1.6, u0 + t0 * L / 1.6), v(b, ...P(t0, -h), Z(t0), 0, u0 + t0 * L / 1.6), v(b, ...P(t1, -h), Z(t1), 0, u0 + t1 * L / 1.6), v(b, ...P(t1, h), Z(t1), w / 1.6, u0 + t1 * L / 1.6));
      for (const o of [IN - h, h - IN]) { const a = P(t0, o), c = P(t1, o); quad(s, v(s, ...a, H(...a) - 0.2, t0 * L / 2, 0, 0.8), v(s, ...c, H(...c) - 0.2, t1 * L / 2, 0, 0.8), v(s, ...c, Z(t1) - IN, t1 * L / 2, 0.5, 0.95), v(s, ...a, Z(t0) - IN, t0 * L / 2, 0.5, 0.95)); } }
    for (const t of [IN / L, 1 - IN / L]) { const a = P(t, IN - w / 2), c = P(t, w / 2 - IN); quad(s, v(s, ...a, H(...a) - 0.2, 0, 0, 0.8), v(s, ...c, H(...c) - 0.2, w / 2, 0, 0.8), v(s, ...c, Z(t) - IN, w / 2, 0.5, 0.95), v(s, ...a, Z(t) - IN, 0, 0.5, 0.95)); } };
  for (const o of plan.tongues) { slab('tile', [o.ax, o.ay, o.za], [o.bx, o.by, o.zb], o.w, 0, all); slab('tile', [o.bx, o.by, o.zb], [o.ex, o.ey, o.zb], o.w, 0, all); }
  if (all) for (const o of plan.benches) for (let i = 0; i < 3; i++) slab('stone', o.P[i], o.P[i + 1], o.w);
  for (const o of plan.sides) { const n = o.pts.length; for (let i = 0; i + 1 < n; i++) slab('stone', o.pts[i], o.pts[i + 1], 0.9, 0, all); }
  for (const m in B) { const b = B[m], q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(b.P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(b.U, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(b.C, 3)); q.setIndex(b.I); q.computeVertexNormals(); const o = new THREE.Mesh(q, mats[m]); o.castShadow = o.receiveShadow = true; g.add(o); }
  g.name = 'ramps'; return g;
}

export function dressRamps(plan, parts, brick = null, onBrick = () => 0) {      // brick: the curled-up paving in brick, for where the ground is brick (1 the brown of the squares, 2 the red of the pavements)
  const tints = new Map(), red = brick && Object.fromEntries(['sweep-mid', 'sweep-end'].filter(k => brick[k]).map(k => { const o = brick[k].clone(); o.traverse(m => { if (!m.isMesh) return; if (!tints.has(m.material)) { const q = m.material.clone(); q.color.multiply(new THREE.Color(0.86, 0.36, 0.3)); tints.set(m.material, q); } m.material = tints.get(m.material); }); return [k, o]; }));
  const need = ['sweep-mid', 'sweep-end', 'bench-mid', 'bench-end', 'roof-mid', 'roof-foot', 'stair-side']; if (need.some(k => !parts[k])) return null;
  const B = new Map(), FOOT = SWEEP.D + SWEEP.shelf;
  const put = (name, f, X, Y, tilt = 0, turn = false, from = parts) => from[name].traverse(o => { if (!o.isMesh) return; let b = B.get(o.material); if (!b) B.set(o.material, b = { P: [], N: [], U: [], I: [] });
    const p = o.geometry.attributes.position, n = o.geometry.attributes.normal, u = o.geometry.attributes.uv, ix = o.geometry.index, base = b.P.length / 3, m = turn ? -1 : 1;
    for (let i = 0; i < p.count; i++) { const w = f(p.getX(i), -p.getZ(i), p.getY(i)); b.P.push(w[0], w[2], -w[1]); let a = n.getX(i) * m, c = -n.getZ(i), e = n.getY(i); a -= tilt * e; const l = Math.hypot(a, c, e) || 1; b.N.push((a * X[0] + c * Y[0]) / l, e / l, -(a * X[1] + c * Y[1]) / l); b.U.push(u.getX(i), u.getY(i)); }
    const nI = ix ? ix.count : p.count; for (let i = 0; i < nI; i += 3) { const q = [0, 1, 2].map(k => base + (ix ? ix.getX(i + k) : i + k)); turn ? b.I.push(q[0], q[2], q[1]) : b.I.push(...q); } });
  for (const p of plan.sweeps) { const kind = onBrick(p.ax - p.ux * 0.35, p.ay - p.uy * 0.35) || onBrick(p.ax + p.ux * 0.5, p.ay + p.uy * 0.5), W = kind && brick && brick['sweep-mid'] && brick['sweep-end'] ? kind === 2 ? red : brick : parts, X = [p.uy, -p.ux], Y = [p.ux, p.uy], mid = p.w - 2 * p.end, n = Math.max(1, Math.round(mid)), m = p.R / SWEEP.R, back = y => { const d = y + FOOT; return d < SWEEP.D ? d * m : p.D + d - SWEEP.D; }, at = (x, y, z) => [p.ax + Y[0] * back(y) + X[0] * x, p.ay + Y[1] * back(y) + X[1] * x, p.z0 - p.k * x + (z < 0.004 ? z - 0.02 : z < SWEEP.h ? z * m : p.h + z - SWEEP.h)];
    for (let i = 0; i < n; i++) put('sweep-mid', (x, y, z) => at((i + 0.5 + x) * mid / n - mid / 2, y, z), X, Y, -p.k, false, W);
    put('sweep-end', (x, y, z) => at(-mid / 2 + x * p.end / 1.7, y, z), X, Y, -p.k, false, W); put('sweep-end', (x, y, z) => at(mid / 2 - x * p.end / 1.7, y, z), X, Y, -p.k, true, W); }
  for (const o of plan.benches) { const f = [-o.nx, -o.ny], X = [f[1], -f[0]], q = o.P.map((p, i) => [p[0] + f[0] * o.w / 2, p[1] + f[1] * o.w / 2, p[2] - (i % 3 ? BENCH.h : 0.02)]); if ((q[3][0] - q[0][0]) * X[0] + (q[3][1] - q[0][1]) * X[1] < 0) q.reverse();
    const on = (a, b, t, y, z) => [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * t + (k < 2 ? f[k] * y : z < 0.004 ? z - 0.12 : z)), len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), L = len(q[1], q[2]), n = Math.max(1, Math.round(L)), k = (q[2][2] - q[1][2]) / L;
    for (let i = 0; i < n; i++) put('bench-mid', (x, y, z) => on(q[1], q[2], (i + 0.5 + x) / n, y, z), X, f, k);
    put('bench-end', (x, y, z) => on(q[0], q[1], 1 + x / BENCH.end, y, z), X, f, k); put('bench-end', (x, y, z) => on(q[3], q[2], 1 + x / BENCH.end, y, z), X, f, k, true); }
  const strip = (name, a, b, t0 = 0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), X = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], Y = [-X[1], X[0]], k = (b[2] - a[2]) / L, n = Math.max(1, Math.round(L - t0)), at = (s, y, z) => [a[0] + X[0] * s + Y[0] * y, a[1] + X[1] * s + Y[1] * y, a[2] + k * s + z];
    if (t0) put('roof-foot', (x, y, z) => at(t0 + x, y, z), X, Y, k); for (let i = 0; i < n; i++) put(name, (x, y, z) => at(t0 + (i + 0.5 + x) * (L - t0) / n, y, z), X, Y, k); };
  for (const o of plan.tongues) { strip('roof-mid', [o.ax, o.ay, o.za], [o.bx, o.by, o.zb], 0.5); strip('roof-mid', [o.bx, o.by, o.zb], [o.ex, o.ey, o.zb]); }
  for (const o of plan.sides) for (let i = 0; i + 1 < o.pts.length; i++) strip('stair-side', o.pts[i], o.pts[i + 1]);
  const g = new THREE.Group(); for (const [m, b] of B) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(b.P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(b.N, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(b.U, 2)); q.setIndex(b.I); const o = new THREE.Mesh(q, m); o.castShadow = o.receiveShadow = true; g.add(o); }
  g.name = 'ramps, dressed'; return g;
}
