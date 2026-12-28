# Stormfist: plan

Written before stage 1. This is the plan the brief asks for. All values are starting values and will be tuned.

**Name.** Stormfist, chosen by the owner. A web search on 26 December 2026 found no game with this name. That is not a trademark check.

**Folder.** `C:\stormfist`, its own git repository. It copies what it needs from Riders' Diary, so neither project can break the other.

## 1. What is reused and what is new

| From Riders' Diary | Use here |
|---|---|
| gfx, post, textures, sky, water, flame, quality | Reused, with quality limits set for arenas |
| sdf, rig | Reused for bodies. The rig gets toes, finger poses and a spine that twists |
| people, looks | The body recipe is reused. Faces, hair, hands and clothes are new, because the riders wear helmets and closed gloves |
| room, flags, board, net | Lobby codes, flags and leaderboard screens reused. The match connection is new |
| audio | The sound tools and mixer are reused. All fighting sounds and music are new |
| physics, bikes, roads | Not used |

New: movement, combat rules, animation, hit checks, bots, match server, accounts, market, ranks.

**How it is put together.** The fight rules are one module with no graphics, no clock and no network. The browser, the match server, the bots and the tests all run that same file.

## 2. The fighters

| Element | Name | Shape symbol | Look |
|---|---|---|---|
| Water | Maren Voss | Three waves | Long wrapped coat, loose sleeves |
| Earth | Tor Haldane | Hexagon | Broad, bare forearms, heavy boots |
| Fire | Kessa Rhune | Triangle | Short jacket, wrapped hands |
| Air | Ilo Whitlock | Open spiral | Light layers, long scarf |

## 3. Move list

> **Changed in stage 2.** The owner asked for fights with elements only, not hand to hand, so every attack is now thrown. `data/combat.json` has the current numbers and replaces the tables below for these two fighters.
>
> | | Light 1 to 4 | Heavy | First ability | Second ability | Ultimate |
> |---|---|---|---|---|---|
> | Kessa, before | 35, 35, 40, 60 | Flare kick 110 | Fire arc 100, burn 30 | Flame rush 130 | Lightning 300 |
> | Kessa, now | 22, 22, 26, 36 | Fire blast 90 | Fire arc 80, burn 30 | Fire trail 110, knocks down, can be jumped | Lightning 300 |
> | Maren, before | 35, 35, 40, 60 | Breaker 110 | Ice shards 3 x 35 | Heals 160 in 3 s | Tidal wave 260 |
> | Maren, now | 26, 26, 30, 44 | Breaker 110 | Ice shards 3 x 42 | Heals 160 in 1.7 s | Tidal wave 260 |

> **Changed in stage 3.** Tor and Ilo throw everything too. These numbers replace their tables below.
>
> | | Health | Light 1 to 4 | Heavy | First ability | Second ability | Ultimate |
> |---|---|---|---|---|---|---|
> | Tor, plan | 1,100 | 35, 35, 40, 60 | Hammer 110 | Rock throw 120 | Wall, 220 health | Earthquake 280 |
> | Tor, now | 1,110 | 24, 24, 28, 40 | Boulder 105 | Rock throw 105 | Wall, 180 health | Earthquake 280 |
> | Ilo, plan | 900 | 35, 35, 40, 60 | Downburst 110 | Gust 70, pushes 6 m | Vortex 60 | Cyclone 260 |
> | Ilo, now | 880 | 18, 18, 22, 30 | Downburst 74 | Gust 60, turns up to 3 shots | Vortex 65 | Cyclone 260 |
>
> Also changed: Kessa's health 950 to 970, and Maren's healing 160 to 145. New for everyone: after 4 light hits in a row, light attacks pass through the fighter who was hit until 0.75 s after they can move again. Heavy attacks and abilities still land.

Start-up, active and recovery are in frames, 60 to a second. CD is cooldown in seconds.

### Water: Maren
| Move | Body movement | Start / active / recovery | Damage | Chi | CD |
|---|---|---|---|---|---|
| Light 1 to 4 | Whip left, whip right, turning lash, double palm wave | 12, 12, 13, 14 / 4 / 14 to 18 | 35, 35, 40, 60 | 0 | none |
| Heavy: Breaker | Weight back, then a full-arm wave | 30 / 6 / 26 | 110 | 0 | none |
| Ice shards | Sweep up, three throws | 20 / 3 shots / 20 | 3 x 35, slows 25% for 2 s | 25 | 7 |
| Healing stream | Slow circle with both arms | 28 / 180 / 24 | Heals 160 grey health, stops if hit | 35 | 14 |
| Ice slide | Drops low and slides 7 m | 6 / 30 / 10 | none | 20 | 8 |
| Ultimate: Tidal wave | Pulls the sea up from behind | 50 / 40 / 40 | 260, freezes 1.2 s | full | none |

### Earth: Tor
| Move | Body movement | Start / active / recovery | Damage | Chi | CD |
|---|---|---|---|---|---|
| Light 1 to 4 | Straight punch, elbow, stamp, rising fist | 13, 13, 14, 14 / 4 / 15 to 18 | 35, 35, 40, 60 | 0 | none |
| Heavy: Hammer | Lifts a slab and brings it down | 32 / 6 / 26 | 110 | 0 | none |
| Rock throw | Stamps a rock up and punches it | 24 / flight / 20 | 120 | 25 | 7 |
| Stone wall | Deep stance, both hands up | 22 / 360 / 24 | Wall with 220 health. Heavy kicks it forward for 100 | 35 | 12 |
| Pillar launch | Stamp, then ridden 5 m up or forward | 8 / 20 / 12 | none | 20 | 8 |
| Ultimate: Earthquake | Jumps and lands with both fists | 55 / 10 / 40 | 280 within 7 m, jump to avoid | full | none |

### Fire: Kessa
| Move | Body movement | Start / active / recovery | Damage | Chi | CD |
|---|---|---|---|---|---|
| Light 1 to 4 | Jab, cross, front kick, spinning kick | 10, 10, 11, 13 / 3 / 12 to 18 | 35, 35, 40, 60 | 0 | none |
| Heavy: Flare kick | Step in, axe kick with a flame trail | 28 / 5 / 26 | 110 | 0 | none |
| Fire arc | Low sweep that sends out an arc | 18 / flight / 20 | 100, burns 30 over 3 s | 25 | 6 |
| Flame rush | Crouch, then a 6 m burning charge | 24 / 14 / 24 | 130 | 35 | 12 |
| Jet dash | Flame from both hands, 6 m any way | 4 / 14 / 10 | none | 20 | 8 |
| Ultimate: Lightning | Slow two-arm circle, then one point | 60 / 4 / 40 | 300 in a line | full | none |

### Air: Ilo
| Move | Body movement | Start / active / recovery | Damage | Chi | CD |
|---|---|---|---|---|---|
| Light 1 to 4 | Palm, back palm, circling kick, double push | 11, 11, 12, 13 / 4 / 12 to 16 | 35, 35, 40, 60 | 0 | none |
| Heavy: Downburst | Leaps and drives the air down | 28 / 6 / 26 | 110 | 0 | none |
| Gust | Turns once and pushes from the hips | 18 / flight / 20 | 70, pushes 6 m, turns projectiles | 25 | 6 |
| Vortex | Circles with palms facing | 26 / 72 / 24 | 60, pulls | 35 | 13 |
| Air scooter | Jumps on a spinning ball, 2.5 s | 10 / 150 / 8 | none | 20 | 8 |
| Ultimate: Cyclone | Spins and lifts off the ground | 50 / 60 / 40 | 260, lifts and throws | full | none |

Everyone: dodge 2 / 14 / 10, 20 chi, 0.6 s. Block 3 frames, perfect block in the first 8. Combo escape 50 chi, 25 s.

## 4. Battlegrounds

![Drawing of the three battlegrounds](battlegrounds.svg)

The layout is data in `data/battlegrounds.json`. `node tools/draw-battlegrounds.mjs` draws it and checks that the sides are equal, that there are 4 walls and two heights, that all four elements are present, that the starting places are clear and that nothing overlaps.

## 5. Market

A win gives 100 coins, so a player has about 300 after 3 wins and 1,000 after 10.

| Item | Coins |
|---|---|
| Colour set | 250 |
| Mask or cape | 500 |
| Victory pose or wall run trail | 400 |
| New look for an element's effects | 900 |
| Full outfit | 2,000 |
| Extra ability | 1,000 |

Extra abilities. Slot 1 costs 25 chi and slot 2 costs 35, like the starting ones.

| Element | Slot 1 | Slot 2 |
|---|---|---|
| Water | Water whip: 90, pulls 3 m, 7 s. Frost floor: 70, slippery patch, 8 s | Mist: hides both fighters' outlines for 3 s, 13 s. Ice wall: 100 when it shatters, 12 s |
| Earth | Ground line: 100, travels along the floor, 7 s. Sand spray: 70, slows 25% for 2 s, 6 s | Stone armour: takes 150 damage, no dodging, 14 s. Tremor step: 110 around you, 11 s |
| Fire | Fire darts: 5 x 20, 6 s. Ember trap: 90, visible on the floor, 8 s | Flame wall: burns 100 in all, 13 s. Rising flame: 120, launches, 11 s |
| Air | Air blade: 90, thin and fast, 7 s. Double gust: 2 x 40, 6 s | Spinning shield: stops projectiles 2 s, 14 s. Feather fall: glide and drop for 110, 11 s |

## 6. Network

**Decided: Cloudflare Durable Objects run the matches. Supabase keeps accounts, coins, ranks and leaderboards later.** How it works since stage 4:

- Players send only their buttons. The match server runs the same rules, so a changed game cannot invent health or damage.
- Your own move shows at once. The other player's next moves are guessed, and a wrong guess is replayed and glides into place.
- The server decides buttons that are more than 150 ms late. Nobody can change what already happened.
- A player who drops has 20 seconds in total to come back.
- Known limit: a changed game could see the other player's buttons up to 150 ms before they show on screen.

Two against two, since stage 5:

- Fighters 1 and 3 are one team, 2 and 4 the other. When a player drops, all four wait; if that player does not come back, their team loses.
- A team of two is made before searching: by code, by link, or from the list of players who look for a teammate. A player alone is paired with others.
- Teammates see each other's choice and cannot take the same character. Whoever locks in first has it. The server checks this.
- Teammates' elements combine, for example fire into a vortex. The numbers are under `mixes` in `data/combat.json`.

**Built in stage 6, with the harbour and the quarry:** the leaderboard lists everybody who has played, with player name and points. The server decides the points and ranks, and keeps them on Cloudflare (`server/ranks.js`), not in Supabase. Legend is 1800 rank points and a place in the top 100. Not built: seasons, rewards, decay, pairing by skill, country flags and sign up.

The measurements behind the decision:

I measured Supabase from this computer, with two test players and 400 messages.

| | Result |
|---|---|
| Delay from one player to the other | Middle value 61 ms, slowest 5% over 103 ms, slowest 1% over 226 ms |
| Messages lost | 0 |

The delay is acceptable. The limits are not:

- A 1v1 at 20 updates a second uses about 80 messages a second, because Supabase counts each one when sent and again when received. The free plan allows 100, so only one fight could run at a time.
- A 2v2 uses about 320 a second, which is over the free limit.
- The free 2 million messages a month is about 119 1v1 matches.
- Supabase Realtime only passes messages on. Nobody would referee the fight, so wins, ranks and coins could be faked.

**Recommendation:** keep Supabase for accounts, coins, ranks and leaderboards. Run each fight on a small referee program on Cloudflare Durable Objects, using the same rules module as the game.

- Free plan, by my estimate for matches of 3.5 minutes: about 150 1v1 or 75 2v2 matches a day. When the limit is reached, new matches fail until the next day.
- Paid plan: from 5 US dollars a month, then well under one cent a match.
- You would need to create the Cloudflare account. I have not measured its delay.
- Not needed until stage 4. Stages 1 to 3 run in the browser alone.

Sources: [Supabase limits](https://supabase.com/docs/guides/realtime/limits), [Supabase pricing](https://supabase.com/docs/guides/realtime/pricing), [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)

## 7. Biggest risks

1. **Fighting animation made in code.** Full body martial arts without recorded motion is the hardest part and the likeliest to look stiff. Stage 1 tests it early with running, wall running and landing. If it is not good enough I will say so, and we can discuss free recorded motion.
2. **Faces and hands.** Riders' Diary hides them under helmets and gloves. Here they are always seen.
3. **Fairness online.** A perfect block lasts 0.13 seconds. With 150 ms delay some hits will look wrong to one player. The rules favour the defender.
4. **Phones.** Four fighters with ultimates is heavier than three bikes. I cannot test real phones here and will ask you to. iPhone sound did not work on your iPhone 11 in Riders' Diary, and the same audio code is the starting point.
5. **The same result on every browser.** Browsers can differ in the last digit of sine and power functions, so the rules use their own.
6. **Few players at first.** With separate casual, ranked, 1v1 and 2v2 queues, waiting could be long. Bots fill casual, never ranked.
7. **Balance.** Bots find numbers that are wrong. They do not tell us what is fun.

## 8. Stage 1

The mountain temple and Kessa, with movement only:

- run, sprint, double jump, dodge, slide, ledge grab, wall run, wall jump
- camera that never goes through walls
- keyboard and mouse, touch and gamepad
- low, medium and high quality, and the performance display
- tests: same input gives the same result, never through a wall, never stuck in 1,000 random runs

You get screenshots at computer and phone sizes, the measured speed, and a local link to play it.
