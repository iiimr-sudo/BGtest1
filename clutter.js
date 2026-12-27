import * as THREE from 'three';
import { rng } from './textures.js';
import { kitMaterial, KINDS } from './kit.js';

const pairs = f => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };
function pip(x, y, r) {
  let ins = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins; }
  return ins;
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], neg = a => [-a[0], -a[1], -a[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => mul(a, 1 / (Math.hypot(...a) || 1));

const AT = 512, SHARP = 2;
function makeAtlas(r) {
  const cv = document.createElement('canvas'); cv.width = cv.height = AT * SHARP;
  const g = cv.getContext('2d'), R = {}; g.scale(SHARP, SHARP);
  const dirt = (x, y, w, h, n, a, cols = ['#000']) => {
    for (let i = 0; i < n; i++) { g.globalAlpha = a * r(); g.fillStyle = cols[(r() * cols.length) | 0]; const s = 0.4 + r() * 1.1; g.fillRect(x + r() * w, y + r() * h, s * (1 + r() * 5), s); }
    const gr = g.createLinearGradient(0, y + h * 0.65, 0, y + h); gr.addColorStop(0, 'rgba(40,30,20,0)'); gr.addColorStop(1, 'rgba(40,30,20,0.35)');
    g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(x, y, w, h);
  };
  const cell = (k, x, y, w, h, draw) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); draw(x, y, w, h); g.restore(); R[k] = [x, y, w, h]; };
  const soft = (x, y, R, c, a) => { const k = g.createRadialGradient(x, y, 0, x, y, R); k.addColorStop(0, `rgba(${c},${a})`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(x - R, y - R, 2 * R, 2 * R); };
  cell('crate', 0, 0, 128, 128, (x, y, w, h) => {              // one side of a bottle crate, with real holes. Tinted by vertex colour: drawn light
    g.fillStyle = '#e6e6e4'; g.fillRect(x, y, w, h); g.fillStyle = '#c2c2c0'; g.fillRect(x, y + 13, w, 3); g.fillRect(x, y + h - 14, w, 3); g.fillStyle = '#f6f6f4'; g.fillRect(x, y, w, 4);
    for (let i = 0; i < 6; i++) { g.fillStyle = '#c4c4c2'; g.fillRect(x + 2 + i * 24.4, y + 16, 2, h - 30); } dirt(x, y, w, h, 260, 0.3);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) g.clearRect(x + 8 + i * 24.4, y + 50 + j * 32, 15, 24); g.clearRect(x + 40, y + 21, 48, 16);      // slots and a hand hole
  });
  cell('tops', 256, 320, 64, 64, (x, y, w, h) => { g.fillStyle = '#1d1a18'; g.fillRect(x, y, w, h); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { if (r() < 0.15) continue; const X = x + 6 + i * 10.4, Y = y + 8 + j * 16; g.fillStyle = '#4a3626'; g.beginPath(); g.arc(X, Y, 4.6, 0, 7); g.fill(); g.fillStyle = ['#b9b4a4', '#a89a70', '#9d5a4a'][(r() * 3) | 0]; g.beginPath(); g.arc(X, Y, 2.5, 0, 7); g.fill(); } });      // empties, seen from above
  cell('card', 128, 0, 128, 128, (x, y, w, h) => {
    g.fillStyle = '#a98a64'; g.fillRect(x, y, w, h); for (let i = 0; i < w; i += 1.5) { g.fillStyle = r() < 0.5 ? `rgba(70,46,26,${r() * 0.16})` : `rgba(220,196,156,${r() * 0.14})`; g.fillRect(x + i, y, 1, h); }
    g.fillStyle = 'rgba(204,184,142,0.75)'; g.fillRect(x, y + 56, w, 13); g.fillStyle = 'rgba(90,64,40,0.4)'; g.fillRect(x, y + 69, w, 1); for (let i = 0; i < 6; i++) soft(x + r() * w, y + h * (0.5 + r() * 0.5), 8 + r() * 22, '66,46,30', 0.2 + r() * 0.2);      // tape, damp
    g.strokeStyle = 'rgba(60,48,40,0.6)'; g.lineWidth = 1.6; for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(x + 92 + i * 14, y + 34); g.lineTo(x + 92 + i * 14, y + 16); g.moveTo(x + 88 + i * 14, y + 21); g.lineTo(x + 92 + i * 14, y + 15); g.lineTo(x + 96 + i * 14, y + 21); g.stroke(); } dirt(x, y, w, h, 160, 0.25, ['#3a2a1a', '#000']);      // this side up
  });
  cell('chalk', 256, 0, 128, 128, (x, y, w, h) => {
    g.fillStyle = '#7a5e42'; g.fillRect(x, y, w, h); for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(40,26,16,${r() * 0.3})`; g.fillRect(x + r() * w, y, 0.8, h); } g.fillStyle = '#2b3230'; g.fillRect(x + 9, y + 9, w - 18, h - 18); for (let i = 0; i < 9; i++) soft(x + 26 + r() * 76, y + 26 + r() * 76, 10 + r() * 16, '190,196,186', 0.07 + r() * 0.08);      // wiped with a sleeve
    const cols = ['#d6d2c2', '#cbbd82', '#bd93a0', '#93b0b2'];
    for (let row = 0; row < 6; row++) {                          // chalk squiggles, not words
      g.strokeStyle = cols[row === 0 ? 1 : (r() * cols.length) | 0]; g.globalAlpha = 0.75; g.lineWidth = row === 0 ? 3 : 1.5; g.beginPath();
      let px = x + 16 + r() * 8; const py = y + 24 + row * 16; g.moveTo(px, py);
      while (px < x + w - 20) { px += 2 + r() * 4; g.lineTo(px, py + (r() - 0.5) * (row === 0 ? 10 : 7)); }
      g.stroke(); g.globalAlpha = 1;
    }
    dirt(x, y, w, h, 120, 0.2, ['#fff', '#000']);
  });
  cell('bin', 384, 0, 128, 128, (x, y, w, h) => {
    g.fillStyle = '#dcdcda'; g.fillRect(x, y, w, h); for (const i of [0, 1, 2, 3, 4]) { g.fillStyle = '#c2c2c0'; g.fillRect(x + 12 + i * 24, y + 12, 3, h - 30); g.fillStyle = '#f0f0ee'; g.fillRect(x + 15 + i * 24, y + 12, 1.4, h - 30); }
    g.fillStyle = 'rgba(214,206,184,0.8)'; g.beginPath(); g.moveTo(x + 38, y + 30); g.lineTo(x + 88, y + 31); g.lineTo(x + 86, y + 48); g.lineTo(x + 70, y + 56); g.lineTo(x + 39, y + 55); g.fill();      // what is left of a sticker
    for (let i = 0; i < 26; i++) { g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(20,16,12,0.3)'; g.lineWidth = 0.6 + r(); const X = x + r() * w, Y = y + h * (0.2 + r() * 0.8); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + (r() - 0.5) * 30, Y + (r() - 0.5) * 10); g.stroke(); } for (let i = 0; i < 5; i++) { const X = x + r() * w, k = g.createLinearGradient(0, y, 0, y + 90); k.addColorStop(0, 'rgba(40,30,22,0.4)'); k.addColorStop(1, 'rgba(40,30,22,0)'); g.fillStyle = k; g.fillRect(X, y, 2 + r() * 5, 90); }      // scratches, and what ran down it
    dirt(x, y, w, h, 200, 0.35, ['#000', '#3a3020']);
  });
  cell('conc', 0, 128, 128, 128, (x, y, w, h) => {
    g.fillStyle = '#c2bdb2'; g.fillRect(x, y, w, h); dirt(x, y, w, h, 900, 0.22, ['#000', '#fff', '#5a5040']);
    g.globalAlpha = 0.2; g.fillStyle = '#3a3428'; for (let i = 0; i < 9; i++) g.fillRect(x + r() * w, y + h * 0.4, 2 + r() * 3, h * 0.6); g.globalAlpha = 1;
  });
  cell('hazard', 128, 128, 128, 128, (x, y, w, h) => {
    g.fillStyle = '#c9a43c'; g.fillRect(x, y, w, h); g.fillStyle = '#35322e';
    for (let i = -h; i < w + h; i += 32) { g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + 16, y + h); g.lineTo(x + i + 16 + h, y); g.lineTo(x + i + h, y); g.fill(); }
    dirt(x, y, w, h, 500, 0.6, ['#c2bdb2', '#8f897c', '#000']); for (let i = 0; i < 22; i++) { g.fillStyle = '#a8a294'; g.beginPath(); const X = x + r() * w, Y = y + r() * h, R = 2 + r() * 7; for (let k = 0; k < 7; k++) g.lineTo(X + Math.cos(k * 0.9) * R * (0.6 + r() * 0.6), Y + Math.sin(k * 0.9) * R * (0.5 + r() * 0.5)); g.fill(); }      // chipped off
  });
  cell('pot', 256, 128, 128, 128, (x, y, w, h) => {
    g.fillStyle = '#9c5c42'; g.fillRect(x, y, w, h); g.fillStyle = '#ad6d52'; g.fillRect(x, y, w, 22); g.fillStyle = '#7a4430'; g.fillRect(x, y + 22, w, 3); for (let i = 0; i < 8; i++) soft(x + r() * w, y + h * (0.4 + r() * 0.6), 8 + r() * 18, '214,204,184', 0.2 + r() * 0.25);      // lime from the watering
    dirt(x, y, w, h, 300, 0.3, ['#000', '#e8d8c0']);
  });
  cell('leaf', 384, 128, 128, 128, (x, y, w, h) => {
    for (let i = 0; i < 34; i++) { const a = -1.57 + (r() - 0.5) * 2.3, L = 40 + r() * 74, X = x + w / 2 + (r() - 0.5) * 22, Y = y + h, bx = X + Math.cos(a) * L * 0.7, by = Y + Math.sin(a) * L, c = [[74, 98, 54], [96, 118, 66], [58, 80, 46], [126, 132, 78]][(r() * 4) | 0], k = 0.75 + r() * 0.4; g.strokeStyle = `rgb(${c.map(v => v * k * 0.75 | 0)})`; g.lineWidth = 1.3; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + (bx - X) * 0.3, by + L * 0.3, bx, by); g.stroke(); for (let q = 0; q < 6; q++) { const t = 0.35 + q * 0.13, lx = X + (bx - X) * t, ly = Y + (by - Y) * t; g.save(); g.translate(lx, ly); g.rotate(a + (q % 2 ? 0.9 : -0.9)); g.fillStyle = `rgb(${c.map(v => v * (k + (r() - 0.5) * 0.25) | 0)})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(8, -5, 16, 0); g.quadraticCurveTo(8, 5, 0, 0); g.fill(); g.restore(); } }      // stems and leaves, the rest is cut away
  });
  cell('cone', 0, 256, 128, 128, (x, y, w, h) => {
    g.fillStyle = '#c0603a'; g.fillRect(x, y, w, h); g.fillStyle = '#d6d2c6'; g.fillRect(x, y + 34, w, 26); for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(50,38,30,${0.1 + r() * 0.25})`; g.fillRect(x + r() * w, y + h * (0.3 + r() * 0.7), 6 + r() * 22, 1 + r() * 2); }
    dirt(x, y, w, h, 300, 0.4, ['#000', '#5a4030']);
  });
  cell('tank', 128, 256, 128, 128, (x, y, w, h) => {
    g.fillStyle = '#e4e4e4'; g.fillRect(x, y, w, h); g.fillStyle = '#c6c6c6'; for (let j = 12; j < h; j += 22) g.fillRect(x, y + j, w, 5);
    const gr = g.createLinearGradient(0, y, 0, y + 40); gr.addColorStop(0, 'rgba(190,170,140,0.6)'); gr.addColorStop(1, 'rgba(190,170,140,0)'); g.fillStyle = gr; g.fillRect(x, y, w, 40);
    dirt(x, y, w, h, 250, 0.3);
  });
  cell('plain', 256, 256, 64, 64, (x, y, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h); dirt(x, y, w, h, 60, 0.15); });
  const PAL = ['#c4506c', '#d3b04a', '#4f93a4', '#ddd6c2', '#c97a42', '#8fa257', '#ad4238', '#6f5c94', '#2b2927'];
  const posterAt = [];
  for (let k = 0; k < 8; k++) posterAt.push([k * 64, 384]);
  posterAt.push([384, 256], [448, 256]);
  posterAt.forEach(([px, py], k) => cell('poster' + k, px, py, 64, 128, (x, y, w, h) => {
    const bg = PAL[k % PAL.length], fg = k % PAL.length === 8 || k % PAL.length === 6 || k % PAL.length === 7 ? '#f4f1e6' : '#1c1c1c';
    let ac = PAL[(k * 3 + 2) % PAL.length]; if (ac === bg) ac = PAL[(k * 3 + 4) % PAL.length];
    g.fillStyle = bg; g.fillRect(x, y, w, h);
    const glyphs = (gy, gh, col) => {                           // rows of chunky letter-like blocks (no real letters)
      g.fillStyle = col; let gx = x + 5;
      while (gx < x + w - 8) {
        const lw = Math.round(gh * (0.45 + r() * 0.35)), t = Math.max(2, Math.round(gh * 0.22));
        g.fillRect(gx, gy, t, gh);
        if (r() < 0.7) g.fillRect(gx, gy, lw, t); if (r() < 0.6) g.fillRect(gx, gy + gh - t, lw, t); if (r() < 0.5) g.fillRect(gx + lw - t, gy, t, gh); if (r() < 0.4) g.fillRect(gx, gy + (gh - t) / 2, lw, t);
        gx += lw + 3;
      }
    };
    const style = k % 3;
    if (style === 0) { g.fillStyle = ac; g.beginPath(); g.arc(x + 32, y + 40, 22, 0, 7); g.fill(); g.fillStyle = fg; g.beginPath(); g.arc(x + 32, y + 40, 9, 0, 7); g.fill(); glyphs(y + 72, 14, fg); glyphs(y + 92, 9, fg); }
    else if (style === 1) { glyphs(y + 8, 16, fg); glyphs(y + 30, 16, ac); g.fillStyle = ac; for (let i = 0; i < 4; i++) g.fillRect(x, y + 58 + i * 10, w, 5); glyphs(y + 104, 8, fg); }
    else {
      g.fillStyle = ac; g.beginPath(); g.moveTo(x, y + h * 0.62); g.lineTo(x + w, y + h * 0.3); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill();
      g.fillStyle = fg; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? 7 : 16; g.lineTo(x + 40 + Math.cos(a) * rr, y + 30 + Math.sin(a) * rr); } g.fill();
      glyphs(y + 6, 12, fg); glyphs(y + 96, 12, bg === '#1c1c1c' ? '#f4f1e6' : '#1c1c1c');
    }
    g.fillStyle = fg; g.fillRect(x + 6, y + h - 12, 30, 5);      // a "date" bar
    g.globalAlpha = 0.24; g.fillStyle = '#e6dcc4'; g.fillRect(x, y, w, h); g.globalAlpha = 1; for (const [a, b, c, d] of [[0, 0.33, 1, 0.33], [0, 0.66, 1, 0.66], [0.5, 0, 0.5, 1]]) { g.strokeStyle = 'rgba(60,48,36,0.22)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x + a * w, y + b * h); g.lineTo(x + c * w, y + d * h); g.stroke(); } for (let i = 0; i < 4; i++) soft(x + r() * w, y + r() * h, 10 + r() * 20, '110,88,60', 0.12 + r() * 0.12);   // sun-faded, folded, damp
    dirt(x, y, w, h, 140, 0.25);
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (let i = 0; i < 9; i++) { const side = r() * 4 | 0, t = r(), X = side === 0 ? x : side === 1 ? x + w : x + t * w, Y = side === 2 ? y : side === 3 ? y + h : y + t * h, R = 2 + r() * (i < 2 ? 15 : 6); g.beginPath(); for (let q = 0; q < 9; q++) g.lineTo(X + Math.cos(q * 0.7) * R * (0.5 + r()), Y + Math.sin(q * 0.7) * R * (0.5 + r())); g.fill(); } g.globalCompositeOperation = 'source-over';      // torn
  }));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const uv = {};                                                 // [u0, v0 (bottom), u1, v1 (top)], inset 1.5 px against bleeding
  for (const [k, [x, y, w, h]] of Object.entries(R)) uv[k] = [(x + 1.5) / AT, 1 - (y + h - 1.5) / AT, (x + w - 1.5) / AT, 1 - (y + 1.5) / AT];
  return { tex, uv, posters: posterAt.length };
}

class GB {
  constructor() { this.P = []; this.N = []; this.U = []; this.C = []; this.I = []; this.M = []; this.K = []; this.kind = 0; this.sd = 0; this.gz = 0; this.round = false; }
  as(kind, round = false) { this.kind = KINDS[kind]; this.round = round; this.sd = (this.sd + 0.618034) % 1; return this; }      // what the next parts are made of (kit.js)
  face(a, b, c, d, uv, col, dark = 1) { let n = cross(sub(b, a), sub(d, a)); if (Math.hypot(...n) < 1e-9) n = cross(sub(c, a), sub(d, b)); this.quad([a, b, c, d], norm(n), uv, col, dark); }      // any four corners
  quad(p, n, uv, col, dark = 1) {          // p: corners bottom-left, bottom-right, top-right, top-left (game coords)
    const ord = dot(cross(sub(p[1], p[0]), sub(p[3], p[0])), n) < 0 ? [1, 0, 3, 2] : [0, 1, 2, 3];
    const uvs = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], base = this.P.length / 3, lu = Math.hypot(...sub(p[1], p[0])) / 2, lv = Math.hypot(...sub(p[3], p[0])) / 2;
    for (const k of ord) {
      const q = p[k], s = k < 2 ? dark : 1;
      this.P.push(q[0], q[2], -q[1]); this.N.push(n[0], n[2], -n[1]); this.U.push(...uvs[k]); this.C.push(col.r * s, col.g * s, col.b * s); this.M.push(k === 0 || k === 3 ? -lu : lu, k < 2 ? -lv : lv, this.round ? 0 : lu, lv); this.K.push(this.kind, this.sd, this.gz);
    }
    this.I.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  box(c, A, B, C, rect, col, bottom = false) {
    const F = [[A, B, rect.end || rect.side], [neg(A), neg(B), rect.end || rect.side], [B, neg(A), rect.side], [neg(B), A, rect.side]];
    for (const [X, U, uv] of F) {
      const f = add(c, X);
      this.quad([add(sub(f, U), neg(C)), add(add(f, U), neg(C)), add(add(f, U), C), add(sub(f, U), C)], norm(X), uv, col, 0.72);
    }
    const t = add(c, C);
    this.quad([sub(sub(t, A), B), sub(add(t, A), B), add(add(t, A), B), add(sub(t, A), B)], norm(C), rect.top || rect.side, col);
    if (bottom) { const b = sub(c, C); this.quad([sub(sub(b, A), B), sub(add(b, A), B), add(add(b, A), B), add(sub(b, A), B)], norm(neg(C)), rect.side, col); }
  }
  prism(cx, cy, z0, z1, r0, r1, seg, uv, col, lid = null, a0 = 0) {
    for (let i = 0; i < seg; i++) {
      const a = a0 + i / seg * Math.PI * 2, b = a0 + (i + 1) / seg * Math.PI * 2, m = (a + b) / 2;
      const P = [[cx + r0 * Math.cos(a), cy + r0 * Math.sin(a), z0], [cx + r0 * Math.cos(b), cy + r0 * Math.sin(b), z0], [cx + r1 * Math.cos(b), cy + r1 * Math.sin(b), z1], [cx + r1 * Math.cos(a), cy + r1 * Math.sin(a), z1]];
      const n = norm([Math.cos(m) * (z1 - z0), Math.sin(m) * (z1 - z0), (r0 - r1) * Math.cos(Math.PI / seg)]);
      const du = (uv[2] - uv[0]) / seg;
      this.quad(P, n, [uv[0] + du * i, uv[1], uv[0] + du * (i + 1), uv[3]], col, 0.75);
    }
    if (lid) for (let i = 0; i < seg; i += 2) {             // the lid as quads from the centre
      const a = a0 + i / seg * Math.PI * 2, b = a0 + (i + 1) / seg * Math.PI * 2, c2 = a0 + (i + 2) / seg * Math.PI * 2;
      this.quad([[cx, cy, z1], [cx + r1 * Math.cos(a), cy + r1 * Math.sin(a), z1], [cx + r1 * Math.cos(b), cy + r1 * Math.sin(b), z1], [cx + r1 * Math.cos(c2), cy + r1 * Math.sin(c2), z1]], [0, 0, 1], lid, col);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('aMade', new THREE.Float32BufferAttribute(this.M, 4)); g.setAttribute('aKit', new THREE.Float32BufferAttribute(this.K, 3));
    g.setIndex(this.I); this.P = []; this.N = []; this.U = []; this.C = []; this.M = []; this.K = []; this.I = []; return g;
  }
}

export function buildClutter({ D, L, level, ground, insideBuilding, stairInfo, roofAt, roofZ, ROOFS, LEDGES, RAILS, FURN, roadFar, spawns, seed = 20251208 }) {
  const t0 = performance.now(), r = rng(seed), A = makeAtlas(rng(seed + 1)), uv = A.uv;
  const gb = new GB(), pb = new GB(), solids = [], grinds = [];
  const C = h => new THREE.Color(h);
  const [bx0, by0, bx1, by1] = L.box;
  const inBox = (x, y, m) => x > bx0 + m && x < bx1 - m && y > by0 + m && y < by1 - m;
  const rings = D.buildings.map(pairs);
  const chapel = rings.findIndex(rg => pip(690, -103.8, rg)), byChapel = (x, y) => Math.hypot(x - 690, y + 103.8) < 12;
  const KG = 8, keep = new Map(), kk = (i, j) => (i + 4096) * 8192 + (j + 4096);
  const keepOut = (ax, ay, bx, by, m) => {
    const s = { ax, ay, bx, by, m };
    for (let i = Math.floor((Math.min(ax, bx) - m - 1) / KG); i <= Math.floor((Math.max(ax, bx) + m + 1) / KG); i++)
      for (let j = Math.floor((Math.min(ay, by) - m - 1) / KG); j <= Math.floor((Math.max(ay, by) + m + 1) / KG); j++) { const k = kk(i, j); let a = keep.get(k); if (!a) keep.set(k, a = []); a.push(s); }
  };
  for (const o of L.roads) if (o.c === 'road') { const p = pairs(o.p); for (let k = 0; k + 1 < p.length; k++) keepOut(...p[k], ...p[k + 1], Math.max(1, o.w / 2 - 1)); }   // carriageways, except the last metre by a wall
  for (const l of LEDGES) keepOut(l.ax, l.ay, l.bx, l.by, l.w / 2 + 0.9);
  for (const q of RAILS) if (q.kind !== 5) keepOut(q.ax, q.ay, q.bx, q.by, q.kind === 3 ? 0.3 : 1.2);      // curbs stay grindable
  for (const o of level.ramps) {                                                                           // roofs that run down to the street, and their run-ups
    const l = Math.hypot(o.bx - o.ax, o.by - o.ay), ux = (o.bx - o.ax) / l, uy = (o.by - o.ay) / l;
    keepOut(o.ax - ux * 9, o.ay - uy * 9, o.ex, o.ey, o.w / 2 + 1.4);
  }
  for (const p of level.plan.sweeps) for (const q of [-0.33, 0, 0.33]) { const x = p.ax - p.uy * p.w * q, y = p.ay + p.ux * p.w * q; keepOut(x - p.ux * 5.5, y - p.uy * 5.5, x + p.ux * 2, y + p.uy * 2, p.w * 0.2 + 0.6); }      // walls you can ride up
  keepOut(828.2, 15.7, 836.7, 30.4, 4.4); keepOut(837.4, 16.2, 840.4, 21.4, 3.2);      // the run-up to the endless forehead, and whoever has his picture taken there (frente.js)
  for (const o of level.plan.benches) keepOut(o.P[0][0], o.P[0][1], o.P[3][0], o.P[3][1], 2.2);
  for (const o of [...FURN.benches, ...FURN.bollards, ...(FURN.lamps || [])]) keepOut(o.x, o.y, o.x, o.y, 1.4);
  for (const c of level.colliders || []) { const x = (c[0] + c[4]) / 2, y = (c[1] + c[5]) / 2; keepOut(x, y, x, y, 1.2); }   // tree trunks
  for (const s of spawns) keepOut(s.x, s.y, s.x, s.y, 6);
  const kept = (x, y) => (keep.get(kk(Math.floor(x / KG), Math.floor(y / KG))) || []).some(s => segDist(x, y, s.ax, s.ay, s.bx, s.by) < s.m);
  const pointOK = (x, y) => inBox(x, y, 2) && !insideBuilding(x, y) && !stairInfo(x, y, 1.2) && !kept(x, y);

  const footOK = (cx, cy, ux, uy, hu, hn) => {
    const P = [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + ux * a * hu - uy * b * hn, cy + uy * a * hu + ux * b * hn]);
    let curb = null, zl = 1e9, zh = -1e9;
    for (const [x, y] of P) {
      if (!pointOK(x, y) || (roadFar && roadFar(x, y) < 0.1)) return null;      // nothing stands in the road
      const g = ground(x, y); if (g.li >= 0) return null;
      if (curb === null) curb = g.curb; else if (curb !== g.curb) return null;
      zl = Math.min(zl, g.z); zh = Math.max(zh, g.z);
    }
    return zh - zl < 0.22 ? zl : null;
  };
  const solid = (cx, cy, ux, uy, hu, hn, top) => solids.push({ ax: cx - ux * (hu + 0.04), ay: cy - uy * (hu + 0.04), bx: cx + ux * (hu + 0.04), by: cy + uy * (hu + 0.04), w: 2 * hn + 0.08, z: top });
  const tbox = (cx, cy, z0, ux, uy, yaw, hu, hn, h, rect, col) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), ex = ux * c - uy * s, ey = uy * c + ux * s;
    gb.box([cx, cy, z0 + h / 2], [ex * hu, ey * hu, 0], [-ey * hn, ex * hn, 0], [0, 0, h / 2], rect, col);
    return [ex, ey];
  };

  const CRATE = ['#a5443a', '#c39c46', '#44678e', '#4f7f5a', '#cbc4b2'], BIN = ['#5c7d66', '#7f8382', '#5d7a96', '#62625f', '#955c50'], w = rng(seed + 2);      // w: dice for looks only; r also decides what stands where
  const at = (cx, cy, ex, ey) => (a, b, z) => [cx + ex * a - ey * b, cy + ey * a + ex * b, z];
  const places = []; let face = 0; const thing = (name, x, y, z, yaw = 0, c = null, s = null) => places.push({ name, x, y, z, a: face + yaw, c: c && c.clone(), s });
  const crate = (cx, cy, z0, ux, uy, yaw, col, top) => { thing('crate', cx, cy, z0, yaw, col);      // four sides with holes, a rim, a floor, and bottles in some of them
    const c = Math.cos(yaw), s = Math.sin(yaw), P = at(cx, cy, ux * c - uy * s, uy * c + ux * s), l = 0.2, d = 0.15, h = 0.28, Q = [[-l, -d], [l, -d], [l, d], [-l, d]]; gb.as('cut');
    for (let k = 0; k < 4; k++) { const [a, b] = Q[k], [e, f] = Q[(k + 1) % 4], u = 1.03; gb.face(P(a, b, z0), P(e, f, z0), P(e, f, z0 + h), P(a, b, z0 + h), uv.crate, col, 0.72); gb.face(P(a * u, b * u, z0 + h - 0.026), P(e * u, f * u, z0 + h - 0.026), P(e * u, f * u, z0 + h + 0.004), P(a * u, b * u, z0 + h + 0.004), uv.plain, col, 0.9); }
    gb.face(P(-l, -d, z0 + 0.012), P(l, -d, z0 + 0.012), P(l, d, z0 + 0.012), P(-l, d, z0 + 0.012), uv.plain, col.clone().multiplyScalar(0.35)); if (top && w() < 0.6) gb.face(P(-l, -d, z0 + h - 0.05), P(l, -d, z0 + h - 0.05), P(l, d, z0 + h - 0.05), P(-l, d, z0 + h - 0.05), uv.tops, C('#ffffff'));
  };
  const KINDS = [['crates', 24], ['bins', 20], ['boxes', 16], ['pots', 14], ['sign', 10], ['cones', 8], ['barrier', 8]];
  const pickKind = () => { let t = r() * 100; for (const [k, w] of KINDS) { if ((t -= w) < 0) return k; } return 'crates'; };
  const plan = {
    crates() {
      const out = [], cols = 1 + (r() * 3 | 0);
      for (let c = 0; c < cols; c++) {
        const n = 1 + (r() < 0.25 ? 0 : r() < 0.5 ? 1 : r() < 0.75 ? 2 : 3);
        out.push({ a: (c - (cols - 1) / 2) * 0.44, b: 0.18 + 0.17, hu: 0.21, hn: 0.16, h: 0.29 * n, draw(cx, cy, z0, ux, uy) {
          for (let k = 0; k < n; k++) crate(cx + (r() - 0.5) * 0.04, cy + (r() - 0.5) * 0.04, z0 + k * 0.29, ux, uy, (r() - 0.5) * 0.16, C(CRATE[(r() * CRATE.length) | 0]), k === n - 1);
        } });
      }
      if (r() < 0.35) out.push({ a: (r() - 0.5) * 0.4, b: 0.35 + 0.36, hu: 0.21, hn: 0.16, h: 0.29, draw(cx, cy, z0, ux, uy) { crate(cx, cy, z0, ux, uy, (r() - 0.5) * 0.6, C(CRATE[(r() * CRATE.length) | 0]), true); } });
      return out;
    },
    bins() {
      const out = [], n = 1 + (r() < 0.5 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const col = C(BIN[(r() * BIN.length) | 0]), yaw = (r() - 0.5) * 0.2;
        out.push({ a: (i - (n - 1) / 2) * 0.68, b: 0.2 + 0.37, hu: 0.31, hn: 0.38, h: 1.0, draw(cx, cy, z0, ux, uy) { thing('bin', cx, cy, z0, yaw, col);
          const cs = Math.cos(yaw), sn = Math.sin(yaw), ex = ux * cs - uy * sn, ey = uy * cs + ux * sn, P = at(cx, cy, ex, ey), lid = col.clone().multiplyScalar(0.88), Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], body = (z1, z2, a1, b1, a2, b2, m, k) => { for (let i = 0; i < 4; i++) { const p = Q[i], q = Q[(i + 1) % 4]; gb.face(P(p[0] * a1, p[1] * b1, z1), P(q[0] * a1, q[1] * b1, z1), P(q[0] * a2, q[1] * b2, z2), P(p[0] * a2, p[1] * b2, z2), m, col, k); } };
          gb.as('cut'); body(z0 + 0.07, z0 + 0.90, 0.215, 0.255, 0.275, 0.335, uv.bin, 0.8); body(z0 + 0.88, z0 + 0.93, 0.292, 0.352, 0.292, 0.352, uv.plain, 0.85); gb.face(P(-0.292, -0.352, z0 + 0.93), P(0.292, -0.352, z0 + 0.93), P(0.292, 0.352, z0 + 0.93), P(-0.292, 0.352, z0 + 0.93), uv.plain, lid);      // narrower at the foot
          { const a = 0.305, y0 = -0.385, y1 = 0.33, zf = z0 + 0.945, zb = z0 + 0.975, T = [P(-a, y0, zf), P(a, y0, zf), P(a, y1, zb), P(-a, y1, zb)], M = [P(-a * 0.82, y0 + 0.07, zf + 0.032), P(a * 0.82, y0 + 0.07, zf + 0.032), P(a * 0.82, y1 - 0.06, zb + 0.025), P(-a * 0.82, y1 - 0.06, zb + 0.025)]; gb.face(...M, uv.plain, lid); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; gb.face(T[i], T[j], M[j], M[i], uv.plain, lid, 0.85); gb.face([T[i][0], T[i][1], T[i][2] - 0.03], [T[j][0], T[j][1], T[j][2] - 0.03], T[j], T[i], uv.plain, lid, 0.8); } }      // a domed lid with a lip
          tbox(cx - ey * 0.375, cy + ex * 0.375, z0 + 0.9, ux, uy, yaw, 0.23, 0.018, 0.035, { side: uv.plain }, lid); for (const e of [-0.2, 0.2]) tbox(cx - ey * 0.35 + ex * e, cy + ex * 0.35 + ey * e, z0 + 0.86, ux, uy, yaw, 0.02, 0.035, 0.07, { side: uv.plain }, lid);      // the handle, wall side
          for (const e of [-1, 1]) { const R = 0.095, n = 9, X = 0.2, y = 0.25, q = i => { const a = i / n * 6.2832; return [y + Math.cos(a) * R, z0 + R + Math.sin(a) * R]; }; gb.as('cut', true); for (let i = 0; i < n; i++) { const [b1, z1] = q(i), [b2, z2] = q(i + 1), b = b1 + b2 - 2 * y; gb.quad([P(e * X, b1, z1), P(e * X, b2, z2), P(e * (X + 0.05), b2, z2), P(e * (X + 0.05), b1, z1)], norm([-ey * b, ex * b, z1 + z2 - 2 * z0 - 2 * R]), uv.plain, C('#232220')); } for (let i = 0; i < n; i += 2) { const [b1, z1] = q(i), [b2, z2] = q(i + 1), [b3, z3] = q(i + 2); gb.quad([P(e * (X + 0.05), y, z0 + R), P(e * (X + 0.05), b1, z1), P(e * (X + 0.05), b2, z2), P(e * (X + 0.05), b3, z3)], [ex * e, ey * e, 0], uv.plain, C('#33312e')); } }
          tbox(cx, cy, z0 + 0.05, ux, uy, yaw, 0.19, 0.22, 0.03, { side: uv.plain }, C('#2b2a28'));
        } });
      }
      if (r() < 0.55) {                                         // rubbish bags next to them (soft: no collision)
        const nb = 1 + (r() * 3 | 0), side = r() < 0.5 ? -1 : 1;
        for (let i = 0; i < nb; i++) out.push({ soft: true, a: side * (n * 0.34 + 0.3 + i * 0.4), b: 0.45 + (r() - 0.5) * 0.2, hu: 0.25, hn: 0.25, h: 0.45, draw(cx, cy, z0) {
          const col = C(r() < 0.8 ? '#2a2a2b' : '#5a6880'), a0 = r(); thing('rubbish-bag', cx, cy, z0, a0 * 6.28, null, [0.9 + a0 * 0.2, 0.9 + a0 * 0.2, 0.86 + a0 * 0.2]);
          const n = 9, Z = [0, 0.07, 0.17, 0.28, 0.36, 0.405, 0.45], Rr = [0.17, 0.235, 0.255, 0.20, 0.10, 0.03, 0.06], G = Z.map((q, j) => Array.from({ length: n }, (_, i) => { const a = (i + a0 + (j % 2) * 0.5) / n * 6.2832, R = Rr[j] * (j > 4 ? 0.7 + 0.6 * w() : 0.84 + 0.3 * w()); return [cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.95, z0 + q + (j && j < 5 ? (w() - 0.5) * 0.05 : 0)]; })); gb.as('gloss', true);
          for (let j = 0; j + 1 < Z.length; j++) for (let i = 0; i < n; i++) { const i2 = (i + 1) % n, p = [G[j][i], G[j][i2], G[j + 1][i2], G[j + 1][i]]; gb.quad(p, norm(cross(sub(p[2], p[0]), sub(p[3], p[1]))), uv.plain, col, 0.85); }
        } });
      }
      return out;
    },
    boxes() {
      const out = [], n = 2 + (r() * 3 | 0); let a = 0;
      const sz = []; for (let i = 0; i < n; i++) sz.push([0.16 + r() * 0.14, 0.15 + r() * 0.12, 0.25 + r() * 0.3]);
      const total = sz.reduce((s, q) => s + q[0] * 2 + 0.05, 0); a = -total / 2;
      for (const [hu, hn, h] of sz) {
        const yaw = (r() - 0.5) * 0.7, tint = C('#ffffff').multiplyScalar(0.8 + r() * 0.2), top = r() < 0.3;
        out.push({ a: a + hu, b: 0.18 + Math.max(hu, hn), hu: Math.max(hu, hn) + 0.03, hn: Math.max(hu, hn) + 0.03, h: top ? h + 0.3 : h, draw(cx, cy, z0, ux, uy) {
          const open = !top && w() < 0.55; thing(open ? 'box-open' : 'box', cx, cy, z0, yaw, tint, [hu * 4, hn * 5, h * 2.5]); const cs = Math.cos(yaw), sn = Math.sin(yaw), P = at(cx, cy, ux * cs - uy * sn, uy * cs + ux * sn); gb.as('card'); tbox(cx, cy, z0, ux, uy, yaw, hu, hn, h, { side: uv.card, top: open ? uv.plain : uv.card }, tint);
          if (open) { const z = z0 + h + 0.003; gb.face(P(-hu * 0.96, -hn * 0.95, z), P(hu * 0.96, -hn * 0.95, z), P(hu * 0.96, hn * 0.95, z), P(-hu * 0.96, hn * 0.95, z), uv.plain, C('#2a2019')); for (const [a, b, e, f, nx, ny] of [[-hu, -hn, hu, -hn, 0, -1], [hu, hn, -hu, hn, 0, 1], [hu, -hn, hu, hn, 1, 0], [-hu, hn, -hu, -hn, -1, 0]]) { const t = -0.9 + w() * 1.9, o = Math.cos(t) * hn * 0.9, u = Math.sin(t) * hn * 0.9; gb.face(P(a, b, z0 + h), P(e, f, z0 + h), P(e + nx * o, f + ny * o, z0 + h + u), P(a + nx * o, b + ny * o, z0 + h + u), uv.card, tint, 0.92); } }      // left open, flaps every which way
          gb.as('card'); if (top) thing('box', cx, cy, z0 + h, yaw + 0.3, tint, [hu * 2.8, hn * 4, 0.75]); if (top) tbox(cx + (r() - 0.5) * 0.06, cy + (r() - 0.5) * 0.06, z0 + h, ux, uy, yaw + (r() - 0.5) * 0.8, hu * 0.7, hn * 0.8, 0.3, { side: uv.card, top: uv.card }, tint.clone().multiplyScalar(0.92));
        } });
        a += hu * 2 + 0.05;
      }
      return out;
    },
    pots() {
      const out = [], n = 2 + (r() * 2 | 0);
      for (let i = 0; i < n; i++) {
        const tall = r() < 0.4, leaf = C(['#ffffff', '#cfe8b0', '#a8d090'][(r() * 3) | 0]);
        out.push({ a: (i - (n - 1) / 2) * 0.62, b: 0.18 + 0.24, hu: 0.25, hn: 0.25, h: 0.43, draw(cx, cy, z0) {
          gb.as('stone', true); gb.prism(cx, cy, z0, z0 + 0.36, 0.15, 0.21, 12, uv.pot, C('#ffffff')); gb.prism(cx, cy, z0 + 0.34, z0 + 0.42, 0.232, 0.24, 12, uv.pot, C('#ffe8dc')); gb.prism(cx, cy, z0 + 0.36, z0 + 0.385, 0.21, 0.21, 10, uv.plain, C('#3b2e24'), uv.plain);
          const a0 = r(), hh = tall ? 0.75 : 0.42; thing(tall ? 'flower-pot-tall' : 'flower-pot', cx, cy, z0, a0 * 6.28);
          gb.as('sign'); for (let k = 0; k < 6; k++) { const a = a0 + k * 1.047 + w() * 0.3, c = Math.cos(a), s = Math.sin(a), W = 0.30 + 0.06 * w(), H2 = hh * (0.85 + 0.35 * w()) + 0.12, t = 0.10 + 0.16 * w(), P = (e, u) => [cx + c * (0.04 + t * u) - s * e * W, cy + s * (0.04 + t * u) + c * e * W, z0 + 0.37 + u * H2]; gb.quad([P(-1, 0), P(1, 0), P(1, 1), P(-1, 1)], norm([c * 0.5, s * 0.5, 0.9]), uv.leaf, leaf, 0.7); }
        } });
      }
      return out;
    },
    sign() {
      const th = 0.21, L2 = 0.45;                               // legs splayed 12 degrees each side
      return [{ a: 0, b: 0.95, hu: 0.3, hn: 0.22, h: 0.88, draw(cx, cy, z0, ux, uy) {
        const nx = -uy, ny = ux, cz = z0 + L2 * Math.cos(th); gb.as('sign'); thing('board-sign', cx, cy, z0);
        for (const s of [-1, 1]) {
          const up = [-nx * s * Math.sin(th), -ny * s * Math.sin(th), Math.cos(th)], fn = [nx * s * Math.cos(th), ny * s * Math.cos(th), Math.sin(th)];
          const c = [cx + nx * s * L2 * Math.sin(th), cy + ny * s * L2 * Math.sin(th), cz];
          gb.box(c, [ux * 0.28, uy * 0.28, 0], mul(fn, 0.015), mul(up, L2), { side: uv.chalk, end: uv.plain, top: uv.plain }, C('#ffffff'));
        }
      } }];
    },
    cones() {
      const out = [], n = 2 + (r() * 2 | 0);
      for (let i = 0; i < n; i++) out.push({ a: (i - (n - 1) / 2) * 0.55, b: 0.5, hu: 0.19, hn: 0.19, h: 0.55, draw(cx, cy, z0, ux, uy) {
        thing('cone', cx, cy, z0, cx * 7); gb.as('cut'); tbox(cx, cy, z0, ux, uy, r(), 0.18, 0.18, 0.035, { side: uv.plain }, C('#33302d'));
        gb.as('cut', true); gb.prism(cx, cy, z0 + 0.035, z0 + 0.55, 0.14, 0.026, 12, uv.cone, C('#ffffff')); gb.prism(cx, cy, z0 + 0.03, z0 + 0.06, 0.165, 0.145, 12, uv.plain, C('#a8553a'));
      } });
      return out;
    },
    barrier() {                                                 // low concrete barrier, grindable on its top edges
      return [{ a: 0, b: 0.9, hu: 0.95, hn: 0.25, h: 0.5, grind: true, draw(cx, cy, z0, ux, uy) { thing('barrier', cx, cy, z0);
        gb.as('stone'); tbox(cx, cy, z0 - 0.04, ux, uy, 0, 0.95, 0.25, 0.54, { side: uv.conc, end: uv.hazard, top: uv.conc }, C('#e6e0d4')); gb.as('metal'); const P = at(cx, cy, ux, uy), t = z0 + 0.503, k = C('#8f8b84'); for (const s of [-1, 1]) { gb.face(P(-0.95, s * 0.252, t), P(0.95, s * 0.252, t), P(0.95, s * 0.215, t), P(-0.95, s * 0.215, t), uv.plain, k); gb.face(P(-0.95, s * 0.253, t - 0.037), P(0.95, s * 0.253, t - 0.037), P(0.95, s * 0.253, t), P(-0.95, s * 0.253, t), uv.plain, k); }      // steel along the edges, worn bright
      } }];
    },
  };

  const placed = [], posters = [], tally = {};
  const byDoor = (x, y, m) => (level.bayOpen || []).some(([a, b, w]) => Math.hypot(a - x, b - y) < w + m);      // doors, windows and shop fronts stay clear of posters
  const byMural = (x, y, m) => (level.murals || []).some(o => { const t = Math.max(0, Math.min(o.w, (x - o.ax) * o.tx + (y - o.ay) * o.ty)); return Math.hypot(o.ax + o.tx * t - x, o.ay + o.ty * t - y) < m; });   // mural walls stay clear
  const spots = [];
  rings.forEach((rg, bi) => {
    let xa = 1e9, ya = 1e9, xb = -1e9, yb = -1e9; for (const [x, y] of rg) { xa = Math.min(xa, x); ya = Math.min(ya, y); xb = Math.max(xb, x); yb = Math.max(yb, y); }
    if (xb < bx0 || xa > bx1 || yb < by0 || ya > by1) return;
    for (let i = 0; i < rg.length; i++) {
      const [ax, ay] = rg[i], [bx, by] = rg[(i + 1) % rg.length], len = Math.hypot(bx - ax, by - ay);
      const ux = (bx - ax) / len, uy = (by - ay) / len; let nx = uy, ny = -ux;
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      if (len < 2.4) continue;
      if (insideBuilding(mx + nx * 0.4, my + ny * 0.4)) { nx = -nx; ny = -ny; }
      if (insideBuilding(mx + nx * 0.4, my + ny * 0.4) || insideBuilding(mx + nx * 3, my + ny * 3) || !inBox(mx, my, 3)) continue;   // party wall or a gap too tight
      const wall = { bi, ax, ay, ux, uy, nx, ny, len };
      for (let s = 1.1; s < len - 1.1; s += 2.3) if (!(bi === chapel && byChapel(ax + ux * s, ay + uy * s)) && !byMural(ax + ux * s, ay + uy * s, 1.2)) spots.push({ ...wall, s });
      if (len >= 3) posters.push(wall);
    }
  });
  for (const q of spots) { const x = q.ax + q.ux * q.s, y = q.ay + q.uy * q.s; q.sd = Math.min(...spawns.map(o => Math.hypot(o.x - x, o.y - y))); q.key = r() * (1 + q.sd / 45); }
  spots.sort((a, b) => a.key - b.key);
  let barriers = 0;
  for (const sp of spots) {
    if (placed.length >= 300) break;
    if (r() > (sp.sd < 60 ? 0.9 : 0.4)) continue;
    const kind = pickKind(); if (kind === 'barrier' && (barriers >= 10 || sp.len < 4)) continue;
    const px = sp.ax + sp.ux * sp.s, py = sp.ay + sp.uy * sp.s;
    if (placed.some(q => Math.hypot(q.x - px, q.y - py) < (kind === 'barrier' || q.kind === 'barrier' ? 9 : 3.4))) continue;
    const items = plan[kind]();
    const far = Math.max(...items.map(it => it.b + it.hn));         // keep a lane free past the cluster
    const lx = px + sp.nx * (far + 1.7), ly = py + sp.ny * (far + 1.7);
    if (!inBox(lx, ly, 1) || insideBuilding(lx, ly) || stairInfo(lx, ly, 0.3)) continue;
    const ok = items.map(it => {
      const cx = px + sp.ux * it.a + sp.nx * it.b, cy = py + sp.uy * it.a + sp.ny * it.b;
      const z0 = footOK(cx, cy, sp.ux, sp.uy, it.hu, it.hn);
      return z0 === null ? null : { it, cx, cy, z0 };
    });
    if (ok.some((o, k) => !o && !items[k].soft)) continue;
    face = Math.atan2(sp.nx, -sp.ny);
    for (const o of ok) {
      if (!o) continue;
      gb.gz = o.z0; o.it.draw(o.cx, o.cy, o.z0 - 0.01, sp.ux, sp.uy);
      if (o.it.soft) continue;
      solid(o.cx, o.cy, sp.ux, sp.uy, o.it.hu, o.it.hn, o.z0 + o.it.h);
      if (o.it.grind) for (const s of [-1, 1]) {
        const ex = -sp.uy * o.it.hn * s, ey = sp.ux * o.it.hn * s, top = o.z0 + o.it.h;
        grinds.push({ ax: o.cx - sp.ux * o.it.hu + ex, ay: o.cy - sp.uy * o.it.hu + ey, bx: o.cx + sp.ux * o.it.hu + ex, by: o.cy + sp.uy * o.it.hu + ey, z: top });
      }
    }
    if (kind === 'barrier') barriers++;
    placed.push({ x: px, y: py, kind }); tally[kind] = (tally[kind] || 0) + 1;
  }

  pb.as('sign'); let nPost = 0; const posterSpots = [], roofSpots = [];
  for (const w of posters) { const x = w.ax + w.ux * w.len / 2, y = w.ay + w.uy * w.len / 2; w.key = r() * (1 + Math.min(...spawns.map(o => Math.hypot(o.x - x, o.y - y))) / 45); }
  posters.sort((a, b) => a.key - b.key);
  for (const w of posters) {
    if (nPost >= 560) break;
    const R = ROOFS[w.bi]; if (!R || r() > (w.key < 0.8 ? 0.6 : 0.25)) continue;
    const n = 1 + (r() * 4 | 0), pw = 0.42 + r() * 0.16, ph = pw * 1.45, same = r() < 0.5, d0 = (r() * A.posters) | 0;
    const s0 = 0.4 + r() * Math.max(0, w.len - 0.8 - n * pw * 0.92);
    if (s0 + n * pw * 0.92 > w.len - 0.3) continue;
    const xm = w.ax + w.ux * (s0 + n * pw * 0.46), ym = w.ay + w.uy * (s0 + n * pw * 0.46);
    if (!inBox(xm, ym, 2) || byMural(xm, ym, n * pw / 2 + 0.3) || byDoor(xm, ym, n * pw / 2 + 0.05) || stairInfo(xm + w.nx * 0.5, ym + w.ny * 0.5, 0.5) || (w.bi === chapel && Math.hypot(xm - 690, ym + 103.8) < 12 + n * pw)) continue;
    const zg = ground(xm + w.nx * 0.4, ym + w.ny * 0.4).z;
    if (R.zt - zg < 2.7 || ground(xm + w.nx * 0.4, ym + w.ny * 0.4).li >= 0) continue;
    const zb = zg + 1.0 + r() * 0.3; posterSpots.push([xm, ym, w.nx, w.ny]);
    for (let k = 0; k < n; k++) {
      const s = s0 + k * pw * 0.92 + (r() - 0.5) * 0.04, x0 = w.ax + w.ux * s, y0 = w.ay + w.uy * s, off = 0.025 + k * 0.004;
      const z = zb + (r() - 0.5) * 0.08, tilt = (r() - 0.5) * 0.05;
      const p0 = [x0 + w.nx * off, y0 + w.ny * off, z - tilt], p1 = [x0 + w.ux * pw + w.nx * off, y0 + w.uy * pw + w.ny * off, z + tilt];
      pb.gz = zg; pb.quad([p0, p1, [p1[0], p1[1], p1[2] + ph], [p0[0], p0[1], p0[2] + ph]], [w.nx, w.ny, 0], uv['poster' + (same ? d0 : (d0 + k * 3 + ((r() * 2) | 0)) % A.posters)], C('#ffffff'));
      nPost++;
    }
  }

  const cableEnds = (level.cables || []).flatMap(c => [c.pts[0], c.pts[c.pts.length - 1]]);
  let tanks = 0, aerials = 0;
  ROOFS.forEach((R, ri) => {
    if (!R || ri === chapel || (R.x1 + R.x0) / 2 < bx0 + 5 || (R.x1 + R.x0) / 2 > bx1 - 5 || (R.y1 + R.y0) / 2 < by0 + 5 || (R.y1 + R.y0) / 2 > by1 - 5) return;
    const flat = !R.s;
    if (r() > (flat ? 0.45 : 0.3)) return;
    const cand = [];
    for (let x = R.x0 + 1.5; x < R.x1 - 1.5; x += 1.25) for (let y = R.y0 + 1.5; y < R.y1 - 1.5; y += 1.25) {
      if (roofAt(x, y) !== ri) continue;
      const rr = flat ? 1.7 : 0.6;
      if (![0, 1, 2, 3, 4, 5, 6, 7].every(k => roofAt(x + rr * Math.cos(k * Math.PI / 4), y + rr * Math.sin(k * Math.PI / 4)) === ri)) continue;
      if (cableEnds.some(p => Math.hypot(p[0] - x, p[1] - y) < 3.5) || spawns.some(s => Math.hypot(s.x - x, s.y - y) < 5)) continue;
      if (ground(x, y).li >= 0 || ground(x + 1, y).li >= 0 || ground(x - 1, y).li >= 0 || ground(x, y + 1).li >= 0 || ground(x, y - 1).li >= 0) continue;
      cand.push([x, y, roofZ(R, x, y)]);
    }
    if (!cand.length) return;
    if (flat) {
      if (tanks >= 30) return;
      const [x, y, z] = cand[(r() * cand.length) | 0], col = C(r() < 0.6 ? '#3a3d40' : '#46688c'), a0 = r(); gb.gz = z - 9; gb.as('stone');
      gb.box([x, y, z + 0.1], [0.6, 0, 0], [0, 0.6, 0], [0, 0, 0.1], { side: uv.conc, top: uv.conc }, C('#d8d2c6'));        // plinth
      gb.as('cut', true); gb.prism(x, y, z + 0.2, z + 1.25, 0.56, 0.5, 10, uv.tank, col, uv.tank, a0);
      gb.prism(x, y, z + 1.25, z + 1.32, 0.22, 0.22, 10, uv.plain, col.clone().multiplyScalar(0.8), uv.plain, a0);
      solid(x, y, 1, 0, 0.58, 0.58, z + 1.3); tanks++; roofSpots.push(['tank', x, y, z]); face = 0; thing('water-tank', x, y, z, a0 * 6.28);
    } else {
      if (aerials >= 30) return;
      const [x, y, z] = cand.reduce((a, b) => (b[2] > a[2] ? b : a)), yaw = r() * Math.PI, ux = Math.cos(yaw), uy = Math.sin(yaw), col = C('#8a9096'); gb.gz = z - 9; gb.as('sign');
      gb.box([x, y, z + 1.2], [0.025, 0, 0], [0, 0.025, 0], [0, 0, 1.25], { side: uv.plain }, col);
      [[1.7, 0.55], [1.95, 0.42], [2.2, 0.3]].forEach(([h, l]) => gb.box([x, y, h + z], [ux * l, uy * l, 0], [-uy * 0.015, ux * 0.015, 0], [0, 0, 0.015], { side: uv.plain }, col));
      gb.box([x + ux * 0.25, y + uy * 0.25, z + 2.05], [ux * 0.3, uy * 0.3, 0], [-uy * 0.012, ux * 0.012, 0], [0, 0, 0.012], { side: uv.plain }, col);
      aerials++; roofSpots.push(['aerial', x, y, z]); face = 0; thing('aerial', x, y, z - 0.03, yaw);
    }
  });

  const group = new THREE.Group(); group.name = 'clutter';
  const mat = kitMaterial({ map: A.tex });
  const tris = (gb.I.length + pb.I.length) / 3, m1 = new THREE.Mesh(gb.build(), mat); m1.castShadow = m1.receiveShadow = true; group.add(m1);
  if (pb.I.length) {
    const pm = kitMaterial({ map: A.tex }); pm.polygonOffset = true; pm.polygonOffsetFactor = pm.polygonOffsetUnits = -2;
    const m2 = new THREE.Mesh(pb.build(), pm); m2.receiveShadow = true; group.add(m2);
  }
  const stats = { clusters: placed.length, ...tally, solids: solids.length, grindEdges: grinds.length, posters: nPost, tanks, aerials, tris, ms: Math.round(performance.now() - t0) };
  return { group, solids, grinds, stats, placed, posterSpots, roofSpots, places, stand: [m1] };
}
