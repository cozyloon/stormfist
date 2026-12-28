// The queue for random opponents, one against one or two against two, and the list of players who look for a teammate.
import { cleanName, KINDS } from './room.js';
const WAIT = 30e3 /* after this long, skill does not matter */, hand = d => (d === 'touch' ? 'touch' : d === 'pad' ? 'pad' : 'keys'), sort = d => (d === 'touch' ? 'touch' : 'computer');

/** on.send(id, message), on.shut(id), on.room(code, tokens) opens a room and returns a promise. */
export function makeQueue({ version, now, code, token, on, arenas = [] }) {
  const wait = new Map();
  /** Those who search together are one unit, and only once all of them are here. */
  function units(mode, ranked) {
    const by = new Map(); for (const [id, p] of wait) { if (p.mode !== mode || p.ranked !== ranked) continue; const k = p.party || id; if (!by.has(k)) by.set(k, { ids: [], front: 0, since: Infinity, party: !!p.party }); const u = by.get(k); u.ids.push(id); u.front = Math.max(u.front, p.front); u.since = Math.min(u.since, p.since); }
    return [...by.values()].filter(u => u.ids.length === (u.party ? 2 : 1)).sort((a, b) => b.front - a.front || a.since - b.since);
  }
  /** The battleground a unit asks for, or '' when any will do. Teammates who ask for different ones get any. */
  const ground = u => { const G = [...new Set(u.ids.map(i => wait.get(i).ground).filter(Boolean))]; return G.length === 1 ? G[0] : ''; };
  /** "Same kind of device only" counts between strangers. Teammates chose each other. */
  const fits = (a, b) => (!ground(a) || !ground(b) || ground(a) === ground(b)) && a.ids.every(i => b.ids.every(j => { const p = wait.get(i), q = wait.get(j); return !p.same && !q.same || sort(p.dev) === sort(q.dev); }));
  /** How far apart in skill two units may be. It grows while they wait, and after half a minute anybody will do. Whoever was left behind has waited enough. */
  const skill = u => u.ids.reduce((a, i) => a + wait.get(i).skill, 0) / u.ids.length, near = (a, b) => { const t = a.front || b.front ? WAIT : now() - Math.min(a.since, b.since); return t >= WAIT || Math.abs(skill(a) - skill(b)) <= 150 + t * 0.02; };
  /** Units that fill every place and suit each other. Whoever waits longest chooses first, and gets those of the closest skill. */
  function choose(L, places) {
    let tries = 4000; const go = (L, from, got, n) => { if (n === places) return got; for (let k = from; k < L.length && tries-- > 0; k++) { const u = L[k]; if (n + u.ids.length <= places && got.every(g => fits(g, u) && near(g, u))) { const r = go(L, k + 1, [...got, u], n + u.ids.length); if (r) return r; } } return null; };
    for (let i = 0; i < L.length; i++) { const u = L[i], s = skill(u), r = go(L.slice(i + 1).map(x => [x, Math.abs(skill(x) - s)]).sort((a, b) => a[1] - b[1]).map(x => x[0]), 0, [u], u.ids.length); if (r) return r; } return null;
  }
  /** Who gets which seat: 0 and 2 against 1 and 3. A team stays together. Of four strangers the best and the weakest play together. */
  function seats(got, places) { if (places === 2) return got.map(u => u.ids[0]); const two = got.filter(u => u.ids.length === 2), one = got.filter(u => u.ids.length === 1).map(u => u.ids[0]).sort((a, b) => wait.get(b).skill - wait.get(a).skill), A = two[0] ? two[0].ids : [one[0], one[3]], B = two[1] ? two[1].ids : two[0] ? [one[0], one[1]] : [one[1], one[2]]; return [A[0], B[0], A[1], B[1]]; }
  async function pair() {
    for (const [mode, ranked] of [[1, false], [2, false], [1, true], [2, true]]) for (;;) {
      const got = choose(units(mode, ranked), mode * 2); if (!got) break; const want = got.map(ground).find(Boolean) || '', S = seats(got, mode * 2), P = S.map(id => wait.get(id)); S.forEach(id => wait.delete(id)); const c = code(), T = S.map(() => token());
      try { await on.room(c, T, { ground: want, ids: P.map(p => p.id), ranked, ranks: P.map(p => p.rank) }); } catch { S.forEach((id, i) => wait.set(id, P[i])); return; }
      S.forEach((id, i) => { on.send(id, { t: 'found', code: c, token: T[i], name: P[i ^ 1].name }); on.shut(id, 'found'); });
    }
    if (wait.size > 1 && [...wait.values()].some(p => now() - p.since < WAIT + 5e3)) on.later?.(5e3); // time alone can make two of them suit each other
  }
  return {
    get size() { return wait.size; }, wait,
    /** Returns null, or a reason why not. */
    join(id, m, rank = null, skill = 1000) {
      if (m.v !== version) return 'old'; const mode = m.mode === 2 ? 2 : 1, party = mode === 2 && typeof m.party === 'string' && /^[0-9a-f]{32}$/.test(m.party) ? m.party : ''; if (party && [...wait.values()].filter(p => p.party === party).length > 1) return 'none'; const mate = party && [...wait.values()].find(p => p.party === party); if (mate && rank && mate.rank && rank.tier >= 0 && mate.rank.tier >= 0 && Math.abs(rank.tier - mate.rank.tier) > 2) return 'rankfar';
      wait.set(id, { name: cleanName(m.name), dev: hand(m.dev), since: now(), front: m.front ? 1 : 0, mode, party, same: !!m.same, ground: arenas.includes(m.ground) ? m.ground : '', ranked: !!rank, rank, skill, id: typeof m.id === 'string' ? m.id.slice(0, 32) : '' }); on.send(id, { t: 'waiting' }); return null;
    },
    pair, drop(id) { wait.delete(id); },
  };
}

/** Everybody who has the Team page open sees who looks for a teammate. Being on the list lasts as long as the line. */
export function makeBoard({ version, now, on }) {
  const at = new Map(); const CODE = /^[2-9A-HJKMNP-Z]{6}$/, MOST = 30;
  const list = () => [...at.values()].filter(p => p.code).sort((a, b) => b.since - a.since).slice(0, MOST).map(({ name, dev, code, kind }) => ({ name, dev, code, kind })), show = () => { const L = list(); for (const id of at.keys()) on.send(id, { t: 'board', list: L }); };
  return {
    at, join(id, m) { if (m.v !== version) return 'old'; at.set(id, { name: cleanName(m.name), dev: hand(m.dev), code: '', kind: 'fire', since: now() }); on.send(id, { t: 'board', list: list() }); return null; },
    /** code: the team that has a free place, or nothing to be taken off the list. */
    post(id, m) { const p = at.get(id); if (!p) return; const code = typeof m.code === 'string' && CODE.test(m.code) ? m.code : '', kind = KINDS.includes(m.kind) ? m.kind : p.kind; if (m.name) p.name = cleanName(m.name); if (p.code === code && p.kind === kind) return; if (!p.code) p.since = now(); p.code = code; p.kind = kind; show(); return p; },
    drop(id) { const p = at.get(id); at.delete(id); if (p && p.code) show(); },
  };
}
