// The solid shape of a battleground, built from data/battlegrounds.json. Part of the fight rules: no graphics, no clock, no randomness,
// and only + - * / and sqrt, which every browser rounds the same way.

/** boxes: {box, x0, x1, z0, z1, y0, y1}   posts: {x, z, r, y0, y1}   zones: {k, x, z, r} or {k, x0, x1, z0, z1} */
/** side: fighters on each side. Two against two has more ground round the edge. */
export function makeArena(data, id, side = 1) {
  const def = data.arenas.find(a => a.id === id), big = side > 1, A = { id, side, name: def.name, half: (big ? data.outer : data.field) / 2, storm: big ? 40 : 31, starts: big ? data.starts2 : data.starts, solids: [], zones: [], items: [] };
  const box = (x, z, w, d, y0, y1, k) => A.solids.push({ id: A.solids.length, box: true, k, x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1 });
  const post = (x, z, r, y0, y1, k) => A.solids.push({ id: A.solids.length, box: false, k, x, z, r, y0, y1 });
  for (const half of big ? def.items.concat(def.more || []) : def.items) for (const sign of half.once ? [1] : [1, -1]) {
    const i = { ...half, x: half.x * sign, z: half.z * sign, sign }; A.items.push(i);
    if (i.k === 'wall' || i.k === 'crate') box(i.x, i.z, i.w, i.d, 0, i.h, i.k);
    else if (i.k === 'high') {
      box(i.x, i.z, i.w, i.d, 0, i.h, i.k);
      if (i.h < 1.5) for (const s of [1, -1]) for (const [n, h] of [[0, i.h * 2 / 3], [1, i.h / 3]]) box(i.x, i.z + s * (i.d / 2 + 0.25 + n * 0.5), 2.6, 0.5, 0, h, 'stair'); // two steps up, facing each side
    } else if (i.k === 'rock') post(i.x, i.z, i.r, 0, i.h || 1.1, i.k);
    else if (i.k === 'fire') post(i.x, i.z, i.r, 0, 1, i.k);
    else if (i.k === 'net') post(i.x, i.z, i.r, 0, 1, i.k);
    const zone = i.k === 'vent' ? 'wind' : i.k; if (zone === 'wind' || zone === 'water' || zone === 'lava') A.zones.push(i.r ? { k: zone, x: i.x, z: i.z, r: i.r } : { k: zone, x0: i.x - i.w / 2, x1: i.x + i.w / 2, z0: i.z - i.d / 2, z1: i.z + i.d / 2 });
  }
  A.hot = A.zones.some(o => o.k === 'lava');
  if (id === 'temple') { for (const x of [-2.6, 2.6]) for (const z of [-2.1, 2.1]) post(x, z, 0.24, 1.2, 6.9, 'pillar'); post(0, 0, 0.75, 4.7, 6.2, 'bell'); box(0, 0, 7.4, 6.4, 6.9, 7.6, 'roof'); }
  return A;
}

/** How far a point is outside a solid seen from above: dx, dz point away from it. Inside gives d < 0. */
function away(o, x, z, out) {
  if (!o.box) { const dx = x - o.x, dz = z - o.z, l = Math.sqrt(dx * dx + dz * dz); out.d = l - o.r; if (l > 1e-6) { out.x = dx / l; out.z = dz / l; } else { out.x = 1; out.z = 0; } return out; }
  const cx = x < o.x0 ? o.x0 : x > o.x1 ? o.x1 : x, cz = z < o.z0 ? o.z0 : z > o.z1 ? o.z1 : z, dx = x - cx, dz = z - cz, l = Math.sqrt(dx * dx + dz * dz);
  if (l > 1e-6) { out.d = l; out.x = dx / l; out.z = dz / l; return out; }
  const a = x - o.x0, b = o.x1 - x, c = z - o.z0, d = o.z1 - z, m = Math.min(a, b, c, d); out.d = -m; out.x = m === a ? -1 : m === b ? 1 : 0; out.z = out.x ? 0 : m === c ? -1 : 1; return out;
}
const O = { d: 0, x: 0, z: 0 };
/** Height of whatever would hold up feet at (x, z), looking no higher than max. */
export function floorAt(A, x, z, max, r = 0.25) { let y = 0; for (const o of A.solids) if (o.y1 <= max && o.y1 > y && away(o, x, z, O).d < r) y = o.y1; return y; }
/** Would a body standing at (x, y, z) be inside something? */
export function blocked(A, x, y, z, r, h, step = 0.02) { const m = A.half - r; if (x < -m - 1e-6 || x > m + 1e-6 || z < -m - 1e-6 || z > m + 1e-6) return true; for (const o of A.solids) if (y < o.y1 - step && y + h > o.y0 && away(o, x, z, O).d < r - 1e-5) return true; return false; }
/** Push a body out of everything it touches. Steps lower than `step` do not count. Fills c with the last touched face. */
export function pushOut(A, p, r, h, step, c) {
  c.hit = null; const m = A.half - r;
  for (let n = 0; n < 4; n++) {
    let moved = false;
    for (const o of A.solids) { if (p.y >= o.y1 - step || p.y + h <= o.y0) continue; const q = away(o, p.x, p.z, O); if (q.d >= r) continue; const k = r - q.d + 1e-6; p.x += q.x * k; p.z += q.z * k; c.hit = o; c.x = q.x; c.z = q.z; moved = true; }
    if (p.x < -m) { p.x = -m; } else if (p.x > m) p.x = m; if (p.z < -m) { p.z = -m; } else if (p.z > m) p.z = m;
    if (!moved) break;
  }
  return c;
}
/** The lowest underside above a head, for bumping it. */
export function ceiling(A, x, y, z, r) { let c = 1e9; for (const o of A.solids) if (o.y0 > 0 && o.y0 >= y && o.y0 < c && away(o, x, z, O).d < r) c = o.y0; return c; }
/** The flat side of a box next to a point: which way it faces, how far along it the point is, and how long it is. Null for round things. */
export function faceOf(o, x, z, near, out = {}) {
  if (!o.box) return null; const inX = x > o.x0 - 0.05 && x < o.x1 + 0.05, inZ = z > o.z0 - 0.05 && z < o.z1 + 0.05;
  if (inZ && x <= o.x0 && o.x0 - x < near) { out.x = -1; out.z = 0; out.gap = o.x0 - x; out.side = 0; } else if (inZ && x >= o.x1 && x - o.x1 < near) { out.x = 1; out.z = 0; out.gap = x - o.x1; out.side = 1; }
  else if (inX && z <= o.z0 && o.z0 - z < near) { out.x = 0; out.z = -1; out.gap = o.z0 - z; out.side = 2; } else if (inX && z >= o.z1 && z - o.z1 < near) { out.x = 0; out.z = 1; out.gap = z - o.z1; out.side = 3; } else return null;
  out.length = out.x ? o.z1 - o.z0 : o.x1 - o.x0; out.o = o; return out;
}
export function zoneAt(A, k, x, z) { for (const o of A.zones) if (o.k === k && (o.r ? (x - o.x) * (x - o.x) + (z - o.z) * (z - o.z) < o.r * o.r : x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1)) return true; return false; }
/** How far a line can go before it meets something, up to len. (dx, dy, dz) has length 1. pad thickens everything. For the camera and later for aiming. */
export function cast(A, x, y, z, dx, dy, dz, len, pad = 0) {
  let best = len;
  for (const o of A.solids) {
    let a = 0, b = best; const slab = (p, d, lo, hi) => { if (Math.abs(d) < 1e-9) return p > lo && p < hi; let t0 = (lo - p) / d, t1 = (hi - p) / d; if (t0 > t1) { const t = t0; t0 = t1; t1 = t; } if (t0 > a) a = t0; if (t1 < b) b = t1; return a < b; };
    if (!slab(y, dy, o.y0 - pad, o.y1 + pad)) continue;
    if (o.box) { if (!slab(x, dx, o.x0 - pad, o.x1 + pad) || !slab(z, dz, o.z0 - pad, o.z1 + pad)) continue; }
    else { const px = x - o.x, pz = z - o.z, R = o.r + pad, A2 = dx * dx + dz * dz, B = px * dx + pz * dz, C = px * px + pz * pz - R * R; if (A2 < 1e-9) { if (C > 0) continue; } else { const q = B * B - A2 * C; if (q <= 0) continue; const s = Math.sqrt(q), t0 = (-B - s) / A2, t1 = (-B + s) / A2; if (t0 > a) a = t0; if (t1 < b) b = t1; if (a >= b) continue; } }
    if (a < best) best = a;
  }
  if (dy < -1e-9) { const t = (pad - y) / dy; if (t > 0 && t < best) best = t; } return best;
}
