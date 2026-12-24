const TAU = Math.PI * 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function free(solid, x, y, d, want = 0, sweep = 0) {
  let best = null, bs = -1e9; for (let i = 0; i < 24; i++) { const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * TAU / 24; let r = 0; const clear = b => { let q = 0; for (let s = 0.4; s <= d + 0.5; s += 0.3) { if (solid(x + Math.cos(b) * s, y + Math.sin(b) * s)) break; q = s; } return q; }; r = Math.min(clear(a - 0.12), clear(a + 0.12 + Math.max(0, sweep)), clear(a), sweep < 0 ? clear(a + sweep) : 99); const s = Math.min(r, d) * 2 - Math.abs(wrap(a - want)) * 0.8; if (s > bs) { bs = s; best = [a, Math.min(d, Math.max(0.8, r - 0.35))]; } } return best;
}
export const ease = k => k * k * (3 - 2 * k), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
