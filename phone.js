const has = q => matchMedia(q).matches;
export const PHONE = has('(pointer:coarse)') || new URLSearchParams(location.search).has('phone');
export const APP = has('(display-mode:standalone)') || has('(display-mode:fullscreen)') || navigator.standalone === true;      // opened from the home screen
export const FELT = !PHONE && new URLSearchParams(location.search).has('feltlab');
const root = document.documentElement; root.classList.toggle('nofelt', !FELT);
let turned = false;
export const VW = () => turned ? innerHeight : innerWidth, VH = () => turned ? innerWidth : innerHeight;
export const at = e => turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];      // a touch, in the picture's own directions
function fit() {
  if (!PHONE) return; turned = innerHeight > innerWidth; root.classList.toggle('turned', turned);
  root.style.setProperty('--vw', VW() + 'px'); root.style.setProperty('--vh', VH() + 'px');
}
if (PHONE) { root.classList.add('phone'); if (APP) root.classList.add('app'); fit(); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(() => { fit(); dispatchEvent(new Event('resize')); }, 250)); }
for (const t of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, e => { if (PHONE) e.preventDefault(); }, { passive: false });

export async function settle() {
  window.played = true;      // from here on a new version waits for the next start (make_online.py, head)
  if (!PHONE) return;
  try { if (!APP && root.requestFullscreen && !document.fullscreenElement) await root.requestFullscreen({ navigationUI: 'hide' }); } catch { /* not allowed here */ }
  try { await screen.orientation.lock('landscape'); } catch { /* iPhones say no: the page turns itself */ }
  try { await navigator.wakeLock.request('screen'); } catch { /* the screen may dim */ }
}

let tapped = 0;
export function tap(el, fn, now = false) {
  let id = null; const go = () => { tapped = performance.now(); fn(); };
  el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; e.preventDefault(); e.stopPropagation(); if (now) return go(); id = e.pointerId; el.classList.add('down'); });
  el.addEventListener('pointerup', e => { if (e.pointerId !== id) return; id = null; el.classList.remove('down'); e.stopPropagation(); const r = el.getBoundingClientRect(); if (e.clientX > r.left - 12 && e.clientX < r.right + 12 && e.clientY > r.top - 12 && e.clientY < r.bottom + 12) go(); });
  el.addEventListener('pointercancel', () => { id = null; el.classList.remove('down'); });
  el.addEventListener('click', e => { e.stopPropagation(); if (performance.now() - tapped > 500) fn(); });      // a mouse, or the click a phone sends after the touch
}

export function controls({ touch, press, ollieDown, ollieUp, toggleFoot, pause }) {
  const pad = document.getElementById('stick'), nub = pad.firstElementChild, zone = document.getElementById('stickzone'), acts = document.getElementById('acts'), R = 52, DEAD = 0.2;
  let id = null, cx = 0, cy = 0, flick = [];
  const lean = (x, y) => {
    let dx = (x - cx) / R, dy = (y - cy) / R; const l = Math.hypot(dx, dy);
    if (l > 1.25) { cx += (dx - dx / l * 1.25) * R; cy += (dy - dy / l * 1.25) * R; dx *= 1.25 / l; dy *= 1.25 / l; pad.style.left = cx + 'px'; pad.style.top = cy + 'px'; }      // the stick follows a thumb that wanders off
    const k = l > 1 ? 1 / l : 1; nub.style.transform = `translate(${dx * k * R * 0.62}px,${dy * k * R * 0.62}px)`;
    const ax = Math.abs(dx) < DEAD ? 0 : Math.sign(dx) * Math.min(1, (Math.abs(dx) - DEAD) / (0.85 - DEAD)); touch.ax = Math.sign(ax) * Math.pow(Math.abs(ax), 1.25);
    const side = Math.abs(dx) > 0.42 && Math.abs(dx) > Math.abs(dy) * 0.8; touch.left = side && dx < 0; touch.right = side && dx > 0;
    const up = dy < -0.45 && -dy > Math.abs(dx) * 0.8, dn = dy > 0.5 && dy > Math.abs(dx) * 0.6;
    if (up !== !!touch.push || dn !== !!touch.brake) {      // a quick up-down or down-up is a manual, as it has always been
      const t = performance.now(), d = up ? 1 : dn ? -1 : 0; if (d) { const f = flick[0]; if (f && f.d === -d && t - f.t < 260) { press('manual'); flick = []; } else flick = [{ d, t }]; }
    }
    touch.push = up; touch.brake = dn;
  };
  const drop = () => { id = null; touch.ax = 0; touch.left = touch.right = touch.push = touch.brake = false; nub.style.transform = ''; pad.classList.remove('on'); pad.style.left = pad.style.top = ''; };
  zone.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { zone.setPointerCapture(id); } catch { /* gone already */ } [cx, cy] = at(e); pad.style.left = cx + 'px'; pad.style.top = cy + 'px'; pad.classList.add('on'); lean(cx, cy); });
  zone.addEventListener('pointermove', e => { if (e.pointerId === id) lean(...at(e)); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, e => { if (e.pointerId === id) drop(); });

  const held = new Map(), btns = [...acts.querySelectorAll('button')];
  const spot = e => { const [x, y] = at(e); let best = null, bd = 1e9; for (const b of btns) { if (!b.offsetParent) continue; const r = b.getBoundingClientRect(), [bx, by] = at({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }), d = Math.hypot(x - bx, y - by) - Math.min(r.width, r.height) / 2; if (d < bd) { bd = d; best = b; } } return bd < 16 ? best : null; };
  const down = b => { const k = b.dataset.k; b.classList.add('down'); if (k === 'foot') return toggleFoot(); touch[k] = true; if (k === 'ollie') ollieDown(); else press(k); };
  const up = b => { const k = b.dataset.k; b.classList.remove('down'); if (k === 'foot') return; const was = touch[k]; touch[k] = false; if (k === 'ollie' && was) ollieUp(); };
  acts.addEventListener('pointerdown', e => { const b = spot(e); if (!b) return; e.preventDefault(); try { acts.setPointerCapture(e.pointerId); } catch { /* gone already */ } held.set(e.pointerId, b); down(b); });
  acts.addEventListener('pointermove', e => { const a = held.get(e.pointerId); if (!a) return; const b = spot(e); if (b && b !== a && b.dataset.k !== 'foot') { up(a); held.set(e.pointerId, b); down(b); } });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) acts.addEventListener(t, e => { const b = held.get(e.pointerId); if (b) { held.delete(e.pointerId); up(b); } });
  tap(document.getElementById('pause'), pause);
  return { drop: () => { drop(); for (const b of held.values()) up(b); held.clear(); } };
}

export function keep() { if ('serviceWorker' in navigator && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => r.active.postMessage('rest')).catch(e => console.warn('not kept for offline', e)); }      // after the game is running: "rest" fetches every file that is still missing
