// Points, ranks and the leaderboard. Only the match server reports results here, so a changed game cannot give itself anything.
import { rankOf, PLACE, OPEN, LEGEND } from '../js/ranks.js';
const HOUR = 3600e3, SECRET = /^[0-9a-f]{32}$/, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Players are known by a fingerprint of the secret in their browser. The secret itself is never stored or shown. */
export async function idOf(secret) { if (typeof secret !== 'string' || !SECRET.test(secret)) return ''; const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('stormfist' + secret))); return Array.from(h.slice(0, 16), b => b.toString(16).padStart(2, '0')).join(''); }
const fresh = (id, mode, name) => ({ id, mode, name, points: 0, wins: 0, games: 0, streak: 0, best: 0, skill: 1000, rp: -1, ranked: 0, rankwins: 0, guard: 0, leaves: 0, leftat: 0, until: 0 });

/** db: { get(id, mode), put(row), top(mode, n), above(row), count(mode), legends(mode) }. mode: 1 or 2 fighters on each side. */
export function makeRanks({ db, now }) {
  const read = (id, mode, name = '') => db.get(id, mode) || fresh(id, mode, name), name = r => rankOf(r.rp, r.rp >= LEGEND && db.legend(r)), place = r => (r.games ? db.above(r) + 1 : 0);
  /** Rank points after a match. e: how likely a win was. */
  function climb(r, won, e, left, alone) {
    r.ranked++; if (won) r.rankwins++; if (r.rp < 0) { if (left) r.rankwins = Math.max(0, r.rankwins - 1); if (r.ranked >= PLACE) r.rp = 50 + r.rankwins * 150; return; }
    const was = Math.floor(r.rp / 100), t = Math.floor(r.rp / 300); let d = won ? clamp(Math.round(50 * (1 - e)), 15, 35) + (r.streak >= 3 && r.rp < 1200 ? 3 : 0) : -clamp(Math.round(40 * e), 12, 30); if (left) d -= 10; else if (alone && d < 0) d = Math.round(d / 2);
    // the first three matches after a step up are safe, and nobody falls out of the first three ranks
    let to = r.rp + d; if (!won && !left && r.guard > 0) to = Math.max(to, was * 100); if (r.guard > 0) r.guard--; to = Math.max(to, Math.min(t, 2) * 300, 0); if (Math.floor(to / 100) > was) r.guard = 3; r.rp = to;
  }
  return {
    /** m: { who: [secret or ''], names, winner: team, ranked, left: seat that left or -1, secs, and for the history kinds, dealt, best, wins, arena }. Seats 0 and 2 against 1 and 3. Returns what each one gained. */
    async report(m) {
      const ids = await Promise.all(m.who.map(idOf)), mode = ids.length / 2; if (ids.some(i => !i) || new Set(ids).size < ids.length || !(m.winner === 0 || m.winner === 1) || !m.ranked && m.left >= 0 && m.secs < 15) return null;
      const R = ids.map((id, i) => ({ ...read(id, mode), name: m.names[i] })), was = R.map(r => ({ points: r.points, rp: r.rp, rank: name(r) })), skill = t => R.filter((r, i) => i % 2 === t).reduce((a, r) => a + r.skill, 0) / mode, s = [skill(0), skill(1)], n = now();
      R.forEach((r, i) => {
        const t = i % 2, won = m.winner === t, left = m.left === i, e = 1 / (1 + 10 ** ((s[1 - t] - s[t]) / 400)); r.games++; if (won) { r.wins++; r.streak++; r.best = Math.max(r.best, r.streak); } else r.streak = 0; r.points += left ? 0 : won ? (m.ranked ? 30 : 20) : m.ranked ? 8 : 5; r.skill += Math.round(32 * ((won ? 1 : 0) - e));
        if (m.ranked) { climb(r, won, e, left, m.left >= 0 && m.left % 2 === t && !left); if (left) { r.leaves = n - r.leftat < 24 * HOUR ? r.leaves + 1 : 1; r.leftat = n; r.until = n + [5 / 60, 0.5, 24][Math.min(r.leaves - 1, 2)] * HOUR; } }
      });
      R.forEach(r => db.put(r)); const L = R.map((r, i) => { const k = name(r); return { points: r.points - was[i].points, total: r.points, place: place(r), ranked: !!m.ranked, rp: was[i].rp < 0 || r.rp < 0 ? null : r.rp - was[i].rp, rank: k.name, tier: k.tier, left: k.left, up: was[i].rp >= 0 && Math.floor(r.rp / 100) > Math.floor(was[i].rp / 100), togo: r.rp < 0 ? PLACE - r.ranked : 0 }; });
      const of = (L, i, no) => (L && L[i] !== undefined ? L[i] : no), one = i => ({ name: R[i].name, kind: of(m.kinds, i, '') });
      ids.forEach((id, i) => db.log(id, n, { mode, arena: m.arena || '', ranked: !!m.ranked, won: m.winner === i % 2, left: m.left === i, quit: m.left >= 0, secs: m.secs, rounds: m.wins ? [m.wins[i % 2], m.wins[1 - i % 2]] : null, kind: of(m.kinds, i, ''), dealt: of(m.dealt, i, 0), best: of(m.best, i, 0), points: L[i].points, rp: L[i].rp, mates: ids.map((_, j) => j).filter(j => j !== i && j % 2 === i % 2).map(one), foes: ids.map((_, j) => j).filter(j => j % 2 !== i % 2).map(one) }));
      return L;
    },
    /** May this player search for a ranked match? */
    async gate(secret, mode) {
      const id = await idOf(secret); if (!id) return { why: 'rankid' }; const a = read(id, 1), b = read(id, 2), r = mode === 2 ? b : a, games = a.games + b.games, until = Math.max(a.until, b.until), k = name(r); if (until > now()) return { why: 'ranklater', n: Math.ceil((until - now()) / 60e3) }; if (games < OPEN) return { why: 'ranksoon', n: OPEN - games }; return { tier: k.tier, rank: k.name };
    },
    /** A player's own page: both kinds of match, and the last ones played. Only whoever has the secret can ask for it. */
    async profile(secret) {
      const id = await idOf(secret); if (!id) return null;
      return { modes: [1, 2].map(mode => { const r = read(id, mode), k = name(r); return { points: r.points, wins: r.wins, games: r.games, streak: r.streak, best: r.best, ranked: r.ranked, rankwins: r.rankwins, rank: k.name, tier: k.tier, left: k.left, place: place(r) }; }), matches: db.history(id) };
    },
    async board(secret, mode) {
      const id = await idOf(secret), row = r => { const k = name(r); return { name: r.name, points: r.points, wins: r.wins, games: r.games, rank: k.name, tier: k.tier, left: k.left, ranked: r.ranked }; }; mode = mode === 2 ? 2 : 1;
      return { list: db.top(mode, 100).map(r => ({ ...row(r), you: r.id === id })), count: db.count(mode), me: id ? { ...row(read(id, mode)), place: place(read(id, mode)), all: read(id, 1).games + read(id, 2).games } : null };
    },
  };
}
const KEEP = 20, COLS = Object.keys(fresh('', 1, ''));
/** The table in a Durable Object. sql: ctx.storage.sql */
export function sqlStore(sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS players (${COLS.map(c => `${c} ${c === 'id' || c === 'name' ? 'TEXT' : 'INTEGER'} NOT NULL`).join(', ')}, PRIMARY KEY (id, mode))`); sql.exec('CREATE INDEX IF NOT EXISTS by_points ON players (mode, points DESC)'); sql.exec('CREATE TABLE IF NOT EXISTS matches (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL)'); sql.exec('CREATE INDEX IF NOT EXISTS by_player ON matches (id, n DESC)'); const all = (q, ...v) => sql.exec(q, ...v).toArray();
  return {
    /** The last matches of each player are kept, older ones go. */
    log(id, at, m) { sql.exec('INSERT INTO matches (id, at, data) VALUES (?, ?, ?)', id, at, JSON.stringify(m)); sql.exec('DELETE FROM matches WHERE id = ? AND n NOT IN (SELECT n FROM matches WHERE id = ? ORDER BY n DESC LIMIT ?)', id, id, KEEP); },
    history: id => all('SELECT at, data FROM matches WHERE id = ? ORDER BY n DESC', id).map(r => ({ at: r.at, ...JSON.parse(r.data) })),
    get: (id, mode) => all('SELECT * FROM players WHERE id = ? AND mode = ?', id, mode)[0] || null, put: r => { sql.exec(`INSERT OR REPLACE INTO players (${COLS.join(', ')}) VALUES (${COLS.map(() => '?').join(', ')})`, ...COLS.map(c => r[c])); },
    top: (mode, n) => all('SELECT * FROM players WHERE mode = ? ORDER BY points DESC, wins DESC, id LIMIT ?', mode, n), count: mode => all('SELECT COUNT(*) AS n FROM players WHERE mode = ?', mode)[0].n,
    above: r => all('SELECT COUNT(*) AS n FROM players WHERE mode = ? AND (points > ? OR points = ? AND (wins > ? OR wins = ? AND id < ?))', r.mode, r.points, r.points, r.wins, r.wins, r.id)[0].n, legend: r => all('SELECT COUNT(*) AS n FROM players WHERE mode = ? AND rp > ?', r.mode, r.rp)[0].n < 100,
  };
}
/** The same in memory, for tests and for playing on this computer. */
export function memoryStore() {
  const M = new Map(), H = new Map(), of = mode => [...M.values()].filter(r => r.mode === mode).sort((a, b) => b.points - a.points || b.wins - a.wins || (a.id < b.id ? -1 : 1));
  return { log(id, at, m) { H.set(id, [{ at, ...m }, ...(H.get(id) || [])].slice(0, KEEP)); }, history: id => H.get(id) || [], get: (id, mode) => (M.has(id + mode) ? { ...M.get(id + mode) } : null), put: r => { M.set(r.id + r.mode, { ...r }); }, top: (mode, n) => of(mode).slice(0, n), count: mode => of(mode).length, above: r => of(r.mode).filter(o => o.id !== r.id && (o.points > r.points || o.points === r.points && (o.wins > r.wins || o.wins === r.wins && o.id < r.id))).length, legend: r => of(r.mode).filter(o => o.rp > r.rp).length < 100 };
}
