import * as THREE from 'three';

export const ARM = [0.29, 0.265], LEG = [0.45, 0.45];
const BN = ['hip', 'spine', 'chest', 'neck', 'head', 'uaF', 'faF', 'hdF', 'uaB', 'faB', 'hdB', 'thF', 'shF', 'ftF', 'thB', 'shB', 'ftB',
  'jaw', 'eyeF', 'eyeB', 'lidF', 'lidB', 'brow', 'tuft',      // from here on: only in the felt style (ragdoll.js, tailor.js)
  ...['F', 'B'].flatMap(s => [0, 1, 2, 3, 4].flatMap(i => ['k' + i + s, 'm' + i + s])),      // two joints for each of four fingers and the thumb
  'clF', 'clB', 'axF', 'axB'];      // cl: the shoulders (scripts/shoulders.py), they rise and go along with the arm and take half of its turn, so chest, shoulder and sleeve bend as one; ax: the armpits, a raised arm pulls the shirt up
export const STYLE = { rag: null, on: false };      // ragdoll.js plugs itself in here; on: build new bodies out of felt
const BI = Object.fromEntries(BN.map((n, i) => [n, i]));
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export function rngOf(s) { let a = (s * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function curve(xs, ys, x) {          // smooth interpolation through a small table
  if (x <= xs[0]) return ys[0]; const n = xs.length; if (x >= xs[n - 1]) return ys[n - 1];
  let i = 0; while (xs[i + 1] < x) i++;
  const t = (x - xs[i]) / (xs[i + 1] - xs[i]), p0 = ys[Math.max(0, i - 1)], p1 = ys[i], p2 = ys[i + 1], p3 = ys[Math.min(n - 1, i + 2)];
  return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
}

const SHEET = { tee: [0, 0, 4, 3], slv: [4, 0, 2, 2], arm: [6, 0, 2, 2], extra: [4, 2, 4, 2], pant: [0, 3, 3, 3], sole: [3, 3, 1, 1], pelv: [3, 4, 2, 1], shoe: [3, 5, 2, 1],
  head: [5, 4, 3, 4], hair: [0, 6, 2, 2], hat: [2, 6, 2, 2], plain: [4, 6, 1, 1], hand: [4, 7, 1, 1] };
const uvR = Object.fromEntries(Object.entries(SHEET).map(([k, [x, y, w, h]]) => { const e = 0.004; return [k, [x / 8 + e, 1 - (y + h) / 8 + e, w / 8 - 2 * e, h / 8 - 2 * e]]; }));

export class Loft {
  constructor() { this.P = []; this.N = []; this.U = []; this.SI = []; this.SW = []; this.I = []; this.rag = null; this.K = []; this.M = []; this.T = []; }
  add(rows, seg, cell, w, { v = null, capLo = false, capHi = false, uMap = null, point = null, kind = 0, fur = 0, tint = null, ao = null } = {}) {
    const [u0, v0, uw, vh] = uvR[cell], n = rows.length, pts = [];
    for (let i = 0; i < n; i++) {
      const r = rows[i], line = [];
      for (let j = 0; j < seg; j++) {
        const th = Math.PI * 2 * (j / seg - 0.5);
        if (point) { line.push(point(i, th)); continue; }
        const s = Math.sin(th), c = Math.cos(th), e = 2 / (r.p || 2), k = 1 + (r.d ? r.d(th) : 0);
        const x = Math.sign(s) * Math.pow(Math.abs(s), e) * r.rx * k, z = Math.sign(c) * Math.pow(Math.abs(c), e) * (c < 0 && r.rb ? r.rb : r.rz) * k;
        line.push(V3().copy(r.c).addScaledVector(r.ax, x).addScaledVector(r.az, z));
      }
      pts.push(line);
    }
    const base = this.P.length / 3, a = V3(), b = V3(), nn = V3(), rag = this.rag, cum = [0]; let per = 0;
    if (rag) {        // how much cloth there is around and along, so the weave has the same size everywhere
      for (let i = 0; i < n; i++) { let l = 0; for (let j = 0; j < seg; j++) l += pts[i][j].distanceTo(pts[i][(j + 1) % seg]); per = Math.max(per, l); if (i) { let q = 0; for (let j = 0; j < seg; j++) q += pts[i][j].distanceTo(pts[i - 1][j]); cum[i] = cum[i - 1] + q / seg / rag.TILE[kind | 0]; } }
      per = Math.max(1, Math.round(per / rag.TILE[kind | 0]));
    }
    const put = (p, nrm, u, vv, i, j = 0) => {
      if (rag) { const t = tint ? (typeof tint === 'function' ? tint(i, j % seg) : tint) : null; this.K.push(kind, typeof fur === 'function' ? fur(i, p) : fur, ao ? ao(i, Math.PI * 2 * ((j % seg) / seg - 0.5)) : 1); this.M.push(u * per, cum[i]); t ? this.T.push(t[0], t[1], t[2], t[3] === undefined ? 1 : t[3]) : this.T.push(1, 1, 1, 0); }
      this.P.push(p.x, p.y, p.z); this.N.push(nrm.x, nrm.y, nrm.z); this.U.push(u0 + uw * u, v0 + vh * vv);
      const ws = w(i, p.x, p.y, p.z).filter(q => q[1] > 0.001).sort((p, q) => q[1] - p[1]).slice(0, 4), t = ws.reduce((s, q) => s + q[1], 0) || 1;
      for (let k = 0; k < 4; k++) { this.SI.push(ws[k] ? BI[ws[k][0]] : 0); this.SW.push(ws[k] ? ws[k][1] / t : 0); }
    };
    for (let i = 0; i < n; i++) for (let j = 0; j <= seg; j++) {
      const jj = j % seg, p = pts[i][jj];
      a.subVectors(pts[i][(jj + 1) % seg], pts[i][(jj - 1 + seg) % seg]);
      b.subVectors(pts[Math.min(n - 1, i + 1)][jj], pts[Math.max(0, i - 1)][jj]);
      nn.crossVectors(a, b); if (nn.lengthSq() < 1e-14) nn.set(0, i > n / 2 ? 1 : -1, 0); nn.normalize();
      const uu = j / seg;
      put(p, nn, uMap ? uMap(uu) : uu, v ? v(i) : i / (n - 1), i, j);
    }
    const W = seg + 1;
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j < seg; j++) { const q = base + i * W + j; this.I.push(q, q + 1, q + W + 1, q, q + W + 1, q + W); }
    for (const hi of [0, 1]) if (hi ? capHi : capLo) {
      const i = hi ? n - 1 : 0, c = V3(); for (const p of pts[i]) c.addScaledVector(p, 1 / seg);
      nn.crossVectors(a.subVectors(pts[i][0], c), b.subVectors(pts[i][(seg / 4) | 0], c)).normalize(); if (!hi) nn.negate();
      const b0 = this.P.length / 3; put(c, nn, 0.5, hi ? 1 : 0, i);
      for (let j = 0; j <= seg; j++) put(pts[i][j % seg], nn, j / seg, hi ? 1 : 0, i);
      for (let j = 0; j < seg; j++) hi ? this.I.push(b0, b0 + 1 + j, b0 + 2 + j) : this.I.push(b0, b0 + 2 + j, b0 + 1 + j);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.SI, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.SW, 4)); g.setIndex(this.I);
    if (this.rag) { g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.K, 3)); g.setAttribute('aMu', new THREE.Float32BufferAttribute(this.M, 2)); g.setAttribute('aTint', new THREE.Float32BufferAttribute(this.T, 4)); }
    g.boundingSphere = new THREE.Sphere(V3(0, 0.9, 0), 1.5); g.boundingBox = new THREE.Box3(V3(-1, -0.3, -1), V3(1, 2.2, 1));
    return g;
  }
}

const HT = [-1, -0.86, -0.62, -0.34, -0.05, 0.25, 0.55, 0.8, 0.93, 1];
const HW = [0.022, 0.044, 0.0585, 0.0685, 0.0745, 0.0775, 0.0735, 0.055, 0.035, 0.004];
const HF = [0.052, 0.079, 0.0865, 0.0875, 0.0845, 0.0915, 0.0845, 0.061, 0.038, 0.004];
const HB = [0.0, 0.012, 0.045, 0.074, 0.094, 0.103, 0.0945, 0.069, 0.044, 0.004];
const HH = 0.12;
function headPt(th, t, inflate = 0, sc = 1) {
  const w = curve(HT, HW, t), zf = curve(HT, HF, t), zb = curve(HT, HB, t), s = Math.sin(th), c = Math.cos(th);
  const e = c > 0 ? 0.86 : 1, x = Math.sign(s) * Math.pow(Math.abs(s), e) * w, y = t * HH;
  let z = c > 0 ? Math.pow(c, 0.9) * zf : c * zb; if (t < -0.8) z += 0.012 * (1 - Math.abs(c));
  const g = (dx, dt, sx, st) => Math.exp(-((Math.abs(x) - dx) ** 2) / (2 * sx * sx) - ((t - dt) ** 2) / (2 * st * st)) * (c > 0 ? 1 : 0);
  z -= 0.0085 * g(0.03, 0.02, 0.013, 0.1);                  // eye sockets
  z += 0.0050 * g(0.026, 0.17, 0.022, 0.07);                // brow
  z += 0.0040 * g(0.045, -0.24, 0.016, 0.13);               // cheekbones
  z += 0.0050 * g(0.0, -0.5, 0.018, 0.07);                  // mouth
  z += 0.0060 * g(0.0, -0.86, 0.016, 0.1);                  // chin
  const p = V3(x, y, z); if (inflate) { const l = p.length() || 1; p.multiplyScalar(1 + inflate / l); }
  return p.multiplyScalar(sc);
}
export const faceU = th => { const a = clamp(Math.abs(th) / Math.PI); return 0.5 + 0.5 * Math.sign(th) * Math.pow(a, 0.65); };       // more pixels for the face than for the back of the head

export const hex = (c, k = 1, a = 1) => { const o = new THREE.Color(c); const f = v => Math.round(255 * clamp(v)); const s = o.clone().convertLinearToSRGB(); return `rgba(${f(s.r * k)},${f(s.g * k)},${f(s.b * k)},${a})`; };
export function soft(g, pts, w, col, a) {   // a blurry line: a few wide faint strokes under a narrow one
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = col;
  for (const [k, al] of [[2.6, 0.22], [1.7, 0.3], [1, 0.4]]) {
    g.globalAlpha = a * al; g.lineWidth = w * k; g.beginPath(); g.moveTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    g.lineTo(...pts[pts.length - 1]); g.stroke();
  }
  g.globalAlpha = 1;
}
function crease(g, x, y, dx, dy, w, r, a = 0.55) { // a crease: a dark line with a light one beside it
  const bend = (r() - 0.5) * 0.5, N = Math.max(3, Math.min(14, Math.round(Math.hypot(dx, dy) / (w * 0.55)))), at = t => [x + dx * t - dy * bend * Math.sin(t * Math.PI), y + dy * t + dx * bend * Math.sin(t * Math.PI)];
  const L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  for (let i = 0; i <= N; i++) {        // soft dabs, thick in the middle and fading out at both ends
    const t = i / N, [px, py] = at(t), k = Math.sin(Math.PI * (0.08 + 0.84 * t)), R0 = w * (1.1 + 1.5 * k);
    for (const [col, o] of [['0,0,0', 0], ['255,255,255', 1]]) {
      const cx = px + nx * w * 1.5 * o, cy = py + ny * w * 1.5 * o, q = g.createRadialGradient(cx, cy, 0, cx, cy, R0); q.addColorStop(0, `rgba(${col},${a * k * (o ? 0.07 : 0.17) * Math.min(1, 0.45 + N / 25)})`); q.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = q; g.fillRect(cx - R0, cy - R0, R0 * 2, R0 * 2);
    }
  }
}
const PRINTS = {
  sol: (g, x, y, s, c) => { g.fillStyle = c[0]; for (let i = 0; i < 14; i++) { g.save(); g.translate(x, y); g.rotate(i * Math.PI / 7); g.beginPath(); g.moveTo(-s * 0.055, -s * 0.27); g.lineTo(0, -s * 0.5); g.lineTo(s * 0.055, -s * 0.27); g.fill(); g.restore(); }
    g.beginPath(); g.arc(x, y, s * 0.22, 0, 7); g.fill(); g.fillStyle = c[1]; g.beginPath(); g.moveTo(x - s * 0.2, y + s * 0.09); g.lineTo(x - s * 0.06, y - s * 0.1); g.lineTo(x + s * 0.02, y); g.lineTo(x + s * 0.08, y - s * 0.07); g.lineTo(x + s * 0.2, y + s * 0.09); g.arc(x, y, s * 0.22, 0.42, Math.PI - 0.42); g.fill(); },
  cerros: (g, x, y, s, c) => { g.fillStyle = c[0]; g.beginPath(); g.arc(x + s * 0.12, y - s * 0.12, s * 0.2, 0, 7); g.fill(); g.fillStyle = c[1]; g.beginPath(); g.moveTo(x - s * 0.55, y + s * 0.28); g.lineTo(x - s * 0.2, y - s * 0.2); g.lineTo(x, y + s * 0.02); g.lineTo(x + s * 0.2, y - s * 0.08); g.lineTo(x + s * 0.55, y + s * 0.28); g.fill(); },
  raya: (g, x, y, s, c, R) => { const [rx, ry, rw, rh] = R; g.fillStyle = c[0]; g.fillRect(rx, ry + rh * 0.36, rw, rh * 0.13); g.fillStyle = c[1]; g.fillRect(rx, ry + rh * 0.52, rw, rh * 0.05); },
  rayas: (g, x, y, s, c, R) => { const [rx, ry, rw, rh] = R; g.fillStyle = c[0]; for (let i = 0; i < 8; i++) g.fillRect(rx, ry + rh * (0.1 + i * 0.12), rw, rh * 0.055); },
  rayo: (g, x, y, s, c) => { g.fillStyle = c[0]; g.beginPath(); [[-0.05, -0.45], [0.22, -0.45], [0.06, -0.1], [0.25, -0.1], [-0.16, 0.48], [-0.02, 0.06], [-0.22, 0.06]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * s, y + b * s)); g.fill(); },
};
function paintSheet(o, size) {
  const RAG = STYLE.on ? STYLE.rag : null, fold = (a1, a2, a3, a4, a5, a6, a7, a = 0.55) => crease(a1, a2, a3, a4, a5, a6, a7, RAG ? a * 0.30 : a), top = RAG && o.cut && o.cut.open ? o.under || 0xe8e0cc : o.top;      // in felt the creases are real, so the painted ones step back
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d'), r = rngOf(o.seed || 7), U = size / 8;
  const R = k => { const [x, y, w, h] = SHEET[k]; return [x * U, y * U, w * U, h * U]; };
  const cell = (k, fn) => { const q = R(k); g.save(); g.beginPath(); g.rect(...q); g.clip(); fn(...q); g.restore(); };
  const grad = (x, y, w, h, stops) => { const l = g.createLinearGradient(0, y, 0, y + h); for (const [t, c] of stops) l.addColorStop(t, c); g.fillStyle = l; g.fillRect(x, y, w, h); };
  const weave = (x, y, w, h, n, a) => { if (RAG) return; for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 3); } };
  cell('tee', (x, y, w, h) => {
    g.fillStyle = hex(top); g.fillRect(x, y, w, h);
    const P = PRINTS[o.print]; if (P) P(g, x + w * 0.5, y + h * 0.4, w * 0.19, o.ink, [x, y, w, h]);
    if (o.print && o.backPrint) for (const bx of [x, x + w]) P(g, bx, y + h * 0.42, w * 0.24, o.ink, [x, y, w, h]);
    if (o.zip && !(RAG && o.cut && o.cut.open)) { g.fillStyle = hex(o.top, 0.5); g.fillRect(x + w * 0.496, y, w * 0.008, h); g.fillStyle = hex(o.top, 0.8); g.fillRect(x + w * 0.38, y + h * 0.66, w * 0.24, h * 0.02); }
    if (o.pack && !RAG) for (const s of [-1, 1]) { g.fillStyle = hex(o.pack, 0.75); g.fillRect(x + w * (0.5 + s * 0.085) - w * 0.018, y, w * 0.036, h * 0.55); }
    for (let i = 0; i < 9; i++) fold(g, x + r() * w, y + h * (0.55 + r() * 0.3), (r() - 0.5) * w * 0.07, h * (0.14 + r() * 0.2), U * 0.045, r);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const sx = x + w * (0.5 + s * 0.23); fold(g, sx, y + h * (0.24 + i * 0.05), -s * w * (0.06 + r() * 0.06), h * (0.05 + r() * 0.12), U * 0.05, r, 0.6); const bx = x + w * (0.5 + s * 0.29); fold(g, bx, y + h * (0.25 + i * 0.06), s * w * (0.06 + r() * 0.08), h * (0.05 + r() * 0.12), U * 0.05, r, 0.5); }
    for (const u of [0.25, 0.75]) { const l = g.createLinearGradient(x + w * (u - 0.07), 0, x + w * (u + 0.07), 0); l.addColorStop(0, 'rgba(0,0,0,0)'); l.addColorStop(0.5, 'rgba(0,0,0,0.3)'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(x + w * (u - 0.07), y + h * 0.18, w * 0.14, h * 0.8); }
    grad(x, y, w, h, [[0, 'rgba(255,255,255,0.10)'], [0.2, 'rgba(255,255,255,0.05)'], [0.7, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.30)']]);
    g.fillStyle = hex(top, 0.62, 0.8); g.fillRect(x, y + h * 0.955, w, h * 0.006);
    g.fillStyle = hex(o.collar || top, o.collar ? 1 : 0.78); g.fillRect(x, y, w, h * 0.045);
    weave(x, y, w, h, size * 1.2, 0.035);
  });
  cell('slv', (x, y, w, h) => {
    g.fillStyle = hex(o.sleeve || o.top); g.fillRect(x, y, w, h); for (let i = 0; i < 8; i++) fold(g, x + r() * w, y + h * (0.1 + r() * 0.75), w * (0.12 + r() * 0.2), h * (r() - 0.4) * 0.16, U * 0.045, r, 0.6);
    grad(x, y, w, h, [[0, 'rgba(255,255,255,0.08)'], [0.8, 'rgba(0,0,0,0.04)'], [1, 'rgba(0,0,0,0.3)']]);
    if (o.collar) { g.fillStyle = hex(o.collar); g.fillRect(x, y + h * 0.88, w, h * 0.12); } else { g.fillStyle = hex(o.sleeve || o.top, 0.62, 0.8); g.fillRect(x, y + h * 0.93, w, h * 0.01); }
    weave(x, y, w, h, size * 0.4, 0.035);
  });
  cell('arm', (x, y, w, h) => {
    g.fillStyle = hex(o.skin); g.fillRect(x, y, w, h);
    grad(x, y, w, h, [[0, 'rgba(0,0,0,0.25)'], [0.3, 'rgba(0,0,0,0)'], [1, 'rgba(120,40,10,0.12)']]);
    const l = g.createLinearGradient(x, 0, x + w, 0); l.addColorStop(0, 'rgba(0,0,0,0.18)'); l.addColorStop(0.5, 'rgba(255,220,180,0.12)'); l.addColorStop(1, 'rgba(0,0,0,0.18)'); g.fillStyle = l; g.fillRect(x, y, w, h);
    if (o.watch) { g.fillStyle = '#1a1a1a'; g.fillRect(x, y + h * 0.9, w, h * 0.05); g.fillStyle = '#d8c070'; g.fillRect(x + w * 0.45, y + h * 0.885, w * 0.12, h * 0.08); }
  });
  cell('hand', (x, y, w, h) => { g.fillStyle = hex(o.skin, 1.02); g.fillRect(x, y, w, h); for (const u of [0.3, 0.42, 0.54, 0.66]) soft(g, [[x + w * u, y + h * 0.5], [x + w * u, y + h * 0.75], [x + w * u, y + h]], w * 0.025, '#2a0f05', 0.6); grad(x, y, w, h, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(160,60,30,0.22)']]); });
  const denim = (x, y, w, h, n) => { g.fillStyle = hex(o.pant); g.fillRect(x, y, w, h); weave(x, y, w, h, n, 0.05); };
  cell('pant', (x, y, w, h) => {
    denim(x, y, w, h, size * 1.6);
    const l = g.createLinearGradient(x, 0, x + w, 0); for (const [t, c] of [[0, 'rgba(0,0,0,0.12)'], [0.25, 'rgba(0,0,0,0.25)'], [0.5, 'rgba(255,255,255,0.16)'], [0.75, 'rgba(0,0,0,0.25)'], [1, 'rgba(0,0,0,0.12)']]) l.addColorStop(t, c); g.fillStyle = l; g.fillRect(x, y, w, h);
    const kn = g.createRadialGradient(x + w * 0.5, y + h * 0.48, 2, x + w * 0.5, y + h * 0.48, w * 0.16); kn.addColorStop(0, 'rgba(255,255,255,0.22)'); kn.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = kn; g.fillRect(x, y, w, h);
    for (let i = 0; i < 7; i++) fold(g, x + w * (0.1 + r() * 0.8), y + h * (0.42 + r() * 0.16), w * (r() - 0.5) * 0.26, h * (r() - 0.5) * 0.05, U * 0.05, r, 0.6);
    for (let i = 0; i < 15; i++) fold(g, x + r() * w, y + h * (0.78 + r() * 0.17), w * (0.08 + r() * 0.16), h * (r() - 0.5) * 0.04, U * 0.05, r, 0.75);   // stacked over the shoes
    for (let i = 0; i < 5; i++) fold(g, x + w * (0.25 + r() * 0.5), y + h * (0.02 + r() * 0.1), w * (r() - 0.5) * 0.3, h * 0.08, U * 0.05, r, 0.5);
    g.fillStyle = hex(o.pant, 0.55, 0.8); g.fillRect(x + w * 0.755, y, w * 0.008, h); g.fillRect(x + w * 0.245, y, w * 0.008, h);
    if (o.cargo && !RAG) { for (const u of [0.24, 0.76]) { g.fillStyle = hex(o.pant, 0.9); g.fillRect(x + w * (u - 0.09), y + h * 0.36, w * 0.18, h * 0.14); g.strokeStyle = hex(o.pant, 0.5); g.lineWidth = U * 0.02; g.strokeRect(x + w * (u - 0.09), y + h * 0.36, w * 0.18, h * 0.14); g.fillStyle = hex(o.pant, 0.78); g.fillRect(x + w * (u - 0.095), y + h * 0.355, w * 0.19, h * 0.04); } }
    grad(x, y, w, h, [[0, 'rgba(0,0,0,0.2)'], [0.2, 'rgba(0,0,0,0)'], [0.85, 'rgba(0,0,0,0)'], [1, 'rgba(20,14,8,0.42)']]);
  });
  cell('pelv', (x, y, w, h) => {
    denim(x, y, w, h, size * 0.4); g.fillStyle = hex(o.belt || 0x2a211b); g.fillRect(x, y + h * 0.08, w, h * 0.16);
    for (const u of [0, 0.12, 0.88]) { g.strokeStyle = hex(o.pant, 0.55); g.lineWidth = U * 0.02; if (u) g.strokeRect(x + w * (u - 0.06), y + h * 0.4, w * 0.1, h * 0.36); }
    grad(x, y, w, h, [[0, 'rgba(0,0,0,0.25)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.35)']]);
  });
  cell('shoe', (x, y, w, h) => {
    g.fillStyle = hex(o.shoe); g.fillRect(x, y, w, h);
    g.fillStyle = hex(o.shoe, 0.72); g.fillRect(x, y, w, h * 0.2); g.fillStyle = hex(o.shoe2 || o.shoe, o.shoe2 ? 1 : 0.6);
    for (const s of [-1, 1]) { g.beginPath(); const X = u => x + w * (0.5 + s * u); g.moveTo(X(0.13), y + h * 0.36); g.lineTo(X(0.3), y + h * 0.62); g.lineTo(X(0.3), y + h * 0.74); g.lineTo(X(0.1), y + h * 0.44); g.fill(); }
    g.fillStyle = hex(o.lace || 0xf4f2ea); for (let i = 0; i < 5; i++) g.fillRect(x + w * 0.42, y + h * (0.28 + i * 0.075), w * 0.16, h * 0.035);
    grad(x, y, w, h, [[0, 'rgba(0,0,0,0.12)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.1)']]);
  });
  cell('sole', (x, y, w, h) => { g.fillStyle = hex(o.sole); g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y + h * 0.36, w, h * 0.07); });
  cell('hair', (x, y, w, h) => { g.fillStyle = hex(o.hair); g.fillRect(x, y, w, h); for (let i = 0; i < 90; i++) { const px = x + r() * w, py = y + r() * h * 0.7; soft(g, [[px, py], [px + (r() - 0.5) * w * 0.05, py + h * 0.15], [px + (r() - 0.5) * w * 0.08, py + h * 0.32]], U * 0.02, r() < 0.55 ? '#000' : '#d8a878', 0.35); } });
  cell('hat', (x, y, w, h) => {
    g.fillStyle = hex(o.hatC || 0x202020); g.fillRect(x, y, w, h);
    if (o.hat === 'beanie') { for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.06)'; g.fillRect(x + i * w / 40, y, w / 40 + 0.5, h); } g.fillStyle = hex(o.hat2 || o.hatC || 0x202020); g.fillRect(x, y + h * 0.72, w, h * 0.28); for (let i = 0; i < 40; i++) if (i % 2) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x + i * w / 40, y + h * 0.72, w / 40, h * 0.28); } }
    else { g.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 6; i++) g.fillRect(x + (i + 0.5) * w / 6, y, w * 0.008, h * 0.75); g.fillStyle = hex(o.hat2 || 0x111111); if (o.hat !== 'cap') g.fillRect(x, y + h * 0.6, w, h * 0.14); }
    grad(x, y, w, h, [[0, 'rgba(255,255,255,0.12)'], [1, 'rgba(0,0,0,0.25)']]); weave(x, y, w, h, size * 0.3, 0.05);
  });
  cell('plain', (x, y, w, h) => { g.fillStyle = hex(o.hat2 || o.hatC || 0x202020, 0.9); g.fillRect(x, y, w, h); });
  cell('extra', (x, y, w, h) => {      // ruana (a wool poncho) or a backpack
    if (o.ruana) {
      g.fillStyle = hex(o.ruana); g.fillRect(x, y, w, h);
      for (const [t, k, c] of [[0.66, 0.05, o.ruana2], [0.74, 0.02, o.ruana2], [0.8, 0.07, o.ruana2], [0.9, 0.02, o.ruana2]]) { g.fillStyle = hex(c); g.fillRect(x, y + h * t, w, h * k); }
      for (let i = 0; i < 20; i++) fold(g, x + r() * w, y + h * (0.15 + r() * 0.3), (r() - 0.5) * w * 0.03, h * (0.3 + r() * 0.3), U * 0.05, r, 0.55);
      grad(x, y, w, h, [[0, 'rgba(255,255,255,0.1)'], [0.6, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.3)']]); weave(x, y, w, h, size * 1.2, 0.07);
    } else { g.fillStyle = hex(o.pack || 0x333333); g.fillRect(x, y, w, h); g.fillStyle = hex(o.pack || 0x333333, 0.65); g.fillRect(x, y + h * 0.3, w, h * 0.03); g.strokeStyle = hex(o.pack || 0x333333, 0.5); g.lineWidth = U * 0.03; for (const u of [0, 1]) g.strokeRect(x + w * (u - 0.13), y + h * 0.5, w * 0.26, h * 0.34); grad(x, y, w, h, [[0, 'rgba(255,255,255,0.12)'], [1, 'rgba(0,0,0,0.35)']]); }
  });
  cell('head', (x, y, w, h) => {
    const X = d => x + w * faceU(d * Math.PI / 180), Y = t => y + h * (0.5 - t / 2), u = h / 100, sk = hex(o.skin);
    if (RAG) return RAG.paintFace(g, o, r, { x, y, w, h, X, Y, u });
    g.fillStyle = sk; g.fillRect(x, y, w, h);
    const blob = (d, t, rx, ry, col, a) => { const cx = X(d), cy = Y(t), q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.globalAlpha = a; g.translate(cx, cy); g.scale(rx * u, ry * u); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
    for (const s of [-1, 1]) {
      blob(s * 25, 0.05, 13, 8, 'rgba(40,12,4,1)', 0.3); blob(s * 38, -0.3, 13, 11, 'rgba(210,70,40,1)', 0.16 + (o.fem ? 0.1 : 0)); blob(s * 70, -0.45, 16, 26, 'rgba(30,10,4,1)', 0.35);
      blob(s * 9, -0.14, 4, 13, 'rgba(40,14,6,1)', 0.3); blob(s * 30, -0.62, 12, 9, 'rgba(40,14,6,1)', 0.2);
    }
    blob(0, 0.42, 26, 13, 'rgba(255,225,190,1)', 0.16); blob(0, -0.1, 3.4, 11, 'rgba(255,230,200,1)', 0.3); blob(0, -0.98, 30, 8, 'rgba(25,8,3,1)', 0.6);
    if (o.beard) { for (let i = 0; i < 2600; i++) { const d = (r() - 0.5) * 170, t = -0.4 - r() * 0.58; if (Math.abs(d) < 17 && t > -0.6 && t < -0.45) continue; if (Math.abs(d) < 45 && t > -0.42) continue; g.globalAlpha = o.beard * (0.3 + r() * 0.5); g.fillStyle = hex(o.hair); g.fillRect(X(d), Y(t), u * 0.5, u * (0.6 + r())); } g.globalAlpha = 1; }
    for (const s of [-1, 1]) {
      const cx = X(s * 24), cy = Y(0.02), ew = 6.9 * u, eh = (o.fem ? 5.4 : 4.7) * u;
      g.fillStyle = '#f3ece2'; g.beginPath(); g.moveTo(cx - ew, cy + 0.4 * u); g.quadraticCurveTo(cx - ew * 0.2, cy - eh * 1.25, cx + ew, cy - 0.1 * u); g.quadraticCurveTo(cx + ew * 0.1, cy + eh * 1.1, cx - ew, cy + 0.4 * u); g.fill(); g.save(); g.clip();
      g.fillStyle = o.eye || '#3a2010'; g.beginPath(); g.arc(cx + s * -0.4 * u, cy - 0.35 * u, 3.5 * u, 0, 7); g.fill(); g.fillStyle = '#0b0605'; g.beginPath(); g.arc(cx + s * -0.4 * u, cy - 0.35 * u, 1.8 * u, 0, 7); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(cx - ew, cy - eh * 1.3, ew * 2, eh * 0.62); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + 0.9 * u, cy - 1.5 * u, 1 * u, 0, 7); g.fill(); g.restore();
      g.strokeStyle = 'rgba(20,8,4,0.95)'; g.lineWidth = (o.fem ? 1.5 : 1.05) * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - ew, cy + 0.3 * u); g.quadraticCurveTo(cx - ew * 0.2, cy - eh * 1.3, cx + ew, cy - 0.2 * u); g.stroke();
      if (o.fem) { g.beginPath(); g.moveTo(cx + s * ew * 0.9, cy - 0.4 * u); g.lineTo(cx + s * ew * 1.25, cy - 1.8 * u); g.stroke(); }
      const bx = X(s * 25), by = Y(0.235); g.strokeStyle = hex(o.brow || o.hair, 0.9); g.lineWidth = (o.fem ? 1.5 : 2.4) * u; g.beginPath(); g.moveTo(bx - s * 7.4 * u, by + 1.2 * u); g.quadraticCurveTo(bx + s * 1.5 * u, by - 2.1 * u, bx + s * 7.6 * u, by + 0.9 * u); g.stroke();
      g.fillStyle = 'rgba(25,8,4,0.75)'; g.beginPath(); g.ellipse(X(s * 4.6), Y(-0.31), 1.25 * u, 0.75 * u, 0, 0, 7); g.fill();
    }
    const mx = X(0), my = Y(-0.53), mw = (o.fem ? 7 : 7.8) * u, lip = o.lip || hex(o.skin, 0.66);
    g.fillStyle = lip; g.beginPath(); g.moveTo(mx - mw, my); g.quadraticCurveTo(mx - mw * 0.4, my - 2.3 * u, mx, my - 1.4 * u); g.quadraticCurveTo(mx + mw * 0.4, my - 2.3 * u, mx + mw, my); g.quadraticCurveTo(mx, my + 4.4 * u, mx - mw, my); g.fill();
    g.strokeStyle = 'rgba(30,8,6,0.85)'; g.lineWidth = 0.8 * u; g.beginPath(); g.moveTo(mx - mw * 1.08, my - 0.5 * u); g.quadraticCurveTo(mx, my + 1.3 * u, mx + mw * 1.08, my - 0.7 * u); g.stroke();
    if (o.age) { g.strokeStyle = 'rgba(40,15,8,0.35)'; g.lineWidth = 0.7 * u; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(s * 11), Y(-0.28)); g.quadraticCurveTo(X(s * 20), Y(-0.42), X(s * 20), Y(-0.6)); g.stroke(); } for (const t of [0.42, 0.52]) { g.beginPath(); g.moveTo(X(-22), Y(t)); g.quadraticCurveTo(X(0), Y(t + 0.03), X(22), Y(t)); g.stroke(); } }
    if (o.hairStyle !== 'none') { g.fillStyle = hex(o.hair, 0.8); g.globalAlpha = 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, Y(-0.35)); g.lineTo(X(104), Y(-0.3)); g.lineTo(X(82), Y(0.05)); g.lineTo(X(66), Y(0.45)); g.quadraticCurveTo(X(0), Y(0.76), X(-66), Y(0.45)); g.lineTo(X(-82), Y(0.05)); g.lineTo(X(-104), Y(-0.3)); g.lineTo(x, Y(-0.35)); g.fill(); g.globalAlpha = 1; }
    if (o.glasses) { g.strokeStyle = '#17110d'; g.lineWidth = 1.5 * u; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(X(s * 24), Y(0.0), 8.4 * u, 6.2 * u, 0, 0, 7); g.fillStyle = 'rgba(180,210,230,0.18)'; g.fill(); g.stroke(); g.beginPath(); g.moveTo(X(s * 24) + s * 8.4 * u, Y(0.02)); g.lineTo(X(s * 92), Y(0.05)); g.stroke(); } g.beginPath(); g.moveTo(X(-24) + 8.4 * u, Y(0.02)); g.lineTo(X(24) - 8.4 * u, Y(0.02)); g.stroke(); }
  });
  if (RAG) RAG.stitches(g, o, r, cell, U);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = size > 1000 ? 8 : 2; return t;
}

const X1 = V3(1, 0, 0), Y1 = V3(0, 1, 0), Z1 = V3(0, 0, 1);
export function makeSpec(o) {
  return { seed: 1, fem: false, skin: 0x9a6a48, hair: 0x17110d, hairStyle: 'short', hat: null, top: 0xd8602a, ink: ['#f4e9d0', '#1c1c1c'], print: null, pant: 0x39424f, shoe: 0xe8e4da, sole: 0xc79a5a, bag: 1, longSleeve: false,
    shoulder: 1, waist: 1, belly: 0, ...o };
}
function buildGeometry(o, q) {
  const RAG = STYLE.on ? STYLE.rag : null, G = new Loft(), S = n => Math.max(6, 2 * Math.round(n * q / 2)), f = o.fem, sh = (f ? 0.9 : 1) * o.shoulder, wd = o.waist * (f ? 0.93 : 1), bag = o.bag; G.rag = RAG;
  if (RAG) { RAG.outfit(G, o, q); RAG.head(G, o, S, q); return G.build(); }      // felt people are sewn by tailor.js and ragdoll.js
  const ring = (y, rx, rz, z = 0, p = 2, x = 0, rb = 0) => ({ c: V3(x, y, z), ax: X1, az: Z1, rx, rz, p, rb });
  const sx = 0.182 * sh, hx = 0.09;
  const torsoW = (i, x, y, z) => {
    const h = 1 - ss(0.96, 1.14, y), c = ss(1.12, 1.32, y), s = Math.max(0, 1 - h - c), th = y >= 0.93 ? 0 : 0.34 * ss(0.95, 0.8, y) * clamp(0.5 + z * 5);
    const side = clamp(Math.abs(x) / 0.17 - 0.62, 0, 0.35) * ss(1.2, 1.34, y) * (y < 1.41 ? 1 : 0);
    return [['hip', h * (1 - th)], [x > 0 ? 'thF' : 'thB', h * th], ['spine', s], ['chest', c * (1 - side)], [x > 0 ? 'uaF' : 'uaB', c * side]];
  };
  const b = o.belly, hem = o.hem || 0.815, T = [
    ring(hem + 0.03, 0.150 * wd, 0.105, 0, 2.3), ring(hem, 0.196 * wd, 0.140 + b * 0.5, b * 0.3, 2.4), ring(hem + 0.05, 0.193 * wd, 0.138 + b * 0.8, b * 0.4, 2.4), ring(0.95, 0.184 * wd, 0.130 + b, b * 0.5, 2.4), ring(1.05, (f ? 0.163 : 0.174) * wd, 0.126 + b, b * 0.5, 2.3),
    ring(1.15, (f ? 0.172 : 0.186) * wd, 0.130 + b * 0.7, 0.004 + b * 0.3, 2.3), ring(1.24, 0.193 * sh, f ? 0.144 : 0.137, f ? 0.014 : 0.008, 2.3, 0, 0.128), ring(1.32, 0.198 * sh, 0.132, 0.006, 2.3, 0, 0.13), ring(1.372, 0.193 * sh, 0.119, 0.0, 2.3), ring(1.405, 0.172 * sh, 0.105, -0.005, 2.2), ring(1.432, 0.130 * sh, 0.090, -0.006, 2.1), ring(1.45, 0.095 * sh, 0.080, -0.004), ring(1.462, 0.078, 0.073, -0.002), ring(1.47, 0.068, 0.064, 0), ring(1.45, 0.056, 0.054, 0)];
  const tv = T.map((_, i) => i === 0 ? 0 : clamp((T[i].c.y - hem) / (1.47 - hem)));
  if (o.ruana) {
    const RU = [ring(0.86, 0.30, 0.17, 0, 2.6), ring(0.83, 0.345, 0.215, 0.01, 2.7), ring(0.98, 0.33, 0.205, 0.01, 2.6), ring(1.15, 0.305, 0.185, 0.005, 2.5), ring(1.28, 0.275, 0.165, 0, 2.4), ring(1.37, 0.225, 0.14, -0.004, 2.2), ring(1.43, 0.15, 0.108, -0.006), ring(1.465, 0.09, 0.082, 0), ring(1.475, 0.072, 0.068, 0), ring(1.45, 0.056, 0.054, 0)];
    G.add(RU, S(26), 'extra', (i, x, y) => { const c = ss(1.0, 1.3, y); return [['spine', (1 - c) * 0.7], ['hip', (1 - c) * 0.3], ['chest', c]]; }, { v: i => i === 0 ? 0 : clamp((RU[i].c.y - 0.83) / 0.64) });
  } else G.add(T, S(26), 'tee', torsoW, { v: i => tv[i] });
  if (o.pack) G.add([ring(1.03, 0.105, 0.05, -0.185, 3), ring(1.06, 0.135, 0.075, -0.195, 4), ring(1.2, 0.14, 0.085, -0.2, 4), ring(1.36, 0.125, 0.07, -0.185, 3.4), ring(1.41, 0.08, 0.04, -0.17, 2.6)], S(18), 'extra', () => [['chest', 0.75], ['spine', 0.25]], { capLo: true, capHi: true });
  G.add([ring(0.775, 0.085, 0.085, 0, 2), ring(0.80, 0.150 * wd, 0.118, 0, 2.3), ring(0.85, 0.176 * wd * (f ? 1.06 : 1), 0.127, -0.004, 2.4), ring(0.92, 0.174 * wd * (f ? 1.04 : 1), 0.122 + b, -0.004 + b * 0.3, 2.4), ring(1.0, 0.160 * wd, 0.112 + b, 0, 2.3), ring(1.02, 0.12, 0.08, 0)], S(22), 'pelv',
    (i, x, y) => { const t = 0.45 * ss(0.9, 0.78, y) * clamp(Math.abs(x) / 0.1); return [['hip', 1 - t], [x > 0 ? 'thF' : 'thB', t]]; }, { capLo: true });
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'F' : 'B', lx = y => s * lerp(0.094, hx, y / 0.93), k = r => r * bag;
    const LG = [[0.055, 0.056, 0.07, 0], [0.026, k(0.080), k(0.100), 0.004], [0.05, k(0.084), k(0.103), 0.006], [0.085, k(0.077), k(0.092), 0], [0.125, k(0.083), k(0.093), 0], [0.17, k(0.076), k(0.085), -0.002], [0.27, k(0.077), k(0.086), -0.006], [0.38, k(0.078), k(0.088), -0.004], [0.46, k(0.081), k(0.09), 0.003], [0.52, k(0.083), k(0.094), 0.005], [0.62, 0.088 * (0.5 + bag / 2), 0.1, 0], [0.73, 0.093, 0.111, 0], [0.82, 0.092, 0.118, -0.002], [0.885, 0.08, 0.108, -0.002]].map(([y, rx, rz, z]) => ring(y, rx, rz, z, 2.2, lx(y)));
    G.add(LG, S(16), 'pant', (i, x, y) => { const kn = ss(0.42, 0.58, y), hp = 0.55 * ss(0.8, 0.92, y), ft = 0.35 * ss(0.09, 0.03, y); return [['sh' + nm, (1 - kn) * (1 - ft)], ['ft' + nm, (1 - kn) * ft], ['th' + nm, kn * (1 - hp)], ['hip', kn * hp]]; }, { v: i => clamp((LG[i].c.y - 0.026) / 0.86) });
    const fx = s * 0.094, foot = () => [['ft' + nm, 1]], K = 1.1;
    const SH = [[-0.082, 0.018, 0.05], [-0.075, 0.036, 0.074], [-0.05, 0.045, 0.1], [0, 0.047, 0.115], [0.035, 0.048, 0.104], [0.075, 0.05, 0.081], [0.115, 0.05, 0.064], [0.15, 0.044, 0.055], [0.175, 0.03, 0.047], [0.185, 0.012, 0.037]].map(([z, w, top]) => ({ c: V3(fx, (top + 0.012) / 2 * K, z * K), ax: V3(-1, 0, 0), az: Y1, rx: w * K, rz: (top - 0.012) / 2 * K, p: 2.5 }));
    G.add(SH, S(14), 'shoe', foot, { capLo: true, capHi: true });
    const so = (y, k) => ({ c: V3(fx, y, 0.048 * K), ax: X1, az: Z1, rx: 0.0545 * K * k, rz: 0.146 * K * k, p: 2.7, d: th => -0.09 * Math.max(0, -Math.cos(th)) - 0.05 * Math.abs(Math.sin(th)) * (Math.cos(th) < 0.2 ? 1 : 0) });
    G.add([so(0, 0.9), so(0.004, 1), so(0.028, 1.02), so(0.036, 0.97)], S(18), 'sole', foot, { capLo: true, capHi: true });
    const an = 0.42, d = V3(s * Math.sin(an), -Math.cos(an), 0), up = d.clone().negate(), axA = V3().crossVectors(up, Z1).normalize(), so0 = V3(s * sx, 1.352, 0), at = t => V3().copy(so0).addScaledVector(d, t);
    const rA = (t, rx, rz, p = 2, z = 0) => ({ c: at(t).addScaledVector(Z1, z), ax: axA, az: Z1, rx, rz, p }), UA = ARM[0], FA = ARM[1], WR = UA + FA;
    const armW = t => { const e = ss(UA - 0.06, UA + 0.06, t), h = ss(WR - 0.02, WR + 0.02, t), c = 0.75 * ss(0.05, -0.06, t); return [['chest', c], ['ua' + nm, (1 - e) * (1 - c)], ['fa' + nm, e * (1 - h)], ['hd' + nm, h]]; };
    const am = f ? 0.88 : 1;
    if (!o.ruana || true) {
      const FT = [[WR + 0.02, 0.027, 0.030], [WR - 0.03, 0.029, 0.033], [WR - 0.1, 0.036, 0.040], [WR - 0.18, 0.043, 0.046], [UA + 0.02, 0.043, 0.045], [UA - 0.04, 0.043, 0.047], [UA - 0.14, 0.047, 0.052]].map(([t, a, c]) => [t, a * am, c * am]);
      if (!o.longSleeve) G.add(FT.map(([t, a, c]) => rA(t, a, c)), S(12), 'arm', i => armW(FT[i][0]));
      const SL = o.longSleeve ? [[WR + 0.0, 0.030, 0.034], [WR + 0.012, 0.042, 0.047], [WR - 0.02, 0.046, 0.05], [WR - 0.05, 0.052, 0.057], [WR - 0.12, 0.054, 0.06], [UA + 0.06, 0.056, 0.063], [UA, 0.058, 0.066], [UA - 0.08, 0.061, 0.071], [0.1, 0.065, 0.078], [0.03, 0.064, 0.081], [-0.02, 0.054, 0.076], [-0.06, 0.036, 0.06], [-0.1, 0.012, 0.03]]
        : [[UA - 0.05, 0.05, 0.056], [UA - 0.035, 0.076, 0.085], [UA - 0.07, 0.077, 0.087], [0.13, 0.073, 0.086], [0.06, 0.067, 0.083], [0.01, 0.059, 0.079], [-0.03, 0.048, 0.07], [-0.065, 0.032, 0.054], [-0.1, 0.012, 0.03]];
      G.add(SL.map(([t, a, c]) => rA(t, a * (f ? 0.9 : 1), c * (f ? 0.92 : 1), 2.2)), S(16), 'slv', i => armW(SL[i][0]));
    }
    const HN = [[0.178, 0.006, 0.014, 0.034], [0.165, 0.011, 0.026, 0.028], [0.13, 0.0135, 0.036, 0.018], [0.09, 0.0155, 0.041, 0.007], [0.05, 0.0175, 0.040, 0.001], [0.015, 0.019, 0.031, 0], [-0.015, 0.02, 0.027, 0]];
    G.add(HN.map(([t, a, c, cu]) => { const m = rA(WR + t, a * am * 1.12, c * am * 1.05, 2.5, 0.004); m.c.addScaledVector(axA, -s * cu); return m; }), S(10), 'hand', i => i > 5 ? armW(WR + 0.005) : [['hd' + nm, 1]], { capLo: true });
    G.add([[0.125, 0.007, 0.062], [0.115, 0.011, 0.062], [0.085, 0.0135, 0.054], [0.05, 0.0145, 0.038], [0.025, 0.012, 0.018]].map(([t, a, z]) => { const m = rA(WR + t, a * am, a * am, 2, z); m.c.addScaledVector(axA, -s * 0.012); return m; }), S(8), 'hand', () => [['hd' + nm, 1]], { capLo: true });
  }
  G.add([ring(1.40, 0.064, 0.064, -0.006), ring(1.47, 0.054 * (f ? 0.9 : 1), 0.056, 0), ring(1.53, 0.052 * (f ? 0.88 : 1), 0.055, 0.004), ring(1.60, 0.055 * (f ? 0.9 : 1), 0.058, 0.006)], S(12), 'arm', (i, x, y) => { const c = 1 - ss(1.42, 1.5, y), h = ss(1.5, 1.58, y); return [['chest', c], ['neck', Math.max(0, 1 - c - h)], ['head', h]]; });
  const HC = V3(0, 1.638, 0.02), hs = o.headScale || 1.15, hw = () => [['head', 1]], on = p => p.add(HC), nh = S(28), rows = S(22), ts = Array.from({ length: rows }, (_, i) => -Math.cos(Math.PI * i / (rows - 1)));
  G.add(ts, nh, 'head', hw, { point: (i, th) => on(headPt(th, ts[i], 0, hs)), v: i => (ts[i] + 1) / 2, uMap: u => faceU((u - 0.5) * 2 * Math.PI), capLo: true });
  const HV = (x, y, z) => V3(x, y, z).multiplyScalar(hs).add(HC);
  { const NR = [[-0.36, 0.0055, 0.0868, 0.004], [-0.31, 0.0145, 0.0935, 0.012], [-0.24, 0.0115, 0.0965, 0.0135], [-0.12, 0.0075, 0.0925, 0.010], [0.02, 0.0062, 0.0865, 0.007], [0.14, 0.004, 0.0885, 0.004]];
    G.add(NR.map(([t, w, z, dz]) => ({ c: HV(0, t * HH, z - 0.005), ax: X1, az: Z1, rx: w * hs * (f ? 0.86 : 1), rz: dz * hs * (f ? 0.85 : 1), p: 2 })), S(10), 'head', hw, { v: i => (NR[i][0] + 1) / 2, uMap: u => 0.5 + (u - 0.5) * 0.12, capLo: true }); }
  for (const s of [1, -1]) G.add([[-0.028, 0.004, 0.008], [-0.02, 0.008, 0.014], [0.0, 0.009, 0.019], [0.018, 0.009, 0.019], [0.028, 0.004, 0.01]].map(([y, a, b]) => ({ c: HV(s * 0.0755, y, -0.006 - y * 0.15), ax: X1, az: Z1, rx: a * hs, rz: b * hs, p: 2 })), S(8), 'hand', hw, { capLo: true, capHi: true, v: () => 0.8 });
  const shell = (lo, inflate, cell2, n, v) => {
    const m = S(n); const tt = (i, th) => { const a = lo(th), k = Math.max(0, i - 1) / (m - 2); return lerp(a, 1, 1 - Math.pow(1 - k, 1.4)); };
    G.add(Array.from({ length: m }), nh, cell2, hw, { point: (i, th) => on(headPt(th, tt(i, th), i === 0 ? 0.0005 : inflate(th, tt(i, th), i / (m - 1)), hs)), v: v || (i => Math.max(0, i - 1) / (m - 2)) });
  };
  const r = rngOf((o.seed || 1) + 99), front = th => clamp((Math.cos(th) + 0.25) / 1.0), hl = (fr, sd, bk) => th => { const c = Math.cos(th); return c > 0 ? lerp(sd, fr, Math.pow(c, 0.7)) : lerp(sd, bk, Math.pow(-c, 0.6)); };
  const st = o.hairStyle, under = !!o.hat;
  if (st === 'short') shell(hl(0.6, 0.08, -0.52), (th, t) => under ? 0.005 : 0.008 + 0.012 * ss(0.2, 0.8, t) * (0.6 + 0.4 * front(th)), 'hair', 12);
  if (st === 'curly' || st === 'afro') { const k = st === 'afro' ? 0.05 : 0.026, bp = Array.from({ length: 90 }, () => [r() * 6.28, r() * 1.6 - 0.6, 0.5 + r()]); shell(hl(0.56, 0.16, -0.5), (th, t) => { let n = 0; for (const [a, b, w] of bp) { const d = Math.atan2(Math.sin(th - a), Math.cos(th - a)); n += w * Math.exp(-(d * d) / 0.035 - (t - b) ** 2 / 0.018); } return (under ? 0.012 : k) * (0.72 + 0.4 * Math.min(1.3, n)); }, 'hair', 14); }
  if (st === 'long' || st === 'bun' || st === 'braids') {
    shell(hl(0.62, 0.02, -0.62), (th, t) => under ? 0.007 : 0.012 + 0.008 * ss(0, 0.7, t), 'hair', 12);
    if (st === 'long') { const LR = [[-0.245, 0.055, 0.016, -0.075], [-0.235, 0.072, 0.03, -0.072], [-0.16, 0.086, 0.04, -0.066], [-0.08, 0.092, 0.046, -0.055], [0.0, 0.09, 0.05, -0.046], [0.05, 0.075, 0.045, -0.04]]; G.add(LR.map(([y, a, b, z]) => ({ c: HV(0, y, z), ax: X1, az: Z1, rx: a, rz: b, p: 2.4, d: th => 0.05 * Math.sin(th * 9 + y * 20) })), S(20), 'hair', (i, x, y) => { const h = ss(1.46, 1.56, y); return [['head', 0.35 + 0.65 * h], ['chest', 0.65 * (1 - h)]]; }, { capLo: true }); }
    if (st === 'bun') G.add([-0.04, -0.03, 0, 0.03, 0.04].map((y, i) => ({ c: HV(0, 0.085 + y, -0.085), ax: X1, az: Z1, rx: [0.012, 0.034, 0.044, 0.034, 0.012][i], rz: [0.012, 0.034, 0.044, 0.034, 0.012][i] })), S(12), 'hair', hw, { capLo: true, capHi: true });
    if (st === 'braids') for (const s of [1, -1]) { const BR = Array.from({ length: 12 }, (_, i) => i); G.add(BR.map(i => { const k = i / 11; return { c: HV(s * lerp(0.088, 0.07, k), lerp(-0.27, -0.05, k), lerp(0.055, -0.03, k)), ax: X1, az: Z1, rx: (0.012 + 0.005 * (i % 2)) * (i ? 1 : 0.4), rz: (0.012 + 0.005 * (i % 2)) * (i ? 1 : 0.4) }; }), S(8), 'hair', (i, x, y) => { const h = ss(1.42, 1.56, y); return [['head', 0.25 + 0.75 * h], ['chest', 0.75 * (1 - h)]]; }, { capLo: true }); }
  }
  if (o.hat === 'beanie') shell(hl(0.4, 0.14, -0.12), (th, t, k) => 0.017 + (k < 0.26 ? 0.0055 : 0) + 0.02 * ss(0.75, 1, t), 'hat', 16, i => clamp(i / 15));
  if (o.hat === 'cap' || o.hat === 'sombrero' || o.hat === 'bucket') {
    shell(hl(0.42, 0.3, 0.1), (th, t) => 0.013 + (o.hat === 'sombrero' ? 0.03 : 0.012) * ss(0.5, 1, t), 'hat', 12);
    const back = o.capBack ? -1 : 1, wide = o.hat === 'sombrero' ? 0.082 : o.hat === 'bucket' ? 0.045 : 0;
    const base = th => headPt(th, hl(0.42, 0.3, 0.1)(th), 0.011, hs);
    const br = (k, dy) => th => {      // the brim: out from the hat's lower edge
      const p = base(th), dir = V3(Math.sin(th), 0, Math.cos(th)); let w = wide;
      if (o.hat === 'cap') { const c = Math.cos(th) * back; w = 0.082 * ss(0.35, 0.8, c); }
      p.addScaledVector(dir, w * k * hs); p.y += dy - (o.hat === 'cap' ? 0.022 * k * (back < 0 ? 0.6 : 1) * (0.4 + Math.abs(Math.sin(th))) * (w > 0.004 ? 1 : 0) : o.hat === 'bucket' ? 0.035 * k : 0.012 * k * Math.cos(2 * th)); return on(p);
    };
    const B2 = [br(0, -0.004), br(1, -0.004), br(1.02, 0.001), br(1, 0.005), br(0, 0.007)];
    G.add(B2, nh * 1, 'plain', hw, { point: (i, th) => B2[i](th) });
  }
  return G.build();
}

export const FACE = { eyeF: V3(0.0355, 0.0112, 0.0622), eyeB: V3(-0.0355, 0.0112, 0.0622), jaw: V3(0, 0.0, 0.004), brow: V3(0, 0.034, 0.045), tuft: V3(0, 0.10, -0.01) }, EU = new THREE.Euler();
const cR = V3(), cU = V3(), cF = V3(), MM = new THREE.Matrix4(), QQ = new THREE.Quaternion(), QH = new THREE.Quaternion(), tA = V3(), tB = V3();
function basis(m, pos, y, zHint) {   // Y along the bone, Z as close as it can be to the hint
  cU.copy(y).normalize(); cF.copy(zHint).addScaledVector(cU, -zHint.dot(cU)); if (cF.lengthSq() < 1e-6) cF.set(0.01, 0, 1).addScaledVector(cU, -cU.z); cF.normalize(); cR.crossVectors(cU, cF);
  return m.makeBasis(cR, cU, cF).setPosition(pos);
}
export const RIM = { uRim: { value: 0.34 }, uRimC: { value: new THREE.Color(1.0, 0.92, 0.78) } };
const lU = new THREE.Vector3(), lD = new THREE.Vector3(), lQ = new THREE.Quaternion(), lM = new THREE.Matrix4();
function onward(m, up, pos, y, tw) {
  const e = up.elements; lU.set(e[4], e[5], e[6]); lD.copy(y).normalize(); m.multiplyMatrices(lM.makeRotationFromQuaternion(lQ.setFromUnitVectors(lU, lD)), up); if (tw) m.multiply(lM.makeRotationY(tw)); return m.setPosition(pos);
}
function hinge(m, up, pos, y, tw) {
  const e = up.elements; cU.copy(y).normalize(); cR.set(e[0], e[1], e[2]).addScaledVector(cU, -(e[0] * cU.x + e[1] * cU.y + e[2] * cU.z)).normalize(); cF.crossVectors(cR, cU); m.makeBasis(cR, cU, cF); if (tw) m.multiply(lM.makeRotationY(tw)); return m.setPosition(pos);
}
const DN = { F: V3(Math.sin(0.42), -Math.cos(0.42), 0), B: V3(-Math.sin(0.42), -Math.cos(0.42), 0) }, IQ = new THREE.Quaternion(), RA = {}, qC = new THREE.Quaternion(), qT = new THREE.Quaternion(), qS = new THREE.Quaternion(), sP = V3(), sE = V3(), sU = V3(), sH = V3(), sX = V3();
export const SHOULDER = { on: true, hang: 0.018, drop: 0.006, up: 0.05, in: 0.026, fw: 0.034, bk: 0.02, pull: 0.1, pullOut: 0.012, pullFw: 0.03 };
for (const n of ['F', 'B']) RA[n] = new THREE.Quaternion().setFromRotationMatrix(basis(new THREE.Matrix4(), V3(), DN[n], V3(0, 0, 1))).invert();
function shoulder(J, n, side, sx, chest) {      // sP: where the joint is now, sE: the elbow
  qC.copy(chest).invert(); sP.copy(J['s' + n]); sE.copy(J['e' + n]); if (!SHOULDER.on) return; const S = SHOULDER, o = sX.subVectors(sP, J.chest).applyQuaternion(qC), u = sU.subVectors(sE, sP).normalize().applyQuaternion(qC), a = Math.acos(clamp(-u.y, -1, 1));
  const up = Math.max(0, S.up * ss(0.85, 2.5, a) - Math.max(0, o.y + 0.098)), inn = Math.max(0, S.in * ss(1.3, 2.6, a) - Math.max(0, sx - side * o.x)), f = u.z > 0 ? S.fw * u.z * u.z : -S.bk * u.z * u.z, fw = Math.abs(o.z) > Math.abs(f) ? 0 : f - o.z, h0 = 1 - ss(0.45, 1.15, a); if (up + inn + h0 + Math.abs(fw) < 1e-5) return;      // h0: an arm that hangs, hangs from under the shoulder, not out beside it
  sX.set(-side * (inn + S.hang * h0), up - S.drop * h0, fw).applyQuaternion(chest); sH.copy(J['a' + n]); const l1 = sE.distanceTo(sP), l2 = sE.distanceTo(sH), k = sU.subVectors(sH, sP).normalize(), h = sE.clone().sub(sP); h.addScaledVector(k, -h.dot(k)); const w = ss(0.006, 0.035, h.length());
  sP.add(sX); sE.addScaledVector(sX, 0.5); if (w > 0) { ik(sP, sH, l1, l2, h.normalize(), kM); sE.lerp(kM, w); }
}
const kM = V3();
function longHead(o) {
  const g = new THREE.Group(), skin = new THREE.MeshStandardMaterial({ color: o.skin, roughness: 0.62 }), hair = new THREE.MeshStandardMaterial({ color: o.hair, roughness: 0.7 }); g.position.set(0, 0.118, 0.004);
  const top = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14).scale(0.08, 0.262, 0.094), skin); top.castShadow = true; g.add(top); for (let i = 0; i < 5; i++) { const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0.004, 0.05, 0.01], [0.02, 0.07, 0.035], [0.05, 0.066, 0.05]].map(v => new THREE.Vector3(...v))), m = new THREE.Mesh(new THREE.TubeGeometry(c, 8, 0.0035, 5), hair); m.position.set((i - 2) * 0.022, 0.246 - Math.abs(i - 2) * 0.008, 0.01 - i % 2 * 0.02); m.rotation.y = i * 0.3; g.add(m); }
  return g;
}
export class Body {
  constructor(spec, { quality = 1, sheet = 1024, height = 1, shells = 0 } = {}) {
    this.o = makeSpec(spec); this.root = new THREE.Group(); this.quality = quality; this.sheet = sheet;
    this.bones = BN.map(n => { const b = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = false; this.root.add(b); return b; });
    const J = this.J = {}; for (const k of ['hip', 'chest', 'head', 'sF', 'eF', 'aF', 'sB', 'eB', 'aB', 'hF', 'kF', 'fF', 'hB', 'kB', 'fB', 'sideways', 'armF', 'armB', 'legF', 'legB']) J[k] = V3();
    for (const k of ['hipQ', 'headQ', 'ftF', 'ftB']) J[k] = new THREE.Quaternion();
    this.F = { jaw: 0, lid: 0.12, mood: 0, gx: 0, gy: 0, brow: 0, tx: 0, tz: 0, wF: [0, 0], wB: [0, 0], hF: [0, 0, 0, 0, 0, 0], hB: [0, 0, 0, 0, 0, 0] };      // the face and what dangles: jaw, eyelids, gaze, brow, tuft, wrists; hF, hB: how far each finger is bent
    J.palmF = 0; J.palmB = 0;            // extra twist of each hand
    J.twF = J.twB = J.tkF = J.tkB = 0;
    this.bindPose();
    this.skel = new THREE.Skeleton(this.bones, this.bones.map(b => b.matrix.clone().invert()));
    this.mat = new THREE.MeshStandardMaterial({ roughness: 0.86 });
    this.mat.onBeforeCompile = s => { s.uniforms.uRim = RIM.uRim; s.uniforms.uRimC = RIM.uRimC;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRim; uniform vec3 uRimC;')
        .replace('#include <opaque_fragment>', 'float rimK = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);\noutgoingLight += rimK * uRim * uRimC * (0.25 + 0.75 * diffuseColor.rgb) * (0.35 + 0.65 * clamp(normal.y * 0.6 + 0.5, 0.0, 1.0));\n#include <opaque_fragment>'); };
    this.mat.userData.body = true; this.plain = this.mat; this.shells = shells;
    this.mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), this.mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.mesh.bind(this.skel, new THREE.Matrix4()); this.root.add(this.mesh); this.root.scale.setScalar(height);
    this.dress(spec);
  }
  dress(spec) {
    this.o = makeSpec(spec); if (this.mesh.geometry) this.mesh.geometry.dispose(); if (this.mat.map) { this.mat.map.dispose(); this.mat.map = null; }
    this.headK = 1; this.bindPose(); this.skel.boneInverses.forEach((m, i) => m.copy(this.bones[i].matrix).invert());      // the resting pose depends on the build
    const rag = STYLE.on && STYLE.rag; this.rag = !!rag; if (rag) { rag.prep(this.o); this.F.hF = rag.GRIP.relax.slice(); this.F.hB = rag.GRIP.relax.slice(); this.headK = rag.HEAD; } if (rag && !this.felt) this.felt = rag.material(this.shells); this.mat = this.mesh.material = rag ? this.felt.skin : this.plain;
    const g = this.mesh.geometry = buildGeometry(this.o, this.quality); this.mesh.boundingSphere = g.boundingSphere.clone(); this.mesh.boundingBox = g.boundingBox.clone();
    this.mat.map = paintSheet(this.o, this.sheet); this.mat.needsUpdate = true;
    if (this.long) { this.long.parent.remove(this.long); this.long = null; } if (spec.forehead) { this.long = longHead(this.o); this.bones[BI.head].add(this.long); }
    if (this.fuzz) { this.root.remove(this.fuzz); this.fuzz.geometry.dispose(); this.fuzz = null; }
    if (rag && this.shells) { const f = this.fuzz = new THREE.SkinnedMesh(rag.shellGeometry(g, this.shells), this.felt.fuzz); this.felt.fuzz.map = this.mat.map; this.felt.fuzz.needsUpdate = true; f.receiveShadow = true; f.boundingSphere = this.mesh.boundingSphere; f.boundingBox = this.mesh.boundingBox; f.bind(this.skel, new THREE.Matrix4()); this.root.add(f); }
  }
  get alive() { return this.rag || !!this.model; }      // has a face and fingers that move
  get shoulder() { return 0.182 * (this.o.fem ? 0.9 : 1) * this.o.shoulder; }
  bindPose() { const on = SHOULDER.on; SHOULDER.on = false; this.rest(); this.write(); SHOULDER.on = on; }
  rest() {
    const J = this.J, sx = this.shoulder, an = 0.42;
    J.hip.set(0, 0.95, 0); J.chest.set(0, 1.45, 0); J.head.set(0, 1.638, 0.02); J.sideways.set(1, 0, 0);
    for (const [s, n] of [[1, 'F'], [-1, 'B']]) {
      J['s' + n].set(s * sx, 1.352, 0); J['e' + n].set(s * (sx + Math.sin(an) * ARM[0]), 1.352 - Math.cos(an) * ARM[0], 0); J['a' + n].set(s * (sx + Math.sin(an) * (ARM[0] + ARM[1])), 1.352 - Math.cos(an) * (ARM[0] + ARM[1]), 0);
      J['h' + n].set(s * 0.09, 0.93, 0); J['k' + n].set(s * 0.092, 0.5, 0); J['f' + n].set(s * 0.094, 0.05, 0); J['arm' + n].set(0, 0, 1); J['leg' + n].set(0, 0, 1); J['ft' + n].identity();
    }
    J.hipQ.identity(); J.headQ.identity(); Object.assign(this.F, { jaw: 0, lid: 0, mood: 0, gx: 0, gy: 0, brow: 0, tx: 0, tz: 0, wF: [0, 0], wB: [0, 0], hF: [0, 0, 0, 0, 0, 0], hB: [0, 0, 0, 0, 0, 0] });
  }
  write() {                           // joints -> bone matrices
    const J = this.J, B = this.bones, m = n => B[BI[n]].matrix;
    m('hip').compose(J.hip, J.hipQ, tB.set(1, 1, 1));
    tA.subVectors(J.chest, J.hip); const f = V3().crossVectors(J.sideways, tA).normalize(); basis(m('chest'), J.chest, tA, f); if (J.wrF && J.chR) m('chest').multiply(MM.makeRotationFromQuaternion(J.chR)).setPosition(J.chest);
    QQ.setFromRotationMatrix(m('chest')); QH.copy(J.hipQ).slerp(QQ, 0.5); m('spine').compose(tA.addVectors(J.hip, J.chest).multiplyScalar(0.5), QH, tB.set(1, 1, 1));
    tA.subVectors(J.head, J.chest); const hz = V3(0, 0, 1).applyQuaternion(J.headQ).add(f); basis(m('neck'), J.chest, tA, hz);
    m('head').compose((this.headK || 1) !== 1 ? tA.set(0, -0.020, 0.004).applyQuaternion(J.headQ).add(J.head) : J.head, J.headQ, tB.setScalar(this.headK || 1));
    for (const n of ['F', 'B']) {
      const z = J['arm' + n], own = J['wr' + n]; shoulder(J, n, n === 'F' ? 1 : -1, this.shoulder, QQ); basis(m('ua' + n), sP, tA.subVectors(sE, sP), z);
      qT.setFromRotationMatrix(m('ua' + n)).multiply(RA[n]).premultiply(qC); qS.setFromUnitVectors(DN[n], tB.subVectors(sE, sP).normalize().applyQuaternion(qC)); qT.premultiply(QH.copy(qS).invert()); qS.slerp(IQ, 0.5); qS.multiply(qT.slerp(IQ, 0.75)).premultiply(QQ); m('cl' + n).compose(sP, qS, tB.set(1, 1, 1)); { const u = tB.subVectors(sE, sP).normalize().applyQuaternion(qC), w = SHOULDER.on ? ss(0.6, 2.2, Math.acos(clamp(-u.y, -1, 1))) : 0, sd = n === 'F' ? 1 : -1; m('ax' + n).compose(tA.set(sd * (this.shoulder + SHOULDER.pullOut * w), -0.098 + SHOULDER.pull * w, SHOULDER.on ? SHOULDER.pullFw * u.z * Math.abs(u.z) : 0).applyQuaternion(QQ).add(J.chest), QQ, tB.set(1, 1, 1)); }
      onward(m('fa' + n), m('ua' + n), sE, tA.subVectors(J['a' + n], sE), own ? J['tw' + n] : 0);
      const hd = m('hd' + n); hd.copy(m('fa' + n)); const pw = J['palm' + n]; if (pw) hd.multiply(MM.makeRotationY(pw)); if (J['wr' + n]) hd.multiply(MM.makeRotationFromQuaternion(J['wr' + n])); hd.setPosition(J['a' + n]);
      const lz = J['leg' + n]; basis(m('th' + n), J['h' + n], tA.subVectors(J['k' + n], J['h' + n]), lz); hinge(m('sh' + n), m('th' + n), J['k' + n], tA.subVectors(J['f' + n], J['k' + n]), own ? J['tk' + n] : 0);
      m('ft' + n).compose(J['f' + n], J['ft' + n], tB.set(1, 1, 1));
    }
    if (this.rag || this.model || !this.faceSet) {          // jaw, eyes, lids, brow and tuft hang from the head
      this.faceSet = true; const F = this.F, FC = this.face || FACE, H = m('head'), at = (n, p, x, y = 0, z = 0) => { QQ.setFromEuler(EU.set(x, y, z)); m(n).multiplyMatrices(H, MM.compose(p, QQ, tB.set(1, 1, 1))); };
      at('jaw', FC.jaw, F.jaw); at('brow', FC.brow, -F.brow * 0.16, 0, 0); at('tuft', FC.tuft, F.tx, 0, F.tz);
      for (const [n, s] of [['F', 1], ['B', -1]]) { at('eye' + n, FC['eye' + n], F.gy, F.gx, 0); at('lid' + n, FC['eye' + n], F.lid - (this.lidBase || 0), 0, -s * F.mood); }
      for (const n of ['F', 'B']) { const w = F['w' + n]; if (w[0] || w[1]) { const hd = m('hd' + n), p = V3().setFromMatrixPosition(hd); hd.multiply(MM.makeRotationFromEuler(EU.set(w[0], 0, w[1]))).setPosition(p); } }
      if (STYLE.rag) for (const [n, s] of [['F', 1], ['B', -1]]) STYLE.rag.writeFingers(k => m(k + n), s, m('hd' + n), F['h' + n], STYLE.rag.handK(this.o));
    }
    for (const b of B) b.matrixWorldNeedsUpdate = true;
  }
}

const kA = V3(), kB = V3();
export function ik(root, target, l1, l2, hint, mid) {
  kA.subVectors(target, root); let d = kA.length(); const mx = (l1 + l2) * 0.999;
  if (d > mx) { kA.multiplyScalar(mx / d); target.copy(root).add(kA); d = mx; }
  if (d < 1e-4) { mid.copy(root).addScaledVector(hint, l1); return; }
  kA.divideScalar(d);
  const a = clamp((l1 * l1 - l2 * l2 + d * d) / (2 * d), -l1, l1), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  kB.copy(hint).addScaledVector(kA, -hint.dot(kA)); if (kB.lengthSq() < 1e-8) kB.set(0, 0, 1); kB.normalize();
  mid.copy(root).addScaledVector(kA, a).addScaledVector(kB, h);
}

const BOARDS = new Set(); let boardParts = null;
export function dressBoards(parts) { boardParts = parts; for (const g of BOARDS) g.userData.dress(parts); }
export function makeBoard(o = {}) {
  const g = new THREE.Group(), L = 0.41, W = 0.105, nx = 26, nz = 6, top = [], P = [], U = [], I = [];
  const half = x => { const a = Math.abs(x), k = L - W; return a < k ? W : Math.sqrt(Math.max(0, W * W - (a - k) ** 2)) * 1.0; };
  const lift = (x, z) => { const k = Math.max(0, Math.abs(x) - 0.225); return k * k * 1.15 + k * 0.1 + 0.42 * z * z; };
  const xs = Array.from({ length: nx + 1 }, (_, i) => -L * Math.cos(Math.PI * i / nx * 1) ); xs[0] = -L; xs[nx] = L;
  const TH = 0.013, Y0 = 0.082;
  for (const side of [1, -1]) {        // deck top, then underside
    const base = P.length / 3;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = xs[i], z = (j / nz * 2 - 1) * Math.max(0.0005, half(x)); P.push(x, Y0 + lift(x, z) + (side > 0 ? TH : 0), z); U.push((x / L + 1) / 2, side > 0 ? 0.5 + (z / W) * 0.24 + 0.0 : 0.0 + 0.125 + (-z / W) * 0.12); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = base + i * (nz + 1) + j, b = a + nz + 1; side > 0 ? I.push(a, a + 1, b + 1, a, b + 1, b) : I.push(a, b + 1, a + 1, a, b, b + 1); }
  }
  { const base = P.length / 3, loop = []; for (let i = 0; i <= nx; i++) loop.push([xs[i], Math.max(0.0005, half(xs[i]))]); for (let i = nx; i >= 0; i--) loop.push([xs[i], -Math.max(0.0005, half(xs[i]))]);
    loop.push(loop[0]); loop.forEach(([x, z], i) => { for (const k of [0, 1]) { P.push(x, Y0 + lift(x, z) + k * TH, z); U.push(i / loop.length * 6 % 1, 0.8 + k * 0.18); } if (i) { const a = base + (i - 1) * 2; I.push(a, a + 2, a + 3, a, a + 3, a + 1); } }); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals();
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const c = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.userData.live = true; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.wrapS = THREE.RepeatWrapping;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), deck = new THREE.Mesh(geo, mat); g.add(deck);
  const metal = new THREE.MeshStandardMaterial({ color: 0xc3c7cc, roughness: 0.35, metalness: 0.65 }), wheel = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.45 }), core = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5 });
  const add = (gg, m, x, y, z, rx = 0, rz = 0) => { const q = new THREE.Mesh(gg, m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); g.add(q); return q; };
  const wg = new THREE.LatheGeometry([[0.008, -0.017], [0.022, -0.017], [0.0265, -0.012], [0.027, 0], [0.0265, 0.012], [0.022, 0.017], [0.008, 0.017]].map(([a, b]) => new THREE.Vector2(a, b)), 16), wheels = [];
  for (const s of [1, -1]) {
    add(new THREE.BoxGeometry(0.075, 0.008, 0.052), metal, s * 0.19, Y0 - 0.004, 0); add(new THREE.CylinderGeometry(0.011, 0.016, 0.03, 8), core, s * 0.185, Y0 - 0.02, 0, 0, s * 0.35);
    const hg = new THREE.CylinderGeometry(0.0095, 0.0095, 0.125, 8); add(hg, metal, s * 0.19, 0.036, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.2, 6), metal, s * 0.19, 0.029, 0, Math.PI / 2);
    for (const z of [0.081, -0.081]) { const w = add(wg, wheel, s * 0.19, 0.028, z, Math.PI / 2); wheels.push(w); add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.036, 8), core, s * 0.19, 0.028, z, Math.PI / 2); }
  }
  g.userData = { wheels, wheel, paint(o2, art) {
    c.fillStyle = '#17181a'; c.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.13})`; c.fillRect(Math.random() * 1024, 256 + Math.random() * 512, 1.5, 1.5); }
    c.fillStyle = 'rgba(200,190,170,0.10)'; for (const x of [250, 760]) { c.beginPath(); c.ellipse(x, 512, 90, 70, 0, 0, 7); c.fill(); }
    ['#d8a868', o2.ply || '#c8291f', '#e8c48a', '#a86a38', '#e0b478', '#8a5430'].forEach((k, i) => { c.fillStyle = k; c.fillRect(0, 16 + i * 32, 1024, 32); });
    c.save(); c.beginPath(); c.rect(0, 768, 1024, 256); c.clip(); c.translate(0, 768); art ? art(c, 1024, 256) : (c.fillStyle = o2.deck || '#2b6fd6', c.fillRect(0, 0, 1024, 256)); c.restore();
    wheel.color.set(o2.wheel || 0xf2efe6); tex.needsUpdate = true; } };
  g.traverse(q => { if (q.isMesh) q.castShadow = q.receiveShadow = true; });
  const own = [...g.children], ownWheels = wheels, paintOwn = g.userData.paint; let last = [{}, null], look = null;
  g.userData.paint = (o2, art) => { last = [o2, art]; paintOwn(o2, art); if (look) look.paint(o2, art); };
  g.userData.dress = parts => {
    if (look) { g.remove(look.g); look.tex.dispose(); look = null; } const ok = parts && parts.deck && parts.truck && parts.wheel; for (const q of own) q.visible = !ok; g.userData.wheels = ownWheels; if (!ok) return;
    const G = new THREE.Group(), DY = 0.0833, LONG = (DY - 0.027) / 0.047, cv2 = document.createElement('canvas'); cv2.width = 1024; cv2.height = 256; const c2 = cv2.getContext('2d'), t2 = new THREE.CanvasTexture(cv2); t2.userData.live = true; t2.colorSpace = THREE.SRGBColorSpace; t2.flipY = false; t2.anisotropy = 8;      // the deck sits as high as ours, so the feet fit: the trucks are a little taller
    const deck2 = parts.deck.clone(true); deck2.position.set(0, DY, 0); G.add(deck2); deck2.traverse(q => { if (q.isMesh && q.material.name === 'art') { q.material = q.material.clone(); q.material.userData = { body: true }; q.material.map = t2; q.material.normalMap = null; q.material.needsUpdate = true; } });
    const W2 = []; for (const s of [1, -1]) { const k = parts.truck.clone(true); k.position.set(s * 0.211, DY, 0); k.rotation.y = s > 0 ? 0 : Math.PI; k.scale.y = LONG; G.add(k); for (const z of [0.08, -0.08]) { const w = new THREE.Group(), q = parts.wheel.clone(true); q.rotation.x = -Math.PI / 2; w.rotation.x = Math.PI / 2; w.position.set(s * 0.211, 0.027, z); w.add(q); G.add(w); W2.push(w); } }
    G.traverse(q => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); g.add(G); g.userData.wheels = W2;
    look = { g: G, tex: t2, paint(o2, art) { c2.clearRect(0, 0, 1024, 256); if (art) art(c2, 1024, 256); else { c2.fillStyle = o2.deck || '#2b6fd6'; c2.fillRect(0, 0, 1024, 256); } for (let i = 0; i < 46; i++) { const x = Math.random() * 1024, y = Math.random() * 256; c2.strokeStyle = `rgba(${Math.random() < 0.5 ? '225,205,170' : '40,30,24'},${0.12 + Math.random() * 0.3})`; c2.lineWidth = 0.6 + Math.random() * 2; c2.beginPath(); c2.moveTo(x, y); c2.lineTo(x + (Math.random() - 0.5) * 190, y + (Math.random() - 0.5) * 16); c2.stroke(); } t2.needsUpdate = true; } };      // the picture, with the scratches of every rail
    look.paint(...last); };
  BOARDS.add(g); if (boardParts) g.userData.dress(boardParts);
  return g;
}
