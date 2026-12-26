// What travels between a player and the match server, and how a fight is copied. Used by both sides, so it has no graphics and no clock.
/** Raise this whenever a rule changes: players with an older page are asked to reload instead of seeing a different fight. */
export const PROTO = 1;
/** Steps the server waits for a player's buttons before it goes on without them: 150 ms, the longest look back the brief allows. */
export const GRACE = 9;
/** A player may run at most this many steps ahead of the server. */
export const AHEAD = 24;
/** Steps a player with a slow line runs ahead of the server, so that the buttons still arrive in time. rtt: there and back, in ms, at its worst lately. */
export const leadFor = rtt => Math.max(0, Math.min(AHEAD - 6, Math.ceil((rtt / 2 + 25) * 0.06) - GRACE));
export const NONE = Object.freeze({ x: 0, z: 0, b: 0, ax: 0, az: 0, help: 2 });
const BYTES = 9, HELP = [2, 0.966, 0.866, 0.87], ALL = 2047, clamp = (v, m) => (v > m ? m : v < -m ? -m : v);

/** Rounds a control to what fits on the wire. Both the player's own screen and the server use the rounded one, so they agree.
 * raw keeps the whole numbers that were sent: passing a control on must not round it a second time. */
export function round(i) { const v = new DataView(new ArrayBuffer(BYTES)); put(v, 0, i); return get(v, 0); }
function put(v, o, i) { v.setUint16(o, i.b & ALL); if (i.raw) { const [x, z, a, c, h] = i.raw; v.setInt8(o + 2, x); v.setInt8(o + 3, z); v.setInt16(o + 4, a); v.setInt16(o + 6, c); v.setUint8(o + 8, h); return; } v.setInt8(o + 2, Math.round(clamp(+i.x || 0, 1) * 127)); v.setInt8(o + 3, Math.round(clamp(+i.z || 0, 1) * 127)); v.setInt16(o + 4, Math.round(clamp(+i.ax || 0, 1) * 32767)); v.setInt16(o + 6, Math.round(clamp(+i.az || 0, 1) * 32767)); const h = HELP.indexOf(i.help); v.setUint8(o + 8, h < 0 ? 0 : h); }
function get(v, o) {
  const raw = [v.getInt8(o + 2), v.getInt8(o + 3), v.getInt16(o + 4), v.getInt16(o + 6), v.getUint8(o + 8)]; let x = v.getInt8(o + 2) / 127, z = v.getInt8(o + 3) / 127, ax = v.getInt16(o + 4), az = v.getInt16(o + 6); const m = Math.sqrt(x * x + z * z), l = Math.sqrt(ax * ax + az * az); if (m > 1) { x /= m; z /= m; }
  return { x: x + 0, z: z + 0, b: v.getUint16(o) & ALL, ax: l > 100 ? ax / l : 0, az: l > 100 ? az / l : 0, help: HELP[v.getUint8(o + 8)] ?? 2, raw };
}
export const same = (a, b) => a.b === b.b && a.x === b.x && a.z === b.z && a.ax === b.ax && a.az === b.az && a.help === b.help;

/** Buttons of one fighter for steps t0, t0 + 1 and so on. mark is a number the player gives to say what its own fight looks like, with the step it is for. */
export function packInputs(who, t0, list, markT = 0, mark = 0) { const v = new DataView(new ArrayBuffer(15 + list.length * BYTES)); v.setUint8(0, 1); v.setUint8(1, who); v.setUint8(2, list.length); v.setUint32(3, t0); v.setUint32(7, markT); v.setUint32(11, mark); list.forEach((i, k) => put(v, 15 + k * BYTES, i)); return v.buffer; }
/** null when the message is not what it should be. */
export function unpackInputs(buf) { if (!(buf instanceof ArrayBuffer)) buf = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength); const v = new DataView(buf); if (buf.byteLength < 15 || v.getUint8(0) !== 1) return null; const n = v.getUint8(2); if (!n || buf.byteLength !== 15 + n * BYTES) return null; const list = []; for (let k = 0; k < n; k++) list.push(get(v, 15 + k * BYTES)); return { who: v.getUint8(1), t0: v.getUint32(3), markT: v.getUint32(7), mark: v.getUint32(11), list }; }

const flat = o => ({ ...o });
/** A separate copy of a fight. Everything that never changes during a fight is shared. */
export function clone(M) {
  const walls = M.walls.map(w => ({ ...w, posts: w.posts.slice() })), N = { ...M, A: { ...M.A, solids: walls.length ? M.base.solids.concat(...walls.map(w => w.posts)) : M.base.solids.slice() }, walls, mud: M.mud.map(flat), wins: M.wins.slice(), shots: M.shots.map(s => ({ ...s, via: s.via && s.via.slice() })), ev: [] };
  N.f = M.f.map(f => ({ ...f, m: { ...f.m } })); return N;
}
const SHARED = ['A', 'base', 'D', 'ev'];
/** The same as text, for a player who comes back in the middle of a fight. */
export const freeze = M => JSON.stringify(M, (k, v) => (SHARED.includes(k) ? undefined : v));
export function thaw(text, A, D) { const M = { ...(typeof text === 'string' ? JSON.parse(text) : text), A: { ...A }, base: A, D, ev: [] }; return clone(M); }
/** A short number for the parts of a fight that matter. Two equal fights give equal numbers. */
export function mark(M) {
  const F = new Float64Array(1), W = new Uint32Array(F.buffer); let h = 2166136261; const add = v => { F[0] = v + 0; h = Math.imul(h ^ W[0], 16777619); h = Math.imul(h ^ W[1] ^ h >>> 13, 16777619); };
  add(M.t); add(M.id); add(M.shots.length); add(M.wins[0] * 4 + M.wins[1]); for (const f of M.f) { for (const v of [f.hp, f.grey, f.chi, f.guard, f.ult, f.at, f.sn, f.nth, f.kx, f.kz, f.m.x, f.m.y, f.m.z, f.m.vx, f.m.vy, f.m.vz]) add(v || 0); } for (const s of M.shots) { add(s.x); add(s.y); add(s.z); } return h >>> 0;
}
/** For telling whether both sides use the same numbers. */
export function stamp(D) { let h = 2166136261; for (const c of JSON.stringify(D)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return `${PROTO}.${(h >>> 0).toString(36)}`; }
