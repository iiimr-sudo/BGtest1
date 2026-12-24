import * as THREE from 'three';

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function rng(s) { let a = (s * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const kit = (g, W, H, seed) => {
  const r = rng(seed), K = { g, W, H, r };
  K.fill = c => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
  K.poly = (c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); };
  K.trace = pts => { const n = pts.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; g.beginPath(); g.moveTo(...m(pts[n - 1], pts[0])); for (let i = 0; i < n; i++) g.quadraticCurveTo(...pts[i], ...m(pts[i], pts[(i + 1) % n])); g.closePath(); };
  K.blob = (c, pts, line, lw) => { K.trace(pts); if (c) { g.fillStyle = c; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); } };
  K.sym = (c, pts, line, lw) => K.blob(c, pts.concat(pts.slice().reverse().map(([x, y]) => [-x, y])), line, lw);          // the right half, mirrored
  K.dot = (c, x, y, a, b = a, rot = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, Math.abs(a), Math.abs(b), rot, 0, TAU); g.fill(); };
  K.ring = (c, x, y, a, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, a, 0, TAU); g.stroke(); };
  K.line = (c, lw, pts) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); g.lineTo(...pts[pts.length - 1]); g.stroke(); };
  K.at = (x, y, s, a, fn) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, Math.abs(s)); fn(); g.restore(); };
  K.rays = (x, y, n, c1, c2, a0 = 0) => { const R = W + H; K.fill(c1); g.fillStyle = c2; for (let i = 0; i < n; i++) { const a = a0 + i * TAU / n; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.lineTo(x + Math.cos(a + Math.PI / n) * R, y + Math.sin(a + Math.PI / n) * R); g.fill(); } };
  K.sun = (x, y, R, cs) => cs.forEach((c, i) => K.dot(c, x, y, R * (1 - i / cs.length)));
  K.leaf = (x, y, L, a, c, c2) => K.at(x, y, L, a, () => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(0.45, -0.38, 1, 0); g.quadraticCurveTo(0.45, 0.38, 0, 0); g.fill(); g.fillStyle = c2; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(0.45, 0.38, 1, 0); g.quadraticCurveTo(0.5, 0.06, 0, 0); g.fill(); });
  K.palm = (x, y, L, a, c, c2, n = 9) => K.at(x, y, L, a, () => { for (const s of [1, -1]) for (let i = 0; i < n; i++) { const t = i / n, l = 0.5 * Math.sin(Math.PI * (0.15 + 0.8 * t)); g.save(); g.translate(0.08 + t * 0.88, -0.12 * Math.sin(t * 3)); g.rotate(s * (0.95 - 0.5 * t)); g.fillStyle = s > 0 ? c : c2; g.beginPath(); g.moveTo(0, -0.03); g.quadraticCurveTo(l * 0.6, -0.05, l, 0); g.quadraticCurveTo(l * 0.5, 0.05, 0, 0.03); g.fill(); g.restore(); } });
  K.flower = (x, y, R, n, c, c2, m, a = 0) => { for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) K.at(x, y, R * (k ? 0.68 : 1), a + (i + k * 0.5) * TAU / n, () => { g.fillStyle = k ? c2 : c; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(0.25, -0.42, 0.95, -0.3, 1, 0); g.bezierCurveTo(0.95, 0.3, 0.25, 0.42, 0, 0); g.fill(); }); K.dot(m, x, y, R * 0.22); };
  K.hills = (y, amp, c, n, p = 0) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= 80; i++) { const t = i / 80; g.lineTo(t * W, y - amp * (0.55 * Math.sin(t * n * 2.1 + p) + 0.3 * Math.sin(t * n * 4.7 + p * 2.3) + 0.15 * Math.sin(t * n * 9.1 + p))); } g.lineTo(W, H); g.fill(); };
  K.butterfly = (x, y, s, a, c, c2, ln, open = 1) => K.at(x, y, s, a, () => { for (const m of [1, -1]) { g.save(); g.scale(m * open, 1); K.blob(c, [[0.02, 0], [0.12, -0.42], [0.62, -0.78], [0.98, -0.6], [0.86, -0.1], [0.3, 0.06]], ln, 0.05); K.blob(c2, [[0.03, 0.02], [0.4, 0.04], [0.74, 0.22], [0.66, 0.62], [0.32, 0.66], [0.08, 0.3]], ln, 0.05); K.dot(ln, 0.74, -0.52, 0.07); K.dot(ln, 0.52, 0.42, 0.06); K.line(ln, 0.025, [[0.06, -0.04], [0.4, -0.3], [0.72, -0.4]]); g.restore(); } K.dot(ln, 0, 0.05, 0.05, 0.3); K.line(ln, 0.022, [[0, -0.2], [0.08, -0.42], [0.2, -0.5]]); K.line(ln, 0.022, [[0, -0.2], [-0.08, -0.42], [-0.2, -0.5]]); });
  K.house = (x, y, w, h, wall, roof, door) => { g.fillStyle = wall; g.fillRect(x, y - h, w, h); K.poly(roof, [[x - w * 0.1, y - h], [x + w * 0.12, y - h * 1.38], [x + w * 0.88, y - h * 1.38], [x + w * 1.1, y - h]]); g.fillStyle = door; g.fillRect(x + w * 0.16, y - h * 0.62, w * 0.22, h * 0.62); g.fillRect(x + w * 0.58, y - h * 0.68, w * 0.24, h * 0.32); };
  K.frail = (x, y, s, c = '#8fae5a', c2 = '#c7d487', y2 = '#f2c230') => { g.fillStyle = '#5a4632'; g.fillRect(x - s * 0.09, y - s * 0.75, s * 0.18, s * 0.75); for (let i = 0; i < 15; i++) { const a = -Math.PI * (0.02 + 0.96 * i / 14); K.leaf(x, y - s * 0.78, s * 0.62, a, i % 2 ? c : c2, i % 2 ? c2 : c); } for (const q of [-0.5, 0, 0.5]) { K.line(c2, s * 0.03, [[x, y - s * 0.9], [x + q * s * 0.3, y - s * 1.3], [x + q * s * 0.6, y - s * 1.52]]); K.dot(y2, x + q * s * 0.6, y - s * 1.52, s * 0.075); } };   // a frailejón
  K.specks = (cs, n, a, b) => { for (let i = 0; i < n; i++) K.dot(cs[(r() * cs.length) | 0], r() * W, r() * H, a + r() * (b - a)); };
  return K;
};

export const DESIGNS = [
  { name: 'Colibrí', paint: ['#0f8f84', '#f2c230', '#e2413a', '#2a56c8', '#8fd14f'], draw(K) {
    const { g, W, H } = K, U = Math.min(H * 0.86, W * 0.5), X = W * 0.42, Y = H * 0.62; K.rays(X, Y, 18, '#12a093', '#0f8f84', 0.1);
    for (let i = 0; i < 7; i++) K.palm(W * (0.02 + i * 0.16), H * (i % 2 ? 1.06 : -0.06), H * 0.62, i % 2 ? -1.2 - (i % 3) * 0.3 : 1.2 + (i % 3) * 0.3, '#0a5f5c', '#0c706b');
    K.line('#1d5b2e', U * 0.03, [[W * 0.98, H * 1.05], [W * 0.9, H * 0.6], [X + U * 0.93, Y - U * 0.12]]); K.leaf(W * 0.93, H * 0.72, U * 0.3, -2.4, '#8fd14f', '#4f9a3b'); K.leaf(W * 0.95, H * 0.85, U * 0.32, -0.7, '#8fd14f', '#4f9a3b');
    K.flower(X + U * 0.98, Y - U * 0.14, U * 0.27, 7, '#e2413a', '#ff7a4d', '#f2c230', 0.3); K.flower(W * 0.07, H * 0.8, U * 0.2, 7, '#f2c230', '#ffdf73', '#e2413a'); K.flower(W * 0.15, H * 0.2, U * 0.13, 6, '#ff7a4d', '#ffc27a', '#7b2d6a');
    K.at(X, Y, U, -0.12, () => {
      const fe = (n, c, a0, a1, L0, L1) => { for (let i = 0; i < n; i++) { const t = i / (n - 1), a = a0 + (a1 - a0) * t, L = L0 + (L1 - L0) * Math.sin(t * Math.PI * 0.8); g.save(); g.translate(-0.02, -0.06); g.rotate(a); g.fillStyle = c[i % c.length]; g.beginPath(); g.moveTo(0, -0.03); g.quadraticCurveTo(L * 0.7, -0.085, L, 0); g.quadraticCurveTo(L * 0.6, 0.06, 0, 0.03); g.fill(); g.restore(); } };
      fe(9, ['#1b3f9e', '#2a56c8'], -2.05, -1.0, 0.42, 0.52); K.blob('#13387f', [[-0.1, 0.12], [-0.34, 0.24], [-0.66, 0.46], [-0.58, 0.36], [-0.72, 0.36], [-0.5, 0.2], [-0.2, 0.0]]);
      K.blob('#1fae5f', [[0.3, -0.18], [0.12, -0.17], [-0.1, -0.06], [-0.28, 0.12], [-0.2, 0.2], [0.02, 0.16], [0.2, 0.06], [0.34, -0.04]]); K.blob('#e9f3dc', [[0.28, -0.02], [0.12, 0.09], [-0.08, 0.16], [-0.18, 0.18], [0.02, 0.17], [0.2, 0.08]]);
      K.dot('#1fae5f', 0.33, -0.16, 0.12, 0.11); K.blob('#e2413a', [[0.42, -0.1], [0.32, -0.04], [0.2, 0.02], [0.24, 0.06], [0.36, 0.02], [0.43, -0.05]]); for (let i = 0; i < 9; i++) K.dot('#ff9a5c', 0.27 + (i % 3) * 0.055, -0.05 + ((i / 3) | 0) * 0.03 + (i % 3) * -0.012, 0.012);
      K.poly('#1a1a1a', [[0.43, -0.2], [0.95, -0.15], [0.43, -0.14]]); K.dot('#fff', 0.36, -0.185, 0.035); K.dot('#111', 0.366, -0.185, 0.025); K.dot('#fff', 0.374, -0.193, 0.008); K.poly('#2a56c8', [[0.24, -0.25], [0.38, -0.27], [0.43, -0.21], [0.3, -0.225]]);
      fe(11, ['#2a56c8', '#33b6d6', '#8fd14f'], -2.75, -1.55, 0.5, 0.62); fe(9, ['#f2c230', '#ff9a3c'], -2.7, -1.7, 0.26, 0.32); K.dot('#137a45', -0.02, -0.05, 0.07);
    }); } },
  { name: 'Oso de anteojos', paint: ['#1d2f4f', '#f3dfb0', '#e88a2d', '#5b8c4a', '#f2c230'], draw(K) {
    const { g, W, H } = K, U = Math.min(H * 0.95, W * 0.86), X = W * 0.5, Y = H * 0.56; const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#f4a340'); q.addColorStop(0.6, '#f7cf7e'); q.addColorStop(1, '#f3dfb0'); K.fill(q);
    K.sun(X, H * 0.42, U * 0.72, ['#f7b955', '#f9cc6d', '#fbdd8f']); K.hills(H * 0.6, H * 0.12, '#7fa38a', 5, 1); K.hills(H * 0.74, H * 0.09, '#4f7f63', 7, 2.4); K.hills(H * 0.9, H * 0.06, '#2f5d45', 9, 0.6);
    for (const [x, s] of [[0.08, 0.5], [0.2, 0.36], [0.31, 0.26], [0.71, 0.27], [0.82, 0.38], [0.94, 0.52]]) K.frail(W * x, H * (0.98 + (s - 0.3) * 0.1), H * s);
    K.at(X, Y, U, 0, () => {
      K.sym('#141a2c', [[0, 0.1], [0.42, 0.24], [0.62, 0.7], [0, 0.8]]); for (const s of [1, -1]) { K.dot('#141a2c', s * 0.33, -0.33, 0.13); K.dot('#6b4632', s * 0.33, -0.32, 0.075); }
      K.sym('#1d2440', [[0, -0.46], [0.24, -0.44], [0.42, -0.24], [0.45, 0.02], [0.34, 0.26], [0.16, 0.38], [0, 0.4]]);
      for (const s of [1, -1]) { g.strokeStyle = '#f3dfb0'; g.lineCap = 'round'; g.lineWidth = 0.075; g.beginPath(); g.ellipse(s * 0.19, -0.08, 0.15, 0.17, s * 0.15, 0, TAU); g.stroke(); K.line('#f3dfb0', 0.07, [[s * 0.06, -0.02], [s * 0.05, 0.02], [s * 0.1, 0.14]]); K.dot('#c9742c', s * 0.18, -0.06, 0.055); K.dot('#0b0d14', s * 0.18, -0.06, 0.034); K.dot('#fff', s * 0.18 + 0.014, -0.075, 0.012); K.line('#38426b', 0.02, [[s * 0.3, -0.34], [s * 0.2, -0.36], [s * 0.1, -0.33]]); }
      K.sym('#f3dfb0', [[0, 0.02], [0.12, 0.05], [0.2, 0.18], [0.14, 0.33], [0, 0.36]]); K.sym('#0e1120', [[0, 0.06], [0.09, 0.065], [0.08, 0.13], [0, 0.17]]); K.line('#0e1120', 0.018, [[0, 0.16], [0, 0.22], [0.02, 0.25], [0.11, 0.235]]); K.line('#0e1120', 0.018, [[0, 0.22], [-0.02, 0.25], [-0.11, 0.235]]); K.dot('#5a6494', 0.03, 0.085, 0.018, 0.01);
      K.sym('#f3dfb0', [[0, 0.44], [0.12, 0.46], [0.2, 0.56], [0.08, 0.6], [0, 0.72]]);
    }); K.flower(W * 0.4, H * 0.95, U * 0.1, 8, '#fff6d8', '#f2c230', '#e88a2d'); K.flower(W * 0.62, H * 0.97, U * 0.08, 8, '#fff6d8', '#f2c230', '#e88a2d'); } },
  { name: 'Cerros al amanecer', paint: ['#ef6f3c', '#f7b733', '#7b3f8c', '#2f6f7a', '#f4e3c4'], draw(K) {
    const { g, W, H, r } = K; K.fill('#5b2f7a'); ['#5b2f7a', '#8f3f82', '#c74f6f', '#ef6f3c', '#f7953a', '#f7b733', '#fbd46a'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let k = 0; k <= 40; k++) g.lineTo(W * k / 40, H * (i * 0.1) + Math.sin(k * 0.34 + i) * H * 0.018); g.lineTo(W, H); g.fill(); });
    K.sun(W * 0.63, H * 0.55, H * 0.36, ['#fde7a6', '#fff3cf', '#fffaf0']); { const c0 = W * 0.3; g.fillStyle = '#4a4680'; g.beginPath(); g.moveTo(c0 - H * 1.15, H); g.bezierCurveTo(c0 - H * 0.6, H * 0.7, c0 - H * 0.3, H * 0.36, c0 - H * 0.1, H * 0.35); g.lineTo(c0 + H * 0.2, H * 0.355); g.bezierCurveTo(c0 + H * 0.4, H * 0.4, c0 + H * 0.7, H * 0.7, c0 + H * 1.3, H); g.fill(); K.line('#7d74ad', H * 0.008, [[c0 + H * 0.05, H * 0.37], [c0 - H * 0.02, H * 0.46], [c0 + H * 0.12, H * 0.52], [c0 + H * 0.02, H * 0.62], [c0 + H * 0.2, H * 0.72]]); } K.hills(H * 0.6, H * 0.14, '#3f4f7a', 3.4, 2.3); K.hills(H * 0.7, H * 0.1, '#2f6f7a', 4.6, 0.4);
    const cx = W * 0.3, cy = H * 0.315; K.house(cx, cy + H * 0.05, H * 0.15, H * 0.1, '#fff8ea', '#c4552f', '#7b3f8c'); g.fillStyle = '#fff8ea'; g.fillRect(cx - H * 0.045, cy - H * 0.12, H * 0.055, H * 0.17); K.poly('#c4552f', [[cx - H * 0.06, cy - H * 0.12], [cx - H * 0.017, cy - H * 0.19], [cx + H * 0.025, cy - H * 0.12]]); K.dot('#7b3f8c', cx - H * 0.017, cy - H * 0.07, H * 0.013, H * 0.02);
    K.hills(H * 0.78, H * 0.07, '#1f5560', 6, 1.4); const cs = ['#f4e3c4', '#e2592b', '#f2c230', '#3f9fb0', '#e88aa0', '#8fbf6a', '#ffffff'];
    for (let row = 0; row < 3; row++) for (let x = -row * 0.03 * W; x < W;) { const w = H * (0.13 + r() * 0.1) * (0.8 + row * 0.22), h = H * (0.12 + r() * 0.05) * (0.8 + row * 0.25); K.house(x, H * (0.86 + row * 0.085) + 2, w, h, cs[(r() * cs.length) | 0], ['#b5472a', '#c4552f', '#a03c26'][(r() * 3) | 0], ['#5b2f7a', '#1f5560', '#7a2f2a'][(r() * 3) | 0]); x += w * (1.02 + r() * 0.12); }
    for (let i = 0; i < 7; i++) { const x = W * (0.7 + 0.03 * i), y = H * (0.16 + 0.05 * Math.abs(i - 3)); K.line('#3a1f52', H * 0.011, [[x - H * 0.035, y - H * 0.015], [x - H * 0.015, y - H * 0.03], [x, y], [x + H * 0.015, y - H * 0.03], [x + H * 0.035, y - H * 0.015]]); } } },
  { name: 'Jaguar', paint: ['#f2a22c', '#1c1c24', '#0f7a55', '#e2413a', '#ffe2a0'], draw(K) {
    const { g, W, H, r } = K, U = Math.min(H * 1.02, W * 0.84), X = W * 0.5, Y = H * 0.53; K.rays(X, Y, 26, '#c8362e', '#e2413a', 0.06); K.ring('#ffb648', X, Y, U * 0.62, U * 0.035); K.ring('#ffb648', X, Y, U * 0.7, U * 0.012);
    for (let i = 0; i < 12; i++) { const s = i < 6 ? 1 : -1, k = i % 6; K.palm(X + s * (W * 0.52), H * (0.02 + k * 0.2), H * (0.62 + 0.1 * (k % 2)), s > 0 ? Math.PI + 0.35 * (k - 2.5) * -0.6 : 0.35 * (k - 2.5) * 0.6, k % 2 ? '#0f7a55' : '#0a5c43', k % 2 ? '#13935f' : '#0d6e4e'); }
    K.at(X, Y, U, 0, () => {
      for (const s of [1, -1]) { K.dot('#1c1c24', s * 0.3, -0.32, 0.13, 0.12); K.dot('#f2a22c', s * 0.3, -0.31, 0.1, 0.09); K.dot('#7a2f1c', s * 0.3, -0.29, 0.055, 0.05); }
      K.sym('#f2a22c', [[0, -0.42], [0.22, -0.4], [0.4, -0.2], [0.44, 0.04], [0.34, 0.28], [0.16, 0.42], [0, 0.43]], '#1c1c24', 0.022); K.sym('#ffc65c', [[0, -0.2], [0.07, -0.16], [0.08, 0.05], [0, 0.1]]);
      K.sym('#ffe9bd', [[0, 0.04], [0.14, 0.05], [0.26, 0.18], [0.2, 0.34], [0.08, 0.4], [0, 0.41]]);
      const rs = [[0.08, -0.34, 0.03], [0.17, -0.28, 0.038], [0.27, -0.2, 0.04], [0.35, -0.08, 0.04], [0.37, 0.05, 0.038], [0.32, 0.17, 0.034], [0.2, -0.38, 0.026], [0.06, -0.26, 0.026], [0.3, -0.3, 0.026], [0.41, -0.02, 0.02], [0.26, 0.27, 0.026], [0.0, -0.36, 0.026]];
      for (const s of [1, -1]) for (const [x, y, q] of rs) { K.dot('#1c1c24', s * x, y, q * 1.12, q); K.dot('#c9721c', s * x, y, q * 0.6, q * 0.5); }
      for (const s of [1, -1]) { K.blob('#1c1c24', [[s * 0.05, 0.0], [s * 0.1, -0.12], [s * 0.22, -0.15], [s * 0.31, -0.08], [s * 0.22, 0.0], [s * 0.12, 0.02]]); K.blob('#d9f06a', [[s * 0.09, -0.03], [s * 0.13, -0.1], [s * 0.21, -0.115], [s * 0.27, -0.07], [s * 0.2, -0.02], [s * 0.13, -0.005]]); K.dot('#111', s * 0.18, -0.06, 0.02, 0.043); K.dot('#fff', s * 0.18 + 0.012, -0.08, 0.009); for (let i = 0; i < 3; i++) { K.dot('#1c1c24', s * (0.1 + i * 0.035), 0.2 + (i % 2) * 0.03, 0.009); K.line('#fff6e0', 0.007, [[s * 0.18, 0.2 + i * 0.035], [s * 0.34, 0.18 + i * 0.05], [s * 0.52, 0.15 + i * 0.09]]); } }
      K.sym('#d9503c', [[0, 0.06], [0.085, 0.06], [0.07, 0.12], [0, 0.155]], '#1c1c24', 0.014); K.line('#1c1c24', 0.02, [[0, 0.15], [0, 0.2], [0.02, 0.24], [0.13, 0.245]]); K.line('#1c1c24', 0.02, [[0, 0.2], [-0.02, 0.24], [-0.13, 0.245]]); K.sym('#1c1c24', [[0, 0.26], [0.07, 0.27], [0.05, 0.33], [0, 0.345]]); K.sym('#e2413a', [[0, 0.3], [0.035, 0.3], [0.03, 0.335], [0, 0.34]]); for (const s of [1, -1]) K.poly('#fff', [[s * 0.055, 0.268], [s * 0.03, 0.266], [s * 0.04, 0.305]]);
      K.poly('#2ec4b6', [[0, -0.33], [0.035, -0.28], [0, -0.23], [-0.035, -0.28]]);
    }); } },
  { name: 'Mariposas amarillas', paint: ['#f6c412', '#172a5c', '#e86a4f', '#5aa5d8', '#ffe88a'], draw(K) {
    const { g, W, H, r } = K; const q = g.createLinearGradient(0, 0, W * 0.3, H); q.addColorStop(0, '#101d47'); q.addColorStop(0.7, '#1f3f86'); q.addColorStop(1, '#2f63a8'); K.fill(q);
    K.sun(W * 0.2, H * 0.32, H * 0.34, ['#27488f', '#f3e7bd', '#fbf4da']); K.dot('#e7d8a4', W * 0.2 - H * 0.07, H * 0.27, H * 0.035); K.dot('#e7d8a4', W * 0.2 + H * 0.05, H * 0.37, H * 0.025); K.specks(['#fbf4da', '#8fb8ec'], 70, H * 0.003, H * 0.008);
    for (let i = 0; i < 16; i++) { const x = W * (i / 15), L = H * (0.22 + r() * 0.24); K.line('#0c4a4a', H * 0.012, [[x, H * 1.02], [x + H * 0.04 * (r() - 0.5), H - L * 0.5], [x + H * 0.1 * (r() - 0.5), H - L]]); K.leaf(x, H - L * 0.4, H * 0.17, -0.7 - r() * 0.5, '#13685c', '#0f5550'); K.leaf(x, H - L * 0.3, H * 0.17, -2.4 + r() * 0.4, '#13685c', '#0f5550'); if (i % 2) K.flower(x + H * 0.03 * (r() - 0.5), H - L, H * (0.06 + r() * 0.03), 6, ['#e86a4f', '#5aa5d8', '#f29bb0'][i % 3], '#ffd9b0', '#f6c412', r()); }
    const n = 17; for (let i = 0; i < n; i++) { const t = i / (n - 1), x = W * (0.1 + 0.82 * t) + (r() - 0.5) * W * 0.04, y = H * (0.8 - 0.62 * Math.sin(t * 2.6)) + (r() - 0.5) * H * 0.2, s = H * (0.09 + 0.1 * t + r() * 0.03); if (Math.hypot(x - W * 0.74, y - H * 0.52) < H * 0.52) continue; K.butterfly(x, clamp(y, H * 0.12, H * 0.86), s, (r() - 0.5) * 1.1, i % 4 === 3 ? '#ffe88a' : '#f6c412', i % 4 === 3 ? '#f6c412' : '#ffd84a', '#3a2408', 0.55 + r() * 0.45); }
    K.butterfly(W * 0.74, H * 0.5, H * 0.42, 0.22, '#f6c412', '#ffd84a', '#3a2408'); } },
  { name: 'Tinto', paint: ['#6b3a22', '#e9c89a', '#c8372b', '#2f7d5a', '#f6ead0'], draw(K) {
    const { g, W, H } = K, U = Math.min(H * 0.98, W * 0.72), X = W * 0.5, Y = H * 0.6; K.rays(X, H * 0.75, 30, '#f0c98a', '#eabb73', 0.02);
    const br = (x, y, a, L, s) => K.at(x, y, 1, a, () => { K.line('#5a3a22', L * 0.022, [[0, 0], [L * 0.5, -L * 0.06 * s], [L, 0]]); for (let i = 0; i < 7; i++) { const t = 0.1 + i * 0.135; for (const q of [1, -1]) K.leaf(L * t, -L * 0.05 * s * Math.sin(t * 3), L * 0.27, q * 0.85, i % 2 ? '#2f7d5a' : '#256b4b', i % 2 ? '#256b4b' : '#1d573d'); } for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) K.dot(['#c8372b', '#e2592b', '#a82a22'][(i + k) % 3], L * (0.14 + i * 0.135) + (k - 1) * L * 0.028, L * 0.028 * ((k % 2) * 2 - 1), L * 0.026); });
    br(-W * 0.02, H * 0.2, 0.32, W * 0.33, 1); br(-W * 0.02, H * 0.92, -0.35, W * 0.3, -1); br(W * 1.02, H * 0.2, Math.PI - 0.32, W * 0.33, -1); br(W * 1.02, H * 0.92, Math.PI + 0.35, W * 0.3, 1);
    K.at(X, Y, U, 0, () => {
      for (const [dx, c, w] of [[-0.13, '#fff8e8', 0.05], [0.02, '#fff8e8', 0.065], [0.16, '#fff8e8', 0.05]]) K.line(c, w, [[dx, -0.16], [dx - 0.09, -0.26], [dx + 0.07, -0.36], [dx - 0.05, -0.47], [dx + 0.05, -0.58]]);
      K.dot('#b5532f', 0, 0.35, 0.5, 0.075); K.dot('#d9683a', 0, 0.335, 0.47, 0.06);
      g.strokeStyle = '#f6ead0'; g.lineWidth = 0.055; g.beginPath(); g.ellipse(0.36, 0.06, 0.12, 0.12, 0, -1.6, 1.8); g.stroke();
      K.sym('#f6ead0', [[0, -0.12], [0.3, -0.12], [0.36, -0.08], [0.34, 0.1], [0.24, 0.29], [0.1, 0.34], [0, 0.34]]); K.dot('#fffaf0', 0, -0.1, 0.34, 0.075); K.dot('#4a2414', 0, -0.095, 0.3, 0.058); K.dot('#7a4424', -0.05, -0.105, 0.18, 0.026);
      const zz = []; for (let i = 0; i <= 16; i++) zz.push([-0.32 + i * 0.04, i % 2 ? 0.05 : 0.0]); g.strokeStyle = '#c8372b'; g.lineWidth = 0.022; g.lineJoin = 'miter'; g.beginPath(); zz.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * (1 - y * 0.2), y)); g.stroke(); for (let i = 0; i < 8; i++) K.poly(i % 2 ? '#2f7d5a' : '#f2b23a', [[-0.26 + i * 0.075, 0.1], [-0.225 + i * 0.075, 0.145], [-0.26 + i * 0.075, 0.19], [-0.295 + i * 0.075, 0.145]]);
    }); } },
  { name: 'Guacamaya', paint: ['#d92f2a', '#f6c412', '#2258c9', '#17a06a', '#f8efe0'], draw(K) {
    const { g, W, H } = K, U = Math.min(H * 1.0, W * 0.8), X = W * 0.47, Y = H * 0.5; K.fill('#f7cf52'); ['#f5b93f', '#f3a236', '#ee8630'].forEach((c, i) => K.dot(c, X, Y, U * (0.95 - i * 0.2)));
    for (let i = 0; i < 9; i++) { K.leaf(W * (i / 8), -H * 0.05, H * 0.62, 1.1 + (i % 3) * 0.3, i % 2 ? '#0f7a55' : '#17a06a', i % 2 ? '#0b6446' : '#128a5a'); K.leaf(W * (i / 8 + 0.05), H * 1.05, H * 0.55, -1.1 - (i % 3) * 0.3, i % 2 ? '#17a06a' : '#0f7a55', i % 2 ? '#128a5a' : '#0b6446'); }
    K.line('#6b4226', U * 0.06, [[X - U * 0.95, Y + U * 0.3], [X, Y + U * 0.24], [X + U * 1.05, Y + U * 0.34]]);
    K.at(X, Y, U, 0, () => {
      for (const [x, c, l] of [[-0.24, '#2258c9', 0.62], [-0.17, '#d92f2a', 0.7], [-0.11, '#f6c412', 0.58], [-0.05, '#2258c9', 0.5]]) K.blob(c, [[x + 0.05, 0.08], [x - 0.03, 0.12], [x - 0.13, l * 0.6], [x - 0.13, l], [x - 0.07, l * 0.7], [x + 0.06, 0.24]]);
      K.blob('#d92f2a', [[0.08, -0.4], [-0.06, -0.38], [-0.17, -0.22], [-0.24, 0.02], [-0.16, 0.22], [0.02, 0.24], [0.16, 0.1], [0.22, -0.12], [0.22, -0.28]]);
      [['#f6c412', 0], ['#17a06a', 0.09], ['#2258c9', 0.18]].forEach(([c, o]) => { for (let i = 0; i < 5; i++) K.blob(c, [[-0.02 - i * 0.045, -0.13 + o * 0.7], [-0.09 - i * 0.04, -0.02 + o], [-0.14 - i * 0.035, 0.12 + o], [-0.09 - i * 0.045, 0.13 + o], [-0.01 - i * 0.045, 0.0 + o]]); });
      K.blob('#f8efe0', [[0.1, -0.36], [0.05, -0.28], [0.1, -0.19], [0.2, -0.2], [0.23, -0.3], [0.18, -0.37]]); for (let i = 0; i < 4; i++) K.line('#d92f2a', 0.008, [[0.09, -0.32 + i * 0.03], [0.13, -0.33 + i * 0.03], [0.17, -0.31 + i * 0.03]]);
      K.blob('#f4ead8', [[0.18, -0.38], [0.32, -0.37], [0.38, -0.22], [0.33, -0.12], [0.31, -0.2], [0.2, -0.24]]); K.blob('#1c1c24', [[0.19, -0.22], [0.28, -0.2], [0.29, -0.12], [0.22, -0.11]]); K.dot('#fff6c2', 0.14, -0.32, 0.03); K.dot('#111', 0.145, -0.32, 0.017);
      for (const x of [-0.02, 0.07]) for (let i = 0; i < 3; i++) K.line('#2a2a30', 0.022, [[x + i * 0.022, 0.2], [x + i * 0.024, 0.25], [x + i * 0.022, 0.3]]);
    }); K.flower(W * 0.08, H * 0.55, H * 0.15, 5, '#d92f2a', '#ff7a5c', '#f6c412', 0.4); K.flower(W * 0.93, H * 0.35, H * 0.17, 5, '#e8569a', '#ff9cc4', '#f6c412', 0.1); } },
  { name: 'Chigüiro en patineta', paint: ['#a4632f', '#48b5a6', '#f2592b', '#f7d154', '#2b3f73'], draw(K) {
    const { g, W, H } = K, U = Math.min(H * 0.86, W * 0.66), X = W * 0.5, Y = H * 0.54; K.fill('#48b5a6'); K.sun(W * 0.76, H * 0.36, H * 0.52, ['#5fc3b0', '#f7d154', '#fbe08a']); for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#3aa395' : '#319083'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= 60; x++) g.lineTo(W * x / 60, H * (0.72 + i * 0.06) + Math.sin(x * 0.42 + i * 1.7) * H * 0.02); g.lineTo(W, H); g.fill(); }
    for (let i = 0; i < 6; i++) K.line('#fff8e8', H * 0.016, [[X - U * (0.75 + (i % 3) * 0.12), Y - U * 0.2 + i * U * 0.1], [X - U * 0.65, Y - U * 0.2 + i * U * 0.1], [X - U * 0.55, Y - U * 0.2 + i * U * 0.1]]);
    K.at(X, Y, U, -0.1, () => {
      K.blob('#2b3f73', [[-0.62, 0.25], [-0.5, 0.33], [0, 0.345], [0.5, 0.33], [0.64, 0.23], [0.6, 0.29], [0.48, 0.385], [0, 0.395], [-0.48, 0.385], [-0.6, 0.31]]); for (const x of [-0.36, 0.38]) { K.dot('#f7d154', x, 0.44, 0.065); K.dot('#2b3f73', x, 0.44, 0.025); }
      for (const [x, y] of [[-0.3, 0.2], [-0.16, 0.22], [0.12, 0.22], [0.26, 0.2]]) K.blob('#7d4722', [[x - 0.05, y - 0.12], [x + 0.06, y - 0.12], [x + 0.05, y + 0.08], [x + 0.1, y + 0.13], [x - 0.04, y + 0.13]]);
      K.blob('#a4632f', [[-0.46, 0.04], [-0.42, -0.16], [-0.22, -0.27], [0.06, -0.25], [0.26, -0.12], [0.32, 0.08], [0.2, 0.22], [-0.1, 0.26], [-0.36, 0.22]]); K.blob('#bd7a40', [[-0.36, -0.08], [-0.2, -0.2], [0.04, -0.19], [0.1, -0.12], [-0.12, -0.1]]);
      K.blob('#a4632f', [[0.1, -0.1], [0.14, -0.33], [0.3, -0.42], [0.5, -0.37], [0.62, -0.28], [0.63, -0.14], [0.52, -0.06], [0.32, 0.0]]); K.blob('#8a5026', [[0.5, -0.34], [0.62, -0.28], [0.635, -0.14], [0.54, -0.08], [0.47, -0.16]]); K.dot('#4a2814', 0.6, -0.25, 0.022, 0.014); K.line('#4a2814', 0.014, [[0.61, -0.13], [0.55, -0.11], [0.49, -0.13]]);
      K.dot('#7d4722', 0.21, -0.4, 0.045, 0.055, -0.4); K.dot('#fff', 0.38, -0.29, 0.036); K.dot('#1a120c', 0.386, -0.288, 0.025); K.dot('#fff', 0.394, -0.297, 0.008);
      K.blob('#f2592b', [[0.13, -0.36], [0.2, -0.49], [0.38, -0.5], [0.47, -0.4], [0.3, -0.415]]); K.blob('#c8431d', [[0.4, -0.42], [0.56, -0.43], [0.6, -0.39], [0.45, -0.385]]);
      K.blob('#f7d154', [[0.1, -0.12], [0.22, -0.02], [0.34, 0.02], [0.33, 0.08], [0.18, 0.05], [0.06, -0.06]]); K.blob('#f7d154', [[0.1, -0.08], [-0.02, -0.04], [-0.16, -0.12], [-0.12, -0.02], [-0.02, 0.03], [0.1, -0.01]]); for (let i = 0; i < 16; i++) K.line('#7d4722', 0.01, [[-0.38 + (i % 8) * 0.075, 0.0 + ((i / 8) | 0) * 0.1], [-0.4 + (i % 8) * 0.075, 0.02 + ((i / 8) | 0) * 0.1], [-0.41 + (i % 8) * 0.075, 0.045 + ((i / 8) | 0) * 0.1]]);
    }); for (let i = 0; i < 8; i++) K.leaf(W * (i < 4 ? 0.02 : 0.98), H * (0.75 + (i % 4) * 0.08), H * 0.42, i < 4 ? -1.2 + (i % 4) * 0.3 : -1.9 - (i % 4) * 0.3, '#1f6d5f', '#19594e'); } },
  { name: 'Cóndor', paint: ['#1f2430', '#f4f0e6', '#e25b3a', '#6fa8c9', '#f0b23a'], draw(K) {
    const { g, W, H } = K, U = Math.min(H * 1.05, W * 0.42), SX = W * 0.46 / U, X = W * 0.5, Y = H * 0.44; const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#3f7fb0'); q.addColorStop(0.55, '#a9d0dc'); q.addColorStop(1, '#f7ddb0'); K.fill(q); K.sun(X, Y, H * 0.52, ['#f0b23a', '#f4c25a', '#f8d27c']);
    for (const [y, a, c, n, p] of [[0.78, 0.13, '#8fa7b8', 6, 0.4], [0.88, 0.1, '#5f7f8f', 8, 2], [0.97, 0.06, '#35525f', 10, 1]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= n * 2; i++) g.lineTo(W * i / (n * 2), H * (y - (i % 2 ? a * (0.6 + 0.4 * Math.sin(i * p + 1)) : 0))); g.lineTo(W, H); g.fill(); }
    K.at(X, Y, U, 0, () => {
      for (const s of [1, -1]) { g.save(); g.scale(s * SX, 1); for (let i = 0; i < 8; i++) { const a = -0.42 + i * 0.105, L = 0.98 - i * 0.045; g.save(); g.translate(0.3, -0.1); g.rotate(a); g.fillStyle = i % 2 ? '#1f2430' : '#2b3242'; g.beginPath(); g.moveTo(0, -0.045); g.quadraticCurveTo(L * 0.5, -0.06, L * 0.7, -0.015); g.quadraticCurveTo(L * 0.5, 0.05, 0, 0.05); g.fill(); g.restore(); }
        K.blob('#1f2430', [[0, -0.12], [0.2, -0.2], [0.48, -0.2], [0.62, -0.1], [0.5, 0.1], [0.24, 0.17], [0, 0.18]]); K.blob('#f4f0e6', [[0.12, 0.0], [0.34, -0.06], [0.56, -0.06], [0.52, 0.06], [0.3, 0.13], [0.12, 0.12]]); for (let i = 0; i < 6; i++) K.line('#1f2430', 0.012, [[0.17 + i * 0.065, -0.02], [0.18 + i * 0.065, 0.04], [0.17 + i * 0.062, 0.12]]); g.restore(); }
      K.sym('#1f2430', [[0, -0.16], [0.11, -0.1], [0.13, 0.1], [0.08, 0.26], [0.13, 0.42], [0.06, 0.44], [0, 0.46]]); for (const x of [-0.06, 0, 0.06]) K.line('#3f4860', 0.01, [[x * 0.7, 0.22], [x, 0.32], [x * 1.3, 0.42]]); for (let i = 0; i < 9; i++) K.dot('#f4f0e6', Math.cos(Math.PI * i / 8) * 0.095, -0.13 + Math.sin(Math.PI * i / 8) * 0.045, 0.036);
      K.blob('#e25b3a', [[-0.04, -0.12], [-0.05, -0.24], [0.0, -0.3], [0.06, -0.28], [0.05, -0.2], [0.05, -0.12]]); K.blob('#f4f0e6', [[0.05, -0.285], [0.12, -0.27], [0.13, -0.22], [0.1, -0.235], [0.05, -0.235]]); K.dot('#c8431d', 0.0, -0.31, 0.045, 0.022); K.dot('#fff', 0.03, -0.262, 0.013); K.dot('#111', 0.033, -0.262, 0.007);
    }); } },
  { name: 'Orquídea', paint: ['#b86fd0', '#7a2f94', '#f6d04d', '#1f7a5c', '#f7e6f5'], draw(K) {
    const { g, W, H } = K; K.fill('#123c3a'); for (let i = 0; i < 13; i++) K.leaf(W * (i / 12), H * (i % 2 ? 1.08 : -0.08), H * 0.8, (i % 2 ? -1 : 1) * (1.2 + (i % 3) * 0.25), i % 3 ? '#1f7a5c' : '#17604c', i % 3 ? '#17604c' : '#114c3e');
    const orq = (x, y, U, a) => K.at(x, y, U, a, () => {
      const pet = (ang, L, w, c, c2) => { g.save(); g.rotate(ang); K.blob(c, [[0, -0.03], [L * 0.35, -w], [L * 0.8, -w * 0.8], [L, 0], [L * 0.8, w * 0.8], [L * 0.35, w], [0, 0.03]]); for (const q of [-0.45, 0, 0.45]) K.line(c2, 0.011, [[0.08, q * w * 0.3], [L * 0.5, q * w], [L * 0.86, q * w * 0.8]]); g.restore(); };
      pet(-Math.PI / 2, 0.52, 0.1, '#cf93e2', '#b46fce'); pet(0.62, 0.5, 0.1, '#cf93e2', '#b46fce'); pet(Math.PI - 0.62, 0.5, 0.1, '#cf93e2', '#b46fce'); pet(-0.32, 0.54, 0.22, '#dda9ee', '#c07ad8'); pet(Math.PI + 0.32, 0.54, 0.22, '#dda9ee', '#c07ad8');
      K.sym('#7a2f94', [[0, -0.04], [0.12, 0.0], [0.17, 0.14], [0.24, 0.28], [0.15, 0.42], [0.06, 0.4], [0, 0.45]]); K.sym('#9d47b8', [[0, 0.24], [0.12, 0.26], [0.17, 0.33], [0.08, 0.37], [0, 0.41]]); K.sym('#f6d04d', [[0, 0.02], [0.08, 0.05], [0.09, 0.16], [0, 0.22]]); for (const s of [-1, 0, 1]) K.line('#c8431d', 0.011, [[s * 0.03, 0.05], [s * 0.045, 0.12], [s * 0.04, 0.18]]); K.sym('#f7e6f5', [[0, -0.08], [0.05, -0.05], [0.05, 0.02], [0, 0.05]]);
    });
    const U = Math.min(H * 0.98, W * 0.4); K.line('#2f9a6a', U * 0.035, [[W * -0.02, H * 0.9], [W * 0.3, H * 0.75], [W * 0.5, H * 0.45]]); K.line('#2f9a6a', U * 0.03, [[W * 1.02, H * 0.95], [W * 0.85, H * 0.7], [W * 0.78, H * 0.4]]); orq(W * 0.17, H * 0.42, U * 0.72, -0.2); orq(W * 0.84, H * 0.46, U * 0.76, 0.2); orq(W * 0.5, H * 0.47, U * 1.05, 0.03); K.specks(['#f6d04d', '#f7e6f5'], 46, H * 0.004, H * 0.01); } },
  { name: 'Rana dorada', paint: ['#f7c815', '#0d5f66', '#e8553a', '#6fc36b', '#122c3a'], draw(K) {
    const { g, W, H } = K, U = Math.min(H * 0.98, W * 0.68), X = W * 0.5, Y = H * 0.52; K.fill('#0d5f66'); for (let i = 0; i < 6; i++) K.ring(i % 2 ? '#127078' : '#17818a', X, Y, U * (0.35 + i * 0.22), U * 0.07);
    for (let i = 0; i < 10; i++) K.palm(W * (i % 2 ? 1.02 : -0.02), H * (0.05 + ((i / 2) | 0) * 0.23), H * 0.7, i % 2 ? Math.PI + 0.25 * (2 - ((i / 2) | 0)) : -0.25 * (2 - ((i / 2) | 0)), i % 4 < 2 ? '#2f9a6a' : '#1f7a5c', i % 4 < 2 ? '#1f7a5c' : '#17604c');
    K.at(X, Y + U * 0.36, U, 0, () => { K.blob('#6fc36b', [[-0.95, 0.02], [-0.5, -0.1], [0.2, -0.11], [0.75, -0.06], [1.05, 0.05], [0.5, 0.14], [-0.4, 0.15]]); K.line('#3f8f4f', 0.018, [[-0.85, 0.02], [0, 0.0], [0.95, 0.045]]); for (let i = 0; i < 9; i++) K.line('#3f8f4f', 0.01, [[-0.65 + i * 0.17, 0.01], [-0.6 + i * 0.17, i % 2 ? 0.07 : -0.05], [-0.52 + i * 0.17, i % 2 ? 0.11 : -0.09]]); });
    K.at(X, Y, U, 0, () => {
      for (const s of [1, -1]) { K.blob('#e5ae0d', [[s * 0.2, 0.05], [s * 0.42, -0.06], [s * 0.56, 0.12], [s * 0.42, 0.3], [s * 0.18, 0.32], [s * 0.3, 0.2]]); K.line('#e5ae0d', 0.055, [[s * 0.42, 0.26], [s * 0.54, 0.31], [s * 0.6, 0.35]]); for (const [x, y] of [[0.66, 0.31], [0.67, 0.37], [0.61, 0.4]]) K.dot('#f7c815', s * x, y, 0.028); }
      K.sym('#f7c815', [[0, -0.3], [0.2, -0.28], [0.33, -0.14], [0.31, 0.08], [0.26, 0.26], [0.1, 0.35], [0, 0.36]]); K.sym('#ffe27a', [[0, 0.04], [0.16, 0.06], [0.2, 0.2], [0.09, 0.31], [0, 0.32]]);
      for (const s of [1, -1]) { K.dot('#f7c815', s * 0.2, -0.29, 0.115); K.dot('#122c3a', s * 0.21, -0.29, 0.08); K.dot('#fff', s * 0.21 + 0.028, -0.32, 0.024); K.dot('#6fc36b', s * 0.21 - 0.02, -0.262, 0.014); K.line('#f7c815', 0.065, [[s * 0.24, 0.1], [s * 0.36, 0.2], [s * 0.27, 0.36]]); for (const x of [0.2, 0.26, 0.33]) K.dot('#ffdb4d', s * x, 0.38, 0.027); for (const [x, y, q] of [[0.1, -0.16, 0.022], [0.17, -0.1, 0.014], [0.24, -0.06, 0.02]]) K.dot('#e5ae0d', s * x, y, q); }
      K.line('#122c3a', 0.02, [[-0.24, -0.04], [-0.1, 0.05], [0.1, 0.05], [0.24, -0.04]]); K.dot('#122c3a', -0.03, -0.1, 0.009); K.dot('#122c3a', 0.03, -0.1, 0.009);
    }); K.flower(W * 0.12, H * 0.78, H * 0.17, 6, '#e8553a', '#ff8a5c', '#f7c815', 0.2); K.flower(W * 0.9, H * 0.76, H * 0.15, 6, '#e8553a', '#ff8a5c', '#f7c815', 0.5); } },
  { name: 'Gato en el tejado', paint: ['#e2592b', '#2a2350', '#f7d774', '#7a4fa0', '#f4e9d8'], draw(K) {
    const { g, W, H, r } = K, U = Math.min(H * 0.95, W * 0.45), X = W * 0.4, Y = H * 0.47; const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#231b46'); q.addColorStop(0.6, '#5a3a86'); q.addColorStop(1, '#b5568a'); K.fill(q); K.specks(['#fff', '#f7d774', '#c9b5ee'], 90, H * 0.003, H * 0.009);
    K.sun(W * 0.66, H * 0.4, H * 0.42, ['#6d4a98', '#f7d774', '#fbe7a4']); K.dot('#eec85a', W * 0.66 + H * 0.1, H * 0.32, H * 0.04); K.dot('#eec85a', W * 0.66 - H * 0.03, H * 0.52, H * 0.03);
    for (let x = 0, i = 0; x < W; i++) { const w = H * (0.2 + r() * 0.16), h = H * (0.14 + r() * 0.16); g.fillStyle = '#33265c'; g.fillRect(x, H * 0.8 - h, w, h); K.poly('#2a1f4e', [[x - w * 0.06, H * 0.8 - h], [x + w * 0.2, H * 0.8 - h * 1.3], [x + w * 0.8, H * 0.8 - h * 1.3], [x + w * 1.06, H * 0.8 - h]]); for (let k = 0; k < 2; k++) if (r() < 0.7) { g.fillStyle = '#f7d774'; g.fillRect(x + w * (0.2 + k * 0.36), H * 0.8 - h * 0.72, w * 0.18, h * 0.34); } x += w * 1.08; }
    for (let row = 0; row < 4; row++) { const y = H * (0.79 + row * 0.065), d = H * 0.075; for (let x = -d + (row % 2) * d / 2; x < W + d; x += d) { K.dot(['#c4482a', '#d9572f', '#b03e26'][((x / d + row) | 0) % 3 < 0 ? 0 : ((x / d + row * 7) | 0) % 3] || '#c4482a', x, y, d * 0.52, d * 0.62); K.ring('#7a2a1c', x, y, d * 0.5, d * 0.06); } }
    K.at(X, Y, U, 0, () => {
      K.line('#15112a', 0.075, [[-0.24, 0.27], [-0.5, 0.3], [-0.56, 0.06], [-0.42, -0.06], [-0.4, 0.04]]); K.blob('#15112a', [[-0.28, 0.33], [-0.3, 0.12], [-0.16, -0.08], [0.04, -0.12], [0.16, 0.06], [0.18, 0.33]]); K.blob('#15112a', [[0.1, 0.0], [0.2, 0.14], [0.22, 0.34], [0.08, 0.35], [0.08, 0.14]]);
      K.dot('#15112a', 0.08, -0.22, 0.17, 0.145); for (const s of [1, -1]) { K.poly('#15112a', [[0.08 + s * 0.05, -0.33], [0.08 + s * 0.16, -0.47], [0.08 + s * 0.17, -0.24]]); K.poly('#e2592b', [[0.08 + s * 0.085, -0.34], [0.08 + s * 0.145, -0.42], [0.08 + s * 0.15, -0.28]]); K.dot('#f7d774', 0.08 + s * 0.07, -0.22, 0.042, 0.036); K.dot('#15112a', 0.08 + s * 0.07, -0.22, 0.012, 0.032); for (let i = 0; i < 3; i++) K.line('#c9b5ee', 0.006, [[0.08 + s * 0.08, -0.155 + i * 0.012], [0.08 + s * 0.18, -0.17 + i * 0.025], [0.08 + s * 0.29, -0.185 + i * 0.045]]); }
      K.poly('#e2592b', [[0.06, -0.175], [0.1, -0.175], [0.08, -0.155]]); K.blob('#e2592b', [[-0.04, -0.1], [0.08, -0.06], [0.2, -0.1], [0.19, -0.06], [0.08, -0.02], [-0.03, -0.06]]); K.dot('#f7d774', 0.08, -0.02, 0.028);
    }); } },
];

export function paintDesign(i, W, H) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); DESIGNS[i].draw(kit(g, W, H, 40 + i));
  const r = rng(i + 5); g.globalAlpha = 0.035; for (let k = 0; k < 5000; k++) { g.fillStyle = r() < 0.5 ? '#000' : '#fff'; g.fillRect(r() * W, r() * H, 1 + r() * 4, 1 + r() * 9); } g.globalAlpha = 1;    // roller texture
  return c;
}

const SUITS = ['Oso de anteojos', 'Guacamaya', 'Colibrí', 'Jaguar', 'Tinto', 'Chigüiro en patineta', 'Rana dorada', 'Gato en el tejado', 'Cerros al amanecer', 'Orquídea', 'Mariposas amarillas', 'Cóndor'].map(n => DESIGNS.findIndex(d => d.name === n));
export const TANK = 4000;
export const wallCost = i => 500 + 200 * i;
export class Murals {
  constructor({ walls, LOW, store }) {
    this.group = new THREE.Group(); this.tank = 0; this.near = null; this.store = store; this.fly = []; this.EV = []; this.pat = 0; this.hurry = 0;
    const saved = store.getJSON('bogota-skate-plaza-murals') || []; this.tank = clamp(+saved.tank || 0, 0, TANK);
    const by = walls.map((w, i) => i).sort((a, b) => walls[a].w / walls[a].h - walls[b].w / walls[b].h), pick = []; by.forEach((i, k) => { pick[i] = SUITS[Math.floor(k * 12 / walls.length)]; });
    this.list = walls.map((w, i) => {
      const ppm = LOW ? 64 : 104, W = Math.round(w.w * ppm / 4) * 4, Hh = Math.round(w.h * ppm / 4) * 4, art = new THREE.CanvasTexture(paintDesign(pick[i], W, Hh)); art.colorSpace = THREE.SRGBColorSpace; art.anisotropy = LOW ? 2 : 8;
      const mw = Math.max(16, Math.round(w.w * 7)), mh = Math.max(12, Math.round(w.h * 7)), data = new Uint8Array(mw * mh), mask = new THREE.DataTexture(data, mw, mh, THREE.RedFormat); mask.magFilter = mask.minFilter = THREE.LinearFilter; mask.unpackAlignment = 1; mask.needsUpdate = true;
      const U = { uMask: { value: mask }, uAll: { value: 0 }, uSize: { value: new THREE.Vector2(w.w, w.h) }, uPx: { value: new THREE.Vector2(1 / W, 1 / Hh) }, uGlow: { value: 0 }, uDark: this.dark || (this.dark = { value: 0 }), uPaintC: { value: new THREE.Color('#ffffff') } };
      const m = new THREE.MeshStandardMaterial({ map: art, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uMask; uniform float uAll, uGlow, uDark; uniform vec2 uSize, uPx; uniform vec3 uPaintC;
float mh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mh(i), mh(i + vec2(1, 0)), f.x), mix(mh(i + vec2(0, 1)), mh(i + vec2(1, 1)), f.x), f.y); }
float mf(vec2 p){ return mn(p) * 0.55 + mn(p * 2.3 + 7.0) * 0.3 + mn(p * 5.1 + 3.0) * 0.15; }`)
          .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
float ml(vec2 u){ return dot(texture2D(map, u).rgb, vec3(0.3, 0.55, 0.15)); }`)
          .replace('#include <map_fragment>', `
vec2 pm = vMapUv * uSize; float edge = min(min(pm.x, uSize.x - pm.x), min(pm.y, uSize.y - pm.y)) + (mf(pm * 3.0) - 0.5) * 0.22; if (edge < 0.04) discard;
vec3 art = texture2D(map, vMapUv).rgb;
vec2 o = uPx * 1.6; float gx = ml(vMapUv + vec2(o.x, 0.0)) - ml(vMapUv - vec2(o.x, 0.0)), gy = ml(vMapUv + vec2(0.0, o.y)) - ml(vMapUv - vec2(0.0, o.y));
float pencil = smoothstep(0.05, 0.22, length(vec2(gx, gy))) * (0.55 + 0.45 * mn(pm * 60.0));
vec2 gr = abs(fract(pm) - 0.5); float fw = fwidth(pm.x) + 0.006; float grid = (1.0 - smoothstep(0.0, fw, 0.5 - max(gr.x, gr.y))) * 0.16;
vec3 primer = vec3(0.80, 0.775, 0.72) * (0.92 + 0.12 * mf(pm * 1.3)); primer = mix(primer, vec3(0.16, 0.17, 0.22), max(pencil * 0.8, grid));
float drip = mn(vec2(pm.x * 9.0, 1.0)), run = pow(mn(vec2(pm.x * 14.0, 4.0)), 5.0) * 1.1;
float mk = max(texture2D(uMask, vMapUv).r, texture2D(uMask, vMapUv + vec2(0.0, run / uSize.y)).r * step(0.42, drip));
float all = uAll * 1.5 - (1.0 - vMapUv.y) * 0.0 - mf(pm * 0.9) * 0.45; float f = max(mk * 1.35 - mf(pm * 4.0) * 0.55, all);
float a = smoothstep(0.24, 0.30, f), rim = smoothstep(0.17, 0.24, f) * (1.0 - smoothstep(0.30, 0.42, f)) * (1.0 - uAll);
vec3 col = mix(primer, art, a); col = mix(col, uPaintC, rim * 0.75); col += art * uGlow; diffuseColor.rgb *= col;`)
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += col * a * (0.10 + 1.15 * uDark);'); };
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.h), m); mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false; mesh.matrix.makeBasis(new THREE.Vector3(w.tx, 0, -w.ty), new THREE.Vector3(0, 1, 0), new THREE.Vector3(w.nx, 0, -w.ny)).setPosition(w.x + w.nx * 0.045, (w.z0 + w.z1) / 2, -(w.y + w.ny * 0.045)); this.group.add(mesh);
      const D = DESIGNS[pick[i]], o = { ...w, i, name: D.name, paint: D.paint, cols: D.paint.map(c => new THREE.Color(c)), cost: wallCost(i), got: 0, owed: 0, done: false, U, mask, data, mw, mh, mesh, fin: 0, r: rng(i * 77 + 3) };
      const sv = clamp(+(saved.p || [])[i] || 0); if (sv >= 1) { o.done = true; o.got = o.cost; U.uAll.value = 1; } else if (sv > 0) { o.got = sv * o.cost; for (let k = 0; k < sv * 60; k++) this.splat(o, ...this.gap(o, o.r() * o.w, 99), 0.5 + o.r() * 0.5); }
      return o;
    });
    const gm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.25 }), 60); gm.frustumCulled = false; gm.count = 0; gm.castShadow = true; this.globs = gm; this.group.add(gm);
  }
  get doneCount() { return this.list.filter(o => o.done).length; }
  save() { this.store.setJSON('bogota-skate-plaza-murals', { tank: Math.round(this.tank), p: this.list.map(o => o.done ? 1 : +(o.got / o.cost).toFixed(3)) }); }
  reset() { this.tank = 0; for (const o of this.list) { o.got = o.owed = 0; o.done = false; o.fin = 0; o.U.uAll.value = 0; o.data.fill(0); o.mask.needsUpdate = true; } this.save(); }
  glow(k) { this.dark.value = k; }      // in a blackout the paint shines by itself
  fill(n) { const b = this.tank; this.tank = Math.min(TANK, this.tank + n); this.save(); return this.tank - b; }
  splat(o, u, v, R) {
    const px = u / o.w * o.mw, py = v / o.h * o.mh, k = o.mw / o.w, rr = R * k;
    for (let y = Math.max(0, Math.floor(py - rr)); y <= Math.min(o.mh - 1, py + rr); y++) for (let x = Math.max(0, Math.floor(px - rr)); x <= Math.min(o.mw - 1, px + rr); x++) { const d = Math.hypot(x + 0.5 - px, y + 0.5 - py) / rr; if (d < 1) { const q = y * o.mw + x; o.data[q] = Math.min(255, o.data[q] + 255 * (1 - d * d) * 0.9); } } o.mask.needsUpdate = true;
  }
  gap(o, u, reach) { let best = null, bs = 1e9; for (let k = 0; k < 9; k++) { const a = clamp(reach > 50 ? o.r() * o.w : u + (o.r() - 0.5) * 2 * reach, 0.2, o.w - 0.2), b = 0.2 + o.r() * (o.h - 0.4), m = o.data[Math.min(o.mh - 1, (b / o.h * o.mh) | 0) * o.mw + Math.min(o.mw - 1, (a / o.w * o.mw) | 0)]; if (m < bs) { bs = m; best = [a, b]; } } return best; }
  update(dt, S, hand, fx, active) {
    let near = null, nd = 1e9, thr = false; this.EV.length = 0;
    for (const o of this.list) {
      const t = clamp((S.x - o.ax) * o.tx + (S.y - o.ay) * o.ty, 0, o.w), dx = S.x - o.ax - o.tx * t, dy = S.y - o.ay - o.ty * t, d = Math.hypot(dx, dy), f = dx * o.nx + dy * o.ny;
      if (f > 0.05 && d < 10 && S.z < o.z1 + 4 && d < nd) { nd = d; near = o; o.u = t; }
      if (o.done && o.U.uAll.value < 1) { o.U.uAll.value = Math.min(1, o.U.uAll.value + dt / 1.6); }
      if (o.fin > 0) { o.fin -= dt; o.U.uGlow.value = 0.5 * Math.max(0, o.fin / 2.2) * (0.6 + 0.4 * Math.sin(o.fin * 9)); if (Math.random() < dt * 40) { const u = Math.random() * o.w; fx.confetti(this.pos(o, u, o.h * (0.7 + Math.random() * 0.4), 0.3), o, o.cols[(Math.random() * o.cols.length) | 0]); } } else if (o.U.uGlow.value) o.U.uGlow.value = 0;
    }
    this.near = near;
    if (active && near && !near.done && this.tank > 0.5 && nd < 9) {
      this.pat -= dt; thr = true;
      while (this.pat <= 0 && this.tank > 0.5 && near.got + near.owed < near.cost) {
        this.pat += 0.055; const pay = Math.min(Math.max(28, near.cost / 42), this.tank, near.cost - near.got - near.owed); this.tank -= pay; near.owed += pay;
        const [u, v] = this.gap(near, near.u, 2.6), to = this.pos(near, u, v, 0.05), T = 0.32 + nd * 0.03, c = near.cols[(Math.random() * near.cols.length) | 0];
        this.fly.push({ o: near, u, v, pay, a: hand.clone(), to, t: 0, T, c, s: 0.05 + Math.random() * 0.05, arc: 0.5 + Math.random() * 0.6 }); this.EV.push({ t: 'throw' });
      }
    } else this.pat = 0;
    const M = new THREE.Matrix4(), P = new THREE.Vector3(); let n = 0;
    for (let i = this.fly.length - 1; i >= 0; i--) {
      const f = this.fly[i]; f.t += dt / f.T; const o = f.o;
      if (f.t >= 1) {
        this.fly.splice(i, 1); o.got += f.pay; o.owed -= f.pay; const R = Math.sqrt(o.w * o.h * (f.pay / o.cost) / Math.PI) * 1.75 + 0.12; this.splat(o, f.u, f.v, Math.min(1.3, R)); o.U.uPaintC.value.copy(f.c); fx.splash(f.to, o, f.c); this.EV.push({ t: 'splat' });
        if (!o.done && o.got >= o.cost - 0.5) { o.done = true; o.got = o.cost; o.fin = 2.6; this.save(); this.EV.push({ t: 'done', o, n: this.doneCount }); }
        continue;
      }
      if (n < 60) { P.lerpVectors(f.a, f.to, f.t); P.y += f.arc * 4 * f.t * (1 - f.t) * 0.5; const s = f.s * (1 + 0.4 * Math.sin(f.t * 20)); M.makeScale(s, s * 0.8, s).setPosition(P); this.globs.setMatrixAt(n, M); this.globs.setColorAt(n, f.c); n++; }
    }
    this.globs.count = n; if (n) { this.globs.instanceMatrix.needsUpdate = true; if (this.globs.instanceColor) this.globs.instanceColor.needsUpdate = true; }
    if (!thr && this.wasThr) this.save(); this.wasThr = thr; return thr;
  }
  pos(o, u, v, out) { return new THREE.Vector3(o.ax + o.tx * u + o.nx * out, o.z0 + v, -(o.ay + o.ty * u + o.ny * out)); }
}
