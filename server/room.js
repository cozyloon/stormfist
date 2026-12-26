// One match: who is in it, choosing fighters, the fight itself, and what happens when somebody drops out.
// It decides everything. Players only send which buttons they hold. Nothing here knows about Cloudflare, so it can be tested anywhere.
import { makeArena } from '../js/rules/arena.js';
import { makeFight, stepFight } from '../js/rules/fight.js';
import { makeBot, LEVELS } from '../js/bot.js';
import { round, packInputs, unpackInputs, freeze, mark, stamp, GRACE, AHEAD, NONE } from '../js/rules/wire.js';

export const KINDS = ['fire', 'water', 'earth', 'air'], PICK = 20000, SHOW = 3200, AWAY = 20000, QUIET = 2000, OLD = 90000, STAY = 90000;
export const cleanName = n => String(n ?? '').normalize('NFKC').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Guest';
const HOLD = 15; // steps for which the last buttons are repeated when nothing arrives

/** on.send(seat, message) sends an object or an ArrayBuffer. on.shut(seat, why) closes a line. on.keep(state) stores what must survive a restart. on.over(result) is told how the match went. */
export function makeRoom({ data, D, now, random, on, saved = null, live = [] }) {
  const VERSION = stamp(D); let R = saved || { code: '', kind: 'custom', arena: 'temple', host: 0, seats: [null, null], opened: false }, phase = 'room', kinds = [null, null], until = 0, M = null, t0 = 0, next = [0, 0], last = [NONE, NONE], miss = [0, 0], carry = [0, 0], bot = null, held = null, left = [AWAY, AWAY], heardAt = [0, 0], marks = new Map(), result = null, again = [false, false], empty = 0, fixes = 0, late = [0, 0], born = now(), doneAt = 0;
  R.seats.forEach((s, i) => { if (s && !s.bot && !live.includes(i)) { s.on = false; s.ready = false; s.off = now(); } });
  const other = i => 1 - i, people = () => R.seats.map((s, i) => (s && !s.bot ? i : -1)).filter(i => i >= 0), keep = () => on.keep && on.keep(R);
  const say = (i, m) => { const s = R.seats[i]; if (s && s.on && !s.bot) on.send(i, m); }, all = m => people().forEach(i => say(i, m));
  const view = i => ({ t: 'room', code: R.code, kind: R.kind, arena: R.arena, you: i, host: R.host, phase, left: phase === 'pick' ? Math.max(0, until - now()) : 0, seats: R.seats.map((s, j) => s && { name: s.name, dev: s.dev, bot: s.bot || null, on: s.on, ready: s.ready, locked: !!kinds[j], again: again[j], kind: phase === 'show' || phase === 'fight' ? kinds[j] : null }) });
  const show = () => people().forEach(i => say(i, view(i)));
  const step = () => (now() - t0) * 60 / 1000 | 0;

  /** Everybody chooses at the same time and nobody sees the other's choice before both have locked in. */
  function pick() { phase = 'pick'; kinds = [null, null]; again = [false, false]; result = null; until = now() + PICK; R.seats.forEach((s, i) => { if (s && s.bot) kinds[i] = KINDS[random() * 4 | 0]; if (s) s.ready = false; }); show(); }
  function reveal() { phase = 'show'; until = now() + SHOW; show(); }
  function begin() {
    const A = makeArena(data, R.arena); M = makeFight(A, D, kinds); phase = 'fight'; t0 = now() + 400; next = [0, 0]; last = [NONE, NONE]; miss = [0, 0]; carry = [0, 0]; late = [0, 0]; left = [AWAY, AWAY]; held = null; marks = new Map(); queue = [[], []]; heardAt = [t0, t0]; R.running = true; keep(); const b = R.seats.findIndex(s => s && s.bot); bot = b < 0 ? null : { i: b, think: makeBot(R.seats[b].bot, random() * 1e9 | 0) }; show(); all({ t: 'go', at: t0, now: now(), kinds });
  }
  /** Buttons become final here, once, for both players. */
  function decide(i, list) { const from = next[i]; for (const inp of list) { queue[i].push(inp); last[i] = inp; } next[i] += list.length; const buf = packInputs(i, from, list); all(buf); }
  let queue = [[], []];
  function run() {
    while (M && phase === 'fight') {
      if (bot && !queue[bot.i].length) decide(bot.i, [round(bot.think(M, bot.i))]);
      if (!queue[0].length || !queue[1].length) break; stepFight(M, [queue[0].shift(), queue[1].shift()]); if (M.t % 60 === 0) { marks.set(M.t, mark(M)); if (marks.size > 30) marks.delete(marks.keys().next().value); }
      if (M.winner >= 0 && M.pt > 180) finish(M.winner, 'fought');
    }
  }
  /** Nothing has come from a player for a while: go on without them for the steps that are too old to wait for. */
  function fill() { const edge = step() - GRACE; for (const i of people()) { if (next[i] >= edge) continue; const list = []; while (next[i] + list.length < edge && list.length < 120) { miss[i]++; const q = miss[i] <= HOLD ? last[i] : NONE; list.push(carry[i] ? { ...q, b: q.b | carry[i] } : q); carry[i] = 0; } decide(i, list); } run(); }
  function finish(w, why) {
    if (phase !== 'fight') return; phase = 'done'; doneAt = now(); R.running = false; keep(); result = { t: 'end', winner: w, why, wins: M.wins, secs: Math.round(M.t / 60), hp: M.f.map(f => Math.round(f.hp)), kinds }; M = null; queue = [[], []]; bot = null; held = null; again = [false, false]; R.seats.forEach((s, i) => { if (s && s.bot) again[i] = true; }); all(result); if (on.over) on.over({ ...result, fixes, late, names: R.seats.map(s => s && s.name) }); show();
  }
  /** The fight stops for both while somebody is gone. Each player has 20 seconds of this in a match. */
  function wait(i) { if (held) return; fill0(); held = { i, from: now(), t: M.t }; all({ t: 'hold', who: i, left: left[i], step: M.t }); }
  function fill0() { run(); queue = [[], []]; next = [M.t, M.t]; carry = [0, 0]; miss = [0, 0]; }
  function goOn() { left[held.i] = Math.max(0, left[held.i] - (now() - held.from)); held = null; last = [NONE, NONE]; const lead = 1500; heardAt = [now() + lead, now() + lead]; t0 = now() + lead - M.t * 1000 / 60; all({ t: 'go', at: t0, now: now(), kinds, state: freeze(M), again: true }); }
  function toRoom() { phase = 'room'; result = null; kinds = [null, null]; R.seats.forEach((x, j) => { if (x && !x.bot) x.ready = j === R.host; }); show(); }
  function gone(i, why) {
    const s = R.seats[i]; if (!s) return; if (phase === 'fight') { finish(other(i), 'left'); }
    R.seats[i] = null; const rest = people(); if (R.kind === 'random') { if (phase === 'pick' || phase === 'show') { all({ t: 'bye', why: 'left', front: true }); rest.forEach(j => on.shut(j, 'left')); R.seats = [null, null]; phase = 'shut'; } else show(); }
    else { if (phase !== 'done') phase = 'room'; if (R.host === i && rest.length) R.host = rest[0]; if (R.seats[R.host]) R.seats[R.host].ready = true; kinds = [null, null]; again = [false, false]; if (phase === 'done') phase = 'room'; show(); } keep();
  }

  return {
    get phase() { return phase; }, get M() { return M; }, get state() { return R; }, get fixes() { return fixes; }, version: VERSION,
    /** Does the room need regular ticks now? If not, it may sleep and costs nothing. */
    get busy() { return phase === 'pick' || phase === 'show' || phase === 'fight' || R.kind === 'random' && phase === 'room' && R.opened || phase === 'done' && people().length > 0 || people().some(i => !R.seats[i].on); },
    /** Nobody is left: everything about this room can be thrown away. */
    get dead() { return R.opened && !people().length && phase !== 'fight' && !(R.kind === 'random' && phase === 'room') && now() - born > 15000; },
    /** The server restarted in the middle of a match. It cannot go on, and nobody loses. */
    broken() { if (!R.running && R.kind !== 'random') return; R.running = false; all({ t: 'bye', why: 'server' }); people().forEach(j => on.shut(j, 'server')); R.seats = [null, null]; phase = 'shut'; keep(); },
    open(code, kind, tokens = null) { if (R.opened) return false; R.code = code; R.kind = kind; R.opened = true; R.tokens = tokens; keep(); return true; },
    /** A new line. Returns the seat, or a reason why not. */
    join(m) {
      if (!R.opened) return 'none'; if (m.v !== VERSION) return 'old'; const back = m.token ? R.seats.findIndex(s => s && s.token === m.token) : -1;
      if (back >= 0) { const s = R.seats[back]; const was = s.on; s.on = true; heardAt[back] = now(); if (was) on.shut(back, 'twice'); return back; }
      if (phase !== 'room') return 'busy'; let i = R.kind === 'random' ? (R.tokens || []).indexOf(m.token) : R.seats.indexOf(null) >= 0 ? R.seats.indexOf(null) : R.seats.findIndex(s => s.bot); if (i < 0) return R.kind === 'random' ? 'none' : 'full'; if (R.seats[i] && !R.seats[i].bot) return 'full'; if (typeof m.token !== 'string' || m.token.length < 16 || m.token.length > 64) return 'none';
      R.seats[i] = { name: cleanName(m.name), dev: m.dev === 'touch' ? 'touch' : m.dev === 'pad' ? 'pad' : 'keys', token: m.token, on: true, ready: false }; if (R.kind === 'custom') { if (!R.seats[R.host] || R.seats[R.host].bot) R.host = i; R.seats[R.host].ready = true; } keep(); return i;
    },
    /** Called once the new line is in place, so the first message can go out. */
    greet(i) { say(i, view(i)); if (R.kind === 'random' && phase === 'room' && R.seats.every(s => s && s.on)) pick(); else show(); if (phase === 'fight') { if (held && held.i === i) goOn(); else if (!held) { wait(i); goOn(); } else { say(i, { t: 'go', at: 0, now: now(), kinds, state: freeze(M), again: true }); say(i, { t: 'hold', who: held.i, left: left[held.i] - (now() - held.from), step: M.t }); } } else if (phase === 'done' && result) say(i, result); },
    drop(i) { const s = R.seats[i]; if (!s || !s.on) return; s.on = false; s.off = now(); if (phase === 'fight') { if (left[i] <= 0) gone(i, 'away'); else wait(i); } else if (phase === 'done' && R.kind === 'random') gone(i, 'left'); else show(); },
    text(i, m) {
      const s = R.seats[i], host = R.kind === 'custom' && i === R.host; if (!s || !m || typeof m !== 'object') return; switch (m.t) {
        case 'ping': say(i, { t: 'pong', c: +m.c || 0, s: now() }); break;
        case 'here': heardAt[i] = now(); break; // back at the game after a pause
        case 'leave': gone(i, 'left'); on.shut(i, 'bye'); break;
        case 'ready': if (R.kind === 'custom' && phase === 'room' && !host) { s.ready = !!m.on; show(); } break;
        case 'start': if (host && phase === 'room' && R.seats.every(x => x && (x.bot || x.on && x.ready))) pick(); break;
        case 'bot': if (host && phase === 'room') { const j = other(i), x = R.seats[j]; if (x && !x.bot) break; R.seats[j] = Object.hasOwn(LEVELS, m.level) ? { name: 'Bot, ' + LEVELS[m.level].name.toLowerCase(), dev: 'bot', bot: m.level, on: true, ready: true, token: '' } : null; keep(); show(); } break;
        case 'kick': if (host && phase === 'room') { const j = other(i), x = R.seats[j]; if (!x) break; if (!x.bot) { say(j, { t: 'bye', why: 'kick' }); on.shut(j, 'kick'); } R.seats[j] = null; keep(); show(); } break;
        case 'arena': if (host && phase === 'room' && m.id === 'temple') { R.arena = m.id; keep(); show(); } break;
        case 'lock': if (phase === 'pick' && !kinds[i] && KINDS.includes(m.kind)) { kinds[i] = m.kind; if (kinds[0] && kinds[1]) reveal(); else show(); } break;
        case 'last': if (KINDS.includes(m.kind)) s.kind = m.kind; break;
        case 'again': if (phase === 'done' && R.seats.every(Boolean)) { again[i] = !!m.on; if (again[0] && again[1]) pick(); else show(); } break;
        case 'room': if (phase === 'done' && R.kind === 'custom') toRoom(); break;
      }
    },
    /** Buttons for some steps. Late ones do not count, but a press in them is kept for the next step that is still open. */
    input(i, buf) {
      const m = unpackInputs(buf); if (!m) return; heardAt[i] = now(); if (phase !== 'fight' || held) return; const lim = step() + AHEAD; let list = [], t = m.t0; if (m.t0 > next[i] + 4) return;
      for (const inp of m.list) { if (t < next[i]) { const p = inp.b & ~last[i].b; late[i]++; carry[i] |= p; } else if (t < lim) list.push(inp); t++; }
      if (list.length) { miss[i] = 0; if (m.t0 > next[i]) { const n = m.t0 - next[i]; for (let k = 0; k < n; k++) list.unshift(last[i]); } if (carry[i]) { list[0] = { ...list[0], b: list[0].b | carry[i] }; carry[i] = 0; } decide(i, list); run(); }
      if (m.markT && marks.has(m.markT) && marks.get(m.markT) !== m.mark && phase === 'fight') { fixes++; say(i, { t: 'fix', state: freeze(M), from: next }); for (const j of [0, 1]) if (queue[j].length) say(i, packInputs(j, M.t, queue[j])); }
    },
    /** Called about 20 times a second while busy. */
    tick() {
      const n = now(); if (phase === 'pick' && n > until + 800) { R.seats.forEach((s, i) => { if (!kinds[i]) kinds[i] = s && s.kind || KINDS[random() * 4 | 0]; }); reveal(); } else if (phase === 'show' && n > until) begin();
      if (phase === 'fight') { if (held) { if (n - held.from > left[held.i]) gone(held.i, 'away'); } else { fill(); for (const i of people()) if (phase === 'fight' && !held && n - heardAt[i] > QUIET) { if (left[i] <= 0) gone(i, 'away'); else wait(i); } } if (held && held.i >= 0 && R.seats[held.i] && R.seats[held.i].on && heardAt[held.i] > held.from) goOn(); }
      for (const i of people()) { const s = R.seats[i]; if (s && !s.on && phase !== 'fight' && n - (s.off || (s.off = n)) > (phase === 'room' ? OLD : phase === 'done' ? AWAY : 6000)) gone(i, 'away'); }
      if (phase === 'done' && n - doneAt > STAY) { if (R.kind === 'custom') toRoom(); else { all({ t: 'bye', why: 'idle' }); people().forEach(j => on.shut(j, 'idle')); R.seats = [null, null]; phase = 'shut'; } }
      if (R.kind === 'random' && phase === 'room' && n - born > 5000) { all({ t: 'bye', why: 'left', front: true }); people().forEach(j => on.shut(j, 'left')); R.seats = [null, null]; phase = 'shut'; }
    },
  };
}
