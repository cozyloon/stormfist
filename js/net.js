// The line to the match server: finding a match, rooms, coming back after a lost connection, and agreeing on the time.
import { SERVER } from './config.js';
import { stamp, unpackInputs, packInputs, leadFor } from './rules/wire.js';

const LONG = 21000, base = () => (SERVER || location.origin).replace(/^http/, 'ws'), secret = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
const store = (KEEP, long) => ({ recall() { try { const s = JSON.parse(sessionStorage.getItem(KEEP)); return s && Date.now() - s.at < long ? s : null; } catch { return null; } }, remember(s) {  try { s ? sessionStorage.setItem(KEEP, JSON.stringify({ ...s, at: Date.now() })) : sessionStorage.removeItem(KEEP); } catch { /* private window: no coming back after a reload */ } } });
/** Points and ranks. id: the secret that says who this player is. */
const ask = (path, m) => fetch((SERVER || '') + path, { method: 'POST', body: JSON.stringify(m) }).then(r => (r.ok ? r.json() : Promise.reject(new Error('no answer'))));
export const askProfile = id => ask('/api/profile', { id });
/** One line that is open while this page is looked at. on(r) hears how many players are online whenever that changes, or null when it is not known. */
export function makeCrowd(id, on) {
  let ws = null, wait = 2e3, again = 0, calm = 0, seeks = false; const say = m => { if (ws && ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
  function stop() { clearTimeout(again); clearInterval(calm); const w = ws; ws = null; if (w) w.close(); }
  function start() {
    stop(); if (document.hidden) return; const w = ws = new WebSocket((SERVER || location.origin).replace(/^http/, 'ws') + '/api/here'); w.onopen = () => { wait = 2e3; say({ id: id(), seeks }); calm = setInterval(() => say('ping'), 20e3); }; w.onmessage = e => { if (w === ws) try { on(JSON.parse(e.data)); } catch { /* "pong" */ } };
    w.onclose = () => { if (w !== ws) return; stop(); on(null); again = setTimeout(start, wait * (0.7 + Math.random() * 0.6)); wait = Math.min(wait * 2, 60e3); };
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start())); addEventListener('pagehide', stop); addEventListener('pageshow', e => { if (e.persisted) start(); });
  return { start, seeks(v) { if (v !== seeks) { seeks = v; say({ seeks }); } } };
}
/** what: signin, signout, name, forget, buy or wear. */
export const askAccount = (what, m) => ask('/api/' + what, m);
export const askBoard = (id, mode) => ask('/api/board', { id, mode });
/** One line that only listens, says hello, and shows now and then that it is still there. */
export function listen(path, hello, take, ended) { const w = new WebSocket(base() + path); let t = 0; w.onopen = () => { w.send(JSON.stringify(hello)); t = setInterval(() => w.readyState === 1 && w.send('ping'), 25000); }; w.onmessage = e => { try { take(JSON.parse(e.data)); } catch { /* the answer to a ping */ } }; w.onclose = () => { clearInterval(t); ended(); }; return { send: m => w.readyState === 1 && w.send(JSON.stringify(m)), close() { w.onclose = null; clearInterval(t); w.close(1000); } }; }

/** on: { state(s), room(view), go(m), hold(m), fix(m), end(m), bye(why, front), buttons(who, t0, list), lost(back) }. who() gives { name, dev }.
 * team: this line is for a team that searches together, not for a match. It is kept open all the time, so it says little. */
export function makeNet(D, who, on, team = false) {
  const { recall, remember } = team ? store('stormfist.team', 600000) : store('stormfist.match', 60000), sort = team ? 'team' : 'custom'; const v = stamp(D); let ws = null, state = 'idle', seat = null, view = null, wanted = '', tries = 0, since = 0, timer = 0, beat = 0, rtts = [], off = 0, rtt = 0, gen = 0, calm = 0;
  const set = s => { if (state !== s) { state = s; on.state(s); } }, send = m => { if (ws && ws.readyState === 1) ws.send(m instanceof ArrayBuffer ? m : JSON.stringify(m)); }, ping = () => send({ t: 'ping', c: performance.now() });
  function close() { gen++; clearTimeout(timer); clearInterval(beat); clearInterval(calm); if (ws) { const w = ws; ws = null; try { w.close(1000); } catch { /* not open yet */ } } }
  function pong(m) { const n = performance.now(), r = n - m.c; rtts.push({ r, off: m.s + r / 2 - n }); if (rtts.length > 12) rtts.shift(); const best = rtts.reduce((a, b) => (b.r < a.r ? b : a)); off = best.off; const L = rtts.map(x => x.r).sort((a, b) => a - b); rtt = L[L.length >> 1]; }
  function open(path, hello, take, ended) {
    close(); const g = gen, w = ws = new WebSocket(base() + path); w.binaryType = 'arraybuffer'; let up = false; const slow = setTimeout(() => { if (!up) w.close(); }, 8000);
    w.onopen = () => { up = true; clearTimeout(slow); if (g === gen) { send({ t: 'hi', v, ...who(), ...hello }); clearInterval(calm); calm = setInterval(() => { if (ws && ws.readyState === 1) ws.send('ping'); }, 25000); } }; // a silent line is cut after a while
    w.onmessage = e => { if (g !== gen) return; if (typeof e.data !== 'string') { const m = unpackInputs(e.data); if (m) on.buttons(m.who, m.t0, m.list); return; } let m; try { m = JSON.parse(e.data); } catch { return; } take(m); }; w.onclose = () => { clearTimeout(slow); if (g === gen) { ws = null; clearInterval(beat); ended(up); } };
  }
  const stop = (why, front = false, mate = false, n = 0) => { close(); seat = null; view = null; remember(null); set('idle'); if (why) on.bye(why, front, mate, n); };
  function enter(path, s) {
    seat = s; rtts = []; open(path, { token: s.token, want: sort }, m => {
      switch (m.t) {
        case 'pong': pong(m); break; case 'score': on.score(m); break; case 'bye': stop(m.why, m.front, m.mate, m.n); break;
        case 'room': { const back = tries; tries = 0; view = m; seat.code = m.code; remember(seat); if (back) on.lost(false); set('room'); on.room(m); break; }
        case 'go': on.go(m); break; case 'hold': on.hold(m); break; case 'fix': on.fix(m); break; case 'end': on.end(m); break; case 'search': on.search(m.party, m.ranked); break; case 'stop': on.stop(); break; case 'voice': if (on.voice) on.voice(m); break;
      }
    }, up => { if (!seat.code) return stop(up ? 'gone' : 'offline'); if (!tries) { since = Date.now(); on.lost(true); } if (Date.now() - since > LONG) return stop('lost'); tries++; timer = setTimeout(() => enter('/api/room/' + seat.code, seat), Math.min(2500, 250 * tries)); });
    let n = 0; clearInterval(beat); const w = ws; w.addEventListener('open', () => { if (w !== ws || team) return; ping(); beat = setInterval(() => { n++; if (n < 8 || n % 8 === 0) ping(); }, 250); });
  }
  return {
    get state() { return state; }, get view() { return view; }, get rtt() { return rtt; }, get up() { return !!ws && ws.readyState === 1; }, get since() { return since; }, version: v,
    /** The server's clock, in ms. */
    now: () => performance.now() + off,
    get lead() { const L = rtts.slice(-8).map(x => x.r).sort((a, b) => a - b); return leadFor(L.length ? L[Math.max(0, L.length - 2)] : 0); },
    /** o: { mode: 1 or 2 on each side, same: this kind of device only, party: the team's secret, front }. */
    find(o = {}) { tries = 0; since = Date.now(); set('queue'); open('/api/queue', o, m => { if (m.t === 'found') enter('/api/room/' + m.code, { token: m.token, code: m.code }); else if (m.t === 'bye') stop(m.why, false, false, m.n); }, () => { if (state === 'queue') stop('offline'); }); },
    create() { tries = 0; set('joining'); enter(team ? '/api/team/new' : '/api/room/new', { token: secret(), code: '' }); }, join(code) { tries = 0; set('joining'); enter('/api/room/' + code, { token: secret(), code: '', }); },
    /** Back into a match after the page was reloaded. */
    back() { const s = recall(); if (!s || !s.code) return false; tries = 0; set('joining'); enter('/api/room/' + s.code, s); return true; },
    send, leave() { if (state === 'room') send({ t: 'leave' }); const w = ws; ws = null; gen++; clearTimeout(timer); clearInterval(beat); clearInterval(calm); if (w) setTimeout(() => { try { w.close(1000); } catch { /* closed */ } }, 150); seat = null; view = null; tries = 0; remember(null); set('idle'); },
    buttons(t0, list, m) { if (view) send(packInputs(view.you, t0, list, m[0], m[1])); },
  };
}
