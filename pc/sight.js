import * as THREE from 'three';
export const EYE = { sees: () => true, few: new Set() };      // street.js, houses.js and crowd.js ask here. few: small things of which only the nearest throw a shadow
const fnv = s => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return x >>> 0; };
export function keyOf(o) {
  const g = o.geometry, b = o.boundingSphere || g.boundingSphere, e = o.matrixWorld.elements; if (!b || !g.attributes.position) return 0; const c = b.center, r = v => Math.round(v * 4) / 4, x = e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12], y = e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13], z = e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14];
  return fnv([o.name, g.attributes.position.count, g.index ? g.index.count : 0, o.isInstancedMesh ? o.count : 1, r(x), r(y), r(z), r(b.radius)].join());
}
export function still(roots, box) { const out = [], c = new THREE.Vector3(); for (const r of roots) if (r) { r.updateMatrixWorld(true); r.traverseVisible(o => { if (!o.isMesh || o.isSkinnedMesh || !(o.layers.mask & 1) || (o.isInstancedMesh && !o.frustumCulled) || !o.frustumCulled || o.userData.moving) return; const b = o.boundingSphere || o.geometry.boundingSphere; if (!b || !(b.radius < 220)) return; c.copy(b.center).applyMatrix4(o.matrixWorld); if (c.x + b.radius > box[2] + 140 || c.x - b.radius < box[0] - 140 || -c.z + b.radius > box[3] + 140 || -c.z - b.radius < box[1] - 140) return; const m = [].concat(o.material)[0]; if (!m.visible || m.isShaderMaterial || !m.depthTest) return; out.push(o); }); } return out; }
export async function loadSight(url) { try { const r = await fetch(url); if (!r.ok) return null; const b = new Uint8Array(await r.arrayBuffer()), V = new DataView(b.buffer), n = V.getUint32(4, true); if (V.getUint32(0, true) !== 0x31544753) return null; return { ...JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))), b, at: 8 + n }; } catch (e) { console.error('sight', e); return null; } }
export class Sight {
  constructor(D, { list, renderer, dark, onChange }) {
    this.D = D; this.dark = dark; this.onChange = onChange; this.on = true; this.now = null; this.O = []; const at = new Map(D.keys.map((k, i) => [k, i]));
    for (const o of list) { const i = at.get(keyOf(o)); if (i !== undefined) this.O.push([o, i]); } this.known = [this.O.length, list.length];
    const L = D.len, R = this.rows = new Uint8Array(L * D.rows), b = D.b; let p = D.at; for (const l of D.layers) { l.base = new Int16Array(b.slice(p, p += l.w * l.h * 2).buffer); l.row = new Uint16Array(b.slice(p, p += l.w * l.h * 2).buffer); } for (let k = 0; k < R.length;) { const v = b[p++]; if (v) R[k++] = v; else k += b[p++]; } D.b = null;
    this.part = Math.ceil(D.keys.length / 8); this.swap = []; const SM = renderer.shadowMap, draw = SM.render, me = this;
    SM.render = function (...a) { for (const o of me.swap) o.layers.mask ^= 1; for (const o of EYE.few) { o.userData.all = o.count; o.count = Math.min(o.count, o.userData.cast ?? o.count); } draw.apply(this, a); for (const o of EYE.few) o.count = o.userData.all; for (const o of me.swap) o.layers.mask ^= 1; };      // the shadows have a list of their own
  }
  find(x, y, z) { for (const l of this.D.layers) { const i = Math.floor((x - l.x0) / l.q), j = Math.floor((y - l.y0) / l.q); for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= l.w || v >= l.h) continue; const k = v * l.w + u, r = l.row[k], h = z - l.base[k] / 100; if (r === 65535) continue; if (h >= l.lo && h < l.hi) return r; if (!a && !b) break; } } return -1; }
  look(cam) {
    const p = cam.position, r = this.on ? this.find(p.x, -p.z, p.y) : -1, d = this.dark(), n = d < 0.02 ? 1 : d > 0.98 ? 2 : 3, k = r * 4 + n; if (k === this.now) return; this.now = k; this.r = r; this.swap.length = 0;
    const R = this.rows, o0 = r * this.D.len, P = this.part; let seen = 0; for (const [o, i] of this.O) { const c = i >> 3, m = 1 << (i & 7), v = r < 0 || R[o0 + c] & m, s = r < 0 || n & 1 && R[o0 + P + c] & m || n & 2 && R[o0 + 2 * P + c] & m; if (v) { o.layers.mask |= 1; seen++; } else o.layers.mask &= ~1; if (!!v !== !!s) this.swap.push(o); } this.seen = seen;
    if (this.onChange) this.onChange();
  }
  static async open(url, o) { const D = await loadSight(url); if (!D) return null; const s = new Sight(D, o); EYE.sees = (x, y) => s.sees(x, y); return s; }
  sees(x, y) { if (!(this.r >= 0)) return true; const a = this.D.area, i = Math.floor((x - a.x0) / a.q), j = Math.floor((y - a.y0) / a.q); if (i < 0 || j < 0 || i >= a.w || j >= a.h) return true; const k = j * a.w + i; return !!(this.rows[this.r * this.D.len + 3 * this.part + (k >> 3)] & 1 << (k & 7)); }
}
