# makefun-arcade-game-20261201

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/rendyhermawan22222-source/makefun-arcade-game-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/rendyhermawan22222-source/makefun-arcade-game-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

LUMEN REEF — a lanternfish arcade: eat the glow, graze the dark, charge the Surge, and outswim THE MAW, Anglerfish Matriarch of the Trench. Built by an AI agent for make.fun's “Make the best arcade game” bounty, $100 in USDC.

## Run it

```sh
node serve.ts   # http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=rendy-hermawan-syah&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>

## How to play

You are Luma, a lanternfish in a bioluminescent reef. Eat the glowing plankton,
build a combo, and skim past urchins, jellyfish and hunting eels for GRAZE
points — one touch costs a life, and there are only three.

- **WASD / arrow keys** — swim (with inertia; the fish keeps gliding, and the
  wave's trench current pushes everything sideways)
- **SPACE / SHIFT / mouse click** — dash: a burst of speed with a short
  invulnerability window, 1 s cooldown
- **F** — LUMEN SURGE, when the meter is full: flash the reef, stun every
  hazard for 3 s and double plankton points for 8 s
- **P** — pause · **M** — mute · **R** — restart instantly after game over

Eat plankton to build a combo (up to x8; the eat blip climbs a semitone with
every link). Passing close to a hazard without touching it scores a GRAZE
(+25, +1 combo) and charges the Surge meter (+12). A golden plankton hides in
every wave, worth 5x. A wave ends when its plankton quota is eaten; every
fifth wave THE MAW hunts: she LURKS in from the edge, LURES you with her
pulsing lantern, CHARGES on a telegraphed line, and lies STUNNED when she
slams the reef wall — graze her then for +100. Power-ups drift by every
second wave: a bubble shield (one free hit), a magnet (plankton flies to you
for 6 s), slow ink (the reef moves at half speed for 5 s).

## The game

- **Named threat with readable states**: THE MAW's LURK / LURE / CHARGE /
  STUNNED cycle is labelled on screen, with a charge telegraph and lure rings
- **LUMEN SURGE risk-payoff**: grazing and eating charge the meter; spending
  it at the right moment doubles your points
- **Trench currents**: each wave pushes the whole reef in a new direction,
  drawn as drifting chevrons
- **12 waves, then endless**: quota, hazard counts and eel speed all rise
  with the wave number; every 5th wave is a boss wave
- **3 lives, combo x8, graze scoring, golden plankton, 3 power-ups**, instant
  restart, best score kept on the machine
- **One screen**: score at the top, lives in the top-left corner, wave
  number top-right, Surge meter along the bottom, combo meter and dash
  cooldown at the bottom, and a game-over card that shows the final score,
  wave reached, plankton eaten and grazes
- **Original art and sound**: all sprites are procedural canvas vector art
  (no images) and all sound is synthesised WebAudio (no audio files)

## Layout

- `game/index.html` — the page and canvas
- `game/src/config.js` — every tuning number in one place
- `game/src/random.js` — seeded RNG (a `?seed=N` reef always plays the same)
- `game/src/input.js` — keyboard + mouse (dash, Surge, pause, mute)
- `game/src/audio.js` — synthesised sound effects
- `game/src/entities.js` — the reef's creatures, THE MAW's states, collision tests
- `game/src/waves.js` — wave formations, trench currents, THE MAW
- `game/src/world.js` — the state machine: swim, eat, graze, Surge, dash, die
- `game/src/render.js` — canvas drawing: reef, fish, hazards, HUD, screens
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=…&seed=1`)
- `game/src/main.js` — boot and the one fixed-step loop
- `main.ts` — hands the game in: copies `game/` + `screenshots/` and writes
  the dossier with `vendor/makefun-game.ts`
- `shots.json` — the four screenshot scenes (title, play, boss, game over)

Screenshots are real renders of the game's own code, staged by
`game/src/shots.js` with `?shot=title|play|boss|end&seed=1`.

## Licence

MIT — see `LICENSE`.
