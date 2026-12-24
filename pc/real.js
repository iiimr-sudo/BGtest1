const pairs = f => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };
const area = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
const ccw = r => (area(r) < 0 ? r.slice().reverse() : r).flat();
const pipF = (r, x, y) => { let s = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) s = !s; return s; };

import { mercadoPlan } from './mercado.js';
import { placesPlan } from './places.js';
export const BOX = [594, -288, 884, 38];
export const FOUNTAIN = [704.5, -93.1], CHAPEL = { front: [[690.7, -109.8], [695.1, -102.5]], tower: [689.35, -110.55] }, BIGTREE = [714.2, -100.4], PALM = [692.6, -79.9];

export function applyRealMap(D, L, M, PL) {
  L.box = BOX.slice(); L.real = true; L.fountain = FOUNTAIN;
  L.spawns = [{ name: 'Chorro de Quevedo', x: 700.2, y: -101.6, z: 0, heading: 1.12 }];
  const put = (i, r) => { D.buildings[i] = ccw(r); }, addB = (r, h, k, c, paint) => { const i = D.buildings.push(ccw(r)) - 1; L.floors[i] = Math.max(1, Math.round(h / 3)); L.rise[i] = h; L.roof[i] = { k, c }; if (paint) L.paint[i] = paint; return i; };
  L.rise = {}; L.roof = {}; L.paint = {}; L.holes = L.holes || {};
  for (const [k, b] of Object.entries(M.b)) {
    const i = +k, fl = L.floors[i] || 1; let h = b.h;
    if (h === undefined || h < 2.3) h = b.hi > 2.6 && b.hi < fl * 3 + 3 ? b.hi : fl * 3; else if (b.k === 'tile') h = Math.max(2.6, Math.min(h - 0.35, (b.lo + h) / 2));      // the median sits half way up a pitched roof
    L.rise[i] = Math.min(h, fl * 3 + 6); L.roof[i] = { k: b.k, c: b.c };
  }
  put(6448, [[678.8, -102.5], [690.7, -109.8], [695.1, -102.5], [683.2, -95.2]]); L.rise[6448] = 3.6; L.chapel = 6448; L.paint[6448] = ['#f3efe6', '#7a2620'];
  addB([[686.9, -84.2], [687.2, -87.0], [683.4, -94.6], [686.6, -96.0], [690.8, -90.7], [692.4, -91.2], [691.5, -84.0]], 3.4, 'tile', '#543d39', ['#efe6cf', '#7a2620']);
  addB([[684.6, -75.9], [686.9, -84.1], [691.4, -83.9], [688.9, -77.4]], 2.9, 'sheet', '#8d8d8a', ['#efe6cf', '#7a2620']);
  addB([[687.3, -97.8], [690.9, -100.0], [693.0, -96.3], [690.2, -95.0]], 2.7, 'red', '#5b2f2c', ['#efe6cf', '#7a2620']);
  { const c = pairs(D.buildings[3812]); let x = 0, y = 0; for (const p of c) { x += p[0] / c.length; y += p[1] / c.length; } put(3813, [[x, y], [x + 0.2, y], [x, y + 0.2]]); L.rise[3813] = 3; }      // a strip of eave, not a building
  L.rise[972] = 4.9; L.rise[976] = 4.7; L.rise[973] = 4.2; L.rise[3812] = 6.6; L.rise[3267] = 9; L.rise[6361] = 4.4;
  const off = q => { const x = (q[0] + q[2]) / 2, y = (q[1] + q[3]) / 2; return x < BOX[0] - 30 || y < BOX[1] - 30 || x > BOX[2] + 30 || y > BOX[3] + 30; }; D.ledges = (D.ledges || []).filter(off); D.grinds = (D.grinds || []).filter(g => g[6] === 2 || off([g[0], g[1], g[3], g[4]]));      // the invented walls and rails of the first version stood in the middle of the streets; only the stairs keep their handrails
  Object.assign(L.paint, { 973: ['#f1ede2', '#23402f'], 976: ['#f1ede2', '#23402f'], 972: ['#f1ede2', '#23402f'], 3812: ['#f3f0e8', '#2c3a33'], 6416: ['#e3b12f', '#2b4f7e'], 6362: ['#3b76ad', '#e9c46a'], 6321: ['#d9722e', '#2c3a33'], 2890: ['#e6d7ac', '#7a2620'], 3243: ['#d58a3c', '#2c3a33'], 1035: ['#e9e2d2', '#2b4f7e'], 2403: ['#8f4f8c', '#e9c46a'], 3441: ['#c8553d', '#efe6cf'], 3482: ['#efe0b0', '#7a2620'], 3147: ['#f1ede2', '#2f5d3a'], 791: ['#d46f45', '#f1ede2'], 3267: ['#d46f45', '#f1ede2'] });
  const at = (x, y) => { for (let i = 0; i < D.buildings.length; i++) { const r = D.buildings[i]; if (Math.abs(r[0] - x) < 60 && Math.abs(r[1] - y) < 60 && pipF(r, x, y)) return i; } return -1; };
  const GAY = [['#e3b12f', '#2b4f7e'], ['#3b76ad', '#efe0b0'], ['#c8553d', '#f1ede2'], ['#7d5599', '#e9c46a'], ['#d96a86', '#2c3a33'], ['#4f9a86', '#f1ede2'], ['#d9722e', '#2c3a33'], ['#f1ede2', '#a8442c'], ['#6fa1c9', '#7a2620'], ['#a9b84a', '#5a3a28']]; let gi = 1;
  for (const line of [[[702, -78], [702, -70], [709, -41], [712, -23], [721, 15]], [[733, -86], [750, -56], [769, -20]], [[740, -96], [761, -107], [786, -120]]]) for (let k = 0; k + 1 < line.length; k++) { const [a, b] = [line[k], line[k + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
    for (let s = 1; s < l; s += 2) for (const sd of [1, -1]) for (let d = 1; d < 6; d += 0.7) { const bi = at(a[0] + (b[0] - a[0]) * s / l + nx * d * sd, a[1] + (b[1] - a[1]) * s / l + ny * d * sd); if (bi >= 0) { if (!L.paint[bi]) L.paint[bi] = GAY[gi++ % GAY.length]; break; } } }
  const near = (p, x, y) => Math.hypot(p[0] - x, p[1] - y) < 2.5;
  const extra = [];
  for (const r of L.roads) { const p = pairs(r.p);
    if (r.c === 'ped' && near(p[0], 699, -90) && near(p[p.length - 1], 731, -91)) r.p = [699, -97.5, 706, -97, 712.5, -93.4, 719.8, -93.6, 725, -89.4, 731, -91];
    else if (r.c === 'ped' && near(p[0], 699, -90) && near(p[p.length - 1], 691, -41)) r.p = [698, -86, 696.6, -79, 695, -74.4, 690, -73.4, 689.4, -62, 690, -41];
    else if (r.c === 'ped' && near(p[0], 721, 15)) { const i = p.findIndex(q => near(q, 702, -79)); r.p = p.slice(0, i + 1).flat(); r.c = 'road'; r.w = 2.1; r.n = 'Callejón del Embudo'; r.funnel = true; extra.push({ c: 'ped', w: 4, n: 'Carrera 2', p: [702, -79, 700.2, -86, 699.6, -96, 699.2, -107, 696.5, -116, 693, -119] }); }
  }
  L.roads = L.roads.filter(r => { const p = pairs(r.p); return !(r.c === 'road' && near(p[0], 838, -108) && near(p[p.length - 1], 811, -103)); });      // a dead end beside the steps that the city's own map does not have
  L.roads.push(...extra);
  for (const s of D.streets) if (s.n === 'Carrera 2') { const p = pairs(s.p); if (p.some(q => near(q, 721, 15)) && p.some(q => q[1] < -78)) s.n = 'Callejón del Embudo'; }
  const polys = M.calz.map(c => { const r = c.r[0]; let a = 1e9, b = 1e9, x = -1e9, y = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); x = Math.max(x, r[i]); b = Math.min(b, r[i + 1]); y = Math.max(y, r[i + 1]); } return { ...c, bb: [a, b, x, y] }; });
  L.onRoad = (x, y) => { for (const c of polys) if (x >= c.bb[0] && x <= c.bb[2] && y >= c.bb[1] && y <= c.bb[3] && pipF(c.r[0], x, y) && !c.r.slice(1).some(h => pipF(h, x, y))) return c.s; return 0; };
  const walks = M.anden.map(c => { const r = c.r[0]; let a = 1e9, b = 1e9, x = -1e9, y = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); x = Math.max(x, r[i]); b = Math.min(b, r[i + 1]); y = Math.max(y, r[i + 1]); } return { ...c, bb: [a, b, x, y] }; });
  L.onWalk = (x, y) => { for (const c of walks) if (x >= c.bb[0] && x <= c.bb[2] && y >= c.bb[1] && y <= c.bb[3] && pipF(c.r[0], x, y)) return c.m; return 0; };
  L.lead = M.lead || {}; L.big = new Set(M.big || []);
  L.calz = M.calz; L.anden = M.anden; L.trees = M.trees.filter(t => Math.hypot(t[0] - BIGTREE[0], t[1] - BIGTREE[1]) > 5 && Math.hypot(t[0] - PALM[0], t[1] - PALM[1]) > 4);
  L.brickRoad = [[676, -104.5, 690.5, -112.6, 698, -117.6, 691.5, -124.2, 683.5, -119.4, 671.5, -111.5]];      // the clay-brick crossing where Carrera 2 meets Calle 12B
  L.paveSeen = { 'Carrera 2': () => 4, 'Calle 12': x => x < 740 ? 4 : 0, 'Calle 12C': () => 1 };
  if (!location.search.includes('fewer')) { mercadoPlan(D, L); if (PL) placesPlan(D, L, PL); }      // the market square (mercado.js)
  if (L.seen) L.seen.lamps = (L.seen.lamps || []).filter(([x, y]) => Math.hypot(x - 704, y + 93) > 32);
}
