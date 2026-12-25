const KEYS = ['x', 'o', 's', 't', 'l1', 'r1', 'l2', 'r2', 'sel', 'start', 'l3', 'r3', 'up', 'down', 'left', 'right'];      // the order browsers give them in
const NAMES = {
  sony: { x: '✕', o: '◯', s: '▢', t: '△', l1: 'L1', r1: 'R1', l2: 'L2', r2: 'R2', l3: 'L3', r3: 'R3', sel: 'Select', start: 'Start' },
  xbox: { x: 'A', o: 'B', s: 'X', t: 'Y', l1: 'LB', r1: 'RB', l2: 'LT', r2: 'RT', l3: 'LS', r3: 'RS', sel: 'View', start: 'Menu' },
  nin: { x: 'B', o: 'A', s: 'Y', t: 'X', l1: 'L', r1: 'R', l2: 'ZL', r2: 'ZR', l3: 'LS', r3: 'RS', sel: '−', start: '+' },
};
NAMES.ps4 = { ...NAMES.sony, sel: 'Share', start: 'Options' }; NAMES.ps5 = { ...NAMES.sony, sel: 'Create', start: 'Options' };
const RAW = { x: 1, o: 2, s: 0, t: 3 }, isSony = id => /054c|dualshock|dualsense|playstation|\bps[2-5]\b/i.test(id);
const PI2 = Math.PI / 2;
const FLIP = { '': ['Kickflip', 100, 'kf'], l: ['Kickflip', 100, 'kf'], r: ['Heelflip', 100, 'hf'], u: ['Impossible', 150, 'imp'], d: ['Pop Shove-it', 80, 'sh'],
  ul: ['Hardflip', 180, 'hard'], ur: ['Inward Heelflip', 180, 'inw'], dl: ['Varial Kickflip', 150, 'vkf'], dr: ['Varial Heelflip', 150, 'vhf'] };
const MORE = { Kickflip: ['Double Kickflip', 220, 'dkf', 0.5], 'Double Kickflip': ['Triple Kickflip', 350, 'tkf', 0.62], Heelflip: ['Double Heelflip', 220, 'dhf', 0.5], 'Double Heelflip': ['Triple Heelflip', 350, 'thf', 0.62],
  Impossible: ['Double Impossible', 280, 'dimp', 0.54], 'Double Impossible': ['Triple Impossible', 400, 'timp', 0.68], 'Varial Kickflip': ['360 Flip', 200, 'tre'] };
const TURNS = { kf: 1, dkf: 2, tkf: 3, hf: 1, dhf: 2, thf: 3, imp: 1, dimp: 2, timp: 3 };
const GRAB = { '': ['Indy', 100, 0.12], l: ['Melon', 100, -0.12], r: ['Indy', 100, 0.12], u: ['Nosegrab', 100, 0.45], d: ['Tailgrab', 100, -0.45],
  ul: ['Japan', 140, 0.15, 'japan'], ur: ['Madonna', 160, 0.3, 'madonna'], dl: ['Benihana', 160, -0.2, 'beni'], dr: ['Airwalk', 160, 0.1, 'airwalk'] };
const MOREGRAB = { Indy: ['Stiffy', 150, 0.05, 'stiffy'], Nosegrab: ['Rocket Air', 170, 1.1, 'rocket'], Tailgrab: ['One Foot Tailgrab', 150, -0.5, 'onefoot'],
  Melon: ['Method', 120, 0.3], Japan: ['Crail Grab', 130, 0.35, 'crail'], Madonna: ['Stalefish', 120, -0.1, 'stale'] };      // this second line is ours
const G = { fifty: ['50-50', 100, {}], nosegrind: ['Nosegrind', 120, { rz: -0.22 }], five: ['5-0', 120, { rz: 0.22 }], over: ['Overcrook', 160, { ry: -0.35, rz: -0.2, body: -0.3 }], crook: ['Crooked Grind', 150, { ry: 0.35, rz: -0.2, body: 0.3 }],
  feeble: ['Feeble Grind', 140, { rz: 0.25, rx: -0.3 }], smith: ['Smith Grind', 140, { rz: 0.25, rx: 0.3 }], nose: ['Noseslide', 140, { ry: PI2, rz: -0.2, body: PI2 }], tail: ['Tailslide', 150, { ry: PI2, rz: 0.2, body: PI2 }],
  blunt: ['Bluntslide', 220, { ry: PI2, rz: 0.5, body: PI2 }], noseblunt: ['Nosebluntslide', 240, { ry: PI2, rz: -0.5, body: PI2 }] };
const GRIND = { '': G.fifty, u: G.nosegrind, d: G.five, l: G.nose, r: G.tail, ul: G.over, ur: G.crook, dl: G.feeble, dr: G.smith, uu: G.noseblunt, dd: G.blunt };
const SWITCH = { gg: G.fifty, gs: G.nose, go: G.nosegrind, oo: G.crook, os: G.blunt, ss: G.smith, so: G.five, sg: G.tail, og: G.noseblunt };
const PRESS = { '': ['BS Toe Flip', 160, 'vkf', 0.44], l: ['BS Toe Flip', 160, 'vkf', 0.44], r: ['BS 180 Flip', 170, 'hard', 0.46], u: ['BS 360 Flip', 230, 'tre', 0.5], d: ['FS 360 Flip', 240, 'las', 0.5] };
const GRIND2 = { u: ['Nosegrind to Pivot', 200, { rz: -0.26, ry: 0.55 }], d: ['5-0 Overturn', 200, { rz: 0.26, ry: Math.PI }], l: ['Hurricane', 230, { ry: Math.PI, rz: 0.25, rx: 0.3 }], r: ['Salad', 210, { rz: 0.25, ry: -0.4 }], ul: ['Hang Ten Nosegrind', 230, { rz: -0.28 }],
  ur: ['Crail Slide', 240, { ry: PI2, rz: -0.3, body: PI2 }], dl: ['Double Blunt Slide', 280, { ry: PI2, rz: 0.55, body: PI2 }], dr: ['Darkslide', 300, { ry: PI2, rx: Math.PI, dark: 1, body: PI2 }] };
const across = { ry: PI2, body: PI2 }, LIP = { '': ['Nose Stall', 150, { rz: -0.24 }], l: ['Varial Invert to Fakie', 320, { inv: 1 }], r: ['BS Boneless', 260, { ...across, rz: 0.3 }], u: ['FS Noseblunt', 280, { ry: PI2, rz: -0.5, body: PI2 }], d: ['Invert', 280, { inv: 1 }], ul: ['Andrecht Invert', 320, { inv: 1 }],
  ur: ['The Switcheroo', 300, { ...across, rz: -0.25 }], dl: ['Gymnast Plant', 340, { inv: 1 }], dr: ['One Foot Invert', 330, { inv: 1 }] };
const LIPSTAND = { ss: LIP.dr, so: ['Eggplant', 320, { inv: 1 }], oo: LIP.dl, os: LIP.l, gg: LIP.d, go: LIP.ul }, LIPHANDS = { ss: ['Disaster', 260, { ...across }], so: ['Rock to Fakie', 200, { ...across, rz: 0.22 }], oo: ['Axle Stall', 180, {}], os: LIP.r, gg: LIP.u, gs: ['FS Nosepick', 270, { rz: -0.4 }], go: ['Blunt to Fakie', 280, { ry: PI2, rz: 0.5, body: PI2 }] };
const SPECIAL = { lr: ['Double Hardflip', 600, 'dhard', 0.66], rl: ['Kickflip Underflip', 450, 'kfu', 0.6], ld: ['360 Varial Heelflip Lien', 650, 'las2', 0.66], rd: ['Dolphin Flip', 500, 'dol', 0.56] };
const SPGRAB = { ld: { flip: ['540 Flip', 600, 'f540', 0.62] }, lr: { grab: ['Flamingo', 450, -0.5, 'onefoot'] }, rd: { body: ['McTwist', 900, 'mc'] } }, SPGRIND = { dl: ['Moonwalk Five-O', 550, { rz: 0.26, ry: Math.PI }], dr: ['Crooks Darkslide', 600, { ry: 0.35, rz: -0.12, rx: Math.PI, dark: 1 }] },
  SPLIP = { lr: ['1990 Invert', 700, { inv: 1, turn: 1 }], rl: ['Russian Boneless', 650, { ...across, rz: 0.4 }] }, SPFLAT = { dl: 'sphand', dr: 'yeah' };
const OVER = { dd: ['Backflip', 600, 'back'], uu: ['Frontflip', 600, 'front'], ll: ['Roll', 550, 'left'], rr: ['Roll', 550, 'right'] };

const FLAT = { gg: 'pogo', go: 'spogo', gs: 'truck', oo: 'hand', os: 'rail', og: 'onefoot', ss: 'finger', so: 'anti', sg: 'casper' };

const easeB = p => p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);      // as in rider.js: how far round the board is
const dead = v => Math.abs(v) < 0.2 ? 0 : Math.sign(v) * Math.min(1, (Math.abs(v) - 0.2) / 0.7);
const $ = id => document.getElementById(id);

export class Pad {
  constructor(h) {
    this.h = h; this.on = false; this.kind = 'xbox'; this.b = {}; this.was = {}; this.hist = []; this.at = {}; this.spin = 0; this.mag = 0; this.sx = this.sy = 0; this.lookX = this.lookY = 0; this.i = -1; this.d8 = ''; this.card = ''; this.t = 0; this.wait = 0; this.rep = 0;
    this.nose = null; this.last = null; this.first = null; this.pair = false; this.down = { r1: -9, r2: -9, l2: -9 }; this.press = false; this.rage = 0; this.turnIn = 0; this.selT = 0; this.bailed = false; this.flew = 0; this.setup = null; this.force = false;
    addEventListener('keydown', e => { if (!this.on) return; if (this.held()) { e.stopImmediatePropagation(); e.preventDefault(); } else this.leave(); }, true);
    addEventListener('gamepadconnected', e => { this.say(`${this.title(e.gamepad)} connected.${this.h.playing() ? '' : ' ' + NAMES[this.kindOf(e.gamepad)].x + ' starts the game.'}`); this.page(); });
    addEventListener('gamepaddisconnected', e => { const was = this.on && this.g && this.g.index === e.gamepad.index; this.leave(); if (was && this.h.playing()) this.h.pause(); this.say('The controller is gone. Battery or cable?'); this.page(); });
    $('padset').addEventListener('click', () => this.begin()); this.page();
  }
  name(k) { return NAMES[this.kind][k] || k; }
  tell(s) { return s.replace(/\{(\w+)\}/g, (m, k) => this.name(k)); }      // "{x}" in a text: that button's name on this controller

  title(g) { return g.id.replace(/\s*\(.*$/, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim() || 'Controller'; }
  kindOf(g) { const id = g.id.toLowerCase(); return /0ce6|0df2|dualsense|\bps5\b/.test(id) ? 'ps5' : /05c4|09cc|0ba0|dualshock 4|\bps4\b/.test(id) ? 'ps4' : isSony(id) ? 'sony' : /057e|pro controller|joy-con/.test(id) ? 'nin' : 'xbox'; }
  held() { const g = this.find(); return !!g && (g.buttons.some(q => q.pressed) || g.axes.slice(0, 2).some(v => Math.abs(v) > 0.45)); }
  say(t) { const e = $('padhint'); e.textContent = t; e.hidden = false; clearTimeout(this.sayT); this.sayT = setTimeout(() => { e.hidden = true; }, 6000); }
  find() {
    const L = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(g => g && g.connected !== false).sort((a, b) => (isSony(b.id) ? 1 : 0) - (isSony(a.id) ? 1 : 0)); if (!L.length) return null;      // the real one first: Steam can add a second one that copies it
    for (const g of L) if (g.buttons.some(q => q.pressed) || (g.mapping === 'standard' && g.axes.slice(0, 2).some(v => Math.abs(v) > 0.5))) { this.i = g.index; break; }
    return L.find(g => g.index === this.i) || L[0];
  }
  read(g) {
    const v = i => g.buttons[i] ? Math.max(g.buttons[i].value, g.buttons[i].pressed ? 1 : 0) : 0, own = this.maps[g.id] || (g.mapping !== 'standard' && isSony(g.id) ? RAW : null), b = {}; for (let i = 0; i < 16; i++) b[KEYS[i]] = v(own && KEYS[i] in own ? own[KEYS[i]] : i) > (i === 6 || i === 7 ? 0.35 : 0.5);
    let x = g.axes[0] || 0, y = g.axes[1] || 0; if (g.mapping !== 'standard') { b.up = b.down = b.left = b.right = false; const a = g.axes[9]; if (a !== undefined && a <= 1.01 && a >= -1.01) { const n = Math.round((a + 1) * 3.5); b.up = n === 7 || n < 2; b.right = n > 0 && n < 4; b.down = n > 2 && n < 6; b.left = n > 4; } }      // an older controller gives its cross as one axis, clockwise from up
    if (b.up || b.down || b.left || b.right) { x = (b.right ? 1 : 0) - (b.left ? 1 : 0); y = (b.down ? 1 : 0) - (b.up ? 1 : 0); this.cross = true; } else this.cross = false;
    this.sx = x; this.sy = y; this.mag = Math.min(1, Math.hypot(x, y)); const std = g.mapping === 'standard', raw = !std && isSony(g.id); this.rx = std || raw ? dead(g.axes[2] || 0) : 0; this.ry = std ? dead(g.axes[3] || 0) : raw ? dead(g.axes[5] || 0) : 0; return b;
  }
  get maps() { return this._m || (this._m = this.h.store.getJSON('bogota-skate-pad') || {}); }
  enter(g) {
    this.kind = this.kindOf(g);
    this.on = true; this.wait = 0; document.documentElement.classList.add('pad'); this.label();
  }
  leave() { this.release(); if (!this.on) return; this.on = false; document.documentElement.classList.remove('pad'); this.label(); }
  release() { const t = this.h.touch; if (this.on) { for (const k of ['ollie', 'flip', 'grab', 'grind', 'push', 'brake', 'left', 'right', 'over', 'drift']) t[k] = false; t.ax = 0; } this.spin = this.mag = 0; this.hist = []; this.first = null; this.selT = 0; }
  rumble(s, w, ms) { const g = this.g, a = g && g.vibrationActuator; if (a && a.playEffect) a.playEffect('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: w }).catch(() => {}); }

  poll(dt) {
    const h = this.h, g = this.find(); if (!g) { if (this.on) this.leave(); return; }
    if (document.hidden || !(this.force || document.hasFocus())) { if (!document.hidden && g.buttons.some(q => q.pressed) && !(this.away > performance.now())) { this.away = performance.now() + 6000; this.say('Click on the game once, then it listens to your controller.'); } this.release(); this.was = this.b = {}; return; }
    this.g = g; this.t += dt; if (this.setup) return this.listen(g);
    this.was = this.b; const b = this.b = this.read(g), hit = k => b[k] && !this.was[k]; if (!this.on) { if (KEYS.some(k => b[k]) || (g.mapping === 'standard' && this.mag > 0.5)) this.enter(g); else return; }
    const a = Math.atan2(-this.sy, this.sx), n = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; this.d8 = this.mag > 0.45 ? ['r', 'ur', 'u', 'ul', 'l', 'dl', 'd', 'dr'][n] : '';
    const ax = Math.abs(this.sx), ay = Math.abs(this.sy), c = Math.max(ax, ay) < 0.45 ? '' : ay > ax ? (this.sy < 0 ? 'u' : 'd') : this.sx < 0 ? 'l' : 'r', turned = c !== this.card; this.card = c;
    if (turned && c) { this.hist.push({ d: c, t: this.t }); if (this.hist.length > 6) this.hist.shift(); }
    if (!h.playing()) { this.lights(b); return this.menu(dt, c, turned, hit); }
    if (hit('start')) { this.release(); return h.pause(); }
    if (h.cine()) { if (hit('x') || hit('o')) h.skip(); return; }
    const jobs = h.jobs(), S = h.S; if (jobs && jobs.talk) { this.release(); if (hit('x') && performance.now() - jobs.said > 350) jobs.answer(true); else if (hit('t') || hit('o')) jobs.answer(false); return; }
    this.skate(dt, b, hit, S, jobs, c, turned);
  }
  skate(dt, b, hit, S, jobs, c, turned) {
    const h = this.h, T = h.touch, ground = !S.air && !S.grind && !S.foot && !S.skitch && !S.hook;
    const x = this.cross ? 0 : dead(this.sx), ax = Math.abs(this.sx), ay = Math.abs(this.sy); T.ax = Math.sign(x) * Math.pow(Math.abs(x), 1.25); T.left = this.sx < -0.42 && ax > ay * 0.8; T.right = this.sx > 0.42 && ax > ay * 0.8; T.push = this.sy < -0.45 && ay > ax * 0.8; T.brake = this.sy > 0.5 && ay > ax * 0.6;
    this.lookX += (this.rx - this.lookX) * (1 - Math.exp(-dt * 7)); this.lookY += (this.ry - this.lookY) * (1 - Math.exp(-dt * 7));
    if (turned && (c === 'u' || c === 'd') && !S.foot && !S.grind) { const p = this.hist[this.hist.length - 2]; if (p && p.d === (c === 'd' ? 'u' : 'd') && this.t - p.t < 0.3 && !S.manual) { this.nose = c === 'u'; h.press('manual'); this.hist = []; } }
    for (const k of ['r1', 'r2', 'l2']) if (hit(k)) this.down[k] = this.t; const both = b.r1 && b.r2 && (hit('r1') || hit('r2')) && Math.abs(this.down.r1 - this.down.r2) < 0.2;      // R1 with R2, pressed together, does the same: held one after the other they still spin and carry over
    if (!this.pair && (both || (hit('l1') && b.r1) || (hit('r1') && b.l1))) { this.pair = true; this.turnIn = 0; if (!h.acid()) h.toggleFoot(); } if (!b.l1 && !b.r1) this.pair = false; this.spin = this.pair ? 0 : (b.l1 ? 1 : 0) - (b.r1 ? 1 : 0);
    T.over = !!S.air && !this.pair && (b.l2 || b.r2);
    if ((hit('l2') || hit('r2')) && !this.pair) { if (S.air || S.rev > 0) h.press('revert'); else if (ground && S.manual && !S.manual.flat && hit('r2') && S.bailT <= 0) h.pivot(); else if (ground && !S.manual && S.bailT <= 0) { if (hit('l2')) S.nol = !S.nol; else if (Math.abs(S.v) > 1) { this.turnIn = 0.12; this.dr = true; } } }
    if (!b.r2 || this.pair) { if (this.dr && S.drift && S.drift.T < 0.16 && !T.brake && !this.pair) { S.drift = null; this.turnIn = 0.001; } this.dr = false; } T.drift = !!this.dr && ground && !S.manual; if (S.drift) this.turnIn = 0; if (this.turnIn > 0 && this.dr && this.turnIn - dt <= 0 && this.t - this.down.r2 < 0.35 && S.v > 3.4) this.turnIn = dt + 0.001;
    if (this.turnIn > 0 && (this.turnIn -= dt) <= 0 && ground && !S.manual && S.bailT <= 0) { S.yo += Math.PI * (S.turnV < 0 ? -1 : 1); h.EV.push({ t: 'revert' }); }      // a breath later, in case R1 follows
    if (S.bailT > 0) { if (hit('s') || hit('o') || hit('t')) { if (++this.rage === 3) h.rage(); } } else this.rage = 0;      // hammer the buttons after a fall: the anger goes into the Flow bar
    const now = k => { const w = this.at[k]; this.at[k] = { d: this.d8, seq: this.seq(), tap: this.twice(), t: this.t, n: w && this.t - w.t < 0.35 ? w.n + 1 : 1 }; T[k] = true; h.press(k); };
    if (hit('x')) { T.ollie = true; h.ollieDown(); } else if (!b.x && T.ollie) { T.ollie = false; h.ollieUp(); }
    const near = jobs && jobs.near && !jobs.on && !S.air && !S.grind && !S.manual && S.bailT <= 0;
    if (hit('o')) { if (near) { this.release(); jobs.key(); return; } now('grab'); } if (hit('s')) now('flip'); if (hit('t')) now('grind');
    for (const [q, k] of [['s', 'flip'], ['o', 'grab'], ['t', 'grind']]) if (!b[q]) T[k] = false;
    if (hit('l3')) h.calma(); if (hit('r3')) this.lookX = this.lookY = 0;
    if (b.sel) { this.selT += dt; if (this.selT > 1 && this.selT < 90) { this.selT = 99; h.home(); } } else { if (this.selT > 0 && this.selT < 0.5 && jobs && jobs.on) h.drop(); this.selT = 0; }
    if (ground && S.bailT <= 0) { if (T.brake) this.kicks = false; else if (this.kicks && !S.go) { this.kicks = false; this.wait = 1.2; } else if ((this.wait -= dt) <= 0 || (this.mag > 0.45 && !T.brake)) { S.go = this.kicks = true; this.wait = 0; } } else this.kicks = false;
    if (S.bailT > 0 && !this.bailed) this.rumble(0.9, 0.6, 320); this.bailed = S.bailT > 0; const v = S.air ? S.vz : 0; if (!S.air && this.flew < -3 && S.bailT <= 0) this.rumble(Math.min(0.6, -this.flew / 16), 0.25, 90); this.flew = v;
  }
  seq() { const L = this.hist, a = L[L.length - 2], b = L[L.length - 1]; return a && b && a.d !== b.d && this.t - a.t < 0.6 && this.t - b.t < 0.35 ? a.d + b.d : ''; }
  twice() { const L = this.hist, a = L[L.length - 2], b = L[L.length - 1]; return a && b && a.d === b.d && this.t - a.t < 0.5 ? a.d + b.d : ''; }
  plant() { this.press = !!this.h.S.nol && !!this.b.l2 && this.t - this.down.l2 > 0.15; const n = this.hist.filter(q => q.d === 'u' && this.t - q.t < 0.45).length; if (n) this.hist = []; return Math.min(2, n); }
  takeNose() { const n = this.nose; this.nose = null; return n; }

  air(S, { P, has, startFlip, startGrab, flash }) {
    const F = S.flip; if (F && F.p < 0.5 && has('flip')) { const base = F.name.replace('Nollie ', ''), m = MORE[base]; if (m) { P('flip'); const p = F.p, a = TURNS[F.kind], b = TURNS[m[2]]; startFlip([F.name.replace(base, m[0]), ...m.slice(1)]); let q = p; if (a && b) for (q = 0; q < 1 && b * easeB(q) < a * easeB(p); q += 0.01); S.flip.p = q; return; } }      // the board goes on from where it is
    if (S.grab && !S.body) { const w = this.twice(), q = OVER[w]; if (q && this.hist[this.hist.length - 2].t > this.grabT) { this.hist = []; S.body = { name: q[0], pts: q[1], k: q[2], p: 0, dur: 0.58 }; return; } }
    if (this.last && S.airT < this.last.t) this.last = null; if (S.flip || S.grab) return;
    if (P('flip')) { const at = this.at.flip || {}, sp = S.flowOn && SPECIAL[at.seq]; if (sp) { startFlip(sp); S.flip.special = true; flash(S.flip.name, false, 'Special'); return; } const pr = S.nolAir && this.press && PRESS[at.d || '']; if (pr) return void startFlip(pr); const f = FLIP[at.d || '']; startFlip(S.nolAir ? ['Nollie ' + f[0], f[1] + 40, ...f.slice(2)] : f); }
    else if (P('grab')) { this.grabT = this.t; const q = S.flowOn && SPGRAB[(this.at.grab || {}).seq]; if (q && !S.body) { if (q.flip) { startFlip(q.flip); S.flip.special = true; } else if (q.grab) startGrab(q.grab, 'grab'); else { S.body = { name: q.body[0], pts: q.body[1], k: q.body[2], p: 0, dur: 0.62 }; startGrab(['Melon', 100, -0.12], 'grab'); } flash((q.flip || q.grab || q.body)[0], false, 'Special'); return; }
      const L = this.last, d = (this.at.grab || {}).d || '', again = L && L.d === d && S.airT - L.t < 0.4 && S.airT > L.t && MOREGRAB[L.n], g = again || GRAB[d]; startGrab(g, 'grab'); this.last = again ? null : { n: g[0], d, t: S.airT }; }
  }
  grind() { const at = this.at.grind || {}, sp = this.h.S.flowOn && this.t - (at.t || -9) < 1.2 && SPGRIND[at.seq]; if (sp) { this.h.say(sp[0]); return sp; } const two = at.n > 1 && GRIND2[this.d8 || at.d]; if (two) return two; return (at.tap && GRIND[at.tap]) || GRIND[this.d8 || at.d || '']; }
  lip() { const at = this.at.grind || {}, sp = this.h.S.flowOn && this.t - (at.t || -9) < 1.2 && SPLIP[at.seq]; if (sp) this.h.say(sp[0]); return sp || LIP[this.d8 || at.d || '']; }
  rail(S, dt, P) {
    if (this.first && (this.first.t -= dt) <= 0) this.first = null; if (S.grind.T < 0.12) { P('grind'); return null; }
    for (const [k, q] of [['grind', 'g'], ['flip', 's'], ['grab', 'o']]) if (P(k)) { if (!this.first) { this.first = { q, t: 0.45 }; continue; } const g = S.grind, n = (g.stall ? (g.pose.inv ? LIPHANDS : LIPSTAND) : SWITCH)[this.first.q + q]; this.first = null; return !n || n[0] === g.name ? null : n; }
    return null;
  }

  flat(S, dt, P) {
    if (this.first && (this.first.t -= dt) <= 0) this.first = null;
    for (const [k, q] of [['grind', 'g'], ['flip', 's'], ['grab', 'o']]) if (P(k)) { if (q === 's' && /^(lr|rl)$/.test((this.at.flip || {}).seq || '')) { this.first = null; this.hist = []; return 'space'; } if (q === 'g' && S.flowOn && SPFLAT[(this.at.grind || {}).seq]) { this.first = null; this.hist = []; return SPFLAT[this.at.grind.seq]; } if (!this.first) { this.first = { q, t: 0.45 }; continue; } const two = this.first.q + q, F = S.manual.flat; this.first = null; return F && (two === 'ss' || (two === 'oo' && F.id === 'truck')) ? 'sub' + two : FLAT[two]; }
    return null;
  }

  menu(dt, c, turned, hit) {
    const h = this.h, m = h.menu(), code = { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight' }[c]; this.release();
    if (code) { if (turned) this.rep = 0.4; else this.rep -= dt; if (turned || this.rep <= 0) { if (!turned) this.rep = 0.13; m.key({ code, target: null, preventDefault() {} }); } }
    if (hit('start')) return h.go(); if (hit('t') || hit('o')) { if (m.at) m.home(true); return; }
    if (this.ry && m.at) m.sheet.scrollTop += this.ry * dt * 900;      // the right stick scrolls a long page
    if (hit('x')) { const e = document.activeElement; if (m.at === 'pad' && e && e.classList.contains('back')) return; if (e && e !== document.body && e.closest('.panel') && e.click) e.click(); else h.go(); }
  }
  lights(b) { const e = $('padtest'); if (e.hidden || !e.offsetParent) return; for (const q of e.children) if (q.dataset.k) q.classList.toggle('on', !!b[q.dataset.k]); else { const [x, y] = q.dataset.s === 'l' ? [this.sx, this.sy] : [this.rx, this.ry]; q.firstChild.style.transform = `translate(${x * 11}px,${y * 11}px)`; } }
  label() {
    const p = this.on, set = (q, k, t) => { const e = document.querySelector(q); if (e) e.textContent = p ? this.name(t) : k; };
    set('#prompt kbd', 'E', 'o'); set('#talkno kbd', 'Q', 't'); set('#talkyes kbd', 'E', 'x'); set('#go kbd', 'Enter', 'x'); for (const e of document.querySelectorAll('.back kbd')) e.textContent = p ? this.name('t') : 'Esc'; this.h.menu().renew(); this.page();
  }
  page() {
    const g = this.find(), k = s => this.tell(s).replace(/\[(.+?)\]/g, '<kbd>$1</kbd>'), own = g && this.maps[g.id];
    if (g && !this.on) this.kind = this.kindOf(g);
    $('padis').textContent = !g ? 'No controller yet. Plug it in with its cable, or pair it by Bluetooth, and press any button on it with the game in front. PlayStation 5 by Bluetooth: hold PS until its lights go out, then hold Create and PS together until the light bar blinks, and choose it in your computer\u2019s Bluetooth settings.' : g.mapping === 'standard' || own || isSony(g.id) ? `${this.title(g)} is connected. Press something: it lights up here. The buttons are the ones of Underground 2.` : 'Connected, but this one does not say which button is which. Set them once with the button below.';
    $('padnow').textContent = g ? this.title(g).replace(/ Wireless Controller$/, '') : 'None yet'; $('padset').hidden = $('padtest').hidden = !g; if (g) $('padtest').innerHTML = KEYS.map(q => `<kbd data-k="${q}">${{ up: '↑', down: '↓', left: '←', right: '→' }[q] || this.name(q)}</kbd>`).join('') + '<i data-s="l"><b></b></i><i data-s="r"><b></b></i>'; if (!this.setup) $('padset').textContent = 'Wrong buttons? Set them yourself';
    const dirs = o => `<ul>${Object.entries(o).map(([d, n]) => `<li><b>${{ '': '·', l: '←', r: '→', u: '↑', d: '↓', ul: '↖', ur: '↗', dl: '↙', dr: '↘', uu: '↑↑', dd: '↓↓', ll: '←←' }[d]}</b> ${typeof n === 'string' ? n : n[0]}</li>`).join('')}</ul>`;
    const two = o => `<ul>${Object.entries(o).map(([q, n]) => `<li>[{${q[0].replace('g', 't')}}][{${q[1].replace('g', 't')}}] ${typeof n === 'string' ? n : n[0]}</li>`).join('')}</ul>`, arrow = q => ({ l: '←', r: '→', u: '↑', d: '↓' })[q[0]] + ({ l: '←', r: '→', u: '↑', d: '↓' })[q[1]];
    const spec = [...Object.entries(SPECIAL).map(([q, n]) => [q, 's', n[0]]), ...Object.entries(SPGRAB).map(([q, n]) => [q, 'o', (n.flip || n.grab || n.body)[0]]), ...Object.entries(SPGRIND).map(([q, n]) => [q, 't', n[0] + ' (rail)']), ...Object.entries(SPLIP).map(([q, n]) => [q, 't', n[0] + ' (top of a wall)']), ['dl', 't', 'Casper Handstand (manual)'], ['dr', 't', 'Yeah Right Manual (manual)']];
    $('padlist').innerHTML = [['Get off the board: [{r1}] and [{r2}] together', 'Off the board to run and climb. The same again: back on, in the air too. [{l1}] and [{r1}] together do the same.'], ['Stick or cross', 'Turn, spin in the air, balance. Hold up to go faster, down to brake. Down and to one side: Drift. ↑↓: Manual. ↓↑: Nose Manual.'],
      ['[{x}]', 'Jump. Hold to crouch, let go to pop. ↑ just before you let go: No Comply. ↑↑: Boneless.'], ['[{s}]', 'Flip in the air. Again quickly for a double, and again for a triple; ↙ twice is a 360 Flip.' + dirs(FLIP)], ['[{o}]', 'Grab in the air, hold it for points. Twice for a second set.' + dirs(GRAB) + 'Hold it and push twice the same way:' + dirs({ dd: 'Backflip', uu: 'Frontflip', ll: 'Roll' }) + 'On the ground: talk to whoever is beside you.'],
      ['[{t}]', 'Grind.' + dirs(GRIND) + '↑↑ Nosebluntslide, ↓↓ Bluntslide, across the rail: Boardslide. [{t}] twice, with a direction:' + dirs(GRIND2)], ['On a rail', 'Two buttons, one after the other, change the grind.' + two(SWITCH)],
      ['Top of a wall', 'Ride up a curled wall and press [{t}] at the edge.' + dirs(LIP) + 'Standing up there, two buttons change it. On the board:' + two(LIPSTAND) + 'On your hands:' + two(LIPHANDS) + '[{x}] drops you back in.'],
      ['In a manual', 'Two buttons, one after the other.' + two({ tt: 'Pogo', to: 'Switch Foot Pogo', ts: 'Truckstand', oo: 'Handstand', os: 'To Rail', ot: 'One Foot Manual', so: 'Anti Casper', st: 'Casper', ss: '360 Fingerflip' }) + '←→ [{s}] Spacewalk. In any of them [{s}][{s}] is one more flip. [{r2}] is a Pivot. [{x}] jumps out.'],
      ['At a wall', '[{t}] in the air beside it: Wallride. Then [{x}]: Wallie; ↑ and [{x}]: Wallieplant. Jump at it and press [{x}] again: Sticker Slap; with ↑: Wallplant. Roll at it with [{t}] held: Wallpush. [{t}] over an iron post: Natas Spin.'],
      ['[{l1}] [{r1}]', 'Spin left, spin right.'], ['[{l2}]', 'Tapped: the next jump is a Nollie. Held while you jump, then [{s}]: the pressure flips.' + dirs({ l: PRESS.l, r: PRESS.r, u: PRESS.u, d: PRESS.d })], ['[{r2}]', 'Hold it and steer: Drift. Let go and it shoots you out of the corner; the longer you slide, the harder. Change sides in the middle: Switchback. Right after you land backwards or off a wall: Revert. Tapped on flat ground it swings you round.'], ['[{l2}] or [{r2}] in the air', 'Above a curled wall: over the edge and onto the roof.'], ['[{r1}] and [{r2}] in the air, above a curled wall', 'Acid Drop: down into it.'],
      ['Special, with the Flow bar lit', `<ul>${spec.map(([q, b, n]) => `<li><b>${arrow(q)}</b> [{${b}}] ${n}</li>`).join('')}</ul>`], ['[{l3}] press the stick', 'Focus: slow motion, with the Flow bar lit.'], ['After a fall', 'Hammer [{s}] [{o}] [{t}]: you freak out, and the anger fills your Flow bar.'],
      ['On foot', '[{x}] jump, and again right at a wall: one step up it. [{r1}] held in the air: catch the edge of a roof or a wall. Then up pulls you up, left and right move along it, down lets go, [{x}] jumps off. [{r1}] held while you walk off a roof: hang from its edge. [{s}]: throw an orange. [{t}] in front of a wall, or hanging from an edge: spray a tag. The bigger your combo, the bigger the tag.'],
      ['Right stick', 'Look around.'], ['[{start}]', 'Pause.'], ['[{sel}]', 'Drop the favour you are on. Hold it: back to the square.']].map(([a, t]) => `<dt>${k(a)}</dt><dd>${k(t)}</dd>`).join('');
  }
  begin() { const g = this.find(); if (!g) return; this.setup = { id: g.id, k: 0, map: {}, held: true }; this.ask(); }
  ask() { const q = this.setup, n = NAMES.sony[KEYS[q.k]]; $('padset').textContent = `Press ${n} (${['bottom', 'right', 'left', 'top'][q.k] || ['front left', 'front right', 'back left', 'back right', 'small one, left', 'small one, right', 'left stick in', 'right stick in'][q.k - 4]})`; }
  listen(g) {
    const q = this.setup, i = g.buttons.findIndex(b => b.pressed || b.value > 0.6); if (i < 0) { q.held = false; return; } if (q.held || Object.values(q.map).includes(i)) return; q.held = true; q.map[KEYS[q.k]] = i;
    if (++q.k < 12) return this.ask(); this.setup = null; this.maps[q.id] = q.map; this.h.store.setJSON('bogota-skate-pad', this.maps); this.b = Object.fromEntries(KEYS.map(k => [k, true])); this.enter(g);
  }
}
