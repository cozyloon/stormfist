// The ranks, for the game and the server: what a number of rank points is called, and a badge that differs in shape as well as colour.
export const TIERS = ['Novice', 'Initiate', 'Adept', 'Warrior', 'Master', 'Grandmaster', 'Legend'], PLACE = 5, OPEN = 5, GRAND = 1500, LEGEND = 1800;
/** rp: rank points, 100 to a division and three divisions to a rank, or below 0 while the first matches are played. */
export function rankOf(rp, top = false) {
  if (!(rp >= 0)) return { tier: -1, name: 'Unranked', left: 0 }; if (rp >= GRAND) { const t = top && rp >= LEGEND ? 6 : 5; return { tier: t, name: TIERS[t], left: rp - GRAND }; }
  const t = Math.floor(rp / 300), d = Math.floor(rp % 300 / 100); return { tier: t, name: `${TIERS[t]} ${['III', 'II', 'I'][d]}`, left: rp % 100 };
}
/** Seasons last two months. The first one runs until 1 March 2027. */
export const seasonOf = t => { const d = new Date(t); return Math.max(1, (d.getUTCFullYear() - 2027) * 6 + (d.getUTCMonth() >> 1) + 1); }, seasonEnd = n => Date.UTC(2027, n * 2, 1);
/** Coins at the end of a season for the best rank reached in it, from Novice to Legend. */
export const PRIZES = [50, 100, 200, 350, 500, 700, 1000];
/** Where somebody starts the next season: one rank lower, but nobody drops below Initiate because of it. */
export const softReset = rp => (rp <= 300 ? rp : Math.max(300, Math.min(rp, GRAND - 1) - 300));
const ring = (n, R, r = R, turn = -90) => Array.from({ length: r === R ? n : n * 2 }, (_, i) => { const a = (turn + i * 360 / (r === R ? n : n * 2)) * Math.PI / 180, q = i % 2 && r !== R ? r : R; return `${(12 + Math.cos(a) * q).toFixed(1)},${(12 + Math.sin(a) * q).toFixed(1)}`; }).join(' ');
const LOOK = [['#a9a29a', ring(24, 8)], ['#b9825a', ring(3, 11)], ['#b9c6cf', ring(4, 10.5)], ['#e2b04a', ring(5, 10.5)], ['#5fc9c0', ring(6, 10.5)], ['#b08cf0', ring(5, 11.5, 5.4)], ['#ff8a4a', ring(8, 11.8, 7)]];
/** How far it is to the next step, for a player's own row from the leaderboard. */
export const progress = r => (r.tier < 0 ? `${r.ranked || 0} of ${PLACE} placement matches played` : r.tier >= 5 ? `${GRAND + r.left} rank points` : `${r.left} of 100 to the next step`);
export const badge = t => (t < 0 ? '<svg class="badge" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="#a9a29a" stroke-width="2" stroke-dasharray="4 3"/></svg>' : `<svg class="badge" viewBox="0 0 24 24" aria-hidden="true"><polygon points="${LOOK[t][1]}" fill="${LOOK[t][0]}" stroke="#140d10" stroke-width="1.5" stroke-linejoin="round"/></svg>`);
/** What stays from a season: the shape of the rank on a shield, with the season's number. */
export const medal = (t, n) => `<svg class="badge medal" viewBox="0 0 24 30" aria-hidden="true"><path d="M2 1h20v18l-10 10L2 19z" fill="#241920" stroke="${LOOK[t][0]}" stroke-width="1.6" stroke-linejoin="round"/><g transform="translate(4.300 2.500) scale(.64)"><polygon points="${LOOK[t][1]}" fill="${LOOK[t][0]}"/></g><text x="12" y="24" text-anchor="middle" font-size="6.500" font-weight="700" font-family="sans-serif" fill="#f4eadb">S${+n}</text></svg>`;
