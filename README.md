# Stormfist

An elemental arena battle game for computer and phone browsers. 1v1 and 2v2.

Status: stage 4 approved. Play it at https://stormfist.stormfist.workers.dev. Kessa (fire), Maren (water), Tor (earth) and Ilo (air) fight at range with their elements in the mountain temple. The elements affect each other. Play a practice target or a bot, find a random online opponent, or open a custom room and share its code. See [the plan](docs/PLAN.md) and [the brief](docs/BRIEF.md).

## Run it

`npm start`, then open http://127.0.0.1:8110/. There is nothing to build or install. This also starts the match server, so two browser windows can play each other.

- `npm test` runs all tests, the online ones included.
- `?room=CODE` opens a custom room directly.
- `?team=CODE` joins somebody's team for two against two.
- `node tools/online-player.mjs` starts a test opponent that waits in Find match. `MODE=2` makes it look for two against two. For testing on your own computer only.
- `?q=low`, `?q=medium` or `?q=high` sets the picture quality.
- `?bench` lets two bots fight for a few seconds and shows the speed. `?bench&pair=earth,air` picks the fighters; four names measure two against two.
- `tests/view.html` is a page for checking pictures.
- `node tools/draw-battlegrounds.mjs` checks the layouts and draws `docs/battlegrounds.svg`.

## Put it online

The game and its match server run on Cloudflare Workers. `wrangler.jsonc` holds the settings and `.assetsignore` keeps everything except the game files off the site.

1. Make a Cloudflare account. The free plan is enough to start: about 150 1v1 or 75 2v2 matches a day by our estimate.
2. In this folder: `npx wrangler login`, then `npx wrangler deploy`.
3. Open the address it prints. If the game is served from somewhere else, put that address in `js/config.js`.

## Where things are

- `js/rules/` is how fighters move and what is solid. It has no graphics, clock or randomness, so the same buttons give the same result everywhere.
- `data/combat.json` holds every combat number.
- `js/bot.js` plays the bots. `node tools/bot-fights.mjs` lets them fight many rounds to check the balance.
- `js/synth.js` and `js/music.js` make every sound and the music in code.
- `server/` is the match server: `room.js` runs a match, `queue.js` pairs players and keeps the list of those who look for a teammate, `worker.js` is the Cloudflare part.
- `js/team.js` is the team of two before a match.
- `js/net.js` is the connection, and `js/rollback.js` shows your own moves at once and corrects guesses about the other player.
- `js/voice.js` is the free team voice: teammates talk directly from browser to browser, and the server only passes on the short messages that set up the call. `js/talk.js` places its microphone and speaker buttons (keys Y and U). The microphone starts off and the speaker starts on. There is no relay server, so on some mobile and office networks the voice may not connect.
- `js/falls.js` holds falling, knockouts and getting up. `js/acts.js` holds each fighter's stance, run, round opening and victory.
- `data/battlegrounds.json` holds the three layouts.
- `js/body.js` and `js/pose.js` make the fighter and its movement. `js/temple.js` makes the temple.

## Points, ranks and the leaderboard

Only matches from Find match count. The server decides the points, and stores them in the Durable Object `Ranks` (`server/ranks.js`). It needs no setup: publishing creates it.

- Points: 20 for a win and 5 for a loss, or 30 and 8 in ranked. Leaving gives 0. 1v1 and 2v2 are separate.
- Ranked opens after 5 finished matches. The next 5 ranked matches decide the first rank.
- A player is a random key kept in the browser, and the server keeps only its fingerprint. Clearing the browser's data starts a new player.
- The profile page (your name, top right) shows both ranks, totals and the last 20 matches from Find match. Only the browser that holds the key can read it.
- Players who choose a battleground in Find match only meet players who chose the same one or Random.
- Seasons last two months and end by themselves (`turn` in `server/ranks.js`). The best rank of the season brings 50 to 1000 coins and a badge, and every rank then starts one rank lower. Points, wins and match history stay. `SOON=1 node tests/online-server.mjs 8110` ends a season every two minutes, to try it.
- Coins: 25 for a win and 10 for a loss, or 35 and 14 in ranked. Leaving gives 0, and so does a match that somebody left within 30 seconds. They buy outfits and ability colours in the market. The list with prices is `js/looks.js`; the server checks every purchase. Nothing in it changes a fighter's strength, bots keep the usual look, and no real money is involved.
- `RICH=1 node tests/online-server.mjs 8110` starts a local server where everybody has 5000 coins, to try the market.
- `ARENA=harbour node tests/online-server.mjs 8110` starts a local server that always picks one battleground (`temple`, `harbour` or `quarry`).

## Signing in with Google

- Put the client ID from Google Cloud Console into `GOOGLE` in `js/config.js`. It is public. While it is empty, everybody is a guest and the start menu is not shown (add `?menu` to the address to see it).
- The server checks Google's token itself (`server/google.js`) and stores only a fingerprint of the Google account number. No client secret is needed.
- `FAKE=1 node tests/online-server.mjs 8117` runs a local server that stands in for Google, for tests.

## Flags and fair opponents

- Players choose a country in their profile. The flags are drawn in code (`js/flags.js`).
- Find match pairs players of similar skill first. The allowed gap grows while they wait, and after 30 seconds anybody will do (`near` in `server/queue.js`). The skill score is never shown.

## Online count, menu background and loading screen

- Every open page keeps one line to the Durable Object `Crowd` (`server/crowd.js`), which tells all of them how many are online as it changes.
- The menu shows the chosen battleground behind the fighter (`backdrop` in `js/main.js`).
- The loading screen's pictures in `art/` are screenshots of this game. Its movement is all CSS, so it goes on while the game is built.
- `cozyloon.github.io/stormfist` (GitHub Pages, from `main`) only forwards to the game: see the first script in `index.html`.
