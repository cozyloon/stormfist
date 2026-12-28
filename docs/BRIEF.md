# Stormfist: the brief

Build a multiplayer elemental arena battle game that plays equally well in computer browsers and mobile browsers, with players on both able to fight each other. Name: Stormfist.

STARTING POINT
Read C:\riders-diary first and reuse its approach: Three.js, ES modules, no build step, every model, texture and sound made in code. Reuse or adapt:
- people.js, rig.js, sdf.js: sculpted characters, skeleton, two-bone IK
- gfx.js, post.js, quality.js: materials, lighting, effects, automatic quality
- room.js, net.js, wire.js: lobby codes, reconnecting, prediction
- looks.js: outfits and colours
- board.js, flags.js, supabase/leaderboard.sql: names, flags, leaderboard
- audio.js: generated sound and music
Work in a new folder and git repository. Do not change C:\riders-diary or C:\bycycle.

BENCHMARKS TO MEET
- Graphics at least as good as Riders' Diary, semi-realistic, with low, medium and high levels
- Pixel limits: low 0.95 million, medium 1.45 million, high 3.2 million
- 60 fps on a desktop, and 30 fps or more on a mid-range phone (60 where the phone can), with 4 players and all effects on screen. See PERFORMANCE.
- Fixed 60 Hz physics, separate from drawing, with the same result for the same inputs
- Your own move shows within 50 ms of the press. Playable at 150 ms network delay
- Recovers from a lost WebGL context, a dropped connection and a phone call
Measure these at every stage and report the real numbers.

PERFORMANCE ON PC AND MOBILE
Performance is a requirement from stage 1, not something to fix at the end.
- Browsers: current Chrome, Edge, Firefox and Safari on computers, Chrome and Samsung Internet on Android, Safari on iPhone and iPad. WebGL2. Show a clear message if a device cannot run the game.
- Test devices: a laptop with built-in graphics, a mid-range Android phone about 3 years old, an iPhone 11 and a tablet. If a real device is not available, say so and ask me to test it. Never report an emulator result as a real phone result.
- Frame time limits: 16.7 ms on desktop and 33 ms on phones, and the slowest 1% of frames no worse than twice that. Report average and slowest 1%, not only the average.
- Suggested limits for one frame with 4 players and ultimates:
  - Phone (low): 100 draw calls, 150,000 triangles, 1 shadow-casting light, 300 particles
  - Computer (high): 300 draw calls, 800,000 triangles, 2,000 particles
  - Memory: under 300 MB on phones, with no growth over 20 matches
- Download: playable after 5 MB or less, and the menu within 5 seconds on 4G. Load each arena when needed, and prepare models, textures and shaders before the match so nothing freezes in a fight.
- Choose the starting quality from a short test of the device, then lower or raise resolution and effects automatically during play. Never change anything that affects fairness: hit areas, attack visibility and physics are the same on every level.
- Use instancing, merged meshes, simpler models at a distance, shared materials, small texture atlases and reused objects. Create no new objects in the main loop, so there are no pauses for memory clean-up.
- Keep effects cheap on phones: few overlapping transparent layers, no full-screen passes that low quality does not need.
- Phones get hot: play for 15 minutes and show that the frame rate holds. Offer a 30 fps battery saver. Stop drawing when the tab is hidden.
- Mobile browsers: handle notches, the address bar appearing and hiding, turning the phone, accidental zoom, scroll and back swipes, and sound that only starts after a tap. Full screen where the browser allows it.
- Touch buttons at least 48 pixels, several fingers at once, and buttons that can be moved and resized.
- Computer and phone players are matched together by default. Show an icon for the kind of device, and let players choose the same device type only. Report the win rate of touch against keyboard, and adjust aim help if touch players win under 45%.
- Add a hidden performance display with fps, frame time, draw calls, triangles, memory and network delay, and an automated speed test. If a stage makes it more than 10% slower, fix that before moving on.

THEME
Inspired by the elemental martial arts of Avatar: The Last Airbender, but with original characters, names, costumes, symbols, arenas, story and music. Do not use names, likenesses, logos, dialogue or audio from the show or films.

GAME FLOW
First visit: choose Play as guest, Sign up or Log in. A guest picks a name and flag and is in the menu within seconds.
1. Main menu: Find match (Casual or Ranked, 1v1 or 2v2), Team, Custom match, Training, Characters, Market, Leaderboard, Account, Settings. The player's character stands in the scene in their current outfit. Coins, name, flag and rank badge are always visible.
2. Find match: shows the waiting time and a cancel button. The player can visit the market or training while waiting.
3. Match found: a sound and a clear message, then everyone goes to character select.
4. Character select, 20 seconds: choose an element character, outfit and ability set, then lock in. Teammates see each other's choices. Opponents' choices stay hidden until everyone has locked in. Two teammates may not choose the same character; the other side may have it too. In ranked matches everyone's rank badge is shown. If time runs out, the last used character is chosen.
5. A short introduction of the fighters, then the match.
6. Results: winner, damage, best combo, coins earned with the reasons, and in ranked matches the rank points won or lost with an animated progress bar, then Rematch, Find another match or Menu.
If someone leaves during character select, cancel the match and send the others back to the front of the queue. In ranked, the player who left loses rank points and nobody else does.

THE FOUR ELEMENTS
One original character for each element, with its own stance, movement, animation, effects, sound, strengths and weaknesses. Every attack must come from a full body movement, not just a hand wave.
- Water: flowing, tai chi style. Whips, waves, ice shards, freezing the ground, a healing stream. Turns defence into attack. Stronger near water.
- Earth: rooted, Hung Gar style. Rock throws, raised walls, pillars that launch players, ground shocks, stone armour. Slow, tough, reshapes the arena.
- Fire: aggressive, Northern Shaolin style. Fast jabs, fire kicks, a sweeping arc, jet dashes, a charged lightning strike. High damage, weak defence.
- Air: evasive, Bagua style. Gusts, a spinning shield, a vortex pull, high jumps, gliding, an air scooter. Low damage, best mobility.
Each element has: a light combo of 3 or 4 hits, a heavy attack, two ability slots with cooldowns, a block or deflect with a perfect-timing bonus, a movement ability, and an ultimate that charges by fighting. Exact values are in COMBAT, COOLDOWNS and ELEMENT VALUES.
Elements interact: water puts out fire, fire melts ice, earth walls block fire, air bends projectiles away, water and earth make mud. In 2v2, teammates can combine elements, such as fire and air for a fire tornado.

MOVEMENT
Sprint, double jump, dodge, slide, ledge grab, wall run and wall jump. Players can attack, block and dodge while wall running. Movement must feel smooth and predictable: no sliding feet, jitter, sticking to walls or camera clipping. Use momentum, knockback and ragdoll on knockout. Add soft aim help on touch screens, with a setting to turn it off.

COMBAT: HEALTH, CHI, GUARD AND ULTIMATE
All numbers here are starting values. Keep them in one data file, tune them with bot matches and my feedback, and show me every change. 60 frames = 1 second.
- Health: 1,000 on average (see the element table). 40% of the damage taken turns grey and can be recovered: 15 a second after 4 seconds without attacking or being hit. The rest is gone for the round.
- Chi (the mana bar): 100. Pays for abilities, dodges and the combo escape. Refills 12 a second, starting 0.8 seconds after it was last spent. Each light hit landed gives 3, a heavy 6, a perfect block 15. Basic attacks, running, jumping and wall running are free, so nobody is ever left with nothing to do.
- Empty chi: exhausted for 3 seconds. No abilities or dodges, and 10% slower. Attacks and blocking still work.
- Guard: 100, separate from chi. Blocking removes all damage from normal attacks and 80% from abilities, but uses guard equal to one third of the damage. At 0 the guard breaks and the player is open for 1 second. Refills 20 a second after 1.5 seconds without blocking.
- Ultimate: charges from 0 to 100 only by fighting: 1 for every 12 damage dealt and 1 for every 20 taken. Normally ready once in a round, late in the round. Half of the charge carries over to the next round.
- Everything else resets between rounds.
- Goal: an average round lasts 45 to 70 seconds, and nobody is knocked out from full health in under 8 seconds.

COOLDOWNS
- Ability 1: 25 chi, 6 to 8 seconds. Ability 2: 35 chi, 10 to 14 seconds. Movement ability: 20 chi, 8 seconds. Dodge: 20 chi, 0.6 seconds. Combo escape: 50 chi, 25 seconds. Ultimate: full charge only.
- A cooldown starts when the ability is used, not when it ends. If the player is interrupted before the ability comes out, the chi is lost but the cooldown is only 2 seconds.
- Cooldowns and chi are decided by the server. The phone or computer shows them at once and corrects quietly.
- Holding an ability button for 0.35 seconds uses a stronger version for 20 extra chi: larger area or longer effect, not much more damage.

ATTACK TIMING AND DAMAGE

CHANGED BY THE USER DURING STAGE 2: this is not a close combat fight. Players fight with their element's abilities, never with fists or feet. Every attack is the element itself, thrown from a distance: light attacks are bolts or lashes, the heavy is a blast, and body movement only shapes and throws them. The numbers in data/combat.json replace the table below where they differ.

| Move | Start-up | Active | Recovery | Damage | Notes |
|---|---|---|---|---|---|
| Light 1, 2, 3, 4 | 10 to 14 frames | 3 to 4 | 12 to 18 | 35, 35, 40, 60 | Last hit pushes back |
| Heavy | 28 to 32 | 4 to 6 | 26 | 110 | Clear wind-up. Takes 60 extra guard |
| Ability 1 | 18 to 24 | varies | 20 | 70 to 120 | |
| Ability 2 | 22 to 32 | varies | 24 | 100 to 140, or an effect | |
| Ultimate | 45 or more | varies | 40 | 260 to 300 | Obvious warning, can be dodged |
| Dodge | 2 | 14 safe frames | 10 | none | Cannot be repeated without a gap |
| Block | 3 | while held | 6 | none | 120 degrees in front |
| Perfect block | first 8 frames of a block | | | none | Opponent is open for 30 frames, projectiles are sent back |

- Attack beats dodge used too early, dodge beats heavy, heavy beats block, block beats light. Every choice must have an answer.
- Heavy attacks and ultimates must be slow enough to react to. Lights are quick and are answered by blocking early.
- Combo limits: hits 1 to 3 do full damage, then each hit does 10% less, down to 30%. One combo takes at most 40% of full health, or 55% with an ultimate. In 2v2 both attackers share the same limit.
- Stun limits: a second stun, freeze, launch or root within 10 seconds lasts half as long, the third a quarter, then immune until 10 seconds pass. No single stun over 1.5 seconds, except a broken guard follow-up already counted in the combo limit.
- Combo escape: a burst that throws the attacker back 4 metres and does no damage.
- After a knockdown: 0.5 seconds safe while getting up, with a roll left, right or back.
- Damage bonuses from elements, combos and arena never add up to more than 25%.

ELEMENT VALUES

| Element | Health | Run speed | Weight | Ability 1 | Ability 2 | Movement | Ultimate |
|---|---|---|---|---|---|---|---|
| Water | 1,000 | 6.0 m/s | 1.0 | Ice shards: 3 x 35, slows 25% for 2 s, 7 s | Healing stream: 160 grey health over 3 s, stops if hit, 14 s | Ice slide | Tidal wave: pushes and freezes for 1.2 s |
| Earth | 1,100 | 5.5 m/s | 1.3 | Rock throw: 120, can be blocked by walls, 7 s | Stone wall: 220 health, lasts 6 s, can be kicked forward, 12 s | Pillar launch | Earthquake: 280 in 7 m, jumping avoids it |
| Fire | 950 | 6.3 m/s | 0.95 | Fire arc: 100 and burns 30 over 3 s, 6 s | Flame rush: 130, passes through, 12 s | Jet dash | Lightning: 300 in a line, very clear charge |
| Air | 900 | 6.8 m/s | 0.8 | Gust: 70, pushes 6 m, turns projectiles, 6 s | Vortex: pulls for 1.2 s, 60, 13 s | Air scooter | Cyclone: lifts and throws, 260 |

Element interactions change the situation, not only the damage: fire removes ice and slows, water ends burning, a wall blocks fire but is broken by two heavies, air pushes flames and projectiles away.

COMBAT PHYSICS
This must feel exact, heavy and fair. Treat it as the most important part of the game.
- Fixed 60 Hz steps, the same result on every device, and no random values in combat.
- Attack shapes follow the hand, foot, rock or flame that is seen. Check the whole path between two steps, so that a fast attack can never pass through a player or a thin wall.
- Each attack hits each player once. The hit happens on the frame where contact is seen. Attack and body shapes can be shown on screen for testing.
- A hit freezes both fighters briefly: 4 frames for light, 8 for heavy, 12 for an ultimate. Projectiles freeze only the target. In online play, never freeze the whole match.
- Knockback = base push x (1 + missing health x 0.4) / weight, with the direction taken from the attack. The same attack at the same health always gives the same distance. Players keep a little control, up to 15 degrees.
- Hit reactions depend on direction, height and strength: head, body, legs, front, back, in the air. Blend from the current pose, with no snapping.
- Hitting a wall hard gives a short stagger and 40 damage, once in each combo. Falling off a height never kills.
- Weight must show: planted feet, hips and shoulders turning before the arms, follow-through after the hit, and heavier movement for earth than for air.
- Projectiles have their own speed, size, weight and drop. Two that meet cancel each other or the heavier one goes on. Rock bounces and breaks, water splashes and flows down, fire spreads up and goes out, air pushes loose objects.
- Cloth, hair, dust, broken pieces and the knockout ragdoll are for looks only and never affect the fight.
- Buttons pressed up to 8 frames early are remembered. A jump still works 6 frames after leaving an edge. A light can be cancelled into a heavy, ability or dodge after it lands, never before.
- Aim help turns the fighter at most 15 degrees with a mouse and 30 degrees on touch, and never through a wall.
- Players cannot be pushed into walls, stand inside each other or get stuck. An attack through a solid wall never hits.
- Online: draw your own move at once. The server checks hits by looking back at most 150 ms. If a dodge or perfect block was pressed in time on the defender's screen, the defender wins the doubt.

HEALTH AND ABILITY DISPLAY
- Health at the top: green or team colour for current, grey for recoverable, a short white flash for damage just taken. Teammate below yours.
- Chi directly under health. It flashes when too low for the button pressed, with a short sound.
- Guard appears near the fighter only when it is below full. Ultimate is a ring around its button.
- Each ability button shows a clearing circle, the seconds left, and a flash and sound when ready. Grey with a chi symbol means not enough chi.
- Small symbols show burning, slowed, frozen, exhausted and stun immunity, each with time left.
- Damage numbers can be turned off. Everything must be readable on a 6-inch phone without covering the fighters.

THREE BATTLEGROUNDS
All three have the same rules: the two sides are equal, 44 x 44 metres for 1v1 with outer areas opened to 56 x 56 for 2v2 (enlarged after stage 1 play), starting places 18 metres apart, at least 4 walls for running, two heights, no place where a player can hide or be trapped, and cover that breaks the view but never blocks a side completely. Each has a small amount of water, rock, open flame and wind, so that no element is weak there.
1. Mountain temple, sunrise: a stone courtyard, prayer walls to run on and a raised bell platform. Wind columns at two corners lift anyone who enters. Ringing the bell pushes nearby fighters back, once every 20 seconds.
2. Storm harbour, night and rain: wooden piers, boats, stacked crates and shallow channels. Water slows running by 10%, can be frozen into a path, and carries lightning a short way. Crates break. A swinging cargo net can be cut down.
3. Volcanic quarry, dusk: layered rock ledges, tall columns and steam vents that warn for 1 second and then launch players. Columns break and leave low cover. Lava at the edges does 40 damage and throws the player back in, it never knocks out at once.
- Centre orb: appears at 30 and 60 seconds, with a 3 second warning. Breaking it gives 80 grey health and 25 chi. It gives a reason to meet in the middle and stops running away.
- Sudden death: at 90 seconds a storm closes in from the edges over 20 seconds. It does 30 damage a second, rising to 150, and healing stops. If both players fall in the same step, the round is played again once, then the player who did more damage wins.
- Hazards always give a warning and are the same for both sides. Rock, ice and crates return between rounds.
- The arena is chosen at random with equal chances and shown before character select. Training lets players choose.
- Check with bots that each element wins 45 to 55% in every arena, and that neither starting side wins more than 52%.

LESSONS FROM OTHER GAMES
I had these games researched. Use the ideas, not their content, and research more before fixing the final values.
- Battlerite: attacking fills an energy bar used for stronger abilities and the ultimate, part of lost health can be recovered, a centre orb rewards control, and a closing zone ends rounds. Its rounds were cut from 2:00 to 1:30.
- Street Fighter 6: one bar pays for attack and defence, and emptying it leaves the player weak. Its perfect parry is only 2 frames and halves the damage that follows. 2 frames is too strict for phones and online delay, so this game uses 8.
- Naruto Storm: energy for techniques, a guard that can break, and a limited escape from combos.
- World of Warcraft arenas: repeated stuns get shorter and then stop working.
- For Honor: slower attacks can be read and answered, and running out of stamina must be something a player can recover from.
- Fighting games in general: start-up, active and recovery frames, a short freeze on contact, and remembering early button presses.

MODES
- Casual 1v1 and 2v2: best of 3 rounds, 90 seconds a round, then sudden death. Never changes rank.
- Ranked 1v1 and 2v2: same rules, and the result changes rank (see RANKED)
- Training: a practice target, move list and short lesson for each element
- Bots at three levels, for solo play and when no opponent is found. Always label bots clearly. Bots never appear in ranked, and bot matches do not count on the leaderboard.

MATCHMAKING
- Casual and ranked have separate queues. Match by similar hidden skill rating, widening the search over time.
- If a ranked search takes over 90 seconds, offer to keep waiting, switch to casual or fight a bot. Never switch without asking.
- 2v2: recruit a teammate BEFORE searching, with a 6-character team code or link, or a "looking for a teammate" list. Both press ready, then the team searches together.
- A player without a teammate can also search alone and be paired.
- Custom match: a player creates a room and gets a 6-character code and a link. The room shows who is in it and who is ready. The host picks the battleground and the mode, can remove a player, and starts the match. Empty places can be filled with bots. Custom matches give no coins or rank points.
- Fair handling of quitting: 20 seconds to reconnect, then the match is lost.

ACCOUNTS
- Play as guest: one tap, no email or password. Guests can use everything: casual, ranked, coins, market and leaderboard.
- Tell guests clearly, before they start, that their progress is only reachable from this browser. It is lost if they clear the browser, change device or the guest account is deleted.
- Sign up: email and password, or Google. Verify the email. Include log in, log out and forgotten password.
- Signing up from a guest account keeps everything: the same player ID, name, coins, items, outfits, rank, match history and leaderboard place. Nothing is copied or reset.
- Signed-up players can log in on any phone or computer and find the same data. Only one match at a time for each account.
- If a guest logs in to an account that already exists, show both sets of progress and explain that the account's data is kept and the guest's is not added. Ask before continuing. Never merge coins or wins, because that could be used to cheat.
- Remind guests to sign up at useful moments: after the first win, the first purchase, a promotion, and before logging out. Always allow "Not now", never interrupt a match, and show it at most once a day. Keep a small "Guest: progress not saved to an account" label in the menu.
- One-time reward for signing up: 200 coins.
- Guest accounts not used for 60 days are deleted. Show the date in the Account screen. Signed-up accounts are never deleted for being inactive.
- Account screen: guest or signed up, email, change name and flag, change password, log out, delete account. Deleting asks for confirmation and removes personal data.
- Emails are private: never shown to other players, in the leaderboard or in network messages. Collect nothing else personal, and include a short privacy page.

RANKED
- Opens after 5 finished casual matches, so new players learn first.
- Seven ranks, lowest to highest: Novice, Initiate, Adept, Warrior, Master, Grandmaster, Legend. Suggest better names if you have them. Each has its own original badge that can be told apart by shape as well as colour.
- Novice to Master have three divisions, III, II and I. Each division takes 100 rank points. Grandmaster and Legend have no divisions, only points. Legend is the top 100 players among those who have reached Grandmaster.
- Separate ranks for 1v1 and 2v2.
- 5 placement matches set the first rank, no higher than Adept I.
- A win gives about 25 points and a loss takes about 20, more or less depending on the strength of the opponent. A winning streak gives a small bonus below Master.
- Reaching 100 points moves the player up, with a short celebration. Losing at 0 points moves them down a division, but the first 3 matches after a promotion are protected. Players never drop out of Novice, Initiate or Adept once they reach it.
- Hidden skill rating chooses opponents. Rank is what players see. Points must pull a player's rank towards their skill rating.
- 2v2: teammates can be at most two ranks apart. Both gain or lose points, each according to their own rank. A player without a teammate can also search alone.
- Leaving early counts as a loss with extra points taken. Repeated leaving gives a ranked waiting time: 5 minutes, then 30 minutes, then 24 hours. If a teammate leaves and does not return, the player who stayed loses fewer points.
- If the server fails or a match is cancelled, nobody loses points.
- Seasons last 8 weeks. At the end, ranks move down part of the way and players do 3 placement matches. The highest rank of each season is kept on the profile.
- Season rewards by highest rank: coins, plus an outfit piece, badge frame or effect that cannot be bought. Looks only, never power.
- From Grandmaster, rank points fall slowly after 14 days without a ranked match, with a warning first.
- Rank screen: badge, points to the next division, season time left, rewards, recent matches and best rank.

COINS
- Every win gives coins. Suggested start: 100 for a win, a bonus for a winning streak, a bonus for the first win of the day, and 20 for finishing a match you lost. Ranked wins give 25 extra, and the first time a player reaches each rank gives a one-time bonus.
- Leaving early gives nothing. Bot matches give a small amount with a daily limit. Private matches give none, so friends cannot trade wins.
- Coins are earned only by playing. No real money, no random boxes, no trading.
- Tune prices so that a new player can buy something small after about 3 wins and an ability after about 10.

MARKET
- Outfits: full sets and separate pieces, colours, masks, capes
- Effects: different looks for fire, water, rock and air, victory poses, wall run trails
- Abilities: new choices for the two ability slots, at least 4 extra for each element
- Try before buying: turn the character around in an outfit, or test an ability in training
- Show the price, owned and equipped state, and ask for confirmation before buying
- Fairness: a bought ability must be a different style of play, never simply stronger. It follows the same chi cost, cooldown and damage ranges as the starting abilities. A new player with the starting set must have an equal chance. Outfits and effects never change hit areas or hide an attack.
- Everybody owns all four characters from the start.
- Save up to 3 ability and outfit sets for each character.

NETWORK
Use Supabase for sign-in, matchmaking and data. Before building, test whether Supabase Realtime is fast enough for combat, and tell me the measured delay and message limits. If it is not, recommend an alternative with its cost and wait for my decision. Use client prediction, smoothing for other players, and the fair hit checks described in COMBAT PHYSICS.

LEADERBOARD
- List everybody who has played, with player name and points (added by the owner during stage 5).
- Wins board: ordered by games won, casual and ranked together. Also show win rate, best winning streak, rank badge, favourite element, player name and country flag.
- Ranked board: ordered by rank, then rank points, for the current season
- Separate boards for 1v1 and 2v2. Wins board: all time and this week. Filter by country. Always show the player their own position.

DATA AND SECURITY
- Supabase sign-in with row level security: anonymous for guests, then linked to an email or Google when they sign up, keeping the same user ID. Limit how fast guest accounts can be created, to stop fake players.
- Tell me which Supabase settings I must turn on, including email sending limits and Google sign-in.
- Coins, purchases, owned items, results, ranks and rank points are decided on the server. The client can never set its own coins, wins, items or rank.
- Each ranked result changes points exactly once, even if it is sent twice, and every change is recorded. Look for win trading and players losing on purpose, and flag them for review.
- Keep a record of every coin earned and spent. A purchase takes the coins and gives the item in one step, so it can never do only half or charge twice.
- A win must never be accepted from one player's word alone. Block repeat wins against the same opponent and impossible match times.
- The server checks that a player owns the outfit and abilities they bring into a match.
- Give me the SQL and setup steps. Never put a secret key in the client.

CONTROLS
- Desktop: keyboard and mouse, with keys that can be changed
- Touch: left thumb moves, right side has attack, heavy, block, dodge, jump, two abilities and ultimate. Nothing may overlap on small phones, tablets, upright or sideways.
- Gamepad support
- Test sound on iPhone Safari, where it can fail even when other browsers work.

ACCESSIBILITY
Reduced flashes and camera shake, colour-blind safe team colours, and a different shape for each element, not only a different colour.

STAGES
1. One arena, one character, movement and wall running
2. Combat system with fire and water, against a practice target and one bot: health, chi, guard, cooldowns, hit physics and the display. Do not go on until I say that fighting feels right
3. Earth and air, element interactions, balance
4. 1v1 online with random players: the player presses Find match, an online player is found, both choose a character, and the match starts. Also Custom match: create a room, share its code or link, and the host starts when both are ready (changed by the owner)
5. Full main menu, 2v2 matchmaking and recruiting a teammate, 2v2 in custom rooms
6. The other two battlegrounds, bots, training
7. Guest play, sign up and log in, saved progress, checked results, ranked matches, ranks, seasons and leaderboards
8. Coins and market: outfits, effects, extra abilities, balance again
9. Final sound mix, loading screen, final phone and tablet pass, final performance check on real devices
   (Added during stage 2 by request: proper fight sound effects and music, like a real game, start in stage 2 and grow with every stage after it.)

HOW TO WORK
- Before stage 1, show me a short plan, the move list for all four elements with timing, damage, chi cost and cooldown, a drawing of the three battlegrounds, the market list with prices and your biggest risks, then wait for approval.
- After each stage, run it at desktop and phone sizes, play it, take screenshots, run the speed test, fix problems, show me the performance numbers and wait for my approval.
- Write automated tests for physics, damage, element interactions, match rules, result checking, rank points, promotion, demotion, season reset, coins, purchases, and guest to sign-up with nothing lost. Include attempts to cheat.
- Simulate at least 10,000 players over one season and show me how many end in each rank. Most should be in Adept or Warrior, and about 1% in Grandmaster or above. Adjust the points if not.
- Combat tests: no fast attack passes through a player or wall, each attack hits once, the same inputs give the same result on every browser, combo and stun limits hold, chi and cooldowns cannot be cheated, and nobody gets stuck in 1,000 random fights in each arena.
- Show me slow-motion recordings of every attack hitting, so that I can judge contact, weight and timing.
- For balance, run at least 1,000 bot matches for each pair of elements. No pair should be worse than 45 to 55. Do the same for bought abilities against the starting set.
- Do not change the feel of movement or combat after I approve it, unless I ask.
- Commit and push only when I say so.
- Tell me honestly what still falls short and what you could not test.
