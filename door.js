const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LONG = 6, enc = t => new TextEncoder().encode(t), hex = u => [...u].map(b => b.toString(16).padStart(2, '0')).join(''), wait = ms => new Promise(r => setTimeout(r, ms));
const BOARDS = ['wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
export const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];      // they tell a game how it looks from outside, so that a friend in another house can reach it
export const fresh = () => [...crypto.getRandomValues(new Uint8Array(LONG))].map(b => LETTERS[b % LETTERS.length]).join('');
export const good = q => typeof q === 'string' && q.length === LONG && [...q].every(c => LETTERS.includes(c));
export const show = q => q.slice(0, 3) + ' ' + q.slice(3);
export function tidy(t) { const s = String(t || ''), m = /code[:=]?\s*([a-z0-9]{3})[\s-]*([a-z0-9]{3})(?![a-z0-9])/i.exec(s); return (m ? m[1] + m[2] : s).toUpperCase().replace(/[\s.-]/g, ''); }

const str = t => { const u = enc(t); return [u.length >> 8, u.length & 255, ...u]; };
const packet = (head, ...parts) => { const body = parts.flatMap(p => [...p]), len = []; let n = body.length; do { let q = n % 128; n = Math.floor(n / 128); if (n) q |= 128; len.push(q); } while (n); return new Uint8Array([head, ...len, ...body]); };
class Board {
  constructor(url, on) { this.url = url; this.on = on; this.up = false; this.want = false; this.names = new Set(); this.tries = 0; }
  open() {
    this.want = true; if (this.w) return; let w; try { w = this.w = new WebSocket(this.url, 'mqtt'); } catch { this.w = null; return this.later(); } w.binaryType = 'arraybuffer'; let rest = new Uint8Array(0); const slow = setTimeout(() => w.close(), 12000);
    w.onopen = () => w.send(packet(0x10, str('MQTT'), [4, 2, 0, 60], str('bgt' + hex(crypto.getRandomValues(new Uint8Array(8))))));
    w.onmessage = e => {
      const more = new Uint8Array(e.data), u = new Uint8Array(rest.length + more.length); u.set(rest); u.set(more, rest.length); let i = 0;
      for (;;) { let j = i + 1, n = 0, m = 1, b = 128; while (b & 128 && j < u.length && j < i + 5) { b = u[j++]; n += (b & 127) * m; m *= 128; } if (b & 128 || j + n > u.length) break; this.got(u[i], u.subarray(j, j + n), slow); i = j + n; } rest = u.slice(i); if (rest.length > 40000) w.close();
    };
    w.onclose = () => { clearTimeout(slow); clearInterval(this.beat); if (this.w !== w) return; this.w = null; this.up = false; this.on.state(); this.later(); };
  }
  later() { clearTimeout(this.again); if (this.want) this.again = setTimeout(() => this.open(), Math.min(30000, 1500 * 2 ** this.tries++)); }
  got(head, b, slow) {
    if (head === 0x20) { if (b[1]) return this.w.close(); clearTimeout(slow); this.up = true; this.tries = 0; this.beat = setInterval(() => this.send(packet(0xc0)), 25000); for (const n of this.names) this.ask(n); this.on.state(); return; }
    if ((head & 0xf0) === 0x30) { const n = b[0] << 8 | b[1], name = new TextDecoder().decode(b.subarray(2, 2 + n)); if (this.names.has(name)) this.on.note(name, b.slice(2 + n + (head & 6 ? 2 : 0))); }
  }
  send(p) { if (this.w && this.w.readyState === 1) this.w.send(p); }
  ask(name) { this.send(packet(0x82, [0, 1], str(name), [0])); }
  read(name) { this.names.add(name); if (this.up) this.ask(name); }
  leave(name) { this.names.delete(name); if (this.up) this.send(packet(0xa2, [0, 2], str(name))); }
  hang(name, bytes) { if (this.up) this.send(packet(0x30, str(name), bytes)); }
  close() { this.want = false; clearTimeout(this.again); clearInterval(this.beat); const w = this.w; this.w = null; this.up = false; if (w) { w.onclose = null; try { w.close(); } catch { /* gone already */ } } }
}

const made = new Map();
const keys = code => { if (!made.has(code)) made.set(code, (async () => { const s = crypto.subtle, k = await s.importKey('raw', enc(code), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await s.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc('bgt door 1'), iterations: 600000 }, k, 384)); return { at: 'bgt/' + hex(b.slice(32)), key: await s.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']) }; })()); return made.get(code); };
const seal = async (k, way, o) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc(way) }, k.key, enc(JSON.stringify(o)))), u = new Uint8Array(12 + c.length); u.set(iv); u.set(c, 12); return u; };
const unseal = async (k, way, u) => { if (u.length < 30 || u.length > 6000) return null; try { const o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12), additionalData: enc(way) }, k.key, u.slice(12)))); return o && typeof o === 'object' ? o : null; } catch { return null; } };

export class Door {
  constructor({ net, code, on }) { this.net = net; this.code = code; this.on = on; this.want = false; this.look = ''; this.goal = ''; this.told = new Map(); this.times = []; this.boards = BOARDS.map(u => new Board(u, { state: () => this.on.state(), note: (n, b) => this.note(n, b).catch(e => console.warn('door', e)) })); }
  get up() { return this.boards.some(b => b.up); }
  get state() { return !this.want ? 'shut' : this.up ? 'open' : performance.now() - this.since > 14000 ? 'none' : 'opening'; }
  async open() { if (this.want) return; this.want = true; this.since = performance.now(); this.net.ice = ICE; for (const b of this.boards) b.open(); setTimeout(() => this.on.state(), 14500); this.on.state(); const k = await keys(this.code); if (!this.want) return; this.mine = k; for (const b of this.boards) b.read(k.at); }
  close() { this.stop(); this.want = false; for (const b of this.boards) { b.close(); b.names.clear(); } this.mine = null; this.on.state(); }
  async renew(code) { const was = this.want; this.close(); this.code = code; this.told.clear(); if (was) await this.open(); }
  async note(name, bytes) {
    const m = this.mine; if (m && name === m.at) {      // somebody knocks at our door
      const o = await unseal(m, 'knock', bytes); if (!o || typeof o.o !== 'string' || typeof o.n !== 'string' || !/^[a-f0-9]{16}$/.test(o.n)) return; const back = async a => { const u = await seal(m, 'answer', a); for (const b of this.boards) b.hang(m.at + '/' + o.n, u); };
      if (this.told.has(o.n)) { const a = await this.told.get(o.n); if (a) await back(a); return; } const now = performance.now(); this.times = this.times.filter(t => now - t < 60000); if (this.times.length > 20) return; this.times.push(now);      // the same note comes over two boards, and again when no answer arrived
      const job = this.net.take(o.o, !!o.f).then(a => a.here ? { h: a.here } : { a: a.code }, e => ({ no: e.message })); this.told.set(o.n, job); if (this.told.size > 40) this.told.delete(this.told.keys().next().value); await back(await job); return;
    }
    const g = this.asked; if (g && name === g.name && !g.done) {      // the answer to our own knock
      const o = await unseal(g.k, 'answer', bytes); if (!o || g.done || this.asked !== g) return; g.done = true; if (typeof o.no === 'string') g.no = o.no.slice(0, 120); else if (typeof o.h === 'string') g.here = o.h; else if (typeof o.a === 'string') try { g.id = await this.net.finish(o.a, true); } catch (e) { g.no = e.message; } g.wake();
    }
  }
  async join(code, most = Infinity) {
    this.stop(); if (!good(code)) throw new Error('A code has six letters or numbers. There is no I, L, O, 0 or 1 in it.'); if (code === this.code) throw new Error('That is your own code. Give it to your friend, or type theirs.'); const me = this.turn = {}, on = () => this.turn === me, t0 = performance.now(); this.goal = code; this.look = 'looking'; this.on.state(); this.open().catch(() => {}); const k = await keys(code); let missed = 0, force = false;
    while (on() && performance.now() - t0 < most) {
      if (!this.up) { await wait(300); continue; } let offer; try { offer = await this.net.invite(); } catch (e) { this.stop(); throw e; } if (!on()) return false; const p = this.net.wait, n = hex(crypto.getRandomValues(new Uint8Array(8))), g = this.asked = { k, name: k.at + '/' + n, done: false }, woke = new Promise(r => { g.wake = r; }), u = await seal(k, 'knock', { o: offer, n, f: force ? 1 : 0 }); for (const b of this.boards) b.read(g.name); await wait(250);
      for (let i = 0; i < 14 && on() && !g.done; i++) { for (const b of this.boards) b.hang(k.at, u); await Promise.race([woke, wait(i < 2 ? 2500 : 4000)]); if (i === 1 && !g.done && on()) { this.look = 'absent'; this.on.state(); } }
      for (const b of this.boards) b.leave(g.name); if (!on()) return false; if (g.no) { this.stop(); throw new Error(g.no); } if (!g.done) continue;
      if (g.here) { if (this.net.peers.has(g.here)) return this.met(g.here); force = true; continue; } this.look = 'ring'; this.on.state(); for (let i = 0; i < 80 && on() && !this.net.peers.has(g.id) && this.net.wait === p; i++) await wait(200); if (!on()) return false; if (this.net.peers.has(g.id)) return this.met(g.id);
      if (++missed >= 3) { this.stop(); throw new Error('I found them, but your two internet connections do not let you talk directly. Try another network, for example a phone hotspot.'); } force = true;
    } if (on()) this.stop(); return false;
  }
  met(id) { this.theirs = id; this.friend = this.goal; this.look = ''; this.goal = ''; this.turn = null; this.asked = null; this.on.state(); return true; }
  stop() { const had = this.turn; this.turn = null; this.goal = ''; this.look = ''; if (this.asked) { for (const b of this.boards) b.leave(this.asked.name); this.asked.wake && this.asked.wake(); this.asked = null; } if (had && this.net.wait) { this.net.wait.close(); this.net.wait = null; } this.on.state(); }
}
