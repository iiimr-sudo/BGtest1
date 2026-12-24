import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const have = new Map(); export const ONCE = { n: 0, mb: 0 };
const key = b => { const n = b.byteLength >> 2, a = new Uint32Array(b.byteOffset % 4 || b.byteLength % 4 ? (b.buffer || b).slice(b.byteOffset || 0, (b.byteOffset || 0) + n * 4) : b.buffer || b, b.buffer && !(b.byteOffset % 4 || b.byteLength % 4) ? b.byteOffset : 0, n); let x = 2166136261, y = 40503; for (let i = 0; i < n; i++) { x = Math.imul(x ^ a[i], 16777619); y = Math.imul(y + a[i], 2654435761) ^ (y >>> 13); } return b.byteLength + '.' + (x >>> 0) + '.' + (y >>> 0); };
export const once = (l = new GLTFLoader()) => l.register(p => ({
  name: 'once', loadTexture(i) {
    const t = p.json.textures[i], q = p.json.images && p.json.images[t.source]; if (!q || q.bufferView === undefined) return null;      // the usual way
    return p.getDependency('bufferView', q.bufferView).then(b => {
      const k = key(b) + '|' + JSON.stringify(p.json.samplers ? p.json.samplers[t.sampler] || {} : {}); if (have.has(k)) return have.get(k).then(x => { const m = x.image; if (m) { ONCE.n++; ONCE.mb += m.width * m.height * 5.33 / 1048576; } return x; });
      const w = p.loadTexture(i); have.set(k, w); w.catch(() => have.delete(k)); return w;
    });
  }
}));
