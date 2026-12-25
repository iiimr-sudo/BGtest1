const LEN = [], DIST = []; { let b = 3; for (let i = 0; i < 28; i++) { const x = i < 8 ? 0 : (i >> 2) - 1; LEN.push([b, x]); b += 1 << x; } LEN.push([258, 0]); b = 1; for (let i = 0; i < 30; i++) { const x = i < 4 ? 0 : (i >> 1) - 1; DIST.push([b, x]); b += 1 << x; } }
function tree(L) { const n = new Uint16Array(16), at = new Uint16Array(16), S = new Uint16Array(L.length); for (const l of L) n[l]++; n[0] = 0; for (let i = 1; i < 16; i++) at[i] = at[i - 1] + n[i - 1]; for (let i = 0; i < L.length; i++) if (L[i]) S[at[L[i]]++] = i; return { n, S }; }
export function gunzip(B) {
  let p = 10, bits = 0, have = 0, o = 0; const f = B[3], size = new DataView(B.buffer, B.byteOffset, B.byteLength).getUint32(B.length - 4, true), out = new Uint8Array(size);
  if (B[0] !== 31 || B[1] !== 139) throw new Error('not packed'); if (f & 4) p += 2 + B[p] + B[p + 1] * 256; for (const k of [8, 16]) if (f & k) { while (B[p]) p++; p++; } if (f & 2) p += 2;
  const get = n => { while (have < n) { bits |= B[p++] << have; have += 8; } const v = bits & ((1 << n) - 1); bits >>>= n; have -= n; return v; };
  const sym = T => { let c = 0, first = 0, i = 0; for (let l = 1; l < 16; l++) { c |= get(1); const n = T.n[l]; if (c - n < first) return T.S[i + c - first]; i += n; first = (first + n) << 1; c <<= 1; } throw new Error('broken'); };
  const FL = tree([...Array(144).fill(8), ...Array(112).fill(9), ...Array(24).fill(7), ...Array(8).fill(8)]), FD = tree(Array(30).fill(5)), ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  for (let end = 0; !end;) {
    end = get(1); const kind = get(2); let L = FL, D = FD;
    if (kind === 0) { bits = have = 0; const n = B[p] | B[p + 1] << 8; p += 4; out.set(B.subarray(p, p + n), o); p += n; o += n; continue; }
    if (kind === 2) { const nl = get(5) + 257, nd = get(5) + 1, nc = get(4) + 4, C = new Uint8Array(19); for (let i = 0; i < nc; i++) C[ORDER[i]] = get(3); const T = tree(C), A = new Uint8Array(nl + nd); for (let i = 0; i < nl + nd;) { const s = sym(T); if (s < 16) { A[i++] = s; continue; } const v = s === 16 ? A[i - 1] : 0; let r = s === 16 ? 3 + get(2) : s === 17 ? 3 + get(3) : 11 + get(7); while (r--) A[i++] = v; } L = tree(A.subarray(0, nl)); D = tree(A.subarray(nl)); }
    for (;;) { const s = sym(L); if (s < 256) { out[o++] = s; continue; } if (s === 256) break; const [lb, lx] = LEN[s - 257], n = lb + get(lx), [db, dx] = DIST[sym(D)], d = db + get(dx); for (let i = 0; i < n; i++, o++) out[o] = out[o - d]; }
  }
  if (o !== size) throw new Error('broken'); return out;
}
const own = window.fetch.bind(window);
let came = 0, told = 0; function count(n) {      // the big files count on the loading screen: over a phone's connection they take a while
  came += n; const m = Math.floor(came / 1048576), s = document.getElementById('status'); if (m <= told || !s || !/^(Loading|Cargando) /.test(s.textContent)) return; told = m; s.textContent = `Loading the models… ${m} MB`;
}
window.fetch = async (u, how) => {
  const s = typeof u === 'string' ? u : u.url || String(u); if (!/models\/light\/[^?#]*\.(glb|etc)$/.test(s)) return own(u, how);
  const r = await own(s + '.gz', how && { cache: how.cache }); if (!r.ok) return r; if (typeof DecompressionStream === 'function' && r.body) return new Response(r.body.pipeThrough(new TransformStream({ transform(b, c) { count(b.length); c.enqueue(b); } })).pipeThrough(new DecompressionStream('gzip'))); const b = new Uint8Array(await r.arrayBuffer()); count(b.length); return new Response(gunzip(b));
};
