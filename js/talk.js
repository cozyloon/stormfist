// The microphone and speaker buttons: who the teammate is right now, and where on the screen the buttons are.
import { settings, save } from './settings.js';
import { ACTIONS, keysOf } from './input.js';
import { makeVoice, speakers } from './voice.js';
const $ = q => document.querySelector(q), WHY = { NotAllowedError: 'The microphone is blocked. Allow it for this page in the browser.', NotFoundError: 'No microphone found.', NotReadableError: 'Another program is using the microphone.' };
/** Phones of one maker want to be told that the page records as well as plays. */
const session = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch { /* only Safari has this */ } };
/** Who I can talk to: the other one in my team, or in a 2v2 match without a team the one who fights on my side. Never a bot or an opponent. */
export function partner(team, match) {
  if (team && team.seats[1 - team.you]) return { line: 'team', you: team.you, mate: 1 - team.you, name: team.seats[1 - team.you].name, key: `team ${team.code} ${team.you} ${team.seats[1 - team.you].name}` };
  if (!match || match.seats.length < 4) return null; const j = (match.you + 2) % 4, s = match.seats[j]; return s && !s.bot && match.seats[match.you] ? { line: 'match', you: match.you, mate: j, name: s.name, key: `match ${match.code} ${match.you} ${s.name}` } : null;
}
export function makeTalk({ net, team, mode, sound }) {
  const box = $('#talk'), mic = $('#talk [data-v=mic]'), ear = $('#talk [data-v=ear]'), who = $('#talk b'), note = $('#talk p'); let P = null, noteT = 0, low = false, was = '';
  const say = t => { note.textContent = t; clearTimeout(noteT); noteT = setTimeout(() => { note.textContent = ''; }, 6000); };
  const voice = makeVoice({ me: () => (P ? String(P.you) : ''), send: d => { if (P) (P.line === 'team' ? team : net).send({ t: 'voice', d }); }, out: speakers(), ear: settings.ear !== false, change: () => paint(), blocked: () => say(`${P ? P.name : 'Your teammate'} cannot be reached by voice. One of your networks blocks it.`),
    media: async c => { session('play-and-record'); try { return await navigator.mediaDevices.getUserMedia(c); } catch (e) { session('playback'); throw e; } } });
  if (!voice.ear) voice.setEar(false);
  function paint() {
    const m = P ? voice.mark(String(P.mate)) : 0, k = [!!P, P && P.name, m, voice.mic, voice.asking, voice.ear].join('|'); if (low !== voice.heard) sound.quiet(low = voice.heard); if (k === was) return; was = k; box.hidden = !P || !voice.can; if (!P) return;
    for (const [b, on, t, key] of [[mic, voice.mic, 'Microphone', 'Y'], [ear, voice.ear, 'Speaker', 'U']]) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.title = `${t} ${on ? 'on' : 'off'} (${key})`; } mic.classList.toggle('wait', voice.asking); who.textContent = P.name; who.className = ['', 'mic', 'mic loud'][m];
  }
  async function flip(b) { sound.wake(); note.textContent = ''; if (b === ear) { voice.setEar(!voice.ear); settings.ear = voice.ear; save(); return; } const on = !voice.mic && !voice.asking, why = await voice.setMic(on); if (!voice.mic) session('playback'); sound.wake(); if (why) say(WHY[why] || 'The microphone did not start.'); }
  for (const b of [mic, ear]) b.onclick = e => { e.stopPropagation(); flip(b); if (mode() === 'play') b.blur(); };
  /** Y and U, unless the player has given that key to something else or is writing. */
  addEventListener('keydown', e => { if (!P || e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.code !== 'KeyY' && e.code !== 'KeyU' || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !/^(radio|checkbox|range)$/.test(e.target.type) || ACTIONS.some(a => keysOf(a[0]).includes(e.code))) return; flip(e.code === 'KeyY' ? mic : ear); });
  /** The buttons move to a free place on the screen that is open. */
  function place() { const m = mode(), to = m === 'play' ? $('#hud') : m === 'pause' ? $('#how') : m === 'select' ? $('#mate') : m === 'room' ? $('.roomhead > div') : m === 'result' ? $('#rematch') : !$('#searching').hidden ? $('#searching') : $('#team'); if (to.id === 'how' || to.id === 'rematch') { if (box.nextElementSibling !== to) to.before(box); } else if (box.parentNode !== to) to.append(box); }
  function tick() {
    const Q = partner(team.on ? team.view : null, net.state === 'room' ? net.view : null); if ((Q && Q.key) !== (P && P.key)) { voice.clear(); session('playback'); note.textContent = ''; P = Q; if (P) { voice.roster([String(P.you), String(P.mate)]); voice.hello(); } } else P = Q;
    if (P) { place(); voice.tick(); } paint();
  }
  setInterval(tick, 200);
  return { voice, get partner() { return P; }, tick, /** Something from the other browser, over the line it came on. */ hear(line, m) { if (!P || P.line !== line) tick(); if (P && P.line === line && m.i === P.mate && m.d && typeof m.d === 'object') voice.hear({ ...m.d, i: String(m.i) }); }, /** The line is back after a break. */ back() { if (P) voice.hello(); } };
}
