import * as THREE from 'three';

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = k => k * k * (3 - 2 * k), V = (x, y, z) => new THREE.Vector3(x, y, z), KEY = 'bogota-skate-luna';
const HITS = 5, METRES = 30, TURNS = 3, GONE = 7, BIG = 0.082, ON = 1.97;      // BIG: how wide the moon is, half of it, in radians. ON: how high over the ground the arepa lies on the fountain
const SPIN = { kf: [1, 0, 0], hf: [-2, 0, 0], sh: [0, 1, 0], imp: [0, 0, 2], tre: [1, 1, 0], vkf: [1, 0.5, 0], vhf: [-2, 0.5, 0], hard: [1, -0.5, 1], dkf: [2, 0, 0], inw: [-2, -0.5, 0] };

export class Luna {
  constructor(o) {
    Object.assign(this, o); this.group = new THREE.Group(); this.t = 0; this.job = null; this.step = -1; this.bite = 0; this.keep = this.store.getJSON(KEY) || {}; this.show1 = 0; this.fz = this.ground(this.fountain[0] + 2.6, this.fountain[1]).z;
    const T = new THREE.TextureLoader().load('models/look/arepa.webp'); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 4; this.tex = T; const U = this.U = this.sky.material.uniforms; U.uAre.value = T; U.uMoonV.value.set(-0.42, 0.40, 0.72).normalize();
    const P = [[0, -0.5], [0.45, -0.5], [0.8, -0.5], [0.92, -0.44], [0.985, -0.25], [1, 0], [0.985, 0.25], [0.92, 0.44], [0.8, 0.5], [0.45, 0.5], [0, 0.5]].map(p => new THREE.Vector2(...p)), g = new THREE.LatheGeometry(P, 56), A = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < A.count; i++) { const x = A.getX(i), z = A.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), w = 1 + 0.022 * r * (Math.sin(a * 3 + 1) + 0.6 * Math.sin(a * 7 + 2) + 0.4 * Math.sin(a * 13)); A.setX(i, x * w); A.setZ(i, z * w); uv.setXY(i, 0.5 + x * 0.485, 0.5 + z * 0.485); } g.computeVertexNormals();
    this.k = { a: { value: 0 }, b: { value: 0 }, hot: { value: 0 } }; const m = new THREE.MeshStandardMaterial({ map: T, roughness: 0.75 }), k = this.k; m.onBeforeCompile = s => { s.uniforms.uTa = k.a; s.uniforms.uTb = k.b; s.uniforms.uHot = k.hot; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSide;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSide = position.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSide; uniform float uTa, uTb, uHot;').replace('#include <map_fragment>', `#ifdef USE_MAP
{ vec3 t = texture2D(map, vMapUv).rgb; float l = dot(t, vec3(0.3, 0.55, 0.15)), k = mix(uTb, uTa, smoothstep(-0.3, 0.3, vSide)), rim = 1.0 - smoothstep(0.30, 0.46, abs(vSide)); vec3 raw = mix(vec3(0.80, 0.68, 0.40), vec3(0.93, 0.86, 0.62), smoothstep(0.15, 0.75, l)); t = mix(t, vec3(0.86, 0.55, 0.16), rim * 0.75); diffuseColor.rgb *= mix(raw, t, k); }
#endif`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.75, 0.45) * uHot;'); };
    this.m = new THREE.Mesh(g, m); this.m.castShadow = this.m.receiveShadow = true; this.m.visible = false; this.m.rotation.order = 'YXZ'; this.group.add(this.m); this.lampify(this.group); this.sq = { k: 0, v: 0 }; this.heat = 0;
    this.moon();
  }
  get owned() { return !!this.keep.on; }
  save() { this.store.setJSON(KEY, this.keep); }
  moon() { const b = this.job || this.show1 ? this.bite : this.owned ? this.bite : 0, on = this.job || this.show1 || this.owned ? 1 : 0; this.U.uAreK.value.set(this.show1 === 2 ? this.big : BIG, 1, b, on); }
  dir() { return this.U.uMoonV.value; }
  size(n) { return [1.25 + 0.27 * n, 0.95 - 0.112 * n]; }

  spot() {
    if (this.sp) return this.sp; const F = this.fountain, r = this.job && this.job.p || { x: F[0] - 4, y: F[1] - 16 }; let b = null, bd = 1e9;
    for (let d = 7; d <= 13; d += 1) for (let i = 0; i < 48; i++) { const a = i * TAU / 48, x = F[0] + Math.cos(a) * d, y = F[1] + Math.sin(a) * d, z = this.H(x, y); let ok = !this.solid(x, y); for (const q of [1.4, 2.6, 3.6]) for (let k = 0; k < 14 && ok; k++) { const u = x + Math.cos(k * 0.45) * q, v = y + Math.sin(k * 0.45) * q; if (this.solid(u, v) || Math.abs(this.H(u, v) - z) > 0.22 || this.ground(u, v).roof >= 0) ok = false; } if (!ok) continue; const s = Math.hypot(x - r.x, y - r.y) + Math.abs(d - 8.5); if (s < bd) { bd = s; b = { x, y, z }; } }
    return this.sp = b || { x: F[0] - 8, y: F[1], z: this.H(F[0] - 8, F[1]) };
  }
  put(x, y, z, n = this.n) { const [R, T] = this.size(n), q = 1 + this.sq.k; this.m.scale.set(R * (1 - this.sq.k * 0.35), T * Math.max(0.25, q), R * (1 - this.sq.k * 0.35)); this.m.position.set(x, z + T * Math.max(0.25, q) / 2, -y); return z + T; }
  squash(v) { this.sq.v = -v; }

  start(j) {
    this.job = j; this.step = 0; this.n = 0; this.heat = 0; this.did = new Set(); this.toss = null; this.fly = null; this.up = false; this.sf = this.S.flip; this.k.a.value = this.k.b.value = this.k.hot.value = 0; this.m.rotation.set(0, 0, 0); this.sp = null; this.spot(); this.setNight(true); this.m.visible = false;
    if (this.first('luna')) this.intro(); else { this.bite = GONE; this.throwDough(); } this.moon();
  }
  stop(won) { this.job = null; this.step = -1; this.m.visible = false; this.toss = this.fly = null; this.heat = 0; if (!won) this.bite = this.owned ? this.keep.bites || 0 : 0; this.moon(); }
  throwDough() { if (!this.job || !this.sp) return;      // the favour can be over before her film has had its turn
    const p = this.job.p, s = this.sp; this.fly = { from: [p.x, p.y, p.z + 1.4], to: [s.x, s.y, s.z], T: 0, dur: 1.25, h: 5, end: () => { this.thud(s, 26); this.squash(9); } }; this.m.visible = true; }
  thud(p, n) { this.sfx.splat(); this.sfx.boom(0.35); this.shake(0.55); for (let i = 0; i < n * 3; i++) { const a = Math.random() * TAU, v = 1.5 + Math.random() * 3.5; this.dust.emit(p.x + Math.cos(a) * 1.2, p.z + 0.15, -p.y + Math.sin(a) * 1.2, Math.cos(a) * v, 0.6 + Math.random() * 2, Math.sin(a) * v, 0.9 + Math.random() * 0.7, 0.16, 0.7, 0.96, 0.92, 0.82, 0.75, 2.4); } this.life.cheer(p.x, p.y, 30); }
  way() {
    const F = this.fountain, S = this.S, s = this.sp || { x: F[0], y: F[1] }, A = this.arc, hi = A && S.z > A.TOP - 0.6;
    if (this.step === 0) return { k: 0.25 * this.n / HITS, goal: s, sub: `Jump on the dough · ${this.n} of ${HITS}` };
    if (this.step === 1) return { k: 0.25 + 0.25 * this.heat / METRES, goal: { x: F[0], y: F[1] }, sub: this.heat ? `Sparks for the stove · ${Math.floor(this.heat)} of ${METRES} m` : 'Grind near the fountain: your sparks light it' };
    if (this.step === 2) return { k: 0.5 + 0.25 * this.did.size / TURNS, goal: { x: F[0], y: F[1] }, sub: `She copies you: ${TURNS} different flips · ${this.did.size} of ${TURNS}` };
    return { k: hi ? 0.9 : 0.78, goal: { x: F[0], y: F[1] }, sub: hi ? 'Now jump back down on her!' : 'Jump into her: she throws you onto the arches' };
  }
  tell(a, b) { this.flash(a, false, b); }

  knead(dt) {
    const S = this.S, s = this.sp; if (this.fly) return; const [R, T] = this.size(this.n), d = Math.hypot(S.x - s.x, S.y - s.y), feet = S.z - 0.1, top = this.put(s.x, s.y, s.z); if (this.on && (d > R + 0.3 || feet > top + 0.35)) this.on = false;
    if (this.on || S.bailT > 0 || d > R * 0.97 || feet > top + 0.06 || (S.air && S.vz > 0) || (S.fair && S.vz > 0)) return; const air = S.air; if (!air && Math.abs(S.v) < 1.2 && !S.foot) return;
    this.on = true; this.n++; this.squash(air ? 11 : 7); this.sfx.splat(); this.shake(0.3); for (let i = 0; i < 46; i++) { const a = Math.random() * TAU, v = 1 + Math.random() * 2.6; this.dust.emit(S.x + Math.cos(a) * 0.4, top + 0.05, -S.y + Math.sin(a) * 0.4, Math.cos(a) * v, 1 + Math.random() * 2.4, Math.sin(a) * v, 0.8 + Math.random() * 0.5, 0.12, 0.5, 0.97, 0.94, 0.86, 0.8, 2); }
    if (!S.foot) this.launch(air ? 10 : 6.5); this.comboAdd('Amasar', 120); this.sfx.link(this.n + 1); if (this.n < HITS) this.tell(['', '¡Plaf!', '¡Otra!', 'Flatter!', 'One more!'][this.n], `${this.n} of ${HITS}`); else this.toStove();
  }
  toStove() {
    this.step = 1; const F = this.fountain, s = this.sp, hop = () => { this.fly = { from: [s.x, s.y, s.z], to: [F[0], F[1], this.fz + ON - this.size(HITS)[1]], T: 0, dur: 1.5, h: 6.5, turn: 1, end: () => { this.squash(10); this.steam(48); this.sfx.splat(); this.sfx.hissing(1); this.shake(0.5); for (const h of this.life.homes) if (Math.hypot(h.x - F[0], h.y - F[1]) < 30) h.boo = true; } }; };
    if (!this.first('luna-stove')) { hop(); return this.tell('Onto the stove', 'Grind near the fountain: your sparks light it'); }
    const a0 = Math.atan2(s.y - F[1], s.x - F[0]), at = (a, r, u) => [F[0] + Math.cos(a) * r, F[1] + Math.sin(a) * r, this.fz + u]; this.S.v *= 0.2;
    this.show([
      { T: 1.9, go: hop, cam: k => [at(a0 + 1.5 - 0.25 * k, 9.5, 1.3), [F[0] + (s.x - F[0]) * (1 - k), F[1] + (s.y - F[1]) * (1 - k), this.fz + 1.6 + 5.2 * Math.sin(Math.PI * clamp(k * 1.25))], 62] },
      { T: 3.0, title: 'The stove', sub: 'No gas that big. But the fountain is round, and you make sparks.', cam: k => [at(a0 + 0.9 - 0.5 * k, 5.6 - 0.5 * k, 2.9), [F[0], F[1], this.fz + 1.7], 50] },
    ], () => {});
  }
  steam(n) { const F = this.fountain; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = 1.2 + Math.random() * 1.4; this.dust.emit(F[0] + Math.cos(a) * r, this.fz + ON - 0.3, -F[1] + Math.sin(a) * r, Math.cos(a) * 1.4, 0.8 + Math.random() * 1.6, Math.sin(a) * 1.4, 1.5, 0.35, 1.7, 0.93, 0.95, 0.98, 0.2, -0.4); } }
  fire(dt) {
    const S = this.S, F = this.fountain, d = Math.hypot(S.x - F[0], S.y - F[1]); if (!S.grind || d > 48) return; const v = Math.abs(S.grind.v || S.v || 5); this.heat = Math.min(METRES, this.heat + Math.max(3, v) * dt);
    for (let i = dt * 110; i > Math.random(); i--) { const T = 0.7 + Math.random() * 0.5; this.glow.emit(S.x, S.z, -S.y, (F[0] - S.x) / T + (Math.random() - 0.5) * 2, (this.fz + ON - 0.4 - S.z) / T + 4.9 * T, -(F[1] - S.y) / T + (Math.random() - 0.5) * 2, T, 0.3, 0.12, 1.6, 0.75, 0.2, 1, 0); }
    if (this.heat >= METRES) { this.step = 2; this.sfx.boom(0.5); this.sfx.fanfare(false); this.shake(0.4); this.life.cheer(F[0], F[1], 40); this.tell('¡Candela!', 'She copies you: do a flip near her, and she does it too'); for (let i = 0; i < 90; i++) this.flame(1.6); }
  }
  flame(k = 1) { const F = this.fountain, a = Math.random() * TAU, r = 0.5 + Math.random() * 1.75, h = Math.random(), big = Math.random() < 0.6, x = F[0] + Math.cos(a) * r, z = -F[1] + Math.sin(a) * r; if (big) this.glow.emit(x, this.fz + 0.55 + h * 0.4, z, Math.cos(a) * 0.7 * k, (1.6 + 1.6 * h) * k, Math.sin(a) * 0.7 * k, 0.45 + 0.3 * h, 0.85, 0.2, 1.1, 0.3 + 0.2 * h, 0.05, 0.5, -1); else this.glow.emit(x, this.fz + 1 + h * 0.6, z, Math.cos(a) * 0.9 * k, (2 + 3.4 * Math.random()) * k, Math.sin(a) * 0.9 * k, 0.6 + 0.6 * h, 0.2, 0.05, 1.6, 0.6 + 0.3 * h, 0.12, 1, -0.6); }
  flips(dt) {
    const S = this.S, F = this.fountain; if (S.flip && S.flip !== this.sf && !this.toss && !this.fly && Math.hypot(S.x - F[0], S.y - F[1]) < 30) { this.toss = { T: 0, name: S.flip.name, r: SPIN[S.flip.kind] || SPIN.kf, fell: false }; this.squash(-6); this.sfx.whoosh(0.8); for (let i = 0; i < 40; i++) this.flame(1.3); } this.sf = S.flip;
  }
  tossStep(dt) {
    const q = this.toss, F = this.fountain, z = this.fz + ON - this.size(HITS)[1]; if (!q) return this.put(F[0], F[1], z); if (this.S.bailT > 0) q.fell = true; q.T += dt; const u = Math.min(1, q.T / 1.35), e = u;
    this.put(F[0], F[1], z + 4 * 4.4 * u * (1 - u)); this.m.rotation.set((q.r[0] + 0.5) * TAU * e, q.r[1] * TAU * e, q.r[2] * TAU * e); if (u < 1) return;
    this.toss = null; this.m.rotation.set(0, 0, 0); const a = this.k.a.value; this.k.a.value = this.k.b.value; this.k.b.value = a; this.squash(9); this.sfx.splat(); this.sfx.hissing(0.6); this.steam(14); if (this.step !== 2) return;
    if (q.fell) return this.flash('Splat', true, 'You fell, so she fell. Again'); if (this.did.has(q.name)) return this.tell('She knows that one', 'Show her a different flip'); this.did.add(q.name); const n = this.did.size; this.brown = n; this.sfx.link(4 + n); this.comboAdd('Arepa ' + q.name, 250);
    if (n < TURNS) return this.tell(`Arepa ${q.name}`, `${n} of ${TURNS}. Show her a different one`); this.step = 3; this.sfx.fanfare(false); this.life.cheer(F[0], F[1], 40); this.tell('Golden!', 'Jump into her: she throws you onto the arches');
  }
  send(dt) {
    const S = this.S, F = this.fountain, d = Math.hypot(S.x - F[0], S.y - F[1]), feet = S.z - 0.1, top = this.fz + ON; this.cool = Math.max(0, (this.cool || 0) - dt); if (S.air) this.apex = Math.max(this.apex ?? -1e9, S.z); else this.apex = S.z; if (!S.air || d > 2.8 || this.cool > 0 || this.toss) return;
    if (feet > top + 0.6) return; if (this.apex > top + 3.6 && S.vz < 0) return this.win(); const v = this.arc ? this.throwUp() : 14; if (this.launch(v)) { this.cool = 0.9; this.apex = S.z; this.squash(16); this.sfx.gush(0.4); this.sfx.boom(0.3); this.comboAdd('Trampolín de maíz', 400); this.tell('¡Arriba!', 'Turn round on the arches, and jump down on her'); for (let i = 0; i < 60; i++) this.flame(1.5); }
  }
  event(e) {
    const S = this.S; if (e.t === 'pop' && this.step === 3 && this.arc && S.air && S.z > this.arc.TOP - 0.4) { const F = this.fountain, z = this.fz + ON + 0.1, vz = 10.5, T = vz / 16 + Math.sqrt(2 * Math.max(0.2, S.z + vz * vz / 32 - z) / 18), vx = (F[0] - S.x) / T, vy = (F[1] - S.y) / T; if (Math.hypot(vx, vy) < 15 && vx * Math.cos(S.th) + vy * Math.sin(S.th) > -1.5) { S.vz = vz; S.vx = vx; S.vy = vy; S.gA = 1; S.th = Math.atan2(vy, vx); this.sfx.whoosh(1); } }
    if (this.job || !this.owned || !this.night()) return; if (e.t === 'bail' && (this.keep.bites || 0) < 5) { this.keep.bites = (this.keep.bites || 0) + 1; this.save(); this.pass = 0.001; setTimeout(() => { this.sfx.clack(6); this.tell('Ñam', 'You fell, and La Abuela took a bite of the moon. A line of 3,000 mends it'); }, 1500); }
    if (e.t === 'bank' && e.total >= 3000 && this.keep.bites) { this.keep.bites = 0; this.save(); this.sfx.fanfare(false); this.tell('Whole again', 'Rosa patched the moon. She always keeps some dough'); }
  }

  eyeOn(D, r) { const n = V(D.x, 0, D.z).normalize(); return [r[0] - n.x * 0, r[1] + n.z * 0, r[2]]; }
  look(p, D, dy = 0) { return [p[0] + D.x * 100, p[1] - D.z * 100, p[2] + D.y * 100 + dy]; }
  bird() {
    if (this.ab !== undefined) return this.ab; const h = this.life.hers && this.life.hers[1]; if (!h) return this.ab = null; const g = h.geometry.clone(), m = h.material.clone(); m.onBeforeCompile = h.material.onBeforeCompile; m.fog = false; m.customProgramCacheKey = () => 'abuela'; this.fl = new THREE.InstancedBufferAttribute(new Float32Array(1), 1); g.setAttribute('aFlap', this.fl); const q = new THREE.InstancedMesh(g, m, 1); q.setMatrixAt(0, new THREE.Matrix4()); q.frustumCulled = false; q.visible = false; const o = new THREE.Group(); o.add(q); this.group.add(o); return this.ab = { o, q };
  }
  birdAt(x, y, z, th, s, bank = 0, glide = 0) { const b = this.bird(); if (!b) return; b.q.visible = true; b.o.position.set(x, z, -y); b.o.rotation.set(0, th, 0, 'YXZ'); b.o.rotation.x = bank; b.o.scale.setScalar(s); this.fl.array[0] = glide ? 0.12 : 0.75 * Math.sin(this.t * 4.6); this.fl.needsUpdate = true; }
  hide() { if (this.ab) this.ab.q.visible = false; }
  intro() {
    const F = this.fountain, D = this.dir(), p = this.job.p, e = [F[0] + D.x * -3, F[1] + D.z * 3, this.fz + 1.7], side = V(-D.z, 0, D.x).normalize(), b0 = Math.atan2(-side.z, side.x); this.show1 = 2; this.big = BIG; this.bite = 5; this.U.uAreK.value.w = 1; let ate = false;
    const S = this.S, pt = Math.atan2(S.y - p.y, S.x - p.x) + 0.3, s = this.sp, af = Math.atan2(F[1] - s.y, F[0] - s.x);
    this.show([
      { T: 4.2, title: 'The last slice', sub: 'Her grandmother threw it up there, with one flick of the wrist. Somebody has been eating it ever since.', go: () => this.setNight(true), each: (dt, t) => { this.big = BIG * (1 + 0.05 * t); }, cam: k => [e, this.look(e, D, -5 * (1 - k)), 46 - 16 * ease(k)] },
      { T: 3.4, each: (dt, t) => { const u = t / 3.4, d = 230, w = (u - 0.5) * 230; this.birdAt(e[0] + D.x * d + side.x * w, e[1] - D.z * d - side.z * w, e[2] + D.y * d - 3 + 6 * Math.sin(u * 3), b0, 85, -0.25); if (t > 1.35 && !ate) { ate = true; this.sfx.crash(0.4); this.sfx.clack(6); this.shake(0.25); for (let i = 0; i < 200; i++) { const a = (Math.random() - 0.5) * 9; this.glow.emit(e[0] + D.x * 34 + side.x * a, e[2] + D.y * 34 + (Math.random() - 0.5) * 7, -e[1] + D.z * 34 + side.z * a, (Math.random() - 0.5) * 2, 1 - Math.random() * 3, (Math.random() - 0.5) * 2, 2.6, 0.24, 0.1, 1.5, 0.85, 0.25, 1, 1); } } if (ate) this.bite += (GONE - this.bite) * Math.min(1, dt * 7); }, cam: k => [e, this.look(e, D, 0), 30 + 8 * k] },
      { T: 3.2, title: 'Rosa', sub: '“Fine. Then we make a new one.”', go: () => { this.hide(); this.bite = GONE; p.cheer = 3; this.sfx.talk(6); }, cam: k => [[p.x + Math.cos(pt - 0.12 * k) * (2.0 - 0.25 * k), p.y + Math.sin(pt - 0.12 * k) * (2.0 - 0.25 * k), p.z + 1.3], [p.x, p.y, p.z + 1.28], 34] },
      { T: 3.0, title: 'The dough', sub: 'Too big for two hands. Jump on it.', go: () => this.throwDough(), cam: k => [[s.x + Math.cos(af + 0.7) * (6.6 - k), s.y + Math.sin(af + 0.7) * (6.6 - k), s.z + 0.9 + 0.5 * k], [s.x, s.y, s.z + 0.5 + 3 * Math.pow(1 - k, 2)], 56] },
    ], () => { this.hide(); this.show1 = 0; this.bite = GONE; if (this.job && !this.m.visible) this.throwDough(); this.moon(); });
  }
  behind() { const F = this.fountain, D = this.dir(), want = Math.atan2(D.z, -D.x); let best = want, b = 1e9; for (let i = 0; i < 24; i++) { const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * TAU / 24; let bad = Math.ceil(i / 2) * 0.35; for (const o of [0, 0.5, 0.6]) for (let d = 3; d < 9; d += 0.5) if (this.solid(F[0] + Math.cos(a + o) * d, F[1] + Math.sin(a + o) * d)) bad += 1; if (bad < b) { b = bad; best = a; } } return best; }
  win() {
    if (this.step !== 3) return; this.step = 4; this.back = this.behind(); const F = this.fountain, D = this.dir(), Z = this.fz, S = this.S, z0 = Z + ON - this.size(HITS)[1], done = () => { this.hide(); this.show1 = 0; this.bite = 0; this.keep.on = 1; this.keep.bites = 0; this.save(); this.U.uAreK.value.set(BIG, 1, 0, 1); this.end && this.end(); }; this.squash(20); this.sfx.boom(0.9); this.shake(0.9); this.toss = null; S.v = 0; this.place(F[0] + Math.cos(this.back) * 6.5, F[1] + Math.sin(this.back) * 6.5, this.back + Math.PI);
    const jet = n => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = Math.random(); this.glow.emit(F[0] + Math.cos(a) * 0.9, Z + 1.2, -F[1] + Math.sin(a) * 0.9, Math.cos(a) * 1.6 * q, 9 + 9 * Math.random(), Math.sin(a) * 1.6 * q, 1.1, 0.4, 0.08, 1.6, 0.5 + 0.4 * q, 0.1, 0.9, 0.3); } }, turn = t => this.m.rotation.set(t * 5.2, t * 1.4, 0);
    const up = [F[0] - 4, F[1] + 6, Z + 62], side = V(-D.z, 0, D.x).normalize(), b0 = Math.atan2(-side.z, side.x), c = [up[0] - D.x * 26 + side.x * 10, up[1] + D.z * 26 - side.z * 10, up[2] - 5], e = [F[0] - D.x * 9, F[1] + D.z * 9, Z + 1.7]; let burnt = false, lit = false; this.show1 = 2; this.big = 0.004; this.bite = GONE;
    this.show([
      { T: 1.1, each: (dt, t) => { this.squash(3); this.put(F[0], F[1], z0 - 0.15 * Math.sin(t * 9)); jet(4); this.shake(0.25); }, cam: k => [[F[0] + Math.cos(this.back + 0.6) * (5.2 - k), F[1] + Math.sin(this.back + 0.6) * (5.2 - k), Z + 1.0], [F[0], F[1], Z + ON - 0.1], 54] },
      { T: 3.0, title: '¡Arriba!', sub: '', go: () => { this.sfx.boom(1); this.sfx.gush(1); this.shake(1.1); this.life.cheer(F[0], F[1], 60); }, each: (dt, t) => { jet(Math.max(0, 26 - t * 9)); this.put(F[0], F[1], z0 + 21 * t + 1.2 * t * t); turn(t); const p = this.m.position; for (let i = 0; i < 5; i++) this.glow.emit(p.x + (Math.random() - 0.5) * 3, p.y - 0.5, p.z + (Math.random() - 0.5) * 3, 0, -3, 0, 0.9, 0.3, 0.06, 1.5, 0.6, 0.12, 1, 0.5); }, cam: k => [[F[0] + Math.cos(this.back + 0.5) * 7.5, F[1] + Math.sin(this.back + 0.5) * 7.5, Z + 0.7], [F[0], F[1], Z + 3 + 64 * k], 64] },
      { T: 4.4, title: 'La Abuela', sub: 'The grandmother of every pigeon on the square. She takes one bite. It is very, very hot.', each: (dt, t) => { const u = t / 4.4, w = (u - 0.42) * 74; this.put(up[0] + side.x * 1.5 * t, up[1] - side.z * 1.5 * t, up[2] - 3 + 2.4 * t); turn(t * 0.7); const p = this.m.position, away = Math.max(0, u - 0.44) * 60; this.birdAt(up[0] + side.x * w - D.x * away * 0.3, up[1] - side.z * w + D.z * away * 0.3, up[2] + 1.5 + 5 * Math.abs(u - 0.42) * 2 + away * 0.5, b0, 34, u > 0.44 ? 0.9 * Math.sin(t * 14) * (1 - u) : -0.12); if (u > 0.42 && !burnt) { burnt = true; this.sfx.hissing(1); this.sfx.horn(0.6); this.sfx.crash(0.5); this.shake(0.7); for (let i = 0; i < 120; i++) { const a = Math.random() * TAU, v = 3 + Math.random() * 7; this.glow.emit(p.x, p.y + 1, p.z, Math.cos(a) * v, Math.random() * 8, Math.sin(a) * v, 1.1, 0.45, 0.08, 1.6, 0.7, 0.2, 1, 0.8); if (i < 26) this.dust.emit(p.x, p.y + 2, p.z, Math.cos(a) * v * 0.5, 2, Math.sin(a) * v * 0.5, 3, 0.7, 0.6, 0.6, 0.62, 0.68, 1, 1.4); } } }, cam: k => [c, [up[0] + side.x * (1 + 3 * k), up[1] - side.z * (1 + 3 * k), up[2] + 1.5 + 5 * k], 58] },
      { T: 5.2, title: 'The moon, freshly made', sub: '“Bigger than my grandmother’s. And this one has cheese.”', go: () => { this.hide(); this.m.visible = false; this.bite = 0; }, each: (dt, t) => { const u = ease(clamp(t / 1.7)); this.big = 0.012 + (BIG - 0.012) * u + 0.02 * Math.sin(Math.PI * clamp((t - 1.5) / 0.5)); if (t > 1.7 && !lit) { lit = true; this.sfx.bell(1); this.sfx.fanfare(true); this.sfx.bark(1); this.shake(0.4); this.life.cheer(F[0], F[1], 60); } }, cam: k => { const p = [e[0], e[1], e[2] + 2.2 * ease(k)]; return [p, this.look(p, D, -9 - 6 * k), 50]; } },
    ], done);
  }

  update(dt, playing) {
    this.t += dt; const Q = this.sq, h = Math.min(dt, 0.033); for (let i = 0; i < 2; i++) { Q.v += (-230 * Q.k - 11 * Q.v) * h / 2; Q.k = clamp(Q.k + Q.v * h / 2, -0.75, 0.6); }
    if (this.pass > 0 && !this.busyFilm()) { this.pass += dt; const c = this.camera.position, D = this.dir(), side = V(-D.z, 0, D.x).normalize(), u = this.pass / 3.2, w = (u - 0.5) * 230, d = 230; this.birdAt(c.x + D.x * d + side.x * w, -c.z - D.z * d - side.z * w, c.y + D.y * d - 3 + 5 * Math.sin(u * 3), Math.atan2(-side.z, side.x), 85, -0.25); if (u > 1) { this.pass = 0; this.hide(); } }
    if (!this.job && this.owned && !this.show1) { const want = this.keep.bites || 0; if ((this.pass || 9) > 1.4) this.bite += (want - this.bite) * Math.min(1, dt * 4); } this.moon(); if (!this.job) return;
    const w = this.brown || 0, F = this.fountain, B = this.k; if (this.step >= 2) { const a = w >= 3 ? 1 : w >= 2 ? 0.8 : 0, b = w >= 3 ? 1 : w >= 1 ? 0.9 : 0.15; if (!this.toss) { B.a.value += (Math.max(B.a.value, w >= 3 ? 1 : 0) - B.a.value) * dt * 3; B.b.value += (Math.max(B.b.value, w >= 3 ? 1 : 0.92) - B.b.value) * dt * 1.6; } } B.hot.value += ((this.step >= 3 ? 0.42 : this.step === 2 ? 0.2 : 0) - B.hot.value) * Math.min(1, dt * 2);
    const near = Math.hypot(this.camera.position.x - F[0], this.camera.position.z + F[1]) < 90, k = this.heat / METRES; if (near && k > 0.02 && this.step < 4) { for (let i = dt * (this.LOW ? 50 : 150) * k; i > Math.random(); i--) this.flame(0.6 + 0.6 * k); if (Math.random() < dt * 5) this.steam(1); }
    if (this.fly) { const f = this.fly; f.T += dt; const u = Math.min(1, f.T / f.dur); this.put(f.from[0] + (f.to[0] - f.from[0]) * u, f.from[1] + (f.to[1] - f.from[1]) * u, f.from[2] + (f.to[2] - f.from[2]) * u + 4 * f.h * u * (1 - u)); this.m.rotation.set(f.turn ? TAU * u : TAU * 1.5 * u, 0, 0); if (u >= 1) { this.fly = null; this.m.rotation.set(0, 0, 0); this.put(...f.to); f.end && f.end(); } return; }
    if (this.step >= 1 && this.step < 4) this.tossStep(dt); if (this.step === 0 && this.busyFilm() && this.m.visible) this.put(this.sp.x, this.sp.y, this.sp.z); if (!playing || this.busyFilm()) return; if (this.step === 0) this.knead(dt); else if (this.step === 1) this.fire(dt); else if (this.step === 2) this.flips(dt); else if (this.step === 3) this.send(dt);
  }
}
