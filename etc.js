import * as THREE from 'three';
import { LIGHT } from './light.js';
const CAN = (() => { if (!LIGHT) return false; const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('webgl2'); if (!g) return false; const ok = !!g.getExtension('WEBGL_compressed_texture_etc'), l = g.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); return ok; })();
const FORM = CAN ? [THREE.RGB_ETC2_Format, THREE.RGBA_ETC2_EAC_Format] : null;
export const ETC = { can: CAN, n: 0, mb: 0 };
const T = [[2, 8], [5, 17], [9, 29], [13, 42], [18, 60], [24, 80], [33, 106], [47, 183]].map(([a, b]) => [a, b, -a, -b]);
const A = [[-3, -6, -9, -15, 2, 5, 8, 14], [-3, -7, -10, -13, 2, 6, 9, 12], [-2, -5, -8, -13, 1, 4, 7, 12], [-2, -4, -6, -13, 1, 3, 5, 12], [-3, -6, -8, -12, 2, 5, 7, 11], [-3, -7, -9, -11, 2, 6, 8, 10], [-4, -7, -8, -11, 3, 6, 7, 10], [-3, -5, -8, -11, 2, 4, 7, 10], [-2, -6, -8, -10, 1, 5, 7, 9], [-2, -5, -8, -10, 1, 4, 7, 9], [-2, -4, -8, -10, 1, 3, 7, 9], [-2, -5, -7, -10, 1, 4, 6, 9], [-3, -4, -7, -10, 2, 3, 6, 9], [-1, -2, -3, -10, 0, 1, 2, 9], [-4, -6, -8, -9, 3, 5, 7, 8], [-3, -5, -7, -9, 2, 4, 6, 8]];
function open(d, w, h, alpha) {
  const o = new Uint8ClampedArray(w * h * 4), W = (w + 3) >> 2, H = (h + 3) >> 2; let p = 0; const c = [0, 0, 0, 0, 0, 0], s3 = v => v > 3 ? v - 8 : v;
  for (let by = 0; by < H; by++) for (let bx = 0; bx < W; bx++) {
    let a = 0; if (alpha) { a = p; p += 8; } const b0 = d[p], b1 = d[p + 1], b2 = d[p + 2], b3 = d[p + 3], b4 = d[p + 4], b5 = d[p + 5], b6 = d[p + 6], b7 = d[p + 7], diff = b3 & 2, flip = b3 & 1; p += 8; const B2 = (b2 >> 3) + s3(b2 & 7);
    if (diff && (B2 < 0 || B2 > 31)) {
      const x6 = v => v << 2 | v >> 4, x7 = v => v << 1 | v >> 6, R0 = x6(b0 >> 1 & 63), G0 = x7((b0 & 1) << 6 | b1 >> 1 & 63), B0 = x6((b1 & 1) << 5 | b2 & 24 | (b2 & 3) << 1 | b3 >> 7), RH = x6((b3 >> 2 & 31) << 1 | b3 & 1), GH = x7(b4 >> 1), BH = x6((b4 & 1) << 5 | b5 >> 3), RV = x6((b5 & 7) << 3 | b6 >> 5), GV = x7((b6 & 31) << 2 | b7 >> 6), BV = x6(b7 & 63);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = bx * 4 + x, Y = by * 4 + y; if (X >= w || Y >= h) continue; const k = (Y * w + X) * 4; o[k] = (x * (RH - R0) + y * (RV - R0) + 4 * R0 + 2) >> 2; o[k + 1] = (x * (GH - G0) + y * (GV - G0) + 4 * G0 + 2) >> 2; o[k + 2] = (x * (BH - B0) + y * (BV - B0) + 4 * B0 + 2) >> 2; o[k + 3] = 255; }
    } else {
      if (diff) for (let i = 0; i < 3; i++) { const v = i ? i > 1 ? b2 : b1 : b0, q = v >> 3, r = q + s3(v & 7); c[i] = q << 3 | q >> 2; c[i + 3] = r << 3 | r >> 2; } else for (let i = 0; i < 3; i++) { const v = i ? i > 1 ? b2 : b1 : b0; c[i] = (v >> 4) * 17; c[i + 3] = (v & 15) * 17; }
      const t0 = T[b3 >> 5], t1 = T[b3 >> 2 & 7], hi = b4 << 8 | b5, lo = b6 << 8 | b7;
      for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { const X = bx * 4 + x, Y = by * 4 + y; if (X >= w || Y >= h) continue; const i = x * 4 + y, two = flip ? y > 1 : x > 1, m = (two ? t1 : t0)[(hi >> i & 1) << 1 | lo >> i & 1], j = two ? 3 : 0, k = (Y * w + X) * 4; o[k] = c[j] + m; o[k + 1] = c[j + 1] + m; o[k + 2] = c[j + 2] + m; o[k + 3] = 255; }
    }
    if (alpha) { const base = d[a], mul = d[a + 1] >> 4, t = A[d[a + 1] & 15]; for (let i = 0; i < 16; i++) { const X = bx * 4 + (i >> 2), Y = by * 4 + (i & 3); if (X >= w || Y >= h) continue; const bit = 16 + 3 * i, q = a + (bit >> 3), v = (d[q] << 8 | (d[q + 1] || 0)) >> (13 - (bit & 7)) & 7; o[(Y * w + X) * 4 + 3] = base + mul * t[v]; } }
  }
  return new Uint8Array(o.buffer);
}
const gone = t => { for (const m of t.mipmaps) m.data = null; };      // the chip has it
export function etc(buf, { repeat = true } = {}) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf), V = new DataView(b.buffer, b.byteOffset); if (b[0] !== 69 || b[1] !== 84) throw new Error('not a packed picture'); const w = V.getUint16(4, true), h = V.getUint16(6, true), n = b[8], alpha = b[9], mips = []; let o = 16;
  for (let l = 0; l < n; l++) { const W = Math.max(1, w >> l), H = Math.max(1, h >> l), s = Math.ceil(W / 4) * Math.ceil(H / 4) * (alpha ? 16 : 8); mips.push({ data: b.subarray(o, o + s), width: W, height: H }); o += s; }
  let t; ETC.n++; ETC.mb += (o - 16) / 1048576;
  let form = FORM && FORM[alpha ? 1 : 0];
  if (form) { t = new THREE.CompressedTexture(mips, w, h, form); t.onUpdate = gone; }
  else { const l = matchMedia('(pointer:coarse)').matches && w * h > 65536 && n > 1 ? 1 : 0, m = mips[l]; t = new THREE.DataTexture(open(m.data, m.width, m.height, alpha), m.width, m.height); t.generateMipmaps = n > 1; t.userData.most = Infinity; t.userData.asEtc = o - 16; }
  t.minFilter = n > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t;
}
const plain = new THREE.TextureLoader();
export async function pic(name, dir = 'models/') {
  if (LIGHT) try { const r = await fetch(dir + 'light/' + name.replace(/\.\w+$/, '.etc')); if (!r.ok) throw new Error(r.status); const t = etc(await r.arrayBuffer(), { repeat: false }); t.colorSpace = THREE.SRGBColorSpace; return t; } catch (e) { console.error('no light copy of', name, e); }
  const t = await plain.loadAsync(dir + name); t.colorSpace = THREE.SRGBColorSpace; return t;
}
