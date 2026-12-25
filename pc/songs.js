const KIND = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm)$/i;
const clean = t => t.replace(KIND, '').replace(/_/g, ' ').replace(/^\s*\d+\s*[.\-–)]\s*/, '').replace(/^.*?\bOST\s*[-–]\s*/, '').replace(/\s*[([][^)\]]*(lyric|official|audio|video)[^)\]]*[)\]]/gi, '').trim();      // "03. Song (Official Audio).mp3" is just the song
const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ask = q => new Promise((yes, no) => { q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); });
let db = null; const shelf = async how => { if (!db) { const o = indexedDB.open('bogota-skate-songs', 1); o.onupgradeneeded = () => o.result.createObjectStore('songs'); db = await ask(o); } return db.transaction('songs', how).objectStore('songs'); };

async function unzip(file) {
  const bytes = async (a, b) => new DataView(await file.slice(a, b).arrayBuffer()), from = Math.max(0, file.size - 66000), end = await bytes(from, file.size); let e = end.byteLength - 22; while (e >= 0 && end.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) return [];
  const n = end.getUint16(e + 10, true), at = end.getUint32(e + 16, true), d = await bytes(at, at + end.getUint32(e + 12, true)), out = [];
  for (let i = 0, p = 0; i < n && p + 46 <= d.byteLength && d.getUint32(p, true) === 0x02014b50; i++) {
    const how = d.getUint16(p + 10, true), size = d.getUint32(p + 20, true), l = d.getUint16(p + 28, true), head = d.getUint32(p + 42, true), name = new TextDecoder().decode(new Uint8Array(d.buffer, p + 46, l)); p += 46 + l + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
    if (/(^|\/)(\.|__MACOSX)/.test(name)) continue;
    out.push({ name: name.split('/').pop(), type: '', read: async () => { const h = await bytes(head, head + 30), s = head + 30 + h.getUint16(26, true) + h.getUint16(28, true), b = file.slice(s, s + size); return how === 0 ? b.arrayBuffer() : new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); } });
  }
  return out;
}

const b64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)), HUSH = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
async function kept(u, renew) {
  let c = null; try { c = await caches.open('songs-1'); } catch { /* this browser keeps nothing */ }
  const had = c && await c.match(u); if (had && !renew) return had;
  try { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u + ' ' + r.status); if (c) await c.put(u, r.clone()).catch(() => {}); return r; } catch (e) { if (had) return had; throw e; }
}

export class Songs {
  constructor({ onSong = () => {}, onList = () => {} } = {}) {
    Object.assign(this, { onSong, onList, folder: [], added: [], locked: [], code: '', key: null, queue: [], now: null, on: false, bad: 0, url: null });
    const a = this.a = new Audio(); a.preload = 'auto'; a.volume = 0.5;
    a.addEventListener('ended', () => { if (this.now) this.next(); }); a.addEventListener('playing', () => { this.bad = 0; });
    a.addEventListener('error', () => { if (this.now && ++this.bad < Math.min(6, this.count + 1)) this.next(); });      // a file this browser cannot play is skipped
  }
  get count() { return this.folder.length + this.added.length + this.locked.length; }
  get name() { return this.now ? clean(this.now.name) : ''; }
  async look() {
    const was = this.count; let f = [], b = [];
    try { const r = await fetch('music/list.json', { cache: 'no-store' }); if (r.ok) f = (await r.json()).filter(n => KIND.test(n)); } catch { /* no folder: the online copy */ }
    try { b = await ask((await shelf('readonly')).getAllKeys()); } catch { /* this browser keeps nothing (private window) */ }
    this.folder = f.map(name => ({ name })); this.added = b.map(name => ({ name, kept: true })); if (this.count !== was) this.queue = [];
    if (this.count && !this.now) await this.ready(); if (this.count !== was) this.onList(this.count);
  }
  async ready() {
    if (!this.queue.length) { this.queue = mix([...this.folder, ...this.added, ...this.locked]); if (this.queue.length > 1 && this.now && this.queue[0].name === this.now.name) this.queue.push(this.queue.shift()); }
    const s = this.queue.shift() || null; if (!s) { this.now = null; return; } let src = 'music/' + encodeURIComponent(s.name), blob = null;
    if (s.file) {
      try { src = blob = URL.createObjectURL(new Blob([await this.open(await (await kept('../s/' + s.file)).arrayBuffer())], { type: s.type })); this.lost = 0; } catch { if ((this.lost = (this.lost || 0) + 1) < 6) return this.ready(); this.lost = 0; return; }      // no connection: try one the phone already has
      clearTimeout(this.ahead); this.ahead = setTimeout(() => { const n = this.queue[0]; if (n && n.file && this.on) kept('../s/' + n.file).catch(() => {}); }, 20000);      // fetch the next one while this one plays
    }
    this.now = s;
    if (s.kept) { const k = await ask((await shelf('readonly')).get(s.name)); if (!k) return; src = blob = URL.createObjectURL(new Blob([k.data], { type: k.type || 'audio/mpeg' })); }
    if (this.url) URL.revokeObjectURL(this.url); this.url = blob; this.a.src = src;
  }
  open(b) { b = new Uint8Array(b); return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, this.key, b.subarray(12)); }
  async unlock(code) {
    const d = await (await kept('../s/index.json', true)).json(), word = new TextEncoder().encode(code.toLowerCase().replace(/[^a-z0-9]/g, '')), was = this.key;
    const own = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(d.salt), iterations: d.turns }, await crypto.subtle.importKey('raw', word, 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    try {      // each code opens one of the boxes, and the key to the songs is in it
      this.key = own; let k = null; for (const x of d.keys) try { k = await this.open(b64(x)); break; } catch { /* another code's box */ } if (!k) throw 0;
      this.key = await crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['decrypt']); this.locked = JSON.parse(new TextDecoder().decode(await this.open(b64(d.list))));
    } catch { this.key = was; return false; }
    this.queue = []; if (!this.now) await this.ready(); this.onList(this.count); return true;
  }
  wake() { if (!this.now && !this.woken) { this.woken = true; this.a.src = HUSH; this.a.play().catch(() => {}); } }
  play() { this.on = true; if (!this.now) return; if (this.a.paused) this.a.play().then(() => { if (this.said !== this.now) { this.said = this.now; this.onSong(this.name); } }).catch(() => {}); }
  pause() { this.on = false; this.a.pause(); }
  async next() { if (!this.count) return; await this.ready(); if (this.on) this.play(); }
  slow(k) { const a = this.a; a.preservesPitch = a.webkitPreservesPitch = false; a.playbackRate = 0.62 + 0.38 * k; }      // slow motion: the tape drags
  mute(m) { this.a.muted = m; }
  duck(low) { this.low = low; this.tick(9); }
  talk(q, here) { this.q = q; this.here = here; }
  tick(dt) { if (!(dt > 0)) return; const top = this.low ? 0.22 : this.here ? 0.3 : 0.5, to = this.q ? Math.min(top, Math.max(0.008, this.q)) : top, was = this.v ?? 0.5, v = to < was ? Math.max(to, was - dt * 5) : Math.min(to, was + dt * 0.3); if (v === was && this.v !== undefined) return; this.v = v; this.a.volume = v; if (this.g) this.g.gain.value = v; }
  route(c) { if (this.g || !c || c.state !== 'running') return; const a = this.a, v = this.v ?? 0.5; a.volume = v; if (Math.abs(a.volume - v) < 0.01) { this.route = () => {}; return; } this.g = c.createGain(); this.g.gain.value = v; c.createMediaElementSource(a).connect(this.g); this.g.connect(c.destination); }
  async add(files, say = () => {}) {
    const all = []; for (const f of files) if (/\.zip$/i.test(f.name)) all.push(...await unzip(f)); else all.push({ name: f.name, type: f.type, read: () => f.arrayBuffer() });
    const list = all.filter(f => KIND.test(f.name) || /^audio\//.test(f.type)); let n = 0; for (const f of list) { say(n + 1, list.length); const data = await f.read(); await ask((await shelf('readwrite')).put({ data, type: f.type }, f.name)); n++; }
    if (n) try { await navigator.storage.persist(); } catch { /* the browser decides */ } await this.look(); return n;
  }
  async forget() { await ask((await shelf('readwrite')).clear()); if (this.now && this.now.kept) { this.a.pause(); this.now = null; } await this.look(); }
}
