import { nearFade } from './fx.js';
import * as THREE from 'three';
import { Body, STYLE, RIM } from './body.js';
import { feltMaterial } from './felt.js';
import { solvePose } from './rider.js';
import { passerby } from './cast.js';
import { krng } from './kit.js';
import { who, build, FOLK } from './folk.js';
import { wear, bare, skinOf } from './model.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const CROWD_T = { value: 0 };
const POSES = {
  idle: { h: [[0.05, -0.46, 0.06], [0.05, -0.46, 0.04]] }, arms: { h: [[0.12, 0.46, 0.05], [0.10, 0.47, 0.08]], nod: -0.12 }, fist: { h: [[0.02, 0.5, 0.1], [0.06, -0.44, 0.05]], nod: -0.08 }, sign: { h: [[-0.13, 0.18, 0.3], [-0.13, 0.02, 0.28]] },
  clap: { h: [[-0.14, 0.02, 0.34], [-0.14, 0.02, 0.34]] }, phone: { h: [[-0.12, 0.13, 0.36], [-0.12, 0.1, 0.35]] }, cross: { h: [[-0.24, -0.16, 0.2], [-0.24, -0.2, 0.23]], tw: 0.06 }, hips: { h: [[0.02, -0.36, 0.02], [0.02, -0.36, 0.02]] }, point: { h: [[0.02, 0.02, 0.5], [0.05, -0.44, 0.04]], tw: 0.2 }, wide: { h: [[0.34, -0.06, 0.22], [0.34, -0.02, 0.2]] },
  drive: { h: [[-0.03, -0.06, 0.27], [-0.03, -0.06, 0.27]], hip: [0, 0.5, -0.05], ff: [[0.12, 0.05, 0.36], [-0.12, 0.05, 0.38]], lean: 0.03 },
  sit: { h: [[-0.02, -0.32, 0.36], [-0.02, -0.32, 0.36]], hip: [0, 0.5, -0.05], ff: [[0.13, 0.05, 0.36], [-0.13, 0.05, 0.38]], lean: 0.1 }, drink: { h: [[-0.1, 0.02, 0.24], [0.0, -0.32, 0.32]], hip: [0, 0.5, -0.05], ff: [[0.14, 0.05, 0.34], [-0.12, 0.05, 0.4]], lean: 0.02 }, floor: { h: [[0.0, -0.4, 0.3], [0.0, -0.4, 0.3]], hip: [0, 0.16, 0], ff: [[0.2, 0.05, 0.42], [-0.2, 0.05, 0.42]], lean: 0.1 },
  shield: { h: [[-0.02, -0.2, 0.34], [0.05, -0.2, 0.22]], hip: [0, 0.86, 0], ff: [[0.13, 0.05, 0.24], [-0.15, 0.05, -0.22]], lean: 0.12 }, guitar: { h: [[0.12, -0.18, 0.26], [-0.10, -0.25, 0.262]], tw: 0.1 }, drum: { h: [[0.0, -0.3, 0.36], [0.02, -0.12, 0.4]] }, horn: { h: [[-0.14, 0.05, 0.4], [-0.12, 0.05, 0.28]], nod: -0.12 }, carry: { h: [[-0.02, -0.12, 0.34], [-0.02, -0.12, 0.34]] }, work: { h: [[-0.08, -0.3, 0.42], [0.0, -0.36, 0.26]], lean: 0.24 },
};
export const HELD = { guitar: [['guitar', [0.072, 1.075, 0.245], [Math.PI + 0.32, 0.08, 0]]], horn: [['trumpet', [0, 1.505, 0.17], [0, 0, 0.1]]], drum: [['drumstick', [-0.2, 1.235, 0.46], [-0.75, 0.25, 0]]] };
export const holds = (id, pose) => !!(FOLK.now[id] && FOLK.hands && (HELD[pose] || []).length && (pose !== 'guitar' || id === 'guitar-player') && HELD[pose].every(h => FOLK.hands[h[0]]));
const HOLD = { drive: ['grab', 'grab'], arms: ['splay', 'splay'], fist: ['fist', 'relax'], sign: ['grab', 'grab'], clap: ['flat', 'flat'], phone: ['hold', 'hold'], cross: ['hold', 'hold'], point: ['point', 'relax'], wide: ['open', 'open'], drink: ['grab', 'relax'], shield: ['grab', 'grab'], guitar: ['hold', 'grab'], drum: ['grab', 'grab'], horn: ['hold', 'hold'], carry: ['grab', 'grab'], work: ['grab', 'grab'] };
export function posed(body, name) {
  const p = POSES[name], sx = body.shoulder, E = { hip: V3(...(p.hip || [0, 0.93, 0])), lean: V3(0, 0.5, 0.03 + (p.lean || 0)), tw: p.tw || 0, hipTw: 0, fF: V3(...(p.ff ? p.ff[0] : [0.11, 0.05, 0.03])), fB: V3(...(p.ff ? p.ff[1] : [-0.11, 0.05, -0.04])), yF: 0.18, yB: -0.18, pF: 0, pB: 0, hF: V3(), hB: V3(), look: 0, nod: p.nod || 0.02 };
  for (const [s, v, q] of [[1, E.hF, p.h[0]], [-1, E.hB, p.h[1]]]) v.set(s * (sx + q[0]), E.hip.y + E.lean.y - 0.098 + q[1], E.hip.z + E.lean.z + q[2]); solvePose(body, E); return E;
}
const DUMMY = {};
function pose3d(id, pose, far) {
  const sk = FOLK.now[id].sk, b = DUMMY[sk + STYLE.on] || (DUMMY[sk + STYLE.on] = new Body({ seed: 5, ...build(id) }, { quality: 0.12, sheet: 32 })); wear(b, FOLK.now[id][far ? 'far' : 'near'], true); const up = pose === 'arms' || pose === 'fist' || pose === 'horn', R = b.o.R;
  Object.assign(b.F, { jaw: up ? 0.22 : pose === 'clap' ? 0.10 : 0.004, lid: STYLE.rag.lidOpen(R), mood: 0, gx: 0 }); const [f, k] = HOLD[pose] || ['relax', 'relax']; b.F.hF = STYLE.rag.GRIP[f].slice(); b.F.hB = STYLE.rag.GRIP[k].slice(); posed(b, pose); b.root.updateMatrixWorld(true);
  const parts = b.model.group.children.map(q => { q.skeleton.update(); const g = q.geometry, [p2, n2] = skin(g, q.skeleton.bones.map((o, i) => new THREE.Matrix4().multiplyMatrices(o.matrixWorld, q.skeleton.boneInverses[i]))), o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p2, 3)); o.setAttribute('normal', new THREE.BufferAttribute(n2, 3)); if (g.attributes.uv) o.setAttribute('uv', g.attributes.uv); if (g.attributes.color) o.setAttribute('color', g.attributes.color); o.setIndex(g.index); return [o, q.material]; }); bare(b); if (holds(id, pose)) for (const [n, at, t] of HELD[pose]) parts.push(...held(FOLK.hands[n], at, t)); return parts;
}
function held(thing, at, t) {
  const M = new THREE.Matrix4().compose(V3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(t[2], t[1], t[0], 'YXZ')), V3(1, 1, 1)), out = []; thing.updateMatrixWorld(true); const inv = thing.matrixWorld.clone().invert(); inv.premultiply(new THREE.Matrix4().makeRotationFromQuaternion(thing.quaternion));
  thing.traverse(m => { if (!m.isMesh) return; const g = m.geometry.clone(); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n)) g.deleteAttribute(n); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(M, inv.clone().multiply(m.matrixWorld))); out.push([g, m.material]); }); return out;
}
function skin(g, M) {
  const P = g.attributes.position, N = g.attributes.normal, I = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count, p2 = new Float32Array(n * 3), n2 = new Float32Array(n * 3), v = V3(), a = V3(), c = V3();
  for (let i = 0; i < n; i++) { a.set(0, 0, 0); c.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (!w) continue; const m = M[I.getComponent(i, k)]; a.addScaledVector(v.fromBufferAttribute(P, i).applyMatrix4(m), w); const e = m.elements, x = N.getX(i), y = N.getY(i), z = N.getZ(i); c.x += (e[0] * x + e[4] * y + e[8] * z) * w; c.y += (e[1] * x + e[5] * y + e[9] * z) * w; c.z += (e[2] * x + e[6] * y + e[10] * z) * w; } c.normalize(); p2.set([a.x, a.y, a.z], i * 3); n2.set([c.x, c.y, c.z], i * 3); }
  return [p2, n2];
}
function bake(spec, pose, quality, sheet) {                 // skin every vertex once, on the CPU
  const b = new Body(spec, { quality, sheet }); if (b.rag) { const R = b.o.R, up = pose === 'arms' || pose === 'fist' || pose === 'horn'; Object.assign(b.F, { jaw: up ? 0.22 : pose === 'clap' ? 0.10 : 0.004, lid: STYLE.rag.lidOpen(R) - (up ? 0.05 : 0), mood: R.mood * 0.55, gx: (b.o.seed % 5 - 2) * 0.09 }); const [f, k] = HOLD[pose] || ['relax', 'relax']; b.F.hF = STYLE.rag.GRIP[f].slice(); b.F.hB = STYLE.rag.GRIP[k].slice(); } posed(b, pose); b.root.updateMatrixWorld(true); b.skel.update(); const g = b.mesh.geometry, [p2, n2] = skin(g, b.bones.map((q, i) => new THREE.Matrix4().multiplyMatrices(q.matrixWorld, b.skel.boneInverses[i])));
  const o = { pos: new THREE.BufferAttribute(p2, 3), nor: new THREE.BufferAttribute(n2, 3), uv: g.attributes.uv, index: g.index, map: b.mat.map, head: b.J.head.clone(), hF: b.J.aF.clone(), hB: b.J.aB.clone(), felt: b.rag ? ['aMat', 'aMu', 'aTint'].map(k => [k, g.attributes[k]]) : null }; b.mat.map = null; b.mat.dispose(); return o;
}
const sway = s => { nearFade(s, 0.5, 1.7); s.uniforms.uCT = CROWD_T; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aB; uniform float uCT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float w = uCT * aB.z + aB.y, k = clamp(transformed.y / 1.6, 0.0, 1.0); transformed.y += aB.x * abs(sin(w)); transformed.x += (0.018 + aB.x * 0.35) * sin(w * 0.5 + 1.0) * k * k; transformed.z += 0.014 * sin(uCT * 0.9 + aB.y * 3.0) * k * k; }'); };
const TYPES = { riot: { top: 0x20262b, pant: 0x1d2226, shoe: 0x111214, sole: 0x111214, longSleeve: true, zip: true, hat: 'beanie', hatC: 0x15181b, hairStyle: 'short', bag: 1.1, waist: 1.06, pack: null, beard: 0, print: null, glasses: false, age: false, fem: false, shoulder: 1.08, uniform: true }, worker: { top: 0xd86a1c, pant: 0x3b4657, shoe: 0x4a3222, longSleeve: true, zip: true, hat: 'cap', hatC: 0xe8c21c, hat2: 0xe8c21c, fem: false, age: false }, band: { top: 0x1c1c1e, pant: 0x1c1c1e, hat: 'sombrero', hatC: 0xe4d6b0, hat2: 0x2a2018, longSleeve: true, zip: false, print: null, uniform: true } };
export class Crowd {
  constructor({ H, LOW, still = false }) { this.H = H; this.LOW = LOW; this.still = still; this.list = []; this.vars = new Map(); this.r = krng(77); }
  add(x, y, th, pose = 'idle', o = {}) { this.list.push({ x, y, th, pose, part: o.part, type: o.type, v: Math.floor(this.r() * (o.v || 3)), amp: o.amp === undefined ? 0 : o.amp, z: o.z === undefined ? this.H(x, y) : o.z, s: (0.9 + this.r() * 0.1) * (o.s || 1), f: o.f || 2.1 }); return this; }
  build() {
    const out = new THREE.Group(); this.lods = []; this.group = out; this.count = this.list.length; const code = [], hers = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V3(), V = V3(), UP = V3(0, 1, 0);
    this.list.forEach((p, i) => { const id = who(p.type, p.x * 7.3 + p.y * 3.7 + i, p.part || p.pose, [p.x, p.y]); if (!id) { code.push(p); return; } const k = id + '|' + p.pose + '|' + Math.floor(p.x / 56) + '|' + Math.floor(p.y / 56); if (!hers.has(k)) hers.set(k, []); p.m = M.compose(V.set(p.x, p.z, -p.y), Q.setFromAxisAngle(UP, p.th + Math.PI / 2), S.setScalar(p.s)).clone(); hers.get(k).push(p); });
    this.buildCode(code, out); const parts = new Map(), skins = new Map();
    for (const [k, a] of hers) { const [id, pose] = k.split('|'), lod = { a, sets: [], c: V3(), r: 0, k: null }; for (const p of a) lod.c.add(V.set(p.x, p.y, 0)); lod.c.divideScalar(a.length); lod.r = Math.max(...a.map(p => Math.hypot(p.x - lod.c.x, p.y - lod.c.y))) + 1;
      for (const far of this.still || FOLK.now[id].far === FOLK.now[id].near ? [false] : [false, true]) { const kk = id + '|' + pose + '|' + far; if (!parts.has(kk)) parts.set(kk, pose3d(id, pose, far)); const set = [];
        for (const [g0, m0] of parts.get(kk)) { if (!skins.has(m0)) skins.set(m0, skinOf(m0, sway)); const g = new THREE.BufferGeometry(); for (const n in g0.attributes) g.setAttribute(n, g0.attributes[n]); g.setIndex(g0.index); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(a.length * 3), 3)); const m = new THREE.InstancedMesh(g, skins.get(m0), a.length); m.boundingSphere = new THREE.Sphere(V3(lod.c.x, Math.min(...a.map(p => p.z)) + 1, -lod.c.y), lod.r + 3); m.userData.lod = true; m.castShadow = !far; m.receiveShadow = true; out.add(m); set.push(m); } lod.sets.push(set); }
      this.lods.push(lod); this.deal(lod, null); }
    return out;
  }
  deal(l, x, y) {
    const two = l.sets.length > 1, near = [], far = []; l.a.forEach((p, i) => (x === null || !two || Math.hypot(p.x - x, p.y - y) < 15 ? near : far).push(i)); const k = near.join(); if (k === l.k) return; l.k = k;
    l.sets.forEach((set, s) => { const I = s ? far : near; for (const m of set) { I.forEach((i, n) => { const p = l.a[i]; m.setMatrixAt(n, p.m); m.geometry.attributes.aB.setXYZ(n, p.amp, (p.x * 3.7 + p.y * 5.1) % 6.283, p.f * 3); }); m.count = I.length; m.visible = I.length > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aB.needsUpdate = true; } });
  }
  buildCode(list, out) {
    const cells = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V3(), V = V3(), UP = V3(0, 1, 0);
    for (const p of list) { const vk = `${p.pose}|${p.type || ''}|${p.v}`, k = vk + '|' + Math.floor(p.x / 56) + '|' + Math.floor(p.y / 56); if (!cells.has(k)) cells.set(k, { vk, a: [] }); cells.get(k).a.push(p); }
    let seed = 0; for (const { vk } of cells.values()) if (!this.vars.has(vk)) { const [pose, type, v] = vk.split('|'), r = krng(300 + (+v) * 37 + (type ? type.length * 11 : 0) + pose.length * 5 + pose.charCodeAt(0)), own = TYPES[type], spec = passerby(r, own ? undefined : type || undefined); if (own) Object.assign(spec, own); if (pose === 'arms' || pose === 'fist') spec.ruana = null; const b = bake(spec, pose, STYLE.on && this.LOW ? 0.22 : this.LOW || STYLE.on ? 0.3 : 0.36, this.LOW ? 128 : 256); seed++;
      if (b.felt) { b.mat = feltMaterial(RIM, 0, sway); b.mat.map = b.map; b.mat.userData.body = true; } else { b.mat = new THREE.MeshStandardMaterial({ map: b.map, roughness: 0.9 }); b.mat.onBeforeCompile = sway; b.mat.customProgramCacheKey = () => 'crowd'; } this.vars.set(vk, b); }
    for (const { vk, a } of cells.values()) { const b = this.vars.get(vk), g = new THREE.BufferGeometry(); g.setAttribute('position', b.pos); g.setAttribute('normal', b.nor); g.setAttribute('uv', b.uv); for (const [k, a2] of b.felt || []) g.setAttribute(k, a2); g.setIndex(b.index); const aB = new Float32Array(a.length * 3), m = new THREE.InstancedMesh(g, b.mat, a.length); a.forEach((p, i) => { aB.set([p.amp, (p.x * 3.7 + p.y * 5.1) % 6.283, p.f * 3], i * 3); m.setMatrixAt(i, M.compose(V.set(p.x, p.z, -p.y), Q.setFromAxisAngle(UP, p.th + Math.PI / 2), S.setScalar(p.s))); }); g.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 3)); m.computeBoundingSphere(); m.castShadow = m.receiveShadow = true; out.add(m); }
  }
  restyle() { const old = this.group, dad = old.parent; for (const m of old.children) m.geometry.dispose(); for (const b of this.vars.values()) { b.map.dispose(); b.mat.dispose(); } this.vars.clear(); dad.remove(old); dad.add(this.build()); this.cull = 0; return this.group; }      // bake everybody again after switching style
  tick(dt, x, y) { CROWD_T.value += dt; if ((this.cull = (this.cull || 0) - dt) <= 0) { this.cull = 0.4; for (const l of this.lods) { const d = Math.hypot(l.c.x - x, l.c.y - y) - l.r; if (d < 95) this.deal(l, x, y); else for (const set of l.sets) for (const m of set) m.visible = false; if (d >= 95) l.k = null; } for (const m of this.group.children) { if (m.userData.lod) continue; const c = m.boundingSphere.center, d = Math.hypot(c.x - x, -c.z - y) - m.boundingSphere.radius; m.visible = d < 95; m.castShadow = d < 26; } } }
}
