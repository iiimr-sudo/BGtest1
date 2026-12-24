import { loadModel, drop } from './model.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export const FOLK = { list: null, dir: 'models/folk/', now: {}, felt: null, hands: null };
async function loadHands(light) { if (FOLK.hands !== null) return; FOLK.hands = {}; try { const f = (await (await fetch('models/things.json')).json()).hands; if (f && f.street) { const g = await new GLTFLoader().loadAsync('models/' + (light ? 'light/' : '') + f.street); for (const q of [...g.scene.children]) { q.position.set(0, 0, 0); FOLK.hands[q.userData.name || q.name] = q; } } } catch (e) { console.error('hands', e); } }
export const PART = { luna: 'rosa', arepas: 'rosa', chiva: 'fabio', juglar: 'chispa', antenas: 'marleny', foto: 'juli', carro: 'ezequiel', bajada: 'yeison', campana: 'anselmo', vallas: 'vale', carros: 'wilmer', perra: 'ines', monona: 'hernando', naranjas: 'gladys', brocha: 'mona', apagon: 'nubia', vicacha: 'vicenta', mula: 'belisario', chicha: 'chepa', adoquin: 'eleuterio', Brayan: 'brayan', Tatiana: 'tatiana', Kevin: 'kevin', 'chiva-driver': 'chiva-driver' };
const PLAYS = { guitar: 'guitar-player', drum: 'drummer', horn: 'trumpet-player' };
const POOL = { any: ['office-woman', 'big-man', 'suit-man', 'punk', 'student-b', 'fan'], student: ['student-a', 'student-b', 'punk', 'fan'], elder: ['grandmother', 'suit-man', 'ruana-man'], ruana: ['ruana-man'], riot: ['guard-a', 'guard-b'], worker: ['worker-a', 'worker-b'], band: ['guitar-player', 'drummer', 'trumpet-player'] };
export async function loadFolk(felt, { light = false } = {}) {
  if (!FOLK.list) { const q = new URLSearchParams(location.search).get('folk'); if (q && /^\/[^/]/.test(q)) FOLK.dir = q; try { const r = await fetch(q ? q + 'folk.json' : 'models/folk.json'); FOLK.list = r.ok ? await r.json() : {}; } catch { FOLK.list = {}; } }
  const hold = loadHands(light), now = {}, jobs = Object.entries(FOLK.list).filter(([, o]) => o[felt ? 'felt' : 'street']).map(([n, o]) => async () => { const f = FOLK.dir + (light ? 'light/' : '') + n + (felt ? '-felt' : ''); try { const [near, far] = await Promise.all([loadModel(f + '.glb'), loadModel(f + '-far.glb').catch(() => null)]); now[n] = { near, far: far || near, sk: o.sk }; } catch (e) { console.error('person', n, e); } });
  await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) await jobs.shift()(); })); await hold; old = FOLK.now; seen = []; FOLK.now = now; FOLK.felt = felt; return Object.keys(now).length;
}
let old = {}, seen = [];
export function tidyFolk() { for (const o of Object.values(old)) { drop(o.near); if (o.far !== o.near) drop(o.far); } old = {}; }
export function who(type, n = 0, part = null, at = null) {
  const own = PART[part] || (type === 'band' && PLAYS[part]); if (own) return FOLK.now[own] ? own : null;
  const P = POOL[type || 'any'] || POOL.any, i = Math.abs(Math.floor(n)) % P.length; if (!FOLK.now[P[i]]) return null; if (!at) return P[i];
  for (let k = 0; k < P.length; k++) { const id = P[(i + k) % P.length]; if (!FOLK.now[id] || seen.some(q => { const d = Math.hypot(q[1] - at[0], q[2] - at[1]); return q[0] === id && d < 14 && d > 0.01; })) continue; seen.push([id, ...at]); return id; }
  return null;
}
export const TALL = { rosa: 0.86, gladys: 0.95 };
export const build = id => ({ fem: FOLK.now[id].sk === 'woman', shoulder: 1, waist: 1, belly: 0, bag: 1, ruana: null, pack: null, hat: null });
