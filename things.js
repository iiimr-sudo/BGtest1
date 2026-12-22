import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { dressRamps } from './ramps.js';
const loader = new GLTFLoader(), got = new Map(); let list = null;
const load = url => { if (!got.has(url)) got.set(url, loader.loadAsync(url[0] === '/' ? url : 'models/' + url).then(g => { const o = {}; for (const q of [...g.scene.children]) { q.position.set(0, 0, 0); o[q.userData.name || q.name] = q; q.traverse(m => { if (m.material) { m.material.userData.body = true; if (m.material.map) m.material.map.anisotropy = 8; } }); } return o; })); return got.get(url); };
export async function dressThings(level, felt, test = null) {
  if (!list) try { list = await (await fetch('models/things.json')).json(); } catch { list = {}; }
  const pick = set => (test && test[set]) || (list[set] && (list[set][felt ? 'felt' : 'street'] || list[set].street || list[set].felt)); const R = level.rampLook, url = pick('ramps');
  if (R.now !== (url || null)) { let g = null; if (url) try { g = dressRamps(level.plan, await load(url)); } catch (e) { console.error('things', url, e); } if (R.by) level.group.remove(R.by); R.by = g; if (g) level.group.add(g); R.own.visible = !g; R.under.visible = !!g; R.now = url || null; }
}
