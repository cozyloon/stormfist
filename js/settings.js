// Everything the player can choose, kept on this device.
const KEY = 'stormfist.settings', DEFAULT = { quality: 'auto', look: 1, invert: false, calm: false, saver: false, perf: false, size: 1, swap: false, keys: null, spots: null, sound: true, sfx: 0.9, music: 0.6, help: true, lock: null, numbers: true, shapes: false, name: '', side: 1, same: false, ranked: false, ground: 'any', fighter: 'fire' };
export const settings = { ...DEFAULT }; try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* private window: choices last until it is closed */ }
if (!settings.name) { settings.name = 'Guest ' + (1000 + Math.random() * 9000 | 0); save(); }
/** Who this player is, for points and ranks. Kept in this browser until there are accounts. */
export const me = (() => { const K = 'stormfist.me', fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); try { let v = localStorage.getItem(K); if (!/^[0-9a-f]{32}$/.test(v || '')) localStorage.setItem(K, v = fresh()); return v; } catch { return fresh(); } })();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* as above */ } }
