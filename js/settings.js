// Everything the player can choose, kept on this device.
const KEY = 'stormfist.settings', DEFAULT = { quality: 'auto', look: 1, invert: false, calm: false, saver: false, perf: false, size: 1, swap: false, keys: null, spots: null, sound: true, sfx: 0.9, music: 0.6, help: true, lock: null, numbers: true, shapes: false, name: '', side: 1, same: false, fighter: 'fire' };
export const settings = { ...DEFAULT }; try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* private window: choices last until it is closed */ }
if (!settings.name) { settings.name = 'Guest ' + (1000 + Math.random() * 9000 | 0); save(); }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* as above */ } }
