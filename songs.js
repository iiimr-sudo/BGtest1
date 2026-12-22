const KIND = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm)$/i;
const clean = t => t.replace(KIND, '').replace(/_/g, ' ').replace(/^\s*\d+\s*[.\-–)]\s*/, '').replace(/^.*?\bOST\s*[-–]\s*/, '').replace(/\s*[([][^)\]]*(lyric|official|audio|video)[^)\]]*[)\]]/gi, '').trim();      // "03. Song (Official Audio).mp3" is just the song
const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ask = q => new Promise((yes, no) => { q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); });
let db = null; const shelf = async how => { if (!db) { const o = indexedDB.open('bogota-skate-songs', 1); o.onupgradeneeded = () => o.result.createObjectStore('songs'); db = await ask(o); } return db.transaction('songs', how).objectStore('songs'); };

export class Songs {
  constructor({ onSong = () => {}, onList = () => {} } = {}) {
    Object.assign(this, { onSong, onList, folder: [], added: [], queue: [], now: null, on: false, bad: 0, url: null });
    const a = this.a = new Audio(); a.preload = 'auto'; a.volume = 0.5;
    a.addEventListener('ended', () => this.next()); a.addEventListener('playing', () => { this.bad = 0; });
    a.addEventListener('error', () => { if (this.now && ++this.bad < Math.min(6, this.count + 1)) this.next(); });      // a file this browser cannot play is skipped
  }
  get count() { return this.folder.length + this.added.length; }
  get name() { return this.now ? clean(this.now.name) : ''; }
  async look() {
    const was = this.count; let f = [], b = [];
    try { const r = await fetch('music/list.json', { cache: 'no-store' }); if (r.ok) f = (await r.json()).filter(n => KIND.test(n)); } catch { /* no folder: the online copy */ }
    try { b = await ask((await shelf('readonly')).getAllKeys()); } catch { /* this browser keeps nothing (private window) */ }
    this.folder = f.map(name => ({ name })); this.added = b.map(name => ({ name, kept: true })); if (this.count !== was) this.queue = [];
    if (this.count && !this.now) await this.ready(); if (this.count !== was) this.onList(this.count);
  }
  async ready() {
    if (!this.queue.length) { this.queue = mix([...this.folder, ...this.added]); if (this.queue.length > 1 && this.now && this.queue[0].name === this.now.name) this.queue.push(this.queue.shift()); }
    const s = this.now = this.queue.shift() || null; if (!s) return; let src = 'music/' + encodeURIComponent(s.name), blob = null;
    if (s.kept) { const k = await ask((await shelf('readonly')).get(s.name)); if (!k) return; src = blob = URL.createObjectURL(new Blob([k.data], { type: k.type || 'audio/mpeg' })); }
    if (this.url) URL.revokeObjectURL(this.url); this.url = blob; this.a.src = src;
  }
  play() { this.on = true; if (!this.now) return; if (this.a.paused) this.a.play().then(() => { if (this.said !== this.now) { this.said = this.now; this.onSong(this.name); } }).catch(() => {}); }
  pause() { this.on = false; this.a.pause(); }
  async next() { if (!this.count) return; await this.ready(); if (this.on) this.play(); }
  mute(m) { this.a.muted = m; }
  duck(low) { this.a.volume = low ? 0.22 : 0.5; }      // quieter in the menu (an iPhone ignores this: use its own buttons)
  async add(files) {
    let n = 0; for (const f of files) { if (!KIND.test(f.name) && !/^audio\//.test(f.type)) continue; const data = await f.arrayBuffer(); await ask((await shelf('readwrite')).put({ data, type: f.type }, f.name)); n++; }
    if (n) try { await navigator.storage.persist(); } catch { /* the browser decides */ } await this.look(); return n;
  }
  async forget() { await ask((await shelf('readwrite')).clear()); if (this.now && this.now.kept) { this.a.pause(); this.now = null; } await this.look(); }
}
