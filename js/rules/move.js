// How a fighter moves. One call is one step of 1/60 second. The same state and the same buttons always give the same result:
// there is no clock, no randomness and no sine or power function here, so a phone, a computer and a server agree to the last digit.
import { floorAt, blocked, pushOut, ceiling, faceOf, zoneAt } from './arena.js';

export const DT = 1 / 60, R = 0.4, H = 1.8, LOW = 0.95, STEP = 0.42;
export const BTN = { jump: 1, dodge: 2, slide: 4, sprint: 8 };
/** What happened in a step, for sound and pictures. */
export const EV = { jump: 1, double: 2, land: 4, dodge: 8, slide: 16, wall: 32, wallJump: 64, grab: 128, mantle: 256, climb: 512, wind: 1024 };
/** All movement values in one place. Metres and seconds. */
export const MOVE = {
  run: 6.3, sprint: 1.35, water: 0.9, start: 50, stop: 62, air: 21,
  gUp: 22, gDown: 27, cut: 26, fall: 22, jump: 7.6, double: 7.2, buffer: 8, coyote: 6,
  dodge: 14, dodgeTicks: 26, dodgeFrom: 2, dodgeTo: 16, dodgeCool: 36,
  slide: 9.6, slideSlow: 7, slideTicks: 46,
  wall: 8.2, wallTicks: 75, wallMin: 3.2, wallUp: 7.4, wallOut: 5.4, climbTicks: 26, climb: 6.4,
};
const sqrt = Math.sqrt, TC = 0.9816271834476640, TS = 0.1908089953765448; // turning is at most 11 degrees a step: cosine and sine, written out

export function spawn(x = 0, z = 0, fx = 0, fz = 1) {
  return { x, y: 0, z, vx: 0, vy: 0, vz: 0, fx, fz, mode: 'ground', t: 0, lift: 0, pb: 0, jb: 99, off: 0, dj: 1, ad: 1, cool: 0, wid: -1, wx: 0, wz: 0, wd: 1, lid: -1, lc: 0, dx: 0, dz: 1, top: 0, gx: 0, gz: 0, gy: 0, ev: 0, hit: 0, tick: 0 };
}
export const copy = (a, b) => { for (const k in a) b[k] = a[k]; return b; };

function turn(s, x, z) { const dot = s.fx * x + s.fz * z, cr = s.fx * z - s.fz * x; if (dot >= TC) { s.fx = x; s.fz = z; return; } const k = cr < 0 ? -TS : TS, a = s.fx * TC - s.fz * k, b = s.fx * k + s.fz * TC, l = sqrt(a * a + b * b); s.fx = a / l; s.fz = b / l; }
function toward(s, tx, tz, a) { const dx = tx - s.vx, dz = tz - s.vz, l = sqrt(dx * dx + dz * dz), m = a * DT; if (l <= m || l < 1e-9) { s.vx = tx; s.vz = tz; } else { s.vx += dx / l * m; s.vz += dz / l * m; } }
const set = (s, m) => { s.mode = m; s.t = 0; };
const C = { hit: null, x: 0, z: 0 }, F = {}, G = {};

/** in: { x, z } the way the stick points in the world, length 0 to 1; b: buttons held, from BTN.
 * The fight may add k, a factor on running speed, and drive { x, z }, a speed that replaces the stick while a blow or a hit moves the body. */
export function step(s, inp, A) {
  const M = MOVE; let ix = inp.x, iz = inp.z, mag = sqrt(ix * ix + iz * iz); if (mag > 1) { ix /= mag; iz /= mag; mag = 1; } if (mag < 0.12) { ix = iz = mag = 0; }
  const ux = mag ? ix / mag : 0, uz = mag ? iz / mag : 0, press = inp.b & ~s.pb, held = inp.b; s.pb = inp.b; s.ev = 0; s.tick++; s.t++;
  s.jb = press & BTN.jump ? 0 : Math.min(99, s.jb + 1); if (s.cool) s.cool--; if (s.lc) s.lc--; const wantJump = s.jb <= M.buffer;

  if (s.mode === 'mantle') { // pulled over an edge along a fixed path: up first, then in
    const n = s.top - s.gy > 1.5 ? 26 : 15, u = s.t / n, up = Math.min(1, u / 0.6), into = Math.max(0, (u - 0.45) / 0.55), e = up * up * (3 - 2 * up), f = into * into * (3 - 2 * into);
    s.y = s.gy + (s.top - s.gy) * e; s.x = s.gx - s.wx * 0.86 * f; s.z = s.gz - s.wz * 0.86 * f; s.vx = s.vy = s.vz = 0;
    if (s.t >= n) { s.y = s.top; set(s, 'ground'); s.vx = -s.wx * mag * 4; s.vz = -s.wz * mag * 4; s.off = 0; s.dj = s.ad = 1; s.wid = s.lid = -1; } return s;
  }
  if (s.mode === 'ledge') {
    const y = s.top - 1.92, d = y - s.y; s.y += d > 0.12 ? 0.12 : d < -0.12 ? -0.12 : d; s.vx = s.vy = s.vz = 0; turn(s, -s.wx, -s.wz); const into = -(ux * s.wx + uz * s.wz);
    if (s.t > 7 && press & BTN.jump && mag && into < -0.3) { leap(s, ux, uz); return s; }
    if (s.t > 7 && ((mag > 0.4 && into > 0.5) || press & BTN.jump)) { s.jb = 99; s.gx = s.x; s.gz = s.z; s.gy = s.y; set(s, 'mantle'); s.ev |= EV.mantle; return s; }
    if (s.t > 5 && (press & BTN.slide || (mag > 0.5 && into < -0.5))) { set(s, 'air'); s.lc = 24; s.off = 99; } return s;
  }

  const wet = s.y < 0.05 && zoneAt(A, 'water', s.x, s.z), windy = s.y < 6 && zoneAt(A, 'wind', s.x, s.z);
  let grounded = s.mode === 'ground' || s.mode === 'slide' || (s.mode === 'dodge' && s.off === 0);

  // dodge can start from anything except a climb over an edge
  if (press & BTN.dodge && !s.cool && s.mode !== 'dodge' && (grounded || s.ad)) { if (!grounded) s.ad = 0; s.dx = mag ? ux : -s.fx; s.dz = mag ? uz : -s.fz; if (s.mode === 'wall' || s.mode === 'climb') s.off = 99; set(s, 'dodge'); s.cool = M.dodgeCool; s.ev |= EV.dodge; }

  if (s.mode === 'dodge') {
    const go = s.t > M.dodgeFrom && s.t <= M.dodgeTo, v = go ? M.dodge : s.t <= M.dodgeFrom ? 3 : M.dodge * 0.42 * (1 - (s.t - M.dodgeTo) / (M.dodgeTicks - M.dodgeTo)) + mag * 2; s.vx = s.dx * v; s.vz = s.dz * v; if (!grounded) s.vy = go ? 0 : s.vy - M.gDown * DT * 0.6;
    if (s.dx * s.fx + s.dz * s.fz > -0.35) turn(s, s.dx, s.dz);
    if (s.t > M.dodgeTo && wantJump && grounded) jump(s, M.jump); else if (s.t >= M.dodgeTicks) set(s, grounded ? 'ground' : 'air');
  } else if (s.mode === 'slide') {
    const v = Math.max(0, sqrt(s.vx * s.vx + s.vz * s.vz) - M.slideSlow * DT); if (mag) { const bx = s.dx + ux * 0.035, bz = s.dz + uz * 0.035, l = sqrt(bx * bx + bz * bz); if (l > 0.2) { s.dx = bx / l; s.dz = bz / l; } } s.vx = s.dx * v; s.vz = s.dz * v; turn(s, s.dx, s.dz);
    if (wantJump) jump(s, M.jump); else if (s.t >= M.slideTicks || v < 3.4 || (s.t > 14 && !(held & BTN.slide))) set(s, 'ground');
  } else if (s.mode === 'ground' && inp.drive) { s.vx = inp.drive.x; s.vz = inp.drive.z;
  } else if (s.mode === 'ground') {
    const top = mag * M.run * (inp.k || 1) * (held & BTN.sprint && mag > 0.7 ? M.sprint : 1) * (wet ? M.water : 1), v = sqrt(s.vx * s.vx + s.vz * s.vz); toward(s, ux * top, uz * top, v > top + 0.2 || !mag ? M.stop : M.start); if (mag) turn(s, ux, uz);
    if (wantJump) jump(s, M.jump); else if (press & BTN.slide && v > 4) { s.dx = s.vx / v; s.dz = s.vz / v; const k = Math.max(v, M.slide); s.vx = s.dx * k; s.vz = s.dz * k; set(s, 'slide'); s.ev |= EV.slide; }
  } else if (s.mode === 'wall') { // running along: held against the face, rising and then slowly sinking
    const ax = -s.wz * s.wd, az = s.wx * s.wd, along = s.vx * ax + s.vz * az, v = along + (M.wall - along > 0 ? Math.min(M.wall - along, 0.5) : Math.max(M.wall - along, -0.15)); s.vx = ax * v; s.vz = az * v; s.vy -= (s.t < 26 ? 6 : 13) * DT; turn(s, ax, az);
    if (press & BTN.jump) { leap(s, ax * 0.9 + ux * 0.4, az * 0.9 + uz * 0.4); } else if (s.t >= M.wallTicks || !mag || ux * s.wx + uz * s.wz > 0.55 || ux * ax + uz * az < -0.4) { set(s, 'air'); s.off = 99; }
  } else if (s.mode === 'climb') { // two or three steps straight up a wall
    s.vx = -s.wx * 0.5; s.vz = -s.wz * 0.5; s.vy = M.climb * (1 - s.t / M.climbTicks * 0.8); turn(s, -s.wx, -s.wz); if (press & BTN.jump) { if (ux * s.wx + uz * s.wz > -0.3) leap(s, ux, uz); else if (s.dj) { s.dj = 0; s.t = 2; s.ev |= EV.double; } } else if (s.t >= M.climbTicks || !mag) { set(s, 'air'); s.off = 99; }
  } else {
    const v = sqrt(s.vx * s.vx + s.vz * s.vz), top = mag * Math.max(M.run, Math.min(v, 9.4)); if (inp.drive) { s.vx = inp.drive.x; s.vz = inp.drive.z; } else if (mag) { toward(s, ux * top, uz * top, M.air); turn(s, ux, uz); } else toward(s, 0, 0, M.air * 0.35);
    s.vy -= (s.vy > 0 ? M.gUp + (held & BTN.jump || s.lift ? 0 : M.cut) : M.gDown) * DT; if (s.vy < -M.fall) s.vy = -M.fall; if (s.vy <= 0) s.lift = 0; s.off++;
    if (wantJump) { if (s.off <= M.coyote && s.vy <= 0) jump(s, M.jump); else if (s.dj && press & BTN.jump) { s.dj = 0; const k = Math.max(v, 5.5); if (mag) { s.vx = s.vx * 0.3 + ux * k * 0.7; s.vz = s.vz * 0.3 + uz * k * 0.7; } jump(s, M.double); s.ev = (s.ev & ~EV.jump) | EV.double; } }
  }
  if (windy && s.mode !== 'dodge') { if (s.mode === 'ground' || s.mode === 'slide') { set(s, 'air'); s.ev |= EV.wind; } s.off = 99; s.vy += (9 - s.vy) * 0.3; s.dj = s.ad = 1; s.wid = s.lid = -1; }

  // move in short pieces, so that nothing thin is ever jumped over
  grounded = s.mode === 'ground' || s.mode === 'slide' || (s.mode === 'dodge' && s.off === 0);
  const h = s.mode === 'slide' ? LOW : H, wasX = s.vx, wasZ = s.vz, far = sqrt(s.vx * s.vx + s.vy * s.vy + s.vz * s.vz) * DT, n = far > 0.18 ? Math.ceil(far / 0.18) : 1; let touch = null, tx = 0, tz = 0;
  for (let i = 0; i < n; i++) {
    const ox = s.x, oy = s.y, oz = s.z, st = grounded ? STEP : 0.1; s.x += s.vx * DT / n; s.z += s.vz * DT / n;
    pushOut(A, s, R, h, st, C); if (C.hit) { touch = C.hit; tx = C.x; tz = C.z; const into = s.vx * C.x + s.vz * C.z; if (into < 0) { s.vx -= C.x * into; s.vz -= C.z * into; } }
    if (blocked(A, s.x, s.y, s.z, R, h, st + 0.001)) { s.x = ox; s.z = oz; } // wedged between two things: stay where it was free
    if (grounded) { const f = floorAt(A, s.x, s.z, s.y + STEP); if (s.y - f > STEP) { if (s.mode === 'ground' || s.mode === 'slide') set(s, 'air'); s.off = 1; grounded = false; s.vy = 0; } else if (blocked(A, s.x, f, s.z, R, h, STEP + 0.001)) { s.x = ox; s.y = oy; s.z = oz; } else s.y = f; }
    else {
      s.y += s.vy * DT / n; const c = ceiling(A, s.x, oy + h - 0.02, s.z, R - 0.05); if (s.vy > 0 && s.y + h > c) { s.y = c - h; s.vy = 0; }
      const f = floorAt(A, s.x, s.z, oy + 0.12); if (s.y <= f && s.vy <= 0) { if (blocked(A, s.x, f, s.z, R, h)) { s.x = ox; s.z = oz; s.y = Math.max(f, oy); } else { s.y = f; } s.hit = -s.vy; s.vy = 0; s.ev |= EV.land; if (s.mode !== 'dodge') set(s, 'ground'); s.off = 0; s.dj = s.ad = 1; s.wid = s.lid = -1; grounded = true; if (s.hit > 14) { s.vx *= 0.6; s.vz *= 0.6; } }
    }
  }
  if (grounded || s.mode === 'dodge') return s;

  // walls and edges, only in the air
  const near = touch && touch.box && s.y >= touch.y0 && faceOf(touch, s.x, s.z, R + 0.06, F) ? F : s.mode === 'wall' || s.mode === 'climb' ? side(A, s) : null;
  if (!near) { if (s.mode === 'wall' || s.mode === 'climb') { set(s, 'air'); s.off = 99; } return s; }
  const o = near.o, id = o.id * 4 + near.side, rise = o.y1 - s.y, into = -(ux * near.x + uz * near.z);
  if (!s.lc && mag && into > (s.mode === 'wall' ? 0.85 : 0.35) && s.vy < 4 && rise > 0.12 && rise < 2.12 && !blocked(A, s.x - near.x * 0.86, o.y1, s.z - near.z * 0.86, R, H)) {
    s.wx = near.x; s.wz = near.z; s.top = o.y1; if (rise > 1.5 && o.y1 > 2.05) { set(s, 'ledge'); s.ev |= EV.grab; s.lid = id; s.vx = s.vy = s.vz = 0; return s; }
    if (s.vy < 2.5) { s.gx = s.x; s.gz = s.z; s.gy = s.y; set(s, 'mantle'); s.ev |= EV.mantle; } return s;
  }
  if (s.mode === 'wall') { if (rise < 0.9) { set(s, 'air'); s.off = 99; } return s; } if (s.mode === 'climb') return s;
  if (s.wid === id || rise < 1.2 || s.off < 4 || !mag || s.vy < -9) return s;
  const along = wasX * -near.z + wasZ * near.x, go = along < 0 ? -along : along;
  if (go >= M.wallMin && near.length > 2.5 && into > -0.3 && into < 0.94) { s.wid = id; s.wx = near.x; s.wz = near.z; s.wd = along < 0 ? -1 : 1; s.vy = Math.min(4.6, Math.max(0, s.vy) * 0.5 + 2.7); set(s, 'wall'); s.ev |= EV.wall; s.dj = 1; }
  else if (into > 0.7) { s.wid = id; s.wx = near.x; s.wz = near.z; set(s, 'climb'); s.ev |= EV.climb; }
  return s;
}
function jump(s, v) { s.vy = v; s.jb = 99; s.off = 7; set(s, 'air'); s.ev |= EV.jump; }
/** Off a wall: away from it, and the way the stick points along it. */
function leap(s, x, z) { const w = x * s.wx + z * s.wz; x -= s.wx * w; z -= s.wz * w; const l = sqrt(x * x + z * z), k = l > 1 ? 1 / l : 1; s.vx = s.wx * MOVE.wallOut + x * k * 6.8; s.vz = s.wz * MOVE.wallOut + z * k * 6.8; s.vy = MOVE.wallUp; s.jb = 99; s.off = 99; s.dj = 1; s.lc = 12; const v = sqrt(s.vx * s.vx + s.vz * s.vz); s.fx = s.vx / v; s.fz = s.vz / v; set(s, 'air'); s.ev |= EV.wallJump; }
/** The face a wall run is on, even when the body has drifted a finger's width from it. */
function side(A, s) { for (const o of A.solids) if (o.box && s.y < o.y1 && s.y >= o.y0) { const f = faceOf(o, s.x, s.z, R + 0.12, G); if (f && f.x === s.wx && f.z === s.wz) { const k = f.gap - R; s.x -= f.x * k; s.z -= f.z * k; return f; } } return null; }
export const heightOf = s => (s.mode === 'slide' ? LOW : H);
