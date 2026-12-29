// Joins the rooms and the queue to real connections. A line is { send(data), close(code, why), seat }, whatever the server runs on.
import { makeRoom } from './room.js';
import { makeQueue, makeBoard } from './queue.js';
import { stamp } from '../js/rules/wire.js';
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', TICK = 50, MOST = 140;
const pick = (n, bytes) => Array.from(bytes(n), b => LETTERS[b % LETTERS.length]).join(''); // 31 letters: close enough to even for a room code
export const makeCode = bytes => pick(6, bytes), makeToken = bytes => Array.from(bytes(16), b => b.toString(16).padStart(2, '0')).join('');
const parse = s => { try { const m = JSON.parse(s); return m && typeof m === 'object' ? m : null; } catch { return null; } }, put = (l, m) => { try { l.send(m instanceof ArrayBuffer ? m : JSON.stringify(m)); } catch { /* it has just closed */ } };
/** Nobody has a reason to send more than this in a second. */
const flood = (l, now) => { if (now - (l.from || 0) > 1000) { l.from = now; l.n = 0; } return ++l.n > MOST; };

export function hostRoom({ data, D, now, random, save, wipe, saved = null, lines = [], log = () => {}, score = null, worn = null }) {
  let seats = [null, null]; for (const l of lines) if (l.seat >= 0) seats[l.seat] = l; let timer = null, room = make(saved, seats.reduce((L, l, i) => (l ? [...L, i] : L), []));
  function make(s, live) { return makeRoom({ data, D, now, random, saved: s, live, on: { send: (i, m) => seats[i] && put(seats[i], m), shut: (i, why) => { const l = seats[i]; seats[i] = null; if (l) { l.seat = -1; l.close(1000, why); } }, order: L => { seats = L.map(o => (o < 0 ? null : seats[o] || null)); seats.forEach((l, i) => { if (l && l.seat !== i) { l.seat = i; if (l.mark) l.mark(i); } }); }, keep: save, over: r => { log(r); if (score && r.who) Promise.resolve(score(r)).then(S => { if (S) S.forEach((s, i) => seats[i] && put(seats[i], { t: 'score', ...s })); }).catch(e => console.log('score', String(e))); } } }); }
  if (saved) room.broken();
  function beat() { if (room.busy && !timer) timer = setInterval(() => { room.tick(); rest(); }, TICK); }
  function rest() { if (timer && !room.busy) { clearInterval(timer); timer = null; } if (room.dead) { wipe(); room = make(null, []); } }
  beat();
  /** Looks up what a player's fighters wear, so that everybody in the match sees it. */
  function dress(l) { const s = room.state.seats[l.seat], id = s && ((room.state.ids || [])[l.seat] || s.id); if (worn && id) Promise.resolve(worn(id)).then(w => { if (seats[l.seat] === l) room.dress(l.seat, w); }).catch(() => {}); }
  return {
    get room() { return room; }, open: (code, kind, tokens, o) => { if (room.dead) room = make(null, []); const ok = room.open(code, kind, tokens, o); beat(); return ok; },
    message(l, d) {
      if (flood(l, now())) { l.close(1008, 'flood'); return; }
      if (typeof d !== 'string') { if (l.seat >= 0 && d.byteLength <= 1200) room.input(l.seat, d); return; } if (d.length > (d.startsWith('{"t":"voice"') ? 6000 : 600)) return; const m = parse(d); if (!m) return;
      if (!(l.seat >= 0)) { if (m.t !== 'hi') return; const s = room.join(m); if (typeof s !== 'number') { put(l, { t: 'bye', why: s }); l.close(1000, s); return; } seats[s] = l; l.seat = s; if (l.mark) l.mark(s); room.greet(s); dress(l); } else { if (m.t === 'lock') dress(l); room.text(l.seat, m); } beat();
    },
    closed(l) { const s = l.seat; if (s >= 0 && seats[s] === l) { seats[s] = null; l.seat = -1; room.drop(s); beat(); rest(); } },
  };
}

/** Find match, and the list of players who look for a teammate. make(code, tokens) opens a room somewhere and answers true, or false when that code is taken. */
export function hostQueue({ D, now, bytes, make, gate = async () => ({ why: 'rankid' }), skill = async () => 1000, later = () => {}, arenas = ['temple'], lines = [] }) {
  const at = new Map(), ids = new Map(); let n = 0; const send = (id, m) => at.get(id) && put(at.get(id), m), board = makeBoard({ version: stamp(D), now, on: { send } }), q = makeQueue({ version: stamp(D), now, arenas, code: () => makeCode(bytes), token: () => makeToken(bytes), on: { later, send, shut: id => { const l = at.get(id); at.delete(id); if (l) { ids.delete(l); l.close(1000, 'found'); } }, room: async (c, T, o) => { if (!await make(c, T, { ...o, arena: o.ground || arenas[bytes(1)[0] % arenas.length] })) throw new Error('taken'); } } });
  const add = (l, who) => { const id = ++n; ids.set(l, id); at.set(id, l); return id; }; for (const l of lines) if (l.who) (l.who.board ? board.at : q.wait).set(add(l), l.who);
  return {
    get size() { return q.size; }, async message(l, d) { if (flood(l, now()) || typeof d !== 'string' || d.length > 600) return; const m = parse(d); if (!m) return; if (ids.has(l)) { if (m.t === 'post') { const p = board.post(ids.get(l), m); if (p && l.keep) l.keep({ ...p, board: 1 }); } return; } if (m.t !== 'hi') return; let rank = null, level; if (!m.board) { if (l.asked) return; l.asked = true; const side = m.mode === 2 ? 2 : 1; [rank, level] = await Promise.all([m.ranked ? gate(m.id, side) : null, skill(m.id, side)]); if (l.gone) return; } if (rank) { if (rank.why) { put(l, { t: 'bye', why: rank.why, n: rank.n }); l.close(1000, rank.why); return; } } const id = add(l), no = (m.board ? board : q).join(id, m, rank, level); if (no) { put(l, { t: 'bye', why: no }); this.closed(l); l.close(1000, no); return; } if (m.board) { if (l.keep) l.keep({ ...board.at.get(id), board: 1 }); return; } if (l.keep) l.keep(q.wait.get(id)); await q.pair(); },
    /** Looks again whether some who wait suit each other by now. */
    again: () => q.pair(),
    closed(l) { l.gone = true; const id = ids.get(l); if (id) { ids.delete(l); at.delete(id); q.drop(id); board.drop(id); } },
  };
}
