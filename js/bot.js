// A computer opponent. It only presses buttons, and it sees the other fighter a little late, as a person does.
import { HIT, movesOf, safeNow, reaches } from './rules/fight.js';
import { BTN } from './rules/move.js';
import { cast } from './rules/arena.js';
import { rng } from './math.js';
export const LEVELS = { easy: { name: 'Easy', late: 28, think: 26, block: 0.22, dodge: 0.10, chain: 0.45, skill: 0.25, rest: 50 }, normal: { name: 'Normal', late: 19, think: 15, block: 0.5, dodge: 0.32, chain: 0.8, skill: 0.55, rest: 22 }, hard: { name: 'Hard', late: 13, think: 9, block: 0.76, dodge: 0.58, chain: 0.97, skill: 0.85, rest: 8 } };

export function makeBot(level, seed = 7) {
  const L = LEVELS[level], r = rng(seed), seen = []; let plan = 'near', until = 0, side = 1, press = 0, pt = 0, hold = 0, ht = 0, answered = -1, wait = 0, hop = 0, kick = 0, avoid = 0, chained = -1, want = 8, on = -1, look = 0;
  const tap = (b, n = 3) => { press = b; pt = n; }, grip = (b, n) => { hold = b; ht = n; };
  /** Who to fight: the nearest one standing, but not a new one every moment. */
  function foe(M, i) {
    const f = M.f[i]; if (M.f.length === 2) return M.f[1 - i]; const was = M.f[on]; if (was && was.st !== 'ko' && was.team !== f.team && M.t < look) return was; let best = null, top = 1e9;
    for (const o of M.f) { if (o.team === f.team) continue; const l = Math.hypot(o.m.x - f.m.x, o.m.z - f.m.z) + (o.st === 'ko' ? 99 : 0) - (o === was ? 3 : 0); if (l < top) { top = l; best = o; } } if (best !== was) { seen.length = 0; on = best.i; } look = M.t + 90 + (r() * 90 | 0); return best;
  }
  return function think(M, i) {
    const f = M.f[i], o = foe(M, i), s = f.m, t = M.t; seen.push({ x: o.m.x, y: o.m.y, z: o.m.z, act: o.act, at: o.at, st: o.st, blk: o.blk, safe: safeNow(o), id: t - o.at }); while (seen.length > L.late) seen.shift(); const v = seen[0], dx = o.m.x - s.x, dz = o.m.z - s.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, D = movesOf(M, f), can = k => k === 'ult' ? f.ult >= 100 : !f.tired && f.chi >= D[k].chi && !(f['c' + k] > 0), high = o.m.y - s.y;
    if (M.phase !== 'fight') { press = hold = pt = ht = 0; return { x: 0, z: 0, b: 0, ax: ux, az: uz, help: 0.87 }; }
    // answer a blow that has been seen starting
    const danger = v.act && v.id !== answered && !f.act && !f.st, oD = movesOf(M, o)[v.act];
    if (danger && oD && v.at < oD.s + 4 && (oD.beam || oD.quake || v.act === 'heavy' || v.act === 'ult' || oD.down)) { answered = v.id; const k = r(); if (oD.quake) { if (l < oD.quake + 1.5 && k < L.dodge + 0.25) { wait = Math.max(1, oD.s - v.at - L.late - 9); hop = 1; } } else if ((v.act === 'heavy' || v.act === 'ult' || v.act === 'a2') && k < L.dodge + 0.15 && f.chi >= 20) { plan = 'side'; until = t + 16; side = r() < 0.5 ? 1 : -1; wait = Math.max(1, oD.s - v.at - L.late - 5); } else if (k < L.block && v.act !== 'ult') grip(HIT.block, Math.max(14, oD.s - v.at + 16)); }
    if (wait && !--wait) { if (hop) tap(BTN.jump, 20); else tap(BTN.dodge); hop = 0; } for (const p of M.shots) if (M.f[p.own].team !== f.team && !p.bot) { const px = s.x - p.x, pz = s.z - p.z, far = Math.hypot(px, pz), on = (px * p.vx + pz * p.vz) / (far * Math.hypot(p.vx, p.vz) || 1); if (far < Math.hypot(p.vx, p.vz) * (0.30 + L.skill * 0.12) && on > 0.9) { p.bot = 1; const k = r(); if (p.low) { if (k < L.block + 0.15) tap(BTN.jump, 16); continue; } if (k < L.dodge && f.chi >= 20) { plan = 'side'; until = t + 14; tap(BTN.dodge); } else if (k < L.dodge + L.block * 0.6) grip(HIT.block, 22); } }
    if (f.st === 'hit' && f.cn >= 3 && !f.cesc && f.chi >= 50 && r() < L.skill * 0.03) tap(BTN.dodge);
    // carry on a string
    if (f.act && f.at > D[f.act].s && f.act[0] === 'l' && f.act.length === 2 && chained !== t - f.at) { chained = t - f.at; if (r() < L.chain) { if (f.act === 'l4') { if (can('a1') && r() < L.skill) tap(HIT.a1); } else tap(o.blk && r() < 0.4 * L.skill + 0.1 ? HIT.heavy : HIT.light); } }
    if (!f.act && !f.st && !ht && t >= until) {
      const k = r(), clear = reaches(M, s, o.m), good = !(v.st === 'down' || v.st === 'rise'); until = t + L.think + (r() * L.think | 0); if (r() < 0.35) side = -side; if (f.kind === 'earth' && f.ult >= 100) want = 5; plan = !clear ? 'near' : l > want + 2.5 ? 'near' : l < want - 2.5 ? 'back' : r() < 0.72 ? 'side' : 'hold'; if (r() < 0.12) want = 6 + r() * 6;
      if (f.kind === 'water' && f.grey > 90 && (l > 9 || !clear || v.st === 'down') && can('a2') && r() < L.skill) { tap(HIT.a2); until = t + 60; }
      else if (f.kind === 'earth' && can('a2') && r() < L.skill * 0.5 && l > 4 && clear && (f.grey > 160 || v.act === 'a1' || v.act === 'a2' || k < 0.12)) { tap(HIT.a2); until = t + 34; if (r() < L.skill) kick = t + 45; }
      else if (kick && t >= kick) { kick = 0; if (l < 14) tap(HIT.heavy); }
      else if (!clear) { if (k > 0.95 && can('mv')) tap(HIT.mv); else if (M.walls.length && k < 0.25) tap(HIT.heavy); }
      else if (f.ult >= 100 && good && l < { fire: 18, water: 10, earth: 6.4, air: 11 }[f.kind] && (v.st || v.act || k < 0.2) && r() < L.skill) tap(HIT.ult);
      else if (good && l < 13.5) { if (k < 0.24 * L.skill && can('a1')) tap(HIT.a1, r() < 0.3 ? 30 : 3); else if (k < 0.38 * L.skill && (f.kind === 'fire' || f.kind === 'air' && l < 11) && can('a2')) tap(HIT.a2, r() < 0.2 ? 30 : 3); else if (k < 0.66 && !(o.lull > 12 && r() < L.skill)) { tap(HIT.light); until = t + 14 + (r() * L.rest | 0); } else if (k < (v.blk > 10 || v.act ? 0.92 : 0.76)) tap(HIT.heavy); else if (k > 0.97 && can('mv')) tap(HIT.mv); }
      else if (k > 0.9 && can('mv')) tap(HIT.mv); if (r() < 0.05 * L.skill && s.mode === 'ground') tap(BTN.jump, 14);
    }
    if (f.st === 'rise' || (f.st === 'hit' && f.sn < 3)) { if (r() < L.block * 0.5) grip(HIT.block, 22); }
    // where to walk: straight there, or round whatever is in the way
    let x = ux, z = uz; if (plan === 'back') { x = -ux * 0.9 + uz * side * 0.4; z = -uz * 0.9 - ux * side * 0.4; } else if (plan === 'side') { x = uz * side * 0.95 + ux * 0.2; z = -ux * side * 0.95 + uz * 0.2; } else if (plan === 'hold' || l < 1.25) x = z = 0;
    if (M.storm && Math.hypot(s.x, s.z) > M.storm - 3) { const c = Math.hypot(s.x, s.z) || 1; x = -s.x / c; z = -s.z / c; }
    if (x || z) { const open = (a, b, n) => cast(M.A, s.x, s.y + 0.6, s.z, a, 0, b, n, 0.38) >= n - 0.01 && Math.abs(s.x + a * n) < M.A.half - 0.5 && Math.abs(s.z + b * n) < M.A.half - 0.5, m = Math.hypot(x, z); x /= m; z /= m; const n = Math.min(2.4, plan === 'near' ? Math.max(0.5, l - 0.6) : 2.4); if (!open(x, z, n)) { if (!avoid) avoid = r() < 0.5 ? 1 : -1; let ok = 0; for (const q of [avoid, -avoid]) { for (const a of [0.5, 0.9, 1.3, 1.7, 2.2]) { const c = Math.cos(a * q), w = Math.sin(a * q), X = x * c - z * w, Z = x * w + z * c; if (open(X, Z, 1.6)) { x = X; z = Z; ok = 1; avoid = q; break; } } if (ok) break; } } else if (avoid && r() < 0.05) avoid = 0; }
    if (high > 0.9 && l < 3.5 && s.mode === 'ground' && r() < 0.12) tap(BTN.jump, 12); if (s.mode === 'ledge') { x = -s.wx; z = -s.wz; }
    let b = 0; if (pt) { pt--; b |= press; } if (ht) { ht--; b |= hold; } if (plan === 'near' && l > 12) b |= BTN.sprint; const q = a => Math.round(a * 127) / 127; return { x: q(x), z: q(z), b, ax: ux, az: uz, help: 0.87 };
  };
}
