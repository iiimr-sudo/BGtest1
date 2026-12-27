import * as THREE from 'three';

const P = () => ({ x: 0, y: 0, z: 0, w: 0 });
export const SWELL = { ring: P(), hump: P(), hump2: P(), deep: P() };      // deep: height, moment, width of the ring, -
SWELL.deep.z = 14;
export const SWELL_U = { uSwR: { value: SWELL.ring }, uSwH: { value: SWELL.hump }, uSwG: { value: SWELL.hump2 }, uSwD: { value: SWELL.deep } };
export const SWELL_GLSL = `
#ifndef SWELL_ON
#define SWELL_ON
uniform vec4 uSwR, uSwH, uSwG, uSwD;
float swellBump(vec2 p, vec4 b){ vec2 q = (p - vec2(b.x, -b.y)) / b.z; float r = 1.0 - dot(q, q); return r > 0.0 ? b.w * r * r * (3.0 - 2.0 * r) : 0.0; }
float swell(vec2 p){ float h = 0.0; if (uSwH.w != 0.0) h += swellBump(p, uSwH); if (uSwG.w != 0.0) h += swellBump(p, uSwG);
  if (uSwR.w != 0.0) { float d = (distance(p, vec2(uSwR.x, -uSwR.y)) - uSwR.z) / uSwD.z; h += uSwR.w * exp(-d * d); }
  if (uSwD.x != 0.0) h += uSwD.x * (sin(p.x * 0.031 + p.y * 0.012 - uSwD.y) + 0.6 * sin(p.y * 0.043 - p.x * 0.009 - uSwD.y * 0.8)); return h; }
#endif
`;
const bump = (x, y, b) => { if (!b.w) return 0; const u = (x - b.x) / b.z, v = (y - b.y) / b.z, r = 1 - u * u - v * v; return r > 0 ? b.w * r * r * (3 - 2 * r) : 0; };
export function swellAt(x, y, deep = true) {
  const { ring: R, hump: H, hump2: G, deep: D } = SWELL; let h = bump(x, y, H) + bump(x, y, G); if (R.w) { const d = (Math.hypot(x - R.x, y - R.y) - R.z) / D.z; h += R.w * Math.exp(-d * d); }
  if (deep && D.x) h += D.x * (Math.sin(x * 0.031 - y * 0.012 - D.y) + 0.6 * Math.sin(-y * 0.043 - x * 0.009 - D.y * 0.8)); return h;
}
const C = THREE.ShaderChunk, V = `vec4 swP = vec4(transformed, 1.0);
#ifdef USE_BATCHING
  swP = batchingMatrix * swP;
#endif
#ifdef USE_INSTANCING
  swP = instanceMatrix * swP;
#endif
`;
C.common += SWELL_GLSL;      // in fragment shaders nobody asks for it, and the compiler drops it
C.project_vertex += `
{ ${V}
  swP = modelMatrix * swP; float swH = swell(swP.xz);
  if (swH != 0.0) { mvPosition += viewMatrix[1] * swH; gl_Position = projectionMatrix * mvPosition;
  #if (defined(STANDARD) || defined(LAMBERT) || defined(PHONG)) && !defined(FLAT_SHADED)
    vec2 swG = (vec2(swell(swP.xz + vec2(0.4, 0.0)), swell(swP.xz + vec2(0.0, 0.4))) - swH) / 0.4; float swY = dot(vNormal, viewMatrix[1].xyz); vNormal = normalize(vNormal - (viewMatrix * vec4(swG.x, 0.0, swG.y, 0.0)).xyz * swY);
  #endif
  } }
`;
C.worldpos_vertex += `
#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
  worldPosition.y += swell(worldPosition.xz);
#endif
`;
for (const k in THREE.ShaderLib) if (THREE.ShaderLib[k].uniforms) Object.assign(THREE.ShaderLib[k].uniforms, SWELL_U);
