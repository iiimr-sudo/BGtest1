import * as THREE from 'three';
import { PHONE } from './phone.js';
const KEY = 'bg-visit', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private window */ } };
const last = PHONE ? read() : {}, asked = +new URLSearchParams(location.search).get('light') || 0;
export const FELL = PHONE && last.at && !last.away ? last.at : '';      // where it was when it was closed
export const LIGHT = !PHONE ? 0 : Math.max(1, Math.min(3, asked || (last.level || 1) + (FELL ? 1 : 0)));
export const MOST = [Infinity, 1024, 512, 256][LIGHT], SHARP = [0, 1.5, 1, 1][LIGHT], SHADOW = [0, 1536, 1024, 0][LIGHT];
let now = '', gone = false; const note = () => write({ level: LIGHT, at: now, away: gone });
export function stage(s) { if (!PHONE || !s || s === now) return; now = s; note(); }
export function full() { write({}); location.reload(); }      // try the best picture again
if (PHONE) { stage('Starting'); document.addEventListener('visibilitychange', () => { gone = document.hidden; note(); }); addEventListener('pagehide', () => { gone = true; note(); }); addEventListener('pageshow', () => { gone = false; note(); }); }

const BIG = 512 * 512, born = new Set(), made = new Set(); let building = PHONE;
if (PHONE) {
  const make = Document.prototype.createElement; Document.prototype.createElement = function (n, ...a) { const e = make.call(this, n, ...a); if (building && String(n).toLowerCase() === 'canvas') born.add(e); return e; };
  const d = Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'needsUpdate'); Object.defineProperty(THREE.Texture.prototype, 'needsUpdate', { configurable: true, get: d.get, set(v) { if (v === true && building) made.add(this); d.set.call(this, v); } });
}
const surface = t => t.isDepthTexture || t.isRenderTargetTexture;
const isCanvas = o => typeof HTMLCanvasElement !== 'undefined' && o instanceof HTMLCanvasElement, empty = c => { c.width = c.height = 0; };
export const mark = () => new Set(born);      // to clear only what was drawn after this moment
export function tidy(keep = [], before = null) { if (!LIGHT) return; const used = new Set([...made].map(t => t.source.data)); for (const c of born) if (c.width * c.height >= BIG && !used.has(c) && !keep.includes(c) && !(before && before.has(c)) && !c.isConnected) { empty(c); born.delete(c); } }

function half(d, w, h, n = 1) { const W = w >> 1, H = h >> 1, o = new Uint8Array(W * H * 4 * n); for (let l = 0; l < n; l++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) { const i = ((l * h + y * 2) * w + x * 2) * 4 + c; o[((l * H + y) * W + x) * 4 + c] = (d[i] + d[i + 4] + d[i + w * 4] + d[i + w * 4 + 4]) >> 2; } return o; }
export function shrink() {
  if (!LIGHT) return; const done = new Set();
  for (const t of made) { const s = t.source, d = s.data; if (!d || done.has(s) || t.userData.live || t.isCompressedTexture || surface(t)) continue; done.add(s); const w = d.width, h = d.height, map = d.data && w !== h, m = Math.max(w, h), CAP = Math.min(w === h && !d.data ? Math.min(MOST, 512) : MOST, t.userData.most || Infinity);
    if (d.data) { let q = d; while ((LIGHT > 1 || !map || t.userData.half) && Math.max(q.width, q.height) > CAP * (map && !t.userData.half ? 2 : 1) && q.data instanceof Uint8Array && q.data.length === q.width * q.height * 4 * (q.depth || 1)) q = { data: half(q.data, q.width, q.height, q.depth || 1), width: q.width >> 1, height: q.height >> 1, depth: q.depth }; if (q !== d) s.data = q; continue; }
    if (m <= CAP) continue; const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(w * CAP / m); c.height = Math.round(h * CAP / m); g.imageSmoothingQuality = 'high'; g.drawImage(d, 0, 0, c.width, c.height); s.data = c; if (isCanvas(d)) { if (!d.isConnected) empty(d); born.delete(d); } else if (d.close) d.close(); }
}
function release(renderer, end) {
  const by = new Map(); for (const t of made) { if (!by.has(t.source)) by.set(t.source, []); by.get(t.source).push(t); }
  for (const [s, ts] of by) { const d = s.data; if (!d || ts.some(t => t.userData.live || t.isCompressedTexture || surface(t))) continue; const w = d.width || 0, h = d.height || 0; if (w * h * (d.depth || 1) < BIG) continue;
    const up = t => { const p = renderer.properties.get(t); return p.__webglTexture && p.__version === t.version; }; if (!(end ? ts.some(up) : ts.every(up))) continue;
    s.data = null; if (isCanvas(d)) { if (!d.isConnected) empty(d); born.delete(d); } else if (d.close) d.close(); }
}
let gl = null; const seen = new WeakSet();
function drop() {
  if (this.lies) return;      // it moves: it has been fetched back, changed and sent again, and stays with us
  const T = this.array.constructor, n = this.array.length; let own = null; this.was = [T, n]; this.lies = gl.getParameter(this.keep > 1 ? gl.ELEMENT_ARRAY_BUFFER_BINDING : gl.ARRAY_BUFFER_BINDING);
  Object.defineProperty(this, 'array', { configurable: true, enumerable: true, set(v) { own = v; }, get: () => { if (!own) { own = new T(n); gl.bindBuffer(gl.COPY_READ_BUFFER, this.lies); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, own); gl.bindBuffer(gl.COPY_READ_BUFFER, null);
  } return own; } });
}
export function back(g, got) { return [g.attributes.position, g.index].map(a => { if (!a || !a.lies) return a; if (!got.has(a)) { const q = new a.was[0](a.was[1]); gl.bindBuffer(gl.COPY_READ_BUFFER, a.lies); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, q); gl.bindBuffer(gl.COPY_READ_BUFFER, null); got.set(a, new THREE.BufferAttribute(q, a.itemSize, a.normalized)); } return got.get(a); }); }
const fits = a => { for (const v of a.array) if (!(v >= 0 && v <= 1)) return false; return true; }, small = new Map();      // small: what a list of numbers has become. Blocks cut out of one street share their lists
function tight(a, n, body) {
  const f = a.array instanceof Float32Array && !a.normalized, c = a.count, w = a.itemSize; if (!f) return a;
  if (n === 'normal' && w === 3) { const T = body ? Int16Array : Int8Array, k = body ? 32767 : 127, o = new T(c * 4); for (let i = 0; i < c; i++) for (let j = 0; j < 3; j++) o[i * 4 + j] = Math.round(Math.max(-1, Math.min(1, a.array[i * 3 + j])) * k); return new THREE.BufferAttribute(o, 4, true); }
  if ((n === 'aWall' || n === 'aTrim' || n === 'aTint' || n === 'color' && w === 4) && fits(a)) { const o = new Uint8Array(c * 4); for (let i = 0; i < c; i++) for (let j = 0; j < w; j++) o[i * 4 + j] = Math.round(a.array[i * w + j] * 255); return new THREE.BufferAttribute(o, 4, true); }
  if (n === 'color' && w === 3 && fits(a)) { const o = new Uint16Array(c * 4).fill(65535); for (let i = 0; i < c; i++) for (let j = 0; j < 3; j++) o[i * 4 + j] = Math.round(a.array[i * 3 + j] * 65535); return new THREE.BufferAttribute(o, 4, true); }
  if ((n === 'uv' && w === 2 || n === 'skinWeight' && w === 4) && fits(a)) { const o = new Uint16Array(c * w); for (let i = 0; i < o.length; i++) o[i] = Math.round(a.array[i] * 65535); return new THREE.BufferAttribute(o, w, true); }
  return a;
}
function pack(g, body, later) {
  if (seen.has(g)) return; seen.add(g); if (!g.boundingSphere) g.computeBoundingSphere(); const A = g.attributes;
  for (const n of Object.keys(A)) { let a = A[n]; if (small.has(a)) { g.setAttribute(n, small.get(a)); continue; } if (a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute || a.usage !== THREE.StaticDrawUsage || (later && a.version > 0) || seen.has(a)) continue;
    const b = tight(a, n, body); small.set(a, b); if (b !== a) g.setAttribute(n, b); seen.add(b); b.onUpload(drop); }
  const ix = g.index; if (!ix || (later && ix.version > 0)) return; if (small.has(ix)) { g.setIndex(small.get(ix)); return; } if (seen.has(ix)) return;
  let q = ix; if (ix.array instanceof Uint32Array && A.position.count < 65535) q = new THREE.BufferAttribute(new Uint16Array(ix.array), 1); small.set(ix, q); if (q !== ix) g.setIndex(q); seen.add(q); q.keep = 2; q.onUpload(drop);
}
const NOTHING = new THREE.BufferGeometry(); NOTHING.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); NOTHING.computeBoundingSphere();
export function slim(o) { if (LIGHT) o.traverse(m => { if (m.isMesh && m.geometry && m.geometry !== NOTHING) { m.geometry.dispose(); m.geometry = NOTHING; m.visible = false; } }); }
export async function hand({ renderer, scene, camera, say, step = 20 }) {
  gl = renderer.getContext();
  const all = [], lods = [], lit = [], BIT = 30; scene.traverse(o => { const g = o.geometry, p = g && g.attributes.position; if (p && !g.boundingSphere) g.computeBoundingSphere(); });      // several shapes can share their places: measure them all before the first copy goes
  scene.updateMatrixWorld(); scene.traverse(o => { if (o.isLOD) lods.push([o, o.autoUpdate, o.children.map(c => c.visible)]); if (o.isLight) lit.push(o); });
  scene.traverse(o => { if (o.userData.blocks && !o.isInstancedMesh) o.geometry = NOTHING; });      // cut into blocks (tiles.js): the whole piece is never drawn, only its blocks
  for (const [l] of lods) { l.autoUpdate = false; for (const c of l.children) c.visible = true; }
  const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && shown(o) && !o.userData.blocks) all.push([o, o.frustumCulled]); });
  for (const l of lit) l.layers.enable(BIT); const mask = camera.layers.mask, sc = new THREE.Vector4(), st = renderer.getScissorTest(); renderer.getScissor(sc); renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1);
  for (let i = 0; i < all.length; i += step) {
    const some = all.slice(i, i + step); for (const [o] of some) { if (o.isSkinnedMesh && !o.boundingSphere) o.computeBoundingSphere(); if (o.isMesh || o.isLine) if (o.geometry.attributes.position) pack(o.geometry, o.isSkinnedMesh); o.layers.enable(BIT); o.frustumCulled = false; }
    camera.layers.set(BIT); renderer.render(scene, camera); for (const [o, f] of some) { o.layers.disable(BIT); o.frustumCulled = f; }
    release(renderer, false); say(Math.round((i + step) / all.length * 100)); await new Promise(r => setTimeout(r, 0));
  }
  camera.layers.mask = mask; for (const l of lit) l.layers.disable(BIT); renderer.setScissor(sc); renderer.setScissorTest(st); for (const [l, a, v] of lods) { l.autoUpdate = a; l.children.forEach((c, i) => { c.visible = v[i]; }); }
  release(renderer, true); building = false;
  scene.traverse(o => { if ((o.isMesh || o.isLine) && !seen.has(o.geometry) && o.geometry.attributes.position && !o.geometry.attributes.position.lies) pack(o.geometry, o.isSkinnedMesh, true); }); small.clear();      // what is hidden now goes over when it is first shown, and lets go of its copy then
  tidy(hand.keep || []); born.clear(); made.clear();
}
