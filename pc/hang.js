export const REACH = 1.95;          // from the feet to the hands
const OFF = 0.24, UP_T = 0.62, SIDE_V = 1.25, STEP_V = 4.7;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export function makeHang({ S, RIDE, G, ground, roofAt, ROOFS, input, press: P, jump, pad, EV, comboAdd, flash, tell }) {
  let told = false;
  const wall = (x, y, z) => { const g = ground(x, y); return g.hard && g.z > z ? g : null; };
  const march = (x, y, cx, cy, z, far) => {
    if (wall(x, y, z)) return null; let a = 0;
    for (let b = 0.05; b <= far; b += 0.05) { if (wall(x + cx * b, y + cy * b, z)) { for (let i = 0; i < 4; i++) { const m = (a + b) / 2; if (wall(x + cx * m, y + cy * m, z)) b = m; else a = m; } return b; } a = b; }
    return null;
  };
  function edge(x, y, cx, cy, z, far) {
    const d = march(x, y, cx, cy, z, far); if (d === null) return null; const wx = x + cx * d, wy = y + cy * d;
    let nx = -cx, ny = -cy; { const w = 0.14, a = march(x - cy * w, y + cx * w, cx, cy, z, far + 0.3), b = march(x + cy * w, y - cx * w, cx, cy, z, far + 0.3); if (a !== null && b !== null && Math.abs(a - b) < 0.4) { const tx = -cy * 2 * w + cx * (a - b), ty = cx * 2 * w + cy * (a - b), l = Math.hypot(tx, ty); nx = -ty / l; ny = tx / l; if (nx * cx + ny * cy > 0) { nx = -nx; ny = -ny; } } }
    const ix = wx - nx * 0.08, iy = wy - ny * 0.08, ri = roofAt(ix, iy), R = ri >= 0 ? ROOFS()[ri] : null; let top = ground(ix, iy).z, out = 0.02;
    if (R && R.own) { let q = R.own.F.at(ix, iy); for (let o = 0; o <= 1; o += 0.05) { const h = R.own.F.at(wx + nx * o, wy + ny * o); if (h !== h || (q === q && Math.abs(h - q) > 0.2)) break; q = h; out = o; } if (q === q) top = q; out = Math.max(0.02, out - 0.08); }      // the roof hangs over the wall: follow it to its end
    else if (R && R.s > 0) { out = Math.max(0.02, tiles(R, wx, wy)); top = R.zt - out * 0.45; } else if (R && R.par) top = R.top;
    return { nx, ny, wx, wy, x: wx + nx * out, y: wy + ny * out, top, out };
  }
  function tiles(R, x, y) { const r = R.ring; let b = 1e9, v = 0; if (R.ov) for (let i = 0; i < r.length; i++) { const [ax, ay] = r[i], [bx, by] = r[(i + 1) % r.length], dx = bx - ax, dy = by - ay, q = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - ax - dx * q, y - ay - dy * q); if (d < b) { b = d; v = R.ov[i]; } } return v; }
  const place = (h, dz = 0) => { const x = h.x + h.nx * h.d, y = h.y + h.ny * h.d, z = h.top - REACH + RIDE + dz; S.snap.x += S.x - x; S.snap.y += S.y - y; S.snap.z += S.z - z; S.x = x; S.y = y; S.z = z; };
  function take(e) {
    S.hang = { ...e, d: OFF, u: 0, T: 0, sh: 0, ph: 0, wait: 0, held: true }; S.fair = true; S.vz = 0; S.v = 0; S.lean = 0; S.climb = 0; place(S.hang); EV.push({ t: 'tap' });
    if (S.runT > 0 && !S.combo.hung) { S.combo.hung = true; comboAdd('Ledge Grab', 150); S.runT = Math.min(S.run0, S.runT + 1.5); }
    if (!told) { told = true; flash('Got it', false, tell('W pulls you up · A and D along the edge · S lets go · Space jumps off', 'Up pulls you up · left and right along the edge · down lets go · {x} jumps off')); }
    return true;
  }
  const free = (v, vz, back) => { const h = S.hang; S.hang = null; S.noHang = 0.45; S.fair = true; S.v = v; S.vz = vz; if (back) S.th = Math.atan2(h.ny, h.nx); };
  function room(h) {
    for (const k of [0.5, 0.36, 0.22]) { const x = h.x - h.nx * (h.out + k), y = h.y - h.ny * (h.out + k), g = ground(x, y); if (g.z > h.top - 1.3 && g.z < h.top + 0.75) return { x, y, z: g.z, slim: k < 0.5 }; }      // a narrow wall: stand on top of it
    return null;
  }

  return {
    air(dt, fwd) {
      if (S.noHang > 0) S.noHang -= dt; const feet = S.z - RIDE, cx = Math.cos(S.th), cy = Math.sin(S.th);
      if (!S.stepped && S.vz > -4) { if (jump() && march(S.x, S.y, cx, cy, feet + 0.8, 0.85) !== null) { P('ollie'); const e = edge(S.x, S.y, cx, cy, feet + 0.8, 0.85); S.stepped = true; S.vz = STEP_V; S.v = Math.min(S.v, 1.5); EV.push({ t: 'wallkick', p: [e.wx + e.nx * 0.02, e.wy + e.ny * 0.02, feet + 0.25], n: [e.nx, e.ny], soft: true }); return false; } }
      const want = pad.on ? !!(pad.b && pad.b.r1) : fwd || input('grab'); if (!want || S.noHang > 0 || S.vz > 3.4) return false;
      const e = edge(S.x, S.y, cx, cy, feet + 1.0, 1.1); if (!e) return false; const r = e.top - feet, gap = (S.x - e.x) * e.nx + (S.y - e.y) * e.ny;
      if (r > REACH + 0.14 || r < 1.05 || gap > 0.78 || -(cx * e.nx + cy * e.ny) < 0.5) return false;
      if (!pad.on && !input('grab') && S.vz > 0 && r - S.vz * S.vz / (2 * G) < 1.4) return false;      // this jump is high enough to walk on by itself
      return take(e);
    },
    over() {
      if (!(pad.on ? pad.b && pad.b.r1 : input('grab')) || S.noHang > 0) return false; const cx = Math.cos(S.th), cy = Math.sin(S.th), z = S.z - RIDE, e = edge(S.x + cx * 0.75, S.y + cy * 0.75, -cx, -cy, z - 0.7, 1.4);
      if (!e || Math.abs(e.top - z) > 1.1 || ground(e.x + e.nx * 0.3, e.y + e.ny * 0.3).z > e.top - 1.6) return false; return take(e);
    },
    off() { free(3, 2.5, true); },
    step(dt, can) {
      const h = S.hang; h.T += dt; if (!can) { S.hang = null; return; }
      { const e = wrap(Math.atan2(-h.ny, -h.nx) - S.th); S.th += Math.sign(e) * Math.min(Math.abs(e), Math.max(3, Math.abs(e) * 14) * dt); }
      if (h.u > 0) {                       // pulling up: first straight up, then over the edge
        h.u = Math.min(1, h.u + dt / UP_T); const to = h.to, a = ss(0, 0.8, h.u), b = ss(0.42, 1, h.u), z0 = h.top - REACH, hi = Math.max(h.top, to.z), z = h.u < 0.8 ? z0 + (hi - z0) * a : hi + (to.z - hi) * ss(0.8, 1, h.u), sx = h.x + h.nx * OFF, sy = h.y + h.ny * OFF;
        S.x = sx + (to.x - sx) * b; S.y = sy + (to.y - sy) * b; S.z = z + RIDE; h.d = (S.x - h.x) * h.nx + (S.y - h.y) * h.ny;
        if (h.u >= 1) { S.hang = null; S.fair = false; S.v = input('push') && !to.slim ? 2.2 : 0; S.vz = 0; S.stepped = false; EV.push({ t: 'land', k: 0.6 }); if (S.runT > 0) comboAdd('Up and Over', 200); }
        return;
      }
      const up = input('push'), dn = input('brake'); if (!up && !dn) h.held = false; else if (up && h.T > 0.45) h.held = false;      // keep pushing and it goes straight on up
      if (jump() && h.T < 0.35) P('ollie');      // the second press of a double jump, a little late
      else if (jump()) { P('ollie'); free(4.2, 4.2, true); EV.push({ t: 'pop' }); return; }
      if (dn && !h.held) { free(0, 0); return; }
      if (up && !h.held && h.T > 0.16) { const to = room(h); if (to) { h.to = to; h.u = 1e-3; h.sh = 0; EV.push({ t: 'tap' }); return; } if (!h.no) { h.no = true; flash('No way up here', false, 'Try further along'); } }
      const s = (input('right') ? 1 : 0) - (input('left') ? 1 : 0); h.sh += (s - h.sh) * Math.min(1, dt * 12); if (Math.abs(h.sh) < 0.04) { h.sh = 0; return; } const rx = -h.ny * Math.sign(h.sh), ry = h.nx * Math.sign(h.sh), m = Math.abs(h.sh) * SIDE_V * dt, z = h.top - 0.95; h.ph += m * 7;
      if ((h.wait -= dt) > 0) return;      // a breath after a corner
      const turn = e => { Object.assign(h, e, { d: OFF, wait: 0.22 }); place(h); };
      const go = e => { const a = Math.min(1, dt * 9), was = { x: h.x, y: h.y, top: h.top, nx: h.nx, ny: h.ny }; Object.assign(h, e); h.x = was.x + rx * m + (e.x - was.x - rx * m) * a; h.y = was.y + ry * m + (e.y - was.y - ry * m) * a; h.top = was.top + (e.top - was.top) * a; const nx = was.nx + (e.nx - was.nx) * a, ny = was.ny + (e.ny - was.ny) * a, l = Math.hypot(nx, ny) || 1; h.nx = nx / l; h.ny = ny / l; h.d = OFF; S.x = h.x + h.nx * OFF; S.y = h.y + h.ny * OFF; S.z = h.top - REACH + RIDE; }, same = e => e && Math.abs(e.top - h.top) < 0.4 && ground(e.x + e.nx * OFF, e.y + e.ny * OFF).z < e.top - 1.5;
      const block = march(S.x, S.y, rx, ry, z, 0.34); if (block !== null) { const e = edge(S.x, S.y, rx, ry, z, 0.4); if (same(e) && e.nx * h.nx + e.ny * h.ny < 0.5) turn(e); else h.sh = 0; return; }      // into a corner
      const e = edge(h.wx + rx * m + h.nx * (h.out + 0.3), h.wy + ry * m + h.ny * (h.out + 0.3), -h.nx, -h.ny, z, h.out + 0.65); if (same(e)) { go(e); h.no = false; return; }
      const c = edge(h.wx + rx * 0.9 - h.nx * 0.3, h.wy + ry * 0.9 - h.ny * 0.3, -rx, -ry, z, 1.1); if (same(c) && c.nx * rx + c.ny * ry > 0.7) turn(c); else h.sh = 0;      // round the outside of a corner, or the end of it
    },
    edge,
  };
}
