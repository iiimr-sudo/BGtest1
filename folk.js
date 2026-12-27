import * as THREE from 'three';
import { loadModel, drop } from './model.js';
import { once } from './once.js';
import { slim } from './light.js';
export const FOLK = { list: null, dir: 'models/folk/', now: {}, felt: null, hands: null };
function cup() {
  const g = new THREE.LatheGeometry([[0, -0.085], [0.026, -0.085], [0.036, 0], [0.033, 0], [0.031, -0.018], [0, -0.018]].map(p => new THREE.Vector2(...p)), 14), P = g.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const tinto = P.getY(i) > -0.03 && P.getY(i) < -0.001; c.set(tinto ? [0.09, 0.04, 0.02] : [0.82, 0.78, 0.7], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const o = new THREE.Group(); o.name = 'cup'; o.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }))); return o;
}
async function loadHands(light) { if (FOLK.hands !== null) return; FOLK.hands = {}; try { const f = (await (await fetch('models/things.json')).json()).hands; if (f && f.street) { const g = await once().loadAsync('models/' + (light ? 'light/' : '') + f.street); for (const q of [...g.scene.children]) { q.position.set(0, 0, 0); FOLK.hands[q.userData.name || q.name] = q; } if (!FOLK.hands.cup) FOLK.hands.cup = cup(); } } catch (e) { console.error('hands', e); } }
export const PART = { petroleo: 'petroleo', abelargo: 'abelargo', frente: 'thief-b', bunuelo: 'baker', luna: 'rosa', arepas: 'rosa', chiva: 'fabio', juglar: 'chispa', antenas: 'marleny', foto: 'juli', carro: 'ezequiel', bajada: 'yeison', campana: 'anselmo', vallas: 'vale', carros: 'wilmer', perra: 'ines', monona: 'hernando', naranjas: 'gladys', brocha: 'mona', apagon: 'nubia', vicacha: 'vicenta', mula: 'belisario', chicha: 'chepa', adoquin: 'eleuterio', 'take-baker': 'baker', 'take-watch': 'watchman', Brayan: 'brayan', Tatiana: 'tatiana', Kevin: 'kevin', 'chiva-driver': 'chiva-driver', 'cop-a': 'officer-a', 'cop-b': 'officer-b', 'thief-a': 'thief-a', 'thief-b': 'thief-b', singer: 'singer', niebla: 'grandpa', tranvia: 'grandmother', 'tram-driver': 'suit-man', 'tram-1': 'night-nurse', 'tram-2': 'student-a', 'tram-3': 'ruana-man', 'tram-4': 'mother' };      // the people of the last tram are general people who stand anywhere
const PLAYS = { guitar: 'guitar-player', drum: 'drummer', horn: 'trumpet-player' };
const POOL = { any: ['office-woman', 'big-man', 'suit-man', 'punk', 'student-b', 'fan', 'coffee-woman', 'mother', 'runner', 'watchman', 'grandpa'], student: ['student-a', 'student-b', 'punk', 'fan'], elder: ['grandmother', 'suit-man', 'ruana-man'], ruana: ['ruana-man'], riot: ['guard-a', 'guard-b'], cop: [], thief: [], worker: ['worker-a', 'worker-b'], band: ['guitar-player', 'drummer', 'trumpet-player'], concert: ['fan', 'punk', 'old-rocker', 'barber', 'student-a', 'student-b', 'night-nurse', 'dancer', 'big-man', 'office-woman'] };
const GENERAL = ['coffee-woman', 'old-rocker', 'night-nurse', 'dancer', 'barber', 'watchman', 'grandpa', 'mother', 'runner', 'student-a', 'student-b', 'punk', 'fan', 'office-woman', 'big-man', 'suit-man', 'ruana-man', 'grandmother'], OWN = { riot: 1, worker: 1, band: 1, cop: 1, thief: 1 };
const NEVER = { mother: ['sit', 'drink', 'concert'] };
export async function loadFolk(felt, { light = false } = {}) {
  if (!FOLK.list) { const q = new URLSearchParams(location.search).get('folk'); if (q && /^\/[^/]/.test(q)) FOLK.dir = q; try { const r = await fetch(q ? q + 'folk.json' : 'models/folk.json'); FOLK.list = r.ok ? await r.json() : {}; } catch { FOLK.list = {}; } }
  const hold = loadHands(light), now = {}, jobs = Object.entries(FOLK.list).filter(([, o]) => o[felt ? 'felt' : 'street']).map(([n, o]) => async () => { const f = (light ? FOLK.dir.replace(/^models\//, 'models/light/') : FOLK.dir) + n + (felt ? '-felt' : ''); try { const [near, far] = await Promise.all([loadModel(f + '.glb'), loadModel(f + '-far.glb').catch(() => null)]); now[n] = { near, far: far || near, sk: o.sk }; } catch (e) { console.error('person', n, e); } });
  await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) await jobs.shift()(); })); await hold; old = FOLK.now; seen = []; FOLK.now = now; FOLK.felt = felt; return Object.keys(now).length;
}
export function lighten(keep) { for (const [n, o] of Object.entries(FOLK.now)) for (const g of new Set([o.near, o.far])) if (g.shared && g.shared.size && !(g === o.near && keep.includes(n))) slim(g.scene); }
let old = {}, seen = [];
export function tidyFolk() { for (const o of Object.values(old)) { drop(o.near); if (o.far !== o.near) drop(o.far); } old = {}; }
export function who(type, n = 0, part = null, at = null) {
  const own = PART[part] || (type === 'band' && PLAYS[part]); if (own) return FOLK.now[own] ? own : null;
  const ready = a => a.filter(q => FOLK.now[q] && !(NEVER[q] && (NEVER[q].includes(part) || NEVER[q].includes(type)))), turn = (a, k) => a.map((_, i) => a[(k + i) % a.length]), m = Math.abs(Math.floor(n)), P0 = POOL[type || 'any'] || POOL.any, P1 = ready(P0), P2 = OWN[type] ? [] : ready(GENERAL).filter(q => !P0.includes(q)), P = [...ready(PLAYS[part] ? [PLAYS[part]] : []), ...turn(P1, m % (P1.length || 1)), ...turn(P2, m % (P2.length || 1))]; if (!P.length) return null; if (!at) return P[0];
  for (const id of P) { if (seen.some(q => { const d = Math.hypot(q[1] - at[0], q[2] - at[1]); return q[0] === id && d < 14 && d > 0.01; })) continue; seen.push([id, ...at]); return id; }
  return null;
}
export const TALL = { rosa: 0.86, gladys: 0.95 };
const OLD = new Set(['grandmother', 'grandpa', 'anselmo', 'ezequiel', 'ines', 'chepa', 'vicenta', 'belisario']), HEAVY = new Set(['big-man', 'gladys', 'old-rocker', 'chiva-driver', 'baker', 'hernando', 'rosa', 'coffee-woman', 'officer-a']), LATE = new Set(['office-woman', 'suit-man', 'yeison', 'night-nurse', 'runner', 'officer-b']);
export const build = id => ({ fem: FOLK.now[id].sk === 'woman', age: OLD.has(id), pace: OLD.has(id) ? 'old' : HEAVY.has(id) ? 'heavy' : LATE.has(id) ? 'hurry' : null, shoulder: 1, waist: 1, belly: 0, bag: 1, ruana: null, pack: null, hat: null });
