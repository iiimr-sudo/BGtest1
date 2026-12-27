
import { LIGHT } from './light.js';
function squares(Z, W, h) {
  let lo = 1e9, hi = -1e9; for (const z of Z) if (z === z) { if (z < lo) lo = z; if (z > hi) hi = z; } lo -= 3; hi += 6; const s = (hi - lo) / 65000, mid = (lo + hi) / 2, TW = (W + 31) >> 5, T = [];
  const set = (k, z) => { const j = (k / W) | 0, i = k - j * W, c = (j >> 5) * TW + (i >> 5); (T[c] || (T[c] = new Int16Array(1024).fill(-32768)))[(j & 31) << 5 | i & 31] = Math.max(-32500, Math.min(32500, Math.round((z - mid) / s))); };
  for (let k = 0; k < Z.length; k++) { const z = Z[k]; if (z === z) set(k, z); }
  return { set, get: k => { const j = (k / W) | 0, i = k - j * W, t = T[(j >> 5) * TW + (i >> 5)]; if (!t) return NaN; const v = t[(j & 31) << 5 | i & 31]; return v === -32768 ? NaN : mid + v * s; } };
}
export function field(T, Q = 0.08, flat = 0.45, fill = 2) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const P of T) for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); }
  const W = Math.ceil((x1 - x0) / Q) + 1, h = Math.ceil((y1 - y0) / Q) + 1; let Z = new Float32Array(W * h).fill(NaN), S = null; const get = k => S ? S.get(k) : Z[k];
  const lay = P => { for (let n = 0; n < P.length; n += 9) {
    const ax = P[n], ay = P[n + 1], az = P[n + 2], bx = P[n + 3] - ax, by = P[n + 4] - ay, bz = P[n + 5] - az, cx = P[n + 6] - ax, cy = P[n + 7] - ay, cz = P[n + 8] - az, nz = bx * cy - by * cx, nx = by * cz - bz * cy, ny = bz * cx - bx * cz; if (nz <= flat * Math.hypot(nx, ny, nz)) continue;
    const X0 = Math.max(0, Math.floor((ax + Math.min(0, bx, cx) - x0) / Q)), X1 = Math.min(W - 1, Math.ceil((ax + Math.max(0, bx, cx) - x0) / Q)), Y0 = Math.max(0, Math.floor((ay + Math.min(0, by, cy) - y0) / Q)), Y1 = Math.min(h - 1, Math.ceil((ay + Math.max(0, by, cy) - y0) / Q));
    for (let j = Y0; j <= Y1; j++) for (let i = X0; i <= X1; i++) { const px = x0 + i * Q - ax, py = y0 + j * Q - ay, s = (px * cy - py * cx) / nz, t = (bx * py - by * px) / nz; if (s < -1e-4 || t < -1e-4 || s + t > 1.0001) continue; const z = az + s * bz + t * cz, k = j * W + i; if (!(get(k) >= z)) { if (S) S.set(k, z); else Z[k] = z; } }
  } };
  for (const P of T) lay(P);
  for (let r = 0; r < fill; r++) { const old = Z.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i; if (old[k] === old[k]) continue; let m = NaN, n = 0; for (const d of [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1]) { const q = old[k + d]; if (q === q) { n++; if (!(m >= q)) m = q; } } if (n > 3) Z[k] = m; } }      // the hairline between two faces
  const cell = (x, y) => { const i = Math.round((x - x0) / Q), j = Math.round((y - y0) / Q); return i < 0 || j < 0 || i >= W || j >= h ? NaN : get(j * W + i); };
  const at = (x, y) => { const u = (x - x0) / Q, w = (y - y0) / Q, i = Math.floor(u), j = Math.floor(w), c = cell(x, y); if (c !== c || i < 0 || j < 0 || i >= W - 1 || j >= h - 1) return c; const s = u - i, t = w - j, k = j * W + i, a = [get(k), get(k + 1), get(k + W), get(k + W + 1)].map(q => Math.abs(q - c) < 0.07 ? q : c); return (a[0] * (1 - s) + a[1] * s) * (1 - t) + (a[2] * (1 - s) + a[3] * s) * t; };
  const plane = (X, Y, z0) => (x, y) => { const z = at(x, y); if (Math.abs(z - z0) < 0.45) return z; const m = at(2 * X - x, 2 * Y - y); return Math.abs(m - z0) < 0.45 ? 2 * z0 - m : z0; };
  return { x0, y0, x1, y1, W, h, Q, Z, get, cell, at, plane, lay, rest() { if (LIGHT && Z) { S = squares(Z, W, h); this.Z = Z = null; } return this; } };      // rest: once it is finished
}

const STEP = 0.95;      // lower than this over the ground, a thing in front of a house is something to step or jump onto
export function building(P, floor, { Q = 0.1, low = 0.3, high = 1.5, street = () => false, thin = false, full = false } = {}) {      // thin: a wall with a gate in it, nothing behind: only what stands between its two faces is solid, the opening under the lintel is free
  const F = field([P], Q, 0.35, 1), M = 1, W = F.W + 20, h = F.h + 20, X = F.x0 - M, Y = F.y0 - M, bar = new Uint8Array(W * h), planes = new Map(), steps = [];
  for (let n = 0; n < P.length; n += 9) {
    const V = [[P[n], P[n + 1], P[n + 2]], [P[n + 3], P[n + 4], P[n + 5]], [P[n + 6], P[n + 7], P[n + 8]]], u = V[1].map((q, i) => q - V[0][i]), v = V[2].map((q, i) => q - V[0][i]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...N); if (len < 1e-7) continue; if (N[2] > 0.45 * len) { const g = floor((V[0][0] + V[1][0] + V[2][0]) / 3, (V[0][1] + V[1][1] + V[2][1]) / 3), t = Math.max(V[0][2], V[1][2], V[2][2]); if (t < g + STEP && t > g + 0.03) steps.push(...V[0], ...V[1], ...V[2]); } if (Math.abs(N[2]) > 0.35 * len) continue;
    const m = Math.hypot(N[0], N[1]), nx = N[0] / m, ny = N[1] / m, dx = -ny, dy = nx, T = V.map(p => (p[0] - F.x0) * dx + (p[1] - F.y0) * dy), t0 = Math.min(...T), t1 = Math.max(...T); if (t1 - t0 < 0.01) continue;
    const off = V.reduce((a, p) => a + (p[0] - F.x0) * nx + (p[1] - F.y0) * ny, 0) / 3, id = Math.round(Math.atan2(ny, nx) * 360 / Math.PI) + ':' + Math.round(off / 0.04); let pl = planes.get(id); if (!pl) planes.set(id, pl = { nx, ny, dx, dy, off, B: new Map() });
    for (let i = Math.floor(t0 / 0.1); i <= Math.floor(t1 / 0.1); i++) { const t = Math.min(t1 - 1e-4, Math.max(t0 + 1e-4, (i + 0.5) * 0.1)); let a = 1e9, b = -1e9;
      for (let k = 0; k < 3; k++) { const l = (k + 1) % 3; if ((T[k] > t) === (T[l] > t)) continue; const z = V[k][2] + (V[l][2] - V[k][2]) * (t - T[k]) / (T[l] - T[k]); a = Math.min(a, z); b = Math.max(b, z); } if (b < a) continue;
      const x = F.x0 + nx * off + dx * t, y = F.y0 + ny * off + dy * t, g = pl.B.get(i) || { top: -1e9, bot: 1e9, body: false, g: floor(x + nx * 0.35, y + ny * 0.35) }; g.top = Math.max(g.top, b); g.bot = Math.min(g.bot, a); if (a < g.g + high && b > g.g + low) g.body = true; pl.B.set(i, g); }
  }
  for (const p of planes.values()) for (const [i, g] of p.B) { if (!g.body) continue; if (g.top < g.g + STEP) { g.body = false; continue; } const t = (i + 0.5) * 0.1; bar[Math.round((F.y0 + p.ny * p.off + p.dy * t - Y) / Q) * W + Math.round((F.x0 + p.nx * p.off + p.dx * t - X) / Q)] = 1; }
  const flood = B => { const o = new Uint8Array(W * h), q = []; for (let i = 0; i < W; i++) q.push(i, (h - 1) * W + i); for (let j = 0; j < h; j++) q.push(j * W, j * W + W - 1); for (const c of q) o[c] = 1;
    while (q.length) { const c = q.pop(), i = c % W; for (const d of [i > 0 ? -1 : 0, i < W - 1 ? 1 : 0, -W, W]) { const e = c + d; if (!d || e < 0 || e >= W * h || o[e] || B[e]) continue; o[e] = 1; q.push(e); } } return o; };
  const roofed = F.Z.reduce((n, z) => n + (z === z ? 1 : 0), 0), held = o => o.reduce((n, v) => n + (v ? 0 : 1), 0); let out = flood(bar);
  if (thin) { out = new Uint8Array(W * h).fill(1); for (let k = 0; k < bar.length; k++) if (bar[k]) out[k] = 0; for (const p of planes.values()) for (const [i, g] of p.B) { if (!g.body) continue; const t = (i + 0.5) * 0.1, x = F.x0 + p.nx * p.off + p.dx * t, y = F.y0 + p.ny * p.off + p.dy * t, L = []; for (let d = 0.05; d < 1.2; d += 0.05) { const k = Math.round((y - p.ny * d - Y) / Q) * W + Math.round((x - p.nx * d - X) / Q); if (bar[k] && d > 0.2) { for (const e of L) out[e] = 0; break; } L.push(k); } } }
  else if (full) { for (let j = 0; j < h; j++) for (let i = 0; i < W; i++) { const z = F.cell(X + i * Q, Y + j * Q); if (z === z) out[j * W + i] = 0; } }      // full: a house whose upper floor hangs over a fenced terrace: all that lies under its roof is solid
  else if (held(out) < roofed * 0.6) { const all = bar.slice(); for (const p of planes.values()) for (const [i, g] of p.B) { if (g.top < g.g + 2) continue; const t = (i + 0.5) * 0.1; all[Math.round((F.y0 + p.ny * p.off + p.dy * t - Y) / Q) * W + Math.round((F.x0 + p.nx * p.off + p.dx * t - X) / Q)] = 1; } const o = flood(all); if (held(o) > held(out)) out = o; if (held(out) < roofed * 0.6) for (let j = 0; j < h; j++) for (let i = 0; i < W; i++) { const x = X + i * Q, y = Y + j * Q, z = F.cell(x, y); out[j * W + i] = z === z && !street(x, y) ? 0 : 1; }
    const under = []; for (const p of planes.values()) for (const [i, g] of p.B) { if (!g.body || g.top < g.g + 2) continue; const t = (i + 0.5) * 0.1, x = F.x0 + p.nx * p.off + p.dx * t, y = F.y0 + p.ny * p.off + p.dy * t, L = []; for (let d = 0.12; d < 2; d += 0.08) { const k = Math.round((y + p.ny * d - Y) / Q) * W + Math.round((x + p.nx * d - X) / Q); if (bar[k]) { if (d < 0.2) continue; break; } if (out[k]) { under.push(...L); break; } L.push(k); } }
    for (const k of under) out[k] = 1;
    const fill = []; for (const p of planes.values()) for (const [i, g] of p.B) { if (!g.body || g.top < g.g + 2) continue; const t = (i + 0.5) * 0.1, x = F.x0 + p.nx * p.off + p.dx * t, y = F.y0 + p.ny * p.off + p.dy * t, L = []; for (let d = 0.02; d < 1.35; d += 0.04) { const k = Math.round((y - p.ny * d - Y) / Q) * W + Math.round((x - p.nx * d - X) / Q); if (!out[k]) { fill.push(...L); break; } L.push(k); } }
    for (const k of fill) out[k] = 0; }      // a gap low down in a wall you cannot get to (a back yard higher than the street): the wall above it counts
  const inC = (x, y) => { const i = Math.round((x - X) / Q), j = Math.round((y - Y) / Q); return i >= 0 && j >= 0 && i < W && j < h && !out[j * W + i]; }, near = (x, y) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (!inC(x + a * Q, y + b * Q)) return true; return false; };
  const walls = []; for (const p of planes.values()) { const K = [...p.B.keys()].filter(i => p.B.get(i).body).sort((a, b) => a - b); let s = 0; for (let k = 1; k <= K.length; k++) { if (k < K.length && K[k] - K[k - 1] <= 3 && Math.abs(p.B.get(K[k]).top - p.B.get(K[s]).top) < 0.4) continue; const a = K[s] * 0.1, b = (K[k - 1] + 1) * 0.1; let top = 1e9; for (let i = s; i < k; i++) top = Math.min(top, p.B.get(K[i]).top); s = k; if (b - a < 0.25) continue;
    const at = t => [F.x0 + p.nx * p.off + p.dx * t, F.y0 + p.ny * p.off + p.dy * t], A = at(a), B = at(b); if (![0.1, 0.5, 0.9].some(f => near(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f))) continue; walls.push({ ax: A[0], ay: A[1], bx: B[0], by: B[1], top }); } }
  const ride = []; for (const p of planes.values()) { const K = [...p.B.keys()].filter(i => { const q = p.B.get(i); return q.top > q.g + 2.3 && q.bot < q.g + 2; }).sort((a, b) => a - b); let s = 0; for (let k = 1; k <= K.length; k++) { if (k < K.length && K[k] - K[k - 1] <= 25 && Math.abs(p.B.get(K[k]).top - p.B.get(K[s]).top) < 1.2) continue; const a = K[s] * 0.1, b = (K[k - 1] + 1) * 0.1; let top = 1e9, bot = 1e9; for (let i = s; i < k; i++) { top = Math.min(top, p.B.get(K[i]).top); bot = Math.min(bot, p.B.get(K[i]).g); } s = k; if (b - a < 2) continue;
    const at = t => [F.x0 + p.nx * p.off + p.dx * t, F.y0 + p.ny * p.off + p.dy * t], A = at(a), B = at(b); if (![0.1, 0.5, 0.9].some(f => { const x = A[0] + (B[0] - A[0]) * f + p.nx * 0.3, y = A[1] + (B[1] - A[1]) * f + p.ny * 0.3; return !inC(x, y); })) continue; ride.push({ ax: A[0], ay: A[1], bx: B[0], by: B[1], nx: p.nx, ny: p.ny, top, bot }); } }
  let cells = 0, open = 0, zt = -1e9; for (let j = 0; j < F.h; j++) for (let i = 0; i < F.W; i++) { const z = F.Z[j * F.W + i]; if (z !== z) continue; if (inC(F.x0 + i * Q, F.y0 + j * Q)) { cells++; } else open++; }
  const tops = walls.map(w => w.top).sort((a, b) => a - b); zt = tops[tops.length >> 1];
  F.rest(); return { F, walls, ride, steps: new Float32Array(steps), solid: inC, zt, cells, open, box: [F.x0, F.y0, F.x1, F.y1], roof: (x, y) => { if (!inC(x, y)) return NaN; const z = F.at(x, y); return z === z ? z : zt; } };
}

export function edges(T, F) {
  const E = new Map(), key = p => p.map(q => Math.round(q * 200)).join(','), up = [];
  for (const P of T) for (let n = 0; n < P.length; n += 9) { const V = [0, 3, 6].map(k => [P[n + k], P[n + k + 1], P[n + k + 2]]), u = V[1].map((q, i) => q - V[0][i]), v = V[2].map((q, i) => q - V[0][i]), nz = u[0] * v[1] - u[1] * v[0], L = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], nz); if (nz < 0.8 * L || L < 1e-7) continue; for (let k = 0; k < 3; k++) up.push([V[k], V[(k + 1) % 3]]); }
  for (const [a, b] of up) { const i = key(a) + '|' + key(b), j = key(b) + '|' + key(a); if (E.has(j)) E.delete(j); else E.set(i, [a, b]); }      // an edge two tops share is no edge
  const S = []; for (const [a, b] of E.values()) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 0.02 || Math.abs(b[2] - a[2]) > 0.35 * l) continue; const ox = dy / l, oy = -dx / l, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, z = (a[2] + b[2]) / 2, H = d => F.cell(mx + ox * d, my + oy * d);
    const out = Math.min(...[0.1, 0.16, 0.22].map(H).filter(q => q === q)), far = H(0.55), back = H(-0.55), self = H(-0.12); if (!(z - out > 0.09) || !(Math.abs(self - z) < 0.06)) continue; if (z - out < 0.3 && (out - far > 0.09 || back - z > 0.09)) continue; S.push({ a, b, drop: z - out, ux: dx / l, uy: dy / l, l }); }
  const start = new Map(), k2 = p => Math.round(p[0] / 0.05) + ',' + Math.round(p[1] / 0.05); S.forEach(s => { const k = k2(s.a); (start.get(k) || start.set(k, []).get(k)).push(s); });
  const nextOf = s => { const [cx, cy] = [Math.round(s.b[0] / 0.05), Math.round(s.b[1] / 0.05)]; let best = null, c = 0.8; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of start.get((cx + i) + ',' + (cy + j)) || []) { const d = q.ux * s.ux + q.uy * s.uy; if (q !== s && !q.used && d > c && Math.abs(q.a[2] - s.b[2]) < 0.06) { c = d; best = q; } } return best; };
  const hasPrev = new Set(); for (const s of S) { const n = nextOf(s); if (n) hasPrev.add(n); }
  const lines = []; for (const first of [...S.filter(s => !hasPrev.has(s)), ...S]) { if (first.used) continue; const run = []; let s = first; while (s && !s.used) { s.used = true; run.push(s); s = nextOf(s); } const pts = [run[0].a, ...run.map(r => r.b)], drop = run.reduce((a, r) => a + r.drop * r.l, 0) / run.reduce((a, r) => a + r.l, 0); let len = 0; for (const r of run) len += r.l; if (len < 1.2) continue;
    const keep = [0]; const cut = (i, j) => { const A = pts[i], B = pts[j], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1e-6; let m = 0, w = -1; for (let k = i + 1; k < j; k++) { const d = Math.max(Math.abs((pts[k][0] - A[0]) * (B[1] - A[1]) - (pts[k][1] - A[1]) * (B[0] - A[0])) / L, Math.abs(pts[k][2] - A[2] - (B[2] - A[2]) * Math.hypot(pts[k][0] - A[0], pts[k][1] - A[1]) / L)); if (d > m) { m = d; w = k; } } if (m > 0.05) { cut(i, w); cut(w, j); } else keep.push(j); }; cut(0, pts.length - 1);
    lines.push({ pts: keep.map(i => pts[i]), drop, len }); }
  return lines;
}

export function roofEdges(F, floor, beside, { up = 2.1, drop = 0.9, min = 1.5 } = {}) {
  const { W, h, Q, x0, y0 } = F, z = (i, j) => i < 0 || j < 0 || i >= W || j >= h ? NaN : F.get(j * W + i), G = new Map(), roof = (i, j) => { const q = z(i, j); if (q !== q) return false; const k = (j >> 2) * 4096 + (i >> 2); let g = G.get(k); if (g === undefined) G.set(k, g = floor(x0 + i * Q, y0 + j * Q)); return q > g + up; };
  const N = [[1, 0], [0, 1], [-1, 0], [0, -1]], from = new Map(), all = [], K = (a, b) => b * 8192 + a;
  for (let j = 0; j < h; j++) for (let i = 0; i < W; i++) {
    if (!roof(i, j)) continue; const c = z(i, j);
    for (let d = 0; d < 4; d++) { const [dx, dy] = N[d], o = z(i + dx, j + dy); if (o === o && c - o < drop) continue;
      const deep = z(i - 4 * dx, j - 4 * dy); if (deep !== deep || Math.abs(deep - c) > 0.55) continue;      // a sill, a lamp, the top of a sign: too narrow for a roof
      const X = x0 + (i + dx * 3) * Q, Y = y0 + (j + dy * 3) * Q, b = beside(X, Y); if (b === b && b > c - drop) continue;
      const a = [i + (dx + dy) * 0.5 + 0.5, j + (dy - dx) * 0.5 + 0.5], e = [i + (dx - dy) * 0.5 + 0.5, j + (dy + dx) * 0.5 + 0.5], s = { a: K(...a), e: K(...e), x: x0 + (i + dx * 0.5) * Q, y: y0 + (j + dy * 0.5) * Q, z: Math.max(c, ...[-1, 0, 1].map(t => { const q = z(i - dy * t, j + dx * t); return q === q && q - c < 0.12 ? q : c; })), d, used: false };
      (from.get(s.a) || from.set(s.a, []).get(s.a)).push(s); all.push(s); }
  }
  const next = s => { let b = null, t = 9; for (const q of from.get(s.e) || []) if (!q.used) { const w = [1, 0, 3, 2][(q.d - s.d + 4) % 4]; if (Math.abs(q.z - s.z) < 0.4 && w < t) { t = w; b = q; } } return b; }, into = new Set(); for (const s of all) for (const q of from.get(s.e) || []) if (q !== s && Math.abs(q.z - s.z) < 0.4) into.add(q);
  const out = []; for (const first of [...all.filter(s => !into.has(s)), ...all]) {
    if (first.used) continue; const R = []; let s = first; while (s) { s.used = true; R.push(s); s = next(s); } if (R.length * Q < min) continue;
    const cut = [0], split = (i, j) => { const A = R[i], B = R[j], L = Math.hypot(B.x - A.x, B.y - A.y); let m = 0, w = -1; for (let k = i + 1; k < j; k++) { const p = R[k], t = L > 1e-6 ? Math.max(0, Math.min(1, ((p.x - A.x) * (B.x - A.x) + (p.y - A.y) * (B.y - A.y)) / (L * L))) : 0, e = Math.max(Math.hypot(p.x - A.x - (B.x - A.x) * t, p.y - A.y - (B.y - A.y) * t) / 0.13, Math.abs(p.z - A.z - (B.z - A.z) * t) / 0.2); if (e > m) { m = e; w = k; } } if (m > 1) { split(i, w); split(w, j); } else cut.push(j); }; split(0, R.length - 1);
    for (let c = 0; c + 1 < cut.length; c++) { const P = R.slice(cut[c], cut[c + 1] + 1), n = P.length; if (n < 8) continue;      // the straight line through all points of a stretch
      const mx = P.reduce((a, p) => a + p.x, 0) / n, my = P.reduce((a, p) => a + p.y, 0) / n; let xx = 0, xy = 0, yy = 0; for (const p of P) { xx += (p.x - mx) ** 2; xy += (p.x - mx) * (p.y - my); yy += (p.y - my) ** 2; } const th = Math.atan2(2 * xy, xx - yy) / 2, ux = Math.cos(th), uy = Math.sin(th), T = P.map(p => (p.x - mx) * ux + (p.y - my) * uy), t0 = Math.min(...T), t1 = Math.max(...T); if (t1 - t0 < min) continue;
      const mz = P.reduce((a, p) => a + p.z, 0) / n; let tt = 0, tz = 0; P.forEach((p, i) => { tt += T[i] * T[i]; tz += T[i] * (p.z - mz); }); const k = tt ? tz / tt : 0; if (Math.abs(k) > 0.85) continue; const over = P.map((p, i) => p.z - mz - k * T[i]).sort((a, b) => a - b)[Math.floor(n * 0.75)], pt = t => [mx + ux * t, my + uy * t, mz + k * t + over]; out.push([pt(t0), pt(t1)]); }
  }
  return out;
}
