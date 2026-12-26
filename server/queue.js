// The queue for a random opponent. The first two who can play each other are put in a room together.
import { cleanName } from './room.js';
/** on.send(id, message), on.shut(id), on.room(code, tokens) opens a room and returns a promise. */
export function makeQueue({ version, now, code, token, on }) {
  const wait = new Map();
  async function pair() {
    while (wait.size > 1) {
      const L = [...wait].sort((a, b) => b[1].front - a[1].front || a[1].since - b[1].since), [a, b] = L; wait.delete(a[0]); wait.delete(b[0]); const c = code(), T = [token(), token()];
      try { await on.room(c, T); } catch { for (const [id, p] of [a, b]) wait.set(id, p); return; }
      [a, b].forEach(([id, p], i) => { on.send(id, { t: 'found', code: c, token: T[i], name: [b, a][i][1].name }); on.shut(id, 'found'); });
    }
  }
  return {
    get size() { return wait.size; }, wait,
    /** Returns null, or a reason why not. */
    join(id, m) { if (m.v !== version) return 'old'; const p = { name: cleanName(m.name), since: now(), front: m.front ? 1 : 0 }; wait.set(id, p); on.send(id, { t: 'waiting' }); return null; },
    pair, drop(id) { wait.delete(id); },
  };
}
