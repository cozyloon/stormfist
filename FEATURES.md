# Stormfist feature list

A reference for building other games. Each part says what the feature does, and which file to look at if you want to reuse it.

- Game: https://stormfist.stormfist.workers.dev
- Up to date as of 29 December 2026 (version `32b89c6`)
- To use it: copy the checklist at the end into your new game's brief and delete what you don't want.

## 1. The game in short

- Elemental arena fighter, 1v1 and 2v2, best of 3 rounds (first to 2), 90 seconds a round.
- Runs in the browser on computers, tablets and phones. Nothing to install.
- Three.js and plain JavaScript modules, with no build step.
- One Cloudflare Worker serves the game and runs the match server. It is on the free plan.

## 2. Fighters

| Fighter | Element | Health | Ability 1 | Ability 2 | Movement | Ultimate |
|---|---|---|---|---|---|---|
| Kessa | Fire | 970 | Fire arc | Fire trail | Jet dash | Lightning |
| Maren | Water | 1000 | Ice shards | Healing stream | Ice slide | Tidal wave |
| Tor | Earth | 1110 | Rock throw | Stone wall | Pillar launch | Earthquake |
| Ilo | Air | 880 | Gust | Vortex | Air scooter | Cyclone |

- Each fighter also has a string of four light attacks and one heavy attack.
- All attacks throw an element. Nobody hits with hands or feet.
- Each has their own stance, run, round opening, knockout fall and victory animation.
- Two players in one team can't pick the same fighter.

Look at: `data/combat.json` (all numbers), `js/acts.js`, `js/falls.js`, `js/body.js`, `js/pose.js`

## 3. Fighting

- **Block and perfect block.** Blocking just before a hit gives chi and sends most shots back.
- **Guard meter.** Too much blocking breaks the guard and leaves you open.
- **Chi (stamina).** Dodging and strong abilities cost chi.
- **Combo escape.** Dodge while being hit to break out. It costs 50 chi and has a cooldown.
- **Fair combos.** Later hits in a combo do less damage, and one combo can take only part of your health. Repeated stuns get shorter.
- **Light attack limit.** After four light hits the target is safe from more for a moment, so spamming doesn't work.
- **Recoverable health.** Part of the damage turns grey and can heal back.
- **Ultimate meter.** It fills by giving and taking damage.
- **Hold to charge.** Holding the first ability makes it stronger.
- **Storm.** It closes in during the last 20 seconds of a round, so nobody can hide.
- **Aim help and lock-on.** In 2v2 you can switch between opponents.

Look at: `js/rules/fight.js`, `js/strikes.js`

### How the elements affect each other

- Fire frees somebody from ice, and water ends burning.
- Water meeting earth leaves mud, which slows people down.
- Fire meeting water makes steam.
- Stone walls block attacks until they are broken. Tor can kick his own wall at the opponent.
- Air turns light shots back at the person who threw them.
- **2v2 team combinations:** Fire tornado, Ice storm, Stone storm and Molten rock.

## 4. Movement

- Run, sprint, jump, slide and dodge.
- Climbing: wall moves, ledge grabs and pulling yourself up.
- Ilo can glide by holding jump.
- The camera looks over the shoulder and never goes through walls.

Look at: `js/rules/move.js`, `js/camera.js`

## 5. Battlegrounds

| Name | Time | Special things |
|---|---|---|
| Mountain temple | Sunrise | Bell platform, terraces, water basins, wind column |
| Storm harbour | Night, rain | Piers, boathouse, channel, gust gap |
| Volcanic quarry | Dusk | Lava, steam vents, rock columns, ledges |

- Both halves of each map are the same, so neither side has an advantage.
- Lava burns but never knocks anybody out.
- Players can choose a battleground in Find match, or Random.

Look at: `data/battlegrounds.json`, `js/places.js`, `js/temple.js`

## 6. Ways to play

- **Training** against a practice target.
- **Bots** at easy, normal and hard, in 1v1 and 2v2.
- **Find match** against random online players, casual or ranked.
- **Custom room** with a code or link to share. Empty places can be filled with bots.
- **Team** for 2v2: invite a friend by code or link, or appear in the list of players looking for a teammate.
- While waiting, a player can practise, fight bots or cancel.
- After a match: rematch, find another match, back to the room, or lobby.

Look at: `js/bot.js`, `js/team.js`, `js/screens.js`, `server/queue.js`

## 7. Online play

- **The server decides everything.** Players only send which buttons they hold, so health or damage can't be faked.
- **No waiting for the server.** Your own moves show at once, and wrong guesses about others are corrected (rollback).
- **Fair opponents.** Players of similar skill are matched first. After 30 seconds anybody will do.
- **Same device only.** An option to meet only players on the same kind of device.
- **Reconnect.** If somebody drops out, the fight pauses and they have 20 seconds to return.
- **Live online count,** and how many are looking for a match.

Look at: `server/room.js`, `server/crowd.js`, `js/net.js`, `js/rollback.js`

## 8. Team voice

- Small microphone and speaker buttons. The microphone starts off and the speaker starts on.
- Keys: Y for the microphone, U for the speaker.
- A green dot shows when a teammate is talking.
- Only teammates hear each other.
- Free: the sound goes directly between browsers (WebRTC). The server only helps set up the call.
- Limit: without a relay server it may not connect on some mobile or office networks.

Look at: `js/voice.js` (easy to copy to another game), `js/talk.js`, the `voice` message in `server/room.js`

## 9. Accounts and profile

- Play at once as a guest, or sign in with Google to keep progress on every device.
- A guest can sign in later and keep everything.
- Name step, country flag, both ranks, totals and the last 20 online matches.
- Sign out and "Delete my data" buttons, and a privacy page.
- The server stores only a fingerprint of the Google account number.

Look at: `js/account.js`, `js/flags.js`, `server/google.js`, `privacy.html`

## 10. Ranks, seasons and leaderboard

- Ranks: Novice, Initiate, Adept, Warrior, Master, Grandmaster, Legend. The first five have three steps each.
- Ranked opens after 5 finished matches. The next 5 ranked matches decide the first rank.
- 1v1 and 2v2 have separate ranks and leaderboards.
- Points: win 20, loss 5. In ranked: win 30, loss 8. Leaving gives 0.
- Seasons last two months. The best rank brings 50 to 1000 coins and a badge, then ranks drop one level.

Look at: `js/ranks.js`, `server/ranks.js`

## 11. Coins and market

- Win 25 coins, loss 10. In ranked: win 35, loss 14. Leaving gives 0.
- 20 items: three outfits (200, 350 and 600 coins) and two ability colours (300 and 500 coins) for each fighter.
- Looks only. Nothing bought makes a fighter stronger, and no real money is used.
- The server checks every purchase.

Look at: `js/looks.js`, `server/ranks.js`

## 12. Controls

| Action | Keyboard and mouse |
|---|---|
| Move | WASD or arrows |
| Jump / sprint / slide | Space / Shift / C |
| Dodge | Q or middle click |
| Light / heavy attack | Left click or J / right click or K |
| Block | F |
| Ability 1 / ability 2 | E or 1 / R or 2 |
| Movement ability / ultimate | V or 3 / X or 4 |
| Lock on / other opponent | Tab or T / G or mouse wheel |
| Pause | Esc or P |
| Microphone / speaker | Y / U |

- Keys can be changed.
- Gamepads are supported in the code.
- Touch: the stick appears under the thumb, and the rest of the screen looks around.
- Touch buttons can be moved and resized, and the stick can go on the right.

Look at: `js/input.js`

## 13. Screens and settings

- Animated loading screen with a fighter, tips and a percentage.
- Menu with the chosen fighter in front of the chosen battleground.
- Phone landscape, phone portrait and tablet layouts.
- Settings: sound, effects volume, music volume, aim help, damage numbers, look speed, reversed look, less flashing, battery saver (30 pictures a second), picture quality and performance numbers.

Look at: `index.html`, `css/style.css`, `js/hud.js`, `js/settings.js`

## 14. Sound

- All effects and music are made in code, so there are no sound files to download or license.
- Game sound gets quieter while a teammate talks.
- No background wind sound, because it was annoying.

Look at: `js/synth.js`, `js/music.js`, `js/audio.js`

## 15. Speed

- Picture quality is chosen automatically: low, medium or high.
- If the device can't keep up, the game lowers the resolution first, then the quality.

Look at: `js/quality.js`

## 16. Technologies

### In the browser

| Technology | What it does in Stormfist | Look at |
|---|---|---|
| HTML, CSS, JavaScript (ES modules) | The whole game and its screens, with no framework and no build step | `index.html`, `css/style.css`, `js/main.js` |
| Three.js 0.186.1 | 3D graphics. It is the only library in the game, and it is stored in the project | `vendor/`, `js/stage.js` |
| WebGL and GLSL shaders | Fire, water, sky and picture effects written for this game | `js/effects.js`, `js/combatfx.js`, `js/post.js` |
| Web Audio API | Plays the effects and music that are made in code | `js/audio.js`, `js/synth.js` |
| Web Worker | Makes the sounds in the background so the game doesn't freeze | `js/synth-worker.js` |
| WebSocket | The live connection to the match server | `js/net.js` |
| Binary messages | Small messages for buttons and fight state, to save data | `js/rules/wire.js` |
| WebRTC | Team voice, directly between browsers | `js/voice.js` |
| Pointer Lock, Touch and Gamepad APIs | Mouse look, phone controls and controllers | `js/input.js` |
| localStorage | Remembers settings and the guest player on the device | `js/settings.js` |
| WebP | Small pictures for the loading screen | `art/` |

### On the server

| Technology | What it does in Stormfist | Look at |
|---|---|---|
| Cloudflare Workers | Serves the game files and runs the server code | `server/worker.js`, `wrangler.jsonc` |
| Cloudflare Durable Objects | One for the queue, one for each room, one for ranks and one for the online count | `server/` |
| SQLite in Durable Objects | Stores points, ranks, coins and match history | `server/ranks.js` |
| WebSocket hibernation | A room where people only wait costs nothing | `server/worker.js` |
| Google Identity Services | The "Sign in with Google" button | `js/account.js` |
| Web Crypto | Checks Google's sign-in token and makes the fingerprints | `server/google.js` |
| Cloudflare STUN | Helps two browsers find each other for voice | `js/voice.js` |

### Tools for building it

| Tool | Used for |
|---|---|
| Node.js | Local server and the automatic tests (`npm start`, `npm test`) |
| Wrangler | Publishes the game to Cloudflare |
| Git and GitHub | Keeps the code and its history |
| GitHub Pages | Only forwards the old address to the game |
| Claude Code | Writing and testing the code |

**Not used in the finished game:** Supabase. It was considered at first, but Cloudflare stores everything instead.

### Techniques worth knowing by name

- **Authoritative server:** the server decides what happened.
- **Rollback and prediction:** your moves show at once and are corrected later if needed.
- **Fixed time step:** the fight always runs at 60 steps a second, on fast and slow devices.
- **Deterministic rules:** the same buttons always give the same result.
- **Procedural content:** fighters, maps, effects, flags and sounds are made in code.

## 17. Lessons for the next game

1. **Keep the rules separate from the graphics.** The same rules then run in the game, on the server and in tests.
2. **Put all numbers in one data file.** Balancing is much easier.
3. **Plan online play from the start.** It is hard to add to a finished game.
4. **Let the server decide** results, points, coins and purchases. Never trust the browser.
5. **Never put a secret key in the game's files.** Anybody can read them.
6. **Check small phone landscape early** (568×320). Buttons overlap there first.
7. **Let people play as a guest first,** and offer sign-in later.
8. **Give waiting players something to do,** such as bots or practice.
9. **Handle people who vanish.** Free their place quickly, or rooms look full when they aren't.
10. **Leave out constant background noise** such as wind.
11. **Build in stages** and approve each one before starting the next.
12. **Try it on real phones,** iPhone included. Sound and microphone behave differently there.

## 18. Checklist to copy into a new game brief

**Core**
- [ ] Characters with different strengths
- [ ] Several maps
- [ ] Training and bots (easy, normal, hard)
- [ ] Keyboard, touch and gamepad controls
- [ ] Changeable keys and movable touch buttons

**Online**
- [ ] Find match
- [ ] Custom room with code and link
- [ ] Teams and a "looking for teammate" list
- [ ] Matching by skill
- [ ] Reconnect after dropping out
- [ ] Live online count
- [ ] Team voice

**Progress**
- [ ] Guest play and Google sign-in
- [ ] Profile, country flag and match history
- [ ] Ranks and leaderboard
- [ ] Seasons with rewards
- [ ] Coins and a looks-only market

**Finish**
- [ ] Loading screen and menu background
- [ ] Music and sound effects
- [ ] Automatic picture quality
- [ ] Phone landscape, portrait and tablet layouts
- [ ] Settings for comfort (less flashing, volumes, look speed)
- [ ] Privacy page and "Delete my data"
- [ ] Automatic tests
