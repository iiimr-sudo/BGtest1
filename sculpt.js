import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const dist = (p, x, y, z) => {
  if (p.e) { const a = (x - p.e[0]) / p.s[0], b = (y - p.e[1]) / p.s[1], c = (z - p.e[2]) / p.s[2], l = Math.sqrt(a * a + b * b + c * c); if (l < 1e-6) return -Math.min(...p.s); const g = Math.sqrt((a / p.s[0]) ** 2 + (b / p.s[1]) ** 2 + (c / p.s[2]) ** 2); return l * (l - 1) / g; }
  const ax = p.a[0], ay = p.a[1], az = p.a[2], bx = p.b[0] - ax, by = p.b[1] - ay, bz = p.b[2] - az, h = clamp(((x - ax) * bx + (y - ay) * by + (z - az) * bz) / (bx * bx + by * by + bz * bz || 1)); return Math.hypot(x - ax - bx * h, y - ay - by * h, z - az - bz * h) - (p.r + ((p.q ?? p.r) - p.r) * h);
};
const reach = p => p.e ? [p.e.map((v, i) => v - p.s[i]), p.e.map((v, i) => v + p.s[i])] : [0, 1].map(m => p.a.map((v, i) => m ? Math.max(v + p.r, p.b[i] + (p.q ?? p.r)) : Math.min(v - p.r, p.b[i] - (p.q ?? p.r))));

export function sculpt(parts, { cell = 0.5, k = 0.8, top = null, lump = 0, floor = -1e9 } = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of parts) if (!p.cut) { const [a, b] = reach(p); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], a[i]); hi[i] = Math.max(hi[i], b[i]); } } for (let i = 0; i < 3; i++) { lo[i] -= cell * 2; hi[i] += cell * 2; } lo[1] = Math.max(lo[1], floor - cell);
  const N = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz).fill(1e3), at = (i, j, l) => i + nx * (j + ny * l);
  for (const p of parts) {
    const s = p.k ?? k, m = s + cell * 3, [a, b] = reach(p), r = [0, 1, 2].map(i => [Math.max(0, Math.floor((a[i] - m - lo[i]) / cell)), Math.min(N[i] - 1, Math.ceil((b[i] + m - lo[i]) / cell))]);
    for (let l = r[2][0]; l <= r[2][1]; l++) for (let j = r[1][0]; j <= r[1][1]; j++) for (let i = r[0][0]; i <= r[0][1]; i++) {
      const x = lo[0] + i * cell, y = lo[1] + j * cell, z = lo[2] + l * cell, o = at(i, j, l); let d = dist(p, x, y, z), f = F[o]; if (d > m) continue; if (lump && !p.cut) d += lump * (p.n ?? 1) * Math.sin(x * 1.3 + z * 0.7) * Math.sin(y * 1.1 + x * 0.4) * Math.sin(z * 1.2 + y * 0.6);
      if (p.cut) { d = -d; const h = clamp(0.5 - 0.5 * (f - d) / s); F[o] = f + (d - f) * h + s * h * (1 - h); } else { const h = clamp(0.5 + 0.5 * (f - d) / s); F[o] = f + (d - f) * h - s * h * (1 - h); }
    }
  }
  const V = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], c = new Float32Array(8);
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { c[q] = F[at(i + (q & 1), j + (q >> 1 & 1), l + (q >> 2))]; if (c[q] < 0) m |= 1 << q; } if (!m || m === 255) continue; let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of E) if ((m >> a & 1) !== (m >> b & 1)) { const t = c[a] / (c[a] - c[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; } V[at(i, j, l)] = P.length / 3; P.push(lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (l + z / n) * cell);
  }
  const quad = (a, b, d, e, turn) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; turn ? I.push(a, d, b, a, e, d) : I.push(a, b, d, a, d, e); };
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = F[at(i, j, l)] < 0; if (o !== F[at(i + 1, j, l)] < 0) quad(V[at(i, j - 1, l - 1)], V[at(i, j, l - 1)], V[at(i, j, l)], V[at(i, j - 1, l)], !o); if (o !== F[at(i, j + 1, l)] < 0) quad(V[at(i - 1, j, l - 1)], V[at(i - 1, j, l)], V[at(i, j, l)], V[at(i, j, l - 1)], !o); if (o !== F[at(i, j, l + 1)] < 0) quad(V[at(i - 1, j - 1, l)], V[at(i, j - 1, l)], V[at(i, j, l)], V[at(i - 1, j, l)], !o);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const nr = g.attributes.normal, col = new Float32Array(P.length), S = parts.filter(p => !p.cut).map(p => ({ p, c: new THREE.Color(p.c || '#888'), k: p.k ?? k })), T = top ? (Array.isArray(top) ? top : [top]).map(q => new THREE.Color(q)) : null, w = new THREE.Color();
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2]; let R = 0, G = 0, B = 0, W = 0, f = 0; for (const s of S) { const d = dist(s.p, x, y, z); if (d > 2.5 * s.k + cell) continue; const e = Math.exp(-Math.max(0, d + 0.2 * cell) / (0.28 * s.k + 0.12 * cell)); R += s.c.r * e; G += s.c.g * e; B += s.c.b * e; f += (s.p.f ?? 0) * e; W += e; } if (!W) W = 1; w.setRGB(R / W, G / W, B / W);
    if (T) { const n = 0.5 + 0.5 * Math.sin(x * 0.9 + z * 1.7) * Math.sin(z * 0.8 - y * 1.1), up = clamp((nr.getY(i / 3) - 0.62 + 1.1 * (f / W) + 0.3 * (n - 0.5)) * 2.2) * clamp(f / W * 3); w.lerp(T[Math.floor(n * 0.999 * T.length)], up); } const v = 0.93 + 0.14 * Math.sin(x * 2.1) * Math.sin(y * 1.7 + 1) * Math.sin(z * 2.3); col[i] = w.r * v; col[i + 1] = w.g * v; col[i + 2] = w.b * v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}

export function hide({ size = 1.6, bump = 0.5, rough = 0.95, fog = true, dark = 0.35, stretch = [1, 1, 1], vert = '', head = '', uniforms = {}, frag = '', rest = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, fog }); m.customProgramCacheKey = () => 'hide' + [size, bump, dark, stretch, vert, head, frag, rest].join('|');
  m.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'varying vec3 vHide;\n' + (rest ? 'attribute vec3 aRest;\n' : '') + head + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHide = ' + (rest ? 'aRest' : 'position') + ';\n' + vert);
    s.fragmentShader = `varying vec3 vHide;\nuniform mat3 normalMatrix;\n${head}\nfloat hh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\nfloat hn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y), mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }\nfloat h3(vec3 p, vec2 w){ return 0.55 * hn(p) + 0.3 * mix(0.5, hn(p * 2.7), w.x) + 0.15 * mix(0.5, hn(p * 6.1), w.y); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 hp = vHide * vec3(${stretch.map(v => v.toFixed(3)).join(',')}) * ${size.toFixed(3)}; float hw = length(fwidth(hp)); vec2 hf = vec2(1.0 - smoothstep(0.15, 0.4, hw), 1.0 - smoothstep(0.06, 0.17, hw)); float hg = h3(hp, hf); diffuseColor.rgb *= ${(1 - dark).toFixed(3)} + ${(2 * dark).toFixed(3)} * hg;\n${frag}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ const float he = 0.09; vec3 g = normalMatrix * (vec3(h3(hp + vec3(he,0,0), hf), h3(hp + vec3(0,he,0), hf), h3(hp + vec3(0,0,he), hf)) - hg) / he; normal = normalize(normal - ${bump.toFixed(3)} * (1.0 - smoothstep(0.3, 1.1, hw)) * (g - normal * dot(g, normal))); }`); };
  return m;
}
export const solidMesh = (g, m, o = {}) => { const q = new THREE.Mesh(g, m); q.castShadow = o.cast !== false; q.receiveShadow = o.get !== false; q.frustumCulled = o.cull === true; return q; };
