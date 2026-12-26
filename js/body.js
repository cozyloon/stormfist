// The fighter's body: one anatomical recipe of blended volumes, dressed for each element. Modelled standing with the arms held out, facing +z, left is +x.
import { THREE, lin } from './gfx.js';
import { vol, meshVolumes, ball, join } from './sdf.js';
import { makeRig, bodyMaterial } from './rig.js';
import { lerp } from './math.js';

const both = l => [...l, ...l.map(p => [-p[0], p[1], p[2]])], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const STAND = [[0, 0.93, 0], [0, 1.06, 0.005], [0, 1.24, 0], [0, 1.43, -0.012], [0, 1.53, 0], ...both([[0.157, 1.385, -0.01], [0.204, 1.12, -0.03], [0.234, 0.885, 0.0]]), ...both([[0.088, 0.9, 0], [0.096, 0.49, 0.015], [0.1, 0.085, -0.02]])];
const J = STAND.map((p, i) => { const s = i >= 5 && i < 11 ? (i - 5) / 3 | 0 : -1; if (s < 0 || (i - 5) % 3 === 0) return p; const o = STAND[5 + s * 3], a = s ? -0.75 : 0.75, x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * Math.cos(a) - y * Math.sin(a), o[1] + x * Math.sin(a) + y * Math.cos(a), p[2]]; });
const armDir = s => { const a = J[6 + s * 3], b = J[7 + s * 3], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l]; };
/** Bones: 0 hips 1 spine 2 chest 3 neck 4 head, 5-7 left arm, 8-10 right arm, 11-13 left leg, 14-16 right leg, 17 18 toes, 19 20 fingers, 21-24 hair, 25 26 and 27 28 the two sash ends. */
export const BONE = { hips: 0, spine: 1, chest: 2, neck: 3, head: 4, hair: 21, sash: [25, 27] };
const knuckle = s => add(J[7 + s * 3], armDir(s).map(v => v * 0.088));
const HAIR = [[0, 1.655, -0.105], [0, 1.60, -0.185], [0, 1.47, -0.215], [0, 1.33, -0.215]], HAIR_END = [0, 1.18, -0.2], SASH = [[[0.125, 0.985, 0.045], [0.14, 0.79, 0.05]], [[0.135, 0.985, 0.005], [0.15, 0.82, 0.0]]], SASH_END = [[0.15, 0.58, 0.05], [0.16, 0.64, -0.005]];
export const JOINTS = [...J, add(J[13], [0.006, -0.055, 0.085]), add(J[16], [-0.006, -0.055, 0.085]), knuckle(0), knuckle(1), ...HAIR, ...SASH[0], ...SASH[1]];
export const CHAINS = [{ bones: [21, 22, 23, 24], end: HAIR_END, from: 4 }, { bones: [25, 26], end: SASH_END[0], from: 0 }, { bones: [27, 28], end: SASH_END[1], from: 0 }];

export const LOOKS = { fire: { skin: '#96684c', hair: '#1d1311', eye: '#8a4a1a', top: '#651d19', inner: '#241d1c', trim: '#957040', legs: '#353130', sash: '#b3552c', wrap: '#a3937a', boot: '#2c201a', sole: '#15110f', tie: '#957040' },
  water: { skin: '#b98a6c', hair: '#23292e', eye: '#3f6f86', top: '#1c4654', inner: '#c9cdc4', trim: '#a9b3ad', legs: '#1a3f4c', sash: '#c3c6b8', wrap: '#1c4654', boot: '#26221f', sole: '#15110f', tie: '#a9b3ad', coat: 1 } };

export function buildFighter(kind, q) {
  const L = Object.fromEntries(Object.entries(LOOKS[kind]).map(([k, v]) => [k, typeof v === 'string' ? lin(v) : v])), V = [], C = (b, a, c, r0, r1, col, o) => V.push(vol(b, a, c, r0, r1, col, { m: 1, k: 0.02, bias: 0.004, ...o })), K = (b, a, c, r0, r1, o) => V.push(vol(b, a, c, r0, r1, L.skin, o)), T = (i, x, y, z) => add(J[i], [x, y, z]), f = 0.92;
  // trunk: jacket over a dark vest, short skirt of the jacket, sash
  C(0, T(0, 0, -0.03, -0.004), T(0, 0, 0.04, 0), 0.117, 0.108, L.legs, { wide: 1.36, deep: 0.98, k: 0.05 }); for (const s of [1, -1]) C(0, T(0, s * 0.052, -0.05, -0.05), T(0, s * 0.055, -0.03, -0.052), 0.071, 0.069, L.legs, { k: 0.05 });
  C(1, T(1, 0, -0.03, 0), T(1, 0, 0.08, 0), 0.094, 0.104, L.top, { m: 1.3, wide: 1.2, deep: 0.92, k: 0.05, fold: 0.002 }); C(2, T(2, 0, -0.05, 0), T(2, 0, 0.085, -0.005), 0.113, 0.11, L.top, { m: 1.3, wide: 1.27, deep: 0.88, k: 0.06 });
  for (const s of [1, -1]) C(2, T(2, s * 0.06, 0.02, 0.05), T(2, s * 0.06, 0.012, 0.055), 0.051, 0.05, L.top, { m: 1.3, k: 0.08 }); C(2, T(2, 0.1, 0.13, -0.02), T(2, -0.1, 0.13, -0.02), 0.052, 0.052, L.top, { m: 1.3, k: 0.05 });
  C(3, T(3, 0, -0.04, -0.012), T(3, 0, 0.018, -0.006), 0.070 * f, 0.065 * f, L.inner, { k: 0.006, bias: 0.006 }); K(3, T(3, 0, -0.02, -0.01), T(4, 0, 0.02, 0), 0.047, 0.044, { k: 0.02 });
  for (const s of [0, 1]) {
    const sh = J[5 + s * 3], el = J[6 + s * 3], wr = J[7 + s * 3], hi = J[11 + s * 3], kn = J[12 + s * 3], an = J[13 + s * 3], b = 5 + s * 3, l = 11 + s * 3, x = s ? -1 : 1, d = armDir(s), out = (p, t) => add(p, d.map(v => v * t));
    C(b, sh, mix(sh, el, 0.74), 0.062 * f, 0.063 * f, L.top, { k: 0.045, fold: 0.002 }); K(b, mix(sh, el, 0.45), el, 0.043, 0.037); K(b + 1, el, mix(el, wr, 0.35), 0.037, 0.04); K(b + 1, mix(el, wr, 0.3), wr, 0.039, 0.026);
    if (L.coat) { C(b, mix(sh, el, 0.6), el, 0.058, 0.056, L.top, { k: 0.03, fold: 0.003 }); C(b + 1, el, mix(el, wr, 0.45), 0.056, 0.064, L.top, { k: 0.03, fold: 0.004 }); C(b + 1, mix(el, wr, 0.4), mix(el, wr, 0.62), 0.060, 0.066, L.top, { k: 0.02, fold: 0.004 }); C(b + 1, mix(el, wr, 0.80), mix(el, wr, 0.84), 0.073, 0.074, L.trim, { k: 0.004, bias: 0.010 }); }
    else for (let i = 0; i < 5; i++) C(b + 1, mix(el, wr, 0.22 + i * 0.155), mix(el, wr, 0.33 + i * 0.155), 0.0445 - i * 0.003, 0.0425 - i * 0.003, L.wrap, { k: 0.003, bias: 0.006 }); if (!L.coat) C(b + 2, out(wr, -0.012), out(wr, 0.045), 0.031, 0.033, L.wrap, { k: 0.008, bias: 0.006, wide: 1.05, deep: 0.78, side: [0, 0, 1] }); // wrapped forearm and palm
    const kn2 = knuckle(s); K(b + 2, wr, kn2, 0.025, 0.03, { k: 0.02, wide: 1.12, deep: 0.64, side: [0, 0, 1] });
    const inw = [-d[1] * -x, d[0] * -x, 0].map(v => v * (s ? 1 : 1)), curl = [-Math.abs(d[1]) * x, -Math.abs(d[0]), 0]; // towards the palm
    for (let i = 0; i < 4; i++) { const z = -0.026 + i * 0.0175, len = [0.03, 0.036, 0.038, 0.034][i], a = add(kn2, [d[0] * 0.002, d[1] * 0.002, z]), m = add(a, [d[0] * len + curl[0] * 0.006, d[1] * len + curl[1] * 0.006, 0]), e = add(m, [d[0] * len * 0.72 + curl[0] * 0.018, d[1] * len * 0.72 + curl[1] * 0.018, 0]); K(19 + s, a, m, 0.0098, 0.009, { k: 0.007 }); K(19 + s, m, e, 0.009, 0.0072, { k: 0.007 }); }
    K(b + 2, add(out(wr, 0.022), [0, 0, 0.024]), add(out(wr, 0.062), [curl[0] * 0.02, curl[1] * 0.02, 0.05]), 0.0115, 0.0092, { k: 0.012 });
    // gathered trousers: full at the thigh, blousing over a soft boot
    C(l, hi, mix(hi, kn, 0.5), 0.087, 0.09, L.legs, { k: 0.05, fold: 0.003 }); C(l, mix(hi, kn, 0.5), kn, 0.09, 0.076, L.legs, { k: 0.04, fold: 0.004 }); C(l + 1, kn, mix(kn, an, 0.36), 0.076, 0.074, L.legs, { k: 0.04, fold: 0.005 }); C(l + 1, mix(kn, an, 0.36), mix(kn, an, 0.6), 0.074, 0.056, L.legs, { k: 0.03, fold: 0.005 });
    C(l + 1, mix(kn, an, 0.52), mix(kn, an, 1), 0.053, 0.042, L.boot, { k: 0.006, bias: 0.005, m: 1 }); for (const t of [0.62, 0.78]) C(l + 1, mix(kn, an, t), mix(kn, an, t + 0.05), 0.0535 - t * 0.008, 0.0535 - t * 0.008, L.trim, { k: 0.003, bias: 0.008 });
    const F = (z, y, xx = 0) => add(an, [x * xx, y, z]); C(l + 2, F(-0.03, -0.035), F(0.03, -0.04), 0.041, 0.04, L.boot, { k: 0.03 }); C(l + 2, F(0.02, -0.045), F(0.085, -0.053, 0.004), 0.041, 0.036, L.boot, { k: 0.03, wide: 1.12, deep: 0.9 }); C(17 + s, F(0.085, -0.053, 0.004), F(0.135, -0.058, 0.006), 0.035, 0.03, L.boot, { k: 0.02, wide: 1.2, deep: 0.85 });
    C(l + 2, F(-0.04, -0.075), F(0.085, -0.077, 0.004), 0.034, 0.036, L.sole, { k: 0.006, wide: 1.12, deep: 0.3, bias: 0.001 }); C(17 + s, F(0.085, -0.077, 0.004), F(0.137, -0.077, 0.006), 0.036, 0.032, L.sole, { k: 0.006, wide: 1.15, deep: 0.3, bias: 0.001 });
  }
  const S5 = []; for (const [i, c] of SASH.entries()) { const w = i ? 1.7 : 2.0, o = { wide: w, deep: 0.34, k: 0.01, side: [0.25, 0, 1], m: 1 }; S5.push(vol(25 + i * 2, c[0], c[1], 0.02, 0.024, L.sash, o), vol(26 + i * 2, c[1], SASH_END[i], 0.024, 0.028, L.sash, o)); } S5.push(vol(0, T(0, 0.128, 0.066, 0.035), T(0, 0.142, 0.05, 0.02), 0.026, 0.024, L.sash, { m: 1, k: 0.01, deep: 0.8 }));
  const body = meshVolumes(V, q.body, { skin: 0.022 });

  // sash and jacket skirt are cloth of their own, lying over the body
  const sash = band([[0.140, 0.112, 1.028], [0.149, 0.120, 1.022], [0.151, 0.122, 1.0], [0.153, 0.124, 0.975], [0.151, 0.121, 0.962], [0.14, 0.11, 0.958]], 40, () => L.sash, (a, t) => Math.sin(t * 14 + Math.sin(a * 2) * 2.2) * 0.0028, () => 0), skirt = L.coat ? band([[0.140, 0.114, 0.985], [0.172, 0.132, 0.95], [0.196, 0.152, 0.89], [0.212, 0.172, 0.80], [0.226, 0.190, 0.70], [0.240, 0.206, 0.60], [0.252, 0.219, 0.50], [0.254, 0.221, 0.485], [0.247, 0.214, 0.485], [0.222, 0.187, 0.62], [0.190, 0.146, 0.86]], 56, (t, k) => (k === 7 || k === 8 ? L.trim : L.top), (a, t) => ((Math.sin(a * 11) * 0.007 + Math.sin(a * 6 + 1) * 0.008) + Math.max(0, -Math.cos(a)) * 0.030) * t, t => 0.80 * t) : band([[0.138, 0.112, 0.985], [0.170, 0.130, 0.955], [0.192, 0.147, 0.91], [0.200, 0.160, 0.86], [0.202, 0.163, 0.846], [0.203, 0.165, 0.838], [0.199, 0.160, 0.836], [0.192, 0.151, 0.862], [0.176, 0.132, 0.92]], 48, (t, k) => (k > 3 && k < 7 ? L.trim : L.top), (a, t) => ((Math.sin(a * 9) * 0.005 + Math.sin(a * 5 + 1) * 0.004) + Math.max(0, -Math.cos(a)) * 0.030 + 0.006) * t, t => 0.72 * t);
  const TR = L.coat ? [vol(0, [0.03, 0.99, 0.112], [0.03, 0.99, 0.128], 0.022, 0.02, L.trim, { m: 4, k: 0.004 })] : []; for (const s of [0, 1]) { const sh = J[5 + s * 3], el = J[6 + s * 3]; if (!L.coat) TR.push(vol(5 + s * 3, mix(sh, el, 0.75), mix(sh, el, 0.785), 0.0605, 0.0598, L.trim, { m: 1, k: 0.004 })); }

  // head, finer still
  const h = J[4], H = [], G = [], sk = L.skin, Q = (a, c, r0, r1, col, o) => H.push(vol(4, add(h, a), add(h, c), r0, r1, col, { k: 0.018, ...o }));
  Q([0, 0.1, -0.012], [0, 0.106, -0.022], 0.083, 0.081, sk, { wide: 0.9, deep: 1, k: 0.04 }); Q([0, 0.085, 0.03], [0, 0.11, 0.028], 0.061, 0.061, sk, { k: 0.04 }); Q([0, 0.03, 0.032], [0, 0.007, 0.056], 0.049, 0.0215, sk, { wide: 1.02, k: 0.03 }); // skull, brow, jaw
  for (const s of [1, -1]) { Q([s * 0.036, 0.064, 0.058], [s * 0.045, 0.057, 0.044], 0.0195, 0.0215, sk, { k: 0.025 }); Q([s * 0.012, 0.102, 0.0855], [s * 0.044, 0.102, 0.07], 0.0085, 0.008, sk, { k: 0.016 }); H.push(vol(4, add(h, [s * 0.0225, 0.0825, 0.097]), add(h, [s * 0.0415, 0.0845, 0.0895]), 0.0072, 0.0068, sk, { cut: true, k: 0.007 })); Q([s * 0.075, 0.085, -0.008], [s * 0.078, 0.06, -0.004], 0.016, 0.01, sk, { wide: 0.45, k: 0.01 }); Q([s * 0.011, 0.048, 0.094], [s * 0.012, 0.048, 0.092], 0.0075, 0.0075, sk, { k: 0.008 }); }
  Q([0, 0.092, 0.087], [0, 0.057, 0.105], 0.0075, 0.0100, sk, { k: 0.012 }); Q([-0.0165, 0.025, 0.0875], [0.0165, 0.025, 0.0875], 0.0055, 0.0055, sk, { k: 0.005, bias: 0.002 }); Q([-0.0125, 0.0148, 0.0865], [0.0125, 0.0148, 0.0865], 0.0064, 0.0064, sk, { k: 0.005, bias: 0.002 }); Q([0, -0.06, -0.012], [0, 0.03, -0.01], 0.044, 0.044, sk, { k: 0.02 });
  const g = (b, a, c, r0, r1, o) => G.push(vol(b, a, c, r0, r1, L.hair, { m: 2, k: 0.02, ...o })), hh = p => add(h, p); // swept back into a high tail, with a loose lock each side
  g(4, hh([0, 0.114, -0.028]), hh([0, 0.114, -0.036]), 0.0915, 0.09, { wide: 0.93 }); G.push(vol(4, hh([0, 0.074, 0.092]), hh([0, 0.01, 0.07]), 0.058, 0.076, sk, { cut: true, k: 0.006 }), vol(4, hh([0, -0.02, -0.05]), hh([0, -0.09, -0.05]), 0.075, 0.075, sk, { cut: true, k: 0.02 }));
  if (L.coat) { // cut level at the jaw, parted on the left
    for (const s of [1, -1]) { g(4, hh([s * 0.066, 0.12, -0.01]), hh([s * 0.084, 0.03, -0.012]), 0.036, 0.034, { k: 0.03, deep: 1.25, wide: 0.62 }); g(4, hh([s * 0.062, 0.128, 0.042]), hh([s * 0.0835, 0.028, 0.03]), 0.019, 0.017, { k: 0.02 }); } g(4, hh([0, 0.09, -0.075]), hh([0, 0.018, -0.072]), 0.066, 0.062, { k: 0.03, wide: 1.15, deep: 0.7 }); g(4, hh([-0.03, 0.176, 0.035]), hh([0.052, 0.138, 0.066]), 0.018, 0.016, { k: 0.016 }); g(4, hh([-0.034, 0.174, 0.036]), hh([-0.066, 0.13, 0.055]), 0.017, 0.015, { k: 0.016 });
  } else {
  g(4, hh([0, 0.135, -0.085]), hh([0, 0.128, -0.118]), 0.034, 0.028, { k: 0.03 }); for (const s of [1, -1]) { g(4, hh([s * 0.012 - 0.008, 0.172, 0.045]), hh([s * 0.058, 0.132, 0.062]), 0.017, 0.015, { k: 0.016 }); g(4, hh([s * 0.058, 0.132, 0.062]), hh([s * 0.0795, 0.066, 0.043]), 0.014, 0.0065, { k: 0.012 }); }
  const TL = [...HAIR, HAIR_END], tr = [0.026, 0.041, 0.046, 0.036, 0.007]; for (let i = 0; i < 4; i++) G.push(vol(21 + i, TL[i], TL[i + 1], tr[i], tr[i + 1], L.hair, { m: 2, k: 0.02, wide: 1.12, deep: 0.85, fold: 0.0035 })); H.push(vol(4, hh([0, 0.127, -0.108]), hh([0, 0.124, -0.122]), 0.034, 0.033, L.tie, { m: 1, k: 0.003, bias: 0.004 }));
  }
  const eye = s => ball(4, add(h, [s * 0.0305, 0.083, 0.0768]), 0.0138, [0.6, 0.57, 0.54]);
  const geometry = join([body, sash, skirt, meshVolumes(S5, q.hq ? 0.0095 : 0.017, { skin: 0.02 }), meshVolumes(TR, q.hq ? 0.0075 : 0.013, { skin: 0.02 }), meshVolumes(H, q.face, { skin: 0.02 }), meshVolumes(G, q.face * 1.5, { skin: 0.03 }), eye(1), eye(-1)]);
  const own = { trim: { value: new THREE.Color(...L.trim) }, ice: { value: 0 }, hit: { value: 0 } }, rig = makeRig(geometry, JOINTS, bodyMaterial(own)); rig.own = own; rig.tail = !L.coat; return rig;
}
/** A closed strip of cloth round the hips. rows: [half width, half depth, height]; leg(t) is how far a row follows the thigh on its side. */
function band(rows, n, col, fold, leg) {
  const o = { P: [], N: [], C: [], S: [], SI: [], SW: [], I: [] }, at = (i, k) => { const [w, d, y] = rows[k], a = i / n * Math.PI * 2, f = fold(a, k / (rows.length - 1)); return [Math.sin(a) * (w + f), y, Math.cos(a) * (d + f)]; };
  rows.forEach((row, k) => { const t = Math.max(0, Math.min(1, (0.97 - row[2]) / (0.97 - Math.min(...rows.map(q => q[2]))))); for (let i = 0; i <= n; i++) { const p = at(i, k), a = at(i - 1, k), b = at(i + 1, k), c = at(i, Math.max(0, k - 1)), d = at(i, Math.min(rows.length - 1, k + 1)), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], m = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...m) || 1, w = leg(t), left = Math.max(0, Math.min(1, 0.5 + p[0] / 0.09)); o.P.push(...p); o.N.push(m[0] / l, m[1] / l, m[2] / l); o.C.push(...col(t, k)); o.S.push(1); o.SI.push(0, 11, 14, 0); o.SW.push(1 - w, w * left, w * (1 - left), 0); } });
  for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i; o.I.push(a, a + n + 1, a + n + 2, a, a + n + 2, a + 1); } return o;
}
