// The fight as one player sees it online. Your own buttons count at once. What the others do is guessed until the server says,
// and when a guess was wrong the fight goes back to the last agreed step and is played again from there, all before the next picture.
import { stepFight } from './rules/fight.js';
import { clone, round, same, mark, thaw, NONE } from './rules/wire.js';

/** Things that are only shown once the server agrees: taking back a knockout would look silly. */
const SURE = new Set(['ko', 'end', 'round']), NEAR = 12;

export function makeRollback(M0, me) {
  let sure = M0, now = clone(M0), before = clone(M0); // sure: every button in it is final. now: what is on the screen. before: one step earlier.
  const n = M0.f.length, ALL = M0.f.map((f, i) => i), each = f => ALL.map(f), real = each(() => new Map()), sent = new Map(), used = new Map(); let dirty = false, out = [], heard = [], rewinds = 0, steps = 0, deepest = 0, last = each(() => NONE);
  const evBits = M => { for (const f of M.f) for (let b = 1; b <= f.m.ev; b <<= 1) if (f.m.ev & b) M.ev.push({ k: '_', i: f.i, m: b, x: f.m.x, y: f.m.y, z: f.m.z }); };
  /** Shows every happening once, however often its step is played again. live: it belongs to the fight as it is told now. done: the server agrees. */
  function tell(M, final) {
    evBits(M); for (const e of M.ev) {
      if (SURE.has(e.k)) { if (final) out.push(e); continue; } const key = e.k + e.i + (e.m || '') + (e.by ?? ''); let best = null;
      for (const h of heard) if (h.key === key && !h.done && (final || !h.live)) { const d = Math.abs(h.t - M.t); if (d <= NEAR && (!best || d < Math.abs(best.t - M.t))) best = h; }
      if (best) { best.live = true; best.t = M.t; best.done = final; } else { heard.push({ key, t: M.t, live: true, done: final }); out.push(e); }
    }
  }
  const guess = i => last[i];
  function play(M, t, final) { const ins = each(i => real[i].get(t) || (i === me ? sent.get(t) || NONE : guess(i))); if (!final) used.set(t, ins); stepFight(M, ins); steps++; tell(M, final); }
  const shift = each(() => ({ x: 0, y: 0, z: 0 }));
  const R = {
    me, /** How far a corrected guess moved each fighter since this was last emptied, so that the picture can glide there. */ shift, get M() { return now; }, get was() { return before; }, get sure() { return sure.t; }, get t() { return now.t; }, get stats() { return { rewinds, steps, deepest }; },
    /** Final buttons from the server. */
    confirm(who, t0, list) { if (!(who < n)) return; list.forEach((inp, k) => { const t = t0 + k; if (t < sure.t || real[who].has(t)) return; real[who].set(t, inp); last[who] = inp; const u = used.get(t); if (u && !same(u[who], inp)) dirty = true; }); },
    /** Plays forward to a step. read(t) gives this player's buttons for a step that has not been played yet. Returns the new buttons, to send, and the step of the first. */
    advance(target, read) {
      const fresh = []; let from = target;
      while (real.every(m => m.has(sure.t))) { const t = sure.t; play(sure, t, true); for (const m of real) m.delete(t); sent.delete(t); used.delete(t); }
      if (sure.t > now.t) dirty = true;
      if (dirty) { rewinds++; deepest = Math.max(deepest, now.t - sure.t); for (const h of heard) if (!h.done) h.live = false; const end = Math.max(now.t, sure.t), seen = now.t === end ? now : null; now = clone(sure); before = clone(sure); while (now.t < end) { if (now.t === end - 1) before = clone(now); play(now, now.t, false); } dirty = false; if (seen && seen.round === now.round) now.f.forEach((f, i) => { const o = seen.f[i].m, s = shift[i]; s.x += o.x - f.m.x; s.y += o.y - f.m.y; s.z += o.z - f.m.z; }); }
      while (now.t < target) { const t = now.t; if (!sent.has(t)) { const i = round(read(t)); sent.set(t, i); if (!fresh.length) from = t; fresh.push(i); } before = clone(now); play(now, t, false); }
      if (heard.length > 80) heard = heard.filter(h => h.t > sure.t - 40); return { from, list: fresh };
    },
    /** Everything new to show since the last call, oldest first. */
    events() { const e = out; out = []; return e; },
    /** What this side's agreed fight looks like, for the server to compare. */
    mark() { return [sure.t, mark(sure)]; },
    /** Start again from the server's own copy. mine: the buttons already sent still count. */
    reset(text, A, D, mine = false) { sure = thaw(text, A, D); now = clone(sure); before = clone(sure); for (const m of [...real, used]) m.clear(); if (!mine) sent.clear(); dirty = false; for (const h of heard) h.live = false; last = each(() => NONE); },
    /** Drops what was guessed and stands still at a step, while the match waits for somebody. */
    hold() { for (const m of [sent, used]) m.clear(); now = clone(sure); before = clone(sure); dirty = false; },
  };
  return R;
}
