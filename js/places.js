// The storm harbour and the volcanic quarry. What can be touched comes from the arena rules, as in the temple; the rest is beyond the edge.
import { THREE, U, mat, shader, Mesh3, lin, FOG } from './gfx.js';
import { rng, clamp, smooth, lerp } from './math.js';
import { flameField, windField, mountains, boulder, crag, setCrag } from './temple.js';
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', AT = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

export function makePlace(id, scene, A, T, q) {
  const root = new THREE.Group(), H = A.half, r = rng(id === 'harbour' ? 11 : 23), low = q.name === 'low', dock = id === 'harbour'; scene.add(root); setCrag(low ? [11, 9] : [20, 14]);
  const add = (m, material, { cast = true, receive = true } = {}) => { const o = new THREE.Mesh(m.build ? m.build() : m, material); o.castShadow = cast; o.receiveShadow = receive; o.matrixAutoUpdate = false; root.add(o); return o; };
  const wet = dock ? 0.42 : 0.9, shade = 'float hAO = mix(.60, 1., smoothstep(0., .55, vW.y)); diffuseColor.rgb *= hAO; vec4 bigN = texture2D(uNoise, vW.xz*.045 + vW.y*.05); diffuseColor.rgb *= .80 + .40*bigN.r;', tri = 'vec3 w = pow(abs(normalize(vRk)), vec3(5.)); w /= w.x + w.y + w.z; vec3 t = texture2D(map, vW.zy*.34).rgb*w.x + texture2D(map, vW.xz*.34).rgb*w.y + texture2D(map, vW.xy*.34).rgb*w.z; diffuseColor.rgb = t*vColor.rgb;';
  const M = {
    wood: mat({ map: T.wood.map, normalMap: T.wood.nrm, roughness: wet + 0.12, vertexColors: true }, { key: 'pl-wood' + id, fColor: shade }),
    block: mat({ map: T.block.map, normalMap: T.block.nrm, roughness: wet + 0.05, vertexColors: true }, { key: 'pl-block' + id, fColor: shade }),
    // planks or cut stone underfoot, with puddles in the harbour
    floor: dock ? mat({ map: T.wood.map, normalMap: T.wood.nrm, roughness: 0.6, vertexColors: true }, { key: 'pl-deck', fColor: '{ float pl = vW.x/.42, id = floor(pl), e = abs(fract(pl) - .5); vec4 n = texture2D(uNoise, vec2(id*.137, vW.z*.02)); diffuseColor.rgb *= (.70 + .55*n.r)*mix(1., .28, smoothstep(.455, .49, e)); float seam = fract((vW.z + n.g*9.)/4.2); diffuseColor.rgb *= mix(1., .45, smoothstep(.006, .0, min(seam, 1. - seam))); }', fRough: '{ float pud = smoothstep(.50, .62, texture2D(uNoise, vW.xz*.055).r); roughnessFactor = mix(.62, .10, pud); }' })
      : mat({ map: T.rock.map, roughness: 0.95, vertexColors: true }, { key: 'pl-ground', vHead: 'varying vec3 vRk;', vNormal: 'vRk = normal;', fHead: 'varying vec3 vRk;', fColor: `{ ${tri} vec4 n = texture2D(uNoise, vW.xz*.03); diffuseColor.rgb *= .75 + .6*n.r; vec2 g = abs(fract(vW.xz/5.5 + n.g*.05) - .5); float cut = smoothstep(.488, .497, max(g.x, g.y)); diffuseColor.rgb *= 1. - cut*.55; }` }),
    rock: mat({ map: T.rock.map, roughness: wet + 0.05, vertexColors: true }, { key: 'pl-rock' + id, vHead: 'varying vec3 vRk;', vNormal: 'vRk = normal;', fHead: 'varying vec3 vRk;', fColor: `{ ${tri} }` }),
    metal: mat({ color: 0x5a5f66, metalness: 0.75, roughness: 0.42, vertexColors: true }, { key: 'pl-metal' }),
    cloth: mat({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }, { key: 'flag', vHead: 'attribute float aSway;', vPos: 'transformed += vec3(sin(uTime*2.3 + position.y*2.2 + position.x*.7)*.16, 0., cos(uTime*1.9 + position.y*1.7 + position.z*.7)*.20)*aSway;' }),
  };
  const G = new Mesh3(), W = new Mesh3(), B = new Mesh3(), K = new Mesh3(), F = new Mesh3(), Z = new Mesh3(), O = new Mesh3(), white = [1, 1, 1], flames = [], winds = [], waters = [], lavas = [];
  const pal = dock ? { floor: [0.30, 0.245, 0.20], wall: ['#5d7f92', '#9a4a36', '#6f7f5c'], trim: '#9c8767', rock: [0.62, 0.68, 0.74] } : { floor: [0.98, 0.84, 0.76], wall: ['#b3957f', '#9a7f70', '#a99b8c'], trim: '#4a3a32', rock: [0.86, 0.70, 0.62] };

  // the ground, darker where it meets things
  const solid = A.solids.filter(o => o.y0 === 0), gap = (x, z) => Math.min(H + 0.3 - Math.max(Math.abs(x), Math.abs(z)), ...solid.map(o => (o.box ? Math.hypot(Math.max(o.x0 - x, 0, x - o.x1), Math.max(o.z0 - z, 0, z - o.z1)) : Math.hypot(x - o.x, z - o.z) - o.r)));
  { const n = low ? 40 : 72; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * (H + 0.3), z = (j / n * 2 - 1) * (H + 0.3), k = lerp(0.55, 1, smooth(-0.05, 0.75, gap(x, z))); G.v(x, 0, z, 0, 1, 0, x / 3, z / 3, 0, pal.floor.map(c => c * k)); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; G.q(a + n + 1, a + n + 2, a + 1, a); } }

  /** A wall of boards with posts and a small roof, or a face of cut stone with drill marks. */
  let nth = 0; const wall = o => {
    const x = (o.x0 + o.x1) / 2, z = (o.z0 + o.z1) / 2, w = o.x1 - o.x0, d = o.z1 - o.z0, h = o.y1, along = d > w, L = along ? d : w, t = along ? w : d, c = lin(pal.wall[(nth++ >> 1) % 3]), put = (m, a, y, s, l, hh, th, uv = 0.5) => along ? m.box(x + s, y, z + a, th, hh, l, null, uv) : m.box(x + a, y, z + s, l, hh, th, null, uv);
    if (dock) {
      W.paint(c.map(v => v * 1.5)); put(W, 0, h / 2, 0, L - 0.06, h, t - 0.08); W.paint(lin(pal.trim)); const n = Math.max(2, Math.round(L / 2.4)); for (let i = 0; i <= n; i++) put(W, (i / n - 0.5) * (L - 0.16), h / 2, 0, 0.16, h, t); put(W, 0, h - 0.09, 0, L, 0.18, t); put(W, 0, 0.16, 0, L, 0.32, t);
      if (t < 1.5) for (let i = 0; i < n; i++) if (i % 2 === 0) for (const s of [1, -1]) { const a = ((i + 0.5) / n - 0.5) * (L - 0.16); O.paint(1.0, 0.62, 0.25); put(O, a, 2.35, s * (t / 2 - 0.025), 0.72, 0.72, 0.05); W.paint(lin(pal.trim)); put(W, a, 2.35, s * (t / 2), 0.05, 0.8, 0.05); put(W, a, 2.35, s * (t / 2), 0.8, 0.05, 0.05); put(W, a, 1.96, s * (t / 2), 0.9, 0.07, 0.12); }
      else { W.paint(0.5, 0.2, 0.15); for (const s of [1, -1]) put(W, 0, h * 0.72, s * (t / 2 - 0.02), L, 0.3, 0.06); }
    } else {
      B.paint(c.map(v => v * 1.35)); put(B, 0, h / 2, 0, L, h, t, 0.4167); B.paint(c.map(v => v * 0.8)); for (const s of [1, -1]) { put(B, 0, 0.2, s * (t / 2 - 0.03), L, 0.4, 0.08, 0.4167); put(B, 0, h - 0.14, s * (t / 2 - 0.03), L, 0.28, 0.08, 0.4167); } W.paint(lin(pal.trim)); const n = Math.max(2, Math.round(L / 3)); for (let i = 0; i <= n; i++) put(W, (i / n - 0.5) * (L - 0.24), h / 2, 0, 0.2, h, t + 0.02);
    }
  };
  for (const o of A.solids) {
    const x = (o.x0 + o.x1) / 2, z = (o.z0 + o.z1) / 2, w = o.x1 - o.x0, d = o.z1 - o.z0;
    if (o.k === 'wall') wall(o);
    else if (o.k === 'crate') { W.paint(0.62, 0.42, 0.26); W.box(x, o.y1 / 2, z, w - 0.1, o.y1 - 0.04, d - 0.1, null, 0.6); W.paint(0.40, 0.28, 0.18); for (const s of [1, -1]) for (const y of [0.09, o.y1 - 0.09]) { W.box(x, y, z + s * (d / 2 - 0.05), w, 0.18, 0.1, null, 0.6); W.box(x + s * (w / 2 - 0.05), y, z, 0.1, 0.18, d, null, 0.6); } for (const a of [1, -1]) for (const b of [1, -1]) W.box(x + a * (w / 2 - 0.07), o.y1 / 2, z + b * (d / 2 - 0.07), 0.14, o.y1, 0.14, null, 0.6); }
    else if (o.k === 'high' || o.k === 'stair') {
      if (dock) { W.paint(0.50, 0.40, 0.31); W.box(x, o.y1 - 0.12, z, w, 0.24, d, null, 0.4); W.paint(0.28, 0.23, 0.19); W.box(x, (o.y1 - 0.24) / 2, z, w - 0.3, o.y1 - 0.24, d - 0.3, null, 0.4); for (let a = 0; a <= 3; a++) for (const s of [1, -1]) { W.paint(0.36, 0.29, 0.23); W.box(x + (a / 3 - 0.5) * (w - 0.24), o.y1 / 2, z + s * (d / 2 - 0.12), 0.24, o.y1, 0.24, null, 0.6); W.box(x + s * (w / 2 - 0.12), o.y1 / 2, z + (a / 3 - 0.5) * (d - 0.24), 0.24, o.y1, 0.24, null, 0.6); } }
      else { const n = 3; for (let k = 0; k < n; k++) { const c = 0.85 + 0.2 * (k % 2); B.paint(0.98 * c, 0.82 * c, 0.72 * c); const g = k === n - 1 ? 0 : 0.06; B.box(x, (k + 0.5) * o.y1 / n, z, w - g, o.y1 / n, d - g, null, 0.4167); } K.paint(...pal.rock); }
    } else if (o.k === 'net') { W.paint(0.55, 0.40, 0.26); for (let k = 0; k < 5; k++) { const a = k * 1.257 + 0.3; W.box(x0(o) + Math.cos(a) * 0.72, 0.42, o.z + Math.sin(a) * 0.72, 0.78, 0.84, 0.78, [0, a, 0], 0.7); } W.box(o.x, 0.5, o.z, 0.9, 0.98, 0.9, [0, 0.4, 0], 0.7); Z.paint(0.9, 0.8, 0.6); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, p = []; for (let j = 0; j <= 5; j++) { const t = j / 5; p.push([o.x + Math.cos(a) * 1.46 * Math.sin(t * 1.57), 1.0 - 0.96 * t ** 3, o.z + Math.sin(a) * 1.46 * Math.sin(t * 1.57), 0.022]); } Z.tube(p, 4); } }
  }
  function x0(o) { return o.x; }

  for (const i of A.items) {
    const at = AT(i.x, 0, i.z);
    if (i.k === 'fire') { Z.paint(white).lathe([[0.32, 0.86], [0.42, 1.0], [0.5, 1.0], [0.46, 0.72], [0.2, 0.52], [0.12, 0.44], [0.12, 0.12], [0.42, 0.06], [0.42, 0]], low ? 10 : 16, at); flames.push([i.x, 0.9, i.z]); }
    if (i.k === 'rock') { if (dock) boulder(K.paint(...pal.rock), i.x, 0.42, i.z, i.r * 0.98, 0.78, r() * 99); else for (let k = 0; k < 7; k++) { const a = k * 1.047, R = k ? i.r * 0.62 : 0, s = i.r * 0.37, h = 1.1 - (k % 3) * 0.13; B.paint(0.62, 0.50, 0.48).lathe([[0, h], [s, h], [s, 0]], 6, AT(i.x + Math.cos(a) * R, 0, i.z + Math.sin(a) * R)); } }
    if (i.k === 'water') waters.push(i); if (i.k === 'lava') lavas.push(i);
    if (i.k === 'wind' || i.k === 'vent') { B.paint(0.7, 0.75, 0.76).lathe([[i.r - 0.18, 0], [i.r - 0.18, 0.05], [i.r + 0.12, 0.05], [i.r + 0.14, 0]], 28, at); winds.push(i); }
    if (i.k === 'water' && i.r) B.paint(0.9, 0.86, 0.82).lathe([[i.r, 0], [i.r, 0.06], [i.r + 0.3, 0.06], [i.r + 0.32, 0]], 32, at);
    if (i.k === 'water' && !i.r || i.k === 'lava') for (const s of [1, -1]) { const m = dock ? W : B; m.paint(dock ? [0.4, 0.33, 0.27] : [0.4, 0.28, 0.26]); m.box(i.x + s * i.w / 2, 0.03, i.z, 0.2, 0.09, i.d + 0.2, null, 0.5); m.box(i.x, 0.03, i.z + s * i.d / 2, i.w, 0.09, 0.2, null, 0.5); }
  }

  // the edge, and what is beyond it
  const E = H + 0.3; for (const s of [1, -1]) for (const along of [0, 1]) { const put = (m, a, y, L, h, t, uv) => along ? m.box(s * E, y, a, t, h, L, null, uv) : m.box(a, y, s * E, L, h, t, null, uv); if (dock) { W.paint(0.42, 0.34, 0.27); put(W, 0, 0.82, H * 2 + 0.8, 0.12, 0.16, 0.5); put(W, 0, 0.42, H * 2 + 0.8, 0.10, 0.10, 0.5); for (let k = -6; k <= 6; k++) put(W, k * E / 6, 0, 0.26, 2.1, 0.26, 0.6); W.paint(0.35, 0.3, 0.27); put(W, 0, -1.1, H * 2 + 1, 2.0, 0.3, 0.4); } else { B.paint(0.8, 0.66, 0.58); put(B, 0, 0.2, H * 2 + 1, 0.9, 0.5, 0.4167); } }
  if (dock) {
    for (const [x, z, a, k] of [[-H - 9, -6, 0.1, 1], [H + 10, 9, -0.15, 1.1], [7, -H - 10, 1.5, 1.2], [-12, H + 9, 1.7, 1]]) boat(W, F, x, z, a, k * 1.25);
    mountains(add); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + r() * 0.5, d = H + 40 + r() * 26; crag(K.paint(...pal.rock), Math.cos(a) * d * 1.1, r() * 4 - 1, Math.sin(a) * d * 1.1, 12 + r() * 9, 10 + r() * 5, r() * 99); }
    for (const [x, z] of [[-E, -E], [E, E], [E, -E], [-E, E]]) { W.paint(0.5, 0.42, 0.36); W.tube([[x, 0, z, 0.12], [x, 5.4, z, 0.08]], 7, { cap: true }); O.paint(1.0, 0.66, 0.3); O.box(x, 5.0, z, 0.34, 0.46, 0.34); Z.paint(white).box(x, 5.3, z, 0.5, 0.1, 0.5); }
    const sea = add(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), mat({ color: 0x0e2530, roughness: 0.16, metalness: 0.2 }, { key: 'pl-sea', fNormal: 'vec2 wp = vW.xz*.16; vec3 wn = texture2D(uNoise, wp*.35 + uTime*.018).rgb + texture2D(uNoise, wp*1.3 - uTime*.03).rgb - 1.; normal = normalize(normal + mat3(viewMatrix)*vec3(wn.x, 0., wn.y)*.55);' }), { cast: false }); sea.position.y = -1.7; sea.updateMatrix();
  } else {
    // the pit: broad steps of cut rock all round, with a gap where the lava runs
    for (let s = 0; s < 4; s++) for (let k = 0; k < 22 + s * 4; k++) { const n = 22 + s * 4, a = k / n * 6.283 + s * 0.13, d = H * 1.22 + 11 + s * 8 + r() * 3.5, top = 2.2 + s * 5 + r() * 2.6, c = (0.8 + r() * 0.35) * (1 - s * 0.08), wide = d * 6.283 / n * 1.25; K.paint(...pal.rock.map(v => v * c)); K.box(Math.cos(a) * d, top / 2 - 2, Math.sin(a) * d, 9, top + 4, wide, [0, -a + (r() - 0.5) * 0.16, 0], 1); if (r() < 0.5) K.box(Math.cos(a) * (d - 5), top * 0.3 - 1, Math.sin(a) * (d - 5), 2.6, top * 0.5 + 2, wide * 0.4, [0, -a + r() * 0.5, 0], 1); }
    add(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), lavaMat(), { cast: false, receive: false }).position.y = -0.7; root.children.at(-1).updateMatrix(); mountains(add);
    W.paint(0.62, 0.45, 0.34); for (const [x, z] of [[-E - 2, 6], [E + 2, -6]]) { W.box(x, 4.5, z, 0.4, 9, 0.4, null, 0.6); W.box(x - Math.sign(x) * 2.2, 8.8, z, 6, 0.34, 0.34, null, 0.6); W.box(x - Math.sign(x) * 1.1, 7.6, z, 3, 0.2, 0.2, [0, 0, Math.sign(x) * 0.8], 0.6); Z.paint(white).tube([[x - Math.sign(x) * 4.6, 8.7, z, 0.03], [x - Math.sign(x) * 4.6, 5.2, z, 0.03]], 5); B.paint(1.1, 0.8, 0.66).box(x - Math.sign(x) * 4.6, 4.7, z, 1.1, 0.9, 1.1, null, 0.5); }
  }
  add(G, M.floor, { cast: false }); if (B.size) add(B, M.block); add(W, M.wood); add(K, M.rock, { cast: false }); if (Z.size) add(Z, M.metal, { cast: !low }); if (F.size) add(F, M.cloth, { cast: false }); if (O.size) add(O, new THREE.MeshBasicMaterial({ vertexColors: true }), { cast: false, receive: false });
  for (const w of waters) { const g = (w.r ? new THREE.CircleGeometry(w.r, 32) : new THREE.PlaneGeometry(w.w, w.d)).rotateX(-Math.PI / 2), o = add(g, mat({ color: dock ? 0x12313c : 0x2a6f78, roughness: 0.06, metalness: 0.1 }, { key: 'basin', fNormal: 'vec2 wp = vW.xz*1.3; vec3 wn = texture2D(uNoise, wp*.35 + uTime*.02).rgb + texture2D(uNoise, wp*.6 - uTime*.027).rgb - 1.; normal = normalize(normal + mat3(viewMatrix)*vec3(wn.x, 0., wn.y)*.28);' }), { cast: false }); o.position.set(w.x, 0.03, w.z); o.updateMatrix(); }
  for (const l of lavas) { const o = add(new THREE.PlaneGeometry(l.w, l.d).rotateX(-Math.PI / 2), lavaMat(), { cast: false, receive: false }); o.position.set(l.x, 0.03, l.z); o.updateMatrix(); for (const [a, b] of [[-1, -1], [1.2, 0.4], [-0.3, 1.5]]) flames.push([l.x + a, 0, l.z + b]); }
  const parts = [root]; if (flames.length) { const f = flameField(flames); scene.add(f); parts.push(f); } if (winds.length) { const w = windField(winds); scene.add(w); parts.push(w); } if (dock) { const w = rain(low ? 350 : 900); scene.add(w); parts.push(w); }
  return { root, flames, winds, waters, show(v) { for (const o of parts) o.visible = v; } };
}

function boat(W, F, x, z, a, k) {
  const c = Math.cos(a), s = Math.sin(a), p = (u, v) => [x + u * c * k - v * s * k, z + u * s * k + v * c * k], n0 = W.size; for (const side of [1, -1]) { const top = [], bot = []; for (let i = 0; i <= 10; i++) { const t = i / 10 * 2 - 1, w = 1.7 * Math.sqrt(Math.max(0, 1 - t * t * 0.96)); top.push([t * 5.2, side * w, 0.5 + t * t * 1.0]); bot.push([t * 4.3, side * w * 0.45, -2]); } W.paint(side > 0 ? [0.75, 0.35, 0.28] : [0.65, 0.3, 0.25]); const b = W.size; for (let i = 0; i <= 10; i++) for (const q of [top[i], bot[i]]) { const [px, pz] = p(q[0], q[1]); W.v(px, q[2] * k, pz, -s * side, 0.2, c * side, i / 3, q[2] / 2); } for (let i = 0; i < 10; i++) { const o = b + i * 2; if (side > 0) W.q(o, o + 1, o + 3, o + 2); else W.q(o, o + 2, o + 3, o + 1); } }
  W.paint(0.9, 0.78, 0.6); W.box(x, 0.35 * k, z, 7.6 * k, 0.12, 2.4 * k, [0, -a, 0], 0.4); W.paint(0.6, 0.5, 0.42); W.tube([[x, 0, z, 0.13], [x, 7.5 * k, z, 0.07]], 6, { cap: true }); F.paint(lin('#cfc4a8')); const q = [p(0.1, 0), p(3.4, 0)]; F.sheet([q[0][0], 1.6 * k, q[0][1]], [q[1][0], 1.7 * k, q[1][1]], [q[0][0], 4.2 * k, q[0][1]], [q[0][0], 6.9 * k, q[0][1]], [0, 0, 1, 1], [0, 0.6, 0.6, 0]); return n0;
}
let lava = null;
function lavaMat() { return lava ||= shader('varying vec3 vP; void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }', `uniform sampler2D uNoise; uniform float uTime; varying vec3 vP; ${FOG} void main(){ vec2 p = vP.xz*.09, w = vec2(uTime*.006, uTime*.004); float n = texture2D(uNoise, p + w).r, m = texture2D(uNoise, p*2.7 - w*1.6 + n*.12).g, c = smoothstep(.40, .62, n*.55 + m*.45); vec3 hot = mix(vec3(1.9,.34,.03), vec3(2.6,1.15,.22), smoothstep(.40,.26, n*.55 + m*.45)); vec3 o = mix(hot, vec3(.055,.022,.018), c); gl_FragColor = vec4(o, 1.);${END}`, {}, {}); }
/** Streaks round the camera. They only fall in the picture and change nothing. */
function rain(n) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(n * 6), E = new Float32Array(n * 2), r = rng(5); for (let i = 0; i < n; i++) { const p = [r(), r(), r()]; P.set(p, i * 6); P.set(p, i * 6 + 3); E[i * 2 + 1] = 1; } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aE', new THREE.BufferAttribute(E, 1));
  const o = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, vertexShader: 'attribute float aE; uniform float uTime; varying float a; void main(){ vec3 S = vec3(26., 14., 26.), v = position*S + vec3(uTime*-1.6, uTime*-19., uTime*.8); v = mod(v - cameraPosition, S) - S*.5 + cameraPosition; v += vec3(-.05, -.62, .025)*aE; a = (1. - aE*.7)*step(0., v.y); gl_Position = projectionMatrix*viewMatrix*vec4(v, 1.); }', fragmentShader: `varying float a; void main(){ gl_FragColor = vec4(.62,.72,.86, a*.34);${END}` })); o.frustumCulled = false; o.renderOrder = 7; return o;
}
