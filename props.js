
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
export function planFurniture({ L, GR, insideBuilding, stairInfo, LEDGES, RAILS, spawns }) {
  const [bx0, by0, bx1, by1] = L.box;
  const inBox = (x, y, m) => x >= bx0 - m && x <= bx1 + m && y >= by0 - m && y <= by1 + m;
  const roads = L.roads.map(r => ({ c: r.c, w: r.w, pts: pairs(r.p) })), { lanes, sidewalks } = GR, inCar = (x, y, extra) => GR.roadFar(x, y) <= extra;      // on the roadway, or this close to it
  const bb = r => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of r) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; };
  const plazas = L.areas.filter(a => a.c === 'plaza').map(a => { const rings = a.r.map(pairs); return { rings, bb: bb(rings[0]) }; });
  const inPlaza = (x, y) => plazas.some(a => x >= a.bb[0] && x <= a.bb[2] && y >= a.bb[1] && y <= a.bb[3] && pip(x, y, a.rings[0]) && !a.rings.slice(1).some(h => pip(x, y, h)));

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
        if (!inBox(cx, cy, -2) || !corners.every(([x, y]) => inPlaza(x, y) && !insideBuilding(x, y) && !inCar(x, y, 0.5))) continue;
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
      if (len < 3 || !inCar(x0, y0, 2.5)) continue;
      const tx = (x1 - x0) / len, ty = (y1 - y0) / len, lim = Math.min(len - 1, 12);
      let d = 0; while (d < lim && inCar(x0 + tx * d, y0 + ty * d, 0.8)) d += 0.25;
      if (d >= lim) continue;
      const mx = x0 + tx * (d + 0.5), my = y0 + ty * (d + 0.5), half = Math.min(r.w / 2 - 0.5, 2.5);
      for (const s of [-1, 1]) {
        const x = mx + ty * half * s, y = my - tx * half * s;
        if (inBox(x, y, 0) && !insideBuilding(x, y) && !stairInfo(x, y, 1) && !nearSkate(x, y, 1)) bollards.push({ x, y });
      }
    }
  }
  const postOK = (x, y) => inBox(x, y, -4) && !insideBuilding(x, y) && !insideBuilding(x + 0.5, y) && !insideBuilding(x - 0.5, y) && !insideBuilding(x, y + 0.5) && !insideBuilding(x, y - 0.5) && !stairInfo(x, y, 2) && !nearSkate(x, y, 1.6) && !spawns.some(p => Math.hypot(p.x - x, p.y - y) < 6) && !bollards.some(b => Math.hypot(b.x - x, b.y - y) < 2.4);
  for (const run of sidewalks) { const n = run.e.length, at = i => { const j = Math.min(n - 2, Math.floor(i)), t = i - j, p = run.e[j], q = run.e[j + 1], m = run.n[j]; return { x: p[0] + (q[0] - p[0]) * t + m[0] * 0.3, y: p[1] + (q[1] - p[1]) * t + m[1] * 0.3, wd: Math.hypot(run.o[j][0] - p[0], run.o[j][1] - p[1]) }; };
    for (let i = 9; i + 8 < n;) { const row = [0, 3.45, 6.9].map(k => at(i + k)); if (row.every(o => o.wd >= 1.5 && postOK(o.x, o.y))) { bollards.push(...row.map(o => ({ x: o.x, y: o.y }))); i += 48; } else i += 4; } }
  const lampOK = (x, y) => inBox(x, y, 0) && !stairInfo(x, y, 1) && !nearSkate(x, y, 1) && !inCar(x, y, 0.2)
    && [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([dx, dy]) => !insideBuilding(x + dx, y + dy));
  const lamps = [];
  for (const [x0, y0] of (L.seen && L.seen.lamps) || []) {   // the noted spot is an estimate: take the nearest clear spot within 6 m
    let hit = null;
    for (let rr = 0; !hit && rr <= 6; rr += 0.25) for (let a = 0; a < 24 && !hit; a++) { const x = x0 + rr * Math.cos(a * Math.PI / 12), y = y0 + rr * Math.sin(a * Math.PI / 12); if (lampOK(x, y)) hit = { x, y }; }
    if (hit) lamps.push(hit);
  }
  const planLines = keep => {              // keep: [ax, ay, bx, by, distance] stretches to stay clear of (roof ramps, kickers)
    const out = []; let n = 0; const LEN = [9, 11, 8, 12, 9, 13, 8], GAP = [4, 5, 4, 7], KIND = ['wall', 'pipe', 'wall', 'wall', 'pipe'];
    const ok = (x, y) => inBox(x, y, -3) && !insideBuilding(x, y) && [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].every(([a, b]) => !insideBuilding(x + a, y + b)) && !inCar(x, y, 1.2) && !stairInfo(x, y, 2.5) && !nearSkate(x, y, 1.5)
      && !roads.some(r => r.c !== 'road' && r.pts.some((q, i) => i && segDist(x, y, ...r.pts[i - 1], ...q) < r.w / 2 + 0.6)) && !spawns.some(p => Math.hypot(p.x - x, p.y - y) < 7) && !benches.some(b => Math.hypot(b.x - x, b.y - y) < 2.4) && !bollards.some(b => Math.hypot(b.x - x, b.y - y) < 1.2) && !lamps.some(b => Math.hypot(b.x - x, b.y - y) < 1.2)
      && !keep.some(k => segDist(x, y, k[0], k[1], k[2], k[3]) < k[4]) && !out.some(l => l.pts.some(p => Math.hypot(p[0] - x, p[1] - y) < 2.4));
    for (const run of sidewalks) { const P = run.o.map(([x, y], i) => [x + run.n[i][0] * 0.24, y + run.n[i][1] * 0.24]), paved = (x, y) => L.onWalk && L.onWalk(x, y) > 0, free = P.map(([x, y], i) => !run.wall[i] && !paved(x + run.n[i][0] * 1.6, y + run.n[i][1] * 1.6) && Math.hypot(run.o[i][0] - run.e[i][0], run.o[i][1] - run.e[i][1]) > 1.4 && !insideBuilding(x + run.n[i][0] * 1.4, y + run.n[i][1] * 1.4) && ok(x, y));
      for (let i = 1; i < P.length - 5;) { let m = 0; const want = LEN[n % LEN.length]; while (m <= want && i + m < P.length - 1 && free[i + m]) m++; m--; m -= m % 2; if (m < 6) { i += Math.max(1, m + 2); continue; }
        const pts = []; for (let k = 0; k <= m; k += 2) pts.push(P[i + k]); out.push({ kind: KIND[n % KIND.length], pts, h: 0.42, w: 0.42 }); i += m + GAP[n % GAP.length]; n++; } }
    return out;
  };
  return { sidewalks, benches, bollards, lamps, lanes, planLines, lines: [] };
}
