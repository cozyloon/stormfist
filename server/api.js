// The small questions a page asks over plain HTTP: the leaderboard, a player's own page, the account and the market. The same for Cloudflare and for this computer.
export const PATHS = ['/api/board', '/api/profile', '/api/signin', '/api/signout', '/api/name', '/api/country', '/api/forget', '/api/buy', '/api/wear'];
/** ranks: see ranks.js. google: see google.js. body: the text that was sent. Returns what to answer. */
export async function answer(path, body, ranks, google) {
  let m = null; try { m = JSON.parse(body.slice(0, 5000)); } catch { /* not ours */ } if (!m || typeof m !== 'object') m = {};
  if (path === '/api/board') return ranks.board(m.id, m.mode); if (path === '/api/profile') return ranks.profile(m.id); if (path === '/api/signout') return ranks.signout(m.id); if (path === '/api/name') return ranks.rename(m.id, m.name); if (path === '/api/country') return ranks.country(m.id, m.country); if (path === '/api/forget') return ranks.forget(m.id);
  if (path === '/api/buy') return ranks.buy(m.id, m.item); if (path === '/api/wear') return ranks.wear(m.id, m.kind, m.sort, m.item || '');
  const who = await google(m.token); return who ? ranks.signin(who, m.id, m.name) : { why: 'token' };
}
