// Every surface is painted here at start-up: colour maps with matching normal maps, and a noise tile.
import { THREE } from './gfx.js';
import { rng, fbm, noise, hash, clamp, lerp, smooth } from './math.js';

let N = 512;
const layer = () => ({ c: new Float32Array(N * N * 3), h: new Float32Array(N * N) });
const fill = (L, fn) => { for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const r = fn(x / N, y / N); L.c[i * 3] = r[0]; L.c[i * 3 + 1] = r[1]; L.c[i * 3 + 2] = r[2]; L.h[i] = r[3]; } return L; };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Distance to nearest and second-nearest scattered point, tiling with period p. */
function cells(x, y, p, seed) {
  let a = 9, b = 9, id = 0; const xi = Math.floor(x), yi = Math.floor(y);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const wx = ((xi + i) % p + p) % p, wy = ((yi + j) % p + p) % p, d = Math.hypot(xi + i + hash(wx, wy, seed) - x, yi + j + hash(wx, wy, seed + 5) - y); if (d < a) { b = a; a = d; id = hash(wx, wy, seed + 9); } else if (d < b) b = d; }
  return [a, b, id];
}
function finish(L, strength, aniso) {
  const map = new Uint8Array(N * N * 4), nrm = new Uint8Array(N * N * 4), w = i => (i + N) % N, S = strength * N / 512;
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const dx = (L.h[y * N + w(x - 1)] - L.h[y * N + w(x + 1)]) * S, dy = (L.h[w(y - 1) * N + x] - L.h[w(y + 1) * N + x]) * S, l = 1 / Math.hypot(dx, dy, 1), ao = clamp(0.62 + L.h[i] * 0.55, 0.35, 1.05);
    for (let k = 0; k < 3; k++) map[i * 4 + k] = clamp(L.c[i * 3 + k] * ao) * 255; map[i * 4 + 3] = clamp(L.h[i]) * 255;
    nrm[i * 4] = (dx * l * 0.5 + 0.5) * 255; nrm[i * 4 + 1] = (dy * l * 0.5 + 0.5) * 255; nrm[i * 4 + 2] = (l * 0.5 + 0.5) * 255; nrm[i * 4 + 3] = 255;
  }
  return { map: tile(map, N, aniso, true), nrm: tile(nrm, N, aniso, false) };
}
function tile(data, n, aniso, srgb) {
  const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}

/** The surfaces of the mountain temple. A generator, so the loading screen can move between them. */
export function* makeTextures(q, aniso) {
  N = q.tex; const T = {};
  // paving: worn slabs in rows, each its own shade, moss in the joints. One tile is 4 m
  let L = fill(layer(), (x, y) => { const row = Math.floor(y * 5), n = fbm(x * 6, y * 6, 5, 6, 4), g = fbm(x * 48, y * 48, 3, 48, 5), k = hash(row, 3, 7), cut = [0, 0.27 + k * 0.08, 0.55 + hash(row, 5, 7) * 0.1, 0.8 + hash(row, 9, 7) * 0.05, 1], sx = (x + k * 0.37 + (row % 2) * 0.13) % 1; let c = 0; while (c < 3 && sx > cut[c + 1]) c++; const ex = Math.min(sx - cut[c], cut[c + 1] - sx) * 4, fy = y * 5 - row, ey = Math.min(fy, 1 - fy) * 0.8, wob = (n - 0.5) * 0.035, e = Math.min(ex, ey) + wob, joint = smooth(0.03, 0.006, e), worn = smooth(0.11, 0.02, e), id = hash(row, c, 11), moss = smooth(0.5, 0.68, fbm(x * 5, y * 5, 4, 5, 6)) * smooth(0.12, 0.0, e); let v = mix3([0.47, 0.43, 0.37], [0.68, 0.63, 0.54], id * 0.55 + n * 0.45); v = v.map(a => a * (0.92 + g * 0.16)); v = mix3(v, [0.24, 0.21, 0.17], joint * 0.85); v = mix3(v, [0.29, 0.33, 0.14], moss * 0.75); return [...v, 0.72 + g * 0.06 + n * 0.12 + (id - 0.5) * 0.1 - worn * 0.2 - joint * 0.4]; });
  T.paving = finish(L, 5, aniso); yield 'paving';
  // fitted wall blocks. One tile is 2.4 m
  L = fill(layer(), (x, y) => { const row = Math.floor(y * 5), n = fbm(x * 7, y * 7, 5, 7, 14), g = fbm(x * 50, y * 50, 3, 50, 15), sx = (x * 3 + (row % 2) * 0.5 + hash(row, 1, 17) * 0.2) % 3, col = Math.floor(sx), fx = sx - col, fy = y * 5 - row, e = Math.min(Math.min(fx, 1 - fx) * 0.8, Math.min(fy, 1 - fy) * 0.48) + (n - 0.5) * 0.02, joint = smooth(0.028, 0.004, e), round = smooth(0, 0.1, e), id = hash(col, row, 18), drip = smooth(0.5, 0.75, fbm(x * 12, y * 2, 4, 0, 19)) * smooth(0, 0.08, Math.min(x, 1 - x)); let v = mix3([0.5, 0.42, 0.34], [0.7, 0.62, 0.51], id * 0.6 + n * 0.4); v = v.map(a => a * (0.9 + g * 0.2) * (1 - drip * 0.18)); v = mix3(v, [0.22, 0.18, 0.14], joint * 0.8); return [...v, 0.35 + round * 0.42 + g * 0.1 + n * 0.12 - joint * 0.2]; });
  T.block = finish(L, 6, aniso); yield 'wall blocks';
  // carved panel: a wheel of eight petals inside rings, in a frame
  L = fill(layer(), (x, y) => { const n = fbm(x * 8, y * 8, 5, 8, 24), px = x * 2 - 1, py = y * 2 - 1, r = Math.hypot(px, py), a = Math.atan2(py, px), rim = (c, w) => smooth(w, w * 0.35, Math.abs(r - c)), petal = smooth(0.0, 0.09, 0.56 - 0.2 * Math.abs(Math.sin(a * 4)) - r) * smooth(0.18, 0.24, r) * (0.55 + 0.45 * Math.abs(Math.cos(a * 4))), hub = smooth(0.15, 0.1, r), sq = Math.max(Math.abs(px), Math.abs(py)), frame = smooth(0.045, 0.02, Math.abs(sq - 0.94)), key = r > 0.86 && sq < 0.88 ? smooth(0.05, 0.02, Math.abs(Math.hypot(Math.abs(px) - 0.74, Math.abs(py) - 0.74) - 0.09)) : 0, teeth = rim(0.75, 0.075) * (0.6 + 0.4 * smooth(-0.2, 0.2, Math.sin(a * 32))), h = Math.max(petal * 0.8, hub, rim(0.63, 0.03), rim(0.86, 0.028), teeth * 0.75, frame, key * 0.8); let v = mix3([0.42, 0.33, 0.26], [0.72, 0.6, 0.46], h * 0.65 + n * 0.35); v = v.map(q => q * (0.88 + n * 0.22)); return [...v, 0.2 + h * 0.62 + n * 0.12]; });
  T.relief = finish(L, 9, aniso); yield 'carvings';
  // painted timber, grain along y
  L = fill(layer(), (x, y) => { const w = fbm(x * 3, y * 2, 3, 0, 33) * smooth(0, 0.08, Math.min(x, 1 - x, y, 1 - y)), g = noise(x * 60 + w * 6, y * 3, 0, 34), f = fbm(x * 24, y * 5, 4, 0, 35), crack = smooth(0.76, 0.9, noise(x * 34, y * 2.2, 0, 36)); const k = 0.72 + g * 0.18 + f * 0.24 - crack * 0.4; return [k, k * 0.985, k * 0.96, 0.5 + g * 0.2 + f * 0.15 - crack * 0.4]; });
  T.wood = finish(L, 4, aniso); yield 'timber';
  // glazed roof tiles in rows, each a half pipe
  L = fill(layer(), (x, y) => { const row = Math.floor(y * 8), fy = y * 8 - row, col = Math.floor(x * 8), fx = x * 8 - col, k = hash(col, row, 41), n = fbm(x * 20, y * 20, 3, 20, 42), arch = Math.sqrt(Math.max(0, 1 - (fx * 2 - 1) ** 2)), lip = smooth(0, 0.14, fy); let c = mix3([0.12, 0.25, 0.24], [0.2, 0.39, 0.35], k * 0.6 + n * 0.4); c = mix3(c, [0.3, 0.27, 0.16], smooth(0.6, 0.8, n) * 0.5); return [c[0] * (0.5 + lip * 0.5), c[1] * (0.5 + lip * 0.5), c[2] * (0.5 + lip * 0.5), arch * 0.55 * lip + (1 - fy) * 0.3 + n * 0.06]; });
  T.roof = finish(L, 7, aniso); yield 'roof tiles';
  // mountain rock
  L = fill(layer(), (x, y) => { const w = fbm(x * 4, y * 4, 4, 4, 51), n = fbm(x * 9, y * 9, 5, 9, 52), [a, b] = cells(x * 5 + n * 0.35, y * 5 + w * 0.35, 5, 53), crack = smooth(0.06, 0, b - a), lich = smooth(0.58, 0.72, fbm(x * 11, y * 11, 4, 11, 54)), band = 0.5 + 0.5 * Math.sin((y + w * 0.45) * 6.283 * 5); let c = mix3([0.33, 0.29, 0.25], [0.56, 0.5, 0.43], band * 0.35 + n * 0.6); c = mix3(c, [0.52, 0.55, 0.36], lich * 0.45); const k = 1 - crack * 0.55; return [c[0] * k, c[1] * k, c[2] * k, 0.25 + n * 0.55 + band * 0.12 - crack * 0.5]; });
  T.rock = finish(L, 6, aniso); yield 'rock';
  const M = 256, d = new Uint8Array(M * M * 4);
  for (let y = 0, i = 0; y < M; y++) for (let x = 0; x < M; x++, i += 4) { const a = x / M, b = y / M; d[i] = fbm(a * 4, b * 4, 6, 4, 111) * 255; d[i + 1] = fbm(a * 9, b * 9, 5, 9, 112) * 255; d[i + 2] = fbm(a * 20, b * 20, 4, 20, 113) * 255; d[i + 3] = noise(a * 80, b * 80, 80, 114) * 255; }
  T.noise = tile(d, M, 1, false); T.pine = pine(q.tex); yield 'pines'; return T;
}
/** A spray of pine needles, for the trees beyond the wall. */
function pine(n) {
  const cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'), r = rng(9), S = n; g.fillStyle = 'rgb(38,52,30)'; g.fillRect(0, 0, n, n); g.clearRect(0, 0, n, n); g.lineCap = 'round';
  for (let i = 0; i < 900; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * S * 0.36, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d * 0.8, b = a + (r() - 0.5) * 1.6, l = S * (0.05 + r() * 0.07), k = i / 900; g.strokeStyle = `rgb(${30 + k * 58 + r() * 18 | 0},${46 + k * 66 + r() * 18 | 0},${24 + k * 22 | 0})`; g.lineWidth = Math.max(1, S * 0.006); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke(); }
  const im = g.getImageData(0, 0, n, n), D = im.data; for (let i = 0; i < D.length; i += 4) if (D[i + 3] < 40) { D[i] = 44; D[i + 1] = 60; D[i + 2] = 32; } const t = tile(new Uint8Array(D.buffer.slice(0)), n, 2, true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
