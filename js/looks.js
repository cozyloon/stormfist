// The market: what can be bought for coins. Everything here changes only how a fighter looks, never how strong they are.
// The game and the server read the same list, so a price cannot be changed in a browser.
/** dye: new colours for the cloth of LOOKS in body.js. aura: the colour of what a fighter throws. */
const outfit = (id, kind, name, price, dye) => ({ id, kind, sort: 0, name, price, dye }), power = (id, kind, name, price, aura) => ({ id, kind, sort: 1, name, price, aura });
export const ITEMS = [
  outfit('fire-ash', 'fire', 'Ash', 200, { top: '#77736f', inner: '#1b1a1a', trim: '#d8d2c6', legs: '#24262a', sash: '#a8321f', wrap: '#d6cebf', boot: '#1a1a1c' }),
  outfit('fire-midnight', 'fire', 'Midnight', 350, { top: '#1c2b66', inner: '#10131f', trim: '#b9c4d6', legs: '#191c2b', sash: '#c8a24a', wrap: '#7583a8', boot: '#14151d' }),
  outfit('fire-royal', 'fire', 'Royal', 600, { top: '#4a1a66', inner: '#170d1d', trim: '#e6b84c', legs: '#e2d8c6', sash: '#e0a637', wrap: '#e8dcc4', boot: '#2b1836' }),
  power('fire-blue', 'fire', 'Blue flame', 300, '#2f7dff'), power('fire-violet', 'fire', 'Violet flame', 500, '#a63cff'),
  outfit('water-frost', 'water', 'Frost', 200, { top: '#c4d6e0', inner: '#3a4c5c', trim: '#5f8fb0', legs: '#a9bfcc', sash: '#2e5a7d', boot: '#3b444d' }),
  outfit('water-coral', 'water', 'Coral', 350, { top: '#b5483f', inner: '#efe0cf', trim: '#f0cf9a', legs: '#a03f38', sash: '#f0ddc2', boot: '#3a2224' }),
  outfit('water-night', 'water', 'Deep night', 600, { top: '#15151f', inner: '#6a2f86', trim: '#c98be0', legs: '#1f1c2c', sash: '#7f3fa0', boot: '#121118' }),
  power('water-jade', 'water', 'Jade water', 300, '#25d99a'), power('water-rose', 'water', 'Rose water', 500, '#ff5fa8'),
  outfit('earth-sand', 'earth', 'Sand', 200, { top: '#c2a06a', inner: '#6a5236', trim: '#7a3f22', legs: '#8a744e', sash: '#7d3b22', wrap: '#d8c49a', boot: '#4a3826' }),
  outfit('earth-clay', 'earth', 'Red clay', 350, { top: '#8c3520', inner: '#e0cfae', trim: '#e2c078', legs: '#3b2420', sash: '#e0c9a0', wrap: '#c7b18c', boot: '#241815' }),
  outfit('earth-obsidian', 'earth', 'Obsidian', 600, { top: '#1b1b20', inner: '#3a3a42', trim: '#d6483a', legs: '#2a2a30', sash: '#b02a22', wrap: '#4a4a52', boot: '#131316' }),
  power('earth-jade', 'earth', 'Jade stone', 300, '#3fd66a'), power('earth-amethyst', 'earth', 'Amethyst', 500, '#a45cff'),
  outfit('air-storm', 'air', 'Storm', 200, { top: '#5a6673', inner: '#20262d', trim: '#e0bc4c', legs: '#2e353d', sash: '#e0b23c', wrap: '#a8b2bc', boot: '#22262b' }),
  outfit('air-dawn', 'air', 'Dawn', 350, { top: '#d9763a', inner: '#7a2f22', trim: '#8c2c22', legs: '#7c6a58', sash: '#a83426', wrap: '#f2dfba', boot: '#4a2e22' }),
  outfit('air-dusk', 'air', 'Dusk', 600, { top: '#2b2650', inner: '#7a3f66', trim: '#ea86a8', legs: '#1e1b36', sash: '#e0709a', wrap: '#6a5f9a', boot: '#181528' }),
  power('air-gold', 'air', 'Golden wind', 300, '#ffc23a'), power('air-crimson', 'air', 'Crimson wind', 500, '#ff3f4c'),
];
const BY = new Map(ITEMS.map(x => [x.id, x]));
export const item = id => BY.get(id) || null;
/** What a match brings. Whoever leaves gets nothing. */
export const coinsFor = (won, ranked) => (won ? (ranked ? 35 : 25) : ranked ? 14 : 10);
export const COIN = '<svg class="coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#e2b04a" stroke="#7a5416" stroke-width="2"/><path d="M12 6l5 6-5 6-5-6z" fill="#fff0c4"/></svg>';
