// The line to the match server: finding a match, rooms, coming back after a lost connection, and agreeing on the time.
import { SERVER } from './config.js';
import { stamp, unpackInputs, packInputs, leadFor } from './rules/wire.js';

const KEEP = 'stormfist.match', LONG = 21000, base = () => (SERVER || location.origin).replace(/^http/, 'ws'), secret = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
const recall = () => { try { const s = JSON.parse(sessionStorage.getItem(KEEP)); return s && Date.now() - s.at < 60000 ? s : null; } catch { return null; } }, remember = s => { try { s ? sessionStorage.setItem(KEEP, JSON.stringify({ ...s, at: Date.now() })) : sessionStorage.removeItem(KEEP); } catch { /* private window: no coming back after a reload */ } };

/** on: { state(s), room(view), go(m), hold(m), fix(m), end(m), bye(why, front), buttons(who, t0, list), lost(back) }. who() gives { name, dev }. */
export function makeNet(D, who, on) {
  const v = stamp(D); let ws = null, state = 'idle', seat = null, view = null, wanted = '', tries = 0, since = 0, timer = 0, beat = 0, rtts = [], off = 0, rtt = 0, gen = 0;
  const set = s => { if (state !== s) { state = s; on.state(s); } }, send = m => { if (ws && ws.readyState === 1) ws.send(m instanceof ArrayBuffer ? m : JSON.stringify(m)); }, ping = () => send({ t: 'ping', c: performance.now() });
  function close() { gen++; clearTimeout(timer); clearInterval(beat); if (ws) { const w = ws; ws = null; try { w.close(1000); } catch { /* not open yet */ } } }
  function pong(m) { const n = performance.now(), r = n - m.c; rtts.push({ r, off: m.s + r / 2 - n }); if (rtts.length > 12) rtts.shift(); const best = rtts.reduce((a, b) => (b.r < a.r ? b : a)); off = best.off; const L = rtts.map(x => x.r).sort((a, b) => a - b); rtt = L[L.length >> 1]; }
  function open(path, hello, take, ended) {
    close(); const g = gen, w = ws = new WebSocket(base() + path); w.binaryType = 'arraybuffer'; let up = false; const slow = setTimeout(() => { if (!up) w.close(); }, 8000);
    w.onopen = () => { up = true; clearTimeout(slow); if (g === gen) send({ t: 'hi', v, ...who(), ...hello }); }; w.onmessage = e => { if (g !== gen) return; if (typeof e.data !== 'string') { const m = unpackInputs(e.data); if (m) on.buttons(m.who, m.t0, m.list); return; } let m; try { m = JSON.parse(e.data); } catch { return; } take(m); }; w.onclose = () => { clearTimeout(slow); if (g === gen) { ws = null; clearInterval(beat); ended(up); } };
  }
  const stop = (why, front = false) => { close(); seat = null; view = null; remember(null); set('idle'); if (why) on.bye(why, front); };
  function enter(path, s) {
    seat = s; rtts = []; open(path, { token: s.token }, m => {
      switch (m.t) {
        case 'pong': pong(m); break; case 'bye': stop(m.why, m.front); break;
        case 'room': { const back = tries; tries = 0; view = m; seat.code = m.code; remember(seat); if (back) on.lost(false); set('room'); on.room(m); break; }
        case 'go': on.go(m); break; case 'hold': on.hold(m); break; case 'fix': on.fix(m); break; case 'end': on.end(m); break;
      }
    }, up => { if (!seat.code) return stop(up ? 'gone' : 'offline'); if (!tries) { since = Date.now(); on.lost(true); } if (Date.now() - since > LONG) return stop('lost'); tries++; timer = setTimeout(() => enter('/api/room/' + seat.code, seat), Math.min(2500, 250 * tries)); });
    let n = 0; clearInterval(beat); const w = ws; w.addEventListener('open', () => { if (w !== ws) return; ping(); beat = setInterval(() => { n++; if (n < 8 || n % 8 === 0) ping(); }, 250); });
  }
  return {
    get state() { return state; }, get view() { return view; }, get rtt() { return rtt; }, get up() { return !!ws && ws.readyState === 1; }, get since() { return since; }, version: v,
    /** The server's clock, in ms. */
    now: () => performance.now() + off,
    get lead() { const L = rtts.slice(-8).map(x => x.r).sort((a, b) => a - b); return leadFor(L.length ? L[Math.max(0, L.length - 2)] : 0); },
    find(front = false) { tries = 0; since = Date.now(); set('queue'); open('/api/queue', { front }, m => { if (m.t === 'found') enter('/api/room/' + m.code, { token: m.token, code: m.code }); else if (m.t === 'bye') stop(m.why); }, () => { if (state === 'queue') stop('offline'); }); },
    create() { tries = 0; set('joining'); enter('/api/room/new', { token: secret(), code: '' }); }, join(code) { tries = 0; set('joining'); enter('/api/room/' + code, { token: secret(), code: '', }); },
    /** Back into a match after the page was reloaded. */
    back() { const s = recall(); if (!s || !s.code) return false; tries = 0; set('joining'); enter('/api/room/' + s.code, s); return true; },
    send, leave() { if (state === 'room') send({ t: 'leave' }); const w = ws; ws = null; gen++; clearTimeout(timer); clearInterval(beat); if (w) setTimeout(() => { try { w.close(1000); } catch { /* closed */ } }, 150); seat = null; view = null; tries = 0; remember(null); set('idle'); },
    buttons(t0, list, m) { if (view) send(packInputs(view.you, t0, list, m[0], m[1])); },
  };
}
