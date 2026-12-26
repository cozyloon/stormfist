// Two original pieces, written out note by note: a slow one for the title and a driving one for the fight.
// A step is a sixteenth note. Letters are read from left to right; a dot is silence.
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, midi = s => { const m = /^([A-G])(b|#)?(\d)$/.exec(s); return N[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) + 12 * (+m[3] + 1); };
/** "D5 . A4 D5" played with `each` steps to a word. "D5-6" lasts six steps. */
const line = (s, each) => { const o = []; s.trim().split(/\s+/).forEach((w, i) => { if (w === '.') return; const [n, l] = w.split('-'); o.push([i * each, midi(n), +(l || each)]); }); return o; };
const CH = { Dm: ['D2', 'D3 A3 D4 F4'], Bb: ['Bb1', 'D3 Bb3 D4 F4'], C: ['C2', 'E3 G3 C4 E4'], Gm: ['G2', 'D3 G3 Bb3 D4'], A: ['A1', 'E3 A3 C#4 E4'], F: ['F2', 'F3 A3 C4 F4'] }; const root = c => midi(CH[c][0]), notes = c => CH[c][1].split(' ').map(midi);
const TUNE_A = ['D5 . A4 D5 . F5 E5 D5', 'C5 . A4 . . . G4 A4', 'Bb4 . D5 . F5 . D5 Bb4', 'C5 . E5 . G5 . E5 C5', 'D5 . A4 D5 . F5 G5 F5', 'A5 . G5 F5 . D5 C5 D5', 'G5 . F5 G5 . Bb5 A5 G5', 'A5 . . E5 . C#5 . A4'].map(s => line(s, 2));
const TUNE_B = ['F5-12 . . G5-4', 'E5-8 . C5-8 .', 'D5-8 . A5-8 .', 'A5-10 . . .', 'Bb5-12 . . A5-4', 'G5-8 . E5-8 .', 'F5-8 . A5-8 .', 'E5-8 . C#5-8 .'].map(s => line(s, 4));
const A = ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Dm', 'Gm', 'A'], B = ['Bb', 'C', 'Dm', 'Dm', 'Bb', 'C', 'F', 'A'];
const BEAT = ['X..x..x.X..xx.x.', 'X..x..x.X.x.X.xx'], FILL = 'X.xxX.xxXxxxXXXX', STICK = '..s...s...s..ss.', LOW = 'o..oo.o.o..oo.o7';
function drums(put, bar, n, soft) { const b = n % 8 === 7 ? FILL : BEAT[n % 4 === 3 ? 1 : 0]; [...b].forEach((c, i) => { if (c === 'X') put(bar, i, 'big', 0, soft ? 0.5 : 0.85 - (i % 8 ? 0.12 : 0)); else if (c === 'x') put(bar, i, 'mid', 0, soft ? 0.25 : 0.42 + (i & 3 ? 0 : 0.1)); }); }
function low(put, bar, c) { [...LOW].forEach((k, i) => { if (k !== '.') put(bar, i, 'pluck', root(c) + 12 + (k === '7' ? 7 : i % 8 === 6 ? 12 : 0), i % 8 ? 0.42 : 0.6, 3); }); }
/** Each entry: [step, instrument, note, loudness, length in steps, how fierce the fight must be before it is heard]. */
function fight() {
  const E = []; let at = 0; const put = (bar, step, inst, note, v, len = 4, tier = 0) => E.push([bar * 16 + step, inst, note, v, len, tier]);
  const part = (chords, f) => { chords.forEach((c, i) => { const bar = at + i; f(c, i, bar); [...STICK].forEach((k, s) => { if (k === 's') put(bar, s, 'stick', 0, 0.22, 1, 1); }); for (let s = 0; s < 16; s += 1) if (s % 4) put(bar, s, 'shake', 0, s % 2 ? 0.13 : 0.24, 1, 2); if (i % 2 === 0) notes(c).slice(0, 2).forEach(n => put(bar, 0, 'strings', n + 12, 0.17, 32, 2)); }); at += chords.length; };
  part(['Dm', 'Dm', 'Bb', 'C'], (c, i, b) => { drums(put, b, i + 4, false); low(put, b, c); }); // in
  for (const twice of [0, 1]) part(A, (c, i, b) => { drums(put, b, i); low(put, b, c); for (const [s, n, l] of TUNE_A[i]) { put(b, s, 'pluck', n, 0.62, l + 2); if (twice && s % 4 === 0) put(b, s, 'pluck', n - 12, 0.3, l); } if (twice) for (const n of notes(c).slice(1)) put(b, 0, 'strings', n, 0.16, 16); });
  part(B, (c, i, b) => { drums(put, b, i); low(put, b, c); for (const [s, n, l] of TUNE_B[i]) put(b, s, 'flute', n, 0.5, l); for (const n of notes(c)) put(b, 0, 'strings', n, 0.17, 16); });
  part(A, (c, i, b) => { drums(put, b, i); low(put, b, c); for (const [s, n, l] of TUNE_A[i]) put(b, s, 'pluck', n, 0.62, l + 2); if (i % 2 === 0) put(b, 0, 'flute', notes(c)[2] + 12, 0.28, 24); });
  part(['Dm', 'Dm', 'A', 'A'], (c, i, b) => { [...(i === 3 ? FILL : 'X...x...X..x..xx')].forEach((k, s) => { if (k !== '.') put(b, s, k === 'X' ? 'big' : 'mid', 0, k === 'X' ? 0.8 : 0.4); }); put(b, 0, 'pluck', root(c) + 12, 0.6, 14); if (i > 1) for (const n of notes(c)) put(b, 0, 'strings', n, 0.15 + i * 0.02, 16); }); // breath
  return { bpm: 126, steps: at * 16, notes: E.sort((x, y) => x[0] - y[0]) };
}
function title() {
  const E = [], put = (bar, s, inst, n, v, len = 4) => E.push([bar * 16 + s, inst, n, v, len, 0]), C = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Gm', 'Bb', 'A', 'Dm', 'Bb', 'F', 'C', 'Gm', 'Bb', 'A', 'Dm'], T = ['A4-12 . . C5-4', 'D5-14 . . .', 'C5-8 . A4-8 .', 'G4-14 . . .', 'A4-8 . D5-8 .', 'F5-8 . D5-8 .', 'D5-6 . C5-4 Bb4-4', 'A4-14 . . .'];
  C.forEach((c, b) => { const n = notes(c); [0, 1, 2, 3, 2, 1].forEach((k, i) => put(b, i * 2 + (i > 3 ? 2 : 0), 'pluck', n[k] + 12, i ? 0.30 : 0.42, 10)); put(b, 0, 'pluck', root(c) + 12, 0.45, 16); for (const x of n.slice(0, 3)) put(b, 0, 'strings', x, 0.15, 16); if (b < 8 ? b > 1 : true) for (const [s, m, l] of line(T[b % 8], 4)) put(b, s, 'flute', m + (b > 11 ? 0 : 0), 0.4, l); if (b % 4 === 0) put(b, 0, 'big', 0, 0.34); if (b % 4 === 3) { put(b, 12, 'mid', 0, 0.16); put(b, 14, 'mid', 0, 0.22); } });
  return { bpm: 74, steps: C.length * 16, notes: E.sort((x, y) => x[0] - y[0]) };
}
export const TRACKS = { title: title(), fight: fight() };
