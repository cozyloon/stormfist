// Finding somebody to play two against two with: a team of two with a code, and the list of players who look for one.
import { makeNet, listen } from './net.js';

/** on: { change(), search(party), stop(), news(why) }. fighter() is the character this player uses now, shown in the list. */
export function makeTeam(D, who, fighter, on) {
  const nothing = () => {}; let list = [], board = null, wantList = false, wantPost = false, again = 0;
  const net = makeNet(D, who, { state: () => on.change(), lost: nothing, go: nothing, hold: nothing, fix: nothing, end: nothing, buttons: nothing, score: nothing, room: () => { if (mate()) wantPost = false; post(); line(); on.change(); }, bye: why => { wantPost = false; line(); on.stop(); on.news(why); on.change(); }, search: (p, ranked) => on.search(p, ranked), stop: () => on.stop(), voice: m => on.voice && on.voice(m) }, true);
  const V = () => net.view, mate = () => (V() ? V().seats[1 - V().you] : null), mine = () => (V() ? V().seats[V().you] : null);
  const post = () => { if (board) board.send({ t: 'post', code: wantPost && V() && !mate() ? V().code : '', kind: fighter(), name: who().name }); };
  /** The list is only asked for while somebody looks at it or is on it. */
  function line() {
    const need = wantList || wantPost; if (!need && board) { board.close(); board = null; list = []; } if (need && !board) { clearTimeout(again); board = listen('/api/queue', { t: 'hi', board: true, v: net.version, ...who() }, m => { if (m.t === 'board') { list = m.list; if (!list.some(p => V() && p.code === V().code)) post(); on.change(); } }, () => { board = null; list = []; on.change(); if (wantList || wantPost) again = setTimeout(line, 4000); }); }
  }
  return {
    get on() { return net.state === 'room'; }, get busy() { return net.state === 'joining'; }, get view() { return V(); }, get mate() { return mate(); }, get mine() { return mine(); }, get listed() { return wantPost; },
    /** Others who look for a teammate. */
    get list() { return list.filter(p => !V() || p.code !== V().code); },
    create: () => net.create(), join: c => net.join(c), leave() { wantPost = false; net.leave(); line(); on.change(); }, back: () => net.back(),
    ready: (v, ranked = false) => net.send({ t: 'ready', on: v, ranked }), /** In a match now, or back from it. */ playing(v) { if (V()) net.send({ t: 'busy', on: v }); },
    watch(v) { if (wantList !== v) { wantList = v; line(); } }, post(v) { wantPost = v; line(); post(); on.change(); }, changed: post, send: m => net.send(m),
  };
}
