# Ore Rush — Asteroid Belt Mining

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![make.fun · rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Xcryptoid/best-space-exploration-game-v2/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![make.fun · reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Xcryptoid/best-space-exploration-game-v2/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

One skiff. One belt. Four minutes to make the shift pay.

**Ore Rush** is a 2D asteroid-belt mining game: fly a lone mining skiff with real thrust-and-drift physics, drill asteroids with a mining laser, scoop the ore into a limited cargo hold, and sell it at Refinery Kestrel before the fuel gauge, the hull, or the shift clock ends the run. The belt has depth — the inner belt is safe but poor, the deep belt hides platinum and iridium behind dense, fast-tumbling rock. Rare finds (a platinum vein, a derelict cache, a comet fragment) go into the discovery log and change the next decision: a rich vein is worth the fuel to reach it, a derelict is worth the risk.

## How to play

- **W** thrust · **A / D** steer · **S** brake
- **Space** or **left mouse button**: mining laser, aimed at the mouse
- **E**: dock and sell at the station (or end the shift when the hold is empty)
- **P**: pause

Serve `game/` with any static server and open `game/index.html` — it plays offline, no network requests, no build step.

## How it is built

Plain canvas, no libraries. The source is split by job: `config.js` (tuning and palette), `random.js` (seeded belt generation), `world.js` (physics, mining, economy, discoveries), `input.js` (keyboard and mouse), `render.js` (camera, HUD, minimap, log), `shots.js` (the four staged screenshots), `main.js` (boot and the fixed-step loop). `main.ts` hands the game in by copying `game/` and `screenshots/` to `/output` and writing `/output/dossier.json` with the vendored make.fun library.
