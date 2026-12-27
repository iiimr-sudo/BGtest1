import * as THREE from 'three';
import { solidMesh } from './sculpt.js';
const parts = o => { const L = []; o.updateMatrixWorld(true); o.traverse(m => { if (m.isMesh) L.push({ g: m.geometry.clone().applyMatrix4(m.matrixWorld), m: m.material }); }); return L; };
const wear = (to, o, f = m => m) => parts(o).map(p => { const q = solidMesh(p.g, f(p.m)); to.add(q); return q; });
const empty = (g, keep = []) => { for (const c of [...g.children]) if (!keep.includes(c)) { g.remove(c); if (c.geometry) c.geometry.dispose(); } };

export function sea(N, o, lampify) {
  if (o.whale) {
    const p = parts(o.whale)[0], m = p.m.clone(); m.userData = { ...p.m.userData, key: 'whale' }; delete m.userData.lamp;
    m.onBeforeCompile = s => { Object.assign(s.uniforms, N.WU); s.vertexShader = 'uniform float uSw, uAmp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat wt = smoothstep(2.0, -19.0, position.x); transformed.y += uAmp * wt * wt * 2.6 * sin(uSw + position.x * 0.12); transformed.y += uAmp * smoothstep(3.4, 9.0, abs(position.z)) * smoothstep(-4.0, 1.0, position.x) * 0.9 * sin(uSw * 0.7);'); };
    N.wh.geometry.dispose(); N.wh.geometry = p.g; N.wh.material = N.wskin = m;
    const G = N.G, P = p.g.attributes.position, I = p.g.index, n = I ? I.count : P.count, at = i => I ? I.getX(i) : i; G.h.fill(-9);
    for (let i = 0; i < n; i += 3) { const [a, b, c] = [at(i), at(i + 1), at(i + 2)], A = [P.getX(a), P.getY(a), P.getZ(a)], B = [P.getX(b), P.getY(b), P.getZ(b)], C = [P.getX(c), P.getY(c), P.getZ(c)], k = Math.max(1, Math.ceil(Math.max(Math.hypot(A[0] - B[0], A[2] - B[2]), Math.hypot(A[0] - C[0], A[2] - C[2])) / (G.c * 0.5)));
      for (let u = 0; u <= k; u++) for (let v = 0; u + v <= k; v++) { const s = u / k, t = v / k, r = 1 - s - t, x = Math.round((A[0] * r + B[0] * s + C[0] * t - G.x0) / G.c), z = Math.round((A[2] * r + B[2] * s + C[2] * t - G.z0) / G.c); if (x < 0 || z < 0 || x >= G.nx || z >= G.nz) continue; const y = A[1] * r + B[1] * s + C[1] * t, e = z * G.nx + x; if (y > G.h[e]) G.h[e] = y; } }
    { const s = new Float32Array(G.h); for (let b = 1; b < G.nz - 1; b++) for (let a = 1; a < G.nx - 1; a++) { let q = 0; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) q += s[(b + v) * G.nx + a + u]; const e = b * G.nx + a; G.h[e] = s[e] < -8 ? s[e] : Math.min(s[e], q / 9 + 0.05); } }
  }
  if (o.boat) { empty(N.bt); wear(N.bt, o.boat); }
  if (o.lighthouse) { empty(N.lh, [N.beam]); wear(N.lh, o.lighthouse, m => { if (m.name !== 'glow') return m; const q = N.lamp = m.clone(); q.userData = { ...m.userData }; q.emissive = new THREE.Color('#ffcf70'); q.emissiveMap = null; q.emissiveIntensity = 0.05; return q; }); N.beam.position.y = 13.78; }
  if (o.horn) for (const h of N.hr) { empty(h.glow); const k = (Math.hypot(h.bx - h.ax, h.by - h.ay, h.bz - h.az) + 1.5) / 9.58; for (const q of wear(h.glow, o.horn)) q.geometry.scale(1, k, 1); }
  if (o['horn-leg']) { const p = parts(o['horn-leg'])[0], L = N.solids.children.filter(c => c.isMesh && c.geometry.type === 'CylinderGeometry' && c.geometry.parameters.radiusTop === 0.035 && c.geometry.parameters.radialSegments === 7); p.g.translate(0, -0.5, 0).rotateY(Math.PI / 2); for (let i = 0; i + 1 < L.length; i += 2) { const [a, b] = [L[i], L[i + 1]], h = a.geometry.parameters.height; a.position.add(b.position).multiplyScalar(0.5); a.rotation.x = 0; a.rotation.z = 0; a.geometry.dispose(); a.geometry = p.g; a.material = p.m; a.scale.set(1, h, 1); N.solids.remove(b); } }
  if (o.umbrella) { const p = parts(o.umbrella)[0], m = p.m.clone(); m.userData = { ...p.m.userData }; m.side = THREE.DoubleSide; N.umM.geometry.dispose(); N.umM.geometry = p.g; N.umM.material = m; }
  lampify(N.group); lampify(N.solids);
}

export function tram(T, o, lampify) {
  if (o.tram) {
    T.tram.remove(T.body); T.body.geometry.dispose(); const G = T.body = new THREE.Group(); T.tram.add(G); T.inside = true;
    for (const p of parts(o.tram)) { const k = p.m.name === 'glass' ? 1 : p.m.name === 'glow' ? 3 : 0, m = p.m.clone(); m.userData = { key: 'tranvia', body: true }; m.transparent = true; m.depthWrite = k !== 1; m.side = k === 1 ? THREE.DoubleSide : THREE.FrontSide; m.onBeforeCompile = T.ghost; p.g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(p.g.attributes.position.count).fill(k), 1)); const q = solidMesh(p.g, m); q.castShadow = false; q.renderOrder = k === 1 ? 2 : 1; G.add(q); }
    for (const g of T.sleepers) for (const q of g.children) q.position.z = Math.sign(q.position.z) * 1.085; T.lampM.position.set(4.52, 1.254, 0);
  }
  if (o['door-frame']) T.D.forEach((d, i) => { empty(d.g, [d.leaf, d.pane]); wear(d.g, o['door-frame']); const l = o['leaf-' + (i + 1)]; if (l) { empty(d.leaf); wear(d.leaf, l); } });
  if (o['stop-sign']) { const rod = T.solids.children.filter(c => c.isMesh && c.geometry.type === 'CylinderGeometry' && c.geometry.parameters.height === 2.7), plate = T.solids.children.filter(c => c.isMesh && (c.geometry.type === 'CircleGeometry' || c.geometry.type === 'CylinderGeometry' && c.geometry.parameters.height === 0.035)); plate.forEach(c => T.solids.remove(c)); for (const r of rod) { const g = new THREE.Group(); g.position.copy(r.position); g.position.y -= 1.35; g.rotation.y = r.rotation.y; wear(g, o['stop-sign']); T.solids.remove(r); T.solids.add(g); } }
  if (o['stop-bench']) for (const g of T.solids.children.filter(c => c.isGroup && c.rotation.order === 'YZX')) { empty(g); for (const q of wear(g, o['stop-bench'])) q.position.y = -0.575; }
  lampify(T.group); lampify(T.solids);
}

export function flowers(F, o, lampify) {
  let mat = null; ['daisy', 'bells', 'frailejon', 'lupin', 'grass-tuft'].forEach((n, i) => { if (!o[n]) return; const p = parts(o[n])[0];
    if (!mat) { mat = p.m.clone(); mat.userData = { key: 'flores2' }; mat.side = THREE.DoubleSide; mat.vertexColors = false; mat.onBeforeCompile = s => { s.uniforms.uFlo = F.uG; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFlo;').replace('#include <color_fragment>', 'float petal = smoothstep(0.38, 0.62, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));\n#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\ndiffuseColor.rgb *= mix(vec3(1.0), vColor.rgb, petal);\n#endif').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * petal * uFlo;'); }; }      // only the petals take the colour, and only they glow
    p.g.deleteAttribute('color'); const M = F.M[i]; M.geometry.dispose(); M.geometry = p.g; M.material = mat; });
  lampify(F.group);
}
