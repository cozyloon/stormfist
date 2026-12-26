// Works out every sound away from the game, so the picture never waits for it.
import { SOUNDS, DRUMS, NOTES, noteOf, room } from './synth.js';
export function* all() { for (const k in SOUNDS) { const [n, f] = SOUNDS[k]; for (let i = 0; i < n; i++) yield ['s', k, 0, f(i + 1)]; } for (const k in DRUMS) for (let i = 0; i < 2; i++) yield ['s', '_' + k, 0, DRUMS[k](i + 1)]; for (const k in NOTES) for (let m = NOTES[k][1]; m <= NOTES[k][2]; m += 3) yield ['n', k, m, noteOf(k, m)]; const r = room(); yield ['room', '', 0, r[0]]; yield ['room', '', 0, r[1]]; }
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { for (const x of all()) postMessage(x, [x[3].buffer]); postMessage(null); }
