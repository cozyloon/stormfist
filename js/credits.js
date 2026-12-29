// The credits: who made the game, and whose free work is in it. They roll by like the end of a film.
const MAKER = 'Chathumal Sangeeth', DID = 'Idea, design and development', THANKS = 'Thank you for playing', BACK = 'Back to the lobby';
const heading = () => { const h = el('h1', '', 'Storm'); h.append(el('b', '', 'fist')); return h; };
const SECTIONS = [
  ['The game', 'Every fighter, place, effect and sound is made in code for this game.', () => [['Fighters and battlegrounds', LINE(MAKER)], ['Animation and combat', LINE(MAKER)], ['Music and sound', LINE(MAKER, 'Made in code, without recordings')], ['Programming and online play', LINE(MAKER)]]],
  ['Free software', '', () => [['3D graphics', LINE('The three.js authors', 'three.js', 'https://threejs.org', 'MIT License', 'vendor/THREE-LICENSE.txt')]]],
  ['Services', '', () => [['Game server and team voice', LINE('Cloudflare')], ['Sign in', LINE('Google')]]],
];
const LINE = (who, what = '', url = '', licence = '', at = '') => ({ who, what, url, licence, at }), el = (n, c, t, own) => { const e = document.createElement(n); if (c) e.className = c; if (t) e.textContent = t; if (own) e.dataset.own = ''; return e; };
const link = (t, url) => { if (!url) return el('span', '', t, 1); const a = el('a', '', t, 1); a.href = url; a.target = '_blank'; a.rel = 'noopener'; return a; };
let box = null, still = 0, at = 0;
function build() {
  box = el('dialog'); box.id = 'credits'; box.setAttribute('aria-label', 'Credits'); const roll = el('div', 'roll'), back = el('button', 'back', BACK); roll.tabIndex = 0; back.type = 'button'; back.onclick = () => box.close();
  roll.append(heading(), el('p', 'by', 'A game by'), el('p', 'maker', MAKER, 1), el('p', 'did', DID));
  for (const [name, note, rows] of SECTIONS) { roll.append(el('h2', '', name)); if (note) roll.append(el('p', 'note', note)); const list = el('dl'); for (const [role, ...L] of rows()) { list.append(el('dt', '', role)); for (const q of L) { const d = el('dd'); d.append(el('b', '', q.who, 1)); if (q.what || q.licence) { const s = el('small'); if (q.what) s.append(link(q.what, q.url)); if (q.licence) { if (q.what) s.append(', '); s.append(link(q.licence, q.at)); } d.append(s); } list.append(d); } } roll.append(list); }
  roll.append(el('p', 'end', THANKS)); box.append(roll, back); document.body.append(box);
  // it rolls by itself; whoever takes hold of it reads at their own speed
  const hold = () => { still = performance.now() + 2500; }; for (const t of ['wheel', 'touchstart', 'touchmove', 'pointerdown', 'focusin']) roll.addEventListener(t, hold, { passive: true }); box.addEventListener('keydown', e => { hold(); e.stopPropagation(); }); box.addEventListener('keyup', e => e.stopPropagation());
}
/** Opens the credits over the menu. click: the sound of a button. */
export function openCredits(click = () => {}) {
  if (!box) build(); if (box.open) return; const roll = box.firstChild, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; box.showModal(); roll.scrollTop = at = 0; still = performance.now() + 1600; let was = performance.now(); roll.focus({ preventScroll: true }); still = was + 1600; box.onclose = () => click();
  const step = now => { if (!box.open) return; const dt = Math.min(0.1, (now - was) / 1000); was = now; if (calm || now < still) at = roll.scrollTop; else { at += dt * Math.max(34, innerHeight * 0.062); roll.scrollTop = at; } requestAnimationFrame(step); }; requestAnimationFrame(step);
}
