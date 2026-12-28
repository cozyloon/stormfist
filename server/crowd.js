// How many players have the game open, told to all of them as it changes. Every page keeps one line open; an open line that is quiet costs nothing.
import { idOf } from './ranks.js';
const QUIET = 50e3 /* pages say "ping" every 20 seconds: after this long without one, a line is dead */, GATHER = 300;

/** lines(): all open lines. beat(line): when it last said "ping", or 0. later(ms): calls again() after that time. */
export function hostCrowd({ now, lines, beat = l => l.beat || 0, later = () => {} }) {
  let timer = 0, due = false; const here = () => lines().filter(l => l.who && !l.gone);
  function count() { const by = new Map(); for (const l of here()) by.set(l.who.id, by.get(l.who.id) || l.who.seeks); return { online: by.size, seeking: [...by.values()].filter(Boolean).length }; }
  /** What happens within a moment is told once. */
  function tell() { if (!timer) timer = setTimeout(() => { timer = 0; const m = JSON.stringify(count()); for (const l of here()) if (l.told !== m) { l.told = m; try { l.send(m); } catch { l.gone = true; } } watch(); }, GATHER); }
  /** Lines that broke without a word are looked for, but only while somebody else would see it. */
  function watch() { if (!due && here().length > 1) { due = true; later(30e3); } }
  return {
    count, async message(l, d) {
      if (typeof d !== 'string' || d.length > 120) return; if (d === 'ping') { l.beat = now(); return; } let m = null; try { m = JSON.parse(d); } catch { return; } const id = l.who ? l.who.id : await idOf(m && m.id), seeks = !!(m && m.seeks); if (!id || l.gone || l.who && l.who.seeks === seeks) return;
      l.who = { id, seeks, at: l.who ? l.who.at : now() }; if (l.keep) l.keep(l.who); tell();
    },
    closed(l) { if (l.gone) return; l.gone = true; tell(); },
    again() { due = false; for (const l of here()) if (now() - Math.max(l.who.at, beat(l)) > QUIET) { l.gone = true; l.close(1001, 'quiet'); tell(); } watch(); },
  };
}
