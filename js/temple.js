// The mountain temple: a courtyard on a peak above the clouds. Everything you can touch comes from the arena rules; the rest is beyond the wall.
import { THREE, U, mat, shader, Mesh3, lin } from './gfx.js';
import { rng, clamp, smooth, ridge, fbm, noise, lerp } from './math.js';

const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
export function makeTemple(scene, A, T, q) { // A.side: the larger ground of two against two has the same middle and more round it
  const root = new THREE.Group(), r = rng(4), H = A.half; scene.add(root); const less = q.name === 'low' && A.side === 2; CRAG = less ? [11, 9] : q.name === 'low' ? [15, 12] : [26, 18];
  const add = (m, material, { cast = true, receive = true } = {}) => { const o = new THREE.Mesh(m.build ? m.build() : m, material); o.castShadow = cast; o.receiveShadow = receive; o.matrixAutoUpdate = false; root.add(o); return o; };
  const low = 'float hAO = mix(.62, 1., smoothstep(0., .55, vW.y)); diffuseColor.rgb *= hAO; vec4 bigN = texture2D(uNoise, vW.xz*.045 + vW.y*.05); diffuseColor.rgb *= .84 + .32*bigN.r;';
  const M = {
    paving: mat({ map: T.paving.map, normalMap: T.paving.nrm, roughness: 0.82, vertexColors: true }, { key: 'pave', fColor: /* glsl */`{ vec4 n = texture2D(uNoise, vW.xz*.035); diffuseColor.rgb *= .80 + .40*n.r; float R = length(vW.xz), ring = smoothstep(.17, .13, abs(R - 18.1)) + smoothstep(.05, .03, abs(R - 17.55)) + smoothstep(.05, .03, abs(R - 18.65)), an = atan(vW.x, vW.z)*36./6.2832, tick = smoothstep(.10, .06, abs(fract(an) - .5)*6.2832*R/36.)*step(17.6, R)*step(R, 18.6);
      float on = clamp(ring + tick, 0., 1.)*step(vW.y, .1)*step(max(abs(vW.x), abs(vW.z)), 21.9)*(.55 + .45*n.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33,.13,.07), on*.72); }` }),
    block: mat({ map: T.block.map, normalMap: T.block.nrm, roughness: 0.88, vertexColors: true }, { key: 'block', fColor: low }),
    relief: mat({ map: T.relief.map, normalMap: T.relief.nrm, normalScale: new THREE.Vector2(1.5, 1.5), roughness: 0.8 }, { key: 'relief', fColor: 'diffuseColor.rgb *= .8 + .35*texture2D(uNoise, vW.xy*.2 + vW.z*.2).r;' }),
    wood: mat({ map: T.wood.map, normalMap: T.wood.nrm, roughness: 0.62, vertexColors: true }, { key: 'wood' }),
    roof: mat({ map: T.roof.map, normalMap: T.roof.nrm, roughness: 0.45, side: THREE.DoubleSide }, { key: 'roof' }),
    bronze: mat({ color: 0x8a5a2c, metalness: 0.85, roughness: 0.42, vertexColors: true }, { key: 'bronze', fColor: 'vec4 bz = texture2D(uNoise, vW.xz*.7 + vW.y*.6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12,.24,.20), smoothstep(.52,.72,bz.r)*.75);', fRough: 'roughnessFactor = mix(roughnessFactor, .85, smoothstep(.52,.72,bz.r));' }),
    rock: mat({ map: T.rock.map, roughness: 0.93, vertexColors: true }, { key: 'rock', vHead: 'varying vec3 vRk;', vNormal: 'vRk = normal;', fHead: 'varying vec3 vRk;', fColor: '{ vec3 w = pow(abs(normalize(vRk)), vec3(5.)); w /= w.x + w.y + w.z; vec3 t = texture2D(map, vW.zy*.34).rgb*w.x + texture2D(map, vW.xz*.34).rgb*w.y + texture2D(map, vW.xy*.34).rgb*w.z; diffuseColor.rgb = t*vColor.rgb; }' }),
    cloth: mat({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }, { key: 'flag', vHead: 'attribute float aSway;', vPos: 'transformed += vec3(sin(uTime*2.3 + position.y*2.2 + position.x*.7)*.16, 0., cos(uTime*1.9 + position.y*1.7 + position.z*.7)*.20)*aSway;', fColor: 'float wv = sin(vW.y*420.)*sin((vW.x + vW.z)*420.); diffuseColor.rgb *= .93 + wv*.05;' }),
  };
  const P = new Mesh3(), B = new Mesh3(), RL = new Mesh3(), W = new Mesh3(), RF = new Mesh3(), Z = new Mesh3(), K = new Mesh3(), K2 = new Mesh3(), F = new Mesh3(), white = [1, 1, 1], red = lin('#a8331f'), dark = lin('#3a2219'), gold = lin('#e2b04a');
  if (less) { const turn = Z.lathe; Z.lathe = (p, n = 16, m) => turn.call(Z, p, Math.max(6, Math.round(n * 0.55)), m); }

  // floor, darker where it meets things
  const solid = A.solids.filter(o => o.y0 === 0), gap = (x, z) => Math.min(...solid.map(o => o.box ? Math.hypot(Math.max(o.x0 - x, 0, x - o.x1), Math.max(o.z0 - z, 0, z - o.z1)) : Math.hypot(x - o.x, z - o.z) - o.r), H + 0.3 - Math.max(Math.abs(x), Math.abs(z)));
  { const n = q.name === 'low' ? 46 : 76, base = P.size; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * (H + 0.3), z = (j / n * 2 - 1) * (H + 0.3), k = lerp(0.6, 1, smooth(-0.05, 0.75, gap(x, z))); P.v(x, 0, z, 0, 1, 0, x / 4, -z / 4, 0, [k, k, k]); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i; P.q(a + n + 1, a + n + 2, a + 1, a); } }
  // the gallery outside, one step down, and the masonry that holds it all up
  const ring = (y, a, b, m, uv) => { for (const s of [1, -1]) { m.box(0, y - 0.2, s * (a + b) / 2, b * 2, 0.4, b - a, null, uv); m.box(s * (a + b) / 2, y - 0.2, 0, b - a, 0.4, a * 2, null, uv); } };
  P.paint(0.92, 0.9, 0.88); ring(-0.45, H + 0.3, H + 4.6, P, 0.25); P.paint(white); B.paint(0.8, 0.78, 0.76);
  for (const s of [1, -1]) { B.box(0, -4.3, s * (H + 4.35), H * 2 + 9.2, 7.2, 0.7, null, 0.4167); B.box(s * (H + 4.35), -4.3, 0, 0.7, 7.2, H * 2 + 8, null, 0.4167); }

  // low wall round the fighting ground, open to the view
  B.paint(1, 0.98, 0.95); for (const s of [1, -1]) for (const along of [0, 1]) { const put = (m, a, y, L, h, d, uv) => along ? m.box(s * (H + 0.22), y, a, d, h, L, null, uv) : m.box(a, y, s * (H + 0.22), L, h, d, null, uv); put(B, 0, 0.05, H * 2 + 0.8, 1.12, 0.34, 0.4167); put(P, 0, 0.66, H * 2 + 0.9, 0.11, 0.46, 0.25); for (let k = -5; k <= 5; k++) { const a = k * (H + 0.22) / 5; put(B, a, 0.5, 0.5, 1.02, 0.5, 0.4167); put(P, a, 1.06, 0.62, 0.12, 0.62, 0.25); Z.paint(1, 1, 1).lathe([[0.02, 0.36], [0.06, 0.31], [0.05, 0.27], [0.15, 0.2], [0.17, 0.12], [0.1, 0.03], [0.14, 0]], 12, new THREE.Matrix4().makeTranslation(along ? s * (H + 0.22) : a, 1.11, along ? a : s * (H + 0.22))); } }

  for (const o of A.solids) {
    if (!o.box) continue; const x = (o.x0 + o.x1) / 2, z = (o.z0 + o.z1) / 2, w = o.x1 - o.x0, d = o.z1 - o.z0, h = o.y1;
    if (o.k === 'wall') { // prayer wall: plinth, blocks, carved wheels between painted posts, flat cap to run along
      const long = w > d, L = Math.max(w, d), side = (m, a, y, out, sx, sy, sz, uv) => long ? m.box(x + a, y, z + out, sx, sy, sz, null, uv) : m.box(x + out, y, z + a, sz, sy, sx, null, uv);
      B.paint(white); side(B, 0, h / 2 - 0.1, 0, L, h - 0.2, 1, 0.4167); side(B, 0, 0.16, 0, L + 0.08, 0.32, 1.08, 0.4167); P.paint(white); side(P, 0, h - 0.1, 0, L + 0.14, 0.2, 1.14, 0.25);
      W.paint(red); for (const s of [1, -1]) { side(W, 0, h - 0.33, s * 0.5, L + 0.02, 0.22, 0.09, 0.8); W.paint(gold); side(W, 0, h - 0.47, s * 0.5, L + 0.02, 0.045, 0.1, 0.8); W.paint(red);
        const n = Math.round(L / 1.75), g = L / n; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * g, e = 0.72, f = s * 0.525, c = [[-e, -e], [e, -e], [e, e], [-e, e]].map(([u, v]) => long ? [x + a + u * s, 1.72 + v, z + f] : [x + f, 1.72 + v, z + a - u * s]); RL.sheet(...c); side(B, a, 1.72, s * 0.5, 1.56, 1.56, 0.04, 0.4167); }
        for (let i = 0; i <= n; i++) { const a = (i - n / 2) * g * (1 - 0.12 / L); side(W, a, 1.72, s * 0.51, 0.13, 2.36, 0.07, 0.8); } }
    } else if (o.k === 'high' && h > 2) { // terrace: a stone block with a hanging on the two sides that face in
      B.paint(white); B.box(x, h / 2 - 0.12, z, w, h - 0.24, d, null, 0.4167); B.box(x, 0.18, z, w + 0.1, 0.36, d + 0.1, null, 0.4167); P.paint(white); P.box(x, h - 0.12, z, w + 0.12, 0.24, d + 0.12, null, 0.25);
      const sx = Math.sign(-x), sz = Math.sign(-z), cloth = (ax, az, wx) => { for (const u of [-1.35, 0, 1.35]) { const c = u ? lin('#b8472a') : lin('#d99a3a'), wd = u ? 0.42 : 0.5, y1 = h - 0.3, y0 = u ? 0.75 : 0.5, q4 = (a, y) => wx ? [x + u - a * sz * -1 * 1, y, az] : [ax, y, z + u + a * sx * -1], N = 5; F.paint(c); for (let i = 0; i < N; i++) { const a = lerp(y0, y1, i / N), b = lerp(y0, y1, (i + 1) / N), s0 = 0.16 * (1 - i / N), s1 = 0.16 * (1 - (i + 1) / N); F.sheet(q4(-wd, a), q4(wd, a), q4(wd, b), q4(-wd, b), [0, 0, 1, 1], [s0, s0, s1, s1]); } W.paint(dark); wx ? W.box(x + u, h - 0.28, az, wd * 2.2, 0.06, 0.06, null, 1) : W.box(ax, h - 0.28, z + u, 0.06, 0.06, wd * 2.2, null, 1); } };
      cloth(x + sx * (w / 2 + 0.09), 0, false); cloth(0, z + sz * (d / 2 + 0.09), true);
      for (const a of [1, -1]) for (const b of [1, -1]) Z.paint(white).lathe([[0, 0.5], [0.1, 0.44], [0.16, 0.3], [0.1, 0.14], [0.17, 0.08], [0.17, 0]], 12, new THREE.Matrix4().makeTranslation(x + a * (w / 2 + 0.28), 0, z + b * (d / 2 + 0.28)));
    } else if (o.k === 'high') { B.paint(white); B.box(x, h / 2 - 0.06, z, w, h - 0.12, d, null, 0.4167); P.paint(white); P.box(x, h - 0.06, z, w + 0.1, 0.12, d + 0.1, null, 0.25); }
    else if (o.k === 'stair') { P.paint(0.95, 0.94, 0.92); P.box(x, h / 2, z, w, h, d, null, 0.25); }
  }
  for (const s of [1, -1]) for (const e of [1, -1]) { B.paint(white); B.box(s * 1.5, 0.52, e * 3.05, 0.34, 1.04, 1.1, null, 0.4167); } // cheeks beside the steps

  // bell pavilion
  for (const o of A.solids) if (o.k === 'pillar') { W.paint(red); W.lathe([[0.2, 5.55], [0.215, 3], [0.23, 0.3], [0.23, 0]], 14, new THREE.Matrix4().makeTranslation(o.x, 1.2, o.z)); P.paint(white); P.lathe([[0.0, 0.26], [0.27, 0.26], [0.33, 0.12], [0.33, 0]], 16, new THREE.Matrix4().makeTranslation(o.x, 1.2, o.z)); Z.paint(white); Z.lathe([[0.235, 0.62], [0.25, 0.58], [0.25, 0.5], [0.235, 0.46]], 14, new THREE.Matrix4().makeTranslation(o.x, 1.2, o.z)); Z.lathe([[0.215, 5.1], [0.235, 5.06], [0.235, 4.96], [0.215, 4.92]], 14, new THREE.Matrix4().makeTranslation(o.x, 1.2, o.z)); }
  W.paint(red); for (const s of [1, -1]) { W.box(0, 6.55, s * 2.1, 6.4, 0.34, 0.26, null, 0.7); W.box(s * 2.6, 6.35, 0, 0.26, 0.34, 5.4, null, 0.7); W.paint(lin('#2f5a4e')); W.box(0, 6.8, s * 2.1, 6.9, 0.16, 0.34, null, 0.7); W.box(s * 2.6, 6.8, 0, 0.34, 0.16, 5.9, null, 0.7); W.paint(red); for (const x of [-2.6, 2.6]) { W.box(x + Math.sign(-x) * 0.42, 6.18, s * 2.1, 0.7, 0.14, 0.16, null, 0.7); } } W.paint(dark); W.box(0, 6.5, 0, 0.3, 0.3, 4.4, null, 0.7);
  { // hipped roof with lifted corners
    const n = 14, X = 4.0, D = 3.5, top = 9.1, eave = 6.85, pt = (u, v) => { const e = Math.max(Math.abs(u), Math.abs(v)), c = (Math.abs(u) * Math.abs(v)) ** 3, y = eave + (top - eave) * Math.max(0, 1 - e) ** 1.35 + c * 0.75 * e; return [u * X, y, v * D]; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u0 = i / n * 2 - 1, u1 = (i + 1) / n * 2 - 1, v0 = j / n * 2 - 1, v1 = (j + 1) / n * 2 - 1, um = (u0 + u1) / 2, vm = (v0 + v1) / 2, onX = Math.abs(um) > Math.abs(vm), uv = p => onX ? [p[2] / 1.7, (Math.abs(p[0]) / X) * 2.4] : [p[0] / 1.7, (Math.abs(p[2]) / D) * 2.4], c = [pt(u0, v1), pt(u1, v1), pt(u1, v0), pt(u0, v0)], e = 0.03, N = (u, v) => { const a = pt(u - e, v), b = pt(u + e, v), f = pt(u, v - e), g = pt(u, v + e), k = new THREE.Vector3(g[0] - f[0], g[1] - f[1], g[2] - f[2]).cross(new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])).normalize(); return k.toArray(); }, ids = c.map((p, k) => RF.v(...p, ...N([u0, u1, u1, u0][k], [v1, v1, v0, v0][k]), ...uv(p))); RF.q(...ids); }
    W.paint(dark); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const pts = []; for (let k = 0; k <= 8; k++) { const p = pt(a * k / 8, b * k / 8); pts.push([p[0], p[1] + 0.05, p[2], 0.09]); } W.tube(pts, 6, { cap: true }); } for (const s of [1, -1]) { const e1 = [], e2 = []; for (let k = 0; k <= 12; k++) { const u = k / 6 - 1, p = pt(u, s), o = pt(s, u); e1.push([p[0], p[1] - 0.07, p[2], 0.075]); e2.push([o[0], o[1] - 0.07, o[2], 0.075]); } W.tube(e1, 6); W.tube(e2, 6); }
    Z.paint(white).lathe([[0, 0.95], [0.05, 0.8], [0.12, 0.62], [0.06, 0.5], [0.2, 0.36], [0.24, 0.2], [0.14, 0.06], [0.2, 0]], 16, new THREE.Matrix4().makeTranslation(0, top - 0.06, 0)); W.paint(lin('#4a2d20')); W.box(0, 6.92, 0, 6.6, 0.05, 5.6, null, 0.5);
  }
  Z.paint(white).lathe([[0, 1.5], [0.12, 1.48], [0.4, 1.38], [0.53, 1.18], [0.56, 0.9], [0.575, 0.86], [0.56, 0.82], [0.59, 0.5], [0.61, 0.46], [0.6, 0.42], [0.65, 0.2], [0.75, 0.02], [0.75, -0.03], [0.68, -0.03], [0.55, 0.3], [0.45, 1.2], [0, 1.35]], 28, new THREE.Matrix4().makeTranslation(0, 4.72, 0)); Z.tube([[0, 6.2, 0, 0.05], [0, 6.42, 0, 0.05]], 8);

  const flames = [], waters = [], winds = [];
  for (const i of A.items) {
    const at = new THREE.Matrix4().makeTranslation(i.x, 0, i.z);
    if (i.k === 'fire') { P.paint(white).lathe([[0.2, 0.46], [0.24, 0.42], [0.2, 0.2], [0.42, 0.1], [0.42, 0]], 14, at); Z.paint(white).lathe([[0.42, 0.86], [0.5, 0.98], [0.6, 1.0], [0.6, 0.95], [0.5, 0.72], [0.3, 0.54], [0.18, 0.46], [0, 0.44]], 20, at); K.paint(0.25, 0.1, 0.05); for (let k = 0; k < 9; k++) { const a = r() * 6.28, d = r() * 0.3; K.box(i.x + Math.cos(a) * d, 0.9 + r() * 0.05, i.z + Math.sin(a) * d, 0.14, 0.1, 0.12, [r() * 3, r() * 3, r() * 3], 1); } flames.push([i.x, 0.92, i.z]); }
    if (i.k === 'water') { P.paint(white).lathe([[i.r + 0.02, 0.0], [i.r + 0.02, 0.06], [i.r + 0.34, 0.06], [i.r + 0.36, 0]].map(([a, y]) => [a, y]), 40, at); waters.push(i); }
    if (i.k === 'wind') { P.paint(0.8, 0.86, 0.86).lathe([[i.r - 0.18, 0], [i.r - 0.18, 0.05], [i.r + 0.12, 0.05], [i.r + 0.14, 0]], 40, at); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; Z.paint(white).box(i.x + Math.cos(a) * (i.r - 0.03), 0.055, i.z + Math.sin(a) * (i.r - 0.03), 0.12, 0.03, 0.34, [0, -a, 0], 1); } winds.push(i); }
    if (i.k === 'rock') boulder(K, i.x, 0.42, i.z, i.r * 0.98, 0.78, r() * 99);
  }

  // the peak outside: crags, wind-bent pines, poles with long flags, ranges behind
  for (let k = 0; k < 34; k++) { const a = k / 34 * 6.283 + r() * 0.2, d = H + 8 + r() * 9; crag(K2, Math.cos(a) * d * 1.05, -1.6 - (d - H - 8) * 0.55 + r() * 2.4, Math.sin(a) * d * 1.05, 5 + r() * 3.5, 15 + r() * 6, r() * 99); }
  const N2 = new Mesh3(); for (let k = 0; k < 15; k++) { const a = k / 15 * 6.283 + 0.3 + r() * 0.25, d = H + 8 + r() * 3; tree(K, N2, Math.cos(a) * d, -3.2, Math.sin(a) * d, 7 + r() * 3.5, r); }
  const E = H + 2.4; for (const [x, z] of [[-E, -E], [E, E], [E, -E], [-E, E], [-E / 3, E], [E / 3, E], [-E / 3, -E], [E / 3, -E], [E, -E / 3], [E, E / 3], [-E, -E / 3], [-E, E / 3]]) { W.paint(dark); W.tube([[x, -0.45, z, 0.09], [x, 7.6, z, 0.05]], 8, { cap: true }); Z.lathe([[0, 0.3], [0.09, 0.2], [0.05, 0.05], [0.08, 0]], 8, new THREE.Matrix4().makeTranslation(x, 7.6, z)); W.box(x + 0.3, 7.35, z, 0.95, 0.05, 0.05, null, 1); const c = lin(['#b8472a', '#d99a3a', '#2f6d78', '#e6dcc4'][(Math.abs(x) + Math.abs(z) * 3 | 0) % 4]), n = 12; F.paint(c); for (let i = 0; i < n; i++) { const y0 = 7.3 - i * 0.42, y1 = y0 - 0.42, s0 = (i / n) * 1.6, s1 = ((i + 1) / n) * 1.6; F.sheet([x + 0.08, y1, z], [x + 0.72, y1, z], [x + 0.72, y0, z], [x + 0.08, y0, z], [0, 0, 1, 1], [s1 * 0.5, s1, s0, s0 * 0.5]); } }
  mountains(add);

  add(P, M.paving, { cast: !less }); add(B, M.block); add(RL, M.relief, { cast: false }); add(W, M.wood); add(RF, M.roof); add(Z, M.bronze); add(K, M.rock, { cast: !less }); add(K2, M.rock, { cast: false }); add(F, M.cloth);
  add(N2, mat({ map: T.pine, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.9 }, { key: 'pine', vHead: 'attribute float aSway;', vPos: 'transformed.xz += sin(uTime*1.3 + position.x + position.y)*.05*aSway;', fNormal: 'normal = normalize(mix(normal, (viewMatrix*vec4(0.,1.,0.,0.)).xyz, .55));' }));

  // water, flames and wind are drawn last
  for (const w of waters) { const g = new THREE.CircleGeometry(w.r + 0.03, 40).rotateX(-Math.PI / 2), o = add(g, mat({ color: 0x1d4a52, roughness: 0.06, metalness: 0.1 }, { key: 'basin', fNormal: 'vec2 wp = vW.xz*1.3; vec3 wn = texture2D(uNoise, wp*.35 + uTime*.02).rgb + texture2D(uNoise, wp*.6 - uTime*.027).rgb - 1.; normal = normalize(normal + mat3(viewMatrix)*vec3(wn.x, 0., wn.y)*.28);' }), { cast: false }); o.position.set(w.x, 0.035, w.z); o.updateMatrix(); }
  const fire = flameField(flames); scene.add(fire); const wind = windField(winds); scene.add(wind);
  const parts = [root, fire, wind]; return { root, flames, winds, waters, show(v) { for (const o of parts) o.visible = v; } };
}

/** A closed rock skin from f(angle, 0 top..1 bottom) -> point, with normals taken from the shape itself, so its ridges catch the light. */
function skin(m, f, n, k, uv) {
  const base = m.size, P = []; for (let j = 0; j <= k; j++) for (let i = 0; i < n; i++) P.push(f(i / n * Math.PI * 2, j / k)); const at = (i, j) => P[clamp(j, 0, k) * n + ((i % n) + n) % n], X = new THREE.Vector3(), Y = new THREE.Vector3();
  for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) { const p = at(i, j), a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1); X.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); Y.set(d[0] - c[0], d[1] - c[1], d[2] - c[2]); X.cross(Y).normalize(); if (!j) X.set(0, 1, 0); if (X.lengthSq() < 0.5) X.set(0, -1, 0); const v = 0.72 + 0.36 * clamp(X.y * 0.5 + 0.5); m.v(...p, X.x, X.y, X.z, i / n * uv[0], j / k * uv[1], 0, [v, v, v]); }
  for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i; m.q(a, a + 1, a + n + 2, a + n + 1); }
}
const around = (a, t, f, s) => fbm(Math.cos(a) * f + 20 + t * 1.7, Math.sin(a) * f + 20 + t * 2.3, 3, 0, s | 0);
export function boulder(m, x, y, z, R, tall, seed) { skin(m, (a, t) => { const b = t * Math.PI, w = 0.72 + 0.5 * around(a, t * 1.5, 1.4, seed), c = Math.cos(b), h = Math.min(c * 1.25, 0.9 - 0.1 * Math.sin(a * 2 + seed)); return [x + Math.sin(b) ** 0.8 * Math.cos(a) * R * Math.min(1, w), y + h * R * tall * (0.9 + 0.2 * w), z + Math.sin(b) ** 0.8 * Math.sin(a) * R * Math.min(1, w)]; }, 26, 14, [R * 2.4, R * 1.2]); }
/** A leaning crag with ledges: broken steps going down, upright faces between them. */
let CRAG = [26, 18]; export const setCrag = v => { CRAG = v; };
export function crag(m, x, y, z, R, h, seed) { skin(m, (a, t) => { const step = Math.floor(t * 6) / 6, u = t * 6 - step * 6, d = (step + (u > 0.7 ? (u - 0.7) / 0.3 : 0) / 6), w = ridge(Math.cos(a) * 1.5 + 9 + t * 0.3, Math.sin(a) * 1.5 + 9, 4, seed | 0), k = t < 0.001 ? 0 : (0.24 + 0.76 * d ** 0.75) * R * (0.55 + 0.75 * w); return [x + Math.cos(a) * k, y - t * h * (0.9 + 0.25 * w) + (1 - t) * w * 1.6, z + Math.sin(a) * k]; }, CRAG[0], CRAG[1], [1, 1]); }
function tree(trunk, needles, x, y, z, h, r) {
  const lean = Math.atan2(z, x) + (r() - 0.5), bx = Math.cos(lean) * h * 0.22, bz = Math.sin(lean) * h * 0.22, at = t => [x + bx * t * t, y + h * t, z + bz * t * t]; trunk.paint(0.62, 0.45, 0.34); trunk.tube([0, 0.25, 0.5, 0.75, 1].map(t => [...at(t), h * 0.034 * (1.15 - t)]), 7);
  for (let k = 0; k < 7; k++) { const t = 0.42 + k * 0.095, p = at(t), a = k * 2.4 + r(), l = h * 0.27 * (1.25 - t), c = [p[0] + Math.cos(a) * l, p[1] + l * 0.22, p[2] + Math.sin(a) * l]; trunk.tube([[...p, h * 0.012], [...c, h * 0.005]], 5); for (let i = 0; i < 9; i++) { const s = h * (0.12 + r() * 0.07), ox = c[0] + (r() - 0.5) * l * 1.3, oy = c[1] + (r() - 0.3) * l * 0.3, oz = c[2] + (r() - 0.5) * l * 1.3, yaw = r() * 6.28, tilt = 0.25 + r() * 0.5, ux = Math.cos(yaw) * s, uz = Math.sin(yaw) * s, vx = -Math.sin(yaw) * s * Math.cos(tilt), vz = Math.cos(yaw) * s * Math.cos(tilt), vy = Math.sin(tilt) * s, b = 0.72 + 0.5 * (oy - c[1] + l * 0.1) / l + r() * 0.15; needles.paint(b, b, b); needles.sheet([ox - ux - vx, oy - vy, oz - uz - vz], [ox + ux - vx, oy - vy, oz + uz - vz], [ox + ux + vx, oy + vy, oz + uz + vz], [ox - ux + vx, oy + vy, oz - uz + vz], [0, 0, 1, 1], [1, 1, 1, 1]); } }
}
export function mountains(add) {
  const g = new Mesh3(), n = 220; // three rings of ridges fading into the haze
  for (const [d, hi, lo, seed, c] of [[170, 34, -40, 3, [0.10, 0.115, 0.10]], [360, 92, -60, 8, [0.13, 0.14, 0.15]], [760, 210, -80, 15, [0.17, 0.18, 0.21]]]) {
    const base = g.size; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, u = Math.cos(a) * 3 + 9, v = Math.sin(a) * 3 + 9, k = ridge(u, v, 5, seed) * 0.8 + fbm(u * 0.6, v * 0.6, 2, 0, seed + 1) * 0.5, y = lo * 0.35 + hi * clamp(k * 1.25 - 0.32, 0.02, 1.4), nx = -Math.cos(a), nz = -Math.sin(a); for (const [q, yy] of [[0, lo], [1, y]]) g.v(Math.cos(a) * (d + q * d * 0.12), yy, Math.sin(a) * (d + q * d * 0.12), nx * 0.6 + (k - 0.5) * 0.6, 0.7, nz * 0.6, i / 9, q * 3, 0, c); }
    for (let i = 0; i < n; i++) { const a = base + i * 2; g.q(a, a + 2, a + 3, a + 1); }
  }
  add(g, mat({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }, { key: 'range', fColor: 'diffuseColor.rgb *= .75 + .6*texture2D(uNoise, vec2(vW.x + vW.z, vW.y*1.6)*.006).g;' }), { cast: false, receive: false });
}
const NOISE = 'float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1.,0.)), f.x), mix(h1(i + vec2(0.,1.)), h1(i + 1.), f.x), f.y); }';
export function flameField(list) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((p, i) => [...p, i * 3.7])), 4)); g.instanceCount = list.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 aP; varying vec2 p; varying float s; void main(){ p = position.xy; s = aP.w; vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); gl_Position = projectionMatrix*viewMatrix*vec4(aP.xyz + r*p.x*.55 + vec3(0.,1.,0.)*p.y*1.35, 1.); }',
    fragmentShader: `uniform float uTime; varying vec2 p; varying float s; ${NOISE} void main(){ float t = uTime*2.4 + s; vec2 q = vec2(p.x + (n2(vec2(p.y*2.5 - t, s)) - .5)*.7*p.y, p.y); float w = mix(.62, .05, pow(q.y, .8)), n = n2(vec2(q.x*3.5 + s, q.y*3. - t*1.7))*.6 + n2(vec2(q.x*8., q.y*6.5 - t*2.8))*.4; float b = smoothstep(w, w*.15, abs(q.x))*smoothstep(1., .55, q.y)*smoothstep(0., .07, q.y)*smoothstep(.12 + q.y*.42, .42 + q.y*.42, n + .2); vec3 c = mix(vec3(1.,.22,.03), vec3(1.,.72,.28), b*smoothstep(.75,.05,q.y))*2.7; gl_FragColor = vec4(c*b, 1.);${END}` })); m.frustumCulled = false; m.renderOrder = 6; return m;
}
export function windField(list) {
  const root = new THREE.Group(); for (const w of list) { const m = new THREE.Mesh(new THREE.CylinderGeometry(w.r * 1.08, w.r * 0.82, 6.4, 32, 1, true), new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uNoise: U.uNoise }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 u2; varying float f; void main(){ u2 = uv; vec4 v = modelViewMatrix*vec4(position,1.); vec3 n = normalize(normalMatrix*normal); f = abs(dot(n, normalize(v.xyz))); gl_Position = projectionMatrix*v; }', fragmentShader: `uniform float uTime; uniform sampler2D uNoise; varying vec2 u2; varying float f; void main(){ float t = u2.x + u2.y*.55 - uTime*.42; vec2 q = vec2(t, u2.y*.9 - uTime*.22); float n = texture2D(uNoise, vec2(floor(0.) + fract(t)*1., q.y*.5)).r*.5 + (sin(t*18.85 + texture2D(uNoise, vec2(fract(t), u2.y*.7)).g*4.)*.5 + .5)*.5; float a = smoothstep(.55,.92,n)*smoothstep(0.,.08,u2.y)*smoothstep(1.,.30,u2.y)*(.15 + .85*f)*.34; gl_FragColor = vec4(vec3(.86,.97,1.), a);${END}` })); m.position.set(w.x, 3.2, w.z); m.renderOrder = 5; root.add(m); } return root;
}
