import { loadModel, drop } from './model.js';
export const FOLK = { list: null, dir: 'models/folk/', now: {}, felt: null };
export const PART = { arepas: 'rosa', chiva: 'fabio', clavas: 'chispa', mesas: 'marleny', foto: 'juli', cuento: 'ezequiel', bajada: 'yeison', campana: 'anselmo', vallas: 'vale', carros: 'wilmer', perra: 'ines', monona: 'hernando', naranjas: 'gladys', brocha: 'mona', apagon: 'nubia', Brayan: 'brayan', Tatiana: 'tatiana', Kevin: 'kevin', 'chiva-driver': 'chiva-driver' };
const PLAYS = { guitar: 'guitar-player', drum: 'drummer', horn: 'trumpet-player' };
const POOL = { any: ['office-woman', 'big-man', 'suit-man', 'punk', 'student-b', 'fan'], student: ['student-a', 'student-b', 'punk', 'fan'], elder: ['grandmother', 'suit-man', 'ruana-man'], ruana: ['ruana-man', 'hernando', 'marleny'], riot: ['guard-a', 'guard-b'], worker: ['worker-a', 'worker-b'], band: ['guitar-player', 'drummer', 'trumpet-player'] };
export async function loadFolk(felt, { light = false } = {}) {
  if (!FOLK.list) { const q = new URLSearchParams(location.search).get('folk'); if (q && /^\/[^/]/.test(q)) FOLK.dir = q; try { const r = await fetch(q ? q + 'folk.json' : 'models/folk.json'); FOLK.list = r.ok ? await r.json() : {}; } catch { FOLK.list = {}; } }
  const now = {}, jobs = Object.entries(FOLK.list).filter(([, o]) => o[felt ? 'felt' : 'street']).map(([n, o]) => async () => { const f = FOLK.dir + (light ? 'light/' : '') + n + (felt ? '-felt' : ''); try { const [near, far] = await Promise.all([loadModel(f + '.glb'), loadModel(f + '-far.glb').catch(() => null)]); now[n] = { near, far: far || near, sk: o.sk }; } catch (e) { console.error('person', n, e); } });
  await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) await jobs.shift()(); })); old = FOLK.now; FOLK.now = now; FOLK.felt = felt; return Object.keys(now).length;
}
let old = {};
export function tidyFolk() { for (const o of Object.values(old)) { drop(o.near); if (o.far !== o.near) drop(o.far); } old = {}; }
export function who(type, n = 0, part = null) {
  const own = PART[part] || PLAYS[part]; if (own) return FOLK.now[own] ? own : null;
  const P = POOL[type || 'any'] || POOL.any, id = P[Math.abs(Math.floor(n)) % P.length]; return FOLK.now[id] ? id : null;
}
export const build = id => ({ fem: FOLK.now[id].sk === 'woman', shoulder: 1, waist: 1, belly: 0, bag: 1, ruana: null, pack: null, hat: null });
