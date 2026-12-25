import * as THREE from 'three';
import { LAMP } from './night.js';
export const WALL = { tPlaster: { value: null }, tFoot: { value: null }, uPaint: { value: new THREE.Vector4(0, 4, 0, 4) }, uFootH: { value: 1.6 }, uPlasterK: { value: new THREE.Color(1, 1, 1) }, uFootK: { value: new THREE.Color(1, 1, 1) },
  tBrickW: { value: null }, tConcW: { value: null }, uBC: { value: new THREE.Vector4(0, 0, 4, 4) }, uConcK: { value: new THREE.Color(1, 1, 1) } };      // brick houses and concrete ones: is there a picture, and how many metres is it
export const WALL_GLSL = `uniform sampler2D tPlaster, tFoot; uniform vec4 uPaint; uniform float uFootH; uniform vec3 uPlasterK, uFootK, uConcK; uniform sampler2D tBrickW, tConcW; uniform vec4 uBC;
vec3 brickWall(vec3 p, vec3 n){ vec2 t = normalize(vec2(n.z, -n.x) + 1e-5); return texture2D(tBrickW, vec2(dot(p.xz, t), p.y) / uBC.z).rgb; }
vec3 concWall(vec3 p, vec3 n){ vec2 t = normalize(vec2(n.z, -n.x) + 1e-5); return texture2D(tConcW, vec2(dot(p.xz, t), p.y) / uBC.w).rgb * uConcK; }
vec3 oldWall(vec3 p, vec3 n){ vec2 t = normalize(vec2(n.z, -n.x) + 1e-5); return mix(vec3(1.0), texture2D(tPlaster, vec2(dot(p.xz, t), p.y) / uPaint.y).rgb * uPlasterK, uPaint.x); }
vec3 wallFoot(vec3 p, vec3 n, float above){ vec2 t = normalize(vec2(n.z, -n.x) + 1e-5); float v = clamp(above / uFootH, 0.004, 0.996); return mix(vec3(1.0), texture2D(tFoot, vec2(dot(p.xz, t) / uPaint.w, v)).rgb * uFootK, uPaint.z * (1.0 - smoothstep(0.7, 1.0, v))); }`;
export const MADE = {}; for (const n of ['Wood', 'Cloth', 'Metal']) Object.assign(MADE, { ['t' + n]: { value: null }, ['u' + n]: { value: new THREE.Vector2(0, 2) }, ['u' + n + 'K']: { value: new THREE.Color(1, 1, 1) } });
export const MADE_GLSL = `uniform sampler2D tWood, tCloth, tMetal; uniform vec2 uWood, uCloth, uMetal; uniform vec3 uWoodK, uClothK, uMetalK;
vec3 madeOf(sampler2D t, vec2 s, vec3 k, vec3 p, vec3 n){ if (s.x < 0.5) return vec3(1.0); vec3 w = pow(abs(n), vec3(6.0)); w /= w.x + w.y + w.z + 1e-5; p /= s.y; return (texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z) * k; }`;
const pic = async (url, tone) => { const i = new Image(); i.src = url; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); if (tone) g.filter = tone; g.drawImage(i, 0, 0); return c; };
const mean = (c, y0 = 0, y1 = 1) => { const s = document.createElement('canvas'); s.width = s.height = 64; const g = s.getContext('2d'); g.drawImage(c, 0, c.height * y0, c.width, c.height * (y1 - y0), 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64).data, k = new THREE.Color(), a = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { k.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace); a[0] += k.r; a[1] += k.g; a[2] += k.b; } return a.map(v => 4096 / Math.max(v, 1)); };
const seen = new Map(), hung = [];      // pictures already read; textures now on the walls and things
async function listOf(list) {      // name → { file, m, ..., url }
  if (list === 'off') return {}; const dir = list.replace(/[^/]*\.json$/, ''); let L = {};
  try { L = await (await fetch(list.endsWith('.json') ? list : dir + 'list.json')).json(); } catch { return {}; }
  for (const o of Object.values(L)) o.url = dir + o.file; return L;
}
export async function loadPaint(lists = ['paint/']) {
  const L = Object.assign({}, ...await Promise.all(lists.map(listOf)));
  const P = {}; await Promise.all(Object.entries(L).map(async ([n, o]) => { try { const k = o.url + '|' + (o.tone || ''); if (!seen.has(k)) seen.set(k, pic(o.url, o.tone)); P[n] = { ...o, c: await seen.get(k) }; } catch { console.warn('no picture for', n); } }));
  Object.assign(WALL.uPaint.value, { x: 0, z: 0 }); Object.assign(WALL.uBC.value, { x: 0, y: 0 }); for (const k of ['uWood', 'uCloth', 'uMetal']) MADE[k].value.x = 0; hung.splice(0).forEach(t => t.dispose());
  const tex = (c, wrapT) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = wrapT; t.anisotropy = 8; t.userData.most = 512; hung.push(t); return t; }, U = WALL.uPaint.value;      // most: on a phone (light.js)
  for (const [n, k] of [['wood', 'Wood'], ['cloth', 'Cloth'], ['metal', 'Metal']]) { const o = P[n]; MADE['u' + k].value.x = o ? 1 : 0; if (o) { MADE['t' + k].value = tex(o.c, THREE.RepeatWrapping); MADE['u' + k].value.y = o.m; MADE['u' + k + 'K'].value.setRGB(...mean(o.c)); } }
  if (P.plaster) { WALL.tPlaster.value = tex(P.plaster.c, THREE.RepeatWrapping); WALL.uPlasterK.value.setRGB(...mean(P.plaster.c)); U.x = P.plaster.k ?? 1; U.y = P.plaster.m; }
  if (P.brickWall) { WALL.tBrickW.value = tex(P.brickWall.c, THREE.RepeatWrapping); Object.assign(WALL.uBC.value, { x: 1, z: P.brickWall.m }); }
  if (P.concWall) { WALL.tConcW.value = tex(P.concWall.c, THREE.RepeatWrapping); WALL.uConcK.value.setRGB(...mean(P.concWall.c)); Object.assign(WALL.uBC.value, { y: 1, w: P.concWall.m }); }
  if (P.foot) { WALL.tFoot.value = tex(P.foot.c, THREE.ClampToEdgeWrapping); WALL.uFootK.value.setRGB(...mean(P.foot.c, 0, 0.12)); U.z = P.foot.k ?? 1; U.w = P.foot.m; WALL.uFootH.value = P.foot.h || 1.6; }
  LAMP.uWeave.value = Object.values(L).some(o => /felt\//.test(o.url)) ? 0.16 : 1;      // a street painted as a film set needs hardly any cloth laid over it
  return P;
}
