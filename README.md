# LANTERN DEEP

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Barkie303/lantern-deep-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Barkie303/lantern-deep-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

You carry a lantern through a dark stone maze. Only the corridors near your flame are truly lit, explored stone stays dimly remembered, and the map in the corner fills in cell by cell as you go. The glowing green EXIT gate is always marked — a compass needle points at it — but reaching it is the hard part: your oil burns down with time and with every step, so a wrong turn literally costs you light.

## How to play

- **Goal:** reach the EXIT gate on all 3 levels before your lantern oil runs out.
- **Oil** drains as time passes and as you walk. Oil flasks refill it; spike traps spill it and cost you 5 seconds.
- **Brass keys** hide in dead ends and open locked doors that block the direct route (levels 2–3).
- **Vault gems** reward exploring dead ends. **Chalk marks** (limited) let you tag corridors you've already tried.
- Your run is **timed and counted**: time, steps, keys, gems and oil are always on the HUD, and the final score rewards speed, few steps, gems and leftover oil.
- Each level is a bigger procedurally generated maze (seeded, always solvable) with more traps, more doors and less oil.

## Controls

- **WASD / arrow keys** — step through the maze
- **Mouse click** — pathfind and walk to a corridor cell
- **B** — drop / pick up a chalk mark
- **P / Esc** — pause · **M** — mute · **R** — retry level · **Enter** — start / continue

Sound is synthesized live with WebAudio oscillators — no audio files, no network, no libraries.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in the entry (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the page; loads `game/src/main.js`
- `game/src/config.js` — levels, costs and palette
- `game/src/maze-gen.js` — seeded maze carving, pathfinding, fair door/key placement
- `game/src/world.js` — game state and rules (oil, clock, traps, score)
- `game/src/render.js` — lamplit maze, exit beacon, filling minimap, HUD, overlays
- `game/src/input.js` — keyboard and click-to-move
- `game/src/audio.js` — WebAudio synth sound effects
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=cover|title|deep|win`)

MIT licensed. An original game: its own name, art, sounds and mazes.
