import * as THREE from 'three';
import { back } from './light.js';
const MAX = 60, COLS = 12, VN = (COLS + 1) * 2, Q = 0.1, UW = 2.5, VH = 3.3, KEY = 'bogota-skate-tags', TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const WORDS = ['ROLA', 'BOG', 'CANDE', 'SK8', 'CHORRO', 'ZONA', 'PARCHE', 'BARRIO', 'CALLE', 'RUEDA'], INK = [['#f4c20d', '#e5402b'], ['#18a999', '#2f6fd0'], ['#f2743c', '#d9488f'], ['#7bc043', '#18a999'], ['#f5efe0', '#f4c20d'], ['#d9488f', '#2f6fd0']];
const SLOT = Array.from({ length: 16 }, (_, i) => i < 10 ? { x: (i % 4) * 512, y: Math.floor(i / 4) * 256, w: 512, h: 256 } : { x: ((i - 10) % 4) * 512, y: 768 + Math.floor((i - 10) / 4) * 512, w: 512, h: 512 });

function sheet(own) {
  const c = document.createElement('canvas'); c.width = c.height = 2048; const g = c.getContext('2d'); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const cols = [];
  SLOT.forEach((q, i) => {
    const [a, b] = INK[(i * 5 + 1) % INK.length], S = q.h; cols.push(a); g.save(); g.beginPath(); g.rect(q.x + 3, q.y + 3, q.w - 6, q.h - 6); g.clip(); g.translate(q.x + q.w / 2, q.y + q.h / 2); g.lineJoin = g.lineCap = 'round';
    const gr = g.createLinearGradient(0, -S * 0.3, 0, S * 0.3); gr.addColorStop(0, a); gr.addColorStop(1, b);
    if (i < 10) {
      g.save(); g.rotate(-0.05 + r() * 0.06); g.transform(1, 0, -0.2, 1, 0, 0); let f = 190; g.font = `italic 900 ${f}px Impact, "Arial Black", sans-serif`; const w = g.measureText(WORDS[i]).width; if (w > 400) f *= 400 / w; g.font = `italic 900 ${f}px Impact, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 30; g.strokeStyle = '#f5efe0'; g.strokeText(WORDS[i], 0, 6); g.lineWidth = 17; g.strokeStyle = '#1b1718'; g.strokeText(WORDS[i], 0, 6); g.fillStyle = gr; g.fillText(WORDS[i], 0, 6); g.restore();
    } else {      // plain signs: sun, eye, frog's foot, hand, wheel, mountain
      g.fillStyle = gr; g.strokeStyle = '#1b1718'; g.lineWidth = 16; const k = i - 10, both = () => { g.stroke(); g.fill(); };
      if (k === 0) { g.lineWidth = 30; for (let n = 0; n < 12; n++) { const t = n / 12 * TAU; g.beginPath(); g.moveTo(Math.cos(t) * 130, Math.sin(t) * 130); g.lineTo(Math.cos(t) * (185 + 25 * (n % 2)), Math.sin(t) * (185 + 25 * (n % 2))); g.stroke(); } g.lineWidth = 16; g.beginPath(); g.arc(0, 0, 100, 0, TAU); both(); }
      if (k === 1) { g.beginPath(); g.moveTo(-205, 0); g.quadraticCurveTo(0, -210, 205, 0); g.quadraticCurveTo(0, 210, -205, 0); g.closePath(); both(); g.fillStyle = '#1b1718'; g.beginPath(); g.arc(0, 0, 62, 0, TAU); g.fill(); g.fillStyle = '#f5efe0'; g.beginPath(); g.arc(20, -20, 18, 0, TAU); g.fill(); }
      if (k === 2) { for (const ln of [62, 34]) { g.lineWidth = ln; g.strokeStyle = ln > 50 ? '#1b1718' : gr; for (const t of [-2.55, -1.9, -1.25, -0.6]) { g.beginPath(); g.moveTo(0, 110); g.lineTo(Math.cos(t) * 175, 90 + Math.sin(t) * 230); g.stroke(); } } for (const t of [-2.55, -1.9, -1.25, -0.6]) { g.fillStyle = gr; g.strokeStyle = '#1b1718'; g.lineWidth = 14; g.beginPath(); g.arc(Math.cos(t) * 175, 90 + Math.sin(t) * 230, 32, 0, TAU); both(); } }
      if (k === 3) { for (const ln of [74, 46]) { g.lineWidth = ln; g.strokeStyle = ln > 50 ? '#1b1718' : gr; for (const [t, l] of [[-2.05, 200], [-1.74, 235], [-1.42, 230], [-1.1, 195], [-0.35, 165]]) { g.beginPath(); g.moveTo(0, 90); g.lineTo(Math.cos(t) * l, 90 + Math.sin(t) * l); g.stroke(); } } g.fillStyle = gr; g.beginPath(); g.ellipse(0, 105, 80, 88, 0, 0, TAU); g.fill(); }
      if (k === 4) { g.beginPath(); g.arc(0, 0, 190, 0, TAU); both(); g.fillStyle = '#1b1718'; g.beginPath(); g.arc(0, 0, 118, 0, TAU); g.fill(); g.fillStyle = '#f5efe0'; g.beginPath(); g.arc(0, 0, 88, 0, TAU); g.fill(); g.fillStyle = '#1b1718'; g.beginPath(); g.arc(0, 0, 34, 0, TAU); g.fill(); }
      if (k === 5) { g.beginPath(); g.moveTo(-215, 150); g.lineTo(-95, -70); g.lineTo(-35, 10); g.lineTo(60, -170); g.lineTo(215, 150); g.closePath(); both(); g.fillStyle = '#f5efe0'; g.beginPath(); g.moveTo(60, -160); g.lineTo(12, -68); g.lineTo(58, -92); g.lineTo(104, -68); g.closePath(); g.fill(); }
    }
    g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  (own || []).forEach((u, i) => { if (!u || i > 15) return; const im = new Image(); im.onload = () => { const q = SLOT[i]; g.clearRect(q.x, q.y, q.w, q.h); g.drawImage(im, q.x + 3, q.y + 3, q.w - 6, q.h - 6); t.needsUpdate = true; }; im.src = u; });
  return { t, cols };
}

export class Tags {
  constructor(o) {
    Object.assign(this, o); const { t, cols } = sheet(o.own); this.cols = cols; const g = new THREE.BufferGeometry(), dyn = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(MAX * VN * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.P = dyn('position', 3); this.N = dyn('normal', 3); this.U = dyn('uv', 2); this.C = dyn('color', 4); const I = []; for (let m = 0; m < MAX; m++) for (let i = 0; i < COLS; i++) { const a = m * VN + i * 2; I.push(a, a + 2, a + 3, a, a + 3, a + 1); } g.setIndex(I);
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.55, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 3;
    this.group = new THREE.Group(); this.group.add(this.mesh); const can = this.can = new THREE.Group(), st = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.3 });      // the can itself is a stand-in too
    const cyl = (r, h, y, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), m); o.position.y = y; o.castShadow = true; can.add(o); }; this.ink = st('#ffffff'); cyl(0.033, 0.15, 0, st('#d8d8d4')); cyl(0.0335, 0.1, -0.005, this.ink); cyl(0.022, 0.022, 0.086, st('#d8d8d4')); cyl(0.011, 0.022, 0.105, st('#1b1718')); can.visible = false; this.group.add(can); this.v = new THREE.Vector3(); this.c = new THREE.Color();
    this.list = []; this.at = 0; this.next = 0; const old = this.store.getJSON(KEY); if (old && old.v === this.version) { for (const q of old.list.slice(-MAX)) this.put({ x: q[0], y: q[1], z: q[2], nx: q[3], ny: q[4], w: q[5], k: q[6] }, 1); this.next = (old.next || 0) % 16; }
  }
  put(q, T) { q.i = this.at; this.at = (this.at + 1) % MAX; this.list = this.list.filter(p => p.i !== q.i); this.list.push(q); this.draw(q, T); return q; }
  draw(q, T) {
    const s = SLOT[q.k], h = q.w * s.h / s.w, rx = -q.ny, ry = q.nx; for (let i = 0; i <= COLS; i++) for (let j = 0; j < 2; j++) { const v = q.i * VN + i * 2 + j, u = (i / COLS - 0.5) * q.w, z = (j - 0.5) * h; this.P.setXYZ(v, q.x + rx * u, q.z + z, -(q.y + ry * u)); this.N.setXYZ(v, q.nx, 0, -q.ny); this.U.setXY(v, (s.x + 3 + (s.w - 6) * i / COLS) / 2048, 1 - (s.y + 3 + (s.h - 6) * (1 - j)) / 2048); this.C.setXYZW(v, 1, 1, 1, 0.96 * clamp(T * (COLS + 2) - i, 0, 1)); }
    this.P.needsUpdate = this.N.needsUpdate = this.U.needsUpdate = this.C.needsUpdate = true;
  }
  scrub(q) { if (!this.list.includes(q)) return; this.draw(q, 0); this.list = this.list.filter(p => p !== q); this.save(); }
  save() { const r = (x, n = 1000) => Math.round(x * n) / n; this.store.setJSON(KEY, { v: this.version, next: this.next, list: this.list.map(q => [r(q.x), r(q.y), r(q.z), r(q.nx, 1e4), r(q.ny, 1e4), r(q.w), q.k]) }); }

  near(x, y, z0, z1, R) {
    const got = new Map(), out = [], X = x, Y = z0, Z = -y, m = new THREE.Matrix4(), im = new THREE.Matrix4(), b = new THREE.Box3(), box = new THREE.Box3(new THREE.Vector3(X - R, z0, Z - R), new THREE.Vector3(X + R, z1, Z + R)), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], sp = new THREE.Sphere();
    const take = (o, M) => {
      const g = o.geometry; if (!g.attributes.position) return; if (!g.boundingSphere) g.computeBoundingSphere(); if (!box.intersectsSphere(sp.copy(g.boundingSphere).applyMatrix4(M))) return; const [p, ix] = back(g, got);
      b.copy(box).applyMatrix4(im.copy(M).invert()); const ax = b.min.x, ay = b.min.y, az = b.min.z, bx = b.max.x, by = b.max.y, bz = b.max.z, I = ix ? ix.array : null, n = I ? I.length : p.count, raw = !p.isInterleavedBufferAttribute && !p.normalized ? p.array : null, w = p.itemSize, dr = g.drawRange, to = Math.min(n, dr.start + dr.count);
      for (let i = dr.start; i + 2 < to; i += 3) {
        const A = I ? I[i] : i, B = I ? I[i + 1] : i + 1, C = I ? I[i + 2] : i + 2; let q0, q1, q2;
        q0 = raw ? raw[A * w] : p.getX(A); q1 = raw ? raw[B * w] : p.getX(B); q2 = raw ? raw[C * w] : p.getX(C); if ((q0 < ax && q1 < ax && q2 < ax) || (q0 > bx && q1 > bx && q2 > bx)) continue;
        q0 = raw ? raw[A * w + 2] : p.getZ(A); q1 = raw ? raw[B * w + 2] : p.getZ(B); q2 = raw ? raw[C * w + 2] : p.getZ(C); if ((q0 < az && q1 < az && q2 < az) || (q0 > bz && q1 > bz && q2 > bz)) continue;
        q0 = raw ? raw[A * w + 1] : p.getY(A); q1 = raw ? raw[B * w + 1] : p.getY(B); q2 = raw ? raw[C * w + 1] : p.getY(C); if ((q0 < ay && q1 < ay && q2 < ay) || (q0 > by && q1 > by && q2 > by)) continue;
        v[0].fromBufferAttribute(p, A).applyMatrix4(M); v[1].fromBufferAttribute(p, B).applyMatrix4(M); v[2].fromBufferAttribute(p, C).applyMatrix4(M); for (const e of v) out.push(e.x, -e.z, e.y);
      }
    };
    for (const g of this.still()) if (g) { g.updateWorldMatrix(true, false); g.traverseVisible(o => { if (!o.isMesh || o.isSkinnedMesh) return; const k = Array.isArray(o.material) ? o.material[0] : o.material; if (!k || !k.visible || (k.transparent && !k.depthWrite)) return; if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); take(o, m); } } else take(o, o.matrixWorld); }); }
    return out;
  }
  ray(T, x, y, z, dx, dy, far) {      // level rays only: distance to the first upright face, and its normal
    let best = null; for (let i = 0; i < T.length; i += 9) {
      if ((T[i + 2] < z && T[i + 5] < z && T[i + 8] < z) || (T[i + 2] > z && T[i + 5] > z && T[i + 8] > z)) continue;
      const e1x = T[i + 3] - T[i], e1y = T[i + 4] - T[i + 1], e1z = T[i + 5] - T[i + 2], e2x = T[i + 6] - T[i], e2y = T[i + 7] - T[i + 1], e2z = T[i + 8] - T[i + 2], px = dy * e2z, py = -dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-9) continue;
      const sx = x - T[i], sy = y - T[i + 1], sz = z - T[i + 2], u = (sx * px + sy * py + sz * pz) / det; if (u < -1e-5 || u > 1.00001) continue; const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy) / det; if (v < -1e-5 || u + v > 1.00001) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) / det; if (t < 0.02 || t > far || (best && t >= best.t)) continue; const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x, l = Math.hypot(nx, ny, nz) || 1; best = { t, up: Math.abs(nz) / l };
    } return best;
  }
  find(want, k, hang) {
    const S = this.S, feet = S.z - this.RIDE, T = this.near(S.x, S.y, feet - 0.1, feet + VH, 3.1), hi = hang ? 1.1 : 1.25; let hit = null, dir = 0;
    for (const [a, far] of [[0, 1.9], [0.5, 1.5], [-0.5, 1.5], [1, 1.3], [-1, 1.3], [1.57, 1.2], [-1.57, 1.2]]) { const c = Math.cos(S.th + a), s = Math.sin(S.th + a), h = this.ray(T, S.x, S.y, feet + hi, c, s, far); if (h && h.up < 0.35) { hit = h; dir = S.th + a; break; } }
    if (!hit) return 'none'; const c = Math.cos(dir), s = Math.sin(dir), W = []; for (const u of [-0.45, -0.25, 0, 0.25, 0.45]) for (const z of [0.8, 1.25, 1.6]) { const h = this.ray(T, S.x + s * u, S.y - c * u, feet + z, c, s, hit.t + 1); if (h) W.push([S.x + s * u + c * h.t, S.y - c * u + s * h.t]); }
    let nx = -c, ny = -s, bx = S.x + c * hit.t, by = S.y + s * hit.t, most = 0; for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) { const dx = W[j][0] - W[i][0], dy = W[j][1] - W[i][1], l = Math.hypot(dx, dy); if (l < 0.35) continue; let mx = -dy / l, my = dx / l; if (mx * c + my * s > 0) { mx = -mx; my = -my; } if (-(mx * c + my * s) < 0.35) continue; const n = W.filter(q => Math.abs((q[0] - W[i][0]) * mx + (q[1] - W[i][1]) * my) < 0.015).length + l * 0.5; if (n > most) { most = n; nx = mx; ny = my; bx = W[i][0]; by = W[i][1]; } }
    const off = (S.x - bx) * nx + (S.y - by) * ny; bx = S.x - nx * off; by = S.y - ny * off; 
    const nu = Math.round(2 * UW / Q), nv = Math.round(VH / Q), D = new Float32Array(nu * nv).fill(NaN), rx = -ny, ry = nx;
    for (let i = 0; i < T.length; i += 9) { const p = [0, 3, 6].map(j => { const dx = T[i + j] - bx, dy = T[i + j + 1] - by; return [(dx * rx + dy * ry + UW) / Q - 0.5, (T[i + j + 2] - feet) / Q - 0.5, dx * nx + dy * ny]; }), [A, B, C] = p, det = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(det) < 1e-6) continue;
      const u0 = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))), u1 = Math.min(nu - 1, Math.floor(Math.max(A[0], B[0], C[0]))), v0 = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))), v1 = Math.min(nv - 1, Math.floor(Math.max(A[1], B[1], C[1])));
      for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const b = ((u - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (v - A[1])) / det, g = ((B[0] - A[0]) * (v - A[1]) - (u - A[0]) * (B[1] - A[1])) / det; if (b < -1e-4 || g < -1e-4 || b + g > 1.0001) continue; const d = A[2] + b * (B[2] - A[2]) + g * (C[2] - A[2]); if (d < -0.8 || d > off + 0.3) continue; const w = v * nu + u; if (!(D[w] >= d)) D[w] = d; } }
    let mural = false; for (const o of this.murals() || []) if (o.nx * nx + o.ny * ny > 0.8) for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const U = (u + 0.5) * Q - UW, x = bx + rx * U, y = by + ry * U, z = feet + (v + 0.5) * Q, a = (x - o.ax) * o.tx + (y - o.ay) * o.ty; if (a > -0.1 && a < o.w + 0.1 && Math.abs((x - o.ax) * o.nx + (y - o.ay) * o.ny) < 0.5 && z > o.z0 - 0.1 && z < o.z1 + 0.1) { D[v * nu + u] = NaN; mural = true; } }
    const R = SLOT[k].h / SLOT[k].w, lo = hang ? 0.35 : 0.3, top = hang ? 1.75 : 2.75, mid = hang ? 1.15 : 1.4, spots = []; for (let u = -1.2; u <= 1.21; u += 0.1) for (let v = 0.5; v <= 2.21; v += 0.1) spots.push([u, v, Math.abs(u + (hang ? 0.7 : 0)) + Math.abs(v - mid) * 0.9]); spots.sort((a, b) => a[2] - b[2]);
    for (let w = want; w >= 0.62; w *= 0.88) { const h = w * R; for (const [u, v] of spots) { if (v - h / 2 < lo || v + h / 2 > top || (hang ? u > 0.3 || u < -0.9 : Math.abs(u) > 1.2)) continue;
      const a0 = Math.floor((u - w / 2 + UW) / Q), a1 = Math.ceil((u + w / 2 + UW) / Q) - 1, b0 = Math.floor((v - h / 2) / Q), b1 = Math.ceil((v + h / 2) / Q) - 1; if (a0 < 0 || a1 >= nu || b0 < 0 || b1 >= nv) continue; const m = D[(b0 + b1 >> 1) * nu + (a0 + a1 >> 1)]; if (m !== m) continue; if (!(Math.abs(D[b0 * nu + a0] - m) < 0.05) || !(Math.abs(D[b1 * nu + a1] - m) < 0.05)) continue;
      let bad = 0, max = m; const can = Math.max(1, Math.floor((a1 - a0 + 1) * (b1 - b0 + 1) * 0.02)); for (let j = b0; j <= b1 && bad <= can; j++) for (let i = a0; i <= a1; i++) { const d = D[j * nu + i]; if (Math.abs(d - m) < 0.045) { if (d > max) max = d; } else if (++bad > can) break; } if (bad > can) continue;
      return { x: bx + rx * u + nx * (max + 0.012), y: by + ry * u + ny * (max + 0.012), z: feet + v, nx, ny, w, k }; } }
    return mural ? 'mural' : 'rough';
  }

  start() {
    const S = this.S, c = S.combo; if (S.tag || (S.fair && !(S.hang && !S.hang.u))) return false; if (S.combo.tagAt && Math.hypot(S.x - S.combo.tagAt[0], S.y - S.combo.tagAt[1]) < 3.5) { this.flash('Another wall', false, 'One tag a spot in a combo'); return false; }
    const want = Math.min(S.hang ? 1.3 : 3, 1 + 0.2 * c.mult), k = this.next, q = this.find(SLOT[k].h === SLOT[k].w ? Math.min(2.2, want * 0.8) : want, k, !!S.hang);
    if (typeof q === 'string') { this.flash({ none: 'No wall here', mural: 'This one is for a mural', rough: 'No flat spot here' }[q], false, q === 'none' ? 'Stand in front of a wall' : 'Try another wall'); return false; }
    this.next = (this.next + 1) % 16; this.put(q, 0); const u = (S.x - q.x) * -q.ny + (S.y - q.y) * q.nx, d = (S.x - q.x) * q.nx + (S.y - q.y) * q.ny;
    S.tag = { q, T: 0, dur: 0.42 + 0.26 * q.w, in: 0.14, u0: u, d0: d, d: clamp(d, 0.55, 0.75), hang: !!S.hang, pu: 0, pv: 1.3, pd: d, on: false }; S.v = 0; return true;
  }
  stop(keep) { const S = this.S, t = S.tag; if (!t) return; S.tag = null; if (keep) { this.draw(t.q, 1); this.save(); } else { this.draw(t.q, 0); this.list = this.list.filter(p => p !== t.q); } }
  step(dt, can) {
    const S = this.S, t = S.tag, q = t.q; if (!can) return this.stop(t.T > t.dur * 0.6); t.T += dt; S.v = 0; const T = clamp((t.T - t.in) / t.dur, 0, 1), rx = -q.ny, ry = q.nx, h = q.w * SLOT[q.k].h / SLOT[q.k].w;
    { const e = wrap(Math.atan2(-q.ny, -q.nx) - S.th); S.th += Math.sign(e) * Math.min(Math.abs(e), Math.max(3, Math.abs(e) * 18) * dt); }
    const pen = (T - 0.5) * q.w, wave = Math.sin(T * q.w * 15) * h * 0.36;
    if (!t.hang) {                       // he walks along the wall while he sprays, if it is a big one
      const a = clamp(t.T / t.in, 0, 1), side = clamp(pen, -q.w / 2 + 0.35, q.w / 2 - 0.35) * (q.w > 0.9 ? 1 : 0) + 0.32, u = t.u0 + (side - t.u0) * a, d = t.d0 + (t.d - t.d0) * a, x = q.x + rx * u + q.nx * d, y = q.y + ry * u + q.ny * d, g = this.ground(x, y); t.walk = Math.hypot(x - S.x, y - S.y) / dt; if (Math.abs(g.z + this.RIDE - S.z) < 0.32 && !(g.roof >= 0 && !t.roof && this.ground(S.x, S.y).roof < 0)) { const dz = g.z + this.RIDE - S.z; if (Math.abs(dz) > 0.03) S.snap.z -= dz; S.x = x; S.y = y; S.z += dz; this.pushOut(S); }
    }
    t.pu = pen + (q.x - S.x) * rx + (q.y - S.y) * ry; t.pv = q.z + wave - (S.z - this.RIDE); t.pd = (S.x - q.x) * q.nx + (S.y - q.y) * q.ny; t.on = T > 0 && T < 1; t.p = [q.x + rx * pen, q.y + ry * pen, q.z + wave];
    this.draw(q, T);
    if (T < 1 && this.jump()) { this.press('ollie'); return this.stop(T > 0.6); }
    if (T >= 1) {
      const c = S.combo, big = q.w > 2.3 ? 'Giant Tag' : q.w > 1.5 ? 'Big Tag' : S.hang ? 'Tag on the Edge' : 'Tag'; this.stop(true); c.tags = (c.tags || 0) + 1; c.tagAt = [S.x, S.y]; this.comboAdd(big, Math.round(100 + 90 * q.w + (S.hang ? 80 : 0))); S.runT = S.run0 = Math.max(1.4, 4.4 - 0.5 * (c.tags + (c.runs || 0)));      // the clock starts again, a little shorter each time
      for (let i = 0; i < 3 + q.w * 2; i++) this.walls.drips.push({ p: [q.x + rx * (Math.random() - 0.5) * q.w * 0.8 + q.nx * -0.02, q.y + ry * (Math.random() - 0.5) * q.w * 0.8 + q.ny * -0.02, q.z - h * (0.18 + Math.random() * 0.12)], n: [q.nx, q.ny], col: this.cols[q.k], l: 0, L: 0.08 + Math.random() * 0.3, w: 0.006 + Math.random() * 0.008, i: -1 });
      this.EV.push({ t: 'tag', w: q.w, p: [q.x, q.y, q.z], q, church: this.church(q.x - q.nx * 0.4, q.y - q.ny * 0.4) });      // the church: that is what the police come for (police.js)
    }
  }
  update(dt, playing, hand) {
    const S = this.S, t = S.tag; if (t && (!S.foot || S.bailT > 0)) { this.stop(false); return; } this.can.visible = !!t; if (!t) return;
    hand.getWorldPosition(this.v); this.can.position.set(this.v.x - t.q.nx * 0.03, this.v.y + 0.045, this.v.z + t.q.ny * 0.03); this.can.rotation.set(0.12 * Math.sin(t.T * 21), 0, 0.1 * Math.cos(t.T * 17)); this.ink.color.set(this.cols[t.q.k]);
    if (!playing || !t.on) return; this.hiss = (this.hiss || 0) - dt; if (this.hiss <= 0) { this.hiss = 0.045; this.sfx.spray(); }
    const c = this.c.set(this.cols[t.q.k]), a = this.can.position, [x, y, z] = t.p, dx = x - a.x, dy = z - (a.y + 0.1), dz = -y - a.z; for (let i = 0; i < 2; i++) { const j = () => (Math.random() - 0.5) * 0.7; this.dust.emit(a.x, a.y + 0.1, a.z, dx * 5 + j(), dy * 5 + j(), dz * 5 + j(), 0.2 + Math.random() * 0.12, 0.02, 0.13, c.r, c.g, c.b, 0.5, 1.5); }
  }
}
