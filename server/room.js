// One match: who is in it, choosing fighters, the fight itself, and what happens when somebody drops out.
// It decides everything. Players only send which buttons they hold. Nothing here knows about Cloudflare, so it can be tested anywhere.
import { makeArena } from '../js/rules/arena.js';
import { makeFight, stepFight } from '../js/rules/fight.js';
import { makeBot, LEVELS } from '../js/bot.js';
import { round, packInputs, unpackInputs, freeze, mark, stamp, GRACE, AHEAD, NONE } from '../js/rules/wire.js';

// Seats 0 and 2 are one team, 1 and 3 the other. A room of the kind "team" is not a match: two people meet in it before they search together.
export const KINDS = ['fire', 'water', 'earth', 'air'], PICK = 20000, SHOW = 3200, AWAY = 20000, QUIET = 2000, OLD = 90000, STAY = 90000;
export const cleanName = n => String(n ?? '').normalize('NFKC').replace(/[^\p{L}\p{M}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Guest';
const robot = level => ({ name: 'Bot, ' + LEVELS[level].name.toLowerCase(), dev: 'bot', bot: level, on: true, ready: true, token: '' }), seatOf = (m, i, n) => { const j = m.seat === undefined ? 1 - i : m.seat; return Number.isInteger(j) && j >= 0 && j < n && j !== i ? j : -1; };
const HOLD = 15; // steps for which the last buttons are repeated when nothing arrives

/** on.send(seat, message) sends an object or an ArrayBuffer. on.shut(seat, why) closes a line. on.order(list) says who sits where now. on.keep(state) stores what must survive a restart. on.over(result) is told how the match went. */
export function makeRoom({ data, D, now, random, on, saved = null, live = [] }) {
  const VERSION = stamp(D); let R = saved || { code: '', kind: 'custom', arena: 'temple', host: 0, seats: [null, null], opened: false }, phase = 'room', until = 0, M = null, t0 = 0, bots = [], held = null, marks = new Map(), result = null, fixes = 0, born = now(), doneAt = 0;
  R.seats.forEach((s, i) => { if (s && !s.bot && !live.includes(i)) { s.on = false; s.ready = false; s.off = now(); } });
  const all_ = v => R.seats.map(() => v), team = i => i % 2, full = L => L.every(Boolean); let kinds = all_(null), eyes = all_(null), next = all_(0), last = all_(NONE), miss = all_(0), carry = all_(0), left = all_(AWAY), heardAt = all_(0), again = all_(false), late = all_(0), queue = R.seats.map(() => []);
  const people = () => R.seats.map((s, i) => (s && !s.bot ? i : -1)).filter(i => i >= 0), keep = () => on.keep && on.keep(R);
  const say = (i, m) => { const s = R.seats[i]; if (s && s.on && !s.bot) on.send(i, m); }, all = m => people().forEach(i => say(i, m));
  const seen = (i, j) => (phase === 'show' || phase === 'fight' || phase === 'pick' && team(j) === team(i) ? kinds[j] : null);
  const view = i => ({ t: 'room', code: R.code, kind: R.kind, side: R.seats.length / 2, arena: R.arena, you: i, search: !!R.search, host: R.host, ranked: !!R.ranked, phase, left: phase === 'pick' ? Math.max(0, until - now()) : 0, seats: R.seats.map((s, j) => s && { name: s.name, dev: s.dev, bot: s.bot || null, on: s.on, ready: s.ready, locked: !!kinds[j], again: !!again[j], busy: !!s.busy, rank: R.ranks ? R.ranks[j] : null, kind: seen(i, j), wear: s.wear && s.wear[seen(i, j)] || null, eye: phase === 'pick' && j !== i && team(j) === team(i) ? eyes[j] : null }) });
  const show = () => people().forEach(i => say(i, view(i)));
  const step = () => (now() - t0) * 60 / 1000 | 0;

  /** Everybody chooses at the same time. Teammates see each other's choice; the other side's stays hidden until all have locked in. */
  function pick() { phase = 'pick'; kinds = all_(null); eyes = R.seats.map(s => (s && !s.bot && s.kind) || null); again = all_(false); result = null; until = now() + PICK; R.seats.forEach((s, i) => { if (s && s.bot && !waits(i)) kinds[i] = free(i); if (s) s.ready = false; }); show(); }
  /** No character twice in one team. A bot leaves the first choice to the person it plays with. */
  const mate = i => (R.seats.length > 2 ? (i + 2) % 4 : -1), taken = (i, k) => mate(i) >= 0 && kinds[mate(i)] === k, waits = i => { const m = R.seats[mate(i)]; return !!m && !m.bot && !kinds[mate(i)]; };
  const free = i => { const L = KINDS.filter(k => !taken(i, k)), other = L.filter(k => !kinds.includes(k)), P = R.seats[i] && R.seats[i].bot && other.length ? other : L; return P[random() * P.length | 0]; };
  function choose(i, k) { kinds[i] = k; const m = mate(i); if (m >= 0 && R.seats[m] && R.seats[m].bot && !kinds[m]) kinds[m] = free(m); }
  function reveal() { phase = 'show'; until = now() + SHOW; show(); }
  function begin() {
    const A = makeArena(data, R.arena, R.seats.length / 2); M = makeFight(A, D, kinds); phase = 'fight'; t0 = now() + 400; next = all_(0); last = all_(NONE); miss = all_(0); carry = all_(0); late = all_(0); left = all_(AWAY); held = null; marks = new Map(); queue = R.seats.map(() => []); heardAt = all_(t0); R.running = true; keep(); bots = []; R.seats.forEach((s, i) => { if (s && s.bot) bots.push({ i, think: makeBot(s.bot, random() * 1e9 | 0) }); }); show(); all({ t: 'go', at: t0, now: now(), kinds });
  }
  /** Buttons become final here, once, for everybody. */
  function decide(i, list) { const from = next[i]; for (const inp of list) { queue[i].push(inp); last[i] = inp; } next[i] += list.length; const buf = packInputs(i, from, list); all(buf); }
  function run() {
    while (M && phase === 'fight') {
      for (const b of bots) if (!queue[b.i].length) decide(b.i, [round(b.think(M, b.i))]);
      if (!queue.every(q => q.length)) break; stepFight(M, queue.map(q => q.shift())); if (M.t % 60 === 0) { marks.set(M.t, mark(M)); if (marks.size > 30) marks.delete(marks.keys().next().value); }
      if (M.winner >= 0 && M.pt > 180) finish(M.winner, 'fought');
    }
  }
  /** Nothing has come from a player for a while: go on without them for the steps that are too old to wait for. */
  function fill() { const edge = step() - GRACE; for (const i of people()) { if (next[i] >= edge) continue; const list = []; while (next[i] + list.length < edge && list.length < 120) { miss[i]++; const q = miss[i] <= HOLD ? last[i] : NONE; list.push(carry[i] ? { ...q, b: q.b | carry[i] } : q); carry[i] = 0; } decide(i, list); } run(); }
  /** w: the team that won. */
  function finish(w, why, quit = -1) {
    if (phase !== 'fight') return; phase = 'done'; doneAt = now(); R.running = false; keep(); result = { t: 'end', winner: w, why, wins: M.wins, secs: Math.round(M.t / 60), hp: M.f.map(f => Math.round(f.hp)), dealt: M.f.map(f => Math.round(f.all || 0)), best: M.f.map(f => f.best || 0), kinds }; M = null; queue = []; bots = []; held = null; again = all_(false); R.seats.forEach((s, i) => { if (s && s.bot) again[i] = true; }); all(result); if (on.over) on.over({ ...result, arena: R.arena, fixes, late, names: R.seats.map(s => s && s.name), who: R.kind === 'random' ? R.ids || R.seats.map(s => s && s.id) : null, ranked: !!R.ranked, left: quit }); show();
  }
  /** The fight stops for everybody while somebody is gone. Each player has 20 seconds of this in a match. */
  function wait(i) { if (held) return; fill0(); if (!M) return; held = { i, from: now(), t: M.t }; all({ t: 'hold', who: i, left: left[i], step: M.t }); }
  function fill0() { run(); if (!M) return; queue = R.seats.map(() => []); next = all_(M.t); carry = all_(0); miss = all_(0); }
  function goOn() { left[held.i] = Math.max(0, left[held.i] - (now() - held.from)); held = null; last = all_(NONE); const lead = 1500; heardAt = all_(now() + lead); t0 = now() + lead - M.t * 1000 / 60; all({ t: 'go', at: t0, now: now(), kinds, state: freeze(M), again: true }); }
  function toRoom() { phase = 'room'; result = null; kinds = all_(null); R.seats.forEach((x, j) => { if (x && !x.bot) x.ready = j === R.host; }); show(); }
  function gone(i, why) {
    const s = R.seats[i]; if (!s) return; if (phase === 'fight') finish(1 - team(i), why === 'away' ? 'away' : 'left', i); if (R.kind === 'team') halt(i);
    R.seats[i] = null; const rest = people(); if (R.kind === 'random') { if (phase === 'pick' || phase === 'show') { rest.forEach(j => { say(j, { t: 'bye', why: 'left', front: true, mate: team(j) === team(i) }); on.shut(j, 'left'); }); R.seats = all_(null); phase = 'shut'; } else show(); }
    else { if (phase !== 'done') phase = 'room'; if (R.host === i && rest.length) R.host = rest[0]; if (R.seats[R.host] && R.kind === 'custom') R.seats[R.host].ready = true; kinds = all_(null); again = all_(false); if (phase === 'done') phase = 'room'; show(); } keep();
  }

  // --- a team that has not found a match yet ---
  /** Both ready: they get the same secret, and each takes it to the queue. */
  function seek() { if (R.kind !== 'team' || R.search || !R.seats.every(s => s && s.on && s.ready && !s.busy)) return; R.search = Array.from({ length: 32 }, () => (random() * 16 | 0).toString(16)).join(''); keep(); all({ t: 'search', party: R.search, ranked: R.seats.every(s => s.ranked) }); show(); }
  /** One of them stops: the other must not wait in the queue alone. */
  function halt(i) { if (!R.search) return; R.search = ''; R.seats.forEach((s, j) => { if (s) s.ready = false; if (j !== i) say(j, { t: 'stop' }); }); keep(); }
  /** L[new seat] = old seat, or -1. */
  function reseat(L) { R.seats = L.map(o => (o < 0 ? null : R.seats[o])); R.host = Math.max(0, L.indexOf(R.host)); kinds = all_(null); again = all_(false); if (on.order) on.order(L); keep(); show(); }

  return {
    get phase() { return phase; }, get M() { return M; }, get state() { return R; }, get fixes() { return fixes; }, version: VERSION,
    /** Does the room need regular ticks now? If not, it may sleep and costs nothing. */
    get busy() { return phase === 'pick' || phase === 'show' || phase === 'fight' || R.kind === 'random' && phase === 'room' && R.opened || phase === 'done' && people().length > 0 || people().some(i => !R.seats[i].on); },
    /** Nobody is left: everything about this room can be thrown away. */
    get dead() { return R.opened && !people().length && phase !== 'fight' && !(R.kind === 'random' && phase === 'room') && now() - born > 15000; },
    /** The server restarted in the middle of a match. It cannot go on, and nobody loses. */
    broken() { if (!R.running && R.kind !== 'random') return; R.running = false; all({ t: 'bye', why: 'server' }); people().forEach(j => on.shut(j, 'server')); R.seats = all_(null); phase = 'shut'; keep(); },
    open(code, kind, tokens = null, o = {}) { if (R.opened) return false; R.code = code; R.kind = kind; R.opened = true; R.tokens = tokens; if (o.arena) R.arena = o.arena; if (o.ids) R.ids = o.ids; if (o.ranked) { R.ranked = true; R.ranks = o.ranks; } if (tokens && tokens.length > 2) { R.seats = tokens.map(() => null); kinds = all_(null); } keep(); return true; },
    /** A new line. Returns the seat, or a reason why not. */
    join(m) {
      if (!R.opened) return 'none'; if (m.v !== VERSION) return 'old'; if ((m.want === 'team' || m.want === 'custom') && R.kind !== 'random' && m.want !== R.kind) return R.kind === 'team' ? 'isteam' : 'iscustom'; const back = m.token ? R.seats.findIndex(s => s && s.token === m.token) : -1;
      if (back >= 0) { const s = R.seats[back]; const was = s.on; s.on = true; heardAt[back] = now(); if (was) on.shut(back, 'twice'); return back; }
      if (phase !== 'room') return 'busy'; let i = R.kind === 'random' ? (R.tokens || []).indexOf(m.token) : R.seats.indexOf(null) >= 0 ? R.seats.indexOf(null) : R.seats.findIndex(s => s.bot); if (i < 0) return R.kind === 'random' ? 'none' : 'full'; if (R.seats[i] && !R.seats[i].bot) return 'full'; if (typeof m.token !== 'string' || m.token.length < 16 || m.token.length > 64) return 'none';
      R.seats[i] = { name: cleanName(m.name), dev: m.dev === 'touch' ? 'touch' : m.dev === 'pad' ? 'pad' : 'keys', token: m.token, id: typeof m.id === 'string' ? m.id.slice(0, 32) : '', on: true, ready: false }; if (R.kind === 'custom') { if (!R.seats[R.host] || R.seats[R.host].bot) R.host = i; R.seats[R.host].ready = true; } keep(); return i;
    },
    /** What the fighters of a player wear: only looks. */
    dress(i, w) { const s = R.seats[i]; if (!s || s.bot || JSON.stringify(s.wear || {}) === JSON.stringify(w)) return; s.wear = w; keep(); show(); },
    /** Called once the new line is in place, so the first message can go out. */
    greet(i) { say(i, view(i)); if (R.kind === 'random' && phase === 'room' && R.seats.every(s => s && s.on)) pick(); else show(); if (phase === 'fight') { if (held && held.i === i) goOn(); else if (!held) { wait(i); if (M) goOn(); } else { say(i, { t: 'go', at: 0, now: now(), kinds, state: freeze(M), again: true }); say(i, { t: 'hold', who: held.i, left: left[held.i] - (now() - held.from), step: M.t }); } } else if (phase === 'done' && result) say(i, result); },
    drop(i) { const s = R.seats[i]; if (!s || !s.on) return; s.on = false; s.off = now(); if (R.kind === 'team') { s.ready = false; halt(i); } if (phase === 'fight') { if (left[i] <= 0) gone(i, 'away'); else wait(i); } else if (phase === 'done' && R.kind === 'random') gone(i, 'left'); else show(); },
    text(i, m) {
      const s = R.seats[i], host = R.kind === 'custom' && i === R.host; if (!s || !m || typeof m !== 'object') return; switch (m.t) {
        case 'ping': say(i, { t: 'pong', c: +m.c || 0, s: now() }); break;
        case 'here': heardAt[i] = now(); break; // back at the game after a pause
        case 'voice': if (m.d && typeof m.d === 'object') people().forEach(j => { if (j !== i && (R.kind === 'team' || team(j) === team(i))) say(j, { t: 'voice', i, d: m.d }); }); break; // only teammates hear each other
        case 'leave': gone(i, 'left'); on.shut(i, 'bye'); break;
        case 'ready': if (R.kind === 'team') { if (s.busy) break; s.ready = !!m.on; s.ranked = !!m.ranked; if (!s.ready) halt(i); show(); seek(); } else if (R.kind === 'custom' && phase === 'room' && !host) { s.ready = !!m.on; show(); } break;
        case 'busy': if (R.kind === 'team') { s.busy = !!m.on; s.ready = false; if (R.search && R.seats.every(x => !x || x.busy)) R.search = ''; keep(); show(); } break; // in a match now, or back from it
        case 'start': if (host && phase === 'room' && R.seats.every(x => x && (x.bot || x.on && x.ready))) pick(); break;
        case 'side': if (host && phase === 'room' && (m.n === 1 || m.n === 2) && m.n * 2 !== R.seats.length && people().length <= m.n * 2) { const L = R.seats.map((x, j) => j); if (m.n === 2) L.push(-1, -1); else { const P = people(), B = L.filter(j => R.seats[j] && R.seats[j].bot); L.length = 0; L.push(...P, ...B); while (L.length < 2) L.push(-1); L.length = 2; } reseat(L); } break;
        case 'seat': { const j = m.i | 0, x = R.seats[j]; if (R.kind !== 'custom' || phase !== 'room' || j === i || j < 0 || j >= R.seats.length || x && !x.bot) break; const L = R.seats.map((y, k) => (y || k === i ? k : -1)); L[j] = i; L[i] = x ? j : -1; reseat(L); break; }
        case 'fill': if (host && phase === 'room') { R.seats.forEach((x, j) => { if (!x || x.bot) R.seats[j] = Object.hasOwn(LEVELS, m.level) ? robot(m.level) : null; }); keep(); show(); } break;
        case 'bot': if (host && phase === 'room') { const j = seatOf(m, i, R.seats.length), x = R.seats[j]; if (j < 0 || x && !x.bot) break; R.seats[j] = Object.hasOwn(LEVELS, m.level) ? robot(m.level) : null; keep(); show(); } break;
        case 'kick': if (host && phase === 'room') { const j = seatOf(m, i, R.seats.length), x = R.seats[j]; if (!x) break; if (!x.bot) { say(j, { t: 'bye', why: 'kick' }); on.shut(j, 'kick'); } R.seats[j] = null; keep(); show(); } break;
        case 'arena': if (host && phase === 'room' && data.arenas.some(a => a.id === m.id)) { R.arena = m.id; keep(); show(); } break;
        case 'lock': if (phase === 'pick' && !kinds[i] && KINDS.includes(m.kind)) { if (!taken(i, m.kind)) choose(i, m.kind); if (full(kinds)) reveal(); else show(); } break;
        case 'last': if (KINDS.includes(m.kind)) { s.kind = m.kind; if (phase === 'pick' && eyes[i] !== m.kind) { eyes[i] = m.kind; people().forEach(j => { if (j !== i && team(j) === team(i)) say(j, view(j)); }); } } break;
        case 'again': if (phase === 'done' && !R.ranked && R.seats.every(Boolean)) { again[i] = !!m.on; if (full(again)) pick(); else show(); } break;
        case 'room': if (phase === 'done' && R.kind === 'custom') toRoom(); break;
      }
    },
    /** Buttons for some steps. Late ones do not count, but a press in them is kept for the next step that is still open. */
    input(i, buf) {
      const m = unpackInputs(buf); if (!m) return; heardAt[i] = now(); if (phase !== 'fight' || held) return; const lim = step() + AHEAD; let list = [], t = m.t0; if (m.t0 > next[i] + 4) return;
      for (const inp of m.list) { if (t < next[i]) { const p = inp.b & ~last[i].b; late[i]++; carry[i] |= p; } else if (t < lim) list.push(inp); t++; }
      if (list.length) { miss[i] = 0; if (m.t0 > next[i]) { const n = m.t0 - next[i]; for (let k = 0; k < n; k++) list.unshift(last[i]); } if (carry[i]) { list[0] = { ...list[0], b: list[0].b | carry[i] }; carry[i] = 0; } decide(i, list); run(); }
      if (m.markT && marks.has(m.markT) && marks.get(m.markT) !== m.mark && phase === 'fight') { fixes++; say(i, { t: 'fix', state: freeze(M), from: next }); for (let j = 0; j < queue.length; j++) if (queue[j].length) say(i, packInputs(j, M.t, queue[j])); }
    },
    /** Called about 20 times a second while busy. */
    tick() {
      const n = now(); if (phase === 'pick' && n > until + 800) { R.seats.forEach((s, i) => { if (!kinds[i] && !(s && s.bot)) choose(i, s && s.kind && !taken(i, s.kind) ? s.kind : free(i)); }); R.seats.forEach((s, i) => { if (!kinds[i]) kinds[i] = free(i); }); reveal(); } else if (phase === 'show' && n > until) begin();
      if (phase === 'fight') { if (held) { if (n - held.from > left[held.i]) gone(held.i, 'away'); } else { fill(); for (const i of people()) if (phase === 'fight' && !held && n - heardAt[i] > QUIET) { if (left[i] <= 0) gone(i, 'away'); else wait(i); } } if (held && held.i >= 0 && R.seats[held.i] && R.seats[held.i].on && heardAt[held.i] > held.from) goOn(); }
      for (const i of people()) { const s = R.seats[i]; if (s && !s.on && phase !== 'fight' && n - (s.off || (s.off = n)) > (phase === 'room' ? OLD : phase === 'done' ? AWAY : 6000)) gone(i, 'away'); }
      if (phase === 'done' && n - doneAt > STAY) { if (R.kind === 'custom') toRoom(); else { all({ t: 'bye', why: 'idle' }); people().forEach(j => on.shut(j, 'idle')); R.seats = all_(null); phase = 'shut'; } }
      if (R.kind === 'random' && phase === 'room' && n - born > 5000) { const gone_ = R.seats.map((s, j) => (s ? -1 : j)).filter(j => j >= 0); people().forEach(j => { say(j, { t: 'bye', why: 'left', front: true, mate: gone_.some(k => team(k) === team(j)) }); on.shut(j, 'left'); }); R.seats = all_(null); phase = 'shut'; }
    },
  };
}
