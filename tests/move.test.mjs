import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { makeArena, blocked, cast } from '../js/rules/arena.js'; import { step, spawn, BTN, EV, MOVE, R, heightOf } from '../js/rules/move.js'; import { rng } from '../js/math.js';
const D = JSON.parse(fs.readFileSync(new URL('../data/battlegrounds.json', import.meta.url))), T = makeArena(D, 'temple'), flat = { ...T, solids: [], zones: [] };
const run = (s, A, n, f) => { for (let i = 0; i < n; i++) step(s, typeof f === 'function' ? f(i, s) : f, A); return s; }, on = (x, z, b = 0) => ({ x, z, b });
const wall = T.solids.find(o => o.k === 'wall' && o.x1 - o.x0 === 1 && o.x0 < 0); // a prayer wall running along z at x = -14

test('running reaches full speed quickly and stops quickly', () => {
  const s = run(spawn(0, -10), flat, 10, on(0, 1)); assert.ok(s.vz > 6.29); run(s, flat, 7, on(0, 0)); assert.equal(s.vz, 0); run(s, flat, 20, on(0, 1, BTN.sprint)); assert.ok(Math.abs(s.vz - 6.3 * 1.35) < 0.01);
});
test('jump heights: a tap is lower than a hold, and the second jump goes higher', () => {
  const top = f => { const s = spawn(), m = []; run(s, flat, 90, i => { m.push(s.y); return f(i); }); return Math.max(...m); };
  const tap = top(i => on(0, 0, i < 2 ? 1 : 0)), hold = top(() => on(0, 0, 1)), two = top(i => on(0, 0, i < 18 || i > 20 ? 1 : 0)); assert.ok(tap < 0.75 && hold > 1.2 && hold < 1.4 && two > 2.2 && two < 2.6, `${tap} ${hold} ${two}`);
});
test('a jump pressed 8 steps before landing still happens, 9 does not', () => {
  const fly = press => { const s = spawn(); let land = 0, again = 0; s.dj = 0; for (let i = 0; i < 90; i++) { step(s, on(0, 0, i < 20 || i === press ? 1 : 0), flat); s.dj = 0; if (s.ev & EV.land && !land) land = i; if (i > 25 && s.ev & EV.jump) again = 1; } return [land, again]; };
  const [land] = fly(-1); assert.ok(land > 30); assert.equal(fly(land + 1 - 8)[1], 1); assert.equal(fly(land + 1 - 9)[1], 0);
});
test('a jump still works just after leaving an edge', () => {
  const s = spawn(0, 0); s.y = 1.2; let left = 0, ok = 0; run(s, T, 80, i => { if (s.mode === 'air' && !left) left = i; if (left && s.ev & EV.jump) ok = 1; return on(1, 0, left && i === left + 3 ? 1 : 0); }); assert.ok(left && ok);
});
test('dodge covers about 3.5 m, then waits 0.6 seconds', () => { const s = spawn(0, 0); step(s, on(1, 0, 2), flat); run(s, flat, 25, on(0, 0)); assert.ok(s.x > 3.2 && s.x < 4.2, String(s.x)); assert.ok(s.cool > 0); const x = s.x; step(s, on(1, 0, 2), flat); assert.notEqual(s.mode, 'dodge'); assert.ok(s.x - x < 0.2); });
test('slide needs speed, goes low and carries into a jump', () => { const s = spawn(); step(s, on(0, 0, 4), flat); assert.equal(s.mode, 'ground'); run(s, flat, 12, on(0, 1)); step(s, on(0, 1, 4), flat); assert.equal(s.mode, 'slide'); assert.ok(heightOf(s) < 1); run(s, flat, 5, on(0, 1, 4)); step(s, on(0, 1, 5), flat); assert.equal(s.mode, 'air'); assert.ok(s.vz > 8); });
test('a wall run holds the face for over 5 m, then a wall jump leaves it', () => {
  const s = spawn(wall.x1 + 0.75, wall.z0 + 0.3); s.vz = 6; let z0 = null, ran = 0, out = 0, i = 0;
  while (i++ < 100 && !out) { step(s, on(-0.45, 0.89, i < 14 || ran > 5 ? 1 : 0), T); if (s.mode === 'wall') { z0 ??= s.z; ran = s.z - z0; assert.ok(Math.abs(s.x - wall.x1 - R) < 0.02); assert.ok(s.y > 0.5); } if (s.ev & EV.wallJump) out = 1; }
  assert.ok(ran > 5 && out, ran + ' ' + out); run(s, T, 12, on(0, 1)); assert.ok(s.x > wall.x1 + 0.9, 'left the wall ' + s.x);
});
test('running straight at a 4 m wall and jumping twice ends on top of it', () => { const s = spawn(wall.x1 + 2.5, -2); run(s, T, 200, i => { return on(s.y > 3.95 || s.mode === 'mantle' && s.t > 13 ? 0 : -1, 0, (i > 14 && i < 30) || (i > 33 && i < 60) ? 1 : 0); }); assert.ok(Math.abs(s.y - 4) < 1e-6, String(s.y)); });
test('the bell platform can be walked up by its steps', () => { const s = spawn(0, -8); run(s, T, 70, on(0, 1)); assert.ok(Math.abs(s.y - 1.2) < 1e-6 && s.ev >= 0, String(s.y)); });
test('wind lifts anyone who enters', () => { const s = spawn(18.5, -16); let hi = 0; run(s, T, 100, () => { hi = Math.max(hi, s.y); return on(0, -1); }); assert.ok(hi > 3.5, String(hi)); });
test('no stick, no sliding: a body at rest never moves', () => { const s = spawn(3, 3); run(s, T, 600, on(0, 0)); assert.deepEqual([s.x, s.y, s.z, s.vx, s.vz], [3, 0, 3, 0, 0]); });
test('the camera line stops at walls', () => { assert.ok(cast(T, wall.x1 + 2, 1.5, -2, -1, 0, 0, 6, 0.2) < 1.81); assert.equal(cast(T, 0, 1.5, -7, 0, 0, -1, 2, 0.2), 2); });

function wander(A, seed, n) { const r = rng(seed), s = spawn((r() - 0.5) * 3, r() < 0.5 ? -7 : 7); let x = 0, z = 0, b = 0, left = 0; const bad = []; for (let i = 0; i < n; i++) { if (left-- <= 0) { left = 3 + r() * 30 | 0; const q = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7], [0, 0]][r() * 9 | 0]; x = q[0]; z = q[1]; b = r() * 16 | 0; } step(s, { x, z, b }, A); if (s.mode !== 'mantle' && blocked(A, s.x, s.y, s.z, R - 0.02, heightOf(s), 0.43)) bad.push([i, s.mode, s.x, s.y, s.z]); if (s.y < 0 || !Number.isFinite(s.x + s.y + s.z)) bad.push([i, 'fell']); } return { s, bad }; }
const free = (A, s0) => { let n = 0; for (let d = 0; d < 8; d++) { const s = { ...s0 }, a = d * Math.PI / 4, x = Math.sin(a), z = Math.cos(a); run(s, A, 100, i => on(x, z, i % 24 < 12 ? 1 : 0)); if (Math.hypot(s.x - s0.x, s.z - s0.z) > 1.5) n++; } return n; };
for (const a of D.arenas) test(`${a.name}: 1,000 random runs, never inside a wall and never stuck`, () => { const A = makeArena(D, a.id); let worst = 8; for (let k = 0; k < 1000; k++) { const { s, bad } = wander(A, k + 1, 600); assert.equal(bad.length, 0, `run ${k}: ${JSON.stringify(bad[0])}`); worst = Math.min(worst, free(A, s)); } assert.ok(worst >= 2, `free ways out: ${worst}`); });
test('the same buttons give the same result, to the last digit', () => { for (let k = 0; k < 20; k++) assert.deepEqual(wander(T, k, 900).s, wander(T, k, 900).s); });
test('one jump at a 4 m wall runs up it and hangs from the edge, and the stick pulls up', () => { const s = spawn(wall.x1 + 2.5, -2); let hung = 0; for (let i = 0; i < 70 && !hung; i++) { step(s, on(-1, 0, i > 14 && i < 30 ? 1 : 0), T); if (s.ev & EV.grab) hung = 1; } assert.ok(hung, 'never reached the edge'); run(s, T, 20, on(0, 0)); assert.equal(s.mode, 'ledge'); assert.ok(Math.abs(s.y - 2.08) < 1e-6); run(s, T, 30, on(-1, 0)); assert.equal(s.y, 4); });
