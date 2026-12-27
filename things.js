import { LIGHT } from './light.js';      // phones get the small copies (make_light.py)
import { once } from './once.js';
import { dressRamps } from './ramps.js';
import { dressBoards } from './body.js';
import { animals } from './life.js';
const loader = once(), got = new Map(); let list = null;
export const load = url => { if (!got.has(url)) got.set(url, loader.loadAsync(url[0] === '/' ? url : (LIGHT ? 'models/light/' : 'models/') + url).then(g => { const o = {}; for (const q of [...g.scene.children]) { q.userData.at = q.position.clone(); q.position.set(0, 0, 0); o[q.userData.name || q.name] = q; q.traverse(m => { if (m.material) { m.material.userData.body = true; if (m.material.map) m.material.map.anisotropy = 8; } }); } return o; })); return got.get(url); };
const now = {};      // which file each look is wearing
export async function dressThings(level, felt, test = null, barrio = null, street = null, market = null, life = null, bus = null, square = null, hooks = null, jobs = null, wake = null, cars = null, bits = {}) {
  if (!list) try { list = await (await fetch('models/things.json')).json(); } catch { list = {}; }
  const pick = set => (test && test[set]) || (list[set] && (list[set][felt ? 'felt' : 'street'] || list[set].street || list[set].felt)); const R = level.rampLook, url = pick('ramps'), brick = pick('ramps-brick');
  if (R.now !== (url || null)) { let g = null; if (url) try { g = dressRamps(level.plan, await load(url), brick && await load(brick), (x, y) => level.surfaceAt(x, y) === 'grass' ? 0 : level.walkKind(x, y) === 2 && Math.hypot(x - 704.5, y + 93) > 42 ? 2 : level.surfaceAt(x, y) === 'pavers' ? 1 : 0); } catch (e) { console.error('things', url, e); } if (R.by) level.group.remove(R.by); R.by = g; if (g) level.group.add(g); R.own.visible = !g; R.under.visible = !!g; R.now = url || null; }
  const things = pick('street') || null; if (street && street.now !== things) { try { street.dress(things && await load(things)); street.now = things; } catch (e) { console.error('things', things, e); } }      // benches, posts, lamps, bins, boxes... (street.js)
  const swap = async (set, ready, f) => { const u = pick(set) || null; if (!ready || !u || now[set] === u) return; try { f(await load(u)); now[set] = u; } catch (e) { console.error('things', u, e); } };
  await swap('market', market, o => market.dress(o)); await swap('board', true, dressBoards); await swap('animals', life, o => animals(life, o)); await swap('chiva', bus, o => bus.dress(o)); await swap('square', square, o => square.dress(o)); await swap('vehicles', cars, o => cars.forEach(c => c.dress(o))); for (const b of ['fences', 'scenes', 'park']) await swap(b, bits[b], o => bits[b].dress(o)); await swap('events', wake, o => wake.forEach(w => w && w.dress(o))); await swap('roofs', hooks && jobs, o => { hooks.dress(o); jobs.dress(o); });
  const fun = pick('fun'); if (barrio && fun && barrio.now !== fun) { try { barrio.dress(await load(fun)); barrio.now = fun; } catch (e) { console.error('things', fun, e); } }      // mechas, oranges, carts (events.js)
}
