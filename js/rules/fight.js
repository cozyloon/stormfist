// The fight itself: blows, blocks, health, chi, guard, cooldowns, projectiles and rounds. One call is one step of 1/60 second.
// Like the movement rules it has no graphics, no clock, no randomness and no sine or power function, so every device and the match server agree.
import { spawn, step as walk, BTN, DT, MOVE, R, H } from './move.js';
import { pushOut, blocked, cast } from './arena.js';

export const HIT = { light: 16, heavy: 32, a1: 64, a2: 128, mv: 256, ult: 512, block: 1024 };
const NAMES = ['ult', 'a2', 'a1', 'mv', 'heavy', 'light'], sqrt = Math.sqrt, min = Math.min, max = Math.max, SEC = 60, KEEP = 0.88;

export function makeFight(A, D, kinds, { practice = false } = {}) {
  const M = { A, D, kinds, practice, t: 0, phase: practice ? 'fight' : 'ready', pt: 0, round: 1, wins: [0, 0], clock: 0, winner: -1, redo: 0, f: [], shots: [], ev: [], id: 0 }; M.f = kinds.map((k, i) => fresh(M, k, i, 0)); return M;
}
function fresh(M, kind, i, ult) {
  const d = M.D.fighters[kind], [x, z] = M.A.starts[i], f = { i, kind, hp: d.hp, max: d.hp, grey: 0, chi: M.D.all.chi, cw: 0, guard: M.D.all.guard, gw: 0, ult, tired: 0, act: '', at: 0, on: 0, met: 0, strong: 0, held: 0, stall: 0, ax: 0, az: i ? -1 : 1, ln: 0, lt: 0, buf: '', bw: 0, pb: 0, pass: 0, st: '', sn: 0, hs: 0, kx: 0, kz: 0, blk: 0, bl: 99, lock: 0, burn: 0, burnRate: 0, slow: 0, slowBy: 0, ca1: 0, ca2: 0, cmv: 0, cesc: 0, cn: 0, cdmg: 0, cu: 0, ct: 99, dr: 0, drt: 0, splat: 0, nth: 0, hitn: 0, helped: 1, safe: 0, calm: 999, dealt: 0, dx: 0, dz: 1, ox: 0, oy: 0, oz: 0, m: spawn(x, z, 0, i ? -1 : 1) }; f.ox = x; f.oz = z; return f;
}
export const movesOf = (M, f) => M.D.fighters[f.kind].moves;
const isAbility = k => k === 'a1' || k === 'a2' || k === 'mv' || k === 'ult', isLight = k => k.length === 2 && k[0] === 'l';
export const safeNow = f => f.safe > 0 || (f.m.mode === 'dodge' && f.m.t >= 2 && f.m.t <= 16) || f.st === 'down' || f.st === 'rise' || f.st === 'ko';
const free = f => !f.st && !f.act && !f.hs;
const spend = (M, f, n) => { f.chi -= n; f.cw = M.D.all.chiWait * SEC; if (f.chi <= 0.0001) { f.chi = 0; f.tired = M.D.all.tired * SEC; say(M, 'tired', f); } };
const say = (M, k, f, o) => M.ev.push({ k, i: f.i, x: f.m.x, y: f.m.y, z: f.m.z, ...o });

/** in[i]: { x, z, b, ax, az, help } stick in the world, buttons, where the player aims (length 1), and how far aim help may turn (a cosine; 2 means no help at all). */
export function stepFight(M, ins) {
  const G = M.D.all; M.ev = []; for (const f of M.f) f.m.ev = 0; M.t++; M.pt++; const live = M.phase === 'fight';
  if (M.phase === 'ready' && M.pt >= 120) { M.phase = 'fight'; M.pt = 0; } else if (M.phase === 'over' && M.pt >= 190 && M.winner < 0) next(M);
  if (live && !M.practice) M.clock++;
  for (const f of M.f) act(M, f, live ? ins[f.i] || NONE : NONE, live);
  apart(M); const hits = []; for (const f of M.f) if (!f.hs || f.at0 !== f.at) melee(M, f, hits); fly(M, hits); hits.sort((a, b) => a.f.i - b.f.i); const were = M.f.map(f => ({ act: f.act, blk: f.blk, safe: safeNow(f), bl: f.bl })); for (const h of hits) land(M, h, were[h.t.i]);
  if (live) body(M); return M;
}
const NONE = { x: 0, z: 0, b: 0, ax: 0, az: 0, help: 1 };
function next(M) { M.round++; M.phase = 'ready'; M.pt = 0; M.clock = 0; M.shots = []; M.f = M.f.map(f => fresh(M, f.kind, f.i, f.ult * M.D.all.ultKeep)); M.ev.push({ k: 'round', i: -1, x: 0, y: 0, z: 0 }); }

function canUse(M, f, k) { const d = movesOf(M, f)[k]; if (k === 'ult') return f.ult >= 100; if (f['c' + k] > 0) return false; return !f.tired && f.chi >= d.chi; }
function begin(M, f, k, inp) {
  const d = movesOf(M, f)[k], s = f.m; f.act = k; f.nth++; f.at = 0; f.on = 0; f.met = 0; f.strong = 0; f.stall = 0; f.blk = 0; f.buf = ''; f.calm = 0; if (s.mode === 'slide') { s.mode = 'ground'; s.t = 0; }
  if (k === 'ult') f.ult = 0; else if (d.chi) { spend(M, f, d.chi); f['c' + k] = d.cd * SEC; } aim(M, f, inp, 1);
  if (d.dash) { const m = sqrt(inp.x * inp.x + inp.z * inp.z); if (d.free && m > 0.3) { f.ax = inp.x / m; f.az = inp.z / m; } if (s.mode === 'wall' || s.mode === 'climb') { s.mode = 'air'; s.off = 99; } if (d.free || s.mode === 'ground') { s.fx = f.ax; s.fz = f.az; } } f.dx = f.ax; f.dz = f.az; say(M, 'act', f, { m: k });
}
/** Turn to where the player aims, helped towards an opponent who is close to that line and in sight. */
function aim(M, f, inp, near) {
  f.helped = inp.help !== 2 ? 1 : 0;  const s = f.m; let x = inp.ax, z = inp.az; if (!x && !z) { x = s.fx; z = s.fz; } const o = M.f[1 - f.i], dx = o.m.x - s.x, dz = o.m.z - s.z, l = sqrt(dx * dx + dz * dz); if (l > 0.05 && l < 26 && o.st !== 'ko') { const c = (dx * x + dz * z) / l, close = near && l < 2.6 && inp.help !== 2 ? 0.55 : 1; if (c >= min(inp.help ?? 1, close) && sees(M, s, o.m)) { x = dx / l; z = dz / l; } } f.ax = x; f.az = z; if (s.mode === 'ground' || s.mode === 'air') { s.fx = x; s.fz = z; }
}
function sees(M, a, b) { const x = a.x, y = a.y + 1.2, z = a.z, dx = b.x - x, dy = b.y + 1.0 - y, dz = b.z - z, l = sqrt(dx * dx + dy * dy + dz * dz); return l < 0.1 || cast(M.A, x, y, z, dx / l, dy / l, dz / l, l, 0) >= l - 0.02; }

function act(M, f, inp, live) {
  const G = M.D.all, s = f.m, b = inp.b, press = b & ~f.pb; f.pb = b; f.at0 = f.at; f.pass &= b;
  for (const n of NAMES) if (press & HIT[n]) { f.buf = n; f.bw = f.act && isLight(f.act) ? G.bufferString : G.buffer; } if (press & BTN.jump) { f.buf = 'jump'; f.bw = G.buffer; } if (press & BTN.dodge) { f.buf = 'dodge'; f.bw = G.buffer; }
  if (f.safe) f.safe--; if (f.hs) { f.hs--; return; }
  if (f.bw && !--f.bw) f.buf = ''; for (const k of ['ca1', 'ca2', 'cmv', 'cesc']) if (f[k] > 0) f[k]--; if (f.lt && !--f.lt) f.ln = 0; if (f.lock) f.lock--; f.calm++; f.bl++;
  const D = movesOf(M, f), grounded = s.mode === 'ground' || s.mode === 'slide' || (s.mode === 'dodge' && s.off === 0); let drive = null, k = M.D.fighters[f.kind].run / MOVE.run * (f.tired ? G.tiredSlow : 1) * (f.slow ? 1 - f.slowBy : 1), pass = 0;

  // hurt
  if (f.st) {
    if (f.st !== 'ko') { f.sn--; }
    if ((f.st === 'hit' || f.st === 'fly' || f.st === 'wall') && f.buf === 'dodge' && f.chi >= G.escapeChi && !f.cesc && live) { f.buf = ''; spend(M, f, G.escapeChi); f.cesc = G.escapeCd * SEC; f.st = ''; f.safe = 24; f.kx = f.kz = 0; say(M, 'escape', f); const o = M.f[1 - f.i], x = o.m.x - s.x, z = o.m.z - s.z, l = sqrt(x * x + z * z) || 1; if (l < 3.2 && !safeNow(o)) { hurtState(M, o, 'hit', 26); shove(M, o, x / l, z / l, G.escapePush, 1); } }
    else {
      const px = s.x, pz = s.z, v = sqrt(f.kx * f.kx + f.kz * f.kz); let y = 0; if (f.st === 'rise' && f.sn === 27) { const m = sqrt(inp.x * inp.x + inp.z * inp.z); if (m > 0.4) { f.kx = inp.x / m * 9; f.kz = inp.z / m * 9; say(M, 'roll', f); } }
      drive = { x: f.kx, z: f.kz }; const mode = s.mode; if (mode !== 'ground' && mode !== 'air') { s.mode = 'air'; s.t = 0; s.off = 99; } f.ox = s.x; f.oy = s.y; f.oz = s.z; walk(s, { x: 0, z: 0, b: 0, drive }, M.A); const keep = f.st === 'rise' ? 0.93 : KEEP; f.kx *= keep; f.kz *= keep;
      if (v > 5.5 && !f.splat && (f.st === 'hit' || f.st === 'fly') && live) { const mx = s.x - px, mz = s.z - pz, want = v * DT; if (mx * mx + mz * mz < want * want * 0.3) { f.splat = 1; f.kx = f.kz = 0; damage(M, null, f, G.wallHit, 0); if (f.st !== 'ko') { f.st = f.st === 'fly' ? 'fly' : 'wall'; f.sn = max(f.sn, 26); } say(M, 'wall', f); } }
      if (f.st === 'fly') { if (s.mode === 'ground' && f.sn < 34) { f.st = 'down'; f.sn = 26; say(M, 'down', f); } } else if (f.st === 'down') { if (f.sn <= 0) { f.st = 'rise'; f.sn = 28; } } else if (f.st !== 'ko' && f.sn <= 0) { f.st = ''; f.pass = 0; } return;
    }
  }

  // a blow in progress
  if (f.act) {
    const d = D[f.act], landed = isLight(f.act) && f.at > d.s && (f.on || d.link && f.at >= d.s + d.a + d.link); if (landed && f.buf) { const n = f.act === 'l4' ? 0 : +f.act[1] + 1; if (f.buf === 'light') { if (n) begin(M, f, 'l' + n, inp); } else if (f.buf === 'heavy') begin(M, f, 'heavy', inp); else if (f.buf === 'dodge') { if (f.chi >= G.dodgeChi && !f.tired) f.act = ''; } else if (f.buf !== 'jump' && canUse(M, f, f.buf)) begin(M, f, f.buf, inp); }
  }
  if (!f.act && live) {
    const n = f.buf; if (n === 'light') begin(M, f, 'l' + (f.lt && f.ln < 4 ? f.ln + 1 : 1), inp); else if (n === 'heavy' && !f.lock) begin(M, f, 'heavy', inp); else if (n && n !== 'jump' && n !== 'dodge') { if (canUse(M, f, n)) begin(M, f, n, inp); else { if (press) say(M, 'no', f, { m: n }); f.buf = ''; } }
  }
  if (f.act) {
    let d = D[f.act]; const slot = HIT[f.act]; if (slot && f.at < d.s && b & slot) f.held++; else if (f.at < d.s) f.held = f.at ? f.held : 0; if (!f.at) f.held = 1;
    const wait = (f.act === 'a1' || f.act === 'a2') && f.at === d.s - 1 && !f.strong && b & slot && !f.tired && f.chi > G.strongChi; if (wait && ++f.stall + d.s - 1 >= G.strongHold) { f.strong = 1; spend(M, f, G.strongChi); say(M, 'strong', f); } if (!wait || f.strong) f.at++;
    const t = f.at, end = d.s + d.a + d.r; if (d.beam && t <= d.s - d.lock || (d.shot && t < d.s - 5)) aim(M, f, inp, 0);
    let v = 0; if (d.dash) { if (t > d.s && t <= d.s + d.a) v = d.dash * (f.strong ? 1.25 : 1) / (d.a * DT); else if (t > d.s + d.a) v = 3 * (1 - (t - d.s - d.a) / d.r); } else if (d.lunge && t <= d.s) { const o = M.f[1 - f.i], gx = o.m.x - s.x, gz = o.m.z - s.z, gap = sqrt(gx * gx + gz * gz); v = gap < 0.95 ? 0 : d.lunge / (d.s * DT); }
    if (grounded || d.dash) { drive = { x: f.dx * v, z: f.dz * v }; if (d.dash && t > d.s && t <= d.s + d.a && s.mode === 'air' && !d.low) s.vy = 0; if (!d.dash) { const m = sqrt(inp.x * inp.x + inp.z * inp.z), q = (m > 1 ? 1 / m : 1) * (d.walk || 0) * MOVE.run * k; let x = inp.x * q + f.ax * v - s.vx, z = inp.z * q + f.az * v - s.vz; const l = sqrt(x * x + z * z), e = 46 * DT; if (l > e) { x *= e / l; z *= e / l; } drive.x = s.vx + x; drive.z = s.vz + z; } } else if (s.mode === 'air' && !d.dash && f.act !== 'heavy' && s.vy < -3) s.vy = -3;
    if (d.heal && t > d.s && t <= d.s + d.a) { const h = min(f.grey, d.heal * (f.strong ? 1.35 : 1) / d.a); f.grey -= h; f.hp += h; f.burn = 0; if (f.grey <= 0.001 && t > d.s + 20) f.at = d.s + d.a; }
    if (d.shot && t > d.s && f.met < (d.count || 1) && (t - d.s - 1) % (d.every || 1) === 0) { f.met++; fire(M, f, d); } if (f.at >= end) { if (isLight(f.act)) { f.ln = +f.act[1]; f.lt = 14; } f.act = ''; }
    pass = 0; f.blk = 0;
  } else {
    // blocking, then moving
    const canB = b & HIT.block && live && (s.mode === 'ground' || s.mode === 'wall'); if (canB && !f.lock) { if (!f.blk && f.bl < 20) f.blk = 30; f.blk++; if (s.mode === 'ground') { aim(M, f, inp, 1); const m = sqrt(inp.x * inp.x + inp.z * inp.z), q = m > 1 ? 1 / m : 1; drive = { x: inp.x * q * G.blockWalk, z: inp.z * q * G.blockWalk }; } } else if (f.blk) { f.blk = 0; f.bl = 0; f.lock = 6; }
    if (f.buf === 'jump') { f.pass |= BTN.jump; f.buf = ''; } if (f.buf === 'dodge') { if (!s.cool && !f.tired && f.chi >= G.dodgeChi && s.mode !== 'ledge' && s.mode !== 'mantle' && (grounded || s.ad)) { f.pass |= BTN.dodge; f.buf = ''; f.blk = 0; drive = null; spend(M, f, G.dodgeChi); f.pass |= BTN.dodge; } else if (press & BTN.dodge && (f.tired || f.chi < G.dodgeChi)) say(M, 'no', f, { m: 'dodge' }); }
    if (press & BTN.slide) f.pass |= BTN.slide; pass = f.pass | (f.blk ? 0 : b & BTN.sprint); if (f.pass & BTN.jump) drive = null;
  }
  const c = drive ? 0 : 1; f.ox = s.x; f.oy = s.y; f.oz = s.z; walk(s, { x: inp.x * c, z: inp.z * c, b: live ? pass : 0, k, drive }, M.A); if (!(b & BTN.jump)) f.pass &= ~BTN.jump; if (!(b & BTN.dodge)) f.pass &= ~BTN.dodge;
}

/** Two bodies cannot share a place. */
function apart(M) {
  const [a, b] = M.f; if (!b || a.st === 'ko' || b.st === 'ko' || a.st === 'down' || b.st === 'down') return; const p = a.m, q = b.m; if (p.y > q.y + 1.5 || q.y > p.y + 1.5) return; for (const f of M.f) if (f.act && movesOf(M, f)[f.act].through && f.at > movesOf(M, f)[f.act].s) return;
  let x = q.x - p.x, z = q.z - p.z, l = sqrt(x * x + z * z); if (l >= 0.76) return; if (l < 1e-6) { x = a.m.fx; z = a.m.fz; l = 1; } const k = (0.76 - (l === 1 ? 0 : l)) / 2; for (const [s, w] of [[p, -1], [q, 1]]) { const ox = s.x, oz = s.z, c = {}; s.x += x / l * k * w; s.z += z / l * k * w; pushOut(M.A, s, R, H, 0.42, c); if (blocked(M.A, s.x, s.y, s.z, R, H, 0.43)) { s.x = ox; s.z = oz; } }
}

/** Closest distance between a segment and a standing body. Returns it less the body's thickness. */
function gap(x0, y0, z0, x1, y1, z1, s, tall) {
  const lo = s.y + 0.35, hi = s.y + (tall ? 1.55 : 0.75), ux = x1 - x0, uy = y1 - y0, uz = z1 - z0, vy = hi - lo, wx = x0 - s.x, wy = y0 - lo, wz = z0 - s.z, a = ux * ux + uy * uy + uz * uz, b = uy * vy, c = vy * vy, d = ux * wx + uy * wy + uz * wz, e = vy * wy, D = a * c - b * b; let p = D > 1e-9 ? (b * e - c * d) / D : 0; p = p < 0 ? 0 : p > 1 ? 1 : p; let q = (b * p + e) / c; q = q < 0 ? 0 : q > 1 ? 1 : q; if (a > 1e-9) { p = (b * q - d) / a; p = p < 0 ? 0 : p > 1 ? 1 : p; }
  const x = wx + ux * p, y = wy + uy * p - vy * q, z = wz + uz * p; return sqrt(x * x + y * y + z * z) - 0.34;
}
/** Where the striking hand or foot is, u from 0 to 1 through the active steps. */
export function strike(f, d, u, x, y, z) { const [a, b] = d.path, l = a[0] + (b[0] - a[0]) * u, h = a[1] + (b[1] - a[1]) * u, w = a[2] + (b[2] - a[2]) * u; return [x + f.az * l + f.ax * w, y + h, z - f.ax * l + f.az * w]; }
function melee(M, f, out) {
  if (!f.act || f.st) return; const d = movesOf(M, f)[f.act], t = f.at; if (t <= d.s || t > d.s + d.a) return; const o = M.f[1 - f.i]; if (!o || f.met & 1 && !d.shot) return; const s = f.m;
  if (d.beam) { if (t !== d.s + 1) return; const y = s.y + 1.3, n = cast(M.A, s.x, y, s.z, f.ax, 0, f.az, d.beam, 0); f.beam = n; say(M, 'beam', f, { n, ax: f.ax, az: f.az }); if (gap(s.x + f.ax * 0.4, y, s.z + f.az * 0.4, s.x + f.ax * n, y, s.z + f.az * n, o.m, o.m.mode !== 'slide') < d.rad) { f.met |= 1; out.push({ f, t: o, d, k: f.act, x: f.ax, z: f.az, px: o.m.x, py: y, pz: o.m.z }); } return; }
  if (!d.path || d.shot) return; const p = strike(f, d, (t - 1 - d.s) / d.a, f.ox, f.oy, f.oz), q = strike(f, d, (t - d.s) / d.a, s.x, s.y, s.z); if (gap(p[0], p[1], p[2], q[0], q[1], q[2], o.m, o.m.mode !== 'slide') >= d.rad * (f.strong ? 1.2 : 1) || !sees(M, s, o.m)) return;
  f.met |= 1; let x = o.m.x - s.x, z = o.m.z - s.z, l = sqrt(x * x + z * z); if (l < 0.2) { x = f.ax; z = f.az; l = 1; } const m = 0.35; x = f.ax * (1 - m) + x / l * m; z = f.az * (1 - m) + z / l * m; l = sqrt(x * x + z * z) || 1; out.push({ f, t: o, d, k: f.act, x: x / l, z: z / l, px: (q[0] + o.m.x) / 2, py: q[1], pz: (q[2] + o.m.z) / 2 });
}

function fire(M, f, d) {
  const S = M.D.shots[d.shot], g = f.strong && S.strong || {}, s = f.m, o = M.f[1 - f.i], y = s.y + S.y; let ax = f.ax, az = f.az, vy = 0; const smart = o && f.helped && o.st !== 'ko'; if (smart && S.home) { const x = o.m.x - s.x, z = o.m.z - s.z, l = sqrt(x * x + z * z), t = l / S.speed * M.D.all.lead; let u = x + o.m.vx * t, w = z + o.m.vz * t; const n = sqrt(u * u + w * w) || 1; u /= n; w /= n; if (l > 1.5 && l < 26 && ax * u + az * w > 0.9) { ax = u; az = w; } } if (o && !S.tall && !S.low) { const dx = o.m.x - s.x, dz = o.m.z - s.z, l = sqrt(dx * dx + dz * dz), c = (dx * ax + dz * az) / (l || 1); if (c > 0.97 && l > 1) { vy = (o.m.y - s.y) / l * S.speed; vy = max(-7, min(7, vy)); } }
  M.shots.push({ id: ++M.id, k: d.shot, own: f.i, by: f.i, m: f.act, x: s.x + ax * 0.55, y, z: s.z + az * 0.55, vx: ax * S.speed, vy, vz: az * S.speed, r: g.r || S.r, w: g.wide || S.wide, life: S.life, mass: S.mass + (f.strong ? 1 : 0), el: S.el, tall: S.tall || 0, home: smart ? S.home || 0 : 0, low: S.low || 0, kind: f.kind, strong: f.strong, met: 0 }); say(M, 'shot', f, { m: d.shot });
}
function fly(M, out) {
  const keep = []; for (const p of M.shots) {
    if (p.home && !p.dodged) { const o = M.f[1 - p.own], x = o.m.x - p.x, y = p.low ? 0 : o.m.y + 1.05 - p.y, z = o.m.z - p.z, n = sqrt(x * x + y * y + z * z), v = sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz); if (safeNow(o)) p.home = 0; else if (n > 0.5 && (x * p.vx + y * p.vy + z * p.vz) / (n * v) > 0.8) { const h = p.home * DT / n; p.vx += x * h; p.vy += y * h; p.vz += z * h; const q = v / sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz); p.vx *= q; p.vy *= q; p.vz *= q; } }
    const l = sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz), dx = p.vx / l, dy = p.vy / l, dz = p.vz / l, n = l * DT, room = p.tall ? n + 1 : cast(M.A, p.x, p.y, p.z, dx, dy, dz, n + p.r, 0), x0 = p.x, y0 = p.y, z0 = p.z; let gone = --p.life <= 0; const go = min(n, max(0, room - p.r * 0.5)); if (room < n + p.r * 0.5) gone = true; p.x += dx * go; p.y += dy * go; p.z += dz * go; const h = M.A.half + 1; if (p.x > h || p.x < -h || p.z > h || p.z < -h) gone = true;
    const o = M.f[1 - p.own]; if (o && !p.met) { const hl = sqrt(p.vx * p.vx + p.vz * p.vz) || 1, rx = p.vz / hl, rz = -p.vx / hl, parts = p.w ? 5 : 1; let hit = false; for (let i = 0; i < parts && !hit; i++) { const w = parts > 1 ? (i / 4 * 2 - 1) * p.w : 0, lead = p.w ? 0 : 0; hit = gap(x0 + rx * w, y0, z0 + rz * w, p.x + rx * w + lead, p.y, p.z + rz * w, o.m, o.m.mode !== 'slide') < p.r + (p.w && !p.tall ? 0.08 : 0); }
      if (hit && sees(M, { x: x0, y: y0 - 1.2, z: z0 }, o.m)) { if (safeNow(o)) { if (!p.dodged) { p.dodged = 1; say(M, 'evade', o); } } else { p.met = 1; out.push({ f: M.f[p.own], t: o, d: M.D.fighters[p.kind].moves[p.m], k: p.m, x: dx, z: dz, px: o.m.x - dx * 0.35, py: max(o.m.y + 0.5, min(o.m.y + 1.5, p.y)), pz: o.m.z - dz * 0.35, shot: p }); if (!p.tall) gone = true; } } }
    if (gone) M.ev.push({ k: 'burst', i: p.own, m: p.k, x: p.x, y: p.y, z: p.z }); else keep.push(p);
  }
  for (let i = 0; i < keep.length; i++) for (let j = i + 1; j < keep.length; j++) { const a = keep[i], b = keep[j]; if (a.own === b.own || a.dead || b.dead) continue; const x = a.x - b.x, y = a.y - b.y, z = a.z - b.z, r = a.r + b.r + max(a.w, b.w) * 0.7 + 0.15; if (x * x + y * y + z * z < r * r) { if (a.mass <= b.mass) a.dead = 1; if (b.mass <= a.mass) b.dead = 1; M.ev.push({ k: 'clash', i: a.own, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, steam: a.el !== b.el }); } }
  M.shots = keep.filter(p => !p.dead);
}

/** Stuns that take control away get shorter when repeated: half, a quarter, then nothing until 10 seconds pass. */
function control(M, f, n) { const k = f.dr === 0 ? 1 : f.dr === 1 ? 0.5 : f.dr === 2 ? 0.25 : 0; if (!f.dr) f.drt = M.D.all.drWindow * SEC; f.dr++; return Math.round(min(90, n * k)); }
function hurtState(M, f, st, n) { stopAct(M, f); f.hitn++; f.st = st; f.sn = n; f.blk = 0; f.pass = 0; const s = f.m; if (s.mode !== 'ground' && s.mode !== 'air') { s.mode = s.off === 0 && s.y < 0.01 ? 'ground' : 'air'; s.t = 0; } f.lt = 0; f.ln = 0; f.buf = ''; }
function stopAct(M, f) { if (f.act) { const d = movesOf(M, f)[f.act]; if (f.at <= d.s && isAbility(f.act) && f.act !== 'ult') f['c' + f.act] = 2 * SEC; f.act = ''; } }
function shove(M, f, x, z, m, plain) { const w = M.D.fighters[f.kind].weight, v = m * (plain ? 1 : 1 + (1 - f.hp / f.max) * 0.4) / w * (1 - KEEP) / DT; f.kx = x * v; f.kz = z * v; }
/** Takes health. 40% of it turns grey and can come back. */
function damage(M, by, f, n, ult) {
  if (f.st === 'ko' || n <= 0) return 0; const G = M.D.all, cap = f.max * (f.cu || ult ? G.comboCapUlt : G.comboCap), d = min(n, max(0, cap - f.cdmg)); if (ult) f.cu = 1; f.cdmg += d; const real = min(d, f.hp); f.hp -= real; f.grey = min(f.max - f.hp, f.grey + real * G.grey); f.calm = 0; f.ult = min(100, f.ult + real / G.ultTaken); if (by) { by.calm = 0; by.dealt += real; if (!ult) by.ult = min(100, by.ult + real / G.ultDealt); }
  if (f.hp <= 0.0001) { if (M.practice) { f.hp = 1; } else { f.hp = 0; stopAct(M, f); f.st = 'ko'; f.sn = 0; f.grey = 0; say(M, 'ko', f); } } return real;
}
function land(M, h, was) {
  const G = M.D.all, { f, t, d, k } = h, heavy = k === 'heavy', ult = k === 'ult', shot = h.shot, at = { x: h.px, y: h.py, z: h.pz, dx: h.x, dz: h.z, by: f.i, m: k, el: f.kind }; if (t.st === 'ko') return; if (was.safe) { M.ev.push({ k: 'evade', i: t.i, ...at }); return; }
  f.calm = t.calm = 0; const face = -(h.x * t.m.fx + h.z * t.m.fz), freeze = heavy ? 8 : ult ? 12 : 4;
  if (was.blk >= 3 && face >= G.blockCos && !ult) {
    if (was.blk < 3 + G.perfect) { t.chi = min(G.chi, t.chi + G.perfectChi); t.lock = 0; t.blk = 12; if (shot && !shot.tall) { M.shots.push({ ...shot, id: ++M.id, own: t.i, met: 0, dodged: 0, home: M.D.shots[shot.k].home || 0, vx: -shot.vx * 1.15, vy: 0, vz: -shot.vz * 1.15, life: M.D.shots[shot.k].life, x: h.px, z: h.pz }); } else if (!shot) { stopAct(M, f); hurtState(M, f, 'open', G.perfectOpen); shove(M, f, -h.x, -h.z, 0.5, 1); f.hs = t.hs = 8; } M.ev.push({ k: 'perfect', i: t.i, ...at }); return; }
    const cost = d.dmg / 3 + (d.guard || 0); t.guard -= cost; t.gw = G.guardWait * SEC; if (!shot) f.hs = heavy ? 6 : 3; t.hs = heavy ? 6 : 3; if (isAbility(k)) damage(M, f, t, d.dmg * G.abilityThrough, 0); if (t.st === 'ko') return; shove(M, t, h.x, h.z, heavy ? 1.2 : 0.35, 1); if (!shot) f.on = 1;
    if (t.guard <= 0) { t.guard = 0; hurtState(M, t, 'broken', control(M, t, G.guardOpen * SEC) || 12); M.ev.push({ k: 'break', i: t.i, ...at }); } else { t.sl = 10; M.ev.push({ k: 'block', i: t.i, ...at, heavy }); } return;
  }
  // it lands
  t.cn++; t.ct = 0; const less = max(G.comboLeast, 1 - max(0, t.cn - G.comboFree) * G.comboStep), real = damage(M, f, t, d.dmg * less, ult ? 1 : 0); if (!shot) { f.on = 1; f.hs = freeze; } t.hs = freeze; f.chi = min(G.chi, f.chi + (isLight(k) ? 3 : heavy ? 6 : 0));
  if (f.kind === 'water' || shot && shot.el === 'water') t.burn = 0; if (d.burn) { t.burn = d.burn[1] * SEC; t.burnRate = d.burn[0] / t.burn; t.slow = 0; } if (d.slow && !t.burn) { t.slow = d.slow[1] * SEC; t.slowBy = d.slow[0]; } M.ev.push({ k: 'hit', i: t.i, ...at, dmg: real, n: t.cn, heavy: heavy || ult || !!d.down, strong: k === 'l4' });
  if (t.st === 'ko') { t.kx = h.x * 5; t.kz = h.z * 5; t.m.vy = 4.5; if (t.m.mode !== 'air') { t.m.mode = 'air'; t.m.off = 99; } return; }
  const wet = f.kind === 'fire' && t.st === 'ice'; let n = d.stun, st = 'hit'; if (d.freeze) { n = control(M, t, d.freeze * SEC); st = n ? 'ice' : 'hit'; n = n || 14; } else if (d.down) { const c = control(M, t, 60); if (c >= 15) st = 'fly'; else n = min(n, 20); } if (wet) M.ev.push({ k: 'melt', i: t.i, ...at });
  hurtState(M, t, st, st === 'fly' ? 40 : n); if (st !== 'ice') shove(M, t, h.x, h.z, d.push * (f.strong ? 1.15 : 1)); else t.kx = t.kz = 0; if (st === 'fly') { t.m.vy = 5.2; t.m.mode = 'air'; t.m.off = 99; t.m.t = 0; } else if (t.m.mode === 'air' && t.m.y > 0.3) t.m.vy = max(t.m.vy, 2.4);
}

/** Health, chi and guard coming back, burning, the storm, and who won. */
function body(M) {
  const G = M.D.all, late = !M.practice && M.clock > G.round * SEC, u = late ? min(1, (M.clock - G.round * SEC) / (G.stormTime * SEC)) : 0; M.storm = late ? 31 - 27 * u : 0;
  for (const f of M.f) {
    if (f.st === 'ko') continue; if (f.hs) continue; if (f.st) f.ct = 0; else if (++f.ct > 12) { f.cn = 0; f.cdmg = 0; f.cu = 0; f.splat = 0; } if (f.drt && !--f.drt) f.dr = 0; if (f.sl) f.sl--;
    if (f.cw > 0) f.cw--; else if (f.chi < G.chi) f.chi = min(G.chi, f.chi + G.chiRate * DT); if (f.tired) f.tired--; if (f.gw > 0) f.gw--; else if (!f.blk && f.guard < G.guard) f.guard = min(G.guard, f.guard + G.guardRate * DT); if (f.blk) f.gw = max(f.gw, 1);
    if (f.grey > 0 && !late && f.calm > G.greyWait * SEC) { const h = min(f.grey, G.greyRate * DT); f.grey -= h; f.hp += h; } if (f.slow) f.slow--; if (f.burn) { f.burn--; if (f.m.y < 0.05 && M.A.zones.some(o => o.k === 'water' && (o.r ? (f.m.x - o.x) * (f.m.x - o.x) + (f.m.z - o.z) * (f.m.z - o.z) < o.r * o.r : f.m.x > o.x0 && f.m.x < o.x1 && f.m.z > o.z0 && f.m.z < o.z1))) f.burn = 0; else { f.hp = max(1, f.hp - f.burnRate); } }
    if (late && f.m.x * f.m.x + f.m.z * f.m.z > M.storm * M.storm) { f.hp -= (G.stormFrom + (G.stormTo - G.stormFrom) * u) * DT; f.calm = 0; if (f.hp <= 0) { f.hp = 0; stopAct(M, f); f.st = 'ko'; say(M, 'ko', f); } } if (M.practice && f.i && f.calm > 150 && f.hp < f.max) { f.hp = f.max; f.grey = 0; f.guard = G.guard; say(M, 'mend', f); }
  }
  const down = M.f.filter(f => f.st === 'ko'); if (!down.length || M.practice) return; M.phase = 'over'; M.pt = 0; let w = -2; if (down.length === 1) w = 1 - down[0].i; else if (M.redo) w = M.f[0].dealt >= M.f[1].dealt ? 0 : 1; M.last = w; if (w >= 0) { M.wins[w]++; if (M.wins[w] >= G.wins) M.winner = w; M.redo = 0; } else M.redo = 1; M.ev.push({ k: 'end', i: w, x: 0, y: 0, z: 0 });
}
