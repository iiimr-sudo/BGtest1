import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Body, STYLE } from './body.js';
import { gait, solvePose } from './rider.js';
import { PLAY } from './clips.js';
import { passerby, DOCTORS } from './cast.js';
import { who, build, FOLK, TALL } from './folk.js';
const PACE = { old: 0.6, heavy: 0.85, hurry: 1.3 };      // old people take their time, some are late (folk.js, build)
import { wearBoth, bare, detail } from './model.js';
import { LIGHT } from './light.js';
import { EYE } from './sight.js';
const stand = o => o.kind === 'walk' || (o.hx ?? o.x) === undefined ? null : [o.hx ?? o.x, o.hy ?? o.y];      // where somebody stands for good; walkers: nowhere

const BARE = { quality: 0.12, sheet: 32 };      // what hides under a model
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function rng(s) { let a = (s * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const JOY = ['cheer', 'cheer-2', 'cheer-3', 'cheer-2', 'clap', 'laugh'], FRIGHT = ['startle', 'startle-2'], has = a => PLAY.now ? a.filter(n => PLAY.now.m[n]) : [];
export class Life {
  constructor({ L, H, ground, insideBuilding, stairInfo, RAILS, LEDGES, FURN, sfx, LOW, avoid = () => false }) {
    Object.assign(this, { H, ground, insideBuilding, stairInfo, sfx }); this.group = new THREE.Group(); this.t = 0; this.r = rng(20261221); const r = this.r, [x0, y0, x1, y1] = L.box, P0 = L.spawns[0];
    this.inBox = (x, y, m = 4) => x > x0 + m && x < x1 - m && y > y0 + m && y < y1 - m;
    this.roads = L.roads.filter(o => o.c !== 'steps').map(o => { const pts = [], d = [0]; for (let i = 0; i < o.p.length; i += 2) pts.push([o.p[i], o.p[i + 1]]); for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, d, len: d[d.length - 1], w: o.w || 4, road: o.c === 'road', lane: FURN.lanes ? FURN.lanes[L.roads.indexOf(o)] : null }; }).filter(o => o.len > 12);
    this.clear = (x, y, m) => !insideBuilding(x, y) && !stairInfo(x, y, 0.6) && !RAILS.some(q => q.kind !== 3 && q.kind !== 5 && q.kind !== 7 && seg(x, y, q.ax, q.ay, q.bx, q.by) < m) && !LEDGES.some(q => seg(x, y, q.ax, q.ay, q.bx, q.by) < q.w / 2 + m) && [0, 1, 2, 3, 4, 5].every(k => !insideBuilding(x + Math.cos(k * 1.05) * m, y + Math.sin(k * 1.05) * m));
    this.people = []; const nW = LOW ? 7 : 17, nP = LOW ? 4 : 8, opt = { quality: LOW ? 0.42 : 0.5, sheet: LOW ? 256 : 512, shells: 0 };
    this.opt = opt; const mk = (type, o) => { const spec = DOCTORS[o.part] || passerby(r, type), id = who(type, this.people.length, o.part, stand(o)), b = new Body(id ? { ...spec, ...build(id) } : spec, { ...opt, ...(id ? BARE : null), height: (spec.fem ? 0.90 : 0.96) + r() * 0.09 }); if (TALL[id]) b.root.scale.setScalar(TALL[id]); if (id) wearBoth(b, FOLK.now[id].near, FOLK.now[id].far); return add(b, spec, type, id, o); }; const add = (b, spec, type, id, o) => { this.group.add(b.root); const p = { b, spec, type, id, own: id ? build(id) : spec, n: this.people.length, E: { hip: V3(0, 0.93, 0), lean: V3(0, 0.5, 0.03), tw: 0, hipTw: 0, fF: V3(0.09, 0.05, 0), fB: V3(-0.09, 0.05, 0), yF: 0.15, yB: -0.15, pF: 0, pB: 0, hF: V3(), hB: V3(), look: 0, nod: 0 }, ph: r() * 3, sp: 1.05 + r() * 0.5, cheer: 0, jump: 0, x: 0, y: 0, z: 0, th: 0, off: 0, seed: r() * 100, v: 0, ...o }; this.people.push(p); return p; };
    this.npc = (type, x, y, th, part) => mk(type, { part, kind: 'chat', npc: true, hx: x, hy: y, hth: th, x, y, th, bx: x, by: y, z: H(x, y) });      // someone who gives you a job (jobs.js)
    this.hero = (b, spec, x, y, th) => add(b, spec, 'hero', null, { kind: 'chat', npc: true, hx: x, hy: y, hth: th, x, y, th, bx: x, by: y, z: H(x, y), ph: 0, sp: 1, seed: 3 });      // the skater you were before (swap.js)
    this.driver = (type, part) => { const p = mk(type, { part, kind: 'cart', on: false }); p.b.root.visible = false; return p; };      // sits in a cart (events.js) and is moved from there
    for (let i = 0; i < nW; i++) mk(['student', undefined, undefined, 'ruana', undefined, 'elder', 'student'][i % 7], { kind: 'walk', gone: true });
    const spots = []; for (let k = 0; k < 400 && spots.length < Math.ceil(nP / 2); k++) { const a = r() * TAU, d = 6 + r() * 15, x = P0.x + Math.cos(a) * d, y = P0.y + Math.sin(a) * d; if (!this.clear(x, y, 1.5) || avoid(x, y) || Math.abs(H(x + 1, y) - H(x - 1, y)) > 0.3 || spots.some(s => Math.hypot(s[0] - x, s[1] - y) < 7) || Math.hypot(x - P0.x, y - P0.y) < 5) continue; spots.push([x, y, r() * TAU]); }
    spots.forEach(([x, y, a], i) => { for (const s of [0, 1]) { if (this.people.length >= nW + nP) return; mk(i % 2 && s ? 'student' : i === 0 && s ? 'ruana' : undefined, { kind: 'chat', hx: x + Math.cos(a + s * Math.PI) * 0.55, hy: y + Math.sin(a + s * Math.PI) * 0.55, hth: a + (s ? 0 : Math.PI) + (r() - 0.5) * 0.4 }); } });
    for (const p of this.people) if (p.kind === 'chat') { p.x = p.hx; p.y = p.hy; p.th = p.hth; p.z = H(p.x, p.y); }
    const birds = []; const homes = [];
    for (let k = 0; k < 600 && homes.length < (LOW ? 4 : 8); k++) { const near = homes.length < 3 ? P0 : L.spawns[(r() * L.spawns.length) | 0], a = r() * TAU, d = 5 + r() * (homes.length < 3 ? 22 : 40), x = near.x + Math.cos(a) * d, y = near.y + Math.sin(a) * d; if (this.inBox(x, y, 8) && this.clear(x, y, 1.6) && homes.every(h => Math.hypot(h.x - x, h.y - y) > 11)) homes.push({ x, y, t: 0, up: false }); }
    for (const h of homes) { const n = 6 + (r() * 6 | 0); for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 1.7; birds.push({ h, x: h.x + Math.cos(a) * d, y: h.y + Math.sin(a) * d, z: 0, th: r() * TAU, s: 0.9 + r() * 0.25, ph: r() * 10, fly: 0, vx: 0, vy: 0, vz: 0, c: r() }); } }
    for (const b of birds) { b.gx = b.x; b.gy = b.y; b.z = ground(b.x, b.y).z; } this.birds = birds; this.homes = homes;
    const el = (rx, ry, rz, x, y, z, col, rot = 0, seg2 = 8) => { const g = new THREE.SphereGeometry(1, seg2, Math.max(5, seg2 - 2)); g.scale(rx, ry, rz); if (rot) g.rotateZ(rot); g.translate(x, y, z); return paint(g, col); };
    const bg = mergeGeometries([el(0.115, 0.06, 0.058, 0, 0.1, 0, 0x7d8794, 0.25), el(0.05, 0.05, 0.043, 0.085, 0.145, 0, 0x3f6b60, 0.7), el(0.036, 0.034, 0.032, 0.118, 0.19, 0, 0x59636f), paint(new THREE.ConeGeometry(0.009, 0.034, 5).rotateZ(-Math.PI / 2).translate(0.162, 0.187, 0), 0x2b2b2b), el(0.075, 0.011, 0.034, -0.135, 0.08, 0, 0x4d5661, 0.18), paint(new THREE.CylinderGeometry(0.005, 0.005, 0.06, 4).translate(0.0, 0.03, 0.02), 0xc4554a), paint(new THREE.CylinderGeometry(0.005, 0.005, 0.06, 4).translate(0.0, 0.03, -0.02), 0xc4554a)]);
    const wing = s => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0.06, 0, 0, -0.07, 0, 0, 0.05, 0, s * 0.12, -0.08, 0, s * 0.13, -0.05, 0, s * 0.27], 3)); g.setIndex(s > 0 ? [0, 1, 2, 1, 3, 2, 2, 3, 4] : [0, 2, 1, 1, 2, 3, 2, 4, 3]); g.computeVertexNormals(); return g; };
    const im = (g, m) => { const o = new THREE.InstancedMesh(g, m, Math.max(1, birds.length)); o.frustumCulled = false; o.castShadow = true; this.group.add(o); return o; };
    this.bB = im(bg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })); const wm = new THREE.MeshStandardMaterial({ color: 0x97a1ad, roughness: 0.8, side: THREE.DoubleSide }); this.bW = [im(wing(1), wm), im(wing(-1), wm)];
    { const c = new THREE.Color(); birds.forEach((b, i) => { c.set(b.c < 0.65 ? 0xffffff : b.c < 0.85 ? 0xc9c0b4 : 0x8a8f99); this.bB.setColorAt(i, c); }); }
    this.dog = makeDog(); this.group.add(this.dog.g); let dx = P0.x, dy = P0.y; for (let k = 0; k < 200; k++) { const a = r() * TAU, d = 4 + r() * 8, x = P0.x + Math.cos(a) * d, y = P0.y + Math.sin(a) * d; if (this.clear(x, y, 1)) { dx = x; dy = y; break; } } Object.assign(this.dog, { x: dx, y: dy, hx: dx, hy: dy, z: H(dx, dy), th: 0, v: 0, ph: 0, sit: 1, bark: 3, met: false, tr: [] });
    this.near = 0;
  }
  walkLat(R, s, side) {
    const M = (R.walk || (R.walk = [new Map(), new Map()]))[side > 0 ? 1 : 0], i = Math.round(s), v = []; for (let k = -2; k <= 2; k++) { if (!M.has(i + k)) M.set(i + k, this.paved(R, i + k, side)); const q = M.get(i + k); if (q) v.push(q); }
    if (v.length > 2) return side * v.sort((a, b) => a - b)[v.length >> 1]; const o = R.lane; if (!o) return side * (R.w / 2 + 0.75); const h = o.hw[side > 0 ? 1 : 0]; return side * (h[Math.max(0, Math.min(h.length - 1, Math.round(s / R.len * (h.length - 1))))] + 0.62);
  }
  paved(R, s, side) {      // how far from the middle of the road the free part of the sidewalk lies; 0: no kerb here
    const Z = []; for (let d = 0.4; d < 7; d += 0.1) { const [x, y] = this.at(R, s, side * d); if (this.insideBuilding(x, y)) break; const z = this.H(x, y); Z.push([d, z, this.ground(x, y).z - z > 0.25]); }
    let k = 2; while (k < Z.length && !(Z[k][1] - Z[k - 2][1] > 0.07 && Z[k][1] - Z[k - 2][1] < 0.3)) k++; if (k >= Z.length) return 0; k++;
    let a = 0, b = 0, from = -1; for (let i = k; i <= Z.length; i++) { const free = i < Z.length && !Z[i][2] && Math.abs(Z[i][1] - Z[i - 2][1]) < 0.1; if (free && from < 0) from = i; if (!free && from >= 0) { if (b - a < 0.9 && Z[i - 1][0] - Z[from][0] > b - a) { a = Z[from][0]; b = Z[i - 1][0]; } from = -1; } }
    return b - a < 0.15 ? 0 : Math.min((a + b) / 2, a + 1.1);
  }
  at(R, s, lat) { s = clamp(s, 0, R.len); let i = 0; while (i < R.d.length - 2 && R.d[i + 1] < s) i++; const [ax, ay] = R.pts[i], [bx, by] = R.pts[i + 1], l = R.d[i + 1] - R.d[i] || 1, t = (s - R.d[i]) / l, ux = (bx - ax) / l, uy = (by - ay) / l; return [ax + (bx - ax) * t - uy * lat, ay + (by - ay) * t + ux * lat, Math.atan2(uy, ux)]; }
  twin(p, x, y, m) { return p.id ? this.people.find(q => q !== p && q.id === p.id && !q.gone && !q.out && Math.hypot(q.x - x, q.y - y) < m) : null; }      // the same face close by
  place(p, S, first) {                    // put a walker on a street near you, not right in front of the camera
    for (let k = 0; k < 24; k++) {
      const R = this.roads[(this.r() * this.roads.length) | 0], s = this.r() * R.len, side = this.r() < 0.5 ? 1 : -1, lat = R.road ? this.walkLat(R, s, side) : side * R.w * (0.08 + this.r() * 0.26), [x, y, a] = this.at(R, s, lat), d = Math.hypot(x - S.x, y - S.y);
      if (d < (first ? 9 : 34) || d > 78 || !this.inBox(x, y) || this.insideBuilding(x, y) || this.twin(p, x, y, 26)) continue; const ahead = Math.abs(wrap(Math.atan2(y - S.y, x - S.x) - S.th)); if (!first && ahead < 0.9 && d < 48) continue;
      if (this.stairInfo(x, y, 1) && this.r() < 0.6) continue; Object.assign(p, { R, s, lat, l0: lat, dir: this.r() < 0.5 ? 1 : -1, x, y, z: this.H(x, y), th: a, gone: false, off: 0, lost: 0 }); return true;
    } return false;
  }
  cheer(x, y, rad, k = 1) { let n = 0; for (const p of this.people) if (!p.gone && Math.hypot(p.x - x, p.y - y) < rad) { if (!p.soon) p.soon = { t: Math.random() * 0.5, T: 1.9 + Math.random() * 1.9 }; n++; } if (n) this.sfx.cheer(Math.min(1, (0.3 + n * 0.12) * k)); return n; }
  update(dt, S, moving, camera) {
    this.t += dt; const t = this.t, first = !this.started; this.started = true; let calls = 0;
    const vx = S.air ? S.vx : Math.cos(S.th) * (S.v || 0), vy = S.air ? S.vy : Math.sin(S.th) * (S.v || 0);
    for (const p of this.people) {
      if (p.kind === 'run' && p.out) { p.b.root.visible = false; continue; }
      if (p.kind === 'cart') { this.drive(p, dt, S, t); continue; }
      if (p.gone || (p.kind === 'walk' && Math.hypot(p.x - S.x, p.y - S.y) > 86)) { if (!this.place(p, S, first)) { p.gone = true; p.b.root.visible = false; continue; } }
      if (p.kind === 'walk' && p.id && ((p.tw = (p.tw || 0) - dt) <= 0)) {      // two with the same face never walk side by side: out of sight one goes somewhere else, in sight they part
        p.tw = 0.8; const q = this.twin(p, p.x, p.y, 14); if (q) { const far = Math.hypot(p.x - S.x, p.y - S.y), off = Math.abs(wrap(Math.atan2(p.y - S.y, p.x - S.x) - S.th)) > 1.2; if (far > 34 || (off && far > 12)) { if (!this.place(p, S, first)) { p.gone = true; p.b.root.visible = false; continue; } } else if (p.R) { const [ax, ay] = this.at(p.R, p.s + p.dir * 2, p.lat), h = Math.hypot(ax - q.x, ay - q.y), n = Math.hypot(p.x - q.x, p.y - q.y); if (h < n && (q.kind !== 'walk' || q.n < p.n)) { p.dir *= -1; p.tw = 4; } } }
      }
      const dx = p.x - S.x, dy = p.y - S.y, d = Math.hypot(dx, dy), vis = (this.eye ? Math.hypot(p.x - this.eye.x, p.y - this.eye.y) : d) < 80 && !p.out && !(camera && Math.hypot(p.x - camera.position.x, p.y + camera.position.z) < 1.35 && Math.abs(p.z + 1 - camera.position.y) < 1.6); /* nobody's head in the picture */ p.b.root.visible = vis; if (!vis && p.kind === 'chat') continue;
      let v = 0, th = p.th;
      const close = (vx * dx + vy * dy) / (moving + 0.01), miss = Math.abs(-vy * dx + vx * dy) / (moving + 0.01); let dodge = 0;
      if (Math.abs(p.z + 0.5 - S.z) < 2 && moving > 2 && close > -0.3 && close < 1 + moving * 0.7 && miss < 1.0) dodge = Math.sign(-vy * dx + vx * dy) || 1; if (dodge && !p.scare) { p.scare = 1; p.jump = 0.45; const R = has(FRIGHT); if (R.length && p.kind !== 'run' && !p.fr) p.fr = { n: R[(Math.random() * R.length) | 0], t: 0 }; }
      if (p.fr && (p.fr.t += dt) >= PLAY.now.m[p.fr.n].T) p.fr = null; if (p.soon && (p.soon.t -= dt) <= 0) { const R = has(JOY); if (!(p.cheer > 0) && R.length) p.joy = R[(Math.random() * R.length) | 0]; p.cheer = Math.max(p.cheer, p.soon.T); p.soon = null; }      // nobody answers at the same moment as his neighbour, nor in the same way
      p.scare = Math.max(0, (p.scare || 0) - dt * 0.8);
      if (p.kind === 'walk') {
        const R = p.R, look = p.s + p.dir * 1.1; v = p.sp * (PACE[p.own && p.own.pace] || 1) * (p.cheer > 0 || (p.fr && p.fr.t < 1.35) ? 0 : 1) * (dodge ? 0.3 : 1) * (p.cam > 0 ? 0 : 1) * (1 + 0.85 * (this.wet || 0));
        if (look < 0.3 || look > R.len - 0.3) { const [ex, ey] = p.dir > 0 ? R.pts[R.pts.length - 1] : R.pts[0], opt = this.roads.filter(q => q !== R && (Math.hypot(q.pts[0][0] - ex, q.pts[0][1] - ey) < 4 || Math.hypot(q.pts[q.pts.length - 1][0] - ex, q.pts[q.pts.length - 1][1] - ey) < 4)); if (opt.length && Math.random() < 0.85) { const q = opt[(Math.random() * opt.length) | 0], st = Math.hypot(q.pts[0][0] - ex, q.pts[0][1] - ey) < 4; p.R = q; p.s = st ? 0.4 : q.len - 0.4; p.dir = st ? 1 : -1; p.l0 = q.road ? this.walkLat(q, p.s, Math.sign(p.lat || 1)) : Math.sign(p.lat || 1) * q.w * 0.25; } else p.dir = -p.dir; }
        if (this.shut) { const [ax, ay] = this.at(p.R, p.s + p.dir * 1.7, p.lat); if (this.shut(p.x, p.y, ax, ay)) p.dir = -p.dir; }      // a shut gate ahead (gate.js): turn round
        p.s += p.dir * v * dt; if (R.road) p.l0 = this.walkLat(R, p.s, Math.sign(p.l0 || 1)); let want = p.l0; const [tx, ty] = this.at(p.R, p.s + p.dir * 1.4, want + Math.sign(want) * 0.35); if (this.insideBuilding(tx, ty)) want *= 0.35; else { const [qx, qy] = this.at(p.R, p.s + p.dir * 1.3, want), g = this.ground(qx, qy); if (g.z - this.H(qx, qy) > 0.32 && !this.stairInfo(qx, qy, 0.2)) want *= 0.2; }
        p.lat += (want - p.lat) * Math.min(1, dt * 1.6); let [nx, ny, a] = this.at(p.R, p.s, p.lat); if (this.insideBuilding(nx, ny)) { if (Math.abs(p.lat) > 0.3) p.lat *= 0.6; else { p.dir = -p.dir; p.s += p.dir * 0.7; } [nx, ny, a] = this.at(p.R, p.s, p.lat); if (this.insideBuilding(nx, ny) && ++p.lost > 40) p.gone = true; } else p.lost = 0; const ox = p.off * Math.cos(p.offA || 0), oy = p.off * Math.sin(p.offA || 0); th = v > 0.05 ? Math.atan2(ny + oy - p.y, nx + ox - p.x) : p.th; if (v > 0.05 && Math.hypot(nx + ox - p.x, ny + oy - p.y) < 0.002) th = p.dir > 0 ? a : a + Math.PI; p.bx = nx; p.by = ny;
      } else { p.bx = p.hx; p.by = p.hy; th = p.hth; if (p.kind === 'run') { v = p.rv; dodge = 0; } }      // run: police and thieves, moved from their own files
      let busy = false; const car = this.car && Math.abs(p.bx - this.car.x) + Math.abs(p.by - this.car.y) < 13 ? this.car : this.bus; if (car && p.kind !== 'run' && Math.abs(p.bx - car.x) + Math.abs(p.by - car.y) < 26) {      // and out of the way of the chiva, to whichever side is nearer
        const B = car, [f, l] = B.local(p.bx, p.by), side = p.bs || Math.sign(l) || 1; if (f > -5.2 && f < 6.5 + B.v * 1.6 && Math.abs(l) < 2.3) { const need = 2.35 - side * l; p.bs = side; if (B.v > 0.5 || f < 5.2) { p.offA = B.th + side * Math.PI / 2; p.off = Math.min(need, p.off + dt * 2.6); busy = true; } if (p.kind === 'walk') p.s -= p.dir * v * dt; } else p.bs = 0;
      }
      if (busy) dodge = 0; else if (dodge) { p.offA = Math.atan2(vy, vx) + dodge * Math.PI / 2; p.off = Math.min(1.5, p.off + dt * 5); } else p.off *= Math.exp(-dt * 0.9);
      if (p.kind !== 'run' && Math.abs(p.z + 0.5 - S.z) < 1.8 && d < 0.6 && d > 0.01) { p.off = Math.min(1.6, p.off + (0.6 - d)); p.offA = Math.atan2(dy, dx); }
      let px = p.bx + Math.cos(p.offA || 0) * p.off, py = p.by + Math.sin(p.offA || 0) * p.off; if (this.insideBuilding(px, py)) { px = p.bx; py = p.by; } p.x = px; p.y = py;
      const watch = p.kind !== 'run' && (p.cheer > 0 || (p.npc && d < 9) || (d < 13 && (moving > 3 || p.scare > 0))); if (p.cheer > 0) { p.cheer -= dt; th = Math.atan2(-dy, -dx); } else if (p.scare > 0.4 || p.fr) th = Math.atan2(-dy, -dx); else if (p.cam > 0) { p.cam -= dt; if (p.cam < 4) th = Math.atan2(-dy, -dx); if (d > 24) p.cam = 0; }
      p.th += wrap(th - p.th) * Math.min(1, dt * 7); p.v += (v - p.v) * Math.min(1, dt * 6);
      const g = this.ground(p.x, p.y), hz = this.H(p.x, p.y), gz = !p.up && (g.roof >= 0 || g.z - hz > 1.2) ? hz : g.z; /* up: they stand on a roof (stories.js) */ if (p.lift !== undefined) p.z = p.lift; else p.z += (gz - p.z) * Math.min(1, dt * 12);
      if (!vis) continue; p.skip = ((p.skip || 0) + 1) % (d > 45 ? 4 : d > 25 ? 2 : 1); p.since = (p.since || 0) + dt; p.far = d > 45; p.ph += (PLAY.now ? PLAY.now.paceOf(p, p.v) : p.v * 0.74) * dt; if (p.jump > 0) p.jump -= dt;
      p.b.root.position.set(p.x, p.z + (p.jump > 0 ? 0.16 * Math.sin(Math.PI * p.jump / 0.45) : 0), -p.y); p.b.root.rotation.y = p.th + Math.PI / 2; p.b.mesh.castShadow = d < 40; if (p.b.model) detail(p.b, d); else if (p.b.fuzz) p.b.fuzz.visible = d < 9;
      if (p.skip === 0) { this.pose(p, dt, watch ? wrap(Math.atan2(-dy, -dx) - p.th) : null, t); calls++; }
    }
    this.pigeons(dt, S, moving); this.dogStep(dt, S, moving); this.near = calls; if (this.phones) this.inHands();
  }
  filming(S, n) {
    if (!this.phones || n < 2) return; const free = this.phones.filter(o => !o.p); if (!free.length) return; const L = this.people.filter(p => !p.gone && !p.far && p.kind !== 'run' && !p.act && !p.fr && !p.umb && !p.sal && !(p.cam > 0) && !(p.scare > 0) && !(p.cheer > 0) && Math.abs(p.z - S.z) < 4).map(p => [Math.hypot(p.x - S.x, p.y - S.y), p]).filter(q => q[0] > 2.5 && q[0] < 13).sort((a, b) => a[0] - b[0]).slice(0, Math.min(free.length, n - 1)); L.forEach(([, p], i) => { free[i].p = p; p.cam = 4.2 + i * 0.35; });
  }
  inHands() {
    const put = (m, p, s, up, turn) => { const J = p.b.J['a' + s]; m.position.copy(J); p.b.root.localToWorld(m.position); m.position.y += up; m.rotation.y = p.b.root.rotation.y + turn; };
    for (const o of this.phones) { const p = o.p; if (p && (p.gone || !(p.cam > 0) || p.cheer > 0)) { p.cam = 0; o.p = null; } o.m.visible = !!o.p && o.p.cam < 3.8; if (o.m.visible) put(o.m, o.p, 'F', -0.01, Math.PI); }
    if (!this.cups) return; if ((this.cupT = (this.cupT || 0) - 1) <= 0) { this.cupT = 90; const L = this.people.filter(p => !p.gone && !p.far && !p.act && p.kind === 'chat' && p.seed % 3 < 1).slice(0, this.cups.length); this.cups.forEach((m, i) => { m.userData.p = L[i] || null; }); }
    for (const m of this.cups) { const p = m.userData.p; m.visible = !!p && !p.gone && !p.far && !(p.cheer > 0) && !(p.scare > 0.35); if (m.visible) put(m, p, 'B', -0.07, 0); }
  }
  hand(p, side, out, up, fwd) { const E = p.E, v = side > 0 ? E.hF : E.hB, sx = p.b.shoulder, k = 0.28, c = Math.cos(E.tw), s = Math.sin(E.tw), o = side * (sx + out); v.x += (E.hip.x + E.lean.x + c * o + s * fwd - v.x) * k; v.y += (E.hip.y + E.lean.y + up - 0.098 - v.y) * k; v.z += (E.hip.z + E.lean.z - s * o + c * fwd - v.z) * k; }
  pose(p, dt, look, t) {
    const E = p.E, a = clamp(p.v / 1.3), A = 0.27 * a, f = gait(p.ph, A, 0.07 * a), b = gait(p.ph + 0.5, A, 0.07 * a), sw = Math.sin(TAU * p.ph), q = t + p.seed; E.hipTw = -0.12 * sw * a; E.tw = 0.16 * sw * a; E.hip.set(0.015 * sw * a + (1 - a) * 0.02 * Math.sin(q * 0.4), 0.925 + 0.014 * a * Math.cos(TAU * 2 * p.ph + 0.6) + 0.004 * Math.sin(q * 1.7), 0); E.lean.set(0, 0.5, 0.025 + 0.02 * a + (p.spec.age ? 0.07 : 0));
    E.fF.set(0.085, 0.05 + f[1], f[0]); E.fB.set(-0.085, 0.05 + b[1], b[0]); E.pF = f[2] * a * 0.7; E.pB = b[2] * a * 0.7; if (a < 0.1) { E.fF.set(0.11, 0.05, 0.02); E.fB.set(-0.11, 0.05, -0.03); } E.look += ((look === null ? 0.25 * Math.sin(q * 0.31) * (1 - a) : clamp(look, -1.1, 1.1)) - E.look) * 0.12; E.nod = p.kind === 'chat' ? 0.05 * Math.sin(q * 2.3) : 0.02;
    if (p.cheer > 0) { const c = Math.sin(q * 15); if (p.seed % 2 < 1) { this.hand(p, 1, 0.08, 0.42 + 0.06 * c, 0.1); this.hand(p, -1, 0.08, 0.42 - 0.06 * c, 0.1); } else { this.hand(p, 1, -0.13 + 0.05 * c, -0.06, 0.34); this.hand(p, -1, -0.13 + 0.05 * c, -0.06, 0.34); } E.hip.y += 0.02 * Math.abs(c); }
    else if (p.scare > 0.35) { this.hand(p, 1, 0.1, 0.02, 0.3); this.hand(p, -1, 0.1, 0.05, 0.28); }
    else if (p.kind === 'chat') { const g = Math.max(0, Math.sin(q * 0.55 + p.seed)); this.hand(p, 1, 0.05, -0.46 + 0.24 * g, 0.06 + 0.22 * g + 0.05 * Math.sin(q * 4) * g); this.hand(p, -1, 0.04, -0.46, 0.05); }
    else { this.hand(p, 1, 0.045, -0.47, 0.05 - sw * 0.2 * a); this.hand(p, -1, 0.045, -0.47, 0.05 + sw * 0.2 * a); }
    if (p.umb && this.wet > 0.05 && p.scare <= 0.35 && p.cheer <= 0) this.hand(p, 1, -0.05, 0.05, 0.2);      // holding an umbrella
    if (p.sal && p.scare <= 0.35 && p.cheer <= 0) for (let i = 0; i < 9; i++) this.hand(p, -1, -0.05, 0.27, 0.15);      // saluting (frente.js)
    const film = p.cam > 0 && p.cam < 4 && p.scare <= 0.35 && p.cheer <= 0; if (film) for (let i = 0; i < 9; i++) this.hand(p, 1, -0.13, 0.1, 0.33);
    const C = PLAY.now, h = Math.min(0.1, p.since || dt); p.since = 0; if (p.b.alive) this.face(p, dt, look, t); if (!C) return solvePose(p.b, E);
    solvePose(p.b, E, 0, null, true); if (!C.street(p, p.v, h, !p.far && p.cheer <= 0 && p.scare <= 0.35 && !(p.umb && this.wet > 0.05) && !p.sal && !film, p.fr ? p.fr.n : p.cheer > 0 ? p.joy || 'cheer' : p.act ? p.act : p.kind !== 'chat' ? '' : p.talk ? (p.seed % 2 < 1 ? 'talk-big' : 'talk') : !p.npc && Math.sin((t + p.seed) * 0.55 + p.seed) > 0.1 ? 'talk' : 'listen')) p.b.write();
  }
  drive(p, dt, S, t) {                    // knees up, rope in both hands, leaning into the bend
    const q = p.seat, d = q ? Math.hypot(q.x - S.x, q.y - S.y) : 1e9; p.b.root.visible = p.on && !!q && d < 110; if (!p.b.root.visible) return; const E = p.E, w = Math.min(1, q.v / 9), b = 0.012 * Math.sin(t * 31 + p.seed) * w; p.x = q.x; p.y = q.y; p.z = q.z; p.th = q.th; E.hip.set(0, 0.27 + b, -0.24); E.hipTw = 0; E.tw = -q.turn * 0.4; E.lean.set(q.turn * 0.16, 0.5, 0.02 + 0.13 * w); E.fF.set(0.17, 0.19, 0.50); E.fB.set(-0.17, 0.19, 0.50); E.pF = E.pB = -0.5; E.yF = 0.1; E.yB = -0.1; E.look += (clamp(wrap(Math.atan2(S.y - q.y, S.x - q.x) - q.th), -0.9, 0.9) * (d < 7 ? 1 : 0) - E.look) * 0.08; E.nod = 0.02; this.hand(p, 1, -0.10, -0.30 - q.turn * 0.12, 0.36 + q.turn * 0.1); this.hand(p, -1, -0.10, -0.30 + q.turn * 0.12, 0.36 - q.turn * 0.1);
    p.b.root.position.set(q.x, q.z, -q.y); p.b.root.rotation.set(q.rx, q.th + Math.PI / 2, q.rz, 'YXZ'); p.b.mesh.castShadow = d < 40; if (p.b.model) detail(p.b, d); else if (p.b.fuzz) p.b.fuzz.visible = d < 9; if (p.b.alive) this.face(p, dt, null, t); solvePose(p.b, E);
  }
  face(p, dt, look, t) {
    const q = t + p.seed, turn = p.kind === 'chat' && !p.npc && p.cheer <= 0 && Math.sin(q * 0.55 + p.seed) > 0.1; p.ft = (p.ft || 0) + dt; if (p.ft < 0.034 && !p.talk) return; const h = Math.min(0.1, p.ft); p.ft = 0;
    const beetle = p.b.model && p.b.model.near && p.b.model.near[0].morphTargetInfluences; if (beetle && beetle.length === 2) { const w = look === null ? 0.7 * Math.sin(q * 0.6) * Math.sin(q * 0.23) : clamp(look * 1.3), k = 1 - Math.exp(-h * 9); beetle[0] += (Math.max(0, w) - beetle[0]) * k; beetle[1] += (Math.max(0, -w) - beetle[1]) * k; }      // Marleny's beetle watches you
    STYLE.rag.animateFace(p.b, h, { talk: p.talk || turn ? 1 : 0, happy: p.cheer > 0 ? 0.7 + 0.5 * Math.abs(Math.sin(q * 7)) : p.npc ? 0.25 : 0, shout: p.scare > 0.35 ? 0.7 : 0, wide: p.scare > 0.35 ? 1 : p.cheer > 0 ? 0.4 : 0, look: look === null ? null : [clamp(look - p.E.look, -0.5, 0.5), 0], az: 6 * Math.sin(TAU * 2 * p.ph) * clamp(p.v), ax: 3 * Math.sin(TAU * p.ph) * clamp(p.v), ay: p.cheer > 0 ? 9 * Math.sin(q * 15) : 0, ...this.hands(p, q, turn) });
  }
  hands(p, q, turn) {
    const J = p.b.J, act = p.fr ? p.fr.n : p.act, up = s => J['a' + s].y > J['e' + s].y - 0.06; if (p.scare > 0.35) return { hF: 'splay', hB: 'splay' }; if (act === 'point') return { hF: 'point', hB: 'relax' }; if (act === 'clap') return { hF: 'flat', hB: 'flat' }; if (p.sal) return { hF: 'relax', hB: 'flat' };
    if (p.cheer > 0) { const [f, b] = [['fist', 'fist'], ['flat', 'flat'], ['open', 'fist'], ['fist', 'open'], ['victory', 'open'], ['splay', 'splay']][Math.floor(Math.abs(p.seed * 7.31)) % 6]; return { hF: f, hB: b }; }
    if (p.talk || turn || act === 'sell') { const w = (s, o) => up(s) ? ['tell', 'open', 'pinch', 'tell'][Math.floor(q * 0.9 + o) % 4] || 'tell' : 'relax'; return { hF: w('F', 0), hB: w('B', 1.6) }; }
    const v = clamp(p.v), sw = 0.16 * Math.sin(TAU * p.ph) * v; return p.v > 2.2 ? { hF: 'run', hB: 'run', cF: -sw, cB: sw } : p.v > 0.3 ? { hF: 'walk', hB: 'walk', cF: -sw, cB: sw } : {};
  }
  restyle() { for (const p of this.people) { if (p.type === 'hero') continue; const b = p.b, id = p.id = who(p.type, p.n, p.part, stand(p)); p.own = id ? build(id) : p.spec; p.gait = p.me = null; bare(b); Object.assign(b, id ? BARE : { quality: this.opt.quality, sheet: this.opt.sheet }); b.dress(id ? { ...p.spec, ...build(id) } : p.spec); if (id) wearBoth(b, FOLK.now[id].near, FOLK.now[id].far); } }
  pigeons(dt, S, moving) {
    const M = mM, Q = qQ, P = vP, Sc = vS, t = this.t; let flap = false;
    for (const h of this.homes) { const d = Math.hypot(h.x - S.x, h.y - S.y); if (!h.up && (h.boo || (d < 3.4 + moving * 0.32 && moving > 1.2 && S.z < this.H(h.x, h.y) + 3))) { h.boo = false; h.up = true; h.t = 5.5 + Math.random() * 3; flap = d < 14; for (const b of this.birds) if (b.h === h) { const a = Math.atan2(b.y - S.y, b.x - S.x) + (Math.random() - 0.5) * 1.5, v = 3 + Math.random() * 2.4; b.fly = 0.001 + Math.random() * 0.22; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.vz = 3.2 + Math.random() * 2; } } else if (h.up && (h.t -= dt) < 0 && d > 9) h.up = false; }
    if (flap) this.sfx.flap();
    if (LIGHT && this.hers) for (const q of this.hers) q.count = 0;      // a phone draws only the ones close by
    this.birds.forEach((b, i) => {
      let wing = 0, pitch = 0;
      if (b.fly > 0) {
        b.fly += dt; const home = !b.h.up, tx = b.gx - b.x, ty = b.gy - b.y, d = Math.hypot(tx, ty), gz = this.H(b.x, b.y);
        if (home) { const sp = Math.min(5, 1 + d * 1.2); b.vx += (tx / (d + 0.01) * sp - b.vx) * dt * 2.2; b.vy += (ty / (d + 0.01) * sp - b.vy) * dt * 2.2; b.vz += ((gz + Math.min(5, d * 0.6) - b.z) * 1.6 - b.vz) * dt * 3; if (d < 0.25 && b.z < this.ground(b.gx, b.gy).z + 0.2) { b.fly = 0; b.z = this.ground(b.gx, b.gy).z; } }
        else { const a = Math.atan2(b.y - b.h.y, b.x - b.h.x) + 1.45, r = Math.hypot(b.x - b.h.x, b.y - b.h.y), sp = 6.5; b.vx += (Math.cos(a) * sp - (b.x - b.h.x) * Math.max(0, r - 9) * 0.1 - b.vx) * dt * 0.9; b.vy += (Math.sin(a) * sp - (b.y - b.h.y) * Math.max(0, r - 9) * 0.1 - b.vy) * dt * 0.9; b.vz += ((gz + 8 + (i % 5) - b.z) * 0.8 - b.vz) * dt * 1.4; }
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.th = Math.atan2(b.vy, b.vx); wing = Math.sin((t + b.ph) * 38) * 0.95; pitch = clamp(b.vz * 0.09, -0.4, 0.5);
      } else { const q = Math.sin(t * 0.9 + b.ph), w = Math.sin(t * 5 + b.ph * 3); if (q > 0.55) { const nx = b.x + Math.cos(b.th) * dt * 0.28, ny = b.y + Math.sin(b.th) * dt * 0.28; if (Math.hypot(nx - b.h.x, ny - b.h.y) < 2.4) { b.x = nx; b.y = ny; } else b.th += 2.2; b.gx = b.x; b.gy = b.y; } else if (q < -0.2) pitch = -0.55 * Math.max(0, w); else b.th += Math.sin(t * 0.7 + b.ph * 5) * dt * 0.8; }
      Q.setFromAxisAngle(UP, b.th).multiply(q2.setFromAxisAngle(ZA, pitch));
      if (this.hers) { P.set(b.x, b.z, -b.y); const up = b.fly > 0, [s, f] = this.hers; if (LIGHT) { if (Math.hypot(b.x - S.x, b.y - S.y) > 60 || !EYE.sees(b.x, b.y)) return; const q = up ? f : s, k = q.count++; q.setMatrixAt(k, M.compose(P, Q, Sc.setScalar(b.s * 1.08))); q.setColorAt(k, b.col); if (up) f.geometry.attributes.aFlap.setX(k, wing); return; } s.setMatrixAt(i, M.compose(P, Q, Sc.setScalar(up ? 1e-4 : b.s * 1.08))); f.setMatrixAt(i, M.compose(P, Q, Sc.setScalar(up ? b.s * 1.08 : 1e-4))); f.geometry.attributes.aFlap.setX(i, wing); return; }
      Sc.setScalar(b.s * 1.25); P.set(b.x, b.z, -b.y); this.bB.setMatrixAt(i, M.compose(P, Q, Sc));
      for (const s of [0, 1]) { const m2 = b.fly > 0 ? 1 : 0.001; qW.copy(Q).multiply(q2.setFromAxisAngle(XA, (s ? 1 : -1) * wing)); P.set(0.0, 0.13, (s ? -1 : 1) * 0.035).multiplyScalar(b.s * 1.25).applyQuaternion(Q); P.x += b.x; P.y += b.z; P.z -= b.y; Sc.setScalar(b.s * 1.25 * m2); this.bW[s].setMatrixAt(i, M.compose(P, qW, Sc)); }
    });
    if (this.hers) { for (const q of this.hers) { q.instanceMatrix.needsUpdate = true; if (LIGHT) q.instanceColor.needsUpdate = true; } this.hers[1].geometry.attributes.aFlap.needsUpdate = true; return; }
    this.bB.instanceMatrix.needsUpdate = this.bW[0].instanceMatrix.needsUpdate = this.bW[1].instanceMatrix.needsUpdate = true;
  }
  dogStep(dt, S, moving) {
    const d = this.dog, H = this.H, t = this.t, low = S.z < H(S.x, S.y) + 2.2, dx = S.x - d.x, dy = S.y - d.y, D = Math.hypot(dx, dy); d.ev = null;
    if (low && S.z < H(S.x, S.y) + 0.6 && !S.air) { const l = d.tr[d.tr.length - 1]; if (!l || Math.hypot(l[0] - S.x, l[1] - S.y) > 0.8) d.tr.push([S.x, S.y]); if (d.tr.length > 90) d.tr.shift(); }
    if (!d.follow && D < 11 && moving > 1.5 && low) { d.follow = true; d.tr = [[S.x, S.y]]; if (!d.met) { d.met = true; d.ev = 'met'; } this.sfx.bark(0.8); } if (d.follow && (D > 75 || (!low && D > 45))) d.follow = false;
    let tx = d.hx, ty = d.hy, want = 0; const keep = moving > 1.5 ? 2.1 : 1.6;
    if (d.follow) { while (d.tr.length > 1 && Math.hypot(d.tr[0][0] - d.x, d.tr[0][1] - d.y) < 1.1) d.tr.shift(); if (d.tr.length) [tx, ty] = d.tr[0]; if (D < 7 && !this.insideBuilding(d.x + dx * 0.5, d.y + dy * 0.5)) { const s = (d.side = d.side || 1); tx = S.x - Math.cos(S.th) * 0.8 - Math.sin(S.th) * 1.3 * s; ty = S.y - Math.sin(S.th) * 0.8 + Math.cos(S.th) * 1.3 * s; } }
    else if (Math.hypot(d.x - d.hx, d.y - d.hy) > 30 && D > 60) { d.x = d.hx; d.y = d.hy; d.z = H(d.x, d.y); }
    if (d.run) { const w = d.run.p; while (w.length > 1 && Math.hypot(w[0][0] - d.x, w[0][1] - d.y) < 1.7) w.shift(); [tx, ty] = w[0]; }      // she took something and she is off (jobs.js)
    const ex = tx - d.x, ey = ty - d.y, e = Math.hypot(ex, ey); if (e > (d.follow ? 0.7 : 0.4)) want = d.follow ? clamp(e * 2.2, 1.2, Math.max(4, moving + 2.2)) : 1.5; want = Math.min(9.5, want); if (d.follow && D < keep && moving < 0.6) want = 0; if (d.run) want = d.run.v;
    d.v += (want - d.v) * Math.min(1, dt * (d.run ? 3 : 5)); if (e > 0.1 && d.v > 0.15) d.th += wrap(Math.atan2(ey, ex) - d.th) * Math.min(1, dt * 8); else if (D < 8) d.th += wrap(Math.atan2(dy, dx) - d.th) * Math.min(1, dt * 3);
    let nx = d.x + Math.cos(d.th) * d.v * dt, ny = d.y + Math.sin(d.th) * d.v * dt; if (this.insideBuilding(nx, ny)) { nx = d.x + ex / (e + 0.01) * d.v * dt; ny = d.y + ey / (e + 0.01) * d.v * dt; if (this.insideBuilding(nx, ny)) { nx = d.x; ny = d.y; } } d.x = nx; d.y = ny;
    const g = this.ground(d.x, d.y), hz = H(d.x, d.y), gz = g.roof >= 0 || g.z - hz > 1.3 ? hz : g.z; d.z += (gz - d.z) * Math.min(1, dt * 14); d.sit += ((d.v < 0.2 ? 1 : 0) - d.sit) * Math.min(1, dt * 4);
    if (d.follow && D < 14 && (d.bark -= dt) < 0) { d.bark = 6 + Math.random() * 12; this.sfx.bark(clamp(1 - D / 16, 0.2, 0.9)); d.yap = 0.4; } d.yap = Math.max(0, (d.yap || 0) - dt);
    const G = d.g, gal = clamp((d.v - 2.5) / 2.5), a = clamp(d.v / 1.4), st = d.sit; d.ph += dt * d.v * lerp(1.5, 0.62, gal); G.visible = D < 90; G.position.set(d.x, d.z, -d.y); G.rotation.y = d.th;
    const sw = p => Math.sin(TAU * (d.ph + p)), amp = lerp(0.42, 0.85, gal) * a; d.body.position.y = (d.h0 || 0.40) + 0.05 * gal * Math.abs(sw(0.1)) - (d.h0 ? 0.12 : 0.09) * st; d.body.rotation.z = 0.16 * gal * sw(0.05) + (d.h0 ? 0.8 : 0.52) * st; const ph = gal > 0.5 ? [0, 0.12, 0.52, 0.62] : [0, 0.5, 0.5, 0];
    d.legs.forEach((l, i) => { const hind = i > 1, s = sw(ph[i]), c = Math.sin(TAU * (d.ph + ph[i]) + 1.4); l.rotation.z = amp * s - d.body.rotation.z * (hind ? 0 : 1) + (hind ? (d.h0 ? d.K[0] : 0.75) * st : -0.02 * st); l.children[1].rotation.z = (hind ? 0.55 : -0.12) * (1 - st) - amp * 0.9 * Math.max(0, c) * (hind ? -1 : 1) + (hind ? (d.h0 ? d.K[1] : 1.0) * st : 0); });
    d.neck.rotation.z = 0.1 - (d.h0 ? 0.62 : 0.4) * st + 0.14 * gal * sw(0.3) + (d.yap ? 0.3 * Math.sin(d.yap * 30) : 0); d.tail.rotation.y = Math.sin(t * (d.follow ? 13 : 5)) * 0.6; d.tail.rotation.z = -0.5 + 0.3 * gal; d.jaw.rotation.z = d.yap ? -0.4 : -0.12 - 0.08 * Math.sin(t * 9) * (d.follow ? 1 : 0);
  }
}
export function animals(life, o) {
  const T = new THREE.Matrix4().makeRotationY(Math.PI / 2), geo = q => { let g = null, m = null; q.updateMatrixWorld(true); q.traverse(k => { if (k.isMesh) { g = k.geometry.clone().applyMatrix4(k.matrixWorld).applyMatrix4(T); m = k.material; } }); return [g, m]; }, at = q => q.userData.at.clone().applyMatrix4(T);      // theirs look towards +z, ours towards +x
  if (o['dog.body'] && o['dog.head']) { const d = life.dog, g = d.g, body = new THREE.Group(), b0 = at(o['dog.body']), put = (name, par) => { const q = new THREE.Group(), [ge, ma] = geo(o[name]), m = new THREE.Mesh(ge, ma); m.castShadow = m.receiveShadow = true; q.position.copy(at(o[name])).sub(b0); q.add(m); par.add(q); return q; };
    const old = d.neck.children.filter(c => c !== d.jaw && !c.isMesh); { const [ge, ma] = geo(o['dog.body']), m = new THREE.Mesh(ge, ma); m.castShadow = m.receiveShadow = true; body.add(m); }
    const neck = put('dog.head', body), tail = put('dog.tail', body), jaw = new THREE.Group(); for (const c of old) neck.add(c); g.clear(); g.add(body); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1); g.updateMatrixWorld(true);
    const legs = ['fr', 'fl', 'br', 'bl'].map(n => { const l = new THREE.Group(), k = new THREE.Group(), [ge, ma] = geo(o['dog.leg-' + n]); l.position.copy(at(o['dog.leg-' + n])).sub(b0); k.position.y = -0.2; l.add(k); body.add(l); l.updateMatrixWorld(true); const P = ge.attributes.position, I = new Uint16Array(P.count * 4), W = new Float32Array(P.count * 4);
      for (let i = 0; i < P.count; i++) { const w = clamp((-0.2 - P.getY(i)) / 0.09 + 0.5); I[i * 4 + 1] = 1; W[i * 4] = 1 - w; W[i * 4 + 1] = w; } ge.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); ge.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); const m = new THREE.SkinnedMesh(ge, ma); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; l.add(m); l.children.reverse(); l.updateMatrixWorld(true); m.bind(new THREE.Skeleton([l, k]), m.matrixWorld); return l; });
    Object.assign(d, { body, neck, tail, jaw, legs, h0: b0.y, K: [1.1, -1.75] }); }
  if (o.pigeon && o['pigeon-flying']) { const n = Math.max(1, life.birds.length), im = (g, m) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.castShadow = true; life.group.add(q); return q; }, [gs, ms] = geo(o.pigeon), [gf, mf0] = geo(o['pigeon-flying']), mf = mf0.clone(); mf.userData = { body: true, key: 'flap' };
    gf.setAttribute('aFlap', new THREE.InstancedBufferAttribute(new Float32Array(n), 1)); mf.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFlap;').replace('#include <begin_vertex>', `#include <begin_vertex>
{ float wl = max(abs(transformed.z) - 0.035, 0.0), wa = aFlap * (0.75 + wl * 1.6); transformed.y += sin(wa) * wl; transformed.z = sign(transformed.z) * (min(abs(transformed.z), 0.035) + cos(wa) * wl); }`); };
    if (life.hers) for (const q of life.hers) { life.group.remove(q); q.dispose(); } const c = new THREE.Color(); life.hers = [im(gs, ms), im(gf, mf)]; life.birds.forEach((b, i) => { c.set(b.c < 0.65 ? 0xffffff : b.c < 0.85 ? 0xe2d6c8 : 0xb4b8c0); b.col = c.clone(); for (const q of life.hers) q.setColorAt(i, c); }); life.bB.visible = life.bW[0].visible = life.bW[1].visible = false; }
}
const seg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = clamp(((px - ax) * dx + (py - ay) * dy) / l); return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
const UP = V3(0, 1, 0), XA = V3(1, 0, 0), ZA = V3(0, 0, 1), mM = new THREE.Matrix4(), qQ = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qW = new THREE.Quaternion(), vP = V3(), vS = V3();
function paint(g, hex) { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }

function makeDog() {
  const FUR = 0xb9793f, DK = 0x7d4a22, CR = 0xe9cfa2, NO = 0x1c1512, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), g = new THREE.Group();
  const E = (rx, ry, rz, x, y, z, c, rot = 0) => { const s = new THREE.SphereGeometry(1, 14, 10); s.scale(rx, ry, rz); if (rot) s.rotateZ(rot); s.translate(x, y, z); return paint(s, c); }, cap = (r0, r1, l, c) => paint(new THREE.CylinderGeometry(r0, r1, l, 9).translate(0, -l / 2, 0), c), mesh = (...p) => { const m = new THREE.Mesh(mergeGeometries(p), mat); m.castShadow = true; return m; };
  const body = new THREE.Group(); g.add(body); const trunk = new THREE.Mesh((() => { const pr = [[0, 0], [0.055, 0.005], [0.098, 0.05], [0.112, 0.14], [0.098, 0.28], [0.104, 0.4], [0.125, 0.5], [0.108, 0.6], [0.05, 0.66], [0, 0.67]].map(([a, b]) => new THREE.Vector2(a, b)); const q = new THREE.LatheGeometry(pr, 14); q.rotateZ(-Math.PI / 2); q.scale(1, 1.12, 0.92); q.translate(-0.30, 0, 0); const P = q.attributes.position, C = new Float32Array(P.count * 3), a = new THREE.Color(FUR), b = new THREE.Color(CR), d = new THREE.Color(DK), t = new THREE.Color(); for (let i = 0; i < P.count; i++) { const y = P.getY(i); t.copy(a).lerp(b, clamp((-y - 0.03) * 12)).lerp(d, clamp((y - 0.07) * 14) * 0.6); t.toArray(C, i * 3); } q.setAttribute('color', new THREE.BufferAttribute(C, 3)); return q; })(), mat); trunk.castShadow = true; body.add(trunk);
  const neck = new THREE.Group(); neck.position.set(0.29, 0.06, 0); body.add(neck); neck.add(mesh(paint(new THREE.CylinderGeometry(0.062, 0.088, 0.24, 10).rotateZ(-0.7).translate(0.07, 0.09, 0), FUR), E(0.092, 0.078, 0.074, 0.175, 0.2, 0, FUR), E(0.075, 0.036, 0.04, 0.262, 0.182, 0, CR), E(0.018, 0.016, 0.02, 0.335, 0.196, 0, NO), E(0.013, 0.014, 0.012, 0.232, 0.232, 0.046, NO), E(0.013, 0.014, 0.012, 0.232, 0.232, -0.046, NO), E(0.052, 0.072, 0.014, 0.128, 0.236, 0.078, DK, 0.5), E(0.052, 0.072, 0.014, 0.128, 0.236, -0.078, DK, 0.5), E(0.07, 0.09, 0.05, 0.06, 0.02, 0, CR, -0.5), paint(new THREE.TorusGeometry(0.078, 0.012, 6, 16).rotateY(Math.PI / 2).rotateZ(-0.72).translate(0.075, 0.095, 0), 0xc8291f)));
  const jaw = new THREE.Group(); jaw.position.set(0.21, 0.165, 0); neck.add(jaw); jaw.add(mesh(E(0.055, 0.014, 0.028, 0.05, -0.012, 0, CR), E(0.04, 0.007, 0.018, 0.06, 0.003, 0, 0xd87a78)));
  const tail = new THREE.Group(); tail.position.set(-0.29, 0.06, 0); body.add(tail); tail.add(mesh(E(0.13, 0.03, 0.028, -0.1, 0.03, 0, FUR, -0.35), E(0.05, 0.022, 0.02, -0.21, 0.075, 0, CR, -0.5)));
  const legs = [[0.24, 0.07], [0.24, -0.07], [-0.22, 0.07], [-0.22, -0.07]].map(([x, z], i) => { const h = i > 1, l = new THREE.Group(); l.position.set(x, -0.02, z); body.add(l); l.add(mesh(cap(h ? 0.062 : 0.045, 0.028, 0.2, FUR), E(h ? 0.075 : 0.05, 0.075, 0.042, 0, -0.03, 0, FUR))); const k = new THREE.Group(); k.position.y = -0.19; l.add(k); k.add(mesh(cap(0.027, 0.02, 0.18, FUR), E(0.036, 0.018, 0.026, 0.014, -0.185, 0, CR))); return l; });
  g.scale.setScalar(1.08); return { g, body, neck, jaw, tail, legs };
}
