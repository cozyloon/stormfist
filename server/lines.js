// Joins the rooms and the queue to real connections. A line is { send(data), close(code, why), seat }, whatever the server runs on.
import { makeRoom } from './room.js';
import { makeQueue } from './queue.js';
import { stamp } from '../js/rules/wire.js';
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', TICK = 50, MOST = 140;
const pick = (n, bytes) => Array.from(bytes(n), b => LETTERS[b % LETTERS.length]).join(''); // 31 letters: close enough to even for a room code
export const makeCode = bytes => pick(6, bytes), makeToken = bytes => Array.from(bytes(16), b => b.toString(16).padStart(2, '0')).join('');
const parse = s => { try { const m = JSON.parse(s); return m && typeof m === 'object' ? m : null; } catch { return null; } }, put = (l, m) => { try { l.send(m instanceof ArrayBuffer ? m : JSON.stringify(m)); } catch { /* it has just closed */ } };
/** Nobody has a reason to send more than this in a second. */
const flood = (l, now) => { if (now - (l.from || 0) > 1000) { l.from = now; l.n = 0; } return ++l.n > MOST; };

export function hostRoom({ data, D, now, random, save, wipe, saved = null, lines = [], log = () => {} }) {
  const seats = [null, null]; for (const l of lines) if (l.seat >= 0) seats[l.seat] = l; let timer = null, room = make(saved, seats.map((l, i) => (l ? i : -1)).filter(i => i >= 0));
  function make(s, live) { return makeRoom({ data, D, now, random, saved: s, live, on: { send: (i, m) => seats[i] && put(seats[i], m), shut: (i, why) => { const l = seats[i]; seats[i] = null; if (l) { l.seat = -1; l.close(1000, why); } }, keep: save, over: log } }); }
  if (saved) room.broken();
  function beat() { if (room.busy && !timer) timer = setInterval(() => { room.tick(); rest(); }, TICK); }
  function rest() { if (timer && !room.busy) { clearInterval(timer); timer = null; } if (room.dead) { wipe(); room = make(null, []); } }
  beat();
  return {
    get room() { return room; }, open: (code, kind, tokens) => { if (room.dead) room = make(null, []); const ok = room.open(code, kind, tokens); beat(); return ok; },
    message(l, d) {
      if (flood(l, now())) { l.close(1008, 'flood'); return; }
      if (typeof d !== 'string') { if (l.seat >= 0 && d.byteLength <= 1200) room.input(l.seat, d); return; } if (d.length > 600) return; const m = parse(d); if (!m) return;
      if (!(l.seat >= 0)) { if (m.t !== 'hi') return; const s = room.join(m); if (typeof s !== 'number') { put(l, { t: 'bye', why: s }); l.close(1000, s); return; } seats[s] = l; l.seat = s; if (l.mark) l.mark(s); room.greet(s); } else room.text(l.seat, m); beat();
    },
    closed(l) { const s = l.seat; if (s >= 0 && seats[s] === l) { seats[s] = null; l.seat = -1; room.drop(s); beat(); rest(); } },
  };
}

/** make(code, tokens) opens a room somewhere and answers true, or false when that code is taken. */
export function hostQueue({ D, now, bytes, make, lines = [] }) {
  const at = new Map(), ids = new Map(); let n = 0; const q = makeQueue({ version: stamp(D), now, code: () => makeCode(bytes), token: () => makeToken(bytes), on: { send: (id, m) => at.get(id) && put(at.get(id), m), shut: id => { const l = at.get(id); at.delete(id); if (l) { ids.delete(l); l.close(1000, 'found'); } }, room: async (c, T) => { if (!await make(c, T)) throw new Error('taken'); } } });
  const add = (l, who) => { const id = ++n; ids.set(l, id); at.set(id, l); return id; }; for (const l of lines) if (l.who) q.wait.set(add(l), l.who);
  return {
    get size() { return q.size; }, async message(l, d) { if (flood(l, now()) || typeof d !== 'string' || d.length > 600) return; const m = parse(d); if (!m || m.t !== 'hi' || ids.has(l)) return; const id = add(l), no = q.join(id, m); if (no) { put(l, { t: 'bye', why: no }); this.closed(l); l.close(1000, no); return; } if (l.keep) l.keep(q.wait.get(id)); await q.pair(); },
    closed(l) { const id = ids.get(l); if (id) { ids.delete(l); at.delete(id); q.drop(id); } },
  };
}
