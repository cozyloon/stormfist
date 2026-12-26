import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { makeArena } from '../js/rules/arena.js'; import { makeCamera } from '../js/camera.js'; import { spawn, step } from '../js/rules/move.js'; import { rng } from '../js/math.js';
const data = JSON.parse(fs.readFileSync(new URL('../data/battlegrounds.json', import.meta.url)));
for (const id of data.arenas.map(a => a.id)) test(`${id}: the camera is never inside stone or under the floor, wide or tall screen`, () => {
  const A = makeArena(data, id);
  for (let run = 0; run < 60; run++) { const r = rng(run + 1), cam = { aspect: run % 2 ? 0.46 : 1.8, fov: 60, position: { set(x, y, z) { this.x = x; this.y = y; this.z = z; } }, lookAt() {}, rotateZ() {}, updateProjectionMatrix() {}, updateMatrixWorld() {} }, view = makeCamera(cam, A), s = spawn(...A.starts[0], 0, 1); view.set(0); let i = { x: 0, z: 0, b: 0 }, lx = 0, ly = 0;
    for (let n = 0; n < 900; n++) { if (n % 23 === 0) { const a = r() * 6.283; i = { x: Math.sin(a), z: Math.cos(a), b: r() * 16 | 0 }; lx = (r() - 0.5) * 0.16; ly = (r() - 0.5) * 0.06; } step(s, i, A); view.update(s, s, { x: lx, y: ly }, 1 / 60); const p = cam.position; assert.ok(p.y > 0.1, `under the floor ${p.y}`);
      for (const o of A.solids) if (p.y > o.y0 && p.y < o.y1) { const inside = o.box ? p.x > o.x0 && p.x < o.x1 && p.z > o.z0 && p.z < o.z1 : Math.hypot(p.x - o.x, p.z - o.z) < o.r; assert.ok(!inside, `run ${run} step ${n}: inside ${o.k} at ${p.x.toFixed(2)} ${p.y.toFixed(2)} ${p.z.toFixed(2)}, body ${s.x.toFixed(2)} ${s.y.toFixed(2)} ${s.z.toFixed(2)} ${s.mode}`); } } } });
test('a wall run stays in view from any sensible angle: the camera is not squeezed up against the fighter', () => {
  const A = makeArena(data, 'temple');
  for (const yaw of [-0.6, -0.4, -0.2, 0, 0.15, 0.3, 0.45]) { const cam = { aspect: 1.8, fov: 60, position: { set() {} }, lookAt() {}, rotateZ() {}, updateProjectionMatrix() {}, updateMatrixWorld() {} }, view = makeCamera(cam, A), s = spawn(-12.1, -7.2, 0, 1); view.set(yaw, 0.14); let least = 9, on = 0; for (let n = 0; n < 75; n++) { step(s, { x: -0.45, z: 0.89, b: n > 8 && n < 24 ? 1 : 0 }, A); view.update(s, s, { x: 0, y: 0 }, 1 / 60); if (s.mode === 'wall') { on++; least = Math.min(least, view.dist); } } assert.ok(on > 20); assert.ok(least > 1.7, `yaw ${yaw}: ${least.toFixed(2)} m`); }
});
