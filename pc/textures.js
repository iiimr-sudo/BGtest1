import * as THREE from 'three';
import { LIGHT } from './light.js';

export function rng(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function valueNoise(N, cells, r) {
  const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = r();
  const out = new Float32Array(N * N), s = t => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) {
    const fy = y / N * cells, j = Math.floor(fy), ty = s(fy - j), j1 = (j + 1) % cells;
    for (let x = 0; x < N; x++) {
      const fx = x / N * cells, i = Math.floor(fx), tx = s(fx - i), i1 = (i + 1) % cells;
      const a = g[j * cells + i], b = g[j * cells + i1], c = g[j1 * cells + i], d = g[j1 * cells + i1];
      out[y * N + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }
  }
  return out;
}
function fbm(N, base, oct, r) {
  const out = new Float32Array(N * N); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const n = valueNoise(N, base << o, r);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    tot += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function wrapDraw(N, fn) { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) fn(ox, oy); }
const clamp255 = v => v < 0 ? 0 : v > 255 ? 255 : v;
function toTex(c, repeat = true, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function grain(ctx, N, r, amt, blotch, base = 4) {
  const img = ctx.getImageData(0, 0, N, N), d = img.data, Q = Math.min(N, 512), f = fbm(Q, base, 4, r), w = new Float32Array(4096); for (let i = 0; i < 4096; i++) w[i] = r() - 0.5;
  for (let y = 0, i = 0; y < N; y++) for (let x = 0, a = (y * 1237) & 4095; x < N; x++, i += 4) {
    const k = 1 + w[(x * 7 + a + ((x * y) >> 5)) & 4095] * amt + (f[(y % Q) * Q + x % Q] - 0.5) * blotch;
    d[i] = clamp255(d[i] * k); d[i + 1] = clamp255(d[i + 1] * k); d[i + 2] = clamp255(d[i + 2] * k);
  }
  ctx.putImageData(img, 0, 0);
}
function normalsOf(h, N, k, rough = null) {
  const o = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) { const u = ((y - 1 + N) % N) * N, d = ((y + 1) % N) * N, m = y * N;
    for (let x = 0; x < N; x++) {
      const dx = (h[m + (x + 1) % N] - h[m + (x - 1 + N) % N]) * k, dy = (h[d + x] - h[u + x]) * k, l = 1 / Math.sqrt(dx * dx + dy * dy + 1), i = (m + x) * 4;
      o[i] = 127.5 - dx * l * 127.5; o[i + 1] = 127.5 + dy * l * 127.5; o[i + 2] = rough === null ? 127.5 + l * 127.5 : rough * 255; o[i + 3] = 255;
    } }
  return o;
}
function lumOf(c) { const N = c.width, d = c.getContext('2d').getImageData(0, 0, N, N).data, h = new Float32Array(N * N); for (let i = 0; i < h.length; i++) h[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 765; return h; }
function soften(h, N) { const o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += h[((y + b + N) % N) * N + (x + a + N) % N]; o[y * N + x] = s / 9; } return o; }
function dataTex(d, N) { const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.flipY = true; t.needsUpdate = true; return t; }
export const reliefTex = (c, k) => dataTex(normalsOf(soften(lumOf(c), c.width), c.width, k), c.width);

function asphalt(r) {
  const N = 512, c = canvas(N), g = c.getContext('2d');        // 4 m
  const img = g.createImageData(N, N), d = img.data, f = fbm(N, 4, 5, r);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    let v = 88 + (f[p] - 0.5) * 26 + (r() - 0.5) * 26;
    if (r() < 0.035) v += 30 + r() * 30; else if (r() < 0.03) v -= 22;
    d[i] = clamp255(v); d[i + 1] = clamp255(v * 1.0); d[i + 2] = clamp255(v * 1.04); d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (let k = 0; k < 5; k++) {                                   // patches
    const x = r() * N, y = r() * N, w = 60 + r() * 160, h = 40 + r() * 120, tone = r() < 0.5 ? 'rgba(20,20,22,0.22)' : 'rgba(120,120,118,0.12)';
    wrapDraw(N, (ox, oy) => { g.fillStyle = tone; g.fillRect(x + ox, y + oy, w, h); });
  }
  for (let k = 0; k < 7; k++) {                                   // oil and water stains
    const x = r() * N, y = r() * N, rad = 10 + r() * 40;
    wrapDraw(N, (ox, oy) => {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
      gr.addColorStop(0, 'rgba(10,10,12,0.35)'); gr.addColorStop(1, 'rgba(10,10,12,0)');
      g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
    });
  }
  g.lineCap = 'round';
  for (let k = 0; k < 6; k++) {                                   // cracks
    let x = r() * N, y = r() * N, a = r() * Math.PI * 2; const pts = [[x, y]];
    for (let s = 0; s < 14; s++) { a += (r() - 0.5) * 1.2; x += Math.cos(a) * 9; y += Math.sin(a) * 9; pts.push([x, y]); }
    wrapDraw(N, (ox, oy) => {
      g.strokeStyle = 'rgba(12,12,14,0.75)'; g.lineWidth = 1.2 + r() * 1.2; g.beginPath();
      pts.forEach(([px, py], i) => i ? g.lineTo(px + ox, py + oy) : g.moveTo(px + ox, py + oy)); g.stroke();
    });
  }
  return c;
}
function slabs(r, opts) {      // stone slabs in running bond: N px tile, rows x cols, colour range
  const { N, rows, cols, base, vary, joint } = opts;
  const c = canvas(N), g = c.getContext('2d'), rh = N / rows, cw = N / cols;
  g.fillStyle = joint; g.fillRect(0, 0, N, N);
  for (let j = 0; j < rows; j++) {
    const off = (j % 2) * cw / 2;
    for (let i = -1; i < cols; i++) {
      const x = i * cw + off, k = 1 + (r() - 0.5) * vary, w = r() < 0.12 ? 0.45 : 1;
      const col = base.map(v => clamp255(v * k + (r() - 0.5) * 10));
      wrapDraw(N, (ox, oy) => {
        if (oy) return;
        g.fillStyle = `rgb(${col})`; g.fillRect(x + ox + 1.5, j * rh + 1.5, cw - 3, rh - 3);
        const gr = g.createLinearGradient(0, j * rh, 0, (j + 1) * rh);       // worn, rounded edges
        gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.15, 'rgba(255,255,255,0)');
        gr.addColorStop(0.85, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.18)');
        g.fillStyle = gr; g.fillRect(x + ox + 1.5, j * rh + 1.5, cw - 3, rh - 3);
        if (w < 1) { g.strokeStyle = 'rgba(40,36,30,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + ox + cw * 0.2, j * rh + 2); g.lineTo(x + ox + cw * 0.55, (j + 1) * rh - 2); g.stroke(); }
      });
    }
  }
  grain(g, N, r, 0.16, 0.22);
  return c;
}
function sidewalk(r) {          // grey concrete tiles with a grooved square, 2.56 m tile
  const N = 512, c = canvas(N), g = c.getContext('2d'), t = 64;
  g.fillStyle = '#7d7568'; g.fillRect(0, 0, N, N);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const k = 1 + (r() - 0.5) * 0.12, v = Math.round(186 * k);        // pale and warm, so it never reads as tar
    g.fillStyle = `rgb(${v},${Math.round(v * 0.94)},${Math.round(v * 0.83)})`; g.fillRect(i * t + 1, j * t + 1, t - 2, t - 2);
    g.strokeStyle = 'rgba(80,80,74,0.34)'; g.lineWidth = 1.5;
    g.strokeRect(i * t + 12, j * t + 12, t - 24, t - 24);
    if (r() < 0.07) { g.fillStyle = 'rgba(40,38,34,0.12)'; g.fillRect(i * t + 2, j * t + 2, t - 4, t - 4); }
  }
  grain(g, N, r, 0.14, 0.3);
  return c;
}
function bricks(r) {            // red clay pavers, 20 x 10 cm, in a 90-degree herringbone: 3.2 m tile (seen on Calle 12B by the plaza)
  const N = 512, u = 16, S = N / u, c = canvas(N), g = c.getContext('2d');
  g.fillStyle = '#8a7462'; g.fillRect(0, 0, N, N);                   // sandy mortar joints
  const brick = (x0, y0, w, h) => {
    const k = r(), base = k < 0.15 ? [150, 72, 46] : k < 0.3 ? [214, 128, 80] : [190, 98, 62];
    const col = base.map(v => clamp255(v * (0.9 + r() * 0.2)));
    wrapDraw(N, (ox, oy) => {
      const X = ((x0 % S) + S) % S * u + ox, Y = ((y0 % S) + S) % S * u + oy;
      g.fillStyle = `rgb(${col})`; g.fillRect(X + 1.2, Y + 1.2, w * u - 2.4, h * u - 2.4);
      g.fillStyle = 'rgba(255,220,190,0.10)'; g.fillRect(X + 1.2, Y + 1.2, w * u - 2.4, 2);       // worn top edge
      g.fillStyle = 'rgba(40,18,10,0.22)'; g.fillRect(X + 1.2, Y + h * u - 3.2, w * u - 2.4, 2);
    });
  };
  for (let m = 0; m < 16; m++) for (let k = 0; k < 16; k++) { const ox = k + 2 * m, oy = k - 2 * m; brick(ox, oy, 2, 1); brick(ox, oy + 1, 1, 2); }
  grain(g, N, r, 0.14, 0.28);
  return c;
}
function grass(r) {              // short, uneven turf with dry tips, 3 m
  const N = 512, c = canvas(N), g = c.getContext('2d'), f = fbm(N, 4, 4, r), img = g.createImageData(N, N), d = img.data;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) { const k = 0.55 + f[p] * 0.35; d[i] = 70 * k; d[i + 1] = 92 * k; d[i + 2] = 40 * k; d[i + 3] = 255; }
  g.putImageData(img, 0, 0); g.lineCap = 'round';
  for (let k = 0; k < 9000; k++) {
    const x = r() * N, y = r() * N, a = -Math.PI / 2 + (r() - 0.5) * 1.9, l = 5 + r() * 9, q = f[((y | 0) * N + (x | 0))], dry = q > 0.56 && r() < (q - 0.5) * 3, b = 0.7 + r() * 0.6;
    g.strokeStyle = dry ? `rgb(${168 * b | 0},${150 * b | 0},${84 * b | 0})` : `rgb(${84 * b | 0},${120 * b | 0},${44 * b | 0})`; g.lineWidth = 1 + r();
    const dx = Math.cos(a) * l, dy = Math.sin(a) * l;
    for (const ox of [0, x < 16 ? N : x > N - 16 ? -N : 0]) for (const oy of [0, y < 16 ? N : 0]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + dx, y + oy + dy); g.stroke(); if (!ox && !oy) break; }
  }
  return c;
}
function earth(r) {              // trodden earth with small stones, 4 m
  const N = 512, c = canvas(N), g = c.getContext('2d'), f = fbm(N, 4, 5, r), e = fbm(N, 16, 3, r), img = g.createImageData(N, N), d = img.data;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) { const k = 0.72 + f[p] * 0.4 + (e[p] - 0.5) * 0.35 + (r() - 0.5) * 0.10; d[i] = clamp255(146 * k); d[i + 1] = clamp255(113 * k); d[i + 2] = clamp255(80 * k); d[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  for (let k = 0; k < 420; k++) { const x = r() * N, y = r() * N, q = 1.2 + r() * r() * 6, v = 118 + r() * 70; wrapDraw(N, (ox, oy) => { g.fillStyle = 'rgba(40,28,18,0.4)'; g.beginPath(); g.ellipse(x + ox + 1, y + oy + 1.4, q, q * 0.75, 0.4, 0, 7); g.fill(); g.fillStyle = `rgb(${v},${v * 0.93 | 0},${v * 0.82 | 0})`; g.beginPath(); g.ellipse(x + ox, y + oy, q, q * 0.75, 0.4, 0, 7); g.fill(); }); }
  return c;
}
function stones(r, o) {           // stones of any shape in mortar or grass: one tile with wrapped cells. o: cells per side, base colours, joint colour, how round
  const N = 512, C = o.cells, c = canvas(N), g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data, H = new Float32Array(N * N), f = fbm(N, 4, 4, r), P = [], T = [];
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { P.push([(i + 0.5 + (r() - 0.5) * o.jit + (j % 2) * 0.5) * N / C, (j + 0.5 + (r() - 0.5) * o.jit) * N / C]); const b = o.cols[(r() * o.cols.length) | 0], k = 0.82 + r() * 0.34; T.push(b.map(v => v * k)); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let a = 1e9, b = 1e9, id = 0; const cj = Math.floor(y / N * C), ci = Math.floor(x / N * C);
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const jj = ((cj + dj) % C + C) % C, ii = ((ci + di) % C + C) % C, q = jj * C + ii; let ex = Math.abs(P[q][0] - x) % N, ey = Math.abs(P[q][1] - y) % N; ex = Math.min(ex, N - ex); ey = Math.min(ey, N - ey); const e = Math.hypot(ex, ey * o.squash); if (e < a) { b = a; a = e; id = q; } else if (e < b) b = e; }
    const e = (b - a) / (N / C), m = Math.min(1, Math.max(0, (e - o.gap) / o.soft)), p = y * N + x, t = T[id], k = 0.86 + 0.28 * f[p] + (r() - 0.5) * 0.10, j = o.joint, w = 0.7 + f[p] * 0.6;
    for (let q = 0; q < 3; q++) d[p * 4 + q] = clamp255((t[q] * k * (0.72 + 0.28 * m)) * m + j[q] * w * (1 - m)); d[p * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0); return c;
}
function slabRoad(r) {           // poured concrete road: big panels, tarred joints, broom marks and cracks, 4 m
  const N = 512, c = canvas(N), g = c.getContext('2d'), f = fbm(N, 4, 5, r), img = g.createImageData(N, N), d = img.data;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) { const v = 132 + (f[p] - 0.5) * 44 + (r() - 0.5) * 16 + ((p / N | 0) % 6 < 1 ? -5 : 0); d[i] = clamp255(v * 1.02); d[i + 1] = clamp255(v); d[i + 2] = clamp255(v * 0.93); d[i + 3] = 255; }
  g.putImageData(img, 0, 0); g.fillStyle = 'rgba(28,26,24,0.85)'; g.fillRect(0, 0, N, 5); g.fillRect(0, 0, 5, N); g.fillStyle = 'rgba(28,26,24,0.4)'; g.fillRect(0, N / 2, N, 3);
  g.strokeStyle = 'rgba(30,28,26,0.7)'; for (let k = 0; k < 4; k++) { let x = r() * N, y = r() * N, a = r() * 6; g.lineWidth = 1 + r() * 1.6; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 12; q++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 11; y += Math.sin(a) * 11; g.lineTo(x, y); } g.stroke(); }
  return c;
}
function sheetRoof(r) {          // corrugated roofing sheet, pale so each roof can be tinted; ribs run up the tile, laps every 1.6 m, rust and patches
  const N = 256, c = canvas(N), g = c.getContext('2d'), f = fbm(N, 3, 5, r);
  const img = g.createImageData(N, N), d = img.data;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) { const x = p % N, y = p / N | 0, w = Math.sin(x / N * Math.PI * 2 * 14), rust = Math.max(0, f[p] - 0.56) * 3.2, k = (0.70 + 0.24 * w) * (0.88 + 0.24 * f[(p * 7) % f.length]) * (y % 128 < 4 ? 0.55 : 1), v = 225 * k; d[i] = clamp255(v * (1 - rust) + 150 * k * rust); d[i + 1] = clamp255(v * (1 - rust) + 88 * k * rust); d[i + 2] = clamp255(v * (1 - rust) + 52 * k * rust); d[i + 3] = 255; }
  g.putImageData(img, 0, 0); return c;
}
export const GROUND = { asphalt: [0, 4], bricks: [1, 3.2], pavers: [2, 3], sidewalk: [3, 2.56], grass: [4, 3], earth: [5, 4], laja: [6, 4], cobble: [7, 2.4], slab: [8, 4], stones: [9, 4] };
const fitTo = (c, N, gain = 1) => { if (c.width === N && c.height === N && gain === 1) return c; const o = canvas(N), g = o.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; if (gain !== 1) g.filter = `brightness(${gain})`; g.drawImage(c, 0, 0, N, N); return o; };
const same = (P, n) => P[n] ? P[n].url + '|' + (P[n].tone || '') : '';      // which picture is on a surface
function groundLayers(cs, P, LOW) {
  const names = Object.keys(GROUND), N = LIGHT ? 256 : !LOW && names.some(k => P[k]) ? 1024 : 512, n = cs.length, size = names.map(k => P[k] ? P[k].m : GROUND[k][1]), kept = new Map(), on = names.map(k => same(P, k));
  const layer = (i, P) => { const [c, k, rough] = cs[i], p = P[names[i]], a = p ? fitTo(p.c, N, p.gain) : fitTo(c, N); return [a.getContext('2d').getImageData(0, 0, N, N).data, normalsOf(soften(lumOf(a), N), N, p ? p.relief ?? 3 : k * N / 512, rough)]; };
  let col = new Uint8Array(N * N * 4 * n), nor = new Uint8Array(N * N * 4 * n);
  const put = (i, [a, b]) => { col.set(a, N * N * 4 * i); nor.set(b, N * N * 4 * i); }; cs.forEach((_, i) => put(i, layer(i, P)));
  const mk = (d, srgb) => { const t = new THREE.DataArrayTexture(d, N, N, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const tc = mk(col, true), tn = mk(nor, false), tan = { value: P.pavers ? 0 : 1 }; if (LIGHT) col = nor = null;      // phones start the page again to change the look
  return { col: tc, nor: tn, size, tan, repaint(P) { if (!col) return;
    names.forEach((k, i) => { const id = same(P, k); if (id === on[i]) return; const key = i + '|' + id, old = i + '|' + on[i], cut = d => d.slice(N * N * 4 * i, N * N * 4 * (i + 1)); if (!kept.has(old)) kept.set(old, [cut(col), cut(nor)]); if (!kept.has(key)) kept.set(key, layer(i, P)); put(i, kept.get(key)); on[i] = id; size[i] = P[k] ? P[k].m : GROUND[k][1]; for (const t of [tc, tn]) { t.addLayerUpdate(i); t.needsUpdate = true; } }); tan.value = P.pavers ? 0 : 1; } };      // tan: the drawn pavers are grey and get their colour in the shader
}
function stone(r, base = [170, 162, 148], N = 256) {
  const c = canvas(N), g = c.getContext('2d');
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, N, N);
  for (let k = 0; k < 90; k++) { const x = r() * N, y = r() * N; g.fillStyle = `rgba(60,55,48,${0.1 + r() * 0.25})`; g.fillRect(x, y, 1 + r() * 2.5, 1 + r() * 2.5); }
  grain(g, N, r, 0.18, 0.3);
  return c;
}
function roofTiles(r) {          // clay barrel tiles: covers and channels, 8 columns x 4 rows on 1.6 m, with relief
  const N = 512, c = canvas(N), g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data, H = new Float32Array(N * N), f = fbm(N, 3, 5, r), e = fbm(N, 24, 2, r), C = 8, W = 4, T = [];
  for (let i = 0; i < C * 2 * W; i++) { const k = 0.80 + r() * 0.36, q = r(); T.push(q < 0.10 ? [118 * k, 62 * k, 44 * k] : q < 0.24 ? [214 * k, 132 * k, 88 * k] : q < 0.32 ? [150 * k, 104 * k, 70 * k] : [190 * k, 94 * k, 58 * k]); }
  const jit = Array.from({ length: C * 2 }, () => r() * 0.16);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * C, cu = u % 1, cover = cu < 0.56, ci = (u | 0) * 2 + (cover ? 0 : 1), s = cover ? (cu / 0.56 - 0.5) * 2 : ((cu - 0.56) / 0.44 - 0.5) * 2;
    const v = (y / N * W + jit[ci] + (cover ? 0 : 0.5)) % W, rv = v % 1, t = T[(ci * W + (v | 0)) % T.length], p = y * N + x;
    const round = Math.sqrt(Math.max(0, 1 - s * s)), h = cover ? 0.42 + 0.5 * round : 0.38 - 0.34 * round;
    H[p] = h + rv * 0.16;                                                     // each tile laps over the one below it
    let k = (cover ? 0.86 + 0.2 * round : 0.50 + 0.22 * (1 - round)) * (rv < 0.05 ? 0.55 : 1) * (0.84 + 0.32 * e[p]);
    const moss = Math.max(0, f[p] - 0.56) * 2.6 * (cover ? 0.7 : 1.3), soot = Math.max(0, 0.42 - f[p]) * 1.7; k *= 1 - soot * 0.6;
    d[p * 4] = clamp255((t[0] * (1 - moss) + 96 * moss) * k); d[p * 4 + 1] = clamp255((t[1] * (1 - moss) + 98 * moss) * k); d[p * 4 + 2] = clamp255((t[2] * (1 - moss) + 62 * moss) * k); d[p * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0); return { c, nor: dataTex(normalsOf(H, N, 7), N) };
}
function flatRoof(r) {
  const c = stone(r, [150, 146, 138], 256), g = c.getContext('2d');
  for (let k = 0; k < 8; k++) {
    const x = r() * 256, y = r() * 256, rad = 20 + r() * 50, gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, 'rgba(30,30,28,0.3)'); gr.addColorStop(1, 'rgba(30,30,28,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  return c;
}
export function grimeTex(r) {
  const N = 256, c = canvas(N), g = c.getContext('2d'), img = g.createImageData(N, N), f = fbm(N, 3, 5, r);
  for (let i = 0, p = 0; i < img.data.length; i += 4, p++) { const v = f[p] * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  return toTex(c, true, false);
}

export const CELL = 256, AT = 8;
const PX = CELL / 3;            // pixels per metre
const SIGNS = ['TIENDA', 'CAFÉ', 'PANADERÍA', 'PAPELERÍA', 'MISCELÁNEA', 'DROGUERÍA', 'ARTESANÍAS', 'LIBRERÍA',
  'CERRAJERÍA', 'SASTRERÍA', 'RESTAURANTE', 'HOSTAL'];
const SIGN_COLS = [['#b3261e', '#fff4e0'], ['#1f4f8f', '#ffffff'], ['#2f6b3a', '#fff8e8'], ['#f2c200', '#1b1b1b'], ['#ffffff', '#b3261e'], ['#6b2d73', '#ffffff']];
const TAGS = ['ROLA', 'BOG', 'CANDE', 'SK8', 'CHORRO', 'ZONA', 'PARCHE', 'BARRIO', 'CALLE', 'RUEDA'];
const PAINT = ['#e8402e', '#f2c200', '#2a8fd6', '#38b25a', '#ff7ab6', '#8f5bd6', '#ff8a1e', '#19c3b2'];

function facadeAtlas(r, S) {
  const N = CELL * AT * S, col = canvas(N), msk = canvas(N), hgt = canvas(N), opt = { willReadFrequently: true }, g = col.getContext('2d', opt), m = msk.getContext('2d'), n = hgt.getContext('2d', opt), parts = {}; let key = '';
  m.fillStyle = '#000'; m.fillRect(0, 0, N, N); n.fillStyle = '#808080'; n.fillRect(0, 0, N, N);
  const HM = { '#f00': 128, '#0f0': 160, '#00f': 78, '#000': 122 }, grey = v => `rgb(${v},${v},${v})`;
  const part = () => parts[key] || (parts[key] = { o: null, b: [] }), rect = (x, y, w, h) => [x / CELL, (x + w) / CELL, Math.max(0, (CELL - y - h) / PX), (CELL - y) / PX];
  const opening = (x, y, w, h, d) => { part().o = [...rect(x, y, w, h), d]; };                     // cut this out of the wall, d metres deep
  const bump = (x, y, w, h, d, d0 = 0) => { part().b.push([...rect(x, y, w, h), d, d0]); };          // stick this out of the wall
  const cell = (cx, cy, fn) => { key = cx + ',' + cy; for (const c of [g, m, n]) { c.save(); c.scale(S, S); c.translate(cx * CELL, cy * CELL); c.beginPath(); c.rect(0, 0, CELL, CELL); c.clip(); } fn(); for (const c of [g, m, n]) c.restore(); };
  const Y = h => CELL - h * PX;             // metres above the floor -> canvas y
  const both = (fillCol, fillMask, x, y, w, h, z = HM[fillMask]) => { g.fillStyle = fillCol; g.fillRect(x, y, w, h); m.fillStyle = fillMask; m.fillRect(x, y, w, h); n.fillStyle = grey(z); n.fillRect(x, y, w, h); };
  const groove = (x, y, w, h, z) => { n.fillStyle = grey(z); n.fillRect(x, y, w, h); };
  const plaster = (flakes = true) => {
    both('#efebe3', '#f00', 0, 0, CELL, CELL);
    g.filter = `blur(${5 * S}px)`;
    for (let k = 0; k < 4; k++) {          // soft rain streaks from the top
      const x = r() * CELL, w = 5 + r() * 16, h = CELL * (0.25 + r() * 0.5), gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(70,64,56,0)'); gr.addColorStop(0.3, 'rgba(70,64,56,0.17)'); gr.addColorStop(1, 'rgba(70,64,56,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, h);
    }
    g.filter = 'none';
    if (flakes && r() < 0.22) {            // a ragged patch where the plaster has come off the brick
      const x = 40 + r() * (CELL - 80), y = 50 + r() * (CELL - 130), q = 14 + r() * 20, pts = Array.from({ length: 13 }, (_, i) => { const a = i / 13 * 6.283, k = q * (0.6 + r() * 0.7); return [x + Math.cos(a) * k * 1.3, y + Math.sin(a) * k * 0.85]; });
      const poly = c => { c.beginPath(); pts.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); };
      for (const [c, f] of [[g, '#a8674a'], [m, '#000'], [n, grey(116)]]) { c.save(); poly(c); c.fillStyle = f; c.fill(); c.clip(); if (c !== m) { c.fillStyle = c === g ? 'rgba(90,60,46,0.8)' : grey(108); for (let yy = y - q * 1.2 | 0, o = 0; yy < y + q * 1.2; yy += 7, o++) { c.fillRect(x - q * 2, yy, q * 4, 1.3); for (let xx = x - q * 2 + (o % 2) * 10; xx < x + q * 2; xx += 20) c.fillRect(xx, yy, 1.3, 7); } } c.restore(); }
      g.strokeStyle = 'rgba(90,82,72,0.5)'; g.lineWidth = 1.6; poly(g); g.stroke();
    }
  };
  const zocalo = (h = 0.9) => {
    both('#d9d3c8', '#0f0', 0, Y(h), CELL, h * PX, 146);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, Y(h), CELL, 3);
    const gr = g.createLinearGradient(0, Y(0.5), 0, CELL); gr.addColorStop(0, 'rgba(60,50,40,0)'); gr.addColorStop(1, 'rgba(60,50,40,0.3)');
    g.fillStyle = gr; g.fillRect(0, Y(0.5), CELL, 0.5 * PX);
  };
  const frame = (x, y, w, h, t = 7) => {    // painted trim frame around an opening
    both('#f4f1ea', '#0f0', x - t, y - t, w + 2 * t, h + 2 * t);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - t, y + h + t - 3, w + 2 * t, 3);
    bump(x - t, y - t, w + 2 * t, t, 0.06); bump(x - t, y, t, h, 0.06); bump(x + w, y, t, h, 0.06);
  };
  const glass = (x, y, w, h, curtain) => {
    const gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, '#5b6f80'); gr.addColorStop(0.45, '#1f2a33'); gr.addColorStop(1, '#131a20');
    both(gr, '#00f', x, y, w, h);                // blue in the mask = window glass, lit at night
    if (curtain) { g.fillStyle = curtain; g.fillRect(x + 3, y + 3, w * 0.3, h - 6); g.fillRect(x + w * 0.7 - 3, y + 3, w * 0.3, h - 6); }
    g.strokeStyle = '#f4f1ea'; m.strokeStyle = '#0f0'; g.lineWidth = m.lineWidth = 4;
    n.strokeStyle = grey(112); n.lineWidth = 4;
    for (const c of [g, m, n]) { c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + h); c.moveTo(x, y + h * 0.4); c.lineTo(x + w, y + h * 0.4); c.stroke(); }
  };
  const shutters = (x, y, w, h, open) => {
    const sw = open ? w * 0.5 : w / 2;
    for (const [sx, ww] of open ? [[x - sw - 6, sw], [x + w + 6, sw]] : [[x, sw], [x + sw, sw]]) {
      both('#e7e2d8', '#0f0', sx, y, ww, h, 168); if (open) bump(sx, y, ww, h, 0.05);
      g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 1.5;
      for (let yy = y + 6; yy < y + h - 4; yy += 7) { g.beginPath(); g.moveTo(sx + 3, yy); g.lineTo(sx + ww - 3, yy); g.stroke(); groove(sx + 4, yy, ww - 8, 3, 140); }
      g.strokeRect(sx + 1, y + 1, ww - 2, h - 2);
    }
  };
  const grille = (x, y, w, h) => {
    g.strokeStyle = '#1b1b1b'; m.strokeStyle = '#000'; g.lineWidth = m.lineWidth = 3;
    for (let xx = x + 8; xx < x + w; xx += 12) bump(xx - 1.5, y, 3, h, 0.075, 0.045);
    for (const yy of [y + 6, y + h - 6]) bump(x, yy - 2, w, 4, 0.085, 0.05);
    for (const c of [g, m]) {
      c.beginPath();
      for (let xx = x + 8; xx < x + w; xx += 12) { c.moveTo(xx, y); c.lineTo(xx, y + h); }
      c.moveTo(x, y + 6); c.lineTo(x + w, y + 6); c.moveTo(x, y + h - 6); c.lineTo(x + w, y + h - 6); c.stroke();
    }
  };
  const door = (arch) => {
    const w = 1.3 * PX, h = 2.4 * PX, x = (CELL - w) / 2, y = Y(2.4);
    frame(x, y, w, h, 9);
    both('#dcd2c2', '#0f0', x, y, w, h, 120); opening(x, y, w, h, 0.17);
    if (arch) { g.fillStyle = '#1d242b'; m.fillStyle = '#000'; for (const c of [g, m]) { c.beginPath(); c.ellipse(x + w / 2, y + 18, w / 2 - 6, 16, 0, Math.PI, 0); c.fill(); } }
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke();
    for (const px of [x + 10, x + w / 2 + 8]) for (const py of [y + (arch ? 40 : 14), y + h * 0.55]) { g.strokeRect(px, py, w / 2 - 18, h * 0.38); groove(px, py, w / 2 - 18, h * 0.38, 104); groove(px + 5, py + 5, w / 2 - 28, h * 0.38 - 10, 124); }
    g.fillStyle = '#c9a646'; g.fillRect(x + w / 2 - 10, y + h * 0.52, 5, 10); g.fillRect(x + w / 2 + 5, y + h * 0.52, 5, 10);
    both('#8d8a82', '#000', x - 12, CELL - 8, w + 24, 8, 180); bump(x - 12, CELL - 8, w + 24, 8, 0.13);       // stone step
  };
  const upperWindow = (kind) => {
    const w = 1.0 * PX, h = 1.6 * PX, x = (CELL - w) / 2, y = Y(0.9 + 1.6);
    frame(x, y, w, h);
    if (kind === 'closed') { shutters(x, y, w, h, false); opening(x, y, w, h, 0.04); }
    else { opening(x, y, w, h, 0.13); glass(x, y, w, h, kind === 'curtain' ? 'rgba(235,225,205,0.85)' : null); if (kind === 'open') shutters(x, y, w, h, true); }
    both('#cfc9bd', '#0f0', x - 12, y + h + 7, w + 24, 7, 200); bump(x - 12, y + h + 5, w + 24, 9, 0.14);        // sill
    if (kind === 'flowers') {
      both('#7a4a2c', '#000', x - 6, y + h - 4, w + 12, 16, 180); bump(x - 6, y + h - 4, w + 12, 14, 0.24); part().flowers = rect(x - 6, y + h - 4, w + 12, 14);
      for (let k = 0; k < 14; k++) { g.fillStyle = r() < 0.5 ? '#3f7d34' : PAINT[(r() * PAINT.length) | 0]; m.fillStyle = '#000';
        const fx = x - 4 + r() * (w + 8), fy = y + h - 10 - r() * 12; for (const c of [g, m]) { c.beginPath(); c.arc(fx, fy, 4 + r() * 3, 0, 7); c.fill(); } }
    }
  };
  const balconyDoor = () => {
    const w = 1.1 * PX, h = 2.3 * PX, x = (CELL - w) / 2, y = Y(2.3);
    frame(x, y, w, h); opening(x, y, w, h, 0.15); glass(x, y, w, h, 'rgba(225,215,195,0.8)'); shutters(x, y, w, h, true);
  };
  const shopShutter = (word, sc) => {
    const w = 2.5 * PX, h = 2.5 * PX, x = (CELL - w) / 2, y = Y(2.5);
    both('#9fa3a6', '#000', x, y, w, h, 112); opening(x, y, w, h, 0.14);
    g.fillStyle = 'rgba(0,0,0,0.22)'; for (let yy = y + 3; yy < y + h; yy += 5) { g.fillRect(x, yy, w, 1.5); groove(x, yy, w, 2, 98); }
    g.fillStyle = '#5a5d60'; g.fillRect(x, y + h - 10, w, 10);
    if (word) sign(word, sc, y - 0.55 * PX);
  };
  const openShop = (word, sc) => {
    const w = 2.5 * PX, h = 2.4 * PX, x = (CELL - w) / 2, y = Y(2.4);
    both('#2a2420', '#000', x, y, w, h, 90); opening(x, y, w, h, 0.42);
    const cafe = r() < 0.5, wall = cafe ? ['#6b4630', '#a87646'] : ['#4e4a40', '#8d8468'], ix = x + 14, iw = w - 28, iy = y + 10, ih = h - 34;
    const gi = g.createLinearGradient(0, iy, 0, iy + ih); gi.addColorStop(0, wall[1]); gi.addColorStop(1, wall[0]); g.fillStyle = gi; g.fillRect(ix, iy, iw, ih);      // back wall, then the sides and the floor going in
    g.fillStyle = 'rgba(20,14,10,0.62)'; for (const e of [0, 1]) { const a = e ? x + w : x, b = e ? ix + iw : ix; g.beginPath(); g.moveTo(a, y); g.lineTo(b, iy); g.lineTo(b, iy + ih); g.lineTo(a, y + h); g.fill(); }
    g.fillStyle = '#4c3a2c'; g.beginPath(); g.moveTo(ix, iy + ih); g.lineTo(ix + iw, iy + ih); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill();
    for (let s = 0; s < 3; s++) {                 // shelves with goods on them
      const sy = iy + 34 + s * 26, x0 = ix + (cafe ? iw * 0.46 : 4), x1 = ix + iw - 4;
      for (let xx = x0 + 2; xx < x1 - 7; xx += 6 + r() * 5) { const bh = 7 + r() * 11, q = [[150, 60, 44], [196, 160, 92], [84, 104, 72], [214, 204, 180], [70, 84, 104], [120, 80, 54]][(r() * 6) | 0], k = 0.7 + r() * 0.4; g.fillStyle = `rgb(${q.map(v => v * k | 0)})`; g.fillRect(xx, sy - bh, 4 + r() * 3, bh); }
      g.fillStyle = '#3b2a1e'; g.fillRect(x0, sy, x1 - x0, 3); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x0, sy + 3, x1 - x0, 5);
    }
    if (cafe) { g.fillStyle = '#23302a'; g.fillRect(ix + 8, iy + 18, iw * 0.34, 44); g.fillStyle = 'rgba(240,236,220,0.75)'; for (let q = 0; q < 6; q++) g.fillRect(ix + 13, iy + 24 + q * 6, 14 + r() * 30, 1.6); }
    both('#5b3d28', '#000', ix + iw * 0.12, y + h * 0.60, iw * 0.62, h * 0.33, 104); g.fillStyle = '#c9a877'; g.fillRect(ix + iw * 0.10, y + h * 0.58, iw * 0.66, 5);       // counter
    for (const q of [0.28, 0.7]) { const lx = x + w * q, ly = iy + 15, gl = g.createRadialGradient(lx, ly + 3, 1, lx, ly + 3, 46); gl.addColorStop(0, 'rgba(255,226,160,0.95)'); gl.addColorStop(0.12, 'rgba(255,196,110,0.5)'); gl.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = gl; g.fillRect(x, y, w, h * 0.7); g.fillStyle = '#1c1714'; g.fillRect(lx - 0.7, y, 1.4, 14); g.fillRect(lx - 5, ly - 4, 10, 4); }
    m.fillStyle = '#00005a'; m.fillRect(ix, iy, iw, ih * 0.72);            // open shops glow at night
    g.fillStyle = '#6b6f73'; g.fillRect(x, y - 8, w, 8);
    if (word) sign(word, sc, y - 0.6 * PX);
  };
  const sign = (word, sc, y) => {
    const [bg, fg] = SIGN_COLS[sc % SIGN_COLS.length], w = 2.7 * PX, h = 0.45 * PX, x = (CELL - w) / 2;
    both(bg, '#000', x, y, w, h, 170); bump(x, Math.max(0, y), w, h + Math.min(0, y), 0.11);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, y + h - 3, w, 3);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 30; g.font = `800 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    while (g.measureText(word).width > w - 16 && fs > 12) { fs -= 2; g.font = `800 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`; }
    g.fillText(word, CELL / 2, y + h / 2 + 1);
  };
  const graffiti = (y0, y1, big) => {
    const word = TAGS[(r() * TAGS.length) | 0], c1 = PAINT[(r() * PAINT.length) | 0], c2 = PAINT[(r() * PAINT.length) | 0];
    const fs = big ? 84 : 46 + r() * 22, cx = CELL / 2 + (r() - 0.5) * 40, cy = y0 + (y1 - y0) * (0.35 + r() * 0.3);
    for (const c of [g, m]) {
      c.save(); c.translate(cx, cy); c.rotate((r() - 0.5) * 0.25); c.transform(1, 0, -0.18, 1, 0, 0);
      c.font = `italic 900 ${fs}px Impact, "Arial Black", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      if (c === g) c.globalAlpha = 0.62; c.lineWidth = fs * 0.10; c.strokeStyle = c === g ? '#1d1a1a' : '#000'; c.strokeText(word, 0, 0);
      if (c === g) { const gr = c.createLinearGradient(0, -fs / 2, 0, fs / 2); gr.addColorStop(0, c1); gr.addColorStop(1, c2); c.fillStyle = gr; } else c.fillStyle = '#000';
      c.fillText(word, 0, 0);
      c.restore();
    }
    g.fillStyle = c1; for (let k = 0; k < 5; k++) g.fillRect(cx - fs + r() * fs * 2, cy + fs * 0.35, 2, 6 + r() * 18);     // drips
    g.strokeStyle = '#111'; g.lineWidth = 2;                                        // a marker tag beside it
    g.beginPath(); let tx = 20 + r() * 60, ty = y1 - 18 - r() * 20; g.moveTo(tx, ty);
    for (let k = 0; k < 7; k++) { tx += 6 + r() * 8; ty += (r() - 0.5) * 16; g.lineTo(tx, ty); } g.stroke();
  };
  const brick = (cy) => {
    both('#9a7a68', '#000', 0, 0, CELL, CELL, 116);
    for (let j = 0, row = 0; j < CELL; j += 7, row++) for (let i = -1; i < 12; i++) { groove(i * 22 + (row % 2) * 11 + 1, j + 1, 20, 5, 126 + (r() * 8 | 0));
      const k = 0.85 + r() * 0.3; g.fillStyle = `rgb(${172 * k | 0},${88 * k | 0},${58 * k | 0})`;
      g.fillRect(i * 22 + (row % 2) * 11 + 1, j + 1, 20, 5);
    }
  };
  const alWindow = (y, h, w = 1.6 * PX) => {
    const x = (CELL - w) / 2;
    both('#c9ccce', '#000', x - 5, y - 5, w + 10, h + 10, 140); opening(x, y, w, h, 0.12);
    glass(x, y, w, h, r() < 0.5 ? 'rgba(220,210,190,0.7)' : null);
    both('#8f8b84', '#000', x - 8, y + h + 5, w + 16, 6, 190); bump(x - 8, y + h + 4, w + 16, 7, 0.10);
  };

  const up = ['open', 'closed', 'curtain', null, null, 'balcony', 'small', 'flowers'];
  up.forEach((k, i) => cell(i, 0, () => {
    plaster();
    if (k === 'balcony') balconyDoor();
    else if (k === 'small') { const w = 0.6 * PX, h = 0.6 * PX, x = (CELL - w) / 2, y = Y(1.6); frame(x, y, w, h, 6); opening(x, y, w, h, 0.13); glass(x, y, w, h); }
    else if (k) upperWindow(k);
    else if (i === 4) { g.strokeStyle = 'rgba(60,52,44,0.45)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(40, 30); g.lineTo(70, 90); g.lineTo(62, 150); g.stroke(); }
  }));
  const gr1 = ['door', 'arch', 'grille', 'grille2', 'blank', 'garage', 'shutter', 'shop'];
  gr1.forEach((k, i) => cell(i, 1, () => {
    plaster(); zocalo();
    if (k === 'door' || k === 'arch') door(k === 'arch');
    else if (k.startsWith('grille')) { const w = 1.1 * PX, h = 1.4 * PX, x = (CELL - w) / 2, y = Y(1.0 + 1.4); frame(x, y, w, h); opening(x, y, w, h, 0.13); glass(x, y, w, h, k === 'grille2' ? 'rgba(230,220,200,0.85)' : null); grille(x, y, w, h); }
    else if (k === 'garage') { const w = 2.4 * PX, h = 2.3 * PX, x = (CELL - w) / 2, y = Y(2.3); frame(x, y, w, h); both('#d8cfbf', '#0f0', x, y, w, h, 116); opening(x, y, w, h, 0.16); g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 2; for (let xx = x + 12; xx < x + w; xx += 14) { g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke(); groove(xx, y, 2, h, 100); } }
    else if (k === 'shutter') shopShutter(SIGNS[0], 0);
    else if (k === 'shop') openShop(SIGNS[1], 1);
  }));
  for (let i = 0; i < 8; i++) cell(i, 2, () => {
    plaster(); zocalo();
    if (i % 2) openShop(SIGNS[2 + i], 2 + i); else { shopShutter(SIGNS[2 + i], 2 + i); if (r() < 0.6) graffiti(Y(2.4), Y(0.3), false); }
  });
  for (let i = 0; i < 8; i++) cell(i, 3, () => { plaster(); zocalo(); graffiti(Y(2.6), Y(0.2), i % 3 === 0); });
  for (let i = 0; i < 8; i++) cell(i, 4, () => {
    brick();
    if (i < 2 || i === 6) alWindow(Y(0.9 + 1.5), 1.5 * PX, i === 1 ? 1.2 * PX : 1.6 * PX);
    if (i === 6) both('#8f8b84', '#000', 10, Y(0.05) - 6, CELL - 20, 10);
    if (i === 3) { const w = 2.6 * PX, h = 2.4 * PX, x = (CELL - w) / 2, y = Y(2.4); both('#555a5e', '#000', x - 4, y - 4, w + 8, h + 4); opening(x, y, w, h, 0.14); glass(x, y, w, h); }
    if (i === 4) { shopShutter(null); graffiti(Y(2.4), Y(0.3), false); }
    if (i === 5) { const w = 1.2 * PX, h = 2.3 * PX, x = (CELL - w) / 2, y = Y(2.3); both('#3a3d40', '#000', x, y, w, h); opening(x, y, w, h, 0.14); glass(x + 8, y + 8, w - 16, h * 0.5); }
    if (i === 7) graffiti(Y(2.6), Y(0.3), true);
  });
  for (let i = 0; i < 8; i++) cell(i, 5, () => {
    both('#ece9e2', '#f00', 0, 0, CELL, CELL);
    g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, 0, CELL, 6);
    if (i < 3) alWindow(Y(0.9 + 1.4), 1.4 * PX, [1.8, 1.4, 2.2][i] * PX);
    if (i === 3) { zocalo(0.5); const w = 2.6 * PX, h = 2.3 * PX, x = (CELL - w) / 2, y = Y(2.3); both('#4a4f53', '#000', x - 4, y - 4, w + 8, h + 4); opening(x, y, w, h, 0.14); glass(x, y, w, h); sign(SIGNS[(i + 5) % SIGNS.length], i, y - 0.55 * PX); }
    if (i === 4) { zocalo(0.5); const w = 1.2 * PX, h = 2.3 * PX, x = (CELL - w) / 2, y = Y(2.3); both('#3a3d40', '#000', x, y, w, h); opening(x, y, w, h, 0.14); }
    if (i === 5) { zocalo(0.5); shopShutter(SIGNS[(i + 6) % SIGNS.length], i + 1); }
    if (i === 6) { zocalo(0.5); graffiti(Y(2.5), Y(0.3), true); }
  });
  cell(0, 6, () => { plaster(false); });
  cell(1, 6, () => { brick(); });
  cell(2, 6, () => { both('#c4bdaf', '#0f0', 0, 0, CELL, CELL, 146); g.strokeStyle = 'rgba(40,36,30,0.2)'; g.lineWidth = 2; for (let y = 0; y < CELL; y += 32) for (let x = (y / 32 % 2) * 24; x < CELL; x += 48) g.strokeRect(x, y, 48, 32); });   // stone plinth, painted like the base band
  cell(3, 6, () => { plaster(); both('#f2efe8', '#0f0', 0, CELL - 26, CELL, 12); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, CELL - 14, CELL, 4); });   // cornice band
  cell(4, 6, () => { brick(); both('#9a9690', '#000', 0, 0, CELL, 14); });            // brick parapet with coping
  cell(5, 6, () => { both('#ece9e2', '#f00', 0, 0, CELL, CELL); both('#b9b5ad', '#000', 0, 0, CELL, 14); });   // painted parapet
  cell(6, 6, () => { plaster(); graffiti(30, CELL - 30, true); });
  cell(7, 6, () => { brick(); graffiti(30, CELL - 30, true); });
  for (let i = 0; i < 8; i++) cell(i, 7, () => { plaster(); zocalo(); shopShutter(null); graffiti(Y(2.4), Y(0.3), i % 2 === 0); });

  const Q = CELL * S, hd = n.getImageData(0, 0, N, N).data, ci = g.getImageData(0, 0, N, N), cd = ci.data, nor = new Uint8Array(N * N * 4), lump = fbm(512, 6, 4, r), h = new Float32Array(Q * Q), bl = new Float32Array(Q * Q), tmp = new Float32Array(Q * Q), BR = Math.round(8 * S);
  for (let cy = 0; cy < AT; cy++) for (let cx = 0; cx < AT; cx++) {
    const X0 = cx * Q, Y0 = cy * Q;
    for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) h[y * Q + x] = hd[((Y0 + y) * N + X0 + x) * 4];
    for (let y = 0; y < Q; y++) { let s = 0; const o = y * Q; for (let x = -BR; x <= BR; x++) s += h[o + Math.min(Q - 1, Math.max(0, x))]; for (let x = 0; x < Q; x++) { tmp[o + x] = s; s += h[o + Math.min(Q - 1, x + BR + 1)] - h[o + Math.max(0, x - BR)]; } }
    const k = 1 / ((2 * BR + 1) ** 2); for (let x = 0; x < Q; x++) { let s = 0; for (let y = -BR; y <= BR; y++) s += tmp[Math.min(Q - 1, Math.max(0, y)) * Q + x]; for (let y = 0; y < Q; y++) { bl[y * Q + x] = s * k; s += tmp[Math.min(Q - 1, y + BR + 1) * Q + x] - tmp[Math.max(0, y - BR) * Q + x]; } }
    for (let x = 0; x < Q; x++) { let sh = 0; for (let y = 0; y < Q; y++) { const p = y * Q + x, v = h[p]; sh = Math.max(v, sh - 3 / S); const a = 1 - 0.42 * Math.min(1, Math.max(0, (bl[p] - v) / 34)) - 0.38 * Math.min(1, (sh - v) / 46), i = ((Y0 + y) * N + X0 + x) * 4; cd[i] *= a; cd[i + 1] *= a; cd[i + 2] *= a; } }
    for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) h[y * Q + x] += (lump[((Y0 + y) & 511) * 512 + ((X0 + x) & 511)] - 0.5) * 34;
    for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) {
      const p = y * Q + x, dx = (h[y * Q + Math.min(Q - 1, x + 1)] - h[y * Q + Math.max(0, x - 1)]) * 0.075, dy = (h[Math.min(Q - 1, y + 1) * Q + x] - h[Math.max(0, y - 1) * Q + x]) * 0.075, l = 1 / Math.sqrt(dx * dx + dy * dy + 1), i = ((Y0 + y) * N + X0 + x) * 4;
      nor[i] = 127.5 - dx * l * 127.5; nor[i + 1] = 127.5 + dy * l * 127.5; nor[i + 2] = 127.5 + l * 127.5; nor[i + 3] = 255;
    }
  }
  g.putImageData(ci, 0, 0); grain(g, N, r, 0.09, 0.14, 8);
  const color = toTex(col, false), mask = toTex(msk, false, false), normal = dataTex(nor, N);
  for (const t of [color, mask, normal]) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; }
  return { color, mask, normal, parts };
}

export const CELLS = {
  colonialUp: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [6, 0], [7, 0], [0, 0], [2, 0]],
  balconyDoor: [5, 0],
  colonialGround: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [0, 1], [2, 1], [4, 1]],
  shops: [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2]],
  graffitiGround: [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [0, 7], [1, 7], [2, 7], [3, 7]],
  brickUp: [[0, 4], [1, 4], [2, 4], [6, 4], [0, 4]],
  brickGround: [[3, 4], [4, 4], [5, 4], [7, 4], [3, 4]],
  concUp: [[0, 5], [1, 5], [2, 5], [0, 5]],
  concGround: [[3, 5], [4, 5], [5, 5], [6, 5]],
  sidePlaster: [0, 6], sideBrick: [1, 6], plinth: [2, 6], cornice: [3, 6], parapetBrick: [4, 6], parapetPaint: [5, 6],
  sideGraffiti: [[6, 6], [7, 6]],
};

export function makeTextures(seed = 1234, LOW = false, P = {}) {
  const r = rng(seed), atlas = facadeAtlas(r, LOW ? 1 : 1.25), roof = roofTiles(r), pav = slabs(r, { N: 512, rows: 8, cols: 4, base: [186, 172, 150], vary: 0.20, joint: '#5a5247' }), sw = sidewalk(r), br = bricks(r), as = asphalt(r), st = stone(r);
  const gr = grass(r), ea = earth(r), la = stones(r, { cells: 11, jit: 0.62, squash: 1.35, gap: 0.05, soft: 0.16, cols: [[146, 137, 121], [128, 121, 110], [156, 142, 118], [116, 112, 104]], joint: [74, 72, 54] }), co = stones(r, { cells: 15, jit: 0.5, squash: 1, gap: 0.07, soft: 0.28, cols: [[142, 137, 127], [126, 122, 116], [158, 149, 134], [114, 109, 104]], joint: [84, 78, 69] }), sl = slabRoad(r), sh = sheetRoof(r), fr = flatRoof(r);
  const own = (name, c, metres, N = LOW ? 512 : 1024) => P => { const p = P[name], t = toTex(p ? fitTo(p.c, N) : c); if (p) { t.repeat.setScalar(metres / p.m); t.userData.skin = true; } return t; }, bump = (name, code, metres) => P => { const p = P[name]; if (!p) return code(); const t = reliefTex(fitTo(p.c, 512), p.relief ?? 2.5); t.repeat.setScalar(metres / p.m); return t; };
  const make = { sheet: own('sheet', sh, 4), flatRoof: own('flatRoof', fr, 4), sidewalk: own('sidewalk', sw, 2.56), stone: own('stone', st, 2), step: own('step', st, 2), stepN: bump('step', () => reliefTex(st, 1.6), 2), roof: own('roof', roof.c, 1.6), bricks: own('bricks', br, 3.2),
    sidewalkN: bump('sidewalk', () => reliefTex(sw, 3.5), 2.56), bricksN: bump('bricks', () => reliefTex(br, 4.5), 3.2), stoneN: bump('stone', () => reliefTex(st, 1.6), 2), roofN: bump('roof', () => dataTex(roof.nor.image.data, roof.nor.image.width), 1.6) };
  const now = {}, on = {}, slot = k => k.replace(/N$/, ''); for (const k in make) { now[k] = make[k](P); on[k] = same(P, slot(k)); }
  const ground = groundLayers([[as, 2.2, 0.82], [br, 4.5, 0.8], [pav, 4.5, 0.72], [sw, 3.5, 0.85], [gr, 3.2, 0.95], [ea, 3.6, 0.95], [la, 4.5, 0.86], [co, 6, 0.7], [sl, 1.6, 0.9], [pav, 4.5, 0.72]], P, LOW);
  return { ...now, ground, parts: atlas.parts, atlasNormal: atlas.normal, grime: grimeTex(r), atlas: atlas.color, atlasMask: atlas.mask,
    repaint(P) { ground.repaint(P); for (const k in make) { const id = same(P, slot(k)); if (id === on[k]) continue; const t = now[k], u = make[k](P); t.dispose(); t.image = u.image; t.repeat.copy(u.repeat); t.needsUpdate = true; on[k] = id; } } };
}
