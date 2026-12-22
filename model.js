import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { V3, FACE, STYLE, RIM } from './body.js';
import { OWN } from './night.js';

const loader = new GLTFLoader();
export const loadModel = url => loader.loadAsync(url);
export function bare(body) { if (!body.model) return; body.root.remove(body.model.group); body.model.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); body.model = null; body.face = null; body.lidBase = 0; body.mesh.visible = true; if (body.fuzz) body.fuzz.visible = true; }
function join(gs) {
  const has = n => gs.some(g => g.attributes[n]), total = gs.reduce((a, g) => a + g.attributes.position.count, 0), out = new THREE.BufferGeometry(), I = []; let base = 0;
  for (const g of gs) { const n = g.attributes.position.count; if (g.index) for (let i = 0; i < g.index.count; i++) I.push(base + g.index.getX(i)); else for (let i = 0; i < n; i++) I.push(base + i); base += n; }
  for (const [n, size, fill, whole] of [['position', 3, 0], ['normal', 3, 0], ['uv', 2, 0], ['color', 3, 1], ['skinIndex', 4, 0, true], ['skinWeight', 4, 0]]) { if (!has(n)) continue; const A = whole ? new Uint16Array(total * size) : new Float32Array(total * size); let o = 0;
    for (const g of gs) { const a = g.attributes[n], c = g.attributes.position.count; for (let i = 0; i < c; i++) for (let k = 0; k < size; k++) A[o++] = a ? a.getComponent(i, k) : fill; } out.setAttribute(n, new THREE.BufferAttribute(A, size)); }
  out.setIndex(I); return out;
}
export function wear(body, gltf) {
  bare(body); const at = Object.fromEntries(body.bones.map((b, i) => [b.name, i])), pos = {}, group = new THREE.Group(), info = { triangles: 0, meshes: 0, pieces: 0, missing: [], unknown: new Set(), loose: [] };
  gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if (o.isBone) pos[o.name] = V3().setFromMatrixPosition(o.matrixWorld); }); info.missing = Object.keys(at).filter(n => !pos[n]);
  body.model = { group, info }; body.lidBase = 0; body.face = Object.fromEntries(Object.entries(FACE).map(([n, p]) => { const q = pos[n]; return [n, q && pos.head ? q.clone().sub(pos.head) : p]; }));
  const keep = JSON.parse(JSON.stringify(body.F)), hk = body.headK; body.headK = 1; body.rest(); body.write(); const skel = new THREE.Skeleton(body.bones, body.bones.map(b => b.matrix.clone().invert())); Object.assign(body.F, keep); if (body.rag && body.o.R) body.lidBase = STYLE.rag.lidOpen(body.o.R);
  const parts = new Map(); gltf.scene.traverse(o => {
    if (!o.isMesh) return; if (!o.isSkinnedMesh) { info.loose.push(o.name); return; }
    const g = o.geometry.clone(), P = g.attributes.position, N = g.attributes.normal, SI = g.attributes.skinIndex, n = P.count, p2 = new Float32Array(n * 3), n2 = new Float32Array(n * 3), s2 = new Uint16Array(n * 4), v = V3(), nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
    const to = o.skeleton.bones.map(b => { let q = b; while (q && at[q.name] === undefined) { if (q.isBone) info.unknown.add(q.name); q = q.parent; } return q ? at[q.name] : 0; });
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld).toArray(p2, i * 3); if (N) v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(n2, i * 3); for (let k = 0; k < 4; k++) s2[i * 4 + k] = to[SI.getComponent(i, k)] || 0; }
    g.setAttribute('position', new THREE.BufferAttribute(p2, 3)); if (N) g.setAttribute('normal', new THREE.BufferAttribute(n2, 3)); else g.computeVertexNormals(); g.setAttribute('skinIndex', new THREE.BufferAttribute(s2, 4)); g.deleteAttribute('tangent');
    if (!parts.has(o.material)) parts.set(o.material, []); parts.get(o.material).push(g); info.pieces++; info.triangles += (g.index ? g.index.count : n) / 3;
  });
  for (const [src, gs] of parts) {
    const g = gs.length > 1 ? join(gs) : gs[0]; if (gs.length > 1) gs.forEach(q => q.dispose());
    const m = src.clone(); m.onBeforeCompile = s => { s.uniforms.uRim = RIM.uRim; s.uniforms.uRimC = RIM.uRimC; s.uniforms.uOwn = OWN; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRim, uOwn; uniform vec3 uRimC;').replace('#include <opaque_fragment>', 'float rimK = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);\noutgoingLight += diffuseColor.rgb * uOwn * (0.7 + 0.3 * normal.y);\noutgoingLight += rimK * uRim * uRimC * (0.04 + 0.21 * smoothstep(0.02, 0.22, max(diffuseColor.r, diffuseColor.g)) + 0.75 * diffuseColor.rgb) * (0.35 + 0.65 * clamp(normal.y * 0.6 + 0.5, 0.0, 1.0));\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'model'; m.userData.body = true; for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = 4;
    const q = new THREE.SkinnedMesh(g, m); q.castShadow = q.receiveShadow = true; q.boundingSphere = body.mesh.boundingSphere; q.boundingBox = body.mesh.boundingBox; q.bind(skel, new THREE.Matrix4()); group.add(q); info.meshes++;
  }
  body.root.add(group); body.mesh.visible = false; if (body.fuzz) body.fuzz.visible = false; body.write(); info.unknown = [...info.unknown]; return info;
}
