import { spanish, speak } from './lang.js';
const $ = id => document.getElementById(id);
const K = s => s.replace(/\[(.+?)\]/g, '<kbd>$1</kbd>');

const MOVES = [
  { id: 'ollie', t: 'Jump', s: 'Hold [Space], then let go', p: 'Hold Ollie, then let go', g: 'Hold [{x}], then let go', ev: e => e.t === 'pop' },
  { id: 'flip', t: 'Flip the board', s: '[J] while you are in the air', p: 'Flip while you are in the air', g: '[{s}] while you are in the air', is: n => /flip|shove|impossible/i.test(n) },
  { id: 'grind', t: 'Grind', s: 'Jump onto anything with a yellow edge', g: 'Jump at a yellow edge and press [{t}]', ev: e => e.t === 'grind' },
  { id: 'manual', t: 'Join two tricks', s: 'Press [H] before you land', p: 'Touch Manual before you land', g: 'Stick up, then down, before you land', on: S => S.manual && S.manual.T > 0.35 },
  { id: 'drift', t: 'Drift', s: 'Hold [S] and [A] or [D], then let go: it shoots you out', p: 'Stick down and to one side, then let go: it shoots you out', g: 'Hold [{r2}] and steer, then let go: it shoots you out', on: S => S.drift && S.drift.lvl > 0 },
  { id: 'lip', t: 'Fly off a curled wall', s: 'Ride straight up it holding [Space], let go on the way', p: 'Ride straight up it holding Ollie, let go on the way', g: 'Ride straight up it holding [{x}], let go on the way', is: n => n === 'Sky High' },
  { id: 'wall', t: 'Ride a wall', s: 'Jump beside a house and hold [L]', p: 'Jump beside a house and hold Grind', g: 'Jump beside a house and hold [{t}]', is: n => n === 'Wallride' },
  { id: 'up', t: 'Up onto the roof', s: 'On the wall of a low house: hold [W], press [Space]', p: 'On the wall of a low house: stick up, touch Ollie', g: 'On the wall of a low house: stick up and [{x}]', is: n => n === 'Up the Wall' },
  { id: 'kick', t: 'Kick off a wall', s: 'Jump straight at it, and [Space] again when you touch it', p: 'Jump straight at it, and Ollie again when you touch it', g: 'Jump straight at it, and [{x}] again when you touch it', is: n => n === 'Wall Kick' },
  { id: 'hook', t: 'Take a hook', s: 'Follow blue arrows and roll into the hook', ev: e => e.t === 'hook' },
  { id: 'wire', t: 'Roof to roof', s: 'Up there, jump onto a cable and ride it across', g: 'Up there, jump at a cable, press [{t}] and ride it across', is: n => n === 'Roof to Roof' },
  { id: 'run', t: 'Get off and run', s: '[F], and [F] again to ride on', p: 'Touch Run, and again to ride on', g: '[{l1}] and [{r1}] together, and again to ride on', on: S => S.foot }
];

export class Menu {
  constructor({ store, phone, S, sfx, resume }) {
    Object.assign(this, { store, phone, S, sfx, resume }); this.known = new Set(store.getJSON('bogota-skate-moves') || []); this.teach = store.get('bogota-skate-teach') !== '0'; this.at = ''; this.T = 0; this.stampT = 0; this.wait = 4;
    for (const b of document.querySelectorAll('#rows button[data-p]')) b.addEventListener('click', () => this.open(b.dataset.p, b));
    const lang = () => { const b = $('lang'); b.firstChild.textContent = spanish() ? 'English' : 'Español'; b.lastChild.textContent = spanish() ? 'Play in English' : 'Jugar en español'; this.fit(); }; $('lang').addEventListener('click', () => { speak(!spanish()); lang(); }); lang(); addEventListener('resize', () => this.fit()); document.fonts.addEventListener('loadingdone', () => this.fit());
    for (const b of document.querySelectorAll('.back')) b.addEventListener('click', () => this.home(true));
    $('teach').addEventListener('click', () => { this.teach = !this.teach; store.set('bogota-skate-teach', this.teach ? '1' : '0'); this.list(); });
    this.list();
  }
  get panel() { return document.querySelector('.panel'); }
  get sheet() { const i = document.querySelector('.inner'); return getComputedStyle(i).overflowY === 'auto' ? i : this.panel; }      // what scrolls (look.css; a phone too old for it scrolls the whole panel)
  open(p, from = null) { this.at = p; this.from = from; document.documentElement.classList.toggle('sub', !!p); for (const s of document.querySelectorAll('.page')) s.hidden = s.id !== 'pg-' + (p || 'home'); this.sheet.scrollTop = 0; const b = p && document.querySelector('#pg-' + p + ' .back'); if (b) b.focus({ preventScroll: true }); }
  home(back = false) { const f = this.from; this.open(''); if (back && f) f.focus({ preventScroll: true }); }
  key(e) {
    if (e.target && e.target.tagName === 'INPUT') return false;
    if ((e.code === 'Escape' || e.code === 'Backspace') && this.at) { e.preventDefault(); this.home(true); return true; }
    const d = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1, ArrowRight: 2, KeyD: 2, ArrowLeft: -2, KeyA: -2 }[e.code]; if (!d) return false;
    const L = [...this.panel.querySelectorAll('button:not(:disabled),a[href]')].filter(b => b.offsetParent), i = L.indexOf(document.activeElement); if (!L.length) return true; e.preventDefault();
    if (i < 0) { (this.at ? L[0] : $('go').disabled ? L[0] : $('go')).focus(); return true; }
    const r = L[i].getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let b = null, bd = 1e9;      // the nearest one that way
    for (const o of L) { if (o === L[i]) continue; const q = o.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy, a = Math.abs(d) === 1 ? y * d : x * d / 2, s = Math.abs(d) === 1 ? Math.max(0, Math.abs(x) - (q.width + r.width) / 2 + 8) : Math.abs(y); if (a < 4 || (Math.abs(d) === 2 && s > r.height * 0.6)) continue; const k = a + s * 2; if (k < bd) { bd = k; b = o; } }
    if (b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); this.sfx.clack && this.sfx.clack(0.6); } return true;
  }
  fit() { requestAnimationFrame(() => { const e = $('golab'), g = $('go'); e.style.fontSize = ''; const c = getComputedStyle(g), arrow = getComputedStyle(g, '::after').content === 'none' ? 0 : parseFloat(getComputedStyle(g, '::after').width) || 0, key = g.querySelector('kbd').offsetWidth, room = g.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) - arrow - key - (parseFloat(c.columnGap) || 12) - g.clientWidth * 0.05, w = e.scrollWidth; if (w > room && room > 0) e.style.fontSize = (parseFloat(c.fontSize) * room / w).toFixed(1) + 'px'; }); }
  renew() { this.now = null; $('lesson').className = 'hud'; this.wait = Math.min(this.wait, 0.4); this.list(); }      // from keys to a controller, or back: the hints change with it
  say(m) { if (this.pad && this.pad.on && m.g) return K(this.pad.tell(m.g)); return K(this.phone && m.p || m.s); }
  list() {
    $('mcount').textContent = `${this.known.size} of ${MOVES.length}`; $('teach').setAttribute('aria-pressed', this.teach); $('teach').textContent = this.teach ? 'Teaching me while I skate' : 'Teach me while I skate';
    $('learn').innerHTML = MOVES.map(m => `<li class="${this.known.has(m.id) ? 'done' : ''}"><b>${m.t}</b><span>${this.say(m)}</span></li>`).join('');
  }
  did(name) { for (const m of MOVES) if (m.is && !this.known.has(m.id) && m.is(name)) this.got(m); }
  event(e) { for (const m of MOVES) if (m.ev && !this.known.has(m.id) && m.ev(e)) this.got(m); }
  got(m) { this.known.add(m.id); this.store.setJSON('bogota-skate-moves', [...this.known]); this.list(); if (this.now === m && this.teach) { $('lesson').className = 'hud on got'; this.hold = 1.5; this.sfx.link && this.sfx.link(6); } }
  update(dt, busy) {      // busy: on a favour, talking or against the clock
    for (const m of MOVES) if (m.on && !this.known.has(m.id) && m.on(this.S)) this.got(m);
    const L = $('lesson'); if (this.stampT > 0 && (this.stampT -= dt) <= 0) $('stamp').className = 'hud';
    if (this.hold > 0) { if ((this.hold -= dt) <= 0) { this.now = null; L.className = 'hud'; this.wait = 2.5; } return; }
    const want = this.teach && !busy ? MOVES.find(m => !this.known.has(m.id)) || null : null; if (!want) { if (this.now) { this.now = null; L.className = 'hud'; } return; }
    if ((this.wait -= dt) > 0 || this.now === want) return; this.now = want; L.innerHTML = `<b>${want.t}</b><span>${this.say(want)}</span>`; L.className = 'hud on';
  }
  stamp({ title, who, say, points, n, all }) { const q = $('stamp'); q.innerHTML = `${who === 'Rosa' ? '<span class="rosa"></span>' : ''}<b>${title}</b><i>¡Listo!</i><em>+${points.toLocaleString(spanish() ? 'es-CO' : 'en-US')}</em><small>${n} of ${all} favours</small><p><strong>${who}</strong>${say}</p>`; q.className = 'hud'; void q.offsetWidth; q.className = 'hud on'; this.stampT = 3.8; }
}
