// Points, ranks and the leaderboard. Only the match server reports results here, so a changed game cannot give itself anything.
import { cleanName, KINDS } from './room.js';
import { tidyCountry } from '../js/flags.js';
import { rankOf, PLACE, OPEN, LEGEND, seasonOf, seasonEnd, softReset, PRIZES } from '../js/ranks.js';
import { item, coinsFor } from '../js/looks.js';
const NONAME = /^Guest( \d+)?$/; // a name nobody chose
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
const HOUR = 3600e3, SECRET = /^[0-9a-f]{32}$/, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Players are known by a fingerprint of the secret in their browser. The secret itself is never stored or shown. */
export async function idOf(secret) { if (typeof secret !== 'string' || !SECRET.test(secret)) return ''; const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('stormfist' + secret))); return Array.from(h.slice(0, 16), b => b.toString(16).padStart(2, '0')).join(''); }
const fresh = (id, mode, name) => ({ id, mode, name, points: 0, wins: 0, games: 0, streak: 0, best: 0, skill: 1000, rp: -1, ranked: 0, rankwins: 0, guard: 0, leaves: 0, leftat: 0, until: 0 });

/** db: { get(id, mode), put(row), top(mode, n), above(row), count(mode), legends(mode) }. mode: 1 or 2 fighters on each side. */
export function makeRanks({ db, now }) {
  const read = (id, mode, name = '') => db.get(id, mode) || fresh(id, mode, name), name = r => rankOf(r.rp, r.rp >= LEGEND && db.legend(r)), place = r => (r.games ? db.above(r) + 1 : 0);
  /** Which player a secret stands for: the account it was signed in to, or else the guest it belongs to. */
  const who = async secret => { const h = await idOf(secret); return h && (db.session(h) || h); };
  /** What a guest earned goes into the account. The account keeps its own rank if it has one. */
  function merge(from, to) {
    for (const mode of [1, 2]) { const t = db.top1(from, mode); if (t !== null && t > (db.top1(to, mode) ?? -1)) db.reach(to, mode, t); } for (const b of db.badges(from)) { const o = db.badges(to).find(x => x.n === b.n); if (!o || b.tier > o.tier) db.award(to, b); }
    for (const mode of [1, 2]) { const g = db.get(from, mode), a = db.get(to, mode); if (!g) continue; if (!a) { db.put({ ...g, id: to }); continue; } const r = a.rp < 0 && g.rp >= 0 ? g : a; db.put({ ...r, id: to, name: a.name, points: a.points + g.points, wins: a.wins + g.wins, games: a.games + g.games, best: Math.max(a.best, g.best), leaves: Math.max(a.leaves, g.leaves), leftat: Math.max(a.leftat, g.leftat), until: Math.max(a.until, g.until) }); }
    if (!db.flag(to) && db.flag(from)) db.fly(to, db.flag(from)); db.fly(from, ''); db.give(from, to); db.drop(from);
    const g = db.purse(from), a = db.purse(to); if (g) { db.keep(to, a ? { coins: a.coins + g.coins, owned: [...new Set([...a.owned, ...g.owned])], worn: { ...g.worn, ...a.worn } } : g); db.keep(from, null); }
  }
  const purse = id => db.purse(id) || { coins: 0, owned: [], worn: {} };
  /** Ends a season as soon as anybody asks for something after its last day: everybody who had a rank in it gets a badge and coins for their best one, once, and all ranks go down a step. */
  let season = 0; function turn() {
    const n = seasonOf(now()); if (season === n) return; const was = db.season(); season = n; if (was === n) return; if (was) {
      const best = new Map(); for (const t of db.tops()) { const k = rankOf(t.rp, t.rp >= LEGEND && db.legend(t)), b = best.get(t.id); if (!b || t.rp > b.rp) best.set(t.id, { rp: t.rp, n: was, tier: k.tier, name: k.name, mode: t.mode, coins: PRIZES[k.tier] }); }
      for (const [id, { rp, ...b }] of best) { db.award(id, b); const p = purse(id); db.keep(id, { ...p, coins: p.coins + b.coins }); }
      for (const r of db.rankers()) db.put({ ...r, rp: softReset(r.rp), guard: 0 }); db.clearTops();
    } db.season(n);
  }
  /** The season for one player: until when, the best rank so far and what it brings. */
  const seasonFor = id => { const L = [1, 2].map(mode => ({ mode, rp: db.top1(id, mode) ?? -1 })), rp = Math.max(L[0].rp, L[1].rp), k = rankOf(rp, rp >= LEGEND && L.some(t => t.rp === rp && db.legend(t))); return { n: season, ends: seasonEnd(season), best: rp < 0 ? null : { name: k.name, tier: k.tier, coins: PRIZES[k.tier] }, badges: db.badges(id) }; };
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
      const ids = await Promise.all(m.who.map(who)), mode = ids.length / 2; if (ids.some(i => !i) || new Set(ids).size < ids.length || !(m.winner === 0 || m.winner === 1) || !m.ranked && m.left >= 0 && m.secs < 15) return null;
      turn(); const R = ids.map((id, i) => ({ ...read(id, mode), name: m.names[i] })), was = R.map(r => ({ points: r.points, rp: r.rp, rank: name(r) })), skill = t => R.filter((r, i) => i % 2 === t).reduce((a, r) => a + r.skill, 0) / mode, s = [skill(0), skill(1)], n = now();
      R.forEach((r, i) => {
        const t = i % 2, won = m.winner === t, left = m.left === i, e = 1 / (1 + 10 ** ((s[1 - t] - s[t]) / 400)); r.games++; if (won) { r.wins++; r.streak++; r.best = Math.max(r.best, r.streak); } else r.streak = 0; r.points += left ? 0 : won ? (m.ranked ? 30 : 20) : m.ranked ? 8 : 5; r.skill += Math.round(32 * ((won ? 1 : 0) - e));
        if (m.ranked) { climb(r, won, e, left, m.left >= 0 && m.left % 2 === t && !left); if (left) { r.leaves = n - r.leftat < 24 * HOUR ? r.leaves + 1 : 1; r.leftat = n; r.until = n + [5 / 60, 0.5, 24][Math.min(r.leaves - 1, 2)] * HOUR; } }
      });
      R.forEach(r => { db.put(r); if (m.ranked && r.rp >= 0 && r.rp > (db.top1(r.id, mode) ?? -1)) db.reach(r.id, mode, r.rp); }); const L = R.map((r, i) => { const k = name(r); return { points: r.points - was[i].points, total: r.points, place: place(r), ranked: !!m.ranked, rp: was[i].rp < 0 || r.rp < 0 ? null : r.rp - was[i].rp, rank: k.name, tier: k.tier, left: k.left, up: was[i].rp >= 0 && Math.floor(r.rp / 100) > Math.floor(was[i].rp / 100), togo: r.rp < 0 ? PLACE - r.ranked : 0 }; });
      const of = (L, i, no) => (L && L[i] !== undefined ? L[i] : no), one = i => ({ name: R[i].name, kind: of(m.kinds, i, '') });
      // coins: nothing for whoever left, and nothing for a match that was over almost at once because somebody left
      ids.forEach((id, i) => { const c = m.left === i || m.left >= 0 && m.secs < 30 ? 0 : coinsFor(m.winner === i % 2, !!m.ranked), p = purse(id); if (c) db.keep(id, { ...p, coins: p.coins + c }); L[i].coins = c; L[i].purse = p.coins + c; });
      ids.forEach((id, i) => db.log(id, n, { mode, arena: m.arena || '', ranked: !!m.ranked, won: m.winner === i % 2, left: m.left === i, quit: m.left >= 0, secs: m.secs, rounds: m.wins ? [m.wins[i % 2], m.wins[1 - i % 2]] : null, kind: of(m.kinds, i, ''), dealt: of(m.dealt, i, 0), best: of(m.best, i, 0), points: L[i].points, rp: L[i].rp, mates: ids.map((_, j) => j).filter(j => j !== i && j % 2 === i % 2).map(one), foes: ids.map((_, j) => j).filter(j => j % 2 !== i % 2).map(one) }));
      return L;
    },
    /** May this player search for a ranked match? */
    async gate(secret, mode) {
      const id = await who(secret); if (!id) return { why: 'rankid' }; turn(); const a = read(id, 1), b = read(id, 2), r = mode === 2 ? b : a, games = a.games + b.games, until = Math.max(a.until, b.until), k = name(r); if (until > now()) return { why: 'ranklater', n: Math.ceil((until - now()) / 60e3) }; if (games < OPEN) return { why: 'ranksoon', n: OPEN - games }; return { tier: k.tier, rank: k.name };
    },
    /** How good a player is, for pairing. It is never shown. */
    async skill(secret, mode) { const id = await who(secret); return id ? read(id, mode).skill : 1000; },
    /** The flag on the leaderboard. Kept only for those who have played or signed in. */
    async country(secret, c) { const id = await who(secret), ok = !!id && !!(db.get(id, 1) || db.get(id, 2) || db.session(await idOf(secret))); if (ok) db.fly(id, tidyCountry(c)); return { ok }; },
    /** The market. The price and what somebody owns are only ever read here. */
    async buy(secret, what) {
      const id = await who(secret), x = typeof what === 'string' && item(what); if (!id || !x) return { why: 'none' }; const p = purse(id); if (p.owned.includes(x.id)) return { ...p }; if (p.coins < x.price) return { ...p, why: 'coins' };
      const w = [...(p.worn[x.kind] || ['', ''])]; w[x.sort] = x.id; const n = { coins: p.coins - x.price, owned: [...p.owned, x.id], worn: { ...p.worn, [x.kind]: w } }; db.keep(id, n); return n;
    },
    /** sort: 0 for the outfit, 1 for the power. what: something owned, or '' for the usual look. */
    async wear(secret, kind, sort, what) {
      const id = await who(secret), x = what ? item(what) : null; if (!id || !KINDS.includes(kind) || sort !== 0 && sort !== 1) return { why: 'none' }; const p = purse(id); if (what && !(x && x.kind === kind && x.sort === sort && p.owned.includes(x.id))) return { ...p, why: 'none' };
      const w = [...(p.worn[kind] || ['', ''])]; w[sort] = x ? x.id : ''; const n = { ...p, worn: { ...p.worn, [kind]: w } }; if (db.purse(id)) db.keep(id, n); return n;
    },
    /** What a player's fighters wear, for the others in the match. */
    async worn(secret) { const id = await who(secret); return id ? purse(id).worn : {}; },
    /** A player's own page: both kinds of match, and the last ones played. Only whoever has the secret can ask for it. */
    async profile(secret) {
      const id = await who(secret); if (!id) return null; turn();
      return { season: seasonFor(id), signed: !!db.session(await idOf(secret)), modes: [1, 2].map(mode => { const r = read(id, mode), k = name(r); return { points: r.points, wins: r.wins, games: r.games, streak: r.streak, best: r.best, ranked: r.ranked, rankwins: r.rankwins, rank: k.name, tier: k.tier, left: k.left, place: place(r) }; }), matches: db.history(id) };
    },
    /** key: the fingerprint of a Google account that was checked. Gives the browser a new secret for it, and the name kept there. */
    async signin(key, secret, name) {
      turn(); const old = db.account(key), id = old ? old.id : random(), h = await idOf(secret), fresh_ = random(); if (!old) db.save(key, id, cleanName(name)); if (h && !db.session(h)) merge(h, id); else if (h) db.leave(h);
      const mine = cleanName(name), called = old && !(NONAME.test(old.name) && !NONAME.test(mine)) ? old.name : mine; db.enter(await idOf(fresh_), id, now()); db.call(id, called); return { id: fresh_, name: called, back: !!old, country: db.flag(id) };
    },
    async signout(secret) { const h = await idOf(secret); if (h) db.leave(h); return { ok: true }; },
    async rename(secret, name) { const id = await who(secret); if (id) db.call(id, cleanName(name)); return { ok: !!id }; },
    /** Everything about a player goes. */
    async forget(secret) { const id = await who(secret); if (id) db.forget(id); return { ok: !!id }; },
    async board(secret, mode) {
      const id = await who(secret); turn(); const row = r => { const k = name(r); return { name: r.name, country: db.flag(r.id), medal: (b => (b ? { n: b.n, tier: b.tier } : null))(db.badges(r.id)[0]), points: r.points, wins: r.wins, games: r.games, rank: k.name, tier: k.tier, left: k.left, ranked: r.ranked }; }; mode = mode === 2 ? 2 : 1;
      return { list: db.top(mode, 100).map(r => ({ ...row(r), you: r.id === id })), count: db.count(mode), me: id ? { purse: purse(id), season: seasonFor(id), ...row(read(id, mode)), place: place(read(id, mode)), all: read(id, 1).games + read(id, 2).games } : null };
    },
  };
}
const KEEP = 20, SEATS = 10 /* browsers that can be signed in to one account */, COLS = Object.keys(fresh('', 1, ''));
/** The table in a Durable Object. sql: ctx.storage.sql */
export function sqlStore(sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS players (${COLS.map(c => `${c} ${c === 'id' || c === 'name' ? 'TEXT' : 'INTEGER'} NOT NULL`).join(', ')}, PRIMARY KEY (id, mode))`); sql.exec('CREATE INDEX IF NOT EXISTS by_points ON players (mode, points DESC)'); sql.exec('CREATE TABLE IF NOT EXISTS matches (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL)'); sql.exec('CREATE INDEX IF NOT EXISTS by_player ON matches (id, n DESC)'); sql.exec('CREATE TABLE IF NOT EXISTS accounts (key TEXT PRIMARY KEY, id TEXT NOT NULL, name TEXT NOT NULL)'); sql.exec('CREATE TABLE IF NOT EXISTS flags (id TEXT PRIMARY KEY, country TEXT NOT NULL)'); sql.exec('CREATE TABLE IF NOT EXISTS purses (id TEXT PRIMARY KEY, data TEXT NOT NULL)'); sql.exec('CREATE TABLE IF NOT EXISTS season (one INTEGER PRIMARY KEY, n INTEGER NOT NULL)'); sql.exec('CREATE TABLE IF NOT EXISTS tops (id TEXT NOT NULL, mode INTEGER NOT NULL, rp INTEGER NOT NULL, PRIMARY KEY (id, mode))'); sql.exec('CREATE TABLE IF NOT EXISTS badges (id TEXT NOT NULL, n INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (id, n))'); sql.exec('DROP TABLE IF EXISTS seen'); sql.exec('CREATE TABLE IF NOT EXISTS sessions (h TEXT PRIMARY KEY, id TEXT NOT NULL, at INTEGER NOT NULL)'); const all = (q, ...v) => sql.exec(q, ...v).toArray();
  return {
    flag: id => (all('SELECT country FROM flags WHERE id = ?', id)[0] || {}).country || '', fly(id, c) { if (c) sql.exec('INSERT OR REPLACE INTO flags (id, country) VALUES (?, ?)', id, c); else sql.exec('DELETE FROM flags WHERE id = ?', id); },
    season(n) { if (n) sql.exec('INSERT OR REPLACE INTO season (one, n) VALUES (1, ?)', n); return (all('SELECT n FROM season')[0] || { n: 0 }).n; }, tops: () => all('SELECT * FROM tops'), clearTops() { sql.exec('DELETE FROM tops'); }, top1: (id, mode) => (all('SELECT rp FROM tops WHERE id = ? AND mode = ?', id, mode)[0] || { rp: null }).rp, reach(id, mode, rp) { sql.exec('INSERT OR REPLACE INTO tops (id, mode, rp) VALUES (?, ?, ?)', id, mode, rp); },
    rankers: () => all('SELECT * FROM players WHERE rp >= 0'), award(id, b) { sql.exec('INSERT OR REPLACE INTO badges (id, n, data) VALUES (?, ?, ?)', id, b.n, JSON.stringify(b)); }, badges: id => all('SELECT data FROM badges WHERE id = ? ORDER BY n DESC LIMIT 12', id).map(r => JSON.parse(r.data)),
    purse(id) { const r = all('SELECT data FROM purses WHERE id = ?', id)[0]; return r ? JSON.parse(r.data) : null; }, keep(id, p) { if (p) sql.exec('INSERT OR REPLACE INTO purses (id, data) VALUES (?, ?)', id, JSON.stringify(p)); else sql.exec('DELETE FROM purses WHERE id = ?', id); },
    session: h => (all('SELECT id FROM sessions WHERE h = ?', h)[0] || {}).id || '', account: key => all('SELECT id, name FROM accounts WHERE key = ?', key)[0] || null, save(key, id, name) { sql.exec('INSERT INTO accounts (key, id, name) VALUES (?, ?, ?)', key, id, name); },
    enter(h, id, at) { sql.exec('INSERT INTO sessions (h, id, at) VALUES (?, ?, ?)', h, id, at); sql.exec('DELETE FROM sessions WHERE id = ? AND h NOT IN (SELECT h FROM sessions WHERE id = ? ORDER BY at DESC, rowid DESC LIMIT ?)', id, id, SEATS); }, leave(h) { sql.exec('DELETE FROM sessions WHERE h = ?', h); },
    call(id, name) { sql.exec('UPDATE accounts SET name = ? WHERE id = ?', name, id); sql.exec('UPDATE players SET name = ? WHERE id = ?', name, id); }, give(from, to) { sql.exec('UPDATE matches SET id = ? WHERE id = ?', to, from); }, drop(id) { for (const t of ['players', 'tops', 'badges']) sql.exec(`DELETE FROM ${t} WHERE id = ?`, id); },
    forget(id) { for (const t of ['players', 'matches', 'sessions', 'accounts', 'flags', 'purses', 'tops', 'badges']) sql.exec(`DELETE FROM ${t} WHERE id = ?`, id); },
    /** The last matches of each player are kept, older ones go. */
    log(id, at, m) { sql.exec('INSERT INTO matches (id, at, data) VALUES (?, ?, ?)', id, at, JSON.stringify(m)); sql.exec('DELETE FROM matches WHERE id = ? AND n NOT IN (SELECT n FROM matches WHERE id = ? ORDER BY n DESC LIMIT ?)', id, id, KEEP); },
    history: id => all('SELECT at, data FROM matches WHERE id = ? ORDER BY at DESC, n DESC LIMIT 20', id).map(r => ({ at: r.at, ...JSON.parse(r.data) })),
    get: (id, mode) => all('SELECT * FROM players WHERE id = ? AND mode = ?', id, mode)[0] || null, put: r => { sql.exec(`INSERT OR REPLACE INTO players (${COLS.join(', ')}) VALUES (${COLS.map(() => '?').join(', ')})`, ...COLS.map(c => r[c])); },
    top: (mode, n) => all('SELECT * FROM players WHERE mode = ? ORDER BY points DESC, wins DESC, id LIMIT ?', mode, n), count: mode => all('SELECT COUNT(*) AS n FROM players WHERE mode = ?', mode)[0].n,
    above: r => all('SELECT COUNT(*) AS n FROM players WHERE mode = ? AND (points > ? OR points = ? AND (wins > ? OR wins = ? AND id < ?))', r.mode, r.points, r.points, r.wins, r.wins, r.id)[0].n, legend: r => all('SELECT COUNT(*) AS n FROM players WHERE mode = ? AND rp > ?', r.mode, r.rp)[0].n < 100,
  };
}
/** The same in memory, for tests and for playing on this computer. */
export function memoryStore() {
  const M = new Map(), H = new Map(), A = new Map(), S = new Map(), F = new Map(), W = new Map(), TP = new Map(), BD = new Map(), of = mode => [...M.values()].filter(r => r.mode === mode).sort((a, b) => b.points - a.points || b.wins - a.wins || (a.id < b.id ? -1 : 1));
  let sn = 0; const gone = id => { TP.delete(id + 1); TP.delete(id + 2); BD.delete(id); };
  return { season(n) { if (n) sn = n; return sn; }, tops: () => [...TP.values()], clearTops() { TP.clear(); }, top1: (id, mode) => (TP.has(id + mode) ? TP.get(id + mode).rp : null), reach(id, mode, rp) { TP.set(id + mode, { id, mode, rp }); }, rankers: () => [...M.values()].filter(r => r.rp >= 0), award(id, b) { BD.set(id, [b, ...(BD.get(id) || []).filter(x => x.n !== b.n)].sort((x, y) => y.n - x.n)); }, badges: id => (BD.get(id) || []).slice(0, 12),
    log(id, at, m) { H.set(id, [{ at, ...m }, ...(H.get(id) || [])].slice(0, KEEP)); }, history: id => [...H.get(id) || []].sort((a, b) => b.at - a.at).slice(0, KEEP),
    flag: id => F.get(id) || '', fly(id, c) { if (c) F.set(id, c); else F.delete(id); },
    purse: id => W.get(id) || null, keep(id, p) { if (p) W.set(id, p); else W.delete(id); },
    session: h => (S.has(h) ? S.get(h) : ''), account: key => A.get(key) || null, save(key, id, name) { A.set(key, { id, name }); }, enter(h, id) { S.set(h, id); const mine = [...S].filter(x => x[1] === id); if (mine.length > SEATS) S.delete(mine[0][0]); }, leave(h) { S.delete(h); },
    call(id, name) { for (const a of A.values()) if (a.id === id) a.name = name; for (const r of M.values()) if (r.id === id) r.name = name; }, give(from, to) { if (H.has(from)) { H.set(to, [...H.get(from), ...(H.get(to) || [])]); H.delete(from); } }, drop(id) { gone(id); M.delete(id + 1); M.delete(id + 2); },
    forget(id) { gone(id); F.delete(id); W.delete(id); M.delete(id + 1); M.delete(id + 2); H.delete(id); for (const [k, v] of S) if (v === id) S.delete(k); for (const [k, a] of A) if (a.id === id) A.delete(k); }, get: (id, mode) => (M.has(id + mode) ? { ...M.get(id + mode) } : null), put: r => { M.set(r.id + r.mode, { ...r }); }, top: (mode, n) => of(mode).slice(0, n), count: mode => of(mode).length, above: r => of(r.mode).filter(o => o.id !== r.id && (o.points > r.points || o.points === r.points && (o.wins > r.wins || o.wins === r.wins && o.id < r.id))).length, legend: r => of(r.mode).filter(o => o.rp > r.rp).length < 100 };
}
