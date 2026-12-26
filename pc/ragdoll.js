import * as THREE from 'three';
import { STYLE, V3, clamp, ss, lerp, rngOf, curve, faceU, hex, soft, FACE, RIM } from './body.js';
import { KIND, TILE, feltMaterial, shellGeometry } from './felt.js';
import { outfit, writeFingers, handK, GRIP } from './tailor.js';
import { face, lin, mix3, HC, HH as HH0, pt as pt0, tube as tube0, ball as ball0, MOUTH, CORNER } from './face.js';

const PI = Math.PI, X1 = V3(1, 0, 0), Y1 = V3(0, 1, 0);
const C = new THREE.Color();
const HSL = {}; function dye(c, s = 1.18, l = 1.05) { C.set(c); C.getHSL(HSL); C.setHSL(HSL.h, clamp(HSL.s * s), clamp(HSL.l * l, 0, 0.86)); return C.getHex(); }      // felt is dyed, so it is cleaner and stronger than skin

function prep(o) {
  const r = rngOf((o.seed || 1) * 3 + 17), p = a => a[Math.floor(r() * a.length)];
  if (o.rag && o.rag.dye) Object.assign(o, o.rag.dye);
  o.skin = dye(o.skin, 1.06, 1.06); o.hair = dye(o.hair, 1.15, 1.15); o.top = dye(o.top, 1.12, 1.03); o.pant = dye(o.pant, 1.1, 1.04);
  if (o.sleeve) o.sleeve = dye(o.sleeve, 1.12, 1.03);
  o.R = { nose: p(['bulb', 'bulb', 'long', 'wide', 'button', 'hook']), noseS: 0.88 + r() * 0.3, jaw: (o.fem ? 0.86 : 0.98) + r() * 0.14, tall: 0.96 + r() * 0.1, lid: -0.08 + r() * 0.42, mood: (r() - 0.45) * 0.34, smile: 0.03 + r() * 0.11, brow: o.fem ? 0.75 : 0.95 + r() * 0.4, browA: (r() - 0.5) * 0.3, iris: p([0x4a2a14, 0x4a2a14, 0x33506a, 0x4d5a2a]), lash: !!o.fem, freckles: r() < 0.22, stache: !o.fem && r() < 0.34, chin: 0.6 + r() * 0.8, teeth: r() < 0.3, shadow: o.fem && r() < 0.5 ? p([0x5b86a8, 0x8a5f96, 0x4f8f7a]) : null, ...(o.rag || {}) };
  Object.assign(o.R, { fem: !!o.fem, tall: clamp(lerp(1, o.R.tall, 0.7), 0.96, 1.05), jaw: clamp(o.R.jaw, 0.86, 1.10), noseS: clamp(o.R.noseS, 0.86, 1.14), lips: o.R.lips || (o.fem ? 1.15 : 0.80 + r() * 0.35), ridge: o.R.ridge || 0.7 + r() * 0.7, cheek: o.R.cheek || 0.75 + r() * 0.6, line: o.R.line || (o.age ? 1.7 : o.fem ? 0.45 : 0.8) });
  const w = rngOf((o.seed || 1) * 11 + 3), q = a => a[Math.floor(w() * a.length)], ST = [0xc8372b, 0x2f8f80, 0xe8b23a, 0x2f4b8a, 0xe9dcc0, 0x7a3b66, 0xd8702c];
  if (o.rag && o.rag.wear) Object.assign(o, o.rag.wear);
  else if (!o.uniform) {
    const cut = o.cut = {}, k = w(); if (o.longSleeve && !o.ruana && !o.pack) { if (k < 0.34) { cut.open = true; o.under = q([0xe9dcc0, 0x2b2b30, 0xc8372b, 0xe8b23a, 0x8fb7c0]); cut.trim = q([0xe9dcc0, 0xe8b23a, 0x201c1c]); o.print = w() < 0.5 ? q(['rayo', 'cerros', 'raya']) : null; if (o.print) o.ink = ['#1c1c1c', '#d9572b']; } else if (k < 0.62) o.hoodie = true; }
    if (!cut.open && !o.hoodie && w() < 0.34) { o.scarf = q(ST); o.scarf2 = w() < 0.6 ? q(ST) : null; } if (w() < 0.22) { cut.crop = 0.05 + w() * 0.05; cut.cuff = true; o.sock = q(ST); } if (w() < 0.14 && !o.age) o.cargo = true; if (w() < 0.3) o.watch = q([0xc9ccd0, 0xd9b04a, 0x2b2b30]); if (w() < 0.35) o.wrist = [[w() < 0.5 ? 'F' : 'B', 0.026, 0.014, q(ST)]]; if (o.fem && w() < 0.4) o.nails = q([0xc8372b, 0x7a3b66, 0x2f8f80]); if (o.fem && !o.scarf && w() < 0.3) o.beads = [q(ST), 0xe9dcc0]; if (w() < 0.10 && !o.ruana && !o.pack) { o.tied = q(ST); o.tied2 = 0xe9dcc0; }
  }
  return o;
}

function head(G, o, S, q) {
  const r = rngOf((o.seed || 1) + 99), hairC = lin(o.hair), { nh } = face(G, o, S, q, r), tintHair = () => { const k = 0.70 + r() * 0.55; return [hairC[0] * k, hairC[1] * k, hairC[2] * k]; };
  hair(G, o, S, q, { r, hq: q > 0.8, nh, tintHair, hairC });
}

function hair(G, o, S, q, { r, hq, nh, tintHair, hairC }) {
  const SC = 0.60, HH = HH0 / SC, pt = (th, t, inflate, R) => pt0(th, t, (inflate || 0) * SC, R).multiplyScalar(1 / SC), on = p => p.multiplyScalar(SC).add(HC), Hx = (x, y, z) => on(V3(x, y, z)), HW = () => [['head', 1]], tube = (G, P, rad, k, w, opt) => tube0(G, P, typeof rad === 'function' ? (u, i) => rad(u, i) * SC : rad * SC, k, w, opt), ball = (G, c, a, b, d, ...rest) => ball0(G, c, a * SC, b * SC, d * SC, ...rest);
  const R = o.R, st = o.hairStyle, hat = o.hat, hl = (fr, sd, bk) => th => { const c = Math.cos(th); return c > 0 ? lerp(sd, fr, Math.pow(c, 0.7)) : lerp(sd, bk, Math.pow(-c, 0.6)); };
  const shell = (lo, inflate, cell, n, opt) => { const m = Math.max(6, S(n)), tt = (i, th) => lerp(lo(th), 1, 1 - Math.pow(1 - Math.max(0, i - 1) / (m - 2), 1.4)); G.add(Array.from({ length: m }), nh, cell, HW, { point: (i, th) => on(pt(th, tt(i, th), i === 0 ? 0.0005 : inflate(th, tt(i, th), i / (m - 1)), R)), v: i => Math.max(0, i - 1) / (m - 2), ...opt }); };
  const rootW = (x, y) => { const h = ss(-0.150, -0.01, y - HC.y); return [['head', 0.30 + 0.70 * h], ['tuft', 0.32 * (1 - h)], ['chest', 0.38 * (1 - h)]]; }, yarn = (P, rad, w = HW, k = 5) => tube(G, P, rad, k, w, { kind: KIND.hair, tint: tintHair(), fur: 0 });
  const line = st === 'short' ? hl(0.66, 0.06, -0.52) : st === 'curly' || st === 'afro' ? hl(0.62, 0.10, -0.54) : hl(0.68, 0.04, -0.62), rim = hat === 'beanie' ? hl(0.40, 0.14, -0.14) : hl(0.44, 0.24, 0.0);
  if (st !== 'none') shell(line, (th, t) => hat ? 0.006 : st === 'short' ? 0.010 + 0.016 * ss(0.3, 0.9, t) : 0.012, 'plain', 14, { kind: KIND.hair, tint: hairC.map(v => v * 0.8), fur: 0 });
  const free = (th, t) => !hat || t < rim(th) - 0.05;      // strands only where the hat leaves room
  if (st === 'curly' || st === 'afro') {
    const n = Math.round((st === 'afro' ? 190 : 150) * (q > 0.8 ? 1.75 : q * 0.62)), big = q > 0.8 ? 0.94 : 1.35;
    for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, th = Math.atan2(Math.sin(i * 2.39996), Math.cos(i * 2.39996)), t = clamp(y * 0.98 + (r() - 0.5) * 0.1, -0.7, 0.99); if (t < line(th) - (q > 0.8 ? 0.05 : -0.02) || !free(th, t)) continue;
      const c = pt(th, t, (st === 'afro' ? 0.032 : 0.016) + r() * 0.012, R), nrm = c.clone().normalize(), a = V3().crossVectors(nrm, Math.abs(nrm.y) > 0.9 ? X1 : Y1).normalize(), b = V3().crossVectors(nrm, a), P = [], m = hq ? 7 : 5, ph = r() * 6.28, rr = (0.0135 + r() * 0.006) * big, dr = r() < 0.5 ? 1 : -1;
      for (let k = 0; k < m; k++) { const u = k / (m - 1), an = ph + dr * u * 5.4; P.push(on(c.clone().addScaledVector(a, Math.cos(an) * rr).addScaledVector(b, Math.sin(an) * rr).addScaledVector(nrm, -0.012 + 0.030 * Math.sin(u * PI * 0.8)))); } yarn(P, u => (0.0078 + 0.0012 * Math.sin(u * PI)) * big); }
  }
  if (st === 'short' && !hat) for (let i = 0, n = hq ? 300 : q > 0.42 ? 60 : 16; i < n; i++) {      // short tufts combed forwards
    const y = 1 - 1.15 * (i + 0.5) / n, th = Math.atan2(Math.sin(i * 2.39996), Math.cos(i * 2.39996)), t = clamp(y + (r() - 0.5) * 0.06, -0.2, 0.985); if (t < line(th) + 0.04) continue;
    const p = pt(th, t, 0.013, R), nrm = p.clone().normalize(), d = V3(0.25 * (r() - 0.5), 0.30, 0.95).addScaledVector(nrm, 0.55), P = [on(p)]; d.addScaledVector(nrm, -0.45 * Math.max(0, d.dot(nrm))).normalize(); for (let k = 1; k < 4; k++) P.push(P[k - 1].clone().addScaledVector(d, hq ? 0.0135 : 0.02).addScaledVector(nrm, 0.004 - 0.0035 * k)); yarn(P, u => (hq ? 0.0062 : 0.0125) * (1 - 0.6 * u), HW, hq ? 4 : 5); }
  if (st === 'long') {
    const n = q > 0.8 ? 170 : Math.round(56 * q) + 12, big = q > 0.8 ? 0.72 : 1.45, L = 0.34, out = p => { const th = Math.atan2(p.x, p.z), w = pt(th, clamp(p.y / (HH * R.tall), -1, 0.995), 0.013, R), a = Math.hypot(w.x, w.z), b = Math.hypot(p.x, p.z) || 1e-4; if (b < a) { p.x *= a / b; p.z *= a / b; } return p; };
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1, k = Math.floor(i / 2) / (n / 2 - 1), th = s * lerp(0.98, 3.08, Math.pow(k, 0.85)) + (r() - 0.5) * 0.08, P = [], lift = 0.004 * (i % 3), top = hat ? pt(th, rim(th) - 0.06, 0.012 + lift, R) : k < 0.55 ? pt(0, lerp(0.80, 0.995, k / 0.55), 0.016, R) : pt(PI, lerp(0.995, 0.55, (k - 0.55) / 0.45), 0.016, R), e0 = pt(th, -0.34, 0.013 + lift, R); if (!hat) top.x += s * 0.007;
      const m1 = hat ? 4 : hq ? 7 : 5; for (let j = 0; j < m1; j++) { const u = j / (m1 - 1), p = top.clone().lerp(e0, u); if (j && j < m1 - 1) { p.y += 0.045 * Math.sin(PI * u) * (1 - u); p.multiplyScalar(1 + 0.16 * Math.sin(PI * u)); out(p); } P.push(on(p)); }
      const e = P[P.length - 1], m = hq ? 5 : 3, len = L * (0.75 + r() * 0.4), wv = r() * 6.28; for (let j = 1; j <= m; j++) { const u = j / m; P.push(V3(e.x * (1 - 0.10 * u) + 0.007 * Math.sin(wv + u * 5), e.y - len * u, e.z * (1 - 0.12 * u) - 0.012 * u + 0.006 * Math.cos(wv + u * 4))); } yarn(P, u => 0.0095 * big * (1 - 0.35 * u * u), rootW); }
  }
  if (st === 'bun' || st === 'braids') {      // combed back in ropes
    const n = hq ? 64 : Math.round(26 * q) + 6; for (let i = 0; i < n; i++) { const th = -PI + 2 * PI * (i + 0.5) / n, P = [], lo = line(th) + 0.02, hi = st === 'bun' ? 0.72 : 0.97; for (let j = 0; j < 5; j++) { const t = lerp(lo, hi, j / 4); P.push(on(pt(st === 'bun' ? th * lerp(1, 1.15, j / 4) : th, t, 0.012, R))); } if (free(th, lo + 0.2)) yarn(hat ? P.slice(0, 3) : P, hq ? 0.0068 : 0.014); }
    if (st === 'bun' && !hat) { const c = V3(0, 0.155, -0.105), RB = 0.052; ball(G, on(c.clone()), RB, RB, RB, S(14), 9, () => [['tuft', 0.5], ['head', 0.5]], { kind: KIND.hair, tint: hairC, fur: 0.006 }); for (let i = 0, m = hq ? 9 : 3; i < m; i++) { const a = V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), b = V3().crossVectors(a, Math.abs(a.y) > 0.8 ? X1 : Y1).normalize(), d = V3().crossVectors(a, b), P = Array.from({ length: 11 }, (_, k) => on(c.clone().addScaledVector(b, Math.cos(k * 0.6) * RB * 1.06).addScaledVector(d, Math.sin(k * 0.6) * RB * 1.06))); yarn(P, 0.0078, () => [['tuft', 0.5], ['head', 0.5]]); } }
    if (st === 'braids') for (const s of [1, -1]) {
      const top = V3(s * 0.142, -0.055, 0.0), N = hq ? 26 : 12, L = 0.42, ax = u => V3(top.x + s * 0.020 * Math.sin(u * PI) - s * 0.03 * u, top.y - L * u, top.z + 0.055 * Math.sin(u * 2.2)); for (const h of hq ? [0, 2.09, 4.19] : [0, PI]) { const P = Array.from({ length: N }, (_, i) => { const u = i / (N - 1), a = h + u * 13, k = 0.0125 * (1 - 0.35 * u); return on(ax(u).add(V3(Math.cos(a) * k, 0, Math.sin(a) * k))); }); yarn(P, u => (hq ? 0.0125 : 0.017) * (1 - 0.35 * u), rootW, 6); }
      const e = ax(0.99), rib = lin(o.ribbon || 0xd8402c); for (const u of [0.02, 0.93]) ball(G, on(ax(u)), 0.022, 0.010, 0.022, S(9), 5, rootW, { kind: KIND.felt, tint: rib, fur: 0.003 }); for (let i = 0; i < (hq ? 7 : 3); i++) { const a = i * 0.9, P = [on(e.clone()), on(e.clone().add(V3(Math.cos(a) * 0.012, -0.022, Math.sin(a) * 0.012))), on(e.clone().add(V3(Math.cos(a) * 0.016, -0.046, Math.sin(a) * 0.016)))]; yarn(P, u => 0.007 * (1 - 0.5 * u), rootW); }
    }
  }
  const hatC = lin(o.hatC || 0x202020), brimC = lin(o.hat2 || o.hatC || 0x202020);
  if (hat === 'beanie') {
    shell(rim, (th, t, k) => 0.021 + 0.022 * ss(0.7, 1, t), 'hat', 16, { kind: KIND.knit, fur: 0 });
    { const m = 7; G.add(Array.from({ length: m }), nh, 'plain', HW, { point: (i, th) => { const a = i / (m - 1), lo = rim(th) - 0.03, bulge = Math.sin(PI * a); return on(pt(th, lo + 0.27 * a, 0.020 + 0.014 * Math.pow(bulge, 0.6) * (i > 0 && i < m - 1 ? 1 : 0), R)); }, kind: KIND.knit, tint: brimC.map(v => v * 0.86), fur: 0 }); }
    if (!o.plainHat) ball(G, Hx(0, HH * R.tall + 0.062, -0.012), 0.046, 0.044, 0.046, S(14), 9, () => [['tuft', 0.75], ['head', 0.25]], { kind: KIND.yarn, tint: brimC.map(v => Math.min(1, v * 1.25 + 0.05)), fur: 0.011 });
  }
  if (hat === 'cap' || hat === 'sombrero' || hat === 'bucket') {
    shell(rim, (th, t) => 0.018 + (hat === 'sombrero' ? 0.036 : 0.014) * ss(0.45, 1, t), 'hat', 13, { kind: hat === 'sombrero' ? KIND.knit : KIND.cloth, fur: 0.003 });
    const back = o.capBack ? -1 : 1, wide = hat === 'sombrero' ? 0.112 : hat === 'bucket' ? 0.062 : 0, brim = (k, dy) => th => { const p = pt(th, rim(th), 0.015, R), d = V3(Math.sin(th), 0, Math.cos(th)); let w = wide; if (hat === 'cap') w = 0.112 * ss(0.30, 0.78, Math.cos(th) * back); p.addScaledVector(d, w * k); p.y += dy - (hat === 'cap' ? 0.030 * k * (back < 0 ? 0.5 : 1) * (0.35 + Math.abs(Math.sin(th))) * (w > 0.004 ? 1 : 0) : hat === 'bucket' ? 0.046 * k : 0.016 * k * Math.cos(2 * th)); return on(p); };
    const Br = [brim(0, -0.007), brim(0.97, -0.007), brim(1.02, 0.000), brim(0.97, 0.007), brim(0, 0.010)]; G.add(Br, nh, 'plain', HW, { point: (i, th) => Br[i](th), kind: hat === 'sombrero' ? KIND.knit : KIND.cloth, fur: 0.002, tint: hat === 'sombrero' ? hatC : null });
    if (hat === 'cap') ball(G, Hx(0, HH * R.tall + 0.034, 0), 0.013, 0.008, 0.013, S(8), 5, HW, { kind: KIND.felt, tint: brimC, fur: 0.002 });
  }
}

function paintFace(g, o, r, { x, y, w, h, X, Y, u }) {
  const R = o.R, blob = (d, t, rx, ry, col, a) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, col); q.addColorStop(1, col.replace(/,1\)$/, ',0)')); g.save(); g.globalAlpha = a; g.translate(X(d), Y(t)); g.scale(rx * u, ry * u); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
  g.fillStyle = hex(o.skin); g.fillRect(x, y, w, h);
  for (let i = 0; i < 46; i++) blob((r() - 0.5) * 340, r() * 1.9 - 0.95, 5 + r() * 10, 5 + r() * 9, r() < 0.5 ? 'rgba(255,214,170,1)' : 'rgba(96,30,12,1)', 0.045);
  const M = MOUTH, m = CORNER * 180 / Math.PI;
  for (const s of [-1, 1]) { blob(s * 38, -0.19, 15, 11, 'rgba(206,60,40,1)', o.fem ? 0.30 : 0.18); blob(s * 25, 0.03, 13, 11, 'rgba(70,20,12,1)', o.fem ? 0.20 : 0.26); blob(s * 62, -0.50, 17, 24, 'rgba(50,16,8,1)', o.fem ? 0.12 : 0.24); blob(s * 11, -0.33, 5, 5, 'rgba(150,40,24,1)', 0.22); blob(s * 36, -0.10, 10, 5, 'rgba(255,224,190,1)', 0.16); }
  blob(0, 0.40, 26, 12, 'rgba(255,226,192,1)', 0.13); blob(0, -0.24, 7, 9, 'rgba(255,214,180,1)', 0.12); blob(0, -0.27, 12, 8, 'rgba(176,52,34,1)', R.noseRed === undefined ? 0.18 : R.noseRed * 0.8); blob(0, -0.98, 44, 9, 'rgba(40,12,6,1)', 0.45); blob(0, -0.80, 10, 7, 'rgba(255,214,180,1)', 0.10);
  { const lip = o.lip ? hex(o.lip) : hex(o.skin, 0.74), warm = 'rgba(150,34,30,1)', path = up => { g.beginPath(); g.moveTo(X(-m * 1.02), Y(M)); if (up) { g.quadraticCurveTo(X(-m * 0.52), Y(M + 0.060), X(-m * 0.20), Y(M + 0.072)); g.quadraticCurveTo(X(0), Y(M + 0.052), X(m * 0.20), Y(M + 0.072)); g.quadraticCurveTo(X(m * 0.52), Y(M + 0.060), X(m * 1.02), Y(M)); } else { g.quadraticCurveTo(X(-m * 0.45), Y(M - 0.086), X(0), Y(M - 0.086)); g.quadraticCurveTo(X(m * 0.45), Y(M - 0.086), X(m * 1.02), Y(M)); } g.closePath(); };
    g.save(); g.filter = `blur(${(0.9 * u).toFixed(2)}px)`; for (const up of [1, 0]) { path(up); g.globalAlpha = o.lip ? 0.90 : 0.62; g.fillStyle = lip; g.fill(); g.globalAlpha = o.lip ? 0.10 : up ? 0.34 : 0.26; g.fillStyle = warm; g.fill(); } g.restore(); blob(0, M - 0.048, 7, 3.2, 'rgba(255,220,205,1)', 0.20); soft(g, [[X(-m), Y(M)], [X(0), Y(M)], [X(m), Y(M)]], 0.9 * u, '#1c0605', 0.7); }
  if (R.freckles) for (let i = 0; i < 90; i++) { const d = (r() - 0.5) * 92, t = -0.02 - r() * 0.30; if (r() < Math.abs(Math.abs(d) - 26) / 40) continue; g.fillStyle = `rgba(136,58,26,${0.25 + r() * 0.4})`; g.beginPath(); g.arc(X(d), Y(t), (0.32 + r() * 0.42) * u, 0, 7); g.fill(); }
  if (o.beard && o.beard <= 0.5 || R.stubble) { const a0 = R.stubble || o.beard; for (let i = 0; i < 9000; i++) { const d = (r() - 0.5) * 190, t = -0.36 - r() * 0.62, ad = Math.abs(d), lipZone = ((d / (m * 1.15)) ** 2) + (((t - M + 0.01) / 0.105) ** 2) < 1, edge = -0.36 + (ad < m * 1.3 ? 0 : (ad - m * 1.3) * 0.0062) - t; if (lipZone || edge < 0.16 * r() * r() || ad > 60 + 32 * r()) continue; g.globalAlpha = a0 * (0.30 + r() * 0.75); g.strokeStyle = hex(o.hair); g.lineWidth = 0.26 * u; const px = X(d), py = Y(t), a = 1.57 + (r() - 0.5) * 1.2; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * u * 1.1, py + Math.sin(a) * u * 1.1); g.stroke(); } g.globalAlpha = 1; }
  if (o.age) for (const s of [-1, 1]) { soft(g, [[X(s * 14), Y(-0.32)], [X(s * 23), Y(-0.42)], [X(s * 27), Y(-0.56)]], 0.8 * u, '#3a1408', 0.7); for (const k of [0, 1, 2]) soft(g, [[X(s * 44), Y(0.03 - k * 0.03)], [X(s * 50), Y(0.05 - k * 0.055)], [X(s * 56), Y(0.08 - k * 0.09)]], 0.5 * u, '#3a1408', 0.5); for (const t of [0.34, 0.42, 0.50]) soft(g, [[X(-22), Y(t)], [X(0), Y(t + 0.02)], [X(22), Y(t)]], 0.6 * u, '#3a1408', 0.30); soft(g, [[X(s * 16), Y(-0.10)], [X(s * 25), Y(-0.15)], [X(s * 34), Y(-0.11)]], 0.6 * u, '#3a1408', 0.45); }
  if (R.patina) for (let i = 0; i < 90; i++) { const d = (r() - 0.5) * 340; blob(d, r() * 2 - 1, (2 + r() * 5) * (Math.abs(d) < 60 ? 0.7 : 1.4), 3 + r() * 9, 'rgba(70,150,126,1)', 0.10 + r() * 0.20); }
}
function stitch(g, pts, w, col, a, dash) { g.save(); g.globalAlpha = a; g.setLineDash([dash, dash * 0.72]); g.lineCap = 'round'; for (const [c, o, k] of [['#1a0d06', w * 0.6, 0.5], [col, 0, 1]]) { g.strokeStyle = c; g.globalAlpha = a * k; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + o, y + o)); g.stroke(); } g.restore(); }
function stitches(g, o, r, cell, U) {
  const w = U * 0.0125, d = U * 0.040, light = c => { C.set(c); return C.getHSL(HSL).l > 0.5 ? '#3a2a1c' : '#f6e8cc'; }, ct = o.thread || light(o.top), cp = light(o.pant);
  cell('hand', (x, y, W, H) => { g.fillStyle = hex(o.skin); g.fillRect(x, y, W, H); const l = g.createLinearGradient(0, y, 0, y + H); l.addColorStop(0, 'rgba(0,0,0,0.10)'); l.addColorStop(1, 'rgba(190,60,30,0.24)'); g.fillStyle = l; g.fillRect(x, y, W, H); });
  cell('tee', (x, y, W, H) => { for (const u of [0.262, 0.738]) stitch(g, [[x + W * u, y + H * 0.2], [x + W * u, y + H]], w, ct, 0.85, d); stitch(g, [[x, y + H * 0.93], [x + W, y + H * 0.93]], w, ct, 0.85, d); stitch(g, [[x, y + H * 0.066], [x + W, y + H * 0.066]], w, ct, 0.7, d); if (o.longSleeve && !o.zip) stitch(g, [[x + W * 0.40, y + H * 0.24], [x + W * 0.60, y + H * 0.24]], w, ct, 0.6, d); });
  cell('slv', (x, y, W, H) => { stitch(g, [[x, y + H * 0.86], [x + W, y + H * 0.86]], w, ct, 0.85, d); stitch(g, [[x + W * 0.5, y], [x + W * 0.5, y + H * 0.86]], w, ct, 0.55, d); stitch(g, [[x, y + H * 0.10], [x + W, y + H * 0.10]], w, ct, 0.7, d); });
  cell('pant', (x, y, W, H) => { for (const u of [0.262, 0.738]) stitch(g, [[x + W * u, y], [x + W * u, y + H]], w, cp, 0.8, d); stitch(g, [[x, y + H * 0.955], [x + W, y + H * 0.955]], w, cp, 0.8, d);
 });
  cell('pelv', (x, y, W, H) => stitch(g, [[x, y + H * 0.34], [x + W, y + H * 0.34]], w * 0.8, cp, 0.7, d * 0.8));
  cell('shoe', (x, y, W, H) => { stitch(g, [[x, y + H * 0.90], [x + W, y + H * 0.90]], w * 0.8, '#f6e8cc', 0.8, d * 0.7); });
}

const HELD = new Set(['grab', 'hold', 'flat']);      // hands round something: there the game knows better than the movement
export function animateFace(b, dt, m = {}) {
  if (!b.alive) return; const F = b.F, A = b.A || (b.A = { t: Math.random() * 9, blink: 1 + Math.random() * 3, jv: 0, gx: 0, gy: 0, next: 0, vx: 0, vz: 0, wv: [0, 0, 0, 0], w: [0, 0, 0, 0] }), R = b.o.R, k = a => 1 - Math.exp(-a * dt); A.t += dt; const t = A.t;
  let j = 0.004; if (m.happy) j = 0.10 * m.happy + 0.02 * Math.sin(t * 9) * m.happy; if (m.talk) j = Math.max(j, 0.24 * m.talk * Math.pow(Math.abs(Math.sin(t * 9.4)), 0.8) * clamp(0.55 + 0.6 * Math.sin(t * 2.7) + 0.3 * Math.sin(t * 5.9 + 1), 0.06, 1)); if (m.shout) j = Math.max(j, 0.30 * m.shout); F.jaw += (j - F.jaw) * k(m.talk ? 34 : 18);
  if ((A.blink -= dt) < -0.16) A.blink = 1.6 + Math.random() * 3.8; const bl = A.blink < 0 ? Math.sin(Math.PI * Math.min(1, -A.blink / 0.16)) : 0; let lid = lidOpen(R) - 0.24 * (m.wide || 0) + 0.13 * (m.happy || 0); if (m.squint) lid += 0.16 * m.squint; F.lid += (lerp(lid, LID_SHUT, bl) - F.lid) * k(bl ? 60 : 16); F.mood += (R.mood * (m.wide ? 0.2 : 0.55) - F.mood) * k(8);
  if (m.look) { A.gx = clamp(m.look[0], -0.5, 0.5); A.gy = clamp(-(m.look[1] || 0), -0.4, 0.4); } else if (t > A.next) { A.next = t + 0.7 + Math.random() * 2.2; A.gx = (Math.random() - 0.5) * 0.7; A.gy = (Math.random() - 0.5) * 0.26; } F.gx += (A.gx - F.gx) * k(26); F.gy += (A.gy - F.gy) * k(26);
  F.brow += ((m.wide || 0) * 0.9 + (m.happy || 0) * 0.35 + (m.talk ? 0.25 * Math.sin(t * 2.1) : 0) - F.brow) * k(12);
  const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n, sx = clamp((m.ax || 0) * 0.05, -0.8, 0.8), sz = clamp((m.az || 0) * 0.05, -0.8, 0.8), sy = clamp((m.ay || 0) * 0.05, -0.7, 0.7);
  for (let i = 0; i < n; i++) { A.vx += (-210 * F.tx - 9 * A.vx - 210 * sz) * h; A.vz += (-210 * F.tz - 9 * A.vz + 210 * sx) * h; F.tx = clamp(F.tx + A.vx * h, -0.55, 0.55); F.tz = clamp(F.tz + A.vz * h, -0.55, 0.55); for (let q = 0; q < 4; q++) { const goal = q % 2 ? (q > 1 ? -1 : 1) * (0.10 + sy) : -sz * 0.9 + (q > 1 ? 0.05 : -0.05); A.wv[q] += (190 * (goal - A.w[q]) - 11 * A.wv[q]) * h; A.w[q] = clamp(A.w[q] + A.wv[q] * h, -0.9, 0.9); } }
  F.wF[0] = A.w[0]; F.wF[1] = A.w[1]; F.wB[0] = A.w[2]; F.wB[1] = A.w[3];
  const own = b.fing || (b.fing = Array.from({ length: 12 }, (_, i) => (Math.random() - 0.5) * (i % 6 < 5 ? 0.22 : 0)));
  for (const [n, want, z, c, w] of [['hF', m.hF, 0, m.cF || 0, 0], ['hB', m.hB, 2, m.cB || 0, 6]]) { const g = GRIP[want] || GRIP.relax, h = F[n], T = b.fg && !HELD.has(want) ? b.fg[n[1]] : null, x = T ? T[6] : 0, soft = want === undefined || want === 'relax' || want === 'walk' || want === 'tell' ? 1 : 0.35; for (let i = 0; i < 6; i++) h[i] += (g[i] * (1 - x) + (T ? T[i] * x : 0) + (i < 5 ? 0.05 * Math.sin(t * 1.7 + i * 0.9 + z) * (1 - 0.6 * x) + own[w + i] * soft * (1 - 0.5 * x) + c * (0.6 + 0.2 * i) * (1 - x) : 0) - h[i]) * k(20 - i * 2.2 + 10 * x); }
}

export const LID_SHUT = 0.43, lidOpen = R => -0.37 + clamp(R.lid, -0.10, 0.34) * 0.62;
function material(shells) { const f = { skin: feltMaterial(RIM), fuzz: shells ? feltMaterial(RIM, shells) : null }; for (const m of [f.skin, f.fuzz]) if (m) m.userData.body = true; return f; }
STYLE.rag = { KIND, TILE, GRIP, HEAD: 1.075, lidOpen, prep, head, outfit, writeFingers, handK, paintFace, stitches, material, shellGeometry, animateFace };
