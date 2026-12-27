const P = 'bogota-skate-', DONE = ['plaza-jobs', 'plaza-murals', 'cosas', 'moves', 'tags', 'open', 'met', 'seen', 'river', 'juggler', 'luna', 'bunuelo', 'pacha', 'niebla', 'tranvia', 'discurso', 'frente', 'olla', 'flores', 'outfit', 'last'].map(k => P + k), BEFORE = P + 'before', $ = id => document.getElementById(id);
const all = () => Object.fromEntries(DONE.map(k => [k, localStorage.getItem(k)]).filter(([, v]) => v !== null));
const sum = o => { const n = k => { try { const v = JSON.parse(o[P + k] || '[]'); return Array.isArray(v) ? v.length : (v.p || []).filter(x => x === 1).length; } catch { return 0; } }, s = (c, w) => `${c} ${w}${c === 1 ? '' : 's'}`; return [s(n('plaza-jobs'), 'favour'), s(n('plaza-murals'), 'wall'), s(n('cosas'), 'find')].join(', '); };
export class Saves {
  constructor({ store, say }) {
    Object.assign(this, { store, say }); this.sure = false;
    $('newgo').addEventListener('click', () => this.start()); $('newback').addEventListener('click', () => this.back()); this.show();
  }
  get before() { try { return JSON.parse(localStorage.getItem(BEFORE) || 'null'); } catch { return null; } }
  get some() { const a = all(); return ['plaza-jobs', 'plaza-murals', 'cosas', 'moves', 'juggler'].some(k => { const v = a[P + k]; return v && v !== '[]' && v !== '0' && !/"p":\[(0,?)*\]/.test(v); }); }
  show() { const b = this.before, some = this.some; $('newrow').textContent = ''; $('newnow').textContent = some ? `Now: ${sum(all())}.` : 'Nothing done yet: you are at the beginning.'; $('newgo').disabled = !some; $('newback').hidden = $('newold').hidden = !b; if (b) $('newold').textContent = `Your game before this one: ${sum(b)}.`; }
  swap(next) { const now = all(); try { localStorage.setItem(BEFORE, JSON.stringify(now)); if (localStorage.getItem(BEFORE) !== JSON.stringify(now)) throw 0; } catch { this.say('There is no room to keep your game, so nothing was changed.'); return; } for (const k of DONE) localStorage.removeItem(k); for (const k in next) localStorage.setItem(k, next[k]); this.store.shut = true; location.reload(); }
  start() { if (this.some) this.swap({}); }
  back() { const b = this.before; if (b) this.swap(b); }
}
