// Puts a fighter on the field: reads what the rules say, picks the movement, poses the skeleton, and lets hair and sash swing.
import { THREE, U } from './gfx.js';
import { buildFighter } from './body.js';
import { I, pose, blender, lengthOf } from './pose.js'; import './strikes.js';
import { clamp, lerp, damp, wrapPi } from './math.js';
import { floorAt } from './rules/arena.js';
import { EV, STEP } from './rules/move.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), e = new THREE.Euler(), qa = Q(), qb = Q(), qc = Q(), Rq = Q(), Yq = Q(), a = V(), b = V(), c3 = V(), pole = V(), UP = new THREE.Vector3(0, 1, 0), inv = new THREE.Matrix4(), ZERO = V();
const eul = (q, x, y, z) => q.setFromEuler(e.set(x, y, z, 'YXZ'));

export function makeFighter(scene, kind, q, A, like = null) {
  const rig = buildFighter(kind, q, like && like.rig), B = rig.bones, bl = blender(); scene.add(rig.root); const c = { clip: 'idle', t: 0, time: 0, speed: 0, phase: 0, lean: 0, vy: 0, dx: 0, dz: 1, ground: true, up: 0, top: 0, edge: 0.4, u: 0, lead: 0, kind, move: '', at: 0, d: null, hx: 0, hz: -1, force: 1, low: false, jolt: 0, mx: 0, mz: 1, lay: -1, y: 0, air: 0 }; let blowId = -1, stId = '', ice = 0, flash = 0, still = 0;
  let yaw = 0, y = 0, sq = 0, sqv = 0, flipT = 99, fresh = true, lastYaw = 0; const foot = [{ y: 0 }, { y: 0 }], palms = [V(), V()], feet = [V(), V()], core = V(), rest = i => rig.rest[i];
  const chains = rig.chains.map(k => { const P = [...k.bones.map(rest), new THREE.Vector3(...k.end)]; return { ...k, at: P.map(() => V()), old: P.map(() => V()), len: P.map((p, i) => (i ? p.distanceTo(P[i - 1]) : 0)), dir: P.map((p, i) => (i ? p.clone().sub(P[i - 1]).normalize() : null)), local: P[0].clone().sub(rest(k.from)), up: P[1].clone().sub(P[0]) }; });

  /** What the fight says comes before how the legs move. */
  function fightClip(F, s) { if (F.st) return { hit: 'reel', wall: 'reel', ice: 'ice', open: 'dazed', broken: 'dazed', fly: 'tumble', ko: s.mode === 'air' ? 'tumble' : 'lie', down: 'lie', rise: 'getup' }[F.st]; if (F.act) return 'blow'; if (F.won) return 'bow'; if (F.blk && s.mode !== 'wall') return 'guard'; if (F.ride && s.mode === 'ground') return 'ride'; if (F.gl && s.mode === 'air' && flipT > 26) return 'glide'; return null; }
  function clipOf(s) {
    switch (s.mode) { case 'ground': return Math.hypot(s.vx, s.vz) > 0.7 ? 'run' : 'idle'; case 'air': return flipT < 27 ? 'flip' : s.vy > 0.5 ? 'rise' : 'fall'; case 'wall': return s.fz * -s.wx - s.fx * -s.wz > 0 ? 'wallL' : 'wallR'; default: return s.mode; }
  }
  /** v: where to draw it (x, y, z between two steps). s: the state from the rules. ev: everything that happened since the last picture. */
  function update(v, s, ev, dt, F = null, D = null, k = 1) {
    const real = dt; if (F) { if (F.hs || F.st === 'ice') dt = 0; ice = damp(ice, F.st === 'ice' ? 1 : 0, F.st === 'ice' ? 22 : 9, real); flash *= Math.exp(-14 * real); c.jolt *= Math.exp(-11 * real); rig.own.ice.value = ice; rig.own.hit.value = F.lull && !F.st ? Math.max(flash, 0.20 + 0.12 * Math.sin(c.time * 16)) : flash; }
    if (ev & EV.double) { flipT = 0; bl.want[I.pitch] = 0; } else if (ev & (EV.jump | EV.wallJump)) { flipT = 99; c.lead ^= 1; } if (s.mode !== 'air') flipT = 99; if (ev & EV.land) sqv += clamp(s.hit / 9, 0.25, 2.2);
    const was = c.clip; let again = false; c.clip = F && fightClip(F, s) || clipOf(s); if (c.clip === 'ice') c.clip = was; if (F && c.clip === 'blow') { const id = F.act + F.nth; again = id !== blowId && was === 'blow'; blowId = id; c.move = F.act; c.d = D[F.act]; c.at = Math.max(0, F.at - (F.hs ? 0 : 1 - k)); } if (c.clip === 'reel' || c.clip === 'tumble') { if (stId !== F.hitn) { again = was === c.clip; stId = F.hitn; if (again) c.t = 0; } } c.y = v.y; if (c.clip === 'tumble') c.lay = c.hz > 0.3 ? 1 : -1; c.t += dt * 60; if (c.clip !== was || (c.clip === 'dodge' && ev & EV.dodge)) c.t = c.clip === 'flip' ? flipT : F && ['reel', 'tumble', 'lie', 'getup', 'dazed', 'bow'].includes(c.clip) ? 0 : s.t; flipT += dt * 60; if (c.clip === 'flip') c.t = flipT; c.time += dt;
    const sp = Math.hypot(s.vx, s.vz), want = Math.atan2(s.fx, s.fz); c.speed = damp(c.speed, s.mode === 'wall' ? Math.hypot(sp, s.vy * 0.5) : sp, 18, dt); if (was === 'idle' && c.clip === 'run') c.phase = 0.55; c.phase = (c.phase + c.speed * dt / lengthOf(Math.max(0.6, c.speed))) % 1; { const l = Math.hypot(s.vx, s.vz); if (l > 0.5) { c.mx = damp(c.mx, (s.vx * s.fz - s.vz * s.fx) / l, 14, dt); c.mz = damp(c.mz, (s.vx * s.fx + s.vz * s.fz) / l, 14, dt); } } c.vy = s.vy; c.ground = s.off === 0; c.air = damp(c.air, s.mode === 'air' ? 1 : 0, s.mode === 'air' ? 16 : 24, dt); c.up += Math.max(0, s.vy) * dt;
    if (fresh) { yaw = lastYaw = want; y = v.y; } yaw += wrapPi(want - yaw) * (1 - Math.exp(-24 * dt)); const rate = wrapPi(yaw - lastYaw) / Math.max(dt, 1e-3); lastYaw = yaw; c.lean = damp(c.lean, clamp(-rate * c.speed * 0.011, -0.32, 0.32), 9, dt);
    const dy = v.y - y; y = (s.mode === 'ground' || s.mode === 'slide' || (s.mode === 'dodge' && c.ground)) && Math.abs(dy) < 0.9 && !fresh ? damp(y, v.y, 20, dt) : v.y;
    if (s.mode === 'dodge') { c.dx = s.dx * s.fz - s.dz * s.fx; c.dz = s.dx * s.fx + s.dz * s.fz; } if (s.mode === 'mantle') { const n = s.top - s.gy > 1.5 ? 26 : 15; c.u = clamp(c.t / n); c.top = s.top - v.y; c.edge = 0.42 - Math.abs((v.x - s.gx) * s.wx + (v.z - s.gz) * s.wz); }
    const P = bl.step(c, dt, c.clip === 'dodge' || c.clip === 'flip' ? 0.09 : c.clip === 'fall' ? 0.3 : c.clip === 'blow' ? 0.10 : c.clip === 'reel' ? 0.05 : c.clip === 'tumble' ? 0.08 : c.clip === 'guard' ? 0.07 : 0.18, again);
    sqv += (-190 * sq - 21 * sqv) * dt; sq += sqv * dt; const q9 = clamp(sq * 2.6, -0.2, 1.1);

    // the whole figure: turned to where it faces, then tilted about its middle
    Yq.setFromAxisAngle(UP, yaw + P[I.turn]); qa.copy(Yq).multiply(eul(qb, P[I.pitch], 0, P[I.roll])); a.set(P[I.ox], P[I.oy] + P[I.piv], 0).applyQuaternion(Yq); b.set(0, P[I.piv], 0).applyQuaternion(qa); rig.root.position.set(v.x, y, v.z).add(a).sub(b); rig.root.quaternion.copy(qa); rig.root.updateMatrix(); const M = rig.root.matrix; Rq.copy(qa).invert();

    // feet on whatever is under them
    let low = 0; for (const j of [0, 1]) { const o = j ? I.fr : I.fl; let g = 0; if (P[I.plant] > 0.5 && c.ground) { a.set(P[o], 0, P[o + 2] + 0.05).applyMatrix4(M); g = clamp(floorAt(A, a.x, a.z, v.y + STEP, 0.02) - y, -0.42, 0.42); } foot[j].y = damp(foot[j].y, g, 26, dt); low = Math.min(low, foot[j].y); }
    const h = B[0]; h.position.set(P[0], P[1] + low * 0.85 - Math.max(0, q9) * 0.24, P[2] - q9 * 0.03); eul(h.quaternion, P[3] + q9 * 0.22, P[4], P[5]);
    eul(qb, P[6] * 0.5 + q9 * 0.16, P[7] * 0.5, P[8] * 0.5); rig.follow(1, 0, qa.copy(h.quaternion).multiply(qb)); rig.follow(2, 1, qa.multiply(qb)); eul(qb, P[9] * 0.4 - q9 * 0.12, P[10] * 0.4, P[11] * 0.4); eul(qc, P[9] * 0.6 - q9 * 0.15, P[10] * 0.6, P[11] * 0.6); rig.follow(3, 2, qa.multiply(qb)); rig.follow(4, 3, qa.multiply(qc)); B[4].position.add(a.set(0, -0.03, 0.004).applyQuaternion(B[3].quaternion)); // the head sits a little lower than it was modelled
    for (const j of [0, 1]) {
      const sh = 5 + j * 3, hi = 11 + j * 3, H = j ? I.hR : I.hl, E = j ? I.er : I.el, R = j ? I.rr : I.rl, F = j ? I.fr : I.fl, side = j ? -1 : 1;
      rig.follow(sh, 2); a.set(P[H], P[H + 1] - q9 * 0.08, P[H + 2] + q9 * 0.05).applyQuaternion(B[2].quaternion).add(B[2].position); const rw = P[j ? I.reachR : I.reach]; if (rw > 0.001) a.lerp(b.set(P[R], P[R + 1], P[R + 2]), rw); pole.set(P[E], P[E + 1], P[E + 2]).applyQuaternion(B[2].quaternion).normalize(); rig.reach(sh, sh + 1, sh + 2, a, pole); B[sh + 2].quaternion.copy(B[sh + 1].quaternion);
      const cu = P[j ? I.cr : I.cl]; if (rw > 0.5 && (c.clip === 'ledge' || c.clip === 'mantle')) { eul(qb, 0, 0, side * -0.9 * (rw - 0.5) * 2); B[sh + 2].quaternion.multiply(qb); } rig.follow(19 + j, sh + 2, qa.copy(B[sh + 2].quaternion).multiply(eul(qb, 0, 0, -side * cu)));
      rig.follow(hi, 0); a.set(P[F], P[F + 1] + foot[j].y, P[F + 2]); const fy = P[F + 4]; pole.set(Math.sin(fy * 0.8) + side * 0.12, 0, Math.cos(fy * 0.8)).applyQuaternion(eul(qb, Math.min(0, P[3]) * 0.6, P[4] * 0.35, 0)); rig.reach(hi, hi + 1, hi + 2, a, pole); eul(B[hi + 2].quaternion, P[F + 3], fy, 0); const lift = P[F + 1] - 0.085, toe = P[F + 3] > 0 && P[I.plant] > 0.5 ? Math.min(P[F + 3], 0.75) * clamp(1.4 - lift * 7) : 0.12; rig.follow(17 + j, hi + 2, qa.copy(B[hi + 2].quaternion).multiply(eul(qb, -toe, 0, 0)));
      palms[j].copy(B[sh + 2].position).applyMatrix4(M); feet[j].copy(B[hi + 2].position).applyMatrix4(M);
    }
    core.copy(B[2].position).applyMatrix4(M); swing(M, real, sp); fresh = false;
  }
  const headC = V(), back = V();
  function swing(M, dt, sp) {
    inv.copy(M).invert(); headC.set(0, 0.1, -0.015).applyQuaternion(B[4].quaternion).add(B[4].position).applyMatrix4(M); back.set(0, 0.08, 0).applyQuaternion(B[2].quaternion).add(B[2].position).applyMatrix4(M); const n = Math.min(4, Math.max(1, Math.round(dt * 120))), h = Math.min(dt, 0.05) / n;
    for (const k of chains) {
      const f = B[k.from], root = a.copy(k.local).applyQuaternion(f.quaternion).add(f.position).applyMatrix4(M), hair = k.from === 4 || k.cape; if (fresh || k.at[0].distanceTo(root) > 2) k.at.forEach((p, i) => { p.copy(root); p.y -= i * 0.1; k.old[i].copy(p); });
      const from = b.copy(k.at[0]), drag = Math.exp(-(hair ? 3.2 : 2.6) * h), t = U.uTime.value; c3.copy(k.up).applyQuaternion(f.quaternion).applyQuaternion(rig.root.quaternion).normalize();
      for (let s = 1; s <= n; s++) { k.at[0].lerpVectors(from, root, s / n);
        for (let i = 1; i < k.at.length; i++) { const p = k.at[i], o = k.old[i], x = p.x, yy = p.y, z = p.z, w = Math.sin(t * 5.1 + i * 1.3 + k.from) * 0.9 + Math.sin(t * 8.7 + i) * 0.5; p.x += (p.x - o.x) * drag + (0.9 + w) * h * h; p.y += (p.y - o.y) * drag - 9.8 * h * h; p.z += (p.z - o.z) * drag + (0.5 + w * 0.7) * h * h; o.set(x, yy, z); if (i === 1 && k.from === 4) p.addScaledVector(c3, 15 * h * h); }
        for (let it = 0; it < 3; it++) for (let i = 1; i < k.at.length; i++) { const p = k.at[i], u = k.at[i - 1]; pole.copy(p).sub(u); const l = pole.length() || 1e-4, r = (l - k.len[i]) / l; if (i === 1) p.addScaledVector(pole, -r); else { p.addScaledVector(pole, -r * 0.6); u.addScaledVector(pole, r * 0.4 * (i > 1 && i - 1 > 0 ? 1 : 0)); } if (hair) { push(p, headC, 0.135); push(p, back, 0.185); } else push(p, core, 0.16); } }
      for (let i = 0; i < k.bones.length; i++) { const bone = B[k.bones[i]]; bone.position.copy(k.at[i]).applyMatrix4(inv); pole.copy(k.at[i + 1]).sub(k.at[i]).normalize().applyQuaternion(Rq); qb.setFromUnitVectors(k.dir[i + 1], pole); bone.quaternion.copy(qb); }
    }
  }
  function push(p, o, r) { const x = p.x - o.x, yy = p.y - o.y, z = p.z - o.z, d = Math.sqrt(x * x + yy * yy + z * z); if (d < r && d > 1e-5) { const m = r / d; p.set(o.x + x * m, o.y + yy * m, o.z + z * m); } }
  /** A blow landed on this body: (x, z) is the way it pushes. */
  function struck(x, z, force, low, blocked) { const S = Math.sin(yaw), C = Math.cos(yaw); if (blocked) { c.jolt = force; return; } c.hx = x * C - z * S; c.hz = x * S + z * C; c.force = force; c.low = low; flash = 1; }
  return { rig, update, struck, palms, feet, core, get clip() { return c.clip; }, get flip() { return flipT; }, get phase() { return c.phase; }, get yaw() { return yaw; }, reset() { fresh = true; flipT = 99; sq = sqv = 0; }, show(on) { rig.root.visible = on; } };
}
