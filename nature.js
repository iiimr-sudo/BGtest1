import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const WIND = { value: 0 };
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const texOf = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

export const FAR = { shift: { value: new THREE.Vector3() }, tall: { value: 0.58 }, wide: { value: 0.36 }, cap: { value: new THREE.Vector2(0.50, 1.0) }, mid: [739, 125], side: 2.2, up: 1.4, edge: { value: 1e9 } };
export function farOff(root, edge) { FAR.edge.value = edge; root.traverse(o => { if (!o.isMesh || !o.material || !o.material.userData.far) return; const s = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere; if (o.userData.farest && s && Math.hypot(o.userData.farest[0] - FAR.mid[0], o.userData.farest[1] - FAR.mid[1]) - o.userData.farest[2] > edge) o.visible = false; }); }
export const farRoom = root => root.traverse(o => { if (!o.isMesh || !o.material || !(o.material.userData.far)) return; const own = o.isInstancedMesh; if (own) { if (!o.boundingSphere) o.computeBoundingSphere(); } else if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const s = own ? o.boundingSphere : o.geometry.boundingSphere, d = Math.hypot(s.center.x - FAR.mid[0], s.center.z - FAR.mid[1]) + s.radius; o.userData.farest = [s.center.x, s.center.z, s.radius]; if (d > 260 && !s.roomy) { s.radius += Math.min(1, (d - 260) / 900) * (430 + (o.material.userData.hills ? d * 0.4 : 0) + Math.max(0, s.center.y + s.radius - 60) * FAR.tall.value); s.roomy = true; } });
export function farMove(s, hills = false) {
  s.uniforms.uFar = FAR.shift; s.uniforms.uTall = FAR.tall; s.uniforms.uWide = FAR.wide; s.uniforms.uCap = FAR.cap; s.uniforms.uEdge = FAR.edge; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFd; uniform float uEdge;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vFd > uEdge) discard;'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uFar; uniform float uTall, uWide; uniform vec2 uCap; varying float vFd;').replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 fw = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  fw = instanceMatrix * fw;
#endif
  fw = modelMatrix * fw; vec2 fm = vec2(${FAR.mid[0]}.0, ${FAR.mid[1]}.0), fr = fw.xz - fm; float fd = length(fr); vFd = fd; float fk = smoothstep(260.0, 1500.0, fd), fh = max(fw.y - 60.0, 0.0) * (1.0 + uTall * fk * (1.0 - 0.15 * smoothstep(-0.15, 0.25, atan(fr.y, max(fr.x, 1.0))))), ft = fh / max(fd, 1.0), fs = uCap.y - uCap.x;
  if (ft > uCap.x) fh = mix(fh, fd * (uCap.x + fs * (1.0 - exp(-(ft - uCap.x) / fs))), fk); fw.y = min(fw.y, 60.0) + fh;
  ${hills ? 'float fa = atan(fr.y, fr.x); fa += uWide * sin(fa) * smoothstep(650.0, 1700.0, fd); fw.xz = fm + fd * vec2(cos(fa), sin(fa));' : ''} fw.xyz -= uFar * fk; mvPosition = viewMatrix * fw; gl_Position = projectionMatrix * mvPosition; }`);
}
export function hazeFog(m, forest = false) {
  m.onBeforeCompile = s => {
    farMove(s, true);
    if (forest) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHW;').replace('#include <project_vertex>', '#include <project_vertex>\nvHW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vHW; float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 q = vHW.xz + vHW.y * 0.6; float a = hn(q / 90.0), b = hn(q / 26.0 + 4.0), c = hn(q / 8.0 + 9.0); diffuseColor.rgb *= (0.62 + 0.42 * b + 0.34 * c) * mix(vec3(0.82, 0.96, 0.92), vec3(1.25, 1.10, 0.80), smoothstep(0.35, 0.75, a)); }`);
    }
    s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `
#ifdef USE_FOG
  { float hf = 0.74 * (1.0 - exp(-max(vFogDepth - 160.0, 0.0) * 0.00030)); float dusk = 1.0 - smoothstep(0.07, 0.30, dot(fogColor, vec3(0.3333))); hf = max(hf, 0.82 * dusk * smoothstep(100.0, 600.0, vFogDepth));      // at night the hills are dark blue shapes against the sky
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * mix(vec3(0.62, 0.76, 0.98), vec3(0.22, 0.32, 0.42), dusk), hf); }
#endif`);
  };
  m.customProgramCacheKey = () => 'haze' + forest; m.userData.far = m.userData.hills = true; return m;
}

import { nearFade } from './fx.js';
export function leafy(m, sway, key) {
  m.onBeforeCompile = s => {
    s.uniforms.uWind = WIND; nearFade(s, 0.9, 3.4);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
{ vec3 o = instanceMatrix[3].xyz; float k = ${sway}; transformed.x += k * sin(uWind * 1.7 + o.x * 0.7 + position.y * 1.3 + position.z); transformed.z += k * 0.7 * cos(uWind * 1.3 + o.z * 0.9 + position.x * 1.7); }
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.userData.key = key; m.customProgramCacheKey = () => key; return m;
}
function leafSpray(r) {          // a loose spray of pointed leaves, darker at the back
  const [c, g] = canvasOf(256, 256); g.translate(128, 128);
  for (let k = 0; k < 150; k++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 100 * (0.75 + 0.25 * Math.sin(a * 5)), x = Math.cos(a) * d, y = Math.sin(a) * d, l = 13 + r() * 15, q = 0.42 + 0.58 * k / 150, t = a + (r() - 0.5) * 1.6;
    g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = `rgb(${(150 + r() * 60) * q | 0},${(196 + r() * 44) * q | 0},${(96 + r() * 40) * q | 0})`;
    g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.52, l, 0); g.quadraticCurveTo(0, l * 0.52, -l, 0); g.fill(); g.strokeStyle = `rgba(40,60,20,${0.35 * q})`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore();
  }
  return c;
}
const UP = new THREE.Vector3(0, 1, 0);
function limb(a, b, r0, r1) { const d = new THREE.Vector3().subVectors(b, a), l = d.length(); return new THREE.CylinderGeometry(r1, r0, l, 6, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate(a.x, a.y, a.z); }

export function plantTrees(trees, rng) {
  const group = new THREE.Group(), r = rng(1717), leafT = texOf(leafSpray(r));
  const [bc, bg] = canvasOf(64, 128); bg.fillStyle = '#6d5744'; bg.fillRect(0, 0, 64, 128); for (let k = 0; k < 240; k++) { const v = r(); bg.fillStyle = v < 0.5 ? 'rgba(36,24,16,0.35)' : 'rgba(170,146,118,0.25)'; bg.fillRect(r() * 64, r() * 128, 1 + r() * 2, 6 + r() * 20); }
  const bark = new THREE.MeshStandardMaterial({ map: texOf(bc), roughness: 1 }), leaf = leafy(new THREE.MeshStandardMaterial({ map: leafT, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.8 }), '0.035', 'leaf');
  const kinds = [{ h: 2.5, rx: 2.0, ry: 1.7, n: 6 }, { h: 2.9, rx: 1.45, ry: 2.3, n: 6 }, { h: 2.3, rx: 2.4, ry: 1.35, n: 8 }].map(K => {
    const wood = [limb(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0.08, K.h, 0.04), 0.2, 0.12)], P = [], N = [], U = [], I = [], cy = K.h + K.ry * 0.62;
    const lobes = [[0, cy, 0, 0.72]]; for (let k = 0; k < K.n; k++) { const a = k / K.n * 6.283 + r() * 0.6, y = cy + (r() - 0.42) * K.ry * 0.9, q = Math.sqrt(Math.max(0.1, 1 - ((y - cy) / K.ry) ** 2)) * 0.62; lobes.push([Math.cos(a) * K.rx * q, y, Math.sin(a) * K.rx * q, 0.5 + r() * 0.16]); if (k % 2 === 0) wood.push(limb(new THREE.Vector3(0.05, K.h * 0.82, 0.03), new THREE.Vector3(Math.cos(a) * K.rx * q * 0.8, y - 0.1, Math.sin(a) * K.rx * q * 0.8), 0.085, 0.03)); }
    const q4 = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), c = new THREE.Vector3();
    for (const [lx, ly, lz, lr] of lobes) for (let k = 0; k < 13; k++) {
      const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u), R = lr * (K.rx + K.ry) * 0.5; c.set(lx + Math.cos(a) * s * R * 0.72, ly + u * R * 0.62, lz + Math.sin(a) * s * R * 0.72);
      q4.setFromEuler(e.set((r() - 0.5) * 2.2, r() * 6.283, (r() - 0.5) * 2.2)); const S = 0.62 + r() * 0.4, b = P.length / 3;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x * S, y * S, 0).applyQuaternion(q4).add(c); P.push(v.x, v.y, v.z); U.push((x + 1) / 2, (y + 1) / 2); const n = v.clone().sub(new THREE.Vector3(0, cy - K.ry * 0.5, 0)).normalize(); N.push(n.x, n.y, n.z); }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); lg.setIndex(I);
    return { wood: mergeGeometries(wood), lg };
  });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), C = new THREE.Color();
  kinds.forEach((K, k) => {
    const list = trees.filter((_, i) => i % 3 === k); if (!list.length) return;
    const w = new THREE.InstancedMesh(K.wood, bark, list.length), l = new THREE.InstancedMesh(K.lg, leaf, list.length);
    list.forEach((t, i) => { const s = t.s * (0.95 + r() * 0.25); M.compose(V.set(t.x, t.z - 0.05, -t.y), Q.setFromAxisAngle(UP, r() * 6.283), S.set(s, s * (0.92 + r() * 0.2), s)); w.setMatrixAt(i, M); l.setMatrixAt(i, M); const d = r(); l.setColorAt(i, C.setRGB(0.42 + d * 0.30, 0.58 + r() * 0.16, 0.30 + r() * 0.12)); });
    for (const o of [w, l]) { o.castShadow = o.receiveShadow = true; group.add(o); }
  });
  return group;
}

function cards(list, tex, h, w, tint, sway, key, r) {
  const a = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), g = mergeGeometries([a, a.clone().rotateY(Math.PI / 2)]), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  const m = new THREE.InstancedMesh(g, leafy(new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }), sway, key), list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), C = new THREE.Color();
  list.forEach(([x, y, z, s, p], i) => { M.compose(V.set(x, z - 0.03, -y), Q.setFromAxisAngle(UP, r() * 6.283), S.set(s, s, s)); m.setMatrixAt(i, M); m.setColorAt(i, tint(C, p)); }); m.receiveShadow = true; return m;
}
export function plantTufts(list, rng) {
  const r = rng(2323), [c, g] = canvasOf(128, 64); g.lineCap = 'round';
  for (let k = 0; k < 46; k++) { const x = 14 + r() * 100, l = 24 + r() * 36, b = (r() - 0.5) * 34, q = 0.6 + r() * 0.4; g.strokeStyle = `rgb(${200 * q | 0},${214 * q | 0},${130 * q | 0})`; g.lineWidth = 1.6 + r() * 2; g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x + b * 0.2, 64 - l * 0.6, x + b, 64 - l); g.stroke(); }
  return list.length ? cards(list, texOf(c), 0.34, 0.68, (C, p) => p < 0.3 ? C.setRGB(0.78, 0.64, 0.34) : C.setRGB(0.40 + p * 0.2, 0.52 + p * 0.12, 0.24), '0.02 * position.y * 3.0', 'tuft', r) : new THREE.Group();
}
export function plantFlowers(list, rng) {
  const r = rng(2929), [c, g] = canvasOf(64, 64);
  for (let k = 0; k < 26; k++) { g.fillStyle = `rgb(${50 + r() * 40 | 0},${96 + r() * 50 | 0},${44 + r() * 20 | 0})`; g.beginPath(); g.ellipse(8 + r() * 48, 30 + r() * 30, 7, 3.5, r() * 3, 0, 7); g.fill(); }
  for (let k = 0; k < 13; k++) { const x = 8 + r() * 48, y = 8 + r() * 34; g.fillStyle = ['#e23b3b', '#ff7aa8', '#f7c531', '#ffffff'][(r() * 4) | 0]; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + Math.cos(q * 1.257) * 3.2, y + Math.sin(q * 1.257) * 3.2, 2.7, 0, 7); g.fill(); } g.fillStyle = '#6b4a12'; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
  return cards(list.map(p => [p[0], p[1], p[2], 0.85 + r() * 0.4, 1]), texOf(c), 0.3, 0.34, C => C.setRGB(1, 1, 1), '0.008', 'flower', r);
}

export function forestHills({ rng, bd, es, backH, z0abs, inCity, builtAt, LOW }) {
  const r = rng(3131), want = LOW ? 1800 : 6500, near = new Set(builtAt.map(([x, y]) => (x >> 4) + ',' + (y >> 4))), list = []; if (!bd) return new THREE.Group();
  for (let k = 0; k < want * 6 && list.length < want; k++) {
    const u = r(), d = 60 + u * u * 1900, a = (r() - 0.5) * 2.9, x = 880 + Math.cos(a) * d, y = -120 + Math.sin(a) * d; if (inCity(x, y, 10)) continue;
    const z = backH(x, y), i = x >> 4, j = y >> 4; let hit = false; for (let p = -1; p <= 1 && !hit; p++) for (let q = -1; q <= 1; q++) if (near.has((i + p) + ',' + (j + q))) { hit = true; break; }
    if (hit || z0abs + z < 2672) continue; list.push([x, y, z, (2.6 + r() * 3.2) * (1 + d / 900), r()]);
  }
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, v = new THREE.Vector3(), jit = new Map(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = v.toArray().map(q => q.toFixed(2)).join(); if (!jit.has(k)) jit.set(k, 0.82 + r() * 0.36); v.multiplyScalar(jit.get(k)); p.setXYZ(i, v.x, v.y, v.z); g.attributes.normal.setXYZ(i, ...v.normalize().toArray()); }
  const m = new THREE.InstancedMesh(g, hazeFog(new THREE.MeshLambertMaterial({ color: 0xffffff })), list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), C = new THREE.Color();
  list.forEach(([x, y, z, s, q], i) => { M.compose(V.set(x, z + s * 0.35, -y), Q.setFromAxisAngle(UP, q * 6.283), S.set(s, s * (0.75 + q * 0.5), s)); m.setMatrixAt(i, M); m.setColorAt(i, C.setRGB(0.075 + q * 0.09, 0.15 + r() * 0.09, 0.05 + r() * 0.03)); });
  return m;
}

const MONSERRATE = [[2264, 793], [2264, 815], [2259, 815], [2260, 834], [2265, 834], [2265, 853], [2263, 853], [2267, 863], [2275, 869], [2284, 870], [2293, 865], [2295, 863], [2299, 868], [2305, 875], [2313, 873], [2312, 867], [2318, 861], [2310, 846], [2304, 832], [2296, 832], [2294, 792]];
const GUADALUPE = [[2398, -689], [2405, -694], [2416, -701], [2409, -709], [2392, -696], [2395, -693]];
const TRACK = [[1687, 543], [2083, 585], [2311, 609]], CABLE = [[1682, 528], [2230, 715], [2262, 726]];
export function landmarks({ backH }) {
  const group = new THREE.Group(), glow = [];
  const white = new THREE.MeshStandardMaterial({ color: 0xf6efe2, roughness: 0.9, emissive: 0xffd9a0, emissiveIntensity: 0, side: THREE.DoubleSide }), red = new THREE.MeshStandardMaterial({ color: 0x9a4a32, roughness: 0.9 });
  const block = (ring, h) => { const z = Math.min(...ring.map(p => backH(p[0], p[1]))) - 4, top = Math.max(...ring.map(p => backH(p[0], p[1]))) + h, sh = new THREE.Shape(ring.map(p => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(sh, { depth: top - z, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, z, 0); group.add(new THREE.Mesh(g, white)); return top; };
  const tm = block(MONSERRATE, 13), add = (g, m) => group.add(new THREE.Mesh(g, m));
  add(new THREE.CylinderGeometry(0.1, 13, 7, 4, 1).rotateY(Math.PI / 4).scale(1.1, 1, 2.4).translate(2279, tm + 3.5, -826), red);
  add(new THREE.BoxGeometry(8, 15, 8).translate(2270, tm + 5, -799), white); add(new THREE.ConeGeometry(6, 7, 4).rotateY(Math.PI / 4).translate(2270, tm + 16, -799), red);
  const tg = block(GUADALUPE, 9); add(new THREE.ConeGeometry(9, 5, 4).translate(2404, tg + 2.5, 698), red);
  const strip = (pts, w, lift, mat) => { const P = [], I = []; let k = 0; for (let s = 0; s + 1 < pts.length; s++) { const [ax, ay] = pts[s], [bx, by] = pts[s + 1], l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l * w / 2, ny = (bx - ax) / l * w / 2, n = Math.ceil(l / 12); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, y = ay + (by - ay) * i / n, z = backH(x, y) + lift; P.push(x + nx, z, -(y + ny), x - nx, z, -(y - ny)); if (i < n) I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); k += 2; } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); add(g, mat); };
  strip(TRACK, 9, 5, new THREE.MeshLambertMaterial({ color: 0xa08a70, side: THREE.DoubleSide }));
  { const P = [], za = backH(...CABLE[0]) + 12, zb = backH(...CABLE[2]) + 10, at = t => { const x = CABLE[0][0] + (CABLE[2][0] - CABLE[0][0]) * t, y = CABLE[0][1] + (CABLE[2][1] - CABLE[0][1]) * t; return [x, Math.max(za + (zb - za) * t - 60 * t * (1 - t), backH(x, y) + 8), -y]; }; for (let i = 0; i < 30; i++) P.push(...at(i / 30), ...at((i + 1) / 30));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x3a3a3a })));
    for (const t of [0.35, 0.66]) { const [x, y, z] = at(t); add(new THREE.BoxGeometry(5, 4, 4).translate(x, y - 4, z), red); } }
  group.traverse(o => { if (o.material && !o.material.userData.hz) { o.material.userData.hz = true; o.material.userData.key = 'mark' + o.material.type; const lamp = o.material; hazeFog(lamp); } });
  glow.push([white, 0.02, 1.5]);
  return { group, glow };
}
export function bigTree(x, y, z, R, top) {
  const r = (s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; })(90210), group = new THREE.Group(), leafT = texOf(leafSpray(r)), wood = [], V = (a, b, c) => new THREE.Vector3(a, b, c);
  const fork = V(0.1, 2.5, 0); wood.push(limb(V(0, -0.4, 0), fork, 0.46, 0.34)); const P = [], N = [], U = [], I = [], lobes = [], cy = top * 0.62;
  for (let k = 0; k < 7; k++) { const a = k * 0.9 + r() * 0.4, q = R * (0.45 + r() * 0.2), m = V(Math.cos(a) * q * 0.55, 2.5 + (cy - 2.5) * 0.62, Math.sin(a) * q * 0.55), e = V(Math.cos(a) * q, cy + 0.5, Math.sin(a) * q); wood.push(limb(fork, m, 0.2, 0.13), limb(m, e, 0.13, 0.05)); }
  for (let k = 0; k < 44; k++) { const u = Math.sqrt(r()), a = k * 2.39996, q = u * R * 0.86, dome = Math.sqrt(1 - u * u * 0.92), y0 = cy + dome * (top - cy) * 0.72 - 0.4 + (r() - 0.5) * 0.7; lobes.push([Math.cos(a) * q, y0, Math.sin(a) * q, 1.25 + r() * 0.7]); }
  const q4 = new THREE.Quaternion(), e = new THREE.Euler(), v = V(0, 0, 0), c = V(0, 0, 0);
  for (const [lx, ly, lz, lr] of lobes) for (let k = 0; k < 22; k++) { const u = r() * 1.7 - 0.7, a = r() * 6.283, s = Math.sqrt(Math.max(0, 1 - u * u)); c.set(lx + Math.cos(a) * s * lr, ly + u * lr * 0.62, lz + Math.sin(a) * s * lr); q4.setFromEuler(e.set((r() - 0.5) * 1.8, r() * 6.283, (r() - 0.5) * 1.8)); const S = 0.62 + r() * 0.4, b = P.length / 3;
    for (const [px, py] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(px * S, py * S, 0).applyQuaternion(q4).add(c); P.push(v.x, v.y, v.z); U.push((px + 1) / 2, (py + 1) / 2); const n = v.clone().sub(V(lx * 0.75, ly - 1.4, lz * 0.75)).normalize(); N.push(n.x, n.y, n.z); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const w = new THREE.Mesh(mergeGeometries(wood), new THREE.MeshStandardMaterial({ color: 0x5b4a3b, roughness: 1 })), l = new THREE.InstancedMesh(g, leafy(new THREE.MeshStandardMaterial({ map: leafT, color: 0x6f8f55, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85 }), '0.03', 'leaf'), 1); l.setMatrixAt(0, new THREE.Matrix4()); l.computeBoundingSphere();
  for (const o of [w, l]) { o.castShadow = o.receiveShadow = true; group.add(o); } group.position.set(x, z, -y); return group;
}
export const TREES = ['tree-round', 'tree-tall', 'tree-wide'];
export function palmTree(x, y, z, hT, R) {
  const r = (s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; })(4411), group = new THREE.Group(), [fc, fg] = canvasOf(256, 64);
  fg.clearRect(0, 0, 256, 64); fg.lineCap = 'round'; for (let i = 0; i < 120; i++) { const t = i / 120, X = 6 + t * 244, l = 30 * Math.min(1, 6 * t + 0.25) * Math.sqrt(1 - t * t * 0.9); for (const s of [-1, 1]) { const k = 0.7 + r() * 0.6; fg.strokeStyle = `rgb(${(74 * k) | 0},${(98 * k) | 0},${(44 * k) | 0})`; fg.lineWidth = 2.4; fg.beginPath(); fg.moveTo(X, 32); fg.lineTo(X + 10 + r() * 5, 32 + s * l); fg.stroke(); } } fg.strokeStyle = '#8b8a4c'; fg.lineWidth = 3.4; fg.beginPath(); fg.moveTo(0, 32); fg.lineTo(250, 32); fg.stroke();
  const P = [], N = [], U = [], I = []; for (let k = 0; k < 46; k++) { const a = k * 2.39996, up = 1.25 - (k / 46) * 1.75, L = R * (0.85 + r() * 0.25), n = 7, W = 0.52; let px = 0, py = hT, ang = up; const ca = Math.cos(a), sa = Math.sin(a), b = P.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, w = W * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t + 0.25))); for (const s of [-1, 0, 1]) { const dr = Math.abs(s) * 0.16; P.push(ca * px - sa * s * w, py - dr, sa * px + ca * s * w); N.push(-sa * s * 0.5 + ca * -Math.sin(ang) * 0.4, 0.85, ca * s * 0.5 + sa * -Math.sin(ang) * 0.4); U.push(t, (s + 1) / 2); } px += Math.cos(ang) * L / n; py += Math.sin(ang) * L / n; ang -= 0.24 + 0.05 * i; } for (let i = 0; i < n; i++) for (const s of [0, 1]) { const q = b + i * 3 + s; I.push(q, q + 3, q + 4, q, q + 4, q + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const f = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: texOf(fc), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8 })), tr = []; for (let i = 0; i < 9; i++) tr.push(new THREE.CylinderGeometry(0.36, 0.27, hT / 9 + 0.04, 9).rotateY(i).translate(0, hT * (i + 0.5) / 9, 0));
  const w = new THREE.Mesh(mergeGeometries(tr), new THREE.MeshStandardMaterial({ color: 0x5d4a38, roughness: 1 })); for (const o of [f, w]) { o.castShadow = o.receiveShadow = true; group.add(o); } group.position.set(x, z, -y); return group;
}
