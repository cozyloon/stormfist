# Stormfist

An elemental arena battle game for computer and phone browsers. 1v1 and 2v2.

Status: stage 3 approved. Kessa (fire), Maren (water), Tor (earth) and Ilo (air) fight at range with their elements in the mountain temple, against a practice target or a bot. The elements affect each other: water puts out fire, fire melts ice, stone walls stop shots, wind turns shots back, and water on earth makes mud. There is a lobby, a character select, music and sound. No online play yet. See [the plan](docs/PLAN.md) and [the brief](docs/BRIEF.md).

## Run it

`npm start`, then open http://127.0.0.1:8110/. There is nothing to build or install.

- `npm test` runs the fight, element, random play, movement and camera tests.
- `?q=low`, `?q=medium` or `?q=high` sets the picture quality.
- `?bench` lets two bots fight for a few seconds and shows the speed. `?bench&pair=earth,air` picks the fighters.
- `tests/view.html` is a page for checking pictures.
- `node tools/draw-battlegrounds.mjs` checks the layouts and draws `docs/battlegrounds.svg`.

## Where things are

- `js/rules/` is how fighters move and what is solid. It has no graphics, clock or randomness, so the same buttons give the same result everywhere.
- `data/combat.json` holds every combat number.
- `js/bot.js` plays the bots. `node tools/bot-fights.mjs` lets them fight many rounds to check the balance.
- `js/synth.js` and `js/music.js` make every sound and the music in code.
- `data/battlegrounds.json` holds the three layouts.
- `js/body.js` and `js/pose.js` make the fighter and its movement. `js/temple.js` makes the temple.
