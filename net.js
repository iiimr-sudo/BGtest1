
export const MOST = 6;
const $enc = new TextEncoder(), $dec = new TextDecoder();
const b64 = u => { let s = ''; for (const b of u) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const clean = n => String(n || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 14) || 'Skater';
const TYPES = ['host', 'srflx', 'prflx', 'relay'];

export function pack(desc, name, id) {
  const s = desc.sdp, get = k => { const m = new RegExp('^a=' + k + ':(.*)$', 'm').exec(s); return m ? m[1].trim() : ''; }, out = [1, desc.type === 'offer' ? 0 : 1], str = t => { const u = $enc.encode(t); out.push(u.length, ...u); };
  str(clean(name)); str(id); str(get('ice-ufrag')); str(get('ice-pwd')); out.push(...get('fingerprint').replace(/^sha-256\s+/i, '').split(':').map(h => parseInt(h, 16)));
  const C = []; for (const m of s.matchAll(/^a=candidate:\S+ 1 (udp|UDP) (\d+) (\S+) (\d+) typ (\S+)/gm)) { const [, , pr, ip, port, typ] = m, k = { pr: +pr, ip, port: +port, typ: Math.max(0, TYPES.indexOf(typ)) }; if (!C.some(o => o.ip === k.ip && o.port === k.port)) C.push(k); }
  C.sort((a, b) => b.pr - a.pr); C.length = Math.min(C.length, 8); out.push(C.length);
  for (const c of C) { const v4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(c.ip), md = /^([0-9a-f-]{36})\.local$/i.exec(c.ip); out.push(c.typ | (v4 ? 0 : md ? 16 : 32), c.port >> 8, c.port & 255, c.pr >>> 24, (c.pr >>> 16) & 255, (c.pr >>> 8) & 255, c.pr & 255); if (v4) out.push(...v4.slice(1).map(Number)); else if (md) out.push(...md[1].replace(/-/g, '').match(/../g).map(h => parseInt(h, 16))); else str(c.ip); }
  let sum = 7; for (const b of out) sum = (sum * 31 + b) & 0xffff; out.push(sum >> 8, sum & 255); return b64(out);
}
export function unpack(code) {
  let u; try { u = un64(String(code).replace(/\s+/g, '').replace(/^.*[:#]/, '')); } catch { throw new Error('That is not a code from this game.'); } if (u.length < 60 || u[0] !== 1) throw new Error('That is not a code from this game.');
  let sum = 7; for (let i = 0; i < u.length - 2; i++) sum = (sum * 31 + u[i]) & 0xffff; if ((u[u.length - 2] << 8 | u[u.length - 1]) !== sum) throw new Error('Part of the code is missing. Copy all of it.');
  let i = 2; const str = () => { const n = u[i++], t = $dec.decode(u.subarray(i, i + n)); i += n; return t; }, name = clean(str()), id = str(), ufrag = str(), pwd = str(), fp = [...u.subarray(i, i += 32)].map(b => b.toString(16).padStart(2, '0').toUpperCase()).join(':'), C = [];
  if (!/^[\w+/-]{1,40}$/.test(ufrag) || !/^[\w+/-]{10,80}$/.test(pwd) || !/^[a-z0-9]{4,12}$/.test(id)) throw new Error('That is not a code from this game.');
  for (let n = u[i++]; n > 0; n--) { const t = u[i++], port = u[i++] << 8 | u[i++], pr = ((u[i++] << 24) | (u[i++] << 16) | (u[i++] << 8) | u[i++]) >>> 0; let ip; if (t & 32) ip = str(); else if (t & 16) { const h = [...u.subarray(i, i += 16)].map(b => b.toString(16).padStart(2, '0')).join(''); ip = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}.local`; } else ip = [...u.subarray(i, i += 4)].join('.'); if (/^[0-9a-fA-F:.a-z-]+$/.test(ip)) C.push(`a=candidate:${C.length + 1} 1 udp ${pr} ${ip} ${port} typ ${TYPES[t & 15] || 'host'}${(t & 15) ? ' raddr 0.0.0.0 rport 0' : ''} generation 0`); }
  const type = u[1] ? 'answer' : 'offer';
  return { name, id, type, desc: { type, sdp: ['v=0', 'o=- 4611731400430051336 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=msid-semantic: WMS', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', ...C, `a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`, 'a=ice-options:trickle', `a=fingerprint:sha-256 ${fp}`, `a=setup:${type === 'offer' ? 'active' : 'passive'}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n') } };
}

class Peer {
  constructor(net, polite) {
    this.net = net; this.polite = polite; this.id = ''; this.name = ''; this.open = false; this.making = false; this.deaf = false; this.born = performance.now(); this.sender = null; this.rtt = 0;
    const pc = this.pc = new RTCPeerConnection({ iceServers: net.ice, bundlePolicy: 'max-bundle' });
    this.talk = pc.createDataChannel('talk', { negotiated: true, id: 1 }); this.move = pc.createDataChannel('move', { negotiated: true, id: 2, ordered: false, maxRetransmits: 0 }); this.move.binaryType = 'arraybuffer';
    this.talk.onopen = () => { this.open = true; this.say({ t: 'hello', id: net.id, name: net.name, v: 1 }); this.voice(net.mic); };
    this.talk.onmessage = e => { if (typeof e.data !== 'string' || e.data.length > 60000) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === 'object') net.heard(this, m); };
    this.move.onmessage = e => { if (e.data instanceof ArrayBuffer && e.data.byteLength < 4000 && this.known) net.on.pose(this, e.data); };
    this.talk.onclose = () => net.drop(this); pc.ontrack = e => { if (e.track.kind === 'audio') { this.stream = e.streams[0] || new MediaStream([e.track]); net.on.voice(this, this.stream); } };
    pc.onnegotiationneeded = () => this.need(); pc.onconnectionstatechange = () => { const s = pc.connectionState; clearTimeout(this.lost); if (s === 'failed' && this.open || s === 'closed') net.drop(this); else if (s === 'disconnected') this.lost = setTimeout(() => net.drop(this), 9000); net.on.state(); };
  }
  say(m) { if (this.talk.readyState === 'open') this.talk.send(JSON.stringify(m)); }
  async need() { if (!this.open) return; try { this.making = true; await this.pc.setLocalDescription(); this.say({ t: 'sdp', d: this.pc.localDescription }); } catch (e) { console.warn('net', e); } finally { this.making = false; } }
  async sdp(d) { if (!d || (d.type !== 'offer' && d.type !== 'answer') || typeof d.sdp !== 'string') return; const clash = d.type === 'offer' && (this.making || this.pc.signalingState !== 'stable'); this.deaf = !this.polite && clash; if (this.deaf) return; await this.pc.setRemoteDescription({ type: d.type, sdp: d.sdp }); if (d.type === 'offer') { await this.pc.setLocalDescription(); this.say({ t: 'sdp', d: this.pc.localDescription }); } }
  voice(track) { if (!this.open) return; if (this.sender) this.sender.replaceTrack(track || null); else if (track) this.sender = this.pc.addTrack(track, new MediaStream([track])); }
  gathered() { const pc = this.pc; return pc.iceGatheringState === 'complete' ? Promise.resolve() : new Promise(r => { const t = setTimeout(r, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); }); }
  knock(sdp) { const L = [...sdp.matchAll(/^a=(candidate:.*)$/gm)].map(m => m[1].trim()); let n = 0; clearInterval(this.door); this.door = setInterval(() => { if (this.open || ++n > 600 || this.pc.signalingState === 'closed') return clearInterval(this.door); for (const candidate of L) this.pc.addIceCandidate({ candidate, sdpMid: '0', sdpMLineIndex: 0 }).catch(() => {}); }, 3000); }
  close() { clearTimeout(this.lost); clearInterval(this.door); this.open = false; this.pc.onconnectionstatechange = this.talk.onclose = null; this.pc.close(); }
}

export class Net {
  constructor({ name = 'Skater', ice = [], on = {} } = {}) { const no = () => {}; this.id = Math.random().toString(36).slice(2, 10).padEnd(8, 'x'); this.name = clean(name); this.ice = ice; this.on = { join: no, leave: no, pose: no, say: no, voice: no, state: no, ...on }; this.peers = new Map(); this.mic = null; this.wait = null; this.via = new Map(); }
  get list() { return [...this.peers.values()]; }
  get full() { return this.peers.size >= MOST - 1; }
  async invite() { if (this.full) throw new Error(`${MOST} players is the most.`); if (this.wait) this.wait.close(); const p = this.wait = new Peer(this, false); await p.pc.setLocalDescription(await p.pc.createOffer()); await p.gathered(); return pack(p.pc.localDescription, this.name, this.id); }
  async accept(code) { const o = unpack(code); if (o.type !== 'offer') throw new Error('That is an answer. It belongs in the game of whoever invited.'); if (o.id === this.id) throw new Error('That is your own invitation. Send it to your friend.'); if (this.peers.has(o.id)) throw new Error(`${o.name} is already here.`); if (this.wait) this.wait.close(); const p = this.wait = new Peer(this, true); p.name = o.name; await p.pc.setRemoteDescription(o.desc); p.knock(o.desc.sdp); await p.pc.setLocalDescription(await p.pc.createAnswer()); await p.gathered(); return { code: pack(p.pc.localDescription, this.name, this.id), name: o.name }; }
  async finish(code, id = false) { const o = unpack(code), p = this.wait; if (o.type !== 'answer') throw new Error(o.id === this.id ? 'That is your own invitation. Paste what your friend sends back.' : 'That is an invitation. Go back and choose "I have a code".'); if (!p || p.polite) throw new Error('Make an invitation first.'); if (p.pc.signalingState !== 'have-local-offer') throw new Error('Already on it.'); p.name = o.name; await p.pc.setRemoteDescription(o.desc); p.knock(o.desc.sdp); return id ? o.id : o.name; }
  async take(code, again = false) {
    const o = unpack(code); if (o.type !== 'offer' || o.id === this.id) throw new Error('That is not an invitation.'); const had = this.peers.get(o.id); if (had && had.open && !again) return { here: this.id }; if (had) this.drop(had, true); if (this.full) throw new Error(`There are ${MOST} players already.`); const old = this.via.get(o.id); if (old) old.close();
    const p = new Peer(this, true); p.name = o.name; this.via.set(o.id, p); setTimeout(() => { if (this.via.get(o.id) === p) { this.via.delete(o.id); if (!p.known) p.close(); } }, 45000); await p.pc.setRemoteDescription(o.desc); p.knock(o.desc.sdp); await p.pc.setLocalDescription(await p.pc.createAnswer()); await p.gathered(); return { code: pack(p.pc.localDescription, this.name, this.id) };
  }
  heard(p, m) {
    if (m.t === 'hello') { if (p.known || typeof m.id !== 'string' || !/^[a-z0-9]{4,12}$/.test(m.id) || m.id === this.id) return p.known ? 0 : this.drop(p); const twin = this.peers.get(m.id); if (twin) { if (p.polite ? m.id < this.id : this.id < m.id) this.drop(twin, true); else return this.drop(p); } if (this.full) return this.drop(p); p.id = m.id; p.name = clean(m.name); p.known = true; if (this.wait === p) this.wait = null; for (const [k, q] of this.via) if (q === p) this.via.delete(k); this.peers.set(p.id, p); this.on.join(p); this.on.state(); const l = this.list.map(q => q.id); for (const q of this.list) q.say({ t: 'who', l }); return; }
    if (!p.known) return;
    if (m.t === 'sdp') return void p.sdp(m.d).catch(e => console.warn('net', e)); if (m.t === 'name') { p.name = clean(m.name); this.on.state(); return; } if (m.t === 'bye') return this.drop(p, true);
    if (m.t === 'who') { if (Array.isArray(m.l)) for (const id of m.l.slice(0, MOST)) if (typeof id === 'string' && /^[a-z0-9]{4,12}$/.test(id) && this.id < id) this.meet(p, id).catch(e => console.warn('net', e)); return; } if (m.t === 'via') return void this.relay(p, m).catch(e => console.warn('net', e)); this.on.say(p, m);
  }
  async meet(host, id) { if (this.peers.has(id) || this.via.has(id) || this.full) return; const p = new Peer(this, false); this.via.set(id, p); await p.pc.setLocalDescription(await p.pc.createOffer()); await p.gathered(); host.say({ t: 'via', to: id, from: this.id, d: p.pc.localDescription }); setTimeout(() => { if (this.via.get(id) === p) { this.via.delete(id); if (!p.known) p.close(); } }, 30000); }
  async relay(host, m) {
    if (!m.d || typeof m.d.sdp !== 'string' || typeof m.to !== 'string' || typeof m.from !== 'string') return; if (m.to !== this.id) { const q = this.peers.get(m.to); if (q && m.from === host.id) q.say(m); return; }
    if (m.d.type === 'answer') { const p = this.via.get(m.from); if (p && p.pc.signalingState === 'have-local-offer') { await p.pc.setRemoteDescription({ type: 'answer', sdp: m.d.sdp }); p.knock(m.d.sdp); } return; }
    if (m.d.type !== 'offer' || this.peers.has(m.from) || this.full) return; const p = new Peer(this, true); this.via.set(m.from, p); await p.pc.setRemoteDescription({ type: 'offer', sdp: m.d.sdp }); p.knock(m.d.sdp); await p.pc.setLocalDescription(await p.pc.createAnswer()); await p.gathered(); host.say({ t: 'via', to: m.from, from: this.id, d: p.pc.localDescription });
  }
  drop(p, said = false) { p.close(); if (this.wait === p) this.wait = null; for (const [k, q] of this.via) if (q === p) this.via.delete(k); if (this.peers.get(p.id) === p) { this.peers.delete(p.id); this.on.leave(p, said); } this.on.state(); }
  call(name) { this.name = clean(name); for (const p of this.list) p.say({ t: 'name', name: this.name }); }
  tell(m) { for (const p of this.list) p.say(m); }
  send(bytes) { for (const p of this.list) if (p.move.readyState === 'open' && p.move.bufferedAmount < 20000) p.move.send(bytes); }
  speak(track) { this.mic = track || null; for (const p of this.list) p.voice(this.mic); }
  leave() { this.tell({ t: 'bye' }); for (const p of this.list) { this.peers.delete(p.id); this.on.leave(p, true); setTimeout(() => p.close(), 150); } if (this.wait) { this.wait.close(); this.wait = null; } this.on.state(); }
}
