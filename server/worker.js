// The match server on Cloudflare. The game's own files are served by Cloudflare without running this.
// One Queue for everybody who presses Find match or looks for a teammate, and one Room for each match and each team. Lines are "hibernatable": a room where people only wait costs nothing.
import { DurableObject } from 'cloudflare:workers';
import data from '../data/battlegrounds.json';
import D from '../data/combat.json';
import { hostRoom, hostQueue, makeCode } from './lines.js';
import { makeRanks, sqlStore } from './ranks.js';
import { hostCrowd } from './crowd.js';
import { makeGoogle } from './google.js';
import { PATHS, answer } from './api.js';
import { GOOGLE } from '../js/config.js';
const bytes = n => crypto.getRandomValues(new Uint8Array(n)), now = () => Date.now();

const google = makeGoogle({ client: GOOGLE, now });
const ledger = env => env.RANKS.get(env.RANKS.idFromName('all'));
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname; if (path === '/api/up') return Response.json({ ok: true }); if (PATHS.includes(path) && req.method === 'POST') return Response.json(await answer(path, await req.text(), ledger(env), google)); if (req.headers.get('Upgrade') !== 'websocket') return new Response('Not found', { status: 404 });
    if (path === '/api/here') return env.CROWD.get(env.CROWD.idFromName('all')).fetch(req);
    if (path === '/api/queue') return env.QUEUE.get(env.QUEUE.idFromName('all')).fetch(req);
    if (path === '/api/room/new' || path === '/api/team/new') { for (let k = 0; k < 5; k++) { const code = makeCode(bytes), room = env.ROOM.get(env.ROOM.idFromName(code)); if (await room.open(code, path === '/api/team/new' ? 'team' : 'custom', null)) return room.fetch(req); } return new Response('Busy', { status: 503 }); }
    const m = /^\/api\/room\/([2-9A-HJKMNP-Z]{6})$/.exec(path); return m ? env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req) : new Response('Not found', { status: 404 });
  },
};

/** One object for each connection, kept between messages. What must survive a sleep is attached to the connection itself. */
const known = new WeakMap();
function line(ws) { let l = known.get(ws); if (!l) { const a = ws.deserializeAttachment() || {}; l = { ws, seat: a.seat ?? -1, who: a.who, send: d => ws.send(d), close: (c, w) => { try { ws.close(c, w); } catch { /* already closed */ } }, mark: seat => ws.serializeAttachment({ seat }), keep: who => ws.serializeAttachment({ who }) }; known.set(ws, l); } return l; }
class Lines extends DurableObject {
  /** A line that is silent for long gets cut on the way. The answer to "ping" is given without waking anything. */
  constructor(ctx, env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); }
  fetch() { const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b); return new Response(null, { status: 101, webSocket: a }); }
  webSocketMessage(ws, d) { return this.host.message(line(ws), d); }
  webSocketClose(ws) { this.host.closed(line(ws)); }
  webSocketError(ws) { this.host.closed(line(ws)); }
}
export class Room extends Lines {
  constructor(ctx, env) { super(ctx, env); ctx.blockConcurrencyWhile(async () => { const saved = await ctx.storage.get('room') || null; this.host = hostRoom({ data, D, now, random: Math.random, saved, lines: ctx.getWebSockets().map(line), save: s => { ctx.storage.put('room', s); }, wipe: () => { ctx.storage.deleteAll(); }, worn: id => ledger(env).worn(id), score: r => ledger(env).report({ who: r.who, names: r.names, winner: r.winner, ranked: r.ranked, left: r.left, secs: r.secs, kinds: r.kinds, dealt: r.dealt, best: r.best, wins: r.wins, arena: r.arena }), log: r => console.log(JSON.stringify({ match: r.why, secs: r.secs, kinds: r.kinds, winner: r.winner, fixes: r.fixes, late: r.late })) }); }); }
  open(code, kind, tokens, o) { return this.host.open(code, kind, tokens, o); }
}
export class Queue extends Lines {
  constructor(ctx, env) { super(ctx, env); this.host = hostQueue({ D, now, bytes, lines: ctx.getWebSockets().map(line), make: (code, T, o) => env.ROOM.get(env.ROOM.idFromName(code)).open(code, 'random', T, o), gate: (id, mode) => ledger(env).gate(id, mode), skill: (id, mode) => ledger(env).skill(id, mode).catch(() => 1000), later: ms => { ctx.storage.setAlarm(Date.now() + ms); }, arenas: data.arenas.map(a => a.id) }); }
  alarm() { return this.host.again(); }
}
/** Everybody who has the game open, for the number in the menu. */
export class Crowd extends Lines {
  constructor(ctx, env) { super(ctx, env); this.host = hostCrowd({ now, lines: () => ctx.getWebSockets().map(line), beat: l => +(ctx.getWebSocketAutoResponseTimestamp(l.ws) || 0), later: ms => { ctx.storage.setAlarm(Date.now() + ms); } }); }
  alarm() { this.host.again(); }
}
/** One object that keeps everybody's points and ranks. */
export class Ranks extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.ranks = makeRanks({ db: sqlStore(ctx.storage.sql), now }); }
  report(m) { return this.ranks.report(m); }
  gate(id, mode) { return this.ranks.gate(id, mode); }
  skill(id, mode) { return this.ranks.skill(id, mode); }
  country(id, c) { return this.ranks.country(id, c); }
  profile(id) { return this.ranks.profile(id); }
  signin(key, id, name) { return this.ranks.signin(key, id, name); }
  signout(id) { return this.ranks.signout(id); }
  rename(id, name) { return this.ranks.rename(id, name); }
  forget(id) { return this.ranks.forget(id); }
  buy(id, x) { return this.ranks.buy(id, x); }
  wear(id, kind, sort, x) { return this.ranks.wear(id, kind, sort, x); }
  worn(id) { return this.ranks.worn(id); }
  board(id, mode) { return this.ranks.board(id, mode); }
}
