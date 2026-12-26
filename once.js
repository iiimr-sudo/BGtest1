import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { etc } from './etc.js';
const have = new Map(); export const ONCE = { n: 0, mb: 0 };
const key = b => { const n = b.byteLength >> 2, a = new Uint32Array(b.byteOffset % 4 || b.byteLength % 4 ? (b.buffer || b).slice(b.byteOffset || 0, (b.byteOffset || 0) + n * 4) : b.buffer || b, b.buffer && !(b.byteOffset % 4 || b.byteLength % 4) ? b.byteOffset : 0, n); let x = 2166136261, y = 40503; for (let i = 0; i < n; i++) { x = Math.imul(x ^ a[i], 16777619); y = Math.imul(y + a[i], 2654435761) ^ (y >>> 13); } return b.byteLength + '.' + (x >>> 0) + '.' + (y >>> 0); };
export const once = (l = new GLTFLoader()) => l.register(p => ({
  name: 'once', loadTexture(i) {
    const t = p.json.textures[i], q = p.json.images && p.json.images[t.source], kept = k => have.get(k).then(x => { const m = x.image; if (m) { ONCE.n++; ONCE.mb += m.width * m.height * 5.33 / 1048576; } return x; });
    if (q && q.uri && !/^(data|blob):/.test(q.uri)) { const k = q.uri.replace(/.*\//, '') + '|' + JSON.stringify(p.json.samplers ? p.json.samplers[t.sampler] || {} : {}); if (have.has(k)) return kept(k); const w = p.loadTexture(i); have.set(k, w); w.catch(() => have.delete(k)); return w; }      // the computer version online: pictures that many models share lie beside them (make_pc.py)
    if (!q || q.bufferView === undefined) return null;      // the usual way
    return p.getDependency('bufferView', q.bufferView).then(b => {
      const k = key(b) + '|' + JSON.stringify(p.json.samplers ? p.json.samplers[t.sampler] || {} : {}); if (have.has(k)) return kept(k);
      const w = q.mimeType === 'image/etc2' ? Promise.resolve(etc(b)) : p.loadTexture(i); have.set(k, w); w.catch(() => have.delete(k)); return w;
    });
  },
  afterRoot(r) { for (const s of r.scenes) s.traverse(o => { const g = o.geometry, d = g && g.userData; if (!d || !(d.q || d.u)) return;
    if (d.q) { const a = g.attributes.position.array, [x, y, z, k] = d.q, P = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) { P[i] = x + a[i] * k; P[i + 1] = y + a[i + 1] * k; P[i + 2] = z + a[i + 2] * k; } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); delete d.q; }
    if (d.u) { const a = g.attributes.uv.array, [u, v, k, l] = d.u, U = new Float32Array(a.length); for (let i = 0; i < a.length; i += 2) { U[i] = u + a[i] * k; U[i + 1] = v + a[i + 1] * l; } g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); delete d.u; } }); }
}));
