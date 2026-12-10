[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Aldy1993/when-the-mountain-calls-entry/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Aldy1993/when-the-mountain-calls-entry/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# WHEN THE MOUNTAIN CALLS — An ASCII Roguelike

**WHEN THE MOUNTAIN CALLS** is an original browser ASCII roguelike. One adventurer, shown as `@`, crosses a seeded mountain pass of nine connected regions, one keyboard turn at a time. Each seed sets a single quest — recover a relic, break a curse, or drive out a beast — and a true clue at the start names the route and the gear the danger needs. The gear you find opens the way: rope crosses chasms, climbing picks clear rockfall, a torch holds back the dark, a ward charm shields cursed ground, rations heal. And when you turn for home, the mountain stirs — the pass you crossed is not the pass you return through.

One rule, learned in ten seconds: **read the clue, take the gear, mind the dark.** The depth is in the encounters: when a foe bars the way, you choose — STRIKE, GUARD, LURE, or RETREAT — and terrain decides what that choice costs. A choke point lets only one foe reach you; high ground adds damage; darkness favours the foe.

## Run it

```sh
node serve.ts
# open http://127.0.0.1:8080 in desktop Chrome
```

Or open `game/index.html` from any static server. No network request, no assets: everything is code — all art drawn in ASCII on canvas, all sounds synthesised live with WebAudio.

- `Arrows` / `WASD` / `QEZC` — move, one turn per step (diagonals included)
- Bump a foe — open the encounter: `A` STRIKE, `G` GUARD (half damage, next strike +2), `L` LURE (its blow misses, next +1), `R` RETREAT
- `.` — wait a turn, `U` — eat a ration (+6 HP), `P` — pause, `M` — mute, `R` — new seed (on end screens), `Enter` — start

## The loop

- **Nine regions.** A seeded pass of nine connected regions (3×3 chain, gates between regions), each with its own name, foes, and finds. The quest's objective waits in the Ninth Reach.
- **One quest per seed.** RECOVER THE RELIC (ringed by chasms — bring rope), BREAK THE CURSE (a shrine ringed by cursed ground — bring a ward charm), DRIVE OUT THE BEAST (a lair ringed by rockfall — bring picks, and a keen blade helps).
- **Gear gates danger.** The clue is always true: the danger ringing the objective is exactly the one the clue names, and the gear it names is placed in the pass before you need it.
- **Tactical encounters.** Ordinary foes — cave bats, grey wolves, pale wraiths, stone trolls — each offer the four-way choice above. Guarding halves the blow and sharpens the next strike; luring wastes the foe's attack and draws it into a choke point; retreating may buy a free hit. Killing a foe restores 1 HP; climbing into a new region restores 2.
- **The pass changes.** Once the objective is done, THE MOUNTAIN STIRS: rockfalls block old corridors, the high route closes in blizzard, a new shortcut opens, foes return stirred and stronger, torches burn faster. The return is a different game — changed tiles are marked on the map.
- **Death ends the run.** HP 0 ends the run with its cause, the region, the turns, and the score: "The mountain keeps its dead." Victory is the quest done and the trailhead reached again.

## Screenshots

- `screenshots/1-start.jpg` — title, quest, and clue (seed 1)
- `screenshots/2-play.jpg` — an ordinary encounter: a cave bat bars the way, and the choice bar is open (seed 1)
- `screenshots/3-return.jpg` — the changed pass on the way home (seed 1)
- `screenshots/4-end.jpg` — the run's end: quest complete, score 895 (seed 1)

Deterministic scenes: `game/index.html?shot=start|play|return|end&seed=N` stages each one from the real rules, so the same seed always gives the same frame. The headless autopilot sweep plays seeds 1–24 to the end: 24 wins, 0 deaths, 0 stalls.

## Files

- `game/src/world.js` — the pass, the quest, the foes, the rules
- `game/src/shots.js` — the screenshot scenes and the autopilot that plays them
- `game/src/render.js` — the canvas, the HUD, the choice bar
- `game/src/main.js` — boot and the one loop
- `game/src/input.js` — keyboard turns
- `game/src/audio.js` — WebAudio synth effects
- `game/src/config.js` — tuning: regions, foes, gear
- `game/src/random.js` — the seeded RNG
- `main.ts` — the make.fun dossier program (kit library, unchanged)
- `serve.ts` — the local static server

An original game, drawn in ASCII. No art pack was used; every glyph is the game's own.
