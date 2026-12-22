
export const SW_H = 0.13;                // curb height

const pairs = f => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };
function pip(x, y, r) {
  let ins = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
export function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
const gkey = (i, j) => (i + 512) * 1024 + (j + 512);
class SegGrid {
  constructor(c) { this.c = c; this.m = new Map(); }
  add(s, pad) {
    const c = this.c;
    for (let i = Math.floor((Math.min(s.ax, s.bx) - pad) / c); i <= Math.floor((Math.max(s.ax, s.bx) + pad) / c); i++)
      for (let j = Math.floor((Math.min(s.ay, s.by) - pad) / c); j <= Math.floor((Math.max(s.ay, s.by) + pad) / c); j++) {
        const k = gkey(i, j); let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(s);
      }
  }
  near(x, y) { return this.m.get(gkey(Math.floor(x / this.c), Math.floor(y / this.c))) || []; }
}

export function planFurniture({ L, insideBuilding, stairInfo, LEDGES, RAILS, spawns }) {
  const [bx0, by0, bx1, by1] = L.box;
  const inBox = (x, y, m) => x >= bx0 - m && x <= bx1 + m && y >= by0 - m && y <= by1 + m;
  const roads = L.roads.map(r => ({ c: r.c, w: r.w, pts: pairs(r.p) }));
  const car = new SegGrid(16), walk = new SegGrid(16);
  const SWMIN = 1.3;
  const lanes = roads.map((r, ri) => {
    if (r.c !== 'road' && r.c !== 'ped' && r.c !== 'foot') return null;
    const P = [];                                  // about one point a metre
    for (let k = 0; k + 1 < r.pts.length; k++) {
      const [ax, ay] = r.pts[k], [bx, by] = r.pts[k + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
      for (let i = 0; i < n; i++) P.push([ax + (bx - ax) * i / n, ay + (by - ay) * i / n]);
    }
    P.push(r.pts[r.pts.length - 1]);
    const N = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    const hw = [1, -1].map(sd => {
      const raw = P.map(([x, y], i) => { if (L.onRoad && L.onRoad(x, y)) { let q = 0; while (q < 6 && L.onRoad(x + N[i][0] * sd * q, y + N[i][1] * sd * q) && !insideBuilding(x + N[i][0] * sd * (q + 0.9), y + N[i][1] * sd * (q + 0.9))) q += 0.15; return Math.max(1.35, Math.min(q, r.w / 2 + 1)); }      // measured kerbs
        const lim = r.w / 2 + SWMIN; let d = 0; while (d < lim && !insideBuilding(x + N[i][0] * sd * d, y + N[i][1] * sd * d)) d += 0.2; return d >= lim ? r.w / 2 : Math.max(Math.min(1.7, r.w / 2), d - SWMIN); });
      const at = (a, i, k, f) => { let v = f ? 0 : 1e9, n = 0; for (let j = Math.max(0, i - k); j <= Math.min(a.length - 1, i + k); j++) { v = f ? v + a[j] : Math.min(v, a[j]); n++; } return f ? v / n : v; };
      const m = raw.map((_, i) => at(raw, i, 5, false)); return m.map((_, i) => at(m, i, 4, true));      // narrow early and smoothly, never into a wall
    });
    return { ri, c: r.c, w: r.w, P, N, hw, x: null };
  });
  for (const o of lanes) if (o && o.c === 'road') for (let i = 0; i + 1 < o.P.length; i++) car.add({ ax: o.P[i][0], ay: o.P[i][1], bx: o.P[i + 1][0], by: o.P[i + 1][1], o, i, ri: o.ri }, o.w / 2 + 3);
  roads.forEach((r, ri) => {
    if (r.c === 'ped' || r.c === 'steps') for (let k = 0; k + 1 < r.pts.length; k++) walk.add({ ax: r.pts[k][0], ay: r.pts[k][1], bx: r.pts[k + 1][0], by: r.pts[k + 1][1], w: r.w, ri }, r.w / 2 + 3);
  });
  const inCar = (x, y, skip, extra, dir = null) => {          // on a roadway? With dir, only one that crosses that direction counts
    for (const s of car.near(x, y)) {
      if (s.ri === skip) continue; const dx = s.bx - s.ax, dy = s.by - s.ay, l = Math.hypot(dx, dy) || 1;
      if (dir && Math.abs(dir[0] * dx + dir[1] * dy) / l > 0.8) continue;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (y - s.ay) * dy) / (l * l))), px = x - s.ax - dx * t, py = y - s.ay - dy * t, h = s.o.hw[px * dy - py * dx >= 0 ? 0 : 1];
      if (Math.hypot(px, py) < h[s.i] + (h[s.i + 1] - h[s.i]) * t + extra) return true;
    }
    return false;
  };
  for (const o of lanes) if (o && o.c === 'road') {           // how far each point is from a street that crosses it (for zebra crossings and yellow kerbs)
    const X = o.P.map(([x, y], i) => inCar(x, y, o.ri, 0.2, [-o.N[i][1], o.N[i][0]])); o.x = X.map(() => 99);
    for (let i = 0; i < X.length; i++) if (X[i]) for (let j = Math.max(0, i - 12); j <= Math.min(X.length - 1, i + 12); j++) o.x[j] = Math.min(o.x[j], Math.abs(i - j));
  }
  const inSeg = (g, x, y, skip, extra) => {
    for (const s of g.near(x, y)) if (s.ri !== skip && segDist(x, y, s.ax, s.ay, s.bx, s.by) < s.w / 2 + extra) return true;
    return false;
  };
  const bb = r => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of r) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; };
  const plazas = L.areas.filter(a => a.c === 'plaza').map(a => { const rings = a.r.map(pairs); return { rings, bb: bb(rings[0]) }; });
  const inPlaza = (x, y) => plazas.some(a => x >= a.bb[0] && x <= a.bb[2] && y >= a.bb[1] && y <= a.bb[3] && pip(x, y, a.rings[0]) && !a.rings.slice(1).some(h => pip(x, y, h)));

  const sidewalks = [], SW_MAX = 3.2;
  for (const o of lanes) {
    if (!o || o.c !== 'road') continue; const { P, N, ri } = o;
    for (const side of [1, -1]) {
      let run = null; const hw = o.hw[side > 0 ? 0 : 1];
      const flush = () => { if (run && run.e.length >= 3) sidewalks.push(run); run = null; };
      for (let i = 0; i < P.length; i++) {
        const nx = N[i][0] * side, ny = N[i][1] * side, ex = P[i][0] + nx * hw[i], ey = P[i][1] + ny * hw[i];
        let wd = 0, wall = false;
        if (inBox(ex, ey, 25) && !insideBuilding(ex, ey) && !inCar(ex, ey, ri, -0.05) && !inSeg(walk, ex, ey, -1, 0.2)
            && !inPlaza(ex + nx * 0.5, ey + ny * 0.5) && !stairInfo(ex, ey, 0.5)) {
          for (let d = 0.25; d <= SW_MAX; d += 0.25) {
            const x = ex + nx * d, y = ey + ny * d;
            if (insideBuilding(x, y)) { wd = d + 0.15; wall = true; break; }        // tuck the back edge just under the wall
            if (inCar(x, y, ri, 0) || inSeg(walk, x, y, -1, 0) || inPlaza(x, y) || stairInfo(x, y, 0.3)) { wd = d > 1.3 ? Math.min(1.8, d - 0.25) : 0; break; }
            wd = 1.8;                                                               // no house here: a sidewalk of its own width
          }
        }
        if (wd >= 0.75) {
          if (!run) run = { e: [], o: [], n: [], y: [], wall: [] };
          run.e.push([ex, ey]); run.o.push([ex + nx * wd, ey + ny * wd]); run.n.push([nx, ny]); run.y.push(o.x[i] < 8 ? 1 : 0); run.wall.push(wall);
        } else flush();
      }
      flush();
    }
  }

  const benches = [], BL = 1.8, BW = 0.5;
  const nearSkate = (x, y, d) => LEDGES.some(l => segDist(x, y, l.ax, l.ay, l.bx, l.by) < d + l.w / 2)
    || RAILS.some(r => segDist(x, y, r.ax, r.ay, r.bx, r.by) < d);
  for (const a of plazas) {
    if (L.real && pip(704, -96, a.rings[0])) continue;                 // the plazoleta has its own (plaza.js)
    const ring = a.rings[0];
    for (let i = 0; i < ring.length; i++) {
      const [px, py] = ring[i], [qx, qy] = ring[(i + 1) % ring.length], len = Math.hypot(qx - px, qy - py);
      if (len < 5) continue;
      const ux = (qx - px) / len, uy = (qy - py) / len;
      for (let s = 3; s + 2.5 < len; s += 10) {
        const mx = px + ux * s, my = py + uy * s;
        let nx = uy, ny = -ux; if (!pip(mx + nx * 1.6, my + ny * 1.6, ring)) { nx = -nx; ny = -ny; }
        const cx = mx + nx * 1.7, cy = my + ny * 1.7;
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + ux * a * BL / 2 + nx * b * BW / 2, cy + uy * a * BL / 2 + ny * b * BW / 2]);
        if (!inBox(cx, cy, -2) || !corners.every(([x, y]) => inPlaza(x, y) && !insideBuilding(x, y) && !inCar(x, y, -1, 0.5))) continue;
        if (stairInfo(cx, cy, 2.5) || nearSkate(cx, cy, 1.8) || spawns.some(p => Math.hypot(p.x - cx, p.y - cy) < 5)
            || benches.some(b => Math.hypot(b.x - cx, b.y - cy) < 4)) continue;
        benches.push({ x: cx, y: cy, ux, uy, L: BL, W: BW });
      }
    }
  }

  const bollards = [];
  for (const r of roads) {
    if (r.c !== 'ped' || r.w < 3) continue;
    for (const pts of [r.pts, r.pts.slice().reverse()]) {
      const [x0, y0] = pts[0], [x1, y1] = pts[1], len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 3 || !inCar(x0, y0, -1, 2.5)) continue;
      const tx = (x1 - x0) / len, ty = (y1 - y0) / len, lim = Math.min(len - 1, 12);
      let d = 0; while (d < lim && inCar(x0 + tx * d, y0 + ty * d, -1, 0.8)) d += 0.25;
      if (d >= lim) continue;
      const mx = x0 + tx * (d + 0.5), my = y0 + ty * (d + 0.5), half = Math.min(r.w / 2 - 0.5, 2.5);
      for (const s of [-1, 1]) {
        const x = mx + ty * half * s, y = my - tx * half * s;
        if (inBox(x, y, 0) && !insideBuilding(x, y) && !stairInfo(x, y, 1) && !nearSkate(x, y, 1)) bollards.push({ x, y });
      }
    }
  }
  const lampOK = (x, y) => inBox(x, y, 0) && !stairInfo(x, y, 1) && !nearSkate(x, y, 1) && !inCar(x, y, -1, 0.2)
    && [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([dx, dy]) => !insideBuilding(x + dx, y + dy));
  const lamps = [];
  for (const [x0, y0] of (L.seen && L.seen.lamps) || []) {   // the noted spot is an estimate: take the nearest clear spot within 6 m
    let hit = null;
    for (let rr = 0; !hit && rr <= 6; rr += 0.25) for (let a = 0; a < 24 && !hit; a++) { const x = x0 + rr * Math.cos(a * Math.PI / 12), y = y0 + rr * Math.sin(a * Math.PI / 12); if (lampOK(x, y)) hit = { x, y }; }
    if (hit) lamps.push(hit);
  }
  const planLines = keep => {              // keep: [ax, ay, bx, by, distance] stretches to stay clear of (roof ramps, kickers)
    const out = []; let n = 0;
    const LEN = [9, 10, 8, 11, 9, 12, 8], GAP = [6, 6, 10, 6, 9], KIND = ['wall', 'pipe', 'pipe', 'wall', 'pipe'];
    const ok = (x, y, ri, road) => inBox(x, y, -3) && !insideBuilding(x, y) && [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].every(([a, b]) => !insideBuilding(x + a, y + b))
      && !inCar(x, y, ri, 1.4) && !(road && inSeg(walk, x, y, ri, 1)) && !stairInfo(x, y, 3.5) && !nearSkate(x, y, 1.9)
      && !spawns.some(p => Math.hypot(p.x - x, p.y - y) < 7) && !benches.some(b => Math.hypot(b.x - x, b.y - y) < 2.4) && !bollards.some(b => Math.hypot(b.x - x, b.y - y) < 1.6)
      && !lamps.some(b => Math.hypot(b.x - x, b.y - y) < 1.4) && !keep.some(k => segDist(x, y, k[0], k[1], k[2], k[3]) < k[4]) && !out.some(l => l.ri !== ri && l.pts.some(p => Math.hypot(p[0] - x, p[1] - y) < 3));
    for (const o of lanes) {
      if (!o || (o.c === 'ped' && (L.real || o.w < 5))) continue; const { P, N, hw, ri } = o, road = o.c === 'road'; let side = ri % 2 ? 1 : -1, i = 3, g = ri % 5;
      const at = (j, sd, j0 = j, j1 = j) => { let h = 9; for (let k = j0; k <= j1; k++) h = Math.min(h, hw[sd > 0 ? 0 : 1][k]); const q = road ? h - 0.95 : o.c === 'ped' ? Math.min(1.7, h - 0.9) : o.w / 2 + 0.35;      // parallel to the street, clear of the kerb at its tightest
        return [P[j][0] + N[j][0] * sd * q, P[j][1] + N[j][1] * sd * q]; };
      while (i < P.length - 6) {
        const want = LEN[n % LEN.length]; let hit = null;
        for (const L0 of [want, 6]) { for (const sd of [side, -side]) {
          if (i + L0 >= P.length - 2) continue; let good = true;
          for (let j = i; j <= i + L0 && good; j++) { if (road && (hw[0][j] + hw[1][j] < 4.5 || o.x[j] < 5)) good = false; else good = ok(...at(j, sd, i, i + L0), ri, road); }
          if (good) { hit = [sd, L0]; break; }
        } if (hit) break; }
        if (!hit) { i++; continue; }
        const pts = []; const e = i + hit[1]; for (let j = i; j < e; j += 2) pts.push(at(j, hit[0], i, e)); if (hit[1] % 2) pts.pop(); pts.push(at(e, hit[0], i, e));
        out.push({ ri, kind: o.c === 'foot' ? 'pipe' : KIND[n % KIND.length], pts, h: 0.42, w: 0.42 }); n++;
        const gap = GAP[g++ % GAP.length]; i += hit[1] + gap; if (gap > 8) side = -hit[0]; else side = hit[0];
      }
    }
    return out;
  };
  return { sidewalks, benches, bollards, lamps, lanes, planLines, lines: [] };
}
