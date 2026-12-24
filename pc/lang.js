import { T, P, SAME } from './es.js';
const KEY = 'bogota-skate-lang', q = new URLSearchParams(location.search), read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
let on = q.has('es') || (!q.has('en') && read() === 'es'); export const spanish = () => on;
const LET = /[A-Za-zÀ-ÿ]{2}/, SKIP = '#song, #fr-mycode, #fr-code, #fr-in, #cpts, script, style, textarea, [data-raw]', ATTR = ['placeholder', 'aria-label', 'title'], had = new Map(), missing = window.__missing = new Set();
const flat = s => s.replace(/\s+/g, ' ').trim(), same = new Set(SAME);
function look(s) {      // one text, without the spaces round it. null: not known
  if (s in T) return T[s]; if (same.has(s)) return s;
  for (const [re, to] of P) { const m = re.exec(s); if (!m) continue; const r = typeof to === 'string' ? to.replace(/\$(\d)/g, (_, i) => m[i] === undefined ? '' : tr(m[i])) : to(m, tr); if (r !== null) return r; }
  for (const cut of [' + ', ' · ']) if (s.includes(cut)) return s.split(cut).map(tr).join(cut);
  return null;
}
export function tr(s) {      // for code that needs the words itself, for example a text to copy
  if (!on || !s || !LET.test(s)) return s; let r = had.get(s); if (r !== undefined) return r; const k = flat(s); r = look(k);
  if (r === null) { missing.add(k); r = s; } else r = s.match(/^\s*/)[0] + r + s.match(/\s*$/)[0]; if (had.size > 4000) had.clear(); had.set(s, r); return r;
}
const TXT = new WeakMap(), MIX = new WeakMap(), ATT = new WeakMap();
export const keyOf = el => { let i = 0; return flat([...el.childNodes].map(n => n.nodeType === 3 ? n.data : n.nodeType === 1 ? `{${i++}}` : '').join('')); };
export const mixed = el => el.children.length > 0 && [...el.childNodes].some(n => n.nodeType === 3 && LET.test(n.data));
function text(n) { const s = n.data, r = TXT.get(n); if (r && r.es === s) return; if (!LET.test(s)) return; const es = tr(s); if (es !== s) { TXT.set(n, { en: s, es }); n.data = es; } }
function visit(n) {
  if (n.nodeType === 3) { const p = n.parentElement; if (p && !p.closest(SKIP)) text(n); return; } if (n.nodeType !== 1) return;
  for (const a of ATTR) { const v = n.getAttribute(a); if (!v || !LET.test(v)) continue; const r = ATT.get(n) || {}; if (r[a] && r[a].es === v) continue; const es = tr(v); if (es !== v) { r[a] = { en: v, es }; ATT.set(n, r); n.setAttribute(a, es); } }
  if (n.matches(SKIP)) return; const m = MIX.get(n), now = [...n.childNodes];
  if (m && m.es.length === now.length && m.es.every((x, i) => x === now[i])) { for (const c of n.children) visit(c); return; }
  if (mixed(n)) { const to = look(keyOf(n)); if (to !== null) {
    const kids = [...n.children], es = to.split(/\{(\d+)\}/).map((x, i) => { if (i % 2) return kids[+x]; if (!x) return null; const t = document.createTextNode(x); TXT.set(t, { en: x, es: x }); return t; }).filter(Boolean); for (const k of kids) if (!es.includes(k)) es.push(k);
    n.replaceChildren(...es); MIX.set(n, { en: now, es }); for (const c of kids) visit(c); return; } }
  for (const c of now) visit(c);
}
function back(n) {
  if (n.nodeType === 3) { const r = TXT.get(n); if (r && r.es === n.data) n.data = r.en; return; } if (n.nodeType !== 1) return;
  const at = ATT.get(n); if (at) { for (const a in at) if (n.getAttribute(a) === at[a].es) n.setAttribute(a, at[a].en); ATT.delete(n); }
  const m = MIX.get(n), now = [...n.childNodes]; if (m) { MIX.delete(n); if (m.es.length === now.length && m.es.every((x, i) => x === now[i])) n.replaceChildren(...m.en); } for (const c of [...n.childNodes]) back(c);
}
export const said = el => { const n = el.firstChild; if (on && n && !n.nextSibling && n.nodeType === 3) { const r = TXT.get(n); if (r && r.es === n.data) return r.en; } return el.textContent; };
const eye = new MutationObserver(L => { const seen = new Set(); for (const m of L) { if (m.type === 'childList') { const mix = m.target.isConnected && !m.target.closest(SKIP) && mixed(m.target); if (mix) seen.add(m.target); else for (const n of m.addedNodes) if (n.isConnected) seen.add(n); } else if (m.target.isConnected) seen.add(m.target); } for (const n of seen) visit(n); eye.takeRecords(); });
const watch = () => { visit(document.body); eye.observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTR }); };
export function speak(es) { if (es === on) return; eye.disconnect(); on = es; had.clear(); try { localStorage.setItem(KEY, es ? 'es' : 'en'); } catch { /* only for now, then */ } document.documentElement.lang = es ? 'es-CO' : 'en'; if (es) watch(); else back(document.body); }
if (on) { document.documentElement.lang = 'es-CO'; watch(); }
