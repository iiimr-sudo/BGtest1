import * as THREE from 'three';
const MAX = 900;
function sheet() {      // left half: a dry roller stripe that repeats; right half: four splats of our own (a splash, a sun, a hand, a frog's foot)
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#fff'; g.fillRect(0, 10, 256, 236); g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 240; i++) { const y = r() * 256, e = Math.abs(y - 128) / 128; g.globalAlpha = 0.25 + 0.75 * e * r(); g.fillRect(-10, y, 280, 0.6 + 3.2 * e * r()); }
  for (let i = 0; i < 90; i++) { const y = r() < 0.5 ? r() * 26 : 256 - r() * 26; g.globalAlpha = 1; g.beginPath(); g.ellipse(r() * 256, y, 6 + r() * 16, 2 + r() * 7, 0, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round';
  const at = (i, f) => { g.save(); g.beginPath(); g.rect(256 + (i % 2) * 128, (i >> 1) * 128, 128, 128); g.clip(); g.translate(320 + (i % 2) * 128, 64 + (i >> 1) * 128); f(); for (let k = 0; k < 14; k++) { const a = r() * 6.3, d = 40 + r() * 18; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 1 + r() * 3.4, 0, 7); g.fill(); } g.restore(); };
  at(0, () => { g.beginPath(); for (let k = 0; k <= 22; k++) { const a = k / 22 * 6.283, d = (k % 2 ? 24 : 40 + 12 * Math.sin(k * 5.1)); g.quadraticCurveTo(Math.cos(a - 0.14) * 22, Math.sin(a - 0.14) * 22, Math.cos(a) * d, Math.sin(a) * d); } g.fill(); });
  at(1, () => { g.beginPath(); g.arc(0, 0, 20, 0, 7); g.fill(); g.lineWidth = 8; for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * 29, Math.sin(a) * 29); g.lineTo(Math.cos(a) * (42 + 6 * (k % 2)), Math.sin(a) * (42 + 6 * (k % 2))); g.stroke(); } });
  at(2, () => { g.beginPath(); g.ellipse(0, 18, 21, 23, 0, 0, 7); g.fill(); g.lineWidth = 10.5; for (const [a, l] of [[-2.02, 44], [-1.72, 52], [-1.42, 51], [-1.13, 42], [-0.32, 38]]) { g.beginPath(); g.moveTo(Math.cos(a) * 16, 16 + Math.sin(a) * 16); g.lineTo(Math.cos(a) * l, 16 + Math.sin(a) * l); g.stroke(); } });
  at(3, () => { g.beginPath(); g.ellipse(0, 22, 16, 14, 0, 0, 7); g.fill(); g.lineWidth = 6; for (const a of [-2.5, -1.9, -1.25, -0.65]) { const x = Math.cos(a) * 46, y = 20 + Math.sin(a) * 52; g.beginPath(); g.moveTo(0, 18); g.lineTo(x, y); g.stroke(); g.beginPath(); g.arc(x, y, 7.5, 0, 7); g.fill(); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export class WallPaint {
  constructor() {
    const g = this.g = new THREE.BufferGeometry(), dyn = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(MAX * 4 * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.P = dyn('position', 3); this.N = dyn('normal', 3); this.U = dyn('uv', 2); this.C = dyn('color', 4); const I = new Uint16Array(MAX * 6); for (let i = 0; i < MAX; i++) I.set([0, 1, 2, 0, 2, 3].map(k => i * 4 + k), i * 6); g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = this.mat = new THREE.MeshStandardMaterial({ map: sheet(), vertexColors: true, transparent: true, depthWrite: false, roughness: 0.42, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 3; this.i = 0; this.u = 0; this.drips = []; this.c = new THREE.Color(); this.age = new Uint32Array(MAX); this.n = 0;      // age: which patch it is, for whoever moves one (gate.js)
  }
  quad(q, n, uv, col, al, at = this.i) {
    if (at === this.i) { this.i = (this.i + 1) % MAX; this.age[at] = ++this.n; } this.c.set(col); for (let k = 0; k < 4; k++) { const j = at * 4 + k; this.P.setXYZ(j, q[k][0] + n[0] * 0.035, q[k][2], -(q[k][1] + n[1] * 0.035)); this.N.setXYZ(j, n[0], 0, -n[1]); this.U.setXY(j, uv[k][0], uv[k][1]); this.C.setXYZW(j, this.c.r, this.c.g, this.c.b, al); }
    this.P.needsUpdate = this.N.needsUpdate = this.U.needsUpdate = this.C.needsUpdate = true; return at;
  }
  line(a, b, n, col, w = 0.13) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (l < 0.02 || l > 3) return; const u0 = this.u, u1 = u0 + l * 0.32, e = 0.004, U = u => e + (0.5 - 2 * e) * (u % 1); this.u = u1; if (Math.floor(u1) !== Math.floor(u0)) this.u = Math.floor(u1);
    this.quad([[a[0], a[1], a[2] - w], [b[0], b[1], b[2] - w], [b[0], b[1], b[2] + w], [a[0], a[1], a[2] + w]], n, [[U(u0), 0], [U(u0 + l * 0.32 > Math.floor(u0) + 1 ? Math.floor(u0) + 0.999 : u1), 0], [U(u0 + l * 0.32 > Math.floor(u0) + 1 ? Math.floor(u0) + 0.999 : u1), 1], [U(u0), 1]], col, 0.94);
    if (Math.random() < l * 1.5) this.drips.push({ p: [b[0], b[1], b[2] - w * 0.8], n, col, l: 0, L: 0.1 + Math.random() * 0.5, w: 0.008 + Math.random() * 0.012, i: -1 });
  }
  splat(p, n, col, size = 0.62) {
    const k = (Math.random() * 4) | 0, u = 0.5 + (k % 2) * 0.25, v = 1 - (k >> 1) * 0.5, t = [-n[1], n[0]], a = (Math.random() - 0.5) * 0.5, c = Math.cos(a) * size, s = Math.sin(a) * size, P = (x, y) => [p[0] + t[0] * x, p[1] + t[1] * x, p[2] + y];
    this.quad([P(-c + s, -s - c), P(c + s, s - c), P(c - s, s + c), P(-c - s, -s + c)], n, [[u, v - 0.5], [u + 0.25, v - 0.5], [u + 0.25, v], [u, v]], col, 0.97);
    for (let i = 0; i < 4; i++) this.drips.push({ p: P((Math.random() - 0.5) * size, -size * (0.3 + Math.random() * 0.3)), n, col, l: 0, L: 0.2 + Math.random() * 0.6, w: 0.01 + Math.random() * 0.014, i: -1 });
  }
  update(dt) {
    for (const d of this.drips) { d.l += dt * (0.1 + 0.9 * (1 - d.l / d.L)) * 0.5; const t = [-d.n[1] * d.w, d.n[0] * d.w], p = d.p, z = p[2] - d.l, uv = [[0.2, 0.48], [0.21, 0.48], [0.21, 0.52], [0.2, 0.52]]; d.i = this.quad([[p[0] - t[0], p[1] - t[1], z], [p[0] + t[0], p[1] + t[1], z], [p[0] + t[0], p[1] + t[1], p[2]], [p[0] - t[0], p[1] - t[1], p[2]]], d.n, uv, d.col, 0.92, d.i < 0 ? this.i : d.i); }
    this.drips = this.drips.filter(d => d.l < d.L * 0.97).slice(-60);
  }
}
