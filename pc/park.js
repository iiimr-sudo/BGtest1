export const LINES = {
  round: [[129.55, -25.05], [128.23, -23.97], [126.73, -23.16], [125.1, -22.67], [123.4, -22.5], [121.7, -22.67], [120.07, -23.16], [118.57, -23.97], [117.25, -25.05], [116.17, -26.37], [115.36, -27.87], [114.87, -29.5], [114.7, -31.2], [114.87, -32.9]],
  court: [[122.2, -15.9], [138.5, -27.8], [155, -1.2], [137.5, 9.4]] };
export function buildPark(kit, { H, ours }) {
  const G = p => [p[0] + 715, p[1] - 40], C = LINES.court.map(G), mid = (a, b, t = 0.5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), was = kit.layer; if (!ours(...mid(C[0], C[2]))) return 0; let n = 0; kit.layer = 'park';
  const put = (name, x, y, a, z = H(x, y), k = 0, s = [1, 1, 1]) => { kit.places.push({ set: 'park', name, x, y, z, a, k, s, c: null }); n++; };
  const row = (name, long, a, b, each) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l / long)); for (let i = 0; i < m; i++) { const p = mid(a, b, i / m), q = mid(a, b, (i + 1) / m), zp = H(...p), zq = H(...q), c = mid(p, q); if (each(p, q, zp, zq, i, m) === false) continue; put(name, ...c, ang(a, b), (zp + zq) / 2, (zq - zp) / (l / m), [l / m / long, 1, 1]); } };
  const R = LINES.round.map(G); for (let i = 0; i + 1 < R.length; i++) { row('rail', 2, R[i], R[i + 1], (p, q, zp, zq) => { kit.block((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.hypot(q[0] - p[0], q[1] - p[1]), 0.1, ang(p, q)); kit.ledge(p[0], p[1], q[0], q[1], 0.1, zp + 1.02, zq + 1.02, true); kit.rail(p[0], p[1], zp + 1.02, q[0], q[1], zq + 1.02, 1); }); }
  const e = R[R.length - 1]; put('rail-post', ...e, 0);
  const fence = (a, b, gate) => row('fence', 3, a, b, (p, q, zp, zq, i, m) => { if (gate && i === Math.floor(m / 2)) return false; kit.block((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.hypot(q[0] - p[0], q[1] - p[1]), 0.12, ang(p, q)); }); fence(C[3], C[0], true); fence(C[2], C[3], false);
  const s0 = mid(C[0], C[1]), s1 = mid(C[3], C[2]), long = ang(s0, s1); for (const [p, a, d] of [[s0, long, 1.6], [s1, long + Math.PI, 1.6]]) { const x = p[0] + Math.cos(a) * d, y = p[1] + Math.sin(a) * d; put('hoop', x, y, a); for (const o of [-1.45, 1.45]) kit.block(x - Math.sin(a) * o, y + Math.cos(a) * o, 0.16, 0.16, a); }
  const O = G([123.4, -31.2]); for (const w of [0.5, 1.15, 1.8, 2.45]) { const x = O[0] + Math.cos(w) * 7.6, y = O[1] + Math.sin(w) * 7.6, a = w + Math.PI / 2, z = H(x, y), c = Math.cos(a) * 1.2, s = Math.sin(a) * 1.2; put('bench', x, y, a, z); kit.block(x, y, 2.4, 0.5, a); kit.ledge(x - c, y - s, x + c, y + s, 0.5, z + 0.45, z + 0.45, true); }
  for (const [p, a] of [[mid(C[0], C[3], 0.08), 0], [mid(C[0], C[3], 0.92), 0], [[O[0] - 8.1, O[1] + 1.2], 1.6]]) { const x = p[0] - 0.7, y = p[1] + 0.5; put('lamp', x, y, a); kit.block(x, y, 0.3, 0.3, a); }
  { const p = [O[0] + Math.cos(0.12) * 8.2, O[1] + Math.sin(0.12) * 8.2]; put('bin', ...p, 1.7); kit.block(...p, 0.5, 0.44, 1.7); }
  kit.layer = was; return n;
}

export const HEDGE = [[852.4, -68.7, 0.9], [852.9, -69.5, 0.8], [853.3, -68.7, 1.1], [854.1, -68.9, 1.2], [854.9, -69.4, 1.3], [855.4, -70.3, 1.2], [855.3, -71.4, 1.4], [855.2, -72.7, 1.2], [855.4, -74.0, 1.4], [855.3, -75.4, 1.2], [857.3, -20.2, 1.1], [857.7, -18.8, 1.4], [858.1, -17.3, 1.2], [858.6, -15.8, 1.5], [859.2, -14.3, 1.2], [859.9, -12.8, 1.4], [860.4, -11.2, 1.1]];
